import { Router } from 'express';
import { z } from 'zod';
import { ACCESS_TYPES, JOB_TYPES } from '../models/Job.js';
import { requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../middleware/error.js';
import { validate } from '../middleware/validate.js';
import { suggestPrice } from '../services/pricing.service.js';
import { cancelJob, createJob, updateJob } from '../services/jobs.service.js';
import { CAMPUS, getJobDetail, listJobs } from '../services/browse.service.js';
import {
  completeJob,
  getCrew,
  listJobOffers,
  listPostedJobs,
  startJob,
} from '../services/poster.service.js';

const router = Router();

// IMPORTANT for everyone adding routes here: static paths (/price-suggestion, /mine/posted)
// must be registered ABOVE any GET '/:id' route, or Express will treat them as an id.

// ---------------------------------------------------------------- Soham
const placeSchema = z.object({
  address: z.string().trim().min(5, 'Enter a full street address.').max(200),
  floor: z.number().int().min(0).max(50).optional(),
  access: z.enum(ACCESS_TYPES).optional(),
});

const itemSchema = z.object({
  name: z.string().trim().min(1, 'Name each item.').max(80),
  quantity: z.number().int().min(1).max(200).optional(),
});

// No zod defaults here on purpose: Mongoose fills defaults on create, and PATCH must not
// overwrite fields that weren't sent.
const jobFields = {
  title: z
    .string()
    .trim()
    .min(3, 'Give your job a short title.')
    .max(80, 'Keep the title under 80 characters.'),
  type: z.enum(JOB_TYPES, { error: 'Pick a job type.' }),
  date: z.coerce
    .date({ error: 'Pick a valid date and time.' })
    .refine((d) => d.getTime() > Date.now(), 'Pick a date and time in the future.'),
  estimatedHours: z
    .number()
    .min(0.5, 'Jobs are at least half an hour.')
    .max(12, 'Jobs can be at most 12 hours.'),
  helpersNeeded: z.number().int().min(1, 'You need at least 1 helper.').max(6, 'Up to 6 helpers.'),
  pickup: placeSchema,
  dropoff: placeSchema,
  items: z.array(itemSchema).max(50).optional(),
  photos: z
    .array(z.string().trim().max(500).startsWith('https://', 'Photos must be uploaded images.'))
    .max(6, 'Add up to 6 photos.')
    .optional(),
  vehicleNeeded: z.boolean().optional(),
  budgetPerHelper: z.number().positive('Budget must be more than $0.').max(5000),
  notes: z.string().trim().max(1000).optional(),
};

const createJobSchema = z.object(jobFields);
const updateJobSchema = z
  .object(jobFields)
  .partial()
  .refine((changes) => Object.keys(changes).length > 0, 'Nothing to update.');

const priceQuerySchema = z.object({
  hours: z.coerce.number({ error: 'hours is required.' }).min(0.5).max(12),
  helpers: z.coerce.number().int().min(1).max(6).default(1),
  stairsFloors: z.coerce.number().int().min(0).max(100).default(0),
  vehicleNeeded: z.stringbool().default(false),
  date: z.coerce.date().optional(),
});

// GET /api/jobs/price-suggestion?hours=3&helpers=2&stairsFloors=3&vehicleNeeded=1&date=<ISO>
router.get('/price-suggestion', requireAuth, validate({ query: priceQuerySchema }), (req, res) => {
  res.json(suggestPrice(req.valid.query));
});

// POST /api/jobs -> 201 job
router.post(
  '/',
  requireAuth,
  validate({ body: createJobSchema }),
  asyncHandler(async (req, res) => {
    res.status(201).json(await createJob(req.user._id, req.body));
  }),
);

// PATCH /api/jobs/:id -> job (poster only, while open)
router.patch(
  '/:id',
  requireAuth,
  validate({ body: updateJobSchema }),
  asyncHandler(async (req, res) => {
    res.json(await updateJob(req.params.id, req.user._id, req.body));
  }),
);

// DELETE /api/jobs/:id -> cancelled job (poster only, while open or confirmed)
router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await cancelJob(req.params.id, req.user._id));
  }),
);

// ---------------------------------------------------------------- Atharva
const feedQuerySchema = z.object({
  dateRange: z.enum(['today', 'week', 'all']).default('all'),
  types: z
    .string()
    .optional()
    .transform((s) =>
      s
        ? s
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean)
        : [],
    )
    .pipe(z.array(z.enum(JOB_TYPES, { error: 'Unknown job type.' }))),
  vehicle: z.stringbool().default(false),
  maxDistance: z.coerce.number().positive().max(100).optional(),
  minPay: z.coerce.number().min(0).max(1000).optional(),
  lat: z.coerce.number().min(-90).max(90).default(CAMPUS.lat),
  lng: z.coerce.number().min(-180).max(180).default(CAMPUS.lng),
  sort: z.enum(['soonest', 'pay', 'distance']).default('soonest'),
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(50).default(20),
});

// GET /api/jobs?dateRange=week&types=packing,hauling&vehicle=1&maxDistance=3&minPay=15&sort=pay
router.get(
  '/',
  requireAuth,
  validate({ query: feedQuerySchema }),
  asyncHandler(async (req, res) => {
    res.json(await listJobs(req.user._id, req.valid.query));
  }),
);

// GET /api/jobs/:id -> job + poster summary + spotsFilled + payPerHour + isOwner + myOffer.
// Only matches one path segment, so /mine/posted etc. can live anywhere in this file.
router.get(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getJobDetail(req.params.id, req.user._id));
  }),
);

// ---------------------------------------------------------------- Anshul
// GET /api/jobs/mine/posted -> { groups: { open: [...], confirmed: [...], ... }, total }
router.get(
  '/mine/posted',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await listPostedJobs(req.user._id));
  }),
);

// GET /api/jobs/:id/offers -> applicants with helper summaries (poster only)
router.get(
  '/:id/offers',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await listJobOffers(req.params.id, req.user._id));
  }),
);

// GET /api/jobs/:id/crew -> poster + accepted helpers (poster and crew only)
router.get(
  '/:id/crew',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await getCrew(req.params.id, req.user._id));
  }),
);

// POST /api/jobs/:id/start -> job (confirmed -> in_progress, poster only)
router.post(
  '/:id/start',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await startJob(req.params.id, req.user._id));
  }),
);

// POST /api/jobs/:id/complete -> job (in_progress -> completed, poster only)
router.post(
  '/:id/complete',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await completeJob(req.params.id, req.user._id));
  }),
);

export default router;
