import { Router } from 'express';
import { asyncHandler } from '../middleware/error.js';
import { Job } from '../models/Job.js';
import { User } from '../models/User.js';

const router = Router();

const round1 = (n) => Math.round(n * 10) / 10;

// GET /api/stats -> numbers for the landing page ("This week on campus"). Public.
// Any value can be null when there is no data yet; the client shows "—".
router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const [openJobs, rateAgg, ratingAgg] = await Promise.all([
      Job.countDocuments({ status: 'open', date: { $gte: new Date() } }),
      User.aggregate([
        { $match: { 'helperProfile.hourlyRate': { $gt: 0 } } },
        { $group: { _id: null, avg: { $avg: '$helperProfile.hourlyRate' } } },
      ]),
      User.aggregate([
        { $match: { 'ratingAsHelper.count': { $gt: 0 } } },
        { $group: { _id: null, avg: { $avg: '$ratingAsHelper.avg' } } },
      ]),
    ]);
    res.json({
      openJobs,
      typicalHourlyRate: rateAgg[0] ? Math.round(rateAgg[0].avg) : null,
      averageHelperRating: ratingAgg[0] ? round1(ratingAgg[0].avg) : null,
    });
  }),
);

export default router;
