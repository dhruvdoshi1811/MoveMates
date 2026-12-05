import { Router } from 'express';
import { z } from 'zod';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import {
  MAX_PHOTO_BYTES,
  PHOTO_CONTENT_TYPES,
  createPhotoUpload,
} from '../services/uploads.service.js';

const router = Router();

const presignSchema = z.object({
  contentType: z.enum(Object.keys(PHOTO_CONTENT_TYPES), {
    error: 'Photos must be JPEG, PNG or WebP images.',
  }),
  size: z.number().int().positive().max(MAX_PHOTO_BYTES, 'Photos must be 5 MB or smaller.').optional(),
});

// POST /api/uploads/presign { contentType, size? } -> { uploadUrl, fileUrl }
router.post(
  '/presign',
  requireAuth,
  validate({ body: presignSchema }),
  asyncHandler(async (req, res) => {
    res.json(await createPhotoUpload(req.user.id, req.body.contentType));
  }),
);

export default router;