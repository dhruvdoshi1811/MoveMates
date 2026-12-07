import mongoose from 'mongoose';
import { Job, JOB_STATUSES } from '../models/Job.js';
import { Offer } from '../models/Offer.js';
import { Review } from '../models/Review.js';
import { PUBLIC_USER_FIELDS, User } from '../models/User.js';
import { HttpError } from '../middleware/error.js';
import { notify } from './notifications.service.js';

// ---- Anshul: poster dashboard, applicants, accept/decline + auto-fill, start/complete, crew ----

const PERSON_FIELDS = `${PUBLIC_USER_FIELDS} helperProfile.skills`;

const STATUS_LABELS = {
  open: 'open',
  confirmed: 'confirmed',
  in_progress: 'in progress',
  completed: 'completed',
  cancelled: 'cancelled',
};

const round2 = (n) => Math.round(n * 100) / 100;
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** Public summary of a user for applicant cards, crew lists and reviews. */
export function personSummary(user) {
  if (!user) return null;
  return {
    id: String(user._id),
    name: user.name,
    avatarUrl: user.avatarUrl || '',
    ratingAsHelper: user.ratingAsHelper || { avg: 0, count: 0 },
    ratingAsPoster: user.ratingAsPoster || { avg: 0, count: 0 },
    jobsCompleted: user.jobsCompleted || 0,
    vehicle: user.helperProfile?.vehicle || 'none',
    skills: user.helperProfile?.skills || [],
  };
}

function jobNotFound() {
  return new HttpError(404, 'JOB_NOT_FOUND', 'That job does not exist.');
}

async function loadOwnJob(jobId, posterId, action) {
  const job = await Job.findById(jobId);
  if (!job) throw jobNotFound();
  if (!job.poster.equals(posterId)) {
    throw new HttpError(403, 'FORBIDDEN', `Only the person who posted this job can ${action}.`);
  }
  return job;
}

/** Loads an offer and its job, and checks the caller posted that job. */
async function loadOfferForPoster(offerId, posterId, action) {
  const offer = await Offer.findById(offerId);
  if (!offer) throw new HttpError(404, 'OFFER_NOT_FOUND', 'That application does not exist.');
  const job = await loadOwnJob(offer.job, posterId, action);
  return { offer, job };
}

function offerNotPending(offer) {
  const why = {
    accepted: 'You already accepted this helper.',
    declined: 'You already declined this application.',
    withdrawn: 'This helper withdrew their application.',
  };
  return new HttpError(
    409,
    'OFFER_NOT_PENDING',
    why[offer.status] || 'This application is no longer pending.',
  );
}

// ---------------------------------------------------------------- my posted jobs

/** The poster's jobs grouped by status, each with applicant count and spots filled. */
export async function listPostedJobs(posterId) {
  const poster = new mongoose.Types.ObjectId(String(posterId));
  const jobs = await Job.find({ poster }).sort({ date: 1, _id: 1 });

  const counts = await Offer.aggregate([
    { $match: { job: { $in: jobs.map((j) => j._id) }, status: { $in: ['pending', 'accepted'] } } },
    {
      $group: {
        _id: '$job',
        pending: { $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] } },
      },
    },
  ]);
  const pendingByJob = new Map(counts.map((c) => [String(c._id), c.pending]));

  const groups = Object.fromEntries(JOB_STATUSES.map((s) => [s, []]));
  for (const job of jobs) {
    const json = job.toJSON();
    delete json.acceptedHelpers;
    groups[job.status].push({
      ...json,
      applicantCount: pendingByJob.get(job.id) || 0,
      spotsFilled: job.acceptedHelpers.length,
      payPerHour: round2(job.budgetPerHelper / job.estimatedHours),
    });
  }
  // Finished jobs read best newest first.
  groups.completed.reverse();
  groups.cancelled.reverse();

  return { groups, total: jobs.length };
}

// ---------------------------------------------------------------- applicants

/** Applicants for a job (withdrawn ones hidden), oldest first, with helper summaries. */
export async function listJobOffers(jobId, posterId) {
  const job = await loadOwnJob(jobId, posterId, 'see its applicants');
  const offers = await Offer.find({ job: job._id, status: { $ne: 'withdrawn' } })
    .sort({ createdAt: 1, _id: 1 })
    .populate('helper', PERSON_FIELDS);

  const items = offers.map((offer) => ({
    ...offer.toJSON(),
    helper: personSummary(offer.helper),
  }));
  return { items, total: items.length, page: 1, pageSize: items.length };
}

// ---------------------------------------------------------------- accept / decline

/**
 * Accept a pending offer. Atomic: the helper is pushed onto acceptedHelpers only while the
 * job is open and has a free spot, so two accepts racing for the last spot can't over-fill.
 * When the last spot fills, the job becomes `confirmed` and every other pending offer is
 * declined. Returns { offer, job }.
 */
export async function acceptOffer(offerId, posterId) {
  const { offer, job } = await loadOfferForPoster(offerId, posterId, 'accept helpers');
  if (offer.status !== 'pending') throw offerNotPending(offer);
  if (job.status !== 'open') {
    throw new HttpError(
      409,
      'JOB_NOT_OPEN',
      `This job is ${STATUS_LABELS[job.status]}, so you can't accept more helpers.`,
    );
  }

  const withHelper = await Job.findOneAndUpdate(
    {
      _id: job._id,
      status: 'open',
      acceptedHelpers: { $ne: offer.helper },
      $expr: { $lt: [{ $size: '$acceptedHelpers' }, '$helpersNeeded'] },
    },
    { $push: { acceptedHelpers: offer.helper } },
    { returnDocument: 'after' },
  );
  if (!withHelper) {
    throw new HttpError(409, 'JOB_FULL', 'All spots on this job are already filled.');
  }

  const accepted = await Offer.findOneAndUpdate(
    { _id: offer._id, status: 'pending' },
    { $set: { status: 'accepted' } },
    { returnDocument: 'after' },
  );
  if (!accepted) {
    // The helper withdrew while we were filling the spot: give the spot back.
    await Job.updateOne({ _id: job._id }, { $pull: { acceptedHelpers: offer.helper } });
    throw offerNotPending(await Offer.findById(offer._id));
  }

  await notify(offer.helper, {
    type: 'offer_accepted',
    message: `You're on the crew for "${job.title}"!`,
    link: `/jobs/${job.id}`,
  });

  let current = withHelper;
  if (withHelper.acceptedHelpers.length >= withHelper.helpersNeeded) {
    const confirmed = await Job.findOneAndUpdate(
      { _id: job._id, status: 'open' },
      { $set: { status: 'confirmed' } },
      { returnDocument: 'after' },
    );
    if (confirmed) {
      current = confirmed;
      await closeApplications(confirmed);
    }
  }

  return { offer: accepted, job: current };
}

/** After a job fills: decline remaining applicants and tell everyone. */
async function closeApplications(job) {
  const leftover = await Offer.find({ job: job._id, status: 'pending' }).select('helper');
  if (leftover.length) {
    await Offer.updateMany(
      { _id: { $in: leftover.map((o) => o._id) }, status: 'pending' },
      { $set: { status: 'declined' } },
    );
    await notify(
      leftover.map((o) => o.helper),
      {
        type: 'offer_declined',
        message: `"${job.title}" is now full. The poster went with other helpers this time.`,
        link: '/applications?tab=past',
      },
    );
  }
  await notify(job.acceptedHelpers, {
    type: 'job_confirmed',
    message: `"${job.title}" is confirmed: all ${plural(job.helpersNeeded, 'helper')} are in.`,
    link: `/jobs/${job.id}`,
  });
}

/** Decline a pending offer and let the helper know. */
export async function declineOffer(offerId, posterId) {
  const { offer, job } = await loadOfferForPoster(offerId, posterId, 'decline applications');
  if (offer.status !== 'pending') throw offerNotPending(offer);

  const declined = await Offer.findOneAndUpdate(
    { _id: offer._id, status: 'pending' },
    { $set: { status: 'declined' } },
    { returnDocument: 'after' },
  );
  if (!declined) throw offerNotPending(await Offer.findById(offer._id));

  await notify(offer.helper, {
    type: 'offer_declined',
    message: `The poster went with other helpers for "${job.title}".`,
    link: '/applications?tab=past',
  });
  return declined;
}

// ---------------------------------------------------------------- start / complete

const TRANSITIONS = {
  start: { from: 'confirmed', to: 'in_progress', stamp: 'startedAt', verb: 'started' },
  complete: { from: 'in_progress', to: 'completed', stamp: 'completedAt', verb: 'completed' },
};

function invalidTransition(job, action) {
  const need = {
    start: 'Jobs can be started once every helper spot is filled.',
    complete: 'Start the job before marking it complete.',
  };
  const message =
    job.status === TRANSITIONS[action].to
      ? `This job is already ${STATUS_LABELS[job.status]}.`
      : `This job is ${STATUS_LABELS[job.status]}. ${need[action]}`;
  return new HttpError(400, 'INVALID_TRANSITION', message);
}

async function transition(jobId, posterId, action) {
  const { from, to, stamp } = TRANSITIONS[action];
  const job = await loadOwnJob(jobId, posterId, `${action} it`);
  if (job.status !== from) throw invalidTransition(job, action);

  const updated = await Job.findOneAndUpdate(
    { _id: job._id, status: from },
    { $set: { status: to, [stamp]: new Date() } },
    { returnDocument: 'after' },
  );
  if (!updated) throw invalidTransition(await Job.findById(job._id), action);
  return updated;
}

/** confirmed -> in_progress (the helpers arrived). Notifies the crew. */
export async function startJob(jobId, posterId) {
  const job = await transition(jobId, posterId, 'start');
  await notify(job.acceptedHelpers, {
    type: 'job_started',
    message: `"${job.title}" has started.`,
    link: `/jobs/${job.id}`,
  });
  return job;
}

/** in_progress -> completed. Counts the job for poster + crew and asks the crew for reviews. */
export async function completeJob(jobId, posterId) {
  const job = await transition(jobId, posterId, 'complete');
  await User.updateMany(
    { _id: { $in: [job.poster, ...job.acceptedHelpers] } },
    { $inc: { jobsCompleted: 1 } },
  );
  await notify(job.acceptedHelpers, {
    type: 'job_completed',
    message: `"${job.title}" is complete. Thanks for helping! Rate your poster.`,
    link: `/my-jobs/${job.id}/review`,
  });
  return job;
}

// ---------------------------------------------------------------- crew

/**
 * Poster + accepted helpers for a job, for anyone on it. Also returns which crew members the
 * viewer has already reviewed, so the review page can skip them.
 */
export async function getCrew(jobId, viewerId) {
  const job = await Job.findById(jobId);
  if (!job) throw jobNotFound();

  const isPoster = job.poster.equals(viewerId);
  const isHelper = job.acceptedHelpers.some((h) => h.equals(viewerId));
  if (!isPoster && !isHelper) {
    throw new HttpError(403, 'FORBIDDEN', 'Only the poster and accepted helpers can see the crew.');
  }

  const [poster, offers, reviews] = await Promise.all([
    User.findById(job.poster).select(PERSON_FIELDS),
    Offer.find({ job: job._id, status: 'accepted' }).populate('helper', PERSON_FIELDS),
    Review.find({ job: job._id, reviewer: viewerId }).select('reviewee'),
  ]);

  const order = new Map(job.acceptedHelpers.map((id, i) => [String(id), i]));
  const helpers = offers
    .filter((o) => o.helper)
    .sort((a, b) => order.get(String(a.helper._id)) - order.get(String(b.helper._id)))
    .map((o) => ({
      ...personSummary(o.helper),
      // Prices are between the poster and each helper.
      ...(isPoster || o.helper._id.equals(viewerId) ? { price: o.price } : {}),
    }));

  return {
    job: { id: job.id, title: job.title, status: job.status, date: job.date },
    viewerRole: isPoster ? 'poster' : 'helper',
    poster: personSummary(poster),
    helpers,
    reviewedByMe: reviews.map((r) => String(r.reviewee)),
  };
}
