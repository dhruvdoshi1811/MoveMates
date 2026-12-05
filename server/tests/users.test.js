import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { User } from '../src/models/User.js';
import { createUser, authCookie } from './helpers.js';

const app = createApp();
const putMe = (user) => request(app).put('/api/users/me').set('Cookie', authCookie(user));

describe('PUT /api/users/me', () => {
  it('saves the profile and marks the user onboarded', async () => {
    const user = await createUser({ onboarded: false });
    const res = await putMe(user).send({
      role: 'helper',
      helperProfile: {
        skills: ['packing', 'lifting', 'packing'],
        vehicle: 'suv',
        hourlyRate: 20,
        availability: { days: ['Sa', 'Su'], preferredHours: 'Mornings' },
        bio: 'Have an SUV.',
      },
    });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      role: 'helper',
      onboarded: true,
      helperProfile: {
        skills: ['packing', 'lifting'],
        vehicle: 'suv',
        hourlyRate: 20,
        availability: { days: ['Sa', 'Su'], preferredHours: 'Mornings' },
        bio: 'Have an SUV.',
      },
    });
  });

  it('"Skip for now" (empty body) sets onboarded and keeps the defaults', async () => {
    const user = await createUser({ onboarded: false });
    const res = await putMe(user).send({});
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      onboarded: true,
      role: 'both',
      helperProfile: { vehicle: 'none' },
    });
  });

  it('only changes the fields that were sent', async () => {
    const user = await createUser({ helperProfile: { vehicle: 'truck', hourlyRate: 25 } });
    await putMe(user).send({ helperProfile: { hourlyRate: 18 } });
    const fresh = await User.findById(user.id);
    expect(fresh.helperProfile.vehicle).toBe('truck');
    expect(fresh.helperProfile.hourlyRate).toBe(18);
  });

  it('ignores fields users must not set themselves', async () => {
    const user = await createUser();
    await putMe(user).send({ email: 'hacker@example.com', ratingAsHelper: { avg: 5, count: 99 } });
    const fresh = await User.findById(user.id);
    expect(fresh.email).toBe(user.email);
    expect(fresh.ratingAsHelper.count).toBe(0);
  });

  it('rejects invalid values with 400', async () => {
    const user = await createUser();
    for (const body of [
      { role: 'admin' },
      { helperProfile: { vehicle: 'rocket' } },
      { helperProfile: { hourlyRate: 500 } },
      { helperProfile: { availability: { days: ['Funday'] } } },
    ]) {
      const res = await putMe(user).send(body);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('requires login', async () => {
    const res = await request(app).put('/api/users/me').send({});
    expect(res.status).toBe(401);
  });
});

describe('GET /api/users/:id', () => {
  it('returns a public profile without email or googleId', async () => {
    const viewer = await createUser();
    const helper = await createUser({ name: 'Arjun K.', helperProfile: { vehicle: 'suv' } });
    const res = await request(app).get(`/api/users/${helper.id}`).set('Cookie', authCookie(viewer));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: helper.id, name: 'Arjun K.' });
    expect(res.body.helperProfile.vehicle).toBe('suv');
    expect(res.body.email).toBeUndefined();
    expect(res.body.googleId).toBeUndefined();
  });

  it('returns 404 for an unknown user and 400 for a malformed id', async () => {
    const viewer = await createUser();
    const missing = await request(app)
      .get('/api/users/507f1f77bcf86cd799439011')
      .set('Cookie', authCookie(viewer));
    expect(missing.status).toBe(404);
    const bad = await request(app).get('/api/users/nope').set('Cookie', authCookie(viewer));
    expect(bad.status).toBe(400);
    expect(bad.body.error.code).toBe('INVALID_ID');
  });
});