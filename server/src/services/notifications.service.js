import { Notification } from '../models/Notification.js';
import { HttpError } from '../middleware/error.js';

// ---- Anshul: notifications ----

const MAX_MESSAGE = 300;

/**
 * Create notifications for one or many users.
 *   await notify(userIds, { type: 'job_started', message: '…', link: '/jobs/<id>' })
 * Duplicate ids are collapsed; empty lists are a no-op.
 */
export async function notify(userIds, { type, message, link = '' }) {
  const ids = [...new Set([].concat(userIds).filter(Boolean).map(String))];
  if (!ids.length) return;
  await Notification.insertMany(
    ids.map((user) => ({ user, type, message: message.slice(0, MAX_MESSAGE), link })),
  );
}

/** The user's notifications, newest first, plus how many are unread. */
export async function listNotifications(userId, { page, pageSize }) {
  const filter = { user: userId };
  const [items, total, unreadCount] = await Promise.all([
    Notification.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * pageSize)
      .limit(pageSize),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...filter, read: false }),
  ]);
  return { items, total, page, pageSize, unreadCount };
}

export async function markAllRead(userId) {
  await Notification.updateMany({ user: userId, read: false }, { $set: { read: true } });
  return { unreadCount: 0 };
}

export async function markRead(notificationId, userId) {
  const note = await Notification.findOneAndUpdate(
    { _id: notificationId, user: userId },
    { $set: { read: true } },
    { returnDocument: 'after' },
  );
  if (!note)
    throw new HttpError(404, 'NOTIFICATION_NOT_FOUND', 'That notification does not exist.');
  return note;
}
