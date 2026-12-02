import { getSwordById, type SwordRarity } from './swords';

export type PlayerRankId =
  | 'starter'
  | 'novice'
  | 'common'
  | 'advanced'
  | 'hero'
  | 'legendary'
  | 'divine'
  | 'demon'
  | 'owner';

export interface RankRequirementCheck {
  id: string;
  labelUz: string;
  labelEn: string;
  labelRu: string;
  labelTr: string;
  current: number | boolean;
  target: number | boolean;
  met: boolean;
}

export interface PlayerRankDef {
  id: PlayerRankId;
  order: number;
  name: string;
  minScore: number;
  maxScorePreview: number;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  badgeBg: string;
  borderClass: string;
  descUz: string;
  descEn: string;
  descRu: string;
  descTr: string;
  perksUz: string[];
  perksEn: string[];
  perksRu: string[];
  perksTr: string[];
}

export interface PlayerRankEvalInput {
  lifetimeDiamonds: number;
  currentDiamonds: number;
  ownedSwords: string[];
  levelsCleared: number[];
  relicsFound: number[];
  defeatedBosses: string[];
  slainEnemies: string[];
  unlockedAchievements: string[];
  sanctuaryTotalLevel: number;
  decorationsCount: number;
  highScore: number;
  bestComboStreak: number;
  phase2Unlocked: boolean;
  isOwner: boolean;
  grantedOwnerRank?: boolean;
}

export const RANK_ORDER: PlayerRankId[] = [
  'starter',
  'novice',
  'common',
  'advanced',
  'hero',
  'legendary',
  'divine',
  'demon',
  'owner',
];

export const EARNABLE_RANK_ORDER: PlayerRankId[] = [
  'starter',
  'novice',
  'common',
  'advanced',
  'hero',
  'legendary',
  'divine',
  'demon',
];

export const PLAYER_RANKS: Record<PlayerRankId, PlayerRankDef> = {
  starter: {
    id: 'starter',
    order: 0,
    name: 'Starter',
    minScore: 0,
    maxScorePreview: 250,
    primaryColor: '#cbd5e1',
    secondaryColor: '#64748b',
    glowColor: '#94a3b8',
    badgeBg: 'from-slate-800/95 via-slate-900/95 to-slate-950/95',
    borderClass: 'border-slate-400/55',
    descUz: 'Aether yo‘liga ilk qadam qo‘ygan yangi jangchi.',
    descEn: 'An initiate knight taking the very first step into Aether.',
    descRu: 'Начинающий рыцарь, делающий первый шаг в мире Эфира.',
    descTr: 'Aether yoluna ilk adımını atan yeni savaşçı.',
    perksUz: ['Shaxsiy Baza (Sanctuary) ochildi', 'Asosiy Yutuqlar tizimi faol', 'Global Reyting ro‘yxatiga kirish'],
    perksEn: ['Player Sanctuary base unlocked', 'Achievement Codex active', 'Global Ranking eligibility'],
    perksRu: ['Доступна личная база Святилище', 'Активен кодекс достижений', 'Участие в Глобальном рейтинге'],
    perksTr: ['Kişisel Sığınak üssü açık', 'Başarım Sistemi aktif', 'Küresel Sıralama katılımı'],
  },
  novice: {
    id: 'novice',
    order: 1,
    name: 'Novice',
    minScore: 250,
    maxScorePreview: 600,
    primaryColor: '#4ade80',
    secondaryColor: '#15803d',
    glowColor: '#22c55e',
    badgeBg: 'from-emerald-950/95 via-slate-900/95 to-emerald-950/90',
    borderClass: 'border-emerald-400/65',
    descUz: 'Birinchi iblislar va qadimiy sinovlardan o‘tgan jangchi.',
    descEn: 'A proven fighter who survived the opening demon realms.',
    descRu: 'Проверенный боец, прошедший первые испытания демонов.',
    descTr: 'İlk iblis sınavlarını başarıyla aşan savaşçı.',
    perksUz: ['Maxsus Novice nishoni', 'Sanctuary xonalari +2% bonus', 'Yutuqlardan qo‘shimcha sharaf bali'],
    perksEn: ['Distinct Novice Crest', 'Sanctuary rooms +2% bonus', 'Extra honor points from feats'],
    perksRu: ['Особый знак Новичка', 'Бонус комнат Святилища +2%', 'Доп. очки чести за подвиги'],
    perksTr: ['Özel Novice nişanı', 'Sığınak odaları +%2 bonus', 'Başarımlardan ek onur puanı'],
  },
  common: {
    id: 'common',
    order: 2,
    name: 'Common',
    minScore: 600,
    maxScorePreview: 1200,
    primaryColor: '#60a5fa',
    secondaryColor: '#1d4ed8',
    glowColor: '#3b82f6',
    badgeBg: 'from-blue-950/95 via-slate-900/95 to-indigo-950/95',
    borderClass: 'border-blue-400/70',
    descUz: 'Safiir nuri bilan toblangan muntazam Aether himoyachisi.',
    descEn: 'A tempered defender hardened by sapphire trials and blades.',
    descRu: 'Закалённый защитник Эфира, владеющий редкими клинками.',
    descTr: 'Safir ışığıyla bilenmiş düzenli Aether savunucusu.',
    perksUz: ['Safiir Yulduz gerbi', 'Global reytingda yorqin ko‘k ajratish', 'Kuchaytirilgan zirh mosligi'],
    perksEn: ['Sapphire Star crest', 'Highlighted Azure leaderboard plate', 'Enhanced armor resonance'],
    perksRu: ['Сапфировый герб Звезды', 'Лазурная рамка в рейтинге', 'Усиленный резонанс брони'],
    perksTr: ['Safir Yıldız arması', 'Sıralamada mavi parıltı', 'Gelişmiş zırh uyumu'],
  },
  advanced: {
    id: 'advanced',
    order: 3,
    name: 'Advanced',
    minScore: 1200,
    maxScorePreview: 2600,
    primaryColor: '#c084fc',
    secondaryColor: '#6b21a8',
    glowColor: '#a855f7',
    badgeBg: 'from-purple-950/95 via-[#180a2e]/95 to-indigo-950/95',
    borderClass: 'border-purple-400/80',
    descUz: '1,200+ jami olmos jamg‘argan elita ritsar (sarflansa ham ball saqlanadi)!',
    descEn: 'An elite knight who reached 1,200+ total diamonds earned!',
    descRu: 'Элитный рыцарь, собравший 1 200+ алмазов за всё время!',
    descTr: 'Toplam 1.200+ elmasa ulaşan elit şövalye!',
    perksUz: ['Qirollik Binafsha gerbi', 'Sanctuary +5% jangovar quvvat', 'Mythic qilich ustasi unvoni'],
    perksEn: ['Royal Purple triple-spire crest', '+5% Sanctuary combat resonance', 'Mythic Bladebearer title'],
    perksRu: ['Королевский пурпурный герб', '+5% боевой силы Святилища', 'Титул Владельца Мифика'],
    perksTr: ['Kraliyet Moru arma', '+%5 Sığınak savaş gücü', 'Mythic Kılıç Ustası unvanı'],
  },
  hero: {
    id: 'hero',
    order: 4,
    name: 'Hero',
    minScore: 2600,
    maxScorePreview: 4500,
    primaryColor: '#f472b6',
    secondaryColor: '#be185d',
    glowColor: '#ec4899',
    badgeBg: 'from-pink-950/95 via-[#240a24]/95 to-purple-950/95',
    borderClass: 'border-pink-400/80',
    descUz: 'Siz endi haqiqiy qahramon jangchiga aylandingiz!',
    descEn: 'You have ascended into a true Hero of the Realm!',
    descRu: 'Вы стали истинным Героем Эфира, сокрушающим боссов!',
    descTr: 'Artık gerçek bir kahraman savaşçıya dönüştünüz!',
    perksUz: ['Qanotli Hero gerbi', 'Boss sovrinlaridan qo‘shimcha ball', 'Noyob pushti aura va unvon'],
    perksEn: ['Winged Crimson-Rose crest', 'Bonus score from Boss Trophies', 'Radiant Heroic aura & title'],
    perksRu: ['Крылатый герб Героя', 'Бонус очков за трофеи боссов', 'Особая аура и титул'],
    perksTr: ['Kanatlı Kahraman arması', 'Boss ganimetlerinden ek puan', 'Nadir kahraman aurası'],
  },
  legendary: {
    id: 'legendary',
    order: 5,
    name: 'Legendary',
    minScore: 4500,
    maxScorePreview: 7200,
    primaryColor: '#fbbf24',
    secondaryColor: '#b45309',
    glowColor: '#f59e0b',
    badgeBg: 'from-amber-950/95 via-[#271808]/95 to-yellow-950/95',
    borderClass: 'border-amber-400/85',
    descUz: 'Afsonalar kitobiga nomi muhrlangan oltin toj sohibi.',
    descEn: 'A golden-crowned legend whose exploits echo across every realm.',
    descRu: 'Обладатель золотой короны, чьи подвиги вписаны в легенды.',
    descTr: 'Adı efsanelere kazınmış altın taçlı savaşçı.',
    perksUz: ['Oltin Qanotli Toj gerbi', 'Global Top-10 uchun oltin bezak', 'Legendary yutuqlar qudrati'],
    perksEn: ['Golden Winged Crown crest', 'Gilded Leaderboard showcase frame', 'Legendary Sanctuary surge'],
    perksRu: ['Золотой крылатый венец', 'Золотое оформление в Топ-10', 'Усиление легендарных достижений'],
    perksTr: ['Altın Kanatlı Taç arması', 'Küresel Top-10 altın çerçeve', 'Efsanevi Sığınak gücü'],
  },
  divine: {
    id: 'divine',
    order: 6,
    name: 'Divine',
    minScore: 7200,
    maxScorePreview: 10500,
    primaryColor: '#fef08a',
    secondaryColor: '#f59e0b',
    glowColor: '#fde047',
    badgeBg: 'from-amber-950/90 via-[#1f1b38]/95 to-slate-950/95',
    borderClass: 'border-yellow-200/85',
    descUz: 'Samoviy farishta nuri va ilohiy qudratga erishgan avliyo ritsar.',
    descEn: 'Ascended celestial champion crowned with angelic light.',
    descRu: 'Небесный чемпион, увенчанный божественным сиянием и ореолом.',
    descTr: 'Göksel ışık ve ilahi güçle taçlandırılmış şampiyon.',
    perksUz: ['Ilohiy Haloli Qanot gerbi', 'Sanctuary barcha xonalari +12% effekt', 'Ilohiy unvon va zarhal ko‘rinish'],
    perksEn: ['Haloed Angelic Wing crest', '+12% all Sanctuary passive power', 'Radiant Divine banner in Rank'],
    perksRu: ['Ангельский крылатый нимб', '+12% к силе всех комнат базы', 'Божественный баннер в топе'],
    perksTr: ['Hale Taçlı Melek arması', 'Tüm Sığınak odalarına +%12 güç', 'İlahi sıralama parıltısı'],
  },
  demon: {
    id: 'demon',
    order: 7,
    name: 'Demon',
    minScore: 10500,
    maxScorePreview: 20000,
    primaryColor: '#f87171',
    secondaryColor: '#991b1b',
    glowColor: '#ef4444',
    badgeBg: 'from-rose-950/95 via-[#1c050c]/95 to-black/95',
    borderClass: 'border-rose-500/90',
    descUz: '10,500+ jami olmos to‘plab Jahannamni bo‘ysundirgan eng oliy jangchi!',
    descEn: 'Overlord of 10,500+ total diamonds earned who tamed the Abyssal Hell.',
    descRu: 'Высший ранг игроков (10 500+ алмазов за всё время), покоривший Бездну Ада.',
    descTr: 'Toplam 10.500+ elmas kazanarak Cehenneme hükmeden en yüce savaşçı!',
    perksUz: ['O‘yinchilar uchun eng yuqori Demon gerbi', '2,000 ◆ bilan HP & MP ni +100 ga oshirish huquqi', '10,500+ jami olmos Qonli Jahannam maqomi'],
    perksEn: ['Highest player-earnable Demon crest', 'Unlock +100 Max HP & MP upgrade for 2,000 ◆', '10,500+ Total Diamonds Abyssal Aura'],
    perksRu: ['Высший доступный игрокам ранг Демона', 'Доступ к усилению +100 HP и MP за 2 000 ◆', 'Элитный статус 10 500+ алмазов'],
    perksTr: ['Oyuncular için en yüksek Demon rütbesi', '2.000 ◆ ile +100 HP & MP artışı açılır', '10.500+ Toplam Elmas Statüsü'],
  },
  owner: {
    id: 'owner',
    order: 8,
    name: 'Owner',
    minScore: 25000,
    maxScorePreview: 50000,
    primaryColor: '#fde047',
    secondaryColor: '#7c3aed',
    glowColor: '#fbbf24',
    badgeBg: 'from-amber-950/95 via-[#220a38]/95 to-slate-950/98',
    borderClass: 'border-amber-300',
    descUz: 'Owner tomonidan maxsus berilmasa, bu rankni olish mutlaqo imkonsiz!',
    descEn: 'Impossible to obtain unless explicitly granted by the Game Owner.',
    descRu: 'Невозможно получить, если Владелец сам не выдаст этот ранг.',
    descTr: 'Oyun Sahibi bizzat vermedikçe elde edilmesi imkansız rütbe!',
    perksUz: ['Faqat Owner beradigan mutlaq unvon', 'Kosmik Toj gerbi va birinchi o‘rin', 'Sanctuary & Reytingda oliy nufuz'],
    perksEn: ['Exclusive Owner-granted Sovereign Rank', 'Cosmic Crown Crest & #1 Showcase', 'Supreme Sanctuary Mastery'],
    perksRu: ['Ранг, выдаваемый только Владельцем', 'Космический венец и первое место', 'Высший престиж Святилища'],
    perksTr: ['Yalnızca Sahip tarafından verilen rütbe', 'Kozmik Taç Arması ve zirve sırası', 'Üstün Sığınak Prestiji'],
  },
};

const RARITY_ORDER_WEIGHT: Record<SwordRarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 3,
  epic: 4,
  legendary: 5,
  mythic: 6,
  immortal: 7,
  divine: 8,
  demon: 9,
};

export function sanitizeNickname(raw: string, fallback = 'Aether Knight'): string {
  const cleaned = String(raw || '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const base = cleaned || String(fallback || 'Aether Knight').replace(/[\r\n\t<>]/g, ' ').trim() || 'Aether Knight';
  return base.slice(0, 20);
}

/**
 * Produces a canonical, case-insensitive, bijective Firestore document ID (`nk_<base64url>`)
 * matching `^[a-zA-Z0-9_-]+$` and max length <= 128 for globally unique nickname claims.
 */
export function normalizeNicknameKey(rawNickname: string, fallback = 'Aether Knight'): string {
  const canonical = sanitizeNickname(rawNickname, fallback).toLowerCase();
  let bytes: Uint8Array;
  if (typeof TextEncoder !== 'undefined') {
    bytes = new TextEncoder().encode(canonical);
  } else {
    const utf8 = unescape(encodeURIComponent(canonical));
    bytes = new Uint8Array(utf8.length);
    for (let i = 0; i < utf8.length; i++) {
      bytes[i] = utf8.charCodeAt(i);
    }
  }
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  const b64 =
    typeof btoa === 'function'
      ? btoa(binary)
      : Buffer.from(bytes).toString('base64');
  const b64url = b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  return `nk_${b64url}`;
}

export function buildUniqueFallbackNickname(baseNick: string, suffix: string | number): string {
  const tag = `#${suffix}`;
  const maxBaseLen = Math.max(1, 20 - tag.length - 1);
  const cleanBase = sanitizeNickname(baseNick, 'Knight').slice(0, maxBaseLen).trim() || 'Knight';
  return `${cleanBase} ${tag}`.slice(0, 20);
}

export function getHighestSwordRarity(ownedSwords: string[]): SwordRarity | 'none' {
  let best: SwordRarity | null = null;
  let bestWeight = 0;
  for (const id of ownedSwords) {
    const sw = getSwordById(id);
    if (!sw) continue;
    const w = RARITY_ORDER_WEIGHT[sw.rarity];
    if (w > bestWeight) {
      bestWeight = w;
      best = sw.rarity;
    }
  }
  return best ?? 'none';
}

export function hasSwordRarityAtLeast(ownedSwords: string[], minRarity: SwordRarity): boolean {
  const minW = RARITY_ORDER_WEIGHT[minRarity];
  return ownedSwords.some((id) => {
    const sw = getSwordById(id);
    return sw ? RARITY_ORDER_WEIGHT[sw.rarity] >= minW : false;
  });
}

export function computeRankScore(input: PlayerRankEvalInput): number {
  const effectiveDiamonds = Math.max(
    0,
    Math.floor(Math.max(input.lifetimeDiamonds, input.currentDiamonds))
  );
  if (input.isOwner || input.grantedOwnerRank) {
    // Owner stands at the apex (never behind regular scores, while preserving total earned diamonds)
    return Math.min(99999999, Math.max(50000, effectiveDiamonds));
  }
  return Math.min(99999999, effectiveDiamonds);
}

export function getRankRequirements(rankId: PlayerRankId, input: PlayerRankEvalInput): RankRequirementCheck[] {
  const diamondsTotal = Math.max(
    0,
    Math.floor(Math.max(input.lifetimeDiamonds, input.currentDiamonds))
  );

  const makeDiamondReq = (target: number): RankRequirementCheck => ({
    id: `diamonds_${target}`,
    labelUz: `O‘yinda jami ${target.toLocaleString()}+ olmos (Score) yig‘ish`,
    labelEn: `Earn ${target.toLocaleString()}+ total diamonds (Score)`,
    labelRu: `Собрать всего ${target.toLocaleString()}+ алмазов (Очки)`,
    labelTr: `Toplam ${target.toLocaleString()}+ elmas (Puan) kazan`,
    current: diamondsTotal,
    target,
    met: diamondsTotal >= target,
  });

  switch (rankId) {
    case 'starter':
      return [
        {
          id: 'join',
          labelUz: 'O‘yinga Google hisob bilan kirish (0+ jami olmos)',
          labelEn: 'Enter with Google account (0+ total diamonds)',
          labelRu: 'Войти через аккаунт Google (0+ алмазов)',
          labelTr: 'Google hesabıyla giriş yap (0+ toplam elmas)',
          current: true,
          target: true,
          met: true,
        },
      ];
    case 'novice':
      return [makeDiamondReq(PLAYER_RANKS.novice.minScore)];
    case 'common':
      return [makeDiamondReq(PLAYER_RANKS.common.minScore)];
    case 'advanced':
      return [makeDiamondReq(PLAYER_RANKS.advanced.minScore)];
    case 'hero':
      return [makeDiamondReq(PLAYER_RANKS.hero.minScore)];
    case 'legendary':
      return [makeDiamondReq(PLAYER_RANKS.legendary.minScore)];
    case 'divine':
      return [makeDiamondReq(PLAYER_RANKS.divine.minScore)];
    case 'demon':
      return [makeDiamondReq(PLAYER_RANKS.demon.minScore)];
    case 'owner':
      return [
        {
          id: 'verified_owner',
          labelUz: 'Faqat Owner o‘zi xohlagan o‘yinchiga bersagina ochiladi (Aks holda imkonsiz)',
          labelEn: 'Impossible unless directly granted by the Game Owner',
          labelRu: 'Невозможно получить, если Владелец сам не выдаст этот ранг',
          labelTr: 'Oyun Sahibi tarafından verilmedikçe açılması imkansız',
          current: Boolean(input.isOwner || input.grantedOwnerRank),
          target: true,
          met: Boolean(input.isOwner || input.grantedOwnerRank),
        },
      ];
  }
}

export function isRankMet(rankId: PlayerRankId, input: PlayerRankEvalInput): boolean {
  if (rankId === 'owner') return Boolean(input.isOwner || input.grantedOwnerRank);
  const reqs = getRankRequirements(rankId, input);
  return reqs.every((r) => r.met);
}

/**
 * Total lifetime diamonds earned determines both Score and Rank (spending in Gacha/Sanctuary never reduces Score or Rank).
 * `owner` rank is IMPOSSIBLE to earn unless Creator or explicitly granted by Creator.
 */
export function resolveHighestRank(
  _previousHighestRankId: PlayerRankId | string | undefined,
  input: PlayerRankEvalInput
): PlayerRankId {
  if (input.isOwner || input.grantedOwnerRank) return 'owner';

  let earnedIndex = 0;
  for (let i = EARNABLE_RANK_ORDER.length - 1; i >= 0; i--) {
    if (isRankMet(EARNABLE_RANK_ORDER[i], input)) {
      earnedIndex = i;
      break;
    }
  }

  return EARNABLE_RANK_ORDER[earnedIndex];
}

export function getNextRankId(current: PlayerRankId, hasOwnerRank: boolean): PlayerRankId | null {
  if (hasOwnerRank || current === 'owner') return null;
  const idx = EARNABLE_RANK_ORDER.indexOf(current);
  if (idx < 0 || idx >= EARNABLE_RANK_ORDER.length - 1) return null;
  return EARNABLE_RANK_ORDER[idx + 1];
}
