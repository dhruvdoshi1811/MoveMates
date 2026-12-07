import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Job, Notification, User } from '../src/models/index.js';
import { createUser, authCookie } from './helpers.js';

const app = createApp();
const CAMPUS = { type: 'Point', coordinates: [-88.2272, 40.1092] };

function seedJob(poster, overrides = {}) {
  return Job.create({
    poster: poster._id,
    title: 'Dorm move-out',
    type: 'full_move',
    date: new Date(Date.now() - 24 * 60 * 60 * 1000),
    estimatedHours: 3,
    helpersNeeded: 2,
    pickup: { address: '1 Main St', location: CAMPUS },
    dropoff: { address: '2 Main St', location: CAMPUS },
    budgetPerHelper: 60,
    status: 'completed',
    ...overrides,
  });
}

const review = (user, body) =>
  request(app).post('/api/reviews').set('Cookie', authCookie(user)).send(body);

async function setup() {
  const [poster, a, b, stranger] = await Promise.all([
    createUser({ name: 'Priya' }),
    createUser({ name: 'Arjun' }),
    createUser({ name: 'Bea' }),
    createUser(),
  ]);
  const job = await seedJob(poster, { acceptedHelpers: [a._id, b._id] });
  return { poster, a, b, stranger, job };
}

describe('POST /api/reviews', () => {
  it('lets both sides review and recomputes the right average', async () => {
    const { poster, a, b, job } = await setup();

    const r1 = await review(poster, {
      jobId: job.id,
      revieweeId: a.id,
      rating: 5,
      comment: 'Great',
    });
    expect(r1.status).toBe(201);
    expect(r1.body).toMatchObject({ direction: 'poster_to_helper', rating: 5, comment: 'Great' });

    const r2 = await review(a, { jobId: job.id, revieweeId: poster.id, rating: 4 });
    expect(r2.status).toBe(201);
    expect(r2.body.direction).toBe('helper_to_poster');
    expect((await review(b, { jobId: job.id, revieweeId: poster.id, rating: 3 })).status).toBe(201);

    const [savedA, savedPoster] = await Promise.all([
      User.findById(a._id),
      User.findById(poster._id),
    ]);
    expect(savedA.ratingAsHelper.toObject()).toEqual({ avg: 5, count: 1 });
    expect(savedA.ratingAsPoster.count).toBe(0);
    expect(savedPoster.ratingAsPoster.toObject()).toEqual({ avg: 3.5, count: 2 });

    const note = await Notification.findOne({ user: a._id });
    expect(note).toMatchObject({ type: 'review_received', link: `/users/${a.id}` });
  });

  it('allows only one review per pair', async () => {
    const { poster, a, job } = await setup();
    expect((await review(poster, { jobId: job.id, revieweeId: a.id, rating: 5 })).status).toBe(201);
    const again = await review(poster, { jobId: job.id, revieweeId: a.id, rating: 1 });
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('ALREADY_REVIEWED');
    expect((await User.findById(a._id)).ratingAsHelper.avg).toBe(5);
  });

  it('allows only participants, poster <-> helper', async () => {
    const { poster, a, b, stranger, job } = await setup();
    const outsider = await review(stranger, { jobId: job.id, revieweeId: poster.id, rating: 1 });
    expect(outsider.status).toBe(403);
    expect(outsider.body.error.code).toBe('NOT_PARTICIPANT');
    // Helpers don't review each other; posters can't review non-crew.
    expect((await review(a, { jobId: job.id, revieweeId: b.id, rating: 5 })).status).toBe(403);
    expect(
      (await review(poster, { jobId: job.id, revieweeId: stranger.id, rating: 5 })).status,
    ).toBe(403);
    expect((await review(a, { jobId: job.id, revieweeId: a.id, rating: 5 })).status).toBe(400);
  });

  it('allows reviews only after completion', async () => {
    const [poster, a] = await Promise.all([createUser(), createUser()]);
    const job = await seedJob(poster, { status: 'in_progress', acceptedHelpers: [a._id] });
    const res = await review(poster, { jobId: job.id, revieweeId: a.id, rating: 5 });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('JOB_NOT_COMPLETED');
  });

  it('validates the body', async () => {
    const { poster, a, job } = await setup();
    expect((await review(poster, { jobId: job.id, revieweeId: a.id })).status).toBe(400);
    expect((await review(poster, { jobId: job.id, revieweeId: a.id, rating: 6 })).status).toBe(400);
    expect(
      (
        await review(poster, {
          jobId: job.id,
          revieweeId: a.id,
          rating: 3,
          comment: 'x'.repeat(1001),
        })
      ).status,
    ).toBe(400);
  });
});

describe('GET /api/reviews/user/:id', () => {
  it('returns reviews received, newest first, with reviewer and job', async () => {
    const { poster, a, b, job } = await setup();
    await review(a, { jobId: job.id, revieweeId: poster.id, rating: 4, comment: 'First' });
    await review(b, { jobId: job.id, revieweeId: poster.id, rating: 5, comment: 'Second' });

    const res = await request(app)
      .get(`/api/reviews/user/${poster.id}`)
      .set('Cookie', authCookie(a));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(2);
    expect(res.body.items.map((r) => r.comment)).toEqual(['Second', 'First']);
    expect(res.body.items[0]).toMatchObject({
      reviewer: { id: b.id, name: 'Bea' },
      job: { id: job.id, title: 'Dorm move-out' },
    });
  });

  it('rejects a bad id', async () => {
    const user = await createUser();
    const res = await request(app).get('/api/reviews/user/nope').set('Cookie', authCookie(user));
    expect(res.status).toBe(400);
  });
});
