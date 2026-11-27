import mongoose from 'mongoose';
import type { MongoMemoryReplSet } from 'mongodb-memory-server';
import { env, isProduction } from '../config/env';

let memoryServer: MongoMemoryReplSet | undefined;

export async function connectDatabase(uri = env.MONGODB_URI): Promise<mongoose.Connection> {
  let connectionUri = uri;
  if (!connectionUri) {
    if (isProduction) throw new Error('生产环境必须配置 MONGODB_URI。');
    const { MongoMemoryReplSet: MemoryReplSet } = await import('mongodb-memory-server');
    memoryServer = await MemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
    connectionUri = memoryServer.getUri('soundscape');
    console.info('Using in-memory MongoDB replica set; data resets on restart.');
  }
  await mongoose.connect(connectionUri);
  await Promise.all(Object.values(mongoose.models).map((entry) => entry.syncIndexes()));
  return mongoose.connection;
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
  await memoryServer?.stop();
  memoryServer = undefined;
}
