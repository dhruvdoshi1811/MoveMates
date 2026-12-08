import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { Job } from '../src/models/index.js';
import { getPeakSchedule, resolveWindow } from '../src/services/moveOutWeek.service.js';
import { createUser, authCookie } from './helpers.js';

// Dec 7 2026, noon in Champaign (CST, UTC-6).
const DEC_2026 = new Date('2026-12-07T18:00:00Z');

function makeJob(poster, date, overrides = {}) {
  return Job.create({
    poster: poster._id,
    title: 'Move boxes',
    type: 'hauling',
    date: new Date(date),
    estimatedHours: 2,
    helpersNeeded: 2,
    pickup: {
      address: '309 E Green St, Champaign',
      floor: 3,
      access: 'stairs',
      location: { type: 'Point', coordinates: [-88.234, 40.1103] },
    },
    dropoff: {
      address: '1 E Main St, Champaign',
      location: { type: 'Point', coordinates: [-88.2434, 40.1172] },
    },
    budgetPerHelper: 50,
    ...overrides,
  });
}

describe('resolveWindow', () => {
  it('returns the next move-out window in Champaign time', () => {
    const w = resolveWindow('move-out', DEC_2026);
    expect(w).toMatchObject({
      kind: 'move-out',
      label: 'Move-out week',
      firstDay: '2027-05-01',
      lastDay: '2027-05-20',
      active: false,
    });
    // May is CDT (UTC-5): midnight local = 05:00 UTC.
    expect(w.start.toISOString()).toBe('2027-05-01T05:00:00.000Z');
    expect(w.end.toISOString()).toBe('2027-05-21T05:00:00.000Z');
  });

  it('defaults to the window that is happening now, else the next one', () => {
    expect(resolveWindow(undefined, new Date('2027-05-10T15:00:00Z'))).toMatchObject({
      kind: 'move-out',
      active: true,
      firstDay: '2027-05-01',
    });
    expect(resolveWindow(undefined, new Date('2027-06-01T15:00:00Z'))).toMatchObject({
      kind: 'move-in',
      active: false,
      firstDay: '2027-08-10',
      lastDay: '2027-08-31',
    });
    expect(resolveWindow(undefined, DEC_2026).kind).toBe('move-out');
  });

  it('moves to next year once this year’s window is over', () => {
    expect(resolveWindow('move-in', DEC_2026).firstDay).toBe('2027-08-10');
    expect(resolveWindow('move-out', new Date('2027-05-25T15:00:00Z')).firstDay).toBe('2028-05-01');
  });
});

describe('getPeakSchedule', () => {
  it('groups upcoming open and confirmed jobs by Champaign day with open spots', async () => {
    const poster = await createUser();
    const me = await createUser();
    const helper = await createUser();

    // May 2, 11:30 PM CDT = May 3 04:30 UTC — must group under May 2.
    const late = await makeJob(poster, '2027-05-03T04:30:00Z', { title: 'Late night' });
    const early = await makeJob(poster, '2027-05-02T14:00:00Z', {
      title: 'Morning',
      acceptedHelpers: [helper._id],
    });
    const full = await makeJob(poster, '2027-05-05T15:00:00Z', {
      status: 'confirmed',
      helpersNeeded: 1,
      acceptedHelpers: [helper._id],
    });
    const mine = await makeJob(me, '2027-05-05T18:00:00Z', { title: 'Mine', helpersNeeded: 3 });
    // Excluded: cancelled, completed, and outside the window.
    await makeJob(poster, '2027-05-04T15:00:00Z', { status: 'cancelled' });
    await makeJob(poster, '2027-05-04T15:00:00Z', { status: 'completed' });
    await makeJob(poster, '2027-05-22T15:00:00Z');
    await makeJob(poster, '2027-04-30T15:00:00Z');

    const result = await getPeakSchedule(me._id, { window: 'move-out' }, DEC_2026);

    expect(result.window.kind).toBe('move-out');
    expect(result.days.map((d) => d.day)).toEqual(['2027-05-02', '2027-05-05']);

    const [may2, may5] = result.days;
    expect(may2.jobs.map((j) => j.id)).toEqual([early.id, late.id]);
    expect(may2.openSpots).toBe(1 + 2);
    expect(may2.jobs[0]).toMatchObject({ spotsFilled: 1, openSpots: 1, payPerHour: 25 });

    expect(may5.jobs.map((j) => j.id)).toEqual([full.id, mine.id]);
    expect(may5.jobs[0]).toMatchObject({ status: 'confirmed', openSpots: 0, isOwn: false });
    expect(may5.jobs[1]).toMatchObject({ isOwn: true, openSpots: 3 });
    expect(may5.jobs[1].poster).toMatchObject({ name: me.name });

    expect(result.totals).toEqual({ jobs: 4, openSpots: 6, fullJobs: 1 });
  });

  it('hides jobs that already started during an active window', async () => {
    const poster = await createUser();
    const now = new Date('2027-05-10T15:00:00Z');
    await makeJob(poster, '2027-05-09T15:00:00Z');
    const upcoming = await makeJob(poster, '2027-05-11T15:00:00Z');

    const result = await getPeakSchedule(poster._id, {}, now);
    expect(result.window.active).toBe(true);
    expect(result.days.flatMap((d) => d.jobs.map((j) => j.id))).toEqual([upcoming.id]);
  });
});

describe('GET /api/move-out-week', () => {
  it('requires login', async () => {
    const res = await request(createApp()).get('/api/move-out-week');
    expect(res.status).toBe(401);
  });

  it('returns the requested window', async () => {
    const me = await createUser();
    const res = await request(createApp())
      .get('/api/move-out-week?window=move-in')
      .set('Cookie', authCookie(me));
    expect(res.status).toBe(200);
    expect(res.body.window).toMatchObject({ kind: 'move-in', label: 'Move-in week' });
    expect(res.body.days).toEqual([]);
    expect(res.body.totals).toEqual({ jobs: 0, openSpots: 0, fullJobs: 0 });
  });

  it('rejects an unknown window', async () => {
    const me = await createUser();
    const res = await request(createApp())
      .get('/api/move-out-week?window=finals')
      .set('Cookie', authCookie(me));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBeDefined();
  });
});
