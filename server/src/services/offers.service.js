import { Job } from '../models/Job.js';
import { Offer } from '../models/Offer.js';
import { Notification } from '../models/Notification.js';
import { PUBLIC_USER_FIELDS } from '../models/User.js';
import { HttpError } from '../middleware/error.js';

// ---- Atharva: helper side (apply, my applications, withdraw) ----

const alreadyApplied = () =>
  new HttpError(409, 'ALREADY_APPLIED', "You've already applied to this job.");

/**
 * Apply to a job at the listed price or propose a different one.
 * A helper who withdrew earlier may apply again (the same offer is reopened).
 */
export async function applyToJob(helper, { jobId, price, message, hasVehicle, canDoStairs }) {
  const job = await Job.findById(jobId);
  if (!job) throw new HttpError(404, 'JOB_NOT_FOUND', 'That job does not exist.');
  if (job.poster.equals(helper._id)) {
    throw new HttpError(400, 'OWN_JOB', "You can't apply to a job you posted.");
  }
  if (job.status !== 'open') {
    throw new HttpError(400, 'JOB_NOT_OPEN', 'This job is no longer taking applications.');
  }

  const finalPrice = price ?? job.budgetPerHelper;
  const fields = {
    price: finalPrice,
    isCounterOffer: finalPrice !== job.budgetPerHelper,
    message: message ?? '',
    hasVehicle: Boolean(hasVehicle),
    canDoStairs: Boolean(canDoStairs),
    status: 'pending',
  };

  let offer;
  const existing = await Offer.findOne({ job: job._id, helper: helper._id });
  if (existing) {
    if (existing.status !== 'withdrawn') throw alreadyApplied();
    offer = await Offer.findOneAndUpdate(
      { _id: existing._id, status: 'withdrawn' },
      { $set: fields },
      { returnDocument: 'after', runValidators: true },
    );
    if (!offer) throw alreadyApplied();
  } else {
    try {
      offer = await Offer.create({ ...fields, job: job._id, helper: helper._id });
    } catch (err) {
      if (err?.code === 11000) throw alreadyApplied();
      throw err;
    }
  }

  const priceText = fields.isCounterOffer
    ? `proposed $${finalPrice} (you offered $${job.budgetPerHelper})`
    : `applied at $${finalPrice}`;
  await Notification.create({
    user: job.poster,
    type: 'offer_received',
    message: `${helper.name} ${priceText} for "${job.title}".`.slice(0, 300),
    link: `/my-jobs/${job.id}`,
  });

  return offer;
}

const JOB_SUMMARY_FIELDS =
  'title type date estimatedHours helpersNeeded budgetPerHelper vehicleNeeded status acceptedHelpers poster pickup.address dropoff.address';

/** The helper's applications, newest first, each with a job summary. */
export async function listMyOffers(helperId) {
  const offers = await Offer.find({ helper: helperId })
    .sort({ createdAt: -1, _id: -1 })
    .populate({
      path: 'job',
      select: JOB_SUMMARY_FIELDS,
      populate: { path: 'poster', select: PUBLIC_USER_FIELDS },
    });

  const items = offers
    .filter((offer) => offer.job)
    .map((offer) => {
      const { job } = offer;
      const json = job.toJSON();
      delete json.acceptedHelpers;
      return {
        ...offer.toJSON(),
        job: {
          ...json,
          poster: job.poster
            ? { id: job.poster.id, name: job.poster.name, avatarUrl: job.poster.avatarUrl }
            : null,
          spotsFilled: job.acceptedHelpers.length,
          payPerHour: Math.round((job.budgetPerHelper / job.estimatedHours) * 100) / 100,
        },
      };
    });
  return { items, total: items.length, page: 1, pageSize: items.length };
}

/** Helper withdraws their own pending application. */
export async function withdrawOffer(offerId, helperId) {
  const offer = await Offer.findById(offerId);
  if (!offer) throw new HttpError(404, 'OFFER_NOT_FOUND', 'That application does not exist.');
  if (!offer.helper.equals(helperId)) {
    throw new HttpError(403, 'FORBIDDEN', 'You can only withdraw your own applications.');
  }
  const updated = await Offer.findOneAndUpdate(
    { _id: offer._id, status: 'pending' },
    { $set: { status: 'withdrawn' } },
    { returnDocument: 'after' },
  );
  if (!updated) {
    throw new HttpError(
      409,
      'OFFER_NOT_PENDING',
      'Only applications still waiting for the poster can be withdrawn.',
    );
  }
  return updated;
}
