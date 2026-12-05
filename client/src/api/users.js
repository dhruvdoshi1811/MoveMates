import { api } from './client';

/** Save your own profile (partial). Also marks onboarding as done. Returns the updated user. */
export const updateMe = (profile) => api.put('/users/me', profile);

/** Public profile of any user (no email). */
export const getUser = (id) => api.get(`/users/${id}`);