import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { WINDOW_KINDS, getPeakSchedule } from '../services/moveOutWeek.service.js';

const router = Router();

const querySchema = z.object({
  window: z.enum(WINDOW_KINDS, { error: 'Pick move-out or move-in week.' }).optional(),
});

// GET /api/move-out-week?window=move-out|move-in  (Krishna)
// Upcoming open + confirmed jobs in the peak window, grouped by day, with open spots.
router.get(
  '/',
  requireAuth,
  validate({ query: querySchema }),
  asyncHandler(async (req, res) => {
    res.json(await getPeakSchedule(req.user._id, req.valid.query));
  }),
);

export default router;
