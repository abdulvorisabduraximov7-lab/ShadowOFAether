import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  CheckCircle2,
  Circle,
  Copy,
  Crown,
  Edit3,
  Hash,
  Lock,
  Shield,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import {
  PLAYER_RANKS,
  RANK_ORDER,
  getNextRankId,
  getRankRequirements,
  sanitizeNickname,
  type PlayerRankEvalInput,
  type PlayerRankId,
} from '../game/ranks';
import { formatPlayerId, isNicknameTakenError } from '../firebase';
import { getAvailableTitles } from '../game/achievements';
import { audio } from '../game/audio';
import { getRaceDef, type PlayerRaceId, type RaceSkillKey } from '../game/races';
import {
  RACE_THEME_TOKENS,
  RaceCrownEmblem,
  RacePassiveEmblem,
  RacePortraitArtwork,
  RaceSkillGlyph,
} from './RaceCrest';
import { RankCrest } from './RankCrest';

interface ProfileRankModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  authUser: User;
  isOwner: boolean;
  playerNumericId?: number;
  nickname: string;
  currentRankId: PlayerRankId;
  rankScore: number;
  evalInput: PlayerRankEvalInput;
  claimedAchievementIds: string[];
  equippedTitle: string;
  selectedRace: PlayerRaceId | null;
  raceUnlocked: boolean;
  onOpenRaceModal: () => void;
  onSaveNickname: (nextNickname: string) => Promise<void> | void;
  onSelectTitle: (titleId: string) => void;
  onClose: () => void;
}

export const ProfileRankModal: React.FC<ProfileRankModalProps> = ({
  lang,
  t,
  authUser,
  isOwner,
  playerNumericId,
  nickname,
  currentRankId,
  rankScore,
  evalInput,
  claimedAchievementIds,
  equippedTitle,
  selectedRace,
  raceUnlocked,
  onOpenRaceModal,
  onSaveNickname,
  onSelectTitle,
  onClose,
}) => {
  const [selectedInspectRank, setSelectedInspectRank] = useState<PlayerRankId>(currentRankId);
  const [nickDraft, setNickDraft] = useState(nickname);
  const [savingNick, setSavingNick] = useState(false);
  const [nickSavedToast, setNickSavedToast] = useState(false);
  const [nickError, setNickError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (!savingNick) {
      setNickDraft(nickname);
    }
  }, [nickname, savingNick]);

  const isUz = lang === 'uz';
  const isRu = lang === 'ru';
  const isTr = lang === 'tr';

  const pickLoc = (uz: string, en: string, ru: string, tr: string) =>
    isUz ? uz : isRu ? ru : isTr ? tr : en;

  const hasOwnerRank = isOwner || currentRankId === 'owner' || Boolean(evalInput.grantedOwnerRank);
  const effectivePlayerId = formatPlayerId(isOwner ? 1 : playerNumericId);
  const currentRankDef = PLAYER_RANKS[currentRankId] ?? PLAYER_RANKS.starter;
  const nextRankId = getNextRankId(currentRankId, hasOwnerRank);
  const nextRankDef = nextRankId ? PLAYER_RANKS[nextRankId] : null;
  const inspectedRankDef = PLAYER_RANKS[selectedInspectRank] ?? currentRankDef;

  const inspectedRequirements = useMemo(
    () => getRankRequirements(selectedInspectRank, evalInput),
    [selectedInspectRank, evalInput]
  );

  const currentRankIndex = RANK_ORDER.indexOf(currentRankId);

  const progressRatio = useMemo(() => {
    if (!nextRankDef) return 1;
    const floorScore = currentRankDef.minScore;
    const span = Math.max(1, nextRankDef.minScore - floorScore);
    return Math.max(0, Math.min(1, (rankScore - floorScore) / span));
  }, [currentRankDef.minScore, nextRankDef, rankScore]);

  const availableTitles = useMemo(
    () => getAvailableTitles(claimedAchievementIds, isOwner),
    [claimedAchievementIds, isOwner]
  );

  const activeTitleObj = availableTitles.find((item) => item.id === equippedTitle) ?? null;

  const handleNickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = sanitizeNickname(nickDraft, authUser.displayName || 'Aether Knight');
    setNickDraft(clean);
    setSavingNick(true);
    setNickError(null);
    audio.playSfx('ui');
    try {
      await onSaveNickname(clean);
      setNickSavedToast(true);
      window.setTimeout(() => setNickSavedToast(false), 2000);
    } catch (err) {
      if (isNicknameTakenError(err)) {
        setNickError(
          pickLoc(
            'Bu nikneym allaqachon band! Boshqa nikneym tanlang.',
            'This nickname is already taken! Please choose another one.',
            'Этот никнейм уже занят! Пожалуйста, выберите другой.',
            'Bu takma ad zaten alınmış! Lütfen başka bir tane seçin.'
          )
        );
      } else {
        console.error('Nickname save failed:', err);
        setNickError(
          pickLoc(
            'Nikneym saqlanmadi, qayta urinib ko‘ring.',
            'Failed to save nickname, please retry.',
            'Не удалось сохранить никнейм, повторите попытку.',
            'Takma ad kaydedilemedi, tekrar deneyin.'
          )
        );
      }
    } finally {
      setSavingNick(false);
    }
  };

  const handleCopyId = async () => {
    audio.playSfx('ui');
    try {
      await navigator.clipboard.writeText(effectivePlayerId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const inspectPerks = isUz
    ? inspectedRankDef.perksUz
    : isRu
    ? inspectedRankDef.perksRu
    : isTr
    ? inspectedRankDef.perksTr
    : inspectedRankDef.perksEn;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={t.profileTitle}
    >
      <div className="relative w-full max-w-5xl max-h-[93vh] overflow-y-auto aether-scroll rounded-2xl border border-purple-400/50 bg-[radial-gradient(ellipse_at_top,_rgba(126,34,206,0.34)_0%,_rgba(14,9,28,0.97)_55%,_#06040e_100%)] shadow-[0_32px_96px_rgba(88,28,135,0.6),inset_0_1px_0_rgba(255,255,255,0.18)] p-4 sm:p-6 space-y-5 animate-modal-reveal">
        {/* Gothic Header Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-purple-400/25 pb-4">
          <div className="flex items-center gap-3.5">
            {authUser.photoURL ? (
              <img
                src={authUser.photoURL}
                alt={nickname}
                className="w-12 h-12 rounded-xl border-2 border-purple-300/75 object-cover shadow-[0_0_22px_rgba(168,85,247,0.5)]"
                referrerPolicy="no-referrer"
              />
            ) : (
              <div className="w-12 h-12 rounded-xl border-2 border-purple-300/75 bg-purple-950/80 flex items-center justify-center">
                <Shield className="w-6 h-6 text-purple-200" />
              </div>
            )}
            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-display text-lg sm:text-xl font-extrabold tracking-wider uppercase bg-gradient-to-r from-white via-purple-200 to-amber-200 bg-clip-text text-transparent">
                  {t.playerRankHeading}
                </span>
                {hasOwnerRank && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400/20 border border-amber-300/70 text-[10px] font-extrabold text-amber-200 uppercase">
                    <Crown className="w-3 h-3 text-amber-300" />
                    OWNER
                  </span>
                )}
                {/* Formatted Player ID Pill */}
                <button
                  type="button"
                  onClick={() => void handleCopyId()}
                  title={pickLoc('ID ni nusxalash', 'Copy Player ID', 'Копировать ID', 'ID Kopyala')}
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-slate-950/85 border border-cyan-400/45 hover:border-cyan-300 text-[11px] font-mono font-bold text-cyan-200 tabular-nums cursor-pointer shadow-[0_0_12px_rgba(34,211,238,0.18)]"
                >
                  <Hash className="w-3 h-3 text-cyan-300" />
                  <span>ID: {effectivePlayerId}</span>
                  {copiedId ? (
                    <Check className="w-3 h-3 text-emerald-300" />
                  ) : (
                    <Copy className="w-3 h-3 text-slate-400" />
                  )}
                </button>
              </div>
              <p className="text-xs text-slate-300/90">
                {authUser.email} ·{' '}
                <span className="text-purple-200 font-semibold">
                  {activeTitleObj
                    ? pickLoc(
                        activeTitleObj.labelUz,
                        activeTitleObj.labelEn,
                        activeTitleObj.labelRu,
                        activeTitleObj.labelTr
                      )
                    : currentRankDef.name}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('uiClose');
              onClose();
            }}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:border-purple-300/70 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{t.close}</span>
          </button>
        </div>

        {/* Nickname (<= 20 chars) + Equipped Title Bar */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <form
            onSubmit={handleNickSubmit}
            className="rounded-xl border border-purple-400/30 bg-slate-950/75 p-3.5 flex flex-col gap-2"
          >
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-purple-200">
              <span className="inline-flex items-center gap-1.5">
                <Edit3 className="w-3.5 h-3.5 text-purple-300" />
                {t.nicknameLabel}
              </span>
              <span className="tabular-nums text-slate-400">
                {nickDraft.length}/20
              </span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={20}
                value={nickDraft}
                onChange={(e) => {
                  setNickDraft(e.target.value.slice(0, 20));
                  if (nickError) setNickError(null);
                }}
                placeholder={t.nicknamePlaceholder}
                className="flex-1 min-w-0 px-3 py-2 rounded-lg bg-slate-900/95 border border-purple-400/35 text-sm font-semibold text-white placeholder-slate-500 focus:outline-none focus:border-purple-300"
              />
              <button
                type="submit"
                disabled={savingNick || !nickDraft.trim()}
                className="aaa-btn-forged px-4 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:brightness-110 disabled:opacity-50 text-xs font-extrabold text-white cursor-pointer shrink-0"
              >
                {nickSavedToast ? (
                  <span className="inline-flex items-center gap-1 text-emerald-200">
                    <Check className="w-3.5 h-3.5" /> {t.savedLabel}
                  </span>
                ) : savingNick ? (
                  '...'
                ) : (
                  t.saveBtn
                )}
              </button>
            </div>
            {nickError ? (
              <p className="text-[11px] text-rose-300 font-semibold">{nickError}</p>
            ) : (
              <p className="text-[11px] text-slate-400">{t.nicknameHint}</p>
            )}
          </form>

          <div className="rounded-xl border border-amber-400/25 bg-slate-950/75 p-3.5 flex flex-col gap-2">
            <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-amber-200">
              <span className="inline-flex items-center gap-1.5">
                <Trophy className="w-3.5 h-3.5 text-amber-300" />
                {t.equippedTitleLabel}
              </span>
              <span className="tabular-nums text-slate-400">{availableTitles.length}</span>
            </div>
            <select
              value={equippedTitle}
              onChange={(e) => {
                audio.playSfx('ui');
                onSelectTitle(e.target.value);
              }}
              className="w-full px-3 py-2 rounded-lg bg-slate-900/95 border border-amber-400/35 text-sm font-semibold text-amber-100 focus:outline-none focus:border-amber-300 cursor-pointer"
            >
              <option value="">{currentRankDef.name} ({t.defaultTitleTag})</option>
              {availableTitles.map((item) => (
                <option key={item.id} value={item.id}>
                  {pickLoc(item.labelUz, item.labelEn, item.labelRu, item.labelTr)}
                </option>
              ))}
            </select>
            <p className="text-[11px] text-slate-400">{t.titlesUnlockHint}</p>
          </div>
        </div>

        {/* Ornate Race Awakening & Identity Showcase */}
        {(() => {
          const activeRaceDef = selectedRace ? getRaceDef(selectedRace, lang) : null;
          const activeTokens = selectedRace ? RACE_THEME_TOKENS[selectedRace] : null;
          const skillKeys: RaceSkillKey[] = ['Q', 'F', 'E', 'R'];

          return (
            <div
              className={`relative overflow-hidden rounded-2xl border-2 p-4 transition-all ${
                activeRaceDef
                  ? `bg-gradient-to-br ${activeRaceDef.palette.cardGradient}`
                  : 'border-purple-400/35 bg-slate-950/85'
              }`}
              style={
                activeTokens
                  ? {
                      borderColor: `${activeTokens.frameStroke}cc`,
                      boxShadow: `0 14px 40px rgba(0,0,0,0.7), 0 0 32px ${activeTokens.glowRgba.replace('0.5', '0.26')}`,
                    }
                  : undefined
              }
            >
              {activeTokens && (
                <>
                  <span aria-hidden="true" className="pointer-events-none absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 rounded-tl-xl" style={{ borderColor: activeTokens.frameHighlight }} />
                  <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 rounded-tr-xl" style={{ borderColor: activeTokens.frameHighlight }} />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 rounded-bl-xl" style={{ borderColor: activeTokens.frameHighlight }} />
                  <span aria-hidden="true" className="pointer-events-none absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 rounded-br-xl" style={{ borderColor: activeTokens.frameHighlight }} />
                </>
              )}
              <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0 flex-1">
                  {/* Ornate HD Race Portrait Frame with Perched Crown */}
                  <div className="relative shrink-0 self-start sm:self-center pt-3.5">
                    {selectedRace && (
                      <div className="absolute -top-1 left-1/2 -translate-x-1/2 z-10 pointer-events-none">
                        <RaceCrownEmblem raceId={selectedRace} className="w-20 h-7" />
                      </div>
                    )}
                    <div
                      className="w-24 h-28 rounded-xl border-2 overflow-hidden flex items-center justify-center bg-slate-950"
                      style={{
                        borderColor: activeTokens ? activeTokens.frameHighlight : 'rgba(148,163,184,0.35)',
                        boxShadow: activeTokens ? `0 0 22px ${activeTokens.glowRgba}` : undefined,
                      }}
                    >
                      {selectedRace ? (
                        <RacePortraitArtwork
                          raceId={selectedRace}
                          selected
                          compact
                          className="w-full h-full"
                        />
                      ) : (
                        <Lock className="w-7 h-7 text-slate-400" />
                      )}
                    </div>
                  </div>

                  {/* Race Name, Tagline, Passives & Q/F/E/R Skills */}
                  <div className="min-w-0 flex-1 space-y-2.5">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-purple-200/85">
                        {t.raceLabel}
                      </span>
                      <span
                        className="font-display text-lg sm:text-xl font-black uppercase tracking-wider"
                        style={{
                          color: activeRaceDef ? activeRaceDef.palette.primary : '#cbd5e1',
                          textShadow: activeTokens ? `0 0 14px ${activeTokens.glowRgba}` : undefined,
                        }}
                      >
                        {activeRaceDef ? activeRaceDef.name : raceUnlocked ? t.selectBtn : t.world7RequiredTag}
                      </span>
                      {activeRaceDef && (
                        <span className="text-xs font-semibold text-slate-200/85">
                          · {activeRaceDef.tagline}
                        </span>
                      )}
                    </div>

                    {activeRaceDef ? (
                      <>
                        {/* 3 Glowing Passive Traits */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          {activeRaceDef.passives.map((passive) => (
                            <div
                              key={passive.id}
                              className="flex items-center gap-2 rounded-lg bg-[#070410]/80 border px-2.5 py-1.5"
                              style={{ borderColor: `${activeTokens?.frameStroke ?? '#a855f7'}45` }}
                            >
                              <RacePassiveEmblem
                                icon={passive.icon}
                                color={activeRaceDef.palette.primary}
                                size={16}
                              />
                              <div className="min-w-0">
                                <div className="text-[11px] font-extrabold text-white truncate">
                                  {passive.name}
                                </div>
                                <div className="text-[10px] text-slate-300/85 truncate">
                                  {passive.desc}
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* Q / F / E / R [ULT] Active Skills Strip */}
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                          {skillKeys.map((key) => {
                            const sk = activeRaceDef.skills[key];
                            return (
                              <div
                                key={key}
                                className={`flex items-center gap-1.5 rounded-md border px-2 py-1 ${
                                  sk.isUltimate
                                    ? 'bg-amber-950/45 border-amber-400/65 shadow-[0_0_12px_rgba(251,191,36,0.18)]'
                                    : 'bg-slate-950/82 border-white/12'
                                }`}
                              >
                                <span
                                  className="w-5 h-5 rounded flex items-center justify-center font-mono text-[11px] font-black shrink-0 border"
                                  style={{
                                    color: sk.isUltimate ? '#fef08a' : activeRaceDef.palette.primary,
                                    borderColor: sk.isUltimate ? 'rgba(251,191,36,0.75)' : `${activeRaceDef.palette.primary}75`,
                                    backgroundColor: '#06040f',
                                  }}
                                >
                                  {key}
                                </span>
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-1 text-[10.5px] font-bold text-white truncate">
                                    {selectedRace && (
                                      <RaceSkillGlyph
                                        raceId={selectedRace}
                                        skillKey={key}
                                        color={sk.isUltimate ? '#fde047' : activeRaceDef.palette.primary}
                                        size={11}
                                      />
                                    )}
                                    <span className="truncate">{sk.name}</span>
                                  </div>
                                  {sk.isUltimate && (
                                    <div className="text-[8.5px] font-black uppercase text-amber-300">
                                      {t.ultimateTag}
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </>
                    ) : (
                      <p className="text-xs text-slate-300/90 leading-relaxed max-w-2xl">
                        {raceUnlocked ? t.raceSystemSubtitle : t.raceLockedHint}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Button */}
                <div className="shrink-0 flex lg:flex-col items-stretch gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      onClose();
                      onOpenRaceModal();
                    }}
                    className="aaa-btn-forged px-4 py-2.5 rounded-xl border-2 border-purple-200/70 bg-[linear-gradient(180deg,#7e22ce_0%,#4c1d95_55%,#3b0764_100%)] hover:brightness-115 text-xs font-display font-black tracking-wider uppercase text-white shadow-[0_0_20px_rgba(168,85,247,0.4)] cursor-pointer whitespace-nowrap"
                  >
                    {!raceUnlocked
                      ? t.world7RequiredTag
                      : selectedRace
                      ? isOwner
                        ? t.raceSystemTitle
                        : t.changeRaceBtn
                      : isOwner
                      ? t.raceSystemTitle
                      : t.unlockRaceBtn}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Full 9-Rank Horizontal Progression Ladder */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-purple-200/90">
            <span>{t.rankLadderTitle}</span>
            <span className="text-[11px] font-normal text-emerald-300/90">
              {t.noDemotionNotice}
            </span>
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2">
            {RANK_ORDER.map((rId, idx) => {
              const def = PLAYER_RANKS[rId];
              const unlocked = rId === 'owner' ? hasOwnerRank : idx <= currentRankIndex;
              const isActive = rId === currentRankId;
              const isSelected = rId === selectedInspectRank;
              return (
                <button
                  key={rId}
                  type="button"
                  onClick={() => {
                    audio.playSfx('uiHover');
                    setSelectedInspectRank(rId);
                  }}
                  className={`group relative overflow-hidden rounded-xl p-2.5 flex flex-col items-center gap-1 border transition-all duration-200 cursor-pointer ${
                    isSelected
                      ? `bg-gradient-to-b ${def.badgeBg} ${def.borderClass} scale-[1.04]`
                      : unlocked
                      ? `bg-slate-900/85 border-white/15 hover:border-purple-300/65 hover:-translate-y-0.5`
                      : 'bg-slate-950/70 border-white/8 opacity-60 hover:opacity-90'
                  }`}
                  style={
                    isSelected
                      ? { boxShadow: `0 0 26px ${def.glowColor}55` }
                      : undefined
                  }
                >
                  {isSelected && (
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-x-0 top-0 h-0.5"
                      style={{ background: `linear-gradient(90deg, transparent, ${def.primaryColor}, transparent)` }}
                    />
                  )}
                  {isActive && (
                    <span className="absolute -top-0.5 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-b bg-purple-400 text-slate-950 text-[8.5px] font-extrabold uppercase tracking-wider shadow">
                      {t.activeRankTag}
                    </span>
                  )}
                  <div className="mt-1">
                    <RankCrest rankId={rId} size={46} animate={isActive || isSelected} />
                  </div>
                  <span
                    className="text-[11px] font-extrabold tracking-wide truncate max-w-full"
                    style={{ color: unlocked ? def.primaryColor : '#94a3b8' }}
                  >
                    {def.name}
                  </span>
                  <span className="text-[9px] text-slate-400 tabular-nums">
                    {rId === 'owner' ? 'CREATOR' : `${def.minScore.toLocaleString()}+`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Gothic Rank Showcase Frame */}
        <div
          className={`relative overflow-hidden rounded-2xl border-2 ${inspectedRankDef.borderClass} bg-gradient-to-br ${inspectedRankDef.badgeBg} p-4 sm:p-5 shadow-[0_18px_48px_rgba(0,0,0,0.72)]`}
        >
          {/* Ambient Animated Crest Rays inside Showcase Card */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -left-10 -top-10 w-64 h-64 rounded-full opacity-25 blur-2xl animate-crest-pulse"
            style={{ background: `radial-gradient(circle, ${inspectedRankDef.glowColor}, transparent 70%)` }}
          />
          <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
            {/* Left Crest & Identity */}
            <div className="lg:col-span-4 flex items-center gap-4">
              <div className="relative shrink-0">
                <RankCrest rankId={selectedInspectRank} size={102} animate />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-widest text-purple-200/85">
                  <Sparkles className="w-3 h-3" style={{ color: inspectedRankDef.primaryColor }} />
                  <span>
                    {selectedInspectRank === currentRankId
                      ? t.yourCurrentRank
                      : RANK_ORDER.indexOf(selectedInspectRank) <= currentRankIndex &&
                        (selectedInspectRank !== 'owner' || hasOwnerRank)
                      ? t.unlockedLabel
                      : t.locked}
                  </span>
                </div>
                <h3
                  className="font-display text-2xl font-extrabold tracking-wide"
                  style={{
                    color: inspectedRankDef.primaryColor,
                    textShadow: `0 0 18px ${inspectedRankDef.glowColor}88`,
                  }}
                >
                  {inspectedRankDef.name}
                </h3>
                <p className="text-xs text-slate-200/90 leading-relaxed">
                  {pickLoc(
                    inspectedRankDef.descUz,
                    inspectedRankDef.descEn,
                    inspectedRankDef.descRu,
                    inspectedRankDef.descTr
                  )}
                </p>
              </div>
            </div>

            {/* Center Rank Progress + Next Rank Requirements */}
            <div className="lg:col-span-5 space-y-3 border-y lg:border-y-0 lg:border-x border-white/10 py-3 lg:py-0 lg:px-5">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-200">{t.rankProgressLabel}</span>
                  <span className="tabular-nums text-amber-200">
                    {rankScore.toLocaleString()} /{' '}
                    {nextRankDef ? nextRankDef.minScore.toLocaleString() : 'MAX'}
                  </span>
                </div>
                <div className="h-3 rounded-md bg-slate-950/90 border border-purple-300/35 overflow-hidden p-0.5">
                  <div
                    className="h-full rounded-sm transition-all duration-500"
                    style={{
                      width: `${Math.round(progressRatio * 100)}%`,
                      background: `linear-gradient(90deg, ${currentRankDef.secondaryColor}, ${currentRankDef.primaryColor})`,
                      boxShadow: `0 0 12px ${currentRankDef.glowColor}`,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span>
                    {nextRankDef ? (
                      <>
                        {t.nextRankLabel}:{' '}
                        <strong style={{ color: nextRankDef.primaryColor }}>
                          {nextRankDef.name}
                        </strong>
                      </>
                    ) : (
                      <strong className="text-amber-300">{t.apexRankReached}</strong>
                    )}
                  </span>
                  <span className="tabular-nums text-cyan-300/90 font-mono text-[10px]">
                    {effectivePlayerId}
                  </span>
                </div>
              </div>

              {/* Requirements Checklist for Inspected Rank */}
              <div className="space-y-1.5 pt-1">
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-purple-200/80">
                  {t.requirementsForRank.replace('{rank}', inspectedRankDef.name)}
                </div>
                <div className="space-y-1">
                  {inspectedRequirements.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between gap-2 text-xs rounded-lg bg-slate-950/55 px-2.5 py-1.5 border border-white/8"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        {req.met ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        ) : selectedInspectRank === 'owner' ? (
                          <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        ) : (
                          <Circle className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <span className={req.met ? 'text-emerald-100' : 'text-slate-300'}>
                          {pickLoc(req.labelUz, req.labelEn, req.labelRu, req.labelTr)}
                        </span>
                      </span>
                      {typeof req.target === 'number' && typeof req.current === 'number' && (
                        <span className="text-[11px] font-bold tabular-nums text-slate-300 shrink-0">
                          {Math.min(req.current, req.target).toLocaleString()}/{req.target.toLocaleString()}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Right Perks ("Imtiyozlar") */}
            <div className="lg:col-span-3 space-y-2">
              <div className="text-xs font-extrabold uppercase tracking-wider text-amber-300">
                {t.rankPerksTitle}
              </div>
              <ul className="space-y-2">
                {inspectPerks.map((perk, idx) => (
                  <li key={idx} className="flex items-start gap-2 text-xs text-slate-100">
                    <Sparkles
                      className="w-3.5 h-3.5 mt-0.5 shrink-0"
                      style={{ color: inspectedRankDef.primaryColor }}
                    />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
