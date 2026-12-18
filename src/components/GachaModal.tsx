import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronUp, Clock, Crown, Flame, Lock, Shield, Sparkles, Sword, X, Zap } from 'lucide-react';
import { audio } from '../game/audio';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import {
  GACHA_BANNERS,
  RARITY_META,
  getLocalizedSwordAbility,
  getSwordsByRarity,
  type RarityMeta,
  type SwordDef,
  type SwordRarity,
} from '../game/swords';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';
import { SwordPedestalBase } from './Sword3DView';

interface GachaModalProps {
  diamonds: number;
  isInfiniteDiamonds?: boolean;
  isOwner?: boolean;
  phase2Unlocked?: boolean;
  ownedSwords: string[];
  equippedSwordId: string;
  onSpinBanner: (rarity: SwordRarity) => {
    ok: boolean;
    sword?: SwordDef;
    isNew?: boolean;
    error?: string;
  };
  onEquipSword: (swordId: string) => void;
  onClose: () => void;
  lang?: LanguageCode;
  t?: TranslationBundle;
}

const CARD_W = 128;
const CARD_GAP = 10;
const SLOT_STRIDE = CARD_W + CARD_GAP;
const WIN_INDEX = 29;
const REEL_LENGTH = 36;

interface SpinSession {
  banner: RarityMeta;
  wonSword: SwordDef;
  isNew: boolean;
  reel: SwordDef[];
  durationMs: number;
  jitterPx: number;
}

export interface GachaBannerWindow {
  isTimed: boolean;
  isOpen: boolean;
  remainingMs: number;
  scheduleHint: string;
}

const HOUR_MS = 3_600_000;
const MIN_MS = 60_000;

function getWindowScheduleHint(rarity: SwordRarity, lang: LanguageCode): string {
  if (lang === 'uz') {
    if (rarity === 'mythic') return 'Har 3 soatda 1 soatga ochiladi';
    if (rarity === 'immortal') return 'Har 4 soatda 30 minutga ochiladi';
    if (rarity === 'divine') return 'Har 8 soatda 30 minutga ochiladi';
    if (rarity === 'demon') return 'Har 24 soatda 15 minutga ochiladi';
    return '';
  }
  if (lang === 'ru') {
    if (rarity === 'mythic') return 'Открывается на 1 час каждые 3 часа';
    if (rarity === 'immortal') return 'Открывается на 30 мин каждые 4 часа';
    if (rarity === 'divine') return 'Открывается на 30 мин каждые 8 часов';
    if (rarity === 'demon') return 'Открывается на 15 мин каждые 24 часа';
    return '';
  }
  if (lang === 'tr') {
    if (rarity === 'mythic') return 'Her 3 saatte bir 1 saat açılır';
    if (rarity === 'immortal') return 'Her 4 saatte bir 30 dk açılır';
    if (rarity === 'divine') return 'Her 8 saatte bir 30 dk açılır';
    if (rarity === 'demon') return 'Her 24 saatte bir 15 dk açılır';
    return '';
  }
  if (rarity === 'mythic') return 'Opens for 1 hour every 3 hours';
  if (rarity === 'immortal') return 'Opens for 30 min every 4 hours';
  if (rarity === 'divine') return 'Opens for 30 min every 8 hours';
  if (rarity === 'demon') return 'Opens for 15 min every 24 hours';
  return '';
}

export function getGachaBannerWindow(
  rarity: SwordRarity,
  nowMs = Date.now(),
  lang: LanguageCode = 'en'
): GachaBannerWindow {
  if (rarity === 'mythic') {
    const lockMs = 3 * HOUR_MS;
    const openMs = 1 * HOUR_MS;
    const cycleMs = lockMs + openMs;
    const pos = ((nowMs % cycleMs) + cycleMs) % cycleMs;
    const isOpen = pos >= lockMs;
    return {
      isTimed: true,
      isOpen,
      remainingMs: isOpen ? cycleMs - pos : lockMs - pos,
      scheduleHint: getWindowScheduleHint('mythic', lang),
    };
  }
  if (rarity === 'immortal') {
    const lockMs = 4 * HOUR_MS;
    const openMs = 30 * MIN_MS;
    const cycleMs = lockMs + openMs;
    const pos = ((nowMs % cycleMs) + cycleMs) % cycleMs;
    const isOpen = pos >= lockMs;
    return {
      isTimed: true,
      isOpen,
      remainingMs: isOpen ? cycleMs - pos : lockMs - pos,
      scheduleHint: getWindowScheduleHint('immortal', lang),
    };
  }
  if (rarity === 'divine') {
    const lockMs = 8 * HOUR_MS;
    const openMs = 30 * MIN_MS;
    const cycleMs = lockMs + openMs;
    const pos = ((nowMs % cycleMs) + cycleMs) % cycleMs;
    const isOpen = pos >= lockMs;
    return {
      isTimed: true,
      isOpen,
      remainingMs: isOpen ? cycleMs - pos : lockMs - pos,
      scheduleHint: getWindowScheduleHint('divine', lang),
    };
  }
  if (rarity === 'demon') {
    const lockMs = 24 * HOUR_MS;
    const openMs = 15 * MIN_MS;
    const cycleMs = lockMs + openMs;
    const pos = ((nowMs % cycleMs) + cycleMs) % cycleMs;
    const isOpen = pos >= lockMs;
    return {
      isTimed: true,
      isOpen,
      remainingMs: isOpen ? cycleMs - pos : lockMs - pos,
      scheduleHint: getWindowScheduleHint('demon', lang),
    };
  }
  return {
    isTimed: false,
    isOpen: true,
    remainingMs: 0,
    scheduleHint: '',
  };
}

export function formatCountdownMs(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

function getTierDurationMs(rarity: SwordRarity): number {
  switch (rarity) {
    case 'demon':
      return 6200;
    case 'divine':
      return 5600;
    case 'immortal':
      return 5100;
    case 'mythic':
      return 4400;
    case 'legendary':
      return 4100;
    case 'epic':
      return 3800;
    default:
      return 3300;
  }
}

function getGachaUiCopy(lang: LanguageCode, t?: TranslationBundle) {
  if (lang === 'uz') {
    return {
      title: 'Astral Summoning Altar',
      subtitle: (n: number) => `${n} xil gacha darajasi · Har bir altar o‘z rankiga mos noyob qilichlarni aylantiradi`,
      close: t?.close ?? 'Yopish',
      diamonds: t?.diamonds ?? 'Olmos',
      prevTier: 'Oldingi Rank (Yuqoriga)',
      atLowest: 'Eng boshlang‘ich daraja',
      nextTier: 'Keyingi Kuchli Rank (Pastga)',
      atHighest: 'Eng oliy darajadasiz',
      openTag: 'OCHIQ',
      lockTag: 'QULF',
      ownerOpenTag: 'OWNER OCHIQ',
      unlockedCount: 'Ochilgan',
      selectedBlade: 'Tanlangan qilich',
      noAbility: 'Maxsus qobiliyatsiz',
      free: 'Bepul',
      ownerAlwaysOpen: 'Owner: Har doim ochiq',
      openTime: 'Ochiq',
      opensIn: 'Ochilishiga',
      closesIn: 'Yopilishiga',
      unlocksIn: 'Qulf ochiladi',
      ownerBypass: 'OWNER BYPASS · CHEKLOVSIZ',
      dmg: 'Zarar',
      crit: 'Crit',
      hpHit: 'Jon / Zarba',
      poolTitle: (n: number) => `Tarkibdagi qilichlar (${n} ta)`,
      clickPreview: 'Oldindan ko‘rish uchun bosing',
      lockedBtn: (name: string, time: string) => `${name} Qulflangan · ${time}`,
      spinBtn: (name: string) => `${name} Aylantirish`,
      lockedAlert: (name: string, time: string) => `${name} hozircha qulflangan! Ochilishiga: ${time}`,
      noDiamonds: 'Olmoslaringiz yetarli emas!',
      wonLine: (name: string) => `Tushdi: ${name}!`,
      passingLine: (name: string) => `O‘tmoqda: ${name}`,
      climaxLine: 'Kuchlar to‘planyapti... Tayyorlaning!',
      spinningLine: 'Qilichlar aylanmoqda...',
      newBlade: 'YANGI QILICH!',
      ownedBlade: 'KOLLEKSIYADA BOR',
      abilityNonePrefix: 'Maxsus qobiliyat: Yo‘q',
      equipped: 'Jihozlangan',
      equip: 'Jihozlash (Equip)',
      cont: 'Davom etish',
      tierCompleteTag: 'OLINGAN',
      tierCompleteBtn: (name: string) => `${name} — Barcha qilichlar olingan`,
      tierCompleteAlert: (name: string) => `${name} darajasidagi barcha qilichlar allaqachon tushgan! Qayta tushmaydi.`,
    };
  }
  if (lang === 'ru') {
    return {
      title: 'Алтарь Астрального Призыва',
      subtitle: (n: number) => `${n} уровней призыва · Каждый алтарь выбивает клинки своего ранга`,
      close: t?.close ?? 'Закрыть',
      diamonds: t?.diamonds ?? 'Алмазы',
      prevTier: 'Предыдущий ранг (Вверх)',
      atLowest: 'Начальный уровень',
      nextTier: 'Следующий ранг (Вниз)',
      atHighest: 'Высший уровень',
      openTag: 'ОТКРЫТ',
      lockTag: 'ЗАКРЫТ',
      ownerOpenTag: 'ОТКРЫТО OWNER',
      unlockedCount: 'Открыто',
      selectedBlade: 'Выбранный клинок',
      noAbility: 'Без особой способности',
      free: 'Бесплатно',
      ownerAlwaysOpen: 'Owner: Всегда открыт',
      openTime: 'Открыт',
      opensIn: 'Откроется через',
      closesIn: 'Закроется через',
      unlocksIn: 'Разблокируется через',
      ownerBypass: 'OWNER ДОСТУП · БЕЗ ЛИМИТА',
      dmg: 'Урон',
      crit: 'Крит',
      hpHit: 'ОЗ / Удар',
      poolTitle: (n: number) => `Клинки алтаря (${n})`,
      clickPreview: 'Нажмите для предпросмотра',
      lockedBtn: (name: string, time: string) => `${name} Закрыт · ${time}`,
      spinBtn: (name: string) => `Крутить ${name}`,
      lockedAlert: (name: string, time: string) => `${name} временно закрыт! До открытия: ${time}`,
      noDiamonds: 'Недостаточно алмазов!',
      wonLine: (name: string) => `Выпал: ${name}!`,
      passingLine: (name: string) => `Проходит: ${name}`,
      climaxLine: 'Накопление бездны... Фиксация!',
      spinningLine: 'Клинки вращаются...',
      newBlade: 'НОВЫЙ КЛИНОК!',
      ownedBlade: 'УЖЕ В КОЛЛЕКЦИИ',
      abilityNonePrefix: 'Особая способность: Нет',
      equipped: 'Экипирован',
      equip: 'Экипировать',
      cont: 'Продолжить',
      tierCompleteTag: 'СОБРАНО',
      tierCompleteBtn: (name: string) => `${name} — Все клинки получены`,
      tierCompleteAlert: (name: string) => `Все клинки из ${name} уже получены! Дубликаты отключены.`,
    };
  }
  if (lang === 'tr') {
    return {
      title: 'Astral Çağrı Sunağı',
      subtitle: (n: number) => `${n} Çağrı Kademesi · Her sunak kendi rütbesine özel kılıçlar çıkarır`,
      close: t?.close ?? 'Kapat',
      diamonds: t?.diamonds ?? 'Elmas',
      prevTier: 'Önceki Kademe (Yukarı)',
      atLowest: 'Başlangıç kademesi',
      nextTier: 'Sonraki Güçlü Kademe (Aşağı)',
      atHighest: 'En yüksek kademedesiniz',
      openTag: 'AÇIK',
      lockTag: 'KİLİTLİ',
      ownerOpenTag: 'OWNER AÇIK',
      unlockedCount: 'Açılan',
      selectedBlade: 'Seçili kılıç',
      noAbility: 'Özel yetenek yok',
      free: 'Ücretsiz',
      ownerAlwaysOpen: 'Owner: Her zaman açık',
      openTime: 'Açık',
      opensIn: 'Açılmasına',
      closesIn: 'Kapanmasına',
      unlocksIn: 'Kilit açılır',
      ownerBypass: 'OWNER ERİŞİMİ · SINIRSIZ',
      dmg: 'Hasar',
      crit: 'Kritik',
      hpHit: 'Can / Vuruş',
      poolTitle: (n: number) => `Havuzdaki Kılıçlar (${n})`,
      clickPreview: 'Önizlemek için tıklayın',
      lockedBtn: (name: string, time: string) => `${name} Kilitli · ${time}`,
      spinBtn: (name: string) => `${name} Çevir`,
      lockedAlert: (name: string, time: string) => `${name} şu an kilitli! Açılmasına: ${time}`,
      noDiamonds: 'Yeterli elmasınız yok!',
      wonLine: (name: string) => `Kazanıldı: ${name}!`,
      passingLine: (name: string) => `Geçiyor: ${name}`,
      climaxLine: 'Kadim güç yükseliyor... Kilitleniyor!',
      spinningLine: 'Kılıçlar dönüyor...',
      newBlade: 'YENİ KILIÇ!',
      ownedBlade: 'KOLEKSİYONDA VAR',
      abilityNonePrefix: 'Özel yetenek: Yok',
      equipped: 'Kuşanıldı',
      equip: 'Kuşan (Equip)',
      cont: 'Devam Et',
      tierCompleteTag: 'TAMAMLANDI',
      tierCompleteBtn: (name: string) => `${name} — Tüm Kılıçlar Alındı`,
      tierCompleteAlert: (name: string) => `${name} kademesindeki tüm kılıçlar zaten alındı! Tekrar düşmez.`,
    };
  }
  return {
    title: 'Astral Summoning Altar',
    subtitle: (n: number) => `${n} Summon Tiers · Each altar rolls blades exclusively from its rank`,
    close: t?.close ?? 'Close',
    diamonds: t?.diamonds ?? 'Diamonds',
    prevTier: 'Previous Tier (Up)',
    atLowest: 'At starting tier',
    nextTier: 'Next Higher Tier (Down)',
    atHighest: 'At supreme tier',
    openTag: 'OPEN',
    lockTag: 'LOCKED',
    ownerOpenTag: 'OWNER OPEN',
    unlockedCount: 'Unlocked',
    selectedBlade: 'Selected blade',
    noAbility: 'No special ability',
    free: 'Free',
    ownerAlwaysOpen: 'Owner: Always Open',
    openTime: 'Open',
    opensIn: 'Opens in',
    closesIn: 'Closes in',
    unlocksIn: 'Unlocks in',
    ownerBypass: 'OWNER BYPASS · UNLIMITED',
    dmg: 'Damage',
    crit: 'Crit',
    hpHit: 'HP / Hit',
    poolTitle: (n: number) => `Altar Pool (${n} Blades)`,
    clickPreview: 'Click a blade to preview',
    lockedBtn: (name: string, time: string) => `${name} Locked · ${time}`,
    spinBtn: (name: string) => `Summon ${name}`,
    tierCompleteTag: 'COMPLETE',
    tierCompleteBtn: (name: string) => `${name} — All Swords Owned`,
    tierCompleteAlert: (name: string) => `Every sword in ${name} has already dropped! Duplicates are disabled.`,
    lockedAlert: (name: string, time: string) => `${name} is currently locked! Opens in ${time}`,
    noDiamonds: "You don't have enough diamonds!",
    wonLine: (name: string) => `Summoned: ${name}!`,
    passingLine: (name: string) => `Passing: ${name}`,
    climaxLine: 'Surge reaching climax... Locking target!',
    spinningLine: 'Spinning astral blades...',
    newBlade: 'NEW BLADE!',
    ownedBlade: 'ALREADY OWNED',
    abilityNonePrefix: 'Special Ability: None',
    equipped: 'Equipped',
    equip: 'Equip Sword',
    cont: 'Continue',
  };
}

/**
 * Ornate Center Crest above the Downward Roulette Needle —
 * Scales dramatically in visual grandeur with banner rank & diamond cost!
 */
function GachaCenterEmblem({ rarity }: { rarity: SwordRarity }) {
  if (rarity === 'common') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="w-12 h-12 rounded-xl bg-slate-900 border-2 border-slate-400/70 flex items-center justify-center shadow-[0_0_18px_rgba(148,163,184,0.3)]">
          <Shield className="w-6 h-6 text-slate-200" />
        </div>
      </div>
    );
  }

  if (rarity === 'uncommon') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-2 rounded-full bg-emerald-500/25 blur-md animate-crest-pulse" />
        <div className="relative w-14 h-14 rounded-2xl rotate-45 bg-gradient-to-br from-emerald-800 to-slate-950 border-2 border-emerald-400 flex items-center justify-center shadow-[0_0_24px_rgba(74,222,128,0.5)]">
          <Sword className="w-6 h-6 text-emerald-200 -rotate-45" />
        </div>
      </div>
    );
  }

  if (rarity === 'rare') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-3 rounded-full bg-sky-400/30 blur-lg animate-crest-pulse" />
        <div className="relative w-16 h-16 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full border-2 border-dashed border-sky-300/80 animate-rune-ring-spin" />
          <div className="w-12 h-12 rounded-xl rotate-45 bg-gradient-to-br from-sky-600 to-indigo-950 border-2 border-cyan-300 flex items-center justify-center shadow-[0_0_28px_rgba(56,189,248,0.7)]">
            <Zap className="w-6 h-6 text-cyan-100 -rotate-45" />
          </div>
        </div>
      </div>
    );
  }

  if (rarity === 'epic') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-4 rounded-full bg-purple-500/35 blur-xl animate-crest-pulse" />
        <svg viewBox="0 0 80 64" className="relative w-20 h-16 overflow-visible drop-shadow-[0_0_16px_rgba(192,132,252,0.85)]">
          <path d="M8 34 L24 18 L40 28 L56 18 L72 34 L56 48 L40 58 L24 48 Z" fill="#2e1065" stroke="#c084fc" strokeWidth="2.2" />
          <circle cx="40" cy="34" r="10" fill="#090314" stroke="#e879f9" strokeWidth="2" />
          <ellipse cx="40" cy="34" rx="4" ry="8" fill="#f0abfc" />
        </svg>
      </div>
    );
  }

  if (rarity === 'legendary') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-6 rounded-full bg-amber-400/35 blur-xl animate-crest-pulse" />
        <svg viewBox="0 0 110 72" className="relative w-28 h-18 overflow-visible drop-shadow-[0_0_20px_rgba(251,191,36,0.9)]">
          <path d="M46 40 L6 16 L20 34 L8 42 L26 48 L46 46 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
          <path d="M64 40 L104 16 L90 34 L102 42 L84 48 L64 46 Z" fill="#fbbf24" stroke="#78350f" strokeWidth="1.4" />
          <path d="M36 22 L46 30 L55 8 L64 30 L74 22 L68 48 H42 Z" fill="#fde047" stroke="#92400e" strokeWidth="1.6" />
          <polygon points="55,24 63,36 55,48 47,36" fill="#67e8f9" stroke="#ffffff" strokeWidth="1.2" />
        </svg>
      </div>
    );
  }

  if (rarity === 'mythic') {
    return (
      <div className="relative flex flex-col items-center">
        <div className="absolute -inset-7 rounded-full bg-rose-500/45 blur-xl animate-crest-pulse" />
        <svg viewBox="0 0 120 76" className="relative w-30 h-19 overflow-visible drop-shadow-[0_0_24px_rgba(244,63,94,0.95)]">
          <path d="M44 42 C24 38 12 20 8 8 C22 18 32 22 46 28 Z" fill="#be123c" stroke="#fda4af" strokeWidth="1.5" />
          <path d="M76 42 C96 38 108 20 112 8 C98 18 88 22 74 28 Z" fill="#be123c" stroke="#fda4af" strokeWidth="1.5" />
          <path d="M36 26 L48 34 L60 10 L72 34 L84 26 L76 54 H44 Z" fill="#4c0519" stroke="#fb7185" strokeWidth="2" />
          <circle cx="60" cy="39" r="9" fill="#f97316" stroke="#fef08a" strokeWidth="1.6" />
          <Flame className="w-5 h-5 text-amber-200" x="50" y="29" />
        </svg>
      </div>
    );
  }

  if (rarity === 'divine') {
    // DIVINE — Six-Winged Seraphic Marble-Gold Temple Arch Crest (Zero crosses!)
    return (
      <div className="relative flex flex-col items-center">
        <div
          className="absolute -inset-12 rounded-full blur-2xl opacity-95 animate-crest-pulse"
          style={{
            background:
              'radial-gradient(circle, rgba(255,255,255,0.92), rgba(253,224,71,0.72), rgba(56,189,248,0.52), transparent 76%)',
          }}
        />
        <div className="relative w-52 h-26 flex items-center justify-center">
          <div className="absolute w-24 h-24 rotate-45 border border-sky-300/85 animate-gacha-octagram" />
          <div className="absolute w-20 h-20 border border-yellow-200/85 animate-rune-ring-reverse" />
          <svg viewBox="0 0 180 94" className="relative w-52 h-26 overflow-visible drop-shadow-[0_0_28px_rgba(56,189,248,0.95)]">
            {/* Temple Sanctuary Arch Canopy & Fluted Columns */}
            <path d="M24 82 V38 Q90 -2 156 38 V82" fill="none" stroke="#fde047" strokeWidth="2.4" />
            <path d="M36 82 V42 Q90 8 144 42 V82" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeOpacity="0.85" />
            <rect x="19" y="42" width="10" height="40" rx="1.5" fill="#0f294d" stroke="#fde047" strokeWidth="1.4" />
            <rect x="151" y="42" width="10" height="40" rx="1.5" fill="#0f294d" stroke="#fde047" strokeWidth="1.4" />
            {/* Six Layered Seraphic Pinion Wings */}
            <path d="M68 50 L6 14 L30 35 L10 46 L38 56 L68 54 Z" fill="#f0f9ff" stroke="#fde047" strokeWidth="1.5" />
            <path d="M112 50 L174 14 L150 35 L170 46 L142 56 L112 54 Z" fill="#f0f9ff" stroke="#fde047" strokeWidth="1.5" />
            <path d="M70 38 L22 6 L44 30 L68 42 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
            <path d="M110 38 L158 6 L136 30 L112 42 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
            <path d="M70 60 L26 68 L48 56 L70 56 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.1" />
            <path d="M110 60 L154 68 L132 56 L110 56 Z" fill="#38bdf8" stroke="#e0f2fe" strokeWidth="1.1" />
            {/* Crown & Radiant Sapphire Heart */}
            <path d="M58 28 L74 39 L90 8 L106 39 L122 28 L113 62 H67 Z" fill="#facc15" stroke="#ffffff" strokeWidth="1.8" />
            <polygon points="90,22 103,44 90,66 77,44" fill="#38bdf8" stroke="#ffffff" strokeWidth="1.6" />
            <polygon points="90,33 96,44 90,55 84,44" fill="#fef9c3" />
          </svg>
        </div>
        <span className="mt-0.5 text-[10px] font-extrabold tracking-[0.28em] uppercase text-sky-100 drop-shadow-[0_0_12px_rgba(56,189,248,0.95)]">
          DIVINE SANCTUARY SUMMON · 2000◆
        </span>
      </div>
    );
  }

  if (rarity === 'demon') {
    // DEMON — Horned Obsidian Abyssal Demon Skull-Gate Crest (ZERO white, ZERO circular rings, ZERO crosses!)
    return (
      <div className="relative flex flex-col items-center">
        <div
          className="absolute -inset-12 blur-2xl opacity-95 animate-demon-smoke"
          style={{
            background:
              'radial-gradient(circle, rgba(2,1,6,0.98), rgba(225,29,72,0.82), rgba(147,51,234,0.58), transparent 76%)',
          }}
        />
        <div className="relative w-54 h-26 flex items-center justify-center">
          <div className="absolute w-20 h-20 rotate-45 border-2 border-rose-500/85 animate-demon-rift" />
          <div className="absolute w-24 h-24 rotate-45 border border-purple-500/75 animate-demon-rift" style={{ animationDelay: '220ms' }} />
          <svg viewBox="0 0 180 94" className="relative w-54 h-26 overflow-visible drop-shadow-[0_0_32px_rgba(244,63,94,1)]">
            {/* Barbed Bat-Demon Wings */}
            <path d="M62 56 L10 24 L26 44 L14 60 L38 56 L62 64 Z" fill="#130312" stroke="#9333ea" strokeWidth="1.6" />
            <path d="M118 56 L170 24 L154 44 L166 60 L142 56 L118 64 Z" fill="#130312" stroke="#9333ea" strokeWidth="1.6" />
            {/* Sweeping Ribbed Abyssal Devil Horns */}
            <path d="M68 42 C42 36 22 18 14 2 C32 14 48 22 72 28 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="2" />
            <path d="M112 42 C138 36 158 18 166 2 C148 14 132 22 108 28 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="2" />
            {/* Inner Magma Crown Spikes */}
            <polygon points="90,6 97,24 83,24" fill="#e11d48" stroke="#fb923c" strokeWidth="1.2" />
            {/* Carved Horned Demon Skull Mask + Slanted Slit Eyes + Fanged Jaw */}
            <polygon points="64,26 116,26 120,50 105,68 75,68 60,50" fill="#08020c" stroke="#fb7185" strokeWidth="2" />
            <polygon points="71,39 85,43 79,48 69,44" fill="#fde047" stroke="#f97316" strokeWidth="1" />
            <polygon points="109,39 95,43 101,48 111,44" fill="#fde047" stroke="#f97316" strokeWidth="1" />
            <polygon points="87,52 93,52 90,46" fill="#e11d48" />
            {/* Fanged Underworld Jaw Teeth */}
            <polygon points="73,68 77,78 81,68" fill="#fb7185" />
            <polygon points="83,68 86,75 89,68" fill="#fb923c" />
            <polygon points="91,68 94,75 97,68" fill="#fb923c" />
            <polygon points="99,68 103,78 107,68" fill="#fb7185" />
            {/* Forehead Magma Diamond Seal */}
            <polygon points="90,26 96,35 90,43 84,35" fill="#e11d48" stroke="#fb923c" strokeWidth="1.3" />
          </svg>
        </div>
        <span className="mt-0.5 text-[10px] font-extrabold tracking-[0.28em] uppercase text-rose-200 drop-shadow-[0_0_14px_rgba(244,63,94,1)]">
          ABYSSAL DEMON GATE · 3000◆
        </span>
      </div>
    );
  }

  // IMMORTAL — Blazing White-Gold Celestial Crown
  return (
    <div className="relative flex flex-col items-center">
      <div
        className="absolute -inset-10 rounded-full blur-2xl opacity-95 animate-crest-pulse"
        style={{ background: 'radial-gradient(circle, rgba(255,255,255,0.9), rgba(253,224,71,0.68), rgba(103,232,249,0.32), transparent 74%)' }}
      />
      <div className="relative w-40 h-24 flex items-center justify-center">
        <div className="absolute w-24 h-24 rotate-45 border border-yellow-200/90 animate-gacha-octagram" />
        <div className="absolute w-20 h-20 border border-cyan-200/85 animate-rune-ring-reverse" />
        <svg viewBox="0 0 130 80" className="relative w-40 h-24 overflow-visible drop-shadow-[0_0_28px_rgba(254,240,138,1)]">
          <path d="M52 44 L6 16 L22 35 L8 45 L28 53 L52 50 Z" fill="#ffffff" stroke="#fde047" strokeWidth="1.5" />
          <path d="M78 44 L124 16 L108 35 L122 45 L102 53 L78 50 Z" fill="#ffffff" stroke="#fde047" strokeWidth="1.5" />
          <path d="M40 24 L52 34 L65 5 L78 34 L90 24 L82 54 H48 Z" fill="#fef08a" stroke="#ffffff" strokeWidth="1.8" />
          <polygon points="65,20 75,38 65,55 55,38" fill="#ffffff" stroke="#fbbf24" strokeWidth="1.6" />
          <circle cx="65" cy="38" r="4.2" fill="#38bdf8" />
        </svg>
      </div>
      <span className="mt-0.5 text-[10px] font-extrabold tracking-[0.28em] uppercase text-yellow-100 drop-shadow-[0_0_12px_rgba(253,224,71,0.95)]">
        CELESTIAL IMMORTAL SUMMON · 1000◆
      </span>
    </div>
  );
}

export function GachaModal({
  diamonds,
  isInfiniteDiamonds = false,
  isOwner = false,
  phase2Unlocked = false,
  ownedSwords,
  equippedSwordId,
  onSpinBanner,
  onEquipSword,
  onClose,
  lang = 'en',
  t,
}: GachaModalProps) {
  const ui = useMemo(() => getGachaUiCopy(lang, t), [lang, t]);
  const hasOwnerBypass = Boolean(isOwner || isInfiniteDiamonds);
  const availableBanners = useMemo(
    () =>
      phase2Unlocked
        ? GACHA_BANNERS
        : GACHA_BANNERS.filter((b) => b.id !== 'divine' && b.id !== 'demon'),
    [phase2Unlocked]
  );
  const [selectedBanner, setSelectedBanner] = useState<RarityMeta>(() => availableBanners[0] ?? GACHA_BANNERS[0]);
  const [previewSwordId, setPreviewSwordId] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!availableBanners.some((b) => b.id === selectedBanner.id)) {
      setSelectedBanner(availableBanners[0] ?? GACHA_BANNERS[0]);
      setPreviewSwordId(null);
    }
  }, [availableBanners, selectedBanner.id]);

  const [spinSession, setSpinSession] = useState<SpinSession | null>(null);
  const [reelOffsetX, setReelOffsetX] = useState(0);
  const [reelLocked, setReelLocked] = useState(false);
  const [spinClimax, setSpinClimax] = useState(false);
  const [activePointerSword, setActivePointerSword] = useState<SwordDef | null>(null);

  const [revealResult, setRevealResult] = useState<{
    sword: SwordDef;
    isNew: boolean;
  } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const railRef = useRef<HTMLDivElement | null>(null);
  const bannerRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const reelViewportRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<number | null>(null);
  const lockTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    if (!errorBanner) return;
    const tm = window.setTimeout(() => setErrorBanner(null), 2800);
    return () => window.clearTimeout(tm);
  }, [errorBanner]);

  useEffect(() => {
    return () => {
      if (animRef.current !== null) window.cancelAnimationFrame(animRef.current);
      if (lockTimerRef.current !== null) window.clearTimeout(lockTimerRef.current);
    };
  }, []);

  const selectBannerAndScroll = (banner: RarityMeta) => {
    audio.playSfx('ui');
    setSelectedBanner(banner);
    setPreviewSwordId(null);
    const btn = bannerRefs.current[banner.id];
    btn?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const stepBanner = (dir: -1 | 1) => {
    const idx = availableBanners.findIndex((b) => b.id === selectedBanner.id);
    const nextIdx = Math.max(0, Math.min(availableBanners.length - 1, idx + dir));
    if (nextIdx !== idx) {
      selectBannerAndScroll(availableBanners[nextIdx]);
    } else if (railRef.current) {
      audio.playSfx('ui');
      railRef.current.scrollBy({ top: dir * 160, behavior: 'smooth' });
    }
  };

  // Drive smooth Right -> Left Roulette animation with climax escalation & lock slam
  useEffect(() => {
    if (!spinSession) return;
    const vpWidth = reelViewportRef.current?.clientWidth || 720;
    const centerX = vpWidth / 2;
    const startOffset = centerX + CARD_W * 0.6;
    const targetOffset =
      centerX - (WIN_INDEX * SLOT_STRIDE + CARD_W / 2 + spinSession.jitterPx);

    setReelOffsetX(startOffset);
    setReelLocked(false);
    setSpinClimax(false);

    const startTime = performance.now();
    const duration = spinSession.durationMs;
    const tierId = spinSession.banner.id;
    const isApexTier = tierId === 'demon' || tierId === 'divine' || tierId === 'immortal';
    const lockDelayMs = tierId === 'demon' ? 980 : tierId === 'divine' ? 840 : tierId === 'immortal' ? 760 : 620;
    let lastSlotUnderNeedle = -1;
    let enteredClimax = false;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const rawT = Math.min(1, elapsed / duration);
      if (isApexTier && !enteredClimax && rawT >= 0.56) {
        enteredClimax = true;
        setSpinClimax(true);
      }
      const eased = 1 - Math.pow(1 - rawT, tierId === 'demon' ? 4.5 : tierId === 'divine' ? 4.35 : 4.1);
      const currentX = startOffset + (targetOffset - startOffset) * eased;
      setReelOffsetX(currentX);

      const distFromTrackStart = centerX - currentX;
      const curSlot = Math.max(
        0,
        Math.min(REEL_LENGTH - 1, Math.floor(distFromTrackStart / SLOT_STRIDE))
      );

      if (curSlot !== lastSlotUnderNeedle) {
        lastSlotUnderNeedle = curSlot;
        setActivePointerSword(spinSession.reel[curSlot] ?? null);
        if (elapsed > 60) {
          audio.playGachaTick(eased);
        }
      }

      if (rawT < 1) {
        animRef.current = window.requestAnimationFrame(frame);
      } else {
        setReelLocked(true);
        setSpinClimax(false);
        setActivePointerSword(spinSession.wonSword);
        audio.playSfx('swordEquip');
        if (isApexTier) {
          audio.playSfx('aetherBurst');
        }
        lockTimerRef.current = window.setTimeout(() => {
          const won = spinSession.wonSword;
          const isNew = spinSession.isNew;
          setSpinSession(null);
          setRevealResult({ sword: won, isNew });
          audio.playGachaReveal(won.rarity);
        }, lockDelayMs);
      }
    };

    animRef.current = window.requestAnimationFrame(frame);
    return () => {
      if (animRef.current !== null) {
        window.cancelAnimationFrame(animRef.current);
        animRef.current = null;
      }
      if (lockTimerRef.current !== null) {
        window.clearTimeout(lockTimerRef.current);
        lockTimerRef.current = null;
      }
    };
  }, [spinSession]);

  const handleSpin = (banner: RarityMeta) => {
    if (spinSession) return;
    audio.unlock();

    const win = getGachaBannerWindow(banner.id, Date.now(), lang);
    if (!hasOwnerBypass && !win.isOpen) {
      audio.playSfx('uiClose');
      setErrorBanner(ui.lockedAlert(banner.gachaName, formatCountdownMs(win.remainingMs)));
      return;
    }

    const tierPool = getSwordsByRarity(banner.id);
    const remainingInTier = tierPool.filter((s) => !ownedSwords.includes(s.id));
    if (remainingInTier.length === 0) {
      audio.playSfx('uiClose');
      setErrorBanner(ui.tierCompleteAlert(banner.gachaName));
      return;
    }

    if (!isInfiniteDiamonds && diamonds < banner.cost) {
      audio.playSfx('uiClose');
      setErrorBanner(ui.noDiamonds);
      return;
    }

    setErrorBanner(null);
    setRevealResult(null);
    const res = onSpinBanner(banner.id);
    if (!res.ok || !res.sword) {
      audio.playSfx('uiClose');
      setErrorBanner(res.error ?? ui.noDiamonds);
      return;
    }
    const reel: SwordDef[] = [];
    for (let i = 0; i < REEL_LENGTH; i++) {
      if (i === WIN_INDEX) {
        reel.push(res.sword);
      } else {
        const pick = tierPool[Math.floor(Math.random() * tierPool.length)];
        reel.push(pick);
      }
    }

    audio.playGachaSpin(banner.id);
    setSpinSession({
      banner,
      wonSword: res.sword,
      isNew: Boolean(res.isNew),
      reel,
      durationMs: getTierDurationMs(banner.id),
      jitterPx: 0,
    });
  };

  const pool = getSwordsByRarity(selectedBanner.id);
  const ownedInTier = pool.filter((s) => ownedSwords.includes(s.id)).length;
  const isTierComplete = ownedInTier >= pool.length;
  const spotlightSword = pool.find((s) => s.id === previewSwordId) ?? pool[0];
  const spotlightAbility = spotlightSword ? getLocalizedSwordAbility(spotlightSword, lang) : null;
  const canAffordSelected = isInfiniteDiamonds || diamonds >= selectedBanner.cost;
  const selectedWindow = getGachaBannerWindow(selectedBanner.id, nowMs, lang);
  const canSpinSelectedWindow = hasOwnerBypass || selectedWindow.isOpen;
  const selectedIndex = Math.max(0, availableBanners.findIndex((b) => b.id === selectedBanner.id));

  // Precomputed radial explosion + continuous rising stardust + meteor streaks scaled strongly by rarity
  const burstParticles = useMemo(() => {
    if (!revealResult) return [];
    const r = revealResult.sword.rarity;
    const count =
      r === 'demon'
        ? 76
        : r === 'divine'
        ? 68
        : r === 'immortal'
        ? 56
        : r === 'mythic'
        ? 38
        : r === 'legendary'
        ? 30
        : r === 'epic'
        ? 22
        : r === 'rare'
        ? 16
        : r === 'uncommon'
        ? 10
        : 4;
    const meta = RARITY_META[r];
    return Array.from({ length: count }, (_, idx) => {
      const ang = (idx / count) * Math.PI * 2 + (idx % 3) * 0.14;
      const dist =
        r === 'demon' || r === 'divine'
          ? 185 + (idx % 6) * 68
          : r === 'immortal'
          ? 160 + (idx % 5) * 60
          : r === 'mythic' || r === 'legendary'
          ? 125 + (idx % 4) * 52
          : 85 + (idx % 3) * 34;
      return {
        id: idx,
        px: `${Math.round(Math.cos(ang) * dist)}px`,
        py: `${Math.round(Math.sin(ang) * dist)}px`,
        dur: `${r === 'demon' || r === 'divine' || r === 'immortal' ? 1150 + (idx % 4) * 90 : 850 + (idx % 5) * 140}ms`,
        size:
          r === 'demon' || r === 'divine'
            ? 9.5 + (idx % 4) * 3.2
            : r === 'immortal'
            ? 8.5 + (idx % 4) * 3
            : r === 'mythic' || r === 'legendary'
            ? 7 + (idx % 3) * 3
            : 5 + (idx % 2),
        isDiamond: r === 'demon' || r === 'divine' || r === 'immortal' ? idx % 2 === 0 : r === 'legendary' && idx % 3 === 0,
        color:
          r === 'demon'
            ? idx % 4 === 0
              ? '#e11d48'
              : idx % 4 === 1
              ? '#a855f7'
              : idx % 4 === 2
              ? '#fb923c'
              : '#1e1b4b'
            : r === 'divine'
            ? idx % 3 === 0
              ? '#ffffff'
              : idx % 3 === 1
              ? '#fde047'
              : '#38bdf8'
            : r === 'immortal'
            ? idx % 3 === 0
              ? '#ffffff'
              : idx % 3 === 1
              ? '#fde047'
              : '#a5f3fc'
            : idx % 3 === 0
            ? '#ffffff'
            : idx % 3 === 1
            ? revealResult.sword.glowColor
            : meta.color,
      };
    });
  }, [revealResult]);

  // Diagonal meteor streaks for Immortal / Divine / Demon spins & reveals
  const meteorStreaks = useMemo(() => {
    const activeRarity = spinSession?.banner.id ?? revealResult?.sword.rarity;
    if (activeRarity !== 'demon' && activeRarity !== 'divine' && activeRarity !== 'immortal') return [];
    const count = activeRarity === 'demon' ? 16 : activeRarity === 'divine' ? 14 : 10;
    return Array.from({ length: count }, (_, idx) => ({
      id: idx,
      leftPct: 6 + ((idx * 17) % 86),
      topPct: -12 + ((idx * 9) % 28),
      len: activeRarity === 'demon' ? 92 + (idx % 3) * 28 : 78 + (idx % 3) * 22,
      mdur: `${0.95 + (idx % 4) * 0.22}s`,
      mdelay: `${(idx % 6) * 0.19}s`,
      color:
        activeRarity === 'demon'
          ? idx % 2 === 0
            ? '#e11d48'
            : '#a855f7'
          : activeRarity === 'divine'
          ? idx % 2 === 0
            ? '#38bdf8'
            : '#fde047'
          : '#fef08a',
    }));
  }, [spinSession, revealResult]);

  // Rank-scaled rising particles / embers visible during Gacha ROULETTE SPIN (0 for Common -> 68 for Demon!)
  const spinParticles = useMemo(() => {
    if (!spinSession) return [];
    const r = spinSession.banner.id;
    const count =
      r === 'demon'
        ? 68
        : r === 'divine'
        ? 58
        : r === 'immortal'
        ? 46
        : r === 'mythic'
        ? 30
        : r === 'legendary'
        ? 22
        : r === 'epic'
        ? 16
        : r === 'rare'
        ? 10
        : r === 'uncommon'
        ? 6
        : 0;
    const meta = RARITY_META[r];
    return Array.from({ length: count }, (_, idx) => ({
      id: idx,
      leftPct: 3 + ((idx * 19 + (idx % 3) * 7) % 94),
      bottomPct: (idx * 11) % 24,
      gx: `${(idx % 2 === 0 ? 1 : -1) * (12 + (idx % 5) * 10)}px`,
      gdur: `${r === 'demon' || r === 'divine' || r === 'immortal' ? 0.98 + (idx % 4) * 0.14 : 1.55 + (idx % 5) * 0.3}s`,
      gdelay: `${(idx % 7) * 0.16}s`,
      size:
        r === 'demon' || r === 'divine' || r === 'immortal'
          ? 6 + (idx % 4) * 2.5
          : r === 'mythic'
          ? 4.5 + (idx % 3) * 2
          : 3.5 + (idx % 3) * 1.5,
      isDiamond: r === 'demon' || r === 'divine' || r === 'immortal' ? idx % 2 === 0 : r === 'legendary' && idx % 3 === 0,
      color:
        r === 'demon'
          ? idx % 3 === 0
            ? '#e11d48'
            : idx % 3 === 1
            ? '#c084fc'
            : '#fb923c'
          : r === 'divine'
          ? idx % 3 === 0
            ? '#ffffff'
            : idx % 3 === 1
            ? '#fde047'
            : '#38bdf8'
          : r === 'immortal'
          ? idx % 3 === 0
            ? '#ffffff'
            : idx % 3 === 1
            ? '#fde047'
            : '#67e8f9'
          : idx % 2 === 0
          ? '#ffffff'
          : meta.color,
    }));
  }, [spinSession]);

  // Continuous ambient floating stardust/embers across the screen for Rare+
  const ambientStardust = useMemo(() => {
    if (!revealResult) return [];
    const r = revealResult.sword.rarity;
    const count =
      r === 'demon'
        ? 48
        : r === 'divine'
        ? 42
        : r === 'immortal'
        ? 34
        : r === 'mythic'
        ? 20
        : r === 'legendary'
        ? 16
        : r === 'epic'
        ? 10
        : r === 'rare'
        ? 6
        : 0;
    const meta = RARITY_META[r];
    return Array.from({ length: count }, (_, idx) => ({
      id: idx,
      leftPct: 5 + ((idx * 17) % 90),
      bottomPct: 4 + ((idx * 13) % 35),
      sx: `${((idx % 2 === 0 ? 1 : -1) * (10 + (idx % 5) * 7))}px`,
      sdur: `${1.9 + (idx % 5) * 0.42}s`,
      sdelay: `${(idx % 6) * 0.22}s`,
      size: r === 'demon' || r === 'divine' || r === 'immortal' ? 5.5 + (idx % 3) * 2.5 : 4 + (idx % 3) * 1.5,
      color:
        r === 'demon'
          ? idx % 3 === 0
            ? '#e11d48'
            : idx % 3 === 1
            ? '#c084fc'
            : '#fb923c'
          : r === 'divine'
          ? idx % 3 === 0
            ? '#ffffff'
            : idx % 3 === 1
            ? '#fde047'
            : '#38bdf8'
          : r === 'immortal'
          ? idx % 2 === 0
            ? '#ffffff'
            : '#fde047'
          : idx % 2 === 0
          ? '#ffffff'
          : meta.color,
    }));
  }, [revealResult]);

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="relative aaa-glass-panel border border-cyan-400/45 rounded-2xl max-w-6xl w-full p-4 sm:p-6 space-y-4 animate-modal-reveal overflow-hidden">
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/80 to-transparent"
        />
        {/* Header + Top-Right 3D Diamond Counter */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400/25 to-cyan-400/20 border border-amber-300/60 text-amber-200 shadow-[0_0_20px_rgba(251,191,36,0.24)]">
              <Sparkles className="w-5 h-5" />
            </span>
            <div>
              <h2 className="font-display text-base sm:text-lg font-extrabold text-amber-200 tracking-wider uppercase">
                {ui.title}
              </h2>
              <p className="text-[11px] text-slate-400">
                {ui.subtitle(availableBanners.length)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 ml-auto">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-slate-950/90 border border-cyan-400/50 shadow-[0_0_18px_rgba(56,189,248,0.24),inset_0_1px_0_rgba(255,255,255,0.12)]">
              <SpinningDiamondIcon size={18} />
              <span className="text-sm font-bold tabular-nums text-cyan-100">
                {isInfiniteDiamonds ? '∞' : diamonds}
              </span>
              <span className="text-[10px] uppercase tracking-wider text-cyan-300/80 font-semibold">
                {ui.diamonds}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 cursor-pointer whitespace-nowrap shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>{ui.close}</span>
            </button>
          </div>
        </div>

        {/* Insufficient Diamonds Alert */}
        {errorBanner && (
          <div
            role="alert"
            className="px-4 py-2.5 rounded-xl bg-rose-950/90 border border-rose-400/85 text-center text-xs sm:text-sm font-bold text-rose-100 shadow-[0_0_26px_rgba(244,63,94,0.38)] animate-modal-reveal"
          >
            {errorBanner}
          </div>
        )}

        {/* Two-Column Summoning Altar Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Left Rail: Sculpted Aether Tier Navigator with Glowing Up/Down Controls */}
          <div className="lg:col-span-5 flex flex-col gap-2">
            {(() => {
              const prevBanner = selectedIndex > 0 ? availableBanners[selectedIndex - 1] : null;
              return (
                <button
                  type="button"
                  onClick={() => stepBanner(-1)}
                  disabled={!prevBanner}
                  className="group relative overflow-hidden w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#16254b] via-[#0c1633] to-[#080f24] border border-cyan-400/55 hover:border-cyan-200 active:scale-[0.985] disabled:opacity-35 disabled:hover:border-cyan-400/55 flex items-center justify-between gap-2.5 shadow-[0_8px_22px_rgba(8,145,178,0.28),inset_0_1px_0_rgba(165,243,252,0.28)] transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-cyan-300/75 to-transparent"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-12 w-20 bg-gradient-to-r from-transparent via-cyan-200/20 to-transparent -skew-x-12 group-hover:translate-x-[360%] transition-transform duration-700"
                  />
                  <span className="relative inline-flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rotate-45 rounded-md bg-gradient-to-br from-cyan-400/35 via-sky-500/25 to-slate-900 border border-cyan-300/80 shadow-[0_0_12px_rgba(56,189,248,0.45)] inline-flex items-center justify-center group-hover:-translate-y-0.5 transition-transform shrink-0">
                      <ChevronUp className="w-3.5 h-3.5 text-cyan-100 -rotate-45" />
                    </span>
                    <span className="flex flex-col text-left min-w-0">
                      <span className="text-[11px] sm:text-xs font-extrabold tracking-wide text-cyan-100 truncate">
                        {ui.prevTier}
                      </span>
                      <span className="text-[9px] font-semibold text-cyan-300/75 truncate">
                        {prevBanner ? `↑ ${prevBanner.gachaName}` : ui.atLowest}
                      </span>
                    </span>
                  </span>

                  <span className="relative inline-flex items-center gap-1.5 shrink-0">
                    {prevBanner && (
                      <span
                        className="px-2 py-0.5 rounded-md bg-slate-950/90 border border-white/15 text-[9px] font-extrabold tracking-widest uppercase shadow-inner"
                        style={{ color: prevBanner.color, borderColor: `${prevBanner.color}55` }}
                      >
                        {prevBanner.label}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-cyan-950/80 border border-cyan-400/40 text-[10px] font-bold text-cyan-200 tabular-nums">
                      {selectedIndex + 1}/{availableBanners.length}
                    </span>
                  </span>
                </button>
              );
            })()}

            <div
              ref={railRef}
              className="space-y-2 max-h-[52vh] overflow-y-auto aether-scroll pr-1.5"
            >
              {availableBanners.map((banner) => {
                const isSelected = selectedBanner.id === banner.id;
                const isDemonBanner = banner.id === 'demon';
                const isDivineBanner = banner.id === 'divine';
                const tierPool = getSwordsByRarity(banner.id);
                const tierOwned = tierPool.filter((s) => ownedSwords.includes(s.id)).length;
                const previewSword = tierPool[0];
                const affordable = isInfiniteDiamonds || diamonds >= banner.cost;
                const bannerWin = getGachaBannerWindow(banner.id, nowMs, lang);

                return (
                  <button
                    key={banner.id}
                    ref={(el) => {
                      bannerRefs.current[banner.id] = el;
                    }}
                    type="button"
                    onClick={() => selectBannerAndScroll(banner)}
                    className={`aaa-card-interactive relative w-full overflow-hidden rounded-xl border ${
                      isDemonBanner || isDivineBanner ? 'px-3.5 py-3' : 'px-3.5 py-2.5'
                    } flex items-center justify-between gap-3 text-left cursor-pointer ${
                      isSelected
                        ? isDemonBanner
                          ? 'border-rose-400/95 bg-gradient-to-r from-[#120209] via-[#2b0517] to-[#1a0526] ring-2 ring-orange-400/75 translate-x-1'
                          : isDivineBanner
                          ? 'border-amber-200/95 bg-gradient-to-r from-[#0c264a] via-[#1c3d6e] to-[#45320f] ring-2 ring-sky-300/80 translate-x-1'
                          : `${banner.borderClass} bg-gradient-to-r ${banner.badgeBg} ring-2 ring-white/30 translate-x-1`
                        : isDemonBanner
                        ? 'border-rose-500/70 bg-gradient-to-r from-[#090208] via-[#1d0512] to-[#120319] hover:border-orange-400/85'
                        : isDivineBanner
                        ? 'border-sky-300/70 bg-gradient-to-r from-[#0a1d3b] via-[#152f59] to-[#292112] hover:border-amber-200/90'
                        : 'border-white/12 bg-[#0b1226]/90 hover:border-cyan-400/45 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)]'
                    }`}
                    style={
                      isSelected
                        ? {
                            boxShadow: isDemonBanner
                              ? '0 0 34px rgba(244, 63, 94, 0.72), 0 0 18px rgba(249, 115, 22, 0.45), inset 0 0 26px rgba(2, 1, 6, 0.92)'
                              : isDivineBanner
                              ? '0 0 34px rgba(56, 189, 248, 0.68), 0 0 18px rgba(253, 224, 71, 0.5), inset 0 0 20px rgba(56, 189, 248, 0.2)'
                              : `0 0 24px ${banner.glowRgba}`,
                          }
                        : isDemonBanner
                        ? { boxShadow: '0 0 20px rgba(190, 18, 60, 0.44), inset 0 0 18px rgba(2, 1, 6, 0.9)' }
                        : isDivineBanner
                        ? { boxShadow: '0 0 20px rgba(56, 189, 248, 0.36), inset 0 0 14px rgba(253, 224, 71, 0.14)' }
                        : undefined
                    }
                  >
                    {/* Celestial Non-Ray Aurora & Octagram for Immortal / High Tiers (NO conic starbursts!) */}
                    {banner.hasRays && isSelected && !isDemonBanner && !isDivineBanner && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute -inset-y-4 -left-1/2 w-[200%] opacity-50 animate-gacha-aurora"
                        style={{
                          background: `linear-gradient(112deg, transparent 22%, ${banner.color}44 48%, rgba(165,243,252,0.34) 60%, transparent 82%)`,
                        }}
                      />
                    )}

                    {/* DEMON ROW — Obsidian Horned Demon Gate Jambs, Jagged Fangs & Magma Cracks (ZERO White, ZERO Rays, ZERO Circles) */}
                    {isDemonBanner && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                        <div
                          className="absolute inset-0"
                          style={{
                            background: isSelected
                              ? 'radial-gradient(circle at 18% 50%, #020106 0%, rgba(190,18,60,0.42) 44%, rgba(126,34,206,0.28) 82%, transparent 100%)'
                              : 'radial-gradient(circle at 18% 50%, #020106 0%, rgba(159,18,57,0.28) 54%, rgba(88,28,135,0.18) 85%, transparent 100%)',
                          }}
                        />
                        {/* Horned Obsidian Gate Side Pillars + Jagged Roof Fangs */}
                        <svg viewBox="0 0 320 64" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                          <polygon points="0,0 14,0 8,64 0,64" fill="#09020c" stroke="#f43f5e" strokeWidth="1.1" />
                          <polygon points="320,0 306,0 312,64 320,64" fill="#09020c" stroke="#a855f7" strokeWidth="1.1" />
                          <path d="M0 0 L28 0 L12 15 L4 6 Z" fill="#e11d48" />
                          <path d="M320 0 L292 0 L308 15 L316 6 Z" fill="#9333ea" />
                          <polygon points="82,0 88,9 94,0" fill="#fb7185" opacity="0.7" />
                          <polygon points="154,0 160,11 166,0" fill="#f97316" opacity="0.75" />
                          <polygon points="226,0 232,9 238,0" fill="#c084fc" opacity="0.7" />
                          {/* Glowing Basalt Crack Veins */}
                          <polyline points="20,48 54,34 86,44 128,28" fill="none" stroke="#f97316" strokeWidth="1.1" strokeOpacity="0.48" />
                          <polyline points="212,46 252,30 288,42" fill="none" stroke="#e11d48" strokeWidth="1.1" strokeOpacity="0.48" />
                        </svg>
                        {/* Animated Multi-Hue Hellfire Flame Tongues Licking Up Along Bottom */}
                        <svg viewBox="0 0 320 42" preserveAspectRatio="none" className="absolute bottom-0 inset-x-0 w-full h-8 opacity-90">
                          <path
                            d="M0 42 L0 26 Q18 8 34 28 Q52 4 70 25 Q90 10 108 26 Q130 2 148 24 Q170 9 190 27 Q212 3 234 25 Q256 10 278 27 Q298 6 320 24 L320 42 Z"
                            fill="rgba(225,29,72,0.45)"
                            className="animate-gacha-flame-plume"
                          />
                          <path
                            d="M12 42 Q28 14 44 42 Q66 10 88 42 Q114 14 136 42 Q162 8 186 42 Q214 16 238 42 Q266 10 292 42 Z"
                            fill="rgba(249,115,22,0.42)"
                            className="animate-gacha-flame-plume"
                            style={{ animationDelay: '220ms' } as React.CSSProperties}
                          />
                        </svg>
                        {isSelected && (
                          <div className="absolute left-3 top-1/2 -translate-y-1/2 w-12 h-12 border border-rose-500/70 animate-demon-rift" />
                        )}
                      </div>
                    )}

                    {/* DIVINE ROW — Fluted Marble-Gold Temple Columns, Seraphic Pediment Arch & Aurora Prism */}
                    {isDivineBanner && (
                      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                        {/* Iridescent Aurora Ribbon Sweep */}
                        <div
                          className="absolute -inset-y-4 -left-1/2 w-[200%] animate-gacha-aurora"
                          style={{
                            background:
                              'linear-gradient(112deg, transparent 18%, rgba(56,189,248,0.28) 36%, rgba(253,224,71,0.34) 50%, rgba(52,211,153,0.24) 64%, rgba(192,132,252,0.22) 76%, transparent 90%)',
                          }}
                        />
                        {/* Fluted Marble-Gold Temple Pillar Caps & Winged Arch Trim */}
                        <svg viewBox="0 0 320 64" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                          <rect x="0" y="0" width="9" height="64" fill="#0c264a" stroke="#fde047" strokeWidth="1.2" />
                          <rect x="311" y="0" width="9" height="64" fill="#0c264a" stroke="#38bdf8" strokeWidth="1.2" />
                          <path d="M0 0 L28 0 L12 11 L2 4 Z" fill="#fde047" />
                          <path d="M320 0 L292 0 L308 11 L318 4 Z" fill="#38bdf8" />
                          <path d="M18 0 Q160 16 302 0" fill="none" stroke="#fde047" strokeWidth="1.2" strokeOpacity="0.65" />
                        </svg>
                        {/* Animated Multi-Colored Celestial Flame Plumes along bottom */}
                        <svg viewBox="0 0 320 42" preserveAspectRatio="none" className="absolute bottom-0 inset-x-0 w-full h-8 opacity-85">
                          <path
                            d="M0 42 L0 26 Q20 10 38 28 Q58 6 76 26 Q98 11 118 28 Q140 5 162 25 Q184 9 204 27 Q226 6 248 26 Q272 11 294 27 L320 24 L320 42 Z"
                            fill="rgba(56,189,248,0.38)"
                            className="animate-gacha-flame-plume"
                          />
                          <path
                            d="M16 42 Q36 14 54 42 Q78 10 102 42 Q128 14 152 42 Q180 8 206 42 Q236 15 262 42 Q286 12 310 42 Z"
                            fill="rgba(253,224,71,0.38)"
                            className="animate-gacha-flame-plume"
                            style={{ animationDelay: '260ms' } as React.CSSProperties}
                          />
                        </svg>
                      </div>
                    )}

                    <div className="relative flex items-center gap-3 min-w-0">
                      {previewSword && (
                        <div
                          className={`relative shrink-0 flex flex-col items-center justify-center rounded-lg ${
                            isDemonBanner
                              ? 'px-2 py-1 bg-[#12030d]/90 border border-rose-500/65 shadow-[0_0_20px_rgba(244,63,94,0.72)]'
                              : isDivineBanner
                              ? 'px-1.5 py-1 bg-sky-950/70 border border-amber-200/65 shadow-[0_0_18px_rgba(56,189,248,0.68)]'
                              : ''
                          }`}
                        >
                          {isDemonBanner && (
                            <svg
                              viewBox="0 0 64 56"
                              aria-hidden="true"
                              className="pointer-events-none absolute -inset-1 w-[calc(100%+8px)] h-[calc(100%+8px)] overflow-visible opacity-90"
                            >
                              <path d="M12 20 C3 14 2 4 9 0 C8 7 10 12 18 15 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="1.2" />
                              <path d="M52 20 C61 14 62 4 55 0 C56 7 54 12 46 15 Z" fill="#09020e" stroke="#a855f7" strokeWidth="1.2" />
                              <path d="M8 34 L2 22 L15 26 Z" fill="#881337" opacity="0.55" />
                              <path d="M56 34 L62 22 L49 26 Z" fill="#581c87" opacity="0.55" />
                            </svg>
                          )}
                          <SwordArt
                            sword={previewSword}
                            size={isDemonBanner || isDivineBanner ? 38 : 28}
                            animate={isDemonBanner || isDivineBanner || (isSelected && banner.hasRays)}
                          />
                          {(isDemonBanner || isDivineBanner) && (
                            <SwordPedestalBase
                              variant={isDemonBanner ? 'demon' : 'divine'}
                              scale="xs"
                            />
                          )}
                        </div>
                      )}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className="text-[10px] font-extrabold tracking-widest uppercase"
                            style={{ color: isDemonBanner ? '#fda4af' : isDivineBanner ? '#fde047' : banner.color }}
                          >
                            {banner.label}
                          </span>
                          <span className="text-[10px] text-slate-300 tabular-nums font-semibold">
                            {tierOwned}/{tierPool.length}
                          </span>
                          {tierOwned >= tierPool.length && (
                            <span className="px-1.5 py-0.2 rounded text-[9px] font-extrabold border bg-emerald-500/20 border-emerald-400/60 text-emerald-200">
                              {ui.tierCompleteTag}
                            </span>
                          )}
                          {bannerWin.isTimed && (
                            <span
                              className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[9px] font-extrabold tabular-nums border ${
                                bannerWin.isOpen || hasOwnerBypass
                                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200'
                                  : 'bg-slate-900/90 border-slate-600 text-slate-300'
                              }`}
                            >
                              {bannerWin.isOpen || hasOwnerBypass ? (
                                <Clock className="w-2.5 h-2.5" />
                              ) : (
                                <Lock className="w-2.5 h-2.5" />
                              )}
                              <span>
                                {hasOwnerBypass && !bannerWin.isOpen
                                  ? ui.ownerOpenTag
                                  : `${bannerWin.isOpen ? ui.openTag : ui.lockTag} · ${formatCountdownMs(bannerWin.remainingMs)}`}
                              </span>
                            </span>
                          )}
                        </div>
                        <div className="text-xs sm:text-sm font-bold text-white truncate">
                          {banner.gachaName}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-xs font-bold tabular-nums shrink-0 ${
                        affordable
                          ? isDemonBanner
                            ? 'bg-rose-950/90 border-rose-400/65 text-rose-100'
                            : isDivineBanner
                            ? 'bg-sky-950/90 border-amber-300/65 text-amber-100'
                            : 'bg-slate-950/90 border-cyan-400/40 text-cyan-100'
                          : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
                      }`}
                    >
                      <SpinningDiamondIcon size={13} />
                      <span>{isInfiniteDiamonds ? '∞' : banner.cost}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {(() => {
              const nextBanner =
                selectedIndex < availableBanners.length - 1
                  ? availableBanners[selectedIndex + 1]
                  : null;
              return (
                <button
                  type="button"
                  onClick={() => stepBanner(1)}
                  disabled={!nextBanner}
                  className="group relative overflow-hidden w-full py-2.5 px-3.5 rounded-xl bg-gradient-to-b from-[#2b1a4d] via-[#1a1133] to-[#0f0a21] border border-amber-400/60 hover:border-amber-200 active:scale-[0.985] disabled:opacity-35 disabled:hover:border-amber-400/60 flex items-center justify-between gap-2.5 shadow-[0_8px_24px_rgba(251,191,36,0.22),inset_0_1px_0_rgba(254,240,138,0.28)] transition-all cursor-pointer disabled:cursor-not-allowed"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-3 top-0 h-px bg-gradient-to-r from-transparent via-amber-300/80 to-transparent"
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 -left-12 w-20 bg-gradient-to-r from-transparent via-amber-200/22 to-transparent -skew-x-12 group-hover:translate-x-[360%] transition-transform duration-700"
                  />
                  <span className="relative inline-flex items-center gap-2.5 min-w-0">
                    <span className="w-6 h-6 rotate-45 rounded-md bg-gradient-to-br from-amber-300/40 via-amber-500/25 to-slate-950 border border-amber-300/85 shadow-[0_0_14px_rgba(251,191,36,0.5)] inline-flex items-center justify-center group-hover:translate-y-0.5 transition-transform shrink-0">
                      <ChevronDown className="w-3.5 h-3.5 text-amber-100 -rotate-45" />
                    </span>
                    <span className="flex flex-col text-left min-w-0">
                      <span className="text-[11px] sm:text-xs font-extrabold tracking-wide text-amber-100 truncate">
                        {ui.nextTier}
                      </span>
                      <span className="text-[9px] font-semibold text-amber-300/80 truncate">
                        {nextBanner ? `↓ ${nextBanner.gachaName}` : ui.atHighest}
                      </span>
                    </span>
                  </span>

                  <span className="relative inline-flex items-center gap-1.5 shrink-0">
                    {nextBanner && (
                      <span
                        className="px-2.5 py-0.5 rounded-md bg-slate-950/90 border text-[9px] font-extrabold tracking-widest uppercase shadow-[0_0_10px_rgba(0,0,0,0.6)]"
                        style={{ color: nextBanner.color, borderColor: `${nextBanner.color}66` }}
                      >
                        {nextBanner.label}
                      </span>
                    )}
                  </span>
                </button>
              );
            })()}
          </div>

          {/* Right Spotlight Summoning Altar */}
          <div
            className={`lg:col-span-7 relative overflow-hidden rounded-2xl border ${selectedBanner.borderClass} ${
              selectedBanner.id === 'demon'
                ? 'bg-gradient-to-b from-[#08020b] via-[#13040f] to-[#040107]'
                : selectedBanner.id === 'divine'
                ? 'bg-gradient-to-b from-[#0b1f3d] via-[#132c4e] to-[#0a1328]'
                : `bg-gradient-to-b ${selectedBanner.badgeBg}`
            } p-5 flex flex-col justify-between gap-4`}
            style={{
              boxShadow:
                selectedBanner.id === 'demon'
                  ? '0 0 48px rgba(159, 18, 57, 0.55), inset 0 0 60px rgba(2, 1, 6, 0.95)'
                  : `0 0 46px ${selectedBanner.glowRgba}`,
            }}
          >
            {/* Non-ray Aurora Prism Curtain for Immortal/Mythic/Legendary/Epic (NO rotating conic rays!) */}
            {selectedBanner.hasRays && selectedBanner.id !== 'demon' && selectedBanner.id !== 'divine' && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className="absolute -inset-y-12 -left-1/2 w-[200%] opacity-60 animate-gacha-aurora"
                  style={{
                    background: `linear-gradient(115deg, transparent 20%, ${selectedBanner.color}38 48%, rgba(165,243,252,0.28) 62%, transparent 82%)`,
                  }}
                />
                <div
                  className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-60 h-60 rotate-45 border border-dashed opacity-35 animate-gacha-octagram"
                  style={{ borderColor: selectedBanner.color }}
                />
              </div>
            )}
            {selectedBanner.id === 'demon' && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className="absolute inset-0 animate-demon-smoke"
                  style={{
                    background:
                      'radial-gradient(circle at 50% 48%, #020106 0%, #09020e 36%, rgba(190,18,60,0.42) 62%, rgba(126,34,206,0.24) 82%, transparent 94%)',
                  }}
                />
                {/* Horned Obsidian Abyssal Demon Gate Columns & Archway */}
                <svg viewBox="0 0 600 420" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-95">
                  {/* Basalt Gate Pillars */}
                  <polygon points="0,420 0,34 46,66 36,420" fill="#07010a" stroke="#e11d48" strokeWidth="1.6" />
                  <polygon points="600,420 600,34 554,66 564,420" fill="#07010a" stroke="#9333ea" strokeWidth="1.6" />
                  {/* Twin Sweeping Gate Horns */}
                  <path d="M24 62 C6 24 22 2 84 10 C50 26 42 44 48 68 Z" fill="#0c0210" stroke="#f43f5e" strokeWidth="1.8" />
                  <path d="M576 62 C594 24 578 2 516 10 C550 26 558 44 552 68 Z" fill="#0c0210" stroke="#c084fc" strokeWidth="1.8" />
                  {/* Hanging Jagged Demon Fangs Along Top Lintel */}
                  <polygon points="150,0 162,22 174,0" fill="#be123c" />
                  <polygon points="215,0 225,16 235,0" fill="#9333ea" />
                  <polygon points="286,0 300,28 314,0" fill="#e11d48" stroke="#fb923c" strokeWidth="1.2" />
                  <polygon points="365,0 375,16 385,0" fill="#9333ea" />
                  <polygon points="426,0 438,22 450,0" fill="#be123c" />
                  {/* Glowing Magma Cracks on Pillars */}
                  <polyline points="12,120 26,180 14,250 28,330" fill="none" stroke="#f97316" strokeWidth="1.5" strokeOpacity="0.65" />
                  <polyline points="588,120 574,180 586,250 572,330" fill="none" stroke="#f43f5e" strokeWidth="1.5" strokeOpacity="0.65" />
                </svg>
                <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-52 h-52 border-2 border-rose-500/65 animate-demon-rift" />
                <div
                  className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 border border-purple-500/50 animate-demon-rift"
                  style={{ animationDelay: '350ms' }}
                />
                {/* Roaring Altar Hellfire Flame Wall at Bottom */}
                <svg viewBox="0 0 600 80" preserveAspectRatio="none" className="absolute bottom-0 inset-x-0 w-full h-24 opacity-85">
                  <path
                    d="M0 80 L0 48 Q35 16 70 50 Q108 10 146 46 Q188 18 228 48 Q270 6 312 44 Q354 14 396 46 Q438 8 482 46 Q526 16 568 48 L600 42 L600 80 Z"
                    fill="rgba(225,29,72,0.34)"
                    className="animate-gacha-flame-plume"
                  />
                  <path
                    d="M24 80 Q62 24 102 80 Q152 16 202 80 Q254 22 304 80 Q358 14 412 80 Q468 20 520 80 Q558 26 592 80 Z"
                    fill="rgba(249,115,22,0.3)"
                    className="animate-gacha-flame-plume"
                    style={{ animationDelay: '280ms' } as React.CSSProperties}
                  />
                </svg>
              </div>
            )}
            {selectedBanner.id === 'divine' && (
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                <div
                  className="absolute -inset-y-12 -left-1/2 w-[200%] animate-gacha-aurora"
                  style={{
                    background:
                      'linear-gradient(112deg, transparent 18%, rgba(56,189,248,0.28) 38%, rgba(253,224,71,0.32) 52%, rgba(52,211,153,0.22) 64%, rgba(192,132,252,0.22) 76%, transparent 90%)',
                  }}
                />
                {/* Fluted Marble-Gold Sanctuary Temple Arch & Spread Seraphic Wing Canopy */}
                <svg viewBox="0 0 600 420" preserveAspectRatio="none" className="absolute inset-0 w-full h-full opacity-90">
                  <rect x="0" y="34" width="30" height="386" fill="#0d264d" stroke="#fde047" strokeWidth="1.6" />
                  <rect x="570" y="34" width="30" height="386" fill="#0d264d" stroke="#38bdf8" strokeWidth="1.6" />
                  <line x1="10" y1="48" x2="10" y2="410" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.6" />
                  <line x1="20" y1="48" x2="20" y2="410" stroke="#fde047" strokeWidth="1.2" strokeOpacity="0.6" />
                  <line x1="580" y1="48" x2="580" y2="410" stroke="#fde047" strokeWidth="1.2" strokeOpacity="0.6" />
                  <line x1="590" y1="48" x2="590" y2="410" stroke="#38bdf8" strokeWidth="1.2" strokeOpacity="0.6" />
                  {/* Grand Winged Temple Pediment Canopy */}
                  <path d="M10 46 Q300 -10 590 46" fill="none" stroke="#fde047" strokeWidth="2.4" />
                  <path d="M36 60 Q300 6 564 60" fill="none" stroke="#38bdf8" strokeWidth="1.4" strokeOpacity="0.7" />
                  <path d="M220 20 L300 4 L380 20 L300 32 Z" fill="rgba(253,224,71,0.24)" stroke="#fde047" strokeWidth="1.4" />
                </svg>
                <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-64 h-64 rotate-45 border border-amber-200/45 animate-gacha-octagram" />
                <div className="absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 w-52 h-52 border border-sky-300/45 animate-rune-ring-reverse" />
                <svg viewBox="0 0 600 80" preserveAspectRatio="none" className="absolute bottom-0 inset-x-0 w-full h-24 opacity-85">
                  <path
                    d="M0 80 L0 48 Q38 18 76 48 Q116 12 156 46 Q196 18 238 48 Q280 8 322 44 Q366 16 408 46 Q452 10 494 46 Q538 16 574 48 L600 44 L600 80 Z"
                    fill="rgba(56,189,248,0.3)"
                    className="animate-gacha-flame-plume"
                  />
                  <path
                    d="M28 80 Q68 24 110 80 Q162 18 214 80 Q268 22 320 80 Q374 16 428 80 Q482 22 534 80 Q568 28 594 80 Z"
                    fill="rgba(253,224,71,0.3)"
                    className="animate-gacha-flame-plume"
                    style={{ animationDelay: '300ms' } as React.CSSProperties}
                  />
                </svg>
              </div>
            )}

            {/* Spotlight Header */}
            <div className="relative flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-[10px] font-extrabold tracking-widest uppercase">
                  <span style={{ color: selectedBanner.color }}>{selectedBanner.label} ALTAR</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-slate-300 tabular-nums">
                    {ui.unlockedCount}: {ownedInTier} / {pool.length}
                  </span>
                </div>
                <h3 className="mt-1 font-display text-2xl font-extrabold text-white">
                  {selectedBanner.gachaName}
                </h3>
                <p className="text-xs text-slate-300">
                  {ui.selectedBlade}: <strong className="text-white">{spotlightSword?.name}</strong>{' '}
                  {spotlightSword?.abilityKind === 'none'
                    ? `(${ui.noAbility})`
                    : `(${spotlightAbility?.name ?? spotlightSword?.abilityName})`}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-950/85 border border-white/15 text-xs font-bold tabular-nums text-white">
                  <SpinningDiamondIcon size={15} />
                  <span>{isInfiniteDiamonds ? `∞ (${ui.free})` : `${selectedBanner.cost} ${ui.diamonds}`}</span>
                </div>
                {selectedWindow.isTimed && (
                  <div
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-extrabold tabular-nums ${
                      selectedWindow.isOpen || hasOwnerBypass
                        ? 'bg-emerald-950/80 border-emerald-400/70 text-emerald-200'
                        : 'bg-rose-950/85 border-rose-400/70 text-rose-200'
                    }`}
                  >
                    {selectedWindow.isOpen || hasOwnerBypass ? (
                      <Clock className="w-3.5 h-3.5" />
                    ) : (
                      <Lock className="w-3.5 h-3.5" />
                    )}
                    <span>
                      {hasOwnerBypass && !selectedWindow.isOpen
                        ? ui.ownerAlwaysOpen
                        : selectedWindow.isOpen
                        ? `${ui.openTime}: ${formatCountdownMs(selectedWindow.remainingMs)}`
                        : `${ui.opensIn}: ${formatCountdownMs(selectedWindow.remainingMs)}`}
                    </span>
                  </div>
                )}
              </div>
            </div>

            {selectedWindow.isTimed && (
              <div
                className={`relative rounded-xl border px-3 py-2 text-[11px] flex items-center justify-between gap-2 ${
                  selectedWindow.isOpen || hasOwnerBypass
                    ? 'bg-emerald-950/55 border-emerald-400/45 text-emerald-100'
                    : 'bg-slate-950/85 border-amber-400/40 text-amber-200'
                }`}
              >
                <span>{selectedWindow.scheduleHint}</span>
                <span className="font-extrabold tabular-nums">
                  {hasOwnerBypass && !selectedWindow.isOpen
                    ? ui.ownerBypass
                    : selectedWindow.isOpen
                    ? `${ui.closesIn}: ${formatCountdownMs(selectedWindow.remainingMs)}`
                    : `${ui.unlocksIn}: ${formatCountdownMs(selectedWindow.remainingMs)}`}
                </span>
              </div>
            )}

            {/* Central 3D Interactive Summoning Stage */}
            <div className="relative flex flex-col items-center justify-center py-2">
              {selectedBanner.id === 'demon' ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-36 h-36 border-2 border-rose-500/60 animate-demon-rift"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-44 h-44 blur-xl animate-demon-smoke"
                    style={{
                      background: `radial-gradient(circle, rgba(4,1,10,0.94) 0%, ${spotlightSword?.glowColor ?? '#be123c'}5e 55%, transparent 85%)`,
                    }}
                  />
                  {/* Horned Demon Skull & Ribbed Bat-Wing Shadow Totem Behind Spotlight Sword */}
                  <svg
                    viewBox="0 0 280 200"
                    aria-hidden="true"
                    className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-[54%] w-72 h-52 overflow-visible opacity-88"
                  >
                    {/* Spread Ribbed Obsidian Bat Wings */}
                    <path
                      d="M110 92 L22 38 L46 74 L12 84 L48 104 L26 126 L70 120 L108 112 Z"
                      fill="#07020c"
                      stroke={spotlightSword?.glowColor ?? '#e11d48'}
                      strokeWidth="1.5"
                    />
                    <path
                      d="M170 92 L258 38 L234 74 L268 84 L232 104 L254 126 L210 120 L172 112 Z"
                      fill="#07020c"
                      stroke={spotlightSword?.accentColor ?? '#9333ea'}
                      strokeWidth="1.5"
                    />
                    <polyline points="106,96 46,74" stroke="#f97316" strokeWidth="1" strokeOpacity="0.65" fill="none" />
                    <polyline points="104,104 48,104" stroke="#f43f5e" strokeWidth="1" strokeOpacity="0.65" fill="none" />
                    <polyline points="174,96 234,74" stroke="#f97316" strokeWidth="1" strokeOpacity="0.65" fill="none" />
                    <polyline points="176,104 232,104" stroke="#a855f7" strokeWidth="1" strokeOpacity="0.65" fill="none" />
                    {/* Sweeping Curved Devil Horns */}
                    <path
                      d="M114 68 C78 52 54 28 48 4 C70 20 88 34 118 46 Z"
                      fill="#09020e"
                      stroke="#fb7185"
                      strokeWidth="1.8"
                    />
                    <path
                      d="M166 68 C202 52 226 28 232 4 C210 20 192 34 162 46 Z"
                      fill="#09020e"
                      stroke="#c084fc"
                      strokeWidth="1.8"
                    />
                    {/* Faceted Obsidian Demon Skull Crest */}
                    <polygon
                      points="106,42 140,26 174,42 164,104 140,122 116,104"
                      fill="#0a0210"
                      stroke="#e11d48"
                      strokeWidth="1.6"
                    />
                    <polygon points="116,66 134,74 125,82 113,75" fill="#fb923c" />
                    <polygon points="164,66 146,74 155,82 167,75" fill="#fb923c" />
                    <polygon points="140,36 149,54 140,70 131,54" fill={spotlightSword?.glowColor ?? '#e11d48'} opacity="0.85" />
                    {/* Biting Lower Demon Fangs */}
                    <polygon points="122,106 127,122 132,108" fill="#fb7185" />
                    <polygon points="136,108 140,126 144,108" fill="#f97316" />
                    <polygon points="148,108 153,122 158,106" fill="#c084fc" />
                  </svg>
                </>
              ) : selectedBanner.id === 'divine' || selectedBanner.id === 'immortal' ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-40 h-40 rotate-45 border border-amber-200/60 animate-gacha-octagram"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-36 h-36 border border-sky-300/65 animate-rune-ring-reverse"
                  />
                </>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-44 h-44 rounded-full border-2 border-dashed opacity-35 animate-rune-ring-spin"
                    style={{ borderColor: selectedBanner.color }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute w-32 h-32 rounded-full border opacity-45 animate-crest-pulse"
                    style={{ borderColor: spotlightSword?.glowColor ?? selectedBanner.color }}
                  />
                </>
              )}
              {spotlightSword && (
                <>
                  <SwordArt
                    sword={spotlightSword}
                    size={112}
                    animate
                    interactive={!spinSession && !revealResult}
                  />
                  {(selectedBanner.id === 'demon' || selectedBanner.id === 'divine') && (
                    <SwordPedestalBase
                      variant={selectedBanner.id === 'demon' ? 'demon' : 'divine'}
                      scale="lg"
                    />
                  )}
                </>
              )}
              {spotlightSword && spotlightAbility && (
                <p className="relative mt-1.5 text-[11px] text-slate-200 text-center max-w-md px-3">
                  +{spotlightSword.damageBonus} {ui.dmg} · {Math.round(spotlightSword.critChance * 100)}% {ui.crit} · {spotlightAbility.desc}
                </p>
              )}
            </div>

            {/* Obtainable Pool Strip */}
            <div className="relative rounded-xl bg-slate-950/85 border border-white/15 p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-300">
                <span className="font-semibold">{ui.poolTitle(pool.length)}</span>
                <span className="text-slate-400">{ui.clickPreview}</span>
              </div>
              <div
                className={`grid gap-2 ${
                  pool.length === 7 ? 'grid-cols-3 sm:grid-cols-4' : 'grid-cols-3 sm:grid-cols-6 lg:grid-cols-7'
                }`}
              >
                {pool.map((sw) => {
                  const owned = ownedSwords.includes(sw.id);
                  const activePreview = spotlightSword?.id === sw.id;
                  const isDemonTile = sw.rarity === 'demon';
                  const isDivineTile = sw.rarity === 'divine';
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      onClick={() => {
                        audio.playSfx('ui');
                        setPreviewSwordId(sw.id);
                      }}
                      className={`relative overflow-hidden rounded-lg border px-1.5 py-2 flex flex-col items-center text-center gap-1 transition-all cursor-pointer ${
                        activePreview
                          ? isDemonTile
                            ? 'bg-gradient-to-b from-[#250513] to-[#08020a] border-rose-400 ring-1 ring-orange-400/75 shadow-[0_0_18px_rgba(244,63,94,0.6)]'
                            : isDivineTile
                            ? 'bg-gradient-to-b from-[#133159] to-[#0b1930] border-amber-200 ring-1 ring-sky-300/75 shadow-[0_0_18px_rgba(56,189,248,0.6)]'
                            : 'bg-slate-900 border-amber-300/80 ring-1 ring-amber-300/40'
                          : isDemonTile
                          ? 'bg-gradient-to-b from-[#1a040f] to-[#070208] border-rose-700/60 hover:border-orange-400/80'
                          : isDivineTile
                          ? 'bg-gradient-to-b from-[#0e2342] to-[#081326] border-sky-400/55 hover:border-amber-200/85'
                          : owned
                          ? 'bg-slate-900/90 border-cyan-400/45 hover:border-cyan-300'
                          : 'bg-slate-950/80 border-slate-800 hover:border-slate-600 opacity-85'
                      }`}
                    >
                      {(isDemonTile || isDivineTile) && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-0 bottom-0 h-1/2 animate-gacha-flame-plume"
                          style={{
                            background: isDemonTile
                              ? `linear-gradient(0deg, ${sw.glowColor}42 0%, rgba(249,115,22,0.2) 55%, transparent 100%)`
                              : 'linear-gradient(0deg, rgba(253,224,71,0.28) 0%, rgba(56,189,248,0.2) 55%, transparent 100%)',
                          }}
                        />
                      )}
                      {isDemonTile && (
                        <svg
                          viewBox="0 0 100 100"
                          preserveAspectRatio="none"
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 w-full h-full opacity-85"
                        >
                          <path d="M0 18 C3 8 10 2 22 0 L10 12 L4 20 Z" fill="#09020d" stroke={sw.glowColor} strokeWidth="1" />
                          <path d="M100 18 C97 8 90 2 78 0 L90 12 L96 20 Z" fill="#09020d" stroke={sw.accentColor} strokeWidth="1" />
                          <path d="M40 48 L12 30 L24 46 L10 56 L38 58 Z" fill="#07020c" opacity="0.65" />
                          <path d="M60 48 L88 30 L76 46 L90 56 L62 58 Z" fill="#07020c" opacity="0.65" />
                        </svg>
                      )}
                      <div className="relative flex flex-col items-center justify-center">
                        <SwordArt
                          sword={sw}
                          size={isDemonTile || isDivineTile ? 42 : 36}
                          animate={activePreview || isDemonTile || isDivineTile || (owned && selectedBanner.hasRays)}
                        />
                        {(isDemonTile || isDivineTile) && (
                          <SwordPedestalBase
                            variant={isDemonTile ? 'demon' : 'divine'}
                            scale="xs"
                          />
                        )}
                      </div>
                      <div className="relative text-[10px] font-bold text-white truncate w-full">
                        {sw.name}
                      </div>
                      <div
                        className="relative text-[9px] tabular-nums font-semibold"
                        style={{ color: isDemonTile ? '#fb923c' : isDivineTile ? '#fde047' : '#fcd34d' }}
                      >
                        +{sw.damageBonus} DMG
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Primary Summon CTA */}
            <button
              type="button"
              disabled={Boolean(spinSession) || !canSpinSelectedWindow || isTierComplete}
              onClick={() => handleSpin(selectedBanner)}
              className={`aaa-btn-forged relative w-full py-3.5 px-5 rounded-xl font-extrabold text-sm tracking-wide flex items-center justify-center gap-2 border cursor-pointer disabled:opacity-65 disabled:cursor-not-allowed whitespace-nowrap ${
                isTierComplete
                  ? 'bg-emerald-950/85 text-emerald-100 border-emerald-400/55'
                  : !canSpinSelectedWindow
                  ? 'bg-slate-900/95 text-slate-300 border-slate-600'
                  : canAffordSelected
                  ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 border-amber-200 shadow-[0_8px_28px_rgba(251,191,36,0.42)]'
                  : 'bg-rose-950/85 hover:bg-rose-900/90 text-rose-100 border-rose-400/60'
              }`}
            >
              {isTierComplete ? (
                <>
                  <Crown className="w-4 h-4 text-emerald-300" />
                  <span>{ui.tierCompleteBtn(selectedBanner.gachaName)}</span>
                </>
              ) : !canSpinSelectedWindow ? (
                <>
                  <Lock className="w-4 h-4 text-amber-300" />
                  <span>{ui.lockedBtn(selectedBanner.gachaName, formatCountdownMs(selectedWindow.remainingMs))}</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4" />
                  <span>{ui.spinBtn(selectedBanner.gachaName)}</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-950/20 text-xs tabular-nums">
                    <SpinningDiamondIcon size={14} />
                    <span>{isInfiniteDiamonds ? '∞' : selectedBanner.cost}</span>
                  </span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================
          HORIZONTAL RIGHT-TO-LEFT ROULETTE STAGE WITH DOWNWARD CENTER NEEDLE
          Scaled dramatically by Tier: Common = Plain/Simple -> Immortal = Celestial Supernova!
         ======================================================================== */}
      {spinSession && (() => {
        const sr = spinSession.banner.id;
        const isCommonSpin = sr === 'common';
        const isUncommonSpin = sr === 'uncommon';
        const isRareSpin = sr === 'rare';
        const isEpicSpin = sr === 'epic';
        const isLegendarySpin = sr === 'legendary';
        const isMythicSpin = sr === 'mythic';
        const isImmortalSpin = sr === 'immortal';
        const isDivineSpin = sr === 'divine';
        const isDemonSpin = sr === 'demon';
        const isCelestialUltraSpin = isImmortalSpin || isDivineSpin;
        const isUltraSpin = isDivineSpin || isDemonSpin;
        const isHighSpin = isEpicSpin || isLegendarySpin || isMythicSpin || isImmortalSpin || isUltraSpin;
        const isSupremeSpin = isLegendarySpin || isMythicSpin || isImmortalSpin || isUltraSpin;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/94 backdrop-blur-lg flex flex-col items-center justify-center p-4 select-none overflow-hidden">
            {/* 1. Ambient Backdrop Glow */}
            {!isCommonSpin && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: isDemonSpin
                    ? 0.92
                    : isDivineSpin
                    ? 0.9
                    : isImmortalSpin
                    ? 0.84
                    : isMythicSpin
                    ? 0.66
                    : isLegendarySpin
                    ? 0.56
                    : isEpicSpin
                    ? 0.44
                    : isRareSpin
                    ? 0.34
                    : 0.2,
                  background: isDemonSpin
                    ? 'radial-gradient(circle at center, rgba(2,1,6,0.98) 0%, rgba(127,29,29,0.44) 38%, rgba(88,28,135,0.34) 68%, transparent 88%)'
                    : isDivineSpin
                    ? 'radial-gradient(circle at center, rgba(255,255,255,0.52) 0%, rgba(253,224,71,0.42) 32%, rgba(56,189,248,0.34) 58%, transparent 82%)'
                    : isImmortalSpin
                    ? 'radial-gradient(circle at center, rgba(255,255,255,0.48) 0%, rgba(253,224,71,0.38) 32%, rgba(103,232,249,0.22) 56%, transparent 78%)'
                    : `radial-gradient(circle at center, ${spinSession.banner.glowRgba} 0%, transparent 68%)`,
                }}
              />
            )}

            {/* 2. Celestial Triple Light Pillars during Supreme Spins (ZERO Light Pillars for Demon!) */}
            {isSupremeSpin && !isDemonSpin && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex items-center justify-center">
                <div
                  className="h-full w-48 sm:w-72 blur-2xl animate-crest-pulse"
                  style={{
                    opacity: isUltraSpin ? 0.64 : isImmortalSpin ? 0.55 : isMythicSpin ? 0.38 : 0.28,
                    background: isCelestialUltraSpin
                      ? 'linear-gradient(180deg, rgba(255,255,255,0.68) 0%, rgba(253,224,71,0.54) 50%, rgba(56,189,248,0.6) 100%)'
                      : `linear-gradient(180deg, transparent 0%, ${spinSession.banner.glowRgba} 50%, transparent 100%)`,
                  }}
                />
                {(isImmortalSpin || isUltraSpin) && (
                  <>
                    <div
                      className="absolute left-[14%] h-full w-24 blur-2xl opacity-55 animate-crest-pulse"
                      style={{
                        background: 'linear-gradient(180deg, transparent 0%, rgba(253,224,71,0.58) 50%, transparent 100%)',
                      }}
                    />
                    <div
                      className="absolute right-[14%] h-full w-24 blur-2xl opacity-55 animate-crest-pulse"
                      style={{
                        background: 'linear-gradient(180deg, transparent 0%, rgba(56,189,248,0.58) 50%, transparent 100%)',
                      }}
                    />
                  </>
                )}
              </div>
            )}

            {/* 2b. Demon Abyssal Dark Singularity & Climax Rift Fissure Jaws (ZERO Light Rays, ZERO Circles!) */}
            {isDemonSpin && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex items-center justify-center">
                <div
                  className="w-[620px] h-[620px] blur-xl animate-demon-smoke"
                  style={{
                    background:
                      'radial-gradient(circle, #020106 0%, #09020e 36%, rgba(190,18,60,0.52) 58%, rgba(88,28,135,0.34) 76%, transparent 88%)',
                  }}
                />
                <div className="absolute w-[390px] h-[390px] rotate-45 border-2 border-rose-600/75 animate-demon-rift" />
                <div className="absolute w-[520px] h-[520px] rotate-45 border border-purple-500/55 animate-demon-rift" style={{ animationDelay: '280ms' }} />
                {spinClimax && (
                  <>
                    <div className="absolute inset-y-0 left-0 w-28 bg-gradient-to-r from-rose-900/55 to-transparent animate-gacha-climax-flare" />
                    <div className="absolute inset-y-0 right-0 w-28 bg-gradient-to-l from-purple-900/55 to-transparent animate-gacha-climax-flare" />
                  </>
                )}
              </div>
            )}

            {/* 2c. Divine & Immortal Climax Edge Flares */}
            {(isDivineSpin || isImmortalSpin) && spinClimax && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0">
                <div
                  className="absolute inset-y-0 left-0 w-32 animate-gacha-climax-flare"
                  style={{
                    background: isDivineSpin
                      ? 'linear-gradient(90deg, rgba(56,189,248,0.48), transparent)'
                      : 'linear-gradient(90deg, rgba(253,224,71,0.42), transparent)',
                  }}
                />
                <div
                  className="absolute inset-y-0 right-0 w-32 animate-gacha-climax-flare"
                  style={{
                    background: isDivineSpin
                      ? 'linear-gradient(270deg, rgba(253,224,71,0.48), transparent)'
                      : 'linear-gradient(270deg, rgba(255,255,255,0.4), transparent)',
                  }}
                />
              </div>
            )}

            {/* Diagonal Meteor Streaks during Immortal / Divine / Demon Spins */}
            {meteorStreaks.map((mt) => (
              <span
                key={`sm-${mt.id}`}
                aria-hidden="true"
                className="pointer-events-none fixed w-[2.5px] rounded-full animate-gacha-meteor"
                style={
                  {
                    left: `${mt.leftPct}%`,
                    top: `${mt.topPct}%`,
                    height: `${mt.len}px`,
                    background: `linear-gradient(180deg, transparent, ${mt.color})`,
                    boxShadow: `0 0 12px ${mt.color}`,
                    '--mdur': mt.mdur,
                    '--mdelay': mt.mdelay,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* 3. Celestial Aurora Prism Curtains, Rising Sacred Flames & Faceted Octagram Lattices (NO white-blue-yellow rotating sunburst rays!) */}
            {isHighSpin && !isDemonSpin && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center">
                <div
                  className="absolute -inset-y-20 -left-1/2 w-[200%] animate-gacha-aurora"
                  style={{
                    opacity: spinClimax ? 0.85 : isUltraSpin ? 0.72 : isImmortalSpin ? 0.65 : 0.45,
                    background: isCelestialUltraSpin
                      ? 'linear-gradient(115deg, transparent 16%, rgba(56,189,248,0.34) 34%, rgba(253,224,71,0.38) 48%, rgba(52,211,153,0.28) 60%, rgba(192,132,252,0.32) 74%, transparent 90%)'
                      : `linear-gradient(115deg, transparent 22%, ${spinSession.banner.color}42 46%, rgba(165,243,252,0.25) 64%, transparent 84%)`,
                  }}
                />
                {(isDivineSpin || isImmortalSpin) && (
                  <div
                    className="absolute inset-x-0 bottom-0 h-56 animate-gacha-flame-plume"
                    style={{
                      background: isDivineSpin
                        ? 'linear-gradient(0deg, rgba(251,191,36,0.34) 0%, rgba(56,189,248,0.22) 45%, rgba(192,132,252,0.14) 75%, transparent 100%)'
                        : 'linear-gradient(0deg, rgba(253,224,71,0.3) 0%, rgba(103,232,249,0.18) 52%, transparent 100%)',
                    }}
                  />
                )}
              </div>
            )}

            {/* 4. Giant Counter-Rotating Octagram Star-Prisms & Astral Rune Rings behind the Roulette Viewport (NEVER on Demon!) */}
            {(isRareSpin || isHighSpin) && !isDemonSpin && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute w-[520px] h-[520px] ${
                  isCelestialUltraSpin ? 'rotate-45 border-2 animate-gacha-octagram' : 'rounded-full border-2 border-dashed animate-rune-ring-spin'
                }`}
                style={{
                  opacity: isUltraSpin ? 0.72 : isImmortalSpin ? 0.65 : isMythicSpin ? 0.5 : isLegendarySpin ? 0.42 : 0.26,
                  borderColor: isCelestialUltraSpin ? '#fde047' : spinSession.banner.color,
                }}
              />
            )}
            {isSupremeSpin && !isDemonSpin && (
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute w-[680px] h-[680px] ${
                  isCelestialUltraSpin ? 'border-2 animate-rune-ring-reverse' : 'rounded-full border-2 border-dotted animate-rune-ring-reverse'
                }`}
                style={{
                  opacity: isUltraSpin ? 0.62 : isImmortalSpin ? 0.55 : 0.35,
                  borderColor: isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#67e8f9' : spinSession.banner.color,
                }}
              />
            )}
            {(isImmortalSpin || isDivineSpin) && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute w-[820px] h-[820px] rotate-45 border border-emerald-300/45 animate-gacha-octagram"
              />
            )}

            {/* 5. Rank-Scaled Rising Embers / Diamond Dust During Spin */}
            {spinParticles.map((sp) => (
              <span
                key={sp.id}
                aria-hidden="true"
                className={`pointer-events-none fixed animate-gacha-ember-rush ${
                  sp.isDiamond ? 'rotate-45 rounded-[2px]' : 'rounded-full'
                }`}
                style={
                  {
                    left: `${sp.leftPct}%`,
                    bottom: `${sp.bottomPct}%`,
                    width: `${sp.size}px`,
                    height: `${sp.size}px`,
                    backgroundColor: sp.color,
                    boxShadow: `0 0 ${isImmortalSpin || isUltraSpin ? 18 : 9}px ${sp.color}`,
                    '--gx': sp.gx,
                    '--gdur': sp.gdur,
                    '--gdelay': sp.gdelay,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* 6. Steady Roulette Stage Container (ZERO shake, ZERO wobble!) */}
            <div className="relative max-w-4xl w-full flex flex-col items-center gap-4">
              <GachaCenterEmblem rarity={sr} />

              <div className="text-center space-y-0.5">
                <p
                  className={`font-pixel text-xs sm:text-sm tracking-[0.2em] ${
                    isDemonSpin
                      ? 'drop-shadow-[0_0_18px_rgba(244,63,94,1)]'
                      : isDivineSpin || isImmortalSpin
                      ? 'drop-shadow-[0_0_18px_rgba(253,224,71,0.95)]'
                      : ''
                  }`}
                  style={{ color: isDemonSpin ? '#fda4af' : isDivineSpin ? '#bae6fd' : isImmortalSpin ? '#fef9c3' : spinSession.banner.color }}
                >
                  {spinSession.banner.gachaName.toUpperCase()}
                </p>
                <p className="text-xs text-slate-300 min-h-[18px]">
                  {reelLocked
                    ? ui.wonLine(spinSession.wonSword.name)
                    : spinClimax && (isDemonSpin || isDivineSpin || isImmortalSpin)
                    ? ui.climaxLine
                    : activePointerSword
                    ? ui.passingLine(activePointerSword.name)
                    : ui.spinningLine}
                </p>
              </div>

              <div className="relative w-full flex flex-col items-center">
                {/* Steady Forged Downward Top Selector Needle */}
                <div className="z-30 -mb-1.5 flex flex-col items-center pointer-events-none">
                  {isDemonSpin ? (
                    <svg
                      viewBox="0 0 64 34"
                      className={`w-14 h-8 transition-transform duration-300 drop-shadow-[0_0_20px_rgba(244,63,94,0.95)] ${
                        reelLocked ? 'scale-110' : 'scale-100'
                      }`}
                    >
                      <path d="M18 14 C8 12 3 5 2 0 C9 4 15 7 24 8 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="1.6" />
                      <path d="M46 14 C56 12 61 5 62 0 C55 4 49 7 40 8 Z" fill="#09020e" stroke="#a855f7" strokeWidth="1.6" />
                      <polygon points="16,5 48,5 32,32" fill="#e11d48" stroke="#09020e" strokeWidth="2.2" strokeLinejoin="round" />
                      <polygon points="24,8 40,8 32,23" fill="#fb923c" opacity="0.82" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 42 30"
                      className={`w-10 h-7 transition-transform duration-300 ${
                        reelLocked ? 'scale-110' : 'scale-100'
                      } ${
                        isCommonSpin
                          ? ''
                          : isUltraSpin || isImmortalSpin
                          ? 'drop-shadow-[0_0_22px_rgba(255,255,255,0.98)]'
                          : 'drop-shadow-[0_0_14px_rgba(255,255,255,0.85)]'
                      }`}
                    >
                      <polygon
                        points="4,3 38,3 21,28"
                        fill={isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color}
                        stroke="#ffffff"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                      />
                      <polygon
                        points="13,6 29,6 21,19"
                        fill="#ffffff"
                        opacity="0.72"
                      />
                    </svg>
                  )}
                </div>

                {/* Lock-In Impact Bursts — Demon uses angular diamond shatter & slash cleaves (ZERO circles!) */}
                {reelLocked && isDemonSpin && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-[560px] h-3.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent z-30 animate-demon-slash-cleave"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-[560px] h-2.5 bg-gradient-to-r from-transparent via-purple-500 to-transparent z-30 animate-demon-slash-cleave-alt"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-40 h-40 border-4 border-rose-500 z-30 animate-gacha-diamond-shatter"
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-52 h-52 border-2 border-purple-500 z-30 animate-gacha-diamond-shatter"
                      style={{ animationDelay: '100ms' }}
                    />
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 w-64 h-64 border-2 border-orange-500/90 z-30 animate-gacha-diamond-shatter"
                      style={{ animationDelay: '190ms' }}
                    />
                  </>
                )}

                {reelLocked && !isCommonSpin && !isDemonSpin && (
                  <>
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-36 h-36 rounded-full border-4 z-30 animate-gacha-lock-burst"
                      style={{ borderColor: isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#ffffff' : spinSession.banner.color }}
                    />
                    {isSupremeSpin && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 rounded-full border-2 z-30 animate-gacha-lock-burst"
                        style={{
                          borderColor: isCelestialUltraSpin ? '#fde047' : '#ffffff',
                          animationDelay: '90ms',
                        }}
                      />
                    )}
                    {(isDivineSpin || isImmortalSpin || isMythicSpin) && (
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute top-1/2 left-1/2 w-56 h-56 border-2 border-amber-200 z-30 animate-gacha-diamond-shatter"
                        style={{ animationDelay: '140ms' }}
                      />
                    )}
                  </>
                )}

                <div
                  ref={reelViewportRef}
                  className={`relative w-full h-64 rounded-2xl border-2 ${spinSession.banner.borderClass} bg-slate-950/95 overflow-hidden`}
                  style={{
                    boxShadow: isCommonSpin
                      ? '0 14px 40px rgba(0,0,0,0.85)'
                      : isDemonSpin
                      ? '0 0 110px rgba(244,63,94,0.82), 0 0 52px rgba(147,51,234,0.62), inset 0 0 52px rgba(225,29,72,0.34)'
                      : isDivineSpin
                      ? '0 0 105px rgba(56,189,248,0.82), 0 0 52px rgba(253,224,71,0.62), inset 0 0 52px rgba(255,255,255,0.28)'
                      : isImmortalSpin
                      ? '0 0 95px rgba(253,224,71,0.78), 0 0 44px rgba(255,255,255,0.52), inset 0 0 46px rgba(255,255,255,0.24)'
                      : `0 0 ${isMythicSpin ? 76 : isLegendarySpin ? 62 : isEpicSpin ? 48 : 34}px ${spinSession.banner.glowRgba}`,
                  }}
                >
                  {/* Top & Bottom Forged Energy Track Rails */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-[3px] z-20"
                    style={{
                      background: isDemonSpin
                        ? 'linear-gradient(90deg, #09020e, #e11d48, #f97316, #9333ea, #09020e)'
                        : isDivineSpin
                        ? 'linear-gradient(90deg, transparent, #38bdf8, #ffffff, #fde047, transparent)'
                        : `linear-gradient(90deg, transparent, ${spinSession.banner.color}, transparent)`,
                    }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[3px] z-20"
                    style={{
                      background: isDemonSpin
                        ? 'linear-gradient(90deg, #09020e, #9333ea, #e11d48, #f97316, #09020e)'
                        : isDivineSpin
                        ? 'linear-gradient(90deg, transparent, #fde047, #ffffff, #38bdf8, transparent)'
                        : `linear-gradient(90deg, transparent, ${spinSession.banner.color}, transparent)`,
                    }}
                  />

                  {/* Horizontal Velocity Speedlines inside Track */}
                  {(isRareSpin || isHighSpin) && !reelLocked && (
                    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden z-0">
                      {[14, 28, 46, 62, 78, 88].map((topPct, sIdx) => (
                        <span
                          key={sIdx}
                          className="absolute left-0 h-[1.5px] w-44 animate-gacha-speedline"
                          style={
                            {
                              top: `${topPct}%`,
                              opacity: isDemonSpin || isDivineSpin || isImmortalSpin ? 0.65 : 0.42,
                              background: isDemonSpin
                                ? sIdx % 2 === 0
                                  ? 'linear-gradient(90deg, transparent, #e11d48, #fb923c, transparent)'
                                  : 'linear-gradient(90deg, transparent, #9333ea, #e11d48, transparent)'
                                : isDivineSpin
                                ? sIdx % 2 === 0
                                  ? 'linear-gradient(90deg, transparent, #38bdf8, #ffffff, transparent)'
                                  : 'linear-gradient(90deg, transparent, #fde047, #ffffff, transparent)'
                                : `linear-gradient(90deg, transparent, ${spinSession.banner.color}, transparent)`,
                              '--sldur': `${isUltraSpin || isImmortalSpin ? 0.65 + (sIdx % 3) * 0.16 : 0.95 + (sIdx % 3) * 0.2}s`,
                              '--sldelay': `${sIdx * 0.14}s`,
                            } as React.CSSProperties
                          }
                        />
                      ))}
                    </div>
                  )}

                  {/* Active Center Targeting Prism Column directly beneath selector needle */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-10 transition-opacity duration-300"
                    style={{
                      width: `${CARD_W + 14}px`,
                      opacity: reelLocked ? 0.95 : spinClimax ? 0.8 : 0.48,
                      background: isDemonSpin
                        ? 'linear-gradient(180deg, rgba(225,29,72,0.28) 0%, rgba(15,4,22,0.12) 50%, rgba(147,51,234,0.28) 100%)'
                        : isDivineSpin
                        ? 'linear-gradient(180deg, rgba(56,189,248,0.28) 0%, rgba(255,255,255,0.1) 50%, rgba(253,224,71,0.28) 100%)'
                        : isImmortalSpin
                        ? 'linear-gradient(180deg, rgba(253,224,71,0.26) 0%, rgba(255,255,255,0.08) 50%, rgba(103,232,249,0.22) 100%)'
                        : `linear-gradient(180deg, ${spinSession.banner.glowRgba} 0%, transparent 50%, ${spinSession.banner.glowRgba} 100%)`,
                      borderLeft: `1px solid ${isDemonSpin ? 'rgba(244,63,94,0.4)' : 'rgba(255,255,255,0.16)'}`,
                      borderRight: `1px solid ${isDemonSpin ? 'rgba(168,85,247,0.4)' : 'rgba(255,255,255,0.16)'}`,
                    }}
                  />

                  {/* Horned Demon Gate / Marble Divine Sanctuary Arch Side Frames on Roulette Viewport */}
                  {isDemonSpin && (
                    <svg viewBox="0 0 700 256" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20 opacity-95">
                      <polygon points="0,256 0,0 28,0 18,256" fill="#07010a" stroke="#e11d48" strokeWidth="1.5" />
                      <polygon points="700,256 700,0 672,0 682,256" fill="#07010a" stroke="#9333ea" strokeWidth="1.5" />
                      {/* Sweeping Demon Horns & Bat-Wing Flanks */}
                      <path d="M18 46 C4 22 14 4 54 6 C34 18 28 32 30 48 Z" fill="#0c0210" stroke="#f43f5e" strokeWidth="1.6" />
                      <path d="M682 46 C696 22 686 4 646 6 C666 18 672 32 670 48 Z" fill="#0c0210" stroke="#c084fc" strokeWidth="1.6" />
                      <path d="M0 110 L42 132 L18 148 L40 166 L0 188 Z" fill="#09020e" stroke="#be123c" strokeWidth="1.1" opacity="0.8" />
                      <path d="M700 110 L658 132 L682 148 L660 166 L700 188 Z" fill="#09020e" stroke="#7e22ce" strokeWidth="1.1" opacity="0.8" />
                      {/* Jagged Upper & Lower Demon Jaw Fangs */}
                      <polygon points="118,0 128,15 138,0" fill="#be123c" />
                      <polygon points="220,0 230,17 240,0" fill="#f97316" />
                      <polygon points="460,0 470,17 480,0" fill="#f97316" />
                      <polygon points="562,0 572,15 582,0" fill="#9333ea" />
                      <polygon points="150,256 160,240 170,256" fill="#be123c" />
                      <polygon points="265,256 275,242 285,256" fill="#e11d48" />
                      <polygon points="415,256 425,242 435,256" fill="#e11d48" />
                      <polygon points="530,256 540,240 550,256" fill="#9333ea" />
                      <polyline points="8,76 20,128 10,188 18,236" fill="none" stroke="#f97316" strokeWidth="1.2" strokeOpacity="0.65" />
                      <polyline points="692,76 680,128 690,188 682,236" fill="none" stroke="#f43f5e" strokeWidth="1.2" strokeOpacity="0.65" />
                    </svg>
                  )}
                  {isDivineSpin && (
                    <svg viewBox="0 0 700 256" preserveAspectRatio="none" aria-hidden="true" className="pointer-events-none absolute inset-0 w-full h-full z-20 opacity-95">
                      <rect x="0" y="0" width="18" height="256" fill="#0d264d" stroke="#fde047" strokeWidth="1.4" />
                      <rect x="682" y="0" width="18" height="256" fill="#0d264d" stroke="#38bdf8" strokeWidth="1.4" />
                      <path d="M18 0 L48 0 L24 18 Z" fill="#fde047" />
                      <path d="M682 0 L652 0 L676 18 Z" fill="#38bdf8" />
                    </svg>
                  )}
                  {/* Sculpted Corner Brackets on Roulette Viewport */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 left-2 w-4 h-4 border-t-2 border-l-2 z-20"
                    style={{ borderColor: isDemonSpin ? '#f43f5e' : isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 right-2 w-4 h-4 border-t-2 border-r-2 z-20"
                    style={{ borderColor: isDemonSpin ? '#a855f7' : isDivineSpin ? '#fde047' : isImmortalSpin ? '#ffffff' : spinSession.banner.color }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2 left-2 w-4 h-4 border-b-2 border-l-2 z-20"
                    style={{ borderColor: isDemonSpin ? '#a855f7' : isDivineSpin ? '#fde047' : isImmortalSpin ? '#ffffff' : spinSession.banner.color }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute bottom-2 right-2 w-4 h-4 border-b-2 border-r-2 z-20"
                    style={{ borderColor: isDemonSpin ? '#f43f5e' : isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color }}
                  />

                  {(isUncommonSpin || isRareSpin || isHighSpin) && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-y-0 w-44 z-20 animate-gacha-shimmer"
                      style={
                        {
                          '--shimmer-dur': isUltraSpin || isImmortalSpin ? '0.95s' : isSupremeSpin ? '1.45s' : '2.1s',
                          background: isDemonSpin
                            ? 'linear-gradient(90deg, transparent, rgba(244,63,94,0.34), rgba(168,85,247,0.3), transparent)'
                            : isCelestialUltraSpin
                            ? 'linear-gradient(90deg, transparent, rgba(255,255,255,0.34), rgba(253,224,71,0.26), transparent)'
                            : `linear-gradient(90deg, transparent, ${spinSession.banner.color}33, transparent)`,
                        } as React.CSSProperties
                      }
                    />
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 left-0 w-24 z-20 bg-gradient-to-r from-[#040711] via-[#040711]/75 to-transparent"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-y-0 right-0 w-24 z-20 bg-gradient-to-l from-[#040711] via-[#040711]/75 to-transparent"
                  />

                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 z-20 ${
                      isUltraSpin || isImmortalSpin ? 'w-[3px]' : isCommonSpin ? 'w-[2px]' : 'w-[2.5px]'
                    }`}
                    style={{
                      background: isCommonSpin
                        ? 'rgba(148, 163, 184, 0.75)'
                        : isDemonSpin
                        ? 'linear-gradient(180deg, #e11d48 0%, #f97316 50%, #9333ea 100%)'
                        : `linear-gradient(180deg, #ffffff 0%, ${
                            isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color
                          } 50%, #ffffff 100%)`,
                      boxShadow: isCommonSpin
                        ? 'none'
                        : `0 0 ${isUltraSpin || isImmortalSpin ? 24 : 16}px ${
                            isDemonSpin ? '#f43f5e' : isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color
                          }`,
                    }}
                  />

                  <div
                    className="absolute inset-y-0 left-0 flex items-center will-change-transform z-10"
                    style={{
                      gap: `${CARD_GAP}px`,
                      transform: `translate3d(${reelOffsetX}px, 0, 0)`,
                    }}
                  >
                    {spinSession.reel.map((sw, idx) => {
                      const isWinnerSlot = reelLocked && idx === WIN_INDEX;
                      return (
                        <div
                          key={idx}
                          style={{
                            width: `${CARD_W}px`,
                            boxShadow: isWinnerSlot
                              ? isCommonSpin
                                ? '0 0 18px rgba(148,163,184,0.45)'
                                : `0 0 ${isUltraSpin || isImmortalSpin ? 46 : 32}px ${
                                    isDemonSpin ? '#f43f5e' : isDivineSpin ? '#38bdf8' : isImmortalSpin ? '#fde047' : spinSession.banner.color
                                  }`
                              : undefined,
                          }}
                          className={`relative shrink-0 h-52 rounded-xl border px-2 py-2.5 flex flex-col items-center justify-between overflow-hidden transition-all duration-300 ${
                            isWinnerSlot
                              ? isDemonSpin
                                ? `${spinSession.banner.borderClass} bg-gradient-to-b ${spinSession.banner.badgeBg} ring-4 ring-rose-500 scale-105`
                                : `${spinSession.banner.borderClass} bg-gradient-to-b ${spinSession.banner.badgeBg} ring-4 ring-white scale-105`
                              : isDemonSpin
                              ? 'border-rose-500/75 bg-gradient-to-b from-[#2c0817]/95 via-[#130412]/95 to-[#060208]'
                              : isDivineSpin
                              ? 'border-sky-300/80 bg-gradient-to-b from-[#102e4f]/95 via-[#18263d]/95 to-[#071122]'
                              : isImmortalSpin
                              ? 'border-yellow-300/75 bg-gradient-to-b from-[#2f2507]/95 via-[#171305]/95 to-[#080702]'
                              : isMythicSpin
                              ? 'border-rose-400/60 bg-gradient-to-b from-[#2f0b19]/95 to-[#0a0408]'
                              : isLegendarySpin
                              ? 'border-amber-400/55 bg-gradient-to-b from-[#291d07]/95 to-[#090704]'
                              : 'border-slate-700/80 bg-gradient-to-b from-[#0f1730] to-[#060a17]'
                          }`}
                        >
                          {/* Top subtle forged edge highlight on card */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-x-3 top-0 h-[1.5px]"
                            style={{
                              background: isDemonSpin
                                ? 'linear-gradient(90deg, transparent, #f43f5e, #fb923c, transparent)'
                                : isDivineSpin
                                ? 'linear-gradient(90deg, transparent, #38bdf8, #fde047, #c084fc, transparent)'
                                : `linear-gradient(90deg, transparent, ${spinSession.banner.color}, transparent)`,
                            }}
                          />
                          {(isDemonSpin || isDivineSpin) && (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-0 bottom-0 h-20 animate-gacha-flame-plume"
                              style={{
                                background: isDemonSpin
                                  ? `linear-gradient(0deg, ${sw.glowColor}44 0%, rgba(249,115,22,0.2) 55%, transparent 100%)`
                                  : 'linear-gradient(0deg, rgba(253,224,71,0.3) 0%, rgba(56,189,248,0.2) 55%, transparent 100%)',
                              }}
                            />
                          )}
                          {isDemonSpin && (
                            <svg
                              viewBox="0 0 130 170"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-0 w-full h-full opacity-85"
                            >
                              <path d="M0 24 C4 10 14 3 32 0 L15 16 L6 28 Z" fill="#09020e" stroke={sw.glowColor} strokeWidth="1.2" />
                              <path d="M130 24 C126 10 116 3 98 0 L115 16 L124 28 Z" fill="#09020e" stroke={sw.accentColor} strokeWidth="1.2" />
                              <path d="M52 78 L12 52 L28 74 L10 92 L48 94 Z" fill="#06010a" stroke={sw.glowColor} strokeWidth="0.9" opacity="0.72" />
                              <path d="M78 78 L118 52 L102 74 L120 92 L82 94 Z" fill="#06010a" stroke={sw.accentColor} strokeWidth="0.9" opacity="0.72" />
                              <polygon points="34,0 39,10 44,0" fill="#e11d48" opacity="0.8" />
                              <polygon points="86,0 91,10 96,0" fill="#a855f7" opacity="0.8" />
                            </svg>
                          )}
                          <div className="relative flex-1 flex flex-col items-center justify-center w-full overflow-visible py-1">
                            <SwordArt
                              sword={sw}
                              size={isDemonSpin || isDivineSpin ? 58 : 54}
                              steady
                              animate={isWinnerSlot || isUltraSpin || isImmortalSpin || isMythicSpin}
                            />
                            {(isDemonSpin || isDivineSpin) && (
                              <SwordPedestalBase
                                variant={isDemonSpin ? 'demon' : 'divine'}
                                scale="sm"
                              />
                            )}
                          </div>
                          <div className="w-full text-center border-t border-white/10 pt-1">
                            <div className="text-[11px] font-bold text-white truncate">
                              {sw.name}
                            </div>
                            <div
                              className="text-[9px] tabular-nums"
                              style={{ color: isDemonSpin ? '#fda4af' : isDivineSpin ? '#bae6fd' : isImmortalSpin ? '#fef08a' : '#fcd34d' }}
                            >
                              +{sw.damageBonus} DMG
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Mirrored Upward Bottom Precision Needle */}
                <div className="z-30 -mt-1.5 flex flex-col items-center pointer-events-none">
                  {isDemonSpin ? (
                    <svg
                      viewBox="0 0 58 28"
                      className={`w-12 h-6 transition-transform duration-300 drop-shadow-[0_0_16px_rgba(168,85,247,0.9)] ${
                        reelLocked ? 'scale-110' : 'scale-100'
                      }`}
                    >
                      <path d="M16 17 C7 19 3 24 2 28 C9 25 14 23 22 22 Z" fill="#09020e" stroke="#a855f7" strokeWidth="1.5" />
                      <path d="M42 17 C51 19 55 24 56 28 C49 25 44 23 36 22 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="1.5" />
                      <polygon points="15,24 43,24 29,2" fill="#9333ea" stroke="#09020e" strokeWidth="2" strokeLinejoin="round" />
                      <polygon points="22,22 36,22 29,9" fill="#f43f5e" opacity="0.82" />
                    </svg>
                  ) : (
                    <svg
                      viewBox="0 0 38 22"
                      className={`w-8 h-5 transition-transform duration-300 ${reelLocked ? 'scale-110' : 'scale-100'}`}
                    >
                      <polygon
                        points="4,20 34,20 19,2"
                        fill={isDivineSpin ? '#fde047' : isImmortalSpin ? '#ffffff' : spinSession.banner.color}
                        stroke="#ffffff"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* ========================================================================
          RANK-SCALED CELEBRATION REVEAL STAGE
         ======================================================================== */}
      {revealResult && (() => {
        const sw = revealResult.sword;
        const r = sw.rarity;
        const meta = RARITY_META[r];
        const localizedSw = getLocalizedSwordAbility(sw, lang);
        const isCommon = r === 'common';
        const isRare = r === 'rare';
        const isEpic = r === 'epic';
        const isLegendary = r === 'legendary';
        const isMythic = r === 'mythic';
        const isImmortal = r === 'immortal';
        const isDivine = r === 'divine';
        const isDemon = r === 'demon';
        const isCelestialUltra = isImmortal || isDivine;
        const isUltra = isDivine || isDemon;
        const isSupreme = isLegendary || isMythic || isImmortal || isUltra;
        const isEquipped = equippedSwordId === sw.id;

        return (
          <div className="fixed inset-0 z-50 bg-slate-950/93 backdrop-blur-lg flex items-center justify-center p-4 overflow-hidden">
            {/* Full-Screen Rank Backdrop Wash */}
            {!isCommon && (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0"
                style={{
                  opacity: isUltra ? 0.94 : isImmortal ? 0.86 : isMythic ? 0.68 : isLegendary ? 0.56 : isEpic ? 0.42 : 0.28,
                  background: isDemon
                    ? 'radial-gradient(circle at center, rgba(2,1,6,0.98) 0%, rgba(127,29,29,0.48) 38%, rgba(88,28,135,0.38) 68%, transparent 88%)'
                    : isDivine
                    ? 'radial-gradient(circle at center, rgba(255,255,255,0.56) 0%, rgba(253,224,71,0.45) 32%, rgba(56,189,248,0.38) 58%, transparent 82%)'
                    : isImmortal
                    ? 'radial-gradient(circle at center, rgba(255,255,255,0.5) 0%, rgba(253,224,71,0.4) 32%, rgba(165,243,252,0.2) 58%, transparent 80%)'
                    : `radial-gradient(circle at center, ${meta.glowRgba} 0%, transparent 72%)`,
                }}
              />
            )}

            {/* Diagonal Meteor Streaks on Reveal for Immortal / Divine / Demon */}
            {meteorStreaks.map((mt) => (
              <span
                key={`rm-${mt.id}`}
                aria-hidden="true"
                className="pointer-events-none fixed w-[2.5px] rounded-full animate-gacha-meteor"
                style={
                  {
                    left: `${mt.leftPct}%`,
                    top: `${mt.topPct}%`,
                    height: `${mt.len}px`,
                    background: `linear-gradient(180deg, transparent, ${mt.color})`,
                    boxShadow: `0 0 12px ${mt.color}`,
                    '--mdur': mt.mdur,
                    '--mdelay': mt.mdelay,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* Full-Screen Celestial Aurora Supernova & Solar Flame Veil (replaces rotating white-blue-yellow conic rays!) */}
            {(isEpic || isSupreme) && !isDemon && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 overflow-hidden flex items-center justify-center">
                <div
                  className="absolute -inset-y-24 -left-1/2 w-[200%] animate-gacha-aurora"
                  style={{
                    opacity: isUltra ? 0.85 : isImmortal ? 0.78 : isMythic ? 0.56 : 0.4,
                    background: isCelestialUltra
                      ? 'linear-gradient(115deg, transparent 14%, rgba(56,189,248,0.36) 32%, rgba(253,224,71,0.42) 48%, rgba(52,211,153,0.3) 62%, rgba(192,132,252,0.34) 76%, transparent 92%)'
                      : `linear-gradient(115deg, transparent 22%, ${sw.glowColor}44 48%, ${meta.color}36 64%, transparent 86%)`,
                  }}
                />
                {isCelestialUltra && (
                  <>
                    <div
                      className="absolute inset-x-0 bottom-0 h-64 animate-gacha-flame-plume"
                      style={{
                        background:
                          'linear-gradient(0deg, rgba(251,191,36,0.36) 0%, rgba(56,189,248,0.22) 46%, rgba(192,132,252,0.16) 76%, transparent 100%)',
                      }}
                    />
                    <div className="absolute w-[620px] h-[620px] rotate-45 border-2 border-amber-200/40 animate-gacha-octagram" />
                    <div className="absolute w-[540px] h-[540px] border-2 border-sky-300/40 animate-rune-ring-reverse" />
                  </>
                )}
              </div>
            )}

            {/* Demon Reveal Obsidian Singularity & Slash Scars (ZERO Light Rays, ZERO Circles, ZERO White!) */}
            {isDemon && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex items-center justify-center">
                <div
                  className="w-[680px] h-[680px] blur-2xl animate-demon-smoke"
                  style={{
                    background:
                      'radial-gradient(circle, #020106 0%, #09020e 36%, rgba(190,18,60,0.52) 58%, rgba(88,28,135,0.34) 76%, transparent 88%)',
                  }}
                />
                <div className="absolute w-[440px] h-[440px] rotate-45 border-2 border-rose-600/75 animate-demon-rift" />
                <div className="absolute w-[560px] h-[560px] rotate-45 border border-purple-500/55 animate-demon-rift" style={{ animationDelay: '220ms' }} />
                <div className="absolute top-1/2 left-1/2 w-[640px] h-3.5 bg-gradient-to-r from-transparent via-rose-500 to-transparent animate-demon-slash-cleave" />
                <div className="absolute top-1/2 left-1/2 w-[640px] h-2.5 bg-gradient-to-r from-transparent via-purple-500 to-transparent animate-demon-slash-cleave-alt" />
              </div>
            )}

            {/* Vertical Light Pillars (NEVER Demon!) */}
            {isSupreme && !isDemon && (
              <div aria-hidden="true" className="pointer-events-none fixed inset-0 flex items-center justify-center">
                <div
                  className="h-full w-48 sm:w-68 blur-xl animate-gacha-pillar"
                  style={{
                    background: isCelestialUltra
                      ? 'linear-gradient(180deg, rgba(255,255,255,0.78) 0%, rgba(253,224,71,0.65) 50%, rgba(56,189,248,0.68) 100%)'
                      : `linear-gradient(180deg, transparent 0%, ${meta.glowRgba} 50%, transparent 100%)`,
                  }}
                />
                {(isImmortal || isUltra) && (
                  <>
                    <div
                      className="absolute left-[18%] h-full w-24 blur-xl animate-gacha-pillar opacity-80"
                      style={{
                        background: 'linear-gradient(180deg, transparent 0%, rgba(253,224,71,0.6) 50%, transparent 100%)',
                        animationDelay: '100ms',
                      }}
                    />
                    <div
                      className="absolute right-[18%] h-full w-24 blur-xl animate-gacha-pillar opacity-80"
                      style={{
                        background: 'linear-gradient(180deg, transparent 0%, rgba(56,189,248,0.6) 50%, transparent 100%)',
                        animationDelay: '160ms',
                      }}
                    />
                  </>
                )}
              </div>
            )}

            {/* Initial Screen Flash Burst (NEVER Demon!) */}
            {(isRare || isEpic || isSupreme) && !isDemon && (
              <div
                aria-hidden="true"
                className="pointer-events-none fixed inset-0 animate-gacha-flash"
                style={{
                  background: isCelestialUltra
                    ? 'radial-gradient(circle, rgba(255,255,255,0.98) 0%, rgba(254,240,138,0.85) 38%, rgba(56,189,248,0.42) 75%, transparent 100%)'
                    : `radial-gradient(circle, ${sw.glowColor}88 0%, ${meta.glowRgba} 45%, transparent 80%)`,
                }}
              />
            )}

            {/* Continuous Rising Ambient Stardust / Embers */}
            {ambientStardust.map((m) => (
              <span
                key={m.id}
                aria-hidden="true"
                className="pointer-events-none fixed rounded-full animate-gacha-stardust"
                style={
                  {
                    left: `${m.leftPct}%`,
                    bottom: `${m.bottomPct}%`,
                    width: `${m.size}px`,
                    height: `${m.size}px`,
                    backgroundColor: m.color,
                    boxShadow: `0 0 12px ${m.color}`,
                    '--sx': m.sx,
                    '--sdur': m.sdur,
                    '--sdelay': m.sdelay,
                  } as React.CSSProperties
                }
              />
            ))}

            {/* Steady Stage Container (ZERO shake!) */}
            <div className="relative flex items-center justify-center max-w-md w-full">
              {/* Reveal Shockwaves: Demon uses jagged diamond shatters; others use radiant shockwaves */}
              {isDemon ? (
                <>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 w-56 h-56 border-4 border-rose-500 animate-gacha-diamond-shatter"
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 w-72 h-72 border-2 border-purple-500 animate-gacha-diamond-shatter"
                    style={{ animationDelay: '120ms' }}
                  />
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 left-1/2 w-88 h-88 border-2 border-orange-500 animate-gacha-diamond-shatter"
                    style={{ animationDelay: '220ms' }}
                  />
                </>
              ) : (
                <>
                  {!isCommon && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-72 h-72 rounded-full border-4 animate-gacha-shockwave"
                      style={{ borderColor: isCelestialUltra ? '#ffffff' : sw.glowColor }}
                    />
                  )}
                  {(isRare || isEpic || isSupreme) && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-60 h-60 rounded-full border-2 animate-gacha-shockwave"
                      style={{
                        borderColor: isCelestialUltra ? '#fde047' : meta.color,
                        animationDelay: '110ms',
                      }}
                    />
                  )}
                  {(isLegendary || isMythic || isImmortal || isDivine) && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute w-80 h-80 rounded-full border-2 animate-gacha-shockwave"
                      style={{
                        borderColor: isDivine ? '#38bdf8' : isImmortal ? '#a5f3fc' : '#ffffff',
                        animationDelay: '220ms',
                      }}
                    />
                  )}
                </>
              )}

              {burstParticles.map((p) => (
                <span
                  key={p.id}
                  aria-hidden="true"
                  className={`pointer-events-none absolute animate-gacha-particle ${
                    p.isDiamond ? 'rotate-45 rounded-[2px]' : 'rounded-full'
                  }`}
                  style={
                    {
                      width: `${p.size}px`,
                      height: `${p.size}px`,
                      backgroundColor: p.color,
                      boxShadow: `0 0 ${isImmortal || isUltra ? 20 : 12}px ${p.color}`,
                      '--px': p.px,
                      '--py': p.py,
                      '--pdur': p.dur,
                    } as React.CSSProperties
                  }
                />
              ))}

              {/* Floating Seraphic Temple Crown / Horned Demon Skull-Gate Crown above Showcase Card (ZERO CROSSES) */}
              {(isImmortal || isDivine) && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center"
                >
                  <svg
                    viewBox="0 0 180 74"
                    className="w-48 h-18 overflow-visible drop-shadow-[0_0_24px_rgba(255,255,255,0.98)]"
                  >
                    <path d="M68 48 L6 12 L28 36 L10 47 L38 56 L68 53 Z" fill="#ffffff" stroke="#fde047" strokeWidth="1.5" />
                    <path d="M112 48 L174 12 L152 36 L170 47 L142 56 L112 53 Z" fill="#ffffff" stroke="#fde047" strokeWidth="1.5" />
                    <path d="M70 36 L26 6 L46 28 L68 40 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
                    <path d="M110 36 L154 6 L134 28 L112 40 Z" fill="#fde047" stroke="#ffffff" strokeWidth="1.2" />
                    <path d="M56 26 L73 36 L90 4 L107 36 L124 26 L114 58 H66 Z" fill="#fef08a" stroke="#ffffff" strokeWidth="1.8" />
                    <polygon points="90,18 100,38 90,56 80,38" fill={isDivine ? '#38bdf8' : '#ffffff'} stroke="#38bdf8" strokeWidth="1.4" />
                  </svg>
                </div>
              )}
              {isDemon && (
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-12 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center"
                >
                  <svg
                    viewBox="0 0 180 74"
                    className="w-48 h-18 overflow-visible drop-shadow-[0_0_28px_rgba(244,63,94,1)]"
                  >
                    <path d="M68 46 C38 40 16 20 8 2 C28 14 44 22 70 30 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="2" />
                    <path d="M112 46 C142 40 164 20 172 2 C152 14 136 22 110 30 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="2" />
                    <polygon points="62,24 118,24 112,58 68,58" fill="#07020c" stroke="#fb7185" strokeWidth="1.8" />
                    <polygon points="71,36 84,41 78,46 69,41" fill="#fde047" />
                    <polygon points="109,36 96,41 102,46 111,41" fill="#fde047" />
                    <polygon points="76,58 80,68 84,58" fill="#fb7185" />
                    <polygon points="87,58 90,65 93,58" fill="#f97316" />
                    <polygon points="96,58 100,68 104,58" fill="#fb7185" />
                    <polygon points="90,16 97,29 90,41 83,29" fill="#e11d48" stroke="#fb923c" strokeWidth="1.3" />
                  </svg>
                </div>
              )}

              {/* Celebratory Reveal Showcase Card */}
              <div
                className={`relative overflow-hidden rounded-2xl border-2 ${meta.borderClass} bg-gradient-to-b ${meta.badgeBg} w-full p-6 text-center space-y-4 ${
                  isCommon ? 'animate-modal-reveal' : 'animate-gacha-reveal'
                }`}
                style={{
                  boxShadow: isCommon
                    ? '0 20px 50px rgba(0,0,0,0.75)'
                    : isDemon
                    ? '0 0 120px rgba(244,63,94,0.88), 0 0 48px rgba(168,85,247,0.72)'
                    : isDivine
                    ? '0 0 120px rgba(56,189,248,0.86), 0 0 48px rgba(253,224,71,0.72)'
                    : isImmortal
                    ? '0 0 110px rgba(253,224,71,0.82), 0 0 42px rgba(255,255,255,0.68)'
                    : `0 0 ${isMythic ? 85 : isLegendary ? 70 : isEpic ? 52 : 34}px ${meta.glowRgba}`,
                }}
              >
                {(isEpic || isSupreme) && !isDemon && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div
                      className="absolute -inset-y-16 -left-1/2 w-[200%] animate-gacha-aurora"
                      style={{
                        opacity: isUltra || isImmortal ? 0.78 : 0.5,
                        background: isCelestialUltra
                          ? 'linear-gradient(115deg, transparent 16%, rgba(56,189,248,0.34) 36%, rgba(253,224,71,0.38) 50%, rgba(192,132,252,0.28) 66%, transparent 86%)'
                          : `linear-gradient(115deg, transparent 22%, ${sw.glowColor}40 48%, ${meta.color}30 64%, transparent 84%)`,
                      }}
                    />
                    {isCelestialUltra && (
                      <div
                        className="absolute inset-x-0 bottom-0 h-36 animate-gacha-flame-plume"
                        style={{
                          background:
                            'linear-gradient(0deg, rgba(251,191,36,0.34) 0%, rgba(56,189,248,0.2) 52%, transparent 100%)',
                        }}
                      />
                    )}
                  </div>
                )}
                {isDemon && (
                  <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
                    <div
                      className="absolute inset-0 animate-demon-smoke"
                      style={{
                        background:
                          'radial-gradient(circle at center, rgba(2,1,6,0.92) 0%, rgba(127,29,29,0.34) 54%, transparent 82%)',
                      }}
                    />
                    <div
                      className="absolute inset-x-0 bottom-0 h-40 animate-gacha-flame-plume"
                      style={{
                        background:
                          `linear-gradient(0deg, ${sw.glowColor}44 0%, rgba(249,115,22,0.22) 50%, rgba(168,85,247,0.16) 78%, transparent 100%)`,
                      }}
                    />
                  </div>
                )}

                <div className="relative space-y-1">
                  <div className="flex items-center justify-center gap-2 text-[11px] font-extrabold tracking-widest uppercase">
                    {!isCommon && <Crown className="w-3.5 h-3.5" style={{ color: isDemon ? '#fda4af' : isDivine ? '#bae6fd' : isImmortal ? '#fef08a' : meta.color }} />}
                    <span style={{ color: isDemon ? '#fda4af' : isDivine ? '#bae6fd' : isImmortal ? '#fef9c3' : meta.color }}>
                      {isDemon
                        ? 'SUPREME DEMON RELIC'
                        : isDivine
                        ? 'RADIANT DIVINE RELIC'
                        : isImmortal
                        ? 'CELESTIAL IMMORTAL RELIC'
                        : `${meta.label} SWORD`}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className={revealResult.isNew ? 'text-emerald-300' : 'text-amber-200'}>
                      {revealResult.isNew ? ui.newBlade : ui.ownedBlade}
                    </span>
                  </div>
                  <h3
                    className={`font-display text-2xl sm:text-3xl font-extrabold pt-0.5 ${
                      isDemon
                        ? 'text-rose-100 drop-shadow-[0_0_18px_rgba(244,63,94,0.95)]'
                        : isDivine
                        ? 'text-white drop-shadow-[0_0_18px_rgba(56,189,248,0.95)]'
                        : isImmortal
                        ? 'text-white drop-shadow-[0_0_16px_rgba(253,224,71,0.95)]'
                        : 'text-white drop-shadow'
                    }`}
                  >
                    {sw.name}
                  </h3>
                  <p className="text-xs text-slate-200">{sw.title}</p>
                </div>

                <div className="relative flex flex-col items-center justify-center py-2">
                  {!isCommon && (
                    <div
                      aria-hidden="true"
                      className={`absolute w-40 h-40 blur-xl ${isDemon ? 'animate-demon-smoke' : 'rounded-full animate-crest-pulse'}`}
                      style={{
                        opacity: isUltra || isImmortal ? 0.95 : isMythic || isLegendary ? 0.8 : 0.55,
                        background: isDemon
                          ? 'radial-gradient(circle, rgba(6,2,12,0.94), rgba(190,18,60,0.75), rgba(107,33,168,0.52), transparent 76%)'
                          : isCelestialUltra
                          ? 'radial-gradient(circle, rgba(255,255,255,0.9), rgba(253,224,71,0.7), rgba(56,189,248,0.5), transparent 72%)'
                          : meta.glowRgba,
                      }}
                    />
                  )}
                  {isDemon ? (
                    <>
                      <div aria-hidden="true" className="absolute w-36 h-36 rotate-45 border-2 border-rose-500/80 animate-demon-rift" />
                      <div aria-hidden="true" className="absolute w-44 h-44 rotate-45 border border-purple-500/70 animate-demon-rift" style={{ animationDelay: '220ms' }} />
                    </>
                  ) : (
                    <>
                      {(isRare || isEpic || isSupreme) && (
                        <div
                          aria-hidden="true"
                          className={`absolute w-36 h-36 ${
                            isCelestialUltra ? 'rotate-45 border-2 animate-gacha-octagram' : 'rounded-full border-2 border-dashed animate-rune-ring-spin'
                          }`}
                          style={{
                            opacity: isUltra || isImmortal ? 0.95 : 0.6,
                            borderColor: isCelestialUltra ? '#fde047' : meta.color,
                          }}
                        />
                      )}
                      {(isLegendary || isMythic || isImmortal || isDivine) && (
                        <div
                          aria-hidden="true"
                          className={`absolute w-44 h-44 ${
                            isCelestialUltra ? 'rotate-45 border animate-gacha-octagram' : 'rounded-full border animate-rune-ring-reverse'
                          }`}
                          style={{
                            opacity: isDivine || isImmortal ? 0.85 : 0.5,
                            borderColor: isCelestialUltra ? '#38bdf8' : sw.glowColor,
                          }}
                        />
                      )}
                      {(isImmortal || isDivine) && (
                        <div
                          aria-hidden="true"
                          className="absolute w-52 h-52 rotate-45 border border-emerald-300/60 animate-rune-ring-reverse"
                        />
                      )}
                    </>
                  )}
                  <SwordArt
                    sword={sw}
                    size={isCommon ? 114 : isUltra || isImmortal ? 140 : 134}
                    animate
                    steady
                    interactive
                  />
                  {(isDemon || isDivine) && (
                    <SwordPedestalBase
                      variant={isDemon ? 'demon' : 'divine'}
                      scale="lg"
                    />
                  )}
                </div>

                <div className="relative rounded-xl bg-slate-950/88 border border-white/15 p-3.5 space-y-2 text-xs">
                  <div className="grid grid-cols-3 gap-2 text-center">
                    <div>
                      <div className="text-slate-400 text-[10px]">{ui.dmg}</div>
                      <div className="font-bold text-amber-300 tabular-nums">+{sw.damageBonus}</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">{ui.hpHit}</div>
                      <div className="font-bold text-emerald-300 tabular-nums">+{sw.healOnHit} HP</div>
                    </div>
                    <div>
                      <div className="text-slate-400 text-[10px]">{ui.crit}</div>
                      <div className="font-bold text-cyan-300 tabular-nums">
                        {Math.round(sw.critChance * 100)}%
                      </div>
                    </div>
                  </div>
                  <div className="pt-2 border-t border-slate-800 text-[11px] text-slate-200 leading-relaxed">
                    {sw.abilityKind === 'none' ? (
                      <span className="text-slate-400">{ui.abilityNonePrefix} ({localizedSw.desc})</span>
                    ) : (
                      <>
                        <strong style={{ color: isDemon ? '#fda4af' : isDivine ? '#bae6fd' : isImmortal ? '#fef08a' : sw.glowColor }}>{localizedSw.name}:</strong> {localizedSw.desc}
                      </>
                    )}
                  </div>
                </div>

                <div className="relative flex items-center justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      onEquipSword(sw.id);
                      setRevealResult(null);
                    }}
                    className={`aaa-btn-forged inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl font-extrabold text-xs cursor-pointer whitespace-nowrap ${
                      isDemon
                        ? 'bg-gradient-to-r from-rose-500 via-fuchsia-500 to-purple-600 hover:brightness-110 text-rose-100 shadow-[0_6px_28px_rgba(244,63,94,0.65)]'
                        : isDivine
                        ? 'bg-gradient-to-r from-amber-300 via-white to-sky-400 hover:brightness-105 text-slate-950 shadow-[0_6px_28px_rgba(56,189,248,0.65)]'
                        : isImmortal
                        ? 'bg-gradient-to-r from-white via-yellow-200 to-amber-300 hover:brightness-105 text-slate-950 shadow-[0_6px_28px_rgba(254,240,138,0.65)]'
                        : 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 shadow-[0_6px_22px_rgba(251,191,36,0.4)]'
                    }`}
                  >
                    <Sword className="w-3.5 h-3.5" />
                    <span>{isEquipped ? ui.equipped : ui.equip}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      setRevealResult(null);
                    }}
                    className="aaa-btn-forged px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-600 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                  >
                    {ui.cont}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
