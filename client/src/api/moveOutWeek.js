import { api } from './client';

// ---- Krishna: move-out week mode ----
/**
 * params: { window: 'move-out' | 'move-in' } (optional; defaults to the current or next one)
 * → { window: { kind, label, firstDay, lastDay, active }, days: [{ day, openSpots, jobs }],
 *     totals: { jobs, openSpots, fullJobs } }
 */
export const getPeakSchedule = (params, opts) =>
  api.get('/move-out-week', { ...opts, query: params });
