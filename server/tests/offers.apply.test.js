import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Job, Notification, Offer } from '../src/models/index.js';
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

const apply = (user, body) =>
  request(app).post('/api/offers').set('Cookie', authCookie(user)).send(body);

describe('POST /api/offers', () => {
  it('applies at the listed price and notifies the poster', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser({ name: 'Arjun K.' })]);
    const job = await seedJob(poster);

    const res = await apply(helper, {
      jobId: job.id,
      message: 'Happy to help',
      hasVehicle: true,
      canDoStairs: true,
    });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      job: job.id,
      helper: helper.id,
      price: 60,
      isCounterOffer: false,
      message: 'Happy to help',
      hasVehicle: true,
      canDoStairs: true,
      status: 'pending',
    });

    const notes = await Notification.find({ user: poster._id });
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({ type: 'offer_received', link: `/my-jobs/${job.id}` });
    expect(notes[0].message).toContain('Arjun K.');
  });

  it('records a counter-offer when the price differs', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    const res = await apply(helper, { jobId: job.id, price: 75 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ price: 75, isCounterOffer: true });
    const note = await Notification.findOne({ user: poster._id });
    expect(note.message).toContain('$75');
  });

  it('returns 409 when applying twice', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    expect((await apply(helper, { jobId: job.id })).status).toBe(201);
    const again = await apply(helper, { jobId: job.id, price: 50 });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_APPLIED');
    expect(await Offer.countDocuments()).toBe(1);
  });

  it('returns 400 for your own job', async () => {
    const poster = await createUser();
    const job = await seedJob(poster);
    const res = await apply(poster, { jobId: job.id });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('OWN_JOB');
  });

  it('returns 400 when the job is not open', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster, { status: 'confirmed' });
    const res = await apply(helper, { jobId: job.id });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('JOB_NOT_OPEN');
  });

  it('validates the body and unknown jobs', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    expect((await apply(helper, {})).status).toBe(400);
    expect((await apply(helper, { jobId: job.id, price: 0 })).status).toBe(400);
    expect((await apply(helper, { jobId: job.id, message: 'x'.repeat(501) })).status).toBe(400);
    expect((await apply(helper, { jobId: '507f1f77bcf86cd799439011' })).status).toBe(404);
  });

  it('lets a helper apply again after withdrawing', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    await Offer.create({ job: job._id, helper: helper._id, price: 60, status: 'withdrawn' });
    const res = await apply(helper, { jobId: job.id, price: 70 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'pending', price: 70, isCounterOffer: true });
    expect(await Offer.countDocuments()).toBe(1);
  });
});

describe('GET /api/offers/mine', () => {
  it("returns only the helper's applications with a job summary, newest first", async () => {
    const [poster, helper, other] = await Promise.all([createUser(), createUser(), createUser()]);
    const first = await seedJob(poster, { title: 'First' });
    const second = await seedJob(poster, { title: 'Second' });
    await Offer.create({ job: first._id, helper: helper._id, price: 60 });
    await Offer.create({ job: second._id, helper: helper._id, price: 60, status: 'accepted' });
    await Offer.create({ job: first._id, helper: other._id, price: 60 });

    const res = await request(app).get('/api/offers/mine').set('Cookie', authCookie(helper));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((o) => [o.job.title, o.status])).toEqual([
      ['Second', 'accepted'],
      ['First', 'pending'],
    ]);
    expect(res.body.items[0].job).toMatchObject({
      id: second.id,
      status: 'open',
      spotsFilled: 0,
      poster: { id: poster.id, name: poster.name },
    });
  });
});

describe('POST /api/offers/:id/withdraw', () => {
  const withdraw = (user, id) =>
    request(app).post(`/api/offers/${id}/withdraw`).set('Cookie', authCookie(user));

  it('withdraws a pending application', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    const offer = await Offer.create({ job: job._id, helper: helper._id, price: 60 });
    const res = await withdraw(helper, offer.id);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('withdrawn');
  });

  it('refuses once the offer is no longer pending', async () => {
    const [poster, helper] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    const offer = await Offer.create({
      job: job._id,
      helper: helper._id,
      price: 60,
      status: 'accepted',
    });
    const res = await withdraw(helper, offer.id);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('OFFER_NOT_PENDING');
  });

  it("forbids withdrawing someone else's application", async () => {
    const [poster, helper, other] = await Promise.all([createUser(), createUser(), createUser()]);
    const job = await seedJob(poster);
    const offer = await Offer.create({ job: job._id, helper: helper._id, price: 60 });
    expect((await withdraw(other, offer.id)).status).toBe(403);
    expect((await withdraw(helper, '507f1f77bcf86cd799439011')).status).toBe(404);
  });
});
