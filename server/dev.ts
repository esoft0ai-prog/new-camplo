/** Local server: `npm run dev`. Uses DATABASE_URL, or embedded PGlite (PGLITE_DIR to persist). */
import { createApp } from './app.js';
import { getDatabase } from './db/client.js';

const port = Number(process.env.PORT ?? 4173);
const { kind } = await getDatabase();

// Dokploy runs this image as a single application service. When Redis is configured,
// page uploads and other background work are queued, so start the queue worker here
// as well. A separate worker service can still run the same image independently.
const { config } = await import('./lib/config.js');
if (config.redisUrl) await import('./worker.js');

createApp().listen(port, () => console.info(`Camplo on http://localhost:${port} (database: ${kind})`));

// Long-running hosts (Render, Docker) without a Redis worker: run the background sweeps (SLA timers, digests,
// webhook health, plugins) every minute even when nobody is using the app.
if (!config.redisUrl && config.env !== 'test') {
  const { runSweeps } = await import('./jobs/scheduler.js');
  const { db } = await getDatabase();
  setInterval(() => { void runSweeps(db).catch((e) => console.error('[sweep]', e)); }, 60_000).unref();
}
