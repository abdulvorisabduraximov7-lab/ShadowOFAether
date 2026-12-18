import type { BossKind, EnemyKind } from './types';

export type AssetBossKind = 'abyssal_vanguard';

export type AssetDemonKind =
  | 'imp_archer'
  | 'soul_censer_wraith'
  | 'venom_reptile_brute'
  | 'steel_juggernaut'
  | 'shadow_blade_fiend'
  | 'crystal_behemoth'
  | 'bone_reaver'
  | 'abyssal_tendril_horror'
  | 'crimson_wing_imp'
  | 'hellfire_hound'
  | 'rune_scythe_reaper'
  | 'flame_whip_knight'
  | 'dread_horn_knight'
  | 'obsidian_gargoyle'
  | 'magma_flame_brute'
  | 'twin_flame_warlock'
  | 'frost_wraith'
  | 'thunder_fiend'
  | 'sand_reaver'
  | 'swamp_horror'
  | 'soul_leech'
  | 'crimson_butcher'
  | 'spider_queen'
  | 'plague_doctor'
  | 'lava_stalker'
  | 'phantom_rider'
  | 'rune_breaker'
  | 'blood_raven'
  | 'frostfang_beast'
  | 'chaos_mimic'
  | 'obsidian_golem'
  | 'star_devourer'
  | 'grave_monarch'
  | 'crystal_reaper'
  | 'dread_leviathan'
  | 'ashen_knight'
  | 'doom_herald'
  | 'eclipse_beast';

export type DemonVisualSkillType =
  | 'bow_archer'
  | 'soul_censer'
  | 'venom_tail'
  | 'steel_guard'
  | 'dual_blades'
  | 'crystal_spines'
  | 'bone_claws'
  | 'void_tendrils'
  | 'wing_shriek'
  | 'flame_pounce'
  | 'rune_scythe'
  | 'flame_whip_sword'
  | 'dread_cleave'
  | 'gargoyle_dive'
  | 'magma_fists'
  | 'twin_violet_flames'
  | 'frost_claws'
  | 'thunder_surge'
  | 'sand_blades'
  | 'swamp_smash'
  | 'soul_tentacles'
  | 'crimson_cleaver'
  | 'spider_scuttle'
  | 'plague_alchemy'
  | 'lava_claws'
  | 'phantom_charge'
  | 'rune_slam'
  | 'blood_raven_dive'
  | 'frostfang_pounce'
  | 'chaos_morph'
  | 'obsidian_quake'
  | 'star_vortex'
  | 'monarch_necromancy'
  | 'crystal_scythe'
  | 'leviathan_surge'
  | 'ashen_ember_blade'
  | 'doom_herald_edict'
  | 'eclipse_cataclysm';

export type DemonPartRole =
  | 'wing_back'
  | 'wing_front'
  | 'tail'
  | 'tendrils'
  | 'mane'
  | 'quiver'
  | 'skirt'
  | 'leg_back'
  | 'leg_front'
  | 'arm_back'
  | 'arm_front'
  | 'weapon'
  | 'head';

export interface DemonPartDef {
  role: DemonPartRole;
  /** Polygon vertices in normalized [0..1] right-facing cropped sprite space */
  poly: Array<[number, number]>;
  /** Optional smaller carve polygon used on torso so joints/shoulders stay seamless */
  carvePoly?: Array<[number, number]>;
  /** Rotation/scale pivot in normalized [0..1] right-facing cropped sprite space */
  pivotX: number;
  pivotY: number;
  /** Draw order relative to central torso */
  layer: 'behind' | 'front';
  /** Whether to carve out of central torso canvas (false keeps torso base pixels untouched behind part) */
  carveFromTorso?: boolean;
}

export interface AssetDemonVisualSpec {
  src: string;
  stripBg: boolean;
  bgMode?: 'solid' | 'checker';
  topTrimPx?: number;
  nativeFacing: 1 | -1;
  drawH: number;
  isFloater: boolean;
  isHeavy: boolean;
  depth: string;
  rim: string;
  glow: string;
  secondaryGlow: string;
  eyeOffsetX: number; // normalized fraction from center along facing
  eyeOffsetY: number; // normalized fraction up from foot
  weaponOffsetX: number; // normalized fraction along facing
  weaponOffsetY: number; // normalized fraction up from foot
  skillType: DemonVisualSkillType;
  parts: DemonPartDef[];
}

export const ASSET_DEMON_SPECS: Record<AssetDemonKind, AssetDemonVisualSpec> = {
  imp_archer: {
    src: '/assets/aistudio/image_cbed231c.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 36,
    isFloater: false,
    isHeavy: false,
    depth: '#260624',
    rim: '#e879f9',
    glow: '#c026d3',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.12,
    eyeOffsetY: 0.68,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.42,
    skillType: 'bow_archer',
    parts: [
      { role: 'tail', poly: [[0.0, 0.24], [0.34, 0.24], [0.34, 0.70], [0.0, 0.70]], pivotX: 0.33, pivotY: 0.62, layer: 'behind' },
      { role: 'quiver', poly: [[0.08, 0.14], [0.38, 0.14], [0.38, 0.44], [0.08, 0.44]], pivotX: 0.35, pivotY: 0.41, layer: 'behind' },
      { role: 'leg_back', poly: [[0.28, 0.65], [0.51, 0.65], [0.51, 1.0], [0.28, 1.0]], pivotX: 0.42, pivotY: 0.67, layer: 'behind' },
      { role: 'leg_front', poly: [[0.51, 0.65], [0.82, 0.65], [0.82, 1.0], [0.51, 1.0]], pivotX: 0.57, pivotY: 0.67, layer: 'behind' },
      { role: 'head', poly: [[0.20, 0.0], [0.78, 0.0], [0.76, 0.34], [0.20, 0.34]], pivotX: 0.52, pivotY: 0.33, layer: 'front' },
      { role: 'arm_back', poly: [[0.26, 0.36], [0.46, 0.36], [0.46, 0.70], [0.26, 0.70]], pivotX: 0.37, pivotY: 0.41, layer: 'front' },
      {
        role: 'weapon',
        poly: [[0.46, 0.36], [1.0, 0.36], [1.0, 0.86], [0.20, 0.86], [0.20, 0.66], [0.46, 0.58]],
        pivotX: 0.56,
        pivotY: 0.47,
        layer: 'front',
      },
    ],
  },
  soul_censer_wraith: {
    src: '/assets/aistudio/image_5b044f7e.png',
    stripBg: false,
    nativeFacing: -1,
    drawH: 39,
    isFloater: true,
    isHeavy: false,
    depth: '#0b1e36',
    rim: '#67e8f9',
    glow: '#38bdf8',
    secondaryGlow: '#bae6fd',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.68,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.56,
    skillType: 'soul_censer',
    parts: [
      { role: 'skirt', poly: [[0.0, 0.68], [0.62, 0.68], [0.62, 0.94], [0.0, 0.94]], pivotX: 0.36, pivotY: 0.69, layer: 'behind' },
      {
        role: 'weapon',
        poly: [[0.62, 0.0], [1.0, 0.0], [1.0, 1.0], [0.34, 1.0], [0.34, 0.80], [0.60, 0.74]],
        pivotX: 0.56,
        pivotY: 0.73,
        layer: 'front',
      },
    ],
  },
  venom_reptile_brute: {
    src: '/assets/aistudio/image_ac298530.png',
    stripBg: false,
    nativeFacing: -1,
    drawH: 43,
    isFloater: false,
    isHeavy: true,
    depth: '#062612',
    rim: '#84cc16',
    glow: '#4ade80',
    secondaryGlow: '#bef264',
    eyeOffsetX: 0.31,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.48,
    skillType: 'venom_tail',
    parts: [
      { role: 'tail', poly: [[0.0, 0.14], [0.27, 0.14], [0.27, 0.78], [0.0, 0.78]], pivotX: 0.26, pivotY: 0.66, layer: 'behind' },
      { role: 'arm_back', poly: [[0.68, 0.40], [0.96, 0.40], [0.96, 0.76], [0.68, 0.76]], pivotX: 0.72, pivotY: 0.44, layer: 'behind' },
      { role: 'leg_back', poly: [[0.18, 0.68], [0.47, 0.68], [0.47, 1.0], [0.18, 1.0]], pivotX: 0.36, pivotY: 0.70, layer: 'behind' },
      { role: 'leg_front', poly: [[0.47, 0.68], [0.82, 0.68], [0.82, 1.0], [0.47, 1.0]], pivotX: 0.58, pivotY: 0.70, layer: 'behind' },
      { role: 'head', poly: [[0.66, 0.08], [1.0, 0.08], [1.0, 0.42], [0.66, 0.42]], pivotX: 0.68, pivotY: 0.27, layer: 'front' },
      { role: 'arm_front', poly: [[0.36, 0.24], [0.62, 0.24], [0.62, 0.78], [0.36, 0.78]], pivotX: 0.48, pivotY: 0.31, layer: 'front' },
    ],
  },
  steel_juggernaut: {
    src: '/assets/aistudio/image_c1fa43b3.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 45,
    isFloater: false,
    isHeavy: true,
    depth: '#111827',
    rim: '#93c5fd',
    glow: '#f43f5e',
    secondaryGlow: '#e2e8f0',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.44,
    skillType: 'steel_guard',
    parts: [
      { role: 'tail', poly: [[0.0, 0.64], [0.22, 0.64], [0.22, 0.88], [0.0, 0.88]], pivotX: 0.21, pivotY: 0.74, layer: 'behind' },
      { role: 'arm_back', poly: [[0.66, 0.22], [1.0, 0.22], [1.0, 0.78], [0.66, 0.78]], pivotX: 0.74, pivotY: 0.32, layer: 'behind' },
      { role: 'leg_back', poly: [[0.48, 0.64], [0.90, 0.64], [0.90, 1.0], [0.48, 1.0]], pivotX: 0.64, pivotY: 0.66, layer: 'behind' },
      { role: 'leg_front', poly: [[0.08, 0.64], [0.48, 0.64], [0.48, 1.0], [0.08, 1.0]], pivotX: 0.32, pivotY: 0.66, layer: 'behind' },
      { role: 'head', poly: [[0.36, 0.0], [0.68, 0.0], [0.68, 0.30], [0.36, 0.30]], pivotX: 0.52, pivotY: 0.24, layer: 'front' },
      { role: 'arm_front', poly: [[0.0, 0.14], [0.36, 0.14], [0.36, 0.76], [0.0, 0.76]], pivotX: 0.24, pivotY: 0.34, layer: 'front' },
    ],
  },
  shadow_blade_fiend: {
    src: '/assets/aistudio/image_a4bea27b.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 40,
    isFloater: false,
    isHeavy: false,
    depth: '#1d0636',
    rim: '#d946ef',
    glow: '#a855f7',
    secondaryGlow: '#f0abfc',
    eyeOffsetX: 0.12,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.32,
    skillType: 'dual_blades',
    parts: [
      { role: 'tail', poly: [[0.0, 0.42], [0.38, 0.42], [0.38, 0.86], [0.0, 0.86]], pivotX: 0.38, pivotY: 0.60, layer: 'behind' },
      { role: 'tendrils', poly: [[0.24, 0.22], [0.46, 0.22], [0.46, 0.44], [0.24, 0.44]], pivotX: 0.44, pivotY: 0.34, layer: 'behind' },
      { role: 'arm_back', poly: [[0.0, 0.34], [0.42, 0.34], [0.42, 0.84], [0.0, 0.84]], pivotX: 0.38, pivotY: 0.38, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.60], [0.76, 0.60], [0.76, 1.0], [0.52, 1.0]], pivotX: 0.58, pivotY: 0.62, layer: 'behind' },
      { role: 'leg_front', poly: [[0.34, 0.60], [0.52, 0.60], [0.52, 1.0], [0.34, 1.0]], pivotX: 0.46, pivotY: 0.62, layer: 'behind' },
      { role: 'head', poly: [[0.36, 0.0], [0.68, 0.0], [0.68, 0.28], [0.36, 0.28]], pivotX: 0.54, pivotY: 0.24, layer: 'front' },
      { role: 'arm_front', poly: [[0.62, 0.34], [1.0, 0.34], [1.0, 0.86], [0.62, 0.86]], pivotX: 0.64, pivotY: 0.38, layer: 'front' },
    ],
  },
  crystal_behemoth: {
    src: '/assets/aistudio/image_a76025d9.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 44,
    isFloater: false,
    isHeavy: true,
    depth: '#210738',
    rim: '#f472b6',
    glow: '#c084fc',
    secondaryGlow: '#67e8f9',
    eyeOffsetX: 0.25,
    eyeOffsetY: 0.56,
    weaponOffsetX: 0.35,
    weaponOffsetY: 0.44,
    skillType: 'crystal_spines',
    parts: [
      { role: 'tail', poly: [[0.02, 0.32], [0.30, 0.32], [0.30, 0.74], [0.02, 0.74]], pivotX: 0.29, pivotY: 0.66, layer: 'behind' },
      { role: 'mane', poly: [[0.24, 0.0], [0.74, 0.0], [0.74, 0.36], [0.24, 0.36]], pivotX: 0.48, pivotY: 0.34, layer: 'behind' },
      { role: 'arm_back', poly: [[0.64, 0.44], [0.98, 0.44], [0.98, 0.74], [0.64, 0.74]], pivotX: 0.68, pivotY: 0.48, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.68], [0.88, 0.68], [0.88, 1.0], [0.52, 1.0]], pivotX: 0.64, pivotY: 0.70, layer: 'behind' },
      { role: 'leg_front', poly: [[0.20, 0.68], [0.52, 0.68], [0.52, 1.0], [0.20, 1.0]], pivotX: 0.36, pivotY: 0.70, layer: 'behind' },
      { role: 'head', poly: [[0.64, 0.20], [0.98, 0.20], [0.98, 0.50], [0.64, 0.50]], pivotX: 0.66, pivotY: 0.36, layer: 'front' },
      { role: 'arm_front', poly: [[0.28, 0.34], [0.62, 0.34], [0.62, 0.74], [0.28, 0.74]], pivotX: 0.40, pivotY: 0.38, layer: 'front' },
    ],
  },
  bone_reaver: {
    src: '/assets/aistudio/image_5c2c50ca.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 39,
    isFloater: false,
    isHeavy: false,
    depth: '#1c120b',
    rim: '#fde68a',
    glow: '#f59e0b',
    secondaryGlow: '#fef3c7',
    eyeOffsetX: 0.13,
    eyeOffsetY: 0.85,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.36,
    skillType: 'bone_claws',
    parts: [
      { role: 'arm_back', poly: [[0.62, 0.22], [0.86, 0.22], [0.86, 0.80], [0.62, 0.80]], pivotX: 0.64, pivotY: 0.26, layer: 'behind' },
      { role: 'leg_back', poly: [[0.50, 0.54], [0.82, 0.54], [0.82, 1.0], [0.50, 1.0]], pivotX: 0.60, pivotY: 0.56, layer: 'behind' },
      { role: 'leg_front', poly: [[0.18, 0.54], [0.50, 0.54], [0.50, 1.0], [0.18, 1.0]], pivotX: 0.38, pivotY: 0.56, layer: 'behind' },
      { role: 'head', poly: [[0.40, 0.0], [0.70, 0.0], [0.70, 0.24], [0.40, 0.24]], pivotX: 0.54, pivotY: 0.22, layer: 'front' },
      { role: 'arm_front', poly: [[0.14, 0.20], [0.36, 0.20], [0.36, 0.82], [0.14, 0.82]], pivotX: 0.34, pivotY: 0.26, layer: 'front' },
    ],
  },
  abyssal_tendril_horror: {
    src: '/assets/aistudio/image_f04a759b.png',
    stripBg: true,
    nativeFacing: -1,
    drawH: 42,
    isFloater: false,
    isHeavy: false,
    depth: '#071a2b',
    rim: '#22d3ee',
    glow: '#06b6d4',
    secondaryGlow: '#a5f3fc',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.46,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.34,
    skillType: 'void_tendrils',
    parts: [
      { role: 'tendrils', poly: [[0.14, 0.0], [0.74, 0.0], [0.74, 0.42], [0.14, 0.42]], pivotX: 0.46, pivotY: 0.40, layer: 'behind' },
      { role: 'tail', poly: [[0.0, 0.22], [0.24, 0.22], [0.24, 0.58], [0.0, 0.58]], pivotX: 0.22, pivotY: 0.50, layer: 'behind' },
      { role: 'leg_back', poly: [[0.14, 0.56], [0.42, 0.56], [0.42, 1.0], [0.14, 1.0]], pivotX: 0.28, pivotY: 0.58, layer: 'behind' },
      { role: 'leg_front', poly: [[0.42, 0.56], [0.72, 0.56], [0.72, 1.0], [0.42, 1.0]], pivotX: 0.56, pivotY: 0.58, layer: 'behind' },
      { role: 'head', poly: [[0.64, 0.34], [1.0, 0.34], [1.0, 0.68], [0.64, 0.68]], pivotX: 0.66, pivotY: 0.48, layer: 'front' },
      { role: 'arm_front', poly: [[0.72, 0.60], [1.0, 0.60], [1.0, 0.94], [0.72, 0.94]], pivotX: 0.74, pivotY: 0.64, layer: 'front' },
    ],
  },
  crimson_wing_imp: {
    src: '/assets/aistudio/image_aa54a9ec.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 40,
    isFloater: true,
    isHeavy: false,
    depth: '#2b0518',
    rim: '#fb7185',
    glow: '#e11d48',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.46,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.42,
    skillType: 'wing_shriek',
    parts: [
      {
        role: 'wing_back',
        poly: [[0.44, 0.0], [0.76, 0.0], [0.76, 0.44], [0.54, 0.44]],
        carvePoly: [[0.50, 0.0], [0.76, 0.0], [0.76, 0.36], [0.56, 0.36]],
        pivotX: 0.58,
        pivotY: 0.40,
        layer: 'behind',
      },
      {
        role: 'wing_front',
        poly: [[0.0, 0.0], [0.52, 0.0], [0.58, 0.46], [0.46, 0.66], [0.22, 0.88], [0.0, 0.88]],
        carvePoly: [[0.0, 0.0], [0.46, 0.0], [0.46, 0.54], [0.22, 0.88], [0.0, 0.88]],
        pivotX: 0.54,
        pivotY: 0.44,
        layer: 'behind',
      },
      { role: 'leg_back', poly: [[0.46, 0.60], [0.68, 0.60], [0.68, 0.90], [0.46, 0.90]], pivotX: 0.54, pivotY: 0.62, layer: 'behind' },
      { role: 'leg_front', poly: [[0.22, 0.62], [0.46, 0.62], [0.46, 1.0], [0.22, 1.0]], pivotX: 0.42, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.62, 0.22], [1.0, 0.22], [1.0, 0.68], [0.62, 0.68]], carvePoly: [[0.68, 0.22], [1.0, 0.22], [1.0, 0.68], [0.68, 0.68]], pivotX: 0.65, pivotY: 0.48, layer: 'front' },
    ],
  },
  hellfire_hound: {
    src: '/assets/aistudio/image_a8e7f184.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 41,
    isFloater: false,
    isHeavy: false,
    depth: '#260804',
    rim: '#fb923c',
    glow: '#f97316',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.16,
    eyeOffsetY: 0.68,
    weaponOffsetX: 0.24,
    weaponOffsetY: 0.62,
    skillType: 'flame_pounce',
    parts: [
      { role: 'mane', poly: [[0.24, 0.0], [0.76, 0.0], [0.76, 0.32], [0.24, 0.32]], pivotX: 0.48, pivotY: 0.30, layer: 'behind' },
      { role: 'tail', poly: [[0.18, 0.60], [0.40, 0.60], [0.40, 0.84], [0.18, 0.84]], pivotX: 0.38, pivotY: 0.74, layer: 'behind' },
      { role: 'leg_back', poly: [[0.48, 0.74], [0.72, 0.74], [0.72, 1.0], [0.48, 1.0]], pivotX: 0.56, pivotY: 0.76, layer: 'behind' },
      { role: 'leg_front', poly: [[0.22, 0.74], [0.48, 0.74], [0.48, 1.0], [0.22, 1.0]], pivotX: 0.38, pivotY: 0.76, layer: 'behind' },
      { role: 'head', poly: [[0.44, 0.16], [0.76, 0.16], [0.76, 0.44], [0.44, 0.44]], pivotX: 0.50, pivotY: 0.36, layer: 'front' },
      { role: 'arm_front', poly: [[0.48, 0.42], [0.72, 0.42], [0.72, 0.82], [0.48, 0.82]], pivotX: 0.52, pivotY: 0.46, layer: 'front' },
    ],
  },
  rune_scythe_reaper: {
    src: '/assets/aistudio/image_233ea500.png',
    stripBg: true,
    nativeFacing: 1,
    drawH: 43,
    isFloater: true,
    isHeavy: false,
    depth: '#1c0633',
    rim: '#c084fc',
    glow: '#a855f7',
    secondaryGlow: '#f0abfc',
    eyeOffsetX: 0.02,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.64,
    skillType: 'rune_scythe',
    parts: [
      { role: 'skirt', poly: [[0.04, 0.66], [0.92, 0.66], [0.92, 0.96], [0.04, 0.96]], pivotX: 0.46, pivotY: 0.66, layer: 'behind' },
      { role: 'head', poly: [[0.36, 0.12], [0.60, 0.12], [0.60, 0.36], [0.36, 0.36]], pivotX: 0.48, pivotY: 0.34, layer: 'front' },
      {
        role: 'weapon',
        poly: [[0.52, 0.02], [1.0, 0.02], [1.0, 0.60], [0.46, 0.60], [0.12, 0.76], [0.12, 0.54], [0.52, 0.36]],
        pivotX: 0.50,
        pivotY: 0.48,
        layer: 'front',
      },
    ],
  },
  flame_whip_knight: {
    src: '/assets/aistudio/image_aace7b06.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 43,
    isFloater: false,
    isHeavy: false,
    depth: '#2b0608',
    rim: '#fb923c',
    glow: '#f43f5e',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.12,
    eyeOffsetY: 0.82,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.36,
    skillType: 'flame_whip_sword',
    parts: [
      { role: 'arm_back', poly: [[0.0, 0.32], [0.34, 0.32], [0.34, 0.82], [0.0, 0.82]], pivotX: 0.32, pivotY: 0.38, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.62], [0.84, 0.62], [0.84, 1.0], [0.52, 1.0]], pivotX: 0.62, pivotY: 0.64, layer: 'behind' },
      { role: 'leg_front', poly: [[0.18, 0.62], [0.48, 0.62], [0.48, 1.0], [0.18, 1.0]], pivotX: 0.38, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.34, 0.0], [0.66, 0.0], [0.66, 0.28], [0.34, 0.28]], pivotX: 0.48, pivotY: 0.24, layer: 'front' },
      { role: 'weapon', poly: [[0.64, 0.34], [1.0, 0.34], [1.0, 0.88], [0.64, 0.88]], pivotX: 0.66, pivotY: 0.38, layer: 'front' },
    ],
  },
  dread_horn_knight: {
    src: '/assets/aistudio/image_f498d9bc.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 46,
    isFloater: false,
    isHeavy: true,
    depth: '#1f0806',
    rim: '#fbbf24',
    glow: '#f43f5e',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.12,
    eyeOffsetY: 0.76,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.44,
    skillType: 'dread_cleave',
    parts: [
      { role: 'tail', poly: [[0.04, 0.68], [0.28, 0.68], [0.28, 0.88], [0.04, 0.88]], pivotX: 0.26, pivotY: 0.76, layer: 'behind' },
      { role: 'arm_back', poly: [[0.66, 0.24], [0.94, 0.24], [0.94, 0.72], [0.66, 0.72]], pivotX: 0.70, pivotY: 0.36, layer: 'behind' },
      { role: 'leg_back', poly: [[0.54, 0.62], [0.84, 0.62], [0.84, 1.0], [0.54, 1.0]], pivotX: 0.64, pivotY: 0.64, layer: 'behind' },
      { role: 'leg_front', poly: [[0.22, 0.62], [0.52, 0.62], [0.52, 1.0], [0.22, 1.0]], pivotX: 0.40, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.34, 0.0], [0.74, 0.0], [0.74, 0.30], [0.34, 0.30]], pivotX: 0.54, pivotY: 0.26, layer: 'front' },
      { role: 'arm_front', poly: [[0.12, 0.24], [0.38, 0.24], [0.38, 0.72], [0.12, 0.72]], pivotX: 0.32, pivotY: 0.36, layer: 'front' },
    ],
  },
  obsidian_gargoyle: {
    src: '/assets/aistudio/image_db1959d8.png',
    stripBg: true,
    nativeFacing: 1,
    drawH: 43,
    isFloater: true,
    isHeavy: false,
    depth: '#260511',
    rim: '#f43f5e',
    glow: '#e11d48',
    secondaryGlow: '#fb923c',
    eyeOffsetX: 0.24,
    eyeOffsetY: 0.56,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.34,
    skillType: 'gargoyle_dive',
    parts: [
      {
        role: 'wing_back',
        poly: [[0.54, 0.0], [1.0, 0.0], [1.0, 0.52], [0.54, 0.52]],
        carvePoly: [[0.62, 0.0], [1.0, 0.0], [1.0, 0.44], [0.62, 0.44]],
        pivotX: 0.58,
        pivotY: 0.36,
        layer: 'behind',
      },
      {
        role: 'wing_front',
        poly: [[0.0, 0.0], [0.54, 0.0], [0.46, 0.44], [0.36, 0.78], [0.0, 0.78]],
        carvePoly: [[0.0, 0.0], [0.44, 0.0], [0.38, 0.44], [0.28, 0.78], [0.0, 0.78]],
        pivotX: 0.46,
        pivotY: 0.36,
        layer: 'behind',
      },
      { role: 'arm_back', poly: [[0.68, 0.46], [0.98, 0.46], [0.98, 0.76], [0.68, 0.76]], carvePoly: [[0.73, 0.48], [0.98, 0.48], [0.98, 0.76], [0.73, 0.76]], pivotX: 0.70, pivotY: 0.48, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.66], [0.84, 0.66], [0.84, 1.0], [0.52, 1.0]], pivotX: 0.62, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.20, 0.66], [0.52, 0.66], [0.52, 1.0], [0.20, 1.0]], pivotX: 0.40, pivotY: 0.68, layer: 'behind' },
      { role: 'head', poly: [[0.56, 0.22], [0.84, 0.22], [0.84, 0.52], [0.56, 0.52]], carvePoly: [[0.62, 0.22], [0.84, 0.22], [0.84, 0.50], [0.62, 0.50]], pivotX: 0.60, pivotY: 0.40, layer: 'front' },
      { role: 'arm_front', poly: [[0.14, 0.50], [0.42, 0.50], [0.42, 0.78], [0.14, 0.78]], carvePoly: [[0.14, 0.54], [0.36, 0.54], [0.36, 0.78], [0.14, 0.78]], pivotX: 0.38, pivotY: 0.52, layer: 'front' },
    ],
  },
  magma_flame_brute: {
    src: '/assets/aistudio/image_355bc23d.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 47,
    isFloater: false,
    isHeavy: true,
    depth: '#3b0904',
    rim: '#fbbf24',
    glow: '#f97316',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.24,
    eyeOffsetY: 0.68,
    weaponOffsetX: 0.35,
    weaponOffsetY: 0.42,
    skillType: 'magma_fists',
    parts: [
      { role: 'mane', poly: [[0.20, 0.0], [0.88, 0.0], [0.88, 0.30], [0.20, 0.30]], pivotX: 0.58, pivotY: 0.26, layer: 'behind' },
      { role: 'tail', poly: [[0.0, 0.64], [0.24, 0.64], [0.24, 0.88], [0.0, 0.88]], pivotX: 0.22, pivotY: 0.72, layer: 'behind' },
      { role: 'arm_back', poly: [[0.64, 0.40], [0.98, 0.40], [0.98, 0.86], [0.64, 0.86]], pivotX: 0.72, pivotY: 0.44, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.68], [0.86, 0.68], [0.86, 1.0], [0.52, 1.0]], pivotX: 0.64, pivotY: 0.70, layer: 'behind' },
      { role: 'leg_front', poly: [[0.14, 0.68], [0.50, 0.68], [0.50, 1.0], [0.14, 1.0]], pivotX: 0.36, pivotY: 0.70, layer: 'behind' },
      { role: 'head', poly: [[0.62, 0.22], [0.94, 0.22], [0.94, 0.46], [0.62, 0.46]], pivotX: 0.64, pivotY: 0.34, layer: 'front' },
      { role: 'arm_front', poly: [[0.08, 0.28], [0.44, 0.28], [0.44, 0.84], [0.08, 0.84]], pivotX: 0.34, pivotY: 0.36, layer: 'front' },
    ],
  },
  twin_flame_warlock: {
    src: '/assets/aistudio/image_732673f3.png',
    stripBg: false,
    nativeFacing: 1,
    drawH: 42,
    isFloater: true,
    isHeavy: false,
    depth: '#1f0633',
    rim: '#e879f9',
    glow: '#a855f7',
    secondaryGlow: '#f0abfc',
    eyeOffsetX: 0.03,
    eyeOffsetY: 0.74,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.62,
    skillType: 'twin_violet_flames',
    parts: [
      { role: 'skirt', poly: [[0.06, 0.56], [0.94, 0.56], [0.94, 0.88], [0.06, 0.88]], pivotX: 0.50, pivotY: 0.56, layer: 'behind' },
      { role: 'arm_back', poly: [[0.0, 0.02], [0.34, 0.02], [0.34, 0.54], [0.0, 0.54]], pivotX: 0.32, pivotY: 0.36, layer: 'behind' },
      { role: 'leg_back', poly: [[0.52, 0.62], [0.80, 0.62], [0.80, 1.0], [0.52, 1.0]], pivotX: 0.60, pivotY: 0.64, layer: 'behind' },
      { role: 'leg_front', poly: [[0.20, 0.62], [0.48, 0.62], [0.48, 1.0], [0.20, 1.0]], pivotX: 0.40, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.36, 0.0], [0.64, 0.0], [0.64, 0.30], [0.36, 0.30]], pivotX: 0.50, pivotY: 0.28, layer: 'front' },
      { role: 'arm_front', poly: [[0.66, 0.02], [1.0, 0.02], [1.0, 0.54], [0.66, 0.54]], pivotX: 0.68, pivotY: 0.36, layer: 'front' },
    ],
  },
  frost_wraith: {
    src: '/assets/aistudio/image_acd8b50c.png',
    stripBg: true,
    bgMode: 'solid',
    nativeFacing: -1,
    drawH: 45,
    isFloater: false,
    isHeavy: true,
    depth: '#081b2e',
    rim: '#67e8f9',
    glow: '#38bdf8',
    secondaryGlow: '#e0f2fe',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.42,
    skillType: 'frost_claws',
    parts: [
      {
        role: 'arm_back',
        poly: [[0.64, 0.24], [1.0, 0.24], [1.0, 0.78], [0.64, 0.78]],
        carvePoly: [[0.72, 0.32], [1.0, 0.32], [1.0, 0.78], [0.72, 0.78]],
        pivotX: 0.70,
        pivotY: 0.34,
        layer: 'behind',
      },
      { role: 'leg_back', poly: [[0.14, 0.68], [0.46, 0.68], [0.46, 1.0], [0.14, 1.0]], carvePoly: [[0.14, 0.72], [0.44, 0.72], [0.44, 1.0], [0.14, 1.0]], pivotX: 0.34, pivotY: 0.70, layer: 'behind' },
      { role: 'leg_front', poly: [[0.48, 0.68], [0.84, 0.68], [0.84, 1.0], [0.48, 1.0]], carvePoly: [[0.50, 0.72], [0.84, 0.72], [0.84, 1.0], [0.50, 1.0]], pivotX: 0.60, pivotY: 0.70, layer: 'behind' },
      { role: 'skirt', poly: [[0.34, 0.60], [0.60, 0.60], [0.60, 0.88], [0.34, 0.88]], carvePoly: [[0.36, 0.68], [0.58, 0.68], [0.58, 0.88], [0.36, 0.88]], pivotX: 0.46, pivotY: 0.62, layer: 'front' },
      { role: 'head', poly: [[0.40, 0.04], [0.74, 0.04], [0.74, 0.36], [0.40, 0.36]], carvePoly: [[0.42, 0.04], [0.72, 0.04], [0.72, 0.32], [0.42, 0.32]], pivotX: 0.56, pivotY: 0.30, layer: 'front' },
      {
        role: 'arm_front',
        poly: [[0.0, 0.16], [0.36, 0.16], [0.36, 0.78], [0.0, 0.78]],
        carvePoly: [[0.0, 0.30], [0.28, 0.30], [0.28, 0.78], [0.0, 0.78]],
        pivotX: 0.25,
        pivotY: 0.32,
        layer: 'front',
      },
    ],
  },
  thunder_fiend: {
    src: '/assets/aistudio/image_ea9c26ee.png',
    stripBg: true,
    bgMode: 'solid',
    topTrimPx: 9,
    nativeFacing: 1,
    drawH: 43,
    isFloater: false,
    isHeavy: false,
    depth: '#061a38',
    rim: '#67e8f9',
    glow: '#22d3ee',
    secondaryGlow: '#fef08a',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.40,
    skillType: 'thunder_surge',
    parts: [
      { role: 'tail', poly: [[0.0, 0.08], [0.34, 0.08], [0.34, 0.76], [0.0, 0.76]], carvePoly: [[0.0, 0.08], [0.26, 0.08], [0.26, 0.68], [0.0, 0.68]], pivotX: 0.31, pivotY: 0.65, layer: 'behind' },
      { role: 'mane', poly: [[0.34, 0.12], [0.68, 0.12], [0.68, 0.40], [0.34, 0.40]], carvePoly: [[0.34, 0.12], [0.64, 0.12], [0.64, 0.32], [0.34, 0.32]], pivotX: 0.52, pivotY: 0.36, layer: 'behind' },
      { role: 'arm_back', poly: [[0.66, 0.44], [1.0, 0.44], [1.0, 0.84], [0.66, 0.84]], carvePoly: [[0.72, 0.48], [1.0, 0.48], [1.0, 0.84], [0.72, 0.84]], pivotX: 0.70, pivotY: 0.48, layer: 'behind' },
      { role: 'leg_back', poly: [[0.22, 0.66], [0.52, 0.66], [0.52, 1.0], [0.22, 1.0]], carvePoly: [[0.22, 0.72], [0.50, 0.72], [0.50, 1.0], [0.22, 1.0]], pivotX: 0.38, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.52, 0.66], [0.84, 0.66], [0.84, 1.0], [0.52, 1.0]], carvePoly: [[0.54, 0.72], [0.84, 0.72], [0.84, 1.0], [0.54, 1.0]], pivotX: 0.62, pivotY: 0.68, layer: 'behind' },
      { role: 'head', poly: [[0.54, 0.0], [0.98, 0.0], [0.98, 0.42], [0.54, 0.42]], carvePoly: [[0.62, 0.0], [0.98, 0.0], [0.98, 0.38], [0.62, 0.38]], pivotX: 0.68, pivotY: 0.35, layer: 'front' },
      { role: 'arm_front', poly: [[0.24, 0.28], [0.52, 0.28], [0.52, 0.76], [0.24, 0.76]], carvePoly: [[0.24, 0.42], [0.46, 0.42], [0.46, 0.76], [0.24, 0.76]], pivotX: 0.40, pivotY: 0.34, layer: 'front' },
    ],
  },
  sand_reaver: {
    src: '/assets/aistudio/image_13068fa9.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: 1,
    drawH: 43,
    isFloater: false,
    isHeavy: false,
    depth: '#2b1905',
    rim: '#fde047',
    glow: '#f59e0b',
    secondaryGlow: '#fef08a',
    eyeOffsetX: 0.20,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.40,
    weaponOffsetY: 0.38,
    skillType: 'sand_blades',
    parts: [
      { role: 'skirt', poly: [[0.12, 0.40], [0.46, 0.40], [0.46, 0.78], [0.12, 0.78]], carvePoly: [[0.12, 0.46], [0.38, 0.46], [0.38, 0.78], [0.12, 0.78]], pivotX: 0.44, pivotY: 0.48, layer: 'behind' },
      { role: 'arm_back', poly: [[0.0, 0.34], [0.44, 0.34], [0.44, 0.86], [0.0, 0.86]], carvePoly: [[0.0, 0.38], [0.34, 0.38], [0.34, 0.86], [0.0, 0.86]], pivotX: 0.38, pivotY: 0.40, layer: 'behind' },
      { role: 'leg_back', poly: [[0.06, 0.64], [0.44, 0.64], [0.44, 1.0], [0.06, 1.0]], carvePoly: [[0.06, 0.70], [0.42, 0.70], [0.42, 1.0], [0.06, 1.0]], pivotX: 0.30, pivotY: 0.66, layer: 'behind' },
      { role: 'leg_front', poly: [[0.48, 0.62], [0.90, 0.62], [0.90, 1.0], [0.48, 1.0]], carvePoly: [[0.52, 0.68], [0.90, 0.68], [0.90, 1.0], [0.52, 1.0]], pivotX: 0.56, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.40, 0.0], [0.84, 0.0], [0.84, 0.36], [0.40, 0.36]], carvePoly: [[0.46, 0.0], [0.84, 0.0], [0.84, 0.32], [0.46, 0.32]], pivotX: 0.60, pivotY: 0.30, layer: 'front' },
      { role: 'arm_front', poly: [[0.62, 0.40], [1.0, 0.40], [1.0, 0.84], [0.62, 0.84]], carvePoly: [[0.68, 0.44], [1.0, 0.44], [1.0, 0.84], [0.68, 0.84]], pivotX: 0.66, pivotY: 0.46, layer: 'front' },
    ],
  },
  swamp_horror: {
    src: '/assets/aistudio/image_6fa8c79c.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: 1,
    drawH: 46,
    isFloater: false,
    isHeavy: true,
    depth: '#0b2109',
    rim: '#a3e635',
    glow: '#65a30d',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.34,
    eyeOffsetY: 0.68,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.42,
    skillType: 'swamp_smash',
    parts: [
      { role: 'mane', poly: [[0.08, 0.0], [0.64, 0.0], [0.64, 0.40], [0.08, 0.40]], carvePoly: [[0.08, 0.0], [0.54, 0.0], [0.54, 0.24], [0.08, 0.24]], pivotX: 0.42, pivotY: 0.34, layer: 'behind' },
      { role: 'arm_back', poly: [[0.64, 0.38], [1.0, 0.38], [1.0, 0.88], [0.64, 0.88]], carvePoly: [[0.72, 0.46], [1.0, 0.46], [1.0, 0.88], [0.72, 0.88]], pivotX: 0.68, pivotY: 0.44, layer: 'behind' },
      { role: 'leg_back', poly: [[0.04, 0.66], [0.42, 0.66], [0.42, 1.0], [0.04, 1.0]], carvePoly: [[0.04, 0.72], [0.40, 0.72], [0.40, 1.0], [0.04, 1.0]], pivotX: 0.28, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.44, 0.66], [0.88, 0.66], [0.88, 1.0], [0.44, 1.0]], carvePoly: [[0.46, 0.72], [0.88, 0.72], [0.88, 1.0], [0.46, 1.0]], pivotX: 0.60, pivotY: 0.68, layer: 'behind' },
      { role: 'head', poly: [[0.64, 0.12], [1.0, 0.12], [1.0, 0.46], [0.64, 0.46]], carvePoly: [[0.72, 0.12], [1.0, 0.12], [1.0, 0.44], [0.72, 0.44]], pivotX: 0.68, pivotY: 0.32, layer: 'front' },
      { role: 'arm_front', poly: [[0.12, 0.18], [0.48, 0.18], [0.48, 0.88], [0.12, 0.88]], carvePoly: [[0.12, 0.42], [0.42, 0.42], [0.42, 0.88], [0.12, 0.88]], pivotX: 0.34, pivotY: 0.26, layer: 'front' },
    ],
  },
  soul_leech: {
    src: '/assets/aistudio/image_adec2491.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: 1,
    drawH: 43,
    isFloater: true,
    isHeavy: false,
    depth: '#19062e',
    rim: '#d946ef',
    glow: '#a855f7',
    secondaryGlow: '#f0abfc',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.48,
    skillType: 'soul_tentacles',
    parts: [
      { role: 'skirt', poly: [[0.0, 0.08], [0.56, 0.08], [0.56, 0.62], [0.0, 0.62]], carvePoly: [[0.0, 0.10], [0.42, 0.10], [0.42, 0.60], [0.0, 0.60]], pivotX: 0.50, pivotY: 0.34, layer: 'behind' },
      { role: 'tendrils', poly: [[0.02, 0.56], [0.94, 0.56], [0.94, 1.0], [0.02, 1.0]], carvePoly: [[0.02, 0.64], [0.94, 0.64], [0.94, 1.0], [0.02, 1.0]], pivotX: 0.48, pivotY: 0.58, layer: 'behind' },
      { role: 'arm_back', poly: [[0.66, 0.32], [1.0, 0.32], [1.0, 0.64], [0.66, 0.64]], carvePoly: [[0.72, 0.34], [1.0, 0.34], [1.0, 0.64], [0.72, 0.64]], pivotX: 0.68, pivotY: 0.44, layer: 'behind' },
      { role: 'head', poly: [[0.54, 0.04], [0.94, 0.04], [0.94, 0.38], [0.54, 0.38]], carvePoly: [[0.62, 0.04], [0.94, 0.04], [0.94, 0.34], [0.62, 0.34]], pivotX: 0.64, pivotY: 0.32, layer: 'front' },
      { role: 'arm_front', poly: [[0.32, 0.36], [0.66, 0.36], [0.66, 0.76], [0.32, 0.76]], carvePoly: [[0.36, 0.46], [0.64, 0.46], [0.64, 0.76], [0.36, 0.76]], pivotX: 0.48, pivotY: 0.42, layer: 'front' },
    ],
  },
  crimson_butcher: {
    src: '/assets/aistudio/image_b4b526a4.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 46,
    isFloater: false,
    isHeavy: true,
    depth: '#2b0509',
    rim: '#fb7185',
    glow: '#ef4444',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.76,
    weaponOffsetX: 0.44,
    weaponOffsetY: 0.34,
    skillType: 'crimson_cleaver',
    parts: [
      { role: 'leg_back', poly: [[0.06, 0.66], [0.46, 0.66], [0.46, 1.0], [0.06, 1.0]], carvePoly: [[0.06, 0.72], [0.44, 0.72], [0.44, 1.0], [0.06, 1.0]], pivotX: 0.32, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.50, 0.66], [0.90, 0.66], [0.90, 1.0], [0.50, 1.0]], carvePoly: [[0.52, 0.72], [0.90, 0.72], [0.90, 1.0], [0.52, 1.0]], pivotX: 0.62, pivotY: 0.68, layer: 'behind' },
      { role: 'skirt', poly: [[0.36, 0.54], [0.64, 0.54], [0.64, 0.86], [0.36, 0.86]], carvePoly: [[0.38, 0.62], [0.62, 0.62], [0.62, 0.86], [0.38, 0.86]], pivotX: 0.50, pivotY: 0.56, layer: 'front' },
      { role: 'head', poly: [[0.44, 0.04], [0.76, 0.04], [0.76, 0.36], [0.44, 0.36]], carvePoly: [[0.46, 0.04], [0.76, 0.04], [0.76, 0.30], [0.46, 0.30]], pivotX: 0.58, pivotY: 0.30, layer: 'front' },
      { role: 'arm_back', poly: [[0.0, 0.16], [0.38, 0.16], [0.38, 0.66], [0.0, 0.66]], carvePoly: [[0.0, 0.28], [0.28, 0.28], [0.28, 0.66], [0.0, 0.66]], pivotX: 0.30, pivotY: 0.28, layer: 'front' },
      {
        role: 'weapon',
        poly: [[0.52, 0.38], [1.0, 0.38], [1.0, 0.88], [0.46, 0.88], [0.46, 0.54]],
        carvePoly: [[0.64, 0.44], [1.0, 0.44], [1.0, 0.88], [0.54, 0.88], [0.54, 0.58]],
        pivotX: 0.58,
        pivotY: 0.50,
        layer: 'front',
      },
    ],
  },
  spider_queen: {
    src: '/assets/aistudio/image_59eecc2d.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 45,
    isFloater: false,
    isHeavy: false,
    depth: '#1e0633',
    rim: '#e879f9',
    glow: '#c026d3',
    secondaryGlow: '#fb7185',
    eyeOffsetX: 0.24,
    eyeOffsetY: 0.80,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.48,
    skillType: 'spider_scuttle',
    parts: [
      { role: 'skirt', poly: [[0.0, 0.18], [0.50, 0.18], [0.50, 0.62], [0.0, 0.62]], carvePoly: [[0.0, 0.20], [0.42, 0.20], [0.42, 0.60], [0.0, 0.60]], pivotX: 0.46, pivotY: 0.46, layer: 'behind' },
      { role: 'leg_back', poly: [[0.0, 0.46], [0.44, 0.46], [0.44, 0.96], [0.0, 0.96]], carvePoly: [[0.0, 0.52], [0.36, 0.52], [0.36, 0.96], [0.0, 0.96]], pivotX: 0.38, pivotY: 0.52, layer: 'behind' },
      { role: 'tendrils', poly: [[0.34, 0.48], [0.64, 0.48], [0.64, 0.98], [0.34, 0.98]], carvePoly: [[0.36, 0.60], [0.62, 0.60], [0.62, 0.98], [0.36, 0.98]], pivotX: 0.48, pivotY: 0.52, layer: 'behind' },
      { role: 'leg_front', poly: [[0.58, 0.42], [1.0, 0.42], [1.0, 1.0], [0.58, 1.0]], carvePoly: [[0.64, 0.50], [1.0, 0.50], [1.0, 1.0], [0.64, 1.0]], pivotX: 0.62, pivotY: 0.48, layer: 'front' },
      { role: 'arm_front', poly: [[0.44, 0.28], [0.72, 0.28], [0.72, 0.58], [0.44, 0.58]], carvePoly: [[0.52, 0.32], [0.72, 0.32], [0.72, 0.56], [0.52, 0.56]], pivotX: 0.54, pivotY: 0.34, layer: 'front' },
      { role: 'head', poly: [[0.50, 0.0], [0.88, 0.0], [0.88, 0.32], [0.50, 0.32]], carvePoly: [[0.54, 0.0], [0.88, 0.0], [0.88, 0.28], [0.54, 0.28]], pivotX: 0.64, pivotY: 0.28, layer: 'front' },
    ],
  },
  plague_doctor: {
    src: '/assets/aistudio/image_4ff49d32.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 43,
    isFloater: false,
    isHeavy: false,
    depth: '#081f12',
    rim: '#4ade80',
    glow: '#22c55e',
    secondaryGlow: '#bef264',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.80,
    weaponOffsetX: 0.40,
    weaponOffsetY: 0.48,
    skillType: 'plague_alchemy',
    parts: [
      { role: 'wing_back', poly: [[0.02, 0.12], [0.48, 0.12], [0.48, 0.58], [0.02, 0.58]], carvePoly: [[0.02, 0.16], [0.36, 0.16], [0.36, 0.56], [0.02, 0.56]], pivotX: 0.44, pivotY: 0.26, layer: 'behind' },
      { role: 'leg_back', poly: [[0.10, 0.78], [0.42, 0.78], [0.42, 1.0], [0.10, 1.0]], pivotX: 0.28, pivotY: 0.80, layer: 'behind' },
      { role: 'leg_front', poly: [[0.48, 0.78], [0.84, 0.78], [0.84, 1.0], [0.48, 1.0]], pivotX: 0.60, pivotY: 0.80, layer: 'behind' },
      { role: 'skirt', poly: [[0.02, 0.56], [0.64, 0.56], [0.64, 0.92], [0.02, 0.92]], carvePoly: [[0.02, 0.62], [0.56, 0.62], [0.56, 0.92], [0.02, 0.92]], pivotX: 0.42, pivotY: 0.58, layer: 'behind' },
      { role: 'head', poly: [[0.40, 0.0], [0.86, 0.0], [0.86, 0.32], [0.40, 0.32]], carvePoly: [[0.46, 0.0], [0.86, 0.0], [0.86, 0.28], [0.46, 0.28]], pivotX: 0.54, pivotY: 0.28, layer: 'front' },
      { role: 'weapon', poly: [[0.54, 0.22], [1.0, 0.22], [1.0, 0.72], [0.54, 0.72]], carvePoly: [[0.62, 0.26], [1.0, 0.26], [1.0, 0.72], [0.62, 0.72]], pivotX: 0.58, pivotY: 0.42, layer: 'front' },
    ],
  },
  lava_stalker: {
    src: '/assets/aistudio/image_44cdbecf.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 43,
    isFloater: false,
    isHeavy: false,
    depth: '#2b0904',
    rim: '#fb923c',
    glow: '#f97316',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.24,
    eyeOffsetY: 0.74,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.38,
    skillType: 'lava_claws',
    parts: [
      { role: 'mane', poly: [[0.0, 0.0], [0.44, 0.0], [0.44, 0.38], [0.0, 0.38]], carvePoly: [[0.0, 0.0], [0.34, 0.0], [0.34, 0.30], [0.0, 0.30]], pivotX: 0.38, pivotY: 0.34, layer: 'behind' },
      { role: 'arm_back', poly: [[0.62, 0.36], [1.0, 0.36], [1.0, 0.82], [0.62, 0.82]], carvePoly: [[0.70, 0.40], [1.0, 0.40], [1.0, 0.82], [0.70, 0.82]], pivotX: 0.66, pivotY: 0.44, layer: 'behind' },
      { role: 'leg_back', poly: [[0.06, 0.70], [0.42, 0.70], [0.42, 1.0], [0.06, 1.0]], carvePoly: [[0.06, 0.74], [0.40, 0.74], [0.40, 1.0], [0.06, 1.0]], pivotX: 0.28, pivotY: 0.72, layer: 'behind' },
      { role: 'leg_front', poly: [[0.52, 0.70], [0.92, 0.70], [0.92, 1.0], [0.52, 1.0]], carvePoly: [[0.56, 0.74], [0.92, 0.74], [0.92, 1.0], [0.56, 1.0]], pivotX: 0.64, pivotY: 0.72, layer: 'behind' },
      { role: 'skirt', poly: [[0.36, 0.50], [0.62, 0.50], [0.62, 0.82], [0.36, 0.82]], carvePoly: [[0.38, 0.58], [0.60, 0.58], [0.60, 0.82], [0.38, 0.82]], pivotX: 0.48, pivotY: 0.52, layer: 'front' },
      { role: 'head', poly: [[0.54, 0.02], [0.96, 0.02], [0.96, 0.42], [0.54, 0.42]], carvePoly: [[0.60, 0.02], [0.96, 0.02], [0.96, 0.38], [0.60, 0.38]], pivotX: 0.62, pivotY: 0.34, layer: 'front' },
      { role: 'arm_front', poly: [[0.06, 0.36], [0.44, 0.36], [0.44, 0.84], [0.06, 0.84]], carvePoly: [[0.06, 0.46], [0.36, 0.46], [0.36, 0.84], [0.06, 0.84]], pivotX: 0.34, pivotY: 0.42, layer: 'front' },
    ],
  },
  phantom_rider: {
    src: '/assets/aistudio/image_7f7ce90e.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 48,
    isFloater: false,
    isHeavy: true,
    depth: '#061d2e',
    rim: '#67e8f9',
    glow: '#22d3ee',
    secondaryGlow: '#bae6fd',
    eyeOffsetX: 0.08,
    eyeOffsetY: 0.76,
    weaponOffsetX: 0.42,
    weaponOffsetY: 0.76,
    skillType: 'phantom_charge',
    parts: [
      { role: 'tail', poly: [[0.0, 0.50], [0.32, 0.50], [0.32, 0.82], [0.0, 0.82]], carvePoly: [[0.0, 0.52], [0.24, 0.52], [0.24, 0.82], [0.0, 0.82]], pivotX: 0.30, pivotY: 0.56, layer: 'behind' },
      { role: 'wing_back', poly: [[0.0, 0.14], [0.44, 0.14], [0.44, 0.58], [0.0, 0.58]], carvePoly: [[0.0, 0.16], [0.34, 0.16], [0.34, 0.52], [0.0, 0.52]], pivotX: 0.42, pivotY: 0.30, layer: 'behind' },
      { role: 'leg_back', poly: [[0.10, 0.66], [0.52, 0.66], [0.52, 1.0], [0.10, 1.0]], carvePoly: [[0.10, 0.72], [0.46, 0.72], [0.46, 1.0], [0.10, 1.0]], pivotX: 0.34, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.56, 0.56], [0.98, 0.56], [0.98, 0.96], [0.56, 0.96]], carvePoly: [[0.62, 0.62], [0.98, 0.62], [0.98, 0.96], [0.62, 0.96]], pivotX: 0.62, pivotY: 0.62, layer: 'front' },
      { role: 'mane', poly: [[0.56, 0.24], [0.98, 0.24], [0.98, 0.62], [0.56, 0.62]], carvePoly: [[0.64, 0.26], [0.98, 0.26], [0.98, 0.58], [0.64, 0.58]], pivotX: 0.62, pivotY: 0.56, layer: 'front' },
      { role: 'weapon', poly: [[0.56, 0.0], [1.0, 0.0], [1.0, 0.38], [0.56, 0.38]], carvePoly: [[0.64, 0.0], [1.0, 0.0], [1.0, 0.34], [0.64, 0.34]], pivotX: 0.62, pivotY: 0.34, layer: 'front' },
      { role: 'head', poly: [[0.36, 0.10], [0.64, 0.10], [0.64, 0.36], [0.36, 0.36]], carvePoly: [[0.40, 0.10], [0.62, 0.10], [0.62, 0.32], [0.40, 0.32]], pivotX: 0.50, pivotY: 0.34, layer: 'front' },
    ],
  },
  rune_breaker: {
    src: '/assets/aistudio/image_f53f0ccf.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 47,
    isFloater: false,
    isHeavy: true,
    depth: '#0c1b29',
    rim: '#67e8f9',
    glow: '#06b6d4',
    secondaryGlow: '#a5f3fc',
    eyeOffsetX: 0.18,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.42,
    skillType: 'rune_slam',
    parts: [
      { role: 'arm_back', poly: [[0.58, 0.24], [0.92, 0.24], [0.92, 0.62], [0.58, 0.62]], carvePoly: [[0.66, 0.26], [0.92, 0.26], [0.92, 0.58], [0.66, 0.58]], pivotX: 0.64, pivotY: 0.34, layer: 'behind' },
      { role: 'leg_back', poly: [[0.08, 0.62], [0.46, 0.62], [0.46, 1.0], [0.08, 1.0]], carvePoly: [[0.08, 0.68], [0.44, 0.68], [0.44, 1.0], [0.08, 1.0]], pivotX: 0.32, pivotY: 0.64, layer: 'behind' },
      { role: 'leg_front', poly: [[0.50, 0.62], [0.94, 0.62], [0.94, 1.0], [0.50, 1.0]], carvePoly: [[0.54, 0.68], [0.94, 0.68], [0.94, 1.0], [0.54, 1.0]], pivotX: 0.64, pivotY: 0.64, layer: 'behind' },
      { role: 'head', poly: [[0.46, 0.02], [0.80, 0.02], [0.80, 0.32], [0.46, 0.32]], carvePoly: [[0.48, 0.02], [0.78, 0.02], [0.78, 0.28], [0.48, 0.28]], pivotX: 0.60, pivotY: 0.28, layer: 'front' },
      { role: 'arm_front', poly: [[0.0, 0.26], [0.38, 0.26], [0.38, 0.80], [0.0, 0.80]], carvePoly: [[0.0, 0.36], [0.30, 0.36], [0.30, 0.80], [0.0, 0.80]], pivotX: 0.28, pivotY: 0.38, layer: 'front' },
    ],
  },
  blood_raven: {
    src: '/assets/aistudio/image_8a4a16c2.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 43,
    isFloater: true,
    isHeavy: false,
    depth: '#2b050b',
    rim: '#fb7185',
    glow: '#e11d48',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.22,
    eyeOffsetY: 0.80,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.46,
    skillType: 'blood_raven_dive',
    parts: [
      { role: 'wing_front', poly: [[0.0, 0.0], [0.54, 0.0], [0.46, 0.56], [0.32, 0.90], [0.0, 0.90]], carvePoly: [[0.0, 0.0], [0.42, 0.0], [0.38, 0.56], [0.24, 0.90], [0.0, 0.90]], pivotX: 0.48, pivotY: 0.30, layer: 'behind' },
      { role: 'arm_back', poly: [[0.62, 0.34], [0.96, 0.34], [0.96, 0.72], [0.62, 0.72]], carvePoly: [[0.68, 0.38], [0.96, 0.38], [0.96, 0.72], [0.68, 0.72]], pivotX: 0.66, pivotY: 0.42, layer: 'behind' },
      { role: 'leg_back', poly: [[0.14, 0.66], [0.48, 0.66], [0.48, 1.0], [0.14, 1.0]], carvePoly: [[0.14, 0.72], [0.46, 0.72], [0.46, 1.0], [0.14, 1.0]], pivotX: 0.34, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.50, 0.66], [0.92, 0.66], [0.92, 1.0], [0.50, 1.0]], carvePoly: [[0.54, 0.72], [0.92, 0.72], [0.92, 1.0], [0.54, 1.0]], pivotX: 0.62, pivotY: 0.68, layer: 'behind' },
      { role: 'skirt', poly: [[0.38, 0.52], [0.68, 0.52], [0.68, 0.82], [0.38, 0.82]], carvePoly: [[0.40, 0.60], [0.66, 0.60], [0.66, 0.82], [0.40, 0.82]], pivotX: 0.52, pivotY: 0.54, layer: 'front' },
      { role: 'head', poly: [[0.52, 0.0], [0.92, 0.0], [0.92, 0.34], [0.52, 0.34]], carvePoly: [[0.56, 0.0], [0.92, 0.0], [0.92, 0.30], [0.56, 0.30]], pivotX: 0.60, pivotY: 0.30, layer: 'front' },
      { role: 'arm_front', poly: [[0.24, 0.38], [0.54, 0.38], [0.54, 0.74], [0.24, 0.74]], carvePoly: [[0.24, 0.48], [0.48, 0.48], [0.48, 0.74], [0.24, 0.74]], pivotX: 0.44, pivotY: 0.42, layer: 'front' },
    ],
  },
  frostfang_beast: {
    src: '/assets/aistudio/image_65898d5a.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 41,
    isFloater: false,
    isHeavy: false,
    depth: '#082038',
    rim: '#67e8f9',
    glow: '#38bdf8',
    secondaryGlow: '#e0f2fe',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.64,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.32,
    skillType: 'frostfang_pounce',
    parts: [
      { role: 'tail', poly: [[0.0, 0.26], [0.28, 0.26], [0.28, 0.68], [0.0, 0.68]], carvePoly: [[0.0, 0.26], [0.22, 0.26], [0.22, 0.62], [0.0, 0.62]], pivotX: 0.26, pivotY: 0.54, layer: 'behind' },
      { role: 'mane', poly: [[0.16, 0.0], [0.74, 0.0], [0.74, 0.36], [0.16, 0.36]], carvePoly: [[0.16, 0.0], [0.68, 0.0], [0.68, 0.24], [0.16, 0.24]], pivotX: 0.46, pivotY: 0.34, layer: 'behind' },
      { role: 'leg_back', poly: [[0.08, 0.58], [0.42, 0.58], [0.42, 1.0], [0.08, 1.0]], carvePoly: [[0.08, 0.66], [0.40, 0.66], [0.40, 1.0], [0.08, 1.0]], pivotX: 0.26, pivotY: 0.62, layer: 'behind' },
      { role: 'leg_front', poly: [[0.54, 0.56], [0.92, 0.56], [0.92, 1.0], [0.54, 1.0]], carvePoly: [[0.60, 0.62], [0.92, 0.62], [0.92, 1.0], [0.60, 1.0]], pivotX: 0.64, pivotY: 0.60, layer: 'behind' },
      { role: 'head', poly: [[0.60, 0.20], [0.96, 0.20], [0.96, 0.56], [0.60, 0.56]], carvePoly: [[0.66, 0.20], [0.96, 0.20], [0.96, 0.52], [0.66, 0.52]], pivotX: 0.64, pivotY: 0.40, layer: 'front' },
      { role: 'arm_front', poly: [[0.38, 0.42], [0.68, 0.42], [0.68, 0.90], [0.38, 0.90]], carvePoly: [[0.40, 0.54], [0.66, 0.54], [0.66, 0.90], [0.40, 0.90]], pivotX: 0.48, pivotY: 0.48, layer: 'front' },
    ],
  },
  chaos_mimic: {
    src: '/assets/aistudio/image_65a7a60c.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 41,
    isFloater: false,
    isHeavy: false,
    depth: '#240538',
    rim: '#f472b6',
    glow: '#d946ef',
    secondaryGlow: '#f0abfc',
    eyeOffsetX: 0.26,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.36,
    skillType: 'chaos_morph',
    parts: [
      { role: 'tendrils', poly: [[0.0, 0.10], [0.38, 0.10], [0.38, 0.84], [0.0, 0.84]], carvePoly: [[0.0, 0.12], [0.28, 0.12], [0.28, 0.82], [0.0, 0.82]], pivotX: 0.36, pivotY: 0.42, layer: 'behind' },
      { role: 'leg_back', poly: [[0.06, 0.60], [0.46, 0.60], [0.46, 1.0], [0.06, 1.0]], carvePoly: [[0.06, 0.68], [0.44, 0.68], [0.44, 1.0], [0.06, 1.0]], pivotX: 0.32, pivotY: 0.62, layer: 'behind' },
      { role: 'leg_front', poly: [[0.50, 0.58], [0.92, 0.58], [0.92, 1.0], [0.50, 1.0]], carvePoly: [[0.54, 0.66], [0.92, 0.66], [0.92, 1.0], [0.54, 1.0]], pivotX: 0.60, pivotY: 0.60, layer: 'behind' },
      { role: 'head', poly: [[0.54, 0.04], [0.96, 0.04], [0.96, 0.44], [0.54, 0.44]], carvePoly: [[0.60, 0.04], [0.96, 0.04], [0.96, 0.38], [0.60, 0.38]], pivotX: 0.62, pivotY: 0.36, layer: 'front' },
      { role: 'arm_back', poly: [[0.62, 0.38], [1.0, 0.38], [1.0, 0.88], [0.62, 0.88]], carvePoly: [[0.70, 0.42], [1.0, 0.42], [1.0, 0.88], [0.70, 0.88]], pivotX: 0.66, pivotY: 0.44, layer: 'front' },
    ],
  },
  obsidian_golem: {
    src: '/assets/aistudio/image_a7098bb6.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 6,
    nativeFacing: 1,
    drawH: 48,
    isFloater: false,
    isHeavy: true,
    depth: '#140c16',
    rim: '#f97316',
    glow: '#ef4444',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.22,
    eyeOffsetY: 0.72,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.36,
    skillType: 'obsidian_quake',
    parts: [
      { role: 'arm_back', poly: [[0.66, 0.26], [1.0, 0.26], [1.0, 0.88], [0.66, 0.88]], carvePoly: [[0.72, 0.30], [1.0, 0.30], [1.0, 0.88], [0.72, 0.88]], pivotX: 0.70, pivotY: 0.36, layer: 'behind' },
      { role: 'leg_back', poly: [[0.06, 0.60], [0.46, 0.60], [0.46, 1.0], [0.06, 1.0]], carvePoly: [[0.06, 0.68], [0.44, 0.68], [0.44, 1.0], [0.06, 1.0]], pivotX: 0.34, pivotY: 0.62, layer: 'behind' },
      { role: 'leg_front', poly: [[0.46, 0.58], [0.90, 0.58], [0.90, 1.0], [0.46, 1.0]], carvePoly: [[0.48, 0.66], [0.90, 0.66], [0.90, 1.0], [0.48, 1.0]], pivotX: 0.56, pivotY: 0.60, layer: 'behind' },
      { role: 'head', poly: [[0.48, 0.0], [0.84, 0.0], [0.84, 0.35], [0.48, 0.35]], carvePoly: [[0.52, 0.0], [0.84, 0.0], [0.84, 0.30], [0.52, 0.30]], pivotX: 0.62, pivotY: 0.31, layer: 'front' },
      { role: 'arm_front', poly: [[0.0, 0.04], [0.39, 0.04], [0.39, 0.36], [0.30, 0.56], [0.28, 0.82], [0.0, 0.82]], carvePoly: [[0.0, 0.06], [0.31, 0.06], [0.32, 0.34], [0.25, 0.54], [0.24, 0.82], [0.0, 0.82]], pivotX: 0.32, pivotY: 0.28, layer: 'front' },
    ],
  },
  star_devourer: {
    src: '/assets/aistudio/image_82ca7dcb.png',
    stripBg: true,
    bgMode: 'checker',
    nativeFacing: -1,
    drawH: 45,
    isFloater: true,
    isHeavy: false,
    depth: '#06112b',
    rim: '#38bdf8',
    glow: '#0ea5e9',
    secondaryGlow: '#a5f3fc',
    eyeOffsetX: 0.18,
    eyeOffsetY: 0.74,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.42,
    skillType: 'star_vortex',
    parts: [
      { role: 'mane', poly: [[0.22, 0.0], [0.68, 0.0], [0.68, 0.38], [0.22, 0.38]], pivotX: 0.48, pivotY: 0.24, layer: 'behind', carveFromTorso: false },
      { role: 'wing_front', poly: [[0.0, 0.06], [0.52, 0.06], [0.46, 0.58], [0.34, 0.96], [0.0, 0.96]], carvePoly: [[0.0, 0.06], [0.40, 0.06], [0.36, 0.58], [0.24, 0.96], [0.0, 0.96]], pivotX: 0.48, pivotY: 0.34, layer: 'behind' },
      { role: 'arm_back', poly: [[0.66, 0.36], [0.98, 0.36], [0.98, 0.78], [0.66, 0.78]], carvePoly: [[0.72, 0.40], [0.98, 0.40], [0.98, 0.78], [0.72, 0.78]], pivotX: 0.70, pivotY: 0.42, layer: 'behind' },
      { role: 'leg_back', poly: [[0.22, 0.64], [0.54, 0.64], [0.54, 1.0], [0.22, 1.0]], carvePoly: [[0.22, 0.70], [0.52, 0.70], [0.52, 1.0], [0.22, 1.0]], pivotX: 0.40, pivotY: 0.66, layer: 'behind' },
      { role: 'leg_front', poly: [[0.56, 0.64], [0.92, 0.64], [0.92, 1.0], [0.56, 1.0]], carvePoly: [[0.60, 0.70], [0.92, 0.70], [0.92, 1.0], [0.60, 1.0]], pivotX: 0.66, pivotY: 0.66, layer: 'behind' },
      { role: 'head', poly: [[0.52, 0.04], [0.84, 0.04], [0.84, 0.36], [0.52, 0.36]], carvePoly: [[0.56, 0.04], [0.84, 0.04], [0.84, 0.32], [0.56, 0.32]], pivotX: 0.62, pivotY: 0.32, layer: 'front' },
      { role: 'arm_front', poly: [[0.38, 0.36], [0.66, 0.36], [0.66, 0.78], [0.38, 0.78]], carvePoly: [[0.42, 0.46], [0.64, 0.46], [0.64, 0.78], [0.42, 0.78]], pivotX: 0.50, pivotY: 0.42, layer: 'front' },
    ],
  },
  grave_monarch: {
    src: '/assets/aistudio/Screenshot_2026-12-16_124123_7f23e874.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 2,
    nativeFacing: -1,
    drawH: 46,
    isFloater: false,
    isHeavy: true,
    depth: '#1e0836',
    rim: '#c084fc',
    glow: '#a855f7',
    secondaryGlow: '#fbbf24',
    eyeOffsetX: 0.12,
    eyeOffsetY: 0.84,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.78,
    skillType: 'monarch_necromancy',
    parts: [
      { role: 'wing_back', poly: [[0.0, 0.24], [0.42, 0.24], [0.42, 0.94], [0.0, 0.94]], carvePoly: [[0.0, 0.24], [0.34, 0.24], [0.34, 0.94], [0.0, 0.94]], pivotX: 0.40, pivotY: 0.32, layer: 'behind' },
      { role: 'leg_back', poly: [[0.30, 0.68], [0.54, 0.68], [0.54, 1.0], [0.30, 1.0]], carvePoly: [[0.32, 0.72], [0.52, 0.72], [0.52, 1.0], [0.32, 1.0]], pivotX: 0.42, pivotY: 0.70, layer: 'behind' },
      { role: 'leg_front', poly: [[0.54, 0.68], [0.82, 0.68], [0.82, 1.0], [0.54, 1.0]], carvePoly: [[0.56, 0.72], [0.82, 0.72], [0.82, 1.0], [0.56, 1.0]], pivotX: 0.64, pivotY: 0.70, layer: 'behind' },
      { role: 'head', poly: [[0.40, 0.0], [0.68, 0.0], [0.68, 0.27], [0.40, 0.27]], carvePoly: [[0.42, 0.0], [0.66, 0.0], [0.66, 0.24], [0.42, 0.24]], pivotX: 0.52, pivotY: 0.25, layer: 'front' },
      { role: 'arm_back', poly: [[0.28, 0.34], [0.44, 0.34], [0.44, 0.72], [0.28, 0.72]], carvePoly: [[0.28, 0.44], [0.42, 0.44], [0.42, 0.72], [0.28, 0.72]], pivotX: 0.38, pivotY: 0.42, layer: 'front' },
      { role: 'weapon', poly: [[0.66, 0.06], [0.96, 0.06], [0.96, 0.98], [0.66, 0.98]], carvePoly: [[0.70, 0.06], [0.96, 0.06], [0.96, 0.98], [0.70, 0.98]], pivotX: 0.78, pivotY: 0.44, layer: 'front' },
    ],
  },
  crystal_reaper: {
    src: '/assets/aistudio/Screenshot_2026-12-16_124050_ee4dc30f.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 2,
    nativeFacing: -1,
    drawH: 45,
    isFloater: false,
    isHeavy: false,
    depth: '#260842',
    rim: '#e879f9',
    glow: '#a855f7',
    secondaryGlow: '#22d3ee',
    eyeOffsetX: 0.04,
    eyeOffsetY: 0.84,
    weaponOffsetX: 0.40,
    weaponOffsetY: 0.70,
    skillType: 'crystal_scythe',
    parts: [
      { role: 'leg_back', poly: [[0.04, 0.78], [0.30, 0.78], [0.30, 1.0], [0.04, 1.0]], carvePoly: [[0.04, 0.82], [0.28, 0.82], [0.28, 1.0], [0.04, 1.0]], pivotX: 0.18, pivotY: 0.80, layer: 'behind' },
      { role: 'leg_front', poly: [[0.34, 0.78], [0.58, 0.78], [0.58, 1.0], [0.34, 1.0]], carvePoly: [[0.36, 0.82], [0.58, 0.82], [0.58, 1.0], [0.36, 1.0]], pivotX: 0.44, pivotY: 0.80, layer: 'behind' },
      { role: 'head', poly: [[0.18, 0.0], [0.60, 0.0], [0.60, 0.28], [0.18, 0.28]], carvePoly: [[0.20, 0.0], [0.58, 0.0], [0.58, 0.24], [0.20, 0.24]], pivotX: 0.46, pivotY: 0.25, layer: 'front' },
      { role: 'skirt', poly: [[0.12, 0.52], [0.54, 0.52], [0.54, 0.90], [0.12, 0.90]], carvePoly: [[0.14, 0.58], [0.50, 0.58], [0.50, 0.88], [0.14, 0.88]], pivotX: 0.36, pivotY: 0.54, layer: 'front' },
      { role: 'arm_back', poly: [[0.0, 0.22], [0.26, 0.22], [0.26, 0.78], [0.0, 0.78]], carvePoly: [[0.0, 0.30], [0.22, 0.30], [0.22, 0.78], [0.0, 0.78]], pivotX: 0.22, pivotY: 0.28, layer: 'front' },
      { role: 'weapon', poly: [[0.52, 0.04], [1.0, 0.04], [1.0, 0.94], [0.52, 0.94]], carvePoly: [[0.58, 0.04], [1.0, 0.04], [1.0, 0.94], [0.58, 0.94]], pivotX: 0.60, pivotY: 0.38, layer: 'front' },
    ],
  },
  dread_leviathan: {
    src: '/assets/aistudio/Screenshot_2026-12-16_124158_6a80cafe.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 2,
    nativeFacing: -1,
    drawH: 46,
    isFloater: true,
    isHeavy: true,
    depth: '#061c2e',
    rim: '#67e8f9',
    glow: '#06b6d4',
    secondaryGlow: '#a5f3fc',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.36,
    weaponOffsetY: 0.44,
    skillType: 'leviathan_surge',
    parts: [
      { role: 'tail', poly: [[0.0, 0.30], [0.42, 0.30], [0.42, 1.0], [0.0, 1.0]], carvePoly: [[0.0, 0.34], [0.32, 0.34], [0.32, 1.0], [0.0, 1.0]], pivotX: 0.32, pivotY: 0.44, layer: 'behind' },
      { role: 'head', poly: [[0.54, 0.0], [0.90, 0.0], [0.90, 0.38], [0.54, 0.38]], carvePoly: [[0.58, 0.0], [0.90, 0.0], [0.90, 0.34], [0.58, 0.34]], pivotX: 0.62, pivotY: 0.32, layer: 'front' },
      { role: 'tendrils', poly: [[0.52, 0.32], [0.98, 0.32], [0.98, 0.96], [0.52, 0.96]], carvePoly: [[0.56, 0.38], [0.98, 0.38], [0.98, 0.96], [0.56, 0.96]], pivotX: 0.66, pivotY: 0.36, layer: 'front' },
      { role: 'arm_front', poly: [[0.32, 0.40], [0.62, 0.40], [0.62, 0.98], [0.32, 0.98]], carvePoly: [[0.34, 0.46], [0.58, 0.46], [0.58, 0.98], [0.34, 0.98]], pivotX: 0.48, pivotY: 0.46, layer: 'front' },
    ],
  },
  ashen_knight: {
    src: '/assets/aistudio/Screenshot_2026-12-16_123953_4aabcdd4.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 6,
    nativeFacing: -1,
    drawH: 44,
    isFloater: false,
    isHeavy: true,
    depth: '#1c0904',
    rim: '#fb923c',
    glow: '#f97316',
    secondaryGlow: '#fde047',
    eyeOffsetX: 0.10,
    eyeOffsetY: 0.85,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.20,
    skillType: 'ashen_ember_blade',
    parts: [
      { role: 'wing_back', poly: [[0.0, 0.16], [0.52, 0.16], [0.52, 0.88], [0.0, 0.88]], carvePoly: [[0.0, 0.20], [0.40, 0.20], [0.40, 0.88], [0.0, 0.88]], pivotX: 0.46, pivotY: 0.24, layer: 'behind' },
      { role: 'leg_back', poly: [[0.26, 0.66], [0.50, 0.66], [0.50, 1.0], [0.26, 1.0]], carvePoly: [[0.28, 0.70], [0.48, 0.70], [0.48, 1.0], [0.28, 1.0]], pivotX: 0.40, pivotY: 0.68, layer: 'behind' },
      { role: 'leg_front', poly: [[0.50, 0.66], [0.78, 0.66], [0.78, 1.0], [0.50, 1.0]], carvePoly: [[0.52, 0.70], [0.78, 0.70], [0.78, 1.0], [0.52, 1.0]], pivotX: 0.58, pivotY: 0.68, layer: 'behind' },
      { role: 'head', poly: [[0.40, 0.0], [0.66, 0.0], [0.66, 0.24], [0.40, 0.24]], carvePoly: [[0.42, 0.0], [0.64, 0.0], [0.64, 0.21], [0.42, 0.21]], pivotX: 0.54, pivotY: 0.22, layer: 'front' },
      { role: 'arm_back', poly: [[0.34, 0.34], [0.56, 0.34], [0.56, 0.66], [0.34, 0.66]], carvePoly: [[0.36, 0.40], [0.54, 0.40], [0.54, 0.66], [0.36, 0.66]], pivotX: 0.44, pivotY: 0.38, layer: 'front' },
      { role: 'weapon', poly: [[0.50, 0.46], [0.94, 0.46], [0.94, 0.98], [0.50, 0.98]], carvePoly: [[0.54, 0.50], [0.94, 0.50], [0.94, 0.98], [0.54, 0.98]], pivotX: 0.62, pivotY: 0.52, layer: 'front' },
    ],
  },
  doom_herald: {
    src: '/assets/aistudio/Screenshot_2026-12-16_123539_202da8de.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 2,
    nativeFacing: -1,
    drawH: 46,
    isFloater: true,
    isHeavy: false,
    depth: '#26040b',
    rim: '#fb7185',
    glow: '#e11d48',
    secondaryGlow: '#fbbf24',
    eyeOffsetX: 0.14,
    eyeOffsetY: 0.80,
    weaponOffsetX: 0.32,
    weaponOffsetY: 0.68,
    skillType: 'doom_herald_edict',
    parts: [
      { role: 'wing_front', poly: [[0.0, 0.0], [0.54, 0.0], [0.54, 0.74], [0.0, 0.74]], carvePoly: [[0.0, 0.0], [0.42, 0.0], [0.42, 0.72], [0.0, 0.72]], pivotX: 0.48, pivotY: 0.34, layer: 'behind' },
      { role: 'skirt', poly: [[0.18, 0.52], [0.84, 0.52], [0.84, 0.94], [0.18, 0.94]], carvePoly: [[0.20, 0.58], [0.82, 0.58], [0.82, 0.94], [0.20, 0.94]], pivotX: 0.54, pivotY: 0.54, layer: 'behind' },
      { role: 'head', poly: [[0.50, 0.02], [0.76, 0.02], [0.76, 0.28], [0.50, 0.28]], carvePoly: [[0.52, 0.02], [0.74, 0.02], [0.74, 0.24], [0.52, 0.24]], pivotX: 0.62, pivotY: 0.24, layer: 'front' },
      { role: 'arm_back', poly: [[0.32, 0.32], [0.54, 0.32], [0.54, 0.58], [0.32, 0.58]], carvePoly: [[0.32, 0.32], [0.50, 0.32], [0.50, 0.54], [0.32, 0.54]], pivotX: 0.46, pivotY: 0.44, layer: 'front' },
      { role: 'arm_front', poly: [[0.66, 0.20], [0.94, 0.20], [0.94, 0.56], [0.66, 0.56]], carvePoly: [[0.70, 0.20], [0.94, 0.20], [0.94, 0.52], [0.70, 0.52]], pivotX: 0.70, pivotY: 0.44, layer: 'front' },
      { role: 'tendrils', poly: [[0.02, 0.68], [0.98, 0.68], [0.98, 1.0], [0.02, 1.0]], pivotX: 0.52, pivotY: 0.78, layer: 'front', carveFromTorso: false },
    ],
  },
  eclipse_beast: {
    src: '/assets/aistudio/Screenshot_2026-12-16_123607_0dda2116.png',
    stripBg: true,
    bgMode: 'checker',
    topTrimPx: 4,
    nativeFacing: -1,
    drawH: 46,
    isFloater: false,
    isHeavy: true,
    depth: '#16040a',
    rim: '#fb7185',
    glow: '#ef4444',
    secondaryGlow: '#f97316',
    eyeOffsetX: 0.28,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.38,
    weaponOffsetY: 0.44,
    skillType: 'eclipse_cataclysm',
    parts: [
      { role: 'mane', poly: [[0.02, 0.02], [0.62, 0.02], [0.62, 0.54], [0.02, 0.54]], pivotX: 0.48, pivotY: 0.34, layer: 'behind', carveFromTorso: false },
      { role: 'leg_back', poly: [[0.04, 0.64], [0.36, 0.64], [0.36, 1.0], [0.04, 1.0]], carvePoly: [[0.04, 0.70], [0.34, 0.70], [0.34, 1.0], [0.04, 1.0]], pivotX: 0.24, pivotY: 0.66, layer: 'behind' },
      { role: 'leg_front', poly: [[0.46, 0.64], [0.80, 0.64], [0.80, 1.0], [0.46, 1.0]], carvePoly: [[0.48, 0.70], [0.80, 0.70], [0.80, 1.0], [0.48, 1.0]], pivotX: 0.56, pivotY: 0.66, layer: 'behind' },
      { role: 'head', poly: [[0.56, 0.04], [0.86, 0.04], [0.86, 0.34], [0.56, 0.34]], carvePoly: [[0.60, 0.04], [0.86, 0.04], [0.86, 0.30], [0.60, 0.30]], pivotX: 0.64, pivotY: 0.28, layer: 'front' },
      { role: 'arm_back', poly: [[0.0, 0.30], [0.34, 0.30], [0.34, 0.74], [0.0, 0.74]], carvePoly: [[0.0, 0.36], [0.28, 0.36], [0.28, 0.74], [0.0, 0.74]], pivotX: 0.30, pivotY: 0.38, layer: 'front' },
      { role: 'arm_front', poly: [[0.62, 0.38], [0.96, 0.38], [0.96, 0.76], [0.62, 0.76]], carvePoly: [[0.66, 0.42], [0.96, 0.42], [0.96, 0.76], [0.66, 0.76]], pivotX: 0.68, pivotY: 0.44, layer: 'front' },
    ],
  },
};

export function isAssetDemonKind(kind: EnemyKind): kind is AssetDemonKind {
  return kind in ASSET_DEMON_SPECS;
}

export function getAssetDemonSpec(kind: EnemyKind): AssetDemonVisualSpec | null {
  return (ASSET_DEMON_SPECS as Partial<Record<EnemyKind, AssetDemonVisualSpec>>)[kind] ?? null;
}

export const ASSET_BOSS_SPECS: Record<AssetBossKind, AssetDemonVisualSpec> = {
  abyssal_vanguard: {
    src: '/assets/aistudio/image_402d4c3d.png',
    stripBg: true,
    bgMode: 'solid',
    nativeFacing: 1,
    drawH: 88,
    isFloater: false,
    isHeavy: true,
    depth: '#17042e',
    rim: '#c084fc',
    glow: '#a855f7',
    secondaryGlow: '#f43f5e',
    eyeOffsetX: 0.08,
    eyeOffsetY: 0.78,
    weaponOffsetX: 0.34,
    weaponOffsetY: 0.62,
    skillType: 'dread_cleave',
    parts: [
      {
        role: 'skirt',
        poly: [[0.24, 0.63], [0.72, 0.63], [0.74, 0.85], [0.22, 0.85]],
        pivotX: 0.48,
        pivotY: 0.64,
        layer: 'behind',
        carveFromTorso: false,
      },
      {
        role: 'leg_back',
        poly: [[0.08, 0.67], [0.46, 0.67], [0.46, 1.0], [0.08, 1.0]],
        carvePoly: [[0.08, 0.72], [0.44, 0.72], [0.44, 1.0], [0.08, 1.0]],
        pivotX: 0.34,
        pivotY: 0.69,
        layer: 'behind',
      },
      {
        role: 'leg_front',
        poly: [[0.47, 0.67], [0.90, 0.67], [0.90, 1.0], [0.47, 1.0]],
        carvePoly: [[0.49, 0.72], [0.90, 0.72], [0.90, 1.0], [0.49, 1.0]],
        pivotX: 0.58,
        pivotY: 0.69,
        layer: 'behind',
      },
      {
        role: 'head',
        poly: [[0.20, 0.0], [0.72, 0.0], [0.70, 0.29], [0.22, 0.29]],
        carvePoly: [[0.22, 0.0], [0.70, 0.0], [0.68, 0.26], [0.24, 0.26]],
        pivotX: 0.46,
        pivotY: 0.27,
        layer: 'front',
      },
      {
        role: 'arm_back',
        poly: [[0.0, 0.30], [0.31, 0.30], [0.28, 0.82], [0.0, 0.82]],
        carvePoly: [[0.0, 0.34], [0.26, 0.34], [0.25, 0.82], [0.0, 0.82]],
        pivotX: 0.24,
        pivotY: 0.35,
        layer: 'front',
      },
      {
        role: 'arm_front',
        poly: [[0.65, 0.15], [1.0, 0.15], [1.0, 0.59], [0.64, 0.59]],
        carvePoly: [[0.70, 0.16], [1.0, 0.16], [1.0, 0.57], [0.69, 0.57]],
        pivotX: 0.68,
        pivotY: 0.44,
        layer: 'front',
      },
    ],
  },
};

export function isAssetBossKind(kind: BossKind): kind is AssetBossKind {
  return kind in ASSET_BOSS_SPECS;
}

export function getBossAssetSpec(kind: BossKind): AssetDemonVisualSpec | null {
  return (ASSET_BOSS_SPECS as Partial<Record<BossKind, AssetDemonVisualSpec>>)[kind] ?? null;
}

export interface DemonPartSlice {
  role: DemonPartRole;
  pivotX: number;
  pivotY: number;
  /** Normalized center-of-mass vector from pivot in right-facing space */
  comDx: number;
  comDy: number;
  /** Tight normalized bounding box of non-transparent pixels in right-facing space */
  boundsX: number;
  boundsY: number;
  boundsW: number;
  boundsH: number;
  layer: 'behind' | 'front';
  canvasR: HTMLCanvasElement;
  canvasL: HTMLCanvasElement;
}

export interface LoadedDemonAsset {
  right: HTMLCanvasElement;
  left: HTMLCanvasElement;
  torsoR: HTMLCanvasElement;
  torsoL: HTMLCanvasElement;
  torsoDepthR: HTMLCanvasElement;
  torsoDepthL: HTMLCanvasElement;
  parts: DemonPartSlice[];
  depthR: HTMLCanvasElement;
  depthL: HTMLCanvasElement;
  rimR: HTMLCanvasElement;
  rimL: HTMLCanvasElement;
  flashAmberR: HTMLCanvasElement;
  flashAmberL: HTMLCanvasElement;
  flashWhiteR: HTMLCanvasElement;
  flashWhiteL: HTMLCanvasElement;
  aspect: number; // width / height of normalized tight frame
}

const processedCache = new Map<AssetDemonKind, LoadedDemonAsset>();
const loadingStarted = new Set<AssetDemonKind>();
const bossProcessedCache = new Map<AssetBossKind, LoadedDemonAsset>();
const bossLoadingStarted = new Set<AssetBossKind>();

function makeSilhouette(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  if (!g) return c;
  g.drawImage(src, 0, 0);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function makeFlipped(src: HTMLCanvasElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = false;
  g.translate(c.width, 0);
  g.scale(-1, 1);
  g.drawImage(src, 0, 0);
  return c;
}

function tracePolyPath(
  ctx: CanvasRenderingContext2D,
  poly: Array<[number, number]>,
  w: number,
  h: number
): void {
  ctx.beginPath();
  poly.forEach(([nx, ny], idx) => {
    const px = nx * w;
    const py = ny * h;
    if (idx === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
}

function insetPolyTowardCentroid(
  poly: Array<[number, number]>,
  pivotX: number,
  pivotY: number,
  scale = 0.88
): Array<[number, number]> {
  let cx = 0;
  let cy = 0;
  for (const [x, y] of poly) {
    cx += x;
    cy += y;
  }
  cx /= Math.max(1, poly.length);
  cy /= Math.max(1, poly.length);
  // Anchor shrink slightly away from pivot so the joint overlap stays intact
  const anchorX = cx + (cx - pivotX) * 0.25;
  const anchorY = cy + (cy - pivotY) * 0.25;
  return poly.map(([x, y]) => [
    Math.max(0, Math.min(1, anchorX + (x - anchorX) * scale)),
    Math.max(0, Math.min(1, anchorY + (y - anchorY) * scale)),
  ]);
}

/**
 * Slices an articulated body part out of the normalized right-facing sprite
 * and records its center-of-mass direction + tight bounds for smooth kinematics & wave strips.
 */
function slicePartCanvas(
  src: HTMLCanvasElement,
  def: DemonPartDef
): DemonPartSlice {
  const w = src.width;
  const h = src.height;
  const partR = document.createElement('canvas');
  partR.width = w;
  partR.height = h;
  const pCtx = partR.getContext('2d', { willReadFrequently: true });
  let sumX = 0;
  let sumY = 0;
  let count = 0;
  let minPx = w;
  let minPy = h;
  let maxPx = -1;
  let maxPy = -1;

  if (pCtx) {
    pCtx.imageSmoothingEnabled = false;
    pCtx.save();
    tracePolyPath(pCtx, def.poly, w, h);
    pCtx.clip();
    pCtx.drawImage(src, 0, 0);
    pCtx.restore();

    const imgData = pCtx.getImageData(0, 0, w, h).data;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (imgData[(y * w + x) * 4 + 3] > 24) {
          sumX += x;
          sumY += y;
          count++;
          if (x < minPx) minPx = x;
          if (x > maxPx) maxPx = x;
          if (y < minPy) minPy = y;
          if (y > maxPy) maxPy = y;
        }
      }
    }
  }

  const comX = count > 0 ? sumX / (count * w) : def.pivotX;
  const comY = count > 0 ? sumY / (count * h) : def.pivotY;
  const bx = maxPx >= minPx ? minPx / w : Math.max(0, def.pivotX - 0.15);
  const by = maxPy >= minPy ? minPy / h : Math.max(0, def.pivotY - 0.15);
  const bw = maxPx >= minPx ? (maxPx - minPx + 1) / w : 0.3;
  const bh = maxPy >= minPy ? (maxPy - minPy + 1) / h : 0.3;

  return {
    role: def.role,
    pivotX: def.pivotX,
    pivotY: def.pivotY,
    comDx: comX - def.pivotX,
    comDy: comY - def.pivotY,
    boundsX: bx,
    boundsY: by,
    boundsW: bw,
    boundsH: bh,
    layer: def.layer,
    canvasR: partR,
    canvasL: makeFlipped(partR),
  };
}

/**
 * Removes external limb shapes from torso (using inset carve polygons so joints stay seamless),
 * then performs iterative 2D inward neighborhood dilation across carved interior socket areas
 * so rotating limbs never reveal ugly horizontal streaks or empty holes.
 */
function buildTorsoCanvas(
  src: HTMLCanvasElement,
  parts: DemonPartDef[]
): HTMLCanvasElement {
  const w = src.width;
  const h = src.height;
  const torso = document.createElement('canvas');
  torso.width = w;
  torso.height = h;
  const tCtx = torso.getContext('2d', { willReadFrequently: true });
  if (!tCtx) return torso;
  tCtx.imageSmoothingEnabled = false;
  tCtx.drawImage(src, 0, 0);

  const origImg = tCtx.getImageData(0, 0, w, h);
  const origData = origImg.data;

  tCtx.save();
  tCtx.globalCompositeOperation = 'destination-out';
  for (const def of parts) {
    if (def.carveFromTorso === false) continue;
    const carve = def.carvePoly ?? insetPolyTowardCentroid(def.poly, def.pivotX, def.pivotY, 0.88);
    tCtx.save();
    tracePolyPath(tCtx, carve, w, h);
    tCtx.fill();
    tCtx.restore();
  }
  tCtx.restore();

  const cutImg = tCtx.getImageData(0, 0, w, h);
  let cur = new Uint8ClampedArray(cutImg.data);
  let next = new Uint8ClampedArray(cur);
  const passes = Math.max(5, Math.min(10, Math.round(w * 0.065)));

  // Only flood inward up to a tight socket margin near remaining torso pixels
  for (let pass = 0; pass < passes; pass++) {
    const shade = pass === 0 ? 0.94 : 0.96;
    let changed = false;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const idx = (y * w + x) * 4;
        if (cur[idx + 3] > 24 || origData[idx + 3] < 32) continue;

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let wSum = 0;
        let hasOpposeH = false;
        let hasOpposeV = false;
        const leftA = cur[(y * w + (x - 1)) * 4 + 3] > 80;
        const rightA = cur[(y * w + (x + 1)) * 4 + 3] > 80;
        const upA = cur[((y - 1) * w + x) * 4 + 3] > 80;
        const downA = cur[((y + 1) * w + x) * 4 + 3] > 80;
        if (leftA && rightA) hasOpposeH = true;
        if (upA && downA) hasOpposeV = true;

        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const ni = ((y + oy) * w + (x + ox)) * 4;
            if (cur[ni + 3] > 80) {
              const wt = ox === 0 || oy === 0 ? 1.4 : 1.0;
              rSum += cur[ni] * wt;
              gSum += cur[ni + 1] * wt;
              bSum += cur[ni + 2] * wt;
              wSum += wt;
            }
          }
        }
        if (wSum >= 2.2 || hasOpposeH || hasOpposeV) {
          next[idx] = Math.round((rSum / wSum) * shade);
          next[idx + 1] = Math.round((gSum / wSum) * shade);
          next[idx + 2] = Math.round((bSum / wSum) * shade);
          next[idx + 3] = 255;
          changed = true;
        }
      }
    }
    cur.set(next);
    if (!changed) break;
  }

  cutImg.data.set(cur);
  tCtx.putImageData(cutImg, 0, 0);
  return torso;
}

/**
 * Removes solid/checkerboard backgrounds via border tile sampling + flood-fill + interior pocket cleanup + stray pixel pruning,
 * crops tight bounds, normalizes to right-facing (+1), and slices into articulated animated body-part canvases + torso base.
 */
function buildProcessedAsset(
  img: HTMLImageElement,
  spec: AssetDemonVisualSpec
): LoadedDemonAsset | null {
  const natW = img.naturalWidth || img.width;
  const natH = img.naturalHeight || img.height;
  if (natW <= 0 || natH <= 0) return null;

  const raw = document.createElement('canvas');
  raw.width = natW;
  raw.height = natH;
  const rctx = raw.getContext('2d', { willReadFrequently: true });
  if (!rctx) return null;
  rctx.drawImage(img, 0, 0);

  const imgData = rctx.getImageData(0, 0, natW, natH);
  const data = imgData.data;

  if (spec.stripBg) {
    const mode = spec.bgMode ?? 'solid';
    const topTrim = spec.topTrimPx ?? 0;
    const total = natW * natH;
    const vis = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    let detectedTopBar = topTrim;
    if (mode === 'checker') {
      for (let y = 0; y < Math.min(18, natH); y++) {
        let darkCount = 0;
        let samples = 0;
        for (let x = 0; x < natW; x += 4) {
          const o = (y * natW + x) * 4;
          samples++;
          if (data[o] <= 26 && data[o + 1] <= 26 && data[o + 2] <= 40) darkCount++;
        }
        if (samples > 0 && darkCount > samples * 0.78) {
          detectedTopBar = Math.max(detectedTopBar, y + 1);
        } else {
          break;
        }
      }
    }

    // Collect reference corner/border background colors directly from outer edge pixels
    const cornerPts: Array<[number, number]> = [
      [0, Math.min(natH - 1, detectedTopBar)],
      [natW - 1, Math.min(natH - 1, detectedTopBar)],
      [0, natH - 1],
      [natW - 1, natH - 1],
    ];
    const cornerCols = cornerPts.map(([cx, cy]) => {
      const o = (cy * natW + cx) * 4;
      return [data[o], data[o + 1], data[o + 2]] as const;
    });
    const r0 = cornerCols[2][0];
    const g0 = cornerCols[2][1];
    const b0 = cornerCols[2][2];

    // Auto-extract distinct checkerboard swatch tones from outer 4px perimeter
    const checkerSwatches: Array<[number, number, number]> = [];
    if (mode === 'checker') {
      const tryAddSwatch = (px: number, py: number) => {
        const o = (py * natW + px) * 4;
        if (data[o + 3] < 20) return;
        const r = data[o];
        const g = data[o + 1];
        const b = data[o + 2];
        if (r <= 22 && g <= 22 && b <= 34) return;
        const spread = Math.max(r, g, b) - Math.min(r, g, b);
        if (spread > 42 || r > 110 || b > 125) return;
        for (const [sr, sg, sb] of checkerSwatches) {
          if (Math.abs(r - sr) <= 6 && Math.abs(g - sg) <= 6 && Math.abs(b - sb) <= 6) return;
        }
        if (checkerSwatches.length < 6) checkerSwatches.push([r, g, b]);
      };
      for (let x = 0; x < natW; x += 3) {
        for (let dy = 0; dy < 4; dy++) {
          const yt = Math.min(natH - 1, detectedTopBar + dy);
          tryAddSwatch(x, yt);
          tryAddSwatch(x, Math.max(0, natH - 1 - dy));
        }
      }
      for (let y = detectedTopBar; y < natH; y += 3) {
        for (let dx = 0; dx < 4; dx++) {
          tryAddSwatch(Math.min(natW - 1, dx), y);
          tryAddSwatch(Math.max(0, natW - 1 - dx), y);
        }
      }
    }

    const matchesBorderSwatch = (r: number, g: number, b: number, tol: number): boolean => {
      for (const [sr, sg, sb] of checkerSwatches) {
        if (Math.abs(r - sr) <= tol && Math.abs(g - sg) <= tol && Math.abs(b - sb) <= tol) {
          return true;
        }
      }
      return false;
    };

    const isOuterBg = (idxPx: number): boolean => {
      const o = idxPx * 4;
      const a = data[o + 3];
      if (a < 10) return true;
      const r = data[o];
      const g = data[o + 1];
      const b = data[o + 2];
      if (mode === 'checker') {
        if (r <= 24 && g <= 24 && b <= 36) return false;
        if (matchesBorderSwatch(r, g, b, 11)) return true;
        const rgDiff = Math.abs(r - g);
        const brDiff = b - r;
        if (rgDiff <= 12 && brDiff >= 10 && brDiff <= 34 && r >= 26 && r <= 76 && b >= 42 && b <= 102) {
          return true;
        }
        const neutralSpread = Math.max(r, g, b) - Math.min(r, g, b);
        return neutralSpread <= 8 && r >= 34 && r <= 82;
      }
      for (const [cr, cg, cb] of cornerCols) {
        const dr = Math.abs(r - cr);
        const dg = Math.abs(g - cg);
        const db = Math.abs(b - cb);
        if (Math.max(dr, dg, db) <= 17 && dr + dg + db <= 34) return true;
      }
      return false;
    };

    for (let x = 0; x < natW; x++) {
      for (let y = 0; y <= Math.min(detectedTopBar, natH - 1); y++) {
        const p = y * natW + x;
        if (!vis[p] && (y < detectedTopBar || isOuterBg(p))) {
          vis[p] = 1;
          queue[qTail++] = p;
        }
      }
      const pb = (natH - 1) * natW + x;
      if (!vis[pb] && isOuterBg(pb)) {
        vis[pb] = 1;
        queue[qTail++] = pb;
      }
    }
    for (let y = 0; y < natH; y++) {
      for (const x of [0, natW - 1]) {
        const p = y * natW + x;
        if (!vis[p] && isOuterBg(p)) {
          vis[p] = 1;
          queue[qTail++] = p;
        }
      }
    }

    while (qHead < qTail) {
      const p = queue[qHead++];
      const x = p % natW;
      const y = (p - x) / natW;
      if (x > 0) {
        const np = p - 1;
        if (!vis[np] && isOuterBg(np)) {
          vis[np] = 1;
          queue[qTail++] = np;
        }
      }
      if (x < natW - 1) {
        const np = p + 1;
        if (!vis[np] && isOuterBg(np)) {
          vis[np] = 1;
          queue[qTail++] = np;
        }
      }
      if (y > 0) {
        const np = p - natW;
        if (!vis[np] && isOuterBg(np)) {
          vis[np] = 1;
          queue[qTail++] = np;
        }
      }
      if (y < natH - 1) {
        const np = p + natW;
        if (!vis[np] && isOuterBg(np)) {
          vis[np] = 1;
          queue[qTail++] = np;
        }
      }
    }

    // Clear enclosed interior checkerboard pockets (small arm/leg/wing/horn gaps >= 4px) safely
    if (mode === 'checker') {
      const visHole = new Uint8Array(total);
      for (let p = 0; p < total; p++) {
        if (!vis[p] && !visHole[p] && isOuterBg(p)) {
          const comp: number[] = [p];
          visHole[p] = 1;
          let swatchHits = 0;
          for (let i = 0; i < comp.length; i++) {
            const cp = comp[i];
            const co = cp * 4;
            if (matchesBorderSwatch(data[co], data[co + 1], data[co + 2], 9)) swatchHits++;
            const cx = cp % natW;
            const cy = (cp - cx) / natW;
            if (cx > 0) {
              const np = cp - 1;
              if (!vis[np] && !visHole[np] && isOuterBg(np)) {
                visHole[np] = 1;
                comp.push(np);
              }
            }
            if (cx < natW - 1) {
              const np = cp + 1;
              if (!vis[np] && !visHole[np] && isOuterBg(np)) {
                visHole[np] = 1;
                comp.push(np);
              }
            }
            if (cy > 0) {
              const np = cp - natW;
              if (!vis[np] && !visHole[np] && isOuterBg(np)) {
                visHole[np] = 1;
                comp.push(np);
              }
            }
            if (cy < natH - 1) {
              const np = cp + natW;
              if (!vis[np] && !visHole[np] && isOuterBg(np)) {
                visHole[np] = 1;
                comp.push(np);
              }
            }
          }
          if ((comp.length >= 4 && swatchHits >= 2) || comp.length >= 16) {
            for (const cp of comp) vis[cp] = 1;
          }
        }
      }
    }

    for (let p = 0; p < total; p++) {
      const o = p * 4;
      if (vis[p]) {
        data[o + 3] = 0;
        continue;
      }
      if (mode === 'solid') {
        const dr = Math.abs(data[o] - r0);
        const dg = Math.abs(data[o + 1] - g0);
        const db = Math.abs(data[o + 2] - b0);
        if (Math.max(dr, dg, db) <= 7 && dr + dg + db <= 15) {
          data[o + 3] = 0;
        }
      }
    }

    // Soft 1px fringe + isolated stray floating dust speck cleanup
    const strayClean = new Uint8Array(total);
    for (let y = 1; y < natH - 1; y++) {
      for (let x = 1; x < natW - 1; x++) {
        const p = y * natW + x;
        const o = p * 4;
        if (data[o + 3] < 20) continue;
        let opaqueNeighbors = 0;
        let touchesBg = false;
        for (let oy = -1; oy <= 1; oy++) {
          for (let ox = -1; ox <= 1; ox++) {
            if (ox === 0 && oy === 0) continue;
            const na = data[((y + oy) * natW + (x + ox)) * 4 + 3];
            if (na > 20) opaqueNeighbors++;
            else touchesBg = true;
          }
        }
        if (opaqueNeighbors <= 1) {
          strayClean[p] = 1;
        } else if (touchesBg && mode === 'checker' && matchesBorderSwatch(data[o], data[o + 1], data[o + 2], 14)) {
          strayClean[p] = 1;
        } else if (touchesBg && mode === 'solid') {
          const dr = Math.abs(data[o] - r0);
          const dg = Math.abs(data[o + 1] - g0);
          const db = Math.abs(data[o + 2] - b0);
          if (Math.max(dr, dg, db) <= 20 && dr + dg + db <= 42) {
            data[o + 3] = Math.min(data[o + 3], 95);
          }
        }
      }
    }
    for (let p = 0; p < total; p++) {
      if (strayClean[p]) data[p * 4 + 3] = 0;
    }

    rctx.putImageData(imgData, 0, 0);
  }

  // Tight bounding box of visible sprite pixels
  let minX = natW;
  let minY = natH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < natH; y++) {
    for (let x = 0; x < natW; x++) {
      const a = data[(y * natW + x) * 4 + 3];
      if (a > 12) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) {
    minX = 0;
    minY = 0;
    maxX = natW - 1;
    maxY = natH - 1;
  }

  const cropW = maxX - minX + 1;
  const cropH = maxY - minY + 1;
  const maxDim = 192;
  const scaleFactor = cropH > maxDim ? maxDim / cropH : 1;
  const normW = Math.max(16, Math.round(cropW * scaleFactor));
  const normH = Math.max(16, Math.round(cropH * scaleFactor));

  const right = document.createElement('canvas');
  right.width = normW;
  right.height = normH;
  const rightCtx = right.getContext('2d');
  if (!rightCtx) return null;
  rightCtx.imageSmoothingEnabled = false;
  if (spec.nativeFacing === -1) {
    rightCtx.translate(normW, 0);
    rightCtx.scale(-1, 1);
  }
  rightCtx.drawImage(raw, minX, minY, cropW, cropH, 0, 0, normW, normH);

  const left = makeFlipped(right);
  const parts = spec.parts.map((def) => slicePartCanvas(right, def));
  const torsoR = buildTorsoCanvas(right, spec.parts);
  const torsoL = makeFlipped(torsoR);
  const torsoDepthR = makeSilhouette(torsoR, spec.depth);
  const torsoDepthL = makeFlipped(torsoDepthR);

  const depthR = makeSilhouette(right, spec.depth);
  const depthL = makeFlipped(depthR);
  const rimR = makeSilhouette(right, spec.rim);
  const rimL = makeFlipped(rimR);
  const flashAmberR = makeSilhouette(right, '#fb923c');
  const flashAmberL = makeFlipped(flashAmberR);
  const flashWhiteR = makeSilhouette(right, '#ffffff');
  const flashWhiteL = makeFlipped(flashWhiteR);

  return {
    right,
    left,
    torsoR,
    torsoL,
    torsoDepthR,
    torsoDepthL,
    parts,
    depthR,
    depthL,
    rimR,
    rimL,
    flashAmberR,
    flashAmberL,
    flashWhiteR,
    flashWhiteL,
    aspect: cropW / Math.max(1, cropH),
  };
}

function ensureAssetLoaded(kind: AssetDemonKind): void {
  if (processedCache.has(kind) || loadingStarted.has(kind)) return;
  if (typeof Image === 'undefined') return;
  loadingStarted.add(kind);
  const spec = ASSET_DEMON_SPECS[kind];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const built = buildProcessedAsset(img, spec);
    if (built) processedCache.set(kind, built);
  };
  img.src = spec.src;
}

function ensureBossAssetLoaded(kind: AssetBossKind): void {
  if (bossProcessedCache.has(kind) || bossLoadingStarted.has(kind)) return;
  if (typeof Image === 'undefined') return;
  bossLoadingStarted.add(kind);
  const spec = ASSET_BOSS_SPECS[kind];
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    const built = buildProcessedAsset(img, spec);
    if (built) bossProcessedCache.set(kind, built);
  };
  img.src = spec.src;
}

export function preloadAllDemonAssets(): void {
  (Object.keys(ASSET_DEMON_SPECS) as AssetDemonKind[]).forEach(ensureAssetLoaded);
  (Object.keys(ASSET_BOSS_SPECS) as AssetBossKind[]).forEach(ensureBossAssetLoaded);
}

export function getLoadedDemonAsset(kind: AssetDemonKind): LoadedDemonAsset | null {
  ensureAssetLoaded(kind);
  return processedCache.get(kind) ?? null;
}

export function getLoadedBossAsset(kind: BossKind): LoadedDemonAsset | null {
  if (!isAssetBossKind(kind)) return null;
  ensureBossAssetLoaded(kind);
  return bossProcessedCache.get(kind) ?? null;
}

if (typeof window !== 'undefined') {
  preloadAllDemonAssets();
}
