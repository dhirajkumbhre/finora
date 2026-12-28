import { cert, getApps, initializeApp, type App } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import type { Env } from './env';
import type { AuthUser } from '../types';
import { FirestoreStore } from '../services/firestoreStore';
import type { Store } from '../services/store';

/** Verifies a Firebase ID token and returns the identity inside it. */
export interface TokenVerifier {
  verify(idToken: string): Promise<AuthUser>;
}

function buildCredential(env: Env) {
  const f = env.firebase;
  if (f.serviceAccountBase64) {
    const json = JSON.parse(Buffer.from(f.serviceAccountBase64, 'base64').toString('utf8'));
    return cert(json);
  }
  if (f.projectId && f.clientEmail && f.privateKey) {
    return cert({ projectId: f.projectId, clientEmail: f.clientEmail, privateKey: f.privateKey });
  }
  throw new Error(
    'Firebase Admin credentials missing. Set FIREBASE_SERVICE_ACCOUNT_BASE64 or ' +
      'FIREBASE_PROJECT_ID + FIREBASE_CLIENT_EMAIL + FIREBASE_PRIVATE_KEY.',
  );
}

export function initFirebase(env: Env): { store: Store; verifier: TokenVerifier } {
  const app: App =
    getApps()[0] ?? initializeApp({ credential: buildCredential(env), projectId: env.firebase.projectId });

  const db = getFirestore(app);
  db.settings({ ignoreUndefinedProperties: true });
  const auth = getAuth(app);

  const verifier: TokenVerifier = {
    async verify(idToken) {
      const decoded = await auth.verifyIdToken(idToken);
      return {
        uid: decoded.uid,
        email: decoded.email,
        name: decoded.name as string | undefined,
        picture: decoded.picture,
      };
    },
  };
  return { store: new FirestoreStore(db), verifier };
}
