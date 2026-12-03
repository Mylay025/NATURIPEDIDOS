import { FirebaseApp, getApps, initializeApp } from 'firebase/app';
import {
  Auth,
  browserLocalPersistence,
  getAuth,
  GoogleAuthProvider,
  setPersistence,
} from 'firebase/auth';
import { doc, Firestore, getDocFromServer, getFirestore } from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

interface ResolvedFirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  firestoreDatabaseId: string;
}

function readEnv(key: string): string {
  try {
    const env = (import.meta as unknown as { env?: Record<string, string | undefined> }).env;
    const val = env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

function resolveFirebaseConfig(): ResolvedFirebaseConfig {
  return {
    apiKey: readEnv('VITE_FIREBASE_API_KEY') || (appletConfig.apiKey ?? '').trim(),
    authDomain: readEnv('VITE_FIREBASE_AUTH_DOMAIN') || (appletConfig.authDomain ?? '').trim(),
    projectId: readEnv('VITE_FIREBASE_PROJECT_ID') || (appletConfig.projectId ?? '').trim(),
    storageBucket:
      readEnv('VITE_FIREBASE_STORAGE_BUCKET') || (appletConfig.storageBucket ?? '').trim(),
    messagingSenderId:
      readEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || (appletConfig.messagingSenderId ?? '').trim(),
    appId: readEnv('VITE_FIREBASE_APP_ID') || (appletConfig.appId ?? '').trim(),
    firestoreDatabaseId:
      readEnv('VITE_FIREBASE_FIRESTORE_DATABASE_ID') ||
      (appletConfig.firestoreDatabaseId ?? '').trim(),
  };
}

const resolvedConfig = resolveFirebaseConfig();

export const FIREBASE_PROJECT_ID = resolvedConfig.projectId;
export const FIRESTORE_DATABASE_ID = resolvedConfig.firestoreDatabaseId;
export const FIREBASE_AUTH_DOMAIN = resolvedConfig.authDomain;

const missingKeys = (
  [
    ['apiKey', resolvedConfig.apiKey],
    ['authDomain', resolvedConfig.authDomain],
    ['projectId', resolvedConfig.projectId],
    ['appId', resolvedConfig.appId],
  ] as const
)
  .filter(([, value]) => !value || value.includes('remixed-'))
  .map(([name]) => name);

let appInstance: FirebaseApp | null = null;
let dbInstance: Firestore | null = null;
let authInstance: Auth | null = null;
let initErrorMessage: string | null = null;

if (missingKeys.length > 0) {
  initErrorMessage = `Configuração do Firebase incompleta (${missingKeys.join(', ')}).`;
} else {
  try {
    appInstance =
      getApps().length > 0
        ? getApps()[0]
        : initializeApp({
            apiKey: resolvedConfig.apiKey,
            authDomain: resolvedConfig.authDomain,
            projectId: resolvedConfig.projectId,
            storageBucket: resolvedConfig.storageBucket,
            messagingSenderId: resolvedConfig.messagingSenderId,
            appId: resolvedConfig.appId,
          });

    dbInstance = resolvedConfig.firestoreDatabaseId
      ? getFirestore(appInstance, resolvedConfig.firestoreDatabaseId)
      : getFirestore(appInstance);

    authInstance = getAuth(appInstance);
    authInstance.languageCode = 'pt-BR';

    if (typeof window !== 'undefined') {
      void setPersistence(authInstance, browserLocalPersistence).catch(() => {
        // Ignore persistence restriction in private browsing/iframe contexts
      });
    }
  } catch (err) {
    initErrorMessage =
      err instanceof Error
        ? `Falha ao inicializar o Firebase: ${err.message}`
        : 'Falha ao inicializar o Firebase.';
    appInstance = null;
    dbInstance = null;
    authInstance = null;
  }
}

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export const firebaseApp = appInstance;
export const db = dbInstance;
export const auth = authInstance;
export const firebaseInitError = initErrorMessage;
export const isFirebaseConfigured = Boolean(appInstance && dbInstance && authInstance && !initErrorMessage);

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
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const currentUser = auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined' && isFirebaseConfigured) {
  void testConnection();
}
