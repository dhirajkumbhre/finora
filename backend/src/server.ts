import 'dotenv/config';
import { createApp } from './app';
import { loadEnv } from './config/env';
import { initFirebase } from './config/firebase';

const env = loadEnv();
const { store, verifier } = initFirebase(env);
const app = createApp({ env, store, verifier });

// Render injects PORT; bind 0.0.0.0 so the platform health check can reach the process.
const server = app.listen(env.port, '0.0.0.0', () => {
  console.log(`Finora API listening on :${env.port} (${env.nodeEnv})`);
});

const shutdown = (signal: string) => {
  console.log(`${signal} received, shutting down`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10_000).unref();
};
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
