import type { FirebaseApp } from 'firebase/app';
import type { Auth, GoogleAuthProvider } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

export interface FirebaseClientServices {
  app: FirebaseApp;
  db: Firestore;
  auth: Auth;
  googleProvider: GoogleAuthProvider;
}

let cachedServices: FirebaseClientServices | null = null;
let pendingInit: Promise<FirebaseClientServices> | null = null;

/**
 * Lazily loads and initializes the Firebase Web SDK strictly in the browser.
 * Keeping Firebase SDK imports dynamic avoids evaluating `@firebase/firestore`
 * Node/gRPC bundles (`@grpc/grpc-js`) during SSR on Cloudflare Workers.
 */
export async function getFirebaseClient(): Promise<FirebaseClientServices> {
  if (typeof window === 'undefined') {
    throw new Error('Firebase client SDK can only be initialized in the browser.');
  }

  if (cachedServices) {
    return cachedServices;
  }

  if (!pendingInit) {
    pendingInit = (async () => {
      const [appMod, firestoreMod, authMod] = await Promise.all([
        import('firebase/app'),
        import('firebase/firestore'),
        import('firebase/auth'),
      ]);

      const app =
        appMod.getApps().length > 0
          ? appMod.getApp()
          : appMod.initializeApp(firebaseConfig);
      const db = firestoreMod.getFirestore(
        app,
        firebaseConfig.firestoreDatabaseId || '(default)'
      );
      const auth = authMod.getAuth(app);
      const googleProvider = new authMod.GoogleAuthProvider();
      googleProvider.setCustomParameters({ prompt: 'select_account' });

      if (firebaseConfig.measurementId) {
        import('firebase/analytics')
          .then((analyticsMod) =>
            analyticsMod.isSupported().then((supported) => {
              if (supported) {
                analyticsMod.getAnalytics(app);
              }
            })
          )
          .catch(() => {});
      }

      cachedServices = { app, db, auth, googleProvider };
      return cachedServices;
    })();
  }

  return pendingInit;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: boolean | string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function isPermissionDeniedError(error: unknown): boolean {
  if (!error) return false;
  const code =
    typeof error === 'object' && 'code' in error
      ? String((error as { code?: string }).code || '')
      : '';
  const msg = error instanceof Error ? error.message : String(error);
  return (
    code === 'permission-denied' ||
    msg.includes('Missing or insufficient permissions') ||
    msg.includes('permission-denied')
  );
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  const currentUser = cachedServices?.auth.currentUser ?? null;
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  if (!isPermissionDeniedError(error)) {
    console.error('Firestore Error: ', JSON.stringify(errInfo));
  }
  throw new Error(JSON.stringify(errInfo));
}

let connectionTested = false;

export async function testConnection(): Promise<void> {
  if (connectionTested || typeof window === 'undefined') return;
  connectionTested = true;
  try {
    const [{ db }, firestoreMod] = await Promise.all([
      getFirebaseClient(),
      import('firebase/firestore'),
    ]);
    await firestoreMod.getDocFromServer(firestoreMod.doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
