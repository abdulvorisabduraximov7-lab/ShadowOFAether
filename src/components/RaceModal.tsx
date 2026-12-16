import React, { useMemo, useState } from 'react';
import { Check, Lock, X } from 'lucide-react';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import {
  RACE_CHANGE_COST,
  RACE_UNLOCK_COST,
  getAllRaces,
  getRaceDef,
  type PlayerRaceId,
  type RaceSkillKey,
} from '../game/races';
import {
  RACE_THEME_TOKENS,
  RaceCrownEmblem,
  RacePassiveEmblem,
  RacePortraitArtwork,
  RaceSkillGlyph,
} from './RaceCrest';
import { SpinningDiamondIcon } from './SwordArt';

interface RaceModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  currentRace: PlayerRaceId | null;
  raceUnlocked: boolean;
  diamonds: number;
  isOwner: boolean;
  equippedSwordId: string;
  onConfirmRace: (raceId: PlayerRaceId) => Promise<void> | void;
  onClose: () => void;
}

const SKILL_KEYS: RaceSkillKey[] = ['Q', 'F', 'E', 'R'];

const FourPointStarFlare: React.FC<{ color?: string; className?: string }> = ({
  color = '#c084fc',
  className = 'w-7 h-7',
}) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <polygon
      points="24,2 28.5,19.5 46,24 28.5,28.5 24,46 19.5,28.5 2,24 19.5,19.5"
      fill={color}
      stroke="#f5f3ff"
      strokeWidth="1.2"
    />
    <circle cx="24" cy="24" r="4.2" fill="#ffffff" />
  </svg>
);

export const RaceModal: React.FC<RaceModalProps> = ({
  lang,
  t,
  currentRace,
  raceUnlocked,
  diamonds,
  isOwner,
  onConfirmRace,
  onClose,
}) => {
  const [inspectedRace, setInspectedRace] = useState<PlayerRaceId>(currentRace ?? 'angel');
  const [savingRace, setSavingRace] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [activeTabByRace, setActiveTabByRace] = useState<Record<PlayerRaceId, 'passives' | 'skills'>>({
    angel: 'passives',
    demon: 'passives',
    hybrid: 'passives',
    shadow: 'passives',
  });

  const races = useMemo(() => getAllRaces(lang), [lang]);
  const selectedDef = useMemo(() => getRaceDef(inspectedRace, lang), [inspectedRace, lang]);
  const selectedTokens = RACE_THEME_TOKENS[inspectedRace];

  const isSameAsEquipped = currentRace === inspectedRace;
  const requiredCost = isOwner ? 0 : currentRace === null ? RACE_UNLOCK_COST : RACE_CHANGE_COST;
  const canAfford = isOwner || diamonds >= requiredCost;
  const canConfirm = raceUnlocked && !isSameAsEquipped && canAfford && !savingRace;

  const raceSaveErrorText =
    lang === 'uz'
      ? 'Irqni saqlashda xatolik yuz berdi. Qayta urinib ko‘ring.'
      : lang === 'ru'
      ? 'Не удалось сохранить расу. Попробуйте снова.'
      : lang === 'tr'
      ? 'Irk kaydedilemedi. Lütfen tekrar deneyin.'
      : 'Failed to save race to your account. Please try again.';

  const savingLabelText =
    lang === 'uz'
      ? 'Saqlanmoqda...'
      : lang === 'ru'
      ? 'Сохранение...'
      : lang === 'tr'
      ? 'Kaydediliyor...'
      : 'Saving...';

  const confirmButtonText = savingRace
    ? savingLabelText
    : !raceUnlocked
    ? t.world7RequiredTag
    : isSameAsEquipped
    ? t.selectedBtn
    : currentRace === null
    ? isOwner
      ? `${t.confirmRaceBtn} (FREE)`
      : t.unlockRaceBtn
    : isOwner
    ? `${t.confirmRaceBtn} (FREE)`
    : t.changeRaceBtn;

  const handleConfirmClick = async () => {
    if (!canConfirm) return;
    setSavingRace(true);
    setSaveError(null);
    audio.playSfx('rankUp');
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    try {
      await Promise.race([
        Promise.resolve(onConfirmRace(inspectedRace)),
        new Promise<never>((_, reject) => {
          timeoutId = setTimeout(() => reject(new Error('FIRESTORE_TIMEOUT')), 12000);
        }),
      ]);
    } catch (err) {
      console.error('Race save failed:', err);
      const rawMsg = err instanceof Error ? err.message : String(err);
      let detailMsg = rawMsg;
      try {
        const parsed = JSON.parse(rawMsg) as { error?: string; operationType?: string; path?: string };
        if (parsed && typeof parsed.error === 'string') {
          detailMsg = `${parsed.error}${parsed.operationType ? ` (${parsed.operationType})` : ''}`;
        }
      } catch {
        // plain string error
      }
      const lowMsg = detailMsg.toLowerCase();
      if (rawMsg.includes('INSUFFICIENT_DIAMONDS')) {
        setSaveError(t.needMoreDiamondsRace);
      } else if (
        rawMsg.includes('AUTH_REQUIRED') ||
        rawMsg.includes('EMAIL_UNVERIFIED') ||
        lowMsg.includes('unauthenticated')
      ) {
        setSaveError(
          lang === 'uz'
            ? 'Avval tasdiqlangan Google akkauntga kiring.'
            : lang === 'ru'
            ? 'Сначала войдите в подтвержденный Google-аккаунт.'
            : 'Please sign in with a verified Google account first.'
        );
      } else if (
        lowMsg.includes('firestore_timeout') ||
        lowMsg.includes('timed out') ||
        lowMsg.includes('offline') ||
        lowMsg.includes('unavailable') ||
        lowMsg.includes('could not reach') ||
        lowMsg.includes('deadline-exceeded') ||
        lowMsg.includes('aborted')
      ) {
        setSaveError(
          lang === 'uz'
            ? 'Server bilan aloqa sekin yoki uzilgan. Qayta urinib ko‘ring.'
            : lang === 'ru'
            ? 'Сервер не отвечает или нет сети. Попробуйте снова.'
            : 'Server connection timed out or offline. Please try again.'
        );
      } else if (lowMsg.includes('quota')) {
        setSaveError(
          lang === 'uz'
            ? 'Ma’lumotlar bazasi kunlik limiti tugagan.'
            : lang === 'ru'
            ? 'Превышена дневная квота базы данных.'
            : 'Database daily quota exceeded.'
        );
      } else {
        setSaveError(`${raceSaveErrorText} [${detailMsg.slice(0, 420)}]`);
      }
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
      setSavingRace(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#04020a]/94 backdrop-blur-md flex items-center justify-center p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={t.raceSystemTitle}
    >
      <div className="relative w-full max-w-[1260px] max-h-[95vh] overflow-y-auto aether-scroll rounded-2xl border-2 border-purple-400/55 bg-[radial-gradient(ellipse_at_top,_rgba(109,40,217,0.36)_0%,_rgba(11,6,24,0.98)_52%,_#05020b_100%)] shadow-[0_32px_96px_rgba(88,28,135,0.68),inset_0_1px_0_rgba(255,255,255,0.2)] p-4 sm:p-6 space-y-5 animate-modal-reveal">
        {/* Cathedral Spires & Eclipsed Moon Atmospheric Header Art */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-44 overflow-hidden rounded-t-2xl opacity-55" aria-hidden="true">
          <svg viewBox="0 0 1200 180" preserveAspectRatio="none" className="w-full h-full">
            <defs>
              <radialGradient id="raceEclipseMoon" cx="88%" cy="34%" r="16%">
                <stop offset="0%" stopColor="#040108" />
                <stop offset="68%" stopColor="#05020b" />
                <stop offset="86%" stopColor="#a855f7" stopOpacity="0.9" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0" />
              </radialGradient>
            </defs>
            <circle cx="1055" cy="60" r="46" fill="url(#raceEclipseMoon)" />
            <path
              d="M0 180 L0 122 L28 96 L46 128 L72 64 L98 128 L138 110 L175 44 L212 110 L254 134 L310 144 L310 180 Z M920 180 L950 112 L978 58 L1006 112 L1052 94 L1088 38 L1124 94 L1164 68 L1200 124 L1200 180 Z"
              fill="#070312"
              fillOpacity="0.85"
            />
          </svg>
        </div>

        {/* Top Title Banner matching reference image ("RACE SYSTEM") */}
        <div className="relative flex flex-col items-center justify-center pt-1 pb-2 text-center">
          {/* Top-right Balance & Close Controls */}
          <div className="w-full flex items-center justify-end gap-2 sm:absolute sm:top-0 sm:right-0 sm:w-auto mb-2 sm:mb-0 z-10">
            <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-cyan-400/45 bg-slate-950/90 text-xs font-extrabold text-cyan-200 tabular-nums shadow-[0_0_16px_rgba(34,211,238,0.18)]">
              <SpinningDiamondIcon size={15} />
              <span>{isOwner ? '∞' : diamonds.toLocaleString()}</span>
            </div>
            <button
              type="button"
              disabled={savingRace}
              onClick={() => {
                if (savingRace) return;
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-purple-300/35 bg-slate-950/90 text-xs font-semibold text-slate-200 hover:border-purple-300 disabled:opacity-50 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>{t.close}</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-3 sm:gap-5">
            <span className="hidden sm:block w-24 h-[2px] bg-gradient-to-r from-transparent via-purple-400 to-amber-200" />
            <FourPointStarFlare color="#c084fc" className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_0_12px_rgba(192,132,252,0.9)]" />
            <h2
              className="font-display text-2xl sm:text-4xl font-black tracking-[0.16em] uppercase bg-gradient-to-b from-white via-purple-100 to-purple-300 bg-clip-text text-transparent"
              style={{ textShadow: '0 0 28px rgba(168,85,247,0.55)' }}
            >
              {t.raceSystemTitle}
            </h2>
            <FourPointStarFlare color="#c084fc" className="w-6 h-6 sm:w-7 sm:h-7 drop-shadow-[0_0_12px_rgba(192,132,252,0.9)]" />
            <span className="hidden sm:block w-24 h-[2px] bg-gradient-to-l from-transparent via-purple-400 to-amber-200" />
          </div>
          <p className="mt-1 text-xs sm:text-sm text-purple-100/85 tracking-wide">
            — {t.raceSystemSubtitle} —
          </p>
        </div>

        {/* World 7 Lock Banner if viewed before unlocking */}
        {!raceUnlocked && (
          <div className="relative rounded-xl border border-amber-400/55 bg-amber-950/40 px-4 py-3 flex items-center gap-3 text-amber-100 text-xs sm:text-sm font-semibold">
            <Lock className="w-5 h-5 text-amber-300 shrink-0" />
            <span>{t.raceLockedHint}</span>
          </div>
        )}

        {/* 4 Ornate Gothic Race Cards */}
        <div className="relative grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 pt-5">
          {races.map((race) => {
            const isSelected = inspectedRace === race.id;
            const isEquipped = currentRace === race.id;
            const activeTab = activeTabByRace[race.id];
            const tokens = RACE_THEME_TOKENS[race.id];

            return (
              <div
                key={race.id}
                onClick={() => {
                  if (!isSelected && !savingRace) {
                    audio.playSfx('uiHover');
                    setSaveError(null);
                    setInspectedRace(race.id);
                  }
                }}
                className={`group relative flex flex-col rounded-xl border-2 bg-gradient-to-b ${race.palette.cardGradient} transition-all duration-200 cursor-pointer ${
                  isSelected ? '-translate-y-1.5' : 'opacity-92 hover:opacity-100 hover:-translate-y-0.5'
                }`}
                style={{
                  borderColor: isSelected ? tokens.frameHighlight : `${tokens.frameStroke}88`,
                  boxShadow: isSelected
                    ? `0 0 38px ${tokens.glowRgba}, inset 0 0 20px ${tokens.glowRgba.replace('0.5', '0.2')}`
                    : `0 12px 32px rgba(0,0,0,0.65), inset 0 0 10px rgba(255,255,255,0.04)`,
                }}
              >
                {/* Ornate Gothic Corner Filigree Accents */}
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-0.5 -left-0.5 w-4 h-4 border-t-2 border-l-2 rounded-tl-md"
                  style={{ borderColor: tokens.frameHighlight }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-0.5 -right-0.5 w-4 h-4 border-t-2 border-r-2 rounded-tr-md"
                  style={{ borderColor: tokens.frameHighlight }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-0.5 -left-0.5 w-4 h-4 border-b-2 border-l-2 rounded-bl-md"
                  style={{ borderColor: tokens.frameHighlight }}
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -bottom-0.5 -right-0.5 w-4 h-4 border-b-2 border-r-2 rounded-br-md"
                  style={{ borderColor: tokens.frameHighlight }}
                />

                {/* Perched Gothic Crown Emblem */}
                <div className="-mt-6 flex justify-center pointer-events-none z-10">
                  <RaceCrownEmblem raceId={race.id} className="w-28 h-11" />
                </div>

                {/* Title & Tagline */}
                <div className="px-3.5 pt-0.5 pb-2 text-center space-y-0.5">
                  <div className="flex items-center justify-center gap-2">
                    <h3
                      className="font-display text-2xl font-black tracking-[0.14em] uppercase"
                      style={{
                        color: race.palette.primary,
                        textShadow: `0 0 18px ${tokens.glowRgba}`,
                      }}
                    >
                      {race.name}
                    </h3>
                    {isEquipped && (
                      <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/65 text-[9.5px] font-extrabold uppercase text-emerald-200">
                        {t.activeRankTag}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] font-semibold tracking-wider text-slate-200/90">
                    {race.tagline}
                  </p>
                </div>

                {/* Full HD Gothic Portrait Stage */}
                <div className="px-3">
                  <div
                    className="relative aspect-[4/4.3] rounded-lg overflow-hidden border"
                    style={{ borderColor: `${tokens.frameStroke}aa` }}
                  >
                    <RacePortraitArtwork
                      raceId={race.id}
                      selected={isSelected}
                      className="w-full h-full"
                    />
                  </div>
                </div>

                {/* Ornate Gothic Divider & Passive Traits / Skills Switch */}
                <div className="px-3 pt-2.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 px-1" aria-hidden="true">
                    <span className="flex-1 h-px" style={{ background: `linear-gradient(90deg, transparent, ${tokens.frameStroke}95)` }} />
                    <span className="text-[9px] tracking-[0.22em] font-black uppercase" style={{ color: tokens.frameHighlight }}>
                      ✦ {activeTab === 'passives' ? t.passiveTraitsLabel : 'Q · F · E · R'} ✦
                    </span>
                    <span className="flex-1 h-px" style={{ background: `linear-gradient(270deg, transparent, ${tokens.frameStroke}95)` }} />
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-[#06030e]/95 p-1 border border-white/12">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        audio.playSfx('ui');
                        setActiveTabByRace((prev) => ({ ...prev, [race.id]: 'passives' }));
                      }}
                      className={`py-1 rounded-md text-[10.5px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                        activeTab === 'passives'
                          ? 'bg-purple-500/35 text-white border border-purple-300/60 shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      ✦ {t.passiveTraitsLabel}
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        audio.playSfx('ui');
                        setActiveTabByRace((prev) => ({ ...prev, [race.id]: 'skills' }));
                      }}
                      className={`py-1 rounded-md text-[10.5px] font-extrabold uppercase tracking-wider transition-all cursor-pointer ${
                        activeTab === 'skills'
                          ? 'bg-purple-500/35 text-white border border-purple-300/60 shadow-[0_0_10px_rgba(168,85,247,0.3)]'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Q / F / E / R
                    </button>
                  </div>
                </div>

                {/* Traits OR Q/F/E/R Skills */}
                <div className="px-3.5 py-2.5 flex-1 space-y-2">
                  {activeTab === 'passives' ? (
                    race.passives.map((passive) => (
                      <div
                        key={passive.id}
                        className="flex items-start gap-2.5 rounded-lg bg-[#070410]/86 border px-2.5 py-2 transition-colors"
                        style={{ borderColor: `${tokens.frameStroke}48` }}
                      >
                        <div
                          className="mt-0.5 w-7 h-7 rounded-md bg-slate-950/95 border flex items-center justify-center shrink-0"
                          style={{
                            borderColor: `${tokens.frameStroke}85`,
                            boxShadow: `0 0 12px ${tokens.glowRgba.replace('0.5', '0.3')}`,
                          }}
                        >
                          <RacePassiveEmblem icon={passive.icon} color={race.palette.primary} size={18} />
                        </div>
                        <div className="min-w-0">
                          <div
                            className="text-xs font-extrabold leading-tight"
                            style={{ color: race.palette.primary }}
                          >
                            {passive.name}
                          </div>
                          <div className="text-[11px] text-slate-200/85 leading-snug">
                            ({passive.desc})
                          </div>
                        </div>
                      </div>
                    ))
                  ) : (
                    SKILL_KEYS.map((key) => {
                      const sk = race.skills[key];
                      return (
                        <div
                          key={key}
                          className={`flex items-start gap-2 rounded-lg border px-2.5 py-1.5 ${
                            sk.isUltimate
                              ? 'bg-amber-950/42 border-amber-400/65 shadow-[0_0_14px_rgba(251,191,36,0.16)]'
                              : 'bg-[#070410]/86 border-white/12'
                          }`}
                        >
                          <span
                            className="mt-0.5 w-6 h-6 rounded-md flex items-center justify-center font-mono text-xs font-black shrink-0 border"
                            style={{
                              color: sk.isUltimate ? '#fef08a' : race.palette.primary,
                              borderColor: sk.isUltimate ? 'rgba(251,191,36,0.75)' : `${race.palette.primary}88`,
                              backgroundColor: 'rgba(6, 4, 16, 0.96)',
                            }}
                          >
                            {key}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-white truncate">
                                <RaceSkillGlyph
                                  raceId={race.id}
                                  skillKey={key}
                                  color={sk.isUltimate ? '#fde047' : race.palette.primary}
                                  size={13}
                                />
                                <span className="truncate">{sk.name}</span>
                              </span>
                              {sk.isUltimate && (
                                <span className="px-1.5 py-0.5 rounded bg-amber-400/25 border border-amber-300/65 text-[9px] font-black uppercase text-amber-200 shrink-0">
                                  {t.ultimateTag}
                                </span>
                              )}
                            </div>
                            <p className="text-[10.5px] text-slate-300/90 leading-snug">
                              {sk.desc}
                            </p>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Sculpted Gothic Footer Select Button */}
                <div className="px-4 pb-3.5 pt-0.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      if (savingRace) return;
                      audio.playSfx('ui');
                      setSaveError(null);
                      setInspectedRace(race.id);
                    }}
                    className={`w-full py-2 rounded-lg font-display text-xs font-black tracking-[0.14em] uppercase border-2 transition-all cursor-pointer ${
                      isSelected
                        ? 'text-slate-950'
                        : 'bg-[#0c0718]/95 text-slate-100 hover:brightness-125'
                    }`}
                    style={
                      isSelected
                        ? {
                            borderColor: tokens.frameHighlight,
                            background: `linear-gradient(180deg, ${tokens.frameHighlight}, ${race.palette.primary} 55%, ${race.palette.secondary})`,
                            boxShadow: `0 0 22px ${tokens.glowRgba}`,
                          }
                        : {
                            borderColor: `${tokens.frameStroke}99`,
                          }
                    }
                  >
                    {isSelected ? t.selectedBtn : t.selectBtn}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Selected Race Gothic Command Bar */}
        <div
          className="relative rounded-2xl border-2 bg-[#070411]/95 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
          style={{
            borderColor: `${selectedTokens.frameStroke}aa`,
            boxShadow: `0 0 36px ${selectedTokens.glowRgba.replace('0.5', '0.22')}`,
          }}
        >
          {/* Left: Selected Race Crest & Description */}
          <div className="lg:col-span-5 flex items-center gap-3.5">
            <div
              className="w-16 h-16 rounded-xl border-2 overflow-hidden shrink-0"
              style={{
                borderColor: selectedTokens.frameHighlight,
                boxShadow: `0 0 22px ${selectedTokens.glowRgba}`,
              }}
            >
              <RacePortraitArtwork raceId={inspectedRace} selected compact className="w-full h-full" />
            </div>
            <div className="min-w-0 space-y-1">
              <div className="flex items-center gap-2">
                <h4
                  className="font-display text-lg sm:text-xl font-black uppercase tracking-wider"
                  style={{ color: selectedDef.palette.primary }}
                >
                  {selectedDef.name} {t.raceLabel}
                </h4>
              </div>
              <p className="text-xs text-slate-200/90 leading-relaxed">
                {selectedDef.summary}
              </p>
            </div>
          </div>

          {/* Center: Key Features Checklist */}
          <div className="lg:col-span-4 border-y lg:border-y-0 lg:border-x border-white/12 py-3 lg:py-0 lg:px-4 space-y-1.5">
            <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-200">
              {t.keyFeaturesLabel}:
            </div>
            <ul className="space-y-1">
              {selectedDef.keyFeatures.map((feat, i) => (
                <li key={i} className="flex items-center gap-2 text-xs text-slate-100">
                  <Check className="w-3.5 h-3.5 shrink-0" style={{ color: selectedDef.palette.primary }} />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Right: Cost & Ornate Confirm CTA */}
          <div className="lg:col-span-3 flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs px-1">
              <span className="text-slate-300">
                {currentRace === null ? t.initialCostLabel : t.changeCostLabel}
              </span>
              {!isSameAsEquipped && (
                <span className={`font-extrabold tabular-nums inline-flex items-center gap-1 ${canAfford ? 'text-cyan-200' : 'text-rose-300'}`}>
                  {isOwner ? 'FREE' : `${requiredCost.toLocaleString()} ◆`}
                </span>
              )}
            </div>
            {!canAfford && !isSameAsEquipped && raceUnlocked && (
              <p className="text-[11px] text-rose-300 font-semibold px-1">
                {t.needMoreDiamondsRace}
              </p>
            )}
            {saveError && (
              <p className="text-[11px] text-rose-300 font-semibold px-1">
                {saveError}
              </p>
            )}
            <button
              type="button"
              disabled={!canConfirm}
              onClick={() => void handleConfirmClick()}
              className="aaa-btn-forged w-full py-3 px-4 rounded-xl border-2 border-purple-200/80 bg-[linear-gradient(180deg,#7e22ce_0%,#4c1d95_52%,#3b0764_100%)] hover:brightness-115 disabled:opacity-45 disabled:cursor-not-allowed font-display text-sm font-black uppercase tracking-[0.12em] text-white shadow-[0_0_26px_rgba(168,85,247,0.5)] cursor-pointer"
            >
              {confirmButtonText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
