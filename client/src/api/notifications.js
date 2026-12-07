import { api } from './client';

// ---- Anshul: notifications ----
/** { items, total, page, pageSize, unreadCount } */
export const getNotifications = (params, opts) =>
  api.get('/notifications', { ...opts, query: params });
export const markAllNotificationsRead = () => api.post('/notifications/read-all');
export const markNotificationRead = (id) => api.post(`/notifications/${id}/read`);

/** Fired after notifications change so the NavBar badge refreshes right away. */
export const NOTIFICATIONS_CHANGED = 'mm:notifications-changed';
export const announceNotificationsChanged = () =>
  window.dispatchEvent(new Event(NOTIFICATIONS_CHANGED));
