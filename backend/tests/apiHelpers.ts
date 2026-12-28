import { createApp } from '../src/app';
import { MemoryStore } from '../src/services/memoryStore';
import { FIXED_NOW, fakeVerifier, testEnv } from './helpers';

export function makeApp(now: () => Date = () => FIXED_NOW) {
  const store = new MemoryStore();
  const app = createApp({ env: testEnv(), store, verifier: fakeVerifier, now });
  return { app, store };
}
