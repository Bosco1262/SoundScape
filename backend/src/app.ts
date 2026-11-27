import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { randomUUID } from 'node:crypto';
import { env } from './config/env';
import { optionalAuth, csrfGuard } from './middleware/auth';
import { errorHandler, notFound } from './middleware/errors';
import { authRouter } from './modules/auth/routes';
import { regionRouter } from './modules/regions/routes';
import { providerRouter } from './modules/provider-config/routes';
import { adminRouter } from './modules/reports/routes';

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({ origin: env.WEB_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  app.use(cookieParser());
  app.use((request, response, next) => {
    const requestId = randomUUID();
    const started = Date.now();
    response.setHeader('x-request-id', requestId);
    response.on('finish', () => {
      console.info(JSON.stringify({ level: 'info', requestId, method: request.method, path: request.path, status: response.statusCode, durationMs: Date.now() - started }));
    });
    next();
  });
  app.get('/health', (_request, response) => response.json({ ok: true, service: 'soundscape-api' }));
  app.use('/v1', rateLimit({ windowMs: 60_000, limit: 300, standardHeaders: 'draft-8' }));
  app.use('/v1', csrfGuard, optionalAuth);
  app.get('/v1/config/public', (_request, response) => response.json({
    demoMode: env.DEMO_MODE, maptilerKey: env.MAPTILER_API_KEY,
    mapboxToken: env.MAPBOX_ACCESS_TOKEN, amapKey: env.AMAP_WEB_KEY,
    amapSecurityCode: env.AMAP_SECURITY_CODE, defaultStyleUrl: env.DEFAULT_MAP_STYLE_URL
  }));
  app.use('/v1', authRouter, regionRouter, providerRouter);
  app.use('/v1/admin', adminRouter);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}
