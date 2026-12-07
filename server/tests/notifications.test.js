import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../src/app.js';
import { Notification } from '../src/models/index.js';
import { createUser, authCookie } from './helpers.js';

const app = createApp();

async function seedNotes(user, count, overrides = {}) {
  for (let i = 0; i < count; i += 1) {
    // Sequential so createdAt order is deterministic.
    await Notification.create({
      user: user._id,
      type: 'offer_received',
      message: `Note ${i + 1}`,
      link: '/my-jobs',
      ...overrides,
    });
  }
}

describe('GET /api/notifications', () => {
  it('returns only your notifications, newest first, with unreadCount', async () => {
    const [me, other] = await Promise.all([createUser(), createUser()]);
    await seedNotes(me, 3);
    await seedNotes(me, 1, { read: true, message: 'Old read' });
    await seedNotes(other, 2);

    const res = await request(app).get('/api/notifications').set('Cookie', authCookie(me));
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ total: 4, unreadCount: 3, page: 1, pageSize: 30 });
    expect(res.body.items[0].message).toBe('Old read');
    expect(res.body.items.map((n) => n.message).slice(1)).toEqual(['Note 3', 'Note 2', 'Note 1']);
  });

  it('requires login', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
  });
});

describe('POST /api/notifications/read-all and /:id/read', () => {
  it('marks notifications read', async () => {
    const [me, other] = await Promise.all([createUser(), createUser()]);
    await seedNotes(me, 2);
    await seedNotes(other, 1);

    const one = await Notification.findOne({ user: me._id });
    const single = await request(app)
      .post(`/api/notifications/${one.id}/read`)
      .set('Cookie', authCookie(me));
    expect(single.status).toBe(200);
    expect(single.body.read).toBe(true);

    // Can't touch someone else's notification.
    expect(
      (
        await request(app)
          .post(`/api/notifications/${one.id}/read`)
          .set('Cookie', authCookie(other))
      ).status,
    ).toBe(404);

    const all = await request(app)
      .post('/api/notifications/read-all')
      .set('Cookie', authCookie(me));
    expect(all.status).toBe(200);
    expect(all.body.unreadCount).toBe(0);
    expect(await Notification.countDocuments({ user: me._id, read: false })).toBe(0);
    expect(await Notification.countDocuments({ user: other._id, read: false })).toBe(1);
  });
});
