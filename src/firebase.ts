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
  deleteField,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  initializeFirestore,
  limit,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  setLogLevel,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import {
  RANK_ORDER,
  buildUniqueFallbackNickname,
  normalizeNicknameKey,
  sanitizeNickname,
  type PlayerRankId,
} from './game/ranks';
import {
  DEFAULT_SANCTUARY_ROOMS,
  sanitizeSanctuaryRooms,
  type SanctuaryRoomLevels,
} from './game/sanctuary';
import { isValidPlayerRace, type PlayerRaceId } from './game/races';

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

export class NicknameTakenError extends Error {
  readonly code = 'NICKNAME_TAKEN';
  readonly nickname: string;

  constructor(nickname: string) {
    super(`Nickname "${nickname}" is already taken.`);
    this.name = 'NicknameTakenError';
    this.nickname = nickname;
  }
}

export function isNicknameTakenError(err: unknown): boolean {
  return (
    err instanceof NicknameTakenError ||
    (err !== null &&
      typeof err === 'object' &&
      'code' in err &&
      (err as { code?: unknown }).code === 'NICKNAME_TAKEN')
  );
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

export function formatPlayerId(id: number | undefined | null): string {
  if (typeof id !== 'number' || !Number.isFinite(id) || id < 1) {
    return '000 000 000 ----';
  }
  const clamped = Math.max(1, Math.min(999999999, Math.floor(id)));
  const padded = String(clamped).padStart(13, '0');
  return `${padded.slice(0, 3)} ${padded.slice(3, 6)} ${padded.slice(6, 9)} ${padded.slice(9, 13)}`;
}

export interface UserProgressData {
  uid: string;
  playerNumericId?: number;
  displayName: string;
  nickname: string;
  email: string;
  diamonds: number;
  lifetimeDiamonds: number;
  ownedSwords: string[];
  equippedSwordId: string;
  levelsCleared: number[];
  relicsFound: number[];
  highScore: number;
  phase2Unlocked?: boolean;
  slainEnemies?: string[];
  defeatedBosses?: string[];
  highestRankId?: PlayerRankId;
  grantedOwnerRank?: boolean;
  demonVitalityUnlocked?: boolean;
  rankScore?: number;
  equippedArmorId?: string;
  ownedArmors?: string[];
  sanctuaryRooms?: SanctuaryRoomLevels;
  sanctuaryDecorations?: string[];
  unlockedAchievements?: string[];
  claimedAchievements?: string[];
  equippedTitle?: string;
  bestComboStreak?: number;
  race?: PlayerRaceId;
}

export interface LeaderboardEntry {
  uid: string;
  playerNumericId?: number;
  nickname: string;
  rankId: PlayerRankId;
  rankScore: number;
  equippedTitle: string;
  highestSwordRarity: string;
  sanctuaryLevel: number;
  achievementsCount: number;
  isOwnerBadge: boolean;
  race?: PlayerRaceId;
  updatedAtMs: number;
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
  const isAccOwner = rawEmail === OWNER_EMAIL;

  const diamonds = Math.max(0, Math.min(9999999, Math.floor(Number(raw.diamonds) || 0)));
  const lifetimeDiamonds = Math.max(
    diamonds,
    Math.min(99999999, Math.floor(Number(raw.lifetimeDiamonds) || 0))
  );

  const ownedArmorsRaw = uniqueStrings(raw.ownedArmors, 20, 64);
  const ownedArmors = ownedArmorsRaw.includes('aether_cloak')
    ? ownedArmorsRaw
    : ['aether_cloak', ...ownedArmorsRaw].slice(0, 20);
  const rawArmor = typeof raw.equippedArmorId === 'string' ? raw.equippedArmorId.slice(0, 64) : '';
  const equippedArmorId = rawArmor && ownedArmors.includes(rawArmor) ? rawArmor : 'aether_cloak';

  const grantedOwnerRank = Boolean(raw.grantedOwnerRank);
  const hasOwnerPriv = isAccOwner || grantedOwnerRank;
  const rawRank = typeof raw.highestRankId === 'string' ? raw.highestRankId : 'starter';
  const validRank: PlayerRankId = hasOwnerPriv
    ? 'owner'
    : RANK_ORDER.includes(rawRank as PlayerRankId) && rawRank !== 'owner'
    ? (rawRank as PlayerRankId)
    : 'starter';

  const cleanDisplayName = (typeof raw.displayName === 'string' && raw.displayName.trim()
    ? raw.displayName.trim()
    : fallbackName || 'Aether Knight'
  ).slice(0, 80);

  const nickname = sanitizeNickname(
    typeof raw.nickname === 'string' ? raw.nickname : '',
    cleanDisplayName
  );

  const rawNumericId =
    typeof raw.playerNumericId === 'number' &&
    Number.isInteger(raw.playerNumericId) &&
    raw.playerNumericId >= (isAccOwner ? 1 : 2) &&
    raw.playerNumericId <= 999999999
      ? raw.playerNumericId
      : undefined;
  const playerNumericId = isAccOwner ? 1 : rawNumericId;

  const result: UserProgressData = {
    uid: uid.slice(0, 128),
    displayName: cleanDisplayName,
    nickname,
    email: rawEmail.slice(0, 160),
    diamonds,
    lifetimeDiamonds,
    ownedSwords,
    equippedSwordId,
    levelsCleared: uniqueInts(raw.levelsCleared, 32),
    relicsFound: uniqueInts(raw.relicsFound, 32),
    highScore: Math.max(0, Math.min(99999999, Math.floor(Number(raw.highScore) || 0))),
    phase2Unlocked: Boolean(raw.phase2Unlocked),
    slainEnemies: uniqueStrings(raw.slainEnemies, 80, 48),
    defeatedBosses: uniqueStrings(raw.defeatedBosses, 32, 48),
    highestRankId: validRank,
    grantedOwnerRank,
    demonVitalityUnlocked: Boolean(raw.demonVitalityUnlocked) && (validRank === 'demon' || validRank === 'owner'),
    rankScore: Math.max(
      0,
      Math.min(99999999, Math.floor(Number(raw.rankScore) || 0))
    ),
    equippedArmorId,
    ownedArmors,
    sanctuaryRooms: sanitizeSanctuaryRooms(raw.sanctuaryRooms ?? DEFAULT_SANCTUARY_ROOMS),
    sanctuaryDecorations: uniqueStrings(raw.sanctuaryDecorations, 32, 64),
    unlockedAchievements: uniqueStrings(raw.unlockedAchievements, 96, 64),
    claimedAchievements: uniqueStrings(raw.claimedAchievements, 96, 64),
    equippedTitle: typeof raw.equippedTitle === 'string' ? raw.equippedTitle.slice(0, 64) : '',
    bestComboStreak: Math.max(0, Math.min(9999, Math.floor(Number(raw.bestComboStreak) || 0))),
  };
  if (isValidPlayerRace(raw.race)) {
    result.race = raw.race;
  }
  if (typeof playerNumericId === 'number') {
    result.playerNumericId = playerNumericId;
  }
  return result;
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

const saveQueueByUid = new Map<string, Promise<void>>();

function computeNextCounterState(counterSnap: {
  exists: () => boolean;
  data: () => Record<string, unknown> | undefined;
}): {
  assignedId: number;
  nextId: number;
} {
  if (!counterSnap.exists()) {
    return { assignedId: 2, nextId: 3 };
  }
  const rawNext = Number(counterSnap.data()?.nextId);
  if (!Number.isInteger(rawNext) || rawNext < 2) {
    return { assignedId: 2, nextId: 3 };
  }
  const safeNext = Math.min(999999998, rawNext);
  return { assignedId: safeNext, nextId: safeNext + 1 };
}

export async function allocateSequentialPlayerId(user: User): Promise<number | undefined> {
  if (isOwnerAccount(user)) return 1;
  if (!user.emailVerified) return undefined;
  const counterRef = doc(db, 'meta', 'playerCounter');
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const assigned = await runTransaction(db, async (tx) => {
        const counterSnap = await tx.get(counterRef);
        const { assignedId, nextId } = computeNextCounterState(counterSnap);
        tx.set(counterRef, {
          nextId,
          updatedAt: serverTimestamp(),
        });
        return assignedId;
      });
      return assigned;
    } catch (err) {
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 280 * (attempt + 1)));
        continue;
      }
      if (!isTransientOfflineError(err)) {
        console.warn('Sequential Player ID allocation deferred:', err);
      }
      return undefined;
    }
  }
  return undefined;
}

async function readDocServerFirst(ref: ReturnType<typeof doc>) {
  try {
    return await getDocFromServer(ref);
  } catch (serverReadErr) {
    if (isTransientOfflineError(serverReadErr)) {
      return await getDoc(ref);
    }
    throw serverReadErr;
  }
}

async function findAvailableNicknameCandidate(
  baseNick: string,
  uid: string,
  numericIdHint?: number,
  fallbackName = 'Aether Knight'
): Promise<{ nickname: string; nickKey: string }> {
  const candidates: string[] = [];
  const pushUnique = (nick: string) => {
    const clean = sanitizeNickname(nick, fallbackName);
    if (!candidates.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      candidates.push(clean);
    }
  };

  pushUnique(baseNick);
  if (typeof numericIdHint === 'number' && numericIdHint >= 2) {
    pushUnique(buildUniqueFallbackNickname(baseNick, numericIdHint));
  }
  for (let i = 2; i <= 15; i++) {
    pushUnique(buildUniqueFallbackNickname(baseNick, i));
  }
  pushUnique(buildUniqueFallbackNickname(baseNick, uid.slice(-4).toUpperCase()));
  pushUnique(buildUniqueFallbackNickname('Knight', String(Date.now()).slice(-5)));

  for (const cand of candidates) {
    const nickKey = normalizeNicknameKey(cand, fallbackName);
    const snap = await readDocServerFirst(doc(db, 'nicknames', nickKey));
    if (!snap.exists() || (snap.data() as { uid?: unknown })?.uid === uid) {
      return { nickname: cand, nickKey };
    }
  }

  const finalFallback = buildUniqueFallbackNickname('Player', Math.random().toString(36).slice(2, 6).toUpperCase());
  return {
    nickname: finalFallback,
    nickKey: normalizeNicknameKey(finalFallback, fallbackName),
  };
}

function buildUserUpdatePayload(
  clean: UserProgressData,
  existingDoc: Record<string, unknown>,
  ownerAcc: boolean,
  isFromCache: boolean
): Record<string, unknown> {
  const updatePayload: Record<string, unknown> = {
    displayName: clean.displayName,
    nickname: clean.nickname,
    email: clean.email,
    diamonds: clean.diamonds,
    lifetimeDiamonds: clean.lifetimeDiamonds,
    ownedSwords: clean.ownedSwords,
    equippedSwordId: clean.equippedSwordId,
    levelsCleared: clean.levelsCleared,
    relicsFound: clean.relicsFound,
    highScore: clean.highScore,
    phase2Unlocked: Boolean(clean.phase2Unlocked),
    slainEnemies: clean.slainEnemies ?? [],
    defeatedBosses: clean.defeatedBosses ?? [],
    highestRankId: clean.highestRankId ?? 'starter',
    demonVitalityUnlocked: Boolean(clean.demonVitalityUnlocked),
    rankScore: clean.rankScore ?? 0,
    equippedArmorId: clean.equippedArmorId ?? 'aether_cloak',
    ownedArmors: clean.ownedArmors ?? ['aether_cloak'],
    sanctuaryRooms: clean.sanctuaryRooms ?? { ...DEFAULT_SANCTUARY_ROOMS },
    sanctuaryDecorations: clean.sanctuaryDecorations ?? [],
    unlockedAchievements: clean.unlockedAchievements ?? [],
    claimedAchievements: clean.claimedAchievements ?? [],
    equippedTitle: clean.equippedTitle ?? '',
    bestComboStreak: clean.bestComboStreak ?? 0,
    ...(isValidPlayerRace(clean.race) ? { race: clean.race } : {}),
    updatedAt: serverTimestamp(),
  };

  if (!isValidPlayerRace(clean.race) && 'race' in existingDoc && !isValidPlayerRace(existingDoc.race)) {
    updatePayload.race = deleteField();
  }
  if (typeof clean.playerNumericId === 'number' && existingDoc.playerNumericId !== clean.playerNumericId) {
    updatePayload.playerNumericId = clean.playerNumericId;
  } else if (
    !ownerAcc &&
    'playerNumericId' in existingDoc &&
    typeof clean.playerNumericId !== 'number' &&
    (typeof existingDoc.playerNumericId !== 'number' ||
      !Number.isInteger(existingDoc.playerNumericId) ||
      existingDoc.playerNumericId < 2)
  ) {
    updatePayload.playerNumericId = deleteField();
  }
  if (ownerAcc && existingDoc.grantedOwnerRank !== true) {
    updatePayload.grantedOwnerRank = true;
  } else if (!ownerAcc && 'grantedOwnerRank' in existingDoc && typeof existingDoc.grantedOwnerRank !== 'boolean') {
    updatePayload.grantedOwnerRank = deleteField();
  }
  const hasValidCreatedAt =
    Boolean(existingDoc.createdAt) &&
    typeof (existingDoc.createdAt as { toMillis?: unknown }).toMillis === 'function';
  if (existingDoc.uid !== clean.uid) {
    updatePayload.uid = clean.uid;
  }
  if (!hasValidCreatedAt) {
    updatePayload.createdAt = serverTimestamp();
  }

  return updatePayload;
}

export async function loadOrInitUserProgress(user: User): Promise<{
  progress: UserProgressData;
  exists: boolean;
}> {
  const userPath = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  const counterRef = doc(db, 'meta', 'playerCounter');
  const fallbackName = user.displayName || 'Aether Knight';
  const fallbackEmail = (user.email || '').trim().toLowerCase();
  const ownerAcc = isOwnerAccount(user);

  let lastError: unknown = null;
  let lastOp: OperationType = OperationType.GET;
  let lastPath = userPath;

  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      lastOp = OperationType.GET;
      lastPath = userPath;
      const snap = await readDocServerFirst(ref);

      if (snap.exists()) {
        const rawDoc = snap.data() as Record<string, unknown>;
        const data = rawDoc as Partial<UserProgressData>;
        const serverGrantedOwner = ownerAcc || rawDoc.grantedOwnerRank === true;
        const clean = sanitizeProgress(
          {
            ...data,
            grantedOwnerRank: serverGrantedOwner,
          },
          user.uid,
          fallbackName,
          fallbackEmail
        );

        const existingNumericId =
          typeof rawDoc.playerNumericId === 'number' &&
          Number.isInteger(rawDoc.playerNumericId) &&
          rawDoc.playerNumericId >= (ownerAcc ? 1 : 2) &&
          rawDoc.playerNumericId <= 999999999
            ? rawDoc.playerNumericId
            : undefined;
        const needsCounterAllocation = !ownerAcc && user.emailVerified && typeof existingNumericId !== 'number';
        const preAllocatedId = needsCounterAllocation
          ? await allocateSequentialPlayerId(user)
          : undefined;

        if (ownerAcc) {
          clean.playerNumericId = 1;
        } else if (typeof existingNumericId === 'number') {
          clean.playerNumericId = existingNumericId;
        } else if (typeof preAllocatedId === 'number') {
          clean.playerNumericId = preAllocatedId;
        }

        const numericIdHint: number | undefined = clean.playerNumericId;
        const currentNickKey = normalizeNicknameKey(clean.nickname, fallbackName);
        lastPath = `nicknames/${currentNickKey}`;
        lastOp = OperationType.GET;
        const currentNickSnap = await readDocServerFirst(doc(db, 'nicknames', currentNickKey));
        const nickAlreadyOwned =
          currentNickSnap.exists() &&
          (currentNickSnap.data() as { uid?: unknown })?.uid === user.uid;

        const candidate =
          nickAlreadyOwned || !currentNickSnap.exists()
            ? { nickname: clean.nickname, nickKey: currentNickKey }
            : await findAvailableNicknameCandidate(clean.nickname, user.uid, numericIdHint, fallbackName);
        clean.nickname = candidate.nickname;

        const hasValidCreatedAt =
          Boolean(rawDoc.createdAt) &&
          typeof (rawDoc.createdAt as { toMillis?: unknown }).toMillis === 'function';
        const hasValidNumericIdToWrite =
          typeof clean.playerNumericId === 'number' && rawDoc.playerNumericId !== clean.playerNumericId;

        let needsPatch = false;
        if (!data.email && fallbackEmail) needsPatch = true;
        if (typeof rawDoc.nickname !== 'string' || rawDoc.nickname !== clean.nickname) needsPatch = true;
        if (rawDoc.uid !== user.uid) needsPatch = true;
        if (!hasValidCreatedAt) needsPatch = true;
        if (ownerAcc && rawDoc.grantedOwnerRank !== true) {
          needsPatch = true;
        } else if (!ownerAcc && 'grantedOwnerRank' in rawDoc && typeof rawDoc.grantedOwnerRank !== 'boolean') {
          needsPatch = true;
        }
        if (hasValidNumericIdToWrite) needsPatch = true;
        if (!ownerAcc && 'playerNumericId' in rawDoc && typeof existingNumericId !== 'number') needsPatch = true;
        if (!isExistingUserDocValidForPatch(rawDoc, user.uid)) needsPatch = true;

        if (!needsPatch && nickAlreadyOwned) {
          return {
            progress: clean,
            exists: true,
          };
        }

        lastOp = OperationType.UPDATE;
        lastPath = !needsPatch && !nickAlreadyOwned
          ? `nicknames/${candidate.nickKey}`
          : nickAlreadyOwned
          ? userPath
          : `${userPath}+nicknames/${candidate.nickKey}`;

        const committedProgress = await runTransaction(db, async (tx) => {
          const freshUserSnap = await tx.get(ref);
          const freshRaw = (freshUserSnap.exists() ? freshUserSnap.data() : rawDoc) as Record<string, unknown>;
          const freshExistingNumericId =
            typeof freshRaw.playerNumericId === 'number' &&
            Number.isInteger(freshRaw.playerNumericId) &&
            freshRaw.playerNumericId >= (ownerAcc ? 1 : 2) &&
            freshRaw.playerNumericId <= 999999999
              ? freshRaw.playerNumericId
              : undefined;
          const resolvedId = ownerAcc
            ? 1
            : freshExistingNumericId ?? (typeof preAllocatedId === 'number' ? preAllocatedId : undefined);

          const targetNickRef = doc(db, 'nicknames', candidate.nickKey);
          const targetNickSnap = !nickAlreadyOwned ? await tx.get(targetNickRef) : null;
          if (
            targetNickSnap &&
            targetNickSnap.exists() &&
            (targetNickSnap.data() as { uid?: unknown })?.uid !== user.uid
          ) {
            throw new NicknameTakenError(candidate.nickname);
          }

          const finalClean: UserProgressData = {
            ...clean,
            ...(typeof resolvedId === 'number' ? { playerNumericId: resolvedId } : {}),
          };

          if (needsPatch || !freshUserSnap.exists()) {
            const freshHasValidCreatedAt =
              Boolean(freshRaw.createdAt) &&
              typeof (freshRaw.createdAt as { toMillis?: unknown }).toMillis === 'function';
            const canMinimalPatch =
              freshUserSnap.exists() &&
              isExistingUserDocValidForPatch(freshRaw, user.uid) &&
              typeof freshRaw.displayName === 'string' &&
              freshRaw.displayName.length <= 80 &&
              (!('race' in freshRaw) || isValidPlayerRace(freshRaw.race)) &&
              (!('grantedOwnerRank' in freshRaw) || typeof freshRaw.grantedOwnerRank === 'boolean') &&
              (!('highestRankId' in freshRaw) ||
                (typeof freshRaw.highestRankId === 'string' &&
                  RANK_ORDER.includes(freshRaw.highestRankId as PlayerRankId) &&
                  (freshRaw.highestRankId !== 'owner' || ownerAcc || freshRaw.grantedOwnerRank === true)));

            let updatePayload: Record<string, unknown>;
            if (canMinimalPatch) {
              updatePayload = {
                updatedAt: serverTimestamp(),
              };
              if (!freshRaw.email && finalClean.email) {
                updatePayload.email = finalClean.email;
              }
              if (freshRaw.nickname !== finalClean.nickname) {
                updatePayload.nickname = finalClean.nickname;
              }
              if (freshRaw.uid !== finalClean.uid) {
                updatePayload.uid = finalClean.uid;
              }
              if (!freshHasValidCreatedAt) {
                updatePayload.createdAt = serverTimestamp();
              }
              if (ownerAcc && freshRaw.grantedOwnerRank !== true) {
                updatePayload.grantedOwnerRank = true;
                updatePayload.highestRankId = 'owner';
              }
              if (typeof finalClean.playerNumericId === 'number' && freshRaw.playerNumericId !== finalClean.playerNumericId) {
                updatePayload.playerNumericId = finalClean.playerNumericId;
              } else if (
                !ownerAcc &&
                'playerNumericId' in freshRaw &&
                typeof finalClean.playerNumericId !== 'number'
              ) {
                updatePayload.playerNumericId = deleteField();
              }
            } else {
              updatePayload = buildUserUpdatePayload(
                finalClean,
                freshRaw,
                ownerAcc,
                snap.metadata.fromCache
              );
            }
            lastOp = OperationType.UPDATE;
            lastPath = userPath;
            tx.update(ref, updatePayload);
          }

          if (targetNickSnap) {
            lastPath = `nicknames/${candidate.nickKey}`;
            if (targetNickSnap.exists()) {
              lastOp = OperationType.UPDATE;
              tx.update(targetNickRef, {
                nickname: finalClean.nickname,
                updatedAt: serverTimestamp(),
              });
            } else {
              lastOp = OperationType.CREATE;
              tx.set(targetNickRef, {
                uid: user.uid,
                nickKey: candidate.nickKey,
                nickname: finalClean.nickname,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          }
          return finalClean;
        });

        return {
          progress: committedProgress,
          exists: true,
        };
      }

      const needsCounterForNewUser = !ownerAcc && user.emailVerified;
      let numericIdHint: number | undefined = ownerAcc ? 1 : undefined;
      if (needsCounterForNewUser) {
        try {
          lastPath = 'meta/playerCounter';
          lastOp = OperationType.GET;
          const peekCounterSnap = await readDocServerFirst(counterRef);
          numericIdHint = computeNextCounterState(peekCounterSnap).assignedId;
        } catch {
          numericIdHint = undefined;
        }
      }

      lastPath = 'nicknames';
      lastOp = OperationType.GET;
      const candidate = await findAvailableNicknameCandidate(
        sanitizeNickname('', fallbackName),
        user.uid,
        numericIdHint,
        fallbackName
      );

      lastOp = OperationType.CREATE;
      lastPath = `${userPath}+nicknames/${candidate.nickKey}`;
      const committedInitial = await runTransaction(db, async (tx) => {
        const freshUserSnap = await tx.get(ref);
        if (freshUserSnap.exists()) {
          throw new Error('USER_DOC_CREATED_CONCURRENTLY');
        }
        const counterSnap = needsCounterForNewUser ? await tx.get(counterRef) : null;
        const nickRef = doc(db, 'nicknames', candidate.nickKey);
        const nickSnap = await tx.get(nickRef);
        if (nickSnap.exists() && (nickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
          throw new NicknameTakenError(candidate.nickname);
        }

        let assignedId: number | undefined = ownerAcc ? 1 : undefined;
        let counterNextToWrite: number | null = null;
        if (needsCounterForNewUser && counterSnap) {
          const nextState = computeNextCounterState(counterSnap);
          assignedId = nextState.assignedId;
          counterNextToWrite = nextState.nextId;
        }

        const initial = sanitizeProgress(
          {
            uid: user.uid,
            ...(typeof assignedId === 'number' ? { playerNumericId: assignedId } : {}),
            displayName: fallbackName,
            nickname: candidate.nickname,
            email: fallbackEmail,
            diamonds: 0,
            lifetimeDiamonds: 0,
            ownedSwords: [],
            equippedSwordId: '',
            levelsCleared: [],
            relicsFound: [],
            highScore: 0,
            phase2Unlocked: false,
            slainEnemies: [],
            defeatedBosses: [],
            highestRankId: ownerAcc ? 'owner' : 'starter',
            grantedOwnerRank: ownerAcc,
            demonVitalityUnlocked: ownerAcc,
            rankScore: ownerAcc ? 50000 : 0,
            equippedArmorId: 'aether_cloak',
            ownedArmors: ['aether_cloak'],
            sanctuaryRooms: { ...DEFAULT_SANCTUARY_ROOMS },
            sanctuaryDecorations: [],
            unlockedAchievements: [],
            claimedAchievements: [],
            equippedTitle: ownerAcc ? 'owner_creator' : '',
            bestComboStreak: 0,
          },
          user.uid,
          fallbackName,
          fallbackEmail
        );

        if (counterNextToWrite !== null) {
          tx.set(counterRef, {
            nextId: counterNextToWrite,
            updatedAt: serverTimestamp(),
          });
        }
        tx.set(ref, {
          ...initial,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (nickSnap.exists()) {
          tx.update(nickRef, {
            nickname: initial.nickname,
            updatedAt: serverTimestamp(),
          });
        } else {
          tx.set(nickRef, {
            uid: user.uid,
            nickKey: candidate.nickKey,
            nickname: initial.nickname,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        return initial;
      });
      return { progress: committedInitial, exists: true };
    } catch (error) {
      lastError = error;
      if (
        attempt < 3 &&
        (isTransientOfflineError(error) ||
          isNicknameTakenError(error) ||
          (error instanceof Error && error.message === 'USER_DOC_CREATED_CONCURRENTLY'))
      ) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
        continue;
      }
      break;
    }
  }
  handleFirestoreError(lastError, lastOp, lastPath);
}

export async function saveUserProgress(
  user: User,
  data: Partial<UserProgressData>
): Promise<void> {
  const previous = saveQueueByUid.get(user.uid) ?? Promise.resolve();
  const nextWrite = previous.catch(() => undefined).then(async () => {
    const path = `users/${user.uid}`;
    const ref = doc(db, 'users', user.uid);
    const ownerAcc = isOwnerAccount(user);
    let lastError: unknown = null;
    let lastOp: OperationType = OperationType.WRITE;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        lastOp = OperationType.GET;
        const snap = await readDocServerFirst(ref);
        if (!snap.exists()) {
          const assignedId = await allocateSequentialPlayerId(user);
          const candidate = await findAvailableNicknameCandidate(
            sanitizeNickname(data.nickname || '', user.displayName || 'Aether Knight'),
            user.uid,
            assignedId,
            user.displayName || 'Aether Knight'
          );
          const clean = sanitizeProgress(
            {
              ...data,
              nickname: candidate.nickname,
              ...(typeof assignedId === 'number' ? { playerNumericId: assignedId } : {}),
              grantedOwnerRank: ownerAcc,
            },
            user.uid,
            user.displayName || 'Aether Knight',
            user.email || ''
          );
          lastOp = OperationType.CREATE;
          await runTransaction(db, async (tx) => {
            const nickRef = doc(db, 'nicknames', candidate.nickKey);
            const nickSnap = await tx.get(nickRef);
            if (nickSnap.exists() && (nickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
              throw new NicknameTakenError(candidate.nickname);
            }
            tx.set(ref, {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            if (!nickSnap.exists()) {
              tx.set(nickRef, {
                uid: user.uid,
                nickKey: candidate.nickKey,
                nickname: clean.nickname,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }
          });
        } else {
          const existingDoc = snap.data() as Record<string, unknown>;
          const serverGrantedOwner = ownerAcc || existingDoc.grantedOwnerRank === true;
          const existingNumericId =
            typeof existingDoc.playerNumericId === 'number' &&
            Number.isInteger(existingDoc.playerNumericId) &&
            existingDoc.playerNumericId >= (ownerAcc ? 1 : 2)
              ? existingDoc.playerNumericId
              : undefined;
          const resolvedNumericId =
            ownerAcc
              ? 1
              : existingNumericId ??
                (typeof data.playerNumericId === 'number' &&
                Number.isInteger(data.playerNumericId) &&
                data.playerNumericId >= 2
                  ? data.playerNumericId
                  : await allocateSequentialPlayerId(user));
          const serverNickname =
            typeof existingDoc.nickname === 'string' && existingDoc.nickname.trim()
              ? sanitizeNickname(existingDoc.nickname, user.displayName || 'Aether Knight')
              : data.nickname;
          const existingRace = isValidPlayerRace(existingDoc.race) ? existingDoc.race : undefined;
          const resolvedRace = isValidPlayerRace(data.race) ? data.race : existingRace;
          const clean = sanitizeProgress(
            {
              ...data,
              ...(serverNickname ? { nickname: serverNickname } : {}),
              ...(typeof resolvedNumericId === 'number' ? { playerNumericId: resolvedNumericId } : {}),
              ...(resolvedRace ? { race: resolvedRace } : {}),
              grantedOwnerRank: serverGrantedOwner,
            },
            user.uid,
            user.displayName || 'Aether Knight',
            user.email || ''
          );

          const updatePayload = buildUserUpdatePayload(
            clean,
            existingDoc,
            ownerAcc,
            snap.metadata.fromCache
          );
          lastOp = OperationType.UPDATE;
          await updateDoc(ref, updatePayload);
        }
        return;
      } catch (error) {
        lastError = error;
        if (attempt < 2 && (isTransientOfflineError(error) || isNicknameTakenError(error))) {
          await new Promise((r) => setTimeout(r, 850 * (attempt + 1)));
          continue;
        }
        break;
      }
    }
    handleFirestoreError(lastError, lastOp, path);
  });

  saveQueueByUid.set(user.uid, nextWrite);
  return nextWrite;
}

function isExistingUserDocValidForPatch(
  existingDoc: Record<string, unknown>,
  uid: string
): boolean {
  const hasTimestamp =
    Boolean(existingDoc.createdAt) &&
    typeof (existingDoc.createdAt as { toMillis?: unknown }).toMillis === 'function';
  return (
    existingDoc.uid === uid &&
    typeof existingDoc.displayName === 'string' &&
    typeof existingDoc.diamonds === 'number' &&
    Number.isInteger(existingDoc.diamonds) &&
    Array.isArray(existingDoc.ownedSwords) &&
    typeof existingDoc.equippedSwordId === 'string' &&
    Array.isArray(existingDoc.levelsCleared) &&
    Array.isArray(existingDoc.relicsFound) &&
    typeof existingDoc.highScore === 'number' &&
    Number.isInteger(existingDoc.highScore) &&
    hasTimestamp
  );
}

export async function saveUserNickname(
  user: User,
  rawNickname: string,
  fallbackData?: Partial<UserProgressData>
): Promise<string> {
  if (!user.emailVerified) {
    throw new Error('Verified account required to claim a nickname.');
  }
  const cleanNick = sanitizeNickname(rawNickname, user.displayName || 'Aether Knight');
  const newNickKey = normalizeNicknameKey(cleanNick, user.displayName || 'Aether Knight');
  const previous = saveQueueByUid.get(user.uid) ?? Promise.resolve();

  const nextWrite = previous.catch(() => undefined).then(async () => {
    const path = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const newNickRef = doc(db, 'nicknames', newNickKey);
    const ownerAcc = isOwnerAccount(user);
    let lastError: unknown = null;
    let lastOp: OperationType = OperationType.WRITE;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        // Pre-allocate player ID outside nickname transaction if doc might not exist yet
        const preSnap = await readDocServerFirst(userRef);
        let preAssignedId: number | undefined = ownerAcc ? 1 : fallbackData?.playerNumericId;
        if (!preSnap.exists() && typeof preAssignedId !== 'number') {
          preAssignedId = await allocateSequentialPlayerId(user);
        }

        const commitNicknameTx = async (forceFullUserPayload: boolean) => {
          await runTransaction(db, async (tx) => {
            lastOp = OperationType.GET;
            const userSnap = await tx.get(userRef);
            const newNickSnap = await tx.get(newNickRef);

            if (newNickSnap.exists() && (newNickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
              throw new NicknameTakenError(cleanNick);
            }

            const existingRawNick =
              userSnap.exists() && typeof userSnap.data()?.nickname === 'string'
                ? String(userSnap.data()?.nickname)
                : '';
            const oldNickKey =
              existingRawNick.trim()
                ? normalizeNicknameKey(existingRawNick, user.displayName || 'Aether Knight')
                : '';
            const shouldReleaseOld = Boolean(oldNickKey && oldNickKey !== newNickKey);
            const oldNickRef = shouldReleaseOld ? doc(db, 'nicknames', oldNickKey) : null;
            const oldNickSnap = oldNickRef ? await tx.get(oldNickRef) : null;

            if (!userSnap.exists()) {
              const clean = sanitizeProgress(
                {
                  ...(fallbackData ?? {}),
                  ...(typeof preAssignedId === 'number' ? { playerNumericId: preAssignedId } : {}),
                  uid: user.uid,
                  nickname: cleanNick,
                  grantedOwnerRank: ownerAcc,
                },
                user.uid,
                user.displayName || 'Aether Knight',
                user.email || ''
              );
              lastOp = OperationType.CREATE;
              tx.set(userRef, {
                ...clean,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            } else {
              const existingDoc = userSnap.data() as Record<string, unknown>;
              lastOp = OperationType.UPDATE;
              if (!forceFullUserPayload && isExistingUserDocValidForPatch(existingDoc, user.uid)) {
                tx.update(userRef, {
                  nickname: cleanNick,
                  updatedAt: serverTimestamp(),
                });
              } else {
                const serverGrantedOwner = ownerAcc || existingDoc.grantedOwnerRank === true;
                const existingNumericId =
                  typeof existingDoc.playerNumericId === 'number' &&
                  Number.isInteger(existingDoc.playerNumericId) &&
                  existingDoc.playerNumericId >= (ownerAcc ? 1 : 2)
                    ? existingDoc.playerNumericId
                    : undefined;
                const clean = sanitizeProgress(
                  {
                    ...(fallbackData ?? {}),
                    ...(existingDoc as Partial<UserProgressData>),
                    nickname: cleanNick,
                    ...(typeof existingNumericId === 'number' ? { playerNumericId: existingNumericId } : {}),
                    grantedOwnerRank: serverGrantedOwner,
                  },
                  user.uid,
                  user.displayName || 'Aether Knight',
                  user.email || ''
                );
                const updatePayload = buildUserUpdatePayload(
                  clean,
                  existingDoc,
                  ownerAcc,
                  userSnap.metadata.fromCache
                );
                tx.update(userRef, updatePayload);
              }
            }

            if (newNickSnap.exists()) {
              tx.update(newNickRef, {
                nickname: cleanNick,
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.set(newNickRef, {
                uid: user.uid,
                nickKey: newNickKey,
                nickname: cleanNick,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
            }

            if (
              oldNickRef &&
              oldNickSnap &&
              oldNickSnap.exists() &&
              (oldNickSnap.data() as { uid?: unknown })?.uid === user.uid
            ) {
              tx.delete(oldNickRef);
            }
          });
        };

        try {
          await commitNicknameTx(false);
        } catch (firstTxErr) {
          if (isNicknameTakenError(firstTxErr) || isTransientOfflineError(firstTxErr)) {
            throw firstTxErr;
          }
          await commitNicknameTx(true);
        }
        return;
      } catch (error) {
        if (isNicknameTakenError(error)) {
          throw error;
        }
        lastError = error;
        if (attempt < 2 && isTransientOfflineError(error)) {
          await new Promise((r) => setTimeout(r, 850 * (attempt + 1)));
          continue;
        }
        break;
      }
    }

    handleFirestoreError(lastError, lastOp, path);
  });

  saveQueueByUid.set(user.uid, nextWrite);
  await nextWrite;
  return cleanNick;
}

export async function syncLeaderboardEntry(
  user: User,
  entry: Omit<LeaderboardEntry, 'uid' | 'updatedAtMs'>
): Promise<void> {
  if (!user.emailVerified) return;
  const path = `leaderboard/${user.uid}`;
  const ref = doc(db, 'leaderboard', user.uid);
  const ownerAcc = isOwnerAccount(user);
  const hasOwnerRank = ownerAcc || Boolean(entry.isOwnerBadge) || entry.rankId === 'owner';
  const safeRankId: PlayerRankId = hasOwnerRank
    ? 'owner'
    : RANK_ORDER.includes(entry.rankId) && entry.rankId !== 'owner'
    ? entry.rankId
    : 'starter';

  const safePlayerNumericId = ownerAcc
    ? 1
    : typeof entry.playerNumericId === 'number' &&
      Number.isInteger(entry.playerNumericId) &&
      entry.playerNumericId >= 2 &&
      entry.playerNumericId <= 999999999
    ? entry.playerNumericId
    : undefined;

  const payload: Record<string, unknown> = {
    uid: user.uid.slice(0, 128),
    nickname: sanitizeNickname(entry.nickname, user.displayName || 'Aether Knight'),
    rankId: safeRankId,
    rankScore: Math.max(0, Math.min(99999999, Math.floor(entry.rankScore || 0))),
    equippedTitle: String(entry.equippedTitle || '').slice(0, 64),
    highestSwordRarity: String(entry.highestSwordRarity || 'none').slice(0, 24),
    sanctuaryLevel: Math.max(0, Math.min(50, Math.floor(entry.sanctuaryLevel || 0))),
    achievementsCount: Math.max(0, Math.min(96, Math.floor(entry.achievementsCount || 0))),
    isOwnerBadge: hasOwnerRank,
    ...(isValidPlayerRace(entry.race) ? { race: entry.race } : {}),
    updatedAt: serverTimestamp(),
  };
  if (typeof safePlayerNumericId === 'number') {
    payload.playerNumericId = safePlayerNumericId;
  }

  try {
    await setDoc(ref, payload, { merge: true });
  } catch (error) {
    if (isTransientOfflineError(error)) return;
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function setPlayerOwnerRankGrant(
  ownerUser: User,
  target: UserProgressData,
  granted: boolean
): Promise<void> {
  if (!isOwnerAccount(ownerUser)) {
    throw new Error('Only the verified Creator can grant Owner Rank.');
  }
  const path = `users/${target.uid}`;
  const userRef = doc(db, 'users', target.uid);
  const lbRef = doc(db, 'leaderboard', target.uid);
  const fallbackRank: PlayerRankId = 'demon';

  try {
    await updateDoc(userRef, {
      grantedOwnerRank: granted,
      highestRankId: granted ? 'owner' : fallbackRank,
      updatedAt: serverTimestamp(),
    });
    const lbSnap = await getDoc(lbRef);
    if (lbSnap.exists()) {
      await updateDoc(lbRef, {
        rankId: granted ? 'owner' : fallbackRank,
        rankScore: granted ? Math.max(50000, Math.floor(target.rankScore || 50000)) : Math.min(99999999, Math.max(0, Math.floor(target.rankScore || 0))),
        isOwnerBadge: granted,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function fetchLeaderboard(maxRows = 150): Promise<LeaderboardEntry[]> {
  const path = 'leaderboard';
  try {
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('rankScore', 'desc'),
      limit(Math.max(10, Math.min(200, maxRows)))
    );
    const snap = await getDocs(q);
    const rows: LeaderboardEntry[] = [];
    snap.forEach((docSnap) => {
      const d = docSnap.data();
      const rawRank = typeof d.rankId === 'string' ? d.rankId : 'starter';
      const isOwnerEntry = Boolean(d.isOwnerBadge) && rawRank === 'owner';
      const numericId =
        typeof d.playerNumericId === 'number' &&
        Number.isInteger(d.playerNumericId) &&
        d.playerNumericId >= 1
          ? d.playerNumericId
          : undefined;
      rows.push({
        uid: String(d.uid || docSnap.id),
        ...(typeof numericId === 'number' ? { playerNumericId: numericId } : {}),
        nickname: sanitizeNickname(String(d.nickname || ''), 'Aether Knight'),
        rankId: RANK_ORDER.includes(rawRank as PlayerRankId)
          ? (rawRank as PlayerRankId)
          : 'starter',
        rankScore: Math.max(0, Math.floor(Number(d.rankScore) || 0)),
        equippedTitle: String(d.equippedTitle || ''),
        highestSwordRarity: String(d.highestSwordRarity || 'none'),
        sanctuaryLevel: Math.max(0, Math.floor(Number(d.sanctuaryLevel) || 0)),
        achievementsCount: Math.max(0, Math.floor(Number(d.achievementsCount) || 0)),
        isOwnerBadge: isOwnerEntry,
        ...(isValidPlayerRace(d.race) ? { race: d.race } : {}),
        updatedAtMs:
          d.updatedAt && typeof d.updatedAt.toMillis === 'function'
            ? d.updatedAt.toMillis()
            : Date.now(),
      });
    });
    return rows.sort((a, b) => {
      if (a.isOwnerBadge !== b.isOwnerBadge) return a.isOwnerBadge ? -1 : 1;
      return b.rankScore - a.rankScore;
    });
  } catch (error) {
    if (isTransientOfflineError(error)) return [];
    handleFirestoreError(error, OperationType.LIST, path);
  }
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
    return list.sort((a, b) => {
      const idA = a.playerNumericId ?? Number.MAX_SAFE_INTEGER;
      const idB = b.playerNumericId ?? Number.MAX_SAFE_INTEGER;
      if (idA !== idB) return idA - idB;
      return a.displayName.localeCompare(b.displayName);
    });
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
    nickname?: string;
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
