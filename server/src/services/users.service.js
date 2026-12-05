import { User } from '../models/User.js';
import { HttpError } from '../middleware/error.js';

/** { helperProfile: { vehicle: 'suv' } } -> { 'helperProfile.vehicle': 'suv' } so unsent fields are kept. */
function toDotted(obj, prefix = '', out = {}) {
  for (const [key, value] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === 'object' && !Array.isArray(value)) toDotted(value, path, out);
    else out[path] = value;
  }
  return out;
}

/** Partial profile update. Always marks onboarding done (that's how "Skip for now" works). */
export async function updateMe(userId, changes) {
  const user = await User.findByIdAndUpdate(
    userId,
    { $set: { ...toDotted(changes), onboarded: true } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'Your account no longer exists.');
  return user;
}

/** Public profile: everything except email (googleId is already hidden by toJSON). */
export async function getPublicProfile(id) {
  const user = await User.findById(id).select('-email -googleId');
  if (!user) throw new HttpError(404, 'USER_NOT_FOUND', 'That user does not exist.');
  return user;
}