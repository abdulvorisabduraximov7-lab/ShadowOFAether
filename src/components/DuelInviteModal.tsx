import React, { useMemo, useState } from 'react';
import { Check, Flame, Shield, Sword, Swords, X } from 'lucide-react';
import {
  respondToArenaInvite,
  type ArenaDuelRace,
  type ArenaDuelRecord,
} from '../firebase';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { getRaceDef, type PlayerRaceId } from '../game/races';
import { PLAYER_RANKS, type PlayerRankId } from '../game/ranks';
import { RARITY_META, SWORDS, getSwordById } from '../game/swords';
import { RaceCrownEmblem } from './RaceCrest';
import { RankCrest } from './RankCrest';
import { SwordArt } from './SwordArt';

interface DuelInviteModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  invite: ArenaDuelRecord;
  isOwner: boolean;
  ownedSwords: string[];
  equippedSwordId: string;
  myRace: PlayerRaceId | null;
  myRankId: PlayerRankId;
  onAccepted: (duelId: string) => void;
  onDeclined: (duelId: string) => void;
}

export const DuelInviteModal: React.FC<DuelInviteModalProps> = ({
  lang,
  t,
  invite,
  isOwner,
  ownedSwords,
  equippedSwordId,
  myRace,
  myRankId,
  onAccepted,
  onDeclined,
}) => {
  const availableSwords = useMemo(() => {
    const ids = isOwner ? SWORDS.map((s) => s.id) : ownedSwords;
    return ids
      .map((id) => getSwordById(id))
      .filter((s): s is NonNullable<typeof s> => Boolean(s));
  }, [isOwner, ownedSwords]);

  const defaultSwordId =
    (equippedSwordId && availableSwords.some((s) => s.id === equippedSwordId)
      ? equippedSwordId
      : availableSwords[0]?.id) || '';

  const [combatSwordId, setCombatSwordId] = useState<string>(defaultSwordId);
  const [stakeSwordId, setStakeSwordId] = useState<string>(defaultSwordId);
  const [busy, setBusy] = useState(false);
  const [errMsg, setErrMsg] = useState('');

  const challengerRank =
    PLAYER_RANKS[invite.challengerRankId] ?? PLAYER_RANKS.starter;
  const challengerRaceDef =
    invite.challengerRace !== 'none'
      ? getRaceDef(invite.challengerRace, lang)
      : null;
  const challengerStake = getSwordById(invite.challengerStakeSwordId);
  const challengerStakeRarity = challengerStake
    ? RARITY_META[challengerStake.rarity]
    : null;

  const myRaceValue: ArenaDuelRace = myRace ?? 'none';

  const handleAccept = async () => {
    if (!combatSwordId || !stakeSwordId) {
      setErrMsg('You need at least 1 sword in your armory to enter Arena!');
      return;
    }
    setBusy(true);
    setErrMsg('');
    try {
      audio.unlock();
      audio.playSfx('rankUp');
      await respondToArenaInvite(invite.duelId, true, {
        race: myRaceValue,
        rankId: myRankId,
        combatSwordId,
        stakeSwordId,
      });
      onAccepted(invite.duelId);
    } catch (err) {
      console.error('Accept arena invite error:', err);
      setErrMsg('Failed to accept challenge. Try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleDecline = async () => {
    setBusy(true);
    try {
      audio.unlock();
      audio.playSfx('uiClose');
      await respondToArenaInvite(invite.duelId, false, {
        race: myRaceValue,
        rankId: myRankId,
        combatSwordId: defaultSwordId,
        stakeSwordId: defaultSwordId,
      });
      onDeclined(invite.duelId);
    } catch (err) {
      console.error('Decline arena invite error:', err);
    } finally {
      setBusy(false);
    }
  };

  const callText = t.callingYouToDuel.replace('{name}', invite.challengerNickname);

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="relative max-w-md w-full rounded-2xl border-2 border-amber-400/75 bg-gradient-to-b from-[#1a0d2b]/98 via-[#0e0a1d]/98 to-[#060813]/98 p-5 space-y-4 shadow-[0_24px_80px_rgba(251,191,36,0.32)] animate-modal-reveal">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-amber-500/20 border border-amber-300/60 text-amber-200">
              <Swords className="w-5 h-5" />
            </span>
            <div>
              <div className="text-[10px] font-black uppercase tracking-[0.2em] text-amber-300">
                1 vs 1 ARENA INVITE
              </div>
              <h3 className="font-display text-sm sm:text-base font-extrabold text-white">
                {invite.challengerNickname}
              </h3>
            </div>
          </div>
          <RankCrest rankId={challengerRank.id} size={34} />
        </div>

        {/* Exact required challenge message */}
        <div className="rounded-xl border border-rose-400/45 bg-gradient-to-r from-rose-950/55 via-amber-950/40 to-slate-950/70 px-4 py-3 text-center">
          <p className="text-sm sm:text-base font-extrabold text-amber-100 leading-snug">
            {callText}
          </p>
          <div className="mt-2 flex items-center justify-center gap-2 flex-wrap text-[11px]">
            <span
              className="px-2 py-0.5 rounded border font-bold uppercase"
              style={{
                color: challengerRank.primaryColor,
                borderColor: `${challengerRank.primaryColor}66`,
                backgroundColor: `${challengerRank.primaryColor}18`,
              }}
            >
              {challengerRank.name}
            </span>
            {challengerRaceDef && invite.challengerRace !== 'none' ? (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border font-bold uppercase"
                style={{
                  color: challengerRaceDef.palette.primary,
                  borderColor: challengerRaceDef.palette.borderHex,
                  backgroundColor: challengerRaceDef.palette.darkBg,
                }}
              >
                <RaceCrownEmblem
                  raceId={invite.challengerRace}
                  className="w-4 h-2.5"
                />
                {challengerRaceDef.name}
              </span>
            ) : (
              <span className="px-2 py-0.5 rounded border border-slate-700 bg-slate-900/70 text-slate-300 font-semibold">
                No Race
              </span>
            )}
          </div>
        </div>

        {/* Challenger's Wager Preview */}
        {challengerStake && challengerStakeRarity && (
          <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-slate-900/75 p-3">
            <div className="shrink-0">
              <SwordArt sword={challengerStake} size={52} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1">
                <Flame className="w-3 h-3 text-orange-400" />
                <span>{t.wagerSwordLabel}</span>
              </div>
              <div
                className="text-sm font-extrabold truncate"
                style={{ color: challengerStakeRarity.color }}
              >
                {challengerStake.name}
              </div>
              <div className="text-[10px] text-slate-400 uppercase font-semibold">
                {challengerStakeRarity.label} · +{challengerStake.damageBonus} DMG
              </div>
            </div>
          </div>
        )}

        {/* Invited Player Sword Selection */}
        {availableSwords.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                <Sword className="w-3 h-3" />
                {t.combatSwordLabel}
              </span>
              <select
                value={combatSwordId}
                onChange={(e) => setCombatSwordId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
              >
                {availableSwords.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({RARITY_META[s.rarity].label})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1">
                <Shield className="w-3 h-3" />
                {t.wagerSwordLabel}
              </span>
              <select
                value={stakeSwordId}
                onChange={(e) => setStakeSwordId(e.target.value)}
                className="w-full rounded-lg border border-white/15 bg-slate-900 px-2.5 py-2 text-xs text-white focus:outline-none focus:border-amber-400"
              >
                {availableSwords.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({RARITY_META[s.rarity].label})
                  </option>
                ))}
              </select>
            </label>
          </div>
        ) : (
          <div className="rounded-lg border border-rose-500/45 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
            You do not own any swords to wager yet. Summon a sword from Gacha first!
          </div>
        )}

        {errMsg && (
          <div className="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
            {errMsg}
          </div>
        )}

        {/* Accept / Decline Buttons */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={handleDecline}
            className="aaa-btn-forged inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-rose-400/60 bg-rose-950/80 hover:bg-rose-900/90 text-xs font-extrabold uppercase tracking-wider text-rose-100 cursor-pointer disabled:opacity-50"
          >
            <X className="w-4 h-4" />
            <span>{t.declineBtn}</span>
          </button>
          <button
            type="button"
            disabled={busy || availableSwords.length === 0}
            onClick={handleAccept}
            className="aaa-btn-forged inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-300/80 bg-gradient-to-r from-emerald-700 to-teal-700 hover:brightness-110 text-xs font-extrabold uppercase tracking-wider text-white cursor-pointer disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{t.acceptBtn}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
