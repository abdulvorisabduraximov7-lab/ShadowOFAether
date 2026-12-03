import type { LanguageCode } from './i18n';
import type { MagicFxKind } from './types';

export type PlayerRaceId = 'angel' | 'demon' | 'hybrid' | 'shadow';
export type RaceSkillKey = 'Q' | 'F' | 'E' | 'R';

export const RACE_ORDER: PlayerRaceId[] = ['angel', 'demon', 'hybrid', 'shadow'];
export const RACE_UNLOCK_COST = 1;
export const RACE_CHANGE_COST = 1000;

export interface RacePassiveDef {
  id: string;
  name: string;
  desc: string;
  icon: 'cross' | 'heart' | 'wing' | 'flame' | 'skull' | 'rage' | 'yinyang' | 'adapt' | 'infinity' | 'vortex' | 'eye' | 'aura';
}

export interface RaceSkillDef {
  key: RaceSkillKey;
  id: string;
  name: string;
  desc: string;
  isUltimate: boolean;
  cooldown: number;
  mpCost: number;
  fxKind: MagicFxKind;
  color: string;
  accentColor: string;
}

export interface RaceThemePalette {
  primary: string;
  secondary: string;
  glow: string;
  darkBg: string;
  borderHex: string;
  textClass: string;
  borderClass: string;
  cardGradient: string;
  crestBg: string;
}

export interface RaceDef {
  id: PlayerRaceId;
  name: string;
  tagline: string;
  summary: string;
  keyFeatures: [string, string, string];
  palette: RaceThemePalette;
  passives: [RacePassiveDef, RacePassiveDef, RacePassiveDef];
  skills: Record<RaceSkillKey, RaceSkillDef>;
}

interface LocalizedRaceText {
  name: string;
  tagline: string;
  summary: string;
  keyFeatures: [string, string, string];
  passives: [
    { name: string; desc: string },
    { name: string; desc: string },
    { name: string; desc: string }
  ];
  skills: Record<RaceSkillKey, { name: string; desc: string }>;
}

const BASE_RACES: Record<PlayerRaceId, Omit<RaceDef, 'name' | 'tagline' | 'summary' | 'keyFeatures' | 'passives' | 'skills'> & {
  passivesMeta: [Pick<RacePassiveDef, 'id' | 'icon'>, Pick<RacePassiveDef, 'id' | 'icon'>, Pick<RacePassiveDef, 'id' | 'icon'>];
  skillsMeta: Record<RaceSkillKey, Omit<RaceSkillDef, 'name' | 'desc'>>;
}> = {
  angel: {
    id: 'angel',
    palette: {
      primary: '#fbbf24',
      secondary: '#fef3c7',
      glow: '#fde047',
      darkBg: '#1c1406',
      borderHex: '#f59e0b',
      textClass: 'text-amber-200',
      borderClass: 'border-amber-400/75',
      cardGradient: 'from-[#2f2008]/95 via-[#181209]/96 to-[#0b0907]/98',
      crestBg: 'from-amber-400/30 via-yellow-200/15 to-amber-900/40',
    },
    passivesMeta: [
      { id: 'holy_resistance', icon: 'cross' },
      { id: 'blessing_aura', icon: 'heart' },
      { id: 'divine_grace', icon: 'wing' },
    ],
    skillsMeta: {
      Q: {
        key: 'Q',
        id: 'holy_strike',
        isUltimate: false,
        cooldown: 2.8,
        mpCost: 12,
        fxKind: 'angel_holy_strike',
        color: '#fde047',
        accentColor: '#ffffff',
      },
      F: {
        key: 'F',
        id: 'divine_shield',
        isUltimate: false,
        cooldown: 8.0,
        mpCost: 20,
        fxKind: 'angel_divine_shield',
        color: '#fbbf24',
        accentColor: '#fef9c3',
      },
      E: {
        key: 'E',
        id: 'holy_heal',
        isUltimate: false,
        cooldown: 9.0,
        mpCost: 24,
        fxKind: 'angel_holy_heal',
        color: '#4ade80',
        accentColor: '#fef08a',
      },
      R: {
        key: 'R',
        id: 'angels_grace',
        isUltimate: true,
        cooldown: 22.0,
        mpCost: 42,
        fxKind: 'angel_grace_ult',
        color: '#fde047',
        accentColor: '#fffbeb',
      },
    },
  },
  demon: {
    id: 'demon',
    palette: {
      primary: '#f43f5e',
      secondary: '#fb923c',
      glow: '#ef4444',
      darkBg: '#1c050a',
      borderHex: '#e11d48',
      textClass: 'text-rose-200',
      borderClass: 'border-rose-500/75',
      cardGradient: 'from-[#330812]/95 via-[#1a050b]/96 to-[#0a0205]/98',
      crestBg: 'from-rose-600/35 via-red-500/20 to-rose-950/50',
    },
    passivesMeta: [
      { id: 'demonic_power', icon: 'flame' },
      { id: 'life_steal', icon: 'skull' },
      { id: 'rage_form', icon: 'rage' },
    ],
    skillsMeta: {
      Q: {
        key: 'Q',
        id: 'demon_slash',
        isUltimate: false,
        cooldown: 2.6,
        mpCost: 12,
        fxKind: 'demon_slash_wave',
        color: '#e11d48',
        accentColor: '#fb923c',
      },
      F: {
        key: 'F',
        id: 'hellfire',
        isUltimate: false,
        cooldown: 7.5,
        mpCost: 22,
        fxKind: 'demon_hellfire_erupt',
        color: '#f97316',
        accentColor: '#dc2626',
      },
      E: {
        key: 'E',
        id: 'shadow_dash',
        isUltimate: false,
        cooldown: 5.0,
        mpCost: 15,
        fxKind: 'demon_shadow_dash_fx',
        color: '#be123c',
        accentColor: '#fb7185',
      },
      R: {
        key: 'R',
        id: 'demonic_form',
        isUltimate: true,
        cooldown: 22.0,
        mpCost: 42,
        fxKind: 'demon_form_ult',
        color: '#f43f5e',
        accentColor: '#f97316',
      },
    },
  },
  hybrid: {
    id: 'hybrid',
    palette: {
      primary: '#a855f7',
      secondary: '#fde047',
      glow: '#c084fc',
      darkBg: '#140c28',
      borderHex: '#9333ea',
      textClass: 'text-purple-100',
      borderClass: 'border-purple-400/75',
      cardGradient: 'from-[#281446]/95 via-[#150d28]/96 to-[#090713]/98',
      crestBg: 'from-amber-400/25 via-fuchsia-500/25 to-indigo-950/50',
    },
    passivesMeta: [
      { id: 'dual_nature', icon: 'yinyang' },
      { id: 'adaptive_body', icon: 'adapt' },
      { id: 'fusion_core', icon: 'infinity' },
    ],
    skillsMeta: {
      Q: {
        key: 'Q',
        id: 'dual_strike',
        isUltimate: false,
        cooldown: 2.7,
        mpCost: 12,
        fxKind: 'hybrid_dual_strike',
        color: '#c084fc',
        accentColor: '#fde047',
      },
      F: {
        key: 'F',
        id: 'fusion_shield',
        isUltimate: false,
        cooldown: 8.0,
        mpCost: 22,
        fxKind: 'hybrid_fusion_shield',
        color: '#e879f9',
        accentColor: '#fde047',
      },
      E: {
        key: 'E',
        id: 'balance_aura',
        isUltimate: false,
        cooldown: 9.5,
        mpCost: 24,
        fxKind: 'hybrid_balance_aura',
        color: '#38bdf8',
        accentColor: '#c084fc',
      },
      R: {
        key: 'R',
        id: 'fusion_blast',
        isUltimate: true,
        cooldown: 21.0,
        mpCost: 42,
        fxKind: 'hybrid_fusion_blast_ult',
        color: '#e879f9',
        accentColor: '#fde047',
      },
    },
  },
  shadow: {
    id: 'shadow',
    palette: {
      primary: '#8b5cf6',
      secondary: '#67e8f9',
      glow: '#7c3aed',
      darkBg: '#0b0618',
      borderHex: '#7c3aed',
      textClass: 'text-violet-200',
      borderClass: 'border-violet-500/75',
      cardGradient: 'from-[#1f0f3d]/95 via-[#0e0720]/96 to-[#05030c]/98',
      crestBg: 'from-violet-600/35 via-indigo-700/20 to-slate-950/60',
    },
    passivesMeta: [
      { id: 'shadow_step_passive', icon: 'vortex' },
      { id: 'void_sense', icon: 'eye' },
      { id: 'dark_aura', icon: 'aura' },
    ],
    skillsMeta: {
      Q: {
        key: 'Q',
        id: 'shadow_strike',
        isUltimate: false,
        cooldown: 2.5,
        mpCost: 12,
        fxKind: 'shadow_strike_slash',
        color: '#8b5cf6',
        accentColor: '#c084fc',
      },
      F: {
        key: 'F',
        id: 'void_touch',
        isUltimate: false,
        cooldown: 7.2,
        mpCost: 20,
        fxKind: 'shadow_void_touch',
        color: '#7c3aed',
        accentColor: '#a855f7',
      },
      E: {
        key: 'E',
        id: 'shadow_step',
        isUltimate: false,
        cooldown: 4.8,
        mpCost: 14,
        fxKind: 'shadow_step_warp',
        color: '#6d28d9',
        accentColor: '#67e8f9',
      },
      R: {
        key: 'R',
        id: 'shadow_domain',
        isUltimate: true,
        cooldown: 22.0,
        mpCost: 42,
        fxKind: 'shadow_domain_ult',
        color: '#7c3aed',
        accentColor: '#e879f9',
      },
    },
  },
};

const RACE_LOCALE: Record<'en' | 'uz' | 'ru' | 'tr', Record<PlayerRaceId, LocalizedRaceText>> = {
  en: {
    angel: {
      name: 'ANGEL',
      tagline: 'Light · Hope · Purity',
      summary: 'A celestial race blessed by divine radiance. Protects allies with sacred barriers, rapid healing, and blinding holy wrath.',
      keyFeatures: ['High survivability & defense', 'Powerful healing & regen', 'Holy damage amplification'],
      passives: [
        { name: 'Holy Resistance', desc: 'Reduces all incoming damage by 18%' },
        { name: 'Blessing Aura', desc: 'Gradually restores HP every second' },
        { name: 'Divine Grace', desc: 'Boosts movement speed & agility (+14%)' },
      ],
      skills: {
        Q: { name: 'Holy Strike', desc: 'Unleashes a radiant celestial wave & smiting light spear' },
        F: { name: 'Divine Shield', desc: 'Summons a 2-charge sacred barrier & purifying knockback' },
        E: { name: 'Holy Heal', desc: 'Restores 45% Max HP instantly in a golden halo burst' },
        R: { name: "Angel's Grace", desc: 'Seraph Ascension: +35% speed, +30% Holy DMG, rapid regen & light beams' },
      },
    },
    demon: {
      name: 'DEMON',
      tagline: 'Chaos · Destruction · Rage',
      summary: 'An abyssal bloodline fueled by fury and carnage. Tears through armies with crushing attack power, life steal, and berserk rage.',
      keyFeatures: ['Devastating attack power', 'Relentless life steal sustain', 'Massive rage boost at low HP'],
      passives: [
        { name: 'Demonic Power', desc: 'Increases base attack power by 22%' },
        { name: 'Life Steal', desc: 'Heals 12% of all combat damage dealt' },
        { name: 'Rage Form', desc: 'Up to +38% ATK & +20% speed at low HP' },
      ],
      skills: {
        Q: { name: 'Demon Slash', desc: 'Crushing crimson claw-cleave that ignites Hellfire burn' },
        F: { name: 'Hellfire', desc: 'Erupts magma pillars beneath foes, burning & staggering them' },
        E: { name: 'Shadow Dash', desc: 'Invulnerable crimson phantom dash slashing through enemies' },
        R: { name: 'Demonic Form', desc: 'Abyssal Metamorphosis: +48% ATK, 25% Life Steal & infernal wave cleaves' },
      },
    },
    hybrid: {
      name: 'HYBRID',
      tagline: 'Balance · Adapt · Evolve',
      summary: 'Born of converging Light and Abyss. Adapts dynamically to every foe while elevating health, aether, defense, and attack.',
      keyFeatures: ['Light + Dark dual mastery', 'Adaptive offense & defense', 'Boosts every core stat'],
      passives: [
        { name: 'Dual Nature', desc: '+15% Light & Dark bonus damage & shield shred' },
        { name: 'Adaptive Body', desc: '+16% DMG vs Bosses/Shields, +20% DEF below half HP' },
        { name: 'Fusion Core', desc: 'Increases Max HP, Max MP, ATK, DEF & SPD' },
      ],
      skills: {
        Q: { name: 'Dual Strike', desc: 'Intersecting gold & violet blades detonate at range' },
        F: { name: 'Fusion Shield', desc: 'Yin-Yang polarity barrier absorbing 2 hits & countering' },
        E: { name: 'Balance Aura', desc: 'Restores HP & MP while boosting ATK & DEF for 6s' },
        R: { name: 'Fusion Blast', desc: 'Colossal Yin-Yang orbital laser & 6s Fusion Overdrive' },
      },
    },
    shadow: {
      name: 'SHADOW',
      tagline: 'Void · Silence · Oblivion',
      summary: 'A phantom born inside the eclipse void. Strikes from nowhere, senses hidden targets across the arena, and dissolves armor.',
      keyFeatures: ['Instant shadow teleports', 'Detects & marks all hidden foes', 'Dark aura shreds enemy defense'],
      passives: [
        { name: 'Shadow Step', desc: 'Faster dodge cooldown & extended phantom glide' },
        { name: 'Void Sense', desc: 'Reveals hidden/off-screen foes & +16% piercing crit' },
        { name: 'Dark Aura', desc: 'Nearby foes lose 28% defense & take extra damage' },
      ],
      skills: {
        Q: { name: 'Shadow Strike', desc: 'Guard-piercing void crescent & micro-blink slash' },
        F: { name: 'Void Touch', desc: 'Abyssal chains snare foes & amplify damage taken (+35%)' },
        E: { name: 'Shadow Step', desc: 'Instant teleport behind threats leaving a void blast' },
        R: { name: 'Shadow Domain', desc: 'Expands Eclipse Field slowing foes & slashing with void phantoms' },
      },
    },
  },
  uz: {
    angel: {
      name: 'ANGEL',
      tagline: 'Nur · Umid · Poklik',
      summary: 'Ilohiy nur bilan barakalanib tug‘ilgan irq. Qudratli davolanish, mustahkam himoya va chaqmoqdek tezlik bilan zulmatni yengadi.',
      keyFeatures: ['Yuqori himoya va chidamlilik', 'Kuchli davolanish va tiklanish', 'Muqaddas nur zarbalari'],
      passives: [
        { name: 'Holy Resistance', desc: 'Barcha keluvchi zararni 18% kamaytiradi' },
        { name: 'Blessing Aura', desc: 'Har soniyada asta-sekin HP ni tiklaydi' },
        { name: 'Divine Grace', desc: 'Harakat va chaqqonlik tezligini +14% oshiradi' },
      ],
      skills: {
        Q: { name: 'Holy Strike', desc: 'Oldinga muqaddas nur to‘lqini va samoviy nayza uradi' },
        F: { name: 'Divine Shield', desc: '2 zarbani yutuvchi ilohiy qalqon va nurli zarba yaratadi' },
        E: { name: 'Holy Heal', desc: 'Darhol Max HP ning 45% qismini oltin nur bilan tiklaydi' },
        R: { name: "Angel's Grace", desc: 'ULTA: Serafim shakli — +35% tezlik, +30% zarar, kuchli regen va nur yomg‘iri' },
      },
    },
    demon: {
      name: 'DEMON',
      tagline: 'Xaos · Vayronagarchilik · G‘azab',
      summary: 'Jahannam olovi va g‘azabidan quvvat oluvchi irq. Vayronkor hujum, Life Steal va kam HP da cheksiz g‘azab kuchi bilan dushmanlarni ezadi.',
      keyFeatures: ['Vayronkor hujum kuchi', 'Zarba orqali HP o‘g‘irlash (Life Steal)', 'Kam HP da ulkan Rage kuchi'],
      passives: [
        { name: 'Demonic Power', desc: 'Barcha hujum kuchini +22% oshiradi' },
        { name: 'Life Steal', desc: 'Yetkazilgan zararning 12% ini HP qilib qaytaradi' },
        { name: 'Rage Form', desc: 'HP pasayganda +38% gacha hujum va +20% tezlik beradi' },
      ],
      skills: {
        Q: { name: 'Demon Slash', desc: 'Alvon-qora iblis zarbasi dushmanni kesadi va kuydiradi' },
        F: { name: 'Hellfire', desc: 'Dushmanlar ostidan jahannam olovi ustunlarini chiqaradi' },
        E: { name: 'Shadow Dash', desc: 'Dushmanlar orasidan daxlsiz alvon soya kabi yorib o‘tadi' },
        R: { name: 'Demonic Form', desc: 'ULTA: Shoxli Iblis shakli — +48% hujum, 25% Life Steal va jahannam to‘lqinlari' },
      },
    },
    hybrid: {
      name: 'HYBRID',
      tagline: 'Muvozanat · Moslashuv · Evolyutsiya',
      summary: 'Nur va Zulmat uyg‘unligidan yaralgan noyob irq. Har qanday dushmanga moslashadi va barcha asosiy ko‘rsatkichlarni kuchaytiradi.',
      keyFeatures: ['Nur + Zulmat qo‘shaloq kuchi', 'Boss va qalqonlarga moslashuv', 'Barcha statlarni umumiy oshiradi'],
      passives: [
        { name: 'Dual Nature', desc: 'Nur va Zulmat rezonansi (+15% zarar va qalqon sindirish)' },
        { name: 'Adaptive Body', desc: 'Bosslarga +16% zarar, kam HP da +20% himoya beradi' },
        { name: 'Fusion Core', desc: 'Max HP, Max MP, ATK, DEF va SPD ni oshiradi' },
      ],
      skills: {
        Q: { name: 'Dual Strike', desc: 'Oltin va binafsha qo‘shaloq tig‘lar portlashi' },
        F: { name: 'Fusion Shield', desc: '2 zarbani qaytaruvchi Yin-Yang muvozanat qalqoni' },
        E: { name: 'Balance Aura', desc: 'HP va MP ni tiklab, 6s davomida hujum va himoyani oshiradi' },
        R: { name: 'Fusion Blast', desc: 'ULTA: Ulkan Yin-Yang orbital nuri va 6s Fusion Overdrive holati' },
      },
    },
    shadow: {
      name: 'SHADOW',
      tagline: 'Bo‘shliq · Sukunat · Zulmat',
      summary: 'Tutilish soyasida tug‘ilgan sharpaviy jangchi. Bir lahzada teleport bo‘ladi, yashirin dushmanlarni sezadi va qorong‘i aura bilan himoyani parchalaydi.',
      keyFeatures: ['Tezkor soya teleportlari', 'Yashirin dushmanlarni aniqlash', 'Qorong‘i aura himoyani tushiradi'],
      passives: [
        { name: 'Shadow Step', desc: 'Tezroq dash tiklanishi va uzun sharpaviy sakrash' },
        { name: 'Void Sense', desc: 'Yashirin va uzoqdagi dushmanlarni ko‘rsatadi +16% crit' },
        { name: 'Dark Aura', desc: 'Yaqin dushmanlar himoyasini 28% kamaytiradi' },
      ],
      skills: {
        Q: { name: 'Shadow Strike', desc: 'Qalqonni teshib o‘tuvchi chaqqon bo‘shliq zarbasi' },
        F: { name: 'Void Touch', desc: 'Qora zanjirlar dushmanni sekinlatib +35% ko‘proq zarar yeyishga majbur qiladi' },
        E: { name: 'Shadow Step', desc: 'Dushman ortiga lahzada teleport bo‘lib portlash qoldiradi' },
        R: { name: 'Shadow Domain', desc: 'ULTA: Soya hududi ochilib dushmanlarni sekinlatadi va bo‘shliq tig‘lari bilan kesadi' },
      },
    },
  },
  ru: {
    angel: {
      name: 'ANGEL',
      tagline: 'Свет · Надежда · Чистота',
      summary: 'Небесная раса, благословлённая светом. Высокая защита, мощное исцеление и сокрушительные святые клинки.',
      keyFeatures: ['Высокая живучесть и защита', 'Мощное лечение и регенерация', 'Усиление святого урона'],
      passives: [
        { name: 'Holy Resistance', desc: 'Снижает входящий урон на 18%' },
        { name: 'Blessing Aura', desc: 'Постепенно восстанавливает HP' },
        { name: 'Divine Grace', desc: 'Увеличивает скорость передвижения (+14%)' },
      ],
      skills: {
        Q: { name: 'Holy Strike', desc: 'Святая волна света и небесное копьё' },
        F: { name: 'Divine Shield', desc: 'Священный щит на 2 удара и волна отбрасывания' },
        E: { name: 'Holy Heal', desc: 'Мгновенно восстанавливает 45% Max HP' },
        R: { name: "Angel's Grace", desc: 'УЛЬТА: Облик Серафима — +35% скорости, +30% урона, мощный реген и лучи света' },
      },
    },
    demon: {
      name: 'DEMON',
      tagline: 'Хаос · Разрушение · Ярость',
      summary: 'Род Бездны, питаемый яростью и разрушением. Огромная сила атаки, вампиризм и безумная мощь при низком HP.',
      keyFeatures: ['Сокрушительная сила атаки', 'Постоянный вампиризм (Life Steal)', 'Яростный рывок статов при низком HP'],
      passives: [
        { name: 'Demonic Power', desc: 'Увеличивает силу атаки на 22%' },
        { name: 'Life Steal', desc: 'Восстанавливает 12% от нанесённого урона' },
        { name: 'Rage Form', desc: 'До +38% урона и +20% скорости при падении HP' },
      ],
      skills: {
        Q: { name: 'Demon Slash', desc: 'Багровый демонический разрез с поджогом' },
        F: { name: 'Hellfire', desc: 'Извергает столбы адского пламени под врагами' },
        E: { name: 'Shadow Dash', desc: 'Неуязвимый кровавый рывок сквозь врагов' },
        R: { name: 'Demonic Form', desc: 'УЛЬТА: Демоническое преображение — +48% атаки, 25% Life Steal и огненные волны' },
      },
    },
    hybrid: {
      name: 'HYBRID',
      tagline: 'Баланс · Адаптация · Эволюция',
      summary: 'Дитя Света и Тьмы. Адаптируется к любому противнику и усиливает все ключевые характеристики.',
      keyFeatures: ['Мастерство Света и Тьмы', 'Адаптация к врагам и боссам', 'Усиление всех характеристик'],
      passives: [
        { name: 'Dual Nature', desc: '+15% резонансного урона и пробития щитов' },
        { name: 'Adaptive Body', desc: '+16% урона по боссам и щитам, +20% защиты при HP < 50%' },
        { name: 'Fusion Core', desc: 'Повышает Max HP, Max MP, ATK, DEF и SPD' },
      ],
      skills: {
        Q: { name: 'Dual Strike', desc: 'Пересекающиеся клинки Света и Тьмы' },
        F: { name: 'Fusion Shield', desc: 'Щит равновесия на 2 удара с контратакой' },
        E: { name: 'Balance Aura', desc: 'Восстанавливает HP/MP и усиливает статы на 6с' },
        R: { name: 'Fusion Blast', desc: 'УЛЬТА: Гигантский орбитальный луч Инь-Ян и взрыв слияния' },
      },
    },
    shadow: {
      name: 'SHADOW',
      tagline: 'Бездна · Тишина · Забвение',
      summary: 'Фантом затмения. Мгновенно телепортируется, видит скрытых врагов и ослабляет их защиту тёмной аурой.',
      keyFeatures: ['Мгновенный теневой телепорт', 'Обнаружение скрытых врагов', 'Тёмная аура снижает броню'],
      passives: [
        { name: 'Shadow Step', desc: 'Быстрый откат рывка и дальний фазовый шаг' },
        { name: 'Void Sense', desc: 'Раскрывает скрытых врагов и даёт +16% крита' },
        { name: 'Dark Aura', desc: 'Снижает защиту ближайших врагов на 28%' },
      ],
      skills: {
        Q: { name: 'Shadow Strike', desc: 'Пробивающий блок клинок бездны' },
        F: { name: 'Void Touch', desc: 'Цепи бездны замедляют и усиливают урон по цели (+35%)' },
        E: { name: 'Shadow Step', desc: 'Мгновенная телепортация за спину со взрывом' },
        R: { name: 'Shadow Domain', desc: 'УЛЬТА: Поле затмения замедляет врагов и режет их теневыми клинками' },
      },
    },
  },
  tr: {
    angel: {
      name: 'ANGEL',
      tagline: 'Işık · Umut · Saflık',
      summary: 'Kutsal ışıkla kutsanmış göksel ırk. Güçlü iyileşme, yüksek savunma ve hızlı çeviklikle karanlığı arındırır.',
      keyFeatures: ['Yüksek savunma ve dayanıklılık', 'Güçlü iyileştirme ve yenilenme', 'Kutsal hasar artışı'],
      passives: [
        { name: 'Holy Resistance', desc: 'Gelen hasarı %18 azaltır' },
        { name: 'Blessing Aura', desc: 'Zamanla kademeli olarak HP yeniler' },
        { name: 'Divine Grace', desc: 'Hareket hızını %14 artırır' },
      ],
      skills: {
        Q: { name: 'Holy Strike', desc: 'İleriye kutsal ışık dalgası ve mızrağı gönderir' },
        F: { name: 'Divine Shield', desc: '2 darbeyi emen kutsal kalkan ve itme dalgası' },
        E: { name: 'Holy Heal', desc: 'Anında Maks HP’nin %45’ini iyileştirir' },
        R: { name: "Angel's Grace", desc: 'ULTİ: Serafim Formu — +%35 hız, +%30 hasar, yoğun yenilenme ve ışık yağmuru' },
      },
    },
    demon: {
      name: 'DEMON',
      tagline: 'Kaos · Yıkım · Öfke',
      summary: 'Kaos ve öfke ateşinden doğan cehennem soyu. Yıkıcı saldırı gücü, can çalma ve düşük HP öfkesiyle düşmanları ezer.',
      keyFeatures: ['Yıkıcı saldırı gücü', 'Saldırılardan can çalma (Life Steal)', 'Düşük HP’de devasa öfke artışı'],
      passives: [
        { name: 'Demonic Power', desc: 'Saldırı gücünü %22 artırır' },
        { name: 'Life Steal', desc: 'Verilen hasarın %12’si kadar HP iyileştirir' },
        { name: 'Rage Form', desc: 'HP düştükçe +%38 saldırı ve +%20 hız verir' },
      ],
      skills: {
        Q: { name: 'Demon Slash', desc: 'Alevli kızıl iblis kesişi düşmanları yakar' },
        F: { name: 'Hellfire', desc: 'Düşmanların altından cehennem ateşi sütunları çıkarır' },
        E: { name: 'Shadow Dash', desc: 'Düşmanların içinden hasar almaz kızıl gölge atılışı' },
        R: { name: 'Demonic Form', desc: 'ULTİ: Şeytani Form — +%48 saldırı, %25 Life Steal ve cehennem dalgaları' },
      },
    },
    hybrid: {
      name: 'HYBRID',
      tagline: 'Denge · Uyum · Evrim',
      summary: 'Işık ve Karanlığın birleşiminden doğan nadir ırk. Her düşmana uyum sağlar ve tüm temel özellikleri güçlendirir.',
      keyFeatures: ['Işık + Karanlık ikili gücü', 'Uyumlu saldırı ve savunma', 'Tüm statları artırır'],
      passives: [
        { name: 'Dual Nature', desc: '+%15 Işık ve Karanlık hasarı ve kalkan kırma' },
        { name: 'Adaptive Body', desc: 'Bosslara +%16 hasar, düşük HP’de +%20 savunma' },
        { name: 'Fusion Core', desc: 'Maks HP, Maks MP, ATK, DEF ve SPD artırır' },
      ],
      skills: {
        Q: { name: 'Dual Strike', desc: 'Altın ve mor ikiz kılıç dalgası fırlatır' },
        F: { name: 'Fusion Shield', desc: '2 darbeyi emen Yin-Yang denge kalkanı' },
        E: { name: 'Balance Aura', desc: 'HP ve MP yenileyip 6s saldırı ve savunmayı artırır' },
        R: { name: 'Fusion Blast', desc: 'ULTİ: Dev Yin-Yang yörünge lazeri ve 6s füzyon patlaması' },
      },
    },
    shadow: {
      name: 'SHADOW',
      tagline: 'Hiçlik · Sessizlik · Unutuluş',
      summary: 'Tutulmanın boşluğundan doğan gölge savaşçı. Anında ışınlanır, gizli düşmanları sezer ve karanlık aurayla zırh parçalar.',
      keyFeatures: ['Anlık gölge ışınlanmaları', 'Gizli düşmanları tespit etme', 'Karanlık aura düşman savunmasını düşürür'],
      passives: [
        { name: 'Shadow Step', desc: 'Hızlı atılış ve gelişmiş gölge adımı' },
        { name: 'Void Sense', desc: 'Gizli düşmanları işaretler ve +%16 delici kritik' },
        { name: 'Dark Aura', desc: 'Yakındaki düşmanların savunmasını %28 düşürür' },
      ],
      skills: {
        Q: { name: 'Shadow Strike', desc: 'Kalkan delen keskin hiçlik darbesi' },
        F: { name: 'Void Touch', desc: 'Hiçlik zincirleri düşmanı yavaşlatıp +%35 hasar artırır' },
        E: { name: 'Shadow Step', desc: 'Anında düşman arkasına ışınlanıp patlama bırakır' },
        R: { name: 'Shadow Domain', desc: 'ULTİ: Gölge Alanı düşmanları yavaşlatır ve gölge kesikleri yağdırır' },
      },
    },
  },
};

export function isValidPlayerRace(val: unknown): val is PlayerRaceId {
  return val === 'angel' || val === 'demon' || val === 'hybrid' || val === 'shadow';
}

export function getRaceDef(raceId: PlayerRaceId, lang: LanguageCode = 'en'): RaceDef {
  const base = BASE_RACES[raceId] ?? BASE_RACES.angel;
  const locMap = RACE_LOCALE[lang === 'uz' || lang === 'ru' || lang === 'tr' ? lang : 'en'];
  const loc = locMap[raceId] ?? RACE_LOCALE.en[raceId];

  const passives = base.passivesMeta.map((meta, idx) => ({
    id: meta.id,
    icon: meta.icon,
    name: loc.passives[idx].name,
    desc: loc.passives[idx].desc,
  })) as [RacePassiveDef, RacePassiveDef, RacePassiveDef];

  const skills: Record<RaceSkillKey, RaceSkillDef> = {
    Q: { ...base.skillsMeta.Q, ...loc.skills.Q },
    F: { ...base.skillsMeta.F, ...loc.skills.F },
    E: { ...base.skillsMeta.E, ...loc.skills.E },
    R: { ...base.skillsMeta.R, ...loc.skills.R },
  };

  return {
    id: base.id,
    name: loc.name,
    tagline: loc.tagline,
    summary: loc.summary,
    keyFeatures: loc.keyFeatures,
    palette: base.palette,
    passives,
    skills,
  };
}

export function getAllRaces(lang: LanguageCode = 'en'): RaceDef[] {
  return RACE_ORDER.map((id) => getRaceDef(id, lang));
}

export interface RaceStatBonuses {
  maxHpMult: number;
  maxMpMult: number;
  speedMult: number;
  damageTakenMult: number;
  hpRegenPerSec: number;
  baseOffenseMult: number;
  lifeStealRatio: number;
  bossShieldOffenseMult: number;
  critBonus: number;
  dashCooldownMult: number;
  shadowStepBonus: boolean;
  voidSenseActive: boolean;
  darkAuraRadius: number;
  darkAuraDefShredMult: number;
}

export function computeRacePassiveProfile(
  race: PlayerRaceId | null | undefined,
  hpRatio: number,
  options?: {
    angelsGraceActive?: boolean;
    demonicFormActive?: boolean;
    balanceAuraActive?: boolean;
    shadowDomainActive?: boolean;
  }
): RaceStatBonuses {
  const clampedHpRatio = Math.max(0, Math.min(1, hpRatio));
  const missingHpRatio = 1 - clampedHpRatio;

  const base: RaceStatBonuses = {
    maxHpMult: 1,
    maxMpMult: 1,
    speedMult: 1,
    damageTakenMult: 1,
    hpRegenPerSec: 0,
    baseOffenseMult: 1,
    lifeStealRatio: 0,
    bossShieldOffenseMult: 1,
    critBonus: 0,
    dashCooldownMult: 1,
    shadowStepBonus: false,
    voidSenseActive: false,
    darkAuraRadius: 0,
    darkAuraDefShredMult: 1,
  };

  if (!race) return base;

  if (race === 'angel') {
    base.damageTakenMult = options?.angelsGraceActive ? 0.68 : 0.82; // Holy Resistance
    base.hpRegenPerSec = options?.angelsGraceActive ? 10.5 : 2.6; // Blessing Aura + Angel's Grace
    base.speedMult = options?.angelsGraceActive ? 1.35 : 1.14; // Divine Grace
    base.baseOffenseMult = options?.angelsGraceActive ? 1.30 : 1.10;
    base.bossShieldOffenseMult = options?.angelsGraceActive ? 1.22 : 1.10;
  } else if (race === 'demon') {
    const rageBonus = missingHpRatio * 0.38; // Rage Form up to +38%
    const rageSpd = missingHpRatio * 0.20;
    base.baseOffenseMult =
      1.22 + rageBonus + (options?.demonicFormActive ? 0.48 : 0); // Demonic Power + Rage + Ult
    base.lifeStealRatio = options?.demonicFormActive ? 0.25 : 0.12; // Life Steal
    base.speedMult = 1 + rageSpd + (options?.demonicFormActive ? 0.22 : 0);
    base.damageTakenMult = options?.demonicFormActive ? 0.88 : 1;
  } else if (race === 'hybrid') {
    // Fusion Core boosts all stats (+15% HP/MP, +12% ATK, +10% DEF, +8% SPD)
    base.maxHpMult = 1.15;
    base.maxMpMult = 1.15;
    base.baseOffenseMult =
      1.15 * 1.12 * (options?.balanceAuraActive ? 1.22 : 1); // Dual Nature + Fusion Core + Balance Aura
    base.bossShieldOffenseMult = 1.16; // Adaptive Body vs Bosses/Shielded
    base.damageTakenMult =
      0.90 * (clampedHpRatio < 0.5 ? 0.80 : 1) * (options?.balanceAuraActive ? 0.82 : 1);
    base.speedMult = 1.08 + (options?.balanceAuraActive ? 0.14 : 0);
    base.hpRegenPerSec = options?.balanceAuraActive ? 5.5 : 0.9;
  } else if (race === 'shadow') {
    base.dashCooldownMult = 0.68; // Shadow Step
    base.shadowStepBonus = true;
    base.voidSenseActive = true; // Detects hidden/offscreen enemies
    base.critBonus = 0.16; // Defense-piercing void crit
    base.speedMult = 1.12;
    base.darkAuraRadius = options?.shadowDomainActive ? 190 : 110;
    base.darkAuraDefShredMult = options?.shadowDomainActive ? 1.45 : 1.28; // Enemies take +28% / +45% dmg
  }

  return base;
}
