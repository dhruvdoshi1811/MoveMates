// Loads demo data so the feed, map and profiles look like an active marketplace.
//
// Usage (from the repo root):
//   npm run seed               add demo data (refuses if it is already there)
//   npm run seed -- --reset    remove the existing demo data first, then add it again
//
// Demo users have a googleId starting with "seed:" and a @demo.movemates.invalid email.
// --reset deletes ONLY those users and their jobs, offers, reviews and notifications; real
// accounts and their data are never touched. Dates are relative to when you run it, so
// re-run with --reset right before a demo or recording to keep jobs upcoming.
//
// Against the production database: put the production connection string in MONGODB_URI
// for one command (JWT_SECRET and GOOGLE_CLIENT_ID only need to be non-empty here), e.g.
//   MONGODB_URI="<atlas uri from the team chat>" npm run seed -- --reset
// Do not save the production URI in .env or commit it.
import { config, assertRequiredEnv } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';
import { seedDemoData, clearDemoData } from './seedDemo.js';

async function main() {
  assertRequiredEnv();
  await connectDB(config.mongoUri);
  const reset = process.argv.includes('--reset');

  if (reset) {
    const removed = await clearDemoData();
    console.log(
      `Removed demo data: ${removed.users} users, ${removed.jobs} jobs, ${removed.offers} offers, ` +
        `${removed.reviews} reviews, ${removed.notifications} notifications.`,
    );
  }
  const added = await seedDemoData();
  console.log(
    `Seeded ${added.users} users, ${added.jobs} jobs, ${added.offers} offers, ${added.reviews} reviews.`,
  );

  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err.message);
  await disconnectDB();
  process.exit(1);
});
