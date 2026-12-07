import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { applyToJob, listMyOffers, withdrawOffer } from '../services/offers.service.js';
import { acceptOffer, declineOffer } from '../services/poster.service.js';

const router = Router();

// IMPORTANT: static paths (/mine) must stay ABOVE any '/:id' route.

// ---------------------------------------------------------------- Atharva (helper side)
const objectId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid job id.');

const applySchema = z.object({
  jobId: objectId,
  price: z
    .number({ error: 'Enter a price in dollars.' })
    .int('Use whole dollars.')
    .min(1, 'Your price must be at least $1.')
    .max(5000, 'Keep your price under $5,000.')
    .optional(),
  message: z.string().trim().max(500, 'Keep your message under 500 characters.').optional(),
  hasVehicle: z.boolean().optional(),
  canDoStairs: z.boolean().optional(),
});

// POST /api/offers -> 201 offer
router.post(
  '/',
  requireAuth,
  validate({ body: applySchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await applyToJob(req.user, req.body));
  }),
);

// GET /api/offers/mine -> { items, total, page, pageSize }
router.get(
  '/mine',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await listMyOffers(req.user._id));
  }),
);

// POST /api/offers/:id/withdraw -> offer (helper only, while pending)
router.post(
  '/:id/withdraw',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await withdrawOffer(req.params.id, req.user._id));
  }),
);

// ---------------------------------------------------------------- Anshul (poster side)
// POST /api/offers/:id/accept -> { offer, job }. Fills the job when the last spot is taken.
router.post(
  '/:id/accept',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await acceptOffer(req.params.id, req.user._id));
  }),
);

// POST /api/offers/:id/decline -> offer
router.post(
  '/:id/decline',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await declineOffer(req.params.id, req.user._id));
  }),
);

export default router;
