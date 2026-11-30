import { createApp } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './db/connection';
import { seedDatabase } from './db/seed';
import { reconcileAllRegions } from './modules/votes/service';

await connectDatabase();
await seedDatabase();
const app = createApp();
const server = app.listen(env.PORT, () => {
  console.info(`SoundScape API listening on http://localhost:${env.PORT}`);
});
const reconcileTimer = setInterval(() => {
  reconcileAllRegions().catch((error) => {
    console.error(JSON.stringify({ level: 'error', action: 'reconcile_all', message: error instanceof Error ? error.message : 'unknown error' }));
  });
}, 10 * 60_000);
reconcileTimer.unref();

async function shutdown() {
  clearInterval(reconcileTimer);
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
