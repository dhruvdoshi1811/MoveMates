import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Job, Offer } from '../src/models/index.js';
import { endOfCampusDay } from '../src/services/browse.service.js';
import { createUser, authCookie } from './helpers.js';

const app = createApp();
const HOUR = 60 * 60 * 1000;
const inHours = (n) => new Date(Date.now() + n * HOUR);
const point = (lng, lat) => ({ type: 'Point', coordinates: [lng, lat] });
const CAMPUS = point(-88.2272, 40.1092);
const NEAR = point(-88.2272, 40.1192); // ~0.7 mi north of campus
const FAR = point(-88.05, 40.1092); // ~9.4 mi east

function seedJob(poster, overrides = {}) {
  const { location = CAMPUS, ...rest } = overrides;
  return Job.create({
    poster: poster._id,
    title: 'Help me move',
    type: 'packing',
    date: inHours(48),
    estimatedHours: 2,
    helpersNeeded: 2,
    pickup: { address: '1 Main St, Champaign', floor: 0, access: 'ground', location },
    dropoff: { address: '2 Main St, Champaign', floor: 0, access: 'ground', location: CAMPUS },
    budgetPerHelper: 40,
    ...rest,
  });
}

const feed = (user, query = {}) =>
  request(app).get('/api/jobs').set('Cookie', authCookie(user)).query(query);
const titles = (res) => res.body.items.map((j) => j.title).sort();

describe('GET /api/jobs (feed)', () => {
  it('lists only open, upcoming jobs by others with computed fields', async () => {
    const [me, poster, helper] = await Promise.all([createUser(), createUser(), createUser()]);
    await seedJob(poster, { title: 'Open', location: NEAR, acceptedHelpers: [helper._id] });
    await seedJob(poster, { title: 'Confirmed', status: 'confirmed' });
    await seedJob(poster, { title: 'Past', date: inHours(-2) });
    await seedJob(me, { title: 'Mine' });

    const res = await feed(me);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 1, page: 1, pageSize: 20 });
    const [job] = res.body.items;
    expect(job).toMatchObject({
      title: 'Open',
      payPerHour: 20,
      spotsFilled: 1,
      poster: { id: poster.id, name: poster.name },
    });
    expect(job.id).toBeTruthy();
    expect(job._id).toBeUndefined();
    expect(job.poster.email).toBeUndefined();
    expect(job.distanceMiles).toBeCloseTo(0.7, 1);
  });

  it('filters by job type (comma separated)', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    await seedJob(poster, { title: 'Pack', type: 'packing' });
    await seedJob(poster, { title: 'Haul', type: 'hauling' });
    await seedJob(poster, { title: 'Load', type: 'loading' });

    expect(titles(await feed(me, { types: 'hauling' }))).toEqual(['Haul']);
    expect(titles(await feed(me, { types: 'packing,loading' }))).toEqual(['Load', 'Pack']);
    expect((await feed(me, { types: 'teleport' })).status).toBe(400);
  });

  it('filters to jobs that need a vehicle', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    await seedJob(poster, { title: 'Truck', vehicleNeeded: true });
    await seedJob(poster, { title: 'No truck', vehicleNeeded: false });

    expect(titles(await feed(me, { vehicle: 1 }))).toEqual(['Truck']);
    expect(titles(await feed(me, { vehicle: 0 }))).toEqual(['No truck', 'Truck']);
  });

  it('filters and sorts by distance from campus or a given point', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    await seedJob(poster, { title: 'Far', location: FAR, date: inHours(10) });
    await seedJob(poster, { title: 'Near', location: NEAR, date: inHours(20) });

    expect(titles(await feed(me, { maxDistance: 2 }))).toEqual(['Near']);
    expect(titles(await feed(me, { maxDistance: 20 }))).toEqual(['Far', 'Near']);

    const byDistance = await feed(me, { sort: 'distance' });
    expect(byDistance.body.items.map((j) => j.title)).toEqual(['Near', 'Far']);

    // Standing next to the far job, it is the closest one.
    const fromFar = await feed(me, { sort: 'distance', lat: 40.1092, lng: -88.05 });
    expect(fromFar.body.items.map((j) => j.title)).toEqual(['Far', 'Near']);
    expect(fromFar.body.items[0].distanceMiles).toBe(0);
  });

  it('filters by date range', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    const todayEnd = endOfCampusDay();
    const laterToday = new Date(Math.min(Date.now() + HOUR, todayEnd.getTime() - 60 * 1000));
    await seedJob(poster, { title: 'Today', date: laterToday });
    await seedJob(poster, { title: 'In 3 days', date: inHours(72) });
    await seedJob(poster, { title: 'In 10 days', date: inHours(240) });

    expect(titles(await feed(me, { dateRange: 'today' }))).toEqual(['Today']);
    expect(titles(await feed(me, { dateRange: 'week' }))).toEqual(['In 3 days', 'Today']);
    expect((await feed(me, { dateRange: 'all' })).body.total).toBe(3);
  });

  it('combines "this week" with "vehicle needed"', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    await seedJob(poster, { title: 'Week + truck', date: inHours(72), vehicleNeeded: true });
    await seedJob(poster, { title: 'Week, no truck', date: inHours(72) });
    await seedJob(poster, { title: 'Later + truck', date: inHours(300), vehicleNeeded: true });

    expect(titles(await feed(me, { dateRange: 'week', vehicle: 1 }))).toEqual(['Week + truck']);
  });

  it('filters by minimum pay per hour and sorts by pay', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    await seedJob(poster, { title: '$15/hr', budgetPerHelper: 30, estimatedHours: 2 });
    await seedJob(poster, { title: '$25/hr', budgetPerHelper: 75, estimatedHours: 3 });

    expect(titles(await feed(me, { minPay: 20 }))).toEqual(['$25/hr']);
    const byPay = await feed(me, { sort: 'pay' });
    expect(byPay.body.items.map((j) => j.title)).toEqual(['$25/hr', '$15/hr']);
  });

  it('paginates', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    for (let i = 1; i <= 5; i += 1) await seedJob(poster, { title: `Job ${i}`, date: inHours(i) });

    const page2 = await feed(me, { pageSize: 2, page: 2 });
    expect(page2.body).toMatchObject({ total: 5, page: 2, pageSize: 2 });
    expect(page2.body.items.map((j) => j.title)).toEqual(['Job 3', 'Job 4']);
  });

  it('requires login', async () => {
    expect((await request(app).get('/api/jobs')).status).toBe(401);
  });
});

describe('GET /api/jobs/:id', () => {
  it('returns the job with poster summary, spots filled and my offer', async () => {
    const [me, poster] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster);
    await Offer.create({ job: job._id, helper: me._id, price: 50, isCounterOffer: true });

    const res = await request(app).get(`/api/jobs/${job.id}`).set('Cookie', authCookie(me));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: job.id,
      title: 'Help me move',
      payPerHour: 20,
      spotsFilled: 0,
      isOwner: false,
      poster: { id: poster.id, name: poster.name, jobsPosted: 1 },
      myOffer: { price: 50, isCounterOffer: true, status: 'pending' },
    });
    expect(res.body.poster.email).toBeUndefined();
  });

  it('flags the owner and has no offer for them', async () => {
    const poster = await createUser();
    const job = await seedJob(poster);
    const res = await request(app).get(`/api/jobs/${job.id}`).set('Cookie', authCookie(poster));
    expect(res.body).toMatchObject({ isOwner: true, myOffer: null });
  });

  it('returns 404 for unknown and 400 for malformed ids', async () => {
    const me = await createUser();
    const get = (id) => request(app).get(`/api/jobs/${id}`).set('Cookie', authCookie(me));
    expect((await get('507f1f77bcf86cd799439011')).status).toBe(404);
    expect((await get('nope')).status).toBe(400);
  });
});
