import { Router } from 'express';
import { z } from 'zod';
import { DAYS, ROLES, SKILLS, VEHICLES } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { getPublicProfile, updateMe } from '../services/users.service.js';

const router = Router();

const unique = (list) => [...new Set(list)];

// Every field optional: send only what changed. `{}` = "Skip for now".
// Unknown fields (email, ratings, onboarded…) are stripped by zod.
const updateMeSchema = z.object({
  role: z.enum(ROLES).optional(),
  helperProfile: z
    .object({
      skills: z.array(z.enum(SKILLS)).transform(unique).optional(),
      vehicle: z.enum(VEHICLES).optional(),
      hourlyRate: z
        .number()
        .min(1, 'Hourly rate must be at least $1.')
        .max(200, 'Hourly rate must be $200 or less.')
        .nullable()
        .optional(),
      availability: z
        .object({
          days: z.array(z.enum(DAYS)).transform(unique).optional(),
          preferredHours: z.string().trim().max(100).optional(),
        })
        .optional(),
      bio: z.string().trim().max(500, 'Keep your bio under 500 characters.').optional(),
    })
    .optional(),
});

// PUT /api/users/me -> your updated user. Sets onboarded: true.
router.put(
  '/me',
  requireAuth,
  validate({ body: updateMeSchema }),
  asyncHandler(async (req, res) => {
    res.json(await updateMe(req.user._id, req.body));
  }),
);

// GET /api/users/:id -> public profile (no email)
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getPublicProfile(req.params.id));
  }),
);

export default router;