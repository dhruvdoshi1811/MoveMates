import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { createApp } from '../src/app.js';
import { User, Job, Offer, Review, Notification } from '../src/models/index.js';
import { createUser, authCookie } from './helpers.js';
import {
  seedDemoData,
  clearDemoData,
  hasDemoData,
  DEMO_GOOGLE_ID_PREFIX,
} from '../scripts/seedDemo.js';
import { getPeakSchedule } from '../src/services/moveOutWeek.service.js';

const CAMPUS = { lat: 40.1092, lng: -88.2272 };

function milesFromCampus([lng, lat]) {
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat - CAMPUS.lat);
  const dLng = toRad(lng - CAMPUS.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(CAMPUS.lat)) * Math.cos(toRad(lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(a));
}

describe('demo seed data', () => {
  it('creates ~15 demo users and ~30 jobs covering every status and type', async () => {
    const summary = await seedDemoData();

    const users = await User.find();
    const jobs = await Job.find();
    expect(users).toHaveLength(15);
    expect(jobs).toHaveLength(31);
    expect(summary).toMatchObject({ users: 15, jobs: 31 });
    expect(users.every((u) => u.googleId.startsWith(DEMO_GOOGLE_ID_PREFIX))).toBe(true);
    expect(users.every((u) => u.onboarded)).toBe(true);

    const statuses = new Set(jobs.map((j) => j.status));
    expect([...statuses].sort()).toEqual(
      ['cancelled', 'completed', 'confirmed', 'in_progress', 'open'].sort(),
    );
    expect(new Set(jobs.map((j) => j.type)).size).toBe(4);
    expect(new Set(users.map((u) => u.helperProfile.vehicle)).size).toBe(4);
  });

  it('places every job around Champaign-Urbana and keeps open jobs in the future', async () => {
    await seedDemoData();
    const now = Date.now();
    for (const job of await Job.find()) {
      expect(milesFromCampus(job.pickup.location.coordinates)).toBeLessThan(8);
      expect(milesFromCampus(job.dropoff.location.coordinates)).toBeLessThan(8);
      if (['open', 'confirmed'].includes(job.status)) {
        expect(job.date.getTime()).toBeGreaterThan(now);
      }
      if (job.status === 'completed') expect(job.date.getTime()).toBeLessThan(now);
    }
  });

  it('keeps offers consistent with each job', async () => {
    await seedDemoData();
    const jobs = await Job.find();
    for (const job of jobs) {
      const offers = await Offer.find({ job: job._id });
      const accepted = offers.filter((o) => o.status === 'accepted').map((o) => String(o.helper));
      expect(accepted.sort()).toEqual(job.acceptedHelpers.map(String).sort());
      expect(offers.some((o) => o.helper.equals(job.poster))).toBe(false);
      for (const offer of offers) {
        expect(offer.isCounterOffer).toBe(offer.price !== job.budgetPerHelper);
      }

      if (['confirmed', 'in_progress', 'completed'].includes(job.status)) {
        expect(job.acceptedHelpers).toHaveLength(job.helpersNeeded);
        expect(offers.some((o) => o.status === 'pending')).toBe(false);
      }
      if (job.status === 'open') {
        expect(job.acceptedHelpers.length).toBeLessThan(job.helpersNeeded);
      }
      if (job.status === 'cancelled') expect(job.acceptedHelpers).toHaveLength(0);
      if (job.status === 'in_progress') expect(job.startedAt).toBeInstanceOf(Date);
      if (job.status === 'completed') expect(job.completedAt).toBeInstanceOf(Date);
    }
    // The feed needs applicants to show, including counter-offers.
    expect(await Offer.countDocuments({ status: 'pending' })).toBeGreaterThan(5);
    expect(await Offer.countDocuments({ isCounterOffer: true })).toBeGreaterThan(0);
  });

  it('only reviews completed jobs between poster and crew, and ratings/counts match', async () => {
    await seedDemoData();
    const reviews = await Review.find().populate('job');
    expect(reviews.length).toBeGreaterThan(10);

    for (const r of reviews) {
      const job = r.job;
      expect(job.status).toBe('completed');
      const crew = job.acceptedHelpers.map(String);
      if (r.direction === 'poster_to_helper') {
        expect(r.reviewer.equals(job.poster)).toBe(true);
        expect(crew).toContain(String(r.reviewee));
      } else {
        expect(r.reviewee.equals(job.poster)).toBe(true);
        expect(crew).toContain(String(r.reviewer));
      }
    }

    const completed = await Job.find({ status: 'completed' });
    for (const user of await User.find()) {
      for (const [direction, field] of [
        ['poster_to_helper', 'ratingAsHelper'],
        ['helper_to_poster', 'ratingAsPoster'],
      ]) {
        const mine = reviews.filter(
          (r) => r.reviewee.equals(user._id) && r.direction === direction,
        );
        const avg = mine.length
          ? Math.round((mine.reduce((s, r) => s + r.rating, 0) / mine.length) * 100) / 100
          : 0;
        expect(user[field].count).toBe(mine.length);
        expect(user[field].avg).toBeCloseTo(avg, 2);
      }
      const done = completed.filter(
        (j) => j.poster.equals(user._id) || j.acceptedHelpers.some((h) => h.equals(user._id)),
      ).length;
      expect(user.jobsCompleted).toBe(done);
    }
  });

  it('fills the next move-out week so the Move-out week page has jobs with open spots', async () => {
    await seedDemoData();
    const me = await createUser();
    const { days, totals } = await getPeakSchedule(me._id, { window: 'move-out' });
    expect(totals.jobs).toBeGreaterThanOrEqual(6);
    expect(totals.openSpots).toBeGreaterThan(0);
    expect(totals.fullJobs).toBeGreaterThan(0);
    expect(days.length).toBeGreaterThanOrEqual(3);
  });

  it('refuses to seed twice so data is not duplicated', async () => {
    await seedDemoData();
    expect(await hasDemoData()).toBe(true);
    await expect(seedDemoData()).rejects.toThrow(/already/i);
    expect(await User.countDocuments()).toBe(15);
  });

  it('reset removes demo data only and never touches real accounts', async () => {
    const real = await createUser({ name: 'Real Student' });
    const realJob = await Job.create({
      poster: real._id,
      title: 'Real job',
      type: 'packing',
      date: new Date(Date.now() + 86400000),
      estimatedHours: 2,
      helpersNeeded: 1,
      pickup: { address: 'A', location: { type: 'Point', coordinates: [-88.23, 40.11] } },
      dropoff: { address: 'B', location: { type: 'Point', coordinates: [-88.22, 40.1] } },
      budgetPerHelper: 40,
    });
    await Notification.create({ user: real._id, type: 'job_started', message: 'Hi' });

    await seedDemoData();
    const removed = await clearDemoData();
    expect(removed.users).toBe(15);

    expect(await User.find()).toHaveLength(1);
    expect(await User.findById(real._id)).not.toBeNull();
    expect(await Job.find()).toHaveLength(1);
    expect(await Job.findById(realJob._id)).not.toBeNull();
    expect(await Notification.countDocuments({ user: real._id })).toBe(1);
    expect(await Offer.countDocuments()).toBe(0);
    expect(await Review.countDocuments()).toBe(0);
    expect(await hasDemoData()).toBe(false);
  });

  it('shows seeded open jobs in the browse feed for a real user', async () => {
    await seedDemoData();
    const me = await createUser();
    const res = await request(createApp())
      .get('/api/jobs?dateRange=all')
      .set('Cookie', authCookie(me));
    expect(res.status).toBe(200);
    expect(res.body.total).toBe(await Job.countDocuments({ status: 'open' }));
    expect(res.body.total).toBeGreaterThanOrEqual(10);
  });
});
