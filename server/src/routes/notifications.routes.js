import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { listNotifications, markAllRead, markRead } from '../services/notifications.service.js';

const router = Router();

// ---------------------------------------------------------------- Anshul
const pageSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(30),
});

// GET /api/notifications -> { items, total, page, pageSize, unreadCount }, newest first
router.get(
  '/',
  requireAuth,
  validate({ query: pageSchema }),
  asyncHandler(async (req, res) => {
    res.json(await listNotifications(req.user._id, req.valid.query));
  }),
);

// POST /api/notifications/read-all -> { unreadCount: 0 }
router.post(
  '/read-all',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await markAllRead(req.user._id));
  }),
);

// POST /api/notifications/:id/read -> notification
router.post(
  '/:id/read',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await markRead(req.params.id, req.user._id));
  }),
);

export default router;
