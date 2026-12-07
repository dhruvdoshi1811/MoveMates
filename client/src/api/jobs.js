import { api } from './client';

// ---- Soham: create / edit / cancel / price suggestion ----
export const createJob = (job) => api.post('/jobs', job);
export const updateJob = (id, changes) => api.patch(`/jobs/${id}`, changes);
export const cancelJob = (id) => api.delete(`/jobs/${id}`);

/** params: { hours, helpers, stairsFloors, vehicleNeeded (1/0), date (ISO) } */
export const getPriceSuggestion = (params, opts) =>
  api.get('/jobs/price-suggestion', { ...opts, query: params });

// ---- Atharva / Anshul: add your job calls below ----
// ---- Atharva: feed + detail ----
/** params: { dateRange, types, vehicle, maxDistance, minPay, lat, lng, sort, page, pageSize } */
export const listJobs = (params, opts) => api.get('/jobs', { ...opts, query: params });
export const getJob = (id, opts) => api.get(`/jobs/${id}`, opts);

// ---- Anshul: poster dashboard, applicants, crew, start / complete ----
/** { groups: { open, confirmed, in_progress, completed, cancelled }, total } */
export const getMyPostedJobs = (opts) => api.get('/jobs/mine/posted', opts);
export const getJobOffers = (id, opts) => api.get(`/jobs/${id}/offers`, opts);
/** { job, viewerRole, poster, helpers, reviewedByMe } — poster and accepted helpers only */
export const getJobCrew = (id, opts) => api.get(`/jobs/${id}/crew`, opts);
export const startJob = (id) => api.post(`/jobs/${id}/start`);
export const completeJob = (id) => api.post(`/jobs/${id}/complete`);
