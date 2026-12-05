import { api } from './client';

// ---- Soham: create / edit / cancel / price suggestion ----
export const createJob = (job) => api.post('/jobs', job);
export const updateJob = (id, changes) => api.patch(`/jobs/${id}`, changes);
export const cancelJob = (id) => api.delete(`/jobs/${id}`);

/** params: { hours, helpers, stairsFloors, vehicleNeeded (1/0), date (ISO) } */
export const getPriceSuggestion = (params, opts) =>
  api.get('/jobs/price-suggestion', { ...opts, query: params });

// ---- Atharva / Anshul: add your job calls below ----