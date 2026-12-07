import { api } from './client';

// ---- Anshul: reviews ----
/** body: { jobId, revieweeId, rating (1–5), comment? } */
export const createReview = (body) => api.post('/reviews', body);
export const getUserReviews = (userId, params, opts) =>
  api.get(`/reviews/user/${userId}`, { ...opts, query: params });
