import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Lock, Shield, Sparkles, Sword, X } from 'lucide-react';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import {
  getLocalizedSwordAbility,
  RARITY_META,
  RARITY_ORDER,
  SWORDS,
  type SwordDef,
  type SwordRarity,
} from '../game/swords';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';
import { SwordPedestalBase } from './Sword3DView';

interface SwordsModalProps {
  lang?: LanguageCode;
  t?: TranslationBundle;
  diamonds: number;
  isInfiniteDiamonds?: boolean;
  phase2Unlocked?: boolean;
  ownedSwords: string[];
  equippedSwordId: string;
  onEquipSword: (swordId: string) => void;
  onUnequipSword: () => void;
  onOpenGacha: () => void;
  onClose: () => void;
}

const COPY: Record<'en' | 'uz' | 'ru' | 'tr', {
  unlockedLabel: string;
  allGalleryHint: string;
  all: string;
  scrollUp: string;
  scrollDown: string;
  equipped: string;
  locked: string;
  attackDmg: string;
  critStrike: string;
  hpOnHit: string;
  hpOnKill: string;
  aetherRegen: string;
  speedReach: string;
  specialAbility: string;
  noAbility: string;
  world5Resist: string;
  phase2Resist: string;
  unlockVia: string;
  unequipBtn: string;
  equipBtn: string;
}> = {
  en: {
    unlockedLabel: 'Unlocked swords',
    allGalleryHint: 'All {n} unique blades displayed in full view',
    all: 'All',
    scrollUp: 'Scroll up',
    scrollDown: 'Scroll down',
    equipped: 'Equipped',
    locked: 'Locked',
    attackDmg: 'Attack Damage',
    critStrike: 'Critical Strike',
    hpOnHit: 'HP on Hit',
    hpOnKill: 'HP on Kill',
    aetherRegen: 'Aether Recovery',
    speedReach: 'Speed & Reach',
    specialAbility: 'Special Ability',
    noAbility: 'Special Ability: None (Standard strike)',
    world5Resist: 'Demons and bosses from World 5 onward resist this tier (1.5× less damage).',
    phase2Resist: 'Phase 2 (The Hell) enemies and bosses have 2× resistance against Mythic and lower tiers!',
    unlockVia: 'Unlock via {gacha} ({cost}◆)',
    unequipBtn: 'Unequip Sword',
    equipBtn: 'Equip Sword',
  },
  uz: {
    unlockedLabel: 'Ochilgan qilichlar',
    allGalleryHint: "Barcha {n} ta noyob qilich to'liq ko'rinishda",
    all: 'Hammasi',
    scrollUp: 'Yuqoriga surish',
    scrollDown: 'Pastga surish',
    equipped: 'Jihozlangan',
    locked: 'Ochilmagan',
    attackDmg: 'Hujum Zarari',
    critStrike: 'Kritik Zarba',
    hpOnHit: 'Har Zarbada Jon',
    hpOnKill: "O'ldirganda Jon",
    aetherRegen: 'Aether Tiklash',
    speedReach: 'Tezlik & Masofa',
    specialAbility: 'Maxsus Qobiliyat',
    noAbility: "Maxsus Qobiliyat: Yo'q (Oddiy zarba)",
    world5Resist: 'World 5 dan keyin demonlar va bosslarda bu rankka qarshilik bor: 1.5× kam zarar beradi.',
    phase2Resist: 'Phase 2 (The Hell) dunyolarida Mythic va undan past ranklarga qarshi 2× Immune mavjud!',
    unlockVia: '{gacha} orqali ochish ({cost}◆)',
    unequipBtn: 'Qilichni Yechish (Unequip)',
    equipBtn: 'Qilichni Jihozlash (Equip)',
  },
  ru: {
    unlockedLabel: 'Открыто мечей',
    allGalleryHint: 'Все {n} уникальных клинков в полном обзоре',
    all: 'Все',
    scrollUp: 'Прокрутить вверх',
    scrollDown: 'Прокрутить вниз',
    equipped: 'Экипирован',
    locked: 'Закрыто',
    attackDmg: 'Урон атаки',
    critStrike: 'Крит. удар',
    hpOnHit: 'HP за удар',
    hpOnKill: 'HP за убийство',
    aetherRegen: 'Восст. Эфира',
    speedReach: 'Скорость и дальность',
    specialAbility: 'Особый навык',
    noAbility: 'Особый навык: Нет (Обычный удар)',
    world5Resist: 'После Мира 5 демоны и боссы имеют сопротивление этому рангу (в 1.5× меньше урона).',
    phase2Resist: 'Во 2-й фазе (The Hell) у врагов и боссов 2× сопротивление к Mythic и ниже!',
    unlockVia: 'Открыть через {gacha} ({cost}◆)',
    unequipBtn: 'Снять меч',
    equipBtn: 'Экипировать меч',
  },
  tr: {
    unlockedLabel: 'Açılan kılıçlar',
    allGalleryHint: 'Tüm {n} eşsiz kılıç tam görünümde',
    all: 'Tümü',
    scrollUp: 'Yukarı kaydır',
    scrollDown: 'Aşağı kaydır',
    equipped: 'Kuşanıldı',
    locked: 'Kilitli',
    attackDmg: 'Saldırı Hasarı',
    critStrike: 'Kritik Vuruş',
    hpOnHit: 'Vuruşta Can',
    hpOnKill: 'Öldürmede Can',
    aetherRegen: 'Aether Yenileme',
    speedReach: 'Hız & Menzil',
    specialAbility: 'Özel Yetenek',
    noAbility: 'Özel Yetenek: Yok (Standart vuruş)',
    world5Resist: 'Dünya 5 sonrasında iblisler ve bosslar bu kademeye dirençlidir (1.5× daha az hasar).',
    phase2Resist: '2. Faz (The Hell) dünyalarında Mythic ve altı kademelere karşı 2× direnç vardır!',
    unlockVia: '{gacha} ile aç ({cost}◆)',
    unequipBtn: 'Kılıcı Çıkar',
    equipBtn: 'Kılıcı Kuşan',
  },
};

export function SwordsModal({
  lang = 'en',
  t,
  diamonds,
  isInfiniteDiamonds = false,
  phase2Unlocked = false,
  ownedSwords,
  equippedSwordId,
  onEquipSword,
  onUnequipSword,
  onOpenGacha,
  onClose,
}: SwordsModalProps) {
  const c = COPY[lang as keyof typeof COPY] ?? COPY.en;
  const [filter, setFilter] = useState<'all' | SwordRarity>('all');
  const gridRef = useRef<HTMLDivElement | null>(null);

  const availableSwords = useMemo(
    () =>
      phase2Unlocked
        ? SWORDS
        : SWORDS.filter((s) => s.rarity !== 'divine' && s.rarity !== 'demon'),
    [phase2Unlocked]
  );

  const availableRarities = useMemo(
    () =>
      phase2Unlocked
        ? RARITY_ORDER
        : RARITY_ORDER.filter((r) => r !== 'divine' && r !== 'demon'),
    [phase2Unlocked]
  );

  const visibleOwnedCount = useMemo(
    () => availableSwords.filter((s) => ownedSwords.includes(s.id)).length,
    [availableSwords, ownedSwords]
  );

  useEffect(() => {
    if (!phase2Unlocked && (filter === 'divine' || filter === 'demon')) {
      setFilter('all');
    }
  }, [phase2Unlocked, filter]);

  const visibleSwords = useMemo(() => {
    const list =
      filter === 'all' ? [...availableSwords] : availableSwords.filter((s) => s.rarity === filter);
    list.sort((a, b) => {
      const rDiff = RARITY_META[a.rarity].order - RARITY_META[b.rarity].order;
      if (rDiff !== 0) return rDiff;
      return b.damageBonus - a.damageBonus;
    });
    return list;
  }, [filter, availableSwords]);

  const [selectedId, setSelectedId] = useState<string>(() => {
    if (
      equippedSwordId &&
      ownedSwords.includes(equippedSwordId) &&
      availableSwords.some((s) => s.id === equippedSwordId)
    ) {
      return equippedSwordId;
    }
    const firstOwned = availableSwords.find((s) => ownedSwords.includes(s.id));
    if (firstOwned) return firstOwned.id;
    return availableSwords[0]?.id ?? '';
  });

  const selectedSword: SwordDef | null = useMemo(() => {
    if (selectedId) {
      const found = visibleSwords.find((s) => s.id === selectedId);
      if (found) return found;
      const globalFound = availableSwords.find((s) => s.id === selectedId);
      if (globalFound && filter === 'all') return globalFound;
    }
    return visibleSwords[0] ?? null;
  }, [selectedId, visibleSwords, availableSwords, filter]);

  const isSelectedOwned = selectedSword ? ownedSwords.includes(selectedSword.id) : false;
  const isEquipped = selectedSword ? equippedSwordId === selectedSword.id : false;

  const scrollGrid = (delta: number) => {
    if (!gridRef.current) return;
    audio.playSfx('ui');
    gridRef.current.scrollBy({ top: delta, behavior: 'smooth' });
  };

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-start sm:items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="my-auto relative aaa-glass-panel border border-cyan-400/40 rounded-2xl max-w-[95vw] xl:max-w-[1380px] w-full p-4 sm:p-5 space-y-3.5 animate-modal-reveal overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
        />
        {/* Top Sanctuary Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-cyan-500/25 to-indigo-600/25 border border-cyan-300/50 text-cyan-200 shadow-[0_0_20px_rgba(56,189,248,0.25)]">
              <Sword className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                Sanctuary Armory
              </h2>
              <p className="text-[11px] text-slate-400 tabular-nums">
                {c.unlockedLabel}: <strong className="text-slate-200">{visibleOwnedCount} / {availableSwords.length}</strong> · {c.allGalleryHint.replace('{n}', String(availableSwords.length))}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            {/* Top-Right 3D Diamond Counter */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-400/50 shadow-[0_0_18px_rgba(56,189,248,0.22),inset_0_1px_0_rgba(255,255,255,0.12)]">
              <SpinningDiamondIcon size={18} />
              <span className="text-sm font-bold tabular-nums text-cyan-100">
                {isInfiniteDiamonds ? '∞' : diamonds}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-cyan-300/80 font-semibold">
                {t?.diamonds ?? 'Diamonds'}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t?.close ?? 'Close'}</span>
            </button>
          </div>
        </div>

        {/* Segmented Rarity Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-950/75 p-1.5 rounded-xl border border-slate-800/80">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                audio.playSfx('ui');
                setFilter('all');
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                filter === 'all'
                  ? 'bg-cyan-500/20 text-cyan-100 border border-cyan-400/60 shadow-[0_0_12px_rgba(34,211,238,0.2)]'
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              {c.all} ({availableSwords.length})
            </button>
            {availableRarities.map((r) => {
              const meta = RARITY_META[r];
              const totalInTier = availableSwords.filter((s) => s.rarity === r).length;
              const count = availableSwords.filter((s) => s.rarity === r && ownedSwords.includes(s.id)).length;
              return (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    audio.playSfx('ui');
                    setFilter(r);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer whitespace-nowrap border ${
                    filter === r
                      ? `${meta.borderClass} bg-slate-900/95`
                      : 'border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/50'
                  }`}
                  style={filter === r ? { color: meta.color } : undefined}
                >
                  {meta.label} <span className="opacity-75 tabular-nums">{count}/{totalInTier}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => scrollGrid(-260)}
              aria-label={c.scrollUp}
              className="aaa-btn-forged w-8 h-8 rounded-lg bg-slate-900 hover:bg-cyan-950 border border-cyan-400/40 text-cyan-200 inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronUp className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollGrid(260)}
              aria-label={c.scrollDown}
              className="aaa-btn-forged w-8 h-8 rounded-lg bg-slate-900 hover:bg-cyan-950 border border-cyan-400/40 text-cyan-200 inline-flex items-center justify-center cursor-pointer"
            >
              <ChevronDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Pedestal Gallery — 8 columns on lg+ so all 64 swords fit completely in 8 clean rows */}
          <div
            ref={gridRef}
            className={`lg:col-span-8 max-h-[76vh] overflow-y-auto aether-scroll pr-1.5 grid gap-1.5 content-start ${
              filter === 'all'
                ? 'grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8'
                : 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4'
            }`}
          >
            {visibleSwords.map((sw) => {
              const meta = RARITY_META[sw.rarity];
              const owned = ownedSwords.includes(sw.id);
              const active = selectedSword?.id === sw.id;
              const equipped = equippedSwordId === sw.id;
              const compactAll = filter === 'all';

              const isDemon = sw.rarity === 'demon';
              const isDivine = sw.rarity === 'divine';
              const isMythicPlus =
                sw.rarity === 'mythic' ||
                sw.rarity === 'immortal' ||
                isDivine ||
                isDemon;
              const isMidHigh =
                sw.rarity === 'rare' ||
                sw.rarity === 'epic' ||
                sw.rarity === 'legendary';

              return (
                <button
                  key={sw.id}
                  type="button"
                  onClick={() => {
                    audio.playSfx('ui');
                    setSelectedId(sw.id);
                  }}
                  className={`group relative aaa-card-interactive overflow-hidden rounded-xl border ${
                    compactAll ? 'px-1.5 pt-2 pb-1.5 gap-0.5' : 'p-3 gap-1.5'
                  } flex flex-col items-center justify-between text-center cursor-pointer ${
                    active
                      ? `${meta.borderClass} bg-gradient-to-b ${meta.badgeBg} ring-2 ${
                          isDemon ? 'ring-rose-500/85' : isDivine ? 'ring-amber-200/85' : 'ring-white/45'
                        } -translate-y-0.5`
                      : isDemon
                      ? 'border-rose-500/70 bg-gradient-to-b from-[#1e0412] via-[#0b020c] to-[#040107] hover:border-orange-400/85'
                      : isDivine
                      ? 'border-amber-200/75 bg-gradient-to-b from-[#0f294d] via-[#153159] to-[#0a162b] hover:border-cyan-200/95'
                      : owned
                      ? `${meta.borderClass} bg-gradient-to-b ${meta.badgeBg} hover:border-cyan-300/75`
                      : 'border-slate-800/85 bg-gradient-to-b from-[#0c1226] to-[#060914] hover:border-slate-600'
                  }`}
                  style={{
                    boxShadow: active
                      ? isDemon
                        ? '0 0 30px rgba(244, 63, 94, 0.78), 0 0 14px rgba(168, 85, 247, 0.55), inset 0 0 24px rgba(4, 1, 9, 0.92)'
                        : isDivine
                        ? '0 0 30px rgba(56, 189, 248, 0.72), 0 0 14px rgba(253, 224, 71, 0.55), inset 0 0 18px rgba(56, 189, 248, 0.25)'
                        : `0 0 26px ${meta.glowRgba}`
                      : isDemon
                      ? '0 0 20px rgba(190, 18, 60, 0.48), inset 0 0 18px rgba(4, 1, 9, 0.88)'
                      : isDivine
                      ? '0 0 20px rgba(56, 189, 248, 0.42), inset 0 0 14px rgba(253, 224, 71, 0.16)'
                      : meta.hasRays
                      ? `0 0 14px ${sw.glowColor}32`
                      : isMidHigh
                      ? `0 0 10px ${sw.glowColor}22`
                      : `0 0 6px ${sw.glowColor}14`,
                  }}
                >
                  {/* Tiered Aura Layer: Demon = roaring magma/crimson/violet hellfire & obsidian crests; Divine/Immortal = aurora prism & solar flames (ZERO spinning conic rays!) */}
                  {isDemon ? (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
                      <div
                        className="absolute inset-0 animate-demon-smoke"
                        style={{
                          background: `radial-gradient(circle at 50% 42%, rgba(3,1,8,0.92) 0%, ${sw.glowColor}50 48%, ${sw.accentColor}2e 76%, transparent 100%)`,
                        }}
                      />
                      {/* Roaring bottom hellfire flame tongues */}
                      <div
                        className="absolute inset-x-0 bottom-0 h-1/2 animate-gacha-flame-plume"
                        style={{
                          background: `linear-gradient(0deg, ${sw.glowColor}45 0%, rgba(249,115,22,0.22) 48%, transparent 100%)`,
                        }}
                      />
                      {/* Horned Obsidian Demon Gate Pillars, Bat Wings & Fangs */}
                      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-88">
                        <polygon points="0,100 0,0 7,0 5,100" fill="#07010a" stroke="#e11d48" strokeWidth="0.9" />
                        <polygon points="100,100 100,0 93,0 95,100" fill="#07010a" stroke="#9333ea" strokeWidth="0.9" />
                        <path d="M0 16 C3 6 10 2 24 0 L11 12 L4 20 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="0.9" />
                        <path d="M100 16 C97 6 90 2 76 0 L89 12 L96 20 Z" fill="#09020e" stroke="#a855f7" strokeWidth="0.9" />
                        <path d="M40 44 L10 24 L23 42 L8 53 L38 56 Z" fill="#07020c" stroke={sw.glowColor} strokeWidth="0.7" opacity="0.65" />
                        <path d="M60 44 L90 24 L77 42 L92 53 L62 56 Z" fill="#07020c" stroke={sw.accentColor} strokeWidth="0.7" opacity="0.65" />
                        <polygon points="28,0 32,9 36,0" fill="#be123c" opacity="0.75" />
                        <polygon points="64,0 68,9 72,0" fill="#9333ea" opacity="0.75" />
                      </svg>
                    </div>
                  ) : (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden rounded-xl">
                      <div
                        className="absolute inset-0 animate-sword-aura"
                        style={{
                          opacity: isMythicPlus ? 0.72 : isMidHigh ? 0.48 : 0.3,
                          background: isDivine
                            ? 'radial-gradient(circle at 50% 40%, rgba(253,224,71,0.34) 0%, rgba(56,189,248,0.24) 50%, rgba(168,85,247,0.16) 80%, transparent 100%)'
                            : `radial-gradient(circle at 50% 44%, ${sw.glowColor}42 0%, ${meta.color}1c 56%, transparent 88%)`,
                        }}
                      />
                      {(isDivine || sw.rarity === 'immortal') ? (
                        <>
                          {/* Silky Aurora Prism Sweep + Faceted Octagram Frame (replaces conic sunburst rays) */}
                          <div
                            className="absolute -inset-y-4 -left-1/2 w-[200%] animate-gacha-aurora"
                            style={{
                              background: isDivine
                                ? 'linear-gradient(110deg, transparent 20%, rgba(56,189,248,0.22) 38%, rgba(253,224,71,0.26) 50%, rgba(192,132,252,0.2) 62%, transparent 80%)'
                                : 'linear-gradient(110deg, transparent 22%, rgba(253,224,71,0.24) 44%, rgba(103,232,249,0.2) 58%, transparent 80%)',
                            }}
                          />
                          {isDivine && (
                            <>
                              <div
                                className="absolute inset-x-0 bottom-0 h-1/2 animate-gacha-flame-plume"
                                style={{
                                  background:
                                    'linear-gradient(0deg, rgba(251,191,36,0.36) 0%, rgba(56,189,248,0.2) 48%, transparent 100%)',
                                }}
                              />
                              <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                                <rect x="0" y="0" width="5" height="100" fill="#0d264d" stroke="#fde047" strokeWidth="0.8" />
                                <rect x="95" y="0" width="5" height="100" fill="#0d264d" stroke="#38bdf8" strokeWidth="0.8" />
                                <path d="M5 6 Q50 -2 95 6" fill="none" stroke="#fde047" strokeWidth="1.2" />
                                <path d="M0 0 L20 0 L9 9 L2 3 Z" fill="#fde047" />
                                <path d="M100 0 L80 0 L91 9 L98 3 Z" fill="#38bdf8" />
                              </svg>
                            </>
                          )}
                        </>
                      ) : meta.hasRays ? (
                        <div
                          className="absolute inset-2 rotate-45 border border-dashed opacity-35 animate-gacha-octagram"
                          style={{ borderColor: sw.glowColor }}
                        />
                      ) : null}
                    </div>
                  )}

                  {/* Minimal Floating Corner Icon (Zero text labels on cards!) */}
                  {(equipped || !owned) && (
                    <span className="pointer-events-none absolute top-1.5 right-1.5 z-10">
                      {equipped ? (
                        <Check className="w-3 h-3 text-emerald-300 drop-shadow" aria-label={c.equipped} />
                      ) : (
                        <Lock className="w-2.5 h-2.5 text-slate-400/85" aria-label={c.locked} />
                      )}
                    </span>
                  )}

                  {/* Unclipped Full Sword Artwork + Sculpted Pedestal for Demon / Divine */}
                  <div className={`relative flex flex-col items-center justify-center py-0.5 ${!owned ? 'opacity-90 group-hover:opacity-100 transition-opacity' : ''}`}>
                    <SwordArt
                      sword={sw}
                      size={compactAll ? (isDemon || isDivine ? 44 : 40) : (isDemon || isDivine ? 78 : 74)}
                      animate={active || equipped || isDemon || isDivine || sw.rarity === 'immortal' || sw.rarity === 'mythic'}
                    />
                    {(isDemon || isDivine) && (
                      <SwordPedestalBase
                        variant={isDemon ? 'demon' : 'divine'}
                        scale={compactAll ? 'xs' : 'sm'}
                      />
                    )}
                  </div>

                  <div className="relative w-full border-t border-white/10 pt-1">
                    <div
                      className={`${compactAll ? 'text-[9.5px] leading-tight' : 'text-xs'} font-bold truncate`}
                      style={{
                        color: isDemon ? '#fecdd3' : isDivine ? '#e0f2fe' : owned ? '#ffffff' : '#cbd5e1',
                      }}
                    >
                      {sw.name}
                    </div>
                    <div
                      className="text-[9px] tabular-nums font-semibold"
                      style={{ color: isDemon ? '#fb923c' : isDivine ? '#fde047' : '#fcd34d' }}
                    >
                      +{sw.damageBonus} DMG
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Right Altar Inspector */}
          {selectedSword && (() => {
            const meta = RARITY_META[selectedSword.rarity];
            const spdBonusPct = Math.round((1 - selectedSword.cooldownScale) * 100);
            const localizedAbility = getLocalizedSwordAbility(selectedSword, lang);
            const statBars = [
              {
                label: c.attackDmg,
                valueText: `+${selectedSword.damageBonus} DMG`,
                pct: Math.min(100, (selectedSword.damageBonus / 650) * 100),
                barColor: '#fbbf24',
              },
              {
                label: c.critStrike,
                valueText: `${Math.round(selectedSword.critChance * 100)}% (×${selectedSword.critMultiplier})`,
                pct: Math.min(100, (selectedSword.critChance / 0.85) * 100),
                barColor: '#38bdf8',
              },
              {
                label: c.hpOnHit,
                valueText: `+${selectedSword.healOnHit} HP`,
                pct: Math.min(100, (selectedSword.healOnHit / 52) * 100),
                barColor: '#4ade80',
              },
              {
                label: c.hpOnKill,
                valueText: `+${selectedSword.healOnKill} HP`,
                pct: Math.min(100, (selectedSword.healOnKill / 130) * 100),
                barColor: '#fb7185',
              },
              {
                label: c.aetherRegen,
                valueText: `+${selectedSword.mpOnHit} MP`,
                pct: Math.min(100, (selectedSword.mpOnHit / 40) * 100),
                barColor: '#67e8f9',
              },
              {
                label: c.speedReach,
                valueText: `+${selectedSword.reachBonus}px · +${spdBonusPct}%`,
                pct: Math.min(100, (selectedSword.reachBonus / 36) * 50 + (spdBonusPct / 55) * 50),
                barColor: '#c084fc',
              },
            ];

            return (
              <div
                className={`lg:col-span-4 relative overflow-hidden rounded-2xl border ${meta.borderClass} ${
                  selectedSword.rarity === 'demon'
                    ? 'bg-gradient-to-b from-[#17030e] via-[#09020b] to-[#030106]'
                    : selectedSword.rarity === 'divine'
                    ? 'bg-gradient-to-b from-[#0d2242] via-[#132d52] to-[#081226]'
                    : `bg-gradient-to-b ${meta.badgeBg}`
                } p-4 sm:p-5 flex flex-col justify-between gap-3.5`}
                style={{
                  boxShadow:
                    selectedSword.rarity === 'demon'
                      ? '0 0 46px rgba(225, 29, 72, 0.58), inset 0 0 40px rgba(4, 1, 9, 0.92)'
                      : selectedSword.rarity === 'divine'
                      ? '0 0 46px rgba(56, 189, 248, 0.55), 0 0 22px rgba(253, 224, 71, 0.36)'
                      : `0 0 42px ${meta.glowRgba}`,
                }}
              >
                {meta.hasRays && selectedSword.rarity !== 'demon' && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    {/* Aurora Prism Curtain + Octagram Diamond Lattice (replaces rotating conic rays) */}
                    <div
                      className="absolute -inset-y-12 -left-1/2 w-[200%] animate-gacha-aurora"
                      style={{
                        background:
                          selectedSword.rarity === 'divine'
                            ? 'linear-gradient(115deg, transparent 18%, rgba(56,189,248,0.28) 38%, rgba(253,224,71,0.32) 52%, rgba(192,132,252,0.24) 66%, transparent 84%)'
                            : `linear-gradient(115deg, transparent 22%, ${selectedSword.glowColor}34 48%, ${meta.color}28 62%, transparent 82%)`,
                      }}
                    />
                    <div
                      className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-56 h-56 border border-amber-200/35 rotate-45 animate-gacha-octagram"
                    />
                    <div
                      className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-56 h-56 border border-sky-300/35 animate-rune-ring-reverse"
                    />
                    {selectedSword.rarity === 'divine' && (
                      <>
                        <svg viewBox="0 0 400 500" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                          <rect x="0" y="24" width="16" height="476" fill="#0d264d" stroke="#fde047" strokeWidth="1.4" />
                          <rect x="384" y="24" width="16" height="476" fill="#0d264d" stroke="#38bdf8" strokeWidth="1.4" />
                          <path d="M10 34 Q200 -4 390 34" fill="none" stroke="#fde047" strokeWidth="2" />
                        </svg>
                        <div
                          className="absolute inset-x-0 bottom-0 h-24 animate-gacha-flame-plume"
                          style={{
                            background:
                              'linear-gradient(0deg, rgba(251,191,36,0.26) 0%, rgba(56,189,248,0.16) 55%, transparent 100%)',
                          }}
                        />
                      </>
                    )}
                  </div>
                )}

                {selectedSword.rarity === 'demon' && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <svg viewBox="0 0 400 500" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                      <polygon points="0,500 0,24 24,44 18,500" fill="#07010a" stroke="#e11d48" strokeWidth="1.4" />
                      <polygon points="400,500 400,24 376,44 382,500" fill="#07010a" stroke="#9333ea" strokeWidth="1.4" />
                      <path d="M12 42 C2 14 14 2 52 8 C30 20 26 32 30 48 Z" fill="#0c0210" stroke="#f43f5e" strokeWidth="1.5" />
                      <path d="M388 42 C398 14 386 2 348 8 C370 20 374 32 370 48 Z" fill="#0c0210" stroke="#c084fc" strokeWidth="1.5" />
                    </svg>
                    <div
                      className="absolute inset-x-0 bottom-0 h-28 animate-gacha-flame-plume"
                      style={{
                        background:
                          `linear-gradient(0deg, ${selectedSword.glowColor}44 0%, rgba(249,115,22,0.24) 48%, rgba(168,85,247,0.16) 76%, transparent 100%)`,
                      }}
                    />
                  </div>
                )}

                {/* Inspector Header */}
                <div className="relative flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest uppercase">
                      <span style={{ color: meta.color }}>{meta.label}</span>
                      <span className="text-slate-500">·</span>
                      <span className="text-slate-300">{selectedSword.title}</span>
                    </div>
                    <h3 className="mt-1 font-display text-2xl font-extrabold text-white tracking-wide">
                      {selectedSword.name}
                    </h3>
                  </div>
                  {isEquipped ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-500/20 border border-emerald-400/60 text-[11px] font-bold text-emerald-200 shrink-0">
                      <Check className="w-3 h-3" />
                      <span>{c.equipped}</span>
                    </span>
                  ) : !isSelectedOwned ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900/85 border border-slate-600/80 text-[11px] font-semibold text-slate-300 shrink-0">
                      <Lock className="w-3 h-3" />
                      <span>{c.locked}</span>
                    </span>
                  ) : null}
                </div>

                {/* Floating 3D Interactive Altar Preview (Demon uses jagged abyssal crest, NO circular ring!) */}
                <div className="relative flex flex-col items-center justify-center py-2">
                  {selectedSword.rarity === 'demon' ? (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-40 h-40 blur-xl animate-demon-smoke"
                        style={{
                          background: `radial-gradient(circle, rgba(4,1,9,0.92) 0%, ${selectedSword.glowColor}66 52%, rgba(249,115,22,0.34) 76%, transparent 88%)`,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-28 h-28 border-2 opacity-75 animate-demon-rift"
                        style={{ borderColor: selectedSword.glowColor }}
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-36 h-36 border opacity-55 animate-demon-rift"
                        style={{ borderColor: '#f97316', animationDelay: '250ms' }}
                      />
                    </>
                  ) : selectedSword.rarity === 'divine' || selectedSword.rarity === 'immortal' ? (
                    <>
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-36 h-36 rotate-45 border border-amber-200/60 animate-gacha-octagram"
                      />
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute w-32 h-32 border border-sky-300/65 animate-rune-ring-reverse"
                      />
                    </>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-36 h-36 rounded-full border border-dashed opacity-40 animate-rune-ring-spin"
                      style={{ borderColor: selectedSword.glowColor }}
                    />
                  )}
                  <SwordArt sword={selectedSword} size={118} animate interactive />
                  {(selectedSword.rarity === 'demon' || selectedSword.rarity === 'divine') && (
                    <SwordPedestalBase
                      variant={selectedSword.rarity === 'demon' ? 'demon' : 'divine'}
                      scale="lg"
                    />
                  )}
                </div>

                {/* Tabular Progress Stat Bars */}
                <div className="relative rounded-xl bg-slate-950/85 border border-white/15 p-3.5 space-y-2.5">
                  <div className="grid grid-cols-1 gap-2">
                    {statBars.map((st) => (
                      <div key={st.label} className="space-y-1">
                        <div className="flex items-center justify-between text-[11px]">
                          <span className="text-slate-400 font-medium">{st.label}</span>
                          <span className="font-bold text-slate-100 tabular-nums">{st.valueText}</span>
                        </div>
                        <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${Math.max(8, st.pct)}%`,
                              background: `linear-gradient(90deg, ${st.barColor}, #ffffff)`,
                            }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="pt-2.5 border-t border-slate-800/90 space-y-1.5">
                    {selectedSword.abilityKind === 'none' ? (
                      <div className="flex items-center gap-1.5 text-xs font-bold text-slate-400">
                        <Shield className="w-3.5 h-3.5 shrink-0" />
                        <span>{c.noAbility}</span>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center gap-1.5 text-xs font-bold" style={{ color: selectedSword.glowColor }}>
                          <Shield className="w-3.5 h-3.5 shrink-0" />
                          <span>{c.specialAbility}: {localizedAbility.name}</span>
                        </div>
                        <p className="text-[11px] text-slate-200 leading-relaxed">
                          {localizedAbility.desc}
                        </p>
                      </>
                    )}
                    {(selectedSword.rarity === 'common' ||
                      selectedSword.rarity === 'uncommon' ||
                      selectedSword.rarity === 'rare') && (
                      <p className="text-[10.5px] text-amber-300/95 bg-amber-950/45 border border-amber-500/35 rounded-md px-2 py-1 leading-snug">
                        {c.world5Resist}
                      </p>
                    )}
                    {(selectedSword.rarity === 'common' ||
                      selectedSword.rarity === 'uncommon' ||
                      selectedSword.rarity === 'rare' ||
                      selectedSword.rarity === 'epic' ||
                      selectedSword.rarity === 'legendary' ||
                      selectedSword.rarity === 'mythic') && (
                      <p className="text-[10.5px] text-rose-200/95 bg-rose-950/45 border border-rose-500/35 rounded-md px-2 py-1 leading-snug">
                        {c.phase2Resist}
                      </p>
                    )}
                  </div>
                </div>

                {/* Equip / Unequip / Unlock via Gacha Action */}
                <div className="relative">
                  {!isSelectedOwned ? (
                    <button
                      type="button"
                      onClick={() => {
                        audio.playSfx('ui');
                        onOpenGacha();
                      }}
                      className="aaa-btn-forged w-full py-3 px-4 rounded-xl bg-gradient-to-r from-cyan-400 to-amber-300 hover:from-cyan-300 hover:to-amber-200 border border-cyan-100/70 text-slate-950 font-extrabold text-xs tracking-wide cursor-pointer inline-flex items-center justify-center gap-1.5 shadow-[0_6px_22px_rgba(34,211,238,0.34)]"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {c.unlockVia
                          .replace('{gacha}', meta.gachaName)
                          .replace('{cost}', String(meta.cost))}
                      </span>
                    </button>
                  ) : isEquipped ? (
                    <button
                      type="button"
                      onClick={() => {
                        audio.playSfx('swordEquip');
                        onUnequipSword();
                      }}
                      className="aaa-btn-forged w-full py-3 px-4 rounded-xl bg-rose-950/90 hover:bg-rose-900 border border-rose-400/75 text-rose-100 font-bold text-xs tracking-wide cursor-pointer"
                    >
                      {c.unequipBtn}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        audio.playSfx('swordEquip');
                        onEquipSword(selectedSword.id);
                      }}
                      className="aaa-btn-forged w-full py-3 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 border border-amber-200 text-slate-950 font-extrabold text-xs tracking-wide cursor-pointer shadow-[0_6px_22px_rgba(251,191,36,0.38)]"
                    >
                      {c.equipBtn}
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
