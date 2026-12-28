import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import type { Env } from './config/env';
import type { TokenVerifier } from './config/firebase';
import { errorHandler, generalLimiter, notFoundHandler } from './middleware';
import { buildRoutes } from './routes';
import { createServices } from './services';
import type { Store } from './services/store';

export interface AppDeps {
  env: Env;
  store: Store;
  verifier: TokenVerifier;
  /** Injectable clock for tests. */
  now?: () => Date;
}

export function createApp({ env, store, verifier, now }: AppDeps) {
  const app = express();
  const isProd = env.nodeEnv === 'production';

  app.disable('x-powered-by');
  app.set('trust proxy', env.trustProxy); // Render sits behind 1 proxy: needed for per-client rate limits

  app.use(helmet());
  app.use(
    cors({
      // Exact-match allowlist from CORS_ORIGINS. Requests with no Origin (curl, health checks) pass.
      origin: (origin, cb) => cb(null, !origin || env.corsOrigins.includes(origin)),
      methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Authorization', 'Content-Type'],
      maxAge: 600,
    }),
  );
  app.use(express.json({ limit: '100kb' }));

  if (env.nodeEnv !== 'test') {
    // Method, path (no query string / body / headers) and timing only: no tokens or financial data.
    app.use((req, res, next) => {
      const start = Date.now();
      res.on('finish', () => console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`));
      next();
    });
  }

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', uptime: Math.round(process.uptime()) });
  });

  const services = createServices(store, now);
  app.use('/api', generalLimiter, buildRoutes({ services, verifier, env }));

  app.use(notFoundHandler);
  app.use(errorHandler(isProd));
  return app;
}
