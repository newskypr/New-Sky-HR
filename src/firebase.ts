import { initializeApp, type FirebaseApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  signOut as firebaseSignOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDocFromServer,
  type Firestore,
} from 'firebase/firestore';
import appletConfig from '../firebase-applet-config.json';

interface RawAppletConfig {
  apiKey?: string;
  authDomain?: string;
  projectId?: string;
  storageBucket?: string;
  messagingSenderId?: string;
  appId?: string;
  firestoreDatabaseId?: string;
}

const rawConfig = (appletConfig || {}) as RawAppletConfig;

/**
 * Firebase configuration for New Sky Travel & Tours HR & Payroll.
 * Supports VITE_FIREBASE_* environment variables (Vercel / Netlify)
 * with fallback to firebase-applet-config.json.
 */
export const firebaseConfig = {
  apiKey: String(import.meta.env.VITE_FIREBASE_API_KEY || rawConfig.apiKey || '').trim(),
  authDomain: String(import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || rawConfig.authDomain || '').trim(),
  projectId: String(import.meta.env.VITE_FIREBASE_PROJECT_ID || rawConfig.projectId || '').trim(),
  storageBucket: String(
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || rawConfig.storageBucket || '',
  ).trim(),
  messagingSenderId: String(
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || rawConfig.messagingSenderId || '',
  ).trim(),
  appId: String(import.meta.env.VITE_FIREBASE_APP_ID || rawConfig.appId || '').trim(),
};

export const firestoreDatabaseId: string = String(
  import.meta.env.VITE_FIREBASE_DATABASE_ID || rawConfig.firestoreDatabaseId || '(default)',
).trim();

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    !firebaseConfig.apiKey.includes('YOUR_') &&
    !firebaseConfig.projectId.includes('YOUR_'),
);

export const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.readonly';

let app: FirebaseApp | null = null;
let auth: Auth | null = null;
let db: Firestore | null = null;
let firebaseInitError: string | null = null;

if (isFirebaseConfigured) {
  try {
    app = initializeApp(firebaseConfig);
    auth = getAuth(app);
    db =
      firestoreDatabaseId && firestoreDatabaseId !== '(default)'
        ? getFirestore(app, firestoreDatabaseId)
        : getFirestore(app);
  } catch (err) {
    firebaseInitError =
      err instanceof Error ? err.message : 'Failed to initialize Firebase client SDK.';
    console.error('Firebase initialization error:', firebaseInitError);
  }
} else {
  firebaseInitError =
    'Firebase configuration is missing. Please set VITE_FIREBASE_* environment variables or verify firebase-applet-config.json.';
}

export { app, auth, db, firebaseInitError };

function requireAuth(): Auth {
  if (!auth) {
    throw new Error(firebaseInitError || 'Firebase Authentication is not initialized.');
  }
  return auth;
}

// In-memory cache for Google OAuth access token (never stored in localStorage/sessionStorage)
let cachedCalendarAccessToken: string | null = null;

export function getCachedCalendarToken(): string | null {
  return cachedCalendarAccessToken;
}

export function clearCachedCalendarToken(): void {
  cachedCalendarAccessToken = null;
}

export async function signInWithGoogle(requestCalendarScope = false): Promise<{
  user: User;
  accessToken: string | null;
}> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account' });
  if (requestCalendarScope) {
    provider.addScope(GOOGLE_CALENDAR_SCOPE);
  }
  const result = await signInWithPopup(requireAuth(), provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (credential?.accessToken && requestCalendarScope) {
    cachedCalendarAccessToken = credential.accessToken;
  }
  return { user: result.user, accessToken: credential?.accessToken ?? null };
}

export async function connectGoogleCalendarToken(): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GOOGLE_CALENDAR_SCOPE);
  provider.setCustomParameters({ prompt: 'consent' });
  const result = await signInWithPopup(requireAuth(), provider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error(
      'Could not obtain Google Calendar access token. Please allow pop-ups and grant Calendar permission.',
    );
  }
  cachedCalendarAccessToken = credential.accessToken;
  return credential.accessToken;
}

export async function signInWithEmail(email: string, password: string): Promise<User> {
  const result = await signInWithEmailAndPassword(requireAuth(), email.trim(), password);
  return result.user;
}

export async function registerWithEmail(
  name: string,
  email: string,
  password: string,
): Promise<User> {
  const result = await createUserWithEmailAndPassword(requireAuth(), email.trim(), password);
  if (name.trim()) {
    await updateProfile(result.user, { displayName: name.trim() });
  }
  try {
    await sendEmailVerification(result.user);
  } catch {
    // Non-fatal if verification email cannot be sent immediately
  }
  return result.user;
}

export async function signOutUser(): Promise<void> {
  clearCachedCalendarToken();
  if (auth) {
    await firebaseSignOut(auth);
  }
}

export function requireCurrentAuthUser(): User {
  const realAuth = requireAuth();
  if (!realAuth.currentUser) {
    const err = new Error(
      `Not signed in (auth.currentUser is null). Please sign in again before saving. [project=${firebaseConfig.projectId}, db=${firestoreDatabaseId}]`,
    ) as Error & { code?: string };
    err.code = 'unauthenticated';
    throw err;
  }
  return realAuth.currentUser;
}

// Structured Firestore error handler per Firebase Integration Skill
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
  code: string;
  projectId: string;
  databaseId: string;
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

export function extractFirestoreErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  return 'unknown';
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): Error {
  const currentUser = auth?.currentUser ?? null;
  const code = extractFirestoreErrorCode(error);
  const rawMessage = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: rawMessage,
    code,
    projectId: firebaseConfig.projectId,
    databaseId: firestoreDatabaseId,
    authInfo: {
      userId: currentUser?.uid ?? null,
      email: currentUser?.email ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerInfo:
        currentUser?.providerData?.map((p) => ({
          providerId: p.providerId,
          email: p.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  const detailErr = new Error(
    `${rawMessage} [code=${code}, uid=${currentUser?.uid ?? 'none'}, path=${path ?? 'unknown'}, db=${firestoreDatabaseId}]`,
  ) as Error & { code?: string };
  detailErr.code = code;
  return detailErr;
}

export async function testFirestoreConnection(): Promise<void> {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Firestore client appears offline. Please verify Firebase configuration.');
    }
  }
}
