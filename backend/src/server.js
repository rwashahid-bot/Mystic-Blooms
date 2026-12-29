// Local / traditional hosting entry point. Vercel uses api/index.js instead.
import app from './app.js';
import { config } from './lib/config.js';
import { getDb } from './lib/db.js';

const missing = config.missing();
if (missing.length) {
  console.error(`Missing or invalid environment variables: ${missing.join(', ')}. See .env.example.`);
  process.exit(1);
}
await getDb();
app.listen(config.port, () => console.log(`API ready on http://localhost:${config.port}/api/health`));
