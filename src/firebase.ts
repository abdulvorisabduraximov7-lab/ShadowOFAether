import { initializeApp } from 'firebase/app';
import {
  type Auth,
  GoogleAuthProvider,
  browserLocalPersistence,
  browserPopupRedirectResolver,
  browserSessionPersistence,
  getAuth,
  inMemoryPersistence,
  indexedDBLocalPersistence,
  initializeAuth,
  onAuthStateChanged,
  setPersistence,
  signInWithCredential,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
setLogLevel('error');

function createFirestoreDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
        experimentalLongPollingOptions: { timeoutSeconds: 15 },
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    return getFirestore(app, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = createFirestoreDb();

let authInstance: Auth;
try {
  authInstance = initializeAuth(app, {
    persistence: [
      indexedDBLocalPersistence,
      browserLocalPersistence,
      browserSessionPersistence,
      inMemoryPersistence,
    ],
    popupRedirectResolver: browserPopupRedirectResolver,
  });
} catch {
  authInstance = getAuth(app);
}
export const auth = authInstance;

export const OWNER_EMAIL = 'abdulvorisabduraximov7@gmail.com';

export function isOwnerAccount(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return user.email.trim().toLowerCase() === OWNER_EMAIL;
}

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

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
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
void testConnection();

export interface UserProgressData {
  uid: string;
  displayName: string;
  email: string;
  diamonds: number;
  ownedSwords: string[];
  equippedSwordId: string;
  levelsCleared: number[];
  relicsFound: number[];
  highScore: number;
  phase2Unlocked?: boolean;
  slainEnemies?: string[];
  defeatedBosses?: string[];
}

export interface OwnerGiftRecord {
  giftId: string;
  senderUid: string;
  senderEmail: string;
  recipientUid: string;
  recipientEmail: string;
  recipientName: string;
  giftType: 'diamonds' | 'sword' | 'bundle';
  diamondsAmount: number;
  swordIds: string[];
  message: string;
  status: 'pending' | 'accepted';
  createdAtMs: number;
}

export function sanitizeProgress(
  raw: Partial<UserProgressData>,
  uid: string,
  fallbackName: string,
  fallbackEmail = ''
): UserProgressData {
  const uniqueStrings = (arr: unknown, max: number, maxLen: number): string[] => {
    if (!Array.isArray(arr)) return [];
    const out: string[] = [];
    for (const item of arr) {
      if (typeof item === 'string' && item.length > 0 && item.length <= maxLen && !out.includes(item)) {
        out.push(item);
        if (out.length >= max) break;
      }
    }
    return out;
  };

  const uniqueInts = (arr: unknown, max: number): number[] => {
    if (!Array.isArray(arr)) return [];
    const out: number[] = [];
    for (const item of arr) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= 30 && !out.includes(item)) {
        out.push(item);
        if (out.length >= max) break;
      }
    }
    return out;
  };

  const ownedSwords = uniqueStrings(raw.ownedSwords, 120, 64);
  const rawEq = typeof raw.equippedSwordId === 'string' ? raw.equippedSwordId.slice(0, 64) : '';
  const equippedSwordId = rawEq && ownedSwords.includes(rawEq) ? rawEq : '';
  const rawEmail =
    typeof raw.email === 'string' && raw.email.trim()
      ? raw.email.trim().toLowerCase()
      : (fallbackEmail || '').trim().toLowerCase();

  return {
    uid: uid.slice(0, 128),
    displayName: (typeof raw.displayName === 'string' && raw.displayName.trim()
      ? raw.displayName.trim()
      : fallbackName || 'Aether Knight'
    ).slice(0, 80),
    email: rawEmail.slice(0, 160),
    diamonds: Math.max(0, Math.min(9999999, Math.floor(Number(raw.diamonds) || 0))),
    ownedSwords,
    equippedSwordId,
    levelsCleared: uniqueInts(raw.levelsCleared, 32),
    relicsFound: uniqueInts(raw.relicsFound, 32),
    highScore: Math.max(0, Math.min(99999999, Math.floor(Number(raw.highScore) || 0))),
    phase2Unlocked: Boolean(raw.phase2Unlocked),
    slainEnemies: uniqueStrings(raw.slainEnemies, 80, 48),
    defeatedBosses: uniqueStrings(raw.defeatedBosses, 32, 48),
  };
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

interface GoogleAccountsOAuth2 {
  initTokenClient: (config: {
    client_id: string;
    scope: string;
    prompt?: string;
    callback: (response: { access_token?: string; error?: string; error_description?: string }) => void;
    error_callback?: (error: { type?: string; message?: string }) => void;
  }) => { requestAccessToken: (overrideConfig?: { prompt?: string }) => void };
}

function getGoogleOAuth2(): GoogleAccountsOAuth2 | null {
  if (typeof window === 'undefined') return null;
  const g = (window as unknown as { google?: { accounts?: { oauth2?: GoogleAccountsOAuth2 } } }).google;
  return g?.accounts?.oauth2 ?? null;
}

let gsiLoadPromise: Promise<void> | null = null;

export function preloadGoogleSignInSupport(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve();
  if (getGoogleOAuth2()) return Promise.resolve();
  if (gsiLoadPromise) return gsiLoadPromise;

  gsiLoadPromise = new Promise<void>((resolve) => {
    const existing = document.querySelector('script[data-gis-client="true"]');
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.dataset.gisClient = 'true';
    script.onload = () => resolve();
    script.onerror = () => resolve();
    document.head.appendChild(script);
  });

  return gsiLoadPromise;
}

async function signInViaGoogleIdentityFallback(): Promise<User | null> {
  const clientId = (firebaseConfig as { oAuthClientId?: string }).oAuthClientId;
  if (!clientId) return null;

  await preloadGoogleSignInSupport();
  const oauth2 = getGoogleOAuth2();
  if (!oauth2) return null;

  const accessToken = await new Promise<string>((resolve, reject) => {
    let settled = false;
    const finish = (fn: () => void) => {
      if (settled) return;
      settled = true;
      fn();
    };

    try {
      const client = oauth2.initTokenClient({
        client_id: clientId,
        scope: 'openid email profile',
        prompt: 'select_account',
        callback: (resp) => {
          if (resp.access_token) {
            finish(() => resolve(resp.access_token as string));
          } else {
            finish(() => reject(new Error(resp.error_description || resp.error || 'auth/popup-closed-by-user')));
          }
        },
        error_callback: (err) => {
          const msg = err?.type === 'popup_closed' ? 'auth/popup-closed-by-user' : err?.message || 'auth/internal-error';
          finish(() => reject(new Error(msg)));
        },
      });
      client.requestAccessToken({ prompt: 'select_account' });
    } catch (err) {
      finish(() => reject(err));
    }
  });

  const cred = GoogleAuthProvider.credential(null, accessToken);
  const res = await signInWithCredential(auth, cred);
  return res.user;
}

export function getAuthErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof (err as { code?: unknown }).code === 'string') {
    return (err as { code: string }).code;
  }
  const msg = err instanceof Error ? err.message : String(err);
  const match = /\((auth\/[^)]+)\)/.exec(msg);
  if (match) return match[1];
  if (msg.includes('auth/')) {
    const token = /(auth\/[a-z0-9-]+)/.exec(msg);
    if (token) return token[1];
  }
  return '';
}

export async function signInWithGoogleAccount(): Promise<User> {
  try {
    const res = await signInWithPopup(auth, googleProvider, browserPopupRedirectResolver);
    return res.user;
  } catch (err) {
    const code = getAuthErrorCode(err);
    const shouldFallback =
      code === 'auth/internal-error' ||
      code === 'auth/web-storage-unsupported' ||
      code === 'auth/operation-not-supported-in-this-environment';

    if (!shouldFallback) {
      throw err;
    }

    // Fallback 1: Direct Google Identity Services OAuth token -> Firebase Credential (bypasses gapi/firebaseapp iframe)
    try {
      const fallbackUser = await signInViaGoogleIdentityFallback();
      if (fallbackUser) {
        return fallbackUser;
      }
    } catch (gisErr) {
      const gisCode = getAuthErrorCode(gisErr);
      if (gisCode === 'auth/popup-closed-by-user') {
        throw gisErr;
      }
    }

    // Fallback 2: Switch to in-memory/session persistence & retry popup with fresh provider
    try {
      await setPersistence(auth, inMemoryPersistence);
      const freshProvider = new GoogleAuthProvider();
      freshProvider.setCustomParameters({ prompt: 'select_account' });
      const retryRes = await signInWithPopup(auth, freshProvider, browserPopupRedirectResolver);
      return retryRes.user;
    } catch {
      throw err;
    }
  }
}

export async function signOutAccount(): Promise<void> {
  await signOut(auth);
}

function isTransientOfflineError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '') : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend')
  );
}

export async function loadOrInitUserProgress(user: User): Promise<{
  progress: UserProgressData;
  exists: boolean;
}> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const fallbackName = user.displayName || 'Aether Knight';
  const fallbackEmail = (user.email || '').trim().toLowerCase();

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const data = snap.data() as Partial<UserProgressData>;
        const clean = sanitizeProgress(data, user.uid, fallbackName, fallbackEmail);
        // Sync email if missing on legacy user doc so Owner Panel can find the player
        if (!data.email && fallbackEmail) {
          await updateDoc(ref, {
            email: fallbackEmail.slice(0, 160),
            updatedAt: serverTimestamp(),
          });
        }
        return {
          progress: clean,
          exists: true,
        };
      }
      const initial = sanitizeProgress(
        {
          uid: user.uid,
          displayName: fallbackName,
          email: fallbackEmail,
          diamonds: 0,
          ownedSwords: [],
          equippedSwordId: '',
          levelsCleared: [],
          relicsFound: [],
          highScore: 0,
          phase2Unlocked: false,
          slainEnemies: [],
          defeatedBosses: [],
        },
        user.uid,
        fallbackName,
        fallbackEmail
      );
      await setDoc(ref, {
        ...initial,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return { progress: initial, exists: true };
    } catch (error) {
      lastError = error;
      if (attempt < 3 && isTransientOfflineError(error)) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  handleFirestoreError(lastError, OperationType.GET, path);
}

export async function saveUserProgress(
  user: User,
  data: Partial<UserProgressData>
): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const clean = sanitizeProgress(
    data,
    user.uid,
    user.displayName || 'Aether Knight',
    user.email || ''
  );
  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ...clean,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          displayName: clean.displayName,
          email: clean.email,
          diamonds: clean.diamonds,
          ownedSwords: clean.ownedSwords,
          equippedSwordId: clean.equippedSwordId,
          levelsCleared: clean.levelsCleared,
          relicsFound: clean.relicsFound,
          highScore: clean.highScore,
          phase2Unlocked: Boolean(clean.phase2Unlocked),
          slainEnemies: clean.slainEnemies ?? [],
          defeatedBosses: clean.defeatedBosses ?? [],
          updatedAt: serverTimestamp(),
        });
      }
      return;
    } catch (error) {
      lastError = error;
      if (attempt < 2 && isTransientOfflineError(error)) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  handleFirestoreError(lastError, OperationType.WRITE, path);
}

export async function listRegisteredUsersForOwner(): Promise<UserProgressData[]> {
  const path = 'users';
  try {
    const snap = await getDocs(collection(db, 'users'));
    const list: UserProgressData[] = [];
    snap.forEach((docSnap) => {
      const data = docSnap.data() as Partial<UserProgressData>;
      list.push(
        sanitizeProgress(
          data,
          docSnap.id,
          data.displayName || 'Aether Knight',
          data.email || ''
        )
      );
    });
    return list.sort((a, b) => a.displayName.localeCompare(b.displayName));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function sendOwnerGift(
  ownerUser: User,
  target: UserProgressData,
  diamondsAmount: number,
  swordIds: string[],
  message: string
): Promise<OwnerGiftRecord> {
  const cleanDiamonds = Math.max(0, Math.min(9999999, Math.floor(Number(diamondsAmount) || 0)));
  const cleanSwords: string[] = [];
  for (const sid of swordIds) {
    if (typeof sid === 'string' && sid.length > 0 && sid.length <= 64 && !cleanSwords.includes(sid)) {
      cleanSwords.push(sid);
      if (cleanSwords.length >= 20) break;
    }
  }
  const cleanMessage = message.trim().slice(0, 160);
  const giftType: 'diamonds' | 'sword' | 'bundle' =
    cleanDiamonds > 0 && cleanSwords.length > 0
      ? 'bundle'
      : cleanSwords.length > 0
      ? 'sword'
      : 'diamonds';
  const giftId = `gift_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `owner_gifts/${giftId}`;

  const payload = {
    giftId,
    senderUid: ownerUser.uid.slice(0, 128),
    senderEmail: (ownerUser.email || OWNER_EMAIL).trim().toLowerCase().slice(0, 160),
    recipientUid: target.uid.slice(0, 128),
    recipientEmail: (target.email || '').trim().toLowerCase().slice(0, 160),
    recipientName: (target.displayName || 'Aether Knight').trim().slice(0, 80),
    giftType,
    diamondsAmount: cleanDiamonds,
    swordIds: cleanSwords,
    message: cleanMessage,
    status: 'pending' as const,
  };

  try {
    await setDoc(doc(db, 'owner_gifts', giftId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      createdAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeUserPendingGifts(
  uid: string,
  onUpdate: (gifts: OwnerGiftRecord[]) => void
): () => void {
  const path = 'owner_gifts';
  const q = query(
    collection(db, 'owner_gifts'),
    where('recipientUid', '==', uid),
    where('status', '==', 'pending')
  );
  return onSnapshot(
    q,
    (snap) => {
      const items: OwnerGiftRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        const ts = d.createdAt && typeof d.createdAt.toMillis === 'function' ? d.createdAt.toMillis() : Date.now();
        items.push({
          giftId: String(d.giftId || docSnap.id),
          senderUid: String(d.senderUid || ''),
          senderEmail: String(d.senderEmail || ''),
          recipientUid: String(d.recipientUid || uid),
          recipientEmail: String(d.recipientEmail || ''),
          recipientName: String(d.recipientName || ''),
          giftType: d.giftType === 'sword' || d.giftType === 'bundle' ? d.giftType : 'diamonds',
          diamondsAmount: Math.max(0, Math.floor(Number(d.diamondsAmount) || 0)),
          swordIds: Array.isArray(d.swordIds) ? d.swordIds.filter((s): s is string => typeof s === 'string') : [],
          message: String(d.message || ''),
          status: d.status === 'accepted' ? 'accepted' : 'pending',
          createdAtMs: ts,
        });
      });
      items.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(items);
    },
    (error) => {
      if (isTransientOfflineError(error)) {
        return;
      }
      const errInfo: FirestoreErrorInfo = {
        error: error instanceof Error ? error.message : String(error),
        authInfo: {
          userId: auth.currentUser?.uid,
          email: auth.currentUser?.email,
          emailVerified: auth.currentUser?.emailVerified,
          isAnonymous: auth.currentUser?.isAnonymous,
          tenantId: auth.currentUser?.tenantId,
          providerInfo:
            auth.currentUser?.providerData?.map((provider) => ({
              providerId: provider.providerId,
              email: provider.email,
            })) || [],
        },
        operationType: OperationType.LIST,
        path,
      };
      console.error('Firestore Error:', JSON.stringify(errInfo));
    }
  );
}

export async function acceptOwnerGift(
  user: User,
  gift: OwnerGiftRecord,
  currentProgress: {
    displayName: string;
    diamonds: number;
    ownedSwords: string[];
    equippedSwordId: string;
    levelsCleared: number[];
    relicsFound: number[];
    highScore: number;
    slainEnemies?: string[];
    defeatedBosses?: string[];
  }
): Promise<{
  newDiamonds: number;
  newOwnedSwords: string[];
}> {
  const path = `owner_gifts/${gift.giftId}`;
  const userRef = doc(db, 'users', user.uid);
  const giftRef = doc(db, 'owner_gifts', gift.giftId);

  const newDiamonds = Math.min(9999999, Math.max(0, currentProgress.diamonds) + Math.max(0, gift.diamondsAmount));
  const mergedSwords = [...currentProgress.ownedSwords];
  for (const sid of gift.swordIds) {
    if (!mergedSwords.includes(sid) && mergedSwords.length < 120) {
      mergedSwords.push(sid);
    }
  }

  try {
    const userSnap = await getDoc(userRef);
    const batch = writeBatch(db);
    const clean = sanitizeProgress(
      {
        ...currentProgress,
        diamonds: newDiamonds,
        ownedSwords: mergedSwords,
      },
      user.uid,
      user.displayName || currentProgress.displayName || 'Aether Knight',
      user.email || ''
    );

    if (!userSnap.exists()) {
      batch.set(userRef, {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.update(userRef, {
        diamonds: clean.diamonds,
        ownedSwords: clean.ownedSwords,
        email: clean.email,
        updatedAt: serverTimestamp(),
      });
    }

    batch.update(giftRef, {
      status: 'accepted',
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return {
      newDiamonds: clean.diamonds,
      newOwnedSwords: clean.ownedSwords,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function declineOwnerGift(giftId: string): Promise<void> {
  const path = `owner_gifts/${giftId}`;
  try {
    await deleteDoc(doc(db, 'owner_gifts', giftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
