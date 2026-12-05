import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { HttpError } from '../src/middleware/error.js';
import { Job, Notification, Offer } from '../src/models/index.js';
import { geocode } from '../src/utils/geocode.js';
import { createUser, authCookie } from './helpers.js';

// Never call the real geocoder in tests.
vi.mock('../src/utils/geocode.js', () => ({ geocode: vi.fn() }));

const app = createApp();
const CAMPUS = { type: 'Point', coordinates: [-88.2272, 40.1092] };
const MISSING_ID = '507f1f77bcf86cd799439011';
const inDays = (n) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();

function jobBody(overrides = {}) {
  return {
    title: 'Studio move-out on Green St',
    type: 'full_move',
    date: inDays(7),
    estimatedHours: 3,
    helpersNeeded: 2,
    pickup: { address: '1010 W Green St, Urbana', floor: 3, access: 'stairs' },
    dropoff: { address: '201 N Goodwin Ave, Urbana', access: 'ground' },
    items: [{ name: 'Boxes', quantity: 12 }, { name: 'Desk' }],
    photos: ['https://bucket.s3.us-east-2.amazonaws.com/jobs/u/1.jpg'],
    vehicleNeeded: true,
    budgetPerHelper: 60,
    notes: 'Buzz apt 3B',
    ...overrides,
  };
}

function seedJob(poster, overrides = {}) {
  return Job.create({
    ...jobBody(),
    pickup: { address: '1010 W Green St, Urbana', floor: 3, access: 'stairs', location: CAMPUS },
    dropoff: { address: '201 N Goodwin Ave, Urbana', access: 'ground', location: CAMPUS },
    poster: poster._id,
    ...overrides,
  });
}

beforeEach(() => {
  geocode.mockReset();
  geocode.mockImplementation(async (address, field) => {
    if (/nowhere/i.test(address)) {
      throw new HttpError(400, 'ADDRESS_NOT_FOUND', 'Address not found.', [
        { path: field, message: 'Address not found.' },
      ]);
    }
    return { lat: 40.11, lng: -88.23 };
  });
});

describe('POST /api/jobs', () => {
  const post = (user) => request(app).post('/api/jobs').set('Cookie', authCookie(user));

  it('creates an open job with geocoded addresses', async () => {
    const poster = await createUser();
    const res = await post(poster).send(jobBody());

    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({
      title: 'Studio move-out on Green St',
      status: 'open',
      poster: poster.id,
      helpersNeeded: 2,
      budgetPerHelper: 60,
      vehicleNeeded: true,
    });
    expect(res.body.pickup.location.coordinates).toEqual([-88.23, 40.11]);
    expect(res.body.items).toEqual([
      { name: 'Boxes', quantity: 12 },
      { name: 'Desk', quantity: 1 },
    ]);
    expect(geocode).toHaveBeenCalledTimes(2);
  });

  it('requires login', async () => {
    const res = await request(app).post('/api/jobs').send(jobBody());
    expect(res.status).toBe(401);
  });

  it('rejects a date in the past', async () => {
    const poster = await createUser();
    const res = await post(poster).send(jobBody({ date: inDays(-1) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.path)).toContain('date');
  });

  it('rejects out-of-range or missing fields', async () => {
    const poster = await createUser();
    for (const bad of [
      { helpersNeeded: 7 },
      { helpersNeeded: 0 },
      { estimatedHours: 13 },
      { estimatedHours: 0.25 },
      { budgetPerHelper: 0 },
      { type: 'teleport' },
      { title: '' },
      { pickup: undefined },
    ]) {
      const res = await post(poster).send(jobBody(bad));
      expect(res.status, JSON.stringify(bad)).toBe(400);
    }
    expect(await Job.countDocuments()).toBe(0);
  });

  it('returns ADDRESS_NOT_FOUND with the field path for an unknown address', async () => {
    const poster = await createUser();
    const res = await post(poster).send(
      jobBody({ dropoff: { address: '1 Nowhere Lane, Atlantis' } }),
    );
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('ADDRESS_NOT_FOUND');
    expect(res.body.error.details[0].path).toBe('dropoff.address');
    expect(await Job.countDocuments()).toBe(0);
  });
});

describe('PATCH /api/jobs/:id', () => {
  const patch = (user, id) => request(app).patch(`/api/jobs/${id}`).set('Cookie', authCookie(user));

  it('lets the poster edit an open job without re-geocoding an unchanged address', async () => {
    const poster = await createUser();
    const job = await seedJob(poster);
    const res = await patch(poster, job.id).send({
      title: 'New title',
      budgetPerHelper: 75,
      pickup: { address: '1010 W Green St, Urbana', floor: 2, access: 'elevator' },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ title: 'New title', budgetPerHelper: 75 });
    expect(res.body.pickup).toMatchObject({ floor: 2, access: 'elevator' });
    expect(res.body.pickup.location.coordinates).toEqual(CAMPUS.coordinates);
    expect(geocode).not.toHaveBeenCalled();
  });

  it('geocodes a changed address', async () => {
    const poster = await createUser();
    const job = await seedJob(poster);
    const res = await patch(poster, job.id).send({ dropoff: { address: '601 E John St, Champaign' } });
    expect(res.status).toBe(200);
    expect(geocode).toHaveBeenCalledWith('601 E John St, Champaign', 'dropoff.address');
    expect(res.body.dropoff.location.coordinates).toEqual([-88.23, 40.11]);
  });

  it('forbids other users', async () => {
    const poster = await createUser();
    const other = await createUser();
    const job = await seedJob(poster);
    const res = await patch(other, job.id).send({ title: 'Mine now' });
    expect(res.status).toBe(403);
  });

  it('only allows editing while open', async () => {
    const poster = await createUser();
    const job = await seedJob(poster, { status: 'confirmed' });
    const res = await patch(poster, job.id).send({ title: 'Too late' });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('JOB_NOT_EDITABLE');
  });

  it("won't lower helpersNeeded to the number already accepted", async () => {
    const poster = await createUser();
    const helper = await createUser();
    const job = await seedJob(poster, { acceptedHelpers: [helper._id] });
    const res = await patch(poster, job.id).send({ helpersNeeded: 1 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('HELPERS_BELOW_ACCEPTED');
  });

  it('rejects an empty body and unknown jobs', async () => {
    const poster = await createUser();
    const job = await seedJob(poster);
    expect((await patch(poster, job.id).send({})).status).toBe(400);
    expect((await patch(poster, MISSING_ID).send({ title: 'Hello there' })).status).toBe(404);
  });
});

describe('DELETE /api/jobs/:id', () => {
  const del = (user, id) => request(app).delete(`/api/jobs/${id}`).set('Cookie', authCookie(user));

  it('cancels the job, declines pending offers and notifies applicants and crew', async () => {
    const poster = await createUser();
    const [pending, accepted, withdrawn] = await Promise.all([
      createUser(),
      createUser(),
      createUser(),
    ]);
    const job = await seedJob(poster, { status: 'confirmed', acceptedHelpers: [accepted._id] });
    await Offer.create([
      { job: job._id, helper: pending._id, price: 60, status: 'pending' },
      { job: job._id, helper: accepted._id, price: 60, status: 'accepted' },
      { job: job._id, helper: withdrawn._id, price: 60, status: 'withdrawn' },
    ]);

    const res = await del(poster, job.id);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('cancelled');

    const offers = await Offer.find({ job: job._id });
    const statusOf = (u) => offers.find((o) => o.helper.equals(u._id)).status;
    expect(statusOf(pending)).toBe('declined');
    expect(statusOf(accepted)).toBe('accepted');
    expect(statusOf(withdrawn)).toBe('withdrawn');

    const notes = await Notification.find({ type: 'job_cancelled' });
    expect(notes.map((n) => String(n.user)).sort()).toEqual(
      [pending.id, accepted.id].sort(),
    );
  });

  it('forbids other users', async () => {
    const poster = await createUser();
    const other = await createUser();
    const job = await seedJob(poster);
    expect((await del(other, job.id)).status).toBe(403);
  });

  it('refuses jobs that are in progress or already cancelled', async () => {
    const poster = await createUser();
    const running = await seedJob(poster, { status: 'in_progress' });
    const gone = await seedJob(poster, { status: 'cancelled' });
    expect((await del(poster, running.id)).status).toBe(409);
    expect((await del(poster, gone.id)).status).toBe(409);
  });

  it('returns 400 for a malformed id and 404 for an unknown one', async () => {
    const poster = await createUser();
    const bad = await del(poster, 'nope');
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_ID');
    expect((await del(poster, MISSING_ID)).status).toBe(404);
  });
});

describe('GET /api/jobs/price-suggestion', () => {
  it('returns the suggested range', async () => {
    const user = await createUser();
    const res = await request(app)
      .get('/api/jobs/price-suggestion')
      .query({
        hours: 3,
        helpers: 2,
        stairsFloors: 3,
        vehicleNeeded: 1,
        date: '2027-05-15T15:00:00Z',
      })
      .set('Cookie', authCookie(user));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      perHour: 31,
      perHelper: 93,
      low: 88,
      high: 98,
      total: 186,
      peakWeek: true,
    });
    expect(res.body.reason).toBe(
      'Based on 3 hrs, 3 flights of stairs, a vehicle and move-out week demand.',
    );
  });

  it('treats vehicleNeeded=0 as false and requires hours', async () => {
    const user = await createUser();
    const ok = await request(app)
      .get('/api/jobs/price-suggestion')
      .query({ hours: 2, vehicleNeeded: 0 })
      .set('Cookie', authCookie(user));
    expect(ok.body.perHour).toBe(18);
    const bad = await request(app).get('/api/jobs/price-suggestion').set('Cookie', authCookie(user));
    expect(bad.status).toBe(400);
  });

  it('requires login', async () => {
    const res = await request(app).get('/api/jobs/price-suggestion').query({ hours: 2 });
    expect(res.status).toBe(401);
  });
});