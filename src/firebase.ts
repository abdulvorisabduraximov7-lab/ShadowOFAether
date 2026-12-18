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
import type { ArenaWorldTheme } from './game/types';

const app = initializeApp(firebaseConfig);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
setLogLevel('error');

function createFirestoreDb(): Firestore {
  try {
    return initializeFirestore(
      app,
      {
        experimentalForceLongPolling: true,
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
export const OWNER_EMAILS: readonly string[] = [
  'abdulvorisabduraximov7@gmail.com',
  'abdulvorisabduraximov1@gmail.com',
];

export function isOwnerEmail(email: string | null | undefined): boolean {
  if (!email || typeof email !== 'string') return false;
  return OWNER_EMAILS.includes(email.trim().toLowerCase());
}

export function isOwnerAccount(user: User | null): boolean {
  if (!user || !user.emailVerified || !user.email) return false;
  return isOwnerEmail(user.email);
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
  const errCode =
    error && typeof error === 'object' && 'code' in error
      ? String((error as { code?: unknown }).code ?? '').trim()
      : '';
  const rawMsg = error instanceof Error ? error.message : String(error);
  const errInfo: FirestoreErrorInfo = {
    error: errCode && !rawMsg.includes(errCode) ? `[${errCode}] ${rawMsg}` : rawMsg,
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
  const isAccOwner = isOwnerEmail(rawEmail);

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

function mergeUniqueStrings(a: unknown, b: unknown, max: number, maxLen: number): string[] {
  const out: string[] = [];
  const pushFrom = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === 'string' && item.length > 0 && item.length <= maxLen && !out.includes(item)) {
        out.push(item);
        if (out.length >= max) return;
      }
    }
  };
  pushFrom(a);
  if (out.length < max) pushFrom(b);
  return out;
}

function mergeUniqueInts(a: unknown, b: unknown, max: number): number[] {
  const out: number[] = [];
  const pushFrom = (arr: unknown) => {
    if (!Array.isArray(arr)) return;
    for (const item of arr) {
      if (typeof item === 'number' && Number.isInteger(item) && item >= 0 && item <= 30 && !out.includes(item)) {
        out.push(item);
        if (out.length >= max) return;
      }
    }
  };
  pushFrom(a);
  if (out.length < max) pushFrom(b);
  return out;
}

function pickHigherRank(a: PlayerRankId | undefined, b: PlayerRankId | undefined, hasOwnerPriv: boolean): PlayerRankId {
  if (hasOwnerPriv) return 'owner';
  const ia = a && RANK_ORDER.includes(a) && a !== 'owner' ? RANK_ORDER.indexOf(a) : 0;
  const ib = b && RANK_ORDER.includes(b) && b !== 'owner' ? RANK_ORDER.indexOf(b) : 0;
  return RANK_ORDER[Math.max(ia, ib)] ?? 'starter';
}

export function mergeUserProgressData(
  baseRaw: Partial<UserProgressData> | Record<string, unknown>,
  incomingRaw: Partial<UserProgressData> | Record<string, unknown>,
  uid: string,
  fallbackName: string,
  fallbackEmail = '',
  options?: {
    preferIncomingDiamonds?: boolean;
    preferIncomingEquippedSword?: boolean;
    preferIncomingIdentity?: boolean;
    preserveExistingSwords?: boolean;
  }
): UserProgressData {
  const baseObj = (baseRaw ?? {}) as Record<string, unknown>;
  const incObj = (incomingRaw ?? {}) as Record<string, unknown>;
  const ownerEmailMatch =
    isOwnerEmail(fallbackEmail) ||
    (typeof baseObj.email === 'string' && isOwnerEmail(baseObj.email)) ||
    (typeof incObj.email === 'string' && isOwnerEmail(incObj.email));

  const grantedOwnerRank = Boolean(baseObj.grantedOwnerRank) || Boolean(incObj.grantedOwnerRank);
  const hasOwnerPriv = ownerEmailMatch || grantedOwnerRank;

  const baseDiamonds =
    typeof baseObj.diamonds === 'number' && Number.isFinite(baseObj.diamonds)
      ? Math.max(0, Math.min(9999999, Math.floor(baseObj.diamonds)))
      : 0;
  const hasIncomingDiamonds =
    typeof incObj.diamonds === 'number' && Number.isFinite(incObj.diamonds);
  const incomingDiamonds = hasIncomingDiamonds
    ? Math.max(0, Math.min(9999999, Math.floor(incObj.diamonds as number)))
    : baseDiamonds;
  const resolvedDiamonds =
    options?.preferIncomingDiamonds !== false && hasIncomingDiamonds
      ? incomingDiamonds
      : baseDiamonds;

  const baseLifetime =
    typeof baseObj.lifetimeDiamonds === 'number' && Number.isFinite(baseObj.lifetimeDiamonds)
      ? Math.max(0, Math.min(99999999, Math.floor(baseObj.lifetimeDiamonds)))
      : 0;
  const incLifetime =
    typeof incObj.lifetimeDiamonds === 'number' && Number.isFinite(incObj.lifetimeDiamonds)
      ? Math.max(0, Math.min(99999999, Math.floor(incObj.lifetimeDiamonds)))
      : 0;

  const mergedOwnedSwords =
    options?.preserveExistingSwords !== false
      ? mergeUniqueStrings(baseObj.ownedSwords, incObj.ownedSwords, 120, 64)
      : Array.isArray(incObj.ownedSwords)
      ? mergeUniqueStrings(incObj.ownedSwords, undefined, 120, 64)
      : mergeUniqueStrings(baseObj.ownedSwords, undefined, 120, 64);

  const incEq = typeof incObj.equippedSwordId === 'string' ? incObj.equippedSwordId.slice(0, 64) : undefined;
  const baseEq = typeof baseObj.equippedSwordId === 'string' ? baseObj.equippedSwordId.slice(0, 64) : '';
  let resolvedEquippedSword = '';
  if (options?.preferIncomingEquippedSword !== false && incEq !== undefined) {
    resolvedEquippedSword = incEq === '' || mergedOwnedSwords.includes(incEq) ? incEq : (mergedOwnedSwords.includes(baseEq) ? baseEq : '');
  } else {
    resolvedEquippedSword = baseEq && mergedOwnedSwords.includes(baseEq) ? baseEq : (incEq && mergedOwnedSwords.includes(incEq) ? incEq : '');
  }

  const baseRooms = sanitizeSanctuaryRooms(baseObj.sanctuaryRooms);
  const incRooms = sanitizeSanctuaryRooms(incObj.sanctuaryRooms);
  const mergedRooms: SanctuaryRoomLevels = {
    hall: Math.max(1, Math.min(5, Math.max(baseRooms.hall, incRooms.hall))),
    armory: Math.max(0, Math.min(5, Math.max(baseRooms.armory, incRooms.armory))),
    trophy_vault: Math.max(0, Math.min(5, Math.max(baseRooms.trophy_vault, incRooms.trophy_vault))),
    forge: Math.max(0, Math.min(5, Math.max(baseRooms.forge, incRooms.forge))),
    observatory: Math.max(0, Math.min(5, Math.max(baseRooms.observatory, incRooms.observatory))),
    abyss_altar: Math.max(0, Math.min(5, Math.max(baseRooms.abyss_altar, incRooms.abyss_altar))),
  };

  const baseNick = typeof baseObj.nickname === 'string' && baseObj.nickname.trim() ? baseObj.nickname : undefined;
  const incNick = typeof incObj.nickname === 'string' && incObj.nickname.trim() ? incObj.nickname : undefined;
  const resolvedNick = options?.preferIncomingIdentity
    ? (incNick ?? baseNick ?? '')
    : (baseNick ?? incNick ?? '');

  const baseRace = isValidPlayerRace(baseObj.race) ? baseObj.race : undefined;
  const incRace = isValidPlayerRace(incObj.race) ? incObj.race : undefined;
  const resolvedRace = options?.preferIncomingIdentity
    ? (incRace ?? baseRace)
    : (baseRace ?? incRace);

  const basePid =
    typeof baseObj.playerNumericId === 'number' &&
    Number.isInteger(baseObj.playerNumericId) &&
    baseObj.playerNumericId >= (ownerEmailMatch ? 1 : 2) &&
    baseObj.playerNumericId <= 999999999
      ? baseObj.playerNumericId
      : undefined;
  const incPid =
    typeof incObj.playerNumericId === 'number' &&
    Number.isInteger(incObj.playerNumericId) &&
    incObj.playerNumericId >= (ownerEmailMatch ? 1 : 2) &&
    incObj.playerNumericId <= 999999999
      ? incObj.playerNumericId
      : undefined;

  const baseRank = typeof baseObj.highestRankId === 'string' ? (baseObj.highestRankId as PlayerRankId) : undefined;
  const incRank = typeof incObj.highestRankId === 'string' ? (incObj.highestRankId as PlayerRankId) : undefined;
  const resolvedRank = pickHigherRank(baseRank, incRank, hasOwnerPriv);

  const merged: Partial<UserProgressData> = {
    uid,
    playerNumericId: ownerEmailMatch ? 1 : (basePid ?? incPid),
    displayName:
      (typeof incObj.displayName === 'string' && incObj.displayName.trim()
        ? incObj.displayName
        : typeof baseObj.displayName === 'string' && baseObj.displayName.trim()
        ? baseObj.displayName
        : fallbackName),
    nickname: resolvedNick,
    email:
      (typeof baseObj.email === 'string' && baseObj.email.trim()
        ? baseObj.email
        : typeof incObj.email === 'string' && incObj.email.trim()
        ? incObj.email
        : fallbackEmail),
    diamonds: resolvedDiamonds,
    lifetimeDiamonds: Math.max(baseLifetime, incLifetime, resolvedDiamonds),
    ownedSwords: mergedOwnedSwords,
    equippedSwordId: resolvedEquippedSword,
    levelsCleared: mergeUniqueInts(baseObj.levelsCleared, incObj.levelsCleared, 32),
    relicsFound: mergeUniqueInts(baseObj.relicsFound, incObj.relicsFound, 32),
    highScore: Math.max(
      Math.floor(Number(baseObj.highScore) || 0),
      Math.floor(Number(incObj.highScore) || 0)
    ),
    phase2Unlocked: Boolean(baseObj.phase2Unlocked) || Boolean(incObj.phase2Unlocked),
    slainEnemies: mergeUniqueStrings(baseObj.slainEnemies, incObj.slainEnemies, 80, 48),
    defeatedBosses: mergeUniqueStrings(baseObj.defeatedBosses, incObj.defeatedBosses, 32, 48),
    highestRankId: resolvedRank,
    grantedOwnerRank,
    demonVitalityUnlocked:
      (Boolean(baseObj.demonVitalityUnlocked) || Boolean(incObj.demonVitalityUnlocked)) &&
      (resolvedRank === 'demon' || resolvedRank === 'owner' || hasOwnerPriv),
    rankScore: Math.max(
      Math.floor(Number(baseObj.rankScore) || 0),
      Math.floor(Number(incObj.rankScore) || 0)
    ),
    equippedArmorId:
      typeof incObj.equippedArmorId === 'string' && incObj.equippedArmorId.trim()
        ? incObj.equippedArmorId
        : typeof baseObj.equippedArmorId === 'string' && baseObj.equippedArmorId.trim()
        ? baseObj.equippedArmorId
        : 'aether_cloak',
    ownedArmors: mergeUniqueStrings(baseObj.ownedArmors, incObj.ownedArmors, 20, 64),
    sanctuaryRooms: mergedRooms,
    sanctuaryDecorations: mergeUniqueStrings(baseObj.sanctuaryDecorations, incObj.sanctuaryDecorations, 32, 64),
    unlockedAchievements: mergeUniqueStrings(baseObj.unlockedAchievements, incObj.unlockedAchievements, 96, 64),
    claimedAchievements: mergeUniqueStrings(baseObj.claimedAchievements, incObj.claimedAchievements, 96, 64),
    equippedTitle:
      typeof incObj.equippedTitle === 'string'
        ? incObj.equippedTitle
        : typeof baseObj.equippedTitle === 'string'
        ? baseObj.equippedTitle
        : '',
    bestComboStreak: Math.max(
      Math.floor(Number(baseObj.bestComboStreak) || 0),
      Math.floor(Number(incObj.bestComboStreak) || 0)
    ),
    ...(resolvedRace ? { race: resolvedRace } : {}),
  };

  return sanitizeProgress(merged, uid, fallbackName, fallbackEmail);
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
  const code = 'code' in error ? String((error as { code?: unknown }).code ?? '').toLowerCase() : '';
  const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'deadline-exceeded' ||
    code === 'aborted' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('firestore_timeout') ||
    msg.includes('timed out') ||
    msg.includes('deadline-exceeded')
  );
}

const saveQueueByUid = new Map<string, Promise<void>>();

export async function waitForPendingSaves(uid: string, timeoutMs = 2500): Promise<void> {
  const pending = saveQueueByUid.get(uid);
  if (!pending) return;
  await Promise.race([
    pending.catch(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
  ]);
}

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
  _isFromCache: boolean
): Record<string, unknown> {
  const rooms = clean.sanctuaryRooms ?? { ...DEFAULT_SANCTUARY_ROOMS };
  const cleanRooms = {
    hall: Math.trunc(rooms.hall ?? 1),
    armory: Math.trunc(rooms.armory ?? 0),
    trophy_vault: Math.trunc(rooms.trophy_vault ?? 0),
    forge: Math.trunc(rooms.forge ?? 0),
    observatory: Math.trunc(rooms.observatory ?? 0),
    abyss_altar: Math.trunc(rooms.abyss_altar ?? 0),
  };

  const updatePayload: Record<string, unknown> = {
    displayName: clean.displayName,
    nickname: clean.nickname,
    email: clean.email,
    diamonds: Math.trunc(clean.diamonds),
    lifetimeDiamonds: Math.trunc(clean.lifetimeDiamonds),
    ownedSwords: clean.ownedSwords,
    equippedSwordId: clean.equippedSwordId,
    levelsCleared: clean.levelsCleared.map((n) => Math.trunc(n)),
    relicsFound: clean.relicsFound.map((n) => Math.trunc(n)),
    highScore: Math.trunc(clean.highScore),
    phase2Unlocked: Boolean(clean.phase2Unlocked),
    slainEnemies: clean.slainEnemies ?? [],
    defeatedBosses: clean.defeatedBosses ?? [],
    highestRankId: ownerAcc ? 'owner' : (clean.highestRankId ?? 'starter'),
    demonVitalityUnlocked: Boolean(clean.demonVitalityUnlocked),
    rankScore: Math.trunc(clean.rankScore ?? 0),
    equippedArmorId: clean.equippedArmorId ?? 'aether_cloak',
    ownedArmors: clean.ownedArmors ?? ['aether_cloak'],
    sanctuaryRooms: cleanRooms,
    sanctuaryDecorations: clean.sanctuaryDecorations ?? [],
    unlockedAchievements: clean.unlockedAchievements ?? [],
    claimedAchievements: clean.claimedAchievements ?? [],
    equippedTitle: clean.equippedTitle ?? '',
    bestComboStreak: Math.trunc(clean.bestComboStreak ?? 0),
    ...(isValidPlayerRace(clean.race) ? { race: clean.race } : {}),
    updatedAt: serverTimestamp(),
  };

  if (!isValidPlayerRace(clean.race) && 'race' in existingDoc && !isValidPlayerRace(existingDoc.race)) {
    updatePayload.race = deleteField();
  }
  if (typeof clean.playerNumericId === 'number') {
    updatePayload.playerNumericId = Math.trunc(clean.playerNumericId);
  } else if (
    !ownerAcc &&
    'playerNumericId' in existingDoc &&
    (typeof existingDoc.playerNumericId !== 'number' ||
      !Number.isInteger(existingDoc.playerNumericId) ||
      existingDoc.playerNumericId < 2 ||
      existingDoc.playerNumericId > 999999999)
  ) {
    updatePayload.playerNumericId = deleteField();
  }
  if (ownerAcc) {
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

const ALLOWED_USER_UPDATE_KEYS = new Set([
  'uid', 'playerNumericId', 'displayName', 'nickname', 'email', 'diamonds', 'lifetimeDiamonds',
  'ownedSwords', 'equippedSwordId', 'levelsCleared', 'relicsFound', 'highScore',
  'phase2Unlocked', 'slainEnemies', 'defeatedBosses',
  'highestRankId', 'grantedOwnerRank', 'demonVitalityUnlocked', 'rankScore', 'equippedArmorId', 'ownedArmors',
  'sanctuaryRooms', 'sanctuaryDecorations', 'unlockedAchievements',
  'claimedAchievements', 'equippedTitle', 'bestComboStreak', 'race',
  'createdAt', 'updatedAt',
]);

async function buildUserUpdateDiag(
  user: User,
  mode: string,
  existingDoc: Record<string, unknown>,
  updatePayload: Record<string, unknown>
): Promise<string> {
  const tokenInfo = await Promise.race([
    user.getIdTokenResult().then((res) => ({
      em: typeof res.claims.email === 'string' ? res.claims.email : `missing(${typeof res.claims.email})`,
      ev: String(res.claims.email_verified),
      prov: String((res.claims.firebase as { sign_in_provider?: unknown } | undefined)?.sign_in_provider ?? 'none'),
    })),
    new Promise<{ em: string; ev: string; prov: string }>((resolve) =>
      setTimeout(() => resolve({ em: 'timeout', ev: 'timeout', prov: 'timeout' }), 1200)
    ),
  ]).catch(() => ({ em: 'err', ev: 'err', prov: 'err' }));

  const merged: Record<string, unknown> = { ...existingDoc, ...updatePayload };
  const bad: string[] = [];
  for (const k of Object.keys(updatePayload)) {
    if (!ALLOWED_USER_UPDATE_KEYS.has(k)) bad.push(`ukey:${k}`);
  }
  const hasCaMs =
    Boolean(existingDoc.createdAt) &&
    typeof (existingDoc.createdAt as { toMillis?: unknown }).toMillis === 'function';
  if (typeof merged.uid !== 'string' || !/^[a-zA-Z0-9_-]{1,128}$/.test(merged.uid) || merged.uid !== user.uid) {
    bad.push(`uid:${String(merged.uid)}`);
  }
  if (typeof merged.displayName !== 'string' || merged.displayName.length > 80) bad.push('displayName');
  if ('nickname' in merged && (typeof merged.nickname !== 'string' || merged.nickname.length < 1 || merged.nickname.length > 20)) {
    bad.push(`nick:${String(merged.nickname)}`);
  }
  if ('email' in merged && (typeof merged.email !== 'string' || merged.email.length > 160)) bad.push('email');
  if (typeof merged.diamonds !== 'number' || !Number.isInteger(merged.diamonds) || merged.diamonds < 0) bad.push('diamonds');
  if (!isStringListValid(merged.ownedSwords, 120, 64)) bad.push('ownedSwords');
  if (typeof merged.equippedSwordId !== 'string' || merged.equippedSwordId.length > 64) bad.push('equippedSwordId');
  if (!isIntListValid(merged.levelsCleared, 32)) bad.push('levelsCleared');
  if (!isIntListValid(merged.relicsFound, 32)) bad.push('relicsFound');
  if (typeof merged.highScore !== 'number' || !Number.isInteger(merged.highScore) || merged.highScore < 0) bad.push('highScore');
  if ('slainEnemies' in merged && !isStringListValid(merged.slainEnemies, 80, 48)) bad.push('slainEnemies');
  if ('defeatedBosses' in merged && !isStringListValid(merged.defeatedBosses, 32, 48)) bad.push('defeatedBosses');
  if ('ownedArmors' in merged && !isStringListValid(merged.ownedArmors, 20, 64)) bad.push('ownedArmors');
  if ('sanctuaryRooms' in merged && !isValidSanctuaryRoomsForRule(merged.sanctuaryRooms)) bad.push('sanctuaryRooms');
  if ('sanctuaryDecorations' in merged && !isStringListValid(merged.sanctuaryDecorations, 32, 64)) bad.push('sanctuaryDecorations');
  if ('unlockedAchievements' in merged && !isStringListValid(merged.unlockedAchievements, 96, 64)) bad.push('unlockedAchievements');
  if ('claimedAchievements' in merged && !isStringListValid(merged.claimedAchievements, 96, 64)) bad.push('claimedAchievements');
  if ('equippedTitle' in merged && (typeof merged.equippedTitle !== 'string' || merged.equippedTitle.length > 64)) bad.push('equippedTitle');
  if ('bestComboStreak' in merged && (typeof merged.bestComboStreak !== 'number' || !Number.isInteger(merged.bestComboStreak) || merged.bestComboStreak < 0 || merged.bestComboStreak > 9999)) {
    bad.push(`combo:${String(merged.bestComboStreak)}`);
  }
  if ('race' in merged && !isValidPlayerRace(merged.race)) bad.push(`race:${String(merged.race)}`);
  if (!hasCaMs && !('createdAt' in updatePayload)) bad.push('missingCA');

  return `${mode}(tokEm=${tokenInfo.em},tokEv=${tokenInfo.ev},prov=${tokenInfo.prov},caMs=${hasCaMs},inCa=${'createdAt' in updatePayload},bad=[${bad.join(',')}])`;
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

  const isPermissionDenied = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    const code = 'code' in err ? String((err as { code?: unknown }).code ?? '') : '';
    const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
    return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
  };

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
        if (ownerAcc && (rawDoc.grantedOwnerRank !== true || rawDoc.highestRankId !== 'owner')) {
          needsPatch = true;
        } else if (!ownerAcc && 'grantedOwnerRank' in rawDoc && typeof rawDoc.grantedOwnerRank !== 'boolean') {
          needsPatch = true;
        }
        if (hasValidNumericIdToWrite) needsPatch = true;
        if (!ownerAcc && 'playerNumericId' in rawDoc && typeof existingNumericId !== 'number') needsPatch = true;
        if (!isExistingUserDocValidForPatch(rawDoc, user.uid, ownerAcc)) needsPatch = true;

        // Step 1: Ensure users/{uid} is valid & synced (try minimal patch first, auto-heal with full payload on rule mismatch)
        let syncedProgress = clean;
        if (needsPatch) {
          const commitUserPatch = async (forceFullPayload: boolean): Promise<UserProgressData> => {
            const diagHolder: { snap: { existing: Record<string, unknown>; payload: Record<string, unknown> } | null } = { snap: null };
            try {
              return await runTransaction(db, async (tx) => {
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
                const freshSource = freshUserSnap.exists() ? (freshRaw as Partial<UserProgressData>) : data;
                const freshGrantedOwner = ownerAcc || freshRaw.grantedOwnerRank === true;
                const freshClean = sanitizeProgress(
                  {
                    ...freshSource,
                    nickname: candidate.nickname,
                    grantedOwnerRank: freshGrantedOwner,
                  },
                  user.uid,
                  fallbackName,
                  fallbackEmail
                );
                const finalClean: UserProgressData = {
                  ...freshClean,
                  ...(typeof resolvedId === 'number' ? { playerNumericId: resolvedId } : {}),
                };

                if (!freshUserSnap.exists()) {
                  lastOp = OperationType.CREATE;
                  lastPath = userPath;
                  tx.set(ref, {
                    ...finalClean,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  return finalClean;
                }

                const freshHasValidCreatedAt =
                  Boolean(freshRaw.createdAt) &&
                  typeof (freshRaw.createdAt as { toMillis?: unknown }).toMillis === 'function';
                const canMinimalPatch =
                  !forceFullPayload && isExistingUserDocValidForPatch(freshRaw, user.uid, ownerAcc);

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
                  if (ownerAcc && (freshRaw.grantedOwnerRank !== true || freshRaw.highestRankId !== 'owner' || freshRaw.playerNumericId !== 1)) {
                    updatePayload.grantedOwnerRank = true;
                    updatePayload.highestRankId = 'owner';
                    updatePayload.playerNumericId = 1;
                  }
                  if (typeof finalClean.playerNumericId === 'number') {
                    updatePayload.playerNumericId = Math.trunc(finalClean.playerNumericId);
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
                diagHolder.snap = { existing: freshRaw, payload: updatePayload };
                lastOp = OperationType.UPDATE;
                lastPath = userPath;
                tx.update(ref, updatePayload);
                return finalClean;
              });
            } catch (txErr) {
              if (forceFullPayload && diagHolder.snap && txErr instanceof Error && !txErr.message.includes('tokEm=')) {
                const diag = await buildUserUpdateDiag(user, 'initFull', diagHolder.snap.existing, diagHolder.snap.payload);
                const wrapped = new Error(`${txErr.message} | ${diag}`);
                if ('code' in txErr) {
                  (wrapped as Error & { code?: unknown }).code = (txErr as { code?: unknown }).code;
                }
                throw wrapped;
              }
              throw txErr;
            }
          };

          try {
            syncedProgress = await commitUserPatch(false);
          } catch (patchErr) {
            if (isPermissionDenied(patchErr)) {
              try {
                syncedProgress = await commitUserPatch(true);
              } catch (fullPatchErr) {
                console.warn('Deferred non-fatal user doc patch:', fullPatchErr);
              }
            } else {
              console.warn('Deferred user doc patch:', patchErr);
            }
          }
        }

        // Step 2: Reserve or synchronize nicknames/{nickKey} independently without blocking account load
        if (!nickAlreadyOwned && user.emailVerified) {
          const nickPath = `nicknames/${candidate.nickKey}`;
          const targetNickRef = doc(db, 'nicknames', candidate.nickKey);
          lastPath = nickPath;
          try {
            await runTransaction(db, async (tx) => {
              lastOp = OperationType.GET;
              const nickSnap = await tx.get(targetNickRef);
              if (nickSnap.exists()) {
                const existingNickData = nickSnap.data() as Record<string, unknown>;
                if (existingNickData?.uid !== user.uid) {
                  throw new NicknameTakenError(candidate.nickname);
                }
                if (existingNickData?.nickname !== syncedProgress.nickname) {
                  lastOp = OperationType.UPDATE;
                  tx.update(targetNickRef, {
                    nickname: syncedProgress.nickname,
                    updatedAt: serverTimestamp(),
                  });
                }
              } else {
                lastOp = OperationType.CREATE;
                tx.set(targetNickRef, {
                  uid: user.uid,
                  nickKey: candidate.nickKey,
                  nickname: syncedProgress.nickname,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
            });
          } catch (nickErr) {
            console.warn('Deferred nickname sync during load:', nickErr);
          }
        }

        if (!isValidPlayerRace(syncedProgress.race)) {
          const backupRace = await readUserRaceDoc(user.uid);
          if (backupRace) {
            syncedProgress = {
              ...syncedProgress,
              race: backupRace,
            };
          }
        }

        return {
          progress: syncedProgress,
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
      const baseAutoNick = attempt === 0
        ? sanitizeNickname('', fallbackName)
        : buildUniqueFallbackNickname(fallbackName, `${user.uid.slice(-3)}${attempt}`);
      const candidate = await findAvailableNicknameCandidate(
        baseAutoNick,
        user.uid,
        numericIdHint,
        fallbackName
      );

      let assignedId: number | undefined = ownerAcc ? 1 : undefined;
      if (needsCounterForNewUser) {
        assignedId = await allocateSequentialPlayerId(user);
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

      lastOp = OperationType.CREATE;
      lastPath = userPath;
      await runTransaction(db, async (tx) => {
        const freshUserSnap = await tx.get(ref);
        if (freshUserSnap.exists()) {
          throw new Error('USER_DOC_CREATED_CONCURRENTLY');
        }
        tx.set(ref, {
          ...initial,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });

      if (user.emailVerified) {
        const nickPath = `nicknames/${candidate.nickKey}`;
        const nickRef = doc(db, 'nicknames', candidate.nickKey);
        lastPath = nickPath;
        await runTransaction(db, async (tx) => {
          lastOp = OperationType.GET;
          const nickSnap = await tx.get(nickRef);
          if (nickSnap.exists()) {
            if ((nickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
              throw new NicknameTakenError(candidate.nickname);
            }
            lastOp = OperationType.UPDATE;
            tx.update(nickRef, {
              nickname: initial.nickname,
              updatedAt: serverTimestamp(),
            });
          } else {
            lastOp = OperationType.CREATE;
            tx.set(nickRef, {
              uid: user.uid,
              nickKey: candidate.nickKey,
              nickname: initial.nickname,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        });
      }

      return { progress: initial, exists: true };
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
    const fallbackName = user.displayName || 'Aether Knight';
    const fallbackEmail = user.email || '';
    let lastError: unknown = null;
    let lastOp: OperationType = OperationType.WRITE;

    const hasValidIncomingNumericId =
      ownerAcc ||
      (typeof data.playerNumericId === 'number' &&
        Number.isInteger(data.playerNumericId) &&
        data.playerNumericId >= 2 &&
        data.playerNumericId <= 999999999);

    let forceCreatePrecheck = !hasValidIncomingNumericId;

    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        let preAssignedId: number | undefined = ownerAcc ? 1 : undefined;
        let preCandidate: { nickname: string; nickKey: string } | undefined;

        if (forceCreatePrecheck) {
          lastOp = OperationType.GET;
          const preSnap = await readDocServerFirst(ref);
          if (!preSnap.exists()) {
            preAssignedId = ownerAcc ? 1 : await allocateSequentialPlayerId(user);
            preCandidate = await findAvailableNicknameCandidate(
              sanitizeNickname(data.nickname || '', fallbackName),
              user.uid,
              preAssignedId,
              fallbackName
            );
          } else {
            const preDoc = preSnap.data() as Record<string, unknown>;
            const existingNumericId =
              typeof preDoc.playerNumericId === 'number' &&
              Number.isInteger(preDoc.playerNumericId) &&
              preDoc.playerNumericId >= (ownerAcc ? 1 : 2) &&
              preDoc.playerNumericId <= 999999999
                ? preDoc.playerNumericId
                : undefined;
            if (!ownerAcc && !existingNumericId && !hasValidIncomingNumericId) {
              preAssignedId = await allocateSequentialPlayerId(user);
            }
          }
        }

        const diagHolder: {
          snap: { existing: Record<string, unknown>; payload: Record<string, unknown> } | null;
        } = { snap: null };

        try {
          await runTransaction(db, async (tx) => {
            lastOp = OperationType.GET;
            const snap = await tx.get(ref);
            if (!snap.exists()) {
              if (!preCandidate) {
                throw new Error('USER_DOC_NEEDS_CREATE_PRECHECK');
              }
              const candidate = preCandidate;
              const nickRef = doc(db, 'nicknames', candidate.nickKey);
              const nickSnap = await tx.get(nickRef);
              if (nickSnap.exists() && (nickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
                throw new NicknameTakenError(candidate.nickname);
              }
              const clean = sanitizeProgress(
                {
                  ...data,
                  nickname: candidate.nickname,
                  ...(typeof preAssignedId === 'number' ? { playerNumericId: preAssignedId } : {}),
                  grantedOwnerRank: ownerAcc,
                },
                user.uid,
                fallbackName,
                fallbackEmail
              );
              lastOp = OperationType.CREATE;
              tx.set(ref, {
                ...clean,
                createdAt: serverTimestamp(),
                updatedAt: serverTimestamp(),
              });
              if (!nickSnap.exists() && user.emailVerified) {
                tx.set(nickRef, {
                  uid: user.uid,
                  nickKey: candidate.nickKey,
                  nickname: clean.nickname,
                  createdAt: serverTimestamp(),
                  updatedAt: serverTimestamp(),
                });
              }
              return;
            }

            const existingDoc = snap.data() as Record<string, unknown>;
            const serverGrantedOwner = ownerAcc || existingDoc.grantedOwnerRank === true;
            const existingNumericId =
              typeof existingDoc.playerNumericId === 'number' &&
              Number.isInteger(existingDoc.playerNumericId) &&
              existingDoc.playerNumericId >= (ownerAcc ? 1 : 2) &&
              existingDoc.playerNumericId <= 999999999
                ? existingDoc.playerNumericId
                : undefined;
            const resolvedNumericId =
              ownerAcc
                ? 1
                : existingNumericId ??
                  (typeof data.playerNumericId === 'number' &&
                  Number.isInteger(data.playerNumericId) &&
                  data.playerNumericId >= 2 &&
                  data.playerNumericId <= 999999999
                    ? data.playerNumericId
                    : preAssignedId);

            // Merge incoming progress with existing server document so monotonic progress
            // (swords, cleared worlds, relics, bestiary, achievements, sanctuary, lifetime stats)
            // can never be wiped by a stale client snapshot.
            const clean = mergeUserProgressData(
              existingDoc,
              {
                ...data,
                ...(typeof resolvedNumericId === 'number' ? { playerNumericId: resolvedNumericId } : {}),
                grantedOwnerRank: serverGrantedOwner,
              },
              user.uid,
              fallbackName,
              fallbackEmail,
              {
                preferIncomingDiamonds: typeof data.diamonds === 'number',
                preferIncomingEquippedSword: typeof data.equippedSwordId === 'string',
                preferIncomingIdentity: false,
                preserveExistingSwords: true,
              }
            );

            const updatePayload = buildUserUpdatePayload(
              clean,
              existingDoc,
              ownerAcc,
              snap.metadata.fromCache
            );
            diagHolder.snap = { existing: existingDoc, payload: updatePayload };
            lastOp = OperationType.UPDATE;
            tx.update(ref, updatePayload);
          });
          return;
        } catch (txErr) {
          if (txErr instanceof Error && txErr.message === 'USER_DOC_NEEDS_CREATE_PRECHECK') {
            forceCreatePrecheck = true;
            throw txErr;
          }
          if (diagHolder.snap && txErr instanceof Error && !txErr.message.includes('tokEm=')) {
            const diag = await buildUserUpdateDiag(
              user,
              'saveProgress',
              diagHolder.snap.existing,
              diagHolder.snap.payload
            );
            const wrapped = new Error(`${txErr.message} | ${diag}`);
            if ('code' in txErr) {
              (wrapped as Error & { code?: unknown }).code = (txErr as { code?: unknown }).code;
            }
            throw wrapped;
          }
          throw txErr;
        }
      } catch (error) {
        lastError = error;
        if (
          attempt < 2 &&
          (isTransientOfflineError(error) ||
            isNicknameTakenError(error) ||
            (error instanceof Error && error.message === 'USER_DOC_NEEDS_CREATE_PRECHECK'))
        ) {
          if (!(error instanceof Error && error.message === 'USER_DOC_NEEDS_CREATE_PRECHECK')) {
            await new Promise((r) => setTimeout(r, 850 * (attempt + 1)));
          }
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

function isValidSanctuaryRoomsForRule(rooms: unknown): boolean {
  if (!rooms || typeof rooms !== 'object' || Array.isArray(rooms)) return false;
  const rec = rooms as Record<string, unknown>;
  const allowedKeys = new Set(['hall', 'armory', 'trophy_vault', 'forge', 'observatory', 'abyss_altar']);
  for (const k of Object.keys(rec)) {
    if (!allowedKeys.has(k)) return false;
    const v = rec[k];
    const min = k === 'hall' ? 1 : 0;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > 5) return false;
  }
  return true;
}

function isStringListValid(val: unknown, maxItems: number, maxItemLen: number): boolean {
  if (!Array.isArray(val) || val.length > maxItems) return false;
  if (val.length > 0 && (typeof val[0] !== 'string' || val[0].length > maxItemLen)) return false;
  return true;
}

function isIntListValid(val: unknown, maxItems: number): boolean {
  if (!Array.isArray(val) || val.length > maxItems) return false;
  if (val.length > 0 && (typeof val[0] !== 'number' || !Number.isInteger(val[0]))) return false;
  return true;
}

function isExistingUserDocValidForPatch(
  existingDoc: Record<string, unknown>,
  uid: string,
  ownerAcc = false
): boolean {
  const hasTimestamp =
    Boolean(existingDoc.createdAt) &&
    typeof (existingDoc.createdAt as { toMillis?: unknown }).toMillis === 'function';
  if (!hasTimestamp) return false;
  if (existingDoc.uid !== uid) return false;
  if (typeof existingDoc.displayName !== 'string' || existingDoc.displayName.length > 80) return false;
  if (
    'nickname' in existingDoc &&
    (typeof existingDoc.nickname !== 'string' || existingDoc.nickname.length < 1 || existingDoc.nickname.length > 20)
  ) {
    return false;
  }
  if ('email' in existingDoc && (typeof existingDoc.email !== 'string' || existingDoc.email.length > 160)) {
    return false;
  }
  if (
    typeof existingDoc.diamonds !== 'number' ||
    !Number.isInteger(existingDoc.diamonds) ||
    existingDoc.diamonds < 0 ||
    existingDoc.diamonds > 9999999
  ) {
    return false;
  }
  if (
    'lifetimeDiamonds' in existingDoc &&
    (typeof existingDoc.lifetimeDiamonds !== 'number' ||
      !Number.isInteger(existingDoc.lifetimeDiamonds) ||
      existingDoc.lifetimeDiamonds < 0 ||
      existingDoc.lifetimeDiamonds > 99999999)
  ) {
    return false;
  }
  if (!isStringListValid(existingDoc.ownedSwords, 120, 64)) return false;
  if (typeof existingDoc.equippedSwordId !== 'string' || existingDoc.equippedSwordId.length > 64) return false;
  if (!isIntListValid(existingDoc.levelsCleared, 32)) return false;
  if (!isIntListValid(existingDoc.relicsFound, 32)) return false;
  if (
    typeof existingDoc.highScore !== 'number' ||
    !Number.isInteger(existingDoc.highScore) ||
    existingDoc.highScore < 0 ||
    existingDoc.highScore > 99999999
  ) {
    return false;
  }
  if ('phase2Unlocked' in existingDoc && typeof existingDoc.phase2Unlocked !== 'boolean') return false;
  if ('slainEnemies' in existingDoc && !isStringListValid(existingDoc.slainEnemies, 80, 48)) return false;
  if ('defeatedBosses' in existingDoc && !isStringListValid(existingDoc.defeatedBosses, 32, 48)) return false;
  if ('grantedOwnerRank' in existingDoc && typeof existingDoc.grantedOwnerRank !== 'boolean') return false;
  if ('highestRankId' in existingDoc) {
    if (
      typeof existingDoc.highestRankId !== 'string' ||
      !RANK_ORDER.includes(existingDoc.highestRankId as PlayerRankId)
    ) {
      return false;
    }
    if (existingDoc.highestRankId === 'owner' && !ownerAcc && existingDoc.grantedOwnerRank !== true) {
      return false;
    }
  }
  if ('demonVitalityUnlocked' in existingDoc) {
    if (typeof existingDoc.demonVitalityUnlocked !== 'boolean') return false;
    if (
      existingDoc.demonVitalityUnlocked &&
      existingDoc.highestRankId !== 'demon' &&
      existingDoc.highestRankId !== 'owner' &&
      !ownerAcc &&
      existingDoc.grantedOwnerRank !== true
    ) {
      return false;
    }
  }
  if (
    'rankScore' in existingDoc &&
    (typeof existingDoc.rankScore !== 'number' ||
      !Number.isInteger(existingDoc.rankScore) ||
      existingDoc.rankScore < 0 ||
      existingDoc.rankScore > 99999999)
  ) {
    return false;
  }
  if (
    'equippedArmorId' in existingDoc &&
    (typeof existingDoc.equippedArmorId !== 'string' || existingDoc.equippedArmorId.length > 64)
  ) {
    return false;
  }
  if ('ownedArmors' in existingDoc && !isStringListValid(existingDoc.ownedArmors, 20, 64)) return false;
  if ('sanctuaryRooms' in existingDoc && !isValidSanctuaryRoomsForRule(existingDoc.sanctuaryRooms)) return false;
  if (
    'sanctuaryDecorations' in existingDoc &&
    !isStringListValid(existingDoc.sanctuaryDecorations, 32, 64)
  ) {
    return false;
  }
  if (
    'unlockedAchievements' in existingDoc &&
    !isStringListValid(existingDoc.unlockedAchievements, 96, 64)
  ) {
    return false;
  }
  if (
    'claimedAchievements' in existingDoc &&
    !isStringListValid(existingDoc.claimedAchievements, 96, 64)
  ) {
    return false;
  }
  if (
    'equippedTitle' in existingDoc &&
    (typeof existingDoc.equippedTitle !== 'string' || existingDoc.equippedTitle.length > 64)
  ) {
    return false;
  }
  if (
    'bestComboStreak' in existingDoc &&
    (typeof existingDoc.bestComboStreak !== 'number' ||
      !Number.isInteger(existingDoc.bestComboStreak) ||
      existingDoc.bestComboStreak < 0 ||
      existingDoc.bestComboStreak > 9999)
  ) {
    return false;
  }
  if ('race' in existingDoc && !isValidPlayerRace(existingDoc.race)) return false;
  if ('playerNumericId' in existingDoc) {
    const pid = existingDoc.playerNumericId;
    if (
      typeof pid !== 'number' ||
      !Number.isInteger(pid) ||
      pid < 1 ||
      pid > 999999999 ||
      (pid === 1 && !ownerAcc)
    ) {
      return false;
    }
  }
  return true;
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
              if (!forceFullUserPayload && isExistingUserDocValidForPatch(existingDoc, user.uid, ownerAcc)) {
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
                const existingRace = isValidPlayerRace(existingDoc.race)
                  ? existingDoc.race
                  : isValidPlayerRace(fallbackData?.race)
                  ? fallbackData.race
                  : undefined;
                const clean = sanitizeProgress(
                  {
                    ...(fallbackData ?? {}),
                    ...(existingDoc as Partial<UserProgressData>),
                    nickname: cleanNick,
                    ...(existingRace ? { race: existingRace } : {}),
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

function withFirestoreTimeout<T>(promise: Promise<T>, timeoutMs: number, label = 'FIRESTORE_TIMEOUT'): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`${label}: Request timed out after ${timeoutMs}ms`));
    }, timeoutMs);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });
}

export async function readUserRaceDoc(uid: string): Promise<PlayerRaceId | null> {
  try {
    const raceRef = doc(db, 'user_races', uid);
    const snap = await withFirestoreTimeout(getDocFromServer(raceRef), 2200, 'RACE_READ_TIMEOUT');
    if (!snap.exists()) return null;
    const raw = (snap.data() as { race?: unknown })?.race;
    return isValidPlayerRace(raw) ? raw : null;
  } catch {
    return null;
  }
}

async function writeUserRaceDoc(user: User, nextRace: PlayerRaceId): Promise<boolean> {
  if (!user.emailVerified || !isValidPlayerRace(nextRace)) return false;
  try {
    const raceRef = doc(db, 'user_races', user.uid);
    await withFirestoreTimeout(
      setDoc(raceRef, {
        uid: user.uid,
        race: nextRace,
        updatedAt: serverTimestamp(),
      }),
      5000,
      'RACE_WRITE_TIMEOUT'
    );
    return true;
  } catch (err) {
    console.warn('user_races write warning:', err);
    return false;
  }
}

export async function readUserDocQuick(uid: string): Promise<Partial<UserProgressData> | null> {
  try {
    const ref = doc(db, 'users', uid);
    const [snap, raceBackup] = await Promise.all([
      withFirestoreTimeout(getDocFromServer(ref), 2200, 'QUICK_READ_TIMEOUT'),
      readUserRaceDoc(uid),
    ]);
    if (!snap.exists()) {
      return raceBackup ? { uid, race: raceBackup } : null;
    }
    const data = snap.data() as Partial<UserProgressData>;
    if (!isValidPlayerRace(data.race) && raceBackup) {
      return { ...data, race: raceBackup };
    }
    return data;
  } catch {
    const raceBackup = await readUserRaceDoc(uid);
    return raceBackup ? { uid, race: raceBackup } : null;
  }
}

export async function saveUserRace(
  user: User,
  nextRace: PlayerRaceId,
  nextDiamonds: number,
  fallbackData?: Partial<UserProgressData>
): Promise<PlayerRaceId> {
  if (!isValidPlayerRace(nextRace)) {
    throw new Error(`Invalid race: ${String(nextRace)}`);
  }
  const safeDiamonds = Math.max(0, Math.min(9999999, Math.floor(Number(nextDiamonds) || 0)));
  const previous = saveQueueByUid.get(user.uid) ?? Promise.resolve();

  const nextWrite = Promise.race([
    previous.catch(() => undefined),
    new Promise<void>((r) => setTimeout(r, 350)),
  ]).then(async () => {
    const path = `users/${user.uid}`;
    const userRef = doc(db, 'users', user.uid);
    const ownerAcc = isOwnerAccount(user);
    const fallbackName = user.displayName || 'Aether Knight';
    const fallbackEmail = user.email || '';
    let lastError: unknown = null;
    let lastOp: OperationType = OperationType.UPDATE;
    const dedicatedRacePromise = writeUserRaceDoc(user, nextRace);

    const isDocNotFound = (err: unknown): boolean => {
      if (!err || typeof err !== 'object') return false;
      const code = 'code' in err ? String((err as { code?: unknown }).code ?? '').toLowerCase() : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      return code === 'not-found' || msg.includes('no document to update');
    };

    const isRuleHealNeeded = (err: unknown): boolean => {
      if (!err || typeof err !== 'object') return false;
      const code = 'code' in err ? String((err as { code?: unknown }).code ?? '').toLowerCase() : '';
      const msg = err instanceof Error ? err.message.toLowerCase() : String(err).toLowerCase();
      return code === 'permission-denied' || msg.includes('missing or insufficient permissions');
    };

    let needsCreateCheck = false;

    // Fast 1-roundtrip path: update only race, diamonds, and updatedAt directly
    for (let fastAttempt = 0; fastAttempt < 2; fastAttempt++) {
      try {
        lastOp = OperationType.UPDATE;
        await withFirestoreTimeout(
          updateDoc(userRef, {
            race: nextRace,
            diamonds: safeDiamonds,
            updatedAt: serverTimestamp(),
          }),
          6000,
          'FIRESTORE_TIMEOUT'
        );
        await dedicatedRacePromise;
        return;
      } catch (fastErr) {
        lastError = fastErr;
        if (isDocNotFound(fastErr)) {
          needsCreateCheck = true;
          break;
        }
        if (isRuleHealNeeded(fastErr)) {
          needsCreateCheck = false;
          break;
        }
        if (fastAttempt === 0 && isTransientOfflineError(fastErr)) {
          await new Promise((r) => setTimeout(r, 300));
          continue;
        }
        if (await dedicatedRacePromise) {
          console.warn('Race saved in user_races; users doc update deferred:', lastError);
          return;
        }
        handleFirestoreError(lastError, lastOp, path);
      }
    }

    // Fallback transaction path ONLY when the user document does not exist yet or needs schema healing
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        let preAssignedId: number | undefined = ownerAcc ? 1 : fallbackData?.playerNumericId;
        let preCandidate: { nickname: string; nickKey: string } | undefined;

        if (needsCreateCheck) {
          lastOp = OperationType.GET;
          const preSnap = await withFirestoreTimeout(
            readDocServerFirst(userRef),
            4000,
            'FIRESTORE_TIMEOUT'
          );
          if (!preSnap.exists()) {
            if (typeof preAssignedId !== 'number') {
              preAssignedId = await withFirestoreTimeout(
                allocateSequentialPlayerId(user),
                3500,
                'FIRESTORE_TIMEOUT'
              ).catch(() => undefined);
            }
            preCandidate = await withFirestoreTimeout(
              findAvailableNicknameCandidate(
                sanitizeNickname(fallbackData?.nickname || '', fallbackName),
                user.uid,
                preAssignedId,
                fallbackName
              ),
              3500,
              'FIRESTORE_TIMEOUT'
            ).catch(() => undefined);
          }
        }

        const commitRaceTx = async (forceFullUserPayload: boolean) => {
          let lastDiag = '';
          const diagHolder: {
            snap: { mode: string; existing: Record<string, unknown>; payload: Record<string, unknown> } | null;
          } = { snap: null };
          try {
            await withFirestoreTimeout(
              runTransaction(db, async (tx) => {
                lastOp = OperationType.GET;
                const userSnap = await tx.get(userRef);

                if (!userSnap.exists()) {
                  let candidate =
                    preCandidate ?? {
                      nickname: sanitizeNickname(fallbackData?.nickname || '', fallbackName),
                      nickKey: normalizeNicknameKey(fallbackData?.nickname || '', fallbackName),
                    };
                  let nickRef = doc(db, 'nicknames', candidate.nickKey);
                  let nickSnap = await tx.get(nickRef);
                  if (nickSnap.exists() && (nickSnap.data() as { uid?: unknown })?.uid !== user.uid) {
                    const uniqueNick = buildUniqueFallbackNickname(
                      candidate.nickname,
                      user.uid.slice(-4).toUpperCase()
                    );
                    candidate = {
                      nickname: uniqueNick,
                      nickKey: normalizeNicknameKey(uniqueNick, fallbackName),
                    };
                    nickRef = doc(db, 'nicknames', candidate.nickKey);
                    nickSnap = await tx.get(nickRef);
                  }
                  const clean = sanitizeProgress(
                    {
                      ...(fallbackData ?? {}),
                      ...(typeof preAssignedId === 'number' ? { playerNumericId: preAssignedId } : {}),
                      uid: user.uid,
                      nickname: candidate.nickname,
                      diamonds: safeDiamonds,
                      race: nextRace,
                      grantedOwnerRank: ownerAcc,
                    },
                    user.uid,
                    fallbackName,
                    fallbackEmail
                  );
                  lastOp = OperationType.CREATE;
                  lastDiag = `create(owner=${ownerAcc},pid=${String(clean.playerNumericId)},dm=${safeDiamonds})`;
                  tx.set(userRef, {
                    ...clean,
                    createdAt: serverTimestamp(),
                    updatedAt: serverTimestamp(),
                  });
                  if (!nickSnap.exists() && user.emailVerified) {
                    tx.set(nickRef, {
                      uid: user.uid,
                      nickKey: candidate.nickKey,
                      nickname: clean.nickname,
                      createdAt: serverTimestamp(),
                      updatedAt: serverTimestamp(),
                    });
                  }
                  return;
                }

                const existingDoc = userSnap.data() as Record<string, unknown>;
                lastOp = OperationType.UPDATE;
                if (!forceFullUserPayload && isExistingUserDocValidForPatch(existingDoc, user.uid, ownerAcc)) {
                  const patchPayload = {
                    race: nextRace,
                    diamonds: safeDiamonds,
                    updatedAt: serverTimestamp(),
                  };
                  diagHolder.snap = { mode: 'patch', existing: existingDoc, payload: patchPayload };
                  lastDiag = `patch(owner=${ownerAcc},exPid=${String(existingDoc.playerNumericId)},exRank=${String(existingDoc.highestRankId)},dm=${safeDiamonds})`;
                  tx.update(userRef, patchPayload);
                } else {
                  const serverGrantedOwner = ownerAcc || existingDoc.grantedOwnerRank === true;
                  const existingNumericId =
                    typeof existingDoc.playerNumericId === 'number' &&
                    Number.isInteger(existingDoc.playerNumericId) &&
                    existingDoc.playerNumericId >= (ownerAcc ? 1 : 2)
                      ? existingDoc.playerNumericId
                      : undefined;
                  const serverNickname =
                    typeof existingDoc.nickname === 'string' && existingDoc.nickname.trim()
                      ? sanitizeNickname(existingDoc.nickname, fallbackName)
                      : fallbackData?.nickname;
                  const clean = sanitizeProgress(
                    {
                      ...(fallbackData ?? {}),
                      ...(existingDoc as Partial<UserProgressData>),
                      ...(serverNickname ? { nickname: serverNickname } : {}),
                      ...(typeof existingNumericId === 'number' ? { playerNumericId: existingNumericId } : {}),
                      diamonds: safeDiamonds,
                      race: nextRace,
                      grantedOwnerRank: serverGrantedOwner,
                    },
                    user.uid,
                    fallbackName,
                    fallbackEmail
                  );
                  const updatePayload = buildUserUpdatePayload(
                    clean,
                    existingDoc,
                    ownerAcc,
                    userSnap.metadata.fromCache
                  );
                  diagHolder.snap = { mode: 'full', existing: existingDoc, payload: updatePayload };
                  lastDiag = `full(owner=${ownerAcc},exUid=${existingDoc.uid === user.uid},exPid=${String(existingDoc.playerNumericId)},inPid=${String(updatePayload.playerNumericId)},hasCA=${Boolean(existingDoc.createdAt)},exGrant=${String(existingDoc.grantedOwnerRank)},inRank=${String(updatePayload.highestRankId)},dm=${safeDiamonds},sw=${Array.isArray(updatePayload.ownedSwords) ? updatePayload.ownedSwords.length : -1})`;
                  tx.update(userRef, updatePayload);
                }
              }),
              7000,
              'FIRESTORE_TIMEOUT'
            );
          } catch (txErr) {
            if (diagHolder.snap && txErr instanceof Error && !txErr.message.includes('tokEm=')) {
              const deepDiag = await buildUserUpdateDiag(user, diagHolder.snap.mode, diagHolder.snap.existing, diagHolder.snap.payload);
              const wrapped = new Error(`${txErr.message} | ${deepDiag}`);
              if ('code' in txErr) {
                (wrapped as Error & { code?: unknown }).code = (txErr as { code?: unknown }).code;
              }
              throw wrapped;
            }
            if (lastDiag && txErr instanceof Error && !txErr.message.includes(lastDiag)) {
              const wrapped = new Error(`${txErr.message} | ${lastDiag}`);
              if ('code' in txErr) {
                (wrapped as Error & { code?: unknown }).code = (txErr as { code?: unknown }).code;
              }
              throw wrapped;
            }
            throw txErr;
          }
        };

        try {
          await commitRaceTx(false);
        } catch (firstTxErr) {
          if (
            isNicknameTakenError(firstTxErr) ||
            isTransientOfflineError(firstTxErr) ||
            (firstTxErr instanceof Error && firstTxErr.message.includes('FIRESTORE_TIMEOUT'))
          ) {
            throw firstTxErr;
          }
          await commitRaceTx(true);
        }
        await dedicatedRacePromise;
        return;
      } catch (error) {
        lastError = error;
        if (attempt === 0 && (isTransientOfflineError(error) || isNicknameTakenError(error))) {
          await new Promise((r) => setTimeout(r, 400));
          continue;
        }
        break;
      }
    }

    if (await dedicatedRacePromise) {
      console.warn('Race persisted to user_races doc; users doc sync deferred:', lastError);
      return;
    }

    handleFirestoreError(lastError, lastOp, path);
  });

  saveQueueByUid.set(user.uid, nextWrite);
  await nextWrite;
  return nextRace;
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

export const SUPPORT_EMAIL = OWNER_EMAIL;

export type SupportReportCategory =
  | 'bug'
  | 'balance'
  | 'graphics'
  | 'account'
  | 'suggestion';

export type SupportReportStatus = 'open' | 'reviewed' | 'resolved';

export interface SupportReportRecord {
  reportId: string;
  senderUid: string;
  senderName: string;
  senderEmail: string;
  category: SupportReportCategory;
  subject: string;
  message: string;
  worldContext: string;
  supportEmail: string;
  status: SupportReportStatus;
  ownerNote: string;
  createdAtMs: number;
  updatedAtMs: number;
}

const VALID_SUPPORT_CATEGORIES: ReadonlySet<SupportReportCategory> = new Set([
  'bug',
  'balance',
  'graphics',
  'account',
  'suggestion',
]);

function mapSupportReportDoc(
  id: string,
  d: Record<string, unknown>
): SupportReportRecord {
  const catRaw = String(d.category || 'bug') as SupportReportCategory;
  const category: SupportReportCategory = VALID_SUPPORT_CATEGORIES.has(catRaw)
    ? catRaw
    : 'bug';
  const stRaw = String(d.status || 'open');
  const status: SupportReportStatus =
    stRaw === 'resolved' || stRaw === 'reviewed' ? stRaw : 'open';
  const createdAtMs =
    d.createdAt &&
    typeof (d.createdAt as { toMillis?: unknown }).toMillis === 'function'
      ? (d.createdAt as { toMillis: () => number }).toMillis()
      : Date.now();
  const updatedAtMs =
    d.updatedAt &&
    typeof (d.updatedAt as { toMillis?: unknown }).toMillis === 'function'
      ? (d.updatedAt as { toMillis: () => number }).toMillis()
      : createdAtMs;

  return {
    reportId: String(d.reportId || id),
    senderUid: String(d.senderUid || ''),
    senderName: String(d.senderName || 'Aether Knight'),
    senderEmail: String(d.senderEmail || ''),
    category,
    subject: String(d.subject || ''),
    message: String(d.message || ''),
    worldContext: String(d.worldContext || ''),
    supportEmail: String(d.supportEmail || SUPPORT_EMAIL),
    status,
    ownerNote: String(d.ownerNote || ''),
    createdAtMs,
    updatedAtMs,
  };
}

export async function submitSupportReport(
  user: User,
  input: {
    senderName: string;
    category: SupportReportCategory;
    subject: string;
    message: string;
    worldContext: string;
  }
): Promise<SupportReportRecord> {
  const reportId = `rep_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `support_reports/${reportId}`;
  const cleanCategory: SupportReportCategory = VALID_SUPPORT_CATEGORIES.has(
    input.category
  )
    ? input.category
    : 'bug';
  const cleanName =
    (input.senderName || user.displayName || 'Aether Knight')
      .trim()
      .slice(0, 80) || 'Aether Knight';
  const cleanEmail = (user.email || '')
    .trim()
    .toLowerCase()
    .slice(0, 160);
  const cleanSubject = input.subject.trim().slice(0, 100);
  const cleanMessage = input.message.trim().slice(0, 1000);
  const cleanContext = input.worldContext.trim().slice(0, 160);

  const payload = {
    reportId,
    senderUid: user.uid.slice(0, 128),
    senderName: cleanName,
    senderEmail: cleanEmail,
    category: cleanCategory,
    subject: cleanSubject,
    message: cleanMessage,
    worldContext: cleanContext,
    supportEmail: SUPPORT_EMAIL,
    status: 'open' as const,
    ownerNote: '',
  };

  try {
    await setDoc(doc(db, 'support_reports', reportId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const now = Date.now();
    return {
      ...payload,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function listUserSupportReports(
  uid: string
): Promise<SupportReportRecord[]> {
  const path = 'support_reports';
  try {
    const q = query(
      collection(db, 'support_reports'),
      where('senderUid', '==', uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const items: SupportReportRecord[] = [];
    snap.forEach((docSnap) => {
      items.push(
        mapSupportReportDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        )
      );
    });
    items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function listAllSupportReportsForOwner(): Promise<
  SupportReportRecord[]
> {
  const path = 'support_reports';
  try {
    const q = query(collection(db, 'support_reports'), limit(50));
    const snap = await getDocs(q);
    const items: SupportReportRecord[] = [];
    snap.forEach((docSnap) => {
      items.push(
        mapSupportReportDoc(
          docSnap.id,
          docSnap.data() as Record<string, unknown>
        )
      );
    });
    const statusOrder: Record<SupportReportStatus, number> = {
      open: 0,
      reviewed: 1,
      resolved: 2,
    };
    items.sort((a, b) => {
      const sa = statusOrder[a.status];
      const sb = statusOrder[b.status];
      if (sa !== sb) return sa - sb;
      return b.createdAtMs - a.createdAtMs;
    });
    return items;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateSupportReportStatus(
  reportId: string,
  status: SupportReportStatus,
  ownerNote: string
): Promise<void> {
  const path = `support_reports/${reportId}`;
  try {
    await updateDoc(doc(db, 'support_reports', reportId), {
      status,
      ownerNote: ownerNote.trim().slice(0, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteSupportReport(reportId: string): Promise<void> {
  const path = `support_reports/${reportId}`;
  try {
    await deleteDoc(doc(db, 'support_reports', reportId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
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
    const ownerQ = query(
      collection(db, 'leaderboard'),
      where('rankId', '==', 'owner'),
      limit(50)
    );
    const [snap, ownerSnap] = await Promise.all([
      getDocs(q),
      getDocs(ownerQ).catch(() => null),
    ]);

    const byUid = new Map<string, LeaderboardEntry>();
    const ingestDoc = (docSnap: { id: string; data: () => Record<string, unknown> }) => {
      const d = docSnap.data();
      const rawRank = typeof d.rankId === 'string' ? d.rankId : 'starter';
      const isOwnerEntry = Boolean(d.isOwnerBadge) || rawRank === 'owner';
      const numericId =
        typeof d.playerNumericId === 'number' &&
        Number.isInteger(d.playerNumericId) &&
        d.playerNumericId >= 1
          ? d.playerNumericId
          : undefined;
      const uid = String(d.uid || docSnap.id);
      const updatedAtObj = d.updatedAt as { toMillis?: () => number } | undefined;
      byUid.set(uid, {
        uid,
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
          updatedAtObj && typeof updatedAtObj.toMillis === 'function'
            ? updatedAtObj.toMillis()
            : Date.now(),
      });
    };

    snap.forEach((docSnap) => ingestDoc(docSnap));
    if (ownerSnap) {
      ownerSnap.forEach((docSnap) => ingestDoc(docSnap));
    }

    return Array.from(byUid.values()).sort((a, b) => b.rankScore - a.rankScore);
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

function isGiftDocValidForStatusUpdate(
  data: Record<string, unknown>,
  giftId: string
): boolean {
  return (
    typeof data.giftId === 'string' &&
    data.giftId === giftId &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(data.giftId) &&
    typeof data.senderUid === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(data.senderUid) &&
    typeof data.senderEmail === 'string' &&
    data.senderEmail.length <= 160 &&
    typeof data.recipientUid === 'string' &&
    /^[a-zA-Z0-9_-]{1,128}$/.test(data.recipientUid) &&
    typeof data.recipientEmail === 'string' &&
    data.recipientEmail.length <= 160 &&
    typeof data.recipientName === 'string' &&
    data.recipientName.length <= 80 &&
    (data.giftType === 'diamonds' || data.giftType === 'sword' || data.giftType === 'bundle') &&
    typeof data.diamondsAmount === 'number' &&
    Number.isInteger(data.diamondsAmount) &&
    data.diamondsAmount >= 0 &&
    data.diamondsAmount <= 9999999 &&
    Array.isArray(data.swordIds) &&
    data.swordIds.length <= 20 &&
    (data.swordIds.length === 0 ||
      (typeof data.swordIds[0] === 'string' && data.swordIds[0].length <= 64)) &&
    typeof data.message === 'string' &&
    data.message.length <= 160 &&
    data.status === 'pending' &&
    Boolean(data.createdAt) &&
    typeof (data.createdAt as { toMillis?: unknown }).toMillis === 'function' &&
    Boolean(data.updatedAt) &&
    typeof (data.updatedAt as { toMillis?: unknown }).toMillis === 'function'
  );
}

export async function acceptOwnerGift(
  user: User,
  gift: OwnerGiftRecord,
  currentProgress: {
    displayName: string;
    nickname?: string;
    diamonds: number;
    lifetimeDiamonds?: number;
    ownedSwords: string[];
    equippedSwordId: string;
    levelsCleared: number[];
    relicsFound: number[];
    highScore: number;
    slainEnemies?: string[];
    defeatedBosses?: string[];
    race?: PlayerRaceId;
  }
): Promise<{
  newDiamonds: number;
  newLifetimeDiamonds: number;
  newOwnedSwords: string[];
  claimed: boolean;
}> {
  const previous = saveQueueByUid.get(user.uid) ?? Promise.resolve();
  const ownerAcc = isOwnerAccount(user);
  const path = `owner_gifts/${gift.giftId}`;
  const userRef = doc(db, 'users', user.uid);
  const giftRef = doc(db, 'owner_gifts', gift.giftId);
  const fallbackName = user.displayName || currentProgress.displayName || 'Aether Knight';
  const fallbackEmail = user.email || '';

  const task = previous.catch(() => undefined).then(async () => {
    let lastError: unknown = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      const forceFullPayload = attempt > 0;
      const diagHolder: {
        snap: { existing: Record<string, unknown>; payload: Record<string, unknown> } | null;
      } = { snap: null };

      try {
        return await runTransaction(db, async (tx) => {
          const [userSnap, giftSnap] = await Promise.all([tx.get(userRef), tx.get(giftRef)]);
          const existingDoc = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};

          if (!giftSnap.exists() || (giftSnap.data() as { status?: unknown })?.status !== 'pending') {
            const fallbackOwned = Array.isArray(existingDoc.ownedSwords)
              ? existingDoc.ownedSwords.filter((s): s is string => typeof s === 'string')
              : currentProgress.ownedSwords;
            const fallbackDiamonds =
              typeof existingDoc.diamonds === 'number' && Number.isFinite(existingDoc.diamonds)
                ? Math.max(0, Math.floor(existingDoc.diamonds))
                : currentProgress.diamonds;
            const fallbackLifetime =
              typeof existingDoc.lifetimeDiamonds === 'number' &&
              Number.isFinite(existingDoc.lifetimeDiamonds)
                ? Math.max(fallbackDiamonds, Math.floor(existingDoc.lifetimeDiamonds))
                : Math.max(fallbackDiamonds, currentProgress.lifetimeDiamonds ?? 0);
            return {
              newDiamonds: fallbackDiamonds,
              newLifetimeDiamonds: fallbackLifetime,
              newOwnedSwords: fallbackOwned,
              claimed: false,
            };
          }

          const giftData = giftSnap.data() as Record<string, unknown>;
          const baseDiamonds =
            typeof existingDoc.diamonds === 'number' && Number.isFinite(existingDoc.diamonds)
              ? Math.max(0, Math.floor(existingDoc.diamonds))
              : Math.max(0, currentProgress.diamonds);
          const serverGiftDiamonds =
            typeof giftData.diamondsAmount === 'number' && Number.isFinite(giftData.diamondsAmount)
              ? Math.max(0, Math.floor(giftData.diamondsAmount))
              : Math.max(0, Math.floor(gift.diamondsAmount || 0));
          const newDiamonds = Math.min(9999999, baseDiamonds + serverGiftDiamonds);

          const existingOwned = Array.isArray(existingDoc.ownedSwords)
            ? existingDoc.ownedSwords.filter((s): s is string => typeof s === 'string')
            : currentProgress.ownedSwords;
          const serverGiftSwords = Array.isArray(giftData.swordIds)
            ? giftData.swordIds.filter((s): s is string => typeof s === 'string')
            : gift.swordIds;
          const mergedSwords = [...existingOwned];
          for (const sid of serverGiftSwords) {
            if (sid.length > 0 && sid.length <= 64 && !mergedSwords.includes(sid) && mergedSwords.length < 120) {
              mergedSwords.push(sid);
            }
          }

          const baseLifetime =
            typeof existingDoc.lifetimeDiamonds === 'number' &&
            Number.isFinite(existingDoc.lifetimeDiamonds)
              ? Math.max(0, Math.floor(existingDoc.lifetimeDiamonds))
              : Math.max(0, Math.floor(currentProgress.lifetimeDiamonds ?? 0));
          const nextLifetime = Math.min(99999999, Math.max(baseLifetime + serverGiftDiamonds, newDiamonds));

          const markGiftClaimed = () => {
            if (isGiftDocValidForStatusUpdate(giftData, gift.giftId)) {
              tx.update(giftRef, {
                status: 'accepted',
                updatedAt: serverTimestamp(),
              });
            } else {
              tx.delete(giftRef);
            }
          };

          if (!userSnap.exists()) {
            const clean = sanitizeProgress(
              {
                ...currentProgress,
                diamonds: newDiamonds,
                lifetimeDiamonds: nextLifetime,
                ownedSwords: mergedSwords,
                grantedOwnerRank: ownerAcc,
              },
              user.uid,
              fallbackName,
              fallbackEmail
            );
            tx.set(userRef, {
              ...clean,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
            markGiftClaimed();
            return {
              newDiamonds: clean.diamonds,
              newLifetimeDiamonds: clean.lifetimeDiamonds,
              newOwnedSwords: clean.ownedSwords,
              claimed: true,
            };
          }

          const serverGrantedOwner = ownerAcc || existingDoc.grantedOwnerRank === true;
          const clean = mergeUserProgressData(
            existingDoc,
            {
              ...currentProgress,
              diamonds: newDiamonds,
              lifetimeDiamonds: nextLifetime,
              ownedSwords: mergedSwords,
              grantedOwnerRank: serverGrantedOwner,
            },
            user.uid,
            fallbackName,
            fallbackEmail,
            {
              preferIncomingDiamonds: true,
              preferIncomingEquippedSword: false,
              preferIncomingIdentity: false,
              preserveExistingSwords: true,
            }
          );

          const canMinimalPatch =
            !forceFullPayload && isExistingUserDocValidForPatch(existingDoc, user.uid, ownerAcc);
          if (canMinimalPatch) {
            const minimalPayload: Record<string, unknown> = {
              diamonds: clean.diamonds,
              lifetimeDiamonds: clean.lifetimeDiamonds,
              ownedSwords: clean.ownedSwords,
              email: clean.email,
              updatedAt: serverTimestamp(),
            };
            diagHolder.snap = { existing: existingDoc, payload: minimalPayload };
            tx.update(userRef, minimalPayload);
          } else {
            const fullPayload = buildUserUpdatePayload(
              clean,
              existingDoc,
              ownerAcc,
              userSnap.metadata.fromCache
            );
            diagHolder.snap = { existing: existingDoc, payload: fullPayload };
            tx.update(userRef, fullPayload);
          }

          markGiftClaimed();

          return {
            newDiamonds: clean.diamonds,
            newLifetimeDiamonds: clean.lifetimeDiamonds,
            newOwnedSwords: clean.ownedSwords,
            claimed: true,
          };
        });
      } catch (error) {
        lastError = error;
        const code =
          error && typeof error === 'object' && 'code' in error
            ? String((error as { code?: unknown }).code ?? '').toLowerCase()
            : '';
        const msg = error instanceof Error ? error.message.toLowerCase() : String(error).toLowerCase();
        const isPerm = code === 'permission-denied' || msg.includes('missing or insufficient permissions');
        if (attempt === 0 && isPerm) {
          continue;
        }
        if (diagHolder.snap && error instanceof Error && !error.message.includes('tokEm=')) {
          const diag = await buildUserUpdateDiag(
            user,
            'acceptGift',
            diagHolder.snap.existing,
            diagHolder.snap.payload
          );
          lastError = new Error(`${error.message} | ${diag}`);
        }
        if (attempt < 2 && isTransientOfflineError(error)) {
          await new Promise((r) => setTimeout(r, 650 * (attempt + 1)));
          continue;
        }
        break;
      }
    }

    handleFirestoreError(lastError, OperationType.UPDATE, path);
  });

  saveQueueByUid.set(
    user.uid,
    task.then(
      () => undefined,
      () => undefined
    )
  );
  return task;
}

export async function declineOwnerGift(giftId: string): Promise<void> {
  const path = `owner_gifts/${giftId}`;
  try {
    await deleteDoc(doc(db, 'owner_gifts', giftId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ============================================================================
// Online 1v1 PvP Arena Matchmaking, Sword Wager Escrow & Real-Time Combat Sync
// ============================================================================

export type ArenaDuelRace = PlayerRaceId | 'none';
export type ArenaDuelStatus = 'pending' | 'declined' | 'cancelled' | 'lobby' | 'active' | 'finished';
export type ArenaDuelEndReason = '' | 'ko' | 'timeout' | 'forfeit';

export interface ArenaFighterState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  slashTimer: number;
  castTimer: number;
  hurtTimer: number;
  dashTimer: number;
  shadowTimer: number;
  shieldActive: boolean;
  angelsGraceTimer: number;
  demonicFormTimer: number;
  balanceAuraTimer: number;
  shadowDomainTimer: number;
  attackStyle: number;
  seq: number;
}

export interface ArenaDuelRecord {
  duelId: string;
  status: ArenaDuelStatus;
  challengerUid: string;
  challengerNickname: string;
  challengerRace: ArenaDuelRace;
  challengerRankId: PlayerRankId;
  challengerSwordId: string;
  challengerStakeSwordId: string;
  challengerReady: boolean;
  challengerEscrowed: boolean;
  challengerArenaChoice: ArenaWorldTheme;
  challengerState: ArenaFighterState;
  opponentUid: string;
  opponentNickname: string;
  opponentRace: ArenaDuelRace;
  opponentRankId: PlayerRankId;
  opponentSwordId: string;
  opponentStakeSwordId: string;
  opponentReady: boolean;
  opponentEscrowed: boolean;
  opponentArenaChoice: ArenaWorldTheme;
  opponentState: ArenaFighterState;
  agreedArenaId: ArenaWorldTheme | '';
  startedAtMs: number;
  durationSec: 180;
  winnerUid: string;
  loserUid: string;
  endReason: ArenaDuelEndReason;
  challengerRefunded: boolean;
  opponentRefunded: boolean;
  stakesClaimedByUid: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ArenaHitRecord {
  hitId: string;
  fromUid: string;
  toUid: string;
  damage: number;
  knockbackX: number;
  knockbackY: number;
  fxKind: string;
  burn: boolean;
  slow: boolean;
  seq: number;
}

export interface ArenaTargetPlayer {
  uid: string;
  nickname: string;
  rankId: PlayerRankId;
  race: ArenaDuelRace;
}

const VALID_ARENA_WORLD_SET = new Set<string>([
  'arena_0',
  'arena_1',
  'arena_2',
  'arena_3',
  'arena_4',
  'arena_5',
  'arena_6',
  'arena_7',
  'arena_8',
  'arena_9',
]);

function normalizeArenaWorldId(raw: unknown): ArenaWorldTheme {
  return typeof raw === 'string' && VALID_ARENA_WORLD_SET.has(raw)
    ? (raw as ArenaWorldTheme)
    : 'arena_0';
}

function normalizeArenaRace(raw: unknown): ArenaDuelRace {
  return isValidPlayerRace(raw) ? raw : 'none';
}

function createInitialArenaFighterState(spawnX: number, spawnY: number, facing: 1 | -1): ArenaFighterState {
  return {
    x: spawnX,
    y: spawnY,
    vx: 0,
    vy: 0,
    facing,
    hp: 300,
    maxHp: 300,
    mp: 100,
    maxMp: 100,
    slashTimer: 0,
    castTimer: 0,
    hurtTimer: 0,
    dashTimer: 0,
    shadowTimer: 0,
    shieldActive: false,
    angelsGraceTimer: 0,
    demonicFormTimer: 0,
    balanceAuraTimer: 0,
    shadowDomainTimer: 0,
    attackStyle: 0,
    seq: 0,
  };
}

function sanitizeArenaFighterState(raw: unknown, fallbackX = 240, fallbackY = 230, fallbackFacing: 1 | -1 = 1): ArenaFighterState {
  const s = (raw && typeof raw === 'object' ? raw : {}) as Partial<ArenaFighterState>;
  const maxHp = Math.max(50, Math.min(2000, Math.round(Number(s.maxHp) || 300)));
  const maxMp = Math.max(50, Math.min(1000, Math.round(Number(s.maxMp) || 100)));
  return {
    x: Number.isFinite(Number(s.x)) ? Number(s.x) : fallbackX,
    y: Number.isFinite(Number(s.y)) ? Number(s.y) : fallbackY,
    vx: Number.isFinite(Number(s.vx)) ? Number(s.vx) : 0,
    vy: Number.isFinite(Number(s.vy)) ? Number(s.vy) : 0,
    facing: s.facing === -1 ? -1 : fallbackFacing,
    hp: Math.max(0, Math.min(maxHp, Number.isFinite(Number(s.hp)) ? Number(s.hp) : maxHp)),
    maxHp,
    mp: Math.max(0, Math.min(maxMp, Number.isFinite(Number(s.mp)) ? Number(s.mp) : maxMp)),
    maxMp,
    slashTimer: Math.max(0, Number(s.slashTimer) || 0),
    castTimer: Math.max(0, Number(s.castTimer) || 0),
    hurtTimer: Math.max(0, Number(s.hurtTimer) || 0),
    dashTimer: Math.max(0, Number(s.dashTimer) || 0),
    shadowTimer: Math.max(0, Number(s.shadowTimer) || 0),
    shieldActive: Boolean(s.shieldActive),
    angelsGraceTimer: Math.max(0, Number(s.angelsGraceTimer) || 0),
    demonicFormTimer: Math.max(0, Number(s.demonicFormTimer) || 0),
    balanceAuraTimer: Math.max(0, Number(s.balanceAuraTimer) || 0),
    shadowDomainTimer: Math.max(0, Number(s.shadowDomainTimer) || 0),
    attackStyle: Math.max(0, Math.min(10, Math.floor(Number(s.attackStyle) || 0))),
    seq: Math.max(0, Math.floor(Number(s.seq) || 0)),
  };
}

function parseArenaDuelDoc(id: string, d: Record<string, unknown>): ArenaDuelRecord {
  const statusRaw = String(d.status || 'pending');
  const status: ArenaDuelStatus =
    statusRaw === 'declined' ||
    statusRaw === 'cancelled' ||
    statusRaw === 'lobby' ||
    statusRaw === 'active' ||
    statusRaw === 'finished'
      ? statusRaw
      : 'pending';
  const endRaw = String(d.endReason || '');
  const endReason: ArenaDuelEndReason =
    endRaw === 'ko' || endRaw === 'timeout' || endRaw === 'forfeit' ? endRaw : '';
  const createdTs =
    d.createdAt && typeof (d.createdAt as { toMillis?: () => number }).toMillis === 'function'
      ? (d.createdAt as { toMillis: () => number }).toMillis()
      : Date.now();
  const updatedTs =
    d.updatedAt && typeof (d.updatedAt as { toMillis?: () => number }).toMillis === 'function'
      ? (d.updatedAt as { toMillis: () => number }).toMillis()
      : createdTs;

  return {
    duelId: String(d.duelId || id),
    status,
    challengerUid: String(d.challengerUid || ''),
    challengerNickname: sanitizeNickname(String(d.challengerNickname || ''), 'Warrior'),
    challengerRace: normalizeArenaRace(d.challengerRace),
    challengerRankId: RANK_ORDER.includes(d.challengerRankId as PlayerRankId)
      ? (d.challengerRankId as PlayerRankId)
      : 'starter',
    challengerSwordId: String(d.challengerSwordId || ''),
    challengerStakeSwordId: String(d.challengerStakeSwordId || ''),
    challengerReady: Boolean(d.challengerReady),
    challengerEscrowed: Boolean(d.challengerEscrowed),
    challengerArenaChoice: normalizeArenaWorldId(d.challengerArenaChoice),
    challengerState: sanitizeArenaFighterState(d.challengerState, 224, 224, 1),
    opponentUid: String(d.opponentUid || ''),
    opponentNickname: sanitizeNickname(String(d.opponentNickname || ''), 'Rival'),
    opponentRace: normalizeArenaRace(d.opponentRace),
    opponentRankId: RANK_ORDER.includes(d.opponentRankId as PlayerRankId)
      ? (d.opponentRankId as PlayerRankId)
      : 'starter',
    opponentSwordId: String(d.opponentSwordId || ''),
    opponentStakeSwordId: String(d.opponentStakeSwordId || ''),
    opponentReady: Boolean(d.opponentReady),
    opponentEscrowed: Boolean(d.opponentEscrowed),
    opponentArenaChoice: normalizeArenaWorldId(d.opponentArenaChoice),
    opponentState: sanitizeArenaFighterState(d.opponentState, 1040, 224, -1),
    agreedArenaId:
      typeof d.agreedArenaId === 'string' && VALID_ARENA_WORLD_SET.has(d.agreedArenaId)
        ? (d.agreedArenaId as ArenaWorldTheme)
        : '',
    startedAtMs: Math.max(0, Math.floor(Number(d.startedAtMs) || 0)),
    durationSec: 180,
    winnerUid: String(d.winnerUid || ''),
    loserUid: String(d.loserUid || ''),
    endReason,
    challengerRefunded: Boolean(d.challengerRefunded),
    opponentRefunded: Boolean(d.opponentRefunded),
    stakesClaimedByUid: String(d.stakesClaimedByUid || ''),
    createdAtMs: createdTs,
    updatedAtMs: updatedTs,
  };
}

export async function findPlayerByNickname(
  rawNickname: string,
  excludeUid?: string
): Promise<ArenaTargetPlayer | null> {
  const clean = sanitizeNickname(rawNickname, '').trim();
  if (!clean) return null;

  const nickKey = normalizeNicknameKey(clean, '');
  try {
    const nickSnap = await getDoc(doc(db, 'nicknames', nickKey));
    if (nickSnap.exists()) {
      const data = nickSnap.data() as { uid?: unknown; nickname?: unknown };
      const targetUid = typeof data.uid === 'string' ? data.uid : '';
      if (targetUid && targetUid !== excludeUid) {
        const lbSnap = await getDoc(doc(db, 'leaderboard', targetUid));
        const lb = lbSnap.exists() ? (lbSnap.data() as Record<string, unknown>) : {};
        const lbIsOwner = Boolean(lb.isOwnerBadge) || lb.rankId === 'owner';
        return {
          uid: targetUid,
          nickname: sanitizeNickname(
            String(lb.nickname || data.nickname || clean),
            clean
          ),
          rankId: lbIsOwner
            ? 'owner'
            : RANK_ORDER.includes(lb.rankId as PlayerRankId)
            ? (lb.rankId as PlayerRankId)
            : 'starter',
          race: normalizeArenaRace(lb.race),
        };
      }
    }
  } catch {
    // Fall through to leaderboard lookup if needed
  }

  const rows = await fetchLeaderboard(200);
  const lower = clean.toLowerCase();
  const match = rows.find(
    (r) => r.uid !== excludeUid && r.nickname.trim().toLowerCase() === lower
  );
  if (!match) return null;
  return {
    uid: match.uid,
    nickname: match.nickname,
    rankId: match.rankId,
    race: match.race ?? 'none',
  };
}

export async function createArenaChallenge(
  challengerUser: User,
  myMeta: {
    nickname: string;
    race: ArenaDuelRace;
    rankId: PlayerRankId;
    combatSwordId: string;
    stakeSwordId: string;
    arenaChoice?: ArenaWorldTheme;
  },
  target: ArenaTargetPlayer
): Promise<ArenaDuelRecord> {
  if (!challengerUser.emailVerified) {
    throw new Error('EMAIL_UNVERIFIED');
  }
  if (!target.uid || target.uid === challengerUser.uid) {
    throw new Error('CANNOT_CHALLENGE_SELF');
  }

  const duelId = `duel_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const path = `arena_duels/${duelId}`;
  const arenaChoice = normalizeArenaWorldId(myMeta.arenaChoice);
  const safeSword = String(myMeta.combatSwordId || myMeta.stakeSwordId || '').slice(0, 64);
  const safeStake = String(myMeta.stakeSwordId || safeSword).slice(0, 64);

  const payload = {
    duelId,
    status: 'pending' as const,
    challengerUid: challengerUser.uid.slice(0, 128),
    challengerNickname: sanitizeNickname(myMeta.nickname, challengerUser.displayName || 'Aether Knight'),
    challengerRace: normalizeArenaRace(myMeta.race),
    challengerRankId: RANK_ORDER.includes(myMeta.rankId) ? myMeta.rankId : 'starter',
    challengerSwordId: safeSword,
    challengerStakeSwordId: safeStake,
    challengerReady: false,
    challengerEscrowed: false,
    challengerArenaChoice: arenaChoice,
    challengerState: createInitialArenaFighterState(224, 224, 1),
    opponentUid: target.uid.slice(0, 128),
    opponentNickname: sanitizeNickname(target.nickname, 'Rival'),
    opponentRace: normalizeArenaRace(target.race),
    opponentRankId: RANK_ORDER.includes(target.rankId) ? target.rankId : 'starter',
    opponentSwordId: '',
    opponentStakeSwordId: '',
    opponentReady: false,
    opponentEscrowed: false,
    opponentArenaChoice: arenaChoice,
    opponentState: createInitialArenaFighterState(1040, 224, -1),
    agreedArenaId: '' as const,
    startedAtMs: 0,
    durationSec: 180 as const,
    winnerUid: '',
    loserUid: '',
    endReason: '' as const,
    challengerRefunded: false,
    opponentRefunded: false,
    stakesClaimedByUid: '',
  };

  try {
    await setDoc(doc(db, 'arena_duels', duelId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return {
      ...payload,
      createdAtMs: Date.now(),
      updatedAtMs: Date.now(),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export function subscribeIncomingArenaInvites(
  uid: string,
  onUpdate: (invites: ArenaDuelRecord[]) => void
): () => void {
  const q = query(
    collection(db, 'arena_duels'),
    where('opponentUid', '==', uid),
    where('status', '==', 'pending'),
    limit(20)
  );
  return onSnapshot(
    q,
    (snap) => {
      const list: ArenaDuelRecord[] = [];
      snap.forEach((docSnap) => {
        list.push(parseArenaDuelDoc(docSnap.id, docSnap.data() as Record<string, unknown>));
      });
      list.sort((a, b) => b.createdAtMs - a.createdAtMs);
      onUpdate(list);
    },
    (error) => {
      if (isTransientOfflineError(error)) return;
      console.error('Arena invites subscription error:', error);
    }
  );
}

export function subscribeMyActiveArenaDuels(
  uid: string,
  onUpdate: (duels: ArenaDuelRecord[]) => void
): () => void {
  let asChallenger: ArenaDuelRecord[] = [];
  let asOpponent: ArenaDuelRecord[] = [];

  const emit = () => {
    const byId = new Map<string, ArenaDuelRecord>();
    for (const d of [...asChallenger, ...asOpponent]) {
      byId.set(d.duelId, d);
    }
    const merged = Array.from(byId.values()).sort((a, b) => b.updatedAtMs - a.updatedAtMs);
    onUpdate(merged);
  };

  const q1 = query(
    collection(db, 'arena_duels'),
    where('challengerUid', '==', uid),
    limit(25)
  );
  const q2 = query(
    collection(db, 'arena_duels'),
    where('opponentUid', '==', uid),
    limit(25)
  );

  const u1 = onSnapshot(
    q1,
    (snap) => {
      asChallenger = snap.docs.map((d) =>
        parseArenaDuelDoc(d.id, d.data() as Record<string, unknown>)
      );
      emit();
    },
    (err) => {
      if (!isTransientOfflineError(err)) console.error('Arena challenger duels error:', err);
    }
  );
  const u2 = onSnapshot(
    q2,
    (snap) => {
      asOpponent = snap.docs.map((d) =>
        parseArenaDuelDoc(d.id, d.data() as Record<string, unknown>)
      );
      emit();
    },
    (err) => {
      if (!isTransientOfflineError(err)) console.error('Arena opponent duels error:', err);
    }
  );

  return () => {
    u1();
    u2();
  };
}

export function subscribeArenaDuel(
  duelId: string,
  onUpdate: (duel: ArenaDuelRecord | null) => void
): () => void {
  const ref = doc(db, 'arena_duels', duelId);
  return onSnapshot(
    ref,
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(parseArenaDuelDoc(snap.id, snap.data() as Record<string, unknown>));
    },
    (err) => {
      if (!isTransientOfflineError(err)) console.error('Arena duel subscription error:', err);
    }
  );
}

export async function respondToArenaInvite(
  duelId: string,
  accept: boolean,
  opponentMeta: {
    race: ArenaDuelRace;
    rankId: PlayerRankId;
    combatSwordId: string;
    stakeSwordId: string;
  }
): Promise<void> {
  const path = `arena_duels/${duelId}`;
  const ref = doc(db, 'arena_duels', duelId);
  try {
    if (!accept) {
      await updateDoc(ref, {
        status: 'declined',
        updatedAt: serverTimestamp(),
      });
      return;
    }
    await updateDoc(ref, {
      status: 'lobby',
      opponentRace: normalizeArenaRace(opponentMeta.race),
      opponentRankId: RANK_ORDER.includes(opponentMeta.rankId) ? opponentMeta.rankId : 'starter',
      opponentSwordId: String(opponentMeta.combatSwordId || opponentMeta.stakeSwordId || '').slice(0, 64),
      opponentStakeSwordId: String(opponentMeta.stakeSwordId || opponentMeta.combatSwordId || '').slice(0, 64),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateArenaLobbySelection(
  duelId: string,
  isChallenger: boolean,
  updates: {
    combatSwordId?: string;
    stakeSwordId?: string;
    arenaChoice?: ArenaWorldTheme;
  },
  otherSideAlreadyEscrowed: boolean
): Promise<void> {
  const path = `arena_duels/${duelId}`;
  const ref = doc(db, 'arena_duels', duelId);
  const patch: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (isChallenger) {
    if (updates.combatSwordId !== undefined) patch.challengerSwordId = String(updates.combatSwordId).slice(0, 64);
    if (updates.stakeSwordId !== undefined) patch.challengerStakeSwordId = String(updates.stakeSwordId).slice(0, 64);
    if (updates.arenaChoice !== undefined) {
      patch.challengerArenaChoice = normalizeArenaWorldId(updates.arenaChoice);
      if (!otherSideAlreadyEscrowed) {
        patch.opponentReady = false;
      }
    }
  } else {
    if (updates.combatSwordId !== undefined) patch.opponentSwordId = String(updates.combatSwordId).slice(0, 64);
    if (updates.stakeSwordId !== undefined) patch.opponentStakeSwordId = String(updates.stakeSwordId).slice(0, 64);
    if (updates.arenaChoice !== undefined) {
      patch.opponentArenaChoice = normalizeArenaWorldId(updates.arenaChoice);
      if (!otherSideAlreadyEscrowed) {
        patch.challengerReady = false;
      }
    }
  }

  try {
    await updateDoc(ref, patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function lockAndEscrowArenaDuel(
  user: User,
  duelId: string,
  myCombatSwordId: string,
  myStakeSwordId: string,
  myArenaChoice: ArenaWorldTheme
): Promise<{ started: boolean; ownedSwords: string[]; equippedSwordId: string }> {
  if (!user.emailVerified) throw new Error('EMAIL_UNVERIFIED');
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  const userRef = doc(db, 'users', user.uid);
  const ownerAcc = isOwnerAccount(user);
  const safeCombatSword = String(myCombatSwordId || myStakeSwordId || '').slice(0, 64);
  const safeStakeSword = String(myStakeSwordId || safeCombatSword).slice(0, 64);
  const safeArena = normalizeArenaWorldId(myArenaChoice);

  if (!safeStakeSword || !safeCombatSword) {
    throw new Error('NO_SWORD_SELECTED');
  }

  try {
    return await runTransaction(db, async (tx) => {
      const duelSnap = await tx.get(duelRef);
      if (!duelSnap.exists()) throw new Error('DUEL_NOT_FOUND');
      const duel = parseArenaDuelDoc(duelSnap.id, duelSnap.data() as Record<string, unknown>);
      if (duel.status !== 'lobby') throw new Error('DUEL_NOT_IN_LOBBY');

      const isChallenger = duel.challengerUid === user.uid;
      const isOpponent = duel.opponentUid === user.uid;
      if (!isChallenger && !isOpponent) throw new Error('NOT_PARTICIPANT');

      const otherArena = isChallenger ? duel.opponentArenaChoice : duel.challengerArenaChoice;
      if (safeArena !== otherArena) {
        throw new Error('ARENA_MISMATCH');
      }

      const userSnap = await tx.get(userRef);
      if (!userSnap.exists()) throw new Error('USER_DOC_MISSING');
      const userDoc = userSnap.data() as Record<string, unknown>;
      const existingOwned = Array.isArray(userDoc.ownedSwords)
        ? userDoc.ownedSwords.filter((s): s is string => typeof s === 'string')
        : [];
      let nextOwned = [...existingOwned];
      let nextEquipped = typeof userDoc.equippedSwordId === 'string' ? userDoc.equippedSwordId : '';

      const alreadyEscrowed = isChallenger ? duel.challengerEscrowed : duel.opponentEscrowed;
      if (!alreadyEscrowed && !ownerAcc) {
        const idx = nextOwned.indexOf(safeStakeSword);
        if (idx === -1) {
          throw new Error('STAKE_SWORD_NOT_OWNED');
        }
        nextOwned.splice(idx, 1);
        if (nextEquipped === safeStakeSword) {
          nextEquipped = nextOwned[0] ?? '';
        }
        if (isExistingUserDocValidForPatch(userDoc, user.uid, ownerAcc)) {
          tx.update(userRef, {
            ownedSwords: nextOwned,
            equippedSwordId: nextEquipped,
            updatedAt: serverTimestamp(),
          });
        } else {
          const clean = sanitizeProgress(
            {
              ...(userDoc as Partial<UserProgressData>),
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
            },
            user.uid,
            user.displayName || 'Aether Knight',
            user.email || ''
          );
          tx.update(
            userRef,
            buildUserUpdatePayload(clean, userDoc, ownerAcc, userSnap.metadata.fromCache)
          );
        }
      }

      const otherReady = isChallenger ? duel.opponentReady : duel.challengerReady;
      const otherEscrowed = isChallenger ? duel.opponentEscrowed : duel.challengerEscrowed;
      const otherSword = isChallenger ? duel.opponentSwordId : duel.challengerSwordId;
      const otherStake = isChallenger ? duel.opponentStakeSwordId : duel.challengerStakeSwordId;

      const bothReadyToStart =
        otherReady &&
        otherEscrowed &&
        Boolean(otherSword) &&
        Boolean(otherStake) &&
        safeArena === otherArena;

      const duelPatch: Record<string, unknown> = isChallenger
        ? {
            challengerSwordId: safeCombatSword,
            challengerStakeSwordId: safeStakeSword,
            challengerArenaChoice: safeArena,
            challengerReady: true,
            challengerEscrowed: true,
            updatedAt: serverTimestamp(),
          }
        : {
            opponentSwordId: safeCombatSword,
            opponentStakeSwordId: safeStakeSword,
            opponentArenaChoice: safeArena,
            opponentReady: true,
            opponentEscrowed: true,
            updatedAt: serverTimestamp(),
          };

      if (bothReadyToStart) {
        duelPatch.status = 'active';
        duelPatch.agreedArenaId = safeArena;
        duelPatch.startedAtMs = Date.now();
        duelPatch.challengerState = createInitialArenaFighterState(224, 224, 1);
        duelPatch.opponentState = createInitialArenaFighterState(1040, 224, -1);
      }

      tx.update(duelRef, duelPatch);
      return {
        started: bothReadyToStart,
        ownedSwords: nextOwned,
        equippedSwordId: nextEquipped,
      };
    });
  } catch (error) {
    if (
      error instanceof Error &&
      [
        'ARENA_MISMATCH',
        'STAKE_SWORD_NOT_OWNED',
        'NO_SWORD_SELECTED',
        'DUEL_NOT_FOUND',
        'DUEL_NOT_IN_LOBBY',
        'NOT_PARTICIPANT',
        'EMAIL_UNVERIFIED',
      ].includes(error.message)
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function unlockAndRefundArenaStake(
  user: User,
  duelId: string
): Promise<{ ownedSwords: string[]; equippedSwordId: string }> {
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  const userRef = doc(db, 'users', user.uid);
  const ownerAcc = isOwnerAccount(user);

  try {
    return await runTransaction(db, async (tx) => {
      const duelSnap = await tx.get(duelRef);
      if (!duelSnap.exists()) return { ownedSwords: [], equippedSwordId: '' };
      const duel = parseArenaDuelDoc(duelSnap.id, duelSnap.data() as Record<string, unknown>);
      const isChallenger = duel.challengerUid === user.uid;
      const isOpponent = duel.opponentUid === user.uid;
      if (!isChallenger && !isOpponent) throw new Error('NOT_PARTICIPANT');

      const userSnap = await tx.get(userRef);
      const userDoc = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};
      const nextOwned = Array.isArray(userDoc.ownedSwords)
        ? [...userDoc.ownedSwords.filter((s): s is string => typeof s === 'string')]
        : [];
      let nextEquipped = typeof userDoc.equippedSwordId === 'string' ? userDoc.equippedSwordId : '';

      const wasEscrowed = isChallenger ? duel.challengerEscrowed : duel.opponentEscrowed;
      const stakeId = isChallenger ? duel.challengerStakeSwordId : duel.opponentStakeSwordId;

      if (wasEscrowed && !ownerAcc && stakeId) {
        if (!nextOwned.includes(stakeId)) {
          nextOwned.push(stakeId);
        }
        if (!nextEquipped) nextEquipped = stakeId;
        if (userSnap.exists()) {
          if (isExistingUserDocValidForPatch(userDoc, user.uid, ownerAcc)) {
            tx.update(userRef, {
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              updatedAt: serverTimestamp(),
            });
          } else {
            const clean = sanitizeProgress(
              {
                ...(userDoc as Partial<UserProgressData>),
                ownedSwords: nextOwned,
                equippedSwordId: nextEquipped,
              },
              user.uid,
              user.displayName || 'Aether Knight',
              user.email || ''
            );
            tx.update(
              userRef,
              buildUserUpdatePayload(clean, userDoc, ownerAcc, userSnap.metadata.fromCache)
            );
          }
        }
      }

      if (duel.status === 'lobby') {
        tx.update(
          duelRef,
          isChallenger
            ? { challengerReady: false, challengerEscrowed: false, updatedAt: serverTimestamp() }
            : { opponentReady: false, opponentEscrowed: false, updatedAt: serverTimestamp() }
        );
      }
      return { ownedSwords: nextOwned, equippedSwordId: nextEquipped };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function cancelArenaDuel(
  user: User,
  duelId: string
): Promise<{ ownedSwords: string[] | null; equippedSwordId: string | null }> {
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  const userRef = doc(db, 'users', user.uid);
  const ownerAcc = isOwnerAccount(user);

  try {
    return await runTransaction(db, async (tx) => {
      const duelSnap = await tx.get(duelRef);
      if (!duelSnap.exists()) return { ownedSwords: null, equippedSwordId: null };
      const duel = parseArenaDuelDoc(duelSnap.id, duelSnap.data() as Record<string, unknown>);
      const isChallenger = duel.challengerUid === user.uid;
      const isOpponent = duel.opponentUid === user.uid;
      if (!isChallenger && !isOpponent) throw new Error('NOT_PARTICIPANT');

      if (duel.status === 'pending' && isChallenger) {
        tx.update(duelRef, {
          status: 'cancelled',
          updatedAt: serverTimestamp(),
        });
        return { ownedSwords: null, equippedSwordId: null };
      }

      if (duel.status !== 'lobby') {
        return { ownedSwords: null, equippedSwordId: null };
      }

      let returnedOwned: string[] | null = null;
      let returnedEquipped: string | null = null;

      const myEscrowed = isChallenger ? duel.challengerEscrowed : duel.opponentEscrowed;
      const myStake = isChallenger ? duel.challengerStakeSwordId : duel.opponentStakeSwordId;

      if (myEscrowed && !ownerAcc && myStake) {
        const userSnap = await tx.get(userRef);
        if (userSnap.exists()) {
          const userDoc = userSnap.data() as Record<string, unknown>;
          const nextOwned = Array.isArray(userDoc.ownedSwords)
            ? [...userDoc.ownedSwords.filter((s): s is string => typeof s === 'string')]
            : [];
          if (!nextOwned.includes(myStake)) nextOwned.push(myStake);
          const nextEquipped =
            (typeof userDoc.equippedSwordId === 'string' && userDoc.equippedSwordId) || myStake;
          if (isExistingUserDocValidForPatch(userDoc, user.uid, ownerAcc)) {
            tx.update(userRef, {
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              updatedAt: serverTimestamp(),
            });
          } else {
            const clean = sanitizeProgress(
              {
                ...(userDoc as Partial<UserProgressData>),
                ownedSwords: nextOwned,
                equippedSwordId: nextEquipped,
              },
              user.uid,
              user.displayName || 'Aether Knight',
              user.email || ''
            );
            tx.update(
              userRef,
              buildUserUpdatePayload(clean, userDoc, ownerAcc, userSnap.metadata.fromCache)
            );
          }
          returnedOwned = nextOwned;
          returnedEquipped = nextEquipped;
        }
      }

      const patch: Record<string, unknown> = {
        status: 'cancelled',
        challengerReady: false,
        opponentReady: false,
        updatedAt: serverTimestamp(),
      };
      if (isChallenger && myEscrowed) {
        patch.challengerEscrowed = false;
        patch.challengerRefunded = true;
      }
      if (isOpponent && myEscrowed) {
        patch.opponentEscrowed = false;
        patch.opponentRefunded = true;
      }
      tx.update(duelRef, patch);

      return { ownedSwords: returnedOwned, equippedSwordId: returnedEquipped };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function refundCancelledArenaStake(
  user: User,
  duelId: string
): Promise<{ ownedSwords: string[] | null; equippedSwordId: string | null }> {
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  const userRef = doc(db, 'users', user.uid);
  const ownerAcc = isOwnerAccount(user);

  try {
    return await runTransaction(db, async (tx) => {
      const duelSnap = await tx.get(duelRef);
      if (!duelSnap.exists()) return { ownedSwords: null, equippedSwordId: null };
      const duel = parseArenaDuelDoc(duelSnap.id, duelSnap.data() as Record<string, unknown>);
      if (duel.status !== 'cancelled') return { ownedSwords: null, equippedSwordId: null };

      const isChallenger = duel.challengerUid === user.uid;
      const isOpponent = duel.opponentUid === user.uid;
      if (!isChallenger && !isOpponent) return { ownedSwords: null, equippedSwordId: null };

      const alreadyRefunded = isChallenger ? duel.challengerRefunded : duel.opponentRefunded;
      const stillEscrowed = isChallenger ? duel.challengerEscrowed : duel.opponentEscrowed;
      if (alreadyRefunded || !stillEscrowed) return { ownedSwords: null, equippedSwordId: null };

      const stakeId = isChallenger ? duel.challengerStakeSwordId : duel.opponentStakeSwordId;
      let returnedOwned: string[] | null = null;
      let returnedEquipped: string | null = null;

      if (!ownerAcc && stakeId) {
        const userSnap = await tx.get(userRef);
        if (userSnap.exists()) {
          const userDoc = userSnap.data() as Record<string, unknown>;
          const nextOwned = Array.isArray(userDoc.ownedSwords)
            ? [...userDoc.ownedSwords.filter((s): s is string => typeof s === 'string')]
            : [];
          if (!nextOwned.includes(stakeId)) nextOwned.push(stakeId);
          const nextEquipped =
            (typeof userDoc.equippedSwordId === 'string' && userDoc.equippedSwordId) || stakeId;
          if (isExistingUserDocValidForPatch(userDoc, user.uid, ownerAcc)) {
            tx.update(userRef, {
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              updatedAt: serverTimestamp(),
            });
          } else {
            const clean = sanitizeProgress(
              {
                ...(userDoc as Partial<UserProgressData>),
                ownedSwords: nextOwned,
                equippedSwordId: nextEquipped,
              },
              user.uid,
              user.displayName || 'Aether Knight',
              user.email || ''
            );
            tx.update(
              userRef,
              buildUserUpdatePayload(clean, userDoc, ownerAcc, userSnap.metadata.fromCache)
            );
          }
          returnedOwned = nextOwned;
          returnedEquipped = nextEquipped;
        }
      }

      tx.update(
        duelRef,
        isChallenger
          ? { challengerEscrowed: false, challengerRefunded: true, updatedAt: serverTimestamp() }
          : { opponentEscrowed: false, opponentRefunded: true, updatedAt: serverTimestamp() }
      );
      return { ownedSwords: returnedOwned, equippedSwordId: returnedEquipped };
    });
  } catch (error) {
    if (isTransientOfflineError(error)) return { ownedSwords: null, equippedSwordId: null };
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function publishArenaFighterState(
  duelId: string,
  isChallenger: boolean,
  state: ArenaFighterState
): Promise<void> {
  try {
    const clean = sanitizeArenaFighterState(state);
    await updateDoc(doc(db, 'arena_duels', duelId), {
      [isChallenger ? 'challengerState' : 'opponentState']: clean,
      updatedAt: serverTimestamp(),
    });
  } catch {
    // Non-fatal real-time telemetry tick; skip noisy errors when match transitions
  }
}

export async function sendArenaHitEvent(
  duelId: string,
  fromUid: string,
  toUid: string,
  hit: {
    damage: number;
    knockbackX: number;
    knockbackY: number;
    fxKind: string;
    burn: boolean;
    slow: boolean;
    seq: number;
  }
): Promise<void> {
  const hitId = `hit_${hit.seq}_${Math.random().toString(36).slice(2, 7)}`;
  const ref = doc(db, 'arena_duels', duelId, 'hits', hitId);
  try {
    await setDoc(ref, {
      hitId,
      fromUid,
      toUid,
      damage: Math.max(1, Math.min(600, Math.round(hit.damage))),
      knockbackX: Number.isFinite(hit.knockbackX) ? Math.round(hit.knockbackX) : 0,
      knockbackY: Number.isFinite(hit.knockbackY) ? Math.round(hit.knockbackY) : 0,
      fxKind: String(hit.fxKind || 'slash').slice(0, 48),
      burn: Boolean(hit.burn),
      slow: Boolean(hit.slow),
      seq: Math.max(0, Math.floor(hit.seq)),
      createdAt: serverTimestamp(),
    });
  } catch {
    // Match may have already ended; ignore late hit writes
  }
}

export function subscribeArenaHits(
  duelId: string,
  localUid: string,
  onIncomingHit: (hit: ArenaHitRecord) => void
): () => void {
  const seen = new Set<string>();
  const q = query(collection(db, 'arena_duels', duelId, 'hits'), limit(200));
  return onSnapshot(
    q,
    (snap) => {
      const fresh: ArenaHitRecord[] = [];
      snap.docChanges().forEach((change) => {
        if (change.type !== 'added') return;
        const d = change.doc.data() as Record<string, unknown>;
        const hitId = String(d.hitId || change.doc.id);
        if (seen.has(hitId)) return;
        seen.add(hitId);
        if (String(d.toUid || '') !== localUid) return;
        fresh.push({
          hitId,
          fromUid: String(d.fromUid || ''),
          toUid: String(d.toUid || ''),
          damage: Math.max(1, Math.min(600, Math.round(Number(d.damage) || 1))),
          knockbackX: Number(d.knockbackX) || 0,
          knockbackY: Number(d.knockbackY) || 0,
          fxKind: String(d.fxKind || 'slash'),
          burn: Boolean(d.burn),
          slow: Boolean(d.slow),
          seq: Math.max(0, Math.floor(Number(d.seq) || 0)),
        });
      });
      fresh.sort((a, b) => a.seq - b.seq);
      for (const h of fresh) {
        onIncomingHit(h);
      }
    },
    (err) => {
      if (!isTransientOfflineError(err)) console.error('Arena hits stream error:', err);
    }
  );
}

export async function finishArenaDuel(
  duelId: string,
  winnerUid: string,
  loserUid: string,
  endReason: 'ko' | 'timeout' | 'forfeit',
  challengerState: ArenaFighterState,
  opponentState: ArenaFighterState
): Promise<void> {
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(duelRef);
      if (!snap.exists()) return;
      const duel = parseArenaDuelDoc(snap.id, snap.data() as Record<string, unknown>);
      if (duel.status !== 'active') return;
      tx.update(duelRef, {
        status: 'finished',
        winnerUid,
        loserUid,
        endReason,
        challengerState: sanitizeArenaFighterState(challengerState),
        opponentState: sanitizeArenaFighterState(opponentState),
        updatedAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (isTransientOfflineError(error)) return;
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function claimArenaWagerReward(
  user: User,
  duelId: string
): Promise<{
  claimed: boolean;
  wonSwords: string[];
  ownedSwords: string[];
  equippedSwordId: string;
}> {
  const path = `arena_duels/${duelId}`;
  const duelRef = doc(db, 'arena_duels', duelId);
  const userRef = doc(db, 'users', user.uid);
  const ownerAcc = isOwnerAccount(user);

  try {
    return await runTransaction(db, async (tx) => {
      const duelSnap = await tx.get(duelRef);
      if (!duelSnap.exists()) throw new Error('DUEL_NOT_FOUND');
      const duel = parseArenaDuelDoc(duelSnap.id, duelSnap.data() as Record<string, unknown>);

      const stakePair = [duel.challengerStakeSwordId, duel.opponentStakeSwordId].filter(Boolean);
      if (duel.status !== 'finished' || duel.winnerUid !== user.uid) {
        return { claimed: false, wonSwords: stakePair, ownedSwords: [], equippedSwordId: '' };
      }

      const userSnap = await tx.get(userRef);
      const userDoc = userSnap.exists() ? (userSnap.data() as Record<string, unknown>) : {};
      const nextOwned = Array.isArray(userDoc.ownedSwords)
        ? [...userDoc.ownedSwords.filter((s): s is string => typeof s === 'string')]
        : [];
      let nextEquipped = typeof userDoc.equippedSwordId === 'string' ? userDoc.equippedSwordId : '';

      if (duel.stakesClaimedByUid === user.uid) {
        return {
          claimed: true,
          wonSwords: stakePair,
          ownedSwords: nextOwned,
          equippedSwordId: nextEquipped,
        };
      }
      if (duel.stakesClaimedByUid !== '') {
        return {
          claimed: false,
          wonSwords: stakePair,
          ownedSwords: nextOwned,
          equippedSwordId: nextEquipped,
        };
      }

      if (!ownerAcc && userSnap.exists()) {
        for (const sid of stakePair) {
          if (sid && !nextOwned.includes(sid) && nextOwned.length < 120) {
            nextOwned.push(sid);
          }
        }
        if (!nextEquipped) {
          nextEquipped = stakePair[0] || nextOwned[0] || '';
        }
        if (isExistingUserDocValidForPatch(userDoc, user.uid, ownerAcc)) {
          tx.update(userRef, {
            ownedSwords: nextOwned,
            equippedSwordId: nextEquipped,
            updatedAt: serverTimestamp(),
          });
        } else {
          const clean = sanitizeProgress(
            {
              ...(userDoc as Partial<UserProgressData>),
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
            },
            user.uid,
            user.displayName || 'Aether Knight',
            user.email || ''
          );
          tx.update(
            userRef,
            buildUserUpdatePayload(clean, userDoc, ownerAcc, userSnap.metadata.fromCache)
          );
        }
      }

      tx.update(duelRef, {
        stakesClaimedByUid: user.uid,
        updatedAt: serverTimestamp(),
      });

      return {
        claimed: true,
        wonSwords: stakePair,
        ownedSwords: nextOwned,
        equippedSwordId: nextEquipped,
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
