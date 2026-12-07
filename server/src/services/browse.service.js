import mongoose from 'mongoose';
import { Job } from '../models/Job.js';
import { Offer } from '../models/Offer.js';
import { PUBLIC_USER_FIELDS, User } from '../models/User.js';
import { HttpError } from '../middleware/error.js';

// ---- Atharva: job feed (browse + filters) and job detail ----

export const CAMPUS = { lat: 40.1092, lng: -88.2272 };
export const CAMPUS_TZ = 'America/Chicago';
const METERS_PER_MILE = 1609.344;
const DAY_MS = 24 * 60 * 60 * 1000;

const round = (n, places) => Math.round(n * 10 ** places) / 10 ** places;
const payPerHourOf = (job) => round(job.budgetPerHelper / job.estimatedHours, 2);

/** Minutes that `timeZone` is ahead of UTC at `date` (negative for Champaign). */
function tzOffsetMinutes(date, timeZone) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
      .formatToParts(date)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    Number(parts.hour),
    Number(parts.minute),
    Number(parts.second),
  );
  return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000);
}

/** Midnight at the end of `now`'s day on campus (as a UTC Date). */
export function endOfCampusDay(now = new Date()) {
  const offset = tzOffsetMinutes(now, CAMPUS_TZ);
  const local = new Date(now.getTime() + offset * 60000);
  const localMidnight = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() + 1,
  );
  // Re-check the offset at that midnight in case DST changes today.
  const guess = new Date(localMidnight - offset * 60000);
  return new Date(localMidnight - tzOffsetMinutes(guess, CAMPUS_TZ) * 60000);
}

/** Upper bound on job start time for a date filter, or null for "all". */
function dateCeiling(dateRange, now) {
  if (dateRange === 'today') return endOfCampusDay(now);
  if (dateRange === 'week') return new Date(now.getTime() + 7 * DAY_MS);
  return null;
}

const SORTS = {
  soonest: { date: 1, _id: 1 },
  pay: { payPerHour: -1, date: 1, _id: 1 },
  distance: { distanceMeters: 1, date: 1, _id: 1 },
};

function posterSummary(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    avatarUrl: user.avatarUrl || '',
    ratingAsPoster: user.ratingAsPoster || { avg: 0, count: 0 },
    jobsCompleted: user.jobsCompleted || 0,
  };
}

/**
 * Open jobs (excluding the viewer's own), nearest-first data via $geoNear so distance can be
 * filtered and sorted on. Returns { items, total, page, pageSize }.
 */
export async function listJobs(viewerId, q, now = new Date()) {
  const match = {
    status: 'open',
    poster: { $ne: new mongoose.Types.ObjectId(String(viewerId)) },
    date: { $gte: now },
  };
  const ceiling = dateCeiling(q.dateRange, now);
  if (ceiling) match.date.$lt = ceiling;
  if (q.types?.length) match.type = { $in: q.types };
  if (q.vehicle) match.vehicleNeeded = true;

  const geoNear = {
    near: { type: 'Point', coordinates: [q.lng, q.lat] },
    distanceField: 'distanceMeters',
    key: 'pickup.location',
    spherical: true,
    query: match,
  };
  if (q.maxDistance) geoNear.maxDistance = q.maxDistance * METERS_PER_MILE;

  const pipeline = [
    { $geoNear: geoNear },
    {
      $addFields: {
        payPerHour: { $divide: ['$budgetPerHelper', '$estimatedHours'] },
        spotsFilled: { $size: { $ifNull: ['$acceptedHelpers', []] } },
      },
    },
  ];
  if (q.minPay) pipeline.push({ $match: { payPerHour: { $gte: q.minPay } } });
  pipeline.push(
    { $sort: SORTS[q.sort] },
    {
      $facet: {
        items: [{ $skip: (q.page - 1) * q.pageSize }, { $limit: q.pageSize }],
        total: [{ $count: 'n' }],
      },
    },
  );

  const [result] = await Job.aggregate(pipeline);
  const docs = result.items;
  const posters = await User.find({ _id: { $in: [...new Set(docs.map((d) => String(d.poster)))] } })
    .select(PUBLIC_USER_FIELDS)
    .lean();
  const posterById = new Map(posters.map((u) => [String(u._id), u]));

  const items = docs.map((doc) => ({
    ...Job.hydrate(doc).toJSON(),
    poster: posterSummary(posterById.get(String(doc.poster))),
    distanceMiles: round(doc.distanceMeters / METERS_PER_MILE, 1),
    payPerHour: round(doc.payPerHour, 2),
    spotsFilled: doc.spotsFilled,
  }));

  return { items, total: result.total[0]?.n ?? 0, page: q.page, pageSize: q.pageSize };
}

/** Job detail for any logged-in user, with poster summary, spots filled and the viewer's offer. */
export async function getJobDetail(jobId, viewerId) {
  const job = await Job.findById(jobId).populate('poster', PUBLIC_USER_FIELDS);
  if (!job) throw new HttpError(404, 'JOB_NOT_FOUND', 'That job does not exist.');

  const posterId = job.poster?._id ?? job.populated('poster');
  const [jobsPosted, myOffer] = await Promise.all([
    Job.countDocuments({ poster: posterId, status: { $ne: 'cancelled' } }),
    Offer.findOne({ job: job._id, helper: viewerId }),
  ]);

  return {
    ...job.toJSON(),
    poster: job.poster ? { ...posterSummary(job.poster), jobsPosted } : null,
    payPerHour: payPerHourOf(job),
    spotsFilled: job.acceptedHelpers.length,
    isOwner: Boolean(posterId && posterId.equals(viewerId)),
    myOffer: myOffer ? myOffer.toJSON() : null,
  };
}
