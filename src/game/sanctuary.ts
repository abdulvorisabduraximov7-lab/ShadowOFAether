import type { BossKind } from './types';

export type SanctuaryRoomId =
  | 'hall'
  | 'armory'
  | 'trophy_vault'
  | 'forge'
  | 'observatory'
  | 'abyss_altar';

export interface SanctuaryRoomDef {
  id: SanctuaryRoomId;
  order: number;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  accentColor: string;
  glowColor: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
  descUz: string;
  descEn: string;
  descRu: string;
  descTr: string;
  bonusLabelUz: string;
  bonusLabelEn: string;
  bonusLabelRu: string;
  bonusLabelTr: string;
  // Per-level stat contributions
  perLevelHp: number;
  perLevelMp: number;
  perLevelDamagePct: number;
  perLevelCritPct: number;
  perLevelDefensePct: number;
}

export type ArmorRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'mythic'
  | 'divine'
  | 'demon';

export interface ArmorDef {
  id: string;
  rarity: ArmorRarity;
  cost: number;
  unlockHintUz: string;
  unlockHintEn: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
  descUz: string;
  descEn: string;
  primaryColor: string;
  secondaryColor: string;
  glowColor: string;
  bonusHp: number;
  bonusMp: number;
  defensePct: number;
  bonusDamage: number;
}

export interface SanctuaryDecorationDef {
  id: string;
  cost: number;
  achievementRequired?: string;
  roomId: SanctuaryRoomId;
  rarityColor: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
  descUz: string;
  descEn: string;
  descRu: string;
  descTr: string;
  prestigeScore: number;
}

export interface BossTrophyDef {
  bossKind: BossKind;
  name: string;
  realmLabel: string;
  phase: 1 | 2;
  accentColor: string;
  tierLabel: string;
  loreUz: string;
  loreEn: string;
}

export type SanctuaryRoomLevels = Record<SanctuaryRoomId, number>;

export const DEFAULT_SANCTUARY_ROOMS: SanctuaryRoomLevels = {
  hall: 1,
  armory: 0,
  trophy_vault: 0,
  forge: 0,
  observatory: 0,
  abyss_altar: 0,
};

export const SANCTUARY_ROOMS: SanctuaryRoomDef[] = [
  {
    id: 'hall',
    order: 0,
    maxLevel: 5,
    baseCost: 220,
    costStep: 260,
    accentColor: '#38bdf8',
    glowColor: '#0ea5e9',
    nameUz: 'Markaziy Aether Zali',
    nameEn: 'Central Aether Hall',
    nameRu: 'Центральный Зал Эфира',
    nameTr: 'Merkez Aether Salonu',
    descUz: 'Shaxsiy xonangiz yuragi — billur runalar doirasi atrofida jangovar quvvatni kuchaytiradi.',
    descEn: 'The glowing heart of your floating sanctuary, amplifying sword resonance.',
    descRu: 'Сердце вашего парящего убежища, усиливающее резонанс клинков.',
    descTr: 'Yüzen sığınağınızın kalbi — kılıç gücünü artırır.',
    bonusLabelUz: '+4% Qilich Zarari / Daraja',
    bonusLabelEn: '+4% Sword Damage / Lv',
    bonusLabelRu: '+4% Урон Меча / Ур.',
    bonusLabelTr: '+%4 Kılıç Hasarı / Sv.',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 4,
    perLevelCritPct: 0.5,
    perLevelDefensePct: 0,
  },
  {
    id: 'armory',
    order: 1,
    maxLevel: 5,
    baseCost: 260,
    costStep: 280,
    accentColor: '#60a5fa',
    glowColor: '#3b82f6',
    nameUz: 'Qilichlar Xazinasi',
    nameEn: 'Blade Pedestal Wing',
    nameRu: 'Зал Клинков',
    nameTr: 'Kılıç Galerisi Kanadı',
    descUz: 'Yig‘ilgan barcha qilichlaringiz billur ustunlarda namoyish etiladi va zarba hamda himoyani oshiradi.',
    descEn: 'Displays your forged swords on floating sapphire plinths, boosting defense & attack.',
    descRu: 'Демонстрирует ваши мечи на кристальных пьедесталах, усиливая атаку и защиту.',
    descTr: 'Topladığınız kılıçları safir kaidelerde sergiler, saldırı ve savunmayı artırır.',
    bonusLabelUz: '+2% Himoya & +3% Zarar / Daraja',
    bonusLabelEn: '+2% Defense & +3% Damage / Lv',
    bonusLabelRu: '+2% Защита и +3% Урон / Ур.',
    bonusLabelTr: '+%2 Savunma ve +%3 Hasar / Sv.',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 3,
    perLevelCritPct: 0,
    perLevelDefensePct: 2,
  },
  {
    id: 'trophy_vault',
    order: 2,
    maxLevel: 5,
    baseCost: 300,
    costStep: 320,
    accentColor: '#fbbf24',
    glowColor: '#f59e0b',
    nameUz: 'Boss Sovrinlar Darvozasi',
    nameEn: 'Trophy Archway Sanctum',
    nameRu: 'Арка Трофеев Боссов',
    nameTr: 'Boss Ganimet Kapısı',
    descUz: 'Yengilgan bosslarning oltin nishonlari saqlanadigan shimoliy darvoza — krit zarba kuchini oshiradi.',
    descEn: 'Northern gilded archway showcasing defeated boss trophies, sharpening critical strikes.',
    descRu: 'Северная золотая арка с трофеями поверженных боссов, повышающая шанс крита.',
    descTr: 'Yenilen boss ganimetlerini sergileyen kuzey kemeri — kritik vuruşu artırır.',
    bonusLabelUz: '+1.8% Krit Zarba & +3% Zarar / Daraja',
    bonusLabelEn: '+1.8% Crit & +3% Damage / Lv',
    bonusLabelRu: '+1.8% Крит и +3% Урон / Ур.',
    bonusLabelTr: '+%1.8 Kritik ve +%3 Hasar / Sv.',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 3,
    perLevelCritPct: 1.8,
    perLevelDefensePct: 0,
  },
  {
    id: 'forge',
    order: 3,
    maxLevel: 5,
    baseCost: 340,
    costStep: 340,
    accentColor: '#fb923c',
    glowColor: '#ea580c',
    nameUz: 'Billur Temirxona Qanoti',
    nameEn: 'Crystal Enchant Forge',
    nameRu: 'Кристальная Кузница',
    nameTr: 'Kristal Büyü Ocağı',
    descUz: 'Safiir kristallar olovi orqali G va K qilich mahoratlarining zarbasini oshiradi.',
    descEn: 'Channels sapphire crystal fire to amplify blade skill damage and precision.',
    descRu: 'Направляет пламя кристаллов для усиления навыков и точности клинка.',
    descTr: 'Safir kristal ateşiyle kılıç becerilerinin hasarını ve isabetini artırır.',
    bonusLabelUz: '+4% Zarar & +0.8% Krit / Daraja',
    bonusLabelEn: '+4% Damage & +0.8% Crit / Lv',
    bonusLabelRu: '+4% Урон и +0.8% Крит / Ур.',
    bonusLabelTr: '+%4 Hasar ve +%0.8 Kritik / Sv.',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 4,
    perLevelCritPct: 0.8,
    perLevelDefensePct: 0,
  },
  {
    id: 'observatory',
    order: 4,
    maxLevel: 5,
    baseCost: 420,
    costStep: 380,
    accentColor: '#a78bfa',
    glowColor: '#8b5cf6',
    nameUz: 'Oy-Yulduz Rasadxonasi',
    nameEn: 'Astral Crescent Shrine',
    nameRu: 'Лунное Святилище',
    nameTr: 'Astral Hilal Tapınağı',
    descUz: 'Oydan taraluvchi binafsha nur ostidagi xona — krit va himoya muvozanatini mustahkamlaydi.',
    descEn: 'Floating crescent moon shrine channeling violet starlight into crit and ward.',
    descRu: 'Парящий храм полумесяца, усиливающий критический удар и защиту.',
    descTr: 'Mor yıldız ışığıyla kritik vuruş ve savunmayı güçlendiren hilal tapınağı.',
    bonusLabelUz: '+1.5% Krit & +1.5% Himoya / Daraja',
    bonusLabelEn: '+1.5% Crit & +1.5% Defense / Lv',
    bonusLabelRu: '+1.5% Крит и +1.5% Защита / Ур.',
    bonusLabelTr: '+%1.5 Kritik ve +%1.5 Savunma / Sv.',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 2,
    perLevelCritPct: 1.5,
    perLevelDefensePct: 1.5,
  },
  {
    id: 'abyss_altar',
    order: 5,
    maxLevel: 5,
    baseCost: 560,
    costStep: 480,
    accentColor: '#f43f5e',
    glowColor: '#e11d48',
    nameUz: 'Astral Portal Qurbongohi',
    nameEn: 'Abyssal Ascension Altar',
    nameRu: 'Алтарь Возвышения Бездны',
    nameTr: 'Hiçlik Yükseliş Sunağı',
    descUz: 'Demon rankga chiqqan jangchilar bu yerda 2,000 olmos evaziga HP va MP ni +100 ga oshira oladilar!',
    descEn: 'Demon-rank masters can awaken +100 Max HP & +100 Max MP here for 2,000 diamonds!',
    descRu: 'Мастера ранга Demon могут пробудить здесь +100 HP и +100 MP за 2 000 алмазов!',
    descTr: 'Demon rütbeli ustalar burada 2.000 elmasla +100 HP & MP uyandırabilir!',
    bonusLabelUz: '+6% Zarar, +2% Himoya & Demon +100 HP/MP',
    bonusLabelEn: '+6% Damage, +2% Defense & Demon +100 HP/MP',
    bonusLabelRu: '+6% Урон, +2% Защита и Demon +100 HP/MP',
    bonusLabelTr: '+%6 Hasar, +%2 Savunma ve Demon +100 HP/MP',
    perLevelHp: 0,
    perLevelMp: 0,
    perLevelDamagePct: 6,
    perLevelCritPct: 1.5,
    perLevelDefensePct: 2,
  },
];

export const ARMORS: ArmorDef[] = [
  {
    id: 'aether_cloak',
    rarity: 'common',
    cost: 0,
    unlockHintUz: 'Boshlang‘ich Zirh (Bepul)',
    unlockHintEn: 'Starter Armor (Free)',
    nameUz: 'Aether Ritsar Libosi',
    nameEn: 'Aether Initiate Mantle',
    nameRu: 'Плащ Посвящённого Эфира',
    nameTr: 'Aether Başlangıç Pelerini',
    descUz: 'Kaelning kumush tolali ilk jangovar zirhi.',
    descEn: 'Kael’s silver-woven battle tunic reinforced against shadow strikes.',
    primaryColor: '#cbd5e1',
    secondaryColor: '#475569',
    glowColor: '#94a3b8',
    bonusHp: 12,
    bonusMp: 6,
    defensePct: 4,
    bonusDamage: 2,
  },
  {
    id: 'emerald_warden',
    rarity: 'uncommon',
    cost: 320,
    unlockHintUz: '320 ◆ bilan ochish',
    unlockHintEn: 'Unlock for 320 ◆',
    nameUz: 'Zumrad Qo‘riqchi Zirhi',
    nameEn: 'Emerald Warden Brigandine',
    nameRu: 'Изумрудная Броня Стража',
    nameTr: 'Zümrüt Muhafız Zırhı',
    descUz: 'Qadimiy o‘rmon ruhlari himoyasi bilan qoplangan yashil sovut.',
    descEn: 'Forest-runed plates steeped in living emerald vitality.',
    primaryColor: '#4ade80',
    secondaryColor: '#15803d',
    glowColor: '#22c55e',
    bonusHp: 26,
    bonusMp: 12,
    defensePct: 8,
    bonusDamage: 6,
  },
  {
    id: 'sapphire_aegis',
    rarity: 'rare',
    cost: 680,
    unlockHintUz: '680 ◆ bilan ochish',
    unlockHintEn: 'Unlock for 680 ◆',
    nameUz: 'Safiir Qalqon Sovuti',
    nameEn: 'Sapphire Aegis Cuirass',
    nameRu: 'Сапфировая Кираса Эгиды',
    nameTr: 'Safir Kalkan Zırhı',
    descUz: 'Billur tubsizlik sovug‘idan himoyalovchi moviy zirh.',
    descEn: 'Chiseled crystal-alloy armor that disperses arcane bursts.',
    primaryColor: '#60a5fa',
    secondaryColor: '#1d4ed8',
    glowColor: '#3b82f6',
    bonusHp: 42,
    bonusMp: 20,
    defensePct: 12,
    bonusDamage: 12,
  },
  {
    id: 'amethyst_vanguard',
    rarity: 'epic',
    cost: 1250,
    unlockHintUz: '1,250 ◆ bilan ochish',
    unlockHintEn: 'Unlock for 1,250 ◆',
    nameUz: 'Ametist Avangard Zirhi',
    nameEn: 'Amethyst Vanguard Plate',
    nameRu: 'Аметистовые Латы Авангарда',
    nameTr: 'Ametist Öncü Zırhı',
    descUz: 'Bo‘shliq nurlarini yutib oluvchi binafsha runik zirh.',
    descEn: 'Void-infused amethyst pauldrons built for relentless frontline clashes.',
    primaryColor: '#c084fc',
    secondaryColor: '#7e22ce',
    glowColor: '#a855f7',
    bonusHp: 62,
    bonusMp: 28,
    defensePct: 16,
    bonusDamage: 20,
  },
  {
    id: 'solar_archon',
    rarity: 'legendary',
    cost: 2200,
    unlockHintUz: '2,200 ◆ yoki Yutuq orqali',
    unlockHintEn: '2,200 ◆ or Achievement reward',
    nameUz: 'Quyosh Arxon Zirhi',
    nameEn: 'Solar Archon Battlegear',
    nameRu: 'Доспех Солнечного Архонта',
    nameTr: 'Güneş Arkon Zırhı',
    descUz: 'Oltin quyosh alangasida toblangan afsonaviy ritsar sovuti.',
    descEn: 'Radiant golden armor forged inside the Sunstone Ziggurat’s core.',
    primaryColor: '#fbbf24',
    secondaryColor: '#b45309',
    glowColor: '#f59e0b',
    bonusHp: 88,
    bonusMp: 38,
    defensePct: 21,
    bonusDamage: 32,
  },
  {
    id: 'starfire_valkyrie',
    rarity: 'mythic',
    cost: 3800,
    unlockHintUz: '3,800 ◆ yoki Yutuq orqali',
    unlockHintEn: '3,800 ◆ or Achievement reward',
    nameUz: 'Yulduz Valkiriyasi Zirhi',
    nameEn: 'Starfire Valkyrie Harness',
    nameRu: 'Мифическая Броня Валькирии',
    nameTr: 'Yıldızateşi Valkyrie Zırhı',
    descUz: 'Olovli qanotli naqshlar bilan bezatilgan Mythic jangovar qalqon.',
    descEn: 'Blazing mythic harness humming with twin starlight thrusters.',
    primaryColor: '#fb7185',
    secondaryColor: '#9f1239',
    glowColor: '#f43f5e',
    bonusHp: 118,
    bonusMp: 50,
    defensePct: 26,
    bonusDamage: 48,
  },
  {
    id: 'seraphic_celestia',
    rarity: 'divine',
    cost: 6200,
    unlockHintUz: '6,200 ◆ bilan ochish',
    unlockHintEn: 'Unlock for 6,200 ◆',
    nameUz: 'Ilohiy Serafim Zirhi',
    nameEn: 'Seraphic Celestial Regalia',
    nameRu: 'Божественные Доспехи Серафима',
    nameTr: 'İlahi Serafim Zırhı',
    descUz: 'Samoviy farishtalar nuri bilan o‘ralgan oq-oltin muqaddas zirh.',
    descEn: 'Sacred white-gold regalia radiating an unbroken celestial halo.',
    primaryColor: '#fef08a',
    secondaryColor: '#f59e0b',
    glowColor: '#fde047',
    bonusHp: 155,
    bonusMp: 65,
    defensePct: 31,
    bonusDamage: 70,
  },
  {
    id: 'abyssal_sovereign',
    rarity: 'demon',
    cost: 9200,
    unlockHintUz: '9,200 ◆ bilan ochish',
    unlockHintEn: 'Unlock for 9,200 ◆',
    nameUz: 'Jahannam Hukmdori Zirhi',
    nameEn: 'Abyssal Demonlord Carapace',
    nameRu: 'Панцирь Повелителя Бездны',
    nameTr: 'Cehennem Hükümdarı Zırhı',
    descUz: 'Qonli obsidian va abadiy olovdan yaratilgan eng qudratli zirh.',
    descEn: 'Forged from crimson obsidian and hellfire — the pinnacle of protection.',
    primaryColor: '#ef4444',
    secondaryColor: '#450a0a',
    glowColor: '#dc2626',
    bonusHp: 200,
    bonusMp: 85,
    defensePct: 36,
    bonusDamage: 98,
  },
];

export const SANCTUARY_DECORATIONS: SanctuaryDecorationDef[] = [
  {
    id: 'astral_brazier',
    cost: 160,
    roomId: 'hall',
    rarityColor: '#38bdf8',
    nameUz: 'Astral Mash’ala',
    nameEn: 'Astral Flame Brazier',
    nameRu: 'Астральная Жаровня',
    nameTr: 'Astral Alev Meşalesi',
    descUz: 'Zal kirishini moviy Aether alangasi bilan yoritadi.',
    descEn: 'Illuminates the entrance with perpetual sapphire Aether fire.',
    descRu: 'Освещает вход вечным сапфировым пламенем Эфира.',
    descTr: 'Girişi ebedi safir Aether aleviyle aydınlatır.',
    prestigeScore: 90,
  },
  {
    id: 'diamond_obelisk',
    cost: 340,
    roomId: 'observatory',
    rarityColor: '#67e8f9',
    nameUz: 'Olmos Obeliski',
    nameEn: 'Crystalline Diamond Obelisk',
    nameRu: 'Алмазный Обелиск',
    nameTr: 'Elmas Dikilitaş',
    descUz: 'Havoda aylanib turuvchi sof olmos kristalli ustun.',
    descEn: 'A hovering prism pillar pulsing with condensed Aether diamonds.',
    descRu: 'Парящий обелиск, пульсирующий чистой алмазной энергией.',
    descTr: 'Saf elmas enerjisiyle parlayan havada asılı kristal sütun.',
    prestigeScore: 130,
  },
  {
    id: 'crimson_banner',
    cost: 280,
    roomId: 'armory',
    rarityColor: '#f43f5e',
    nameUz: 'Qizil Jang Bayrog‘i',
    nameEn: 'Crimson Vanguard Banner',
    nameRu: 'Знамя Алого Авангарда',
    nameTr: 'Kızıl Öncü Sancağı',
    descUz: 'G‘alabalarni sharaflovchi oltin naqshli qizil bayroq.',
    descEn: 'Embroidered war standard honoring unbroken battle streaks.',
    descRu: 'Боевой штандарт с золотой вышивкой в честь великих побед.',
    descTr: 'Savaş zaferlerini onurlandıran altın işlemeli kızıl sancak.',
    prestigeScore: 110,
  },
  {
    id: 'golden_anvil',
    cost: 460,
    roomId: 'forge',
    rarityColor: '#fbbf24',
    nameUz: 'Oltin Sandon',
    nameEn: 'Solar Sovereign Anvil',
    nameRu: 'Солнечная Наковальня',
    nameTr: 'Güneş Örsü',
    descUz: 'Afsonaviy qilichlar charxlanadigan uchqunli oltin sandon.',
    descEn: 'A radiant anvil radiating golden sparks for blade mastery.',
    descRu: 'Сияющая наковальня, осыпающая золотыми искрами.',
    descTr: 'Kılıç ustalığı için altın kıvılcımlar saçan parlak örs.',
    prestigeScore: 150,
  },
  {
    id: 'runic_fountain',
    cost: 520,
    roomId: 'hall',
    rarityColor: '#22d3ee',
    nameUz: 'Runik Favvora',
    nameEn: 'Mana Wellspring Fountain',
    nameRu: 'Рунический Источник Маны',
    nameTr: 'Rünik Mana Çeşmesi',
    descUz: 'Shaffof Aether oqimi bilan to‘lib toshuvchi muqaddas favvora.',
    descEn: 'Overflowing basin of luminous Aether restoring clarity.',
    descRu: 'Священный фонтан, струящий светящийся Эфир.',
    descTr: 'Işıltılı Aether enerjisi akan kutsal rünik çeşme.',
    prestigeScore: 165,
  },
  {
    id: 'celestial_orrery',
    cost: 760,
    roomId: 'observatory',
    rarityColor: '#c084fc',
    nameUz: 'Samoviy Sayyoralar Shari',
    nameEn: 'Celestial Astral Orrery',
    nameRu: 'Небесная Армиллярная Сфера',
    nameTr: 'Göksel Astral Küre',
    descUz: '22 ta dunyoning harakatini aks ettiruvchi aylanma yulduz mexanizmi.',
    descEn: 'Spinning gyroscopic astrolabe tracking every Aether and Hell realm.',
    descRu: 'Вращающаяся астролябия, отображающая орбиты всех 22 миров.',
    descTr: 'Tüm Aether ve Cehennem dünyalarını gösteren dönen gök küresi.',
    prestigeScore: 210,
  },
  {
    id: 'seraph_statue',
    cost: 950,
    roomId: 'trophy_vault',
    rarityColor: '#fef08a',
    nameUz: 'Farishta Haykali',
    nameEn: 'Seraph Guardian Statue',
    nameRu: 'Статуя Хранителя Серафима',
    nameTr: 'Serafim Muhafız Heykeli',
    descUz: 'Muqaddas qanotlari yoyilgan nurlanuvchi marmar haykal.',
    descEn: 'Luminous winged marble guardian watching over your trophies.',
    descRu: 'Сияющая мраморная статуя крылатого стража трофеев.',
    descTr: 'Ganimetlerinizi koruyan kanatlı mermer muhafız heykeli.',
    prestigeScore: 250,
  },
  {
    id: 'demon_gate_arch',
    cost: 1200,
    roomId: 'abyss_altar',
    rarityColor: '#fb7185',
    nameUz: 'Jahannam Shoxli Darvozasi',
    nameEn: 'Abyssal Horned Archway',
    nameRu: 'Рогатая Арка Бездны',
    nameTr: 'Hiçlik Boynuzlu Kemeri',
    descUz: 'Shoxli obsidian ustunlar va olovli portallar bilan bezatilgan arka.',
    descEn: 'Horned obsidian gateway crackling with controlled crimson lightning.',
    descRu: 'Обсидиановые врата с рогами и багровыми молниями.',
    descTr: 'Kızıl şimşeklerle parlayan boynuzlu obsidyen kemer.',
    prestigeScore: 300,
  },
  {
    id: 'void_monolith',
    cost: 1450,
    roomId: 'abyss_altar',
    rarityColor: '#a855f7',
    nameUz: 'Bo‘shliq Monoliti',
    nameEn: 'Eclipsed Void Monolith',
    nameRu: 'Монолит Затмения Бездны',
    nameTr: 'Hiçlik Tutulması Monoliti',
    descUz: 'Yulduzli tutilish halqasini ushlab turuvchi sirli qora tosh.',
    descEn: 'Levitating dark shard orbiting an eclipsed violet singularity.',
    descRu: 'Парящий чёрный осколок вокруг фиолетовой сингулярности.',
    descTr: 'Mor tekillik yörüngesinde süzülen kadim karanlık taş.',
    prestigeScore: 340,
  },
  {
    id: 'eternal_crown_throne',
    cost: 2400,
    achievementRequired: 'imp_abyssal_conqueror',
    roomId: 'trophy_vault',
    rarityColor: '#ef4444',
    nameUz: 'Abadiy Demon Taxti',
    nameEn: 'Demonbane Sovereign Throne',
    nameRu: 'Трон Покорителя Демонов',
    nameTr: 'İbliskıran Hükümdar Tahtı',
    descUz: 'Eng qiyin Impossible yutuqni bajargan mutlaq g‘oliblar uchun taxt.',
    descEn: 'Supreme obsidian-crimson throne unlocked by conquering the Impossible feat.',
    descRu: 'Высший трон за выполнение сложнейшего Невозможного достижения.',
    descTr: 'İmkansız başarımı tamamlayan mutlak fatihler için yüce taht.',
    prestigeScore: 550,
  },
];

export const BOSS_TROPHIES: BossTrophyDef[] = [
  { bossKind: 'chain_warden', name: 'Chain Warden', realmLabel: 'World 1', phase: 1, accentColor: '#4ade80', tierLabel: 'Sentinel', loreUz: 'Zumrad darvozaning zanjirband qo‘riqchisi.', loreEn: 'Lord of the Overgrown Bastion.' },
  { bossKind: 'ruins_sentinel', name: 'Ruins Sentinel', realmLabel: 'World 2', phase: 1, accentColor: '#fbbf24', tierLabel: 'Colossus', loreUz: 'Quyoshli Zigguratning oltin haykali.', loreEn: 'Solar Colossus of the Ziggurat.' },
  { bossKind: 'portal_keeper', name: 'Portal Keeper', realmLabel: 'World 3', phase: 1, accentColor: '#60a5fa', tierLabel: 'Rift Weaver', loreUz: 'Safiir yoriqlar hukmdori.', loreEn: 'Weaver of the Sapphire Rift.' },
  { bossKind: 'vorthak_core', name: 'Vorthak, Core Sovereign', realmLabel: 'World 4', phase: 1, accentColor: '#22d3ee', tierLabel: 'Core Sovereign', loreUz: 'Qonli tosh qal’asining kristall yadroli hukmdori.', loreEn: 'Astral Reactor of Bloodstone Keep.' },
  { bossKind: 'yggdrasil', name: 'Yggdrassil', realmLabel: 'World 5', phase: 1, accentColor: '#a855f7', tierLabel: 'Elder Ent', loreUz: 'Qadimiy shom daraxtining ruhi.', loreEn: 'Elder Ent of Twilight.' },
  { bossKind: 'chimera', name: 'Crystal Chimera', realmLabel: 'World 6', phase: 1, accentColor: '#e879f9', tierLabel: 'Abomination', loreUz: 'Alkimyogar laboratoriyasining uch boshli mahluqi.', loreEn: 'Abomination of the Hex Vault.' },
  { bossKind: 'timekeeper', name: 'The Timekeeper', realmLabel: 'World 7', phase: 1, accentColor: '#f59e0b', tierLabel: 'Chronomancer', loreUz: 'Abadiy soat g‘ildiraklari qo‘riqchisi.', loreEn: 'Warden of Eternal Gears.' },
  { bossKind: 'plague_leviathan', name: 'Plague Leviathan', realmLabel: 'World 8', phase: 1, accentColor: '#a3e635', tierLabel: 'Wyrm', loreUz: 'Zaharli nekropol ajdahosi.', loreEn: 'Dread Wyrm of the Sump.' },
  { bossKind: 'dread_captain', name: 'Admiral Vane', realmLabel: 'World 9', phase: 1, accentColor: '#fb923c', tierLabel: 'Admiral', loreUz: 'Qizil bo‘ron floti qo‘mondoni.', loreEn: 'Scourge of the Crimson Gale.' },
  { bossKind: 'sandstone_golem', name: 'Solar Golem', realmLabel: 'World 10', phase: 1, accentColor: '#fde047', tierLabel: 'Warden', loreUz: 'Oltin ma’badning so‘nggi posboni.', loreEn: 'Sanctum Guardian of Eternity.' },
  { bossKind: 'malakor', name: 'Astral Emperor Malakor', realmLabel: 'Secret World', phase: 1, accentColor: '#c084fc', tierLabel: 'Emperor', loreUz: 'Yulduzli ibodatxonaning yashirin imperatori.', loreEn: 'Secret Sovereign of Starlight Sanctuary.' },
  { bossKind: 'brimstone_warden', name: 'Brimstone Warden', realmLabel: 'Hell 1', phase: 2, accentColor: '#f97316', tierLabel: 'Hell Warden', loreUz: 'Olovli darvoza posboni.', loreEn: 'Keeper of Brimstone Gates.' },
  { bossKind: 'ash_reaper', name: 'Ash Reaper', realmLabel: 'Hell 2', phase: 2, accentColor: '#94a3b8', tierLabel: 'Reaper', loreUz: 'Kul sahrosi o‘roqchisi.', loreEn: 'Harvester of Cinder Wastes.' },
  { bossKind: 'crimson_archfiend', name: 'Crimson Archfiend', realmLabel: 'Hell 3', phase: 2, accentColor: '#e11d48', tierLabel: 'Archfiend', loreUz: 'Qon daryolari arxidemani.', loreEn: 'Lord of the Scarlet Bloodtide.' },
  { bossKind: 'void_serpent_lord', name: 'Void Serpent Lord', realmLabel: 'Hell 4', phase: 2, accentColor: '#a855f7', tierLabel: 'Serpent', loreUz: 'Bo‘shliq chohining ilon hukmdori.', loreEn: 'Sovereign of the Hollow Abyss.' },
  { bossKind: 'magma_colossus', name: 'Magma Colossus', realmLabel: 'Hell 5', phase: 2, accentColor: '#fb923c', tierLabel: 'Colossus', loreUz: 'Eritilgan magma devoni.', loreEn: 'Behemoth of Molten Depths.' },
  { bossKind: 'chain_sovereign', name: 'Chain Sovereign', realmLabel: 'Hell 6', phase: 2, accentColor: '#ef4444', tierLabel: 'Sovereign', loreUz: 'Jahannam zanjirlarining shohi.', loreEn: 'Tyrant of Infernal Shackles.' },
  { bossKind: 'hellforge_titan', name: 'Hellforge Titan', realmLabel: 'Hell 7', phase: 2, accentColor: '#f59e0b', tierLabel: 'Titan', loreUz: 'Do‘zax temirxonasi devori.', loreEn: 'Forgemaster of Eternal Flame.' },
  { bossKind: 'seraphiel_fallen', name: 'Seraphiel, Fallen Seraph', realmLabel: 'Hell 8', phase: 2, accentColor: '#c084fc', tierLabel: 'Fallen Seraph', loreUz: 'Olti qanotli zulmat farishtasi.', loreEn: 'Six-Winged Sovereign of Dread.' },
  { bossKind: 'malgrath_abyssblade', name: 'Malgrath, Abyssblade', realmLabel: 'Hell 9', phase: 2, accentColor: '#e879f9', tierLabel: 'Abyssblade', loreUz: 'Bo‘shliq qilichli qora monarx.', loreEn: 'Shadow Monarch of the Void Greatsword.' },
  { bossKind: 'drakthar_hydra', name: 'Drakthar, Tri-Headed Hydra', realmLabel: 'Hell 10', phase: 2, accentColor: '#f97316', tierLabel: 'Pyre Hydra', loreUz: 'Uch boshli jahannam olov ajdahosi.', loreEn: 'Pyre Dragon of the Eternal Inferno.' },
  { bossKind: 'hell_emperor', name: 'Azrathor, Hell Emperor', realmLabel: 'Secret Hell', phase: 2, accentColor: '#ef4444', tierLabel: 'Supreme Emperor', loreUz: 'Qizil Taxtning mutlaq Jahannam Imperatori.', loreEn: 'Supreme Hell Emperor of the Crimson Throne.' },
];

export type SanctuaryBlessingId = 'wellspring' | 'hearth' | 'library' | 'forge';

export interface SanctuaryBlessingDef {
  id: SanctuaryBlessingId;
  durationMs: number;
  accentColor: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
  effectUz: string;
  effectEn: string;
  effectRu: string;
  effectTr: string;
}

export const SANCTUARY_BLESSING_DURATION_MS = 10 * 60 * 1000; // 10 minutes in real levels

export const SANCTUARY_BLESSINGS: SanctuaryBlessingDef[] = [
  {
    id: 'wellspring',
    durationMs: SANCTUARY_BLESSING_DURATION_MS,
    accentColor: '#22d3ee',
    nameUz: 'Aether Favvorasi Duosi',
    nameEn: 'Wellspring Flow',
    nameRu: 'Поток Источника',
    nameTr: 'Çeşme Akışı',
    effectUz: '+2.5 MP/s tiklanish · -15% Dash kutish',
    effectEn: '+2.5 MP/s Regen · -15% Dash Cooldown',
    effectRu: '+2.5 MP/с реген · -15% откат рывка',
    effectTr: '+2.5 MP/sn Yenileme · -%15 Atılma Bekleme',
  },
  {
    id: 'hearth',
    durationMs: SANCTUARY_BLESSING_DURATION_MS,
    accentColor: '#fb923c',
    nameUz: 'Kamin Hayot Issiqligi',
    nameEn: 'Hearth Vitality',
    nameRu: 'Тепло Очага',
    nameTr: 'Şömine Canlılığı',
    effectUz: '+1.8 HP/s tiklanish · Har o‘ldirishda +4 HP',
    effectEn: '+1.8 HP/s Regen · +4 HP on Kill',
    effectRu: '+1.8 HP/с реген · +4 HP за убийство',
    effectTr: '+1.8 HP/sn Yenileme · Öldürmede +4 HP',
  },
  {
    id: 'library',
    durationMs: SANCTUARY_BLESSING_DURATION_MS,
    accentColor: '#e879f9',
    nameUz: 'Kutubxona Zakovati',
    nameEn: "Scholar's Insight",
    nameRu: 'Мудрость Библиотеки',
    nameTr: 'Kütüphane Bilgeliği',
    effectUz: '+10% Krit · Bosslarga +15% Zarar',
    effectEn: '+10% Crit Chance · +15% Boss Damage',
    effectRu: '+10% Крит · +15% Урон по боссам',
    effectTr: '+%10 Kritik · Bosslara +%15 Hasar',
  },
  {
    id: 'forge',
    durationMs: SANCTUARY_BLESSING_DURATION_MS,
    accentColor: '#fbbf24',
    nameUz: 'Temirxona Olov Ruhi',
    nameEn: 'Forge Overdrive',
    nameRu: 'Жар Кузницы',
    nameTr: 'Ocak Alevi',
    effectUz: '+15% Barcha Zarar · +25% Olmos bonus',
    effectEn: '+15% All Damage · +25% Diamond Drop Chance',
    effectRu: '+15% Урон · +25% Шанс алмазов',
    effectTr: '+%15 Hasar · +%25 Elmas Şansı',
  },
];

export type ActiveSanctuaryBlessings = Partial<Record<SanctuaryBlessingId, number>>;

export function getMaxActiveBlessings(rooms: SanctuaryRoomLevels): number {
  const hallLv = Math.max(1, rooms.hall ?? 1);
  if (hallLv >= 4) return 4;
  if (hallLv >= 3) return 3;
  if (hallLv >= 2) return 2;
  return 1;
}

export interface TrainingCrystalBountyDef {
  id: string;
  metric: 'combo' | 'peakHit' | 'totalDamage';
  target: number;
  rewardDiamonds: number;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
}

export const TRAINING_CRYSTAL_BOUNTIES: TrainingCrystalBountyDef[] = [
  {
    id: 'crystal_combo_10',
    metric: 'combo',
    target: 10,
    rewardDiamonds: 25,
    nameUz: '10x Kombo Zanjiri',
    nameEn: '10x Crystal Combo',
    nameRu: 'Комбо 10x по кристаллу',
    nameTr: '10x Kristal Kombo',
  },
  {
    id: 'crystal_hit_150',
    metric: 'peakHit',
    target: 150,
    rewardDiamonds: 40,
    nameUz: '150+ Kuchli Zarba',
    nameEn: '150+ Heavy Strike',
    nameRu: 'Удар 150+ урона',
    nameTr: '150+ Güçlü Vuruş',
  },
  {
    id: 'crystal_combo_25',
    metric: 'combo',
    target: 25,
    rewardDiamonds: 65,
    nameUz: '25x Ustoz Kombosi',
    nameEn: '25x Master Combo',
    nameRu: 'Мастер-комбо 25x',
    nameTr: '25x Usta Kombo',
  },
  {
    id: 'crystal_dmg_2500',
    metric: 'totalDamage',
    target: 2500,
    rewardDiamonds: 80,
    nameUz: '2,500 Jami Mashq Zarari',
    nameEn: '2,500 Total Crystal Damage',
    nameRu: '2 500 суммарного урона',
    nameTr: '2.500 Toplam Eğitim Hasarı',
  },
  {
    id: 'crystal_hit_500',
    metric: 'peakHit',
    target: 500,
    rewardDiamonds: 110,
    nameUz: '500+ Halokatli Zarba',
    nameEn: '500+ Shattering Blow',
    nameRu: 'Сокрушительный удар 500+',
    nameTr: '500+ Yıkıcı Darbe',
  },
];

export interface SanctuaryBonuses {
  bonusHp: number;
  bonusMp: number;
  bonusDamageFlat: number;
  bonusDamagePct: number;
  bonusCritPct: number;
  defensePct: number;
  totalRoomLevel: number;
  equippedArmorId: string;
  hpRegenPerSec: number;
  mpRegenPerSec: number;
  dashCooldownMult: number;
  bossDamagePct: number;
  lifeOnKill: number;
  diamondBonusChancePct: number;
  activeBlessings: SanctuaryBlessingId[];
}

export function sanitizeSanctuaryRooms(raw: unknown): SanctuaryRoomLevels {
  const out: SanctuaryRoomLevels = { ...DEFAULT_SANCTUARY_ROOMS };
  if (raw && typeof raw === 'object') {
    const rec = raw as Record<string, unknown>;
    for (const r of SANCTUARY_ROOMS) {
      const val = Number(rec[r.id]);
      if (Number.isFinite(val)) {
        const minLv = r.id === 'hall' ? 1 : 0;
        out[r.id] = Math.max(minLv, Math.min(r.maxLevel, Math.floor(val)));
      }
    }
  }
  return out;
}

export function getRoomUpgradeCost(room: SanctuaryRoomDef, currentLevel: number): number {
  if (currentLevel >= room.maxLevel) return 0;
  return room.baseCost + currentLevel * room.costStep;
}

export function getArmorById(id: string | undefined): ArmorDef {
  return ARMORS.find((a) => a.id === id) ?? ARMORS[0];
}

export const DEMON_VITALITY_COST = 2000;
export const DEMON_VITALITY_BONUS = 100;

export function computeSanctuaryBonuses(
  rooms: SanctuaryRoomLevels,
  ownedDecorationsCount: number,
  defeatedBossesCount: number,
  demonVitalityUnlocked = false,
  equippedArmorId = 'aether_cloak',
  activeBlessingsMap: ActiveSanctuaryBlessings = {},
  nowMs = Date.now()
): SanctuaryBonuses {
  // Normal HP & MP stay strictly 100 unless Demon Rank + 2,000 Diamonds Vitality Ritual is unlocked
  const bonusHp = demonVitalityUnlocked ? DEMON_VITALITY_BONUS : 0;
  const bonusMp = demonVitalityUnlocked ? DEMON_VITALITY_BONUS : 0;
  const armor = getArmorById(equippedArmorId);

  let bonusDamagePct = 0;
  let bonusCritPct = Math.min(6, defeatedBossesCount * 0.25);
  let defensePct = armor.defensePct;
  let totalRoomLevel = 0;

  for (const r of SANCTUARY_ROOMS) {
    const lv = rooms[r.id] ?? 0;
    totalRoomLevel += lv;
    bonusDamagePct += lv * r.perLevelDamagePct;
    bonusCritPct += lv * r.perLevelCritPct;
    defensePct += lv * r.perLevelDefensePct;
  }

  // Ornaments lend subtle combat power (+1.0% damage per decoration)
  bonusDamagePct += Math.round(ownedDecorationsCount * 1.0);

  // Armor passive utility (HP/MP caps remain locked at 100/+100; armor channels regeneration & haste instead)
  let hpRegenPerSec = Number((armor.bonusHp * 0.008).toFixed(2));
  let mpRegenPerSec = Number((0.4 + armor.bonusMp * 0.025 + (rooms.observatory ?? 0) * 0.35).toFixed(2));
  let dashCooldownMult = Math.max(0.75, 1 - (rooms.hall ?? 1) * 0.025);
  let bossDamagePct = Math.min(35, defeatedBossesCount * 1.2 + (rooms.trophy_vault ?? 0) * 3);
  let lifeOnKill = rooms.armory > 0 ? Math.floor(rooms.armory / 2) : 0;
  let diamondBonusChancePct = Math.min(45, (rooms.observatory ?? 0) * 4 + ownedDecorationsCount * 2);

  const activeBlessings: SanctuaryBlessingId[] = [];
  for (const bDef of SANCTUARY_BLESSINGS) {
    const exp = activeBlessingsMap[bDef.id];
    if (typeof exp === 'number' && exp > nowMs) {
      activeBlessings.push(bDef.id);
    }
  }

  if (activeBlessings.includes('wellspring')) {
    mpRegenPerSec += 2.5;
    dashCooldownMult = Math.max(0.65, dashCooldownMult - 0.15);
  }
  if (activeBlessings.includes('hearth')) {
    hpRegenPerSec += 1.8;
    lifeOnKill += 4;
  }
  if (activeBlessings.includes('library')) {
    bonusCritPct += 10;
    bossDamagePct += 15;
  }
  if (activeBlessings.includes('forge')) {
    bonusDamagePct += 15;
    diamondBonusChancePct += 25;
  }

  return {
    bonusHp,
    bonusMp,
    bonusDamageFlat: armor.bonusDamage,
    bonusDamagePct: Math.min(115, Math.round(bonusDamagePct)),
    bonusCritPct: Math.min(45, Number(bonusCritPct.toFixed(1))),
    defensePct: Math.min(65, Math.round(defensePct)),
    totalRoomLevel,
    equippedArmorId: armor.id,
    hpRegenPerSec: Number(hpRegenPerSec.toFixed(2)),
    mpRegenPerSec: Number(mpRegenPerSec.toFixed(2)),
    dashCooldownMult: Number(dashCooldownMult.toFixed(2)),
    bossDamagePct: Math.round(bossDamagePct),
    lifeOnKill,
    diamondBonusChancePct: Math.min(75, Math.round(diamondBonusChancePct)),
    activeBlessings,
  };
}

export type SwordCollectionId =
  | 'col_common'
  | 'col_uncommon'
  | 'col_rare'
  | 'col_epic'
  | 'col_legendary'
  | 'col_mythic'
  | 'col_immortal'
  | 'col_divine'
  | 'col_demon';

export interface SwordCollectionDisplayDef {
  id: SwordCollectionId;
  index: number;
  roman: string;
  rarities: Array<'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'mythic' | 'immortal' | 'divine' | 'demon'>;
  vx: number;
  vy: number;
  primaryColor: string;
  trimColor: string;
  glowColor: string;
  nameUz: string;
  nameEn: string;
  nameRu: string;
  nameTr: string;
}

// 9 separate rarity Sword Collection Galleries arranged symmetrically inside the Walled Sanctuary Citadel
export const SWORD_COLLECTIONS_9: SwordCollectionDisplayDef[] = [
  {
    id: 'col_common',
    index: 1,
    roman: 'I',
    rarities: ['common'],
    vx: -0.45,
    vy: -0.07,
    primaryColor: '#cbd5e1',
    trimColor: '#475569',
    glowColor: '#94a3b8',
    nameUz: 'Temir & Kul Kolleksiyasi',
    nameEn: 'Common Gallery',
    nameRu: 'Коллекция Обычных',
    nameTr: 'Yaygın Koleksiyon',
  },
  {
    id: 'col_uncommon',
    index: 2,
    roman: 'II',
    rarities: ['uncommon'],
    vx: -0.46,
    vy: 0.17,
    primaryColor: '#4ade80',
    trimColor: '#15803d',
    glowColor: '#22c55e',
    nameUz: 'Zumrad Kolleksiyasi',
    nameEn: 'Uncommon Gallery',
    nameRu: 'Изумрудная Галерея',
    nameTr: 'Zümrüt Koleksiyonu',
  },
  {
    id: 'col_rare',
    index: 3,
    roman: 'III',
    rarities: ['rare'],
    vx: -0.39,
    vy: 0.41,
    primaryColor: '#38bdf8',
    trimColor: '#1d4ed8',
    glowColor: '#0ea5e9',
    nameUz: 'Safir Muz Kolleksiyasi',
    nameEn: 'Rare Gallery',
    nameRu: 'Сапфировая Галерея',
    nameTr: 'Nadir Safir Galerisi',
  },
  {
    id: 'col_epic',
    index: 4,
    roman: 'IV',
    rarities: ['epic'],
    vx: -0.21,
    vy: 0.54,
    primaryColor: '#c084fc',
    trimColor: '#7e22ce',
    glowColor: '#a855f7',
    nameUz: 'Ametist Bo‘shliq Kolleksiyasi',
    nameEn: 'Epic Gallery',
    nameRu: 'Эпическая Галерея',
    nameTr: 'Destansı Galeri',
  },
  {
    id: 'col_legendary',
    index: 5,
    roman: 'V',
    rarities: ['legendary'],
    vx: 0.45,
    vy: -0.07,
    primaryColor: '#fbbf24',
    trimColor: '#b45309',
    glowColor: '#f59e0b',
    nameUz: 'Quyosh Oltin Kolleksiyasi',
    nameEn: 'Legendary Gallery',
    nameRu: 'Легендарная Галерея',
    nameTr: 'Efsanevi Galeri',
  },
  {
    id: 'col_mythic',
    index: 6,
    roman: 'VI',
    rarities: ['mythic'],
    vx: 0.46,
    vy: 0.17,
    primaryColor: '#fb7185',
    trimColor: '#be123c',
    glowColor: '#f43f5e',
    nameUz: 'Yulduz Olovi Kolleksiyasi',
    nameEn: 'Mythic Gallery',
    nameRu: 'Мифическая Галерея',
    nameTr: 'Mitik Galeri',
  },
  {
    id: 'col_immortal',
    index: 7,
    roman: 'VII',
    rarities: ['immortal'],
    vx: 0.39,
    vy: 0.41,
    primaryColor: '#67e8f9',
    trimColor: '#0e7490',
    glowColor: '#22d3ee',
    nameUz: 'Abadiy Yulduz Kolleksiyasi',
    nameEn: 'Immortal Gallery',
    nameRu: 'Галерея Бессмертных',
    nameTr: 'Ölümsüzler Galerisi',
  },
  {
    id: 'col_divine',
    index: 8,
    roman: 'VIII',
    rarities: ['divine'],
    vx: 0.21,
    vy: 0.54,
    primaryColor: '#fef08a',
    trimColor: '#d97706',
    glowColor: '#fde047',
    nameUz: 'Ilohiy Nur (Divine) Kolleksiyasi',
    nameEn: 'Divine Aureole Gallery',
    nameRu: 'Божественная Галерея',
    nameTr: 'İlahi Işık Galerisi',
  },
  {
    id: 'col_demon',
    index: 9,
    roman: 'IX',
    rarities: ['demon'],
    vx: 0,
    vy: -0.34,
    primaryColor: '#f43f5e',
    trimColor: '#7f1d1d',
    glowColor: '#e11d48',
    nameUz: 'Jahannam Demon Kolleksiyasi',
    nameEn: 'Demon Abyss Gallery',
    nameRu: 'Галерея Бездны',
    nameTr: 'İblis Koleksiyonu',
  },
];

