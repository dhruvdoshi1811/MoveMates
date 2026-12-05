import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';

// Mock only Google's token check; keep the rest of the auth service real.
vi.mock('google-auth-library', () => {
  const verifyIdToken = vi.fn();
  return {
    OAuth2Client: vi.fn(function OAuth2Client() {
      return { verifyIdToken };
    }),
    __verifyIdToken: verifyIdToken,
  };
});

const { __verifyIdToken: verifyIdToken } = await import('google-auth-library');
const { createApp } = await import('../src/app.js');
const { User } = await import('../src/models/User.js');
const { createUser, authCookie } = await import('./helpers.js');

const app = createApp();

function googlePayload(overrides = {}) {
  return {
    sub: 'google-123',
    email: 'Priya@Example.com',
    email_verified: true,
    name: 'Priya S.',
    picture: 'https://example.com/p.png',
    ...overrides,
  };
}

function mockGoogle(payload) {
  verifyIdToken.mockResolvedValueOnce({ getPayload: () => payload });
}

const getCookie = (res) => (res.headers['set-cookie'] || []).find((c) => c.startsWith('mm_token='));

describe('POST /api/auth/google', () => {
  beforeEach(() => verifyIdToken.mockReset());

  it('creates a user, sets an httpOnly session cookie and returns the user', async () => {
    mockGoogle(googlePayload());
    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });

    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      email: 'priya@example.com',
      name: 'Priya S.',
      onboarded: false,
    });
    expect(res.body.id).toBeTruthy();
    expect(res.body.googleId).toBeUndefined();
    expect(getCookie(res)).toMatch(/HttpOnly/i);
    expect(await User.countDocuments()).toBe(1);
  });

  it('accepts any Google account domain', async () => {
    mockGoogle(googlePayload({ sub: 'g-2', email: 'someone@gmail.com' }));
    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });
    expect(res.status).toBe(200);
  });

  it('reuses the same user on a second login and refreshes the profile', async () => {
    mockGoogle(googlePayload());
    await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });
    mockGoogle(googlePayload({ name: 'Priya Sharma' }));
    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });

    expect(res.body.name).toBe('Priya Sharma');
    expect(await User.countDocuments()).toBe(1);
  });

  it('rejects an invalid token with 401', async () => {
    verifyIdToken.mockRejectedValueOnce(new Error('bad token'));
    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  it('rejects unverified emails with 403', async () => {
    mockGoogle(googlePayload({ email_verified: false }));
    const res = await request(app)
      .post('/api/auth/google')
      .send({ credential: 'x'.repeat(20) });
    expect(res.status).toBe(403);
  });

  it('validates the body', async () => {
    const res = await request(app).post('/api/auth/google').send({});
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('GET /api/auth/me', () => {
  it('returns 401 without a cookie', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 with a garbage cookie', async () => {
    const res = await request(app).get('/api/auth/me').set('Cookie', 'mm_token=nope');
    expect(res.status).toBe(401);
  });

  it('returns the current user with a valid cookie', async () => {
    const user = await createUser({ name: 'Arjun K.' });
    const res = await request(app).get('/api/auth/me').set('Cookie', authCookie(user));
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Arjun K.');
  });
});

describe('POST /api/auth/logout', () => {
  it('clears the session cookie', async () => {
    const res = await request(app).post('/api/auth/logout');
    expect(res.status).toBe(204);
    expect(getCookie(res)).toMatch(/Expires=Thu, 01 Jan 1970/);
  });
});

describe('POST /api/auth/dev-login', () => {
  it('logs in a fake user when enabled', async () => {
    const res = await request(app)
      .post('/api/auth/dev-login')
      .send({ email: 'poster@dev.local', name: 'Dev Poster' });
    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Dev Poster');
    expect(getCookie(res)).toBeTruthy();
  });
});

describe('misc', () => {
  it('GET /api/health', async () => {
    const res = await request(app).get('/api/health');
    expect(res.body).toEqual({ ok: true });
  });

  it('unknown API routes return JSON 404', async () => {
    const res = await request(app).get('/api/nope');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('GET /api/stats works on an empty database', async () => {
    const res = await request(app).get('/api/stats');
    expect(res.body).toEqual({ openJobs: 0, typicalHourlyRate: null, averageHelperRating: null });
  });
});
