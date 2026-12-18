import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Crown,
  Flame,
  Lock,
  Play,
  Search,
  Skull,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { audio } from '../game/audio';
import { renderBoss25D } from '../game/bosses25d';
import { renderEnemy25D } from '../game/enemies25d';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { LEVELS } from '../game/levels';
import type { Boss, BossKind, Enemy, EnemyKind } from '../game/types';

export interface BestiaryModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  slainEnemies: string[];
  defeatedBosses: string[];
  levelsCleared: number[];
  relicsFound: number[];
  phase2Unlocked: boolean;
  isOwner: boolean;
  onEnterWorld: (levelIndex: number) => void;
  onClose: () => void;
}

type BestiaryTab = 'map' | 'codex' | 'finale';
type CodexPhaseFilter = 'all' | 'p1' | 'p2';
type CodexCategoryFilter = 'all' | 'demon' | 'boss';

interface LocaleText {
  en: string;
  uz: string;
  ru: string;
  tr: string;
}

function pickLocale(lang: LanguageCode, text: LocaleText): string {
  if (lang === 'uz') return text.uz;
  if (lang === 'ru') return text.ru;
  if (lang === 'tr') return text.tr;
  return text.en;
}

interface BestiaryCopy {
  modalTitle: string;
  modalSubtitle: string;
  tabMap: string;
  tabCodex: string;
  tabFinale: string;
  discovered: string;
  phase1Atlas: string;
  phase2Atlas: string;
  phase1Label: string;
  phase2Label: string;
  allFilter: string;
  demonsFilter: string;
  bossesFilter: string;
  searchPlaceholder: string;
  demonTag: string;
  bossTag: string;
  unknownName: string;
  unknownTitle: string;
  unknownLore: string;
  unlockHintEnemy: string;
  unlockHintBoss: string;
  hpLabel: string;
  shieldLabel: string;
  realmLabel: string;
  abilitiesLabel: string;
  threatLabel: string;
  enterRealm: string;
  realmLocked: string;
  clearedLabel: string;
  unexploredLabel: string;
  relicFoundLabel: string;
  worldGuardian: string;
  realmDenizens: string;
  secretApex: string;
  finaleJumpBtn: string;
  finaleJumpHint: string;
  finaleSpreadTitle: string;
  finaleSpreadSub: string;
  leftPageBadge: string;
  rightPageBadge: string;
  challengeRealm: string;
  noResults: string;
  secretLabel: string;
}

const COPY_MAP: Record<'en' | 'uz' | 'ru' | 'tr', BestiaryCopy> = {
  en: {
    modalTitle: 'Aether & Hell Bestiary',
    modalSubtitle: 'Dual-Phase World Atlas, Demon Codex & Twin Emperor Chronicles',
    tabMap: 'World Atlas',
    tabCodex: 'Demons & Bosses',
    tabFinale: 'Final Chronicles',
    discovered: 'Discovered',
    phase1Atlas: 'Phase 1 · Aether Realms',
    phase2Atlas: 'Phase 2 · The Hell Circles',
    phase1Label: 'Phase 1 · Aether',
    phase2Label: 'Phase 2 · The Hell',
    allFilter: 'All',
    demonsFilter: 'Demons',
    bossesFilter: 'Bosses',
    searchPlaceholder: 'Search demon, boss, or realm...',
    demonTag: 'Demon',
    bossTag: 'World Boss',
    unknownName: '???',
    unknownTitle: 'Uncharted Entity',
    unknownLore: 'This entity remains veiled in shadow. Slay it in battle to unseal its true form and chronicle.',
    unlockHintEnemy: 'Slay in battle to unlock:',
    unlockHintBoss: 'Defeat the guardian of:',
    hpLabel: 'Health',
    shieldLabel: 'Shield',
    realmLabel: 'Primary Realm',
    abilitiesLabel: 'Combat Signature',
    threatLabel: 'Threat Rank',
    enterRealm: 'Enter Realm',
    realmLocked: 'Locked Realm',
    clearedLabel: 'Cleared',
    unexploredLabel: 'Unconquered',
    relicFoundLabel: 'Relic Claimed',
    worldGuardian: 'Realm Sovereign',
    realmDenizens: 'Inhabiting Demons',
    secretApex: 'Secret Apex',
    finaleJumpBtn: 'Open Final Pages: Twin Emperors',
    finaleJumpHint: 'Astral Emperor Malakor & Hell Emperor Azrathor — Supreme Two-Page Spread',
    finaleSpreadTitle: 'Final Chronicles · Twin Supreme Emperors',
    finaleSpreadSub: 'The two deadliest sovereigns standing at the summit of Aether and the deepest abyss of Hell.',
    leftPageBadge: 'Page I · Phase 1 Apex',
    rightPageBadge: 'Page II · Phase 2 Abyss',
    challengeRealm: 'Enter Sovereign Realm',
    noResults: 'No creatures match your current filter.',
    secretLabel: 'SECRET',
  },
  uz: {
    modalTitle: 'Efir va Do‘zax Bestiariysi',
    modalSubtitle: 'Ikki Fazali Dunyolar Xaritasi, Demonlar va Ikki Imperator Solnomasi',
    tabMap: 'Dunyolar Xaritasi',
    tabCodex: 'Demonlar va Bosslar',
    tabFinale: 'So‘nggi Sahifalar',
    discovered: 'Ochilgan',
    phase1Atlas: '1-Faza · Efir Dunyolari',
    phase2Atlas: '2-Faza · Do‘zax Doiralari',
    phase1Label: '1-Faza · Efir',
    phase2Label: '2-Faza · Do‘zax',
    allFilter: 'Barchasi',
    demonsFilter: 'Demonlar',
    bossesFilter: 'Bosslar',
    searchPlaceholder: 'Demon, boss yoki dunyo qidirish...',
    demonTag: 'Demon',
    bossTag: 'Dunyo Bossi',
    unknownName: '???',
    unknownTitle: 'Sirli Mavjudot',
    unknownLore: 'Bu mavjudot qora parda ortida yashiringan. Uning haqiqiy qiyofasi va ma’lumotlarini ochish uchun jangda mag‘lub eting.',
    unlockHintEnemy: 'Ochish uchun jangda yo‘q qiling:',
    unlockHintBoss: 'Ochish uchun ushbu dunyo bossini yenging:',
    hpLabel: 'Jon (HP)',
    shieldLabel: 'Qalqon',
    realmLabel: 'Asosiy Dunyo',
    abilitiesLabel: 'Jang Usuli',
    threatLabel: 'Xavf Darajasi',
    enterRealm: 'Dunyoga Kirish',
    realmLocked: 'Qulflangan',
    clearedLabel: 'Tozalangan',
    unexploredLabel: 'Zabt Etilmagan',
    relicFoundLabel: 'Relik Topilgan',
    worldGuardian: 'Dunyo Hukmdori',
    realmDenizens: 'Dunyo Demonlari',
    secretApex: 'Yashirin Cho‘qqi',
    finaleJumpBtn: 'Oxirgi Sahifalar: Ikki Buyuk Imperator',
    finaleJumpHint: 'Astral Imperator Malakor va Do‘zax Imperatori Azrathor — Maxsus Qo‘sh Sahifa',
    finaleSpreadTitle: 'So‘nggi Solnoma · Ikki Oliy Imperator',
    finaleSpreadSub: 'Efir cho‘qqisi va Do‘zax tubidagi eng qudratli ikki buyuk hukmdorning maxsus sahifasi.',
    leftPageBadge: 'I-Sahifa · 1-Faza Cho‘qqisi',
    rightPageBadge: 'II-Sahifa · 2-Faza Tubi',
    challengeRealm: 'Imperator Dunyosiga Kirish',
    noResults: 'Filter bo‘yicha mavjudot topilmadi.',
    secretLabel: 'SIRLI',
  },
  ru: {
    modalTitle: 'Бестиарий Эфира и Ада',
    modalSubtitle: 'Атлас двух фаз, кодекс демонов и хроники двух императоров',
    tabMap: 'Карта миров',
    tabCodex: 'Демоны и Боссы',
    tabFinale: 'Финальный разворот',
    discovered: 'Открыто',
    phase1Atlas: 'Фаза 1 · Миры Эфира',
    phase2Atlas: 'Фаза 2 · Круги Ада',
    phase1Label: 'Фаза 1 · Эфир',
    phase2Label: 'Фаза 2 · Ад',
    allFilter: 'Все',
    demonsFilter: 'Демоны',
    bossesFilter: 'Боссы',
    searchPlaceholder: 'Поиск демона, босса или мира...',
    demonTag: 'Демон',
    bossTag: 'Босс мира',
    unknownName: '???',
    unknownTitle: 'Неизвестная сущность',
    unknownLore: 'Эта сущность скрыта во тьме. Сразите её в бою, чтобы снять печать и открыть досье.',
    unlockHintEnemy: 'Победите в бою, чтобы открыть:',
    unlockHintBoss: 'Победите хранителя мира:',
    hpLabel: 'Здоровье',
    shieldLabel: 'Щит',
    realmLabel: 'Основной мир',
    abilitiesLabel: 'Стиль боя',
    threatLabel: 'Угроза',
    enterRealm: 'Войти в мир',
    realmLocked: 'Закрыто',
    clearedLabel: 'Пройден',
    unexploredLabel: 'Не покорен',
    relicFoundLabel: 'Реликвия найдена',
    worldGuardian: 'Хранитель мира',
    realmDenizens: 'Демоны мира',
    secretApex: 'Тайный предел',
    finaleJumpBtn: 'Последние страницы: Два Императора',
    finaleJumpHint: 'Астральный Император Малакор и Император Ада Азратор',
    finaleSpreadTitle: 'Финальные хроники · Два Верховных Императора',
    finaleSpreadSub: 'Два сильнейших владыки на вершине Эфира и в глубочайшей бездне Ада.',
    leftPageBadge: 'Стр. I · Вершина Фазы 1',
    rightPageBadge: 'Стр. II · Бездна Фазы 2',
    challengeRealm: 'Войти к Императору',
    noResults: 'По вашему запросу существ не найдено.',
    secretLabel: 'ТАЙНА',
  },
  tr: {
    modalTitle: 'Aether ve Cehennem Bestiary',
    modalSubtitle: 'Çift Aşamalı Dünya Atlası, İblis Kodeksi ve İki İmparator Günlüğü',
    tabMap: 'Dünya Atlası',
    tabCodex: 'İblisler ve Bosslar',
    tabFinale: 'Son Sayfalar',
    discovered: 'Keşfedildi',
    phase1Atlas: 'Aşama 1 · Aether Diyarı',
    phase2Atlas: 'Aşama 2 · Cehennem Katları',
    phase1Label: 'Aşama 1 · Aether',
    phase2Label: 'Aşama 2 · Cehennem',
    allFilter: 'Tümü',
    demonsFilter: 'İblisler',
    bossesFilter: 'Bosslar',
    searchPlaceholder: 'İblis, boss veya diyar ara...',
    demonTag: 'İblis',
    bossTag: 'Diyar Bossu',
    unknownName: '???',
    unknownTitle: 'Bilinmeyen Varlık',
    unknownLore: 'Bu varlık karanlık mühür altında gizli. Gerçek formunu ve kayıtlarını açmak için savaşta yen.',
    unlockHintEnemy: 'Açmak için savaşta yok et:',
    unlockHintBoss: 'Açmak için bu diyarın bossunu yen:',
    hpLabel: 'Can (HP)',
    shieldLabel: 'Kalkan',
    realmLabel: 'Ana Diyar',
    abilitiesLabel: 'Savaş Tarzı',
    threatLabel: 'Tehdit',
    enterRealm: 'Diyara Gir',
    realmLocked: 'Kilitli',
    clearedLabel: 'Temizlendi',
    unexploredLabel: 'Fethedilmedi',
    relicFoundLabel: 'Emanet Bulundu',
    worldGuardian: 'Diyar Hükümdarı',
    realmDenizens: 'Diyar İblisleri',
    secretApex: 'Gizli Zirve',
    finaleJumpBtn: 'Son Sayfalar: İki Yüce İmparator',
    finaleJumpHint: 'Astral İmparator Malakor & Cehennem İmparatoru Azrathor',
    finaleSpreadTitle: 'Son Günlükler · İki Yüce İmparator',
    finaleSpreadSub: 'Aether zirvesinde ve Cehennemin en derin çukurunda hüküm süren en güçlü iki hükümdar.',
    leftPageBadge: 'Sayfa I · Aşama 1 Zirvesi',
    rightPageBadge: 'Sayfa II · Aşama 2 Uçurumu',
    challengeRealm: 'İmparator Diyarına Gir',
    noResults: 'Filtreye uygun yaratık bulunamadı.',
    secretLabel: 'GİZLİ',
  },
};

function getCopy(lang: LanguageCode): BestiaryCopy {
  if (lang === 'uz' || lang === 'ru' || lang === 'tr') return COPY_MAP[lang];
  return COPY_MAP.en;
}

interface CodexEnemyEntry {
  kind: EnemyKind;
  phase: 1 | 2;
  worldIndex: number;
  hp: number;
  shieldHp: number;
  threat: 1 | 2 | 3 | 4 | 5;
  name: LocaleText;
  role: LocaleText;
  lore: LocaleText;
}

interface CodexBossEntry {
  kind: BossKind;
  phase: 1 | 2;
  worldIndex: number;
  isFinale?: boolean;
  hp: number;
  shieldHp: number;
  threat: 3 | 4 | 5;
  name: string;
  title: LocaleText;
  lore: LocaleText;
  abilities: LocaleText[];
}

const WORLD_ENEMIES_BY_INDEX: Record<number, EnemyKind[]> = {
  0: ['imp_archer', 'soul_censer_wraith', 'venom_reptile_brute'],
  1: ['vault_crawler', 'steel_juggernaut', 'sun_pyromancer'],
  2: ['razor_moth', 'rift_spitter', 'shadow_blade_fiend', 'portal_fragment'],
  3: ['aether_drainer', 'crystal_behemoth', 'blood_raven'],
  4: ['swamp_horror', 'canopy_bat', 'bone_reaver', 'thorn_weaver', 'crystal_sapling', 'forest_warden'],
  5: ['chaos_mimic', 'failed_homunculus', 'plague_doctor', 'frostfang_beast', 'spore_eye', 'rune_breaker', 'void_vaulter', 'crimson_pouncer'],
  6: ['automaton', 'dark_tracker', 'dual_slasher', 'bell_cursed', 'bombardier', 'phantom_rider', 'void_vaulter', 'crimson_pouncer'],
  7: ['plague_rat', 'spider_queen', 'abyssal_tendril_horror', 'toxic_spitter', 'frost_wraith', 'soul_leech', 'void_vaulter', 'crimson_pouncer'],
  8: ['thunder_fiend', 'pirate_cannoneer', 'harpy_crossbow', 'barrel_grenadier', 'iron_anchorite', 'sea_wraith', 'void_vaulter', 'crimson_pouncer'],
  9: ['gold_gorgon', 'obsidian_golem', 'scarab_swarm', 'sand_reaver', 'crimson_butcher', 'lava_stalker', 'void_vaulter', 'crimson_pouncer'],
  10: ['starlight_wraith', 'astral_templar', 'star_devourer', 'void_vaulter', 'crimson_pouncer'],
  11: ['crimson_wing_imp', 'hellfire_hound', 'rune_scythe_reaper', 'dread_horn_knight', 'obsidian_gargoyle'],
  12: ['crimson_wing_imp', 'hellfire_hound', 'rune_scythe_reaper', 'dread_horn_knight', 'flame_whip_knight', 'obsidian_gargoyle', 'ashen_knight'],
  13: ['hellfire_hound', 'dread_horn_knight', 'flame_whip_knight', 'obsidian_gargoyle', 'twin_flame_warlock', 'grave_monarch', 'doom_herald'],
  14: ['rune_scythe_reaper', 'dread_horn_knight', 'magma_flame_brute', 'twin_flame_warlock', 'crystal_reaper', 'dread_leviathan', 'nightmare_weaver'],
  15: ['crimson_wing_imp', 'hellfire_hound', 'magma_flame_brute', 'dread_leviathan', 'ashen_knight'],
  16: ['dread_horn_knight', 'flame_whip_knight', 'grave_monarch', 'doom_herald'],
  17: ['hellfire_hound', 'flame_whip_knight', 'magma_flame_brute', 'twin_flame_warlock', 'ashen_knight', 'eclipse_beast'],
  18: ['rune_scythe_reaper', 'obsidian_gargoyle', 'twin_flame_warlock', 'crystal_reaper', 'nightmare_weaver', 'doom_herald'],
  19: ['dread_horn_knight', 'magma_flame_brute', 'grave_monarch', 'ashen_knight', 'eclipse_beast'],
  20: ['crimson_wing_imp', 'hellfire_hound', 'obsidian_gargoyle', 'twin_flame_warlock', 'dread_leviathan', 'doom_herald', 'eclipse_beast'],
  21: ['hellfire_hound', 'rune_scythe_reaper', 'dread_horn_knight', 'flame_whip_knight', 'obsidian_gargoyle', 'magma_flame_brute', 'twin_flame_warlock', 'grave_monarch', 'crystal_reaper', 'dread_leviathan', 'ashen_knight', 'nightmare_weaver', 'doom_herald', 'eclipse_beast'],
};

const RAW_ENEMIES: Array<{
  kind: EnemyKind;
  phase: 1 | 2;
  worldIndex: number;
  hp: number;
  shieldHp: number;
  threat: 1 | 2 | 3 | 4 | 5;
  en: string;
  uz: string;
  ru: string;
  tr: string;
  role: 'skirmisher' | 'caster' | 'flyer' | 'heavy' | 'assassin' | 'hellhound';
}> = [
  { kind: 'imp_archer', phase: 1, worldIndex: 0, hp: 36, shieldHp: 0, threat: 1, en: 'Imp Archer', uz: 'Kamonchi Jin', ru: 'Бес-Лучник', tr: 'İblis Okçusu', role: 'caster' },
  { kind: 'soul_censer_wraith', phase: 1, worldIndex: 0, hp: 34, shieldHp: 0, threat: 1, en: 'Soul Censer Wraith', uz: 'Ruh Tutatqi Arvoh', ru: 'Дух Кадильницы', tr: 'Ruh Buhurdanlığı Tayfı', role: 'flyer' },
  { kind: 'venom_reptile_brute', phase: 1, worldIndex: 0, hp: 62, shieldHp: 16, threat: 2, en: 'Venom Reptile Brute', uz: 'Zaharli Sudraluvchi Dev', ru: 'Ядовитый Рептилоид', tr: 'Zehirli Sürüngen Azman', role: 'heavy' },
  { kind: 'vault_crawler', phase: 1, worldIndex: 1, hp: 46, shieldHp: 0, threat: 1, en: 'Vault Crawler', uz: 'Sardoba Sudraluvchisi', ru: 'Ползун Склепа', tr: 'Mahzen Sürüngeni', role: 'skirmisher' },
  { kind: 'steel_juggernaut', phase: 1, worldIndex: 1, hp: 64, shieldHp: 28, threat: 2, en: 'Steel Juggernaut', uz: 'Po‘lat Titan', ru: 'Стальной Джаггернаут', tr: 'Çelik Dev', role: 'heavy' },
  { kind: 'sun_pyromancer', phase: 1, worldIndex: 1, hp: 48, shieldHp: 0, threat: 2, en: 'Sun Pyromancer', uz: 'Quyosh Sehrgar', ru: 'Пиромант Солнца', tr: 'Güneş Büyücüsü', role: 'caster' },
  { kind: 'razor_moth', phase: 1, worldIndex: 2, hp: 44, shieldHp: 0, threat: 2, en: 'Razor Moth', uz: 'Tig‘li Kapalak', ru: 'Бритвенный Мотылёк', tr: 'Jilet Güvesi', role: 'flyer' },
  { kind: 'rift_spitter', phase: 1, worldIndex: 2, hp: 56, shieldHp: 0, threat: 2, en: 'Rift Spitter', uz: 'Yoriq Tupuruvchi', ru: 'Плеватель Разлома', tr: 'Yarık Tükürücü', role: 'caster' },
  { kind: 'shadow_blade_fiend', phase: 1, worldIndex: 2, hp: 92, shieldHp: 0, threat: 3, en: 'Shadow Blade Fiend', uz: 'Soya Tig‘li Iblis', ru: 'Демон Теневых Клинков', tr: 'Gölge Kılıçlı İfrit', role: 'assassin' },
  { kind: 'portal_fragment', phase: 1, worldIndex: 2, hp: 40, shieldHp: 0, threat: 2, en: 'Portal Fragment', uz: 'Portal Parchasi', ru: 'Осколок Портала', tr: 'Portal Parçası', role: 'flyer' },
  { kind: 'aether_drainer', phase: 1, worldIndex: 3, hp: 62, shieldHp: 20, threat: 2, en: 'Aether Drainer', uz: 'Efir So‘ruvchi', ru: 'Поглотитель Эфира', tr: 'Aether Emici', role: 'caster' },
  { kind: 'crystal_behemoth', phase: 1, worldIndex: 3, hp: 152, shieldHp: 68, threat: 3, en: 'Crystal Behemoth', uz: 'Kristall Bahaybat', ru: 'Кристальный Бегемот', tr: 'Kristal Canavar', role: 'heavy' },
  { kind: 'blood_raven', phase: 1, worldIndex: 3, hp: 115, shieldHp: 0, threat: 3, en: 'Blood Raven', uz: 'Qonli Qarg‘a', ru: 'Кровавый Ворон', tr: 'Kan Kuzgunu', role: 'flyer' },
  { kind: 'swamp_horror', phase: 1, worldIndex: 4, hp: 124, shieldHp: 0, threat: 3, en: 'Swamp Horror', uz: 'Botqoq Dahshati', ru: 'Болотный Ужас', tr: 'Bataklık Dehşeti', role: 'heavy' },
  { kind: 'canopy_bat', phase: 1, worldIndex: 4, hp: 42, shieldHp: 0, threat: 1, en: 'Canopy Bat', uz: 'Soyabon Ko‘rshapalak', ru: 'Лесная Нетопырь', tr: 'Orman Yarasası', role: 'flyer' },
  { kind: 'bone_reaver', phase: 1, worldIndex: 4, hp: 92, shieldHp: 0, threat: 2, en: 'Bone Reaver', uz: 'Suyak Kesuvchi', ru: 'Костяной Жнец', tr: 'Kemik Biçici', role: 'skirmisher' },
  { kind: 'thorn_weaver', phase: 1, worldIndex: 4, hp: 60, shieldHp: 0, threat: 2, en: 'Thorn Weaver', uz: 'Tikan To‘quvchi', ru: 'Ткач Шипов', tr: 'Diken Örücü', role: 'caster' },
  { kind: 'crystal_sapling', phase: 1, worldIndex: 4, hp: 52, shieldHp: 14, threat: 2, en: 'Crystal Sapling', uz: 'Kristall Nihol', ru: 'Кристальный Росток', tr: 'Kristal Fidan', role: 'skirmisher' },
  { kind: 'forest_warden', phase: 1, worldIndex: 4, hp: 92, shieldHp: 32, threat: 3, en: 'Forest Warden', uz: 'O‘rmon Qo‘riqchisi', ru: 'Лесной Страж', tr: 'Orman Muhafızı', role: 'heavy' },
  { kind: 'chaos_mimic', phase: 1, worldIndex: 5, hp: 72, shieldHp: 0, threat: 2, en: 'Chaos Mimic', uz: 'Xaos Mimiki', ru: 'Мимик Хаоса', tr: 'Kaos Taklitçisi', role: 'skirmisher' },
  { kind: 'failed_homunculus', phase: 1, worldIndex: 5, hp: 72, shieldHp: 0, threat: 2, en: 'Failed Homunculus', uz: 'Buzilgan Gomunkul', ru: 'Сломленный Гомункул', tr: 'Hatalı Homunkulus', role: 'skirmisher' },
  { kind: 'plague_doctor', phase: 1, worldIndex: 5, hp: 98, shieldHp: 0, threat: 3, en: 'Plague Doctor', uz: 'Vabo Tabibi', ru: 'Чумной Доктор', tr: 'Veba Doktoru', role: 'caster' },
  { kind: 'frostfang_beast', phase: 1, worldIndex: 5, hp: 110, shieldHp: 0, threat: 3, en: 'Frostfang Beast', uz: 'Muztish Maxluq', ru: 'Зверь Ледяного Клыка', tr: 'Buzdiş Canavarı', role: 'assassin' },
  { kind: 'spore_eye', phase: 1, worldIndex: 5, hp: 54, shieldHp: 0, threat: 2, en: 'Spore Eye', uz: 'Spora Ko‘z', ru: 'Споровый Глаз', tr: 'Spor Gözü', role: 'flyer' },
  { kind: 'rune_breaker', phase: 1, worldIndex: 5, hp: 158, shieldHp: 64, threat: 4, en: 'Rune Breaker', uz: 'Runa Buzuvchi', ru: 'Крушитель Рун', tr: 'Rün Kıran', role: 'heavy' },
  { kind: 'automaton', phase: 1, worldIndex: 6, hp: 82, shieldHp: 24, threat: 2, en: 'Clockwork Automaton', uz: 'Soat Mexanizmi', ru: 'Заводной Автоматон', tr: 'Saat Otomatı', role: 'heavy' },
  { kind: 'dark_tracker', phase: 1, worldIndex: 6, hp: 70, shieldHp: 0, threat: 3, en: 'Dark Tracker', uz: 'Zulmat Izquvari', ru: 'Тёмный Следопыт', tr: 'Karanlık İzci', role: 'assassin' },
  { kind: 'dual_slasher', phase: 1, worldIndex: 6, hp: 78, shieldHp: 0, threat: 3, en: 'Dual Slasher', uz: 'Qo‘sh Qilichboz', ru: 'Парный Рубака', tr: 'Çift Kılıçlı', role: 'assassin' },
  { kind: 'bell_cursed', phase: 1, worldIndex: 6, hp: 64, shieldHp: 18, threat: 2, en: 'Bell Cursed', uz: 'Qo‘ng‘iroq La’nati', ru: 'Проклятый Звонарь', tr: 'Çan Lanetli', role: 'flyer' },
  { kind: 'bombardier', phase: 1, worldIndex: 6, hp: 68, shieldHp: 0, threat: 3, en: 'Astral Bombardier', uz: 'Astral Bombardimonchi', ru: 'Астральный Бомбардир', tr: 'Astral Bombacı', role: 'caster' },
  { kind: 'phantom_rider', phase: 1, worldIndex: 6, hp: 168, shieldHp: 72, threat: 4, en: 'Phantom Rider', uz: 'Arvoh Suvoriy', ru: 'Призрачный Всадник', tr: 'Hayalet Süvari', role: 'heavy' },
  { kind: 'plague_rat', phase: 1, worldIndex: 7, hp: 52, shieldHp: 0, threat: 1, en: 'Plague Rat', uz: 'Vabo Kalamushi', ru: 'Чумная Крыса', tr: 'Veba Sıçanı', role: 'skirmisher' },
  { kind: 'spider_queen', phase: 1, worldIndex: 7, hp: 124, shieldHp: 0, threat: 3, en: 'Spider Queen', uz: 'O‘rgimchak Qirolichasi', ru: 'Королева Пауков', tr: 'Örümcek Kraliçe', role: 'assassin' },
  { kind: 'abyssal_tendril_horror', phase: 1, worldIndex: 7, hp: 142, shieldHp: 0, threat: 3, en: 'Abyssal Tendril Horror', uz: 'Tubsizlik Paypaslagich', ru: 'Ужас Бездны', tr: 'Uçurum Dokunaç Dehşeti', role: 'caster' },
  { kind: 'toxic_spitter', phase: 1, worldIndex: 7, hp: 64, shieldHp: 0, threat: 2, en: 'Toxic Spitter', uz: 'Zahar Tupuruvchi', ru: 'Токсичный Плеватель', tr: 'Zehir Tükürücü', role: 'caster' },
  { kind: 'frost_wraith', phase: 1, worldIndex: 7, hp: 174, shieldHp: 82, threat: 4, en: 'Frost Wraith', uz: 'Muz Arvohi', ru: 'Ледяной Призрак', tr: 'Buz Tayfı', role: 'heavy' },
  { kind: 'soul_leech', phase: 1, worldIndex: 7, hp: 118, shieldHp: 0, threat: 3, en: 'Soul Leech', uz: 'Ruh So‘ruvchi', ru: 'Пожиратель Душ', tr: 'Ruh Emici', role: 'caster' },
  { kind: 'thunder_fiend', phase: 1, worldIndex: 8, hp: 164, shieldHp: 0, threat: 4, en: 'Thunder Fiend', uz: 'Chaqmoq Iblisi', ru: 'Грозовой Демон', tr: 'Yıldırım İblisi', role: 'heavy' },
  { kind: 'pirate_cannoneer', phase: 1, worldIndex: 8, hp: 84, shieldHp: 0, threat: 3, en: 'Pirate Cannoneer', uz: 'Qaroqchi To‘pchi', ru: 'Пират-Канонир', tr: 'Korsan Topçusu', role: 'caster' },
  { kind: 'harpy_crossbow', phase: 1, worldIndex: 8, hp: 68, shieldHp: 0, threat: 2, en: 'Harpy Crossbow', uz: 'Garpiya O‘qchisi', ru: 'Гарпия-Арбалетчица', tr: 'Harpi Arbaletçisi', role: 'flyer' },
  { kind: 'barrel_grenadier', phase: 1, worldIndex: 8, hp: 78, shieldHp: 0, threat: 3, en: 'Barrel Grenadier', uz: 'Bochkali Portlatuvchi', ru: 'Бочковый Гренадер', tr: 'Varil Bombacısı', role: 'caster' },
  { kind: 'iron_anchorite', phase: 1, worldIndex: 8, hp: 132, shieldHp: 48, threat: 4, en: 'Iron Anchorite', uz: 'Temir Langardor', ru: 'Железный Якорщик', tr: 'Demir Çapacı', role: 'heavy' },
  { kind: 'sea_wraith', phase: 1, worldIndex: 8, hp: 76, shieldHp: 18, threat: 3, en: 'Sea Wraith', uz: 'Dengiz Arvohi', ru: 'Морской Призрак', tr: 'Deniz Hayaleti', role: 'flyer' },
  { kind: 'gold_gorgon', phase: 1, worldIndex: 9, hp: 102, shieldHp: 36, threat: 4, en: 'Gold Gorgon', uz: 'Oltin Gorgon', ru: 'Золотая Горгона', tr: 'Altın Gorgon', role: 'caster' },
  { kind: 'obsidian_golem', phase: 1, worldIndex: 9, hp: 196, shieldHp: 96, threat: 4, en: 'Obsidian Golem', uz: 'Obsidian Golem', ru: 'Обсидиановый Голем', tr: 'Obsidyen Golem', role: 'heavy' },
  { kind: 'scarab_swarm', phase: 1, worldIndex: 9, hp: 62, shieldHp: 0, threat: 2, en: 'Scarab Swarm', uz: 'Skarabey To‘dasi', ru: 'Рой Скарабеев', tr: 'Bokböceği Sürüsü', role: 'flyer' },
  { kind: 'sand_reaver', phase: 1, worldIndex: 9, hp: 152, shieldHp: 0, threat: 4, en: 'Sand Reaver', uz: 'Qum Qilichbozi', ru: 'Песчаный Жнец', tr: 'Kum Biçicisi', role: 'assassin' },
  { kind: 'crimson_butcher', phase: 1, worldIndex: 9, hp: 176, shieldHp: 0, threat: 4, en: 'Crimson Butcher', uz: 'Qirmizi Qassob', ru: 'Багровый Палач', tr: 'Kızıl Kasap', role: 'heavy' },
  { kind: 'lava_stalker', phase: 1, worldIndex: 9, hp: 138, shieldHp: 0, threat: 4, en: 'Lava Stalker', uz: 'Lava Ovchisi', ru: 'Лавовый Охотник', tr: 'Lav Avcısı', role: 'assassin' },
  { kind: 'starlight_wraith', phase: 1, worldIndex: 10, hp: 120, shieldHp: 35, threat: 4, en: 'Starlight Wraith', uz: 'Yulduz Nuri Arvohi', ru: 'Призрак Звёзд', tr: 'Yıldızışığı Hayaleti', role: 'flyer' },
  { kind: 'astral_templar', phase: 1, worldIndex: 10, hp: 165, shieldHp: 64, threat: 4, en: 'Astral Templar', uz: 'Astral Ritsar', ru: 'Астральный Тамплиер', tr: 'Astral Tapınakçı', role: 'heavy' },
  { kind: 'star_devourer', phase: 1, worldIndex: 10, hp: 148, shieldHp: 0, threat: 5, en: 'Star Devourer', uz: 'Yulduz Yutuvchi', ru: 'Пожиратель Звёзд', tr: 'Yıldız Yutan', role: 'flyer' },
  { kind: 'void_vaulter', phase: 1, worldIndex: 5, hp: 88, shieldHp: 18, threat: 3, en: 'Void Vaulter', uz: 'Bo‘shliq Sakrovchi', ru: 'Прыгун Пустоты', tr: 'Hiçlik Sıçrayıcı', role: 'assassin' },
  { kind: 'crimson_pouncer', phase: 1, worldIndex: 5, hp: 94, shieldHp: 20, threat: 4, en: 'Crimson Pouncer', uz: 'Qirmizi Otiluvchi', ru: 'Багровый Хищник', tr: 'Kızıl Atılgan', role: 'assassin' },
  // Phase 2: The Hell Demons
  { kind: 'crimson_wing_imp', phase: 2, worldIndex: 11, hp: 285, shieldHp: 40, threat: 3, en: 'Crimson Wing Imp', uz: 'Qizil Qanot Jin', ru: 'Багровокрылый Бес', tr: 'Kızıl Kanatlı İblis', role: 'flyer' },
  { kind: 'hellfire_hound', phase: 2, worldIndex: 11, hp: 345, shieldHp: 48, threat: 4, en: 'Hellfire Hound', uz: 'Jahannam Ko‘ppagi', ru: 'Адская Гончая', tr: 'Cehennem Tazısı', role: 'hellhound' },
  { kind: 'rune_scythe_reaper', phase: 2, worldIndex: 11, hp: 318, shieldHp: 62, threat: 4, en: 'Rune Scythe Reaper', uz: 'Runa O‘roqchisi', ru: 'Жнец с Рунической Косой', tr: 'Rün Tırpanlı Biçici', role: 'flyer' },
  { kind: 'dread_horn_knight', phase: 2, worldIndex: 11, hp: 465, shieldHp: 155, threat: 4, en: 'Dread Horn Knight', uz: 'Qo‘rqinchli Shoxli Ritsar', ru: 'Рыцарь Рога Ужаса', tr: 'Dehşet Boynuzlu Şövalye', role: 'heavy' },
  { kind: 'flame_whip_knight', phase: 2, worldIndex: 12, hp: 385, shieldHp: 75, threat: 4, en: 'Flame Whip Knight', uz: 'Olovli Qamchi Ritsari', ru: 'Рыцарь Огненного Кнута', tr: 'Alev Kamçılı Şövalye', role: 'assassin' },
  { kind: 'obsidian_gargoyle', phase: 2, worldIndex: 11, hp: 365, shieldHp: 68, threat: 4, en: 'Obsidian Gargoyle', uz: 'Obsidian Gargulya', ru: 'Обсидиановая Горгулья', tr: 'Obsidyen Gargoyl', role: 'flyer' },
  { kind: 'magma_flame_brute', phase: 2, worldIndex: 14, hp: 590, shieldHp: 245, threat: 5, en: 'Magma Flame Brute', uz: 'Magma Alanga Devi', ru: 'Магмовый Титан Пламени', tr: 'Magma Alev Devi', role: 'heavy' },
  { kind: 'twin_flame_warlock', phase: 2, worldIndex: 13, hp: 355, shieldHp: 96, threat: 5, en: 'Twin Flame Warlock', uz: 'Qo‘sh Olovli Jodugar', ru: 'Чернокнижник Двойного Пламени', tr: 'Çift Alev Büyücüsü', role: 'caster' },
  { kind: 'ashen_knight', phase: 2, worldIndex: 12, hp: 495, shieldHp: 165, threat: 5, en: 'Ashen Knight', uz: 'Kul Ritsar', ru: 'Пепельный Рыцарь', tr: 'Kül Şövalyesi', role: 'heavy' },
  { kind: 'grave_monarch', phase: 2, worldIndex: 13, hp: 455, shieldHp: 145, threat: 5, en: 'Grave Monarch', uz: 'Qabr Hukmdori', ru: 'Монарх Могил', tr: 'Mezar Hükümdarı', role: 'caster' },
  { kind: 'doom_herald', phase: 2, worldIndex: 13, hp: 390, shieldHp: 90, threat: 4, en: 'Doom Herald', uz: 'Halokat Jarchisi', ru: 'Вестник Рока', tr: 'Kıyamet Habercisi', role: 'flyer' },
  { kind: 'crystal_reaper', phase: 2, worldIndex: 14, hp: 375, shieldHp: 85, threat: 4, en: 'Crystal Reaper', uz: 'Kristall O‘roqchi', ru: 'Кристальный Жнец', tr: 'Kristal Biçici', role: 'assassin' },
  { kind: 'dread_leviathan', phase: 2, worldIndex: 15, hp: 425, shieldHp: 110, threat: 4, en: 'Dread Leviathan', uz: 'Dahshat Leviafani', ru: 'Ужасный Левиафан', tr: 'Dehşet Leviathan', role: 'caster' },
  { kind: 'nightmare_weaver', phase: 2, worldIndex: 18, hp: 365, shieldHp: 72, threat: 4, en: 'Nightmare Weaver', uz: 'Kabus To‘quvchi', ru: 'Ткач Кошмаров', tr: 'Kabus Örücü', role: 'caster' },
  { kind: 'eclipse_beast', phase: 2, worldIndex: 19, hp: 560, shieldHp: 210, threat: 5, en: 'Eclipse Beast', uz: 'Tutilish Maxluqi', ru: 'Зверь Затмения', tr: 'Tutulma Canavarı', role: 'heavy' },
];

const ROLE_LABELS: Record<string, LocaleText> = {
  skirmisher: {
    en: 'Relentless Ground Hunter',
    uz: 'Shiddatli Yer Ovchisi',
    ru: 'Наземный охотник',
    tr: 'Kara Avcısı',
  },
  caster: {
    en: 'Ranged Arcane / Hellfire Caster',
    uz: 'Uzoq Masofa Sehrgar Demon',
    ru: 'Маг дальнего боя',
    tr: 'Menzilli Büyücü',
  },
  flyer: {
    en: 'Aerial Swooping Stalker',
    uz: 'Havoda Uchuvchi Yirtqich',
    ru: 'Летающий хищник',
    tr: 'Hava Avcısı',
  },
  heavy: {
    en: 'Armored Vanguard Juggernaut',
    uz: 'Zirhli Og‘ir Jangchi',
    ru: 'Тяжёлый бронированный боец',
    tr: 'Zırhlı Ağır Savaşçı',
  },
  assassin: {
    en: 'High-Speed Leap Assassin',
    uz: 'Tezkor Sakrovchi Qotil',
    ru: 'Стремительный убийца',
    tr: 'Hızlı Sıçrama Suikastçısı',
  },
  hellhound: {
    en: 'Frenzied Brimstone Predator',
    uz: 'Quturgan Olov Yirtqichi',
    ru: 'Бешеный огненный зверь',
    tr: 'Vahşi Alev Yırtıcısı',
  },
};

function makeEnemyLore(role: string, worldName: string, phase: 1 | 2): LocaleText {
  const cleanWorld = worldName.replace(/^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i, '');
  if (phase === 2) {
    return {
      en: `Forged in ${cleanWorld}'s brimstone furnaces. Unleashes relentless ${role === 'caster' ? 'hellfire barrages' : role === 'heavy' ? 'obsidian armor crushes' : 'ruthless underworld strikes'} against trespassers.`,
      uz: `${cleanWorld} olovli qa’rida toblangan iblis. Jangchilarga qarshi ${role === 'caster' ? 'uzoqdan do‘zax alangasi zarbalarini' : role === 'heavy' ? 'og‘ir obsidian zirhli zarbalarni' : 'tinimsiz jahannam hujumlarini'} yog‘diradi.`,
      ru: `Порождение серного пекла мира «${cleanWorld}». Обрушивает ${role === 'caster' ? 'шквал адского пламени' : role === 'heavy' ? 'сокрушительные обсидиановые удары' : 'стремительные атаки преисподней'}.`,
      tr: `${cleanWorld} kükürt ocaklarında dövülmüştür. Savaşçılara karşı acımasız yeraltı saldırıları savurur.`,
    };
  }
  return {
    en: `Corrupted denizen prowling ${cleanWorld}. Channels ${role === 'caster' ? 'volatile Rift projectiles' : role === 'flyer' ? 'aerial ambush dives' : 'dark Aether force'} to guard its realm.`,
    uz: `${cleanWorld} hududini qo‘riqlovchi zulmat jonzoti. Dushmanlarni to‘xtatish uchun ${role === 'caster' ? 'sehrli o‘qlar otadi' : role === 'flyer' ? 'havodan keskin hujum qiladi' : 'qora Efir kuchidan foydalanadi'}.`,
    ru: `Осквернённое создание из мира «${cleanWorld}». Использует ${role === 'caster' ? 'энергию Разлома' : role === 'flyer' ? 'атаки с воздуха' : 'тёмную силу Эфира'}.`,
    tr: `${cleanWorld} diyarında kol gezen karanlık varlık. Bölgesini korumak için gölge enerjisi kullanır.`,
  };
}

const CODEX_ENEMIES: CodexEnemyEntry[] = RAW_ENEMIES.map((r) => {
  const lvlName = LEVELS[r.worldIndex]?.name ?? 'Aether';
  return {
    kind: r.kind,
    phase: r.phase,
    worldIndex: r.worldIndex,
    hp: r.hp,
    shieldHp: r.shieldHp,
    threat: r.threat,
    name: { en: r.en, uz: r.uz, ru: r.ru, tr: r.tr },
    role: ROLE_LABELS[r.role],
    lore: makeEnemyLore(r.role, lvlName, r.phase),
  };
});

const BOSS_DESCRIPTIONS: Record<
  BossKind,
  {
    title: LocaleText;
    lore: LocaleText;
    abilities: LocaleText[];
    threat: 3 | 4 | 5;
  }
> = {
  bramble_fiend: {
    title: { en: 'Thornbound Forest Fiend', uz: 'Tikanli O‘rmon Iblisi', ru: 'Терновый Демон', tr: 'Dikenli Orman İblisi' },
    lore: {
      en: 'An ancient bramble horror rooted beneath corrupted Aether woodland.',
      uz: 'Zulmatga botgan o‘rmon ildizlaridan unib chiqqan qadimiy maxluq.',
      ru: 'Древний лесной демон, сплетённый из проклятых корней.',
      tr: 'Lanetli orman köklerinden doğan kadim yaratık.',
    },
    abilities: [{ en: 'Bramble Lash', uz: 'Tikan Qamchisi', ru: 'Удар лозы', tr: 'Diken Kırbacı' }],
    threat: 3,
  },
  abyssal_weaver: {
    title: { en: 'Abyssal Void Weaver', uz: 'Tubsizlik To‘quvchisi', ru: 'Ткач Бездны', tr: 'Hiçlik Dokuyucusu' },
    lore: {
      en: 'Threads shadow crystal webs deep beneath ancient caverns.',
      uz: 'Qorong‘u g‘orlar ostida soya kristallari to‘rini to‘quvchi maxluq.',
      ru: 'Плетёт теневые кристальные сети в глубоких пещерах.',
      tr: 'Derin mağaralarda gölge kristal ağları örer.',
    },
    abilities: [{ en: 'Rift Webbing', uz: 'Yoriq To‘ri', ru: 'Сеть разлома', tr: 'Yarık Ağı' }],
    threat: 3,
  },
  chain_warden: {
    title: { en: 'Warden of Iron Bonds', uz: 'Temir Zanjirlar Qo‘riqchisi', ru: 'Страж Железных Цепей', tr: 'Demir Zincirler Muhafızı' },
    lore: {
      en: 'First warden bound by the Rift to lock the Forest Ruins behind iron chains and falling cages.',
      uz: 'O‘rmon xarobalarini temir zanjirlar va qafaslar bilan qulflab turuvchi ilk darvoza posboni.',
      ru: 'Первый страж Разлома, сковавший Лесные Руины железными цепями и клетками.',
      tr: 'Orman Harabelerini demir zincirler ve düşen kafeslerle mühürleyen ilk muhafız.',
    },
    abilities: [
      { en: 'Iron Chain Sweep', uz: 'Zanjir Zarbasi', ru: 'Удар цепью', tr: 'Zincir Darbesi' },
      { en: 'Falling Prison Cage', uz: 'Osma Qafas', ru: 'Падающая клетка', tr: 'Düşen Kafes' },
    ],
    threat: 3,
  },
  ruins_sentinel: {
    title: { en: 'Gilded Sun Colossus', uz: 'Oltin Quyosh Qo‘riqchisi', ru: 'Позолоченный Страж Солнца', tr: 'Altın Güneş Muhafızı' },
    lore: {
      en: 'An ancient solar construct awoken from Sunstone Ziggurats, crushing intruders with seismic leaps.',
      uz: 'Quyosh zigguratlaridan uyg‘ongan qadimiy qo‘riqchi; og‘ir sakrashlar bilan yerni titratadi.',
      ru: 'Древний солнечный страж Зиккуратов, сотрясающий землю тяжелыми прыжками.',
      tr: 'Güneştaşı Zigguratlarından uyanan, sismik sıçrayışlarla saldıran antik muhafız.',
    },
    abilities: [
      { en: 'Solar Barrage Orbs', uz: 'Quyosh Sharlari', ru: 'Солнечный залп', tr: 'Güneş Küreleri' },
      { en: 'Ziggurat Slam', uz: 'Zilzila Zarbi', ru: 'Удар зиккурата', tr: 'Sismik Çarpma' },
    ],
    threat: 3,
  },
  portal_keeper: {
    title: { en: 'Weaver of Split Rifts', uz: 'Yoriqlar Hokimi', ru: 'Хранитель Раскола', tr: 'Yarık Dokuyucusu' },
    lore: {
      en: 'Commands unstable crystal rifts in the Abyss, teleporting across reality while summoning fragments.',
      uz: 'Kristall tubsizligida portallarni boshqaradi, chaqmoqdek teleport bo‘lib yordamchilar chaqiradi.',
      ru: 'Управляет нестабильными порталами, мгновенно телепортируется и призывает осколки.',
      tr: 'Kristal Uçurumda portalları yönetir, ışınlanarak parçalar çağırır.',
    },
    abilities: [
      { en: 'Rift Teleport', uz: 'Tezkor Teleport', ru: 'Телепорт разлома', tr: 'Yarık Işınlanması' },
      { en: 'Fragment Summon', uz: 'Portal Bo‘laklari', ru: 'Призыв осколков', tr: 'Parça Çağırma' },
    ],
    threat: 3,
  },
  vorthak_core: {
    title: { en: 'Astral Reactor of Bloodstone', uz: 'Qonli Tosh Yadrosi Hukmdori', ru: 'Вортак, Владыка Ядра', tr: 'Kan Taşı Çekirdek Hükümdarı' },
    lore: {
      en: 'An armored void-reactor titan guarding the Bloodstone Citadel with regenerating crystal matrices and orbital spikes.',
      uz: 'Qalin kristall zirh va yonuvchi aether yadrosi bilan himoyalangan bahaybat titan.',
      ru: 'Бронированный титан с регенерирующей кристаллической матрицей и пустотным ядром.',
      tr: 'Yenilenen kristal kalkanı ve çekirdek enerjisiyle Kan Taşı Kalesini koruyan zırhlı dev.',
    },
    abilities: [
      { en: 'Astral Core Matrix', uz: 'Yadro Qalqoni', ru: 'Матрица Ядра', tr: 'Çekirdek Kalkanı' },
      { en: 'Crystal Spike Volley', uz: 'Kristall Zarbasi', ru: 'Залп кристаллов', tr: 'Kristal Diken Yaylımı' },
    ],
    threat: 4,
  },
  yggdrasil: {
    title: { en: 'Twilight World-Tree Warden', uz: 'Qorong‘u Daraxt Titani', ru: 'Титан Сумеречного Древа', tr: 'Alacakaranlık Ağaç Titanı' },
    lore: {
      en: 'Corrupted elder treant towering over the Ent Citadel, slamming massive wooden fists up from beneath.',
      uz: 'Qadimiy o‘rmon titani; yerdan bahaybat yog‘och mushtlar chiqarib, zaharli gullar sochadi.',
      ru: 'Осквернённый древень-титан, бьющий гигантскими корнями из-под земли.',
      tr: 'Yerden devasa kök yumrukları çıkaran bozulmuş kadim orman titanı.',
    },
    abilities: [
      { en: 'Subterranean Ent Fist', uz: 'Yerosti Mushti', ru: 'Удар корня', tr: 'Kök Yumruğu' },
      { en: 'Violet Flame Bloom', uz: 'Binafsha Olov', ru: 'Фиолетовое пламя', tr: 'Mor Alev' },
    ],
    threat: 4,
  },
  chimera: {
    title: { en: 'Alchemical Apex Abomination', uz: 'Kimyoviy Yirtqich Ximera', ru: 'Кристальная Химера', tr: 'Kristal Kimera' },
    lore: {
      en: 'Born in the Obsidian Alchemy Lab from shattered crystal cores and volatile plague essences.',
      uz: 'Obsidian laboratoriyasida kristall va zahardan yaratilgan eng dahshatli alximik maxluq.',
      ru: 'Порождение Обсидиановой лаборатории из сплава кристаллов и чумной эссенции.',
      tr: 'Obsidyen Simya Laboratuvarında kristal ve zehirden doğan hibrit canavar.',
    },
    abilities: [
      { en: 'Violet Plasma Pillar', uz: 'Plazma Ustuni', ru: 'Столб плазмы', tr: 'Plazma Sütunu' },
      { en: 'Feral Charge', uz: 'Yovvoyi Hujum', ru: 'Яростный рывок', tr: 'Vahşi Saldırı' },
    ],
    threat: 4,
  },
  timekeeper: {
    title: { en: 'Lord of Astral Gears', uz: 'Vaqt va Tishli G‘ildiraklar Hokimi', ru: 'Повелитель Астральных Часов', tr: 'Astral Dişliler Lordu' },
    lore: {
      en: 'Wields giant astral buzzsaws and warps battle tempo inside the spinning Astral Clocktower.',
      uz: 'Bahaybat aylanuvchi arralar va vaqt sehrini boshqaruvchi Minora hukmdori.',
      ru: 'Владыка Астральной башни, управляющий гигантскими пилами и темпом времени.',
      tr: 'Dönen testereler ve zaman büyüsüyle Astral Saat Kulesini yönetir.',
    },
    abilities: [
      { en: 'Orbital Clock Saws', uz: 'Soat Arralari', ru: 'Часовые пилы', tr: 'Saat Testereleri' },
      { en: 'Chrono Dash', uz: 'Vaqt Sakrashi', ru: 'Рывок времени', tr: 'Zaman Atılımı' },
    ],
    threat: 4,
  },
  plague_leviathan: {
    title: { en: 'Dread Wyrm of Necropolis', uz: 'Zaharlashuvchi Leviafan', ru: 'Чумной Левиафан', tr: 'Veba Leviathanı' },
    lore: {
      en: 'Colossal sea-serpent mutated by necrotic toxins, whipping abyssal tentacles from deep mire.',
      uz: 'Nekropolis zaharidan ulkanlashgan dengiz ajdari; yerdan dahshatli paypaslagichlar chiqaradi.',
      ru: 'Колоссальный змей Некрополя, поражающий врагов ядовитыми щупальцами.',
      tr: 'Zehirli bataklıklardan korkunç dokunaçlar savuran devasa deniz ejderi.',
    },
    abilities: [
      { en: 'Abyss Tentacle Spike', uz: 'Paypaslagich Zarbasi', ru: 'Шип щупальца', tr: 'Dokunaç Dikeni' },
      { en: 'Blight Wave', uz: 'Zahar To‘lqini', ru: 'Чумная волна', tr: 'Zehir Dalgası' },
    ],
    threat: 4,
  },
  dread_captain: {
    title: { en: 'Phantom Admiral of Crimson Seas', uz: 'Qizil Dengiz Admirali', ru: 'Адмирал Багровой Армады', tr: 'Kızıl Armada Amirali' },
    lore: {
      en: 'Commands the ghost fleet from his flagship, raining cannon bombs and sweeping anchor cleaves.',
      uz: 'Arvoh floti qo‘mondoni; to‘p bombalari va og‘ir langar zarbalari bilan jang qiladi.',
      ru: 'Командир призрачного флота, обрушивающий пушечные залпы.',
      tr: 'Hayalet filosunun komutanı; top bombaları yağdırır.',
    },
    abilities: [
      { en: 'Armada Cannon Barrage', uz: 'To‘p Bombalari', ru: 'Пушечный обстрел', tr: 'Top Bombardımanı' },
      { en: 'Phantom Broadside', uz: 'Arvoh Hujumi', ru: 'Призрачный натиск', tr: 'Hayalet Baskını' },
    ],
    threat: 4,
  },
  sandstone_golem: {
    title: { en: 'Sun-Forged Solar Colossus', uz: 'Quyoshli Quvvat Kolossi', ru: 'Колосс Солнечного Храма', tr: 'Güneş Taşı Kolossu' },
    lore: {
      en: 'Titan carved from golden sandstone, calling down solar beams and judgment spears across the Sanctum.',
      uz: 'Oltin qumtoshdan yasalgan titan; osmondan hukm nayzalari va gorgon nurlari tushiradi.',
      ru: 'Титан из золотого песчаника, призывающий солнечные лучи и копья суда.',
      tr: 'Güneş ışınları ve yargı mızrakları çağıran altın kumtaşı titani.',
    },
    abilities: [
      { en: 'Judgment Spears', uz: 'Hukm Nayzalari', ru: 'Копья правосудия', tr: 'Yargı Mızrakları' },
      { en: 'Solar Gorgon Beam', uz: 'Quyosh Nuri', ru: 'Луч горгоны', tr: 'Gorgon Işını' },
    ],
    threat: 4,
  },
  malakor: {
    title: { en: 'Astral Emperor of Phase 1', uz: '1-Fazaning Astral Imperatori', ru: 'Астральный Император Фазы 1', tr: '1. Aşama Astral İmparatoru' },
    lore: {
      en: 'Supreme Sovereign of the Secret Starlight Sanctum. Commands celestial meteors, twin starlight lasers, and cosmic novas.',
      uz: 'Yashirin Yulduzlar Ma’badining oliy hukmdori. Osmondan meteorlar, lazer nurlari va kosmik portlashlar yog‘diradi.',
      ru: 'Верховный повелитель Тайного Святилища Звёзд. Призывает астральные метеоры, лазеры и космические сверхновые.',
      tr: 'Gizli Yıldızışığı Tapınağının Yüce İmparatoru. Göktaşları, yıldız lazerleri ve kozmik patlamalar yönetir.',
    },
    abilities: [
      { en: 'Astral Meteor Rain', uz: 'Astral Meteor Yomg‘iri', ru: 'Дождь астральных метеоров', tr: 'Astral Göktaşı Yağmuru' },
      { en: 'Starlight Judgment Laser', uz: 'Yulduz Lazeri', ru: 'Звёздный лазер суда', tr: 'Yıldızışığı Lazeri' },
      { en: 'Celestial Nova', uz: 'Kosmik Supernova', ru: 'Небесная сверхновая', tr: 'Göksel Nova' },
    ],
    threat: 5,
  },
  brimstone_warden: {
    title: { en: 'Gatekeeper of Hell I', uz: '1-Do‘zax Darvozaboni', ru: 'Страж Врат Пекла', tr: 'Cehennem I Bekçisi' },
    lore: {
      en: 'First demon lord beyond the Hell Portal, forging lava geysers and swinging twin brimstone axes.',
      uz: 'Do‘zax darvozasi ortidagi ilk hukmdor; lava favvoralari bilan maydonni yondiradi.',
      ru: 'Первый владыка за Вратами Ада, пробуждающий лавовые гейзеры.',
      tr: 'Cehennem Kapısının ardındaki ilk hükümdar; lav gayzerleri patlatır.',
    },
    abilities: [
      { en: 'Brimstone Lava Geyser', uz: 'Lava Favvorasi', ru: 'Лавовый гейзер', tr: 'Lav Gayzeri' },
      { en: 'Scorching Rush', uz: 'Olovli Hujum', ru: 'Огненный натиск', tr: 'Yakıcı Hücum' },
    ],
    threat: 4,
  },
  ash_reaper: {
    title: { en: 'Harvester of Ash Wastes', uz: 'Kul Cho‘li O‘roqchisi', ru: 'Жнец Пепельных Пустошей', tr: 'Kül Çölü Orakçısı' },
    lore: {
      en: 'Silent spectral reaper hurling spinning scythe boomerangs through suffocating ember storms.',
      uz: 'Aylanuvchi o‘roq bumeranglarini uloqtiruvchi sokin va halokatli o‘lim ruhi.',
      ru: 'Призрачный жнец, метающий вращающиеся косы сквозь пепельные бури.',
      tr: 'Kül fırtınaları içinden dönen tırpan bumerangları fırlatan hayalet biçici.',
    },
    abilities: [
      { en: 'Scythe Boomerang', uz: 'O‘roq Bumerang', ru: 'Бумеранг-коса', tr: 'Tırpan Bumerang' },
      { en: 'Ash Blink', uz: 'Kul Teleporti', ru: 'Пепельный скачок', tr: 'Kül Sıçraması' },
    ],
    threat: 4,
  },
  crimson_archfiend: {
    title: { en: 'Duke of Blood Spires', uz: 'Qonli Minoralar Gersogi', ru: 'Багровый Архидьявол', tr: 'Kızıl Başşeytan' },
    lore: {
      en: 'Winged archfiend commanding crimson flame waves and relentless aerial dive cleaves.',
      uz: 'Qizil alanga to‘lqinlarini boshqaruvchi va osmondan shiddat bilan tashlanuvchi qanotli iblis.',
      ru: 'Крылатый архидьявол, обрушивающий волны багрового огня.',
      tr: 'Kızıl ateş dalgaları ve hava saldırıları yöneten kanatlı başşeytan.',
    },
    abilities: [
      { en: 'Bloodfire Shockwave', uz: 'Qonli Olov To‘lqini', ru: 'Волна крови и огня', tr: 'Kan Ateşi Dalgası' },
      { en: 'Abyss Dive', uz: 'Osmon Zarbi', ru: 'Небесное пике', tr: 'Gök Dalışı' },
    ],
    threat: 4,
  },
  void_serpent_lord: {
    title: { en: 'Coil of the Nether Abyss', uz: 'Zulmat Tubsizligi Ajdari', ru: 'Повелитель Змеев Бездны', tr: 'Hiçlik Yılanı Lordu' },
    lore: {
      en: 'Ancient serpent sovereign slithering through Hell IV while radiating void shockrings.',
      uz: '4-Do‘zax tubida suzuvchi va halokatli bo‘shliq halqalarini tarqatuvchi qadimiy ilon hukmdor.',
      ru: 'Древний змей Бездны, выпускающий кольца пустотной ударной волны.',
      tr: 'Cehennem IV derinliklerinden hiçlik şok dalgaları yayan kadim yılan lordu.',
    },
    abilities: [
      { en: 'Abyss Shockring', uz: 'Zulmat Halqasi', ru: 'Кольцо бездны', tr: 'Uçurum Halkası' },
      { en: 'Void Barrage', uz: 'Bo‘shliq O‘qlari', ru: 'Залп пустоты', tr: 'Hiçlik Yaylımı' },
    ],
    threat: 4,
  },
  magma_colossus: {
    title: { en: 'Molten Mountain Titan', uz: 'Eriyotgan Tog‘ Titani', ru: 'Магмовый Колосс', tr: 'Magma Kolossu' },
    lore: {
      en: 'Living volcano armored in cooling crust, raining magma boulders and tectonic slams.',
      uz: 'Sovugan qoya va suyuq magmadan yaralgan tirik vulqon; osmondan tosh yomg‘iri yog‘diradi.',
      ru: 'Живой вулкан из магмы, обрушивающий раскалённые валуны.',
      tr: 'Magma kayaları ve sarsıcı darbeler yağdıran canlı yanardağ titani.',
    },
    abilities: [
      { en: 'Magma Boulder Rain', uz: 'Magma Toshlari', ru: 'Град магмовых глыб', tr: 'Magma Kayası Yağmuru' },
      { en: 'Volcanic Slam', uz: 'Vulqon Zarbasi', ru: 'Вулканический удар', tr: 'Volkan Darbesi' },
    ],
    threat: 4,
  },
  chain_sovereign: {
    title: { en: 'Jailer of Eternal Torment', uz: 'Abadiy Zanjirlar Hukmdori', ru: 'Владыка Вечных Цепей', tr: 'Ebedi Zincir Hükümdarı' },
    lore: {
      en: 'Commands barbed underworld chains that erupt from the floor to ensnare careless knights.',
      uz: 'Yerdan chiqib jangchini qamrab oluvchi jahannam zanjirlarining mutlaq egasi.',
      ru: 'Повелитель цепей преисподней, сковывающий неосторожных воинов.',
      tr: 'Savaşçıları kıstıran yeraltı zincirlerinin efendisi.',
    },
    abilities: [
      { en: 'Inferno Chain Snare', uz: 'Jahannam Qopqoni', ru: 'Адская цепная ловушка', tr: 'Cehennem Zinciri Tuzağı' },
      { en: 'Sovereign Lash', uz: 'Zanjir Qamchisi', ru: 'Удар владыки', tr: 'Hükümdar Kırbacı' },
    ],
    threat: 4,
  },
  hellforge_titan: {
    title: { en: 'Master of Demon Anvils', uz: 'Do‘zax Temirxonasi Ustasi', ru: 'Титан Адской Кузни', tr: 'Cehennem Ocağı Titanı' },
    lore: {
      en: 'Forges cursed blades in the seventh circle, shattering arenas with anvil slams and lava pillars.',
      uz: '7-do‘zaxda la’nati qilichlar yasovchi bahaybat temirchi titan.',
      ru: 'Кузнец проклятых клинков, сокрушающий арену молотом и лавой.',
      tr: 'Lanetli kılıçlar döven ve arenayı lava boğan devasa demirci titan.',
    },
    abilities: [
      { en: 'Forge Geyser', uz: 'Temirxona Olovi', ru: 'Кузнечный гейзер', tr: 'Ocak Gayzeri' },
      { en: 'Anvil Quake', uz: 'Zilzila Zarbi', ru: 'Удар наковальни', tr: 'Örs Sarsıntısı' },
    ],
    threat: 4,
  },
  seraphiel_fallen: {
    title: { en: 'Six-Winged Sovereign of Dread', uz: 'Olti Qanotli Qulagan Serafim', ru: 'Серафиэль, Падший Серафим', tr: 'Altı Kanatlı Düşmüş Seraf' },
    lore: {
      en: 'Once a celestial guardian, now burning with six dark-violet wings and unleashing cursed nightmare arcs.',
      uz: 'Olti qora-binafsha qanotli zulmat farishtasi; halokatli binafsha alanga va o‘roq to‘lqinlarini yog‘diradi.',
      ru: 'Падший шестикрылый хранитель, обрушивающий проклятые фиолетовые клинки кошмаров.',
      tr: 'Altı mor alev kanadıyla kabus dalgaları savuran düşmüş göksel muhafız.',
    },
    abilities: [
      { en: 'Six-Winged Eclipse', uz: 'Olti Qanot Soyasi', ru: 'Шестикрылое Затмение', tr: 'Altı Kanat Tutulması' },
      { en: 'Fallen Judgement', uz: 'Zulmat Hukmi', ru: 'Падший Суд', tr: 'Düşmüş Yargı' },
    ],
    threat: 5,
  },
  malgrath_abyssblade: {
    title: { en: 'Shadow Monarch of the Void Greatsword', uz: 'Bo‘shliq Qilichli Malgrath', ru: 'Малграт, Клинок Бездны', tr: 'Hiçlik Kılıcı Hükümdarı Malgrath' },
    lore: {
      en: 'An unstoppable obsidian warlord wielding a colossal violet greatsword and armored barrier.',
      uz: 'Bahaybat binafsha qilich va yengilmas qora zirh bilan qurollangan do‘zax sardori.',
      ru: 'Несокрушимый владыка бездны с колоссальным фиолетовым двуручным клинком.',
      tr: 'Devasa mor kılıcı ve yıkılmaz obsidyen zırhıyla durdurulamaz savaş lordu.',
    },
    abilities: [
      { en: 'Abyssblade Cleave', uz: 'Tubsizlik Zarbasi', ru: 'Рассечение Бездны', tr: 'Uçurum Biçişi' },
      { en: 'Obsidian Aegis', uz: 'Qora Zirh Qalqoni', ru: 'Эгида Обсидиана', tr: 'Obsidyen Kalkanı' },
    ],
    threat: 5,
  },
  drakthar_hydra: {
    title: { en: 'Pyre Dragon of the Eternal Inferno', uz: 'Uch Boshli Jahannam Ajdahosi', ru: 'Драктар, Трёхглавая Гидра', tr: 'Sonsuz Cehennem Üç Başlı Ejderhası' },
    lore: {
      en: 'A colossal three-headed inferno dragon guarding Hell X, raining magma geysers and triple flame breaths.',
      uz: 'Do‘zax X darvozasini qo‘riqlovchi uch boshli olov ajdahosi; lava favvoralari va uch karra alanga sochadi.',
      ru: 'Колоссальный трёхглавый дракон Десятого Пекла, извергающий лавовые гейзеры.',
      tr: 'Cehennem X kapısını koruyan, üç başlı alev püskürten devasa ejderha.',
    },
    abilities: [
      { en: 'Tri-Headed Inferno', uz: 'Uch Boshli Alanga', ru: 'Тройное Пекло', tr: 'Üç Başlı Alev' },
      { en: 'Molten Skyfall', uz: 'Olovli Meteoritlar', ru: 'Огненный Метеорит', tr: 'Erimiş Gökyüzü' },
    ],
    threat: 5,
  },
  abyssal_vanguard: {
    title: {
      en: 'Secret World Mini-Boss · Violet Dreadlord',
      uz: 'Maxfiy Dunyo Mini-Bossi · Binafsha Iblis Hukmdori',
      ru: 'Мини-Босс Тайного Мира · Фиолетовый Владыка',
      tr: 'Gizli Dünya Mini Bossu · Mor Dehşet Lordu',
    },
    lore: {
      en: 'Malzar guards the outer sanctum of the Crimson Throne shrouded in violet abyssal flames. Until Malzar falls, Hell Emperor Azrathor will never descend.',
      uz: 'Malzar — Qizil Taxt ostonasini qo‘riqlovchi binafsha alangali maxfiy mini-boss. Uni mag‘lub etmaguncha haqiqiy boss Do‘zax Imperatori Azrathor chiqmaydi!',
      ru: 'Малзар охраняет подступы к Багровому Трону в фиолетовом пламени. Пока он не повержен, Император Ада Азратор не явится.',
      tr: 'Malzar, Kızıl Tahtın girişini mor cehennem alevleriyle korur. Malzar yenilmeden Cehennem İmparatoru Azrathor ortaya çıkmaz.',
    },
    abilities: [
      { en: 'Violet Aether Pillars', uz: 'Binafsha Alanga Ustunlari', ru: 'Фиолетовые столпы пламени', tr: 'Mor Alev Sütunları' },
      { en: 'Dread Claw Shockwave', uz: 'Iblis Panja Zarbasi', ru: 'Ударная волна когтей', tr: 'Pençe Şok Dalgası' },
      { en: 'Abyssal Vortex Slam', uz: 'Tubsizlik Girdobi Zarbasi', ru: 'Вихревой удар бездны', tr: 'Uçurum Girdabı Darbesi' },
    ],
    threat: 5,
  },
  hell_emperor: {
    title: { en: 'Supreme Hell Emperor · Phase 2 Apex', uz: 'Oliy Do‘zax Imperatori · 2-Faza Cho‘qqisi', ru: 'Верховный Император Ада · Предел Фазы 2', tr: 'Yüce Cehennem İmparatoru · 2. Aşama Zirvesi' },
    lore: {
      en: 'Azrathor, Eternal Sovereign of the Crimson Throne. Unmatched in wrath, forging chained snares, magma cataclysms, and apocalyptic crimson shockwaves.',
      uz: 'Azrathor — Qizil Taxtning abadiy va eng qudratli Imperatori. 62,000 jon, jahannam zanjirlari va apokaliptik alanga to‘lqinlari bilan hamma narsani kulga aylantiradi.',
      ru: 'Азратор — Вечный Император Багрового Трона. Обладает колоссальной мощью, адскими цепями и апокалиптическими волнами пламени.',
      tr: 'Kızıl Tahtın Ebedi Hükümdarı Azrathor. Cehennem zincirleri ve kıyamet alev dalgalarıyla eşsiz güce sahiptir.',
    },
    abilities: [
      { en: 'Inferno Chain Snare', uz: 'Jahannam Zanjir Qopqoni', ru: 'Адская цепная ловушка', tr: 'Cehennem Zinciri Tuzağı' },
      { en: 'Abyss Shockwaves', uz: 'Tubsizlik Zarba To‘lqinlari', ru: 'Ударные волны бездны', tr: 'Uçurum Şok Dalgaları' },
      { en: 'Apocalypse Crimson Nova', uz: 'Apokalipsis Qizil Portlashi', ru: 'Багровая сверхновая заката', tr: 'Kıyamet Kızıl Novası' },
    ],
    threat: 5,
  },
};

const CODEX_BOSSES: CodexBossEntry[] = LEVELS.flatMap((lvl, idx) => {
  const list: Array<NonNullable<(typeof lvl)['boss']>> = [];
  if (lvl.miniBoss) list.push(lvl.miniBoss);
  if (lvl.boss) list.push(lvl.boss);
  return list.map((b) => {
    const meta = BOSS_DESCRIPTIONS[b.kind];
    return {
      kind: b.kind,
      phase: (lvl.phase ?? 1) as 1 | 2,
      worldIndex: idx,
      isFinale: b.kind === 'malakor' || b.kind === 'hell_emperor',
      hp: b.hp,
      shieldHp: b.shieldHp ?? 0,
      threat: meta.threat,
      name: b.name,
      title: meta.title,
      lore: meta.lore,
      abilities: meta.abilities,
    };
  });
});

function makeDummyEnemy(kind: EnemyKind, x: number, y: number, facing: 1 | -1 = -1): Enemy {
  return {
    id: 1,
    kind,
    x: x - 11,
    y: y - 24,
    w: 22,
    h: 24,
    vx: 0,
    vy: 0,
    baseX: x - 11,
    baseY: y - 24,
    facing,
    hp: 100,
    maxHp: 100,
    shieldHp: 0,
    maxShieldHp: 0,
    hurtTimer: 0,
    animTime: 0,
    animState: 'idle',
    idlePauseTimer: 0,
    attackTimer: 0,
    specialTimer: 0,
    specialState: 'patrol',
    patrolMinX: 0,
    patrolMaxX: 300,
    shootCooldown: 0,
    dead: false,
  };
}

function makeDummyBoss(kind: BossKind, x: number, floorY: number, facing: 1 | -1 = -1, phase: 1 | 2 = 1): Boss {
  const isTitan =
    kind === 'vorthak_core' ||
    kind === 'yggdrasil' ||
    kind === 'chimera' ||
    kind === 'plague_leviathan' ||
    kind === 'sandstone_golem' ||
    kind === 'magma_colossus' ||
    kind === 'hellforge_titan' ||
    kind === 'malgrath_abyssblade' ||
    kind === 'drakthar_hydra' ||
    kind === 'abyssal_vanguard' ||
    kind === 'hell_emperor';
  const w = isTitan ? 34 : 28;
  const h = isTitan ? 34 : 30;
  return {
    kind,
    name: '',
    title: '',
    x: x - w / 2,
    y: floorY - h,
    w,
    h,
    vx: 0,
    vy: 0,
    facing,
    hp: 1000,
    maxHp: 1000,
    shieldHp: 0,
    maxShieldHp: 0,
    shieldRegenTimer: 0,
    phase,
    phaseTriggered: phase === 2,
    state: 'idle',
    stateTimer: 0,
    hurtTimer: 0,
    animTime: 0,
    arenaMinX: 0,
    arenaMaxX: 400,
    arenaFloorY: floorY,
    active: true,
    defeated: false,
    attackCycle: 0,
    pullTimer: 0,
    pullDir: 0,
    suctionTimer: 0,
    orbitTimer: 0,
    afterimages: [],
  };
}

let sharedScratchCanvas: HTMLCanvasElement | null = null;
function getScratchCanvas(w: number, h: number): HTMLCanvasElement {
  if (!sharedScratchCanvas) {
    sharedScratchCanvas = document.createElement('canvas');
  }
  if (sharedScratchCanvas.width !== w || sharedScratchCanvas.height !== h) {
    sharedScratchCanvas.width = w;
    sharedScratchCanvas.height = h;
  }
  return sharedScratchCanvas;
}

/** Draw an enemy or boss at arbitrary logical scale; if locked, composite pitch-black (#020308) silhouette! */
function drawCreaturePortrait(
  targetCtx: CanvasRenderingContext2D,
  w: number,
  h: number,
  opts: {
    type: 'demon' | 'boss';
    kind: EnemyKind | BossKind;
    phase: 1 | 2;
    unlocked: boolean;
    time: number;
    zoom: number;
  }
): void {
  const { type, kind, phase, unlocked, time, zoom } = opts;
  const cx = w * 0.5;
  const footY = type === 'boss' ? h * 0.84 : h * 0.8;

  if (unlocked) {
    targetCtx.save();
    targetCtx.translate(cx, footY);
    targetCtx.scale(zoom, zoom);
    if (type === 'demon') {
      const dummy = makeDummyEnemy(kind as EnemyKind, 0, 0, -1);
      dummy.animTime = time;
      renderEnemy25D(targetCtx, dummy, time, phase === 2);
    } else {
      const dummy = makeDummyBoss(kind as BossKind, 0, 0, -1, phase);
      dummy.animTime = time;
      renderBoss25D(targetCtx, dummy, time, -80, -14, phase === 2);
    }
    targetCtx.restore();
    return;
  }

  // Locked: render to scratch canvas, tint purely pitch-black (#020308), then composite to main canvas
  const scratchW = Math.max(64, Math.ceil(w));
  const scratchH = Math.max(64, Math.ceil(h));
  const scratch = getScratchCanvas(scratchW, scratchH);
  const sCtx = scratch.getContext('2d');
  if (!sCtx) return;

  sCtx.clearRect(0, 0, scratchW, scratchH);
  sCtx.save();
  sCtx.translate(scratchW * 0.5, footY);
  sCtx.scale(zoom, zoom);
  if (type === 'demon') {
    const dummy = makeDummyEnemy(kind as EnemyKind, 0, 0, -1);
    dummy.animTime = time;
    renderEnemy25D(sCtx, dummy, time, phase === 2);
  } else {
    const dummy = makeDummyBoss(kind as BossKind, 0, 0, -1, phase);
    dummy.animTime = time;
    renderBoss25D(sCtx, dummy, time, -80, -14, phase === 2);
  }
  sCtx.restore();

  sCtx.save();
  sCtx.globalCompositeOperation = 'source-in';
  sCtx.fillStyle = '#020308';
  sCtx.fillRect(0, 0, scratchW, scratchH);
  sCtx.restore();

  targetCtx.save();
  targetCtx.drawImage(scratch, 0, 0, w, h);
  targetCtx.restore();
}

function CreatureStageCanvas({
  type,
  kind,
  phase,
  unlocked,
  width,
  height,
  zoom,
  ambient = true,
  className = '',
}: {
  type: 'demon' | 'boss';
  kind: EnemyKind | BossKind;
  phase: 1 | 2;
  unlocked: boolean;
  width: number;
  height: number;
  zoom: number;
  ambient?: boolean;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);

    let rafId = 0;
    const start = performance.now();

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (ambient) {
        if (phase === 2) {
          // Volcanic obsidian cavern background: ZERO white, ZERO conic rays, ZERO circular rings
          const bg = ctx.createLinearGradient(0, 0, 0, height);
          bg.addColorStop(0, '#090204');
          bg.addColorStop(0.65, '#190509');
          bg.addColorStop(1, '#2d0906');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, width, height);

          if (unlocked && width > 2) {
            const emberGlow = ctx.createRadialGradient(
              width * 0.5,
              height * 0.72,
              4,
              width * 0.5,
              height * 0.72,
              width * 0.52
            );
            emberGlow.addColorStop(0, 'rgba(249, 115, 22, 0.34)');
            emberGlow.addColorStop(0.6, 'rgba(225, 29, 72, 0.14)');
            emberGlow.addColorStop(1, 'rgba(18, 4, 8, 0)');
            ctx.fillStyle = emberGlow;
            ctx.fillRect(0, 0, width, height);
          }

          // Jagged basalt obsidian spires in background
          ctx.fillStyle = '#060103';
          ctx.beginPath();
          ctx.moveTo(0, height);
          ctx.lineTo(0, height * 0.74);
          ctx.lineTo(width * 0.14, height * 0.42);
          ctx.lineTo(width * 0.28, height * 0.72);
          ctx.lineTo(width * 0.48, height * 0.82);
          ctx.lineTo(width * 0.72, height * 0.68);
          ctx.lineTo(width * 0.87, height * 0.38);
          ctx.lineTo(width, height * 0.72);
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();

          // Rising magma ember sparks
          const sparkCount = width > 180 ? 18 : 8;
          for (let i = 0; i < sparkCount; i++) {
            const px = ((i * 53.7 + Math.sin(t * 0.8 + i) * 14) % width + width) % width;
            const py = height - ((t * (22 + (i % 4) * 9) + i * 29) % height);
            ctx.fillStyle = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb923c' : '#e11d48';
            ctx.globalAlpha = unlocked ? 0.68 : 0.24;
            ctx.fillRect(px, py, 2, 2);
          }
          ctx.globalAlpha = 1;

          // Magma fissure floor line
          ctx.fillStyle = unlocked ? '#ea580c' : '#450a0a';
          ctx.fillRect(0, height * 0.86, width, 2);
        } else {
          // Aether Sanctum backdrop
          const bg = ctx.createLinearGradient(0, 0, 0, height);
          bg.addColorStop(0, '#04091a');
          bg.addColorStop(0.65, '#0b1838');
          bg.addColorStop(1, '#122247');
          ctx.fillStyle = bg;
          ctx.fillRect(0, 0, width, height);

          if (unlocked && width > 2) {
            const aura = ctx.createRadialGradient(
              width * 0.5,
              height * 0.6,
              4,
              width * 0.5,
              height * 0.6,
              width * 0.54
            );
            aura.addColorStop(0, 'rgba(34, 211, 238, 0.28)');
            aura.addColorStop(0.55, 'rgba(139, 92, 246, 0.14)');
            aura.addColorStop(1, 'rgba(4, 9, 26, 0)');
            ctx.fillStyle = aura;
            ctx.fillRect(0, 0, width, height);
          }

          const starCount = width > 180 ? 16 : 6;
          for (let i = 0; i < starCount; i++) {
            const sx = (i * 61.3) % width;
            const sy = (i * 37.9) % (height * 0.72);
            ctx.fillStyle = i % 2 === 0 ? '#67e8f9' : '#fde047';
            ctx.globalAlpha = (unlocked ? 0.45 : 0.18) + Math.sin(t * 2 + i) * 0.2;
            ctx.fillRect(sx, sy, 1.8, 1.8);
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = unlocked ? '#38bdf8' : '#1e293b';
          ctx.fillRect(0, height * 0.86, width, 2);
        }
      }

      // Soft dark pedestal behind locked silhouette so pure black silhouette still reads clearly
      if (!unlocked && width > 2) {
        const backGlow = ctx.createRadialGradient(
          width * 0.5,
          height * 0.55,
          4,
          width * 0.5,
          height * 0.55,
          width * 0.42
        );
        backGlow.addColorStop(0, phase === 2 ? 'rgba(127, 29, 29, 0.36)' : 'rgba(51, 65, 85, 0.42)');
        backGlow.addColorStop(1, 'rgba(2, 3, 8, 0)');
        ctx.fillStyle = backGlow;
        ctx.fillRect(0, 0, width, height);
      }

      drawCreaturePortrait(ctx, width, height, {
        type,
        kind,
        phase,
        unlocked,
        time: t,
        zoom,
      });

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [type, kind, phase, unlocked, width, height, zoom, ambient]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      className={`block ${className}`}
    />
  );
}

interface AtlasNodeCoord {
  worldIndex: number;
  xPct: number;
  yPct: number;
}

const PHASE1_ATLAS_COORDS: AtlasNodeCoord[] = [
  { worldIndex: 0, xPct: 0.08, yPct: 0.72 },
  { worldIndex: 1, xPct: 0.17, yPct: 0.44 },
  { worldIndex: 2, xPct: 0.27, yPct: 0.69 },
  { worldIndex: 3, xPct: 0.36, yPct: 0.36 },
  { worldIndex: 4, xPct: 0.46, yPct: 0.66 },
  { worldIndex: 5, xPct: 0.55, yPct: 0.33 },
  { worldIndex: 6, xPct: 0.64, yPct: 0.65 },
  { worldIndex: 7, xPct: 0.73, yPct: 0.35 },
  { worldIndex: 8, xPct: 0.82, yPct: 0.64 },
  { worldIndex: 9, xPct: 0.90, yPct: 0.42 },
  { worldIndex: 10, xPct: 0.92, yPct: 0.17 },
];

const PHASE2_ATLAS_COORDS: AtlasNodeCoord[] = [
  { worldIndex: 11, xPct: 0.08, yPct: 0.72 },
  { worldIndex: 12, xPct: 0.17, yPct: 0.44 },
  { worldIndex: 13, xPct: 0.27, yPct: 0.69 },
  { worldIndex: 14, xPct: 0.36, yPct: 0.36 },
  { worldIndex: 15, xPct: 0.46, yPct: 0.66 },
  { worldIndex: 16, xPct: 0.55, yPct: 0.33 },
  { worldIndex: 17, xPct: 0.64, yPct: 0.65 },
  { worldIndex: 18, xPct: 0.73, yPct: 0.35 },
  { worldIndex: 19, xPct: 0.82, yPct: 0.64 },
  { worldIndex: 20, xPct: 0.90, yPct: 0.42 },
  { worldIndex: 21, xPct: 0.92, yPct: 0.17 },
];

export function BestiaryModal({
  lang,
  t,
  slainEnemies,
  defeatedBosses,
  levelsCleared,
  relicsFound,
  phase2Unlocked,
  isOwner,
  onEnterWorld,
  onClose,
}: BestiaryModalProps) {
  const copy = useMemo(() => getCopy(lang), [lang]);
  const [activeTab, setActiveTab] = useState<BestiaryTab>('map');
  const [mapPhase, setMapPhase] = useState<1 | 2>(phase2Unlocked ? 2 : 1);
  const [selectedWorldIndex, setSelectedWorldIndex] = useState<number>(phase2Unlocked ? 11 : 0);

  const [phaseFilter, setPhaseFilter] = useState<CodexPhaseFilter>('all');
  const [catFilter, setCatFilter] = useState<CodexCategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCodexKey, setSelectedCodexKey] = useState<string>('boss:malakor');

  const slainSet = useMemo(
    () => new Set(isOwner ? CODEX_ENEMIES.map((e) => e.kind) : slainEnemies),
    [isOwner, slainEnemies]
  );
  const bossSet = useMemo(
    () => new Set(isOwner ? CODEX_BOSSES.map((b) => b.kind) : defeatedBosses),
    [isOwner, defeatedBosses]
  );
  const clearedSet = useMemo(
    () => new Set(isOwner ? LEVELS.map((l) => l.id) : levelsCleared),
    [isOwner, levelsCleared]
  );
  const relicSet = useMemo(
    () => new Set(isOwner ? LEVELS.map((l) => l.id) : relicsFound),
    [isOwner, relicsFound]
  );

  const totalDiscoverable = CODEX_ENEMIES.length + CODEX_BOSSES.length;
  const totalDiscovered =
    CODEX_ENEMIES.filter((e) => slainSet.has(e.kind)).length +
    CODEX_BOSSES.filter((b) => bossSet.has(b.kind)).length;

  const phase1MainCleared = useMemo(
    () => LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 1).every((l) => clearedSet.has(l.id)),
    [clearedSet]
  );
  const phase2MainCleared = useMemo(
    () => LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 2).every((l) => clearedSet.has(l.id)),
    [clearedSet]
  );

  const isWorldPlayable = (lvlIdx: number): boolean => {
    if (isOwner) return true;
    const lvl = LEVELS[lvlIdx];
    if (!lvl) return false;
    const p = lvl.phase ?? 1;
    if (lvl.isSecret) {
      return p === 2 ? phase2Unlocked && phase2MainCleared : phase1MainCleared;
    }
    if (p === 2) {
      return phase2Unlocked && (lvl.id === 11 || clearedSet.has(lvl.id - 1));
    }
    return true;
  };

  // Atlas Canvas Rendering
  const atlasCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [hoveredAtlasWorld, setHoveredAtlasWorld] = useState<number | null>(null);

  useEffect(() => {
    if (activeTab !== 'map') return;
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const coords = mapPhase === 2 ? PHASE2_ATLAS_COORDS : PHASE1_ATLAS_COORDS;
    let rafId = 0;
    const start = performance.now();

    const drawAtlas = (now: number) => {
      const rect = canvas.getBoundingClientRect();
      const cssW = Math.max(320, Math.round(rect.width || 620));
      const cssH = Math.max(240, Math.round(rect.height || 340));
      const dpr = Math.min(2.5, window.devicePixelRatio || 1);
      if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
        canvas.width = Math.round(cssW * dpr);
        canvas.height = Math.round(cssH * dpr);
      }

      const time = (now - start) / 1000;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssW, cssH);

      const isHell = mapPhase === 2;

      // 1. Deep Atmospheric Sky Base
      const bg = ctx.createLinearGradient(0, 0, 0, cssH);
      if (isHell) {
        bg.addColorStop(0, '#070104');
        bg.addColorStop(0.46, '#1a040a');
        bg.addColorStop(0.78, '#300908');
        bg.addColorStop(1, '#120305');
      } else {
        bg.addColorStop(0, '#020614');
        bg.addColorStop(0.48, '#081736');
        bg.addColorStop(0.82, '#0e2854');
        bg.addColorStop(1, '#07142e');
      }
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, cssW, cssH);

      // 2. Celestial Horizon Signature (Phase 1 Aurora Curtains vs Phase 2 Eclipsed Blood Moon & Calderas)
      if (isHell) {
        // Eclipsed Crimson Moon Halo (upper-right sky — zero circular outline rings, soft atmospheric wash + obsidian crescent core)
        const moonX = cssW * 0.79;
        const moonY = cssH * 0.22;
        const moonHalo = ctx.createRadialGradient(moonX, moonY, 6, moonX, moonY, 68);
        moonHalo.addColorStop(0, 'rgba(251, 146, 60, 0.55)');
        moonHalo.addColorStop(0.38, 'rgba(225, 29, 72, 0.28)');
        moonHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = moonHalo;
        ctx.fillRect(moonX - 70, moonY - 70, 140, 140);

        ctx.fillStyle = '#090205';
        ctx.beginPath();
        ctx.arc(moonX, moonY, 20, 0, Math.PI * 2);
        ctx.fill();
        // Glowing crescent rim
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(moonX, moonY, 20.5, -Math.PI * 0.65, Math.PI * 0.28);
        ctx.stroke();

        // Subtle volcanic haze bands
        for (let b = 0; b < 3; b++) {
          const yBand = cssH * (0.28 + b * 0.14);
          const hg = ctx.createLinearGradient(0, yBand - 22, 0, yBand + 22);
          hg.addColorStop(0, 'rgba(249, 115, 22, 0)');
          hg.addColorStop(0.5, `rgba(225, 29, 72, ${0.09 - b * 0.02})`);
          hg.addColorStop(1, 'rgba(249, 115, 22, 0)');
          ctx.fillStyle = hg;
          ctx.fillRect(0, yBand - 22, cssW, 44);
        }
      } else {
        // Sweeping Aether Aurora Curtains
        ctx.save();
        for (let a = 0; a < 2; a++) {
          ctx.beginPath();
          const baseY = cssH * (0.18 + a * 0.12);
          ctx.moveTo(0, baseY);
          for (let x = 0; x <= cssW; x += 24) {
            const wy = baseY + Math.sin(x * 0.015 + time * (0.7 + a * 0.3) + a * 2) * 14;
            ctx.lineTo(x, wy);
          }
          ctx.lineTo(cssW, baseY - 38);
          ctx.lineTo(0, baseY - 38);
          ctx.closePath();
          const aur = ctx.createLinearGradient(0, baseY - 38, 0, baseY + 14);
          aur.addColorStop(0, 'rgba(34, 211, 238, 0)');
          aur.addColorStop(0.55, a === 0 ? 'rgba(56, 189, 248, 0.16)' : 'rgba(167, 139, 250, 0.13)');
          aur.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = aur;
          ctx.fill();
        }
        // Celestial Astral Glow in upper-right
        const aX = cssW * 0.8;
        const aY = cssH * 0.2;
        const starSun = ctx.createRadialGradient(aX, aY, 3, aX, aY, 64);
        starSun.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
        starSun.addColorStop(0.4, 'rgba(56, 189, 248, 0.2)');
        starSun.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = starSun;
        ctx.fillRect(aX - 66, aY - 66, 132, 132);
        ctx.restore();
      }

      // 3. Crisp Cartographic Longitude/Latitude Curves & Micro-Ticks
      ctx.strokeStyle = isHell ? 'rgba(249, 115, 22, 0.09)' : 'rgba(56, 189, 248, 0.09)';
      ctx.lineWidth = 1;
      for (let gx = 36; gx < cssW; gx += 52) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, cssH);
        ctx.stroke();
      }
      for (let gy = 36; gy < cssH; gy += 48) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(cssW, gy);
        ctx.stroke();
      }

      // 4. Far & Mid Biome Terrain Silhouettes + Landmarks
      // Far mountain layer
      ctx.fillStyle = isHell ? '#160308' : '#06132b';
      ctx.beginPath();
      ctx.moveTo(0, cssH);
      for (let i = 0; i <= 16; i++) {
        const mx = (cssW * i) / 16;
        const ridge =
          cssH * 0.56 +
          Math.sin(i * 1.35 + (isHell ? 1.8 : 0.4)) * 22 +
          Math.cos(i * 2.7) * 10;
        ctx.lineTo(mx, ridge);
      }
      ctx.lineTo(cssW, cssH);
      ctx.closePath();
      ctx.fill();

      // Near ridge layer with crisp rim glow
      ctx.beginPath();
      ctx.moveTo(0, cssH);
      const nearPts: Array<[number, number]> = [];
      for (let i = 0; i <= 14; i++) {
        const mx = (cssW * i) / 14;
        const my =
          cssH * 0.72 +
          Math.sin(i * 1.7 + (isHell ? 3.2 : 1.1)) * 16 +
          (isHell && (i === 3 || i === 11) ? -24 : 0);
        nearPts.push([mx, my]);
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(cssW, cssH);
      ctx.closePath();
      ctx.fillStyle = isHell ? '#200509' : '#091a38';
      ctx.fill();
      ctx.strokeStyle = isHell ? 'rgba(249, 115, 22, 0.34)' : 'rgba(56, 189, 248, 0.3)';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      nearPts.forEach(([x, y], idx) => (idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
      ctx.stroke();

      if (isHell) {
        // Winding Molten Lava River cutting across bottom terrain + glowing fissures
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, cssH * 0.87);
        ctx.bezierCurveTo(cssW * 0.25, cssH * 0.81, cssW * 0.45, cssH * 0.94, cssW * 0.7, cssH * 0.84);
        ctx.bezierCurveTo(cssW * 0.85, cssH * 0.79, cssW * 0.94, cssH * 0.86, cssW, cssH * 0.82);
        ctx.strokeStyle = 'rgba(220, 38, 38, 0.45)';
        ctx.lineWidth = 10;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
        ctx.lineWidth = 4.5;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.stroke();
        ctx.restore();

        // Jagged Obsidian Citadel Spires at Hell Throne & Mid Peak
        const drawCitadel = (cx: number, cy: number, scale: number) => {
          ctx.fillStyle = '#0e0206';
          ctx.beginPath();
          ctx.moveTo(cx - 18 * scale, cy);
          ctx.lineTo(cx - 14 * scale, cy - 28 * scale);
          ctx.lineTo(cx - 7 * scale, cy - 18 * scale);
          ctx.lineTo(cx, cy - 44 * scale);
          ctx.lineTo(cx + 7 * scale, cy - 18 * scale);
          ctx.lineTo(cx + 14 * scale, cy - 30 * scale);
          ctx.lineTo(cx + 18 * scale, cy);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.42)';
          ctx.lineWidth = 1;
          ctx.stroke();
        };
        drawCitadel(cssW * 0.82, cssH * 0.68, 0.95);
        drawCitadel(cssW * 0.22, cssH * 0.65, 0.72);
      } else {
        // Floating Aether Sky-Sanctum Islands & World Tree Landmark
        const islands = [
          { x: cssW * 0.16, y: cssH * 0.26, w: 48 },
          { x: cssW * 0.49, y: cssH * 0.18, w: 62 },
          { x: cssW * 0.84, y: cssH * 0.34, w: 44 },
        ];
        for (let idx = 0; idx < islands.length; idx++) {
          const isl = islands[idx];
          const bob = Math.sin(time * 1.4 + idx * 1.7) * 3.5;
          ctx.fillStyle = '#0c1f45';
          ctx.beginPath();
          ctx.moveTo(isl.x - isl.w * 0.5, isl.y + bob);
          ctx.lineTo(isl.x + isl.w * 0.5, isl.y + bob);
          ctx.lineTo(isl.x + isl.w * 0.22, isl.y + bob + 16);
          ctx.lineTo(isl.x, isl.y + bob + 24);
          ctx.lineTo(isl.x - isl.w * 0.25, isl.y + bob + 14);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.45)';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        // Flowing luminous Aether river down bottom ridge
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, cssH * 0.86);
        ctx.bezierCurveTo(cssW * 0.3, cssH * 0.92, cssW * 0.6, cssH * 0.8, cssW, cssH * 0.88);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.26)';
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(165, 243, 252, 0.58)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.restore();
      }

      // 5. Crisp Atmospheric Embers / Starlight & Shooting Sparks
      for (let i = 0; i < 40; i++) {
        const px = ((i * 73.1 + Math.sin(time * 0.55 + i) * 18) % cssW + cssW) % cssW;
        const py = isHell
          ? cssH - ((time * (22 + (i % 5) * 7) + i * 31) % cssH)
          : (i * 41.7) % (cssH * 0.78);
        const sz = i % 5 === 0 ? 2.6 : 1.7;
        ctx.fillStyle = isHell
          ? i % 3 === 0
            ? '#fde047'
            : i % 3 === 1
            ? '#f97316'
            : '#f43f5e'
          : i % 3 === 0
          ? '#a5f3fc'
          : i % 3 === 1
          ? '#fde047'
          : '#c4b5fd';
        ctx.globalAlpha = isHell ? 0.65 : 0.38 + Math.sin(time * 2.4 + i) * 0.3;
        ctx.beginPath();
        ctx.moveTo(px, py - sz);
        ctx.lineTo(px + sz, py);
        ctx.lineTo(px, py + sz);
        ctx.lineTo(px - sz, py);
        ctx.closePath();
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      // 6. Dual-Layer Glowing Ley-line Splines with Animated Twin Comets
      for (let i = 0; i < coords.length - 1; i++) {
        const a = coords[i];
        const b = coords[i + 1];
        const ax = a.xPct * cssW;
        const ay = a.yPct * cssH;
        const bx = b.xPct * cssW;
        const by = b.yPct * cssH;
        const lvlB = LEVELS[b.worldIndex];
        const activeLink = clearedSet.has(LEVELS[a.worldIndex].id) || isOwner;
        const isSecretLink = Boolean(lvlB.isSecret);

        const midX = (ax + bx) * 0.5;
        const midY = (ay + by) * 0.5 - (i % 2 === 0 ? 18 : -18);

        ctx.save();
        if (activeLink) {
          ctx.strokeStyle = isHell
            ? isSecretLink
              ? 'rgba(244, 63, 94, 0.28)'
              : 'rgba(249, 115, 22, 0.28)'
            : isSecretLink
            ? 'rgba(251, 191, 36, 0.28)'
            : 'rgba(34, 211, 238, 0.26)';
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.quadraticCurveTo(midX, midY, bx, by);
          ctx.stroke();
        }

        ctx.strokeStyle = isHell
          ? isSecretLink
            ? '#fb7185'
            : activeLink
            ? '#fb923c'
            : '#5c141d'
          : isSecretLink
          ? '#fde047'
          : activeLink
          ? '#38bdf8'
          : '#1e3a5f';
        ctx.lineWidth = activeLink ? 2.4 : 1.5;
        if (!activeLink) ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.quadraticCurveTo(midX, midY, bx, by);
        ctx.stroke();
        ctx.setLineDash([]);

        if (activeLink) {
          for (let cIdx = 0; cIdx < 2; cIdx++) {
            const p = (time * 0.52 + i * 0.17 + cIdx * 0.5) % 1;
            const ip = 1 - p;
            const px = ip * ip * ax + 2 * ip * p * midX + p * p * bx;
            const py = ip * ip * ay + 2 * ip * p * midY + p * p * by;
            ctx.fillStyle = isHell ? (cIdx === 0 ? '#fde047' : '#fb7185') : cIdx === 0 ? '#fde047' : '#a5f3fc';
            ctx.beginPath();
            ctx.moveTo(px, py - 4);
            ctx.lineTo(px + 4, py);
            ctx.lineTo(px, py + 4);
            ctx.lineTo(px - 4, py);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // 7. Crisp Faceted Citadel / Celestial Emblem Nodes (ZERO circular rings in Hell, ZERO crosses!)
      for (const node of coords) {
        const lvl = LEVELS[node.worldIndex];
        const nx = node.xPct * cssW;
        const ny = node.yPct * cssH;
        const isSel = selectedWorldIndex === node.worldIndex;
        const isHov = hoveredAtlasWorld === node.worldIndex;
        const cleared = clearedSet.has(lvl.id);
        const playable = isWorldPlayable(node.worldIndex);
        const isSecret = Boolean(lvl.isSecret);
        const bossCleared = lvl.boss ? bossSet.has(lvl.boss.kind) : false;
        const size = (isSecret ? 14.5 : 11.5) + (isSel ? 3 : isHov ? 2 : 0);

        // Soft radial aura
        if ((isSel || isHov || isSecret || cleared) && size > 2) {
          const pulse = 1 + Math.sin(time * 3.8 + node.worldIndex) * 0.14;
          const auraR = Math.max(4, size * (isSel ? 2.6 : 1.95) * pulse);
          const g = ctx.createRadialGradient(nx, ny, 2, nx, ny, auraR);
          g.addColorStop(
            0,
            isHell
              ? isSecret
                ? 'rgba(244, 63, 94, 0.58)'
                : 'rgba(249, 115, 22, 0.48)'
              : isSecret
              ? 'rgba(251, 191, 36, 0.58)'
              : 'rgba(34, 211, 238, 0.46)'
          );
          g.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(nx - auraR, ny - auraR, auraR * 2, auraR * 2);
        }

        // Animated rotating octagonal reticle on selected or hovered realm
        if (isSel || isHov) {
          ctx.save();
          ctx.translate(nx, ny);
          ctx.rotate(time * (isSel ? 0.9 : 1.4));
          const retR = size + 6.5;
          ctx.strokeStyle = isSel ? '#fde047' : isHell ? '#fb923c' : '#67e8f9';
          ctx.lineWidth = 1.4;
          for (let corner = 0; corner < 4; corner++) {
            const ang = (corner * Math.PI) / 2;
            const cx1 = Math.cos(ang) * retR;
            const cy1 = Math.sin(ang) * retR;
            const cx2 = Math.cos(ang + 0.36) * (retR - 2.5);
            const cy2 = Math.sin(ang + 0.36) * (retR - 2.5);
            const cx3 = Math.cos(ang - 0.36) * (retR - 2.5);
            const cy3 = Math.sin(ang - 0.36) * (retR - 2.5);
            ctx.beginPath();
            ctx.moveTo(cx2, cy2);
            ctx.lineTo(cx1, cy1);
            ctx.lineTo(cx3, cy3);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Multi-faceted Octagonal / Diamond Fortress Medallion
        ctx.save();
        ctx.translate(nx, ny);
        ctx.fillStyle = !playable
          ? '#090c14'
          : isHell
          ? isSecret
            ? '#9f1239'
            : cleared
            ? '#c2410c'
            : '#3b0712'
          : isSecret
          ? '#92400e'
          : cleared
          ? '#0e7490'
          : '#0f1c3a';
        ctx.strokeStyle = isSel
          ? '#fde047'
          : !playable
          ? '#334155'
          : isHell
          ? isSecret
            ? '#fb7185'
            : '#fb923c'
          : isSecret
          ? '#fbbf24'
          : '#67e8f9';
        ctx.lineWidth = isSel ? 2.5 : 1.8;

        ctx.beginPath();
        if (isSecret) {
          // 8-point crown star emblem
          for (let k = 0; k < 8; k++) {
            const ang = (k * Math.PI) / 4;
            const r = k % 2 === 0 ? size * 1.15 : size * 0.68;
            const px = Math.cos(ang) * r;
            const py = Math.sin(ang) * r;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
        } else {
          // Beveled diamond citadel crest
          ctx.moveTo(0, -size);
          ctx.lineTo(size * 0.78, -size * 0.38);
          ctx.lineTo(size, 0);
          ctx.lineTo(size * 0.78, size * 0.38);
          ctx.lineTo(0, size);
          ctx.lineTo(-size * 0.78, size * 0.38);
          ctx.lineTo(-size, 0);
          ctx.lineTo(-size * 0.78, -size * 0.38);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Inner bevel rim
        ctx.strokeStyle = !playable ? 'rgba(148,163,184,0.18)' : isHell ? 'rgba(253,224,71,0.35)' : 'rgba(165,243,252,0.4)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.moveTo(0, -size * 0.62);
        ctx.lineTo(size * 0.62, 0);
        ctx.lineTo(0, size * 0.62);
        ctx.lineTo(-size * 0.62, 0);
        ctx.closePath();
        ctx.stroke();

        // Boss trophy corner diamond dot if guardian slain
        if (bossCleared) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.moveTo(size * 0.68, -size * 0.95);
          ctx.lineTo(size * 0.96, -size * 0.67);
          ctx.lineTo(size * 0.68, -size * 0.39);
          ctx.lineTo(size * 0.4, -size * 0.67);
          ctx.closePath();
          ctx.fill();
        }

        // Tag inside node
        ctx.fillStyle = !playable ? '#64748b' : isHell ? '#ffedd5' : '#e0f2fe';
        ctx.font = 'bold 9.5px ui-monospace, monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tag = isSecret ? '★' : isHell ? `${lvl.id - 10}` : `${node.worldIndex + 1}`;
        ctx.fillText(tag, 0, 0.5);
        ctx.restore();

        // Crisp Pill Backdrop + Realm Code Label under node
        const shortLabel = isSecret
          ? copy.secretLabel
          : isHell
          ? `H${lvl.id - 10}`
          : `W${node.worldIndex + 1}`;
        ctx.font = 'bold 9.5px sans-serif';
        const tw = Math.ceil(ctx.measureText(shortLabel).width) + 10;
        const lx = nx;
        const ly = ny + size + 12;
        ctx.fillStyle = isHell ? 'rgba(12, 2, 6, 0.82)' : 'rgba(4, 10, 26, 0.82)';
        ctx.beginPath();
        ctx.roundRect(lx - tw / 2, ly - 7, tw, 13, 4);
        ctx.fill();
        ctx.strokeStyle = isSel
          ? 'rgba(253, 224, 71, 0.7)'
          : cleared
          ? isHell
            ? 'rgba(249, 115, 22, 0.5)'
            : 'rgba(34, 211, 238, 0.45)'
          : 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        ctx.fillStyle = isSel ? '#fde047' : playable ? '#e2e8f0' : '#64748b';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(shortLabel, lx, ly - 0.5);
      }

      // 8. Live Hover / Selected Realm Telemetry Callout Pill in Top-Left
      const focusIdx = hoveredAtlasWorld ?? selectedWorldIndex;
      const focusLvl = LEVELS[focusIdx];
      if (focusLvl) {
        const cleanName = focusLvl.name.replace(
          /^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i,
          ''
        );
        const bossName = focusLvl.boss ? (bossSet.has(focusLvl.boss.kind) ? focusLvl.boss.name : copy.unknownName) : '';
        const headerStr = `${focusLvl.isSecret ? '★ ' : isHell ? `HELL ${focusLvl.id - 10} · ` : `W${focusIdx + 1} · `}${cleanName}`;
        const subStr = bossName ? `${copy.worldGuardian}: ${bossName}` : focusLvl.subtitle;

        ctx.save();
        ctx.font = 'bold 11px sans-serif';
        const w1 = ctx.measureText(headerStr).width;
        ctx.font = '600 9.5px sans-serif';
        const w2 = ctx.measureText(subStr).width;
        const boxW = Math.min(cssW - 24, Math.max(w1, w2) + 20);

        ctx.fillStyle = isHell ? 'rgba(18, 4, 9, 0.88)' : 'rgba(6, 14, 34, 0.88)';
        ctx.beginPath();
        ctx.roundRect(10, 10, boxW, 38, 8);
        ctx.fill();
        ctx.strokeStyle = isHell ? 'rgba(249, 115, 22, 0.55)' : 'rgba(56, 189, 248, 0.5)';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        ctx.fillStyle = isHell ? '#fed7aa' : '#e0f2fe';
        ctx.font = 'bold 11px sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'top';
        ctx.fillText(headerStr, 20, 16, boxW - 20);

        ctx.fillStyle = isHell ? '#fb923c' : '#7dd3fc';
        ctx.font = '600 9.5px sans-serif';
        ctx.fillText(subStr, 20, 31, boxW - 20);
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawAtlas);
    };

    rafId = requestAnimationFrame(drawAtlas);
    return () => cancelAnimationFrame(rafId);
  }, [activeTab, mapPhase, selectedWorldIndex, hoveredAtlasWorld, clearedSet, isOwner, phase2Unlocked, copy.secretLabel]);

  const handleAtlasPointer = (e: React.MouseEvent<HTMLCanvasElement>, click: boolean) => {
    const canvas = atlasCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const coords = mapPhase === 2 ? PHASE2_ATLAS_COORDS : PHASE1_ATLAS_COORDS;
    let found: number | null = null;
    for (const node of coords) {
      const nx = node.xPct * rect.width;
      const ny = node.yPct * rect.height;
      if (Math.hypot(px - nx, py - ny) <= 22) {
        found = node.worldIndex;
        break;
      }
    }
    if (click) {
      if (found !== null) {
        audio.playSfx('ui');
        setSelectedWorldIndex(found);
      }
    } else {
      setHoveredAtlasWorld(found);
    }
  };

  // Combined Codex entries
  type CombinedEntry =
    | { key: string; type: 'demon'; data: CodexEnemyEntry; unlocked: boolean }
    | { key: string; type: 'boss'; data: CodexBossEntry; unlocked: boolean };

  const allCodexEntries: CombinedEntry[] = useMemo(() => {
    const bosses: CombinedEntry[] = CODEX_BOSSES.map((b) => ({
      key: `boss:${b.kind}`,
      type: 'boss',
      data: b,
      unlocked: bossSet.has(b.kind),
    }));
    const enemies: CombinedEntry[] = CODEX_ENEMIES.map((e) => ({
      key: `demon:${e.kind}`,
      type: 'demon',
      data: e,
      unlocked: slainSet.has(e.kind),
    }));
    return [...bosses, ...enemies];
  }, [bossSet, slainSet]);

  const filteredCodex = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allCodexEntries.filter((entry) => {
      if (phaseFilter === 'p1' && entry.data.phase !== 1) return false;
      if (phaseFilter === 'p2' && entry.data.phase !== 2) return false;
      if (catFilter === 'demon' && entry.type !== 'demon') return false;
      if (catFilter === 'boss' && entry.type !== 'boss') return false;
      if (!q) return true;
      const lvlName = (LEVELS[entry.data.worldIndex]?.name ?? '').toLowerCase();
      if (!entry.unlocked) {
        return lvlName.includes(q) || copy.unknownName.includes(q);
      }
      const nameStr =
        entry.type === 'boss'
          ? entry.data.name.toLowerCase()
          : pickLocale(lang, entry.data.name).toLowerCase();
      return nameStr.includes(q) || lvlName.includes(q);
    });
  }, [allCodexEntries, phaseFilter, catFilter, searchQuery, lang, copy.unknownName]);

  const selectedEntry = useMemo(
    () => allCodexEntries.find((e) => e.key === selectedCodexKey) ?? allCodexEntries[0],
    [allCodexEntries, selectedCodexKey]
  );

  const selectedLevel = LEVELS[selectedWorldIndex] ?? LEVELS[0];
  const selectedLevelBoss = selectedLevel?.boss;
  const selectedLevelBossUnlocked = selectedLevelBoss ? bossSet.has(selectedLevelBoss.kind) : false;
  const selectedLevelEnemies = useMemo(() => {
    const kinds = WORLD_ENEMIES_BY_INDEX[selectedWorldIndex] ?? [];
    return kinds
      .map((k) => CODEX_ENEMIES.find((e) => e.kind === k))
      .filter((e): e is CodexEnemyEntry => Boolean(e));
  }, [selectedWorldIndex]);

  const malakorEntry = CODEX_BOSSES.find((b) => b.kind === 'malakor')!;
  const azrathorEntry = CODEX_BOSSES.find((b) => b.kind === 'hell_emperor')!;
  const malakorUnlocked = bossSet.has('malakor');
  const azrathorUnlocked = bossSet.has('hell_emperor');

  const isHellModalTone =
    (activeTab === 'map' && mapPhase === 2) ||
    (activeTab === 'codex' && (phaseFilter === 'p2' || selectedEntry?.data.phase === 2));

  return (
    <div className="fixed inset-0 z-40 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4">
      <div
        className={`relative rounded-2xl max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden border animate-modal-reveal ${
          isHellModalTone
            ? 'bg-[#0e0306]/96 border-orange-500/50 shadow-[0_24px_80px_rgba(220,38,38,0.34)]'
            : 'aaa-glass-panel border-cyan-400/40'
        }`}
      >
        {/* Top Specular Highlight */}
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent to-transparent ${
            isHellModalTone ? 'via-orange-400/85' : 'via-cyan-300/80'
          }`}
        />

        {/* Header & Main Tabs */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border shrink-0 ${
                isHellModalTone
                  ? 'bg-gradient-to-br from-rose-700/35 to-orange-950/60 border-orange-400/60 text-orange-200'
                  : 'bg-gradient-to-br from-cyan-500/25 to-indigo-900/40 border-cyan-300/50 text-cyan-200'
              }`}
            >
              <BookOpen className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2
                className={`font-display text-base sm:text-lg font-extrabold tracking-wider uppercase truncate ${
                  isHellModalTone ? 'text-orange-200' : 'text-amber-200'
                }`}
              >
                {copy.modalTitle}
              </h2>
              <p className="text-[11px] text-slate-400 truncate">
                {copy.modalSubtitle} ·{' '}
                <span className="font-bold text-amber-300 tabular-nums">
                  {copy.discovered}: {totalDiscovered}/{totalDiscoverable}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 ml-auto">
            {(
              [
                { id: 'map', label: copy.tabMap, icon: Compass },
                { id: 'codex', label: copy.tabCodex, icon: Skull },
                { id: 'finale', label: copy.tabFinale, icon: Crown },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    audio.playSfx('ui');
                    setActiveTab(tab.id);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                    active
                      ? tab.id === 'finale'
                        ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                        : isHellModalTone
                        ? 'border-orange-400 bg-orange-500/25 text-orange-100'
                        : 'border-cyan-300 bg-cyan-500/25 text-white'
                      : 'border-white/12 bg-slate-900/80 text-slate-300 hover:text-white hover:border-white/30'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                audio.playSfx('uiClose');
                onClose();
              }}
              className="aaa-btn-forged inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-white/15 bg-slate-900/90 text-xs font-semibold text-slate-200 hover:text-white hover:border-cyan-400/60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>{t.close}</span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto aether-scroll p-4 sm:p-5">
          {/* TAB 1: DUAL-PHASE INTERACTIVE WORLD ATLAS */}
          {activeTab === 'map' && (
            <div className="space-y-4">
              {/* Phase 1 vs Phase 2 Map Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      setMapPhase(1);
                      setSelectedWorldIndex(0);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      mapPhase === 1
                        ? 'border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_18px_rgba(34,211,238,0.28)]'
                        : 'border-white/12 bg-slate-900/80 text-slate-300 hover:border-cyan-400/50'
                    }`}
                  >
                    <Compass className="w-3.5 h-3.5 text-cyan-300" />
                    <span>{copy.phase1Atlas}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      setMapPhase(2);
                      setSelectedWorldIndex(11);
                    }}
                    className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border text-xs font-extrabold whitespace-nowrap shrink-0 cursor-pointer transition-all ${
                      mapPhase === 2
                        ? 'border-orange-400 bg-gradient-to-r from-rose-700/40 to-orange-600/30 text-orange-100'
                        : 'border-white/12 bg-[#160509]/85 text-orange-200/75 hover:border-orange-400/50'
                    }`}
                  >
                    <Flame className="w-3.5 h-3.5 text-orange-400" />
                    <span>{copy.phase2Atlas}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    audio.playSfx('ui');
                    setActiveTab('finale');
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-400/55 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Crown className="w-3.5 h-3.5 text-amber-300" />
                  <span>{copy.finaleJumpBtn}</span>
                </button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Interactive Canvas Map (7 cols) */}
                <div className="lg:col-span-7 space-y-2.5">
                  <div
                    className={`relative rounded-xl border overflow-hidden ${
                      mapPhase === 2
                        ? 'border-orange-500/45 bg-[#090204]'
                        : 'border-cyan-400/35 bg-[#04091a]'
                    }`}
                  >
                    <canvas
                      ref={atlasCanvasRef}
                      onMouseMove={(e) => handleAtlasPointer(e, false)}
                      onMouseLeave={() => setHoveredAtlasWorld(null)}
                      onClick={(e) => handleAtlasPointer(e, true)}
                      className="w-full h-[270px] sm:h-[330px] block cursor-pointer"
                    />
                  </div>

                  {/* Quick Click Node Rail (11 worlds of selected phase) */}
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
                    {LEVELS.map((lvl, idx) => ({ lvl, idx }))
                      .filter(({ lvl }) => (lvl.phase ?? 1) === mapPhase)
                      .map(({ lvl, idx }) => {
                        const sel = selectedWorldIndex === idx;
                        const cleared = clearedSet.has(lvl.id);
                        const shortTitle = lvl.isSecret
                          ? copy.secretLabel
                          : mapPhase === 2
                          ? `Hell ${lvl.id - 10}`
                          : `W${idx + 1}`;
                        return (
                          <button
                            key={lvl.key}
                            type="button"
                            onClick={() => {
                              audio.playSfx('ui');
                              setSelectedWorldIndex(idx);
                            }}
                            className={`px-2 py-1.5 rounded-lg border text-[11px] font-bold tabular-nums text-center cursor-pointer transition-all truncate ${
                              sel
                                ? mapPhase === 2
                                  ? 'border-orange-300 bg-orange-500/30 text-orange-100'
                                  : 'border-cyan-300 bg-cyan-500/25 text-white'
                                : cleared
                                ? mapPhase === 2
                                  ? 'border-orange-500/35 bg-[#20070c] text-orange-200/90'
                                  : 'border-emerald-400/35 bg-emerald-950/40 text-emerald-200'
                                : 'border-white/10 bg-slate-900/75 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {shortTitle}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Realm Dossier Inspector (5 cols) */}
                <div
                  className={`lg:col-span-5 rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                    (selectedLevel.phase ?? 1) === 2
                      ? 'border-orange-500/40 bg-[#140408]/95'
                      : 'border-cyan-400/30 bg-[#081024]/95'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                      <div className="min-w-0">
                        <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                          {selectedLevel.isSecret
                            ? `${copy.secretApex} · ${(selectedLevel.phase ?? 1) === 2 ? copy.phase2Label : copy.phase1Label}`
                            : (selectedLevel.phase ?? 1) === 2
                            ? `HELL ${selectedLevel.id - 10} · ${selectedLevel.theme}`
                            : `WORLD ${selectedWorldIndex + 1} · ${selectedLevel.theme}`}
                        </div>
                        <h3 className="text-base font-extrabold text-white mt-0.5 truncate">
                          {selectedLevel.name.replace(
                            /^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i,
                            ''
                          )}
                        </h3>
                        <p className="text-xs text-slate-400 mt-0.5">{selectedLevel.subtitle}</p>
                      </div>
                      <span
                        className={`text-[11px] font-bold shrink-0 ${
                          clearedSet.has(selectedLevel.id) ? 'text-emerald-300' : 'text-slate-400'
                        }`}
                      >
                        {clearedSet.has(selectedLevel.id) ? copy.clearedLabel : copy.unexploredLabel}
                        {relicSet.has(selectedLevel.id) ? ` · ★` : ''}
                      </span>
                    </div>

                    {/* Boss Stage Preview */}
                    {selectedLevelBoss && (
                      <div
                        className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                          (selectedLevel.phase ?? 1) === 2
                            ? 'border-orange-500/35 bg-[#1d060b]/90'
                            : 'border-cyan-400/25 bg-[#0b1530]/90'
                        }`}
                      >
                        <div className="relative shrink-0 rounded-lg overflow-hidden border border-white/10">
                          <CreatureStageCanvas
                            type="boss"
                            kind={selectedLevelBoss.kind}
                            phase={(selectedLevel.phase ?? 1) as 1 | 2}
                            unlocked={selectedLevelBossUnlocked}
                            width={108}
                            height={96}
                            zoom={0.95}
                          />
                          {!selectedLevelBossUnlocked && (
                            <span className="absolute inset-0 flex items-center justify-center bg-black/25 pointer-events-none">
                              <Lock className="w-5 h-5 text-slate-300/85 drop-shadow" />
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-rose-300">
                            {copy.worldGuardian}
                          </div>
                          <div className="text-sm font-extrabold text-white truncate">
                            {selectedLevelBossUnlocked ? selectedLevelBoss.name : copy.unknownName}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {selectedLevelBossUnlocked
                              ? `${selectedLevelBoss.hp.toLocaleString()} HP${
                                  selectedLevelBoss.shieldHp ? ` · ${selectedLevelBoss.shieldHp.toLocaleString()} Shield` : ''
                                }`
                              : `${copy.unlockHintBoss} ${selectedLevel.name.split(':').pop()?.trim()}`}
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              audio.playSfx('ui');
                              setSelectedCodexKey(`boss:${selectedLevelBoss.kind}`);
                              setActiveTab('codex');
                            }}
                            className="text-[11px] font-bold text-amber-300 hover:text-amber-200 underline underline-offset-2 cursor-pointer"
                          >
                            {copy.tabCodex} →
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Inhabiting Demons List */}
                    <div className="space-y-1.5">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                        {copy.realmDenizens} ({selectedLevelEnemies.length})
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 max-h-[136px] overflow-y-auto aether-scroll pr-1">
                        {selectedLevelEnemies.map((en) => {
                          const unlocked = slainSet.has(en.kind);
                          return (
                            <button
                              key={en.kind}
                              type="button"
                              onClick={() => {
                                audio.playSfx('ui');
                                setSelectedCodexKey(`demon:${en.kind}`);
                                setActiveTab('codex');
                              }}
                              className={`flex items-center gap-2 p-1.5 rounded-lg border text-left cursor-pointer transition-colors ${
                                (selectedLevel.phase ?? 1) === 2
                                  ? 'border-orange-500/25 bg-[#120408] hover:border-orange-400/60'
                                  : 'border-white/10 bg-slate-900/75 hover:border-cyan-400/50'
                              }`}
                            >
                              <div className="relative shrink-0 rounded overflow-hidden">
                                <CreatureStageCanvas
                                  type="demon"
                                  kind={en.kind}
                                  phase={en.phase}
                                  unlocked={unlocked}
                                  width={36}
                                  height={36}
                                  zoom={0.95}
                                  ambient={false}
                                />
                                {!unlocked && (
                                  <Lock className="w-3 h-3 text-slate-300 absolute bottom-0.5 right-0.5" />
                                )}
                              </div>
                              <span className="text-[11px] font-semibold text-slate-200 truncate">
                                {unlocked ? pickLocale(lang, en.name) : copy.unknownName}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Enter Realm Action */}
                  {(() => {
                    const playable = isWorldPlayable(selectedWorldIndex);
                    return (
                      <button
                        type="button"
                        disabled={!playable}
                        onClick={() => {
                          audio.playSfx('ui');
                          onEnterWorld(selectedWorldIndex);
                        }}
                        className={`w-full py-2.5 px-4 rounded-xl border font-extrabold text-xs flex items-center justify-center gap-2 transition-all ${
                          !playable
                            ? 'border-slate-700 bg-slate-900/80 text-slate-500 cursor-not-allowed'
                            : (selectedLevel.phase ?? 1) === 2
                            ? 'border-orange-400/80 bg-gradient-to-r from-rose-700 via-orange-600 to-amber-600 text-white hover:brightness-110 cursor-pointer'
                            : 'border-cyan-300/80 bg-gradient-to-r from-cyan-600 to-sky-600 text-white hover:brightness-110 cursor-pointer'
                        }`}
                      >
                        {playable ? <Play className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        <span>{playable ? copy.enterRealm : copy.realmLocked}</span>
                      </button>
                    );
                  })()}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: DEMONS & BOSSES CODEX */}
          {activeTab === 'codex' && (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: copy.allFilter },
                      { id: 'p1', label: copy.phase1Label },
                      { id: 'p2', label: copy.phase2Label },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        audio.playSfx('ui');
                        setPhaseFilter(f.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        phaseFilter === f.id
                          ? f.id === 'p2'
                            ? 'border-orange-400 bg-orange-500/25 text-orange-100'
                            : 'border-cyan-300 bg-cyan-500/25 text-white'
                          : 'border-white/10 bg-slate-900/75 text-slate-300 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}

                  <span aria-hidden="true" className="w-px h-5 bg-white/10 mx-1" />

                  {(
                    [
                      { id: 'all', label: copy.allFilter },
                      { id: 'boss', label: copy.bossesFilter },
                      { id: 'demon', label: copy.demonsFilter },
                    ] as const
                  ).map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        audio.playSfx('ui');
                        setCatFilter(c.id);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                        catFilter === c.id
                          ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                          : 'border-white/10 bg-slate-900/75 text-slate-300 hover:text-white'
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>

                <div className="relative flex-1 min-w-[200px] max-w-xs">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={copy.searchPlaceholder}
                    className="w-full pl-8 pr-3 py-1.5 rounded-lg bg-slate-900/90 border border-white/15 focus:border-cyan-300/75 focus:outline-none text-xs text-slate-100 placeholder:text-slate-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                {/* Creature Grid (7 cols) */}
                <div className="lg:col-span-7 space-y-3">
                  {filteredCodex.length === 0 ? (
                    <div className="rounded-xl border border-white/10 bg-slate-900/60 p-8 text-center text-xs text-slate-400">
                      {copy.noResults}
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 max-h-[50vh] overflow-y-auto aether-scroll pr-1">
                      {filteredCodex.map((entry) => {
                        const isSel = selectedEntry?.key === entry.key;
                        const isHell = entry.data.phase === 2;
                        const isBoss = entry.type === 'boss';
                        const nameLabel = entry.unlocked
                          ? isBoss
                            ? entry.data.name
                            : pickLocale(lang, entry.data.name)
                          : copy.unknownName;
                        const lvlName = (LEVELS[entry.data.worldIndex]?.name ?? '').replace(
                          /^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i,
                          ''
                        );

                        return (
                          <button
                            key={entry.key}
                            type="button"
                            onClick={() => {
                              audio.playSfx('ui');
                              setSelectedCodexKey(entry.key);
                            }}
                            className={`rounded-xl border p-2.5 text-left flex flex-col gap-2 cursor-pointer transition-all ${
                              isSel
                                ? isHell
                                  ? 'border-orange-300 bg-[#2a070f]'
                                  : 'border-cyan-300 bg-[#0e2042]'
                                : isHell
                                ? 'border-orange-500/25 bg-[#120408]/95 hover:border-orange-400/65'
                                : 'border-white/10 bg-[#080f22]/90 hover:border-cyan-400/50'
                            }`}
                          >
                            <div className="relative w-full flex items-center justify-center rounded-lg overflow-hidden bg-black/30 py-1">
                              <CreatureStageCanvas
                                type={entry.type}
                                kind={entry.data.kind}
                                phase={entry.data.phase}
                                unlocked={entry.unlocked}
                                width={120}
                                height={82}
                                zoom={isBoss ? 0.85 : 1.35}
                              />
                              {!entry.unlocked && (
                                <span className="absolute inset-0 flex items-center justify-center pointer-events-none">
                                  <Lock className="w-5 h-5 text-slate-300/80" />
                                </span>
                              )}
                            </div>

                            <div className="min-w-0 space-y-0.5">
                              <div className="text-[10px] font-bold uppercase tracking-wider truncate text-slate-400">
                                {isBoss ? copy.bossTag : copy.demonTag} · {isHell ? copy.phase2Label : copy.phase1Label}
                              </div>
                              <div
                                className={`text-xs font-extrabold truncate ${
                                  entry.unlocked
                                    ? isHell
                                      ? 'text-orange-100'
                                      : 'text-white'
                                    : 'text-slate-500'
                                }`}
                              >
                                {nameLabel}
                              </div>
                              <div className="text-[10px] text-slate-400 truncate tabular-nums">
                                {entry.unlocked ? `${entry.data.hp.toLocaleString()} HP · ${lvlName}` : lvlName}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Grand Finale Spread Jump Banner at Bottom of Codex */}
                  <button
                    type="button"
                    onClick={() => {
                      audio.playSfx('ui');
                      setActiveTab('finale');
                    }}
                    className="w-full p-3.5 rounded-xl border border-amber-400/55 bg-gradient-to-r from-[#241608]/90 via-[#1b0816]/90 to-[#2b050b]/90 hover:border-amber-300 flex items-center justify-between gap-3 text-left cursor-pointer transition-all"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-amber-200 truncate">
                          {copy.finaleJumpBtn}
                        </div>
                        <div className="text-[10.5px] text-slate-300 truncate">{copy.finaleJumpHint}</div>
                      </div>
                    </div>
                    <Sparkles className="w-4 h-4 text-orange-300 shrink-0" />
                  </button>
                </div>

                {/* Detailed Creature Inspector (5 cols) */}
                {selectedEntry && (() => {
                  const d = selectedEntry.data;
                  const isBoss = selectedEntry.type === 'boss';
                  const isHell = d.phase === 2;
                  const lvl = LEVELS[d.worldIndex] ?? LEVELS[0];
                  const realmClean = lvl.name.replace(
                    /^World \d+:\s*|^Secret World:\s*|^Secret Hell:\s*|^Secret:\s*|^Hell [IVXLCDM]+:\s*/i,
                    ''
                  );
                  const playable = isWorldPlayable(d.worldIndex);

                  return (
                    <div
                      className={`lg:col-span-5 rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        isHell
                          ? 'border-orange-500/40 bg-[#140408]/95'
                          : 'border-cyan-400/30 bg-[#081024]/95'
                      }`}
                    >
                      <div className="space-y-3">
                        {/* Large 2.5D Habitat Canvas */}
                        <div className="relative rounded-xl overflow-hidden border border-white/10 flex items-center justify-center bg-black/40">
                          <CreatureStageCanvas
                            type={selectedEntry.type}
                            kind={d.kind}
                            phase={d.phase}
                            unlocked={selectedEntry.unlocked}
                            width={360}
                            height={186}
                            zoom={isBoss ? 1.6 : 2.5}
                          />
                          {!selectedEntry.unlocked && (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/25 pointer-events-none">
                              <Lock className="w-7 h-7 text-slate-200/90" />
                              <span className="text-[11px] font-bold tracking-widest uppercase text-slate-300">
                                {copy.unknownName}
                              </span>
                            </span>
                          )}
                        </div>

                        <div className="space-y-1">
                          <div className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                            {isBoss ? copy.bossTag : copy.demonTag} · {isHell ? copy.phase2Label : copy.phase1Label}
                          </div>
                          <h3 className="text-lg font-extrabold text-white">
                            {selectedEntry.unlocked
                              ? selectedEntry.type === 'boss'
                                ? selectedEntry.data.name
                                : pickLocale(lang, selectedEntry.data.name)
                              : copy.unknownName}
                          </h3>
                          <div className="text-xs font-semibold text-slate-400">
                            {selectedEntry.unlocked
                              ? isBoss
                                ? pickLocale(lang, (selectedEntry.data as CodexBossEntry).title)
                                : pickLocale(lang, (selectedEntry.data as CodexEnemyEntry).role)
                              : copy.unknownTitle}
                          </div>
                        </div>

                        {/* Unboxed Telemetry Row */}
                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-white/10 text-xs">
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.hpLabel}</div>
                            <div className="font-bold text-rose-300 tabular-nums mt-0.5">
                              {selectedEntry.unlocked ? d.hp.toLocaleString() : copy.unknownName}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.shieldLabel}</div>
                            <div className="font-bold text-cyan-300 tabular-nums mt-0.5">
                              {selectedEntry.unlocked ? d.shieldHp.toLocaleString() : copy.unknownName}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.threatLabel}</div>
                            <div className="font-bold text-amber-300 mt-0.5">
                              {selectedEntry.unlocked ? '★'.repeat(d.threat) : '???'}
                            </div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">
                          {selectedEntry.unlocked ? pickLocale(lang, d.lore) : copy.unknownLore}
                        </p>

                        {!selectedEntry.unlocked && (
                          <div className="text-[11px] font-semibold text-amber-200/90">
                            {isBoss ? copy.unlockHintBoss : copy.unlockHintEnemy} {realmClean}
                          </div>
                        )}

                        {selectedEntry.unlocked && isBoss && (
                          <div className="space-y-1">
                            <div className="text-[10.5px] font-bold uppercase tracking-wider text-slate-400">
                              {copy.abilitiesLabel}
                            </div>
                            <div className="flex flex-wrap gap-1.5 text-xs text-slate-200">
                              {(selectedEntry.data as CodexBossEntry).abilities
                                .map((ab) => pickLocale(lang, ab))
                                .join(' · ')}
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <div className="min-w-0">
                          <div className="text-[10px] text-slate-400 uppercase">{copy.realmLabel}</div>
                          <div className="text-xs font-bold text-slate-200 truncate">{realmClean}</div>
                        </div>
                        <button
                          type="button"
                          disabled={!playable}
                          onClick={() => {
                            audio.playSfx('ui');
                            onEnterWorld(d.worldIndex);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border text-xs font-bold whitespace-nowrap shrink-0 ${
                            !playable
                              ? 'border-slate-700 bg-slate-900/75 text-slate-500 cursor-not-allowed'
                              : isHell
                              ? 'border-orange-400 bg-orange-600/80 text-white hover:brightness-110 cursor-pointer'
                              : 'border-cyan-300 bg-cyan-600/80 text-white hover:brightness-110 cursor-pointer'
                          }`}
                        >
                          {playable ? <Play className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                          <span>{playable ? copy.enterRealm : copy.realmLocked}</span>
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {/* TAB 3: DEDICATED FINAL TWO-PAGE SPREAD — STRONGEST 2 BOSSES (MALAKOR & AZRATHOR) */}
          {activeTab === 'finale' && (
            <div className="space-y-4">
              <div className="text-center space-y-1 pb-1">
                <div className="inline-flex items-center gap-2 text-[11px] font-extrabold tracking-widest uppercase text-amber-300">
                  <Crown className="w-4 h-4" />
                  <span>{copy.finaleSpreadTitle}</span>
                </div>
                <p className="text-xs text-slate-300 max-w-2xl mx-auto">{copy.finaleSpreadSub}</p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {/* LEFT PAGE: ASTRAL EMPEROR MALAKOR */}
                {(() => {
                  const playable = isWorldPlayable(malakorEntry.worldIndex);
                  return (
                    <article className="rounded-2xl border border-amber-300/50 bg-gradient-to-b from-[#13143c]/95 via-[#0b102c]/95 to-[#060918]/98 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[0_18px_60px_rgba(56,189,248,0.2)]">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                          <span>{copy.leftPageBadge}</span>
                          <span className="text-amber-300">★★★★★</span>
                        </div>

                        <div className="relative rounded-xl overflow-hidden border border-cyan-300/35 bg-[#040818] flex items-center justify-center">
                          <CreatureStageCanvas
                            type="boss"
                            kind="malakor"
                            phase={1}
                            unlocked={malakorUnlocked}
                            width={420}
                            height={220}
                            zoom={1.85}
                          />
                          {!malakorUnlocked && (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30 pointer-events-none">
                              <Lock className="w-8 h-8 text-amber-200/85" />
                              <span className="text-xs font-extrabold tracking-widest uppercase text-slate-200">
                                {copy.unknownName}
                              </span>
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-extrabold text-amber-200">
                            {malakorUnlocked ? malakorEntry.name : copy.unknownName}
                          </h3>
                          <p className="text-xs font-semibold text-cyan-200/85">
                            {malakorUnlocked ? pickLocale(lang, malakorEntry.title) : copy.unknownTitle}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-white/10 text-xs">
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.hpLabel}</div>
                            <div className="font-extrabold text-cyan-200 tabular-nums mt-0.5">
                              {malakorUnlocked ? malakorEntry.hp.toLocaleString() : '???'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.shieldLabel}</div>
                            <div className="font-extrabold text-amber-200 tabular-nums mt-0.5">
                              {malakorUnlocked ? malakorEntry.shieldHp.toLocaleString() : '???'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-400 uppercase">{copy.realmLabel}</div>
                            <div className="font-bold text-slate-200 truncate mt-0.5">Starlight Sanctum</div>
                          </div>
                        </div>

                        <p className="text-xs text-slate-300 leading-relaxed">
                          {malakorUnlocked ? pickLocale(lang, malakorEntry.lore) : copy.unknownLore}
                        </p>

                        <div className="space-y-1 text-xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300/90">
                            {copy.abilitiesLabel}
                          </div>
                          <div className="text-cyan-100/90">
                            {malakorUnlocked
                              ? malakorEntry.abilities.map((a) => pickLocale(lang, a)).join(' · ')
                              : `${copy.unlockHintBoss} Secret Starlight Sanctum`}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!playable}
                        onClick={() => {
                          audio.playSfx('ui');
                          onEnterWorld(malakorEntry.worldIndex);
                        }}
                        className={`w-full py-2.5 px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 ${
                          playable
                            ? 'border-amber-300/80 bg-gradient-to-r from-indigo-700 via-sky-600 to-amber-500 text-white hover:brightness-110 cursor-pointer'
                            : 'border-slate-700 bg-slate-900/80 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {playable ? <Swords className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        <span>{playable ? copy.challengeRealm : copy.realmLocked}</span>
                      </button>
                    </article>
                  );
                })()}

                {/* RIGHT PAGE: HELL EMPEROR AZRATHOR (ZERO white, ZERO rays, ZERO circular rings!) */}
                {(() => {
                  const playable = isWorldPlayable(azrathorEntry.worldIndex);
                  return (
                    <article className="rounded-2xl border border-orange-500/60 bg-gradient-to-b from-[#29050b]/96 via-[#160307]/96 to-[#0a0104]/98 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-[0_18px_60px_rgba(225,29,72,0.28)]">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider text-orange-300">
                          <span>{copy.rightPageBadge}</span>
                          <span className="text-amber-400">★★★★★</span>
                        </div>

                        <div className="relative rounded-xl overflow-hidden border border-orange-500/40 bg-[#090103] flex items-center justify-center">
                          <CreatureStageCanvas
                            type="boss"
                            kind="hell_emperor"
                            phase={2}
                            unlocked={azrathorUnlocked}
                            width={420}
                            height={220}
                            zoom={1.85}
                          />
                          {!azrathorUnlocked && (
                            <span className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/30 pointer-events-none">
                              <Lock className="w-8 h-8 text-orange-300/85" />
                              <span className="text-xs font-extrabold tracking-widest uppercase text-orange-200">
                                {copy.unknownName}
                              </span>
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="font-display text-lg font-extrabold text-orange-200">
                            {azrathorUnlocked ? azrathorEntry.name : copy.unknownName}
                          </h3>
                          <p className="text-xs font-semibold text-rose-300/90">
                            {azrathorUnlocked ? pickLocale(lang, azrathorEntry.title) : copy.unknownTitle}
                          </p>
                        </div>

                        <div className="grid grid-cols-3 gap-2 py-2 border-y border-orange-500/25 text-xs">
                          <div>
                            <div className="text-[10px] text-orange-300/75 uppercase">{copy.hpLabel}</div>
                            <div className="font-extrabold text-orange-200 tabular-nums mt-0.5">
                              {azrathorUnlocked ? azrathorEntry.hp.toLocaleString() : '???'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-orange-300/75 uppercase">{copy.shieldLabel}</div>
                            <div className="font-extrabold text-amber-300 tabular-nums mt-0.5">
                              {azrathorUnlocked ? azrathorEntry.shieldHp.toLocaleString() : '???'}
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-orange-300/75 uppercase">{copy.realmLabel}</div>
                            <div className="font-bold text-orange-100 truncate mt-0.5">Crimson Throne</div>
                          </div>
                        </div>

                        <p className="text-xs text-orange-100/85 leading-relaxed">
                          {azrathorUnlocked ? pickLocale(lang, azrathorEntry.lore) : copy.unknownLore}
                        </p>

                        <div className="space-y-1 text-xs">
                          <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                            {copy.abilitiesLabel}
                          </div>
                          <div className="text-orange-200/90">
                            {azrathorUnlocked
                              ? azrathorEntry.abilities.map((a) => pickLocale(lang, a)).join(' · ')
                              : `${copy.unlockHintBoss} Crimson Throne`}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={!playable}
                        onClick={() => {
                          audio.playSfx('ui');
                          onEnterWorld(azrathorEntry.worldIndex);
                        }}
                        className={`w-full py-2.5 px-4 rounded-xl border text-xs font-extrabold flex items-center justify-center gap-2 ${
                          playable
                            ? 'border-orange-400/85 bg-gradient-to-r from-rose-700 via-orange-600 to-amber-500 text-orange-50 hover:brightness-110 cursor-pointer'
                            : 'border-rose-950 bg-[#120408] text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {playable ? <Flame className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                        <span>{playable ? copy.challengeRealm : copy.realmLocked}</span>
                      </button>
                    </article>
                  );
                })()}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
