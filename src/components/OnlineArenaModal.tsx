import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  Check,
  Crown,
  Flame,
  Lock,
  Search,
  Shield,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Unlock,
  UserCheck,
  X,
} from 'lucide-react';
import {
  cancelArenaDuel,
  claimArenaWagerReward,
  createArenaChallenge,
  fetchLeaderboard,
  findPlayerByNickname,
  lockAndEscrowArenaDuel,
  unlockAndRefundArenaStake,
  updateArenaLobbySelection,
  type ArenaDuelRace,
  type ArenaDuelRecord,
  type ArenaTargetPlayer,
  type LeaderboardEntry,
} from '../firebase';
import { ARENA_WORLDS, getArenaWorldById } from '../game/arenaWorlds';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { getRaceDef, type PlayerRaceId } from '../game/races';
import { PLAYER_RANKS, type PlayerRankId } from '../game/ranks';
import { RARITY_META, SWORDS, getSwordById } from '../game/swords';
import type { ArenaWorldTheme } from '../game/types';
import { RaceCrownEmblem } from './RaceCrest';
import { RankCrest } from './RankCrest';
import { SwordArt } from './SwordArt';

interface OnlineArenaModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  accountMode: 'prompt' | 'google' | 'guest';
  authUser: User | null;
  isOwner: boolean;
  myNickname: string;
  myRankId: PlayerRankId;
  myRace: PlayerRaceId | null;
  ownedSwords: string[];
  equippedSwordId: string;
  activeDuel: ArenaDuelRecord | null;
  onSelectDuelId: (duelId: string | null) => void;
  onSyncInventory: (ownedSwords: string[], equippedSwordId: string) => void;
  onSignInGoogle: () => Promise<void>;
  onClose: () => void;
}

export const OnlineArenaModal: React.FC<OnlineArenaModalProps> = ({
  lang,
  t,
  accountMode,
  authUser,
  isOwner,
  myNickname,
  myRankId,
  myRace,
  ownedSwords,
  equippedSwordId,
  activeDuel,
  onSelectDuelId,
  onSyncInventory,
  onSignInGoogle,
  onClose,
}) => {
  const isAuthenticated =
    accountMode === 'google' && Boolean(authUser) && Boolean(authUser?.emailVerified);

  const availableSwords = useMemo(() => {
    const ids = isOwner ? SWORDS.map((s) => s.id) : ownedSwords;
    return ids
      .map((id) => getSwordById(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [isOwner, ownedSwords]);

  const fallbackSwordId =
    (equippedSwordId && availableSwords.some((s) => s.id === equippedSwordId)
      ? equippedSwordId
      : availableSwords[0]?.id) || '';

  const [searchNick, setSearchNick] = useState('');
  const [searching, setSearching] = useState(false);
  const [foundTarget, setFoundTarget] = useState<ArenaTargetPlayer | null>(null);
  const [contenders, setContenders] = useState<LeaderboardEntry[]>([]);
  const [loadingContenders, setLoadingContenders] = useState(false);

  const [hubCombatSwordId, setHubCombatSwordId] = useState(fallbackSwordId);
  const [hubStakeSwordId, setHubStakeSwordId] = useState(fallbackSwordId);
  const [hubArenaChoice, setHubArenaChoice] = useState<ArenaWorldTheme>('arena_0');

  const [busy, setBusy] = useState(false);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    if (!hubCombatSwordId && fallbackSwordId) setHubCombatSwordId(fallbackSwordId);
    if (!hubStakeSwordId && fallbackSwordId) setHubStakeSwordId(fallbackSwordId);
  }, [fallbackSwordId, hubCombatSwordId, hubStakeSwordId]);

  useEffect(() => {
    if (!isAuthenticated || !authUser) return;
    let cancelled = false;
    setLoadingContenders(true);
    fetchLeaderboard(30)
      .then((rows) => {
        if (!cancelled) {
          setContenders(rows.filter((r) => r.uid !== authUser.uid).slice(0, 12));
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingContenders(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, authUser]);

  const myRaceValue: ArenaDuelRace = myRace ?? 'none';
  const myRaceDef = myRace ? getRaceDef(myRace, lang) : null;

  const handleLookupPlayer = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!authUser || !searchNick.trim()) return;
    setSearching(true);
    setStatusError('');
    setFoundTarget(null);
    try {
      const target = await findPlayerByNickname(searchNick.trim(), authUser.uid);
      if (!target) {
        setStatusError(t.noPlayersFound);
      } else {
        setFoundTarget(target);
      }
    } catch (err) {
      console.error('Find player by nickname error:', err);
      setStatusError('Could not search player right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleSendChallenge = async (target: ArenaTargetPlayer) => {
    if (!authUser) return;
    if (!hubCombatSwordId || !hubStakeSwordId) {
      setStatusError('Select both a combat sword and a wagered sword first.');
      return;
    }
    setBusy(true);
    setStatusError('');
    try {
      audio.unlock();
      audio.playSfx('ui');
      const created = await createArenaChallenge(
        authUser,
        {
          nickname: myNickname,
          race: myRaceValue,
          rankId: myRankId,
          combatSwordId: hubCombatSwordId,
          stakeSwordId: hubStakeSwordId,
          arenaChoice: hubArenaChoice,
        },
        target
      );
      onSelectDuelId(created.duelId);
    } catch (err) {
      console.error('Send challenge error:', err);
      setStatusError(
        err instanceof Error && err.message === 'CANNOT_CHALLENGE_SELF'
          ? 'You cannot duel yourself.'
          : 'Failed to send duel challenge.'
      );
    } finally {
      setBusy(false);
    }
  };

  const renderRacePill = (race: ArenaDuelRace) => {
    if (race === 'none') {
      return (
        <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900/75 text-[10px] font-bold text-slate-300 uppercase">
          No Race
        </span>
      );
    }
    const rd = getRaceDef(race, lang);
    return (
      <span
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-black uppercase"
        style={{
          color: rd.palette.primary,
          borderColor: rd.palette.borderHex,
          backgroundColor: rd.palette.darkBg,
        }}
      >
        <RaceCrownEmblem raceId={race} className="w-4 h-2.5" />
        {rd.name}
      </span>
    );
  };

  // Unauthenticated gate
  if (!isAuthenticated || !authUser) {
    return (
      <div className="fixed inset-0 z-40 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-4">
        <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-md w-full p-6 space-y-4 text-center animate-modal-reveal">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2.5">
              <Swords className="w-5 h-5 text-amber-300" />
              <h2 className="font-display text-base font-extrabold text-amber-200 uppercase">
                {t.arenaTitle}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            {t.requireGoogleForArena}
          </p>
          <button
            type="button"
            onClick={() => {
              audio.unlock();
              audio.playSfx('ui');
              void onSignInGoogle();
            }}
            className="aaa-btn-forged w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-cyan-300/75 bg-gradient-to-r from-cyan-700 to-sky-700 text-xs font-extrabold uppercase tracking-wider text-white cursor-pointer"
          >
            <UserCheck className="w-4 h-4" />
            <span>{t.googleAccount}</span>
          </button>
        </div>
      </div>
    );
  }

  // Finished / Settlement View
  if (activeDuel && activeDuel.status === 'finished') {
    const iWon = activeDuel.winnerUid === authUser.uid;
    const isChallenger = activeDuel.challengerUid === authUser.uid;
    const stakeA = getSwordById(activeDuel.challengerStakeSwordId);
    const stakeB = getSwordById(activeDuel.opponentStakeSwordId);
    const alreadyClaimed = activeDuel.stakesClaimedByUid === authUser.uid;
    const arenaDef = getArenaWorldById(
      activeDuel.agreedArenaId || activeDuel.challengerArenaChoice
    );

    const handleClaimBoth = async () => {
      setBusy(true);
      setStatusError('');
      try {
        audio.unlock();
        audio.playSfx('achievementUnlock');
        const res = await claimArenaWagerReward(authUser, activeDuel.duelId);
        if (!isOwner && res.ownedSwords.length > 0) {
          onSyncInventory(res.ownedSwords, res.equippedSwordId);
        }
      } catch (err) {
        console.error('Claim arena wager error:', err);
        setStatusError('Failed to claim wagered swords. Try again.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4">
        <div
          className={`relative max-w-xl w-full rounded-2xl border-2 p-6 space-y-5 animate-modal-reveal ${
            iWon
              ? 'border-amber-300/80 bg-gradient-to-b from-[#241634]/98 via-[#121126]/98 to-[#070914]/98 shadow-[0_24px_90px_rgba(251,191,36,0.35)]'
              : 'border-rose-500/60 bg-gradient-to-b from-[#230914]/98 via-[#110815]/98 to-[#06060e]/98 shadow-[0_24px_80px_rgba(225,29,72,0.32)]'
          }`}
        >
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-3">
              <span
                className={`w-11 h-11 rounded-xl border flex items-center justify-center ${
                  iWon
                    ? 'bg-amber-400/20 border-amber-300/75 text-amber-200'
                    : 'bg-rose-500/20 border-rose-400/65 text-rose-200'
                }`}
              >
                {iWon ? <Crown className="w-6 h-6" /> : <Swords className="w-6 h-6" />}
              </span>
              <div>
                <h2
                  className={`font-display text-lg font-extrabold tracking-wider uppercase ${
                    iWon ? 'text-amber-200' : 'text-rose-200'
                  }`}
                >
                  {iWon ? t.arenaVictoryTitle : t.arenaDefeatTitle}
                </h2>
                <p className="text-xs text-slate-300">
                  {arenaDef.name} ·{' '}
                  {activeDuel.endReason === 'timeout'
                    ? '3:00 Time Up (Higher HP Wins)'
                    : activeDuel.endReason === 'forfeit'
                    ? 'Forfeit'
                    : 'Knockout'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                onSelectDuelId(null);
                onClose();
              }}
              className="p-1.5 rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div
              className={`rounded-xl border p-3 ${
                activeDuel.winnerUid === activeDuel.challengerUid
                  ? 'border-amber-300/70 bg-amber-950/25'
                  : 'border-white/10 bg-slate-900/75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-white truncate">
                  {activeDuel.challengerNickname}
                  {isChallenger ? ' (You)' : ''}
                </span>
                {activeDuel.winnerUid === activeDuel.challengerUid && (
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                {renderRacePill(activeDuel.challengerRace)}
              </div>
              <div className="mt-2 text-[11px] text-rose-200 font-bold tabular-nums">
                Final HP: {activeDuel.challengerState.hp} / {activeDuel.challengerState.maxHp || 400}
              </div>
            </div>

            <div
              className={`rounded-xl border p-3 ${
                activeDuel.winnerUid === activeDuel.opponentUid
                  ? 'border-amber-300/70 bg-amber-950/25'
                  : 'border-white/10 bg-slate-900/75'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-white truncate">
                  {activeDuel.opponentNickname}
                  {!isChallenger ? ' (You)' : ''}
                </span>
                {activeDuel.winnerUid === activeDuel.opponentUid && (
                  <Trophy className="w-4 h-4 text-amber-300 shrink-0" />
                )}
              </div>
              <div className="mt-1 flex items-center gap-1.5">
                {renderRacePill(activeDuel.opponentRace)}
              </div>
              <div className="mt-2 text-[11px] text-rose-200 font-bold tabular-nums">
                Final HP: {activeDuel.opponentState.hp} / {activeDuel.opponentState.maxHp || 400}
              </div>
            </div>
          </div>

          {/* Both Wagered Swords */}
          <div className="rounded-xl border border-amber-400/35 bg-slate-950/80 p-3 space-y-2">
            <div className="text-[10px] font-black uppercase tracking-wider text-amber-300">
              {t.wagerSwordLabel}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {[stakeA, stakeB].map((sw, idx) =>
                sw ? (
                  <div
                    key={`${sw.id}_${idx}`}
                    className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-slate-900/80 p-2"
                  >
                    <SwordArt sword={sw} size={42} />
                    <div className="min-w-0">
                      <div
                        className="text-xs font-extrabold truncate"
                        style={{ color: RARITY_META[sw.rarity].color }}
                      >
                        {sw.name}
                      </div>
                      <div className="text-[10px] text-slate-400 uppercase">
                        {RARITY_META[sw.rarity].label}
                      </div>
                    </div>
                  </div>
                ) : null
              )}
            </div>
          </div>

          {statusError && (
            <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
              {statusError}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5">
            {iWon && !alreadyClaimed && (
              <button
                type="button"
                disabled={busy}
                onClick={handleClaimBoth}
                className="aaa-btn-forged inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-amber-300 bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-extrabold uppercase tracking-wider text-slate-950 cursor-pointer disabled:opacity-50"
              >
                <Sparkles className="w-4 h-4" />
                <span>{t.claimWagerBtn}</span>
              </button>
            )}
            {iWon && alreadyClaimed && (
              <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-400/60 bg-emerald-950/60 text-xs font-bold text-emerald-200">
                <Check className="w-4 h-4" />
                <span>{t.wagerClaimedTag}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => onSelectDuelId(null)}
              className="aaa-btn-forged px-4 py-2.5 rounded-xl border border-white/15 bg-slate-900 hover:border-cyan-400/60 text-xs font-bold text-white cursor-pointer"
            >
              {t.arenaTitle}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Pre-Duel Agreement Lobby View
  if (activeDuel && activeDuel.status === 'lobby') {
    const isChallenger = activeDuel.challengerUid === authUser.uid;
    const myReady = isChallenger ? activeDuel.challengerReady : activeDuel.opponentReady;
    const myEscrowed = isChallenger ? activeDuel.challengerEscrowed : activeDuel.opponentEscrowed;
    const rivalEscrowed = isChallenger ? activeDuel.opponentEscrowed : activeDuel.challengerEscrowed;
    const rivalReady = isChallenger ? activeDuel.opponentReady : activeDuel.challengerReady;

    const myCombatSwordId =
      (isChallenger ? activeDuel.challengerSwordId : activeDuel.opponentSwordId) ||
      fallbackSwordId;
    const myStakeSwordId =
      (isChallenger ? activeDuel.challengerStakeSwordId : activeDuel.opponentStakeSwordId) ||
      fallbackSwordId;
    const myArenaPick = isChallenger
      ? activeDuel.challengerArenaChoice
      : activeDuel.opponentArenaChoice;
    const rivalArenaPick = isChallenger
      ? activeDuel.opponentArenaChoice
      : activeDuel.challengerArenaChoice;

    const arenaMismatch =
      activeDuel.challengerArenaChoice !== activeDuel.opponentArenaChoice;

    // Ensure fighter still keeps their combat/stake swords selectable even if escrowed sword temporarily left ownedSwords
    const selectableSwords = [...availableSwords];
    for (const sid of [myCombatSwordId, myStakeSwordId]) {
      if (sid && !selectableSwords.some((s) => s.id === sid)) {
        const extra = getSwordById(sid);
        if (extra) selectableSwords.unshift(extra);
      }
    }

    const handlePatchLobby = async (updates: {
      combatSwordId?: string;
      stakeSwordId?: string;
      arenaChoice?: ArenaWorldTheme;
    }) => {
      if (myEscrowed) return;
      setStatusError('');
      try {
        await updateArenaLobbySelection(
          activeDuel.duelId,
          isChallenger,
          updates,
          rivalEscrowed
        );
      } catch (err) {
        console.error('Lobby selection update error:', err);
      }
    };

    const handleLockAndAccept = async () => {
      if (arenaMismatch) {
        setStatusError(t.arenaMismatchWarning);
        return;
      }
      setBusy(true);
      setStatusError('');
      try {
        audio.unlock();
        audio.playSfx('rankUp');
        const res = await lockAndEscrowArenaDuel(
          authUser,
          activeDuel.duelId,
          myCombatSwordId,
          myStakeSwordId,
          myArenaPick
        );
        if (!isOwner) {
          onSyncInventory(res.ownedSwords, res.equippedSwordId);
        }
      } catch (err) {
        console.error('Lock duel error:', err);
        const msg = err instanceof Error ? err.message : '';
        if (msg === 'ARENA_MISMATCH') {
          setStatusError(t.arenaMismatchWarning);
        } else if (msg === 'STAKE_SWORD_NOT_OWNED') {
          setStatusError('Selected stake sword is not in your armory.');
        } else {
          setStatusError('Failed to lock wager. Please verify your selection.');
        }
      } finally {
        setBusy(false);
      }
    };

    const handleUnlockStake = async () => {
      setBusy(true);
      setStatusError('');
      try {
        audio.playSfx('uiClose');
        const res = await unlockAndRefundArenaStake(authUser, activeDuel.duelId);
        if (!isOwner && res.ownedSwords.length > 0) {
          onSyncInventory(res.ownedSwords, res.equippedSwordId);
        }
      } catch (err) {
        console.error('Unlock stake error:', err);
      } finally {
        setBusy(false);
      }
    };

    const handleCancelLobby = async () => {
      setBusy(true);
      setStatusError('');
      try {
        audio.playSfx('uiClose');
        const res = await cancelArenaDuel(authUser, activeDuel.duelId);
        if (!isOwner && res.ownedSwords) {
          onSyncInventory(res.ownedSwords, res.equippedSwordId ?? '');
        }
        onSelectDuelId(null);
      } catch (err) {
        console.error('Cancel duel error:', err);
      } finally {
        setBusy(false);
      }
    };

    const renderFighterColumn = (side: 'challenger' | 'opponent') => {
      const isMe = (side === 'challenger') === isChallenger;
      const nick =
        side === 'challenger'
          ? activeDuel.challengerNickname
          : activeDuel.opponentNickname;
      const race =
        side === 'challenger'
          ? activeDuel.challengerRace
          : activeDuel.opponentRace;
      const rankId =
        side === 'challenger'
          ? activeDuel.challengerRankId
          : activeDuel.opponentRankId;
      const combatId =
        side === 'challenger'
          ? activeDuel.challengerSwordId
          : activeDuel.opponentSwordId;
      const stakeId =
        side === 'challenger'
          ? activeDuel.challengerStakeSwordId
          : activeDuel.opponentStakeSwordId;
      const ready =
        side === 'challenger'
          ? activeDuel.challengerReady
          : activeDuel.opponentReady;
      const combatSword = getSwordById(combatId);
      const stakeSword = getSwordById(stakeId);
      const arenaWorld = getArenaWorldById(
        side === 'challenger'
          ? activeDuel.challengerArenaChoice
          : activeDuel.opponentArenaChoice
      );

      return (
        <div
          className={`rounded-xl border p-3.5 space-y-3 ${
            ready
              ? 'border-emerald-400/70 bg-emerald-950/20'
              : isMe
              ? 'border-cyan-400/50 bg-slate-900/85'
              : 'border-white/12 bg-slate-950/75'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <RankCrest rankId={rankId} size={30} />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                  {nick} {isMe ? '(You)' : ''}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 flex-wrap">
                  {renderRacePill(race)}
                </div>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded text-[10px] font-black uppercase border shrink-0 ${
                ready
                  ? 'border-emerald-300/70 bg-emerald-500/20 text-emerald-200'
                  : 'border-amber-400/45 bg-amber-500/10 text-amber-200'
              }`}
            >
              {ready ? 'LOCKED' : 'PREPARING'}
            </span>
          </div>

          {isMe && !myEscrowed ? (
            <div className="grid grid-cols-1 gap-2 text-xs">
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-cyan-300">
                  {t.combatSwordLabel}
                </span>
                <select
                  value={myCombatSwordId}
                  onChange={(e) =>
                    void handlePatchLobby({ combatSwordId: e.target.value })
                  }
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  {selectableSwords.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({RARITY_META[s.rarity].label})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1">
                <span className="text-[10px] font-bold uppercase text-amber-300">
                  {t.wagerSwordLabel}
                </span>
                <select
                  value={myStakeSwordId}
                  onChange={(e) =>
                    void handlePatchLobby({ stakeSwordId: e.target.value })
                  }
                  className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-1.5 text-xs text-white"
                >
                  {selectableSwords.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({RARITY_META[s.rarity].label})
                    </option>
                  ))}
                </select>
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="rounded-lg border border-white/10 bg-slate-950/75 p-2 flex items-center gap-2">
                {combatSword && <SwordArt sword={combatSword} size={32} />}
                <div className="min-w-0">
                  <div className="text-[9px] uppercase text-cyan-300 font-bold">
                    {t.combatSwordLabel}
                  </div>
                  <div className="font-bold text-white truncate">
                    {combatSword?.name || 'None'}
                  </div>
                </div>
              </div>
              <div className="rounded-lg border border-amber-400/35 bg-slate-950/75 p-2 flex items-center gap-2">
                {stakeSword && <SwordArt sword={stakeSword} size={32} />}
                <div className="min-w-0">
                  <div className="text-[9px] uppercase text-amber-300 font-bold">
                    {t.wagerSwordLabel}
                  </div>
                  <div
                    className="font-bold truncate"
                    style={{
                      color: stakeSword
                        ? RARITY_META[stakeSword.rarity].color
                        : '#ffffff',
                    }}
                  >
                    {stakeSword?.name || 'None'}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="text-[10px] text-slate-300 flex items-center justify-between border-t border-white/10 pt-2">
            <span>Arena Pick:</span>
            <span
              className="font-bold"
              style={{ color: arenaWorld.accentColor }}
            >
              {arenaWorld.name}
            </span>
          </div>
        </div>
      );
    };

    return (
      <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col p-4 sm:p-5 space-y-4 animate-modal-reveal">
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl border border-amber-300/60 bg-amber-500/15 text-amber-200 flex items-center justify-center">
                <Swords className="w-5 h-5" />
              </span>
              <div>
                <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 uppercase">
                  {t.arenaTitle} · PRE-DUEL LOBBY
                </h2>
                <p className="text-[11px] text-slate-300">
                  3:00 Match · No Monsters · Both Fighters Must Agree on 1 Arena World
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg border border-white/15 bg-slate-900 text-slate-300 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto aether-scroll space-y-4 pr-1">
            {/* Two Fighters Side-by-Side */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderFighterColumn('challenger')}
              {renderFighterColumn('opponent')}
            </div>

            {/* Mismatch Warning */}
            {arenaMismatch && (
              <div className="rounded-xl border border-rose-400/70 bg-rose-950/60 px-4 py-2.5 flex items-center gap-2.5 text-xs font-bold text-rose-100">
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0" />
                <span>{t.arenaMismatchWarning}</span>
              </div>
            )}

            {/* 10 Bespoke Arena Worlds Picker */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-extrabold uppercase tracking-wider text-cyan-200">
                  {t.arenaWorldLabel}
                </span>
                <span
                  className={`text-[11px] font-bold ${
                    arenaMismatch ? 'text-rose-300' : 'text-emerald-300'
                  }`}
                >
                  {arenaMismatch
                    ? 'Waiting for matching pick...'
                    : `Agreed: ${getArenaWorldById(myArenaPick).name}`}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {ARENA_WORLDS.map((w) => {
                  const isMyPick = myArenaPick === w.id;
                  const isRivalPick = rivalArenaPick === w.id;
                  const agreed = isMyPick && isRivalPick;

                  return (
                    <button
                      key={w.id}
                      type="button"
                      disabled={myEscrowed || busy}
                      onClick={() => {
                        audio.playSfx('ui');
                        void handlePatchLobby({ arenaChoice: w.id });
                      }}
                      className={`relative text-left p-2.5 rounded-xl border transition-all cursor-pointer disabled:cursor-not-allowed ${
                        agreed
                          ? 'border-emerald-300 bg-emerald-950/45 shadow-[0_0_18px_rgba(52,211,153,0.35)]'
                          : isMyPick
                          ? 'border-cyan-300 bg-cyan-950/40'
                          : isRivalPick
                          ? 'border-amber-400/75 bg-amber-950/30'
                          : 'border-white/12 bg-slate-900/75 hover:border-white/35'
                      }`}
                    >
                      <div
                        className="h-2 rounded-full mb-2"
                        style={{
                          background: `linear-gradient(90deg, ${w.accentColor}, ${w.secondaryColor})`,
                        }}
                      />
                      <div className="text-[11px] font-extrabold text-white leading-tight line-clamp-1">
                        {w.index + 1}. {w.name}
                      </div>
                      <div className="text-[9px] text-slate-400 truncate mt-0.5">
                        {w.badgeTag}
                      </div>
                      <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                        {isMyPick && (
                          <span className="px-1.5 py-0.2 rounded bg-cyan-500/25 border border-cyan-300/60 text-[8.5px] font-black text-cyan-200">
                            YOU
                          </span>
                        )}
                        {isRivalPick && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/25 border border-amber-300/60 text-[8.5px] font-black text-amber-200">
                            RIVAL
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {statusError && (
              <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                {statusError}
              </div>
            )}
          </div>

          {/* Action Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/10 shrink-0">
            <button
              type="button"
              disabled={busy}
              onClick={handleCancelLobby}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-400/55 bg-rose-950/75 hover:bg-rose-900/85 text-xs font-bold text-rose-100 cursor-pointer disabled:opacity-50"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.cancelDuelBtn}</span>
            </button>

            <div className="flex items-center gap-2.5">
              {myReady ? (
                <>
                  <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-400/65 bg-emerald-950/55 text-xs font-bold text-emerald-200">
                    <Lock className="w-3.5 h-3.5" />
                    <span>
                      {rivalReady ? 'Starting Duel...' : t.waitingRivalBtn}
                    </span>
                  </span>
                  {myEscrowed && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleUnlockStake}
                      className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-300/60 bg-slate-900 hover:border-amber-300 text-xs font-bold text-amber-200 cursor-pointer disabled:opacity-50"
                    >
                      <Unlock className="w-3.5 h-3.5" />
                      <span>{t.unlockStakeBtn}</span>
                    </button>
                  )}
                </>
              ) : (
                <button
                  type="button"
                  disabled={busy || arenaMismatch}
                  onClick={handleLockAndAccept}
                  className="aaa-btn-forged inline-flex items-center gap-2 px-5 py-2.5 rounded-xl border border-emerald-300/80 bg-gradient-to-r from-emerald-600 to-cyan-600 hover:brightness-110 text-xs font-extrabold uppercase tracking-wider text-white cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <Check className="w-4 h-4" />
                  <span>{t.lockAndAcceptBtn}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Pending Outgoing / Declined / Cancelled OR Hub View
  const isOutgoingPending =
    activeDuel &&
    activeDuel.status === 'pending' &&
    activeDuel.challengerUid === authUser.uid;
  const isRejectedOrCancelled =
    activeDuel &&
    (activeDuel.status === 'declined' || activeDuel.status === 'cancelled');

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/88 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-3xl w-full max-h-[90vh] flex flex-col p-5 space-y-4 animate-modal-reveal">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3 shrink-0">
          <div className="flex items-center gap-3">
            <span className="w-10 h-10 rounded-xl border border-cyan-300/55 bg-gradient-to-br from-cyan-500/25 to-purple-800/35 flex items-center justify-center text-amber-300">
              <Swords className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold tracking-wider uppercase text-amber-200">
                {t.arenaTitle}
              </h2>
              <p className="text-[11px] text-slate-400">{t.arenaSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span>{t.close}</span>
          </button>
        </div>

        <div className="overflow-y-auto aether-scroll space-y-4 pr-1">
          {/* Your Current Locked Duel Fighter Loadout */}
          <div className="rounded-xl border border-white/12 bg-slate-900/75 p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <RankCrest rankId={myRankId} size={28} />
                <span className="text-xs sm:text-sm font-extrabold text-white">
                  {myNickname}
                </span>
                {myRaceDef && myRace ? (
                  <span
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-black uppercase"
                    style={{
                      color: myRaceDef.palette.primary,
                      borderColor: myRaceDef.palette.borderHex,
                      backgroundColor: myRaceDef.palette.darkBg,
                    }}
                  >
                    <RaceCrownEmblem raceId={myRace} className="w-4 h-2.5" />
                    {myRaceDef.name}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-950 text-[10px] font-bold text-slate-300">
                    Unawakened (No Race)
                  </span>
                )}
              </div>
              <span className="text-[10px] font-semibold text-cyan-300">
                Current Race Locked for Duel
              </span>
            </div>

            {availableSwords.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase text-cyan-300 flex items-center gap-1">
                    <Sword className="w-3 h-3" />
                    {t.combatSwordLabel}
                  </span>
                  <select
                    value={hubCombatSwordId}
                    onChange={(e) => setHubCombatSwordId(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                  >
                    {availableSwords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({RARITY_META[s.rarity].label})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase text-amber-300 flex items-center gap-1">
                    <Shield className="w-3 h-3" />
                    {t.wagerSwordLabel}
                  </span>
                  <select
                    value={hubStakeSwordId}
                    onChange={(e) => setHubStakeSwordId(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                  >
                    {availableSwords.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({RARITY_META[s.rarity].label})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-[10px] font-bold uppercase text-purple-300">
                    Preferred Arena (1–10)
                  </span>
                  <select
                    value={hubArenaChoice}
                    onChange={(e) =>
                      setHubArenaChoice(e.target.value as ArenaWorldTheme)
                    }
                    className="w-full rounded-lg border border-white/15 bg-slate-950 px-2.5 py-2 text-xs text-white"
                  >
                    {ARENA_WORLDS.map((w) => (
                      <option key={w.id} value={w.id}>
                        {w.index + 1}. {w.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-500/45 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                You need at least 1 sword in your Armory before challenging players.
              </div>
            )}
          </div>

          {/* Active Pending Outgoing Invite Banner */}
          {isOutgoingPending && activeDuel && (
            <div className="rounded-xl border border-amber-400/65 bg-amber-950/35 p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-xs font-extrabold text-amber-200 uppercase">
                  Challenge Sent to {activeDuel.opponentNickname}
                </div>
                <p className="text-[11px] text-slate-300 mt-0.5">
                  Waiting for {activeDuel.opponentNickname} to Accept or Decline...
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await cancelArenaDuel(authUser, activeDuel.duelId);
                    onSelectDuelId(null);
                  } finally {
                    setBusy(false);
                  }
                }}
                className="px-3.5 py-2 rounded-lg border border-rose-400/60 bg-rose-950/80 text-xs font-bold text-rose-100 cursor-pointer"
              >
                {t.cancelDuelBtn}
              </button>
            </div>
          )}

          {isRejectedOrCancelled && activeDuel && (
            <div className="rounded-xl border border-rose-400/50 bg-rose-950/40 px-4 py-2.5 flex items-center justify-between gap-2 text-xs text-rose-100">
              <span>
                Duel with {activeDuel.opponentNickname} was {activeDuel.status}.
              </span>
              <button
                type="button"
                onClick={() => onSelectDuelId(null)}
                className="px-2.5 py-1 rounded border border-white/20 bg-slate-900 text-white font-bold cursor-pointer"
              >
                OK
              </button>
            </div>
          )}

          {/* Challenge By Nickname Form */}
          <form onSubmit={handleLookupPlayer} className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-cyan-200">
              {t.challengeByNickname}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchNick}
                  onChange={(e) => setSearchNick(e.target.value)}
                  placeholder={t.nicknameSearchPlaceholder}
                  className="w-full rounded-xl border border-white/15 bg-slate-950/90 pl-9 pr-3 py-2.5 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
              </div>
              <button
                type="submit"
                disabled={searching || !searchNick.trim()}
                className="aaa-btn-forged px-4 py-2.5 rounded-xl border border-cyan-400/65 bg-cyan-950/85 hover:bg-cyan-900 text-xs font-bold text-cyan-100 cursor-pointer disabled:opacity-50"
              >
                {searching ? '...' : 'Find'}
              </button>
            </div>
          </form>

          {foundTarget && (
            <div className="rounded-xl border border-cyan-400/60 bg-cyan-950/30 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <RankCrest rankId={foundTarget.rankId} size={30} />
                <div>
                  <div className="text-sm font-extrabold text-white">
                    {foundTarget.nickname}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1.5">
                    {renderRacePill(foundTarget.race)}
                  </div>
                </div>
              </div>
              <button
                type="button"
                disabled={busy || availableSwords.length === 0 || Boolean(isOutgoingPending)}
                onClick={() => void handleSendChallenge(foundTarget)}
                className="aaa-btn-forged inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-300/80 bg-gradient-to-r from-amber-500 to-orange-500 text-xs font-extrabold uppercase text-slate-950 cursor-pointer disabled:opacity-50"
              >
                <Swords className="w-4 h-4" />
                <span>{t.sendChallengeBtn}</span>
              </button>
            </div>
          )}

          {statusError && (
            <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
              {statusError}
            </div>
          )}

          {/* Quick-Pick Leaderboard Warriors */}
          <div className="space-y-2">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              {t.otherRankedPlayersLabel}
            </div>
            {loadingContenders ? (
              <div className="text-xs text-slate-400 py-2">
                {t.loadingLeaderboard}
              </div>
            ) : contenders.length === 0 ? (
              <div className="text-xs text-slate-400 py-2">
                {t.emptyLeaderboard}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {contenders.map((row) => (
                  <div
                    key={row.uid}
                    className="rounded-xl border border-white/10 bg-slate-900/65 px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <RankCrest rankId={row.rankId} size={24} />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {row.nickname}
                        </div>
                        <div className="mt-0.5 flex items-center gap-1">
                          {renderRacePill(row.race ?? 'none')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={busy || availableSwords.length === 0 || Boolean(isOutgoingPending)}
                      onClick={() =>
                        void handleSendChallenge({
                          uid: row.uid,
                          nickname: row.nickname,
                          rankId: row.rankId,
                          race: row.race ?? 'none',
                        })
                      }
                      className="px-2.5 py-1.5 rounded-lg border border-amber-400/60 bg-amber-500/15 hover:bg-amber-500/30 text-[11px] font-bold text-amber-200 cursor-pointer shrink-0 disabled:opacity-45"
                    >
                      Duel
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
