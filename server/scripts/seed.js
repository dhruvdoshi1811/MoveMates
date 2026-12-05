// Demo data seeder (to be filled in).
// Usage: npm run seed            (adds demo data)
//        npm run seed -- --reset (clears demo collections first)
import { config, assertRequiredEnv } from '../src/config/env.js';
import { connectDB, disconnectDB } from '../src/config/db.js';

async function main() {
  assertRequiredEnv();
  await connectDB(config.mongoUri);
  const reset = process.argv.includes('--reset');

  // TODO(Krishna): if (reset) clear Job/Offer/Review/Notification and demo users only
  //                (never delete real accounts), then insert demo users, jobs, offers, reviews.
  console.log(`Seed script is a stub. reset=${reset}`);

  await disconnectDB();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectDB();
  process.exit(1);
});
