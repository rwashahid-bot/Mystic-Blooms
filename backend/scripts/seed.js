// npm run seed: prepares the database and creates the owner account from .env
import { seedStore } from '../src/seed/seed.js';
import { closeDb } from '../src/lib/db.js';

const { MONGODB_URI, ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_NAME } = process.env;
const problems = [
  !MONGODB_URI && 'MONGODB_URI is empty',
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(ADMIN_EMAIL || '') && 'ADMIN_EMAIL is not a valid email',
  (ADMIN_PASSWORD || '').length < 10 && 'ADMIN_PASSWORD needs at least 10 characters',
].filter(Boolean);

if (problems.length) {
  console.error(`Fix backend/.env first:\n- ${problems.join('\n- ')}`);
  process.exitCode = 1;
} else {
  try {
    const done = await seedStore({ admin: { email: ADMIN_EMAIL, password: ADMIN_PASSWORD, name: ADMIN_NAME }, sampleProducts: !process.argv.includes('--no-products') });
    console.log(`Database ready. Added: ${done.join(', ') || 'nothing (already seeded)'}`);
  } catch (e) {
    console.error('Seeding failed:', e.message);
    process.exitCode = 1;
  } finally {
    await closeDb().catch(() => {});
  }
}
