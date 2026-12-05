// Shared test helpers — use these in your own *.test.js files.
//
//   const app = createApp();
//   const poster = await createUser({ name: 'Priya' });
//   const res = await request(app).post('/api/jobs').set('Cookie', authCookie(poster)).send({...});
import { User } from '../src/models/User.js';
import { AUTH_COOKIE, signSessionToken } from '../src/services/auth.service.js';

let counter = 0;

export async function createUser(overrides = {}) {
  counter += 1;
  return User.create({
    googleId: `test-google-${counter}`,
    email: `user${counter}@example.com`,
    name: `Test User ${counter}`,
    onboarded: true,
    ...overrides,
  });
}

/** Cookie header value that logs the request in as `user`. */
export function authCookie(user) {
  return `${AUTH_COOKIE}=${signSessionToken(user.id)}`;
}
