import { createApp } from './app';
import { env } from './config/env';
import { connectDatabase, disconnectDatabase } from './db/connection';
import { seedDatabase } from './db/seed';

await connectDatabase();
await seedDatabase();
const app = createApp();
const server = app.listen(env.PORT, () => {
  console.info(`SoundScape API listening on http://localhost:${env.PORT}`);
});

async function shutdown() {
  server.close(async () => {
    await disconnectDatabase();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
