import { api } from './client';

// ---- Atharva: helper side ----
/** body: { jobId, price?, message?, hasVehicle?, canDoStairs? } */
export const applyToJob = (body) => api.post('/offers', body);
export const getMyOffers = (opts) => api.get('/offers/mine', opts);
export const withdrawOffer = (id) => api.post(`/offers/${id}/withdraw`);

// ---- Anshul: poster side (accept / decline) below ----
/** Returns { offer, job }; job.status becomes 'confirmed' when the last spot fills. */
export const acceptOffer = (id) => api.post(`/offers/${id}/accept`);
export const declineOffer = (id) => api.post(`/offers/${id}/decline`);
