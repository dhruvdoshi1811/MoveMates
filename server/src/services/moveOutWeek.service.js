// Move-out week mode: upcoming jobs in a peak window, grouped by Champaign day, with the
// open spots on each day so helpers can see where they're needed most.
// Peak windows come from pricing.service.js so the price bump and this page always agree.
import { Job } from '../models/Job.js';
import { PUBLIC_USER_FIELDS } from '../models/User.js';
import { PEAK_WINDOWS } from './pricing.service.js';
import { campusDayKey, campusMidnight, campusParts, dayKey } from '../utils/campusTime.js';

/** 'move-out week' -> { kind: 'move-out', label: 'Move-out week', ... } */
export const WINDOWS = PEAK_WINDOWS.map((w) => ({
  ...w,
  kind: w.label.replace(/ week$/, ''),
  title: w.label.charAt(0).toUpperCase() + w.label.slice(1),
}));
export const WINDOW_KINDS = WINDOWS.map((w) => w.kind);

const VISIBLE_STATUSES = ['open', 'confirmed'];

function windowInYear(w, year, now) {
  const start = campusMidnight(year, w.month, w.from);
  const end = campusMidnight(year, w.month, w.to + 1);
  return {
    kind: w.kind,
    label: w.title,
    start,
    end,
    active: start <= now && now < end,
    firstDay: dayKey(year, w.month, w.from),
    lastDay: dayKey(year, w.month, w.to),
  };
}

/** This year's window if it hasn't ended yet, otherwise next year's. */
function upcoming(w, now) {
  const { year } = campusParts(now);
  const thisYear = windowInYear(w, year, now);
  return thisYear.end > now ? thisYear : windowInYear(w, year + 1, now);
}

/**
 * The window to show. `kind` picks one ('move-out' | 'move-in'); without it, the window
 * happening now, or else the one that starts soonest.
 */
export function resolveWindow(kind, now = new Date()) {
  if (kind) {
    const w = WINDOWS.find((x) => x.kind === kind);
    if (!w) throw new Error(`Unknown window "${kind}"`);
    return upcoming(w, now);
  }
  const all = WINDOWS.map((w) => upcoming(w, now));
  return all.find((w) => w.active) || all.sort((a, b) => a.start - b.start)[0];
}

function toItem(job, viewerId) {
  const spotsFilled = job.acceptedHelpers.length;
  const poster = job.poster;
  return {
    id: job.id,
    title: job.title,
    type: job.type,
    status: job.status,
    date: job.date,
    estimatedHours: job.estimatedHours,
    helpersNeeded: job.helpersNeeded,
    spotsFilled,
    openSpots: job.status === 'open' ? Math.max(0, job.helpersNeeded - spotsFilled) : 0,
    budgetPerHelper: job.budgetPerHelper,
    payPerHour: Math.round((job.budgetPerHelper / job.estimatedHours) * 100) / 100,
    vehicleNeeded: job.vehicleNeeded,
    pickup: { address: job.pickup.address, floor: job.pickup.floor, access: job.pickup.access },
    isOwn: Boolean(poster?._id?.equals(viewerId)),
    poster: poster
      ? {
          id: String(poster._id),
          name: poster.name,
          avatarUrl: poster.avatarUrl || '',
          ratingAsPoster: poster.ratingAsPoster || { avg: 0, count: 0 },
        }
      : null,
  };
}

/**
 * { window, days: [{ day: 'YYYY-MM-DD', openSpots, jobs }], totals: { jobs, openSpots, fullJobs } }
 * Only days that have jobs are listed. Jobs that already started are left out.
 */
export async function getPeakSchedule(viewerId, { window } = {}, now = new Date()) {
  const w = resolveWindow(window, now);
  const from = w.start > now ? w.start : now;

  const jobs = await Job.find({
    status: { $in: VISIBLE_STATUSES },
    date: { $gte: from, $lt: w.end },
  })
    .sort({ date: 1, _id: 1 })
    .populate('poster', PUBLIC_USER_FIELDS);

  const byDay = new Map();
  for (const job of jobs) {
    const key = campusDayKey(job.date);
    if (!byDay.has(key)) byDay.set(key, { day: key, openSpots: 0, jobs: [] });
    const item = toItem(job, viewerId);
    const day = byDay.get(key);
    day.jobs.push(item);
    day.openSpots += item.openSpots;
  }
  const days = [...byDay.values()];
  const items = days.flatMap((d) => d.jobs);

  return {
    window: w,
    days,
    totals: {
      jobs: items.length,
      openSpots: items.reduce((sum, j) => sum + j.openSpots, 0),
      fullJobs: items.filter((j) => j.openSpots === 0).length,
    },
  };
}
