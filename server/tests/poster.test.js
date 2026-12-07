import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Job, Notification, Offer, User } from '../src/models/index.js';
import { createUser, authCookie } from './helpers.js';

const app = createApp();
const CAMPUS = { type: 'Point', coordinates: [-88.2272, 40.1092] };

function seedJob(poster, overrides = {}) {
  return Job.create({
    poster: poster._id,
    title: 'Dorm move-out',
    type: 'full_move',
    date: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
    estimatedHours: 3,
    helpersNeeded: 2,
    pickup: { address: '1 Main St', floor: 3, access: 'stairs', location: CAMPUS },
    dropoff: { address: '2 Main St', access: 'ground', location: CAMPUS },
    budgetPerHelper: 60,
    ...overrides,
  });
}

const seedOffer = (job, helper, overrides = {}) =>
  Offer.create({ job: job._id, helper: helper._id, price: 60, ...overrides });

const post = (user, path) => request(app).post(path).set('Cookie', authCookie(user));
const get = (user, path) => request(app).get(path).set('Cookie', authCookie(user));

describe('GET /api/jobs/mine/posted', () => {
  it("groups the poster's jobs by status with applicant counts", async () => {
    const [poster, helper, other] = await Promise.all([createUser(), createUser(), createUser()]);
    const open = await seedJob(poster, { title: 'Open one' });
    await seedJob(poster, { title: 'Done', status: 'completed' });
    await seedJob(other, { title: 'Not mine' });
    await seedOffer(open, helper);
    await seedOffer(open, other, { status: 'withdrawn' });

    const res = await get(poster, '/api/jobs/mine/posted');
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.groups.open).toHaveLength(1);
    expect(res.body.groups.open[0]).toMatchObject({
      title: 'Open one',
      applicantCount: 1,
      spotsFilled: 0,
      payPerHour: 20,
    });
    expect(res.body.groups.completed.map((j) => j.title)).toEqual(['Done']);
    expect(res.body.groups.cancelled).toEqual([]);
  });
});

describe('GET /api/jobs/:id/offers', () => {
  it('lists applicants with helper summaries for the poster only', async () => {
    const [poster, helper, gone] = await Promise.all([
      createUser(),
      createUser({ name: 'Arjun K.', helperProfile: { vehicle: 'suv' } }),
      createUser(),
    ]);
    const job = await seedJob(poster);
    await seedOffer(job, helper, { price: 75, isCounterOffer: true });
    await seedOffer(job, gone, { status: 'withdrawn' });

    const res = await get(poster, `/api/jobs/${job.id}/offers`);
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(1);
    expect(res.body.items[0]).toMatchObject({
      price: 75,
      isCounterOffer: true,
      helper: { id: helper.id, name: 'Arjun K.', vehicle: 'suv' },
    });
    expect(res.body.items[0].helper.email).toBeUndefined();

    expect((await get(helper, `/api/jobs/${job.id}/offers`)).status).toBe(403);
  });
});

describe('POST /api/offers/:id/accept', () => {
  it('accepts a helper and notifies them', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    const offer = await seedOffer(job, helper);

    const res = await post(poster, `/api/offers/${offer.id}/accept`);
    expect(res.status).toBe(200);
    expect(res.body.offer.status).toBe('accepted');
    expect(res.body.job).toMatchObject({ status: 'open', acceptedHelpers: [helper.id] });

    const note = await Notification.findOne({ user: helper._id });
    expect(note).toMatchObject({ type: 'offer_accepted', link: `/jobs/${job.id}` });
  });

  it('auto-fills: last accept confirms the job and declines + notifies the rest', async () => {
    const [poster, a, b, c] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
      createUser(),
    ]);
    const job = await seedJob(poster, { helpersNeeded: 2 });
    const [oa, ob, oc] = await Promise.all([
      seedOffer(job, a),
      seedOffer(job, b),
      seedOffer(job, c),
    ]);

    expect((await post(poster, `/api/offers/${oa.id}/accept`)).status).toBe(200);
    const res = await post(poster, `/api/offers/${ob.id}/accept`);
    expect(res.status).toBe(200);
    expect(res.body.job.status).toBe('confirmed');

    expect((await Offer.findById(oc._id)).status).toBe('declined');
    const cNotes = await Notification.find({ user: c._id });
    expect(cNotes.map((n) => n.type)).toEqual(['offer_declined']);
    const bNotes = await Notification.find({ user: b._id }).sort({ createdAt: 1 });
    expect(bNotes.map((n) => n.type).sort()).toEqual(['job_confirmed', 'offer_accepted']);

    // A third accept on the declined offer is refused.
    const late = await post(poster, `/api/offers/${oc.id}/accept`);
    expect(late.status).toBe(409);
  });

  it('never over-fills when accepts race for the last spot', async () => {
    const poster = await createUser();
    const helpers = await Promise.all(Array.from({ length: 5 }, () => createUser()));
    const job = await seedJob(poster, { helpersNeeded: 2 });
    const offers = await Promise.all(helpers.map((h) => seedOffer(job, h)));

    const results = await Promise.all(
      offers.map((o) => post(poster, `/api/offers/${o.id}/accept`)),
    );
    expect(results.filter((r) => r.status === 200)).toHaveLength(2);
    results.filter((r) => r.status !== 200).forEach((r) => expect(r.status).toBe(409));

    const saved = await Job.findById(job._id);
    expect(saved.acceptedHelpers).toHaveLength(2);
    expect(saved.status).toBe('confirmed');
    expect(await Offer.countDocuments({ job: job._id, status: 'accepted' })).toBe(2);
    expect(await Offer.countDocuments({ job: job._id, status: 'pending' })).toBe(0);
  });

  it("forbids accepting on someone else's job and non-pending offers", async () => {
    const [poster, helper, stranger] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
    ]);
    const job = await seedJob(poster);
    const offer = await seedOffer(job, helper);
    const withdrawn = await seedOffer(job, stranger, { status: 'withdrawn' });

    expect((await post(stranger, `/api/offers/${offer.id}/accept`)).status).toBe(403);
    const res = await post(poster, `/api/offers/${withdrawn.id}/accept`);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OFFER_NOT_PENDING');
    expect((await post(poster, '/api/offers/507f1f77bcf86cd799439011/accept')).status).toBe(404);
  });
});

describe('POST /api/offers/:id/decline', () => {
  it('declines a pending offer and notifies the helper', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    const offer = await seedOffer(job, helper);

    const res = await post(poster, `/api/offers/${offer.id}/decline`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('declined');
    const note = await Notification.findOne({ user: helper._id });
    expect(note.type).toBe('offer_declined');

    expect((await post(poster, `/api/offers/${offer.id}/decline`)).status).toBe(409);
    expect((await post(helper, `/api/offers/${offer.id}/decline`)).status).toBe(403);
  });
});

describe('POST /api/jobs/:id/start and /complete', () => {
  it('walks confirmed -> in_progress -> completed and counts the job for everyone', async () => {
    const [poster, a, b] = await Promise.all([createUser(), createUser(), createUser()]);
    const job = await seedJob(poster, { status: 'confirmed', acceptedHelpers: [a._id, b._id] });

    const started = await post(poster, `/api/jobs/${job.id}/start`);
    expect(started.status).toBe(200);
    expect(started.body.status).toBe('in_progress');
    expect(started.body.startedAt).toBeTruthy();

    const done = await post(poster, `/api/jobs/${job.id}/complete`);
    expect(done.status).toBe(200);
    expect(done.body.status).toBe('completed');
    expect(done.body.completedAt).toBeTruthy();

    const users = await User.find({ _id: { $in: [poster._id, a._id, b._id] } });
    users.forEach((u) => expect(u.jobsCompleted).toBe(1));

    const aNotes = await Notification.find({ user: a._id });
    expect(aNotes.map((n) => n.type).sort()).toEqual(['job_completed', 'job_started']);
    expect(aNotes.find((n) => n.type === 'job_completed').link).toBe(`/my-jobs/${job.id}/review`);
  });

  it('rejects invalid transitions with 400 and non-posters with 403', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const open = await seedJob(poster);
    const confirmed = await seedJob(poster, { status: 'confirmed', acceptedHelpers: [helper._id] });

    const early = await post(poster, `/api/jobs/${open.id}/start`);
    expect(early.status).toBe(400);
    expect(early.body.error.code).toBe('INVALID_TRANSITION');
    expect((await post(poster, `/api/jobs/${confirmed.id}/complete`)).status).toBe(400);
    expect((await post(helper, `/api/jobs/${confirmed.id}/start`)).status).toBe(403);

    expect((await post(poster, `/api/jobs/${confirmed.id}/start`)).status).toBe(200);
    expect((await post(poster, `/api/jobs/${confirmed.id}/start`)).status).toBe(400);
  });
});

describe('GET /api/jobs/:id/crew', () => {
  it('shows poster + crew to participants only, prices only to the poster', async () => {
    const [poster, a, b, stranger] = await Promise.all([
      createUser({ name: 'Priya' }),
      createUser({ name: 'Arjun' }),
      createUser({ name: 'Bea' }),
      createUser(),
    ]);
    const job = await seedJob(poster, { status: 'confirmed', acceptedHelpers: [a._id, b._id] });
    await seedOffer(job, a, { status: 'accepted', price: 70 });
    await seedOffer(job, b, { status: 'accepted' });

    const asPoster = await get(poster, `/api/jobs/${job.id}/crew`);
    expect(asPoster.status).toBe(200);
    expect(asPoster.body).toMatchObject({
      viewerRole: 'poster',
      poster: { id: poster.id, name: 'Priya' },
      reviewedByMe: [],
    });
    expect(asPoster.body.helpers.map((h) => [h.name, h.price])).toEqual([
      ['Arjun', 70],
      ['Bea', 60],
    ]);

    const asHelper = await get(a, `/api/jobs/${job.id}/crew`);
    expect(asHelper.body.viewerRole).toBe('helper');
    expect(asHelper.body.helpers.map((h) => h.price)).toEqual([70, undefined]);

    expect((await get(stranger, `/api/jobs/${job.id}/crew`)).status).toBe(403);
  });
});
