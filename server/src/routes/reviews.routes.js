import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { createReview, listUserReviews } from '../services/reviews.service.js';

const router = Router();

// ---------------------------------------------------------------- Anshul
const objectId = (what) => z.string().regex(/^[a-f\d]{24}$/i, `Invalid ${what} id.`);

const createReviewSchema = z.object({
  jobId: objectId('job'),
  revieweeId: objectId('user'),
  rating: z
    .number({ error: 'Pick a rating from 1 to 5 stars.' })
    .int('Pick a whole number of stars.')
    .min(1, 'Pick a rating from 1 to 5 stars.')
    .max(5, 'Pick a rating from 1 to 5 stars.'),
  comment: z.string().trim().max(1000, 'Keep your review under 1,000 characters.').optional(),
});

const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

// POST /api/reviews -> 201 review
router.post(
  '/',
  requireAuth,
  validate({ body: createReviewSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await createReview(req.user, req.body));
  }),
);

// GET /api/reviews/user/:id -> { items, total, page, pageSize }, newest first
router.get(
  '/user/:id',
  requireAuth,
  validate({ params: z.object({ id: objectId('user') }), query: pageSchema }),
  asyncHandler(async (req, res) => {
    res.json(await listUserReviews(req.params.id, req.valid.query));
  }),
);

export default router;
