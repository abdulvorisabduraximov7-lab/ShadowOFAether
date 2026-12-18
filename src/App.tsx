/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { User } from 'firebase/auth';
import {
  Award,
  BookOpen,
  Castle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Compass,
  Crown,
  Flame,
  Gift,
  Globe,
  Lock,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Search,
  Shield,
  SlidersHorizontal,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  UserCheck,
  Volume2,
  VolumeX,
  Wind,
  X,
} from 'lucide-react';
import { AccountModal } from './components/AccountModal';
import { AchievementsModal } from './components/AchievementsModal';
import { BestiaryModal } from './components/BestiaryModal';
import { DiamondShopModal, type DiamondPackage } from './components/DiamondShopModal';
import { DuelInviteModal } from './components/DuelInviteModal';
import {
  formatCountdownMs,
  GachaModal,
  getGachaBannerWindow,
} from './components/GachaModal';
import { GlobalRankModal } from './components/GlobalRankModal';
import { IntroCinematic } from './components/IntroCinematic';
import { OnlineArenaModal } from './components/OnlineArenaModal';
import { OwnerGiftsModal } from './components/OwnerGiftsModal';
import { OwnerPanelModal } from './components/OwnerPanelModal';
import { Phase2IntroCinematic } from './components/Phase2IntroCinematic';
import { PixelPortrait } from './components/PixelPortrait';
import { ProfileRankModal } from './components/ProfileRankModal';
import { RaceCrownEmblem, RacePortraitArtwork, RaceSkillGlyph } from './components/RaceCrest';
import { RaceModal } from './components/RaceModal';
import { RankCrest } from './components/RankCrest';
import { SanctuaryModal } from './components/SanctuaryModal';
import { SpinningDiamondIcon, SwordArt } from './components/SwordArt';
import { SupportSection } from './components/SupportSection';
import { SwordsModal } from './components/SwordsModal';
import {
  OWNER_EMAIL,
  acceptOwnerGift,
  allocateSequentialPlayerId,
  auth,
  declineOwnerGift,
  finishArenaDuel,
  formatPlayerId,
  isNicknameTakenError,
  isOwnerAccount,
  loadOrInitUserProgress,
  mergeUserProgressData,
  publishArenaFighterState,
  readUserDocQuick,
  refundCancelledArenaStake,
  sanitizeProgress,
  saveUserNickname,
  saveUserProgress,
  saveUserRace,
  sendArenaHitEvent,
  signInWithGoogleAccount,
  signOutAccount,
  subscribeArenaDuel,
  subscribeArenaHits,
  subscribeAuth,
  subscribeIncomingArenaInvites,
  subscribeMyActiveArenaDuels,
  subscribeUserPendingGifts,
  syncLeaderboardEntry,
  waitForPendingSaves,
  type ArenaDuelRecord,
  type OwnerGiftRecord,
  type UserProgressData,
} from './firebase';
import {
  ACHIEVEMENTS,
  ACHIEVEMENT_DIFFICULTY_META,
  type AchievementDef,
  type AchievementEvalState,
} from './game/achievements';
import { audio } from './game/audio';
import { ShadowOfAetherEngine, WORLD_H, WORLD_W } from './game/engine';
import {
  LANGUAGES,
  TRANSLATIONS,
  loadSavedLanguage,
  saveLanguagePreference,
  type LanguageCode,
} from './game/i18n';
import { LEVELS } from './game/levels';
import {
  PLAYER_RANKS,
  computeRankScore,
  getHighestSwordRarity,
  resolveHighestRank,
  sanitizeNickname,
  type PlayerRankEvalInput,
  type PlayerRankId,
} from './game/ranks';
import {
  RACE_CHANGE_COST,
  RACE_UNLOCK_COST,
  getRaceDef,
  isValidPlayerRace,
  type PlayerRaceId,
  type RaceSkillKey,
} from './game/races';
import {
  ARMORS,
  DEFAULT_SANCTUARY_ROOMS,
  DEMON_VITALITY_COST,
  SANCTUARY_BLESSINGS,
  SANCTUARY_BLESSING_DURATION_MS,
  SANCTUARY_DECORATIONS,
  SANCTUARY_ROOMS,
  TRAINING_CRYSTAL_BOUNTIES,
  computeSanctuaryBonuses,
  getArmorById,
  getMaxActiveBlessings,
  getRoomUpgradeCost,
  sanitizeSanctuaryRooms,
  type ActiveSanctuaryBlessings,
  type SanctuaryBlessingId,
  type SanctuaryRoomId,
  type SanctuaryRoomLevels,
} from './game/sanctuary';
import {
  RARITY_META,
  STARTER_COMMON_SWORD_ID,
  SWORDS,
  getRandomCommonSword,
  getSwordById,
  rollGachaSword,
  type SwordDef,
  type SwordRarity,
} from './game/swords';
import type { BossKind, HudSnapshot, SpellId } from './game/types';

const GUEST_BESTIARY_KEY = 'soa_bestiary_guest';
const GUEST_RACE_KEY = 'soa_guest_race';
const GUEST_WORLD7_KEY = 'soa_guest_world7_unlocked';
const GUEST_NICKNAME_KEY = 'soa_guest_nickname';

function loadGuestNickname(): string {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const raw = window.localStorage.getItem(GUEST_NICKNAME_KEY);
      if (raw && raw.trim()) {
        return sanitizeNickname(raw, 'Aether Knight');
      }
    }
  } catch {
    // ignore storage errors
  }
  return 'Aether Knight';
}

function saveGuestNickname(nick: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(GUEST_NICKNAME_KEY, sanitizeNickname(nick, 'Aether Knight'));
    }
  } catch {
    // ignore storage errors
  }
}

interface PendingRaceMarker {
  race: PlayerRaceId;
  fromRace: PlayerRaceId | null;
  diamonds: number;
  ts: number;
}

function loadPendingRaceMarker(uid: string): PendingRaceMarker | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`soa_race_pending_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PendingRaceMarker>;
    if (!isValidPlayerRace(parsed.race)) return null;
    return {
      race: parsed.race,
      fromRace: isValidPlayerRace(parsed.fromRace) ? parsed.fromRace : null,
      diamonds: typeof parsed.diamonds === 'number' && Number.isFinite(parsed.diamonds) ? Math.max(0, Math.floor(parsed.diamonds)) : 0,
      ts: typeof parsed.ts === 'number' ? parsed.ts : 0,
    };
  } catch {
    return null;
  }
}

function savePendingRaceMarker(uid: string, marker: PendingRaceMarker): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(`soa_race_pending_${uid}`, JSON.stringify(marker));
    }
  } catch {
    // ignore storage errors
  }
}

function clearPendingRaceMarker(uid: string): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(`soa_race_pending_${uid}`);
    }
  } catch {
    // ignore storage errors
  }
}

function loadAccountIdentityCache(uid: string): { nickname?: string; race?: PlayerRaceId | null } | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`soa_identity_cache_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { nickname?: unknown; race?: unknown };
    return {
      nickname:
        typeof parsed.nickname === 'string' && parsed.nickname.trim()
          ? sanitizeNickname(parsed.nickname, 'Aether Knight')
          : undefined,
      race: isValidPlayerRace(parsed.race) ? parsed.race : null,
    };
  } catch {
    return null;
  }
}

function saveAccountIdentityCache(
  uid: string,
  data: { nickname: string; race: PlayerRaceId | null }
): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        `soa_identity_cache_${uid}`,
        JSON.stringify({
          nickname: sanitizeNickname(data.nickname, 'Aether Knight'),
          race: data.race,
        })
      );
    }
  } catch {
    // ignore storage errors
  }
}

interface AccountCloudDirtyMarker {
  seq: number;
  ts: number;
}

function loadAccountCloudCache(
  uid: string,
  fallbackName = 'Aether Knight',
  fallbackEmail = ''
): UserProgressData | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`soa_cloud_cache_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProgressData>;
    if (!parsed || typeof parsed !== 'object') return null;
    return sanitizeProgress(parsed, uid, fallbackName, fallbackEmail);
  } catch {
    return null;
  }
}

function saveAccountCloudCache(
  uid: string,
  progress: UserProgressData,
  dirtySeq?: number
): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(`soa_cloud_cache_${uid}`, JSON.stringify(progress));
    if (typeof dirtySeq === 'number') {
      const marker: AccountCloudDirtyMarker = { seq: dirtySeq, ts: Date.now() };
      window.localStorage.setItem(`soa_cloud_dirty_${uid}`, JSON.stringify(marker));
    }
  } catch {
    // ignore storage errors
  }
}

function loadAccountCloudDirty(uid: string): AccountCloudDirtyMarker | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`soa_cloud_dirty_${uid}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<AccountCloudDirtyMarker>;
    if (typeof parsed.seq !== 'number' || !Number.isFinite(parsed.seq)) return null;
    return {
      seq: parsed.seq,
      ts: typeof parsed.ts === 'number' ? parsed.ts : 0,
    };
  } catch {
    return null;
  }
}

function clearAccountCloudDirty(uid: string, expectedSeq?: number): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    if (typeof expectedSeq === 'number') {
      const cur = loadAccountCloudDirty(uid);
      if (cur && cur.seq !== expectedSeq) return;
    }
    window.localStorage.removeItem(`soa_cloud_dirty_${uid}`);
  } catch {
    // ignore storage errors
  }
}

function loadGuestRaceState(): { race: PlayerRaceId | null; world7Cleared: boolean } {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const r = window.localStorage.getItem(GUEST_RACE_KEY);
      const w7 = window.localStorage.getItem(GUEST_WORLD7_KEY) === '1';
      return {
        race: isValidPlayerRace(r) ? r : null,
        world7Cleared: w7,
      };
    }
  } catch {
    // ignore storage errors
  }
  return { race: null, world7Cleared: false };
}

function saveGuestRaceState(race: PlayerRaceId | null, world7Cleared: boolean): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      if (race) window.localStorage.setItem(GUEST_RACE_KEY, race);
      else window.localStorage.removeItem(GUEST_RACE_KEY);
      if (world7Cleared) window.localStorage.setItem(GUEST_WORLD7_KEY, '1');
    }
  } catch {
    // ignore storage errors
  }
}

function loadGuestBestiary(): { slainEnemies: string[]; defeatedBosses: string[] } {
  try {
    const raw = window.localStorage.getItem(GUEST_BESTIARY_KEY);
    if (!raw) return { slainEnemies: [], defeatedBosses: [] };
    const parsed = JSON.parse(raw) as { slainEnemies?: unknown; defeatedBosses?: unknown };
    return {
      slainEnemies: Array.isArray(parsed.slainEnemies)
        ? parsed.slainEnemies.filter((v): v is string => typeof v === 'string')
        : [],
      defeatedBosses: Array.isArray(parsed.defeatedBosses)
        ? parsed.defeatedBosses.filter((v): v is string => typeof v === 'string')
        : [],
    };
  } catch {
    return { slainEnemies: [], defeatedBosses: [] };
  }
}

function saveGuestBestiary(slainEnemies: string[], defeatedBosses: string[]): void {
  try {
    window.localStorage.setItem(
      GUEST_BESTIARY_KEY,
      JSON.stringify({ slainEnemies, defeatedBosses })
    );
  } catch {
    // ignore storage errors
  }
}

interface SanctuaryLocalExtras {
  activeBlessings: ActiveSanctuaryBlessings;
  claimedTrainingBounties: string[];
  bountyResetDay: string;
}

function getLocalDayStamp(): string {
  const d = new Date();
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
}

function getSanctuaryExtrasKey(scopeId: string): string {
  return `soa_sanctuary_extras_${scopeId || 'guest'}`;
}

function loadSanctuaryExtras(scopeId: string): SanctuaryLocalExtras {
  const today = getLocalDayStamp();
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return {
        activeBlessings: {},
        claimedTrainingBounties: [],
        bountyResetDay: today,
      };
    }
    const raw = window.localStorage.getItem(getSanctuaryExtrasKey(scopeId));
    if (!raw) {
      const initial: SanctuaryLocalExtras = {
        activeBlessings: {},
        claimedTrainingBounties: [],
        bountyResetDay: today,
      };
      window.localStorage.setItem(getSanctuaryExtrasKey(scopeId), JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<SanctuaryLocalExtras>;
    const now = Date.now();
    const rawBlessings = parsed.activeBlessings && typeof parsed.activeBlessings === 'object' ? parsed.activeBlessings : {};
    const cleanBlessings: ActiveSanctuaryBlessings = {};
    for (const b of SANCTUARY_BLESSINGS) {
      const exp = (rawBlessings as Record<string, unknown>)[b.id];
      if (typeof exp === 'number' && Number.isFinite(exp) && exp > now) {
        cleanBlessings[b.id] = exp;
      }
    }
    const sameDay = parsed.bountyResetDay === today;
    const bounties =
      sameDay && Array.isArray(parsed.claimedTrainingBounties)
        ? parsed.claimedTrainingBounties.filter((id): id is string => typeof id === 'string')
        : [];
    return {
      activeBlessings: cleanBlessings,
      claimedTrainingBounties: bounties,
      bountyResetDay: today,
    };
  } catch {
    return {
      activeBlessings: {},
      claimedTrainingBounties: [],
      bountyResetDay: today,
    };
  }
}

function saveSanctuaryExtras(scopeId: string, extras: SanctuaryLocalExtras): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(getSanctuaryExtrasKey(scopeId), JSON.stringify(extras));
    }
  } catch {
    // ignore storage errors
  }
}

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(err: Error) {
    const tErr = TRANSLATIONS[loadSavedLanguage()];
    return { hasError: true, message: err?.message || tErr.errorFallback };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Shadow of Aether UI Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const tErr = TRANSLATIONS[loadSavedLanguage()];
      return (
        <div className="min-h-screen bg-[#060913] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-xl border border-rose-500/60 bg-[#0e1529] p-6 text-center space-y-4">
            <h2 className="font-pixel text-base text-rose-400">{tErr.errorTitle}</h2>
            <p className="text-xs text-slate-300 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer"
            >
              {tErr.reloadPage}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

interface SpellMeta {
  id: SpellId;
  label: string;
  keyHint: string;
  cost: number;
  summary: string;
}

type BossCrestVariant = 'abyssal' | 'arcane' | 'beast';

function getBossCrestVariant(kind: BossKind, isHellWorld: boolean): BossCrestVariant {
  if (
    isHellWorld ||
    kind === 'malakor' ||
    kind === 'hell_emperor' ||
    kind === 'abyssal_vanguard' ||
    kind === 'brimstone_warden' ||
    kind === 'ash_reaper' ||
    kind === 'crimson_archfiend' ||
    kind === 'void_serpent_lord' ||
    kind === 'magma_colossus' ||
    kind === 'chain_sovereign' ||
    kind === 'hellforge_titan' ||
    kind === 'seraphiel_fallen' ||
    kind === 'malgrath_abyssblade' ||
    kind === 'drakthar_hydra'
  ) {
    return 'abyssal';
  }
  if (
    kind === 'timekeeper' ||
    kind === 'vorthak_core' ||
    kind === 'portal_keeper' ||
    kind === 'ruins_sentinel' ||
    kind === 'sandstone_golem'
  ) {
    return 'arcane';
  }
  return 'beast';
}

function BossCrest({
  variant,
  phase2,
  isHell,
}: {
  variant: BossCrestVariant;
  phase2: boolean;
  isHell: boolean;
}) {
  const stroke = isHell
    ? phase2
      ? '#fb923c'
      : '#fb7185'
    : phase2
    ? '#fbbf24'
    : '#f43f5e';
  const fillCore = isHell ? '#dc2626' : phase2 ? '#f59e0b' : '#a855f7';

  if (variant === 'abyssal') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
        <path
          d="M4 17L2.5 5.5L8 10L12 3.5L16 10L21.5 5.5L20 17H4Z"
          fill="#1b0912"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="12,8.5 14.5,12.5 12,16 9.5,12.5" fill={fillCore} />
        <path d="M5.5 19.5H18.5" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    );
  }
  if (variant === 'arcane') {
    return (
      <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
        <polygon
          points="12,2.5 20.5,8 17.5,19.5 6.5,19.5 3.5,8"
          fill="#0d1326"
          stroke={stroke}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <polygon points="12,6.5 15.5,12 12,16.5 8.5,12" fill={fillCore} />
        <path d="M7 12H3.8M20.2 12H17" stroke={stroke} strokeWidth="1.3" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="w-5 h-5 shrink-0" aria-hidden="true">
      <path
        d="M5 6L8.5 11.5L12 4.5L15.5 11.5L19 6L17.5 18.5L12 20.5L6.5 18.5L5 6Z"
        fill="#140c1f"
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <polygon points="12,10 14.2,14.5 12,17.2 9.8,14.5" fill={fillCore} />
    </svg>
  );
}

function BossHudBar({
  boss,
  isHellWorld,
  crystalShieldLabel,
  shieldShatteredLabel,
}: {
  boss: NonNullable<HudSnapshot['boss']>;
  isHellWorld: boolean;
  crystalShieldLabel: string;
  shieldShatteredLabel: string;
}) {
  const hpRatio = boss.maxHp > 0 ? Math.max(0, Math.min(1, boss.hp / boss.maxHp)) : 0;
  const hpPctDisplay = Math.ceil(hpRatio * 100);
  const shieldRatio =
    boss.maxShieldHp > 0 ? Math.max(0, Math.min(1, boss.shieldHp / boss.maxShieldHp)) : 0;
  const regenRatio = Math.max(0, Math.min(1, boss.shieldRegenPct / 100));

  const [hpTrailRatio, setHpTrailRatio] = useState(hpRatio);
  const prevHpRatioRef = useRef(hpRatio);

  useEffect(() => {
    if (hpRatio > prevHpRatioRef.current) {
      prevHpRatioRef.current = hpRatio;
      setHpTrailRatio(hpRatio);
      return;
    }
    prevHpRatioRef.current = hpRatio;
    const timer = window.setTimeout(() => {
      setHpTrailRatio(hpRatio);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [hpRatio]);

  const crestVariant = getBossCrestVariant(boss.kind, isHellWorld);
  const phase2 = boss.phase === 2;

  const frameClass = isHellWorld
    ? phase2
      ? 'bg-[#14040a]/92 border-orange-400/80 shadow-[0_8px_28px_rgba(225,29,72,0.42)]'
      : 'bg-[#12050b]/90 border-rose-500/75 shadow-[0_6px_22px_rgba(190,18,60,0.34)]'
    : phase2
    ? 'bg-[#0c1022]/92 border-amber-400/80 shadow-[0_8px_26px_rgba(245,158,11,0.32)]'
    : 'bg-[#090e1e]/90 border-rose-500/65 shadow-[0_6px_22px_rgba(168,85,247,0.26)]';

  const hpFillClass = isHellWorld
    ? phase2
      ? 'bg-gradient-to-r from-amber-500 via-orange-600 to-rose-700'
      : 'bg-gradient-to-r from-orange-500 via-rose-600 to-purple-800'
    : phase2
    ? 'bg-gradient-to-r from-amber-400 via-rose-500 to-rose-600'
    : 'bg-gradient-to-r from-fuchsia-500 via-rose-500 to-rose-600';

  const trailFillClass = isHellWorld
    ? 'bg-amber-300/75'
    : phase2
    ? 'bg-amber-200/80'
    : 'bg-rose-200/75';

  return (
    <div
      className={`overflow-hidden absolute top-12 left-1/2 -translate-x-1/2 z-20 w-[88%] max-w-lg rounded-xl px-4 py-2.5 pointer-events-none border backdrop-blur-md transition-colors duration-300 ${frameClass}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
          isHellWorld ? 'via-orange-300/75' : phase2 ? 'via-amber-300/75' : 'via-rose-300/65'
        }`}
      />
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2 min-w-0">
          <BossCrest variant={crestVariant} phase2={phase2} isHell={isHellWorld} />
          <div className="min-w-0 flex items-baseline gap-1.5 truncate">
            <span
              className={`font-pixel text-[11px] tracking-wide truncate ${
                isHellWorld
                  ? phase2
                    ? 'text-orange-300'
                    : 'text-rose-200'
                  : phase2
                  ? 'text-amber-300'
                  : 'text-rose-200'
              }`}
            >
              {boss.name}
            </span>
            {boss.title && (
              <span className="hidden sm:inline text-[11px] text-slate-400 truncate">
                · {boss.title}
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {boss.staggered && (
            <span className="px-1.5 py-0.5 rounded-sm border border-amber-400/70 bg-amber-500/15 text-[9px] font-bold tracking-wider text-amber-200">
              STAGGERED
            </span>
          )}
          {boss.immune && (
            <span className="px-1.5 py-0.5 rounded-sm border border-sky-400/70 bg-sky-500/15 text-[9px] font-bold tracking-wider text-sky-200">
              IMMUNE
            </span>
          )}
          {phase2 && (
            <span
              className={`px-1.5 py-0.5 rounded-sm border text-[9px] font-bold tracking-wider ${
                isHellWorld
                  ? 'border-orange-400/75 bg-orange-500/20 text-orange-200'
                  : 'border-rose-400/75 bg-rose-500/20 text-rose-200'
              }`}
            >
              PHASE II
            </span>
          )}
          <span className="tabular-nums text-[11px] font-semibold text-slate-200 ml-0.5">
            {boss.hp}/{boss.maxHp}
            <span className="text-slate-400 ml-1 text-[10px]">({hpPctDisplay}%)</span>
          </span>
        </div>
      </div>

      {/* Main Boss Health Track with Delayed Damage Trail & Phase II 50% Notch */}
      <div className="relative h-2.5 w-full bg-[#050711] rounded-sm overflow-hidden border border-white/10">
        <div
          className={`absolute inset-0 origin-left transition-transform duration-300 ease-out ${trailFillClass}`}
          style={{ transform: `scaleX(${hpTrailRatio})` }}
        />
        <div
          className={`absolute inset-0 origin-left transition-transform duration-150 ease-out ${hpFillClass}`}
          style={{ transform: `scaleX(${hpRatio})` }}
        />
        {/* Phase II threshold notch at 50% + subtle quarter marks */}
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-1/4 w-px bg-black/45 pointer-events-none"
        />
        <span
          aria-hidden="true"
          className={`absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-[2px] pointer-events-none ${
            phase2 ? 'bg-amber-300/75' : 'bg-white/40'
          }`}
        />
        <span
          aria-hidden="true"
          className="absolute top-0 bottom-0 left-3/4 w-px bg-black/45 pointer-events-none"
        />
      </div>

      {/* Shield / Reform Sub-bar */}
      {boss.maxShieldHp > 0 && (
        <div className="mt-1.5">
          <div
            className={`flex items-center justify-between text-[10px] mb-0.5 ${
              boss.shieldHp > 0
                ? isHellWorld
                  ? 'text-orange-300'
                  : 'text-sky-300'
                : 'text-slate-400'
            }`}
          >
            <span className="font-semibold tracking-wide">
              {boss.shieldHp > 0
                ? crystalShieldLabel
                : boss.shieldRegenPct > 0
                ? `${shieldShatteredLabel} · ${boss.shieldRegenPct}%`
                : shieldShatteredLabel}
            </span>
            <span className="tabular-nums">
              {boss.shieldHp > 0
                ? `${boss.shieldHp}/${boss.maxShieldHp}`
                : `${boss.shieldRegenPct}%`}
            </span>
          </div>
          <div className="relative h-1.5 w-full bg-[#050711] rounded-sm overflow-hidden border border-white/10">
            {boss.shieldHp > 0 ? (
              <div
                className={`absolute inset-0 origin-left transition-transform duration-150 ease-out ${
                  isHellWorld
                    ? 'bg-gradient-to-r from-amber-400 via-orange-500 to-rose-500'
                    : 'bg-gradient-to-r from-cyan-300 via-sky-400 to-indigo-400'
                }`}
                style={{ transform: `scaleX(${shieldRatio})` }}
              />
            ) : (
              <div
                className={`absolute inset-0 origin-left transition-transform duration-150 ease-linear ${
                  isHellWorld ? 'bg-orange-500/45' : 'bg-sky-400/45'
                }`}
                style={{ transform: `scaleX(${regenRatio})` }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function ShadowOfAetherApp() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<ShadowOfAetherEngine | null>(null);

  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [showIntro, setShowIntro] = useState(true);
  const [showPhase2Intro, setShowPhase2Intro] = useState(false);
  const phase2IntroOriginRef = useRef<'portal' | 'settings'>('portal');
  const [muted, setMuted] = useState(false);
  const [showWorldsModal, setShowWorldsModal] = useState(false);
  const [showBestiaryModal, setShowBestiaryModal] = useState(false);
  const [showControlsModal, setShowControlsModal] = useState(false);
  const [language, setLanguage] = useState<LanguageCode>(() => loadSavedLanguage());
  const [showLanguagePicker, setShowLanguagePicker] = useState(false);
  const [languageSearch, setLanguageSearch] = useState('');
  const [showGachaModal, setShowGachaModal] = useState(false);
  const [showDiamondShopModal, setShowDiamondShopModal] = useState(false);
  const [showSwordsModal, setShowSwordsModal] = useState(false);
  const [showAccountModal, setShowAccountModal] = useState(false);
  const [showOwnerGiftsModal, setShowOwnerGiftsModal] = useState(false);
  const [showOwnerPanelModal, setShowOwnerPanelModal] = useState(false);
  const [showTouchControls, setShowTouchControls] = useState(false);
  const [isNativeFullscreen, setIsNativeFullscreen] = useState(false);
  const [menuIndex, setMenuIndex] = useState(0);
  const [pauseIndex, setPauseIndex] = useState(0);
  const [gameOverIndex, setGameOverIndex] = useState(0);
  const [levelClearIndex, setLevelClearIndex] = useState(0);
  const [victoryIndex, setVictoryIndex] = useState(0);
  const [hpHitFlash, setHpHitFlash] = useState(false);
  const [mpHitFlash, setMpHitFlash] = useState(false);
  const [hpTrailPct, setHpTrailPct] = useState(100);
  const [mpTrailPct, setMpTrailPct] = useState(100);
  const prevHpRef = useRef<number | null>(null);
  const prevMpRef = useRef<number | null>(null);
  const prevHpPctRef = useRef(100);
  const prevMpPctRef = useRef(100);

  // Account & Meta Progress (Diamonds, 64 Swords, Cleared Worlds, Relics, Bestiary, Owner Gifts)
  const [accountMode, setAccountMode] = useState<'prompt' | 'google' | 'guest'>('prompt');
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [diamonds, setDiamonds] = useState(0);
  const [ownedSwords, setOwnedSwords] = useState<string[]>([]);
  const [ownerGachaPulled, setOwnerGachaPulled] = useState<string[]>(() => {
    try {
      const raw = window.localStorage.getItem('soa_owner_gacha_pulled_v1');
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
    } catch {
      return [];
    }
  });
  const ownerGachaPulledRef = useRef<string[]>(ownerGachaPulled);
  const [equippedSwordId, setEquippedSwordId] = useState('');
  const [persistedLevelsCleared, setPersistedLevelsCleared] = useState<number[]>([]);
  const [persistedRelicsFound, setPersistedRelicsFound] = useState<number[]>([]);
  const [persistedPhase2Unlocked, setPersistedPhase2Unlocked] = useState(false);
  const [slainEnemies, setSlainEnemies] = useState<string[]>(() => loadGuestBestiary().slainEnemies);
  const [defeatedBosses, setDefeatedBosses] = useState<string[]>(() => loadGuestBestiary().defeatedBosses);
  const [menuPhase, setMenuPhase] = useState<1 | 2>(() => {
    try {
      return window.localStorage.getItem('soa_menu_phase') === '2' ? 2 : 1;
    } catch {
      return 1;
    }
  });
  const [worldModalPhase, setWorldModalPhase] = useState<1 | 2>(1);
  const [showHellPhaseModal, setShowHellPhaseModal] = useState(false);
  const [highScore, setHighScore] = useState(0);
  const [pendingGifts, setPendingGifts] = useState<OwnerGiftRecord[]>([]);
  const [busyGiftId, setBusyGiftId] = useState<string | null>(null);
  const [giftError, setGiftError] = useState<string | null>(null);
  const [giftCelebration, setGiftCelebration] = useState<{
    gift: OwnerGiftRecord;
    diamondsAdded: number;
    swordsAdded: SwordDef[];
  } | null>(null);
  const [diamondGainBadge, setDiamondGainBadge] = useState<{ amount: number; key: number } | null>(null);
  const [starterGiftBanner, setStarterGiftBanner] = useState<{ sword: SwordDef; key: number } | null>(null);
  const [secretRewardModal, setSecretRewardModal] = useState<number | null>(null);

  // Player Sanctuary, Achievements, Rank & Global Leaderboard State
  const [playerNumericId, setPlayerNumericId] = useState<number | undefined>(undefined);
  const [nickname, setNickname] = useState('Aether Knight');
  const [lifetimeDiamonds, setLifetimeDiamonds] = useState(0);
  const [highestRankId, setHighestRankId] = useState<PlayerRankId>('starter');
  const [grantedOwnerRank, setGrantedOwnerRank] = useState(false);
  const [demonVitalityUnlocked, setDemonVitalityUnlocked] = useState(false);
  const [ownedArmors, setOwnedArmors] = useState<string[]>(['aether_cloak']);
  const [equippedArmorId, setEquippedArmorId] = useState<string>('aether_cloak');
  const [sanctuaryRooms, setSanctuaryRooms] = useState<SanctuaryRoomLevels>({ ...DEFAULT_SANCTUARY_ROOMS });
  const [sanctuaryDecorations, setSanctuaryDecorations] = useState<string[]>([]);
  const [sanctuaryExtras, setSanctuaryExtras] = useState<SanctuaryLocalExtras>(() =>
    loadSanctuaryExtras('guest')
  );
  const [sanctuaryClockMs, setSanctuaryClockMs] = useState<number>(() => Date.now());
  const [unlockedAchievements, setUnlockedAchievements] = useState<string[]>([]);
  const [claimedAchievements, setClaimedAchievements] = useState<string[]>([]);
  const [equippedTitle, setEquippedTitle] = useState('');
  const [bestComboStreak, setBestComboStreak] = useState(0);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showTopLeftProfileMenu, setShowTopLeftProfileMenu] = useState(false);
  const [selectedRace, setSelectedRace] = useState<PlayerRaceId | null>(null);
  const [guestWorld7Unlocked, setGuestWorld7Unlocked] = useState<boolean>(
    () => loadGuestRaceState().world7Cleared
  );
  const [showRaceModal, setShowRaceModal] = useState(false);
  const [showSanctuaryModal, setShowSanctuaryModal] = useState(false);
  const [showAchievementsModal, setShowAchievementsModal] = useState(false);
  const [showGlobalRankModal, setShowGlobalRankModal] = useState(false);
  const [showOnlineArenaModal, setShowOnlineArenaModal] = useState(false);
  const [incomingArenaInvites, setIncomingArenaInvites] = useState<ArenaDuelRecord[]>([]);
  const [activeArenaDuelId, setActiveArenaDuelId] = useState<string | null>(null);
  const [activeArenaDuel, setActiveArenaDuel] = useState<ArenaDuelRecord | null>(null);
  const activeArenaDuelRef = useRef<ArenaDuelRecord | null>(null);
  activeArenaDuelRef.current = activeArenaDuel;
  const lastStartedDuelIdRef = useRef<string | null>(null);
  const refundedCancelledDuelIdsRef = useRef<Set<string>>(new Set());
  const [achievementBanner, setAchievementBanner] = useState<{
    achievement: AchievementDef;
    extraCount: number;
    key: number;
  } | null>(null);
  const [rankUpBanner, setRankUpBanner] = useState<{ rankId: PlayerRankId; key: number } | null>(null);

  const topLeftProfileMenuRef = useRef<HTMLDivElement | null>(null);
  const world7RacePromptedRef = useRef(false);

  // Latest-state ref so engine callbacks & async syncs never capture stale state
  const metaRef = useRef({
    accountMode,
    authUser,
    playerNumericId,
    diamonds,
    lifetimeDiamonds,
    ownedSwords,
    equippedSwordId,
    persistedLevelsCleared,
    persistedRelicsFound,
    persistedPhase2Unlocked,
    slainEnemies,
    defeatedBosses,
    highScore,
    nickname,
    highestRankId,
    grantedOwnerRank,
    demonVitalityUnlocked,
    ownedArmors,
    equippedArmorId,
    rankScore: 0,
    sanctuaryRooms,
    sanctuaryDecorations,
    unlockedAchievements,
    claimedAchievements,
    equippedTitle,
    bestComboStreak,
    selectedRace,
  });
  metaRef.current = {
    accountMode,
    authUser,
    playerNumericId,
    diamonds,
    lifetimeDiamonds,
    ownedSwords,
    equippedSwordId,
    persistedLevelsCleared,
    persistedRelicsFound,
    persistedPhase2Unlocked,
    slainEnemies,
    defeatedBosses,
    highScore,
    nickname,
    highestRankId,
    grantedOwnerRank,
    demonVitalityUnlocked,
    ownedArmors,
    equippedArmorId,
    rankScore: metaRef.current.rankScore,
    sanctuaryRooms,
    sanctuaryDecorations,
    unlockedAchievements,
    claimedAchievements,
    equippedTitle,
    bestComboStreak,
    selectedRace,
  };

  const progressLoadedRef = useRef(false);
  const skipRankToastOnHydrateRef = useRef(true);
  const cloudSaveSeqRef = useRef(0);
  const cloudRetryTimerRef = useRef<number | null>(null);
  const cloudRetryAttemptRef = useRef(0);
  const hydratedFromFallbackRef = useRef(false);

  const buildFullProgressSnapshot = useCallback(
    (
      user: User,
      overrides?: {
        diamonds?: number;
        lifetimeDiamonds?: number;
        ownedSwords?: string[];
        equippedSwordId?: string;
        levelsCleared?: number[];
        relicsFound?: number[];
        phase2Unlocked?: boolean;
        slainEnemies?: string[];
        defeatedBosses?: string[];
        highScore?: number;
        nickname?: string;
        highestRankId?: PlayerRankId;
        demonVitalityUnlocked?: boolean;
        ownedArmors?: string[];
        equippedArmorId?: string;
        rankScore?: number;
        sanctuaryRooms?: SanctuaryRoomLevels;
        sanctuaryDecorations?: string[];
        unlockedAchievements?: string[];
        claimedAchievements?: string[];
        equippedTitle?: string;
        bestComboStreak?: number;
        race?: PlayerRaceId | null;
      }
    ): UserProgressData => {
      const m = metaRef.current;
      if (overrides) {
        if (overrides.diamonds !== undefined) m.diamonds = overrides.diamonds;
        if (overrides.lifetimeDiamonds !== undefined) m.lifetimeDiamonds = overrides.lifetimeDiamonds;
        if (overrides.ownedSwords !== undefined) m.ownedSwords = overrides.ownedSwords;
        if (overrides.equippedSwordId !== undefined) m.equippedSwordId = overrides.equippedSwordId;
        if (overrides.levelsCleared !== undefined) m.persistedLevelsCleared = overrides.levelsCleared;
        if (overrides.relicsFound !== undefined) m.persistedRelicsFound = overrides.relicsFound;
        if (overrides.phase2Unlocked !== undefined) m.persistedPhase2Unlocked = overrides.phase2Unlocked;
        if (overrides.slainEnemies !== undefined) m.slainEnemies = overrides.slainEnemies;
        if (overrides.defeatedBosses !== undefined) m.defeatedBosses = overrides.defeatedBosses;
        if (overrides.highScore !== undefined) m.highScore = overrides.highScore;
        if (overrides.nickname !== undefined) m.nickname = overrides.nickname;
        if (overrides.highestRankId !== undefined) m.highestRankId = overrides.highestRankId;
        if (overrides.demonVitalityUnlocked !== undefined) m.demonVitalityUnlocked = overrides.demonVitalityUnlocked;
        if (overrides.ownedArmors !== undefined) m.ownedArmors = overrides.ownedArmors;
        if (overrides.equippedArmorId !== undefined) m.equippedArmorId = overrides.equippedArmorId;
        if (overrides.rankScore !== undefined) m.rankScore = overrides.rankScore;
        if (overrides.sanctuaryRooms !== undefined) m.sanctuaryRooms = overrides.sanctuaryRooms;
        if (overrides.sanctuaryDecorations !== undefined) m.sanctuaryDecorations = overrides.sanctuaryDecorations;
        if (overrides.unlockedAchievements !== undefined) m.unlockedAchievements = overrides.unlockedAchievements;
        if (overrides.claimedAchievements !== undefined) m.claimedAchievements = overrides.claimedAchievements;
        if (overrides.equippedTitle !== undefined) m.equippedTitle = overrides.equippedTitle;
        if (overrides.bestComboStreak !== undefined) m.bestComboStreak = overrides.bestComboStreak;
        if (overrides.race !== undefined) m.selectedRace = overrides.race;
      }

      const fallbackName = user.displayName || 'Aether Knight';
      const fallbackEmail = user.email || '';
      return sanitizeProgress(
        {
          uid: user.uid,
          playerNumericId: m.playerNumericId,
          displayName: fallbackName,
          nickname: m.nickname,
          email: fallbackEmail,
          diamonds: m.diamonds,
          lifetimeDiamonds: m.lifetimeDiamonds,
          ownedSwords: m.ownedSwords,
          equippedSwordId: m.equippedSwordId,
          levelsCleared: m.persistedLevelsCleared,
          relicsFound: m.persistedRelicsFound,
          phase2Unlocked: m.persistedPhase2Unlocked,
          slainEnemies: m.slainEnemies,
          defeatedBosses: m.defeatedBosses,
          highScore: m.highScore,
          highestRankId: m.highestRankId,
          grantedOwnerRank: m.grantedOwnerRank,
          demonVitalityUnlocked: m.demonVitalityUnlocked,
          ownedArmors: m.ownedArmors,
          equippedArmorId: m.equippedArmorId,
          rankScore: m.rankScore,
          sanctuaryRooms: m.sanctuaryRooms,
          sanctuaryDecorations: m.sanctuaryDecorations,
          unlockedAchievements: m.unlockedAchievements,
          claimedAchievements: m.claimedAchievements,
          equippedTitle: m.equippedTitle,
          bestComboStreak: m.bestComboStreak,
          race: m.selectedRace ?? undefined,
        },
        user.uid,
        fallbackName,
        fallbackEmail
      );
    },
    []
  );

  const scheduleCloudRetry = useCallback((uid: string) => {
    if (cloudRetryTimerRef.current !== null) return;
    const delayMs = Math.min(15000, 2500 * Math.pow(2, Math.min(3, cloudRetryAttemptRef.current)));
    cloudRetryTimerRef.current = window.setTimeout(() => {
      cloudRetryTimerRef.current = null;
      const m = metaRef.current;
      if (m.accountMode !== 'google' || !m.authUser || m.authUser.uid !== uid || !progressLoadedRef.current) {
        return;
      }
      const dirty = loadAccountCloudDirty(uid);
      if (!dirty) {
        cloudRetryAttemptRef.current = 0;
        return;
      }
      const cached =
        loadAccountCloudCache(uid, m.authUser.displayName || 'Aether Knight', m.authUser.email || '') ??
        buildFullProgressSnapshot(m.authUser);
      void saveUserProgress(m.authUser, cached)
        .then(() => {
          clearAccountCloudDirty(uid, dirty.seq);
          cloudRetryAttemptRef.current = 0;
        })
        .catch(() => {
          cloudRetryAttemptRef.current += 1;
          scheduleCloudRetry(uid);
        });
    }, delayMs);
  }, [buildFullProgressSnapshot]);

  const persistProgress = useCallback(
    (overrides?: {
      diamonds?: number;
      lifetimeDiamonds?: number;
      ownedSwords?: string[];
      equippedSwordId?: string;
      levelsCleared?: number[];
      relicsFound?: number[];
      phase2Unlocked?: boolean;
      slainEnemies?: string[];
      defeatedBosses?: string[];
      highScore?: number;
      nickname?: string;
      highestRankId?: PlayerRankId;
      demonVitalityUnlocked?: boolean;
      ownedArmors?: string[];
      equippedArmorId?: string;
      rankScore?: number;
      sanctuaryRooms?: SanctuaryRoomLevels;
      sanctuaryDecorations?: string[];
      unlockedAchievements?: string[];
      claimedAchievements?: string[];
      equippedTitle?: string;
      bestComboStreak?: number;
      race?: PlayerRaceId | null;
    }) => {
      const m = metaRef.current;
      if (m.accountMode !== 'google' || !m.authUser || !progressLoadedRef.current) return;
      const user = m.authUser;
      const snapshot = buildFullProgressSnapshot(user, overrides);
      const seq = ++cloudSaveSeqRef.current;
      saveAccountCloudCache(user.uid, snapshot, seq);

      void saveUserProgress(user, snapshot)
        .then(() => {
          clearAccountCloudDirty(user.uid, seq);
          if (cloudSaveSeqRef.current === seq) {
            cloudRetryAttemptRef.current = 0;
            if (cloudRetryTimerRef.current !== null) {
              window.clearTimeout(cloudRetryTimerRef.current);
              cloudRetryTimerRef.current = null;
            }
          }
        })
        .catch((err) => {
          console.error('Progress save error:', err);
          cloudRetryAttemptRef.current += 1;
          scheduleCloudRetry(user.uid);
        });
    },
    [buildFullProgressSnapshot, scheduleCloudRetry]
  );

  // Initialize Canvas Engine once
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new ShadowOfAetherEngine(canvas, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;

    engine.setRewardCallbacks(
      (amount) => {
        if (
          metaRef.current.accountMode === 'google' &&
          isOwnerAccount(metaRef.current.authUser)
        ) {
          return;
        }
        const nextDiamonds = metaRef.current.diamonds + amount;
        const nextLifetime = Math.max(metaRef.current.lifetimeDiamonds, nextDiamonds, metaRef.current.lifetimeDiamonds + amount);
        metaRef.current.diamonds = nextDiamonds;
        metaRef.current.lifetimeDiamonds = nextLifetime;
        setDiamonds(nextDiamonds);
        setLifetimeDiamonds(nextLifetime);
        setDiamondGainBadge({ amount, key: Date.now() + Math.random() });
        persistProgress({ diamonds: nextDiamonds, lifetimeDiamonds: nextLifetime });
      },
      (bonus) => {
        const ownerAcc =
          metaRef.current.accountMode === 'google' &&
          isOwnerAccount(metaRef.current.authUser);
        if (!ownerAcc) {
          const nextDiamonds = metaRef.current.diamonds + bonus;
          const nextLifetime = Math.max(metaRef.current.lifetimeDiamonds, nextDiamonds, metaRef.current.lifetimeDiamonds + bonus);
          metaRef.current.diamonds = nextDiamonds;
          metaRef.current.lifetimeDiamonds = nextLifetime;
          setDiamonds(nextDiamonds);
          setLifetimeDiamonds(nextLifetime);
          persistProgress({ diamonds: nextDiamonds, lifetimeDiamonds: nextLifetime });
        }
        setSecretRewardModal(bonus);
      }
    );

    engine.setOwnerMode(
      metaRef.current.accountMode === 'google' &&
        isOwnerAccount(metaRef.current.authUser)
    );
    engine.setOnHellPortalEntered(() => {
      audio.unlock();
      metaRef.current.persistedPhase2Unlocked = true;
      setPersistedPhase2Unlocked(true);
      setMenuPhase(2);
      setWorldModalPhase(2);
      try {
        window.localStorage.setItem('soa_menu_phase', '2');
      } catch {
        // ignore
      }
      persistProgress({ phase2Unlocked: true });
      setShowHellPhaseModal(false);
      phase2IntroOriginRef.current = 'portal';
      setShowPhase2Intro(true);
    });
    engine.setBestiaryCallbacks(
      (enemyKind) => {
        if (!metaRef.current.slainEnemies.includes(enemyKind)) {
          const next = [...metaRef.current.slainEnemies, enemyKind];
          metaRef.current.slainEnemies = next;
          setSlainEnemies(next);
          if (metaRef.current.accountMode === 'google') {
            persistProgress({ slainEnemies: next });
          } else {
            saveGuestBestiary(next, metaRef.current.defeatedBosses);
          }
        }
      },
      (bossKind) => {
        if (!metaRef.current.defeatedBosses.includes(bossKind)) {
          const next = [...metaRef.current.defeatedBosses, bossKind];
          metaRef.current.defeatedBosses = next;
          setDefeatedBosses(next);
          if (metaRef.current.accountMode === 'google') {
            persistProgress({ defeatedBosses: next });
          } else {
            saveGuestBestiary(metaRef.current.slainEnemies, next);
          }
        }
      }
    );
    engine.setArenaCallbacks(
      (duelId, isChallenger, fighterState) => {
        void publishArenaFighterState(duelId, isChallenger, fighterState);
      },
      (duelId, hit) => {
        const duel = activeArenaDuelRef.current;
        const myUid = metaRef.current.authUser?.uid;
        if (!duel || !myUid) return;
        const rivalUid = duel.challengerUid === myUid ? duel.opponentUid : duel.challengerUid;
        void sendArenaHitEvent(duelId, myUid, rivalUid, hit);
      },
      (result) => {
        void finishArenaDuel(
          result.duelId,
          result.winnerUid,
          result.loserUid,
          result.endReason,
          result.challengerState,
          result.opponentState
        ).finally(() => {
          setShowOnlineArenaModal(true);
        });
      }
    );
    engine.startLoop();
    audio.stopMusic();

    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [persistProgress]);

  // Keep title music silent during cinematic intros, then launch title theme seamlessly in Main Menu
  useEffect(() => {
    if (showIntro || showPhase2Intro) {
      if (showIntro) audio.stopMusic();
    } else {
      setMuted(audio.isMuted());
      audio.playMusic('title');
    }
  }, [showIntro, showPhase2Intro]);

  // Track native browser fullscreen state and exit when returning to Title Menu
  useEffect(() => {
    const onFsChange = () => {
      setIsNativeFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (hud?.gameState === 'TITLE_MENU' && document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
  }, [hud?.gameState]);

  // Subscribe to Firebase Auth State
  useEffect(() => {
    let activeUserUid: string | null = null;
    let hydrateRetryTimer: number | null = null;

    const applyHydratedState = (
      user: User,
      resolvedProgress: UserProgressData,
      ownerAcc: boolean,
      giftedSword: SwordDef | null
    ) => {
      const loadedNick = sanitizeNickname(
        resolvedProgress.nickname || '',
        user.displayName || 'Aether Knight'
      );
      const loadedLifetime = Math.max(resolvedProgress.lifetimeDiamonds ?? 0, resolvedProgress.diamonds);
      const loadedGrantedOwner = Boolean(resolvedProgress.grantedOwnerRank);
      const loadedDemonVitality = ownerAcc || Boolean(resolvedProgress.demonVitalityUnlocked);
      const loadedRank: PlayerRankId =
        ownerAcc || loadedGrantedOwner ? 'owner' : (resolvedProgress.highestRankId ?? 'starter');
      const loadedRooms = sanitizeSanctuaryRooms(resolvedProgress.sanctuaryRooms);
      const loadedDecorations = resolvedProgress.sanctuaryDecorations ?? [];
      const loadedArmors =
        Array.isArray(resolvedProgress.ownedArmors) && resolvedProgress.ownedArmors.length > 0
          ? resolvedProgress.ownedArmors
          : ['aether_cloak'];
      const loadedEqArmor = resolvedProgress.equippedArmorId || 'aether_cloak';
      const loadedUnlockedAch = resolvedProgress.unlockedAchievements ?? [];
      const loadedClaimedAch = resolvedProgress.claimedAchievements ?? [];
      const loadedTitle = resolvedProgress.equippedTitle ?? '';
      const loadedBestCombo = resolvedProgress.bestComboStreak ?? 0;
      const loadedRace: PlayerRaceId | null = isValidPlayerRace(resolvedProgress.race)
        ? resolvedProgress.race
        : null;
      const loadedSlain = resolvedProgress.slainEnemies ?? [];
      const loadedBosses = resolvedProgress.defeatedBosses ?? [];

      metaRef.current.playerNumericId = resolvedProgress.playerNumericId;
      metaRef.current.nickname = loadedNick;
      metaRef.current.diamonds = resolvedProgress.diamonds;
      metaRef.current.lifetimeDiamonds = loadedLifetime;
      metaRef.current.ownedSwords = [...resolvedProgress.ownedSwords];
      metaRef.current.equippedSwordId = resolvedProgress.equippedSwordId;
      metaRef.current.persistedLevelsCleared = [...resolvedProgress.levelsCleared];
      metaRef.current.persistedRelicsFound = [...resolvedProgress.relicsFound];
      metaRef.current.persistedPhase2Unlocked = Boolean(resolvedProgress.phase2Unlocked);
      metaRef.current.slainEnemies = loadedSlain;
      metaRef.current.defeatedBosses = loadedBosses;
      metaRef.current.highScore = resolvedProgress.highScore;
      metaRef.current.highestRankId = loadedRank;
      metaRef.current.grantedOwnerRank = loadedGrantedOwner;
      metaRef.current.demonVitalityUnlocked = loadedDemonVitality;
      metaRef.current.ownedArmors = loadedArmors;
      metaRef.current.equippedArmorId = loadedEqArmor;
      metaRef.current.rankScore = resolvedProgress.rankScore ?? 0;
      metaRef.current.sanctuaryRooms = loadedRooms;
      metaRef.current.sanctuaryDecorations = loadedDecorations;
      metaRef.current.unlockedAchievements = loadedUnlockedAch;
      metaRef.current.claimedAchievements = loadedClaimedAch;
      metaRef.current.equippedTitle = loadedTitle;
      metaRef.current.bestComboStreak = loadedBestCombo;
      metaRef.current.selectedRace = loadedRace;

      progressLoadedRef.current = true;

      setPlayerNumericId(resolvedProgress.playerNumericId);
      setNickname(loadedNick);
      setLifetimeDiamonds(loadedLifetime);
      setHighestRankId(loadedRank);
      setGrantedOwnerRank(loadedGrantedOwner);
      setDemonVitalityUnlocked(loadedDemonVitality);
      setOwnedArmors(loadedArmors);
      setEquippedArmorId(loadedEqArmor);
      setSanctuaryRooms(loadedRooms);
      setSanctuaryDecorations(loadedDecorations);
      setSanctuaryExtras(loadSanctuaryExtras(user.uid));
      setUnlockedAchievements(loadedUnlockedAch);
      setClaimedAchievements(loadedClaimedAch);
      setEquippedTitle(loadedTitle);
      setBestComboStreak(loadedBestCombo);
      setSelectedRace(loadedRace);
      world7RacePromptedRef.current = false;

      setDiamonds(resolvedProgress.diamonds);
      setOwnedSwords([...resolvedProgress.ownedSwords]);
      setEquippedSwordId(resolvedProgress.equippedSwordId);
      setPersistedLevelsCleared([...resolvedProgress.levelsCleared]);
      setPersistedRelicsFound([...resolvedProgress.relicsFound]);
      setPersistedPhase2Unlocked(Boolean(resolvedProgress.phase2Unlocked));
      setSlainEnemies(loadedSlain);
      setDefeatedBosses(loadedBosses);
      setHighScore(resolvedProgress.highScore);
      engineRef.current?.setEquippedSword(resolvedProgress.equippedSwordId);
      engineRef.current?.setRace(loadedRace);

      if (ownerAcc) {
        const allWorldIds = LEVELS.map((l) => l.id);
        engineRef.current?.syncMetaProgress(allWorldIds, allWorldIds);
      } else {
        engineRef.current?.syncMetaProgress(
          resolvedProgress.levelsCleared,
          resolvedProgress.relicsFound
        );
      }

      if (giftedSword) {
        setStarterGiftBanner({ sword: giftedSword, key: Date.now() });
      }
    };

    const hydrateUserProgress = async (user: User) => {
      const ownerAcc = isOwnerAccount(user);
      const fallbackName = user.displayName || 'Aether Knight';
      const fallbackEmail = user.email || '';
      if (hydrateRetryTimer !== null) {
        window.clearTimeout(hydrateRetryTimer);
        hydrateRetryTimer = null;
      }

      try {
        const { progress: rawServerProgress } = await loadOrInitUserProgress(user);
        if (activeUserUid !== user.uid) return;

        let needsSyncToCloud = false;
        if (!ownerAcc && user.emailVerified && typeof rawServerProgress.playerNumericId !== 'number') {
          const fallbackAllocatedId = await allocateSequentialPlayerId(user);
          if (activeUserUid !== user.uid) return;
          if (typeof fallbackAllocatedId === 'number') {
            rawServerProgress.playerNumericId = fallbackAllocatedId;
            needsSyncToCloud = true;
          }
        }

        const dirtyMarker = loadAccountCloudDirty(user.uid);
        const localBackup = loadAccountCloudCache(user.uid, fallbackName, fallbackEmail);
        const shouldReconcileLocal = Boolean((dirtyMarker || hydratedFromFallbackRef.current) && localBackup);
        if (shouldReconcileLocal) {
          needsSyncToCloud = true;
        }

        const progress =
          shouldReconcileLocal && localBackup
            ? mergeUserProgressData(rawServerProgress, localBackup, user.uid, fallbackName, fallbackEmail, {
                preferIncomingDiamonds: true,
                preferIncomingEquippedSword: true,
                preferIncomingIdentity: false,
                preserveExistingSwords: true,
              })
            : rawServerProgress;

        let nextOwned = [...progress.ownedSwords];
        let nextEquipped = progress.equippedSwordId;
        let giftedSword: SwordDef | null = null;

        if (ownerAcc) {
          if (!nextEquipped) {
            nextEquipped = 'absolution_blade';
          }
        } else {
          // Gift 1 Common sword if player doesn't own any Common sword yet or has empty armory
          const hasCommon = nextOwned.some((id) => getSwordById(id)?.rarity === 'common');
          if (nextOwned.length === 0 || !hasCommon) {
            const starter = getSwordById(STARTER_COMMON_SWORD_ID) ?? getRandomCommonSword();
            if (!nextOwned.includes(starter.id)) {
              nextOwned = [...nextOwned, starter.id];
            }
            if (!nextEquipped) {
              nextEquipped = starter.id;
            }
            giftedSword = starter;
            needsSyncToCloud = true;
          }
        }

        skipRankToastOnHydrateRef.current = true;
        let pendingNick: string | null = null;
        try {
          const rawPending = window.localStorage.getItem(`soa_nick_pending_${user.uid}`);
          if (rawPending && rawPending.trim()) {
            pendingNick = sanitizeNickname(rawPending, fallbackName);
          }
        } catch {
          pendingNick = null;
        }
        let loadedNick = sanitizeNickname(progress.nickname || '', fallbackName);
        if (pendingNick && pendingNick.toLowerCase() !== loadedNick.toLowerCase()) {
          try {
            loadedNick = await saveUserNickname(user, pendingNick, {
              ...progress,
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              nickname: pendingNick,
            });
            try {
              window.localStorage.removeItem(`soa_nick_pending_${user.uid}`);
            } catch {
              // ignore
            }
          } catch (err) {
            if (isNicknameTakenError(err)) {
              try {
                window.localStorage.removeItem(`soa_nick_pending_${user.uid}`);
              } catch {
                // ignore
              }
            } else {
              console.error('Pending nickname sync error:', err);
            }
          }
          if (activeUserUid !== user.uid) return;
        } else if (pendingNick) {
          try {
            window.localStorage.removeItem(`soa_nick_pending_${user.uid}`);
          } catch {
            // ignore
          }
        }

        let loadedRace: PlayerRaceId | null = isValidPlayerRace(progress.race) ? progress.race : null;
        const pendingRace = loadPendingRaceMarker(user.uid);
        if (
          pendingRace &&
          (loadedRace === null || (pendingRace.fromRace ?? null) === loadedRace) &&
          pendingRace.race !== loadedRace
        ) {
          try {
            const recoveredDiamonds = ownerAcc
              ? progress.diamonds
              : Math.min(progress.diamonds, Math.max(0, pendingRace.diamonds));
            loadedRace = await saveUserRace(user, pendingRace.race, recoveredDiamonds, {
              ...progress,
              nickname: loadedNick,
              diamonds: recoveredDiamonds,
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              race: pendingRace.race,
            });
            progress.diamonds = recoveredDiamonds;
            progress.race = loadedRace;
            clearPendingRaceMarker(user.uid);
          } catch (err) {
            console.error('Pending race sync error:', err);
            loadedRace = pendingRace.race;
          }
          if (activeUserUid !== user.uid) return;
        } else if (pendingRace) {
          clearPendingRaceMarker(user.uid);
        }

        if (!loadedRace) {
          const accountCachedRace = loadAccountIdentityCache(user.uid)?.race ?? null;
          if (accountCachedRace) {
            loadedRace = accountCachedRace;
            void saveUserRace(user, accountCachedRace, progress.diamonds, {
              ...progress,
              nickname: loadedNick,
              ownedSwords: nextOwned,
              equippedSwordId: nextEquipped,
              race: accountCachedRace,
            }).catch(() => undefined);
          }
        }

        saveAccountIdentityCache(user.uid, {
          nickname: loadedNick,
          race: loadedRace,
        });

        const finalProgress = sanitizeProgress(
          {
            ...progress,
            nickname: loadedNick,
            ownedSwords: nextOwned,
            equippedSwordId: nextEquipped,
            race: loadedRace ?? undefined,
          },
          user.uid,
          fallbackName,
          fallbackEmail
        );

        hydratedFromFallbackRef.current = false;
        applyHydratedState(user, finalProgress, ownerAcc, giftedSword);

        if (needsSyncToCloud) {
          const seq = ++cloudSaveSeqRef.current;
          saveAccountCloudCache(user.uid, finalProgress, seq);
          void saveUserProgress(user, finalProgress)
            .then(() => {
              clearAccountCloudDirty(user.uid, seq);
            })
            .catch((err) => {
              console.error('Cloud reconciliation save error:', err);
              scheduleCloudRetry(user.uid);
            });
        } else {
          saveAccountCloudCache(user.uid, finalProgress);
        }
      } catch (err) {
        console.error('Failed to load user progress:', err);
        if (activeUserUid !== user.uid) return;
        const localBackup = loadAccountCloudCache(user.uid, fallbackName, fallbackEmail);
        if (localBackup) {
          hydratedFromFallbackRef.current = true;
          skipRankToastOnHydrateRef.current = true;
          applyHydratedState(user, localBackup, ownerAcc, null);
        }
        hydrateRetryTimer = window.setTimeout(() => {
          hydrateRetryTimer = null;
          if (activeUserUid === user.uid && (!progressLoadedRef.current || hydratedFromFallbackRef.current)) {
            void hydrateUserProgress(user);
          }
        }, 4000);
      }
    };

    const unsub = subscribeAuth((user) => {
      if (hydrateRetryTimer !== null) {
        window.clearTimeout(hydrateRetryTimer);
        hydrateRetryTimer = null;
      }
      if (cloudRetryTimerRef.current !== null) {
        window.clearTimeout(cloudRetryTimerRef.current);
        cloudRetryTimerRef.current = null;
      }

      if (user) {
        activeUserUid = user.uid;
        progressLoadedRef.current = false;
        hydratedFromFallbackRef.current = false;
        cloudRetryAttemptRef.current = 0;
        skipRankToastOnHydrateRef.current = true;
        const ownerAcc = isOwnerAccount(user);
        const cachedIdentity = loadAccountIdentityCache(user.uid);
        if (cachedIdentity?.nickname) {
          metaRef.current.nickname = cachedIdentity.nickname;
          setNickname(cachedIdentity.nickname);
        }
        if (cachedIdentity?.race) {
          metaRef.current.selectedRace = cachedIdentity.race;
          setSelectedRace(cachedIdentity.race);
          engineRef.current?.setRace(cachedIdentity.race);
        }
        setAuthUser(user);
        setAccountMode('google');
        setShowAccountModal(false);
        engineRef.current?.setOwnerMode(ownerAcc);
        void hydrateUserProgress(user);
      } else {
        activeUserUid = null;
        progressLoadedRef.current = false;
        hydratedFromFallbackRef.current = false;
        cloudRetryAttemptRef.current = 0;
        skipRankToastOnHydrateRef.current = true;
        setAuthUser(null);
        setPendingGifts([]);
        setShowOwnerPanelModal(false);
        setShowProfileModal(false);
        setShowTopLeftProfileMenu(false);
        setShowRaceModal(false);
        if (metaRef.current.accountMode === 'google') {
          setAccountMode('prompt');
          metaRef.current.playerNumericId = undefined;
          metaRef.current.nickname = 'Aether Knight';
          metaRef.current.diamonds = 0;
          metaRef.current.lifetimeDiamonds = 0;
          metaRef.current.ownedSwords = [];
          metaRef.current.equippedSwordId = '';
          metaRef.current.persistedLevelsCleared = [];
          metaRef.current.persistedRelicsFound = [];
          metaRef.current.persistedPhase2Unlocked = false;
          metaRef.current.highScore = 0;
          metaRef.current.highestRankId = 'starter';
          metaRef.current.grantedOwnerRank = false;
          metaRef.current.demonVitalityUnlocked = false;
          metaRef.current.ownedArmors = ['aether_cloak'];
          metaRef.current.equippedArmorId = 'aether_cloak';
          metaRef.current.rankScore = 0;
          metaRef.current.sanctuaryRooms = { ...DEFAULT_SANCTUARY_ROOMS };
          metaRef.current.sanctuaryDecorations = [];
          metaRef.current.unlockedAchievements = [];
          metaRef.current.claimedAchievements = [];
          metaRef.current.equippedTitle = '';
          metaRef.current.bestComboStreak = 0;
          metaRef.current.selectedRace = null;
          setPlayerNumericId(undefined);
          setDiamonds(0);
          setLifetimeDiamonds(0);
          setNickname('Aether Knight');
          setHighestRankId('starter');
          setGrantedOwnerRank(false);
          setDemonVitalityUnlocked(false);
          setOwnedArmors(['aether_cloak']);
          setEquippedArmorId('aether_cloak');
          setSanctuaryRooms({ ...DEFAULT_SANCTUARY_ROOMS });
          setSanctuaryDecorations([]);
          setSanctuaryExtras(loadSanctuaryExtras('guest'));
          setUnlockedAchievements([]);
          setClaimedAchievements([]);
          setEquippedTitle('');
          setBestComboStreak(0);
          setSelectedRace(null);
          world7RacePromptedRef.current = false;
          setOwnedSwords([]);
          setEquippedSwordId('');
          setPersistedLevelsCleared([]);
          setPersistedRelicsFound([]);
          setPersistedPhase2Unlocked(false);
          const guestBestiary = loadGuestBestiary();
          metaRef.current.slainEnemies = guestBestiary.slainEnemies;
          metaRef.current.defeatedBosses = guestBestiary.defeatedBosses;
          setSlainEnemies(guestBestiary.slainEnemies);
          setDefeatedBosses(guestBestiary.defeatedBosses);
          setMenuPhase(1);
          setWorldModalPhase(1);
          setShowHellPhaseModal(false);
          setHighScore(0);
          engineRef.current?.setOwnerMode(false);
          engineRef.current?.setRace(null);
          engineRef.current?.setEquippedSword('');
          engineRef.current?.syncMetaProgress([], []);
        }
      }
    });

    const flushOrRehydrate = () => {
      const m = metaRef.current;
      const currentUser = m.authUser;
      if (!currentUser || m.accountMode !== 'google') return;
      if (!progressLoadedRef.current || hydratedFromFallbackRef.current) {
        void hydrateUserProgress(currentUser);
        return;
      }
      const dirty = loadAccountCloudDirty(currentUser.uid);
      if (dirty) {
        const cached =
          loadAccountCloudCache(
            currentUser.uid,
            currentUser.displayName || 'Aether Knight',
            currentUser.email || ''
          ) ?? buildFullProgressSnapshot(currentUser);
        void saveUserProgress(currentUser, cached)
          .then(() => {
            clearAccountCloudDirty(currentUser.uid, dirty.seq);
            cloudRetryAttemptRef.current = 0;
          })
          .catch(() => {
            scheduleCloudRetry(currentUser.uid);
          });
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        const m = metaRef.current;
        if (m.accountMode === 'google' && m.authUser && progressLoadedRef.current) {
          const dirty = loadAccountCloudDirty(m.authUser.uid);
          if (dirty) {
            flushOrRehydrate();
          }
        }
      }
    };

    window.addEventListener('online', flushOrRehydrate);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      if (hydrateRetryTimer !== null) {
        window.clearTimeout(hydrateRetryTimer);
      }
      if (cloudRetryTimerRef.current !== null) {
        window.clearTimeout(cloudRetryTimerRef.current);
        cloudRetryTimerRef.current = null;
      }
      window.removeEventListener('online', flushOrRehydrate);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      unsub();
    };
  }, [buildFullProgressSnapshot, scheduleCloudRetry]);

  // Live subscription to pending Owner Gifts for signed-in Google accounts
  useEffect(() => {
    if (accountMode !== 'google' || !authUser || !authUser.emailVerified) {
      setPendingGifts([]);
      return;
    }
    const unsub = subscribeUserPendingGifts(authUser.uid, (gifts) => {
      setPendingGifts(gifts);
    });
    return () => unsub();
  }, [accountMode, authUser]);

  const syncArenaInventory = useCallback(
    (nextOwned: string[], nextEquipped: string) => {
      metaRef.current.ownedSwords = nextOwned;
      setOwnedSwords(nextOwned);
      if (nextEquipped || nextOwned.length === 0) {
        metaRef.current.equippedSwordId = nextEquipped;
        setEquippedSwordId(nextEquipped);
        engineRef.current?.setEquippedSword(nextEquipped);
      }
      const m = metaRef.current;
      if (m.accountMode === 'google' && m.authUser && progressLoadedRef.current) {
        const snapshot = buildFullProgressSnapshot(m.authUser, {
          ownedSwords: nextOwned,
          ...(nextEquipped || nextOwned.length === 0 ? { equippedSwordId: nextEquipped } : {}),
        });
        saveAccountCloudCache(m.authUser.uid, snapshot);
      }
    },
    [buildFullProgressSnapshot]
  );

  // Live Arena Invites, Active Duels & Cancelled Stake Auto-Refund Subscriptions
  useEffect(() => {
    if (accountMode !== 'google' || !authUser || !authUser.emailVerified) {
      setIncomingArenaInvites([]);
      setActiveArenaDuelId(null);
      setActiveArenaDuel(null);
      lastStartedDuelIdRef.current = null;
      return;
    }

    const unsubInvites = subscribeIncomingArenaInvites(authUser.uid, (invites) => {
      setIncomingArenaInvites(invites);
    });

    const unsubMyDuels = subscribeMyActiveArenaDuels(authUser.uid, (duels) => {
      // Auto-refund any cancelled duel where this player had escrowed a stake sword
      for (const d of duels) {
        if (d.status !== 'cancelled') continue;
        const isChallenger = d.challengerUid === authUser.uid;
        const needsRefund = isChallenger
          ? d.challengerEscrowed && !d.challengerRefunded
          : d.opponentEscrowed && !d.opponentRefunded;
        if (needsRefund && !refundedCancelledDuelIdsRef.current.has(d.duelId)) {
          refundedCancelledDuelIdsRef.current.add(d.duelId);
          void refundCancelledArenaStake(authUser, d.duelId).then((res) => {
            if (!isOwnerAccount(authUser) && res.ownedSwords) {
              syncArenaInventory(res.ownedSwords, res.equippedSwordId ?? '');
            }
          });
        }
      }

      setActiveArenaDuelId((prevId) => {
        if (prevId && duels.some((d) => d.duelId === prevId)) return prevId;
        const priority =
          duels.find((d) => d.status === 'active') ??
          duels.find((d) => d.status === 'lobby') ??
          duels.find(
            (d) =>
              d.status === 'finished' &&
              d.winnerUid === authUser.uid &&
              d.stakesClaimedByUid === ''
          );
        return priority ? priority.duelId : prevId;
      });
    });

    return () => {
      unsubInvites();
      unsubMyDuels();
    };
  }, [accountMode, authUser, syncArenaInventory]);

  // Real-time Arena Duel Lobby & Live Match State Sync
  useEffect(() => {
    if (!activeArenaDuelId || accountMode !== 'google' || !authUser) {
      setActiveArenaDuel(null);
      return;
    }

    const unsub = subscribeArenaDuel(activeArenaDuelId, (duel) => {
      setActiveArenaDuel(duel);
      if (!duel) return;

      const isChallenger = duel.challengerUid === authUser.uid;
      if (duel.status === 'active') {
        const rivalState = isChallenger ? duel.opponentState : duel.challengerState;
        engineRef.current?.applyRemoteArenaState(rivalState);

        if (lastStartedDuelIdRef.current !== duel.duelId) {
          lastStartedDuelIdRef.current = duel.duelId;
          setShowOnlineArenaModal(false);
          setShowRaceModal(false);
          setShowSwordsModal(false);
          setShowGachaModal(false);
          setShowWorldsModal(false);
          engineRef.current?.startArenaDuel({
            duelId: duel.duelId,
            arenaId: duel.agreedArenaId || duel.challengerArenaChoice,
            startedAtMs: duel.startedAtMs || Date.now(),
            localRole: isChallenger ? 'challenger' : 'opponent',
            localUid: authUser.uid,
            localNickname: isChallenger ? duel.challengerNickname : duel.opponentNickname,
            localRankId: hasOwnerRank
              ? 'owner'
              : isChallenger
              ? duel.challengerRankId
              : duel.opponentRankId,
            localRace: isChallenger ? duel.challengerRace : duel.opponentRace,
            localSwordId: isChallenger ? duel.challengerSwordId : duel.opponentSwordId,
            rivalUid: isChallenger ? duel.opponentUid : duel.challengerUid,
            rivalNickname: isChallenger ? duel.opponentNickname : duel.challengerNickname,
            rivalRankId: isChallenger ? duel.opponentRankId : duel.challengerRankId,
            rivalRace: isChallenger ? duel.opponentRace : duel.challengerRace,
            rivalSwordId: isChallenger ? duel.opponentSwordId : duel.challengerSwordId,
            challengerStakeSwordId: duel.challengerStakeSwordId,
            opponentStakeSwordId: duel.opponentStakeSwordId,
          });
        }
      } else if (duel.status === 'finished') {
        if (lastStartedDuelIdRef.current === duel.duelId) {
          lastStartedDuelIdRef.current = null;
          engineRef.current?.exitArenaToMenu();
          setShowOnlineArenaModal(true);
        }
      } else if (duel.status === 'cancelled' || duel.status === 'declined') {
        if (lastStartedDuelIdRef.current === duel.duelId) {
          lastStartedDuelIdRef.current = null;
          engineRef.current?.exitArenaToMenu();
        }
      }
    });

    return () => unsub();
  }, [activeArenaDuelId, accountMode, authUser]);

  // Real-time Incoming Hit Events Stream during active Arena Duel
  const activeCombatDuelId =
    activeArenaDuel && activeArenaDuel.status === 'active' ? activeArenaDuel.duelId : null;
  useEffect(() => {
    if (!activeCombatDuelId || !authUser) return;
    const unsub = subscribeArenaHits(activeCombatDuelId, authUser.uid, (hit) => {
      engineRef.current?.applyIncomingArenaHit(hit);
    });
    return () => unsub();
  }, [activeCombatDuelId, authUser]);

  // Auto-hide "+X" diamond gain badge & starter gift banner
  useEffect(() => {
    if (!diamondGainBadge) return;
    const t = window.setTimeout(() => setDiamondGainBadge(null), 1300);
    return () => window.clearTimeout(t);
  }, [diamondGainBadge]);

  useEffect(() => {
    if (!starterGiftBanner) return;
    const t = window.setTimeout(() => setStarterGiftBanner(null), 4200);
    return () => window.clearTimeout(t);
  }, [starterGiftBanner]);

  useEffect(() => {
    if (!achievementBanner) return;
    const t = window.setTimeout(() => setAchievementBanner(null), 5200);
    return () => window.clearTimeout(t);
  }, [achievementBanner]);

  useEffect(() => {
    if (!rankUpBanner) return;
    const t = window.setTimeout(() => setRankUpBanner(null), 5500);
    return () => window.clearTimeout(t);
  }, [rankUpBanner]);

  // Sync newly cleared worlds, found relics, and high score to Firestore (Google mode only)
  useEffect(() => {
    if (!hud || hud.arena || accountMode !== 'google' || !authUser || !progressLoadedRef.current) return;
    const mergedLevels = Array.from(new Set([...persistedLevelsCleared, ...hud.levelsCleared]));
    const mergedRelics = Array.from(new Set([...persistedRelicsFound, ...hud.relicsFound]));
    const nextHighScore = Math.max(highScore, hud.score);

    const levelsChanged = mergedLevels.length !== persistedLevelsCleared.length;
    const relicsChanged = mergedRelics.length !== persistedRelicsFound.length;
    const scoreChanged = nextHighScore !== highScore;

    if (levelsChanged || relicsChanged || scoreChanged) {
      if (levelsChanged) {
        metaRef.current.persistedLevelsCleared = mergedLevels;
        setPersistedLevelsCleared(mergedLevels);
      }
      if (relicsChanged) {
        metaRef.current.persistedRelicsFound = mergedRelics;
        setPersistedRelicsFound(mergedRelics);
      }
      if (scoreChanged) {
        metaRef.current.highScore = nextHighScore;
        setHighScore(nextHighScore);
      }
      persistProgress({
        levelsCleared: mergedLevels,
        relicsFound: mergedRelics,
        highScore: nextHighScore,
      });
    }
  }, [
    hud?.levelsCleared,
    hud?.relicsFound,
    hud?.score,
    accountMode,
    authUser,
    persistedLevelsCleared,
    persistedRelicsFound,
    highScore,
    persistProgress,
  ]);

  useEffect(() => {
    if (!hud) return;
    let hpTimer: number | undefined;
    let mpTimer: number | undefined;
    if (prevHpRef.current !== null && hud.hp < prevHpRef.current) {
      setHpHitFlash(true);
      hpTimer = window.setTimeout(() => setHpHitFlash(false), 360);
    }
    if (prevMpRef.current !== null && hud.mp < prevMpRef.current) {
      setMpHitFlash(true);
      mpTimer = window.setTimeout(() => setMpHitFlash(false), 360);
    }
    prevHpRef.current = hud.hp;
    prevMpRef.current = hud.mp;
    return () => {
      if (hpTimer) window.clearTimeout(hpTimer);
      if (mpTimer) window.clearTimeout(mpTimer);
    };
  }, [hud?.hp, hud?.mp]);

  const isOwner = accountMode === 'google' && isOwnerAccount(authUser);
  const hasOwnerRank = isOwner || grantedOwnerRank;
  useEffect(() => {
    engineRef.current?.setOwnerMode(isOwner);
  }, [isOwner]);
  const effectiveOwnedSwords = useMemo(
    () => (isOwner ? SWORDS.map((s) => s.id) : ownedSwords),
    [isOwner, ownedSwords]
  );
  const allAchievementIds = useMemo(() => ACHIEVEMENTS.map((a) => a.id), []);
  const effectiveUnlockedAchievements = isOwner ? allAchievementIds : unlockedAchievements;
  const effectiveClaimedAchievements = isOwner ? allAchievementIds : claimedAchievements;
  const effectivePhase2Unlocked = isOwner || persistedPhase2Unlocked;
  const activeMenuPhase: 1 | 2 = effectivePhase2Unlocked ? menuPhase : 1;
  const upToLegendarySwords = useMemo(
    () =>
      SWORDS.filter((s) =>
        s.rarity === 'common' ||
        s.rarity === 'uncommon' ||
        s.rarity === 'rare' ||
        s.rarity === 'epic' ||
        s.rarity === 'legendary'
      ),
    []
  );
  const ownedUpToLegendaryCount = useMemo(
    () => upToLegendarySwords.filter((s) => effectiveOwnedSwords.includes(s.id)).length,
    [upToLegendarySwords, effectiveOwnedSwords]
  );
  const ownsAllUpToLegendary = ownedUpToLegendaryCount >= upToLegendarySwords.length;
  const eqSword = getSwordById(equippedSwordId);
  const eqRarityMeta = eqSword ? RARITY_META[eqSword.rarity] : null;

  const t = TRANSLATIONS[language];
  const spells: SpellMeta[] = useMemo(
    () => [
      {
        id: 'astral_cleave',
        label: t.spellCleaveLabel,
        keyHint: 'H',
        cost: 0,
        summary: t.spellCleaveSummary,
      },
      {
        id: 'sword_wave',
        label: t.spellWaveLabel,
        keyHint: 'G',
        cost: 0,
        summary: t.spellWaveSummary,
      },
      {
        id: 'void_cataclysm',
        label: t.spellCataclysmLabel,
        keyHint: 'K',
        cost: 32,
        summary: t.spellCataclysmSummary,
      },
    ],
    [t]
  );
  const currentLangMeta = useMemo(
    () => LANGUAGES.find((l) => l.code === language) ?? LANGUAGES[0],
    [language]
  );
  const filteredLanguages = useMemo(() => {
    const q = languageSearch.trim().toLowerCase();
    if (!q) return LANGUAGES;
    return LANGUAGES.filter(
      (l) =>
        l.nativeName.toLowerCase().includes(q) ||
        l.englishName.toLowerCase().includes(q) ||
        l.shortTag.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [languageSearch]);

  useEffect(() => {
    saveLanguagePreference(language);
  }, [language]);

  const phase1Swords = useMemo(
    () => SWORDS.filter((s) => s.rarity !== 'divine' && s.rarity !== 'demon'),
    []
  );
  const visibleSwordPool = effectivePhase2Unlocked ? SWORDS : phase1Swords;
  const visibleOwnedSwordCount = useMemo(
    () => visibleSwordPool.filter((s) => effectiveOwnedSwords.includes(s.id)).length,
    [visibleSwordPool, effectiveOwnedSwords]
  );

  const menuItems = useMemo(
    () => [
      {
        label: t.play,
        hint: t.playHint,
        primary: true,
        badgeCount: 0,
        isOwnerAction: false,
        icon: Play,
        onClick: () => {
          setShowWorldsModal(false);
          setShowControlsModal(false);
          const el = document.documentElement;
          if (el && el.requestFullscreen && !document.fullscreenElement) {
            el.requestFullscreen().catch(() => {});
          }
          engineRef.current?.startNewAdventure();
        },
      },
      {
        label: t.online,
        hint: t.onlineHint,
        primary: false,
        badgeCount: incomingArenaInvites.length,
        isOwnerAction: false,
        icon: Swords,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowOnlineArenaModal(true);
        },
      },
      {
        label: t.gacha,
        hint: t.gachaHint,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: Sparkles,
        use3DDiamond: true,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowGachaModal(true);
        },
      },
      {
        label: t.swords,
        hint: eqSword
          ? `${visibleOwnedSwordCount}/${visibleSwordPool.length} · ${eqSword.name}`
          : `${visibleOwnedSwordCount}/${visibleSwordPool.length} ${t.armory}`,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: Sword,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowSwordsModal(true);
        },
      },
      {
        label: t.selectWorld,
        hint: `${effectivePhase2Unlocked ? LEVELS.length : 11} ${t.realms}`,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: Compass,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setWorldModalPhase(activeMenuPhase);
          setShowWorldsModal(true);
        },
      },
      {
        label: t.bestiary,
        hint: t.bestiaryHint,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: BookOpen,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowBestiaryModal(true);
        },
      },
      {
        label: t.settings,
        hint: t.settingsHint,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: SlidersHorizontal,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowControlsModal(true);
        },
      },
      {
        label: t.ownerGifts,
        hint:
          pendingGifts.length > 0
            ? `${pendingGifts.length} ${t.ownerGiftsHint}`
            : t.ownerGiftsHint,
        primary: false,
        badgeCount: pendingGifts.length,
        isOwnerAction: false,
        icon: Gift,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setGiftError(null);
          setShowOwnerGiftsModal(true);
        },
      },
      ...(isOwner
        ? [
            {
              label: t.ownerPanel,
              hint: t.ownerPanelHint,
              primary: false,
              badgeCount: 0,
              isOwnerAction: true,
              icon: Crown,
              onClick: () => {
                audio.unlock();
                audio.playSfx('ui');
                setShowOwnerPanelModal(true);
              },
            },
          ]
        : []),
      {
        label: t.switchAccount,
        hint: isOwner
          ? `Owner (${authUser?.email || OWNER_EMAIL})`
          : accountMode === 'google'
          ? authUser?.displayName || t.googleAccount
          : t.guestUnsaved,
        primary: false,
        badgeCount: 0,
        isOwnerAction: false,
        icon: UserCheck,
        onClick: () => {
          audio.unlock();
          audio.playSfx('ui');
          setShowAccountModal(true);
        },
      },
    ],
    [
      accountMode,
      activeMenuPhase,
      authUser?.displayName,
      effectivePhase2Unlocked,
      eqSword,
      incomingArenaInvites.length,
      isOwner,
      pendingGifts.length,
      t,
      visibleOwnedSwordCount,
      visibleSwordPool.length,
    ]
  );

  useEffect(() => {
    setMenuIndex((prev) => (prev >= menuItems.length ? 0 : prev));
  }, [menuItems.length]);

  const anyModalOpen =
    showIntro ||
    showPhase2Intro ||
    showWorldsModal ||
    showBestiaryModal ||
    showControlsModal ||
    showGachaModal ||
    showDiamondShopModal ||
    showSwordsModal ||
    showAccountModal ||
    showOwnerGiftsModal ||
    showOwnerPanelModal ||
    showProfileModal ||
    showRaceModal ||
    showSanctuaryModal ||
    showAchievementsModal ||
    showGlobalRankModal ||
    showOnlineArenaModal ||
    (incomingArenaInvites.length > 0 && !hud?.arena) ||
    showHellPhaseModal ||
    accountMode === 'prompt' ||
    giftCelebration !== null ||
    secretRewardModal !== null;

  const isTitleMenuOpen =
    (!hud || hud.gameState === 'TITLE_MENU') && !anyModalOpen;

  useEffect(() => {
    engineRef.current?.setMenuFocus(menuIndex);
  }, [menuIndex]);

  useEffect(() => {
    if (!isTitleMenuOpen) return;
    const onMenuKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        audio.unlock();
        audio.playSfx('ui');
        setMenuIndex((prev) => (prev + menuItems.length - 1) % menuItems.length);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        audio.unlock();
        audio.playSfx('ui');
        setMenuIndex((prev) => (prev + 1) % menuItems.length);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        audio.unlock();
        menuItems[menuIndex]?.onClick();
      }
    };
    window.addEventListener('keydown', onMenuKey);
    return () => window.removeEventListener('keydown', onMenuKey);
  }, [isTitleMenuOpen, menuIndex, menuItems]);

  useEffect(() => {
    if (
      !showWorldsModal &&
      !showBestiaryModal &&
      !showControlsModal &&
      !showGachaModal &&
      !showDiamondShopModal &&
      !showSwordsModal &&
      !showOwnerGiftsModal &&
      !showOwnerPanelModal &&
      !showProfileModal &&
      !showSanctuaryModal &&
      !showAchievementsModal &&
      !showGlobalRankModal &&
      !showOnlineArenaModal &&
      !showHellPhaseModal &&
      !(showAccountModal && accountMode !== 'prompt') &&
      giftCelebration === null &&
      secretRewardModal === null
    ) {
      return;
    }
    const onModalEscape = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        audio.playSfx('uiClose');
        setShowWorldsModal(false);
        setShowBestiaryModal(false);
        setShowControlsModal(false);
        setShowLanguagePicker(false);
        setLanguageSearch('');
        setShowGachaModal(false);
        setShowDiamondShopModal(false);
        setShowSwordsModal(false);
        setShowOwnerGiftsModal(false);
        setGiftError(null);
        setShowOwnerPanelModal(false);
        setShowProfileModal(false);
        setShowSanctuaryModal(false);
        setShowAchievementsModal(false);
        setShowGlobalRankModal(false);
        setShowOnlineArenaModal(false);
        if (showHellPhaseModal) {
          setShowHellPhaseModal(false);
          setMenuPhase(2);
          engineRef.current?.returnToTitle();
        }
        if (accountMode !== 'prompt') setShowAccountModal(false);
        setGiftCelebration(null);
        setSecretRewardModal(null);
      }
    };
    window.addEventListener('keydown', onModalEscape, true);
    return () => window.removeEventListener('keydown', onModalEscape, true);
  }, [
    showWorldsModal,
    showBestiaryModal,
    showControlsModal,
    showGachaModal,
    showDiamondShopModal,
    showSwordsModal,
    showOwnerGiftsModal,
    showOwnerPanelModal,
    showProfileModal,
    showSanctuaryModal,
    showAchievementsModal,
    showGlobalRankModal,
    showOnlineArenaModal,
    showHellPhaseModal,
    showAccountModal,
    accountMode,
    giftCelebration,
    secretRewardModal,
  ]);

  const isPauseMenuActive = hud?.gameState === 'PAUSED' && !anyModalOpen;

  useEffect(() => {
    if (!isPauseMenuActive) {
      setPauseIndex(0);
      return;
    }
    const totalPauseItems = hud?.arena ? 3 : 5;
    const onPauseKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        audio.playSfx('ui');
        setPauseIndex((prev) => (prev + totalPauseItems - 1) % totalPauseItems);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        audio.playSfx('ui');
        setPauseIndex((prev) => (prev + 1) % totalPauseItems);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (hud?.arena) {
          if (pauseIndex === 0) {
            audio.playSfx('uiClose');
            engineRef.current?.togglePause();
          } else if (pauseIndex === 1) {
            audio.playSfx('ui');
            setShowControlsModal(true);
          } else {
            audio.playSfx('uiClose');
            engineRef.current?.forfeitArenaDuel();
          }
          return;
        }
        if (pauseIndex === 0) {
          audio.playSfx('uiClose');
          engineRef.current?.togglePause();
        } else if (pauseIndex === 1) {
          audio.playSfx('ui');
          engineRef.current?.retryLevel();
        } else if (pauseIndex === 2) {
          audio.playSfx('ui');
          setShowWorldsModal(true);
        } else if (pauseIndex === 3) {
          audio.playSfx('ui');
          setShowControlsModal(true);
        } else {
          audio.playSfx('uiClose');
          engineRef.current?.returnToTitle();
        }
      }
    };
    window.addEventListener('keydown', onPauseKey);
    return () => window.removeEventListener('keydown', onPauseKey);
  }, [isPauseMenuActive, pauseIndex, hud?.arena]);

  const isGameOverMenuActive = hud?.gameState === 'GAME_OVER' && !anyModalOpen;

  useEffect(() => {
    if (!isGameOverMenuActive) {
      setGameOverIndex(0);
      return;
    }
    const onGameOverKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        audio.playSfx('ui');
        setGameOverIndex((prev) => (prev + 3) % 4);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        audio.playSfx('ui');
        setGameOverIndex((prev) => (prev + 1) % 4);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (gameOverIndex === 0) {
          audio.playSfx('ui');
          engineRef.current?.retryLevel();
        } else if (gameOverIndex === 1) {
          audio.playSfx('ui');
          setShowSwordsModal(true);
        } else if (gameOverIndex === 2) {
          audio.playSfx('ui');
          setShowWorldsModal(true);
        } else {
          audio.playSfx('uiClose');
          engineRef.current?.returnToTitle();
        }
      }
    };
    window.addEventListener('keydown', onGameOverKey);
    return () => window.removeEventListener('keydown', onGameOverKey);
  }, [isGameOverMenuActive, gameOverIndex]);

  const isLevelClearMenuActive = hud?.gameState === 'LEVEL_CLEAR' && !anyModalOpen;

  useEffect(() => {
    if (!isLevelClearMenuActive) {
      setLevelClearIndex(0);
      return;
    }
    const onClearKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        audio.playSfx('ui');
        setLevelClearIndex((prev) => (prev + 2) % 3);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        audio.playSfx('ui');
        setLevelClearIndex((prev) => (prev + 1) % 3);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (levelClearIndex === 0) {
          audio.playSfx('ui');
          engineRef.current?.nextLevel();
        } else if (levelClearIndex === 1) {
          audio.playSfx('ui');
          engineRef.current?.retryLevel();
        } else {
          audio.playSfx('uiClose');
          engineRef.current?.returnToTitle();
        }
      }
    };
    window.addEventListener('keydown', onClearKey);
    return () => window.removeEventListener('keydown', onClearKey);
  }, [isLevelClearMenuActive, levelClearIndex]);

  const isVictoryMenuActive = hud?.gameState === 'VICTORY' && !anyModalOpen;
  const victoryIsPhase2 = (hud?.phase ?? 1) === 2;
  const victorySecretTargetIdx = useMemo(() => {
    const targetPhase = victoryIsPhase2 ? 2 : 1;
    return LEVELS.findIndex((l) => l.isSecret && (l.phase ?? 1) === targetPhase);
  }, [victoryIsPhase2]);
  const victoryHasSecretBtn = Boolean(
    hud?.gameState === 'VICTORY' &&
      !hud.isSecret &&
      victorySecretTargetIdx >= 0 &&
      (isOwner ||
        ((!victoryIsPhase2 || effectivePhase2Unlocked) &&
          LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === (victoryIsPhase2 ? 2 : 1)).every((l) =>
            Array.from(new Set([...persistedLevelsCleared, ...(hud?.levelsCleared ?? [])])).includes(l.id)
          )))
  );

  useEffect(() => {
    if (!isVictoryMenuActive) {
      setVictoryIndex(0);
      return;
    }
    const count = victoryHasSecretBtn ? 3 : 2;
    const onVictoryKey = (e: KeyboardEvent) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        audio.playSfx('ui');
        setVictoryIndex((prev) => (prev + count - 1) % count);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        audio.playSfx('ui');
        setVictoryIndex((prev) => (prev + 1) % count);
      } else if (e.code === 'Enter') {
        e.preventDefault();
        if (victoryHasSecretBtn) {
          if (victoryIndex === 0) {
            if (victorySecretTargetIdx >= 0) {
              audio.playSfx('ui');
              setShowWorldsModal(false);
              engineRef.current?.startLevel(victorySecretTargetIdx, true);
            }
          } else if (victoryIndex === 1) {
            audio.playSfx('ui');
            engineRef.current?.startNewAdventure();
          } else {
            audio.playSfx('uiClose');
            engineRef.current?.returnToTitle();
          }
        } else {
          if (victoryIndex === 0) {
            audio.playSfx('ui');
            engineRef.current?.startNewAdventure();
          } else {
            audio.playSfx('uiClose');
            engineRef.current?.returnToTitle();
          }
        }
      }
    };
    window.addEventListener('keydown', onVictoryKey);
    return () => window.removeEventListener('keydown', onVictoryKey);
  }, [isVictoryMenuActive, victoryIndex, victoryHasSecretBtn, victorySecretTargetIdx]);

  const requestGameFullscreen = useCallback(() => {
    const el = document.documentElement;
    if (el && el.requestFullscreen && !document.fullscreenElement) {
      el.requestFullscreen().catch(() => {});
    }
  }, []);

  const toggleNativeFullscreen = useCallback(() => {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else {
      requestGameFullscreen();
    }
  }, [requestGameFullscreen]);

  const handleToggleMute = () => {
    audio.unlock();
    const nextMuted = audio.toggleMute();
    setMuted(nextMuted);
  };

  const handleStartGame = () => {
    setShowWorldsModal(false);
    setShowControlsModal(false);
    requestGameFullscreen();
    engineRef.current?.startNewAdventure();
  };

  const handleSelectWorld = (index: number) => {
    const targetLevel = LEVELS[index];
    const ownerNow =
      metaRef.current.accountMode === 'google' &&
      isOwnerAccount(metaRef.current.authUser);
    const clearedSet = new Set([
      ...metaRef.current.persistedLevelsCleared,
      ...(hud?.levelsCleared ?? []),
    ]);
    if (targetLevel?.isSecret) {
      const targetPhase = targetLevel.phase ?? 1;
      if (targetPhase === 2) {
        const p2UnlockedNow = ownerNow || metaRef.current.persistedPhase2Unlocked;
        const allHellMainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 2).every((l) =>
          clearedSet.has(l.id)
        );
        if (!ownerNow && (!p2UnlockedNow || !allHellMainCleared)) {
          return;
        }
      } else {
        const allMainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 1).every((l) =>
          clearedSet.has(l.id)
        );
        if (!ownerNow && !allMainCleared) {
          return;
        }
      }
    }
    if ((targetLevel?.phase ?? 1) === 2 && !targetLevel?.isSecret) {
      const p2UnlockedNow = ownerNow || metaRef.current.persistedPhase2Unlocked;
      const prevHellCleared = targetLevel.id === 11 || clearedSet.has(targetLevel.id - 1);
      if (!p2UnlockedNow || (!ownerNow && !prevHellCleared)) {
        return;
      }
    }
    setShowWorldsModal(false);
    setShowBestiaryModal(false);
    requestGameFullscreen();
    engineRef.current?.startLevel(index, true);
  };

  const handleSpinBanner = useCallback(
    (
      rarity: SwordRarity
    ): { ok: boolean; sword?: SwordDef; isNew?: boolean; error?: string } => {
      const meta = RARITY_META[rarity];
      const curT = TRANSLATIONS[language];
      const ownerAcc =
        metaRef.current.accountMode === 'google' &&
        isOwnerAccount(metaRef.current.authUser);
      if ((rarity === 'divine' || rarity === 'demon') && !ownerAcc && !metaRef.current.persistedPhase2Unlocked) {
        return { ok: false, error: curT.gachaPhase2Locked };
      }
      const win = getGachaBannerWindow(rarity);
      if (!ownerAcc && !win.isOpen) {
        return {
          ok: false,
          error: `${meta.gachaName} ${curT.gachaBannerLocked} (${formatCountdownMs(win.remainingMs)})`,
        };
      }

      const curDiamonds = metaRef.current.diamonds;
      if (!ownerAcc && curDiamonds < meta.cost) {
        return { ok: false, error: curT.notEnoughDiamonds };
      }

      const currentPoolOwned = ownerAcc
        ? ownerGachaPulledRef.current
        : metaRef.current.ownedSwords;
      const { sword, isNew, exhausted } = rollGachaSword(rarity, currentPoolOwned);
      if (exhausted || !sword) {
        return {
          ok: false,
          error: curT.gachaAllOwnedInTier,
        };
      }

      if (ownerAcc) {
        const nextPulled = ownerGachaPulledRef.current.includes(sword.id)
          ? ownerGachaPulledRef.current
          : [...ownerGachaPulledRef.current, sword.id];
        ownerGachaPulledRef.current = nextPulled;
        setOwnerGachaPulled(nextPulled);
        try {
          window.localStorage.setItem('soa_owner_gacha_pulled_v1', JSON.stringify(nextPulled));
        } catch {
          // ignore storage quota errors
        }
        return { ok: true, sword, isNew: true };
      }

      const nextDiamonds = curDiamonds - meta.cost;
      const nextOwned =
        isNew && !metaRef.current.ownedSwords.includes(sword.id)
          ? [...metaRef.current.ownedSwords, sword.id]
          : metaRef.current.ownedSwords;

      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.ownedSwords = nextOwned;
      setDiamonds(nextDiamonds);
      if (isNew) setOwnedSwords(nextOwned);

      persistProgress({ diamonds: nextDiamonds, ownedSwords: nextOwned });
      return { ok: true, sword, isNew };
    },
    [language, persistProgress]
  );

  const handleEquipSword = useCallback(
    (swordId: string) => {
      const ownerAcc =
        metaRef.current.accountMode === 'google' &&
        isOwnerAccount(metaRef.current.authUser);
      if (!ownerAcc && !metaRef.current.ownedSwords.includes(swordId)) return;
      audio.playSfx('swordEquip');
      metaRef.current.equippedSwordId = swordId;
      setEquippedSwordId(swordId);
      engineRef.current?.setEquippedSword(swordId);
      persistProgress({ equippedSwordId: swordId });
    },
    [persistProgress]
  );

  const handleUnequipSword = useCallback(() => {
    audio.playSfx('swordEquip');
    metaRef.current.equippedSwordId = '';
    setEquippedSwordId('');
    engineRef.current?.setEquippedSword('');
    persistProgress({ equippedSwordId: '' });
  }, [persistProgress]);

  const handlePurchaseDiamonds = useCallback(
    (pkg: DiamondPackage): number => {
      const ownerAcc =
        metaRef.current.accountMode === 'google' &&
        isOwnerAccount(metaRef.current.authUser);
      if (ownerAcc) {
        return metaRef.current.diamonds;
      }
      const nextDiamonds = Math.min(9999999, metaRef.current.diamonds + pkg.diamonds);
      const nextLifetime = Math.max(metaRef.current.lifetimeDiamonds, nextDiamonds, metaRef.current.lifetimeDiamonds + pkg.diamonds);
      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.lifetimeDiamonds = nextLifetime;
      setDiamonds(nextDiamonds);
      setLifetimeDiamonds(nextLifetime);
      setDiamondGainBadge({ amount: pkg.diamonds, key: Date.now() + Math.random() });
      persistProgress({ diamonds: nextDiamonds, lifetimeDiamonds: nextLifetime });
      return nextDiamonds;
    },
    [persistProgress]
  );

  const handleSignInGoogle = useCallback(async () => {
    const user = await signInWithGoogleAccount();
    setAuthUser(user);
    setAccountMode('google');
    setShowAccountModal(false);
  }, []);

  const handleContinueGuest = useCallback(async () => {
    const signingOutUser = authUser ?? metaRef.current.authUser;
    if (signingOutUser) {
      if (progressLoadedRef.current && loadAccountCloudDirty(signingOutUser.uid)) {
        const snapshot =
          loadAccountCloudCache(
            signingOutUser.uid,
            signingOutUser.displayName || 'Aether Knight',
            signingOutUser.email || ''
          ) ?? buildFullProgressSnapshot(signingOutUser);
        await saveUserProgress(signingOutUser, snapshot)
          .then(() => clearAccountCloudDirty(signingOutUser.uid))
          .catch(() => undefined);
      }
      await waitForPendingSaves(signingOutUser.uid, 2500);
      await signOutAccount();
    }
    if (cloudRetryTimerRef.current !== null) {
      window.clearTimeout(cloudRetryTimerRef.current);
      cloudRetryTimerRef.current = null;
    }
    progressLoadedRef.current = false;
    hydratedFromFallbackRef.current = false;
    const gifted = getRandomCommonSword();
    const guestRaceState = loadGuestRaceState();
    setAuthUser(null);
    setAccountMode('guest');
    setShowAccountModal(false);
    setShowOwnerPanelModal(false);
    setShowOwnerGiftsModal(false);
    setGiftError(null);
    setShowProfileModal(false);
    setShowTopLeftProfileMenu(false);
    setShowRaceModal(false);
    setShowOnlineArenaModal(false);
    setIncomingArenaInvites([]);
    setActiveArenaDuelId(null);
    setActiveArenaDuel(null);
    lastStartedDuelIdRef.current = null;
    setPendingGifts([]);
    const guestNick = loadGuestNickname();
    const guestBestiary = loadGuestBestiary();
    metaRef.current.playerNumericId = undefined;
    metaRef.current.nickname = guestNick;
    metaRef.current.diamonds = 0;
    metaRef.current.lifetimeDiamonds = 0;
    metaRef.current.ownedSwords = [gifted.id];
    metaRef.current.equippedSwordId = gifted.id;
    metaRef.current.persistedLevelsCleared = [];
    metaRef.current.persistedRelicsFound = [];
    metaRef.current.persistedPhase2Unlocked = false;
    metaRef.current.highScore = 0;
    metaRef.current.highestRankId = 'starter';
    metaRef.current.grantedOwnerRank = false;
    metaRef.current.demonVitalityUnlocked = false;
    metaRef.current.ownedArmors = ['aether_cloak'];
    metaRef.current.equippedArmorId = 'aether_cloak';
    metaRef.current.rankScore = 0;
    metaRef.current.sanctuaryRooms = { ...DEFAULT_SANCTUARY_ROOMS };
    metaRef.current.sanctuaryDecorations = [];
    metaRef.current.unlockedAchievements = [];
    metaRef.current.claimedAchievements = [];
    metaRef.current.equippedTitle = '';
    metaRef.current.bestComboStreak = 0;
    metaRef.current.selectedRace = guestRaceState.race;
    metaRef.current.slainEnemies = guestBestiary.slainEnemies;
    metaRef.current.defeatedBosses = guestBestiary.defeatedBosses;
    setPlayerNumericId(undefined);
    setDiamonds(0);
    setLifetimeDiamonds(0);
    setNickname(guestNick);
    setHighestRankId('starter');
    setGrantedOwnerRank(false);
    setDemonVitalityUnlocked(false);
    setOwnedArmors(['aether_cloak']);
    setEquippedArmorId('aether_cloak');
    setSanctuaryRooms({ ...DEFAULT_SANCTUARY_ROOMS });
    setSanctuaryDecorations([]);
    setSanctuaryExtras(loadSanctuaryExtras('guest'));
    setUnlockedAchievements([]);
    setClaimedAchievements([]);
    setEquippedTitle('');
    setBestComboStreak(0);
    setSelectedRace(guestRaceState.race);
    setGuestWorld7Unlocked(guestRaceState.world7Cleared);
    world7RacePromptedRef.current = false;
    setOwnedSwords([gifted.id]);
    setEquippedSwordId(gifted.id);
    setPersistedLevelsCleared([]);
    setPersistedRelicsFound([]);
    setPersistedPhase2Unlocked(false);
    setSlainEnemies(guestBestiary.slainEnemies);
    setDefeatedBosses(guestBestiary.defeatedBosses);
    setMenuPhase(1);
    setWorldModalPhase(1);
    setShowHellPhaseModal(false);
    setHighScore(0);
    setStarterGiftBanner({ sword: gifted, key: Date.now() });
    engineRef.current?.setOwnerMode(false);
    engineRef.current?.setRace(guestRaceState.race);
    engineRef.current?.setPhase2State(false, false);
    engineRef.current?.setMenuPhase(1);
    engineRef.current?.setEquippedSword(gifted.id);
    engineRef.current?.syncMetaProgress([], []);
  }, [authUser, buildFullProgressSnapshot]);

  const handleAcceptGift = useCallback(async (gift: OwnerGiftRecord) => {
    const user = auth.currentUser ?? metaRef.current.authUser;
    if (!user || metaRef.current.accountMode !== 'google') {
      setGiftError(
        language === 'uz'
          ? "Sovg'ani qabul qilish uchun Google akkauntga kiring."
          : language === 'ru'
          ? 'Войдите в Google-аккаунт, чтобы принять подарок.'
          : language === 'tr'
          ? 'Hediyeyi kabul etmek için Google hesabıyla giriş yapın.'
          : 'Sign in with a Google account to accept gifts.'
      );
      return;
    }
    setGiftError(null);
    setBusyGiftId(gift.giftId);
    try {
      const res = await acceptOwnerGift(user, gift, {
        displayName: user.displayName || 'Aether Knight',
        nickname: metaRef.current.nickname,
        diamonds: metaRef.current.diamonds,
        lifetimeDiamonds: metaRef.current.lifetimeDiamonds,
        ownedSwords: metaRef.current.ownedSwords,
        equippedSwordId: metaRef.current.equippedSwordId,
        levelsCleared: metaRef.current.persistedLevelsCleared,
        relicsFound: metaRef.current.persistedRelicsFound,
        highScore: metaRef.current.highScore,
        slainEnemies: metaRef.current.slainEnemies,
        defeatedBosses: metaRef.current.defeatedBosses,
        race: metaRef.current.selectedRace ?? undefined,
      });
      metaRef.current.diamonds = res.newDiamonds;
      metaRef.current.lifetimeDiamonds = res.newLifetimeDiamonds;
      metaRef.current.ownedSwords = res.newOwnedSwords;
      setDiamonds(res.newDiamonds);
      setLifetimeDiamonds(res.newLifetimeDiamonds);
      setOwnedSwords(res.newOwnedSwords);

      const snapshot = buildFullProgressSnapshot(user, {
        diamonds: res.newDiamonds,
        lifetimeDiamonds: res.newLifetimeDiamonds,
        ownedSwords: res.newOwnedSwords,
      });
      saveAccountCloudCache(user.uid, snapshot);
      setPendingGifts((prev) => prev.filter((g) => g.giftId !== gift.giftId));

      if (res.claimed) {
        const swordsAdded = gift.swordIds
          .map((id) => getSwordById(id))
          .filter((s): s is SwordDef => Boolean(s));

        audio.unlock();
        audio.playOwnerGiftFanfare();
        setShowOwnerGiftsModal(false);
        setGiftCelebration({
          gift,
          diamondsAdded: gift.diamondsAmount,
          swordsAdded,
        });
      } else {
        audio.playSfx('uiClose');
      }
    } catch (err) {
      console.error('Accept gift error:', err);
      const raw = err instanceof Error ? err.message : String(err);
      const isPerm = raw.toLowerCase().includes('permission-denied') || raw.toLowerCase().includes('insufficient permissions');
      setGiftError(
        language === 'uz'
          ? isPerm
            ? "Ruxsat xatosi: sahifani yangilab qayta urinib ko'ring."
            : "Sovg'ani qabul qilib bo'lmadi. Internetni tekshirib qayta urining."
          : language === 'ru'
          ? isPerm
            ? 'Ошибка доступа: обновите страницу и повторите попытку.'
            : 'Не удалось принять подарок. Проверьте интернет и попробуйте снова.'
          : language === 'tr'
          ? isPerm
            ? 'İzin hatası: sayfayı yenileyip tekrar deneyin.'
            : 'Hediye kabul edilemedi. İnterneti kontrol edip tekrar deneyin.'
          : isPerm
          ? 'Permission error: please refresh the page and try again.'
          : 'Could not accept gift. Please check your connection and try again.'
      );
    } finally {
      setBusyGiftId(null);
    }
  }, [buildFullProgressSnapshot, language]);

  const handleDeclineGift = useCallback(async (gift: OwnerGiftRecord) => {
    const user = auth.currentUser ?? metaRef.current.authUser;
    if (!user || metaRef.current.accountMode !== 'google') return;
    setGiftError(null);
    setBusyGiftId(gift.giftId);
    try {
      await declineOwnerGift(gift.giftId);
      audio.playSfx('uiClose');
      setPendingGifts((prev) => prev.filter((g) => g.giftId !== gift.giftId));
    } catch (err) {
      console.error('Decline gift error:', err);
      setGiftError(
        language === 'uz'
          ? "Sovg'ani rad etib bo'lmadi. Qayta urinib ko'ring."
          : language === 'ru'
          ? 'Не удалось отклонить подарок. Попробуйте снова.'
          : language === 'tr'
          ? 'Hediye reddedilemedi. Tekrar deneyin.'
          : 'Could not decline gift. Please try again.'
      );
    } finally {
      setBusyGiftId(null);
    }
  }, [language]);

  const handleSignOut = useCallback(async () => {
    const signingOutUser = authUser ?? metaRef.current.authUser;
    if (signingOutUser) {
      if (progressLoadedRef.current && loadAccountCloudDirty(signingOutUser.uid)) {
        const snapshot =
          loadAccountCloudCache(
            signingOutUser.uid,
            signingOutUser.displayName || 'Aether Knight',
            signingOutUser.email || ''
          ) ?? buildFullProgressSnapshot(signingOutUser);
        await saveUserProgress(signingOutUser, snapshot)
          .then(() => clearAccountCloudDirty(signingOutUser.uid))
          .catch(() => undefined);
      }
      await waitForPendingSaves(signingOutUser.uid, 2500);
      await signOutAccount();
    }
    if (cloudRetryTimerRef.current !== null) {
      window.clearTimeout(cloudRetryTimerRef.current);
      cloudRetryTimerRef.current = null;
    }
    progressLoadedRef.current = false;
    hydratedFromFallbackRef.current = false;
    setAuthUser(null);
    setAccountMode('prompt');
    setShowOwnerPanelModal(false);
    setShowOwnerGiftsModal(false);
    setGiftError(null);
    setShowProfileModal(false);
    setShowTopLeftProfileMenu(false);
    setShowRaceModal(false);
    setShowOnlineArenaModal(false);
    setIncomingArenaInvites([]);
    setActiveArenaDuelId(null);
    setActiveArenaDuel(null);
    lastStartedDuelIdRef.current = null;
    setPendingGifts([]);
    const guestBestiary = loadGuestBestiary();
    metaRef.current.playerNumericId = undefined;
    metaRef.current.nickname = 'Aether Knight';
    metaRef.current.diamonds = 0;
    metaRef.current.lifetimeDiamonds = 0;
    metaRef.current.ownedSwords = [];
    metaRef.current.equippedSwordId = '';
    metaRef.current.persistedLevelsCleared = [];
    metaRef.current.persistedRelicsFound = [];
    metaRef.current.persistedPhase2Unlocked = false;
    metaRef.current.highScore = 0;
    metaRef.current.highestRankId = 'starter';
    metaRef.current.grantedOwnerRank = false;
    metaRef.current.demonVitalityUnlocked = false;
    metaRef.current.ownedArmors = ['aether_cloak'];
    metaRef.current.equippedArmorId = 'aether_cloak';
    metaRef.current.rankScore = 0;
    metaRef.current.sanctuaryRooms = { ...DEFAULT_SANCTUARY_ROOMS };
    metaRef.current.sanctuaryDecorations = [];
    metaRef.current.unlockedAchievements = [];
    metaRef.current.claimedAchievements = [];
    metaRef.current.equippedTitle = '';
    metaRef.current.bestComboStreak = 0;
    metaRef.current.selectedRace = null;
    metaRef.current.slainEnemies = guestBestiary.slainEnemies;
    metaRef.current.defeatedBosses = guestBestiary.defeatedBosses;
    setPlayerNumericId(undefined);
    setDiamonds(0);
    setLifetimeDiamonds(0);
    setNickname('Aether Knight');
    setHighestRankId('starter');
    setGrantedOwnerRank(false);
    setDemonVitalityUnlocked(false);
    setOwnedArmors(['aether_cloak']);
    setEquippedArmorId('aether_cloak');
    setSanctuaryRooms({ ...DEFAULT_SANCTUARY_ROOMS });
    setSanctuaryDecorations([]);
    setSanctuaryExtras(loadSanctuaryExtras('guest'));
    setUnlockedAchievements([]);
    setClaimedAchievements([]);
    setEquippedTitle('');
    setBestComboStreak(0);
    setSelectedRace(null);
    world7RacePromptedRef.current = false;
    setOwnedSwords([]);
    setEquippedSwordId('');
    setPersistedLevelsCleared([]);
    setPersistedRelicsFound([]);
    setPersistedPhase2Unlocked(false);
    setSlainEnemies(guestBestiary.slainEnemies);
    setDefeatedBosses(guestBestiary.defeatedBosses);
    setMenuPhase(1);
    setWorldModalPhase(1);
    setShowHellPhaseModal(false);
    setHighScore(0);
    engineRef.current?.setOwnerMode(false);
    engineRef.current?.setRace(null);
    engineRef.current?.setPhase2State(false, false);
    engineRef.current?.setMenuPhase(1);
    engineRef.current?.setEquippedSword('');
    engineRef.current?.syncMetaProgress([], []);
  }, [authUser, buildFullProgressSnapshot]);

  const handleSaveNickname = useCallback(
    async (rawNextNick: string) => {
      const m = metaRef.current;
      const activeAuth = auth.currentUser ?? m.authUser ?? authUser;
      const cleanNick = sanitizeNickname(rawNextNick, activeAuth?.displayName || 'Aether Knight');

      if (m.accountMode === 'google' && activeAuth) {
        try {
          window.localStorage.setItem(`soa_nick_pending_${activeAuth.uid}`, cleanNick);
        } catch {
          // ignore
        }
        try {
          const savedNick = await saveUserNickname(activeAuth, cleanNick, {
            uid: activeAuth.uid,
            playerNumericId: m.playerNumericId,
            displayName: activeAuth.displayName || 'Aether Knight',
            diamonds: m.diamonds,
            lifetimeDiamonds: m.lifetimeDiamonds,
            ownedSwords: m.ownedSwords,
            equippedSwordId: m.equippedSwordId,
            levelsCleared: m.persistedLevelsCleared,
            relicsFound: m.persistedRelicsFound,
            phase2Unlocked: m.persistedPhase2Unlocked,
            slainEnemies: m.slainEnemies,
            defeatedBosses: m.defeatedBosses,
            highScore: m.highScore,
            highestRankId: m.highestRankId,
            demonVitalityUnlocked: m.demonVitalityUnlocked,
            rankScore: m.rankScore,
            sanctuaryRooms: m.sanctuaryRooms,
            sanctuaryDecorations: m.sanctuaryDecorations,
            unlockedAchievements: m.unlockedAchievements,
            claimedAchievements: m.claimedAchievements,
            equippedTitle: m.equippedTitle,
            bestComboStreak: m.bestComboStreak,
            race: m.selectedRace ?? undefined,
          });

          metaRef.current.nickname = savedNick;
          setNickname(savedNick);
          saveAccountIdentityCache(activeAuth.uid, {
            nickname: savedNick,
            race: metaRef.current.selectedRace,
          });
          if (progressLoadedRef.current) {
            saveAccountCloudCache(
              activeAuth.uid,
              buildFullProgressSnapshot(activeAuth, { nickname: savedNick })
            );
          }

          try {
            window.localStorage.removeItem(`soa_nick_pending_${activeAuth.uid}`);
          } catch {
            // ignore
          }

          const hasOwnerPriv = isOwner || m.grantedOwnerRank;
          try {
            await syncLeaderboardEntry(activeAuth, {
              playerNumericId: m.playerNumericId,
              nickname: savedNick,
              rankId: hasOwnerPriv ? 'owner' : m.highestRankId,
              rankScore: m.rankScore,
              equippedTitle: m.equippedTitle,
              highestSwordRarity: getHighestSwordRarity(
                isOwner ? SWORDS.map((s) => s.id) : m.ownedSwords
              ),
              sanctuaryLevel: isOwner
                ? SANCTUARY_ROOMS.reduce((acc, r) => acc + r.maxLevel, 0)
                : Object.values(m.sanctuaryRooms).reduce((acc, v) => acc + v, 0),
              achievementsCount: isOwner ? ACHIEVEMENTS.length : m.unlockedAchievements.length,
              isOwnerBadge: hasOwnerPriv,
              race: m.selectedRace ?? undefined,
            });
          } catch (err) {
            console.error('Nickname leaderboard sync error:', err);
          }
        } catch (err) {
          try {
            window.localStorage.removeItem(`soa_nick_pending_${activeAuth.uid}`);
          } catch {
            // ignore
          }
          throw err;
        }
      } else {
        metaRef.current.nickname = cleanNick;
        setNickname(cleanNick);
        saveGuestNickname(cleanNick);
      }
    },
    [authUser, buildFullProgressSnapshot, isOwner]
  );

  const handleSelectTitle = useCallback(
    (titleId: string) => {
      const clean = titleId.slice(0, 64);
      metaRef.current.equippedTitle = clean;
      setEquippedTitle(clean);
      persistProgress({ equippedTitle: clean });
    },
    [persistProgress]
  );

  const handleUpgradeRoom = useCallback(
    (roomId: SanctuaryRoomId) => {
      const room = SANCTUARY_ROOMS.find((r) => r.id === roomId);
      if (!room) return;
      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      if (ownerAcc) return;
      const curLv = metaRef.current.sanctuaryRooms[roomId] ?? 0;
      if (curLv >= room.maxLevel) return;
      const cost = getRoomUpgradeCost(room, curLv);
      if (metaRef.current.diamonds < cost) return;

      const nextDiamonds = metaRef.current.diamonds - cost;
      const nextRooms: SanctuaryRoomLevels = {
        ...metaRef.current.sanctuaryRooms,
        [roomId]: curLv + 1,
      };
      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.sanctuaryRooms = nextRooms;
      setDiamonds(nextDiamonds);
      setSanctuaryRooms(nextRooms);
      audio.unlock();
      audio.playSfx('sanctuaryUpgrade');
      persistProgress({ diamonds: nextDiamonds, sanctuaryRooms: nextRooms });
    },
    [persistProgress]
  );

  const handleUnlockDemonVitality = useCallback(() => {
    const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
    const rankEligible =
      ownerAcc ||
      metaRef.current.grantedOwnerRank ||
      metaRef.current.highestRankId === 'demon' ||
      metaRef.current.highestRankId === 'owner';
    if (!rankEligible || metaRef.current.demonVitalityUnlocked) return;
    if (!ownerAcc && metaRef.current.diamonds < DEMON_VITALITY_COST) return;

    const nextDiamonds = ownerAcc
      ? metaRef.current.diamonds
      : metaRef.current.diamonds - DEMON_VITALITY_COST;
    metaRef.current.diamonds = nextDiamonds;
    metaRef.current.demonVitalityUnlocked = true;
    if (!ownerAcc) setDiamonds(nextDiamonds);
    setDemonVitalityUnlocked(true);
    audio.unlock();
    audio.playSfx('rankUp');
    persistProgress({ diamonds: nextDiamonds, demonVitalityUnlocked: true });
  }, [persistProgress]);

  const handleBuyDecoration = useCallback(
    (decorationId: string) => {
      const deco = SANCTUARY_DECORATIONS.find((d) => d.id === decorationId);
      if (!deco) return;
      if (metaRef.current.sanctuaryDecorations.includes(decorationId)) return;
      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      if (
        !ownerAcc &&
        deco.achievementRequired &&
        !metaRef.current.claimedAchievements.includes(deco.achievementRequired)
      ) {
        return;
      }
      if (!ownerAcc && metaRef.current.diamonds < deco.cost) return;
      const nextDiamonds = ownerAcc ? metaRef.current.diamonds : metaRef.current.diamonds - deco.cost;
      const nextDecorations = [...metaRef.current.sanctuaryDecorations, decorationId];
      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.sanctuaryDecorations = nextDecorations;
      if (!ownerAcc) setDiamonds(nextDiamonds);
      setSanctuaryDecorations(nextDecorations);
      audio.unlock();
      audio.playSfx('sanctuaryUpgrade');
      persistProgress({
        diamonds: nextDiamonds,
        sanctuaryDecorations: nextDecorations,
      });
    },
    [persistProgress]
  );

  const sanctuaryScopeId = useMemo(
    () => (accountMode === 'google' && authUser ? authUser.uid : 'guest'),
    [accountMode, authUser]
  );

  const handleBuyArmor = useCallback(
    (armorId: string) => {
      const armor = ARMORS.find((a) => a.id === armorId);
      if (!armor) return;
      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      const alreadyOwned = ownerAcc || metaRef.current.ownedArmors.includes(armorId);
      if (alreadyOwned) {
        metaRef.current.equippedArmorId = armorId;
        setEquippedArmorId(armorId);
        audio.unlock();
        audio.playSfx('swordEquip');
        persistProgress({ equippedArmorId: armorId });
        return;
      }
      if (metaRef.current.diamonds < armor.cost) return;
      const nextDiamonds = metaRef.current.diamonds - armor.cost;
      const nextArmors = Array.from(new Set(['aether_cloak', ...metaRef.current.ownedArmors, armorId]));
      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.ownedArmors = nextArmors;
      metaRef.current.equippedArmorId = armorId;
      setDiamonds(nextDiamonds);
      setOwnedArmors(nextArmors);
      setEquippedArmorId(armorId);
      audio.unlock();
      audio.playSfx('sanctuaryUpgrade');
      persistProgress({
        diamonds: nextDiamonds,
        ownedArmors: nextArmors,
        equippedArmorId: armorId,
      });
    },
    [persistProgress]
  );

  const handleEquipArmor = useCallback(
    (armorId: string) => {
      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      if (!ownerAcc && !metaRef.current.ownedArmors.includes(armorId)) return;
      metaRef.current.equippedArmorId = armorId;
      setEquippedArmorId(armorId);
      audio.unlock();
      audio.playSfx('swordEquip');
      persistProgress({ equippedArmorId: armorId });
    },
    [persistProgress]
  );

  const handleActivateBlessing = useCallback(
    (blessingId: SanctuaryBlessingId) => {
      const now = Date.now();
      const maxSlots = isOwner ? 4 : getMaxActiveBlessings(metaRef.current.sanctuaryRooms);
      setSanctuaryExtras((prev) => {
        const nextBlessings: ActiveSanctuaryBlessings = {};
        const entries: Array<[SanctuaryBlessingId, number]> = [];
        for (const b of SANCTUARY_BLESSINGS) {
          const exp = prev.activeBlessings[b.id];
          if (typeof exp === 'number' && exp > now && b.id !== blessingId) {
            entries.push([b.id, exp]);
          }
        }
        // Keep most recent (maxSlots - 1) other blessings if capacity reached
        entries.sort((a, b) => b[1] - a[1]);
        for (const [id, exp] of entries.slice(0, Math.max(0, maxSlots - 1))) {
          nextBlessings[id] = exp;
        }
        nextBlessings[blessingId] = now + SANCTUARY_BLESSING_DURATION_MS;
        const next: SanctuaryLocalExtras = {
          ...prev,
          activeBlessings: nextBlessings,
        };
        saveSanctuaryExtras(sanctuaryScopeId, next);
        return next;
      });
      setSanctuaryClockMs(now);
    },
    [isOwner, sanctuaryScopeId]
  );

  const handleClaimTrainingBounty = useCallback(
    (bountyId: string): number => {
      const def = TRAINING_CRYSTAL_BOUNTIES.find((b) => b.id === bountyId);
      if (!def) return 0;
      const today = getLocalDayStamp();
      const already =
        sanctuaryExtras.bountyResetDay === today &&
        sanctuaryExtras.claimedTrainingBounties.includes(bountyId);
      if (already) return 0;

      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      if (!ownerAcc) {
        const nextDiamonds = Math.min(9999999, metaRef.current.diamonds + def.rewardDiamonds);
        const nextLifetime = Math.max(metaRef.current.lifetimeDiamonds + def.rewardDiamonds, nextDiamonds);
        metaRef.current.diamonds = nextDiamonds;
        metaRef.current.lifetimeDiamonds = nextLifetime;
        setDiamonds(nextDiamonds);
        setLifetimeDiamonds(nextLifetime);
        setDiamondGainBadge({ amount: def.rewardDiamonds, key: Date.now() + Math.random() });
        persistProgress({ diamonds: nextDiamonds, lifetimeDiamonds: nextLifetime });
      }
      setSanctuaryExtras((prev) => {
        const baseList = prev.bountyResetDay === today ? prev.claimedTrainingBounties : [];
        const next: SanctuaryLocalExtras = {
          ...prev,
          bountyResetDay: today,
          claimedTrainingBounties: Array.from(new Set([...baseList, bountyId])),
        };
        saveSanctuaryExtras(sanctuaryScopeId, next);
        return next;
      });
      audio.unlock();
      audio.playSfx('achievementUnlock');
      return def.rewardDiamonds;
    },
    [persistProgress, sanctuaryExtras.bountyResetDay, sanctuaryExtras.claimedTrainingBounties, sanctuaryScopeId]
  );

  const handleClaimAchievement = useCallback(
    (achievementId: string) => {
      const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
      if (!ach) return;
      if (metaRef.current.claimedAchievements.includes(achievementId)) return;

      const ownerAcc = metaRef.current.accountMode === 'google' && isOwnerAccount(metaRef.current.authUser);
      const rewardDiamonds = Math.max(0, ach.reward.diamonds);
      const nextDiamonds = ownerAcc
        ? metaRef.current.diamonds
        : Math.min(9999999, metaRef.current.diamonds + rewardDiamonds);
      const nextLifetime = ownerAcc
        ? metaRef.current.lifetimeDiamonds
        : Math.max(metaRef.current.lifetimeDiamonds + rewardDiamonds, nextDiamonds);

      let nextSwords = [...metaRef.current.ownedSwords];
      if (!ownerAcc && ach.reward.swordId && getSwordById(ach.reward.swordId) && !nextSwords.includes(ach.reward.swordId)) {
        nextSwords = [...nextSwords, ach.reward.swordId];
      }

      let nextDecorations = [...metaRef.current.sanctuaryDecorations];
      if (ach.reward.decorationId && !nextDecorations.includes(ach.reward.decorationId)) {
        nextDecorations = [...nextDecorations, ach.reward.decorationId];
      }

      const nextUnlocked = metaRef.current.unlockedAchievements.includes(achievementId)
        ? metaRef.current.unlockedAchievements
        : [...metaRef.current.unlockedAchievements, achievementId];
      const nextClaimed = [...metaRef.current.claimedAchievements, achievementId];

      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.lifetimeDiamonds = nextLifetime;
      metaRef.current.ownedSwords = nextSwords;
      metaRef.current.sanctuaryDecorations = nextDecorations;
      metaRef.current.unlockedAchievements = nextUnlocked;
      metaRef.current.claimedAchievements = nextClaimed;

      if (!ownerAcc) {
        setDiamonds(nextDiamonds);
        setLifetimeDiamonds(nextLifetime);
        setOwnedSwords(nextSwords);
      }
      setSanctuaryDecorations(nextDecorations);
      setUnlockedAchievements(nextUnlocked);
      setClaimedAchievements(nextClaimed);

      if (rewardDiamonds > 0 && !ownerAcc) {
        setDiamondGainBadge({ amount: rewardDiamonds, key: Date.now() + Math.random() });
      }
      audio.unlock();
      audio.playSfx('achievementUnlock');
      persistProgress({
        diamonds: nextDiamonds,
        lifetimeDiamonds: nextLifetime,
        ownedSwords: nextSwords,
        sanctuaryDecorations: nextDecorations,
        unlockedAchievements: nextUnlocked,
        claimedAchievements: nextClaimed,
      });
    },
    [persistProgress]
  );

  const diamondDisplay: string | number = isOwner ? '∞' : diamonds;
  const allCleared = isOwner
    ? LEVELS.map((l) => l.id)
    : Array.from(new Set([...persistedLevelsCleared, ...(hud?.levelsCleared ?? [])]));
  const allRelics = isOwner
    ? LEVELS.map((l) => l.id)
    : Array.from(new Set([...persistedRelicsFound, ...(hud?.relicsFound ?? [])]));
  const phase1MainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 1).every((l) =>
    allCleared.includes(l.id)
  );
  const phase2MainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 2).every((l) =>
    allCleared.includes(l.id)
  );
  const secretUnlocked = isOwner || phase1MainCleared;
  const phase2SecretUnlocked = isOwner || (effectivePhase2Unlocked && phase2MainCleared);
  const phase2Eligible = isOwner || (phase1MainCleared && ownsAllUpToLegendary);
  const secretWorldIndex = LEVELS.findIndex((l) => l.isSecret && (l.phase ?? 1) === 1);
  const phase2SecretWorldIndex = LEVELS.findIndex((l) => l.isSecret && (l.phase ?? 1) === 2);

  useEffect(() => {
    engineRef.current?.setPhase2State(effectivePhase2Unlocked, phase2Eligible);
  }, [effectivePhase2Unlocked, phase2Eligible]);

  useEffect(() => {
    engineRef.current?.setMenuPhase(activeMenuPhase);
  }, [activeMenuPhase]);

  useEffect(() => {
    if (!effectivePhase2Unlocked && worldModalPhase !== 1) {
      setWorldModalPhase(1);
    }
  }, [effectivePhase2Unlocked, worldModalPhase]);

  // Keep Sanctuary blessing expiration timers ticking smoothly
  useEffect(() => {
    const intervalMs = showSanctuaryModal ? 2000 : 12000;
    const timer = window.setInterval(() => {
      setSanctuaryClockMs(Date.now());
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [showSanctuaryModal]);

  // Owner automatically has ALL Sanctuary rooms unlocked at max level
  const effectiveSanctuaryRooms: SanctuaryRoomLevels = useMemo(() => {
    if (!isOwner) return sanctuaryRooms;
    return {
      hall: 5,
      armory: 5,
      trophy_vault: 5,
      forge: 5,
      observatory: 5,
      abyss_altar: 5,
    };
  }, [isOwner, sanctuaryRooms]);

  const effectiveOwnedArmors = useMemo(
    () => (isOwner ? ARMORS.map((a) => a.id) : ownedArmors),
    [isOwner, ownedArmors]
  );

  // Sanctuary combat bonuses -> Engine live sync (HP/MP stay strictly normal unless Demon Vitality is unlocked)
  const sanctuaryBonuses = useMemo(
    () =>
      computeSanctuaryBonuses(
        effectiveSanctuaryRooms,
        isOwner ? SANCTUARY_DECORATIONS.length : sanctuaryDecorations.length,
        isOwner ? 22 : defeatedBosses.length,
        isOwner || demonVitalityUnlocked,
        equippedArmorId,
        sanctuaryExtras.activeBlessings,
        sanctuaryClockMs
      ),
    [
      effectiveSanctuaryRooms,
      isOwner,
      sanctuaryDecorations.length,
      defeatedBosses.length,
      demonVitalityUnlocked,
      equippedArmorId,
      sanctuaryExtras.activeBlessings,
      sanctuaryClockMs,
    ]
  );

  useEffect(() => {
    engineRef.current?.setSanctuaryBonuses(sanctuaryBonuses);
  }, [sanctuaryBonuses]);

  const raceUnlocked =
    isOwner ||
    selectedRace !== null ||
    allCleared.includes(6) ||
    (accountMode === 'guest' && guestWorld7Unlocked);

  useEffect(() => {
    engineRef.current?.setRace(selectedRace);
  }, [selectedRace]);

  // Outside-click & Escape listener for Top-Left Profile Menu dropdown
  useEffect(() => {
    if (!showTopLeftProfileMenu) return;
    const onPointerDown = (e: PointerEvent) => {
      if (
        topLeftProfileMenuRef.current &&
        !topLeftProfileMenuRef.current.contains(e.target as Node)
      ) {
        setShowTopLeftProfileMenu(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') setShowTopLeftProfileMenu(false);
    };
    window.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [showTopLeftProfileMenu]);

  // Open Race selection automatically right when clearing World 7 (id 6) and entering its portal!
  useEffect(() => {
    if (
      hud?.gameState === 'LEVEL_CLEAR' &&
      hud.levelIndex === 6 &&
      !isOwner &&
      (accountMode !== 'google' || progressLoadedRef.current)
    ) {
      if (accountMode === 'guest' && !guestWorld7Unlocked) {
        setGuestWorld7Unlocked(true);
        saveGuestRaceState(metaRef.current.selectedRace, true);
      }
      if (!selectedRace && !world7RacePromptedRef.current) {
        world7RacePromptedRef.current = true;
        audio.unlock();
        audio.playSfx('rankUp');
        setShowRaceModal(true);
      }
    }
  }, [hud?.gameState, hud?.levelIndex, selectedRace, isOwner, accountMode, guestWorld7Unlocked]);

  const handleConfirmRace = useCallback(
    async (nextRace: PlayerRaceId): Promise<void> => {
      const m = metaRef.current;
      const activeAuth =
        m.accountMode === 'google' ? (auth.currentUser ?? m.authUser ?? authUser) : null;
      const ownerAcc = m.accountMode === 'google' && isOwnerAccount(activeAuth);
      const isInitialSelection = m.selectedRace === null;
      const cost = ownerAcc ? 0 : isInitialSelection ? RACE_UNLOCK_COST : RACE_CHANGE_COST;
      if (!ownerAcc && m.diamonds < cost) {
        throw new Error('INSUFFICIENT_DIAMONDS');
      }
      if (m.selectedRace === nextRace) {
        setShowRaceModal(false);
        return;
      }

      const prevRace = m.selectedRace;
      let effectiveDiamonds = m.diamonds;
      let effectiveRace = prevRace;
      let nextDiamonds = ownerAcc ? m.diamonds : m.diamonds - cost;

      if (m.accountMode === 'google') {
        if (!activeAuth) {
          throw new Error('AUTH_REQUIRED');
        }
        if (!activeAuth.emailVerified) {
          throw new Error('EMAIL_UNVERIFIED');
        }

        let fallbackProgressData: Partial<UserProgressData> = {
          uid: activeAuth.uid,
          playerNumericId: m.playerNumericId,
          displayName: activeAuth.displayName || 'Aether Knight',
          nickname: m.nickname,
          diamonds: nextDiamonds,
          lifetimeDiamonds: m.lifetimeDiamonds,
          ownedSwords: m.ownedSwords,
          equippedSwordId: m.equippedSwordId,
          levelsCleared: m.persistedLevelsCleared,
          relicsFound: m.persistedRelicsFound,
          phase2Unlocked: m.persistedPhase2Unlocked,
          slainEnemies: m.slainEnemies,
          defeatedBosses: m.defeatedBosses,
          highScore: m.highScore,
          highestRankId: m.highestRankId,
          demonVitalityUnlocked: m.demonVitalityUnlocked,
          rankScore: m.rankScore,
          sanctuaryRooms: m.sanctuaryRooms,
          sanctuaryDecorations: m.sanctuaryDecorations,
          unlockedAchievements: m.unlockedAchievements,
          claimedAchievements: m.claimedAchievements,
          equippedTitle: m.equippedTitle,
          bestComboStreak: m.bestComboStreak,
          race: nextRace,
        };

        if (!progressLoadedRef.current) {
          const quickProgress = await readUserDocQuick(activeAuth.uid);
          if (quickProgress) {
            effectiveRace = isValidPlayerRace(quickProgress.race) ? quickProgress.race : prevRace;
            if (effectiveRace === nextRace) {
              metaRef.current.selectedRace = effectiveRace;
              setSelectedRace(effectiveRace);
              engineRef.current?.setRace(effectiveRace);
              setShowRaceModal(false);
              return;
            }
            const actualCost = ownerAcc
              ? 0
              : effectiveRace === null
              ? RACE_UNLOCK_COST
              : RACE_CHANGE_COST;
            effectiveDiamonds =
              typeof quickProgress.diamonds === 'number' ? quickProgress.diamonds : m.diamonds;
            if (!ownerAcc && effectiveDiamonds < actualCost) {
              throw new Error('INSUFFICIENT_DIAMONDS');
            }
            nextDiamonds = ownerAcc ? effectiveDiamonds : effectiveDiamonds - actualCost;
            fallbackProgressData = {
              ...fallbackProgressData,
              ...quickProgress,
              diamonds: nextDiamonds,
              race: nextRace,
            };
          }
        }

        savePendingRaceMarker(activeAuth.uid, {
          race: nextRace,
          fromRace: effectiveRace,
          diamonds: nextDiamonds,
          ts: Date.now(),
        });
        saveAccountIdentityCache(activeAuth.uid, {
          nickname: metaRef.current.nickname,
          race: nextRace,
        });

        try {
          await saveUserRace(activeAuth, nextRace, nextDiamonds, fallbackProgressData);
          clearPendingRaceMarker(activeAuth.uid);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (
            msg.includes('INSUFFICIENT_DIAMONDS') ||
            msg.includes('AUTH_REQUIRED') ||
            msg.includes('EMAIL_UNVERIFIED')
          ) {
            clearPendingRaceMarker(activeAuth.uid);
            throw err;
          }
          // Keep the chosen race persisted on the verified account locally while pending cloud sync retries
          console.warn('Cloud race sync deferred; keeping race on account until changed for 1,000 diamonds:', err);
        }
      } else {
        saveGuestRaceState(nextRace, true);
      }

      metaRef.current.diamonds = nextDiamonds;
      metaRef.current.selectedRace = nextRace;
      if (!ownerAcc) setDiamonds(nextDiamonds);
      setSelectedRace(nextRace);
      engineRef.current?.setRace(nextRace);
      audio.unlock();
      audio.playSfx('rankUp');

      if (m.accountMode === 'google' && activeAuth) {
        saveAccountIdentityCache(activeAuth.uid, {
          nickname: metaRef.current.nickname,
          race: nextRace,
        });
        if (progressLoadedRef.current) {
          saveAccountCloudCache(
            activeAuth.uid,
            buildFullProgressSnapshot(activeAuth, {
              diamonds: nextDiamonds,
              race: nextRace,
            })
          );
        }
        const hasOwnerPriv = ownerAcc || m.grantedOwnerRank;
        void syncLeaderboardEntry(activeAuth, {
          playerNumericId: m.playerNumericId,
          nickname: sanitizeNickname(
            metaRef.current.nickname,
            activeAuth.displayName || 'Aether Knight'
          ),
          rankId: hasOwnerPriv ? 'owner' : m.highestRankId,
          rankScore: m.rankScore,
          equippedTitle: m.equippedTitle,
          highestSwordRarity: getHighestSwordRarity(
            ownerAcc ? SWORDS.map((s) => s.id) : m.ownedSwords
          ),
          sanctuaryLevel: ownerAcc
            ? SANCTUARY_ROOMS.reduce((acc, r) => acc + r.maxLevel, 0)
            : Object.values(m.sanctuaryRooms).reduce((acc, v) => acc + v, 0),
          achievementsCount: ownerAcc ? ACHIEVEMENTS.length : m.unlockedAchievements.length,
          isOwnerBadge: hasOwnerPriv,
          race: nextRace,
        }).catch((err) => {
          console.error('Race leaderboard sync error:', err);
        });
      }

      setShowRaceModal(false);
    },
    [authUser, buildFullProgressSnapshot]
  );

  // Track best combo streak from live engine HUD
  useEffect(() => {
    if (!hud) return;
    if (hud.comboBest > bestComboStreak) {
      const nextCombo = hud.comboBest;
      metaRef.current.bestComboStreak = nextCombo;
      setBestComboStreak(nextCombo);
      persistProgress({ bestComboStreak: nextCombo });
    }
  }, [hud?.comboBest, bestComboStreak, persistProgress]);

  // Evaluate Achievements automatically
  const achievementEvalState: AchievementEvalState = useMemo(
    () => ({
      lifetimeDiamonds,
      currentDiamonds: diamonds,
      ownedSwords: effectiveOwnedSwords,
      levelsCleared: allCleared,
      relicsFound: allRelics,
      defeatedBosses,
      slainEnemies,
      phase2Unlocked: effectivePhase2Unlocked,
      sanctuaryTotalLevel: sanctuaryBonuses.totalRoomLevel,
      sanctuaryDecorations,
      bestComboStreak,
      highScore: Math.max(highScore, hud?.score ?? 0),
    }),
    [
      lifetimeDiamonds,
      diamonds,
      effectiveOwnedSwords,
      allCleared,
      allRelics,
      defeatedBosses,
      slainEnemies,
      effectivePhase2Unlocked,
      sanctuaryBonuses.totalRoomLevel,
      sanctuaryDecorations,
      bestComboStreak,
      highScore,
      hud?.score,
    ]
  );

  useEffect(() => {
    if (isOwner || accountMode === 'prompt') return;
    const newlyCompleted = ACHIEVEMENTS.filter(
      (ach) =>
        !unlockedAchievements.includes(ach.id) &&
        ach.getProgress(achievementEvalState).completed
    );
    if (newlyCompleted.length === 0) return;

    const merged = Array.from(
      new Set([...unlockedAchievements, ...newlyCompleted.map((a) => a.id)])
    );
    metaRef.current.unlockedAchievements = merged;
    setUnlockedAchievements(merged);
    persistProgress({ unlockedAchievements: merged });

    if (!skipRankToastOnHydrateRef.current) {
      audio.unlock();
      audio.playSfx('achievementUnlock');
      setAchievementBanner({
        achievement: newlyCompleted[0],
        extraCount: newlyCompleted.length - 1,
        key: Date.now(),
      });
    }
  }, [isOwner, accountMode, achievementEvalState, unlockedAchievements, persistProgress]);

  const unclaimedAchievementCount = useMemo(
    () =>
      isOwner
        ? 0
        : unlockedAchievements.filter((id) => !claimedAchievements.includes(id)).length,
    [isOwner, unlockedAchievements, claimedAchievements]
  );

  // Compute Player Rank Score & Highest Non-Demoting Rank
  const rankEvalInput: PlayerRankEvalInput = useMemo(
    () => ({
      lifetimeDiamonds,
      currentDiamonds: diamonds,
      ownedSwords: effectiveOwnedSwords,
      levelsCleared: allCleared,
      relicsFound: allRelics,
      defeatedBosses,
      slainEnemies,
      unlockedAchievements: effectiveUnlockedAchievements,
      sanctuaryTotalLevel: sanctuaryBonuses.totalRoomLevel,
      decorationsCount: isOwner ? SANCTUARY_DECORATIONS.length : sanctuaryDecorations.length,
      highScore: Math.max(highScore, hud?.score ?? 0),
      bestComboStreak,
      phase2Unlocked: effectivePhase2Unlocked,
      isOwner,
      grantedOwnerRank,
    }),
    [
      lifetimeDiamonds,
      diamonds,
      effectiveOwnedSwords,
      allCleared,
      allRelics,
      defeatedBosses,
      slainEnemies,
      effectiveUnlockedAchievements,
      sanctuaryBonuses.totalRoomLevel,
      sanctuaryDecorations.length,
      highScore,
      hud?.score,
      bestComboStreak,
      effectivePhase2Unlocked,
      isOwner,
      grantedOwnerRank,
    ]
  );

  const rankScore = useMemo(() => {
    const score = computeRankScore(rankEvalInput);
    metaRef.current.rankScore = score;
    return score;
  }, [rankEvalInput]);

  const currentRankId = useMemo(
    () => resolveHighestRank(highestRankId, rankEvalInput),
    [highestRankId, rankEvalInput]
  );

  useEffect(() => {
    if (accountMode === 'prompt') return;
    if (currentRankId !== highestRankId) {
      const shouldCelebrate =
        !skipRankToastOnHydrateRef.current &&
        currentRankId !== 'starter' &&
        PLAYER_RANKS[currentRankId].order > PLAYER_RANKS[highestRankId].order;

      metaRef.current.highestRankId = currentRankId;
      setHighestRankId(currentRankId);
      persistProgress({ highestRankId: currentRankId, rankScore });

      if (shouldCelebrate) {
        audio.unlock();
        audio.playSfx('rankUp');
        setRankUpBanner({ rankId: currentRankId, key: Date.now() });
      }
    }
    if (progressLoadedRef.current || accountMode === 'guest') {
      const timer = window.setTimeout(() => {
        skipRankToastOnHydrateRef.current = false;
      }, 600);
      return () => window.clearTimeout(timer);
    }
  }, [accountMode, currentRankId, highestRankId, rankScore, persistProgress]);

  // Live Zero-PII Global Leaderboard Synchronization (Google signed-in users)
  const highestSwordRarity = useMemo(
    () => getHighestSwordRarity(effectiveOwnedSwords),
    [effectiveOwnedSwords]
  );

  useEffect(() => {
    if (accountMode !== 'google' || !authUser || !progressLoadedRef.current) return;
    const syncTimer = window.setTimeout(() => {
      void syncLeaderboardEntry(authUser, {
        playerNumericId,
        nickname: sanitizeNickname(nickname, authUser.displayName || 'Aether Knight'),
        rankId: hasOwnerRank ? 'owner' : currentRankId,
        rankScore,
        equippedTitle,
        highestSwordRarity,
        sanctuaryLevel: sanctuaryBonuses.totalRoomLevel,
        achievementsCount: effectiveUnlockedAchievements.length,
        isOwnerBadge: hasOwnerRank,
        race: selectedRace ?? undefined,
      }).catch((err) => {
        console.error('Leaderboard sync error:', err);
      });
    }, 900);
    return () => window.clearTimeout(syncTimer);
  }, [
    accountMode,
    authUser,
    playerNumericId,
    nickname,
    hasOwnerRank,
    currentRankId,
    rankScore,
    equippedTitle,
    highestSwordRarity,
    sanctuaryBonuses.totalRoomLevel,
    effectiveUnlockedAchievements.length,
    selectedRace,
  ]);

  const bindHold = (code: string) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      engineRef.current?.setVirtualInput(code, true);
    },
    onPointerUp: () => engineRef.current?.setVirtualInput(code, false),
    onPointerLeave: () => engineRef.current?.setVirtualInput(code, false),
    onPointerCancel: () => engineRef.current?.setVirtualInput(code, false),
  });

  const effectiveIsOwnerHud = isOwner && !hud?.arena;
  const hpPct = effectiveIsOwnerHud ? 100 : hud ? Math.max(0, Math.min(100, (hud.hp / hud.maxHp) * 100)) : 100;
  const mpPct = effectiveIsOwnerHud ? 100 : hud ? Math.max(0, Math.min(100, (hud.mp / hud.maxMp) * 100)) : 100;

  useEffect(() => {
    if (hpPct >= prevHpPctRef.current) {
      prevHpPctRef.current = hpPct;
      setHpTrailPct(hpPct);
      return;
    }
    prevHpPctRef.current = hpPct;
    const timer = window.setTimeout(() => {
      setHpTrailPct(hpPct);
    }, 240);
    return () => window.clearTimeout(timer);
  }, [hpPct]);

  useEffect(() => {
    if (mpPct >= prevMpPctRef.current) {
      prevMpPctRef.current = mpPct;
      setMpTrailPct(mpPct);
      return;
    }
    prevMpPctRef.current = mpPct;
    const timer = window.setTimeout(() => {
      setMpTrailPct(mpPct);
    }, 200);
    return () => window.clearTimeout(timer);
  }, [mpPct]);

  const onTitleScreen = !hud || hud.gameState === 'TITLE_MENU';
  const isFullscreenTitle = onTitleScreen && isNativeFullscreen;

  const isHellMenu = activeMenuPhase === 2;

  return (
    <div
      className={`min-h-screen text-slate-100 flex flex-col relative overflow-x-hidden ${
        onTitleScreen
          ? isHellMenu
            ? 'bg-[radial-gradient(ellipse_at_top,_rgba(239,68,68,0.18)_0%,_rgba(124,45,18,0.22)_38%,_#080306_84%)] bg-[#080306]'
            : 'bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.14)_0%,_rgba(88,28,135,0.16)_38%,_#060913_82%)] bg-[#060913]'
          : 'bg-[#0b1021]'
      }`}
    >
      {/* Subtle ambient stage glow behind main menu viewport */}
      {onTitleScreen && !isFullscreenTitle && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div
            className={`absolute -top-28 left-1/4 w-[38rem] h-[22rem] rounded-full blur-3xl animate-aura-breath ${
              isHellMenu ? 'bg-rose-600/18' : 'bg-cyan-500/12'
            }`}
          />
          <div
            className={`absolute bottom-0 right-1/5 w-[36rem] h-[20rem] rounded-full blur-3xl animate-aura-breath ${
              isHellMenu ? 'bg-orange-500/16' : 'bg-amber-500/10'
            }`}
          />
        </div>
      )}

      {/* Clean Obsidian Top Bar (Windowed Title Menu only — Fullscreen & Gameplay expand 100% edge-to-edge) */}
      {onTitleScreen && !isFullscreenTitle && (
        <header
          className={`relative z-10 w-full border-b backdrop-blur-md shadow-[0_4px_24px_rgba(2,6,23,0.65)] ${
            isHellMenu ? 'border-orange-500/25 bg-[#0f0508]/92' : 'border-white/10 bg-[#070b18]/92'
          }`}
        >
          <div className="max-w-[1380px] mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-6">
            <div className="flex items-center gap-3 sm:gap-4 shrink-0">
              <button
                type="button"
                onClick={() => engineRef.current?.returnToTitle()}
                className={`font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-transparent bg-clip-text hover:brightness-110 transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  isHellMenu
                    ? 'bg-gradient-to-r from-amber-200 via-orange-400 to-rose-400'
                    : 'bg-gradient-to-r from-amber-200 via-amber-300 to-cyan-200'
                }`}
              >
                Shadow of Aether
              </button>
              {isOwner && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-400/35 bg-amber-500/10 text-xs text-amber-300 font-semibold whitespace-nowrap shrink-0">
                  <Crown className="w-3.5 h-3.5" />
                  <span>Owner</span>
                </span>
              )}
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={handleToggleMute}
                aria-label={muted ? t.audioTurnOn : t.audioTurnOff}
                className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/12 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:border-cyan-400/55 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
              >
                {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
                <span className="hidden sm:inline">{muted ? t.muted : t.audioLabel}</span>
              </button>
              <button
                type="button"
                onClick={toggleNativeFullscreen}
                aria-label={isNativeFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                className="aaa-btn-forged inline-flex items-center justify-center w-8 h-8 rounded-lg border border-white/12 bg-slate-900/90 text-slate-300 hover:text-white hover:border-cyan-400/55 cursor-pointer shrink-0"
              >
                {isNativeFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Starter Common Sword Gift Notification Toast */}
      {starterGiftBanner && (
        <div
          key={starterGiftBanner.key}
          role="status"
          className="fixed top-16 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-4 py-2.5 rounded-xl bg-slate-950/92 border border-amber-300/75 shadow-[0_0_28px_rgba(251,191,36,0.35)] flex items-center gap-2.5 animate-modal-reveal"
        >
          <Sword className="w-4 h-4 text-amber-300 shrink-0" />
          <div className="text-xs">
            <span className="text-amber-300 font-bold">{t.starterGiftLabel} </span>
            <span className="text-white font-semibold">{starterGiftBanner.sword.name}</span>
            <span className="text-slate-300"> (Common) {t.starterGiftSuffix}</span>
          </div>
        </div>
      )}

      {/* Achievement Unlocked Floating Celebration Banner */}
      {achievementBanner && (() => {
        const ach = achievementBanner.achievement;
        const meta = ACHIEVEMENT_DIFFICULTY_META[ach.difficulty];
        const achName =
          language === 'uz'
            ? ach.nameUz
            : language === 'ru'
            ? ach.nameRu
            : language === 'tr'
            ? ach.nameTr
            : ach.nameEn;
        return (
          <button
            key={achievementBanner.key}
            type="button"
            onClick={() => {
              audio.playSfx('ui');
              setAchievementBanner(null);
              setShowAchievementsModal(true);
            }}
            className={`fixed top-16 right-4 z-50 max-w-sm text-left px-4 py-3 rounded-xl border ${meta.borderClass} bg-gradient-to-r ${meta.badgeBg} backdrop-blur-md shadow-[0_12px_40px_rgba(0,0,0,0.85)] flex items-center gap-3 cursor-pointer hover:brightness-110 transition-all animate-modal-reveal`}
          >
            <div
              className="w-10 h-10 rounded-xl border flex items-center justify-center shrink-0"
              style={{ borderColor: `${meta.color}88`, backgroundColor: `${meta.color}20` }}
            >
              <Trophy className="w-5 h-5" style={{ color: meta.color }} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span
                  className="text-[9.5px] font-black uppercase tracking-widest"
                  style={{ color: meta.color }}
                >
                  {t.achievementUnlockedBanner} · {meta.label}
                </span>
              </div>
              <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                {achName}
                {achievementBanner.extraCount > 0 ? ` (+${achievementBanner.extraCount})` : ''}
              </div>
              <div className="text-[10px] text-amber-300 font-semibold mt-0.5">
                +{ach.reward.diamonds.toLocaleString()} ◆ · {t.claimRewardBtn} →
              </div>
            </div>
          </button>
        );
      })()}

      {/* Rank Ascension Floating Banner */}
      {rankUpBanner && (() => {
        const rk = PLAYER_RANKS[rankUpBanner.rankId];
        return (
          <div
            key={rankUpBanner.key}
            role="status"
            className={`fixed top-32 left-1/2 -translate-x-1/2 z-50 pointer-events-none px-5 py-3 rounded-2xl border-2 ${rk.borderClass} bg-gradient-to-r ${rk.badgeBg} backdrop-blur-md shadow-[0_0_50px_rgba(168,85,247,0.55)] flex items-center gap-3.5 animate-gacha-reveal`}
          >
            <RankCrest rankId={rk.id} size={44} />
            <div>
              <div
                className="text-[10px] font-black uppercase tracking-[0.2em]"
                style={{ color: rk.primaryColor }}
              >
                {t.rankUpBannerTitle}
              </div>
              <div className="font-display text-base sm:text-lg font-extrabold text-white tracking-wider uppercase">
                {rk.name} Rank
              </div>
            </div>
          </div>
        );
      })()}

      {/* Main Play Workspace */}
      <main
        className={`relative z-10 flex-1 w-full flex flex-col ${
          onTitleScreen && !isFullscreenTitle
            ? 'max-w-[1380px] mx-auto px-3 sm:px-5 py-2.5 gap-2 justify-center'
            : ''
        }`}
      >
        {/* Primary Game Viewport (Expands edge-to-edge in Fullscreen both for Main Menu and Gameplay!) */}
        <section
          className={
            onTitleScreen && !isFullscreenTitle
              ? `relative w-full aspect-video bg-slate-950 rounded-xl overflow-hidden border transition-shadow duration-300 ${
                  isHellMenu
                    ? 'border-orange-400/45 shadow-[0_32px_96px_-14px_rgba(220,38,38,0.48),0_0_0_1px_rgba(249,115,22,0.22),inset_0_1px_0_rgba(254,215,170,0.22)]'
                    : 'border-cyan-300/35 shadow-[0_32px_96px_-14px_rgba(8,145,178,0.44),0_0_0_1px_rgba(251,191,36,0.18),inset_0_1px_0_rgba(255,255,255,0.2)]'
                }`
              : 'fixed inset-0 z-30 w-screen h-screen bg-[#050812] flex items-center justify-center overflow-hidden'
          }
        >
          <canvas
            ref={canvasRef}
            width={WORLD_W * 3}
            height={WORLD_H * 3}
            className={
              isFullscreenTitle
                ? 'w-full h-full object-cover block'
                : onTitleScreen
                ? 'w-full h-full block'
                : 'w-full h-full object-contain block'
            }
          />

          {/* Dedicated 1 vs 1 ARENA Top HUD (Modeled after 1v1 PvP Colosseum Reference) */}
          {hud && hud.gameState !== 'TITLE_MENU' && hud.arena && (() => {
            const ar = hud.arena;
            const mins = Math.floor(ar.remainingSec / 60);
            const secs = ar.remainingSec % 60;
            const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
            const localRaceDef = hud.race ? getRaceDef(hud.race, language) : null;
            const rivalRaceDef = ar.rivalRace ? getRaceDef(ar.rivalRace, language) : null;
            const rivalSword = getSwordById(ar.rivalSwordId);
            const rivalHpPct = Math.max(0, Math.min(100, (ar.rivalHp / Math.max(1, ar.rivalMaxHp)) * 100));
            const rivalMpPct = Math.max(0, Math.min(100, (ar.rivalMp / Math.max(1, ar.rivalMaxMp)) * 100));

            return (
              <div
                aria-label="1 vs 1 Arena HUD"
                className="absolute top-2.5 inset-x-3 z-20 flex items-start justify-between gap-2 pointer-events-none select-none"
              >
                {/* Top-Left: Local Fighter Card */}
                <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-cyan-300/45 bg-[#080e22]/90 backdrop-blur-md px-2.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.7)] max-w-[260px] sm:max-w-[300px]">
                  <div className="w-11 h-11 rounded-lg overflow-hidden border border-cyan-300/60 shrink-0">
                    {hud.race ? (
                      <RacePortraitArtwork raceId={hud.race} compact className="w-full h-full" />
                    ) : (
                      <PixelPortrait kind="hero" size={44} />
                    )}
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-extrabold text-white truncate max-w-[110px]">
                        {ar.localNickname}
                      </span>
                      {ar.localRankId === 'owner' && (
                        <span className="px-1.5 py-0.2 rounded text-[8.5px] font-black uppercase border border-amber-300/75 bg-amber-500/20 text-amber-200">
                          OWNER
                        </span>
                      )}
                      {localRaceDef && (
                        <span
                          className="px-1.5 py-0.2 rounded text-[8.5px] font-black uppercase border"
                          style={{
                            color: localRaceDef.palette.primary,
                            borderColor: localRaceDef.palette.borderHex,
                            backgroundColor: localRaceDef.palette.darkBg,
                          }}
                        >
                          {localRaceDef.name}
                        </span>
                      )}
                    </div>
                    {/* HP Bar */}
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[9px] font-bold tabular-nums leading-none">
                        <span className="text-rose-300">HP</span>
                        <span className="text-white">{Math.ceil(hud.hp)}/{hud.maxHp}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-black/80 border border-rose-500/40 overflow-hidden">
                        <div
                          className="h-full bg-gradient-to-r from-rose-600 via-red-500 to-amber-300 transition-all duration-150"
                          style={{ width: `${Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100))}%` }}
                        />
                      </div>
                    </div>
                    {/* MP Bar */}
                    <div className="h-1.5 w-full rounded-full bg-black/75 border border-cyan-500/35 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-cyan-400 to-sky-300 transition-all duration-150"
                        style={{ width: `${Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Top-Center: 1 vs 1 ARENA + Timer + Controls */}
                <div className="pointer-events-auto flex flex-col items-center gap-1">
                  <div className="rounded-xl border border-amber-300/60 bg-[#0b091c]/92 backdrop-blur-md px-4 py-1.5 text-center shadow-[0_10px_32px_rgba(251,191,36,0.22)]">
                    <div className="text-[9.5px] font-black uppercase tracking-[0.22em] text-amber-300">
                      1 vs 1 ARENA
                    </div>
                    <div
                      className={`font-mono text-lg sm:text-xl font-black tabular-nums leading-tight ${
                        ar.suddenDeath
                          ? 'text-rose-400 animate-pulse'
                          : ar.remainingSec <= 30
                          ? 'text-amber-300'
                          : 'text-white'
                      }`}
                    >
                      {ar.suddenDeath ? 'SUDDEN DEATH' : clockStr}
                    </div>
                    <div className="text-[9.5px] text-cyan-200/90 font-semibold truncate max-w-[160px]">
                      {ar.arenaName}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={muted ? t.audioTurnOn : t.audioTurnOff}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#080d1e]/90 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
                    </button>
                    <button
                      type="button"
                      onClick={toggleNativeFullscreen}
                      aria-label={isNativeFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                      className="inline-flex items-center justify-center w-7 h-7 rounded-lg bg-[#080d1e]/90 border border-white/15 text-slate-300 hover:text-white cursor-pointer"
                    >
                      {isNativeFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.forfeitArenaDuel()}
                      className="px-2.5 py-1 rounded-lg bg-rose-950/90 hover:bg-rose-900 border border-rose-400/60 text-[10px] font-extrabold uppercase tracking-wider text-rose-100 cursor-pointer"
                    >
                      {t.forfeitDuelBtn}
                    </button>
                  </div>
                </div>

                {/* Top-Right: Rival Fighter Card */}
                <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-rose-400/45 bg-[#150819]/90 backdrop-blur-md px-2.5 py-2 shadow-[0_10px_28px_rgba(0,0,0,0.7)] max-w-[260px] sm:max-w-[300px]">
                  <div className="min-w-0 flex-1 space-y-1 text-right">
                    <div className="flex items-center justify-end gap-1.5 flex-wrap">
                      {rivalRaceDef && ar.rivalRace && (
                        <span
                          className="px-1.5 py-0.2 rounded text-[8.5px] font-black uppercase border"
                          style={{
                            color: rivalRaceDef.palette.primary,
                            borderColor: rivalRaceDef.palette.borderHex,
                            backgroundColor: rivalRaceDef.palette.darkBg,
                          }}
                        >
                          {rivalRaceDef.name}
                        </span>
                      )}
                      {ar.rivalRankId === 'owner' && (
                        <span className="px-1.5 py-0.2 rounded text-[8.5px] font-black uppercase border border-amber-300/75 bg-amber-500/20 text-amber-200">
                          OWNER
                        </span>
                      )}
                      <span className="text-[11px] font-extrabold text-white truncate max-w-[110px]">
                        {ar.rivalNickname}
                      </span>
                    </div>
                    <div className="space-y-0.5">
                      <div className="flex items-center justify-between text-[9px] font-bold tabular-nums leading-none">
                        <span className="text-white">{ar.rivalHp}/{ar.rivalMaxHp}</span>
                        <span className="text-rose-300">HP</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-black/80 border border-rose-500/40 overflow-hidden">
                        <div
                          className="h-full ml-auto bg-gradient-to-l from-rose-600 via-red-500 to-orange-400 transition-all duration-150"
                          style={{ width: `${rivalHpPct}%` }}
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[8.5px] text-amber-200/85 font-semibold truncate max-w-[95px]">
                        {rivalSword?.name || ''}
                      </span>
                      <div className="h-1.5 w-16 rounded-full bg-black/75 border border-cyan-500/35 overflow-hidden shrink-0">
                        <div
                          className="h-full ml-auto bg-gradient-to-l from-cyan-400 to-sky-300 transition-all duration-150"
                          style={{ width: `${rivalMpPct}%` }}
                        />
                      </div>
                    </div>
                  </div>
                  <div className="w-11 h-11 rounded-lg overflow-hidden border border-rose-400/60 shrink-0">
                    {ar.rivalRace ? (
                      <RacePortraitArtwork raceId={ar.rivalRace} compact className="w-full h-full" />
                    ) : (
                      <PixelPortrait kind="hero" size={44} />
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Compact Floating Top HUD Strip in Fullscreen Play Mode */}
          {hud && hud.gameState !== 'TITLE_MENU' && !hud.arena && (() => {
            const isHellHud = hud.phase === 2;
            const comboCritBonus = Math.min(18, Math.floor(hud.combatStreak / 3) * 6);
            return (
              <div
                aria-label="Hero Status"
                className="absolute top-2.5 inset-x-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none"
              >
                {/* Left: Realm, Relics, Diamonds & Equipped Sword */}
                <div
                  className={`pointer-events-auto relative overflow-hidden inline-flex flex-wrap items-center gap-2.5 backdrop-blur-md rounded-lg px-3.5 py-1.5 text-[11px] text-slate-200 border ${
                    isHellHud
                      ? 'aaa-hud-hell-plate border-orange-400/45'
                      : 'aaa-hud-plate border-cyan-300/30'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-4 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
                      isHellHud ? 'via-orange-300/75' : 'via-cyan-300/65'
                    }`}
                  />
                  <Sword
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: eqRarityMeta?.color ?? (isHellHud ? '#fb923c' : '#67e8f9') }}
                  />
                  <span className={`font-display font-bold tracking-wide truncate max-w-[165px] ${isHellHud ? 'text-orange-200' : 'text-amber-200'}`}>
                    {hud.levelName}
                  </span>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <span className="tabular-nums text-slate-300">
                    {t.relics}{' '}
                    <strong className={isHellHud ? 'text-orange-300' : 'text-amber-300'}>
                      {allRelics.length}/{LEVELS.length}
                    </strong>
                  </span>
                  <span aria-hidden="true" className="text-white/20">·</span>
                  <div className="relative inline-flex items-center gap-1">
                    <SpinningDiamondIcon size={14} />
                    <strong
                      key={String(diamondDisplay)}
                      className={`tabular-nums ${isHellHud ? 'text-orange-100' : 'text-cyan-100'} ${diamondGainBadge ? 'animate-diamond-pop text-cyan-200' : ''}`}
                    >
                      {diamondDisplay}
                    </strong>
                    {diamondGainBadge && (
                      <span
                        key={diamondGainBadge.key}
                        className="absolute -bottom-5 left-0 px-1.5 py-0.5 rounded bg-cyan-400 text-slate-950 text-[10px] font-extrabold shadow-[0_0_10px_#67e8f9] animate-diamond-pop pointer-events-none"
                      >
                        +{diamondGainBadge.amount}
                      </span>
                    )}
                  </div>
                  {eqSword && eqRarityMeta && (
                    <>
                      <span aria-hidden="true" className="text-white/20 hidden md:inline">·</span>
                      <span
                        className="hidden md:inline font-bold truncate max-w-[135px]"
                        style={{ color: eqRarityMeta.color }}
                      >
                        {eqSword.name}
                      </span>
                    </>
                  )}
                  {sanctuaryBonuses.activeBlessings.length > 0 && (
                    <>
                      <span aria-hidden="true" className="text-white/20 hidden lg:inline">·</span>
                      <span
                        className="hidden lg:inline-flex items-center gap-1 text-[10px] font-bold text-emerald-300"
                        title={sanctuaryBonuses.activeBlessings.join(', ')}
                      >
                        <Castle className="w-3 h-3 text-cyan-300" />
                        +{sanctuaryBonuses.activeBlessings.length}
                      </span>
                    </>
                  )}
                </div>

                {/* Right: Live Combat Streak + H & K Quick Cast + Mute + Fullscreen Toggle + Pause */}
                <div className="pointer-events-auto flex items-center gap-1.5">
                  {hud.gameState === 'PLAYING' && hud.combatStreak >= 2 && (
                    <div
                      key={hud.combatStreak}
                      className={`animate-combo-pop aaa-chamfer-plate pointer-events-none inline-flex items-center gap-1.5 px-3 py-1 border text-[11px] font-extrabold tracking-wider uppercase tabular-nums shadow-lg ${
                        hud.finisherReady
                          ? isHellHud
                            ? 'bg-gradient-to-r from-[#3a0718]/95 via-[#580c24]/95 to-[#240410]/95 border-orange-400/90 text-amber-200 animate-ult-ready'
                            : 'bg-gradient-to-r from-[#231144]/95 via-[#3b155f]/95 to-[#160a2c]/95 border-amber-300/90 text-amber-200 animate-ult-ready'
                          : isHellHud || hud.combatStreak >= 10
                          ? 'bg-gradient-to-r from-[#2c0612]/92 to-[#19050e]/92 border-rose-500/75 text-orange-200 shadow-[0_0_16px_rgba(244,63,94,0.35)]'
                          : 'bg-gradient-to-r from-[#0a1d36]/92 to-[#091224]/92 border-amber-400/70 text-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.28)]'
                      }`}
                    >
                      <span>{hud.combatStreak}x {hud.combatStreak >= 10 ? 'FURY' : 'HIT'}</span>
                      {hud.finisherReady && hud.finisherName ? (
                        <span className={`text-[9.5px] font-black ${isHellHud ? 'text-orange-300' : 'text-amber-300'}`}>
                          · [H] {hud.finisherName}
                        </span>
                      ) : comboCritBonus > 0 ? (
                        <span className={`text-[9.5px] font-bold ${isHellHud ? 'text-rose-300' : 'text-cyan-300'}`}>
                          +{comboCritBonus}% CRIT
                        </span>
                      ) : null}
                    </div>
                  )}

                  {spells.map((sp) => {
                    const isK = sp.id === 'void_cataclysm';
                    const isG = sp.id === 'sword_wave';
                    const isH = !isK && !isG;
                    const isFinisher = isH && hud.finisherReady && hud.gameState === 'PLAYING';
                    const enoughMp = !isK || effectiveIsOwnerHud || hud.mp >= sp.cost || hud.powerUpSeconds > 0;
                    const cdVal = isK ? (effectiveIsOwnerHud ? 0 : hud.skillKCooldown) : isG ? hud.skillGCooldown : 0;
                    const maxCd = isK ? 1.3 : isG ? 0.28 : 1;
                    const onCd = cdVal > 0;
                    const cdCurtainPct = onCd ? Math.min(100, Math.max(0, (cdVal / maxCd) * 100)) : 0;
                    return (
                      <button
                        key={sp.id}
                        type="button"
                        disabled={hud.gameState !== 'PLAYING' || (isK && (!enoughMp || onCd)) || (isG && onCd)}
                        onClick={(e) => {
                          (e.currentTarget as HTMLButtonElement).blur();
                          engineRef.current?.castSpellFromUi(sp.id);
                        }}
                        title={isFinisher && hud.finisherName ? `FINISHER: ${hud.finisherName} (${sp.keyHint})` : `${sp.label} (${sp.keyHint})`}
                        className={`aaa-btn-forged relative overflow-hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed backdrop-blur-md ${
                          isG
                            ? onCd
                              ? 'bg-slate-950/80 border-slate-700/80 text-slate-400'
                              : isHellHud
                              ? 'bg-orange-950/85 hover:bg-orange-900/90 border-amber-400/65 text-amber-200'
                              : 'bg-amber-950/80 hover:bg-amber-900/90 border-amber-400/65 text-amber-200'
                            : isH
                            ? isFinisher
                              ? isHellHud
                                ? 'bg-gradient-to-r from-rose-900/95 to-orange-900/95 border-orange-300 text-amber-200 animate-ult-ready'
                                : 'bg-gradient-to-r from-amber-900/95 to-fuchsia-900/95 border-amber-300 text-amber-200 animate-ult-ready'
                              : isHellHud
                              ? 'bg-rose-950/85 hover:bg-rose-900/90 border-orange-400/55 text-orange-200 disabled:opacity-45'
                              : 'bg-cyan-950/80 hover:bg-cyan-900/90 border-cyan-400/55 text-cyan-200 disabled:opacity-45'
                            : enoughMp && !onCd
                            ? isHellHud
                              ? 'bg-[#2a0715]/90 hover:bg-rose-900/90 border-rose-400/65 text-rose-200'
                              : 'bg-fuchsia-950/80 hover:bg-fuchsia-900/90 border-fuchsia-400/65 text-fuchsia-200'
                            : 'bg-slate-950/80 border-slate-700/80 text-slate-400'
                        }`}
                      >
                        {onCd && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/70 transition-[height] duration-75"
                            style={{ height: `${cdCurtainPct}%` }}
                          />
                        )}
                        {isK ? (
                          <Sparkles className="relative z-10 w-3 h-3" />
                        ) : isG ? (
                          <Flame className="relative z-10 w-3 h-3" />
                        ) : (
                          <Sword className="relative z-10 w-3 h-3" />
                        )}
                        <span className="relative z-10">{isFinisher ? `${sp.keyHint}★` : sp.keyHint}</span>
                        {onCd && <span className="relative z-10 text-[10px] tabular-nums text-rose-300">{cdVal.toFixed(1)}s</span>}
                      </button>
                    );
                  })}

                  <button
                    type="button"
                    disabled={hud.gameState !== 'PLAYING' || !hud.shiftDashReady}
                    onClick={(e) => {
                      (e.currentTarget as HTMLButtonElement).blur();
                      engineRef.current?.setVirtualInput('ShiftLeft', true);
                      window.setTimeout(() => engineRef.current?.setVirtualInput('ShiftLeft', false), 60);
                    }}
                    title={`${t.keyDash} (Shift)`}
                    className={`aaa-btn-forged relative overflow-hidden inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed backdrop-blur-md ${
                      hud.shiftDashReady
                        ? isHellHud
                          ? 'bg-rose-950/85 hover:bg-rose-900/90 border-rose-400/55 text-rose-200'
                          : 'bg-sky-950/80 hover:bg-sky-900/90 border-sky-400/55 text-sky-200'
                        : 'bg-slate-950/80 border-slate-700/80 text-slate-400'
                    }`}
                  >
                    {!hud.shiftDashReady && hud.shiftDashCooldown > 0 && (
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/70 transition-[height] duration-75"
                        style={{ height: `${Math.min(100, Math.max(0, (hud.shiftDashCooldown / 0.42) * 100))}%` }}
                      />
                    )}
                    <Wind className="relative z-10 w-3 h-3" />
                    <span className="relative z-10">Shift</span>
                    {!hud.shiftDashReady && hud.shiftDashCooldown > 0 && (
                      <span className="relative z-10 text-[10px] tabular-nums text-sky-300">{hud.shiftDashCooldown.toFixed(1)}s</span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleToggleMute}
                    aria-label={muted ? t.audioTurnOn : t.audioTurnOff}
                    className="aaa-btn-forged inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#080d1e]/88 border border-white/15 text-slate-300 hover:text-white hover:border-cyan-400/60 cursor-pointer backdrop-blur-md"
                  >
                    {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-sky-400" />}
                  </button>

                  <button
                    type="button"
                    onClick={toggleNativeFullscreen}
                    aria-label={isNativeFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
                    className="aaa-btn-forged inline-flex items-center justify-center w-8 h-8 rounded-lg bg-[#080d1e]/88 border border-white/15 text-slate-300 hover:text-white hover:border-cyan-400/60 cursor-pointer backdrop-blur-md"
                  >
                    {isNativeFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>

                  {(hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && (
                    <button
                      type="button"
                      onClick={() => engineRef.current?.togglePause()}
                      className={`aaa-btn-forged inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-slate-950 rounded-lg whitespace-nowrap shrink-0 cursor-pointer ${
                        isHellHud
                          ? 'bg-gradient-to-b from-orange-300 to-orange-500 border border-amber-200/80'
                          : 'bg-gradient-to-b from-amber-300 to-amber-500 border border-yellow-200/80'
                      }`}
                    >
                      {hud.gameState === 'PAUSED' ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
                      <span>{hud.gameState === 'PAUSED' ? t.resumeShort : t.pauseShort}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {/* Active Boss Confrontation Health & Shield Bar */}
          {hud?.gameState === 'PLAYING' && !hud.arena && hud.boss && hud.boss.active && !hud.boss.defeated && (
            <BossHudBar
              boss={hud.boss}
              isHellWorld={hud.phase === 2}
              crystalShieldLabel={t.crystalShield}
              shieldShatteredLabel={t.shieldShattered}
            />
          )}

          {/* Transient Unlock / Phase Banner */}
          {hud?.gameState === 'PLAYING' && hud.bannerText && (
            <div
              className={`absolute ${
                !hud.arena && hud.boss && hud.boss.active && !hud.boss.defeated ? 'top-28' : 'top-14'
              } z-20 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded text-xs font-semibold pointer-events-none whitespace-nowrap border ${
                hud.phase === 2
                  ? 'bg-[#14050b]/92 border-rose-400/75 text-orange-200 shadow-[0_0_16px_rgba(225,29,72,0.35)]'
                  : 'bg-slate-950/88 border-amber-400/70 text-amber-200'
              }`}
            >
              {hud.bannerText}
            </div>
          )}

          {/* Active Shield Indicator */}
          {hud?.gameState === 'PLAYING' && hud.shieldActive && (
            <div
              className={`absolute top-12 left-3 flex items-center gap-1.5 px-2.5 py-1 rounded text-[11px] font-semibold pointer-events-none border ${
                hud.phase === 2
                  ? 'bg-[#15050b]/85 border-orange-400/65 text-orange-300'
                  : 'bg-slate-950/80 border-amber-400/60 text-amber-300'
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{t.shieldActive}</span>
            </div>
          )}

          {/* COMPACT UNOBTRUSIVE BOTTOM-LEFT ARCANE GLASS HEALTH & AETHER VIAL HARNESS */}
          {hud && !hud.arena && (hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED' || hud.gameState === 'CUTSCENE') && (
            <div
              aria-label="Health and Aether Flasks"
              className={`absolute bottom-2.5 left-2.5 z-20 flex items-center gap-3 pointer-events-none select-none backdrop-blur-md rounded-xl px-2.5 py-1.5 border ${
                hud.phase === 2
                  ? 'aaa-hud-hell-plate border-orange-400/35'
                  : 'aaa-hud-plate border-white/15'
              }`}
            >
              {/* Health Round Glass Flask */}
              <div className="flex items-center gap-2">
                <div
                  className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full p-[1.5px] bg-gradient-to-b from-amber-300/80 via-amber-600/65 to-amber-950/90 shadow-[0_3px_14px_rgba(225,29,72,0.38)] ${
                    hpHitFlash
                      ? 'animate-orb-shake ring-2 ring-rose-400/90'
                      : hpPct <= 28 && hud.hp > 0
                      ? 'animate-low-hp-pulse ring-2 ring-rose-500/85 shadow-[0_0_16px_rgba(244,63,94,0.65)]'
                      : ''
                  }`}
                >
                  <div className="relative w-full h-full rounded-full overflow-hidden bg-[#16070d] shadow-[inset_0_3px_10px_rgba(0,0,0,0.9)]">
                    <div
                      className="absolute inset-x-0 bottom-0 h-full transition-transform duration-300 ease-out"
                      style={{ transform: `translateY(${100 - hpPct}%)` }}
                    >
                      <div className="absolute -top-[4px] left-0 w-[200%] h-[7px] animate-orb-wave opacity-90">
                        <svg viewBox="0 0 120 12" preserveAspectRatio="none" className="w-full h-full">
                          <path
                            d="M0 6 Q 15 0 30 6 T 60 6 T 90 6 T 120 6 L 120 12 L 0 12 Z"
                            fill="#fb7185"
                          />
                        </svg>
                      </div>
                      <div className="w-full h-full bg-gradient-to-b from-rose-500 via-red-600 to-rose-950 relative">
                        <span
                          className="absolute left-1.5 bottom-1 w-1 h-1 rounded-full bg-rose-200/75 animate-orb-bubble"
                          style={{ '--bubble-dur': '2.1s', '--bubble-delay': '0s' } as React.CSSProperties}
                        />
                      </div>
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_24%,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.08)_28%,rgba(0,0,0,0.48)_85%)]"
                    />
                  </div>
                </div>

                <div className="text-left drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] leading-none min-w-[48px]">
                  <div className="text-[8.5px] font-extrabold tracking-wider uppercase text-rose-300/95">
                    HP
                  </div>
                  <div className="text-[11px] font-bold tabular-nums text-white mt-0.5">
                    {effectiveIsOwnerHud ? '∞/∞' : `${Math.ceil(hud.hp)}/${hud.maxHp}`}
                  </div>
                  <div className="relative mt-1 h-1.5 w-14 rounded-full bg-black/70 overflow-hidden border border-rose-500/30">
                    <div
                      className="absolute inset-0 origin-left bg-amber-200/80 transition-transform duration-300 ease-out"
                      style={{
                        transform: `scaleX(${effectiveIsOwnerHud ? 1 : Math.max(0, Math.min(1, hpTrailPct / 100))})`,
                      }}
                    />
                    <div
                      className="absolute inset-0 origin-left bg-gradient-to-r from-rose-500 to-amber-300 transition-transform duration-150 ease-out"
                      style={{
                        transform: `scaleX(${effectiveIsOwnerHud ? 1 : Math.max(0, Math.min(1, hpPct / 100))})`,
                      }}
                    />
                  </div>
                </div>
              </div>

              <span aria-hidden="true" className="w-px h-7 bg-white/12" />

              {/* Aether Round Glass Flask */}
              <div className="flex items-center gap-2 pr-0.5">
                <div
                  className={`relative w-9 h-9 sm:w-10 sm:h-10 rounded-full p-[1.5px] ${
                    hud.powerUpSeconds > 0
                      ? 'bg-gradient-to-b from-amber-200 via-amber-400 to-amber-800 shadow-[0_3px_14px_rgba(251,191,36,0.45)]'
                      : 'bg-gradient-to-b from-cyan-300/80 via-sky-600/65 to-slate-900/90 shadow-[0_3px_14px_rgba(34,211,238,0.34)]'
                  } ${mpHitFlash ? 'animate-orb-shake ring-2 ring-cyan-300/90' : ''}`}
                >
                  <div className="relative w-full h-full rounded-full overflow-hidden bg-[#06101f] shadow-[inset_0_3px_10px_rgba(0,0,0,0.9)]">
                    <div
                      className="absolute inset-x-0 bottom-0 h-full transition-transform duration-300 ease-out"
                      style={{ transform: `translateY(${100 - mpPct}%)` }}
                    >
                      <div className="absolute -top-[4px] left-0 w-[200%] h-[7px] animate-orb-wave opacity-90">
                        <svg viewBox="0 0 120 12" preserveAspectRatio="none" className="w-full h-full">
                          <path
                            d="M0 6 Q 15 0 30 6 T 60 6 T 90 6 T 120 6 L 120 12 L 0 12 Z"
                            fill={hud.powerUpSeconds > 0 ? '#fde047' : '#67e8f9'}
                          />
                        </svg>
                      </div>
                      <div
                        className={`w-full h-full relative ${
                          hud.powerUpSeconds > 0
                            ? 'bg-gradient-to-b from-amber-300 via-amber-500 to-orange-900'
                            : 'bg-gradient-to-b from-cyan-400 via-sky-600 to-indigo-950'
                        }`}
                      >
                        <span
                          className="absolute left-1.5 bottom-1 w-1 h-1 rounded-full bg-cyan-100/80 animate-orb-bubble"
                          style={{ '--bubble-dur': '2.3s', '--bubble-delay': '0.2s' } as React.CSSProperties}
                        />
                      </div>
                    </div>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-full bg-[radial-gradient(circle_at_30%_24%,rgba(255,255,255,0.45)_0%,rgba(255,255,255,0.08)_28%,rgba(0,0,0,0.48)_85%)]"
                    />
                  </div>
                </div>

                <div className="text-left drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] leading-none min-w-[48px]">
                  <div className="text-[8.5px] font-extrabold tracking-wider uppercase text-cyan-300/95">
                    {hud.powerUpSeconds > 0 ? `Over ${hud.powerUpSeconds}s` : 'MP'}
                  </div>
                  <div className="text-[11px] font-bold tabular-nums text-white mt-0.5">
                    {effectiveIsOwnerHud ? '∞/∞' : `${Math.floor(hud.mp)}/${hud.maxMp}`}
                  </div>
                  <div className="relative mt-1 h-1.5 w-14 rounded-full bg-black/70 overflow-hidden border border-cyan-400/30">
                    <div
                      className="absolute inset-0 origin-left bg-sky-200/75 transition-transform duration-250 ease-out"
                      style={{
                        transform: `scaleX(${effectiveIsOwnerHud ? 1 : Math.max(0, Math.min(1, mpTrailPct / 100))})`,
                      }}
                    />
                    <div
                      className={`absolute inset-0 origin-left transition-transform duration-150 ease-out ${
                        hud.powerUpSeconds > 0
                          ? 'bg-gradient-to-r from-amber-300 to-orange-400'
                          : 'bg-gradient-to-r from-cyan-400 to-indigo-400'
                      }`}
                      style={{
                        transform: `scaleX(${effectiveIsOwnerHud ? 1 : Math.max(0, Math.min(1, mpPct / 100))})`,
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* IN-GAME BOTTOM RACE SKILL BAR (Q / F / E / R [ULT]) */}
          {hud && (hud.gameState === 'PLAYING' || hud.gameState === 'PAUSED') && hud.race && (() => {
            const activeHudRace = hud.race;
            const raceDef = getRaceDef(activeHudRace, language);
            const keys: RaceSkillKey[] = ['Q', 'F', 'E', 'R'];
            const activeUltSecs =
              hud.race === 'angel'
                ? hud.angelsGraceSeconds
                : hud.race === 'demon'
                ? hud.demonicFormSeconds
                : hud.race === 'hybrid'
                ? hud.balanceAuraSeconds
                : hud.shadowDomainSeconds;

            return (
              <div
                aria-label="Race Skills"
                className={`absolute left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#070412]/90 backdrop-blur-md border-2 shadow-[0_10px_32px_rgba(0,0,0,0.75)] pointer-events-auto select-none ${
                  showTouchControls ? 'bottom-16' : 'bottom-2'
                }`}
                style={{
                  borderColor: `${raceDef.palette.borderHex}99`,
                  boxShadow: `0 8px 28px rgba(0,0,0,0.72), 0 0 22px ${raceDef.palette.glow}28`,
                }}
              >
                <div
                  className="hidden sm:flex items-center gap-1.5 pr-2 border-r border-white/12 text-[10px] font-black uppercase tracking-wider"
                  style={{ color: raceDef.palette.primary }}
                >
                  <RaceCrownEmblem raceId={hud.race} className="w-6 h-3.5 shrink-0" />
                  <span>{raceDef.name}</span>
                </div>
                {keys.map((k) => {
                  const skill = raceDef.skills[k];
                  const cd =
                    k === 'Q'
                      ? hud.skillQCooldown
                      : k === 'F'
                      ? hud.skillFCooldown
                      : k === 'E'
                      ? hud.skillECooldown
                      : hud.skillRCooldown;
                  const onCd = cd > 0;
                  const cdPct = onCd ? Math.min(100, Math.max(0, (cd / Math.max(0.1, skill.cooldown)) * 100)) : 0;
                  const enoughMp = effectiveIsOwnerHud || hud.mp >= skill.mpCost || hud.powerUpSeconds > 0;
                  const isUltActive = k === 'R' && activeUltSecs > 0;
                  const disabled = hud.gameState !== 'PLAYING' || onCd || !enoughMp;

                  return (
                    <button
                      key={k}
                      type="button"
                      disabled={disabled}
                      onClick={(e) => {
                        (e.currentTarget as HTMLButtonElement).blur();
                        engineRef.current?.triggerRaceSkill(k);
                      }}
                      title={`${skill.name} (${k})${skill.isUltimate ? ` · ${t.ultimateTag}` : ''} — ${skill.desc}`}
                      className={`aaa-btn-forged relative overflow-hidden flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-left transition-all cursor-pointer disabled:cursor-not-allowed ${
                        isUltActive
                          ? 'bg-amber-950/92 border-amber-300 animate-ult-ready'
                          : disabled
                          ? 'bg-slate-950/85 border-slate-700/75 opacity-65'
                          : skill.isUltimate
                          ? 'bg-slate-900/95 border-amber-400/60 hover:border-amber-300 shadow-[0_0_14px_rgba(251,191,36,0.22)] active:scale-95'
                          : 'bg-slate-900/95 border-white/20 hover:border-purple-300/80 active:scale-95'
                      }`}
                    >
                      {onCd && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/75 transition-[height] duration-75"
                          style={{ height: `${cdPct}%` }}
                        />
                      )}
                      <span
                        className="relative z-10 w-5 h-5 rounded flex items-center justify-center font-mono text-[11px] font-black border shrink-0"
                        style={{
                          color: skill.isUltimate ? '#fef08a' : raceDef.palette.primary,
                          borderColor: skill.isUltimate ? 'rgba(251,191,36,0.75)' : `${raceDef.palette.primary}88`,
                          backgroundColor: 'rgba(5, 8, 20, 0.94)',
                        }}
                      >
                        {k}
                      </span>
                      <div className="relative z-10 leading-none min-w-0">
                        <div className="flex items-center gap-1">
                          <RaceSkillGlyph
                            raceId={activeHudRace}
                            skillKey={k}
                            color={skill.isUltimate ? '#fde047' : raceDef.palette.primary}
                            size={11}
                          />
                          <span className="text-[10px] font-extrabold text-white truncate max-w-[74px] hidden md:inline">
                            {skill.name}
                          </span>
                          {skill.isUltimate && (
                            <span className="px-1 py-0.2 rounded bg-amber-400/25 border border-amber-300/65 text-[8px] font-black uppercase text-amber-200">
                              ULT
                            </span>
                          )}
                        </div>
                        <div className="text-[9px] tabular-nums font-bold mt-0.5">
                          {isUltActive ? (
                            <span className="text-amber-300">{activeUltSecs.toFixed(1)}s</span>
                          ) : onCd ? (
                            <span className="text-rose-300">{cd.toFixed(1)}s</span>
                          ) : (
                            <span className="text-cyan-300">{effectiveIsOwnerHud ? '∞' : `${skill.mpCost} MP`}</span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            );
          })()}

          {/* EPIC AAA OBSIDIAN-AETHER / PHASE 2 HELL MAIN MENU OVERLAY */}
          {(!hud || hud.gameState === 'TITLE_MENU') && (
            <div className="absolute inset-0 flex flex-col justify-between p-4 sm:p-6 pointer-events-auto overflow-hidden">
              {/* Subtle top specular highlight & drifting ember sparks */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
                  isHellMenu ? 'via-orange-400/75' : 'via-cyan-300/60'
                }`}
              />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                {(isHellMenu
                  ? [
                      { left: '8%', bottom: '8%', color: 'bg-orange-400', dur: '4.4s', delay: '0s', size: 'w-1.5 h-1.5' },
                      { left: '16%', bottom: '4%', color: 'bg-rose-400', dur: '5.3s', delay: '0.7s', size: 'w-1.5 h-1.5' },
                      { left: '28%', bottom: '10%', color: 'bg-amber-300', dur: '4.1s', delay: '1.4s', size: 'w-1.5 h-1.5' },
                      { left: '42%', bottom: '6%', color: 'bg-orange-300', dur: '5.1s', delay: '0.4s', size: 'w-1 h-1' },
                      { left: '66%', bottom: '9%', color: 'bg-rose-500', dur: '4.7s', delay: '1.1s', size: 'w-1.5 h-1.5' },
                      { left: '82%', bottom: '12%', color: 'bg-amber-400', dur: '5.8s', delay: '2.0s', size: 'w-1.5 h-1.5' },
                      { left: '92%', bottom: '6%', color: 'bg-orange-400', dur: '4.6s', delay: '1.7s', size: 'w-1 h-1' },
                    ]
                  : [
                      { left: '8%', bottom: '8%', color: 'bg-cyan-300', dur: '5.5s', delay: '0s', size: 'w-1.5 h-1.5' },
                      { left: '18%', bottom: '4%', color: 'bg-amber-300', dur: '6.8s', delay: '1.1s', size: 'w-1 h-1' },
                      { left: '29%', bottom: '10%', color: 'bg-sky-300', dur: '4.9s', delay: '2.2s', size: 'w-1.5 h-1.5' },
                      { left: '44%', bottom: '6%', color: 'bg-amber-200', dur: '6.2s', delay: '0.6s', size: 'w-1 h-1' },
                      { left: '72%', bottom: '8%', color: 'bg-cyan-200', dur: '5.8s', delay: '1.8s', size: 'w-1.5 h-1.5' },
                      { left: '86%', bottom: '12%', color: 'bg-rose-300', dur: '7.1s', delay: '2.7s', size: 'w-1 h-1' },
                    ]
                ).map((sp, sIdx) => (
                  <span
                    key={sIdx}
                    className={`absolute rounded-full menu-ember ${sp.color} ${sp.size} shadow-[0_0_8px_currentColor]`}
                    style={
                      {
                        left: sp.left,
                        bottom: sp.bottom,
                        '--ember-dur': sp.dur,
                        '--ember-delay': sp.delay,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>

              {/* Top Row: Top-Left Google-Only Profile Crest + Sculpted Heroic Title Lockup (Left) + Obsidian Glass Status Console (Right) */}
              <div className="relative z-10 flex items-start justify-between gap-4">
                <div className="flex flex-col items-start gap-2 min-w-0">
                  {/* Top-Left Corner Profile & Race Menu — Google Profile Dropdown OR Guest Race Crest */}
                  {accountMode === 'google' && authUser ? (() => {
                    const rankDef = PLAYER_RANKS[currentRankId] ?? PLAYER_RANKS.starter;
                    const activeRaceDef = selectedRace ? getRaceDef(selectedRace, language) : null;
                    return (
                      <div ref={topLeftProfileMenuRef} className="relative">
                        <button
                          type="button"
                          onClick={() => {
                            audio.unlock();
                            audio.playSfx('ui');
                            setShowTopLeftProfileMenu((prev) => !prev);
                          }}
                          className={`group/prof inline-flex items-center gap-2.5 px-2.5 py-1.5 rounded-xl border ${rankDef.borderClass} bg-gradient-to-r ${rankDef.badgeBg} backdrop-blur-md shadow-[0_10px_28px_rgba(2,6,23,0.75)] hover:brightness-115 active:scale-[0.985] transition-all cursor-pointer`}
                          title={t.profileMenuLabel}
                        >
                          <RankCrest rankId={currentRankId} size={30} />
                          <div className="text-left leading-tight min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="text-[11px] font-extrabold text-white truncate max-w-[130px]">
                                {nickname}
                              </span>
                              <span
                                className="px-1.5 py-0.2 rounded text-[8.5px] font-black uppercase tracking-wider border"
                                style={{
                                  color: rankDef.primaryColor,
                                  borderColor: `${rankDef.primaryColor}66`,
                                  backgroundColor: `${rankDef.primaryColor}18`,
                                }}
                              >
                                {rankDef.name}
                              </span>
                              {activeRaceDef && selectedRace && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8.5px] font-black uppercase tracking-wider border"
                                  style={{
                                    color: activeRaceDef.palette.primary,
                                    borderColor: activeRaceDef.palette.borderHex,
                                    backgroundColor: activeRaceDef.palette.darkBg,
                                  }}
                                >
                                  <RaceCrownEmblem raceId={selectedRace} className="w-4 h-2.5" />
                                  {activeRaceDef.name}
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-[9px] text-slate-300/90 mt-0.5">
                              <span className="font-mono font-bold text-cyan-200 tracking-wider">
                                ID: {formatPlayerId(isOwner ? 1 : playerNumericId)}
                              </span>
                              <span aria-hidden="true" className="text-slate-500">·</span>
                              <span className="tabular-nums font-semibold" style={{ color: rankDef.primaryColor }}>
                                {rankScore.toLocaleString()} {t.rankScoreShort}
                              </span>
                            </div>
                          </div>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-slate-300 transition-transform shrink-0 ${
                              showTopLeftProfileMenu ? 'rotate-180 text-white' : ''
                            }`}
                          />
                        </button>

                        {showTopLeftProfileMenu && (
                          <div className="absolute left-0 top-full mt-1.5 w-68 rounded-xl border border-purple-400/50 bg-[#0b0818]/96 backdrop-blur-xl shadow-[0_18px_48px_rgba(0,0,0,0.85)] p-1.5 space-y-1 z-40">
                            <button
                              type="button"
                              onClick={() => {
                                audio.playSfx('ui');
                                setShowTopLeftProfileMenu(false);
                                setShowProfileModal(true);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-purple-500/20 text-xs font-bold text-white transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2">
                                <UserCheck className="w-4 h-4 text-cyan-300" />
                                <span>{t.openProfileRankBtn}</span>
                              </span>
                              <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                audio.playSfx('ui');
                                setShowTopLeftProfileMenu(false);
                                setShowRaceModal(true);
                              }}
                              className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left hover:bg-purple-500/20 text-xs font-bold text-white transition-colors cursor-pointer"
                            >
                              <span className="inline-flex items-center gap-2 min-w-0">
                                {!raceUnlocked ? (
                                  <Lock className="w-4 h-4 text-amber-300 shrink-0" />
                                ) : selectedRace ? (
                                  <RaceCrownEmblem raceId={selectedRace} className="w-5 h-3 shrink-0" />
                                ) : (
                                  <Sparkles className="w-4 h-4 text-purple-300 shrink-0" />
                                )}
                                <span className="truncate">
                                  {!raceUnlocked
                                    ? t.world7RequiredTag
                                    : selectedRace
                                    ? isOwner
                                      ? t.raceSystemTitle
                                      : t.changeRaceBtn
                                    : isOwner
                                    ? t.raceSystemTitle
                                    : t.unlockRaceBtn}
                                </span>
                              </span>
                              {activeRaceDef && selectedRace && (
                                <span
                                  className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-black uppercase border shrink-0"
                                  style={{
                                    color: activeRaceDef.palette.primary,
                                    borderColor: activeRaceDef.palette.borderHex,
                                    backgroundColor: activeRaceDef.palette.darkBg,
                                  }}
                                >
                                  {activeRaceDef.name}
                                </span>
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })() : accountMode === 'guest' && raceUnlocked ? (() => {
                    const activeRaceDef = selectedRace ? getRaceDef(selectedRace, language) : null;
                    return (
                      <button
                        type="button"
                        onClick={() => {
                          audio.unlock();
                          audio.playSfx('ui');
                          setShowRaceModal(true);
                        }}
                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-purple-400/55 bg-slate-950/85 backdrop-blur-md text-xs font-extrabold text-white shadow-[0_8px_24px_rgba(0,0,0,0.65)] hover:border-purple-300 cursor-pointer"
                      >
                        {selectedRace ? (
                          <RaceCrownEmblem raceId={selectedRace} className="w-6 h-3.5 shrink-0" />
                        ) : (
                          <Sparkles className="w-4 h-4 text-purple-300" />
                        )}
                        <span>
                          {activeRaceDef ? `${activeRaceDef.name} · ${t.changeRaceBtn}` : t.unlockRaceBtn}
                        </span>
                      </button>
                    );
                  })() : null}

                  <div className="select-none w-fit animate-title-reveal">
                    {isHellMenu && (
                      <div className="inline-flex items-center gap-1.5 mb-1 px-2.5 py-0.5 rounded-md bg-gradient-to-r from-rose-950/90 via-orange-950/85 to-rose-950/90 border border-orange-400/65 text-[10px] font-extrabold tracking-[0.18em] text-orange-200 uppercase shadow-[0_0_18px_rgba(249,115,22,0.45)]">
                        <Flame className="w-3 h-3 text-orange-400 drop-shadow-[0_0_6px_rgba(251,146,60,0.85)]" />
                        <span>{t.hellMenuLabel}</span>
                      </div>
                    )}
                    <div className="relative inline-flex items-center gap-2 sm:gap-3">
                      <h1
                        className={`flex items-center gap-2 sm:gap-3 font-display font-extrabold text-lg sm:text-2xl md:text-[30px] tracking-[0.06em] text-white uppercase whitespace-nowrap ${
                          isHellMenu
                            ? 'drop-shadow-[0_4px_22px_rgba(239,68,68,0.8)]'
                            : 'drop-shadow-[0_4px_20px_rgba(34,211,238,0.65)]'
                        }`}
                      >
                        <span
                          className={`bg-clip-text text-transparent ${
                            isHellMenu
                              ? 'bg-gradient-to-b from-amber-100 via-orange-300 to-rose-500'
                              : 'bg-gradient-to-b from-white via-cyan-100 to-sky-300'
                          }`}
                        >
                          SHADOW
                        </span>

                        <span className="relative inline-flex items-center justify-center w-8 h-10 sm:w-10 sm:h-12 shrink-0">
                          <svg
                            viewBox="0 0 44 44"
                            className={`absolute inset-0 w-full h-full animate-emblem-rotate ${
                              isHellMenu ? 'text-orange-400/75' : 'text-cyan-300/60'
                            }`}
                            aria-hidden="true"
                          >
                            <circle
                              cx="22"
                              cy="22"
                              r="19"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="1.2"
                              strokeDasharray="5 4"
                            />
                            <polygon
                              points="22,3 25,8 19,8"
                              fill={isHellMenu ? '#fb923c' : '#fde047'}
                            />
                          </svg>
                          <svg
                            viewBox="0 0 24 32"
                            className={`relative w-5 h-7 sm:w-7 sm:h-9 animate-flame-float ${
                              isHellMenu
                                ? 'text-orange-300 drop-shadow-[0_0_20px_rgba(249,115,22,0.98)]'
                                : 'text-cyan-200 drop-shadow-[0_0_18px_rgba(56,189,248,0.98)]'
                            }`}
                            aria-hidden="true"
                          >
                            <path
                              fill="currentColor"
                              d="M12 1C12 6 6 9 7 15C5 13 4 10 5 8C2 12 2 19 6 24C8 27 11 30 12 31C14 29 18 26 20 22C23 16 20 9 15 6C16 9 15 12 13 13C14 8 13 4 12 1ZM12 17L15 21L12 25L9 21L12 17Z"
                            />
                          </svg>
                        </span>

                        <span
                          className={`bg-clip-text text-transparent ${
                            isHellMenu
                              ? 'bg-gradient-to-b from-amber-100 via-rose-300 to-amber-400'
                              : 'bg-gradient-to-b from-white via-amber-100 to-amber-300'
                          }`}
                        >
                          {isHellMenu ? 'OF HELL' : 'OF AETHER'}
                        </span>
                      </h1>
                    </div>

                    {/* Ornamental Forged Divider Line with Sweeping Light Gleam */}
                    <div className="relative mt-1 flex items-center gap-2">
                      <SpinningDiamondIcon size={13} className="shrink-0" />
                      <div
                        className={`relative h-[2px] flex-1 overflow-hidden bg-gradient-to-r to-transparent ${
                          isHellMenu
                            ? 'from-orange-400 via-rose-500/95 shadow-[0_0_14px_rgba(249,115,22,0.9)]'
                            : 'from-cyan-300 via-amber-300/90 shadow-[0_0_12px_rgba(34,211,238,0.85)]'
                        }`}
                      >
                        <div className="absolute inset-y-0 w-16 bg-gradient-to-r from-transparent via-white to-transparent menu-sheen-bar" />
                      </div>
                    </div>
                    <p
                      className={`mt-1 text-[10px] sm:text-xs tracking-[0.18em] font-medium drop-shadow-[0_2px_8px_rgba(5,4,14,0.98)] ${
                        isHellMenu ? 'text-orange-100/90' : 'text-cyan-100/85'
                      }`}
                    >
                      {t.tagline}
                    </p>
                  </div>
                </div>

                {/* Top-Right Sculpted Obsidian Armory & Balance Card + Fullscreen Controls */}
                <div className="flex items-center gap-2.5 shrink-0">
                  {isFullscreenTitle && (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleToggleMute}
                        aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                        className="aaa-btn-forged inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/15 bg-[#070b18]/85 backdrop-blur-md text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                      >
                        {muted ? <VolumeX className="w-4 h-4 text-rose-400" /> : <Volume2 className="w-4 h-4 text-sky-400" />}
                      </button>
                      <button
                        type="button"
                        onClick={toggleNativeFullscreen}
                        aria-label="Exit Fullscreen"
                        className="aaa-btn-forged inline-flex items-center justify-center w-9 h-9 rounded-xl border border-white/15 bg-[#070b18]/85 backdrop-blur-md text-slate-200 hover:border-cyan-400/60 cursor-pointer"
                      >
                        <Minimize2 className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                  <div
                    className={`flex items-center gap-2 sm:gap-3 px-3 sm:px-3.5 py-2 rounded-xl border backdrop-blur-md shadow-[0_12px_32px_rgba(2,6,23,0.7),inset_0_1px_0_rgba(255,255,255,0.16)] shrink-0 ${
                      isHellMenu
                        ? 'border-orange-500/35 bg-[#160609]/84'
                        : 'border-white/15 bg-[#070b18]/80'
                    }`}
                  >
                    <div className="relative flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          audio.unlock();
                          audio.playSfx('ui');
                          setShowGachaModal(true);
                        }}
                        className="inline-flex items-center gap-2 group cursor-pointer"
                        title={t.gacha}
                      >
                        <SpinningDiamondIcon size={19} />
                        <div className="text-left leading-tight">
                          <div className="text-xs font-extrabold tabular-nums text-white group-hover:text-cyan-200 transition-colors">
                            {diamondDisplay}
                          </div>
                          <div className="text-[9px] uppercase tracking-wider text-cyan-300/80">
                            {t.diamonds}
                          </div>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          audio.unlock();
                          audio.playSfx('ui');
                          setShowDiamondShopModal(true);
                        }}
                        aria-label={t.buyDiamondsTitle}
                        title={t.buyDiamondsTitle}
                        className="group/shop relative inline-flex items-center justify-center w-6 h-6 rounded-md border border-cyan-300/45 bg-gradient-to-br from-cyan-500/22 to-amber-400/15 hover:from-cyan-400/35 hover:to-amber-300/30 hover:border-cyan-200 text-cyan-200 hover:text-white shadow-[0_0_12px_rgba(34,211,238,0.24)] transition-all duration-150 cursor-pointer active:scale-95"
                      >
                        <ChevronRight className="w-3.5 h-3.5 group-hover/shop:translate-x-0.5 transition-transform" />
                      </button>

                      {diamondGainBadge && (
                        <span
                          key={diamondGainBadge.key}
                          className="absolute -bottom-6 left-0 px-2 py-0.5 rounded-full bg-cyan-300 text-slate-950 text-[10px] font-extrabold shadow-[0_0_12px_#67e8f9] animate-diamond-pop pointer-events-none whitespace-nowrap"
                        >
                          +{diamondGainBadge.amount.toLocaleString()}
                        </span>
                      )}
                    </div>

                  {eqSword && eqRarityMeta && (
                    <>
                      <span aria-hidden="true" className="hidden sm:inline-block w-px h-7 bg-white/12" />
                      <button
                        type="button"
                        onClick={() => {
                          audio.unlock();
                          audio.playSfx('ui');
                          setShowSwordsModal(true);
                        }}
                        className="hidden sm:inline-flex items-center gap-2 group cursor-pointer"
                        title={t.openArmoryTitle}
                      >
                        <SwordArt sword={eqSword} size={26} animate />
                        <div className="text-left leading-tight">
                          <div
                            className="text-[11px] font-bold truncate max-w-[130px] group-hover:brightness-125 transition-all"
                            style={{ color: eqRarityMeta.color }}
                          >
                            {eqSword.name}
                          </div>
                          <div className="text-[9px] text-amber-300/90 tabular-nums">
                            +{eqSword.damageBonus} DMG · {eqRarityMeta.label}
                          </div>
                        </div>
                      </button>
                    </>
                  )}
                  </div>
                </div>
              </div>

              {/* Center Workspace: Left Nav Rail + Right Sanctuary / Achievements / Global Rank Dock */}
              <div className="relative z-10 flex items-center justify-between gap-4 my-auto">
                <nav
                  aria-label="Main Menu"
                  className="flex flex-col items-start gap-1.5 sm:gap-2 w-64 sm:w-[300px]"
                >
                  {menuItems.map((item, idx) => {
                    const active = menuIndex === idx;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onMouseEnter={() => {
                          if (menuIndex !== idx) {
                            setMenuIndex(idx);
                            audio.unlock();
                            audio.playSfx('uiHover');
                          }
                        }}
                        onFocus={() => setMenuIndex(idx)}
                        onClick={item.onClick}
                        style={{ animationDelay: `${idx * 50}ms` }}
                        className={`group relative w-full text-left cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 ${
                          isHellMenu ? 'focus-visible:ring-orange-300/80' : 'focus-visible:ring-cyan-300/80'
                        } transition-[transform,filter,opacity] duration-150 ease-out active:scale-[0.985] animate-menu-item ${
                          active ? 'translate-x-2.5' : 'hover:translate-x-1.5'
                        }`}
                      >
                        {/* Outer Radiant Glow Aura when Active */}
                        <span
                          aria-hidden="true"
                          className={`pointer-events-none absolute -inset-1 blur-md transition-opacity duration-200 ${
                            isHellMenu
                              ? active
                                ? 'bg-gradient-to-r from-orange-500/70 via-rose-600/45 to-transparent opacity-100'
                                : 'opacity-20 group-hover:opacity-75 bg-gradient-to-r from-orange-500/45 via-rose-600/25 to-transparent'
                              : active
                              ? item.primary
                                ? 'bg-gradient-to-r from-cyan-400/60 via-sky-400/35 to-transparent opacity-100'
                                : item.isOwnerAction
                                ? 'bg-gradient-to-r from-amber-400/55 via-yellow-400/25 to-transparent opacity-100'
                                : 'bg-gradient-to-r from-amber-300/45 via-cyan-400/25 to-transparent opacity-100'
                              : 'opacity-0 group-hover:opacity-60 bg-gradient-to-r from-cyan-400/30 to-transparent'
                          }`}
                        />

                        {/* Chamfered Forged Plate */}
                        <div
                          className={`relative overflow-hidden ${
                            item.primary ? 'aaa-chamfer-primary py-2 sm:py-2.5 px-4' : 'aaa-chamfer-plate py-1.5 sm:py-1.5 px-3.5 sm:px-4'
                          } border transition-all duration-150 flex items-center justify-between gap-2.5 backdrop-blur-md ${
                            isHellMenu
                              ? active
                                ? item.primary
                                  ? 'aaa-hell-fire-btn bg-gradient-to-r from-[#6c1614]/96 via-[#461015]/94 to-[#180509]/92 border-orange-300/95 text-white'
                                  : item.isOwnerAction
                                  ? 'aaa-hell-fire-btn bg-gradient-to-r from-[#57270e]/95 via-[#351314]/92 to-[#140508]/90 border-amber-300/90 text-amber-100'
                                  : 'aaa-hell-fire-btn bg-gradient-to-r from-[#52121a]/95 via-[#310d17]/94 to-[#140509]/90 border-orange-400/90 text-orange-50'
                                : item.badgeCount > 0
                                ? 'bg-gradient-to-r from-[#451710]/90 via-[#280b10]/86 to-[#110408]/78 border-amber-400/70 text-amber-100 hover:border-orange-300'
                                : 'bg-gradient-to-r from-[#26090e]/88 via-[#1b070c]/82 to-[#0b0306]/72 border-orange-500/40 text-orange-100/90 hover:border-orange-400/80 hover:text-white shadow-[inset_0_1px_0_rgba(251,146,60,0.2)]'
                              : active
                              ? item.primary
                                ? 'bg-gradient-to-r from-[#0e3f5e]/96 via-[#12294b]/94 to-[#0a1328]/90 border-cyan-300/95 text-white shadow-[inset_0_1px_0_rgba(224,242,254,0.6),inset_0_-2px_0_rgba(6,182,212,0.35)]'
                                : item.isOwnerAction
                                ? 'bg-gradient-to-r from-[#3a2611]/95 via-[#221a30]/92 to-[#0d1022]/88 border-amber-300/90 text-amber-100 shadow-[inset_0_1px_0_rgba(254,240,138,0.5)]'
                                : 'bg-gradient-to-r from-[#281b38]/95 via-[#171834]/94 to-[#0b0f21]/88 border-amber-300/85 text-amber-50 shadow-[inset_0_1px_0_rgba(253,224,71,0.42)]'
                              : item.badgeCount > 0
                              ? 'bg-gradient-to-r from-[#2b1b12]/90 via-[#16152c]/86 to-[#090d1a]/75 border-amber-400/70 text-amber-100 hover:border-amber-300'
                              : item.isOwnerAction
                              ? 'bg-gradient-to-r from-[#241b12]/88 via-[#141428]/84 to-[#090d1a]/70 border-amber-400/50 text-amber-100 hover:border-amber-300'
                              : 'bg-gradient-to-r from-[#0a1021]/88 via-[#0d152a]/80 to-[#070b17]/68 border-white/15 text-slate-200 hover:border-cyan-300/55 hover:text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                          }`}
                        >
                          {isHellMenu && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] aaa-hell-flame-crest bg-gradient-to-r from-amber-300/70 via-orange-500/85 to-rose-500/70"
                            />
                          )}

                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-0 top-0 h-px ${
                              isHellMenu
                                ? active
                                  ? 'bg-gradient-to-r from-amber-200/90 via-orange-300/75 to-transparent'
                                  : 'bg-gradient-to-r from-orange-400/45 via-rose-500/20 to-transparent'
                                : active
                                ? item.primary
                                  ? 'bg-gradient-to-r from-cyan-200/85 via-white/70 to-transparent'
                                  : 'bg-gradient-to-r from-amber-200/80 via-white/50 to-transparent'
                                : 'bg-gradient-to-r from-white/20 via-white/5 to-transparent'
                            }`}
                          />

                          <span
                            aria-hidden="true"
                            className={`pointer-events-none absolute inset-x-0 bottom-0 h-px transition-opacity duration-200 ${
                              isHellMenu
                                ? active
                                  ? 'opacity-90 bg-gradient-to-r from-orange-400/85 via-rose-400/60 to-transparent'
                                  : 'opacity-25 bg-gradient-to-r from-orange-500/40 to-transparent'
                                : active
                                ? item.primary
                                  ? 'opacity-90 bg-gradient-to-r from-cyan-300/85 via-sky-400/55 to-transparent'
                                  : 'opacity-85 bg-gradient-to-r from-amber-300/80 via-yellow-400/45 to-transparent'
                                : 'opacity-0'
                            }`}
                          />

                          {active && (
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent to-transparent menu-sheen-bar ${
                                isHellMenu ? 'via-orange-200/30' : 'via-white/25'
                              }`}
                            />
                          )}

                          <div className="relative flex items-center gap-3 min-w-0">
                            <span
                              aria-hidden="true"
                              className={`inline-flex items-center justify-center w-6 h-6 shrink-0 rounded-sm border transition-all duration-200 ${
                                isHellMenu
                                  ? active
                                    ? 'border-orange-200 bg-orange-500/30 text-amber-100 rotate-45 scale-105 shadow-[0_0_14px_rgba(249,115,22,0.75)]'
                                    : 'border-orange-500/45 bg-rose-950/80 text-orange-200 rotate-0 group-hover:border-orange-300 group-hover:text-amber-100'
                                  : active
                                  ? item.primary
                                    ? 'border-cyan-200 bg-cyan-400/25 text-white rotate-45 scale-105 shadow-[0_0_14px_rgba(34,211,238,0.65)]'
                                    : 'border-amber-200 bg-amber-400/25 text-amber-100 rotate-45 scale-105 shadow-[0_0_14px_rgba(251,191,36,0.55)]'
                                  : 'border-slate-600/70 bg-slate-900/80 text-slate-300 rotate-0 group-hover:border-cyan-400/60 group-hover:text-cyan-200'
                              }`}
                            >
                              {'use3DDiamond' in item && item.use3DDiamond ? (
                                <span className={`inline-flex items-center justify-center transition-transform duration-200 ${active ? '-rotate-45' : ''}`}>
                                  <SpinningDiamondIcon size={14} />
                                </span>
                              ) : (
                                <Icon
                                  className={`w-3.5 h-3.5 transition-transform duration-200 ${
                                    active ? '-rotate-45' : ''
                                  }`}
                                />
                              )}
                            </span>

                            <div className="flex flex-col min-w-0">
                              <span
                                className={`font-display font-bold tracking-wider leading-tight ${
                                  item.primary ? 'text-sm sm:text-base' : 'text-xs sm:text-[13px]'
                                }`}
                              >
                                {item.label}
                              </span>
                              <span
                                className={`text-[9.5px] sm:text-[10px] tracking-wide truncate transition-colors duration-150 ${
                                  item.badgeCount > 0
                                    ? 'text-amber-300 font-bold'
                                    : isHellMenu
                                    ? active
                                      ? 'text-orange-200/90'
                                      : 'text-rose-200/70'
                                    : active
                                    ? 'text-cyan-100/85'
                                    : 'text-slate-400/90'
                                }`}
                              >
                                {item.hint}
                              </span>
                            </div>
                          </div>

                          <div className="relative flex items-center gap-1.5 shrink-0">
                            {item.badgeCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-400 text-slate-950 text-[10px] font-extrabold tabular-nums shadow-[0_0_10px_rgba(251,191,36,0.65)]">
                                {item.badgeCount}
                              </span>
                            )}
                            <ChevronRight
                              aria-hidden="true"
                              className={`w-4 h-4 transition-all duration-150 ${
                                active
                                  ? isHellMenu
                                    ? 'text-orange-200 translate-x-0.5 opacity-100'
                                    : item.primary
                                    ? 'text-cyan-200 translate-x-0.5 opacity-100'
                                    : 'text-amber-200 translate-x-0.5 opacity-100'
                                  : 'text-slate-500/70 -translate-x-1 opacity-45 group-hover:opacity-85 group-hover:translate-x-0'
                              }`}
                            />
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </nav>

                {/* Right-Side Sculpted Command Dock: Sanctuary, Achievements & Global Rank */}
                <div className="hidden sm:flex flex-col items-end gap-2 w-60 md:w-64 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playSfx('ui');
                      setShowSanctuaryModal(true);
                    }}
                    className={`group w-full text-left aaa-chamfer-plate px-3.5 py-2.5 border backdrop-blur-md transition-all hover:-translate-x-1 cursor-pointer ${
                      isHellMenu
                        ? 'bg-gradient-to-l from-[#320c14]/90 to-[#14060a]/84 border-orange-400/55 hover:border-orange-300'
                        : 'bg-gradient-to-l from-[#1a1333]/90 to-[#0a0f22]/84 border-purple-400/50 hover:border-purple-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-purple-500/20 border border-purple-300/60 flex items-center justify-center shrink-0">
                          <Castle className="w-4 h-4 text-purple-300" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-xs font-extrabold tracking-wider text-white uppercase truncate">
                              {t.sanctuaryMenuLabel}
                            </span>
                          </div>
                          <div className="text-[9.5px] text-purple-200/85 truncate tabular-nums">
                            Lv.{sanctuaryBonuses.totalRoomLevel} · +{sanctuaryBonuses.bonusDamagePct}% DMG · {sanctuaryBonuses.defensePct}% DEF
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-purple-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playSfx('ui');
                      setShowAchievementsModal(true);
                    }}
                    className={`group relative w-full text-left aaa-chamfer-plate px-3.5 py-2.5 border backdrop-blur-md transition-all hover:-translate-x-1 cursor-pointer ${
                      unclaimedAchievementCount > 0
                        ? 'bg-gradient-to-l from-[#3a250a]/92 to-[#160f08]/88 border-amber-300/90 shadow-[0_0_24px_rgba(251,191,36,0.3)]'
                        : isHellMenu
                        ? 'bg-gradient-to-l from-[#2b0b12]/90 to-[#14060a]/84 border-rose-400/50 hover:border-rose-300'
                        : 'bg-gradient-to-l from-[#1f1712]/90 to-[#0a0f22]/84 border-amber-400/50 hover:border-amber-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-300/65 flex items-center justify-center shrink-0">
                          <Trophy className="w-4 h-4 text-amber-300" />
                        </span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-display text-xs font-extrabold tracking-wider text-white uppercase truncate">
                              {t.achievementsLabel}
                            </span>
                            {unclaimedAchievementCount > 0 && (
                              <span className="px-1.5 py-0.5 rounded bg-emerald-400 text-slate-950 text-[9px] font-black shadow-[0_0_10px_rgba(52,211,153,0.75)] tabular-nums">
                                {unclaimedAchievementCount}
                              </span>
                            )}
                          </div>
                          <div className="text-[9.5px] text-amber-200/85 truncate">
                            {effectiveUnlockedAchievements.length}/{ACHIEVEMENTS.length} · Demon 2,000 ◆
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-amber-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playSfx('ui');
                      setShowGlobalRankModal(true);
                    }}
                    className={`group w-full text-left aaa-chamfer-plate px-3.5 py-2.5 border backdrop-blur-md transition-all hover:-translate-x-1 cursor-pointer ${
                      isHellMenu
                        ? 'bg-gradient-to-l from-[#2a0915]/90 to-[#14060a]/84 border-cyan-400/45 hover:border-cyan-300'
                        : 'bg-gradient-to-l from-[#0b2238]/90 to-[#090f20]/84 border-cyan-400/50 hover:border-cyan-300'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-300/60 flex items-center justify-center shrink-0">
                          <Globe className="w-4 h-4 text-cyan-300" />
                        </span>
                        <div className="min-w-0">
                          <div className="font-display text-xs font-extrabold tracking-wider text-white uppercase truncate">
                            {t.globalRankMenuLabel}
                          </div>
                          <div className="text-[9.5px] text-cyan-200/85 truncate tabular-nums">
                            {PLAYER_RANKS[currentRankId].name} · {rankScore.toLocaleString()} {t.rankScoreShort}
                          </div>
                        </div>
                      </div>
                      <ChevronRight className="w-4 h-4 text-cyan-300 group-hover:translate-x-0.5 transition-transform shrink-0" />
                    </div>
                  </button>
                </div>
              </div>

              {/* Mobile Quick Bar for Sanctuary, Achievements & Global Rank */}
              <div className="relative z-10 flex sm:hidden items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playSfx('ui');
                    setShowSanctuaryModal(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-purple-950/85 border border-purple-400/60 text-[10px] font-bold text-purple-100 cursor-pointer"
                >
                  <Castle className="w-3 h-3" />
                  <span>{t.sanctuaryMenuLabel}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playSfx('ui');
                    setShowAchievementsModal(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-950/85 border border-amber-400/60 text-[10px] font-bold text-amber-100 cursor-pointer"
                >
                  <Trophy className="w-3 h-3" />
                  <span>{t.achievementsLabel}</span>
                  {unclaimedAchievementCount > 0 && (
                    <span className="px-1 rounded-full bg-emerald-400 text-slate-950 text-[8.5px] font-black">
                      {unclaimedAchievementCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audio.unlock();
                    audio.playSfx('ui');
                    setShowGlobalRankModal(true);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-cyan-950/85 border border-cyan-400/60 text-[10px] font-bold text-cyan-100 cursor-pointer"
                >
                  <Award className="w-3 h-3" />
                  <span>{t.globalRankMenuLabel}</span>
                </button>
              </div>

              {/* Quiet Unboxed Bottom Controls & Progress Whisper */}
              <div className="relative z-10 flex items-center justify-between gap-4 text-[10px] sm:text-[11px] text-slate-200/85 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] select-none">
                <div className="flex items-center gap-2">
                  <span>{t.navigateHint}</span>
                  <span aria-hidden="true" className={isHellMenu ? 'text-orange-400/85' : 'text-cyan-300/75'}>·</span>
                  <span>{t.enterConfirm}</span>
                </div>
                <div className="hidden sm:flex items-center gap-2 tabular-nums text-slate-300/90">
                  {isHellMenu ? (
                    <span>
                      Hell {allCleared.filter((id) => id >= 11).length}/11
                    </span>
                  ) : (
                    <span>
                      {t.realms} {allCleared.filter((id) => id < 10).length}/10
                    </span>
                  )}
                  <span aria-hidden="true" className="text-amber-300/75">·</span>
                  <span>{t.relics} {allRelics.length}/{LEVELS.length}</span>
                </div>
              </div>
            </div>
          )}

          {/* CINEMATIC DARK-FANTASY CUTSCENE DIALOGUE OVERLAY */}
          {hud?.gameState === 'CUTSCENE' && hud.dialogue[hud.dialogueIndex] && (
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/45 to-slate-950/65 flex items-end justify-center p-4 sm:p-6">
              <div className="relative w-full max-w-3xl aaa-cutscene-frame border border-cyan-300/45 rounded-2xl p-4 sm:p-5 flex items-start gap-4 overflow-hidden animate-modal-reveal">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
                />
                <div className="relative shrink-0 rounded-xl p-1 bg-gradient-to-b from-cyan-300/35 to-amber-300/20 border border-cyan-300/45 shadow-[0_0_20px_rgba(34,211,238,0.22)]">
                  <PixelPortrait kind={hud.dialogue[hud.dialogueIndex].portrait} size={64} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2 mb-1.5 border-b border-white/10 pb-1.5">
                    <span className="font-display text-xs sm:text-sm font-extrabold tracking-wider uppercase text-amber-200">
                      {hud.dialogue[hud.dialogueIndex].speaker}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-900/90 border border-white/10 text-[10.5px] font-semibold tabular-nums text-cyan-200">
                      {hud.dialogueIndex + 1} / {hud.dialogue.length}
                    </span>
                  </div>
                  <p className="text-sm sm:text-base text-slate-100 leading-relaxed mb-3.5">
                    {hud.dialogue[hud.dialogueIndex].text}
                  </p>
                  <div className="flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.skipCutscene()}
                      className="aaa-btn-forged px-3.5 py-1.5 rounded-lg border border-white/12 bg-slate-900/85 text-xs font-semibold text-slate-300 hover:text-white hover:border-cyan-400/50 cursor-pointer"
                    >
                      {t.skip}
                    </button>
                    <button
                      type="button"
                      onClick={() => engineRef.current?.advanceDialogue()}
                      className="aaa-btn-forged px-4 py-1.5 rounded-lg border border-amber-200/70 bg-gradient-to-r from-amber-300 via-yellow-300 to-amber-400 text-xs font-extrabold text-slate-950 shadow-[0_0_18px_rgba(251,191,36,0.35)] cursor-pointer"
                    >
                      {t.continueSpace}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* REVAMPED OBSIDIAN-AETHER ESC PAUSE OVERLAY */}
          {hud?.gameState === 'PAUSED' && !(hud.arena && (showOnlineArenaModal || activeArenaDuel?.status === 'finished')) && (() => {
            const currentLvl = LEVELS[hud.levelIndex];
            const cleanRealmName = hud.arena
              ? hud.arena.arenaName
              : hud.levelName.replace(/^World \d+:\s*|^Secret:\s*|^Secret World:\s*/i, '');
            const realmCode = hud.arena ? 'ARENA' : hud.isSecret ? 'SECRET' : `W${hud.levelIndex + 1}`;
            const relicCollected = currentLvl ? hud.relicsFound.includes(currentLvl.id) : false;
            const pauseActions = hud.arena
              ? [
                  {
                    label: t.resume,
                    hint: t.continueBattle,
                    primary: true,
                    danger: false,
                    icon: Play,
                    onClick: () => {
                      audio.playSfx('uiClose');
                      engineRef.current?.togglePause();
                    },
                  },
                  {
                    label: t.settings,
                    hint: t.settingsHint,
                    primary: false,
                    danger: false,
                    icon: SlidersHorizontal,
                    onClick: () => {
                      audio.playSfx('ui');
                      setShowControlsModal(true);
                    },
                  },
                  {
                    label: t.forfeitDuelBtn,
                    hint: 'Surrender duel stakes',
                    primary: false,
                    danger: true,
                    icon: ChevronLeft,
                    onClick: () => {
                      audio.playSfx('uiClose');
                      engineRef.current?.forfeitArenaDuel();
                    },
                  },
                ]
              : [
                  {
                    label: t.resume,
                    hint: t.continueBattle,
                    primary: true,
                    danger: false,
                    icon: Play,
                    onClick: () => {
                      audio.playSfx('uiClose');
                      engineRef.current?.togglePause();
                    },
                  },
                  {
                    label: t.restartRealm,
                    hint: t.restartHint,
                    primary: false,
                    danger: false,
                    icon: RotateCcw,
                    onClick: () => {
                      audio.playSfx('ui');
                      engineRef.current?.retryLevel();
                    },
                  },
                  {
                    label: t.selectWorld,
                    hint: `${LEVELS.length} ${t.realms}`,
                    primary: false,
                    danger: false,
                    icon: Compass,
                    onClick: () => {
                      audio.playSfx('ui');
                      setWorldModalPhase((hud.phase ?? 1) === 2 ? 2 : activeMenuPhase);
                      setShowWorldsModal(true);
                    },
                  },
                  {
                    label: t.settings,
                    hint: t.settingsHint,
                    primary: false,
                    danger: false,
                    icon: SlidersHorizontal,
                    onClick: () => {
                      audio.playSfx('ui');
                      setShowControlsModal(true);
                    },
                  },
                  {
                    label: t.titleMenu,
                    hint: t.titleMenuHint,
                    primary: false,
                    danger: true,
                    icon: ChevronLeft,
                    onClick: () => {
                      audio.playSfx('uiClose');
                      engineRef.current?.returnToTitle();
                    },
                  },
                ];

            const isHellPause = (hud.phase ?? 1) === 2;
            return (
              <div className="absolute inset-0 z-20 bg-slate-950/78 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                {/* Ambient Aether / Hell Sanctuary Aura */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[30rem] h-[22rem] rounded-full blur-3xl animate-crest-pulse ${
                      isHellPause ? 'bg-rose-600/20' : 'bg-cyan-500/16'
                    }`}
                  />
                  <div
                    className={`absolute top-1/3 left-1/2 -translate-x-1/2 w-[18rem] h-[12rem] rounded-full blur-2xl animate-crest-pulse ${
                      isHellPause ? 'bg-orange-500/14' : 'bg-amber-400/10'
                    }`}
                  />
                </div>

                <div
                  className={`relative rounded-xl max-w-md w-full p-4 sm:p-5 space-y-3.5 animate-modal-reveal overflow-hidden border ${
                    isHellPause
                      ? 'bg-gradient-to-b from-[#230610]/96 via-[#15040b]/96 to-[#0b0206]/98 border-rose-500/50 shadow-[0_28px_80px_rgba(225,29,72,0.34),inset_0_1px_0_rgba(251,146,60,0.22)]'
                      : 'bg-gradient-to-b from-[#101833]/96 via-[#0b1124]/96 to-[#070b18]/98 border-cyan-400/45 shadow-[0_28px_80px_rgba(8,145,178,0.34),inset_0_1px_0_rgba(165,243,252,0.22)]'
                  }`}
                >
                  {/* Top Specular Edge Gleam */}
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent to-transparent ${
                      isHellPause ? 'via-orange-400/80' : 'via-cyan-300/80'
                    }`}
                  />

                  {/* Pause Header Lockup */}
                  <div className="flex items-start justify-between gap-3 border-b border-slate-800/85 pb-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        aria-hidden="true"
                        className="relative inline-flex items-center justify-center w-9 h-9 shrink-0"
                      >
                        <span
                          className={`absolute inset-0 rounded-md border rotate-45 ${
                            isHellPause
                              ? 'border-orange-400/55 bg-rose-500/20 shadow-[0_0_16px_rgba(244,63,94,0.36)]'
                              : 'border-cyan-400/50 bg-cyan-500/15 shadow-[0_0_16px_rgba(34,211,238,0.32)]'
                          }`}
                        />
                        <Pause className={`relative w-4 h-4 ${isHellPause ? 'text-orange-200' : 'text-cyan-200 drop-shadow-[0_0_8px_rgba(56,189,248,0.9)]'}`} />
                      </span>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <h2 className="font-pixel text-sm sm:text-base text-amber-300 tracking-wide drop-shadow-[0_0_12px_rgba(251,191,36,0.45)]">
                            {t.paused}
                          </h2>
                          <span className="text-[10px] font-bold tracking-wider text-cyan-300/90 tabular-nums">
                            {realmCode}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-100 truncate mt-0.5">
                          {cleanRealmName}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        audio.playSfx('uiClose');
                        engineRef.current?.togglePause();
                      }}
                      className="px-2.5 py-1 rounded border border-slate-700/80 bg-slate-900/85 text-[11px] font-semibold text-slate-300 hover:text-white hover:border-cyan-400/60 transition-colors cursor-pointer shrink-0"
                    >
                      Esc
                    </button>
                  </div>

                  {/* Clean Unboxed Live Run Telemetry Strip */}
                  <div className="grid grid-cols-4 gap-2 py-2 border-b border-slate-800/75 text-center text-[11px]">
                    <div>
                      <div className="text-slate-400">{t.health}</div>
                      <div className={`font-bold tabular-nums ${hpPct <= 28 ? 'text-rose-400' : 'text-emerald-300'}`}>
                        {effectiveIsOwnerHud ? '∞/∞' : `${Math.ceil(hud.hp)}/${hud.maxHp}`}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">{t.aether}</div>
                      <div className="font-bold text-cyan-300 tabular-nums">
                        {effectiveIsOwnerHud ? '∞/∞' : `${Math.floor(hud.mp)}/${hud.maxMp}`}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">{t.diamonds}</div>
                      <div className="font-bold text-sky-300 tabular-nums inline-flex items-center justify-center gap-1">
                        <SpinningDiamondIcon size={12} />
                        <span>{diamondDisplay}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400">{t.relics}</div>
                      <div className="font-bold text-amber-300 tabular-nums">
                        {allRelics.length}/{LEVELS.length}
                      </div>
                    </div>
                  </div>

                  {/* Realm Guardian & Relic Status Line */}
                  {currentLvl && (
                    <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400 px-0.5">
                      <span className="flex items-center gap-1.5 min-w-0 truncate">
                        <Flame className={`w-3.5 h-3.5 shrink-0 ${hud.boss?.active ? 'text-rose-400 drop-shadow-[0_0_6px_rgba(244,63,94,0.8)]' : 'text-amber-400/80'}`} />
                        <span className="truncate">
                          {currentLvl.boss ? `${currentLvl.boss.name}` : currentLvl.subtitle}
                        </span>
                      </span>
                      <span className={`shrink-0 font-semibold ${relicCollected ? 'text-amber-300' : 'text-slate-500'}`}>
                        {relicCollected ? 'Relic ★' : `${hud.elapsedSeconds}s`}
                      </span>
                    </div>
                  )}

                  {/* Sculpted Crest Action Buttons */}
                  <div className="flex flex-col gap-2">
                    {pauseActions.map((act, idx) => {
                      const active = pauseIndex === idx;
                      const Icon = act.icon;
                      return (
                        <button
                          key={act.label}
                          type="button"
                          onMouseEnter={() => {
                            if (pauseIndex !== idx) {
                              setPauseIndex(idx);
                              audio.playSfx('ui');
                            }
                          }}
                          onFocus={() => setPauseIndex(idx)}
                          onClick={act.onClick}
                          className={`group relative w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 transition-transform duration-150 ease-out active:scale-[0.985] ${
                            active ? 'translate-x-1' : 'hover:translate-x-0.5'
                          }`}
                        >
                          <div
                            className={`relative menu-crest-clip overflow-hidden px-4 py-2 border transition-colors duration-150 flex items-center justify-between gap-3 ${
                              active
                                ? act.primary
                                  ? 'bg-gradient-to-r from-[#0e344e]/95 via-[#0f2442]/92 to-[#091224]/88 border-cyan-300/90 text-white shadow-[inset_0_1px_0_rgba(165,243,252,0.45)]'
                                  : act.danger
                                  ? 'bg-gradient-to-r from-[#2e1421]/95 via-[#1c1328]/92 to-[#0b0f21]/88 border-rose-400/75 text-rose-100'
                                  : 'bg-gradient-to-r from-[#2c1a2e]/95 via-[#181632]/92 to-[#0b0f21]/88 border-amber-300/80 text-amber-100'
                                : 'bg-gradient-to-r from-[#0b1020]/88 via-[#0d1428]/78 to-[#090d1a]/70 border-slate-700/65 text-slate-200 hover:border-cyan-300/50'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-200 ${
                                active
                                  ? act.primary
                                    ? 'opacity-90 bg-gradient-to-r from-cyan-200/85 via-sky-400/60 to-transparent'
                                    : act.danger
                                    ? 'opacity-90 bg-gradient-to-r from-rose-300/85 via-rose-400/55 to-transparent'
                                    : 'opacity-90 bg-gradient-to-r from-amber-200/85 via-amber-400/55 to-transparent'
                                  : 'opacity-0'
                              }`}
                            />

                            {active && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-white/20 to-transparent menu-sheen-bar"
                              />
                            )}

                            <div className="relative flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`inline-flex items-center justify-center w-6 h-6 shrink-0 rounded-sm border transition-transform duration-200 ${
                                  active
                                    ? act.primary
                                      ? 'border-cyan-300/80 bg-cyan-400/20 text-cyan-200 rotate-45'
                                      : act.danger
                                      ? 'border-rose-300/80 bg-rose-400/20 text-rose-200 rotate-45'
                                      : 'border-amber-300/80 bg-amber-400/20 text-amber-200 rotate-45'
                                    : 'border-slate-700/80 bg-slate-900/75 text-slate-400'
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 ${active ? '-rotate-45' : ''}`} />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className="text-xs sm:text-sm font-bold tracking-wide leading-tight">
                                  {act.label}
                                </span>
                                <span className={`text-[10px] ${active ? 'text-cyan-100/80' : 'text-slate-400/80'}`}>
                                  {act.hint}
                                </span>
                              </div>
                            </div>

                            <ChevronRight
                              aria-hidden="true"
                              className={`relative w-4 h-4 shrink-0 transition-transform duration-150 ${
                                active ? 'text-cyan-200 translate-x-0.5' : 'text-slate-500/60 opacity-50'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {/* Quick Audio Toggle & Keyboard Hint Footer */}
                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-[11px] text-slate-400">
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors cursor-pointer"
                    >
                      {muted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-cyan-300" />}
                      <span>{muted ? t.audioMuted : t.audioOn}</span>
                    </button>
                    <span className="select-none">{t.navigateHint}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MODERN AAA OBSIDIAN-AETHER PORTAL SEALED OVERLAY */}
          {hud?.gameState === 'LEVEL_CLEAR' && (() => {
            const currentLvl = LEVELS[hud.levelIndex];
            const cleanRealmName = hud.levelName.replace(/^World \d+:\s*|^Secret:\s*|^Secret World:\s*/i, '');
            const realmCode = hud.isSecret ? 'SECRET' : `W${hud.levelIndex + 1}`;
            const relicCollected = currentLvl ? allRelics.includes(currentLvl.id) : false;
            const clearActions = [
              {
                label: t.nextWorld,
                hint: t.nextWorldHint,
                primary: true,
                icon: Sparkles,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  engineRef.current?.nextLevel();
                },
              },
              {
                label: t.replayRealm,
                hint: t.replayRealmHint,
                primary: false,
                icon: RotateCcw,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  engineRef.current?.retryLevel();
                },
              },
              {
                label: t.titleMenu,
                hint: t.titleMenuHint,
                primary: false,
                icon: ChevronLeft,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('uiClose');
                  engineRef.current?.returnToTitle();
                },
              },
            ];

            const isHellClear = (hud.phase ?? 1) === 2;
            return (
              <div className="absolute inset-0 z-20 bg-[#040712]/84 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                {/* Celestial Cyan or Hell Ember Portal Aura */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div
                    className={`absolute inset-0 ${
                      isHellClear
                        ? 'bg-[radial-gradient(circle_at_center,rgba(244,63,94,0.18)_0%,rgba(249,115,22,0.09)_38%,rgba(12,2,6,0.95)_100%)]'
                        : 'bg-[radial-gradient(circle_at_center,rgba(34,211,238,0.16)_0%,rgba(251,191,36,0.08)_38%,rgba(3,6,18,0.94)_100%)]'
                    }`}
                  />
                  <div
                    className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[20rem] rounded-full blur-3xl animate-crest-pulse ${
                      isHellClear ? 'bg-rose-600/20' : 'bg-cyan-500/18'
                    }`}
                  />
                  <div
                    className={`absolute top-1/3 left-1/2 -translate-x-1/2 w-[18rem] h-[11rem] rounded-full blur-2xl animate-crest-pulse ${
                      isHellClear ? 'bg-orange-500/16' : 'bg-amber-400/14'
                    }`}
                  />
                  {[
                    { left: '15%', bottom: '12%', dur: '4.6s', delay: '0s', col: isHellClear ? 'bg-rose-400' : 'bg-cyan-300' },
                    { left: '32%', bottom: '8%', dur: '5.5s', delay: '1.1s', col: isHellClear ? 'bg-orange-400' : 'bg-amber-300' },
                    { left: '68%', bottom: '10%', dur: '4.9s', delay: '0.5s', col: isHellClear ? 'bg-amber-400' : 'bg-sky-300' },
                    { left: '85%', bottom: '7%', dur: '5.8s', delay: '1.7s', col: isHellClear ? 'bg-rose-300' : 'bg-amber-200' },
                  ].map((em, eIdx) => (
                    <span
                      key={eIdx}
                      className={`absolute w-1.5 h-1.5 rounded-full menu-ember ${em.col} shadow-[0_0_8px_currentColor]`}
                      style={
                        {
                          left: em.left,
                          bottom: em.bottom,
                          '--ember-dur': em.dur,
                          '--ember-delay': em.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>

                <div
                  className={`relative rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-3.5 animate-modal-reveal overflow-hidden border ${
                    isHellClear
                      ? 'bg-gradient-to-b from-[#230610]/96 via-[#14040a]/96 to-[#090205]/98 border-rose-500/55 shadow-[0_28px_90px_rgba(225,29,72,0.36),0_0_0_1px_rgba(251,146,60,0.18),inset_0_1px_0_rgba(251,146,60,0.28)]'
                      : 'bg-gradient-to-b from-[#0e1938]/96 via-[#0a1126]/96 to-[#060914]/98 border-cyan-400/50 shadow-[0_28px_90px_rgba(6,182,212,0.34),0_0_0_1px_rgba(253,224,71,0.16),inset_0_1px_0_rgba(165,243,252,0.28)]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent to-transparent ${
                      isHellClear ? 'via-orange-400/85' : 'via-amber-300/85'
                    }`}
                  />

                  {/* Sealed Astral / Hell Portal Crest Header */}
                  <div className="flex items-center gap-3.5 pb-2">
                    <div className="relative inline-flex items-center justify-center w-12 h-12 shrink-0">
                      <span
                        className={`absolute inset-0 border animate-emblem-rotate ${
                          isHellClear ? 'rounded-md rotate-45 border-rose-400/60' : 'rounded-full border-cyan-300/55'
                        }`}
                      />
                      <span
                        className={`absolute inset-1.5 rounded-md border rotate-45 ${
                          isHellClear
                            ? 'border-orange-400/65 bg-gradient-to-br from-rose-600/30 to-orange-500/20 shadow-[0_0_22px_rgba(244,63,94,0.45)]'
                            : 'border-amber-300/60 bg-gradient-to-br from-cyan-500/25 to-amber-400/15 shadow-[0_0_22px_rgba(34,211,238,0.45)]'
                        }`}
                      />
                      <Sparkles className={`relative w-5 h-5 animate-flame-float ${isHellClear ? 'text-orange-300' : 'text-amber-200 drop-shadow-[0_0_10px_rgba(253,224,71,0.95)]'}`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2
                          className={`font-display text-base sm:text-lg font-extrabold tracking-wider uppercase bg-clip-text text-transparent ${
                            isHellClear
                              ? 'bg-gradient-to-r from-orange-200 via-amber-300 to-rose-300'
                              : 'bg-gradient-to-r from-amber-200 via-yellow-200 to-cyan-200 drop-shadow-[0_0_14px_rgba(56,189,248,0.45)]'
                          }`}
                        >
                          {t.portalSealed}
                        </h2>
                        <span
                          className={`px-1.5 py-0.5 rounded text-[9.5px] font-bold tracking-wider tabular-nums shrink-0 border ${
                            isHellClear
                              ? 'bg-rose-500/15 border-rose-400/45 text-orange-200'
                              : 'bg-cyan-500/15 border-cyan-300/40 text-cyan-200'
                          }`}
                        >
                          {realmCode}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-300/95 mt-0.5 truncate">
                        {cleanRealmName} · {relicCollected ? `${t.relic} ★` : t.darkRiftBanished}
                      </p>
                    </div>
                  </div>

                  {/* Ornamental Forged Divider */}
                  <div className="flex items-center gap-2.5" aria-hidden="true">
                    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-cyan-400/45 to-amber-300/60" />
                    <SpinningDiamondIcon size={12} />
                    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-cyan-400/45 to-amber-300/60" />
                  </div>

                  {/* Clean Unboxed Realm Telemetry Strip */}
                  <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-800/80 text-center text-[11px]">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.diamonds}</div>
                      <div className="font-bold text-cyan-300 tabular-nums inline-flex items-center justify-center gap-1 mt-0.5">
                        <SpinningDiamondIcon size={12} />
                        <span>{diamondDisplay}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.relics}</div>
                      <div className="font-bold text-amber-300 tabular-nums mt-0.5">
                        {allRelics.length}/{LEVELS.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.clearTime}</div>
                      <div className="font-bold text-sky-200 tabular-nums mt-0.5">
                        {hud.elapsedSeconds}s
                      </div>
                    </div>
                  </div>

                  {/* Chamfered Crest Navigation Actions */}
                  <div className="flex flex-col gap-2">
                    {clearActions.map((act, idx) => {
                      const active = levelClearIndex === idx;
                      const Icon = act.icon;
                      return (
                        <button
                          key={act.label}
                          type="button"
                          onMouseEnter={() => {
                            if (levelClearIndex !== idx) {
                              setLevelClearIndex(idx);
                              audio.playSfx('ui');
                            }
                          }}
                          onFocus={() => setLevelClearIndex(idx)}
                          onClick={act.onClick}
                          className={`group relative w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-300/80 transition-transform duration-150 ease-out active:scale-[0.985] ${
                            active ? 'translate-x-1' : 'hover:translate-x-0.5'
                          }`}
                        >
                          <div
                            className={`relative ${
                              act.primary ? 'aaa-chamfer-primary py-2.5 px-4' : 'aaa-chamfer-plate py-2 px-4'
                            } border transition-all duration-150 flex items-center justify-between gap-3 overflow-hidden ${
                              active
                                ? act.primary
                                  ? 'bg-gradient-to-r from-[#0e3f5e]/96 via-[#12294b]/94 to-[#0a1328]/90 border-cyan-300/95 text-white shadow-[inset_0_1px_0_rgba(224,242,254,0.6),0_0_24px_rgba(34,211,238,0.28)]'
                                  : 'bg-gradient-to-r from-[#281b38]/95 via-[#171834]/94 to-[#0b0f21]/88 border-amber-300/85 text-amber-50 shadow-[inset_0_1px_0_rgba(253,224,71,0.42)]'
                                : 'bg-gradient-to-r from-[#0a1021]/88 via-[#0d152a]/80 to-[#070b17]/68 border-white/14 text-slate-200 hover:border-cyan-300/50'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-200 ${
                                active
                                  ? act.primary
                                    ? 'opacity-90 bg-gradient-to-r from-cyan-200/85 via-sky-400/60 to-transparent'
                                    : 'opacity-90 bg-gradient-to-r from-amber-200/85 via-amber-400/55 to-transparent'
                                  : 'opacity-0'
                              }`}
                            />
                            {active && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent menu-sheen-bar"
                              />
                            )}
                            <div className="relative flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`inline-flex items-center justify-center w-6 h-6 shrink-0 rounded-sm border transition-all duration-200 ${
                                  active
                                    ? act.primary
                                      ? 'border-cyan-200 bg-cyan-400/25 text-white rotate-45 shadow-[0_0_12px_rgba(34,211,238,0.6)]'
                                      : 'border-amber-200 bg-amber-400/25 text-amber-100 rotate-45 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                                    : 'border-slate-700/80 bg-slate-900/75 text-slate-400'
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 ${active ? '-rotate-45' : ''}`} />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className={`font-display font-bold tracking-wider leading-tight ${act.primary ? 'text-sm' : 'text-xs sm:text-[13px]'}`}>
                                  {act.label}
                                </span>
                                <span className={`text-[10px] truncate ${active ? 'text-cyan-100/85' : 'text-slate-400/85'}`}>
                                  {act.hint}
                                </span>
                              </div>
                            </div>
                            <ChevronRight
                              aria-hidden="true"
                              className={`relative w-4 h-4 shrink-0 transition-transform duration-150 ${
                                active ? (act.primary ? 'text-cyan-200 translate-x-0.5' : 'text-amber-200 translate-x-0.5') : 'text-slate-500/60 opacity-45'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[10.5px] text-slate-400 select-none">
                    <span>{t.navigateHint}</span>
                    <span className="text-cyan-300/90 font-semibold tabular-nums">{t.score} {hud.score}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MODERN AAA OBSIDIAN-CRIMSON GAME OVER / DEATH MENU */}
          {hud?.gameState === 'GAME_OVER' && (() => {
            const currentLvl = LEVELS[hud.levelIndex];
            const cleanRealmName = hud.levelName.replace(/^World \d+:\s*|^Secret:\s*|^Secret World:\s*/i, '');
            const realmCode = hud.isSecret ? 'SECRET' : `W${hud.levelIndex + 1}`;
            const bossAlive = Boolean(hud.boss && hud.boss.active && !hud.boss.defeated);
            const bossHpPct = hud.boss && hud.boss.maxHp > 0
              ? Math.max(0, Math.round((hud.boss.hp / hud.boss.maxHp) * 100))
              : 0;

            const deathActions = [
              {
                label: t.riseAgain,
                hint: t.riseAgainHint,
                primary: true,
                danger: false,
                icon: RotateCcw,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  engineRef.current?.retryLevel();
                },
              },
              {
                label: t.swordArmory,
                hint: eqSword ? `${eqSword.name} (+${eqSword.damageBonus} DMG)` : `${effectiveOwnedSwords.length} ${t.swords}`,
                primary: false,
                danger: false,
                icon: Sword,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  setShowSwordsModal(true);
                },
              },
              {
                label: t.selectWorld,
                hint: `${LEVELS.length} ${t.realms}`,
                primary: false,
                danger: false,
                icon: Compass,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  setWorldModalPhase((hud.phase ?? 1) === 2 ? 2 : activeMenuPhase);
                  setShowWorldsModal(true);
                },
              },
              {
                label: t.titleMenu,
                hint: t.titleMenuHint,
                primary: false,
                danger: true,
                icon: ChevronLeft,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('uiClose');
                  engineRef.current?.returnToTitle();
                },
              },
            ];

            return (
              <div className="absolute inset-0 z-20 bg-[#05030a]/86 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                {/* Crimson Shadow Vignette & Rising Ash Embers */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(225,29,72,0.16)_0%,rgba(15,6,20,0.45)_52%,rgba(3,2,8,0.92)_100%)]" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[32rem] h-[20rem] rounded-full bg-rose-600/18 blur-3xl animate-crest-pulse" />
                  <div className="absolute bottom-1/4 left-1/2 -translate-x-1/2 w-[18rem] h-[10rem] rounded-full bg-amber-500/10 blur-2xl animate-crest-pulse" />
                  {[
                    { left: '16%', bottom: '12%', dur: '4.8s', delay: '0s', col: 'bg-rose-400' },
                    { left: '34%', bottom: '6%', dur: '5.6s', delay: '1.2s', col: 'bg-amber-300' },
                    { left: '66%', bottom: '10%', dur: '5.1s', delay: '0.6s', col: 'bg-rose-300' },
                    { left: '84%', bottom: '8%', dur: '6.0s', delay: '1.8s', col: 'bg-cyan-300' },
                  ].map((em, eIdx) => (
                    <span
                      key={eIdx}
                      className={`absolute w-1.5 h-1.5 rounded-full menu-ember ${em.col} shadow-[0_0_8px_currentColor]`}
                      style={
                        {
                          left: em.left,
                          bottom: em.bottom,
                          '--ember-dur': em.dur,
                          '--ember-delay': em.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>

                <div className="relative bg-gradient-to-b from-[#1a0d1d]/96 via-[#100a1a]/96 to-[#070610]/98 border border-rose-500/50 rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-3.5 shadow-[0_28px_90px_rgba(225,29,72,0.34),0_0_0_1px_rgba(251,191,36,0.12),inset_0_1px_0_rgba(253,164,175,0.22)] animate-modal-reveal overflow-hidden">
                  {/* Top Crimson-Gold Specular Gleam */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-rose-400/85 to-transparent"
                  />

                  {/* Shattered Aether Crest Header */}
                  <div className="flex items-center gap-3.5 border-b border-rose-950/80 pb-3.5">
                    <div className="relative inline-flex items-center justify-center w-11 h-11 shrink-0">
                      <span className="absolute inset-0 rounded-md border border-rose-400/55 bg-gradient-to-br from-rose-500/25 to-amber-500/10 rotate-45 shadow-[0_0_20px_rgba(244,63,94,0.4)]" />
                      {/* Custom Shattered Aether Diamond SVG (non-religious geometric crystal) */}
                      <svg
                        viewBox="0 0 28 28"
                        className="relative w-6 h-6 drop-shadow-[0_0_10px_rgba(251,113,133,0.9)]"
                        aria-hidden="true"
                      >
                        <polygon points="14,2 22,12 14,15 7,11" fill="#fda4af" />
                        <polygon points="6,14 13,17 14,26 5,18" fill="#fb7185" />
                        <polygon points="22,14 23,19 15,25 16,17" fill="#fde047" opacity="0.88" />
                        <path d="M5 12 L13 15 L23 13" stroke="#fff1f2" strokeWidth="1.2" fill="none" />
                      </svg>
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase bg-gradient-to-r from-rose-200 via-rose-400 to-amber-200 bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(244,63,94,0.45)]">
                          {t.fallenInShadow}
                        </h2>
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-400/35 text-[9.5px] font-bold tracking-wider text-rose-200 tabular-nums shrink-0">
                          {realmCode}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-300/90 mt-0.5 truncate">
                        {cleanRealmName} · {t.fallenWhisper}
                      </p>
                    </div>
                  </div>

                  {/* Clean Battle Recap Telemetry Strip */}
                  <div className="grid grid-cols-3 gap-2 py-2 border-b border-rose-950/70 text-center text-[11px]">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.time}</div>
                      <div className="font-bold text-slate-100 tabular-nums mt-0.5">
                        {hud.elapsedSeconds}s
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">
                        {bossAlive ? t.bossLeft : t.relics}
                      </div>
                      <div className={`font-bold tabular-nums mt-0.5 ${bossAlive ? 'text-rose-300' : 'text-amber-300'}`}>
                        {bossAlive ? `${bossHpPct}% HP` : `${allRelics.length}/${LEVELS.length}`}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.diamonds}</div>
                      <div className="font-bold text-cyan-300 tabular-nums inline-flex items-center justify-center gap-1 mt-0.5">
                        <SpinningDiamondIcon size={12} />
                        <span>{diamondDisplay}</span>
                      </div>
                    </div>
                  </div>

                  {currentLvl?.boss && bossAlive && (
                    <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-rose-950/35 border border-rose-500/25 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 text-rose-200 font-medium truncate">
                        <Flame className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="truncate">{currentLvl.boss.name}</span>
                      </span>
                      <span className="text-rose-300/90 font-semibold tabular-nums shrink-0">
                        {hud.boss?.hp}/{hud.boss?.maxHp}
                      </span>
                    </div>
                  )}

                  {/* Sculpted Crest Action Buttons */}
                  <div className="flex flex-col gap-2">
                    {deathActions.map((act, idx) => {
                      const active = gameOverIndex === idx;
                      const Icon = act.icon;
                      return (
                        <button
                          key={act.label}
                          type="button"
                          onMouseEnter={() => {
                            if (gameOverIndex !== idx) {
                              setGameOverIndex(idx);
                              audio.playSfx('ui');
                            }
                          }}
                          onFocus={() => setGameOverIndex(idx)}
                          onClick={act.onClick}
                          className={`group relative w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300/80 transition-transform duration-150 ease-out active:scale-[0.985] ${
                            active ? 'translate-x-1' : 'hover:translate-x-0.5'
                          }`}
                        >
                          <div
                            className={`relative ${
                              act.primary ? 'aaa-chamfer-primary py-2.5 px-4' : 'aaa-chamfer-plate py-2 px-4'
                            } border transition-all duration-150 flex items-center justify-between gap-3 overflow-hidden ${
                              active
                                ? act.primary
                                  ? 'bg-gradient-to-r from-[#58162c]/96 via-[#3d1532]/94 to-[#140c22]/90 border-amber-300/90 text-white shadow-[inset_0_1px_0_rgba(254,240,138,0.48),0_0_24px_rgba(244,63,94,0.28)]'
                                  : act.danger
                                  ? 'bg-gradient-to-r from-[#2e111d]/95 via-[#1c0f22]/92 to-[#0b0915]/88 border-rose-400/75 text-rose-100'
                                  : 'bg-gradient-to-r from-[#1f1c3d]/95 via-[#131834]/92 to-[#090d1c]/88 border-cyan-300/80 text-cyan-50 shadow-[inset_0_1px_0_rgba(165,243,252,0.35)]'
                                : 'bg-gradient-to-r from-[#110c1c]/88 via-[#0d1022]/80 to-[#080912]/72 border-white/12 text-slate-200 hover:border-rose-300/45'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-200 ${
                                active
                                  ? act.primary
                                    ? 'opacity-90 bg-gradient-to-r from-amber-200/85 via-rose-400/60 to-transparent'
                                    : act.danger
                                    ? 'opacity-90 bg-gradient-to-r from-rose-300/85 via-rose-500/55 to-transparent'
                                    : 'opacity-90 bg-gradient-to-r from-cyan-200/85 via-sky-400/55 to-transparent'
                                  : 'opacity-0'
                              }`}
                            />

                            {active && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/22 to-transparent menu-sheen-bar"
                              />
                            )}

                            <div className="relative flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`inline-flex items-center justify-center w-6 h-6 shrink-0 rounded-sm border transition-all duration-200 ${
                                  active
                                    ? act.primary
                                      ? 'border-amber-200 bg-amber-400/25 text-amber-100 rotate-45 shadow-[0_0_12px_rgba(251,191,36,0.5)]'
                                      : act.danger
                                      ? 'border-rose-300/80 bg-rose-400/20 text-rose-200 rotate-45'
                                      : 'border-cyan-300/80 bg-cyan-400/20 text-cyan-200 rotate-45'
                                    : 'border-slate-700/80 bg-slate-900/75 text-slate-400'
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 ${active ? '-rotate-45' : ''}`} />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className={`font-display font-bold tracking-wider leading-tight ${act.primary ? 'text-sm' : 'text-xs sm:text-[13px]'}`}>
                                  {act.label}
                                </span>
                                <span className={`text-[10px] truncate ${active ? 'text-amber-100/85' : 'text-slate-400/85'}`}>
                                  {act.hint}
                                </span>
                              </div>
                            </div>

                            <ChevronRight
                              aria-hidden="true"
                              className={`relative w-4 h-4 shrink-0 transition-transform duration-150 ${
                                active
                                  ? act.primary
                                    ? 'text-amber-200 translate-x-0.5'
                                    : 'text-cyan-200 translate-x-0.5'
                                  : 'text-slate-500/60 opacity-45'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-rose-950/75 text-[10.5px] text-slate-400 select-none">
                    <span>{t.navigateHint}</span>
                    {eqSword && eqRarityMeta && (
                      <span className="font-semibold truncate max-w-[150px]" style={{ color: eqRarityMeta.color }}>
                        {eqSword.name}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* MODERN AAA OBSIDIAN-GOLD VICTORY OVERLAY */}
          {hud?.gameState === 'VICTORY' && (() => {
            const isPhase2Victory = (hud.phase ?? 1) === 2;
            const targetSecretIdx = isPhase2Victory ? phase2SecretWorldIndex : secretWorldIndex;
            const canChallengeSecret = isPhase2Victory ? phase2SecretUnlocked : secretUnlocked;
            const showVictorySecretBtn = Boolean(canChallengeSecret && !hud.isSecret && targetSecretIdx >= 0);
            const victoryActions = [
                  ...(showVictorySecretBtn
                ? [
                    {
                      label: isPhase2Victory ? t.enterSecretHellBtn : t.enterSecretWorldBtn,
                      hint: isPhase2Victory
                        ? t.enterSecretHellHint
                        : t.enterSecretWorldHint,
                      primary: true,
                      icon: Crown,
                      onClick: () => {
                        audio.unlock();
                        audio.playSfx('ui');
                        handleSelectWorld(targetSecretIdx);
                      },
                    },
                  ]
                : []),
              {
                label: t.playAgain,
                hint: t.playAgainHint,
                primary: !showVictorySecretBtn,
                icon: RotateCcw,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('ui');
                  handleStartGame();
                },
              },
              {
                label: t.titleMenu,
                hint: t.titleMenuHint,
                primary: false,
                icon: ChevronLeft,
                onClick: () => {
                  audio.unlock();
                  audio.playSfx('uiClose');
                  engineRef.current?.returnToTitle();
                },
              },
            ];

            return (
              <div className="absolute inset-0 z-20 bg-[#040712]/86 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
                {/* Radiant Sun-Gold & Aether Triumph Aura + Floating Embers */}
                <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                  <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.18)_0%,rgba(56,189,248,0.1)_45%,rgba(3,5,15,0.95)_100%)]" />
                  <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[34rem] h-[22rem] rounded-full bg-amber-400/18 blur-3xl animate-crest-pulse" />
                  <div className="absolute bottom-1/3 left-1/2 -translate-x-1/2 w-[20rem] h-[12rem] rounded-full bg-cyan-400/14 blur-2xl animate-crest-pulse" />
                  {[
                    { left: '14%', bottom: '10%', dur: '4.5s', delay: '0s', col: 'bg-amber-300' },
                    { left: '30%', bottom: '6%', dur: '5.2s', delay: '0.8s', col: 'bg-cyan-300' },
                    { left: '70%', bottom: '9%', dur: '4.8s', delay: '0.4s', col: 'bg-yellow-200' },
                    { left: '86%', bottom: '7%', dur: '5.6s', delay: '1.4s', col: 'bg-sky-300' },
                  ].map((em, eIdx) => (
                    <span
                      key={eIdx}
                      className={`absolute w-1.5 h-1.5 rounded-full menu-ember ${em.col} shadow-[0_0_8px_currentColor]`}
                      style={
                        {
                          left: em.left,
                          bottom: em.bottom,
                          '--ember-dur': em.dur,
                          '--ember-delay': em.delay,
                        } as React.CSSProperties
                      }
                    />
                  ))}
                </div>

                <div className="relative bg-gradient-to-b from-[#171636]/96 via-[#0d1128]/96 to-[#060914]/98 border border-amber-300/60 rounded-2xl max-w-md w-full p-4 sm:p-5 space-y-3.5 shadow-[0_28px_90px_rgba(251,191,36,0.28),0_0_0_1px_rgba(56,189,248,0.2),inset_0_1px_0_rgba(254,240,138,0.3)] animate-modal-reveal overflow-hidden">
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-8 right-8 h-[1.5px] bg-gradient-to-r from-transparent via-amber-200/90 to-transparent"
                  />

                  <div className="flex items-center gap-3.5 pb-2">
                    <div className="relative inline-flex items-center justify-center w-12 h-12 shrink-0">
                      <span className="absolute inset-0 rounded-full border border-amber-300/60 animate-emblem-rotate" />
                      <span className="absolute inset-1.5 rounded-md border border-cyan-300/60 bg-gradient-to-br from-amber-400/25 to-cyan-500/15 rotate-45 shadow-[0_0_24px_rgba(251,191,36,0.5)]" />
                      <Crown className="relative w-5 h-5 text-amber-200 drop-shadow-[0_0_12px_rgba(253,224,71,0.95)] animate-flame-float" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase bg-gradient-to-r from-amber-100 via-yellow-300 to-cyan-200 bg-clip-text text-transparent drop-shadow-[0_0_14px_rgba(251,191,36,0.5)]">
                        {t.lightRestored}
                      </h2>
                      <p className="text-[11px] sm:text-xs text-slate-300/95 mt-0.5 leading-snug">
                        {hud.isSecret && (hud.phase ?? 1) === 2
                          ? t.victorySecretHellDesc
                          : (hud.phase ?? 1) === 2
                          ? t.victoryPhase2Desc
                          : hud.isSecret
                          ? t.victorySecretAetherDesc
                          : t.victoryPhase1Desc}
                      </p>
                    </div>
                  </div>

                  {/* Ornamental Forged Divider */}
                  <div className="flex items-center gap-2.5" aria-hidden="true">
                    <span className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-400/55 to-cyan-300/60" />
                    <SpinningDiamondIcon size={12} />
                    <span className="h-px flex-1 bg-gradient-to-l from-transparent via-amber-400/55 to-cyan-300/60" />
                  </div>

                  <div className="grid grid-cols-3 gap-2 py-2 border-b border-slate-800/80 text-center text-[11px]">
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.diamonds}</div>
                      <div className="font-bold text-cyan-300 tabular-nums inline-flex items-center justify-center gap-1 mt-0.5">
                        <SpinningDiamondIcon size={12} />
                        <span>{diamondDisplay}</span>
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.relicsFound}</div>
                      <div className="font-bold text-amber-300 tabular-nums mt-0.5">
                        {allRelics.length}/{LEVELS.length}
                      </div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px] uppercase tracking-wider">{t.clearTime}</div>
                      <div className="font-bold text-sky-200 tabular-nums mt-0.5">
                        {hud.elapsedSeconds}s
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-2">
                    {victoryActions.map((act, idx) => {
                      const active = victoryIndex === idx;
                      const Icon = act.icon;
                      return (
                        <button
                          key={act.label}
                          type="button"
                          onMouseEnter={() => {
                            if (victoryIndex !== idx) {
                              setVictoryIndex(idx);
                              audio.playSfx('ui');
                            }
                          }}
                          onFocus={() => setVictoryIndex(idx)}
                          onClick={act.onClick}
                          className={`group relative w-full text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 transition-transform duration-150 ease-out active:scale-[0.985] ${
                            active ? 'translate-x-1' : 'hover:translate-x-0.5'
                          }`}
                        >
                          <div
                            className={`relative ${
                              act.primary ? 'aaa-chamfer-primary py-2.5 px-4' : 'aaa-chamfer-plate py-2 px-4'
                            } border transition-all duration-150 flex items-center justify-between gap-3 overflow-hidden ${
                              active
                                ? act.primary
                                  ? 'bg-gradient-to-r from-[#453112]/96 via-[#232040]/94 to-[#0a1328]/90 border-amber-300/95 text-white shadow-[inset_0_1px_0_rgba(254,240,138,0.6),0_0_24px_rgba(251,191,36,0.3)]'
                                  : 'bg-gradient-to-r from-[#1f1c3d]/95 via-[#131834]/92 to-[#090d1c]/88 border-cyan-300/80 text-cyan-50 shadow-[inset_0_1px_0_rgba(165,243,252,0.35)]'
                                : 'bg-gradient-to-r from-[#0a1021]/88 via-[#0d152a]/80 to-[#070b17]/68 border-white/14 text-slate-200 hover:border-amber-300/50'
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`pointer-events-none absolute inset-x-0 top-0 h-px transition-opacity duration-200 ${
                                active
                                  ? act.primary
                                    ? 'opacity-90 bg-gradient-to-r from-amber-200/90 via-cyan-300/60 to-transparent'
                                    : 'opacity-90 bg-gradient-to-r from-cyan-200/85 via-sky-400/55 to-transparent'
                                  : 'opacity-0'
                              }`}
                            />
                            {active && (
                              <span
                                aria-hidden="true"
                                className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-transparent via-white/25 to-transparent menu-sheen-bar"
                              />
                            )}
                            <div className="relative flex items-center gap-2.5 min-w-0">
                              <span
                                aria-hidden="true"
                                className={`inline-flex items-center justify-center w-6 h-6 shrink-0 rounded-sm border transition-all duration-200 ${
                                  active
                                    ? act.primary
                                      ? 'border-amber-200 bg-amber-400/25 text-amber-100 rotate-45 shadow-[0_0_12px_rgba(251,191,36,0.55)]'
                                      : 'border-cyan-200 bg-cyan-400/20 text-cyan-100 rotate-45 shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                                    : 'border-slate-700/80 bg-slate-900/75 text-slate-400'
                                }`}
                              >
                                <Icon className={`w-3.5 h-3.5 ${active ? '-rotate-45' : ''}`} />
                              </span>
                              <div className="flex flex-col min-w-0">
                                <span className={`font-display font-bold tracking-wider leading-tight ${act.primary ? 'text-sm' : 'text-xs sm:text-[13px]'}`}>
                                  {act.label}
                                </span>
                                <span className={`text-[10px] truncate ${active ? 'text-amber-100/85' : 'text-slate-400/85'}`}>
                                  {act.hint}
                                </span>
                              </div>
                            </div>
                            <ChevronRight
                              aria-hidden="true"
                              className={`relative w-4 h-4 shrink-0 transition-transform duration-150 ${
                                active ? (act.primary ? 'text-amber-200 translate-x-0.5' : 'text-cyan-200 translate-x-0.5') : 'text-slate-500/60 opacity-45'
                              }`}
                            />
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between pt-1.5 border-t border-slate-800/80 text-[10.5px] text-slate-400 select-none">
                    <span>{t.navigateHint}</span>
                    <span className="text-amber-300/90 font-semibold tabular-nums">{t.score} {hud.score}</span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Optional Floating On-Screen Touch / Click Pad inside Fullscreen Stage */}
          {hud && hud.gameState === 'PLAYING' && (
            <div
              aria-label="Touch Arcade Controls"
              className={`${
                showTouchControls ? 'flex' : 'flex md:hidden'
              } absolute bottom-2 right-2 z-20 items-center justify-end gap-2 bg-slate-950/45 backdrop-blur-sm border border-white/15 rounded-xl px-2.5 py-2 select-none`}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  {...bindHold('ArrowLeft')}
                  aria-label="Move Left"
                  className="w-10 h-10 flex items-center justify-center bg-slate-900/80 active:bg-sky-600 rounded-lg border border-slate-700"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  {...bindHold('ArrowRight')}
                  aria-label="Move Right"
                  className="w-10 h-10 flex items-center justify-center bg-slate-900/80 active:bg-sky-600 rounded-lg border border-slate-700"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  {...bindHold('KeyH')}
                  className={`px-2.5 h-10 text-xs font-semibold rounded-lg border ${
                    hud?.finisherReady && hud.gameState === 'PLAYING'
                      ? 'bg-gradient-to-r from-amber-700/95 to-rose-700/95 border-amber-300 text-amber-100 animate-ult-ready'
                      : 'bg-cyan-950/85 active:bg-cyan-600 border-cyan-400/55 text-cyan-200'
                  }`}
                >
                  {hud?.finisherReady && hud.gameState === 'PLAYING' ? 'H★' : 'H'}
                </button>
                <button
                  type="button"
                  {...bindHold('KeyG')}
                  className="px-2.5 h-10 text-xs font-semibold bg-amber-950/85 active:bg-amber-600 rounded-lg border border-amber-400/55 text-amber-200"
                >
                  G
                </button>
                <button
                  type="button"
                  {...bindHold('KeyK')}
                  className="px-2.5 h-10 text-xs font-semibold bg-fuchsia-950/85 active:bg-fuchsia-600 rounded-lg border border-fuchsia-400/55 text-fuchsia-200"
                >
                  K
                </button>
                <button
                  type="button"
                  {...bindHold('ShiftLeft')}
                  className={`px-2.5 h-10 text-xs font-semibold rounded-lg border ${
                    hud.shiftDashReady
                      ? 'bg-sky-950/85 active:bg-sky-600 border-sky-400/60 text-sky-200'
                      : 'bg-slate-950/70 border-slate-700 text-slate-500'
                  }`}
                >
                  DASH
                </button>
                <button
                  type="button"
                  {...bindHold('Space')}
                  aria-label="Jump"
                  className="w-11 h-10 flex items-center justify-center bg-amber-400 active:bg-amber-300 text-slate-950 font-bold rounded-lg"
                >
                  <ChevronUp className="w-5 h-5" />
                </button>
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Revamped AAA Obsidian-Aether & Phase 2 Hell Select World Modal */}
      {showWorldsModal && (() => {
        const effectiveWorldModalPhase: 1 | 2 = effectivePhase2Unlocked ? worldModalPhase : 1;
        const isPhase2Tab = effectiveWorldModalPhase === 2;
        const visibleLevels = LEVELS.map((lvl, idx) => ({ lvl, idx })).filter(
          ({ lvl }) => (lvl.phase ?? 1) === effectiveWorldModalPhase
        );
        const phaseMainLevels = visibleLevels.filter(({ lvl }) => !lvl.isSecret);
        const phaseClearedCount = phaseMainLevels.filter(({ lvl }) =>
          allCleared.includes(lvl.id)
        ).length;
        const totalPhaseCount = phaseMainLevels.length;
        const pct = Math.round((phaseClearedCount / Math.max(1, totalPhaseCount)) * 100);
        const phase1MainProgress = LEVELS.filter(
          (l) => !l.isSecret && (l.phase ?? 1) === 1 && allCleared.includes(l.id)
        ).length;

        return (
          <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
            <div
              className={`relative rounded-2xl max-w-3xl w-full p-5 sm:p-6 space-y-4 animate-modal-reveal overflow-hidden border ${
                isPhase2Tab
                  ? 'aaa-hell-panel border-orange-500/50'
                  : 'aaa-glass-panel border-cyan-400/40'
              }`}
            >
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
                  isPhase2Tab ? 'via-orange-400/85' : 'via-cyan-300/80'
                }`}
              />

              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="flex items-center gap-3">
                  <span
                    className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border ${
                      isPhase2Tab
                        ? 'bg-gradient-to-br from-rose-600/30 to-orange-950/50 border-orange-400/60 text-orange-200 shadow-[0_0_20px_rgba(249,115,22,0.3)]'
                        : 'bg-gradient-to-br from-cyan-500/25 to-sky-900/40 border-cyan-300/50 text-cyan-200 shadow-[0_0_20px_rgba(34,211,238,0.25)]'
                    }`}
                  >
                    {isPhase2Tab ? <Flame className="w-5 h-5" /> : <Compass className="w-5 h-5" />}
                  </span>
                  <div>
                    <h2
                      className={`font-display text-base sm:text-lg font-extrabold tracking-wider uppercase ${
                        isPhase2Tab ? 'text-orange-200' : 'text-amber-200'
                      }`}
                    >
                      {t.selectWorld} · {isPhase2Tab ? t.hellMenuLabel : t.phase1MenuLabel}
                    </h2>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {t.mainRealmsCleared}:{' '}
                      <strong className={isPhase2Tab ? 'text-orange-300' : 'text-cyan-200'}>
                        {phaseClearedCount}/{totalPhaseCount}
                      </strong>{' '}
                      · {visibleLevels.length} {t.realms}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 ml-auto">
                  <div className="hidden sm:flex items-center gap-2 min-w-[140px]">
                    <div className="h-1.5 flex-1 rounded-full bg-slate-900 overflow-hidden border border-white/10">
                      <div
                        className={`h-full transition-all duration-300 ${
                          isPhase2Tab
                            ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                            : 'bg-gradient-to-r from-cyan-400 to-amber-300'
                        }`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                    <span
                      className={`text-[11px] font-bold tabular-nums ${
                        isPhase2Tab ? 'text-orange-200' : 'text-cyan-200'
                      }`}
                    >
                      {pct}%
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('uiClose');
                      setShowWorldsModal(false);
                    }}
                    className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>{t.close}</span>
                  </button>
                </div>
              </div>

              {isPhase2Tab && !effectivePhase2Unlocked && (
                <div className="rounded-xl border border-orange-500/45 bg-rose-950/45 px-4 py-3 text-xs space-y-1.5">
                  <div className="flex items-center gap-2 font-bold text-orange-200">
                    <Lock className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span>{t.hellRequirementHint}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-rose-200/85 tabular-nums">
                    <span>{t.worlds1to10Label}: {phase1MainProgress}/10</span>
                    <span>{t.swordsReqLabel}: {ownedUpToLegendaryCount}/{upToLegendarySwords.length}</span>
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[58vh] overflow-y-auto aether-scroll pr-1.5">
                {visibleLevels.map(({ lvl, idx }) => {
                  const isSecret = Boolean(lvl.isSecret);
                  const isHellWorld = (lvl.phase ?? 1) === 2;
                  const lockedSecret = isSecret && (isHellWorld ? !phase2SecretUnlocked : !secretUnlocked);
                  const lockedHell =
                    isHellWorld &&
                    !isSecret &&
                    (!effectivePhase2Unlocked || (!isOwner && lvl.id > 11 && !allCleared.includes(lvl.id - 1)));
                  const isLocked = lockedSecret || lockedHell;
                  const cleared = allCleared.includes(lvl.id);
                  const relicFound = allRelics.includes(lvl.id);

                  return (
                    <button
                      key={lvl.key}
                      type="button"
                      disabled={isLocked}
                      onClick={() => handleSelectWorld(idx)}
                      className={`group relative overflow-hidden aaa-card-interactive text-left p-4 rounded-xl border flex flex-col justify-between gap-2.5 cursor-pointer disabled:cursor-not-allowed ${
                        isLocked
                          ? isSecret
                            ? isHellWorld
                              ? 'sm:col-span-2 bg-[#110409]/85 border-rose-900/75 text-slate-500'
                              : 'sm:col-span-2 bg-slate-950/75 border-slate-800 text-slate-500'
                            : 'bg-[#12070b]/80 border-rose-950/70 text-slate-500'
                          : isSecret
                          ? isHellWorld
                            ? 'sm:col-span-2 bg-gradient-to-r from-[#2c0512]/95 via-[#17041c]/95 to-[#2b0c06]/90 hover:border-rose-400 border-rose-500/75 text-slate-100 shadow-[0_0_32px_rgba(244,63,94,0.32)]'
                            : 'sm:col-span-2 bg-gradient-to-r from-indigo-950/90 via-[#151336]/95 to-amber-950/80 hover:border-amber-300 border-amber-400/60 text-slate-100 shadow-[0_0_28px_rgba(251,191,36,0.2)]'
                          : isHellWorld
                          ? 'bg-gradient-to-b from-[#2b0b12]/95 to-[#120509]/95 hover:border-orange-400/80 border-rose-500/35 text-slate-100 shadow-[inset_0_1px_0_rgba(251,146,60,0.16)]'
                          : 'bg-gradient-to-b from-[#111b36]/95 to-[#090e1d]/95 hover:border-cyan-300/70 border-white/12 text-slate-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]'
                      }`}
                    >
                      {!isLocked && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 -left-16 w-24 bg-gradient-to-r from-transparent via-white/12 to-transparent -skew-x-12 group-hover:translate-x-[520%] transition-transform duration-700"
                        />
                      )}

                      <div className="relative flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-[11px] font-bold tracking-wider uppercase">
                            <span
                              className={
                                isSecret
                                  ? isHellWorld
                                    ? 'text-rose-400'
                                    : 'text-amber-300'
                                  : isHellWorld
                                  ? 'text-orange-300'
                                  : 'text-cyan-300'
                              }
                            >
                              {isSecret ? (isHellWorld ? t.secretHellRealmTag : t.secretRealmTag) : isHellWorld ? `${t.hellLabelPrefix} ${lvl.id - 10}` : `${t.worldLabelPrefix} ${idx + 1}`}
                            </span>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-slate-400 font-medium truncate">
                              {lvl.theme}
                            </span>
                          </div>
                          <div
                            className={`mt-1 text-sm sm:text-[15px] font-bold truncate transition-colors ${
                              isLocked
                                ? 'text-slate-400'
                                : isHellWorld
                                ? 'text-white group-hover:text-orange-100'
                                : 'text-white group-hover:text-cyan-100'
                            }`}
                          >
                            {lvl.name.replace(/^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i, '')}
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400 line-clamp-1">
                            {lockedSecret
                              ? isHellWorld
                                ? t.hellSecretClearRule
                                : t.worldProgressClearRule
                              : lockedHell
                              ? !effectivePhase2Unlocked
                                ? t.locked
                                : `${t.clearPrevHell} ${lvl.id - 11}`
                              : lvl.subtitle}
                          </p>
                        </div>

                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-bold shrink-0 px-2.5 py-1 rounded-md border ${
                            isLocked
                              ? 'bg-slate-900 border-slate-700 text-slate-400'
                              : relicFound
                              ? 'bg-amber-400/20 text-amber-200 border-amber-400/50'
                              : cleared
                              ? 'bg-emerald-500/20 text-emerald-200 border-emerald-400/50'
                              : isHellWorld
                              ? 'bg-orange-500/18 text-orange-200 border-orange-400/55 group-hover:bg-orange-500/30'
                              : 'bg-cyan-500/15 text-cyan-200 border-cyan-400/45 group-hover:bg-cyan-400/25'
                          }`}
                        >
                          {isLocked ? (
                            <>
                              <Lock className="w-3 h-3" />
                              <span>{t.locked}</span>
                            </>
                          ) : relicFound ? (
                            <>
                              <Sparkles className="w-3 h-3" />
                              <span>{t.relic}</span>
                            </>
                          ) : cleared ? (
                            <>
                              <Check className="w-3 h-3" />
                              <span>{t.cleared}</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3 h-3" />
                              <span>{t.play}</span>
                            </>
                          )}
                        </span>
                      </div>

                      {lockedSecret ? (
                        <div className="relative pt-2 border-t border-slate-800/80 flex items-center gap-3 text-[11px] text-slate-400">
                          <div className="h-1.5 flex-1 rounded-full bg-slate-900 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-cyan-400 to-amber-300"
                              style={{ width: `${Math.max(2, pct)}%` }}
                            />
                          </div>
                          <span className="tabular-nums font-semibold text-slate-300">
                            {phaseClearedCount}/{totalPhaseCount} {t.cleared}
                          </span>
                        </div>
                      ) : (
                        lvl.boss && (
                          <div className="relative flex items-center justify-between text-[11px] pt-2 border-t border-white/10 text-slate-400">
                            <span className="flex items-center gap-1.5 truncate">
                              <Flame className={`w-3.5 h-3.5 shrink-0 ${isHellWorld ? 'text-orange-400' : 'text-rose-400'}`} />
                              <span className="truncate text-slate-300">{lvl.boss.name}</span>
                            </span>
                            <span className="tabular-nums text-slate-400 shrink-0 font-semibold">
                              {lvl.boss.hp} HP
                            </span>
                          </div>
                        )
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Phase 1 <-> Phase 2 Corner Switcher Bar (1 phase <- bottom-left | 2 phase -> bottom-right) */}
              <div className="flex items-center justify-between pt-2 border-t border-white/10">
                <div>
                  {isPhase2Tab && (
                    <button
                      type="button"
                      onClick={() => {
                        audio.unlock();
                        audio.playSfx('ui');
                        setWorldModalPhase(1);
                      }}
                      className="aaa-btn-forged inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-cyan-300/60 bg-gradient-to-r from-cyan-950/90 to-slate-900/90 hover:border-cyan-200 text-xs font-extrabold tracking-wide text-cyan-100 shadow-[0_0_16px_rgba(34,211,238,0.28)] cursor-pointer"
                    >
                      <span>{t.phase1Button}</span>
                    </button>
                  )}
                </div>

                <div>
                  {!isPhase2Tab && effectivePhase2Unlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        audio.unlock();
                        audio.playSfx('ui');
                        setWorldModalPhase(2);
                      }}
                      className="aaa-btn-forged inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-orange-400/75 bg-gradient-to-r from-rose-950/95 via-orange-950/90 to-amber-950/85 hover:border-orange-300 text-xs font-extrabold tracking-wide text-orange-100 shadow-[0_0_20px_rgba(249,115,22,0.38)] cursor-pointer"
                    >
                      <Flame className="w-3.5 h-3.5 text-orange-400" />
                      <span>{t.phase2Button}</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Revamped AAA Obsidian-Aether Settings Modal */}
      {showControlsModal && (
        <div className="fixed inset-0 z-40 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
          <div className="relative aaa-glass-panel border border-cyan-400/40 rounded-2xl max-w-lg w-full max-h-[88vh] overflow-y-auto aether-scroll p-5 sm:p-6 space-y-4 animate-modal-reveal">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/75 to-transparent"
            />
            <div className="flex items-center justify-between border-b border-white/10 pb-3.5">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-500/25 to-amber-900/40 border border-amber-300/50 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.22)]">
                  <SlidersHorizontal className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                    {t.settings}
                  </h2>
                  <p className="text-[11px] text-slate-400">{t.settingsSubtitle}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('uiClose');
                  setShowLanguagePicker(false);
                  setLanguageSearch('');
                  setShowControlsModal(false);
                }}
                className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>{t.close}</span>
              </button>
            </div>

            {/* Interactive Sculpted Switches */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <button
                type="button"
                onClick={handleToggleMute}
                className="aaa-card-interactive flex items-center justify-between px-4 py-3 rounded-xl border border-white/12 bg-gradient-to-b from-[#111936] to-[#0a1024] hover:border-cyan-400/60 text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
              >
                <div className="text-left">
                  <div className="text-slate-100 font-bold">{t.soundMusic}</div>
                  <div className="text-[10px] text-slate-400">{muted ? t.muted : t.active}</div>
                </div>
                <span
                  className={`inline-flex items-center w-12 h-6 rounded-full p-0.5 border transition-colors ${
                    !muted
                      ? 'bg-gradient-to-r from-cyan-500 to-sky-400 border-cyan-200/70 justify-end shadow-[0_0_14px_rgba(34,211,238,0.45)]'
                      : 'bg-slate-800 border-slate-600 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-md" />
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  audio.playSfx('ui');
                  setShowTouchControls((v) => !v);
                }}
                className="aaa-card-interactive flex items-center justify-between px-4 py-3 rounded-xl border border-white/12 bg-gradient-to-b from-[#111936] to-[#0a1024] hover:border-amber-400/60 text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)]"
              >
                <div className="text-left">
                  <div className="text-slate-100 font-bold">{t.touchPad}</div>
                  <div className="text-[10px] text-slate-400">{showTouchControls ? t.shown : t.mobileOnly}</div>
                </div>
                <span
                  className={`inline-flex items-center w-12 h-6 rounded-full p-0.5 border transition-colors ${
                    showTouchControls
                      ? 'bg-gradient-to-r from-amber-400 to-yellow-300 border-amber-200/70 justify-end shadow-[0_0_14px_rgba(251,191,36,0.45)]'
                      : 'bg-slate-800 border-slate-600 justify-start'
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-white shadow-md" />
                </span>
              </button>
            </div>

            {/* 30-Language Selector Button & Expandable Picker */}
            <div className="space-y-2.5">
              <button
                type="button"
                aria-expanded={showLanguagePicker}
                onClick={() => {
                  audio.playSfx('ui');
                  setShowLanguagePicker((v) => !v);
                }}
                className={`aaa-card-interactive w-full flex items-center justify-between gap-3 px-4 py-3 rounded-xl border text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(255,255,255,0.1)] transition-all ${
                  showLanguagePicker
                    ? 'border-cyan-300/75 bg-gradient-to-r from-[#102646] via-[#121c3a] to-[#0a1124] shadow-[0_0_22px_rgba(34,211,238,0.22)]'
                    : 'border-white/15 bg-gradient-to-r from-[#101833] via-[#0d142c] to-[#090e1f] hover:border-cyan-400/60'
                }`}
              >
                <div className="flex items-center gap-3 text-left min-w-0">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500/25 to-sky-700/25 border border-cyan-300/50 text-cyan-200 shrink-0 shadow-[0_0_12px_rgba(34,211,238,0.25)]">
                    <Globe className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-slate-100 font-bold truncate">{t.languageLabel}</div>
                    <div className="text-[10px] text-cyan-200/80 truncate">{t.languageSubtitle}</div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-cyan-500/15 border border-cyan-300/45 text-[11px] font-bold text-cyan-100">
                    <span className="text-amber-300 font-extrabold">{currentLangMeta.shortTag}</span>
                    <span>{currentLangMeta.nativeName}</span>
                  </span>
                  <ChevronDown
                    className={`w-4 h-4 text-cyan-200 transition-transform duration-200 ${
                      showLanguagePicker ? 'rotate-180' : ''
                    }`}
                  />
                </div>
              </button>

              {showLanguagePicker && (
                <div className="rounded-xl border border-cyan-400/35 bg-[#070c1b]/95 p-3 space-y-2.5 shadow-[inset_0_1px_0_rgba(165,243,252,0.12),0_16px_40px_rgba(2,6,23,0.65)] animate-modal-reveal">
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={languageSearch}
                        onChange={(e) => setLanguageSearch(e.target.value)}
                        placeholder={t.searchLanguage}
                        className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-[#0b1227] border border-white/15 focus:border-cyan-300/75 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
                      />
                    </div>
                    <span className="px-2 py-1 rounded-md bg-slate-900 border border-white/10 text-[10px] font-bold tabular-nums text-cyan-200 shrink-0">
                      {filteredLanguages.length}/{LANGUAGES.length}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 max-h-52 overflow-y-auto aether-scroll pr-1">
                    {filteredLanguages.map((lang) => {
                      const isSelected = lang.code === language;
                      return (
                        <button
                          key={lang.code}
                          type="button"
                          onClick={() => {
                            audio.unlock();
                            audio.playSfx('ui');
                            setLanguage(lang.code);
                          }}
                          className={`group relative flex items-center justify-between gap-1.5 px-2.5 py-2 rounded-lg border text-left transition-all cursor-pointer ${
                            isSelected
                              ? 'border-cyan-300/85 bg-gradient-to-r from-cyan-500/25 via-sky-500/20 to-amber-400/15 text-white shadow-[0_0_14px_rgba(34,211,238,0.28)]'
                              : 'border-white/10 bg-[#0d1429]/85 text-slate-200 hover:border-cyan-300/50 hover:bg-[#121c38]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`text-[9px] font-extrabold px-1 py-0.2 rounded ${
                                  isSelected
                                    ? 'bg-amber-300 text-slate-950'
                                    : 'bg-slate-800 text-cyan-300'
                                }`}
                              >
                                {lang.shortTag}
                              </span>
                              <span className="text-[11px] font-bold truncate">
                                {lang.nativeName}
                              </span>
                            </div>
                            <div className="text-[9.5px] text-slate-400 truncate mt-0.5">
                              {lang.englishName}
                            </div>
                          </div>
                          {isSelected && (
                            <Check className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Main Menu Phase Switcher (Unlocked after Hell Portal or Owner VIP) */}
            {effectivePhase2Unlocked && (
              <div className="rounded-xl border border-orange-400/45 bg-gradient-to-r from-[#240b12]/90 via-[#180a16]/90 to-[#0e0c1f]/90 p-3.5 space-y-2.5 shadow-[inset_0_1px_0_rgba(251,146,60,0.18)]">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-orange-200">
                    <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>{t.mainMenuPhaseSetting}</span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    {activeMenuPhase === 2 ? t.hellMenuLabel : t.phase1MenuLabel}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playSfx('ui');
                      setMenuPhase(1);
                      try {
                        window.localStorage.setItem('soa_menu_phase', '1');
                      } catch {
                        // ignore
                      }
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                      activeMenuPhase === 1
                        ? 'border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_14px_rgba(34,211,238,0.3)]'
                        : 'border-white/12 bg-slate-900/80 text-slate-300 hover:border-cyan-400/50'
                    }`}
                  >
                    {t.phase1MenuLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audio.unlock();
                      audio.playSfx('ui');
                      setMenuPhase(2);
                      try {
                        window.localStorage.setItem('soa_menu_phase', '2');
                      } catch {
                        // ignore
                      }
                    }}
                    className={`px-3 py-2 rounded-lg border text-xs font-bold transition-all cursor-pointer ${
                      activeMenuPhase === 2
                        ? 'border-orange-300 bg-gradient-to-r from-rose-600/35 to-orange-500/30 text-orange-100 shadow-[0_0_16px_rgba(249,115,22,0.38)]'
                        : 'border-white/12 bg-slate-900/80 text-slate-300 hover:border-orange-400/50'
                    }`}
                  >
                    {t.hellMenuLabel}
                  </button>
                </div>
              </div>
            )}

            {/* Replay Intro Actions (Strictly visible on Title Menu only: 1st = Intro 1, 2nd = Intro 2) */}
            {onTitleScreen && (
              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    audio.playSfx('ui');
                    setShowLanguagePicker(false);
                    setLanguageSearch('');
                    setShowControlsModal(false);
                    setShowIntro(true);
                  }}
                  className="aaa-card-interactive w-full flex items-center justify-between px-4 py-3 rounded-xl border border-cyan-400/35 bg-gradient-to-r from-[#0e1f3d] via-[#101835] to-[#0a1024] hover:border-cyan-300/75 text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(165,243,252,0.16)]"
                >
                  <div className="flex items-center gap-3 text-left">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-cyan-500/20 border border-cyan-300/50 text-cyan-200">
                      <Play className="w-4 h-4" />
                    </span>
                    <div>
                      <div className="text-slate-100 font-bold">{t.replayIntroTitle}</div>
                      <div className="text-[10px] text-cyan-200/80">{t.replayIntroDesc}</div>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-cyan-400/20 border border-cyan-300/45 text-[11px] font-bold text-cyan-100">
                    {t.watch}
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>

                {effectivePhase2Unlocked && (
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      setShowLanguagePicker(false);
                      setLanguageSearch('');
                      setShowControlsModal(false);
                      phase2IntroOriginRef.current = 'settings';
                      setShowPhase2Intro(true);
                    }}
                    className="aaa-card-interactive w-full flex items-center justify-between px-4 py-3 rounded-xl border border-orange-500/40 bg-gradient-to-r from-[#280a16] via-[#1b0816] to-[#0d040c] hover:border-orange-400/80 text-xs cursor-pointer shadow-[inset_0_1px_0_rgba(251,146,60,0.18)]"
                  >
                    <div className="flex items-center gap-3 text-left">
                      <span className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-orange-500/20 border border-orange-400/55 text-orange-300">
                        <Flame className="w-4 h-4" />
                      </span>
                      <div>
                        <div className="text-orange-100 font-bold">{t.replayIntro2Title}</div>
                        <div className="text-[10px] text-orange-200/80">{t.replayIntro2Desc}</div>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-orange-500/25 border border-orange-400/50 text-[11px] font-bold text-orange-100">
                      {t.watch}
                      <ChevronRight className="w-3.5 h-3.5" />
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Support & Bug Reporting Service */}
            <SupportSection
              lang={language}
              authUser={authUser}
              isOwner={isOwner}
              playerName={nickname || authUser?.displayName || 'Aether Knight'}
              worldContext={`${hud ? `${hud.levelName} (P${hud.phase}, ${hud.gameState})` : 'Title Menu'} · Race: ${selectedRace ?? 'none'} · Lang: ${language.toUpperCase()}`}
              onOpenAccountModal={() => {
                setShowLanguagePicker(false);
                setLanguageSearch('');
                setShowControlsModal(false);
                setShowAccountModal(true);
              }}
            />

            {/* Keycap Bindings */}
            <div className="space-y-2 text-xs">
              {[
                {
                  action: t.keyRun,
                  keys: ['A', 'D', '←', '→'],
                  tone: 'text-white border-slate-500/80 bg-gradient-to-b from-slate-700 to-slate-900',
                },
                {
                  action: t.keyJump,
                  keys: ['Space', 'W', '↑'],
                  tone: 'text-amber-100 border-amber-400/65 bg-gradient-to-b from-amber-800/80 to-amber-950',
                },
                {
                  action: t.keyDash,
                  keys: ['Shift'],
                  tone: 'text-sky-100 border-sky-400/75 bg-gradient-to-b from-sky-800/80 to-sky-950',
                },
                {
                  action: t.keyCleave,
                  keys: ['H'],
                  tone: 'text-cyan-100 border-cyan-400/75 bg-gradient-to-b from-cyan-800/80 to-cyan-950',
                },
                {
                  action: t.keyWave,
                  keys: ['G'],
                  tone: 'text-amber-100 border-amber-400/75 bg-gradient-to-b from-amber-800/80 to-amber-950',
                },
                {
                  action: t.keyCataclysm,
                  keys: ['K'],
                  tone: 'text-fuchsia-100 border-fuchsia-400/75 bg-gradient-to-b from-fuchsia-800/80 to-fuchsia-950',
                },
                {
                  action: t.keyPause,
                  keys: ['Esc', 'P'],
                  tone: 'text-slate-100 border-slate-500/80 bg-gradient-to-b from-slate-700 to-slate-900',
                },
              ].map((row) => (
                <div
                  key={row.action}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#090f20]/90 border border-white/10"
                >
                  <span className="text-slate-200 font-medium">{row.action}</span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {row.keys.map((k) => (
                      <kbd
                        key={k}
                        className={`aaa-keycap px-2.5 py-1 rounded-md border text-[11px] font-bold ${row.tone}`}
                      >
                        {k}
                      </kbd>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-display tracking-wider uppercase text-slate-300">Shadow of Aether</span>
              <span className="text-cyan-200/85 font-semibold">{t.settings}</span>
            </div>
          </div>
        </div>
      )}

      {/* Dual-Phase World Atlas & Codex Bestiary Modal */}
      {showBestiaryModal && (
        <BestiaryModal
          lang={language}
          t={t}
          slainEnemies={slainEnemies}
          defeatedBosses={defeatedBosses}
          levelsCleared={allCleared}
          relicsFound={allRelics}
          phase2Unlocked={effectivePhase2Unlocked}
          isOwner={isOwner}
          onEnterWorld={(idx) => handleSelectWorld(idx)}
          onClose={() => setShowBestiaryModal(false)}
        />
      )}

      {/* Sword Gacha Modal */}
      {showGachaModal && (
        <GachaModal
          lang={language}
          t={t}
          diamonds={diamonds}
          isInfiniteDiamonds={isOwner}
          isOwner={isOwner}
          phase2Unlocked={effectivePhase2Unlocked}
          ownedSwords={isOwner ? ownerGachaPulled : effectiveOwnedSwords}
          equippedSwordId={equippedSwordId}
          onSpinBanner={handleSpinBanner}
          onEquipSword={handleEquipSword}
          onClose={() => setShowGachaModal(false)}
        />
      )}

      {/* Diamond Packages Shop & Universal Card Checkout Modal */}
      {showDiamondShopModal && (
        <DiamondShopModal
          lang={language}
          diamonds={diamonds}
          isOwner={isOwner}
          t={t}
          onPurchaseComplete={handlePurchaseDiamonds}
          onClose={() => setShowDiamondShopModal(false)}
        />
      )}

      {/* Sword Armory Modal */}
      {showSwordsModal && (
        <SwordsModal
          lang={language}
          t={t}
          diamonds={diamonds}
          isInfiniteDiamonds={isOwner}
          phase2Unlocked={effectivePhase2Unlocked}
          ownedSwords={effectiveOwnedSwords}
          equippedSwordId={equippedSwordId}
          onEquipSword={handleEquipSword}
          onUnequipSword={handleUnequipSword}
          onOpenGacha={() => {
            setShowSwordsModal(false);
            setShowGachaModal(true);
          }}
          onClose={() => setShowSwordsModal(false)}
        />
      )}

      {/* Owner Gifts Inbox Modal */}
      {showOwnerGiftsModal && (
        <OwnerGiftsModal
          lang={language}
          t={t}
          pendingGifts={pendingGifts}
          busyGiftId={busyGiftId}
          errorText={giftError}
          onAcceptGift={handleAcceptGift}
          onDeclineGift={handleDeclineGift}
          onClose={() => {
            setGiftError(null);
            setShowOwnerGiftsModal(false);
          }}
        />
      )}

      {/* Owner Control Panel Modal (Verified Owner Gmail Only) */}
      {showOwnerPanelModal && isOwner && authUser && (
        <OwnerPanelModal
          lang={language}
          t={t}
          authUser={authUser}
          onClose={() => setShowOwnerPanelModal(false)}
        />
      )}

      {/* Celebratory Owner Gift Acceptance Overlay */}
      {giftCelebration && (
        <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="relative overflow-hidden rounded-2xl border-2 border-amber-300/90 bg-gradient-to-b from-[#1e173a] via-[#0e152f] to-slate-950 max-w-lg w-full p-6 text-center space-y-5 shadow-[0_0_95px_rgba(251,191,36,0.58)] animate-gacha-reveal">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-24 opacity-45 animate-gacha-rays"
              style={{
                background:
                  'conic-gradient(from 0deg, transparent 0deg, #fde04777 15deg, transparent 30deg, transparent 90deg, #67e8f966 105deg, transparent 120deg, transparent 180deg, #fde04777 195deg, transparent 210deg, transparent 270deg, #67e8f966 285deg, transparent 300deg)',
              }}
            />

            <div className="relative flex justify-center">
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-amber-400/25 via-yellow-300/15 to-cyan-400/20 border border-amber-300/80 flex items-center justify-center shadow-[0_0_32px_rgba(251,191,36,0.5)] animate-flame-float">
                <Gift className="w-8 h-8 text-amber-200" />
                <Crown className="w-4 h-4 text-yellow-300 absolute -top-2 -right-2 drop-shadow-[0_0_8px_#fde047]" />
              </div>
            </div>

            <div className="relative space-y-1.5">
              <span className="inline-block px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/70 text-[10px] font-extrabold tracking-widest text-amber-200 uppercase">
                {t.giftAcceptedBadge}
              </span>
              <h3 className="font-pixel text-base sm:text-xl text-amber-200 drop-shadow-[0_0_16px_rgba(251,191,36,0.75)]">
                {t.giftAcceptedTitle}
              </h3>
              {giftCelebration.gift.message && (
                <p className="text-xs text-cyan-100/90 italic">
                  &ldquo;{giftCelebration.gift.message}&rdquo;
                </p>
              )}
            </div>

            <div className="relative flex flex-wrap items-center justify-center gap-3">
              {giftCelebration.diamondsAdded > 0 && (
                <div className="inline-flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-950/90 border border-cyan-300/70 shadow-[0_0_24px_rgba(56,189,248,0.3)]">
                  <SpinningDiamondIcon size={26} />
                  <div className="text-left">
                    <div className="text-base font-extrabold text-cyan-100 tabular-nums">
                      +{giftCelebration.diamondsAdded}
                    </div>
                    <div className="text-[10px] uppercase tracking-wider text-cyan-300">
                      {t.diamonds}
                    </div>
                  </div>
                </div>
              )}

              {giftCelebration.swordsAdded.map((sw) => {
                const meta = RARITY_META[sw.rarity];
                return (
                  <div
                    key={sw.id}
                    className={`inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl border ${meta.borderClass} bg-gradient-to-r ${meta.badgeBg}`}
                  >
                    <SwordArt sword={sw} size={46} animate />
                    <div className="text-left">
                      <div
                        className="text-[9px] font-extrabold tracking-widest uppercase"
                        style={{ color: meta.color }}
                      >
                        {meta.label}
                      </div>
                      <div className="text-xs font-bold text-white">{sw.name}</div>
                    </div>
                  </div>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                setGiftCelebration(null);
              }}
              className="relative px-6 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 font-extrabold text-xs shadow-[0_6px_24px_rgba(251,191,36,0.45)] cursor-pointer transition-all"
            >
              {t.giftAcceptedBtn}
            </button>
          </div>
        </div>
      )}

      {/* Phase 2: The Hell Awakening Ceremony Modal */}
      {showHellPhaseModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="relative overflow-hidden rounded-2xl border-2 border-orange-400/90 aaa-hell-panel max-w-lg w-full p-6 text-center space-y-5 shadow-[0_0_95px_rgba(239,68,68,0.62)] animate-gacha-reveal">
            <div className="relative flex justify-center">
              <div className="relative w-16 h-16 rounded-2xl bg-gradient-to-br from-orange-500/30 via-rose-600/25 to-amber-500/20 border border-orange-300/85 flex items-center justify-center shadow-[0_0_36px_rgba(249,115,22,0.6)] animate-flame-float">
                <Flame className="w-8 h-8 text-orange-200 drop-shadow-[0_0_12px_#fb923c]" />
              </div>
            </div>

            <div className="relative space-y-2">
              <span className="inline-block px-3 py-0.5 rounded-md bg-orange-500/25 border border-orange-300/75 text-[10px] font-extrabold tracking-widest text-orange-200 uppercase">
                {t.portalAwakenedBadge}
              </span>
              <h3 className="font-display text-xl sm:text-2xl font-extrabold tracking-wider uppercase bg-gradient-to-r from-amber-200 via-orange-300 to-rose-400 bg-clip-text text-transparent drop-shadow-[0_0_20px_rgba(239,68,68,0.75)]">
                {t.hellPortalTitle}
              </h3>
              <p className="text-xs sm:text-sm text-orange-100/90 leading-relaxed">
                {t.hellPortalSubtitle}
              </p>
            </div>

            <div className="relative grid grid-cols-3 gap-2 py-2.5 border-y border-orange-500/30 text-[11px]">
              <div>
                <div className="text-orange-300/80 font-bold">11</div>
                <div className="text-slate-300 text-[10px]">{t.hellRealmsShort}</div>
              </div>
              <div>
                <div className="text-amber-300 font-bold">DIVINE</div>
                <div className="text-slate-300 text-[10px]">7 {t.swordsLabel} · 400+ DMG</div>
              </div>
              <div>
                <div className="text-rose-400 font-bold">DEMON</div>
                <div className="text-slate-300 text-[10px]">5 {t.swordsLabel} · 500+ DMG</div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                setShowHellPhaseModal(false);
                setMenuPhase(2);
                engineRef.current?.returnToTitle();
              }}
              className="relative aaa-hell-fire-btn px-7 py-3 rounded-xl bg-gradient-to-r from-orange-500 via-rose-500 to-amber-500 hover:brightness-110 text-white font-extrabold text-xs sm:text-sm tracking-wide cursor-pointer transition-all"
            >
              {t.returnToMenu}
            </button>
          </div>
        </div>
      )}

      {/* Secret World Diamond Reward Modal */}
      {secretRewardModal !== null && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-lg flex items-center justify-center p-4">
          <div className="relative overflow-hidden rounded-2xl border-2 border-cyan-300/90 bg-gradient-to-b from-indigo-950 via-[#0e152f] to-slate-950 max-w-md w-full p-6 text-center space-y-4 shadow-[0_0_80px_rgba(34,211,238,0.6)] animate-gacha-reveal">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -inset-24 opacity-40 animate-gacha-rays"
              style={{
                background:
                  'conic-gradient(from 0deg, transparent 0deg, #67e8f966 15deg, transparent 30deg, transparent 90deg, #fbbf2455 105deg, transparent 120deg, transparent 180deg, #67e8f966 195deg, transparent 210deg, transparent 270deg, #fbbf2455 285deg, transparent 300deg)',
              }}
            />
            <div className="relative flex justify-center">
              <SpinningDiamondIcon size={64} />
            </div>
            <div className="relative space-y-1.5">
              <span className="inline-block px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/60 text-[11px] font-extrabold tracking-widest text-amber-300">
                {t.secretWorldConquered}
              </span>
              <h3 className="font-pixel text-lg sm:text-xl text-cyan-200 drop-shadow-[0_0_16px_rgba(34,211,238,0.85)]">
                {isOwner ? t.infiniteDiamondsLabel : `${t.gotDiamondsPrefix} ${secretRewardModal} ${t.gotDiamondsSuffix}`}
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t.secretRewardDesc}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                setSecretRewardModal(null);
                engineRef.current?.returnToTitle();
              }}
              className="relative px-5 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              {t.awesomeBtn}
            </button>
          </div>
        </div>
      )}

      {/* Opening Cinematic Intro */}
      {showIntro && (
        <IntroCinematic
          t={t}
          onComplete={() => {
            setMuted(audio.isMuted());
            setShowIntro(false);
          }}
        />
      )}

      {/* Phase 2 Continuation Cinematic Intro */}
      {showPhase2Intro && (
        <Phase2IntroCinematic
          lang={language}
          t={t}
          equippedSwordId={equippedSwordId}
          onComplete={() => {
            setMuted(audio.isMuted());
            setShowPhase2Intro(false);
            if (phase2IntroOriginRef.current === 'portal') {
              setMenuPhase(2);
              setWorldModalPhase(2);
              engineRef.current?.setMenuPhase(2);
              engineRef.current?.returnToTitle();
            }
            audio.playMusic('title');
          }}
        />
      )}

      {/* Player Profile & Rank Modal (Google Account Only) */}
      {showProfileModal && accountMode === 'google' && authUser && (
        <ProfileRankModal
          lang={language}
          t={t}
          authUser={authUser}
          isOwner={isOwner}
          playerNumericId={playerNumericId}
          nickname={nickname}
          currentRankId={currentRankId}
          rankScore={rankScore}
          evalInput={rankEvalInput}
          claimedAchievementIds={effectiveClaimedAchievements}
          equippedTitle={equippedTitle}
          selectedRace={selectedRace}
          raceUnlocked={raceUnlocked}
          onOpenRaceModal={() => setShowRaceModal(true)}
          onSaveNickname={handleSaveNickname}
          onSelectTitle={handleSelectTitle}
          onClose={() => setShowProfileModal(false)}
        />
      )}

      {/* Race Awakening & Selection Modal */}
      {showRaceModal && (
        <RaceModal
          lang={language}
          t={t}
          currentRace={selectedRace}
          raceUnlocked={raceUnlocked}
          diamonds={diamonds}
          isOwner={isOwner}
          equippedSwordId={equippedSwordId}
          onConfirmRace={handleConfirmRace}
          onClose={() => setShowRaceModal(false)}
        />
      )}

      {/* Player Sanctuary (Interactive Personal Room Base) Modal */}
      {showSanctuaryModal && (
        <SanctuaryModal
          lang={language}
          t={t}
          diamonds={diamonds}
          isOwner={isOwner}
          currentRankId={currentRankId}
          selectedRace={selectedRace}
          demonVitalityUnlocked={isOwner || demonVitalityUnlocked}
          ownedSwords={effectiveOwnedSwords}
          equippedSwordId={equippedSwordId}
          ownedArmors={effectiveOwnedArmors}
          equippedArmorId={equippedArmorId}
          defeatedBosses={defeatedBosses}
          clearedLevels={allCleared}
          phase2Unlocked={effectivePhase2Unlocked}
          sanctuaryRooms={effectiveSanctuaryRooms}
          sanctuaryDecorations={sanctuaryDecorations}
          activeBlessings={sanctuaryExtras.activeBlessings}
          claimedTrainingBounties={
            sanctuaryExtras.bountyResetDay === getLocalDayStamp()
              ? sanctuaryExtras.claimedTrainingBounties
              : []
          }
          onUpgradeRoom={handleUpgradeRoom}
          onUnlockDemonVitality={handleUnlockDemonVitality}
          onBuyDecoration={handleBuyDecoration}
          onBuyArmor={handleBuyArmor}
          onEquipArmor={handleEquipArmor}
          onEquipSword={handleEquipSword}
          onActivateBlessing={handleActivateBlessing}
          onClaimTrainingBounty={handleClaimTrainingBounty}
          onLaunchWorld={(worldIdx) => {
            setShowSanctuaryModal(false);
            handleSelectWorld(worldIdx);
          }}
          onOpenAchievements={() => {
            setShowSanctuaryModal(false);
            setShowAchievementsModal(true);
          }}
          onClose={() => setShowSanctuaryModal(false)}
        />
      )}

      {/* Achievement System Modal */}
      {showAchievementsModal && (
        <AchievementsModal
          lang={language}
          t={t}
          isOwner={isOwner}
          evalState={achievementEvalState}
          claimedIds={effectiveClaimedAchievements}
          onClaimAchievement={handleClaimAchievement}
          onClose={() => setShowAchievementsModal(false)}
        />
      )}

      {/* Global Rank & Leaderboard Modal */}
      {showGlobalRankModal && (
        <GlobalRankModal
          lang={language}
          t={t}
          currentUid={authUser?.uid ?? null}
          currentPlayerNumericId={playerNumericId}
          currentNickname={nickname}
          currentRankId={currentRankId}
          currentRankScore={rankScore}
          currentTitle={equippedTitle}
          currentRace={selectedRace}
          isGoogleUser={accountMode === 'google' && Boolean(authUser)}
          onClose={() => setShowGlobalRankModal(false)}
        />
      )}

      {/* Online 1 vs 1 Arena Modal */}
      {showOnlineArenaModal && (
        <OnlineArenaModal
          lang={language}
          t={t}
          accountMode={accountMode}
          authUser={authUser}
          isOwner={isOwner}
          myNickname={nickname}
          myRankId={hasOwnerRank ? 'owner' : currentRankId}
          myRace={selectedRace}
          ownedSwords={effectiveOwnedSwords}
          equippedSwordId={equippedSwordId}
          activeDuel={activeArenaDuel}
          onSelectDuelId={(duelId) => setActiveArenaDuelId(duelId)}
          onSyncInventory={syncArenaInventory}
          onSignInGoogle={handleSignInGoogle}
          onClose={() => setShowOnlineArenaModal(false)}
        />
      )}

      {/* Incoming 1 vs 1 Arena Duel Invitation Popup */}
      {accountMode === 'google' &&
        authUser &&
        incomingArenaInvites.length > 0 &&
        !hud?.arena && (
          <DuelInviteModal
            lang={language}
            t={t}
            invite={incomingArenaInvites[0]}
            isOwner={isOwner}
            ownedSwords={effectiveOwnedSwords}
            equippedSwordId={equippedSwordId}
            myRace={selectedRace}
            myRankId={hasOwnerRank ? 'owner' : currentRankId}
            onAccepted={(duelId) => {
              setIncomingArenaInvites((prev) =>
                prev.filter((inv) => inv.duelId !== duelId)
              );
              setActiveArenaDuelId(duelId);
              setShowOnlineArenaModal(true);
            }}
            onDeclined={(duelId) => {
              setIncomingArenaInvites((prev) =>
                prev.filter((inv) => inv.duelId !== duelId)
              );
            }}
          />
        )}

      {/* Google Account / Guest Modal */}
      {!showIntro && !showPhase2Intro && (showAccountModal || accountMode === 'prompt') && (
        <AccountModal
          lang={language}
          t={t}
          mode={accountMode}
          authUser={authUser}
          canClose={accountMode !== 'prompt'}
          onSignInGoogle={handleSignInGoogle}
          onContinueGuest={handleContinueGuest}
          onSignOut={handleSignOut}
          onClose={() => setShowAccountModal(false)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AppErrorBoundary>
      <ShadowOfAetherApp />
    </AppErrorBoundary>
  );
}
