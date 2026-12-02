import type { SwordRarity } from './swords';
import { getSwordById } from './swords';

export type AchievementDifficulty =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'immortal'
  | 'impossible';

export type AchievementCategory = 'combat' | 'worlds' | 'arsenal' | 'sanctuary' | 'secret';

export interface AchievementReward {
  diamonds: number;
  swordId?: string;
  decorationId?: string;
  titleUz: string;
  titleEn: string;
  titleRu: string;
  titleTr: string;
}

export interface AchievementEvalState {
  lifetimeDiamonds: number;
  currentDiamonds: number;
  ownedSwords: string[];
  levelsCleared: number[];
  relicsFound: number[];
  defeatedBosses: string[];
  slainEnemies: string[];
  phase2Unlocked: boolean;
  sanctuaryTotalLevel: number;
  sanctuaryDecorations: string[];
  bestComboStreak: number;
  highScore: number;
}

export interface AchievementDef {
  id: string;
  difficulty: AchievementDifficulty;
  category: AchievementCategory;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
  descUz: string;
  descEn: string;
  descRu: string;
  descTr: string;
  reward: AchievementReward;
  getProgress: (s: AchievementEvalState) => { current: number; target: number; completed: boolean };
}

export const ACHIEVEMENT_DIFFICULTY_META: Record<
  AchievementDifficulty,
  {
    order: number;
    label: string;
    color: string;
    glow: string;
    badgeBg: string;
    borderClass: string;
  }
> = {
  common: {
    order: 0,
    label: 'COMMON',
    color: '#cbd5e1',
    glow: '#94a3b8',
    badgeBg: 'from-slate-800/95 to-slate-900/95',
    borderClass: 'border-slate-400/50',
  },
  uncommon: {
    order: 1,
    label: 'UNCOMMON',
    color: '#4ade80',
    glow: '#22c55e',
    badgeBg: 'from-emerald-950/90 to-slate-900/95',
    borderClass: 'border-emerald-400/60',
  },
  rare: {
    order: 2,
    label: 'RARE',
    color: '#60a5fa',
    glow: '#3b82f6',
    badgeBg: 'from-blue-950/90 to-slate-900/95',
    borderClass: 'border-blue-400/70',
  },
  epic: {
    order: 3,
    label: 'EPIC',
    color: '#c084fc',
    glow: '#a855f7',
    badgeBg: 'from-purple-950/90 to-slate-900/95',
    borderClass: 'border-purple-400/75',
  },
  legendary: {
    order: 4,
    label: 'LEGENDARY',
    color: '#fbbf24',
    glow: '#f59e0b',
    badgeBg: 'from-amber-950/90 to-slate-900/95',
    borderClass: 'border-amber-400/85',
  },
  mythic: {
    order: 5,
    label: 'MYTHIC',
    color: '#fb7185',
    glow: '#f43f5e',
    badgeBg: 'from-rose-950/90 to-slate-950/95',
    borderClass: 'border-rose-400/85',
  },
  immortal: {
    order: 6,
    label: 'IMMORTAL',
    color: '#22d3ee',
    glow: '#06b6d4',
    badgeBg: 'from-cyan-950/90 via-indigo-950/90 to-slate-950/95',
    borderClass: 'border-cyan-300/90',
  },
  impossible: {
    order: 7,
    label: 'IMPOSSIBLE',
    color: '#ef4444',
    glow: '#dc2626',
    badgeBg: 'from-red-950/95 via-[#180308]/95 to-black/95',
    borderClass: 'border-red-500/95',
  },
};

function countRarityOrHigher(ownedSwords: string[], rarity: SwordRarity): number {
  const rankMap: Record<SwordRarity, number> = {
    common: 0,
    uncommon: 1,
    rare: 2,
    epic: 3,
    legendary: 4,
    mythic: 5,
    immortal: 6,
    divine: 7,
    demon: 8,
  };
  const minR = rankMap[rarity];
  return ownedSwords.filter((id) => {
    const sw = getSwordById(id);
    return sw ? rankMap[sw.rarity] >= minR : false;
  }).length;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  // =========================================================
  // COMMON (7 Achievements: 5 - 10 diamonds max)
  // =========================================================
  {
    id: 'com_first_realm',
    difficulty: 'common',
    category: 'worlds',
    nameUz: 'Ilk Qadam: O‘rmon Darvozasi',
    nameEn: 'First Seal: Forest Gate',
    nameRu: 'Первая Печать: Лесные Врата',
    nameTr: 'İlk Mühür: Orman Kapısı',
    descUz: '1-dunyo (Forest Ruins) bosqichini muvaffaqiyatli yakunlang.',
    descEn: 'Clear World 1: Forest Ruins.',
    descRu: 'Пройдите 1-й мир: Лесные руины.',
    descTr: 'Dünya 1: Forest Ruins’i tamamlayın.',
    reward: {
      diamonds: 5,
      titleUz: 'Yangi Ritsar',
      titleEn: 'Aether Initiate',
      titleRu: 'Посвящённый',
      titleTr: 'Aether Çaylağı',
    },
    getProgress: (s) => ({
      current: s.levelsCleared.includes(0) ? 1 : 0,
      target: 1,
      completed: s.levelsCleared.includes(0),
    }),
  },
  {
    id: 'com_relic_first',
    difficulty: 'common',
    category: 'secret',
    nameUz: 'Yashirin Shisha Yorug‘i',
    nameEn: 'Spark of Forgotten Lore',
    nameRu: 'Искра Забытой Реликвии',
    nameTr: 'Unutulmuş Kalıntı Işığı',
    descUz: 'Istalgan dunyoda yashiringan ilk muqaddas Relikni toping.',
    descEn: 'Discover your very first hidden Relic in any realm.',
    descRu: 'Найдите свою первую скрытую реликвию в любом мире.',
    descTr: 'Herhangi bir dünyada ilk gizli Kalıntıyı bulun.',
    reward: {
      diamonds: 6,
      titleUz: 'Izquvar',
      titleEn: 'Relic Finder',
      titleRu: 'Искатель',
      titleTr: 'Kâşif',
    },
    getProgress: (s) => ({
      current: Math.min(1, s.relicsFound.length),
      target: 1,
      completed: s.relicsFound.length >= 1,
    }),
  },
  {
    id: 'com_blade_collector_3',
    difficulty: 'common',
    category: 'arsenal',
    nameUz: 'Temirchi Shogirdi',
    nameEn: 'Apprentice Bladekeeper',
    nameRu: 'Ученик Оружейника',
    nameTr: 'Silahçı Çırağı',
    descUz: 'Omboringizda kamida 3 ta qilich jamg‘aring.',
    descEn: 'Own at least 3 distinct swords in your armory.',
    descRu: 'Соберите минимум 3 разных меча в арсенале.',
    descTr: 'Cephanelikte en az 3 farklı kılıç toplayın.',
    reward: {
      diamonds: 7,
      titleUz: 'Qilich Yig‘uvchi',
      titleEn: 'Blade Seeker',
      titleRu: 'Искатель Клинков',
      titleTr: 'Kılıç Arayıcısı',
    },
    getProgress: (s) => ({
      current: Math.min(3, s.ownedSwords.length),
      target: 3,
      completed: s.ownedSwords.length >= 3,
    }),
  },
  {
    id: 'com_diamond_200',
    difficulty: 'common',
    category: 'arsenal',
    nameUz: 'Ilk Olmos Xaltasi',
    nameEn: 'First Sapphire Pouch',
    nameRu: 'Первый Кошель Алмазов',
    nameTr: 'İlk Elmas Kesesi',
    descUz: 'Jami 200+ olmos jamg‘aring.',
    descEn: 'Accumulate 200+ lifetime diamonds.',
    descRu: 'Накопите 200+ алмазов за всё время.',
    descTr: 'Toplam 200+ elmas biriktirin.',
    reward: {
      diamonds: 8,
      titleUz: 'Olmos Teruvchi',
      titleEn: 'Shard Gatherer',
      titleRu: 'Собиратель Осколков',
      titleTr: 'Elmas Toplayıcı',
    },
    getProgress: (s) => {
      const val = Math.max(s.lifetimeDiamonds, s.currentDiamonds);
      return { current: Math.min(200, val), target: 200, completed: val >= 200 };
    },
  },
  {
    id: 'com_first_boss',
    difficulty: 'common',
    category: 'combat',
    nameUz: 'Posbon Qotili',
    nameEn: 'Warden Breaker',
    nameRu: 'Победитель Первого Стража',
    nameTr: 'İlk Muhafız Avcısı',
    descUz: 'Ilk dunyo Bossini mag‘lub eting.',
    descEn: 'Defeat your first realm Boss.',
    descRu: 'Победите своего первого босса мира.',
    descTr: 'İlk diyar Boss’unu mağlup edin.',
    reward: {
      diamonds: 9,
      titleUz: 'Ilk G‘olib',
      titleEn: 'First Victor',
      titleRu: 'Первый Победитель',
      titleTr: 'İlk Galip',
    },
    getProgress: (s) => ({
      current: Math.min(1, s.defeatedBosses.length),
      target: 1,
      completed: s.defeatedBosses.length >= 1,
    }),
  },
  {
    id: 'com_sanctuary_awakening',
    difficulty: 'common',
    category: 'sanctuary',
    nameUz: 'Baza Poydevori',
    nameEn: 'Sanctuary Awakening',
    nameRu: 'Пробуждение Святилища',
    nameTr: 'Sığınak Uyanışı',
    descUz: 'Shaxsiy Baza xonalaringiz jami darajasini 3 ga yetkazing.',
    descEn: 'Reach a combined Sanctuary room level of 3.',
    descRu: 'Достигните суммарного уровня комнат Святилища 3.',
    descTr: 'Sığınak toplam oda seviyesini 3’e çıkarın.',
    reward: {
      diamonds: 10,
      titleUz: 'Baza Me’mori',
      titleEn: 'Sanctuary Builder',
      titleRu: 'Зодчий Базы',
      titleTr: 'Sığınak Mimarı',
    },
    getProgress: (s) => ({
      current: Math.min(3, s.sanctuaryTotalLevel),
      target: 3,
      completed: s.sanctuaryTotalLevel >= 3,
    }),
  },
  {
    id: 'com_score_2500',
    difficulty: 'common',
    category: 'combat',
    nameUz: 'Shonli Jangchi',
    nameEn: 'Dawn of Valor',
    nameRu: 'Заря Доблести',
    nameTr: 'Cesaret Şafağı',
    descUz: 'Bitta yurishda 2,500+ ball (High Score) to‘plang.',
    descEn: 'Achieve a High Score of 2,500+.',
    descRu: 'Наберите рекорд 2 500+ очков за забег.',
    descTr: '2.500+ Yüksek Skor elde edin.',
    reward: {
      diamonds: 10,
      titleUz: 'Jasur Jangchi',
      titleEn: 'Valiant Knight',
      titleRu: 'Доблестный Рыцарь',
      titleTr: 'Cesur Şövalye',
    },
    getProgress: (s) => ({
      current: Math.min(2500, s.highScore),
      target: 2500,
      completed: s.highScore >= 2500,
    }),
  },

  // =========================================================
  // UNCOMMON (7 Achievements: 10 - 15 diamonds max)
  // =========================================================
  {
    id: 'unc_combo_10',
    difficulty: 'uncommon',
    category: 'combat',
    nameUz: 'To‘xtovsiz Zarbalar',
    nameEn: 'Unbroken Flurry',
    nameRu: 'Непрерывный Шквал',
    nameTr: 'Kesintisiz Fırtına',
    descUz: 'Bitta jangda 10+ uzluksiz kombo zanjirini bajaring.',
    descEn: 'Reach a 10+ combat streak in battle.',
    descRu: 'Наберите серию комбо 10+ в одном бою.',
    descTr: 'Tek bir savaşta 10+ kombo serisine ulaşın.',
    reward: {
      diamonds: 10,
      swordId: 'forest_blade',
      titleUz: 'Tezkor Qilichboz',
      titleEn: 'Swift Duelist',
      titleRu: 'Быстрый Дуэлянт',
      titleTr: 'Hızlı Düellocu',
    },
    getProgress: (s) => ({
      current: Math.min(10, s.bestComboStreak),
      target: 10,
      completed: s.bestComboStreak >= 10,
    }),
  },
  {
    id: 'unc_worlds_3',
    difficulty: 'uncommon',
    category: 'worlds',
    nameUz: 'Uch Dunyo Sayohati',
    nameEn: 'Trial of Three Realms',
    nameRu: 'Испытание Трёх Миров',
    nameTr: 'Üç Diyar Sınavı',
    descUz: 'Kamida 3 ta dunyoni muvaffaqiyatli yakunlang.',
    descEn: 'Clear at least 3 worlds in Shadow of Aether.',
    descRu: 'Пройдите минимум 3 мира.',
    descTr: 'En az 3 dünyayı tamamlayın.',
    reward: {
      diamonds: 12,
      titleUz: 'Safar Jangchisi',
      titleEn: 'Realm Wanderer',
      titleRu: 'Странник Миров',
      titleTr: 'Diyar Gezgini',
    },
    getProgress: (s) => ({
      current: Math.min(3, s.levelsCleared.length),
      target: 3,
      completed: s.levelsCleared.length >= 3,
    }),
  },
  {
    id: 'unc_boss_slayer_3',
    difficulty: 'uncommon',
    category: 'combat',
    nameUz: 'Birinchi Boss Ovchisi',
    nameEn: 'Bane of Wardens',
    nameRu: 'Гроза Стражей',
    nameTr: 'Muhafız Avcısı',
    descUz: '3 ta noyob dunyo Bossini mag‘lub eting.',
    descEn: 'Defeat 3 unique realm Bosses.',
    descRu: 'Победите 3 уникальных боссов миров.',
    descTr: '3 farklı diyar Boss’unu mağlup edin.',
    reward: {
      diamonds: 12,
      titleUz: 'Boss Ovchisi',
      titleEn: 'Boss Hunter',
      titleRu: 'Охотник на Боссов',
      titleTr: 'Boss Avcısı',
    },
    getProgress: (s) => ({
      current: Math.min(3, s.defeatedBosses.length),
      target: 3,
      completed: s.defeatedBosses.length >= 3,
    }),
  },
  {
    id: 'unc_demons_8',
    difficulty: 'uncommon',
    category: 'combat',
    nameUz: 'Soya Ovchisi',
    nameEn: 'Shadow Stalker',
    nameRu: 'Ловец Теней',
    nameTr: 'Gölge Takipçisi',
    descUz: '8 ta turdagi iblislarni mag‘lub etib bestiariyga qo‘shing.',
    descEn: 'Defeat 8 distinct enemy species.',
    descRu: 'Победите 8 различных видов врагов.',
    descTr: '8 farklı düşman türünü alt edin.',
    reward: {
      diamonds: 13,
      titleUz: 'Soya Ovchisi',
      titleEn: 'Shadow Stalker',
      titleRu: 'Ловец Теней',
      titleTr: 'Gölge Avcısı',
    },
    getProgress: (s) => ({
      current: Math.min(8, s.slainEnemies.length),
      target: 8,
      completed: s.slainEnemies.length >= 8,
    }),
  },
  {
    id: 'unc_relics_3',
    difficulty: 'uncommon',
    category: 'secret',
    nameUz: 'Uch Qadimiy Topilma',
    nameEn: 'Keeper of Three Relics',
    nameRu: 'Хранитель Трёх Реликвий',
    nameTr: 'Üç Kalıntı Koruyucusu',
    descUz: '3 ta yashirin Relikni topib kolleksiyani boyiting.',
    descEn: 'Recover 3 hidden Relics across worlds.',
    descRu: 'Найдите 3 скрытые реликвии в мирах.',
    descTr: 'Dünyalardan 3 gizli Kalıntı toplayın.',
    reward: {
      diamonds: 14,
      titleUz: 'Qadimiychi',
      titleEn: 'Lore Seeker',
      titleRu: 'Искатель Древностей',
      titleTr: 'Kalıntı Kâşifi',
    },
    getProgress: (s) => ({
      current: Math.min(3, s.relicsFound.length),
      target: 3,
      completed: s.relicsFound.length >= 3,
    }),
  },
  {
    id: 'unc_diamond_1000',
    difficulty: 'uncommon',
    category: 'arsenal',
    nameUz: 'Ming Olmos Xazinasi',
    nameEn: 'Hoarder of Shards',
    nameRu: 'Хранитель Тысячи Алмазов',
    nameTr: 'Bin Elmas Hazinesi',
    descUz: 'Umumiy hisobda 1,000+ olmos jamg‘aring.',
    descEn: 'Accumulate 1,000+ lifetime diamonds.',
    descRu: 'Накопите 1 000+ алмазов за всё время.',
    descTr: 'Toplam 1.000+ elmas biriktirin.',
    reward: {
      diamonds: 15,
      titleUz: 'Xazina Egasi',
      titleEn: 'Diamond Seeker',
      titleRu: 'Властелин Кристаллов',
      titleTr: 'Elmas Koleksiyoncusu',
    },
    getProgress: (s) => {
      const val = Math.max(s.lifetimeDiamonds, s.currentDiamonds);
      return {
        current: Math.min(1000, val),
        target: 1000,
        completed: val >= 1000,
      };
    },
  },
  {
    id: 'unc_swords_6',
    difficulty: 'uncommon',
    category: 'arsenal',
    nameUz: 'Zumrad Tig‘lar To‘plami',
    nameEn: 'Armorer’s Rack',
    nameRu: 'Стойка Оружейника',
    nameTr: 'Silahlık Ustası',
    descUz: 'Omboringizda kamida 6 ta qilich jamlang.',
    descEn: 'Collect at least 6 different swords.',
    descRu: 'Соберите минимум 6 различных мечей.',
    descTr: 'En az 6 farklı kılıç toplayın.',
    reward: {
      diamonds: 15,
      swordId: 'emerald_twinblade',
      titleUz: 'Tig‘ Ustasi',
      titleEn: 'Twinblade Apprentice',
      titleRu: 'Мастер Парных Клинков',
      titleTr: 'Çift Kılıç Çırağı',
    },
    getProgress: (s) => ({
      current: Math.min(6, s.ownedSwords.length),
      target: 6,
      completed: s.ownedSwords.length >= 6,
    }),
  },

  // =========================================================
  // RARE (7 Achievements: 20 - 30 diamonds max)
  // =========================================================
  {
    id: 'rar_five_worlds',
    difficulty: 'rare',
    category: 'worlds',
    nameUz: 'Shom Qal’asigacha',
    nameEn: 'Halfway Through Shadow',
    nameRu: 'Сквозь Пять Миров',
    nameTr: 'Gölge Dünyalarının Fatihi',
    descUz: 'Kamida 5 ta asosiy dunyoni muvaffaqiyatli yuting.',
    descEn: 'Clear at least 5 worlds across Aether.',
    descRu: 'Пройдите минимум 5 миров Эфира.',
    descTr: 'En az 5 Aether dünyasını tamamlayın.',
    reward: {
      diamonds: 20,
      swordId: 'frost_fang',
      titleUz: 'Safiir Sayohatchi',
      titleEn: 'Realm Pathfinder',
      titleRu: 'Следопыт Миров',
      titleTr: 'Diyar Kaşifi',
    },
    getProgress: (s) => ({
      current: Math.min(5, s.levelsCleared.length),
      target: 5,
      completed: s.levelsCleared.length >= 5,
    }),
  },
  {
    id: 'rar_combo_18',
    difficulty: 'rare',
    category: 'combat',
    nameUz: 'Safiir Bo‘roni',
    nameEn: 'Sapphire Tempests',
    nameRu: 'Сапфировый Вихрь',
    nameTr: 'Safir Fırtınası',
    descUz: '18+ uzluksiz jangovar kombo seriyasiga chiqing.',
    descEn: 'Achieve an 18+ hit combo streak.',
    descRu: 'Выполните серию из 18+ ударов.',
    descTr: '18+ kesintisiz vuruş kombosu yapın.',
    reward: {
      diamonds: 22,
      titleUz: 'Bo‘ron Qilichbozi',
      titleEn: 'Tempest Striker',
      titleRu: 'Боец Бури',
      titleTr: 'Fırtına Savaşçısı',
    },
    getProgress: (s) => ({
      current: Math.min(18, s.bestComboStreak),
      target: 18,
      completed: s.bestComboStreak >= 18,
    }),
  },
  {
    id: 'rar_swords_10',
    difficulty: 'rare',
    category: 'arsenal',
    nameUz: 'O‘n Tig‘ Soxibi',
    nameEn: 'Bearer of Ten Blades',
    nameRu: 'Владелец Десяти Клинков',
    nameTr: 'On Kılıcın Sahibi',
    descUz: '10+ turli qilichlarni kolleksiyangizga qo‘shing.',
    descEn: 'Collect 10+ distinct swords.',
    descRu: 'Соберите 10+ различных мечей.',
    descTr: '10+ farklı kılıç toplayın.',
    reward: {
      diamonds: 24,
      swordId: 'sapphire_crest',
      titleUz: 'Safiir Qilichdor',
      titleEn: 'Sapphire Arsenal',
      titleRu: 'Сапфировый Арсенал',
      titleTr: 'Safir Silahşor',
    },
    getProgress: (s) => ({
      current: Math.min(10, s.ownedSwords.length),
      target: 10,
      completed: s.ownedSwords.length >= 10,
    }),
  },
  {
    id: 'rar_relic_hunter_7',
    difficulty: 'rare',
    category: 'secret',
    nameUz: 'Qadimiy Yodgorliklar',
    nameEn: 'Relic Archivist',
    nameRu: 'Архивариус Реликвий',
    nameTr: 'Kalıntı Arşivcisi',
    descUz: 'Dunyolar ichida yashiringan 7 ta muqaddas Relikni toping.',
    descEn: 'Discover 7 hidden Relics across the realms.',
    descRu: 'Найдите 7 скрытых реликвий в мирах.',
    descTr: 'Dünyalarda gizlenmiş 7 kadim Kalıntıyı bulun.',
    reward: {
      diamonds: 25,
      decorationId: 'diamond_obelisk',
      titleUz: 'Relik Izquvari',
      titleEn: 'Relic Seeker',
      titleRu: 'Искатель Реликвий',
      titleTr: 'Kalıntı Avcısı',
    },
    getProgress: (s) => ({
      current: Math.min(7, s.relicsFound.length),
      target: 7,
      completed: s.relicsFound.length >= 7,
    }),
  },
  {
    id: 'rar_demons_15',
    difficulty: 'rare',
    category: 'combat',
    nameUz: 'Mahluqlar Tahlilchisi',
    nameEn: 'Tamer of Fifteen Horrors',
    nameRu: 'Укротитель Пятнадцати Тварей',
    nameTr: 'On Beş İblisin Avcısı',
    descUz: '15+ turdagi dushmanlarni mag‘lub eting.',
    descEn: 'Slay 15+ unique monster species.',
    descRu: 'Победите 15+ уникальных видов врагов.',
    descTr: '15+ farklı canavar türünü yok edin.',
    reward: {
      diamonds: 26,
      titleUz: 'Afsun Ovchisi',
      titleEn: 'Beastbane',
      titleRu: 'Охотник на Тварей',
      titleTr: 'Canavar Avcısı',
    },
    getProgress: (s) => ({
      current: Math.min(15, s.slainEnemies.length),
      target: 15,
      completed: s.slainEnemies.length >= 15,
    }),
  },
  {
    id: 'rar_score_10k',
    difficulty: 'rare',
    category: 'combat',
    nameUz: 'O‘n Minglik Zafar',
    nameEn: 'Ten Thousand Glory',
    nameRu: 'Слава Десяти Тысяч',
    nameTr: 'On Bin Şeref',
    descUz: '10,000+ High Score natijasini qayd eting.',
    descEn: 'Reach a High Score of 10,000+.',
    descRu: 'Достигните рекорда 10 000+ очков.',
    descTr: '10.000+ Yüksek Skor elde edin.',
    reward: {
      diamonds: 28,
      titleUz: 'Shon-Sharaf EgasI',
      titleEn: 'Glory Seeker',
      titleRu: 'Герой Славных Битв',
      titleTr: 'Şanlı Savaşçı',
    },
    getProgress: (s) => ({
      current: Math.min(10000, s.highScore),
      target: 10000,
      completed: s.highScore >= 10000,
    }),
  },
  {
    id: 'rar_sanctuary_decorator',
    difficulty: 'rare',
    category: 'sanctuary',
    nameUz: 'Sanctuary Bezakchisi',
    nameEn: 'Grand Sanctuary Artisan',
    nameRu: 'Великий Декоратор',
    nameTr: 'Büyük Sığınak Ustası',
    descUz: 'Shaxsiy Baza uchun 4 ta bezak oching va jami xona darajasini 8+ ga ko‘taring.',
    descEn: 'Unlock 4 Sanctuary ornaments and reach total room level 8+.',
    descRu: 'Откройте 4 украшения базы и достигните суммарного уровня комнат 8+.',
    descTr: '4 Sığınak süsü açın ve toplam oda seviyesini 8+ yapın.',
    reward: {
      diamonds: 30,
      titleUz: 'Bazani Bezovchi',
      titleEn: 'Sanctuary Artisan',
      titleRu: 'Мастер Святилища',
      titleTr: 'Sığınak Ustası',
    },
    getProgress: (s) => {
      const done = s.sanctuaryDecorations.length >= 4 && s.sanctuaryTotalLevel >= 8;
      const sum = Math.min(4, s.sanctuaryDecorations.length) + Math.min(8, s.sanctuaryTotalLevel);
      return { current: sum, target: 12, completed: done };
    },
  },

  // =========================================================
  // EPIC (7 Achievements: 30 - 50 diamonds max)
  // =========================================================
  {
    id: 'epi_combo_25',
    difficulty: 'epic',
    category: 'combat',
    nameUz: 'Qonli Qiyomat Zanjiri',
    nameEn: 'Phantom Combo Virtuoso',
    nameRu: 'Маэстро Комбо-Шторма',
    nameTr: 'Hayalet Kombo Üstadı',
    descUz: 'Uzluksiz 25+ zarbali kombo seriyasiga erishing.',
    descEn: 'Achieve a 25+ combat hit streak.',
    descRu: 'Достигните серии комбо из 25+ ударов.',
    descTr: '25+ kesintisiz vuruş kombosuna ulaşın.',
    reward: {
      diamonds: 35,
      swordId: 'void_blade',
      titleUz: 'Kombo Ustasi',
      titleEn: 'Blade Virtuoso',
      titleRu: 'Виртуоз Клинка',
      titleTr: 'Kombo Virtüözü',
    },
    getProgress: (s) => ({
      current: Math.min(25, s.bestComboStreak),
      target: 25,
      completed: s.bestComboStreak >= 25,
    }),
  },
  {
    id: 'epi_diamonds_2500',
    difficulty: 'epic',
    category: 'arsenal',
    nameUz: 'Ametist G‘aznasi',
    nameEn: 'Amethyst Treasury',
    nameRu: 'Аметистовая Казна',
    nameTr: 'Ametist Hazinesi',
    descUz: 'Umumiy hisobda 2,500+ olmos to‘plang.',
    descEn: 'Collect 2,500+ lifetime diamonds.',
    descRu: 'Накопите 2 500+ алмазов за всё время.',
    descTr: 'Toplam 2.500+ elmas biriktirin.',
    reward: {
      diamonds: 38,
      titleUz: 'Olmos Xazinadoni',
      titleEn: 'Sapphire Magnate',
      titleRu: 'Хранитель Сокровищ',
      titleTr: 'Hazine Lordu',
    },
    getProgress: (s) => {
      const val = Math.max(s.lifetimeDiamonds, s.currentDiamonds);
      return { current: Math.min(2500, val), target: 2500, completed: val >= 2500 };
    },
  },
  {
    id: 'epi_boss_trophies_8',
    difficulty: 'epic',
    category: 'combat',
    nameUz: 'Bosslar Qotili',
    nameEn: 'Scourge of Titans',
    nameRu: 'Бич Титанов',
    nameTr: 'Titanların Kabusu',
    descUz: '8 ta turli dunyo Bossini yengib, Sanctuary sovrinlarini yig‘ing.',
    descEn: 'Defeat 8 distinct Bosses and mount their trophies.',
    descRu: 'Победите 8 разных боссов и соберите их трофеи.',
    descTr: '8 farklı Boss yenip ganimetlerini toplayın.',
    reward: {
      diamonds: 40,
      decorationId: 'crimson_banner',
      titleUz: 'Titanlar Qotili',
      titleEn: 'Titan Slayer',
      titleRu: 'Истребитель Титанов',
      titleTr: 'Titan Avcısı',
    },
    getProgress: (s) => ({
      current: Math.min(8, s.defeatedBosses.length),
      target: 8,
      completed: s.defeatedBosses.length >= 8,
    }),
  },
  {
    id: 'epi_worlds_8',
    difficulty: 'epic',
    category: 'worlds',
    nameUz: 'Sakkiz Iqlim Fotihi',
    nameEn: 'Conqueror of Eight Skies',
    nameRu: 'Покоритель Восьми Небес',
    nameTr: 'Sekiz Diyarın Fatihi',
    descUz: 'Kamida 8 ta dunyoni to‘liq zabt eting.',
    descEn: 'Clear at least 8 realms across the atlas.',
    descRu: 'Пройдите минимум 8 миров.',
    descTr: 'En az 8 dünyayı tamamlayın.',
    reward: {
      diamonds: 42,
      titleUz: 'Iqlim Fotihi',
      titleEn: 'Atlas Conqueror',
      titleRu: 'Покоритель Атласа',
      titleTr: 'Atlas Fatihi',
    },
    getProgress: (s) => ({
      current: Math.min(8, s.levelsCleared.length),
      target: 8,
      completed: s.levelsCleared.length >= 8,
    }),
  },
  {
    id: 'epi_relics_11',
    difficulty: 'epic',
    category: 'secret',
    nameUz: 'Birinchi Faza Relik Ustasi',
    nameEn: 'Phase 1 Relic Historian',
    nameRu: 'Хранитель 11 Реликвий',
    nameTr: 'On Bir Kalıntı Üstadı',
    descUz: '11 ta muqaddas Relikni topib tarixni tiklang.',
    descEn: 'Uncover 11 hidden Relics.',
    descRu: 'Найдите 11 скрытых реликвий.',
    descTr: '11 gizli Kalıntı ortaya çıkarın.',
    reward: {
      diamonds: 45,
      titleUz: 'Tarix Tiklovchi',
      titleEn: 'Sacred Archivist',
      titleRu: 'Священный Архивариус',
      titleTr: 'Kutsal Arşivci',
    },
    getProgress: (s) => ({
      current: Math.min(11, s.relicsFound.length),
      target: 11,
      completed: s.relicsFound.length >= 11,
    }),
  },
  {
    id: 'epi_sanctuary_lv10',
    difficulty: 'epic',
    category: 'sanctuary',
    nameUz: 'Safiir Qal’a Me’mori',
    nameEn: 'Citadel Architect',
    nameRu: 'Архитектор Цитадели',
    nameTr: 'Hisar Mimarı',
    descUz: 'Sanctuary jami darajasini 10+ ga va bezaklarni 2+ ga yetkazing.',
    descEn: 'Reach Sanctuary room level 10+ and unlock 2+ ornaments.',
    descRu: 'Достигните уровня Святилища 10+ и 2+ украшений.',
    descTr: 'Sığınak seviyesini 10+ yapın ve 2+ süs açın.',
    reward: {
      diamonds: 48,
      decorationId: 'astral_brazier',
      titleUz: 'Qal’a Me’mori',
      titleEn: 'Citadel Mason',
      titleRu: 'Зодчий Цитадели',
      titleTr: 'Hisar Ustası',
    },
    getProgress: (s) => {
      const ok = s.sanctuaryTotalLevel >= 10 && s.sanctuaryDecorations.length >= 2;
      return {
        current: Math.min(10, s.sanctuaryTotalLevel) + Math.min(2, s.sanctuaryDecorations.length),
        target: 12,
        completed: ok,
      };
    },
  },
  {
    id: 'epi_arsenal_16',
    difficulty: 'epic',
    category: 'arsenal',
    nameUz: 'Katta Qilich Kolleksiyasi',
    nameEn: 'Master of Sixteen Blades',
    nameRu: 'Хранитель Шестнадцати Клинков',
    nameTr: 'On Altı Kılıç Koleksiyonu',
    descUz: 'Jami 16 ta noyob qilichni o‘z omboringizga qo‘shing.',
    descEn: 'Collect 16 different swords.',
    descRu: 'Соберите 16 различных мечей.',
    descTr: '16 farklı kılıç toplayın.',
    reward: {
      diamonds: 50,
      titleUz: 'Qurol Kolleksioneri',
      titleEn: 'Blade Collector',
      titleRu: 'Мастер Арсенала',
      titleTr: 'Kılıç Koleksiyoncusu',
    },
    getProgress: (s) => ({
      current: Math.min(16, s.ownedSwords.length),
      target: 16,
      completed: s.ownedSwords.length >= 16,
    }),
  },

  // =========================================================
  // LEGENDARY (7 Achievements: <= 100 diamonds)
  // =========================================================
  {
    id: 'leg_sanctuary_lv12',
    difficulty: 'legendary',
    category: 'sanctuary',
    nameUz: 'Quvvatli Sanctuary Egasi',
    nameEn: 'Sanctuary Sovereign',
    nameRu: 'Владыка Святилища',
    nameTr: 'Sığınak Hükümdarı',
    descUz: 'Shaxsiy Baza (Sanctuary) xonalari umumiy darajasini 12+ ga ko‘taring.',
    descEn: 'Upgrade Sanctuary rooms to a total level of 12+.',
    descRu: 'Развейте комнаты Святилища до суммарного уровня 12+.',
    descTr: 'Sığınak odalarını toplam 12+ seviyeye yükseltin.',
    reward: {
      diamonds: 75,
      decorationId: 'seraph_statue',
      titleUz: 'Muqaddas Baza Shohi',
      titleEn: 'Sanctuary Sovereign',
      titleRu: 'Суверен Святилища',
      titleTr: 'Sığınak Hükümdarı',
    },
    getProgress: (s) => ({
      current: Math.min(12, s.sanctuaryTotalLevel),
      target: 12,
      completed: s.sanctuaryTotalLevel >= 12,
    }),
  },
  {
    id: 'leg_combo_35',
    difficulty: 'legendary',
    category: 'combat',
    nameUz: 'Chaqmoq Qilich Ustasi',
    nameEn: 'Lightning Flash Maestro',
    nameRu: 'Мастер Молниеносных Серий',
    nameTr: 'Yıldırım Kombo Üstadı',
    descUz: '35+ uzluksiz kombo zarba zanjirini bajaring.',
    descEn: 'Reach a 35+ hit combo streak in battle.',
    descRu: 'Наберите серию из 35+ непрерывных ударов.',
    descTr: 'Savaşta 35+ kesintisiz kombo serisine ulaşın.',
    reward: {
      diamonds: 80,
      titleUz: 'Chaqmoq Zarbdori',
      titleEn: 'Tempest Savant',
      titleRu: 'Молниеносный Воин',
      titleTr: 'Yıldırım Şövalyesi',
    },
    getProgress: (s) => ({
      current: Math.min(35, s.bestComboStreak),
      target: 35,
      completed: s.bestComboStreak >= 35,
    }),
  },
  {
    id: 'leg_phase1_conqueror',
    difficulty: 'legendary',
    category: 'worlds',
    nameUz: 'Aether Xaloskori (1–10)',
    nameEn: 'Savior of Phase 1',
    nameRu: 'Спаситель Эфира (Миры 1–10)',
    nameTr: 'Aether Kurtarıcısı (1–10)',
    descUz: 'Phase 1 dagi barcha 10 ta asosiy dunyoni to‘liq yakunlang.',
    descEn: 'Conquer all 10 main realms of Phase 1.',
    descRu: 'Пройдите все 10 основных миров 1-й Фазы.',
    descTr: 'Faz 1’deki tüm 10 ana dünyayı tamamlayın.',
    reward: {
      diamonds: 85,
      swordId: 'solar_valkyrie',
      titleUz: 'Aether Qahramoni',
      titleEn: 'Savior of Aether',
      titleRu: 'Спаситель Эфира',
      titleTr: 'Aether Kahramanı',
    },
    getProgress: (s) => {
      const cleared = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].filter((id) => s.levelsCleared.includes(id)).length;
      return { current: cleared, target: 10, completed: cleared >= 10 };
    },
  },
  {
    id: 'leg_boss_11',
    difficulty: 'legendary',
    category: 'combat',
    nameUz: 'O‘n Bir Boss Hukmdori',
    nameEn: 'Slayer of Eleven Wardens',
    nameRu: 'Победитель Одиннадцати Боссов',
    nameTr: 'On Bir Boss’un Fatihi',
    descUz: 'Kamida 11 ta noyob dunyo Bossini mag‘lub eting.',
    descEn: 'Defeat 11+ unique realm Bosses.',
    descRu: 'Победите 11+ уникальных боссов миров.',
    descTr: '11+ farklı diyar Boss’unu yenin.',
    reward: {
      diamonds: 90,
      titleUz: 'Bosslar Hukmdori',
      titleEn: 'Warden Vanquisher',
      titleRu: 'Владыка Трофеев',
      titleTr: 'Boss Hükümdarı',
    },
    getProgress: (s) => ({
      current: Math.min(11, s.defeatedBosses.length),
      target: 11,
      completed: s.defeatedBosses.length >= 11,
    }),
  },
  {
    id: 'leg_swords_24',
    difficulty: 'legendary',
    category: 'arsenal',
    nameUz: 'Oltin Qilichlar Saroyi',
    nameEn: 'Vault of Twenty-Four Blades',
    nameRu: 'Сокровищница 24 Клинков',
    nameTr: 'Yirmi Dört Kılıç Sarayı',
    descUz: 'Omboringizda kamida 24 ta qilich to‘plang.',
    descEn: 'Accumulate 24+ distinct swords.',
    descRu: 'Соберите 24+ различных меча.',
    descTr: '24+ farklı kılıç toplayın.',
    reward: {
      diamonds: 95,
      swordId: 'imperial_phoenix',
      titleUz: 'Oltin Arsenal',
      titleEn: 'Phoenix Bladesmith',
      titleRu: 'Оружейник Феникса',
      titleTr: 'Anka Kılıç Ustası',
    },
    getProgress: (s) => ({
      current: Math.min(24, s.ownedSwords.length),
      target: 24,
      completed: s.ownedSwords.length >= 24,
    }),
  },
  {
    id: 'leg_score_25k',
    difficulty: 'legendary',
    category: 'combat',
    nameUz: 'Afsonaviy Rekord',
    nameEn: 'Legendary High Score',
    nameRu: 'Легендарный Рекорд',
    nameTr: 'Efsanevi Rekor',
    descUz: 'High Score ko‘rsatkichini 25,000+ ga yetkazing.',
    descEn: 'Achieve a High Score of 25,000+.',
    descRu: 'Наберите 25 000+ очков за забег.',
    descTr: '25.000+ Yüksek Skor elde edin.',
    reward: {
      diamonds: 100,
      titleUz: 'Afsonaviy Jangchi',
      titleEn: 'Legend of Valor',
      titleRu: 'Легенда Доблести',
      titleTr: 'Destansı Savaşçı',
    },
    getProgress: (s) => ({
      current: Math.min(25000, s.highScore),
      target: 25000,
      completed: s.highScore >= 25000,
    }),
  },
  {
    id: 'leg_secret_world_1',
    difficulty: 'legendary',
    category: 'secret',
    nameUz: 'Yulduzli Ma’bad Koshifi',
    nameEn: 'Finder of the Starlight Sanctuary',
    nameRu: 'Покоритель Звёздного Святилища',
    nameTr: 'Yıldız Tapınağı Kaşifi',
    descUz: '1-faza Sirli Dunyoni (Secret World) topib, Imperator Malakorni yenging.',
    descEn: 'Find Secret World and vanquish Astral Emperor Malakor.',
    descRu: 'Найдите Тайный мир и победите Императора Малакора.',
    descTr: 'Gizli Dünyayı bulup İmparator Malakor’u yenin.',
    reward: {
      diamonds: 100,
      swordId: 'radiant_aureole',
      decorationId: 'celestial_orrery',
      titleUz: 'Malakorni Yenguvchi',
      titleEn: 'Malakor’s Bane',
      titleRu: 'Покоритель Малакора',
      titleTr: 'Malakor Fatihi',
    },
    getProgress: (s) => {
      const ok = s.levelsCleared.includes(10) || s.defeatedBosses.includes('malakor');
      return { current: ok ? 1 : 0, target: 1, completed: ok };
    },
  },

  // =========================================================
  // MYTHIC (7 Achievements: <= 150 diamonds max)
  // =========================================================
  {
    id: 'myt_relics_16',
    difficulty: 'mythic',
    category: 'secret',
    nameUz: 'Afsonaviy Relik Qo‘riqchisi',
    nameEn: 'Sentinel of Sixteen Relics',
    nameRu: 'Страж Шестнадцати Реликвий',
    nameTr: 'On Altı Kalıntı Muhafızı',
    descUz: '16+ yashirin Relikni topib muqaddas arxivni oching.',
    descEn: 'Recover 16+ hidden Relics.',
    descRu: 'Найдите 16+ скрытых реликвий.',
    descTr: '16+ gizli Kalıntı bulun.',
    reward: {
      diamonds: 125,
      titleUz: 'Sirlar Qo‘riqchisi',
      titleEn: 'Mythic Relic Keeper',
      titleRu: 'Мифический Хранитель',
      titleTr: 'Mitik Kalıntı Muhafızı',
    },
    getProgress: (s) => ({
      current: Math.min(16, s.relicsFound.length),
      target: 16,
      completed: s.relicsFound.length >= 16,
    }),
  },
  {
    id: 'myt_hell_unlocked',
    difficulty: 'mythic',
    category: 'worlds',
    nameUz: 'Jahannam Darvozaboni',
    nameEn: 'Breaker of the Hell Seal',
    nameRu: 'Взломавший Печать Ада',
    nameTr: 'Cehennem Mührünü Kıran',
    descUz: 'Phase 2: The Hell olamini ochib, ilk 5 ta Jahannam dunyosini yenging.',
    descEn: 'Unlock Phase 2: The Hell and clear the first 5 Hell realms.',
    descRu: 'Откройте Фазу 2: Ад и пройдите первые 5 кругов Ада.',
    descTr: 'Faz 2: Cehennemi açın ve ilk 5 Cehennem katını geçin.',
    reward: {
      diamonds: 130,
      swordId: 'crimson_leviathan',
      titleUz: 'Jahannam Qahramoni',
      titleEn: 'Hellbreaker',
      titleRu: 'Крушитель Ада',
      titleTr: 'Cehennem Fatihi',
    },
    getProgress: (s) => {
      const hellCleared = [11, 12, 13, 14, 15].filter((id) => s.levelsCleared.includes(id)).length;
      const done = s.phase2Unlocked && hellCleared >= 5;
      return { current: s.phase2Unlocked ? hellCleared : 0, target: 5, completed: done };
    },
  },
  {
    id: 'myt_sanctuary_lv18',
    difficulty: 'mythic',
    category: 'sanctuary',
    nameUz: 'Mifik Qal’a Hoqoni',
    nameEn: 'Mythic Citadel Master',
    nameRu: 'Владыка Мифической Базы',
    nameTr: 'Mitik Hisar Efendisi',
    descUz: 'Sanctuary xonalari jami darajasini 18+ ga chiqaring.',
    descEn: 'Reach a combined Sanctuary level of 18+.',
    descRu: 'Достигните общего уровня комнат Святилища 18+.',
    descTr: 'Sığınak toplam seviyesini 18+ yapın.',
    reward: {
      diamonds: 135,
      decorationId: 'golden_anvil',
      titleUz: 'Mifik Me’mor',
      titleEn: 'Mythic Architect',
      titleRu: 'Мифический Зодчий',
      titleTr: 'Mitik Mimar',
    },
    getProgress: (s) => ({
      current: Math.min(18, s.sanctuaryTotalLevel),
      target: 18,
      completed: s.sanctuaryTotalLevel >= 18,
    }),
  },
  {
    id: 'myt_immortal_arsenal',
    difficulty: 'mythic',
    category: 'arsenal',
    nameUz: 'O‘lmas Qilichlar Hoqoni',
    nameEn: 'Lord of Immortal Steel',
    nameRu: 'Владыка Бессмертной Стали',
    nameTr: 'Ölümsüz Kılıçların Efendisi',
    descUz: '30+ qilich jamg‘aring, shulardan kamida 2 tasi Immortal+ bo‘lsin.',
    descEn: 'Own 30+ swords including at least 2 Immortal (or higher) blades.',
    descRu: 'Соберите 30+ мечей, включая 2+ клинка ранга Immortal или выше.',
    descTr: 'En az 2’si Immortal+ olmak üzere 30+ kılıç toplayın.',
    reward: {
      diamonds: 140,
      swordId: 'eternal_light',
      titleUz: 'O‘lmas Ustoz',
      titleEn: 'Immortal Collector',
      titleRu: 'Бессмертный Коллекционер',
      titleTr: 'Ölümsüz Koleksiyoncu',
    },
    getProgress: (s) => {
      const immCount = countRarityOrHigher(s.ownedSwords, 'immortal');
      const ok = s.ownedSwords.length >= 30 && immCount >= 2;
      return {
        current: ok ? 32 : Math.min(30, s.ownedSwords.length) + Math.min(2, immCount),
        target: 32,
        completed: ok,
      };
    },
  },
  {
    id: 'myt_diamonds_5000',
    difficulty: 'mythic',
    category: 'arsenal',
    nameUz: 'Besh Ming Olmos Imperiyasi',
    nameEn: 'Treasury of Five Thousand',
    nameRu: 'Сокровищница Пяти Тысяч',
    nameTr: 'Beş Bin Elmas Krallığı',
    descUz: 'Umumiy hisobda 5,000+ olmos jamg‘aring.',
    descEn: 'Accumulate 5,000+ lifetime diamonds.',
    descRu: 'Накопите 5 000+ алмазов за всё время.',
    descTr: 'Toplam 5.000+ elmas biriktirin.',
    reward: {
      diamonds: 145,
      titleUz: 'Olmos Imperatori',
      titleEn: 'Diamond Sovereign',
      titleRu: 'Повелитель Алмазов',
      titleTr: 'Elmas Hükümdarı',
    },
    getProgress: (s) => {
      const val = Math.max(s.lifetimeDiamonds, s.currentDiamonds);
      return { current: Math.min(5000, val), target: 5000, completed: val >= 5000 };
    },
  },
  {
    id: 'myt_combo_45',
    difficulty: 'mythic',
    category: 'combat',
    nameUz: 'Qonli Bo‘ron Zanjiri',
    nameEn: 'Bloodmoon Flurry 45',
    nameRu: 'Кровавый Шквал 45',
    nameTr: 'Kanlı Ay Fırtınası 45',
    descUz: '45+ uzluksiz kombo zanjirini bajaring.',
    descEn: 'Reach a 45+ hit combo streak in battle.',
    descRu: 'Наберите серию из 45+ непрерывных ударов.',
    descTr: 'Savaşta 45+ kesintisiz kombo yapın.',
    reward: {
      diamonds: 150,
      swordId: 'bloodmoon_calamity',
      titleUz: 'Qonli Bo‘ron',
      titleEn: 'Bloodmoon Duelist',
      titleRu: 'Кровавый Клинок',
      titleTr: 'Kanlı Düellocu',
    },
    getProgress: (s) => ({
      current: Math.min(45, s.bestComboStreak),
      target: 45,
      completed: s.bestComboStreak >= 45,
    }),
  },
  {
    id: 'myt_demon_hunter_25',
    difficulty: 'mythic',
    category: 'combat',
    nameUz: 'Jinlar Qirg‘inchisi',
    nameEn: 'Demonic Bestiary Master',
    nameRu: 'Повелитель Бестиария',
    nameTr: 'İblis Külliyatı Ustası',
    descUz: '25+ turdagi iblisni yo‘q qiling va 15+ dunyo Bossini mag‘lub eting.',
    descEn: 'Slay 25+ demon species and defeat 15+ unique Bosses.',
    descRu: 'Сразите 25+ видов демонов и 15+ уникальных боссов.',
    descTr: '25+ iblis türü yok edin ve 15+ Boss mağlup edin.',
    reward: {
      diamonds: 150,
      decorationId: 'demon_gate_arch',
      titleUz: 'Jinlar Qo‘rquvi',
      titleEn: 'Dread Executioner',
      titleRu: 'Кошмар Демонов',
      titleTr: 'İblis Celladı',
    },
    getProgress: (s) => {
      const ok = s.slainEnemies.length >= 25 && s.defeatedBosses.length >= 15;
      const cur = Math.min(25, s.slainEnemies.length) + Math.min(15, s.defeatedBosses.length);
      return { current: cur, target: 40, completed: ok };
    },
  },

  // =========================================================
  // IMMORTAL (7 Achievements: <= 300 diamonds max)
  // =========================================================
  {
    id: 'imm_demons_35',
    difficulty: 'immortal',
    category: 'combat',
    nameUz: 'Jahannam Bestiariysi Ustasi',
    nameEn: 'Scourge of Thirty-Five Legions',
    nameRu: 'Бич Тридцати Пяти Легионов',
    nameTr: 'Otuz Beş Lejyonun Kabusu',
    descUz: '35+ turdagi dushman va iblislarni yengib chiqing.',
    descEn: 'Slay 35+ unique demon & monster species.',
    descRu: 'Уничтожьте 35+ уникальных видов врагов и демонов.',
    descTr: '35+ farklı düşman ve iblis türünü yenin.',
    reward: {
      diamonds: 240,
      titleUz: 'Abadiy Ovchi',
      titleEn: 'Eternal Bane',
      titleRu: 'Вечный Истребитель',
      titleTr: 'Ebedi Avcı',
    },
    getProgress: (s) => ({
      current: Math.min(35, s.slainEnemies.length),
      target: 35,
      completed: s.slainEnemies.length >= 35,
    }),
  },
  {
    id: 'imm_score_60k',
    difficulty: 'immortal',
    category: 'combat',
    nameUz: 'Oltmish Minglik Shon',
    nameEn: 'Immortal Glory 60K',
    nameRu: 'Бессмертная Слава 60K',
    nameTr: 'Ölümsüz Zafer 60K',
    descUz: '60,000+ High Score natijasini qo‘lga kiriting.',
    descEn: 'Reach a High Score of 60,000+.',
    descRu: 'Наберите рекорд 60 000+ очков.',
    descTr: '60.000+ Yüksek Skor elde edin.',
    reward: {
      diamonds: 250,
      titleUz: 'O‘lmas Afsona',
      titleEn: 'Immortal Legend',
      titleRu: 'Бессмертная Легенда',
      titleTr: 'Ölümsüz Efsane',
    },
    getProgress: (s) => ({
      current: Math.min(60000, s.highScore),
      target: 60000,
      completed: s.highScore >= 60000,
    }),
  },
  {
    id: 'imm_grand_sanctuary_architect',
    difficulty: 'immortal',
    category: 'sanctuary',
    nameUz: 'Abadiy Sanctuary Imperiyasi',
    nameEn: 'Eternal Sanctuary Dominion',
    nameRu: 'Вечная Империя Святилища',
    nameTr: 'Ebedi Sığınak İmparatorluğu',
    descUz: 'Sanctuary barcha xonalari darajasini 22+ ga, bezaklar sonini 7+ ga yetkazing va barcha 22 Relikni toping.',
    descEn: 'Raise Sanctuary room level to 22+, unlock 7+ ornaments, and recover all 22 Relics.',
    descRu: 'Поднимите уровень комнат Святилища до 22+, откройте 7+ украшений и найдите все 22 реликвии.',
    descTr: 'Sığınak oda seviyesini 22+ yapın, 7+ süs açın ve tüm 22 Kalıntıyı bulun.',
    reward: {
      diamonds: 260,
      swordId: 'celestial_infinity',
      titleUz: 'Abadiy Baza Imperatori',
      titleEn: 'Eternal Sanctuary Lord',
      titleRu: 'Вечный Зодчий Святилища',
      titleTr: 'Ebedi Sığınak Lordu',
    },
    getProgress: (s) => {
      const cur =
        Math.min(22, s.sanctuaryTotalLevel) +
        Math.min(7, s.sanctuaryDecorations.length) +
        Math.min(22, s.relicsFound.length);
      const ok =
        s.sanctuaryTotalLevel >= 22 &&
        s.sanctuaryDecorations.length >= 7 &&
        s.relicsFound.length >= 22;
      return { current: cur, target: 51, completed: ok };
    },
  },
  {
    id: 'imm_diamonds_12k',
    difficulty: 'immortal',
    category: 'arsenal',
    nameUz: 'O‘n Ikki Minglik Olmos Daryosi',
    nameEn: 'River of Twelve Thousand Diamonds',
    nameRu: 'Река Двенадцати Тысяч Алмазов',
    nameTr: 'On İki Bin Elmas Nehri',
    descUz: 'Umumiy hisobda 12,000+ olmos jamg‘aring.',
    descEn: 'Accumulate 12,000+ lifetime diamonds.',
    descRu: 'Накопите 12 000+ алмазов за всё время.',
    descTr: 'Toplam 12.000+ elmas biriktirin.',
    reward: {
      diamonds: 275,
      titleUz: 'Abadiy Xazinabon',
      titleEn: 'Celestial Magnate',
      titleRu: 'Небесный Магнат',
      titleTr: 'Göksel Hükümdar',
    },
    getProgress: (s) => {
      const val = Math.max(s.lifetimeDiamonds, s.currentDiamonds);
      return { current: Math.min(12000, val), target: 12000, completed: val >= 12000 };
    },
  },
  {
    id: 'imm_divine_arsenal',
    difficulty: 'immortal',
    category: 'arsenal',
    nameUz: 'Ilohiy Qilichlar Saroyi',
    nameEn: 'Choir of Divine Blades',
    nameRu: 'Хор Божественных Клинков',
    nameTr: 'İlahi Kılıçlar Korosu',
    descUz: '36+ qilich to‘plang va kamida 2 ta Divine (yoki Demon) qilichga ega bo‘ling.',
    descEn: 'Own 36+ swords including at least 2 Divine or Demon blades.',
    descRu: 'Соберите 36+ мечей, включая 2+ клинка ранга Divine или Demon.',
    descTr: 'En az 2’si Divine/Demon olmak üzere 36+ kılıç toplayın.',
    reward: {
      diamonds: 280,
      swordId: 'divine_solaris_aureole',
      titleUz: 'Ilohiy Qilichdor',
      titleEn: 'Divine Arsenalist',
      titleRu: 'Божественный Оружейник',
      titleTr: 'İlahi Silahşor',
    },
    getProgress: (s) => {
      const divCount = countRarityOrHigher(s.ownedSwords, 'divine');
      const ok = s.ownedSwords.length >= 36 && divCount >= 2;
      return {
        current: ok ? 38 : Math.min(36, s.ownedSwords.length) + Math.min(2, divCount),
        target: 38,
        completed: ok,
      };
    },
  },
  {
    id: 'imm_combo_60',
    difficulty: 'immortal',
    category: 'combat',
    nameUz: 'Abadiy Qiyomat Zanjiri 60',
    nameEn: 'Omnipotent Flurry 60',
    nameRu: 'Всесокрушающее Комбо 60',
    nameTr: 'Sonsuz Fırtına Kombo 60',
    descUz: 'Uzluksiz 60+ zarbali kombo zanjiriga erishing.',
    descEn: 'Achieve a 60+ hit combo streak.',
    descRu: 'Выполните серию из 60+ непрерывных ударов.',
    descTr: '60+ kesintisiz vuruş kombosuna ulaşın.',
    reward: {
      diamonds: 290,
      swordId: 'aether_omnipotence',
      titleUz: 'Abadiy Qilichboz',
      titleEn: 'Omnipotent Blade',
      titleRu: 'Всесильный Клинок',
      titleTr: 'Kudretli Kılıç',
    },
    getProgress: (s) => ({
      current: Math.min(60, s.bestComboStreak),
      target: 60,
      completed: s.bestComboStreak >= 60,
    }),
  },
  {
    id: 'imm_hell_dominion_10',
    difficulty: 'immortal',
    category: 'worlds',
    nameUz: 'O‘n Jahannam Hukmdori',
    nameEn: 'Sovereign of Ten Hells',
    nameRu: 'Владыка Десяти Кругов Ада',
    nameTr: 'On Cehennemin Hükümdarı',
    descUz: 'Phase 2: The Hell dagi barcha 10 ta asosiy jahannam bosqichini (11–20) yakunlang va 18+ Bossni yenging.',
    descEn: 'Clear all 10 main Hell realms (Hell 1–10) and defeat 18+ Bosses.',
    descRu: 'Пройдите все 10 основных кругов Ада (1–10) и победите 18+ боссов.',
    descTr: 'Tüm 10 ana Cehennem katını geçin ve 18+ Boss yenin.',
    reward: {
      diamonds: 300,
      decorationId: 'void_monolith',
      titleUz: 'Jahannam Hukmdori',
      titleEn: 'Overlord of Cinders',
      titleRu: 'Повелитель Пепла',
      titleTr: 'Küllerin Hükümdarı',
    },
    getProgress: (s) => {
      const hellMain = [11, 12, 13, 14, 15, 16, 17, 18, 19, 20].filter((id) =>
        s.levelsCleared.includes(id)
      ).length;
      const ok = hellMain >= 10 && s.defeatedBosses.length >= 18;
      return {
        current: Math.min(10, hellMain) + Math.min(18, s.defeatedBosses.length),
        target: 28,
        completed: ok,
      };
    },
  },

  // =========================================================
  // IMPOSSIBLE (5 Achievements — Ultimate Pinnacle Challenges!)
  // =========================================================
  {
    id: 'imp_secret_hell_throne',
    difficulty: 'impossible',
    category: 'secret',
    nameUz: 'Qizil Taxt Fotihi: Azrathor Qotili',
    nameEn: 'Usurper of the Crimson Throne',
    nameRu: 'Покоритель Багрового Трона',
    nameTr: 'Kızıl Tahtın Fatihi',
    descUz: 'Eng yashirin jahannam dunyosi — Secret Hell (Crimson Throne) ni yakunlang va Azrathorni mag‘lub eting!',
    descEn: 'Conquer Secret Hell (Crimson Throne) and defeat Supreme Emperor Azrathor!',
    descRu: 'Покорите Тайный Ад (Багровый Трон) и победите Императора Азратора!',
    descTr: 'Gizli Cehennemi (Kızıl Taht) fethedin ve Azrathor’u yenin!',
    reward: {
      diamonds: 1200,
      swordId: 'demon_obsidian_voidfang',
      titleUz: 'Azrathor Qotili',
      titleEn: 'Usurper of Azrathor',
      titleRu: 'Победитель Азратора',
      titleTr: 'Azrathor’un Fatihi',
    },
    getProgress: (s) => {
      const ok = s.levelsCleared.includes(21) || s.defeatedBosses.includes('hell_emperor');
      return { current: ok ? 1 : 0, target: 1, completed: ok };
    },
  },
  {
    id: 'imp_grand_sanctuary_max',
    difficulty: 'impossible',
    category: 'sanctuary',
    nameUz: 'Mutlaq Sanctuary Imperiyasi (30/30)',
    nameEn: 'Apex Sanctuary Citadel 30/30',
    nameRu: 'Абсолютная Цитадель 30/30',
    nameTr: 'Mutlak Sığınak İmparatorluğu 30/30',
    descUz: 'Shaxsiy Baza dagi barcha 6 ta xonani 5-darajaga (30/30) oshiring va 9+ bezak oching!',
    descEn: 'Max out ALL 6 Sanctuary wings to Level 5 (30/30) and unlock 9+ ornaments!',
    descRu: 'Прокачайте ВСЕ 6 комнат Святилища до 5 уровня (30/30) и откройте 9+ украшений!',
    descTr: 'TÜM 6 Sığınak odasını Seviye 5 (30/30) yapın ve 9+ süs açın!',
    reward: {
      diamonds: 1100,
      decorationId: 'runic_fountain',
      titleUz: 'Mutlaq Baza Shohi',
      titleEn: 'Grand Citadel Emperor',
      titleRu: 'Император Святилища',
      titleTr: 'Yüce Sığınak İmparatoru',
    },
    getProgress: (s) => {
      const cur = Math.min(30, s.sanctuaryTotalLevel) + Math.min(9, s.sanctuaryDecorations.length);
      const ok = s.sanctuaryTotalLevel >= 30 && s.sanctuaryDecorations.length >= 9;
      return { current: cur, target: 39, completed: ok };
    },
  },
  {
    id: 'imp_score_120k',
    difficulty: 'impossible',
    category: 'combat',
    nameUz: 'Mangu Shon-Sharaf: 120K & 75 Kombo',
    nameEn: 'Ascendant Warlord: 120K & 75 Combo',
    nameRu: 'Полководец Вечности: 120K и 75 Комбо',
    nameTr: 'Ebedi Savaş Lordu: 120K ve 75 Kombo',
    descUz: '120,000+ High Score natijasi va 75+ uzluksiz kombo zanjirini qayd eting!',
    descEn: 'Achieve 120,000+ High Score and a 75+ hit combo streak!',
    descRu: 'Достигните рекорда 120 000+ очков и комбо из 75+ ударов!',
    descTr: '120.000+ Yüksek Skor ve 75+ kombo serisine ulaşın!',
    reward: {
      diamonds: 1300,
      swordId: 'divine_empyrean_crown',
      titleUz: 'Abadiy Sarkarda',
      titleEn: 'Ascendant Warlord',
      titleRu: 'Верховный Полководец',
      titleTr: 'Ebedi Başkomutan',
    },
    getProgress: (s) => {
      const sOk = s.highScore >= 120000;
      const cOk = s.bestComboStreak >= 75;
      return {
        current: (sOk ? 1 : 0) + (cOk ? 1 : 0),
        target: 2,
        completed: sOk && cOk,
      };
    },
  },
  {
    id: 'imp_blade_overlord_55',
    difficulty: 'impossible',
    category: 'arsenal',
    nameUz: 'Demonlar Qurolxonasi (55+ Qilich)',
    nameEn: 'Grand Overlord of Fifty-Five Blades',
    nameRu: 'Повелитель 55 Клинков',
    nameTr: 'Elli Beş Kılıcın Mutlak Lordu',
    descUz: '55+ ta qilich yig‘ing va shulardan kamida 2 tasi Demon toifasida bo‘lsin!',
    descEn: 'Collect 55+ swords including at least 2 Demon-tier blades!',
    descRu: 'Соберите 55+ мечей, включая 2+ клинка ранга Demon!',
    descTr: 'En az 2’si Demon olmak üzere 55+ kılıç toplayın!',
    reward: {
      diamonds: 1500,
      swordId: 'demon_scarlet_inferno',
      titleUz: 'Qilichlar Xudosi',
      titleEn: 'God of Blades',
      titleRu: 'Бог Клинков',
      titleTr: 'Kılıçların Tanrısı',
    },
    getProgress: (s) => {
      const demonCount = countRarityOrHigher(s.ownedSwords, 'demon');
      const ok = s.ownedSwords.length >= 55 && demonCount >= 2;
      return {
        current: ok ? 57 : Math.min(55, s.ownedSwords.length) + Math.min(2, demonCount),
        target: 57,
        completed: ok,
      };
    },
  },
  {
    id: 'imp_abyssal_conqueror',
    difficulty: 'impossible',
    category: 'secret',
    nameUz: 'Mutlaq Imkonsiz Zafar: Jahannam Hokimi',
    nameEn: 'Impossible Apex: Conqueror of All Realms',
    nameRu: 'Невозможное Достижение: Повелитель Всех Миров',
    nameTr: 'İmkansız Zafer: Tüm Diyarların Fatihi',
    descUz:
      'Eng qiyin yutuq: Secret World va Secret Hell (Crimson Throne) ni yakunlang, 20+ Bossni yenging, 40+ qilich to‘plang va 5,000+ olmos jamg‘aring!',
    descEn:
      'Hardest Feat: Conquer BOTH Secret World & Secret Hell (Crimson Throne), defeat 20+ Bosses, collect 40+ swords & 5,000+ lifetime diamonds!',
    descRu:
      'Сложнейший подвиг: покорите оба Тайных мира (вкл. Багровый Трон), победите 20+ боссов, соберите 40+ мечей и 5 000+ алмазов!',
    descTr:
      'En Zor Başarım: İki Gizli Dünyayı (Kızıl Taht dahil) fethedin, 20+ Boss yenin, 40+ kılıç ve 5.000+ elmas toplayın!',
    reward: {
      diamonds: 2000,
      swordId: 'demon_amethyst_fiend',
      decorationId: 'eternal_crown_throne',
      titleUz: 'Jahannam va Aether Hokimi',
      titleEn: 'Lord of Abyssal Aether',
      titleRu: 'Владыка Бездны и Эфира',
      titleTr: 'Hiçlik ve Aether Hükümdarı',
    },
    getProgress: (s) => {
      const secret1 = s.levelsCleared.includes(10);
      const secret2 = s.levelsCleared.includes(21);
      const bossesOk = s.defeatedBosses.length >= 20;
      const swordsOk = s.ownedSwords.length >= 40;
      const diamondsOk = Math.max(s.lifetimeDiamonds, s.currentDiamonds) >= 5000;
      const stepCount =
        (secret1 ? 1 : 0) +
        (secret2 ? 1 : 0) +
        (bossesOk ? 1 : 0) +
        (swordsOk ? 1 : 0) +
        (diamondsOk ? 1 : 0);
      return {
        current: stepCount,
        target: 5,
        completed: secret1 && secret2 && bossesOk && swordsOk && diamondsOk,
      };
    },
  },
];

export function getAchievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.id === id);
}

export function getAvailableTitles(claimedAchievementIds: string[], isOwner: boolean): Array<{
  id: string;
  labelUz: string;
  labelEn: string;
  labelRu: string;
  labelTr: string;
  color: string;
}> {
  const titles: Array<{
    id: string;
    labelUz: string;
    labelEn: string;
    labelRu: string;
    labelTr: string;
    color: string;
  }> = [];

  if (isOwner) {
    titles.push({
      id: 'owner_creator',
      labelUz: 'Yaratuvchi & Mutlaq Owner',
      labelEn: 'Creator & Supreme Owner',
      labelRu: 'Создатель и Владыка',
      labelTr: 'Yaratıcı ve Mutlak Sahip',
      color: '#fde047',
    });
  }

  for (const id of claimedAchievementIds) {
    const ach = getAchievementById(id);
    if (!ach) continue;
    titles.push({
      id: ach.id,
      labelUz: ach.reward.titleUz,
      labelEn: ach.reward.titleEn,
      labelRu: ach.reward.titleRu,
      labelTr: ach.reward.titleTr,
      color: ACHIEVEMENT_DIFFICULTY_META[ach.difficulty].color,
    });
  }

  return titles;
}
