// Builds and removes the demo marketplace. Used by scripts/seed.js and tests/seed.test.js.
//
// Demo users are marked by a googleId that starts with DEMO_GOOGLE_ID_PREFIX. Nobody can sign
// in as them (Google ids never look like that), and clearDemoData() only ever deletes users
// with that prefix plus the jobs, offers, reviews and notifications that belong to them.
import mongoose from 'mongoose';
import { User, Job, Offer, Review, Notification } from '../src/models/index.js';
import { resolveWindow } from '../src/services/moveOutWeek.service.js';
import { campusMidnight, campusParts } from '../src/utils/campusTime.js';
import { DEMO_USERS, DEMO_JOBS, PLACES } from './demoData.js';

export const DEMO_GOOGLE_ID_PREFIX = 'seed:';
export const DEMO_EMAIL_DOMAIN = 'demo.movemates.invalid';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const TIME_ZONE = 'America/Chicago';
const demoUserFilter = { googleId: { $regex: `^${DEMO_GOOGLE_ID_PREFIX}` } };

/** Minutes that Champaign time is ahead of UTC at `date` (negative). */
function campusOffsetMinutes(date) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone: TIME_ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hour: 'numeric',
      minute: 'numeric',
    })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((asUtc - Math.floor(date.getTime() / 60000) * 60000) / 60000);
}

/** `hour`:00 Champaign time, `day` days after today's Champaign date. */
function campusDate(now, day, hour) {
  const offset = campusOffsetMinutes(now);
  const local = new Date(now.getTime() + offset * 60000); // wall clock as if UTC
  const wall = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + day,
    hour,
  );
  return new Date(wall - campusOffsetMinutes(new Date(wall)) * 60000);
}

function jobDate(spec, now) {
  if (spec.inHours !== undefined) {
    // Round to the next quarter hour so it reads like a real start time.
    const t = now.getTime() + spec.inHours * HOUR_MS;
    return new Date(Math.ceil(t / (15 * 60000)) * 15 * 60000);
  }
  if (spec.peakDay !== undefined) return peakDate(spec, now);
  return campusDate(now, spec.day, spec.hour);
}

/** `peakDay` days into the next move-out week; during the week itself, counted from tomorrow. */
function peakDate(spec, now) {
  const w = resolveWindow('move-out', now);
  const [year, month, first] = w.firstDay.split('-').map(Number);
  const last = Number(w.lastDay.split('-')[2]);
  let day = first + spec.peakDay;
  if (w.active) {
    const today = campusParts(now).day;
    day = Math.min(today + 1 + spec.peakDay, last);
  }
  return new Date(campusMidnight(year, month, day).getTime() + spec.hour * HOUR_MS);
}

function place([key, floor, access]) {
  const p = PLACES[key];
  if (!p) throw new Error(`Unknown demo place "${key}"`);
  return {
    address: p.address,
    floor,
    access,
    location: { type: 'Point', coordinates: p.coordinates },
  };
}

function slug(name) {
  return name
    .toLowerCase()
    .replace(/[^a-z]+/g, '.')
    .replace(/^\.|\.$/g, '');
}

export async function hasDemoData() {
  return (await User.countDocuments(demoUserFilter)) > 0;
}

/** Deletes demo users and everything attached to them. Real accounts are never touched. */
export async function clearDemoData() {
  const userIds = (await User.find(demoUserFilter).select('_id')).map((u) => u._id);
  const jobIds = (await Job.find({ poster: { $in: userIds } }).select('_id')).map((j) => j._id);

  const [offers, reviews, notifications, jobs, users] = await Promise.all([
    Offer.deleteMany({ $or: [{ job: { $in: jobIds } }, { helper: { $in: userIds } }] }),
    Review.deleteMany({
      $or: [
        { job: { $in: jobIds } },
        { reviewer: { $in: userIds } },
        { reviewee: { $in: userIds } },
      ],
    }),
    Notification.deleteMany({ user: { $in: userIds } }),
    Job.deleteMany({ _id: { $in: jobIds } }),
    User.deleteMany({ _id: { $in: userIds } }),
  ]);
  return {
    users: users.deletedCount,
    jobs: jobs.deletedCount,
    offers: offers.deletedCount,
    reviews: reviews.deletedCount,
    notifications: notifications.deletedCount,
  };
}

/** Inserts the demo marketplace. Throws if demo data is already there (use clearDemoData first). */
export async function seedDemoData({ now = new Date() } = {}) {
  if (await hasDemoData()) {
    throw new Error('Demo data is already seeded. Run with --reset to replace it.');
  }

  const ids = Object.fromEntries(DEMO_USERS.map((u) => [u.key, new mongoose.Types.ObjectId()]));
  const users = DEMO_USERS.map((u) => {
    const hp = u.helperProfile;
    return {
      _id: ids[u.key],
      googleId: `${DEMO_GOOGLE_ID_PREFIX}${u.key}`,
      email: `${slug(u.name)}@${DEMO_EMAIL_DOMAIN}`,
      name: u.name,
      role: u.role,
      onboarded: true,
      helperProfile: {
        skills: hp.skills,
        vehicle: hp.vehicle,
        hourlyRate: hp.hourlyRate,
        availability: { days: hp.days, preferredHours: hp.preferredHours },
        bio: u.bio,
      },
      ratingAsHelper: { avg: 0, count: 0 },
      ratingAsPoster: { avg: 0, count: 0 },
      jobsCompleted: 0,
    };
  });
  const userById = new Map(users.map((u) => [String(u._id), u]));

  const jobs = [];
  const offers = [];
  const reviews = [];

  DEMO_JOBS.forEach((spec, index) => {
    const jobId = new mongoose.Types.ObjectId();
    const posterId = ids[spec.poster];
    const date = jobDate(spec, now);
    // Listings were posted a few days before (or, for soon jobs, a few hours before) now.
    const postedAt = new Date(Math.min(now.getTime(), date.getTime()) - (2 + (index % 5)) * DAY_MS);

    const accepted = [];
    spec.offers.forEach(([helperKey, status, price, message], i) => {
      const helperId = ids[helperKey];
      if (!helperId) throw new Error(`Unknown demo user "${helperKey}"`);
      const finalPrice = price ?? spec.budget;
      const helper = userById.get(String(helperId));
      if (status === 'accepted') accepted.push(helperId);
      const at = new Date(postedAt.getTime() + (i + 1) * 3 * HOUR_MS);
      offers.push({
        job: jobId,
        helper: helperId,
        price: finalPrice,
        isCounterOffer: finalPrice !== spec.budget,
        message: message || '',
        hasVehicle: spec.vehicleNeeded ? helper.helperProfile.vehicle !== 'none' : false,
        canDoStairs: [spec.pickup, spec.dropoff].some(([, , access]) => access === 'stairs'),
        status,
        createdAt: at,
        updatedAt: at,
      });
    });

    const job = {
      _id: jobId,
      poster: posterId,
      title: spec.title,
      type: spec.type,
      date,
      estimatedHours: spec.hours,
      helpersNeeded: spec.helpersNeeded,
      pickup: place(spec.pickup),
      dropoff: place(spec.dropoff),
      items: spec.items,
      photos: [],
      vehicleNeeded: Boolean(spec.vehicleNeeded),
      budgetPerHelper: spec.budget,
      notes: spec.notes || '',
      status: spec.status,
      acceptedHelpers: accepted,
      createdAt: postedAt,
      updatedAt: postedAt,
    };
    if (['in_progress', 'completed'].includes(spec.status)) job.startedAt = date;
    if (spec.status === 'completed') {
      job.completedAt = new Date(date.getTime() + spec.hours * HOUR_MS);
    }
    jobs.push(job);

    if (spec.status === 'completed') {
      const crewIds = [posterId, ...accepted];
      for (const id of crewIds) userById.get(String(id)).jobsCompleted += 1;

      const reviewedAt = (i) => new Date(job.completedAt.getTime() + (i + 2) * HOUR_MS);
      const { toHelpers = [], fromHelpers = [] } = spec.reviews || {};
      accepted.forEach((helperId, i) => {
        if (toHelpers[i]) {
          const [rating, comment] = toHelpers[i];
          reviews.push({
            job: jobId,
            reviewer: posterId,
            reviewee: helperId,
            direction: 'poster_to_helper',
            rating,
            comment,
            createdAt: reviewedAt(i),
            updatedAt: reviewedAt(i),
          });
        }
        if (fromHelpers[i]) {
          const [rating, comment] = fromHelpers[i];
          reviews.push({
            job: jobId,
            reviewer: helperId,
            reviewee: posterId,
            direction: 'helper_to_poster',
            rating,
            comment,
            createdAt: reviewedAt(i + 1),
            updatedAt: reviewedAt(i + 1),
          });
        }
      });
    }
  });

  // Ratings use the same rounding as reviews.service.js (2 decimals).
  for (const user of users) {
    for (const [direction, field] of [
      ['poster_to_helper', 'ratingAsHelper'],
      ['helper_to_poster', 'ratingAsPoster'],
    ]) {
      const mine = reviews.filter((r) => r.reviewee.equals(user._id) && r.direction === direction);
      if (mine.length) {
        const avg = mine.reduce((sum, r) => sum + r.rating, 0) / mine.length;
        user[field] = { avg: Math.round(avg * 100) / 100, count: mine.length };
      }
    }
  }

  // timestamps: false keeps the back-dated createdAt values above.
  await User.insertMany(users);
  await Job.insertMany(jobs, { timestamps: false });
  await Offer.insertMany(offers, { timestamps: false });
  await Review.insertMany(reviews, { timestamps: false });

  return {
    users: users.length,
    jobs: jobs.length,
    offers: offers.length,
    reviews: reviews.length,
  };
}
