// npm run dev:memory: runs the API on a throw-away in-memory MongoDB, to try things without Atlas.
import { MongoMemoryReplSet } from 'mongodb-memory-server';

const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1 } });
process.env.MONGODB_URI = mongo.getUri('mystic-blooms');
process.env.JWT_SECRET ||= 'local-development-only-secret-not-for-production';
process.env.CLIENT_URL ||= 'http://localhost:5173';

const { seedStore } = await import('../src/seed/seed.js');
await seedStore({ admin: { email: 'owner@example.com', password: 'local-owner-pass' } });
await import('../src/server.js');
console.log('In-memory database: everything is lost when this stops.\nAdmin login: owner@example.com / local-owner-pass');
