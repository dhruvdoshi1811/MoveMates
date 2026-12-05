import { Job } from '../models/Job.js';
import { Offer } from '../models/Offer.js';
import { Notification } from '../models/Notification.js';
import { HttpError } from '../middleware/error.js';
import { geocode } from '../utils/geocode.js';

// ---- Soham: create / edit / cancel ----

const CANCELLABLE_STATUSES = ['open', 'confirmed'];
const STATUS_LABELS = {
  open: 'open',
  confirmed: 'confirmed',
  in_progress: 'in progress',
  completed: 'completed',
  cancelled: 'cancelled',
};

const sameAddress = (a = '', b = '') => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Adds a GeoJSON point to a place. Re-uses `previous`'s point when the address didn't change. */
async function withLocation(place, field, previous) {
  if (previous && sameAddress(previous.address, place.address)) {
    return { ...place, location: { type: 'Point', coordinates: [...previous.location.coordinates] } };
  }
  const { lat, lng } = await geocode(place.address, `${field}.address`);
  return { ...place, location: { type: 'Point', coordinates: [lng, lat] } };
}

async function loadOwnJob(jobId, userId, action) {
  const job = await Job.findById(jobId);
  if (!job) throw new HttpError(404, 'JOB_NOT_FOUND', 'That job does not exist.');
  if (!job.poster.equals(userId)) {
    throw new HttpError(403, 'FORBIDDEN', `Only the person who posted this job can ${action} it.`);
  }
  return job;
}

export async function createJob(posterId, data) {
  // Sequential on purpose: the geocoder allows one request per second anyway.
  const pickup = await withLocation(data.pickup, 'pickup');
  const dropoff = await withLocation(data.dropoff, 'dropoff');
  return Job.create({ ...data, pickup, dropoff, poster: posterId });
}

export async function updateJob(jobId, userId, changes) {
  const job = await loadOwnJob(jobId, userId, 'edit');
  if (job.status !== 'open') {
    throw new HttpError(
      409,
      'JOB_NOT_EDITABLE',
      `This job is ${STATUS_LABELS[job.status]}. Jobs can only be edited while they are open.`,
    );
  }

  const accepted = job.acceptedHelpers.length;
  if (changes.helpersNeeded !== undefined && changes.helpersNeeded <= accepted) {
    const message = `You've already accepted ${accepted} helper${accepted === 1 ? '' : 's'}, so you need at least ${accepted + 1}.`;
    throw new HttpError(400, 'HELPERS_BELOW_ACCEPTED', message, [
      { path: 'helpersNeeded', message },
    ]);
  }

  const set = { ...changes };
  if (changes.pickup) set.pickup = await withLocation(changes.pickup, 'pickup', job.pickup);
  if (changes.dropoff) set.dropoff = await withLocation(changes.dropoff, 'dropoff', job.dropoff);

  // Guard against a helper being accepted (or the job changing) while we were geocoding.
  const filter = { _id: job._id, status: 'open' };
  if (changes.helpersNeeded !== undefined) {
    filter[`acceptedHelpers.${changes.helpersNeeded - 1}`] = { $exists: false };
  }
  const updated = await Job.findOneAndUpdate(
    filter,
    { $set: set },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    throw new HttpError(
      409,
      'JOB_CHANGED',
      'This job changed while you were editing. Reload the page and try again.',
    );
  }
  return updated;
}

/** Soft cancel: status -> cancelled, pending offers -> declined, applicants + crew notified. */
export async function cancelJob(jobId, userId) {
  const job = await loadOwnJob(jobId, userId, 'cancel');
  if (!CANCELLABLE_STATUSES.includes(job.status)) {
    const message =
      job.status === 'cancelled'
        ? 'This job is already cancelled.'
        : `This job is ${STATUS_LABELS[job.status]} and can no longer be cancelled.`;
    throw new HttpError(409, 'JOB_NOT_CANCELLABLE', message);
  }

  const cancelled = await Job.findOneAndUpdate(
    { _id: job._id, status: { $in: CANCELLABLE_STATUSES } },
    { $set: { status: 'cancelled' } },
    { returnDocument: 'after' },
  );
  if (!cancelled) {
    throw new HttpError(409, 'JOB_CHANGED', 'This job just changed. Reload the page and try again.');
  }

  const affected = await Offer.find({
    job: job._id,
    status: { $in: ['pending', 'accepted'] },
  }).select('helper');
  await Offer.updateMany({ job: job._id, status: 'pending' }, { $set: { status: 'declined' } });
  if (affected.length) {
    await Notification.insertMany(
      affected.map((offer) => ({
        user: offer.helper,
        type: 'job_cancelled',
        message: `The poster cancelled "${job.title}".`,
        link: `/jobs/${job.id}`,
      })),
    );
  }
  return cancelled;
}

// ---- Atharva / Anshul: add your job logic below or in your own service file ----