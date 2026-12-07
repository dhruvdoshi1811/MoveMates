import { Job } from '../models/Job.js';
import { Review } from '../models/Review.js';
import { User } from '../models/User.js';
import { HttpError } from '../middleware/error.js';
import { notify } from './notifications.service.js';

// ---- Anshul: two-way reviews ----

const RATING_FIELD = {
  poster_to_helper: 'ratingAsHelper',
  helper_to_poster: 'ratingAsPoster',
};

const alreadyReviewed = () =>
  new HttpError(409, 'ALREADY_REVIEWED', "You've already reviewed this person for this job.");

/** Recompute the reviewee's average for one side (helper or poster) from all their reviews. */
async function recomputeRating(revieweeId, direction) {
  const [stats] = await Review.aggregate([
    { $match: { reviewee: revieweeId, direction } },
    { $group: { _id: null, avg: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  const rating = stats
    ? { avg: Math.round(stats.avg * 100) / 100, count: stats.count }
    : { avg: 0, count: 0 };
  await User.updateOne({ _id: revieweeId }, { $set: { [RATING_FIELD[direction]]: rating } });
}

/**
 * Leave a review. Only on completed jobs, only between the poster and an accepted helper,
 * once per (job, reviewer, reviewee).
 */
export async function createReview(reviewer, { jobId, revieweeId, rating, comment }) {
  const job = await Job.findById(jobId);
  if (!job) throw new HttpError(404, 'JOB_NOT_FOUND', 'That job does not exist.');
  if (job.status !== 'completed') {
    throw new HttpError(
      400,
      'JOB_NOT_COMPLETED',
      'You can leave reviews once the job is complete.',
    );
  }
  if (reviewer._id.equals(revieweeId)) {
    throw new HttpError(400, 'SELF_REVIEW', "You can't review yourself.");
  }

  const isHelper = (id) => job.acceptedHelpers.some((h) => h.equals(id));
  let direction;
  if (job.poster.equals(reviewer._id) && isHelper(revieweeId)) direction = 'poster_to_helper';
  else if (isHelper(reviewer._id) && job.poster.equals(revieweeId)) direction = 'helper_to_poster';
  else {
    throw new HttpError(
      403,
      'NOT_PARTICIPANT',
      'Reviews are only between the poster and the helpers who worked this job.',
    );
  }

  let review;
  try {
    review = await Review.create({
      job: job._id,
      reviewer: reviewer._id,
      reviewee: revieweeId,
      direction,
      rating,
      comment: comment ?? '',
    });
  } catch (err) {
    if (err?.code === 11000) throw alreadyReviewed();
    throw err;
  }

  await recomputeRating(review.reviewee, direction);
  await notify(review.reviewee, {
    type: 'review_received',
    message: `${reviewer.name} rated you ${rating}★ for "${job.title}".`,
    link: `/users/${review.reviewee}`,
  });
  return review;
}

/** Reviews someone received, newest first, with reviewer and job summaries. */
export async function listUserReviews(userId, { page, pageSize }) {
  const filter = { reviewee: userId };
  const [reviews, total] = await Promise.all([
    Review.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize)
      .populate('reviewer', 'name avatarUrl')
      .populate('job', 'title type'),
    Review.countDocuments(filter),
  ]);

  const items = reviews.map((r) => ({
    ...r.toJSON(),
    reviewer: r.reviewer
      ? { id: r.reviewer.id, name: r.reviewer.name, avatarUrl: r.reviewer.avatarUrl || '' }
      : null,
    job: r.job ? { id: r.job.id, title: r.job.title, type: r.job.type } : null,
  }));
  return { items, total, page, pageSize };
}
