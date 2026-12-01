import type { SwordDef } from './swords';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Tri3D {
  v: [Vec3, Vec3, Vec3];
  color: [number, number, number];
  emissive: number;
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [220, 230, 255];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const k = t < 0 ? 0 : t > 1 ? 1 : t;
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

function addPrismSegment(
  tris: Tri3D[],
  y0: number,
  w0: number,
  z0: number,
  xOff0: number,
  y1: number,
  w1: number,
  z1: number,
  xOff1: number,
  cLight: [number, number, number],
  cDark: [number, number, number],
  cSpine: [number, number, number],
  emissive: number,
  ridgeWidthRatio = 0.28
) {
  const L0: Vec3 = { x: xOff0 - w0, y: y0, z: 0 };
  const R0: Vec3 = { x: xOff0 + w0, y: y0, z: 0 };
  const F0: Vec3 = { x: xOff0, y: y0, z: z0 };
  const B0: Vec3 = { x: xOff0, y: y0, z: -z0 };

  const L1: Vec3 = { x: xOff1 - w1, y: y1, z: 0 };
  const R1: Vec3 = { x: xOff1 + w1, y: y1, z: 0 };
  const F1: Vec3 = { x: xOff1, y: y1, z: z1 };
  const B1: Vec3 = { x: xOff1, y: y1, z: -z1 };

  tris.push({ v: [L0, F0, F1], color: cLight, emissive });
  tris.push({ v: [L0, F1, L1], color: cLight, emissive });

  const midCol = mixRgb(cLight, cDark, 0.44);
  tris.push({ v: [F0, R0, R1], color: midCol, emissive: emissive * 0.85 });
  tris.push({ v: [F0, R1, F1], color: midCol, emissive: emissive * 0.85 });

  tris.push({ v: [B0, L0, L1], color: cDark, emissive: emissive * 0.65 });
  tris.push({ v: [B0, L1, B1], color: cDark, emissive: emissive * 0.65 });

  const shadeCol = mixRgb(cDark, [15, 23, 42], 0.32);
  tris.push({ v: [R0, B0, B1], color: shadeCol, emissive: emissive * 0.52 });
  tris.push({ v: [R0, B1, R1], color: shadeCol, emissive: emissive * 0.52 });

  if (ridgeWidthRatio > 0) {
    const fw0 = w0 * ridgeWidthRatio;
    const fw1 = w1 * ridgeWidthRatio;
    const SL0: Vec3 = { x: xOff0 - fw0, y: y0, z: z0 * 1.1 };
    const SR0: Vec3 = { x: xOff0 + fw0, y: y0, z: z0 * 1.1 };
    const SL1: Vec3 = { x: xOff1 - fw1, y: y1, z: z1 * 1.1 };
    const SR1: Vec3 = { x: xOff1 + fw1, y: y1, z: z1 * 1.1 };
    tris.push({ v: [SL0, SR0, SR1], color: cSpine, emissive: Math.min(0.95, emissive + 0.44) });
    tris.push({ v: [SL0, SR1, SL1], color: cSpine, emissive: Math.min(0.95, emissive + 0.44) });
  }
}

function addBox3D(
  tris: Tri3D[],
  cx: number,
  cy: number,
  cz: number,
  hx: number,
  hy: number,
  hz: number,
  color: [number, number, number],
  emissive: number,
  darkCore = false
) {
  const pts: Vec3[] = [
    { x: cx - hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy - hy, z: cz + hz },
    { x: cx + hx, y: cy + hy, z: cz + hz },
    { x: cx - hx, y: cy + hy, z: cz + hz },
    { x: cx - hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy - hy, z: cz - hz },
    { x: cx + hx, y: cy + hy, z: cz - hz },
    { x: cx - hx, y: cy + hy, z: cz - hz },
  ];
  const dark = mixRgb(color, [8, 4, 14], 0.56);
  const side = mixRgb(color, [10, 8, 22], 0.28);
  const top = mixRgb(color, darkCore ? [130, 38, 68] : [255, 255, 255], darkCore ? 0.22 : 0.25);
  const faces: [number, number, number, number, [number, number, number]][] = [
    [0, 1, 2, 3, color],
    [5, 4, 7, 6, dark],
    [4, 0, 3, 7, side],
    [1, 5, 6, 2, side],
    [4, 5, 1, 0, top],
    [3, 2, 6, 7, dark],
  ];
  for (const [a, b, c, d, col] of faces) {
    tris.push({ v: [pts[a], pts[b], pts[c]], color: col, emissive });
    tris.push({ v: [pts[a], pts[c], pts[d]], color: col, emissive });
  }
}

function addOctahedronGem3D(
  tris: Tri3D[],
  cx: number,
  cy: number,
  cz: number,
  rx: number,
  ry: number,
  rz: number,
  color: [number, number, number],
  emissive = 0.65,
  darkCore = false
) {
  const top: Vec3 = { x: cx, y: cy - ry, z: cz };
  const bot: Vec3 = { x: cx, y: cy + ry, z: cz };
  const l: Vec3 = { x: cx - rx, y: cy, z: cz };
  const r: Vec3 = { x: cx + rx, y: cy, z: cz };
  const f: Vec3 = { x: cx, y: cy, z: cz + rz };
  const b: Vec3 = { x: cx, y: cy, z: cz - rz };
  const bright = mixRgb(color, darkCore ? [225, 29, 72] : [255, 255, 255], darkCore ? 0.34 : 0.46);
  const shade = mixRgb(color, [12, 8, 24], 0.42);

  tris.push({ v: [top, l, f], color: bright, emissive: emissive + 0.08 });
  tris.push({ v: [top, f, r], color, emissive });
  tris.push({ v: [top, r, b], color: shade, emissive: emissive * 0.8 });
  tris.push({ v: [top, b, l], color, emissive: emissive * 0.88 });
  tris.push({ v: [l, bot, f], color, emissive });
  tris.push({ v: [f, bot, r], color: shade, emissive: emissive * 0.84 });
  tris.push({ v: [r, bot, b], color: shade, emissive: emissive * 0.72 });
  tris.push({ v: [b, bot, l], color, emissive: emissive * 0.86 });
}

function addWingFin3D(
  tris: Tri3D[],
  sign: 1 | -1,
  baseY: number,
  spanX: number,
  liftY: number,
  thickness: number,
  col1: [number, number, number],
  col2: [number, number, number],
  emissive: number,
  rootOffsetX = 0.08
) {
  const rootT: Vec3 = { x: sign * rootOffsetX, y: baseY - 0.055, z: 0 };
  const rootB: Vec3 = { x: sign * rootOffsetX, y: baseY + 0.068, z: 0 };
  const rootF: Vec3 = { x: sign * (rootOffsetX + 0.02), y: baseY, z: thickness };
  const rootK: Vec3 = { x: sign * (rootOffsetX + 0.02), y: baseY, z: -thickness };
  const tipOuter: Vec3 = { x: sign * spanX, y: baseY - liftY, z: 0 };
  const tipMid: Vec3 = { x: sign * (spanX * 0.66), y: baseY + 0.055, z: 0 };

  tris.push({ v: [rootT, rootF, tipOuter], color: col1, emissive });
  tris.push({ v: [rootF, rootB, tipOuter], color: col2, emissive: emissive * 0.85 });
  tris.push({ v: [rootT, tipOuter, rootK], color: mixRgb(col1, [15, 23, 42], 0.34), emissive: emissive * 0.72 });
  tris.push({ v: [rootK, tipOuter, rootB], color: mixRgb(col2, [15, 23, 42], 0.38), emissive: emissive * 0.72 });
  tris.push({ v: [rootF, tipMid, tipOuter], color: col2, emissive });
  tris.push({ v: [rootK, tipOuter, tipMid], color: mixRgb(col2, [15, 23, 42], 0.34), emissive: emissive * 0.72 });
}

function addRingTorus3D(
  tris: Tri3D[],
  cx: number,
  cy: number,
  cz: number,
  rMajor: number,
  rMinor: number,
  tiltX: number,
  col1: [number, number, number],
  col2: [number, number, number],
  emissive: number,
  segs = 12
) {
  const cosT = Math.cos(tiltX);
  const sinT = Math.sin(tiltX);
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const c0 = Math.cos(a0);
    const s0 = Math.sin(a0);
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);

    const pt = (c: number, s: number, rOff: number, zOff: number): Vec3 => {
      const lx = c * (rMajor + rOff);
      const ly = s * (rMajor + rOff);
      return {
        x: cx + lx,
        y: cy + ly * cosT - zOff * sinT,
        z: cz + ly * sinT + zOff * cosT,
      };
    };

    const o0 = pt(c0, s0, rMinor, 0);
    const o1 = pt(c1, s1, rMinor, 0);
    const i0 = pt(c0, s0, -rMinor, 0);
    const i1 = pt(c1, s1, -rMinor, 0);
    const f0 = pt(c0, s0, 0, rMinor);
    const f1 = pt(c1, s1, 0, rMinor);
    const col = i % 2 === 0 ? col1 : col2;
    tris.push({ v: [o0, f0, f1], color: col, emissive });
    tris.push({ v: [o0, f1, o1], color: col, emissive });
    tris.push({ v: [f0, i0, i1], color: mixRgb(col, col2, 0.4), emissive: emissive * 0.9 });
    tris.push({ v: [f0, i1, f1], color: mixRgb(col, col2, 0.4), emissive: emissive * 0.9 });
  }
}

function addCurvedSweptBlade(
  tris: Tri3D[],
  pts: { x: number; y: number; w: number; z: number }[],
  c1: [number, number, number],
  c2: [number, number, number],
  glow: [number, number, number],
  emissive: number,
  darkCore = false
) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i];
    const b = pts[i + 1];
    const t = i / (pts.length - 1);
    const lCol = darkCore
      ? mixRgb(c1, glow, 0.16 + t * 0.24)
      : mixRgb([255, 255, 255], c1, 0.3 + t * 0.48);
    const dCol = darkCore
      ? mixRgb(c2, [8, 4, 14], 0.35)
      : mixRgb(c2, glow, 0.25);
    addPrismSegment(tris, a.y, a.w, a.z, a.x, b.y, b.w, b.z, b.x, lCol, dCol, glow, emissive);
  }
}

function addFeatheredWing3D(
  tris: Tri3D[],
  sign: 1 | -1,
  baseY: number,
  spanX: number,
  liftY: number,
  feathers: number,
  colOuter: [number, number, number],
  colInner: [number, number, number],
  emissive: number,
  rootX = 0.09
) {
  for (let f = 0; f < feathers; f++) {
    const ratio = f / Math.max(1, feathers - 1);
    const fY = baseY - ratio * 0.12 + f * 0.055;
    const fSpan = spanX * (1 - ratio * 0.34);
    const fLift = liftY * (1 - ratio * 0.42);
    const thickness = 0.038 - ratio * 0.008;
    addWingFin3D(
      tris,
      sign,
      fY,
      fSpan,
      fLift,
      thickness,
      f % 2 === 0 ? colOuter : colInner,
      colInner,
      emissive,
      rootX + ratio * 0.03
    );
  }
}

function addChainWrap3D(
  tris: Tri3D[],
  cx: number,
  cy: number,
  radius: number,
  tiltX: number,
  linkCol: [number, number, number],
  accentCol: [number, number, number],
  emissive: number
) {
  // Tightly wrapped angular forged chain collar links directly gripping the blade (ZERO detached fins/rings!)
  const tiltDir = tiltX >= 0 ? 1 : -1;
  const tightSpan = Math.min(0.14, radius * 0.45);
  for (let i = -2; i <= 2; i++) {
    const frac = i * 0.44;
    const lx = cx + frac * tightSpan;
    const ly = cy + frac * tightSpan * 0.45 * tiltDir;
    const lz = (i % 2 === 0 ? 1 : -1) * 0.046;
    addBox3D(tris, lx, ly, lz, 0.056, 0.036, 0.04, i % 2 === 0 ? linkCol : accentCol, emissive, true);
    if (i < 2) {
      const nextFrac = (i + 1) * 0.44;
      const nx = cx + nextFrac * tightSpan;
      const ny = cy + nextFrac * tightSpan * 0.45 * tiltDir;
      addBox3D(tris, (lx + nx) * 0.5, (ly + ny) * 0.5, 0, 0.042, 0.024, 0.032, accentCol, emissive * 0.85, true);
    }
  }
}

function addHelixCoil3D(
  tris: Tri3D[],
  yStart: number,
  yEnd: number,
  radius: number,
  turns: number,
  thickness: number,
  col1: [number, number, number],
  col2: [number, number, number],
  emissive: number
) {
  const segs = 22;
  for (let strand = 0; strand < 2; strand++) {
    const phase = strand * Math.PI;
    const baseCol = strand === 0 ? col1 : col2;
    const shadeCol = mixRgb(baseCol, [15, 23, 42], 0.36);
    for (let i = 0; i < segs; i++) {
      const t0 = i / segs;
      const t1 = (i + 1) / segs;
      const y0 = yStart + (yEnd - yStart) * t0;
      const y1 = yStart + (yEnd - yStart) * t1;
      const a0 = phase + t0 * turns * Math.PI * 2;
      const a1 = phase + t1 * turns * Math.PI * 2;
      const r0 = radius * (0.45 + 0.55 * Math.sin(t0 * Math.PI));
      const r1 = radius * (0.45 + 0.55 * Math.sin(t1 * Math.PI));
      const p0: Vec3 = { x: Math.cos(a0) * r0, y: y0, z: Math.sin(a0) * r0 };
      const p1: Vec3 = { x: Math.cos(a1) * r1, y: y1, z: Math.sin(a1) * r1 };
      const p0Out: Vec3 = { x: p0.x + Math.cos(a0) * thickness, y: y0 - thickness * 0.5, z: p0.z + Math.sin(a0) * thickness };
      const p1Out: Vec3 = { x: p1.x + Math.cos(a1) * thickness, y: y1 - thickness * 0.5, z: p1.z + Math.sin(a1) * thickness };
      const p0Side: Vec3 = { x: p0.x, y: y0 + thickness * 0.7, z: p0.z };
      const p1Side: Vec3 = { x: p1.x, y: y1 + thickness * 0.7, z: p1.z };
      tris.push({ v: [p0, p0Out, p1Out], color: baseCol, emissive });
      tris.push({ v: [p0, p1Out, p1], color: baseCol, emissive });
      tris.push({ v: [p0, p1, p1Side], color: shadeCol, emissive: emissive * 0.8 });
      tris.push({ v: [p0, p1Side, p0Side], color: shadeCol, emissive: emissive * 0.8 });
    }
  }
}

function addDemonHorn3D(
  tris: Tri3D[],
  sign: 1 | -1,
  baseX: number,
  baseY: number,
  spanX: number,
  riseY: number,
  thickness: number,
  colBase: [number, number, number],
  colTip: [number, number, number],
  emissive: number,
  segs = 4
) {
  const pts: { x: number; y: number; w: number; z: number }[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const tipT = 1 - t;
    // Curve outward then hook sharply upward/inward like a real devil horn
    const x = sign * (baseX + spanX * Math.sin(t * Math.PI * 0.68));
    const y = baseY - riseY * Math.pow(t, 1.35);
    const w = Math.max(0.005, thickness * Math.pow(tipT, 1.15));
    const z = Math.max(0.008, thickness * 0.9 * Math.pow(tipT, 1.1));
    pts.push({ x, y, w, z });
  }
  addCurvedSweptBlade(tris, pts, colBase, colTip, colTip, emissive, true);
}

function addDemonBatWing3D(
  tris: Tri3D[],
  sign: 1 | -1,
  baseY: number,
  spanX: number,
  liftY: number,
  ribCol: [number, number, number],
  webCol: [number, number, number],
  emissive: number,
  rootOffsetX = 0.07
) {
  const root: Vec3 = { x: sign * rootOffsetX, y: baseY, z: 0 };
  const rootTop: Vec3 = { x: sign * rootOffsetX, y: baseY - 0.045, z: 0.028 };
  const rootBot: Vec3 = { x: sign * rootOffsetX, y: baseY + 0.055, z: -0.025 };
  const tip1: Vec3 = { x: sign * spanX, y: baseY - liftY, z: 0 };
  const tip2: Vec3 = { x: sign * (spanX * 0.84), y: baseY - liftY * 0.28, z: 0.02 };
  const tip3: Vec3 = { x: sign * (spanX * 0.54), y: baseY + 0.09, z: -0.01 };
  const darkWeb = mixRgb(webCol, [6, 2, 12], 0.48);

  // Upper serrated bone spar
  tris.push({ v: [rootTop, tip1, tip2], color: ribCol, emissive: Math.min(0.95, emissive + 0.14) });
  tris.push({ v: [rootBot, tip2, tip1], color: darkWeb, emissive: emissive * 0.72 });
  // Lower scalloped bat membrane panel
  tris.push({ v: [root, tip2, tip3], color: webCol, emissive: emissive * 0.9 });
  tris.push({ v: [rootBot, tip3, tip2], color: darkWeb, emissive: emissive * 0.68 });
}

type GuardKind =
  | 'bar'
  | 'disc'
  | 'slab'
  | 'knuckle'
  | 'v_horn'
  | 'd_ring'
  | 'crescent'
  | 'tsuba'
  | 'winged'
  | 'trident'
  | 'gear'
  | 'crown'
  | 'dragon'
  | 'halo_orbit'
  | 'spiked_star'
  | 'demon_horned_skull'
  | 'demon_bat_wings';

type PommelKind =
  | 'gem'
  | 'sphere'
  | 'hammer'
  | 'ring'
  | 'crescent'
  | 'spike'
  | 'crown'
  | 'star'
  | 'demon_talons';

interface SwordRecipe {
  archetype:
    | 'arming'
    | 'gladius'
    | 'broadsword_cleaver'
    | 'stiletto'
    | 'claymore'
    | 'saber'
    | 'khopesh'
    | 'katana'
    | 'partisan'
    | 'sawback_cutlass'
    | 'leaf_double'
    | 'fang_serpent'
    | 'scythe_hook'
    | 'floral_estoc'
    | 'bramble_chopper'
    | 'nodachi_thorn'
    | 'helix_whip'
    | 'twin_fork'
    | 'klewang'
    | 'scimitar'
    | 'stalactite'
    | 'joust_lance'
    | 'lightning_bolt'
    | 'window_crest'
    | 'storm_cutlass'
    | 'shark_reaver'
    | 'stepped_claymore'
    | 'axe_halberd'
    | 'prism_wings'
    | 'trident'
    | 'floating_monolith'
    | 'grim_scythe'
    | 'moon_crescent'
    | 'obelisk_cubes'
    | 'jagged_ripper'
    | 'cathedral_spire'
    | 'flamberge_serpent'
    | 'clockwork_rapier'
    | 'boulder_colossus'
    | 'ghost_nodachi'
    | 'sun_anvil'
    | 'halo_aperture'
    | 'crown_broad'
    | 'valkyrie_feathered'
    | 'sacred_aegis'
    | 'phoenix_beak'
    | 'zweihander'
    | 'chakram_sickle'
    | 'ringed_estoc'
    | 'double_glaive'
    | 'inferno_maw'
    | 'bloodmoon_scythe'
    | 'dragon_jaws'
    | 'emperor_petals'
    | 'apocalypse_trident'
    | 'volcanic_slab'
    | 'abyss_helix'
    | 'eternal_infinity_lance'
    | 'astral_split_stars'
    | 'omnipotent_pillar'
    | 'archon_sixwing'
    | 'genesis_supernova_core'
    | 'seraphim_trident_choir'
    | 'absolution_zenith'
    | 'divine_solaris_crown'
    | 'divine_ivory_wings'
    | 'divine_sapphire_lance'
    | 'divine_dawn_aureole'
    | 'divine_pearl_prism'
    | 'divine_auric_twinwing'
    | 'divine_empyrean_throne'
    | 'demon_amethyst_horn'
    | 'demon_obsidian_fang'
    | 'demon_scarlet_reaver'
    | 'demon_nightshade_chain'
    | 'demon_helllord_sovereign';
  guard: GuardKind;
  pommel: PommelKind;
}

const SWORD_RECIPES: Record<string, SwordRecipe> = {
  // COMMON (10 distinct physical silhouettes)
  iron_sword: { archetype: 'arming', guard: 'bar', pommel: 'gem' },
  bronze_gladius: { archetype: 'gladius', guard: 'disc', pommel: 'sphere' },
  slate_broadsword: { archetype: 'broadsword_cleaver', guard: 'slab', pommel: 'hammer' },
  ranger_shortsword: { archetype: 'stiletto', guard: 'knuckle', pommel: 'spike' },
  steel_claymore: { archetype: 'claymore', guard: 'v_horn', pommel: 'ring' },
  militia_saber: { archetype: 'saber', guard: 'd_ring', pommel: 'ring' },
  copper_falchion: { archetype: 'khopesh', guard: 'crescent', pommel: 'crescent' },
  ironwood_katana: { archetype: 'katana', guard: 'tsuba', pommel: 'hammer' },
  guard_halberd_blade: { archetype: 'partisan', guard: 'trident', pommel: 'spike' },
  flintlock_sabre: { archetype: 'sawback_cutlass', guard: 'd_ring', pommel: 'sphere' },

  // UNCOMMON (10 distinct sylvan silhouettes)
  forest_blade: { archetype: 'leaf_double', guard: 'bar', pommel: 'gem' },
  moss_fang: { archetype: 'fang_serpent', guard: 'dragon', pommel: 'spike' },
  jade_scytheblade: { archetype: 'scythe_hook', guard: 'crescent', pommel: 'crescent' },
  verdant_rapier: { archetype: 'floral_estoc', guard: 'knuckle', pommel: 'star' },
  thorn_cleaver: { archetype: 'bramble_chopper', guard: 'spiked_star', pommel: 'hammer' },
  briar_katana: { archetype: 'nodachi_thorn', guard: 'tsuba', pommel: 'ring' },
  vinewhip_estoc: { archetype: 'helix_whip', guard: 'disc', pommel: 'gem' },
  emerald_twinblade: { archetype: 'twin_fork', guard: 'v_horn', pommel: 'star' },
  mire_klewang: { archetype: 'klewang', guard: 'slab', pommel: 'crescent' },
  windstalker_scimitar: { archetype: 'scimitar', guard: 'winged', pommel: 'ring' },

  // RARE (10 distinct frost/storm silhouettes)
  frost_fang: { archetype: 'stalactite', guard: 'spiked_star', pommel: 'spike' },
  glacier_lance: { archetype: 'joust_lance', guard: 'disc', pommel: 'gem' },
  cobalt_tempest: { archetype: 'lightning_bolt', guard: 'halo_orbit', pommel: 'star' },
  sapphire_crest: { archetype: 'window_crest', guard: 'crown', pommel: 'gem' },
  storm_cutlass: { archetype: 'storm_cutlass', guard: 'd_ring', pommel: 'ring' },
  tidal_reaver: { archetype: 'shark_reaver', guard: 'trident', pommel: 'crescent' },
  blizzard_claymore: { archetype: 'stepped_claymore', guard: 'v_horn', pommel: 'hammer' },
  thunder_halberd: { archetype: 'axe_halberd', guard: 'slab', pommel: 'spike' },
  auroral_sabre: { archetype: 'prism_wings', guard: 'winged', pommel: 'star' },
  maelstrom_trident: { archetype: 'trident', guard: 'trident', pommel: 'crown' },

  // EPIC (10 distinct void/arcane silhouettes)
  void_blade: { archetype: 'floating_monolith', guard: 'halo_orbit', pommel: 'gem' },
  amethyst_reaper: { archetype: 'grim_scythe', guard: 'crescent', pommel: 'spike' },
  shadow_eclipse: { archetype: 'moon_crescent', guard: 'crescent', pommel: 'ring' },
  arcane_monolith: { archetype: 'obelisk_cubes', guard: 'slab', pommel: 'hammer' },
  nightmare_edge: { archetype: 'jagged_ripper', guard: 'dragon', pommel: 'spike' },
  dusk_sovereign: { archetype: 'cathedral_spire', guard: 'winged', pommel: 'crown' },
  nether_flamberge: { archetype: 'flamberge_serpent', guard: 'spiked_star', pommel: 'star' },
  chronos_rapier: { archetype: 'clockwork_rapier', guard: 'gear', pommel: 'ring' },
  obsidian_greatsword: { archetype: 'boulder_colossus', guard: 'v_horn', pommel: 'hammer' },
  spectral_nodachi: { archetype: 'ghost_nodachi', guard: 'tsuba', pommel: 'crescent' },

  // LEGENDARY (10 distinct solar silhouettes)
  sunforge_blade: { archetype: 'sun_anvil', guard: 'slab', pommel: 'hammer' },
  radiant_aureole: { archetype: 'halo_aperture', guard: 'halo_orbit', pommel: 'star' },
  dawnbreaker_rex: { archetype: 'crown_broad', guard: 'crown', pommel: 'crown' },
  solar_valkyrie: { archetype: 'valkyrie_feathered', guard: 'winged', pommel: 'star' },
  golden_seraph: { archetype: 'sacred_aegis', guard: 'v_horn', pommel: 'gem' },
  imperial_phoenix: { archetype: 'phoenix_beak', guard: 'winged', pommel: 'crescent' },
  solaris_zweihander: { archetype: 'zweihander', guard: 'spiked_star', pommel: 'sphere' },
  helios_scytheblade: { archetype: 'chakram_sickle', guard: 'crescent', pommel: 'ring' },
  seraphic_estoc: { archetype: 'ringed_estoc', guard: 'gear', pommel: 'spike' },
  supernova_glaive: { archetype: 'double_glaive', guard: 'halo_orbit', pommel: 'star' },

  // MYTHIC (7 distinct inferno/crimson silhouettes)
  inferno_edge: { archetype: 'inferno_maw', guard: 'dragon', pommel: 'spike' },
  bloodmoon_calamity: { archetype: 'bloodmoon_scythe', guard: 'crescent', pommel: 'crescent' },
  crimson_leviathan: { archetype: 'dragon_jaws', guard: 'spiked_star', pommel: 'crown' },
  hellfire_emperor: { archetype: 'emperor_petals', guard: 'crown', pommel: 'star' },
  scarlet_apocalypse: { archetype: 'apocalypse_trident', guard: 'trident', pommel: 'spike' },
  ashen_behemoth: { archetype: 'volcanic_slab', guard: 'slab', pommel: 'hammer' },
  abyss_calamity: { archetype: 'abyss_helix', guard: 'halo_orbit', pommel: 'gem' },

  // IMMORTAL (7 distinct celestial silhouettes)
  eternal_light: { archetype: 'eternal_infinity_lance', guard: 'halo_orbit', pommel: 'star' },
  celestial_infinity: { archetype: 'astral_split_stars', guard: 'winged', pommel: 'star' },
  aether_omnipotence: { archetype: 'omnipotent_pillar', guard: 'crown', pommel: 'crown' },
  divine_archon: { archetype: 'archon_sixwing', guard: 'winged', pommel: 'gem' },
  cosmic_genesis: { archetype: 'genesis_supernova_core', guard: 'spiked_star', pommel: 'star' },
  seraphim_eternity: { archetype: 'seraphim_trident_choir', guard: 'trident', pommel: 'crown' },
  aether_absolution: { archetype: 'absolution_zenith', guard: 'halo_orbit', pommel: 'crown' },

  // DIVINE (7 distinct angelic yellow/white/blue silhouettes)
  divine_solaris_aureole: { archetype: 'divine_solaris_crown', guard: 'halo_orbit', pommel: 'star' },
  divine_ivory_seraph: { archetype: 'divine_ivory_wings', guard: 'winged', pommel: 'gem' },
  divine_azure_archon: { archetype: 'divine_sapphire_lance', guard: 'trident', pommel: 'crown' },
  divine_radiant_wingblade: { archetype: 'divine_dawn_aureole', guard: 'winged', pommel: 'star' },
  divine_pearl_horizon: { archetype: 'divine_pearl_prism', guard: 'halo_orbit', pommel: 'gem' },
  divine_auric_zenith: { archetype: 'divine_auric_twinwing', guard: 'crown', pommel: 'star' },
  divine_empyrean_crown: { archetype: 'divine_empyrean_throne', guard: 'halo_orbit', pommel: 'crown' },

  // DEMON (5 terrifying, horned & bat-winged demon relics — zero circular rings)
  demon_amethyst_fiend: { archetype: 'demon_amethyst_horn', guard: 'demon_bat_wings', pommel: 'demon_talons' },
  demon_obsidian_voidfang: { archetype: 'demon_obsidian_fang', guard: 'demon_horned_skull', pommel: 'spike' },
  demon_scarlet_inferno: { archetype: 'demon_scarlet_reaver', guard: 'demon_horned_skull', pommel: 'demon_talons' },
  demon_nightshade_chain: { archetype: 'demon_nightshade_chain', guard: 'demon_bat_wings', pommel: 'crescent' },
  demon_helllord_dominion: { archetype: 'demon_helllord_sovereign', guard: 'demon_horned_skull', pommel: 'crown' },
};

const MESH_CACHE = new Map<string, Tri3D[]>();

export function buildUniqueSwordMesh3D(sword: SwordDef, centerPivot: 'center' | 'grip' = 'center'): Tri3D[] {
  const key = `${sword.id}:${centerPivot}`;
  const cached = MESH_CACHE.get(key);
  if (cached) return cached;

  const tris: Tri3D[] = [];
  const c1 = hexToRgb(sword.primaryColor);
  const c2 = hexToRgb(sword.secondaryColor);
  const glow = hexToRgb(sword.glowColor);
  const hilt = hexToRgb(sword.hiltColor);
  const gem = hexToRgb(sword.gemColor);
  const acc = hexToRgb(sword.accentColor);
  const isDemon = sword.rarity === 'demon';
  const isDivine = sword.rarity === 'divine';
  const isImmortal = sword.rarity === 'immortal';
  const spineCol: [number, number, number] = isDivine
    ? mixRgb(c1, [255, 255, 255], 0.55)
    : isDemon
    ? mixRgb(c2, glow, 0.55)
    : isImmortal
    ? mixRgb(c1, [255, 255, 255], 0.45)
    : glow;
  const emissive = isDemon
    ? 0.62
    : isDivine
    ? 0.64
    : isImmortal
    ? 0.56
    : sword.rarity === 'mythic'
    ? 0.44
    : sword.rarity === 'legendary'
    ? 0.38
    : 0.25;

  const recipe: SwordRecipe = SWORD_RECIPES[sword.id] ?? {
    archetype: 'arming',
    guard: 'bar',
    pommel: 'gem',
  };

  const cLight = mixRgb([255, 255, 255], c1, 0.35);
  const cDark = mixRgb(c2, glow, 0.24);
  const guardColor: [number, number, number] =
    isImmortal || isDivine || isDemon ? mixRgb(c2, glow, 0.48) : mixRgb(c2, acc, 0.38);

  // ============================================================================
  // 1. UNIQUE BLADE ARCHITECTURE PER SWORD
  // ============================================================================
  const arch = recipe.archetype;

  switch (arch) {
    case 'arming': {
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.06, w: 0.008, z: 0.015 },
        { x: 0, y: -0.78, w: 0.092, z: 0.068 },
        { x: 0, y: -0.22, w: 0.115, z: 0.088 },
        { x: 0, y: 0.27, w: 0.125, z: 0.095 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'gladius': {
      // Roman leaf waisted short broad blade
      addCurvedSweptBlade(tris, [
        { x: 0, y: -0.95, w: 0.008, z: 0.018 },
        { x: 0, y: -0.68, w: 0.175, z: 0.085 },
        { x: 0, y: -0.32, w: 0.122, z: 0.075 },
        { x: 0, y: 0.02, w: 0.155, z: 0.092 },
        { x: 0, y: 0.27, w: 0.135, z: 0.095 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'broadsword_cleaver': {
      // Heavy rectangular notched fortress cleaver
      addBox3D(tris, 0, -0.35, 0, 0.165, 0.62, 0.062, c1, emissive);
      addBox3D(tris, 0.06, -0.96, 0, 0.095, 0.08, 0.052, cLight, emissive + 0.1);
      addBox3D(tris, -0.05, -0.35, 0, 0.035, 0.56, 0.078, spineCol, emissive + 0.2);
      break;
    }
    case 'stiletto': {
      // Ultra-narrow faceted parrying needle
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.04, w: 0.004, z: 0.012 },
        { x: 0, y: -0.5, w: 0.052, z: 0.058 },
        { x: 0, y: 0.27, w: 0.078, z: 0.075 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'claymore': {
      // Towering wide greatsword with side parrying lugs near ricasso
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.14, w: 0.01, z: 0.016 },
        { x: 0, y: -0.82, w: 0.145, z: 0.088 },
        { x: 0, y: -0.1, w: 0.16, z: 0.1 },
        { x: 0, y: 0.27, w: 0.12, z: 0.09 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, 0.04, 0.28, 0.12, 0.038, acc, c2, emissive);
      addWingFin3D(tris, 1, 0.04, 0.28, 0.12, 0.038, acc, c2, emissive);
      break;
    }
    case 'saber': {
      // Swept asymmetric cavalry saber
      addCurvedSweptBlade(tris, [
        { x: -0.17, y: -1.04, w: 0.008, z: 0.014 },
        { x: -0.11, y: -0.68, w: 0.105, z: 0.068 },
        { x: -0.04, y: -0.22, w: 0.118, z: 0.08 },
        { x: 0, y: 0.27, w: 0.112, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'khopesh': {
      // Forward crooked Egyptian falchion hook!
      addCurvedSweptBlade(tris, [
        { x: 0.18, y: -1.04, w: 0.014, z: 0.02 },
        { x: 0.21, y: -0.78, w: 0.145, z: 0.078 },
        { x: 0.1, y: -0.42, w: 0.155, z: 0.085 },
        { x: -0.04, y: -0.06, w: 0.11, z: 0.075 },
        { x: 0, y: 0.27, w: 0.1, z: 0.08 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, 1, -0.72, 0.34, -0.05, 0.03, acc, c2, emissive + 0.1, 0.14);
      break;
    }
    case 'katana': {
      // Long narrow samurai arc + chisel tip
      addCurvedSweptBlade(tris, [
        { x: -0.14, y: -1.12, w: 0.007, z: 0.015 },
        { x: -0.1, y: -0.82, w: 0.072, z: 0.062 },
        { x: -0.04, y: -0.3, w: 0.078, z: 0.068 },
        { x: 0, y: 0.27, w: 0.08, z: 0.072 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'partisan': {
      // Triple-pointed halberd partisan spearhead
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.006, z: 0.016 },
        { x: 0, y: -0.8, w: 0.095, z: 0.072 },
        { x: 0, y: -0.45, w: 0.065, z: 0.065 },
        { x: 0, y: 0.27, w: 0.055, z: 0.065 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, -0.48, 0.34, 0.18, 0.04, acc, c2, emissive + 0.1, 0.05);
      addWingFin3D(tris, 1, -0.48, 0.34, 0.18, 0.04, acc, c2, emissive + 0.1, 0.05);
      break;
    }
    case 'sawback_cutlass': {
      // Broad cutlass with 4 bold saw teeth along the right edge
      addCurvedSweptBlade(tris, [
        { x: -0.08, y: -1.04, w: 0.01, z: 0.018 },
        { x: -0.06, y: -0.7, w: 0.155, z: 0.082 },
        { x: -0.02, y: -0.25, w: 0.145, z: 0.085 },
        { x: 0, y: 0.27, w: 0.11, z: 0.082 },
      ], c1, c2, spineCol, emissive);
      for (let t = 0; t < 4; t++) {
        addWingFin3D(tris, 1, -0.12 - t * 0.21, 0.26, 0.08, 0.026, acc, c2, emissive, 0.09);
      }
      break;
    }
    case 'leaf_double': {
      // Organic double-curved sylvan leaf blade
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.08, w: 0.006, z: 0.015 },
        { x: 0, y: -0.76, w: 0.165, z: 0.088 },
        { x: 0, y: -0.4, w: 0.185, z: 0.095 },
        { x: 0, y: -0.04, w: 0.115, z: 0.08 },
        { x: 0, y: 0.27, w: 0.095, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'fang_serpent': {
      // Zigzag jagged venomous fang-blade
      addCurvedSweptBlade(tris, [
        { x: 0.02, y: -1.08, w: 0.008, z: 0.018 },
        { x: -0.09, y: -0.8, w: 0.13, z: 0.08 },
        { x: 0.1, y: -0.48, w: 0.145, z: 0.085 },
        { x: -0.08, y: -0.15, w: 0.135, z: 0.085 },
        { x: 0, y: 0.27, w: 0.11, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'scythe_hook':
    case 'grim_scythe':
    case 'bloodmoon_scythe': {
      // Deep asymmetrical reaping scythe war-hook!
      const isHeavy = arch !== 'scythe_hook';
      addCurvedSweptBlade(tris, [
        { x: 0.02, y: -1.08, w: 0.025, z: 0.025 },
        { x: -0.05, y: -0.6, w: isHeavy ? 0.095 : 0.075, z: 0.07 },
        { x: -0.02, y: -0.1, w: isHeavy ? 0.085 : 0.072, z: 0.07 },
        { x: 0, y: 0.27, w: 0.085, z: 0.078 },
      ], c1, c2, spineCol, emissive);
      // Giant curved scythe blade arcing right & downward from top!
      addCurvedSweptBlade(tris, [
        { x: 0.0, y: -1.06, w: 0.06, z: 0.05 },
        { x: 0.34, y: -0.96, w: 0.125, z: 0.072 },
        { x: 0.56, y: -0.68, w: 0.09, z: 0.06 },
        { x: 0.62, y: -0.36, w: 0.01, z: 0.016 },
      ], c1, c2, spineCol, emissive + 0.14);
      if (arch === 'bloodmoon_scythe') {
        addRingTorus3D(tris, 0.18, -0.66, 0, 0.24, 0.026, 0.35, glow, acc, emissive + 0.22);
      } else if (arch === 'grim_scythe') {
        addOctahedronGem3D(tris, 0.44, -0.45, 0, 0.055, 0.11, 0.055, gem, 0.72);
      }
      break;
    }
    case 'floral_estoc': {
      // Slender needle estoc + 3 floating petal fins along mid-blade
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.12, w: 0.005, z: 0.014 },
        { x: 0, y: -0.45, w: 0.055, z: 0.055 },
        { x: 0, y: 0.27, w: 0.072, z: 0.07 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, 0.04, 0.26, 0.18, 0.032, acc, glow, emissive + 0.15, 0.04);
      addWingFin3D(tris, 1, 0.04, 0.26, 0.18, 0.032, acc, glow, emissive + 0.15, 0.04);
      addOctahedronGem3D(tris, 0, -0.25, 0, 0.06, 0.1, 0.06, gem);
      break;
    }
    case 'bramble_chopper': {
      // Massive asymmetrical cleaver chopper with protruding thorn spikes
      addCurvedSweptBlade(tris, [
        { x: -0.06, y: -1.04, w: 0.02, z: 0.02 },
        { x: 0.06, y: -0.82, w: 0.22, z: 0.095 },
        { x: 0.04, y: -0.3, w: 0.17, z: 0.09 },
        { x: 0, y: 0.27, w: 0.12, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, -0.58, 0.34, 0.12, 0.035, glow, acc, emissive + 0.15, 0.12);
      addWingFin3D(tris, -1, -0.24, 0.28, 0.1, 0.032, glow, acc, emissive + 0.15, 0.1);
      break;
    }
    case 'nodachi_thorn': {
      // Long curved katana with dorsal back-spines
      addCurvedSweptBlade(tris, [
        { x: -0.22, y: -1.14, w: 0.008, z: 0.015 },
        { x: -0.14, y: -0.7, w: 0.088, z: 0.068 },
        { x: -0.05, y: -0.22, w: 0.092, z: 0.072 },
        { x: 0, y: 0.27, w: 0.088, z: 0.075 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, 1, -0.62, 0.25, 0.14, 0.03, acc, c2, emissive + 0.1, 0.03);
      addWingFin3D(tris, 1, -0.3, 0.24, 0.12, 0.03, acc, c2, emissive + 0.1, 0.05);
      break;
    }
    case 'helix_whip':
    case 'abyss_helix': {
      // Spiral intertwined double-helix blade around central energy core!
      const isAbyss = arch === 'abyss_helix';
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.12, w: 0.006, z: 0.016 },
        { x: 0, y: -0.4, w: 0.038, z: 0.038 },
        { x: 0, y: 0.27, w: 0.05, z: 0.05 },
      ], spineCol, glow, [255, 255, 255], emissive + 0.25);
      const ptsA: { x: number; y: number; w: number; z: number }[] = [];
      const ptsB: { x: number; y: number; w: number; z: number }[] = [];
      for (let i = 0; i <= 10; i++) {
        const f = i / 10;
        const y = -1.04 + f * 1.28;
        const amp = (1 - Math.abs(f - 0.5) * 0.65) * (isAbyss ? 0.17 : 0.13);
        const ang = f * Math.PI * 3.2;
        const ox = Math.sin(ang) * amp;
        ptsA.push({ x: ox, y, w: 0.044, z: 0.048 });
        ptsB.push({ x: -ox, y, w: 0.044, z: 0.048 });
      }
      addCurvedSweptBlade(tris, ptsA, c1, c2, acc, emissive);
      addCurvedSweptBlade(tris, ptsB, acc, c2, glow, emissive);
      if (isAbyss) {
        addOctahedronGem3D(tris, 0, -0.4, 0, 0.11, 0.11, 0.11, gem, 0.85);
      }
      break;
    }
    case 'twin_fork':
    case 'dragon_jaws': {
      // Split parallel twin-prong blade (or roaring dragon fang jaws)
      const isDragon = arch === 'dragon_jaws';
      const gap = isDragon ? 0.12 : 0.088;
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * (gap * 0.85), y: -1.1, w: 0.008, z: 0.016 },
          { x: s * (gap * 1.25), y: -0.72, w: isDragon ? 0.08 : 0.058, z: 0.068 },
          { x: s * gap, y: -0.22, w: isDragon ? 0.078 : 0.062, z: 0.072 },
          { x: s * 0.04, y: 0.27, w: 0.06, z: 0.075 },
        ], c1, c2, s === -1 ? acc : spineCol, emissive);
        if (isDragon) {
          addWingFin3D(tris, s, -0.56, 0.3, 0.12, 0.032, acc, c2, emissive + 0.15, gap);
        }
      }
      addOctahedronGem3D(tris, 0, -0.48, 0, 0.07, 0.13, 0.07, gem, 0.82);
      break;
    }
    case 'klewang': {
      // Wide flat angled notched cleaver-katana
      addCurvedSweptBlade(tris, [
        { x: -0.12, y: -1.02, w: 0.03, z: 0.025 },
        { x: -0.06, y: -0.78, w: 0.18, z: 0.088 },
        { x: 0.02, y: -0.35, w: 0.13, z: 0.08 },
        { x: 0, y: 0.27, w: 0.1, z: 0.08 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'scimitar':
    case 'storm_cutlass': {
      // Graceful deeply arched desert scimitar / tempest cutlass
      const big = arch === 'storm_cutlass';
      addCurvedSweptBlade(tris, [
        { x: -0.28, y: -1.02, w: 0.008, z: 0.015 },
        { x: -0.22, y: -0.74, w: big ? 0.175 : 0.15, z: 0.078 },
        { x: -0.09, y: -0.36, w: big ? 0.14 : 0.12, z: 0.082 },
        { x: 0, y: 0.27, w: 0.105, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      if (big) {
        addWingFin3D(tris, 1, -0.54, 0.28, 0.18, 0.032, acc, glow, emissive + 0.15, 0.04);
      }
      break;
    }
    case 'stalactite': {
      // Jagged crystalline stalactite icicle blade + protruding ice spurs
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.14, w: 0.006, z: 0.016 },
        { x: 0, y: -0.82, w: 0.085, z: 0.085 },
        { x: 0, y: -0.5, w: 0.145, z: 0.105 },
        { x: 0, y: -0.15, w: 0.12, z: 0.095 },
        { x: 0, y: 0.27, w: 0.14, z: 0.11 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, -0.42, 0.32, 0.24, 0.042, c1, acc, emissive + 0.18, 0.08);
      addWingFin3D(tris, 1, -0.24, 0.34, 0.26, 0.042, c1, glow, emissive + 0.18, 0.08);
      break;
    }
    case 'joust_lance': {
      // Long sleek tapered jousting ice-lance + fluted conical shield collar!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.2, w: 0.005, z: 0.015 },
        { x: 0, y: -0.6, w: 0.072, z: 0.072 },
        { x: 0, y: 0.14, w: 0.15, z: 0.14 },
        { x: 0, y: 0.27, w: 0.175, z: 0.16 },
      ], c1, c2, spineCol, emissive);
      break;
    }
    case 'lightning_bolt': {
      // Dramatic zigzag lightning-bolt shaped 3D blade!
      addCurvedSweptBlade(tris, [
        { x: 0.14, y: -1.12, w: 0.006, z: 0.016 },
        { x: -0.16, y: -0.74, w: 0.105, z: 0.075 },
        { x: 0.18, y: -0.4, w: 0.125, z: 0.085 },
        { x: -0.12, y: -0.06, w: 0.115, z: 0.085 },
        { x: 0.02, y: 0.27, w: 0.1, z: 0.085 },
      ], c1, glow, [255, 255, 255], emissive + 0.2);
      break;
    }
    case 'window_crest': {
      // Twin-pillar royal frame enclosing floating cut-crystal jewel inside blade center!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.1, w: 0.008, z: 0.018 },
        { x: 0, y: -0.78, w: 0.14, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      addBox3D(tris, -0.11, -0.32, 0, 0.042, 0.48, 0.055, c1, emissive);
      addBox3D(tris, 0.11, -0.32, 0, 0.042, 0.48, 0.055, c2, emissive);
      addOctahedronGem3D(tris, 0, -0.34, 0, 0.085, 0.22, 0.085, gem, 0.85);
      addBox3D(tris, 0, 0.2, 0, 0.15, 0.08, 0.075, c2, emissive);
      break;
    }
    case 'shark_reaver': {
      // Curved marine blade with 3 bold dorsal shark fins along spine
      addCurvedSweptBlade(tris, [
        { x: -0.18, y: -1.08, w: 0.008, z: 0.016 },
        { x: -0.1, y: -0.62, w: 0.135, z: 0.085 },
        { x: -0.02, y: -0.18, w: 0.145, z: 0.09 },
        { x: 0, y: 0.27, w: 0.11, z: 0.085 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, 1, -0.7, 0.34, 0.18, 0.036, acc, glow, emissive + 0.16, 0.02);
      addWingFin3D(tris, 1, -0.35, 0.38, 0.22, 0.038, acc, glow, emissive + 0.16, 0.06);
      addWingFin3D(tris, 1, -0.02, 0.3, 0.15, 0.035, acc, glow, emissive + 0.16, 0.08);
      break;
    }
    case 'stepped_claymore': {
      // Wide stepped-tier heavy frost greatsword
      addBox3D(tris, 0, -0.04, 0, 0.175, 0.3, 0.068, c2, emissive);
      addBox3D(tris, 0, -0.52, 0, 0.14, 0.24, 0.062, c1, emissive + 0.06);
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.12, w: 0.008, z: 0.016 },
        { x: 0, y: -0.74, w: 0.115, z: 0.078 },
      ], [255, 255, 255], c1, spineCol, emissive + 0.14);
      addBox3D(tris, 0, -0.38, 0, 0.04, 0.62, 0.085, spineCol, emissive + 0.3);
      break;
    }
    case 'axe_halberd': {
      // Giant crescent halberd war-axe blade + top sky-volt spike!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.006, z: 0.015 },
        { x: 0, y: -0.65, w: 0.06, z: 0.055 },
        { x: 0, y: 0.27, w: 0.055, z: 0.055 },
      ], c1, c2, spineCol, emissive);
      // Sweeping left & right curved axe wings near upper shaft
      addWingFin3D(tris, 1, -0.58, 0.48, 0.28, 0.048, c1, glow, emissive + 0.18, 0.04);
      addWingFin3D(tris, 1, -0.44, 0.45, -0.24, 0.048, acc, c2, emissive + 0.15, 0.04);
      addWingFin3D(tris, -1, -0.52, 0.28, 0.14, 0.04, acc, c2, emissive + 0.12, 0.04);
      break;
    }
    case 'prism_wings': {
      // Slender sabre flanked by two floating triangular aurora prism shards
      addCurvedSweptBlade(tris, [
        { x: -0.1, y: -1.1, w: 0.006, z: 0.015 },
        { x: -0.05, y: -0.52, w: 0.09, z: 0.07 },
        { x: 0, y: 0.27, w: 0.095, z: 0.075 },
      ], c1, c2, spineCol, emissive);
      addOctahedronGem3D(tris, -0.28, -0.55, 0, 0.07, 0.22, 0.055, glow, 0.8);
      addOctahedronGem3D(tris, 0.24, -0.36, 0, 0.07, 0.22, 0.055, acc, 0.8);
      break;
    }
    case 'trident':
    case 'seraphim_trident_choir': {
      // Three-pronged Poseidonic / Seraphic Trident!
      const isImm = arch === 'seraphim_trident_choir';
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.18, w: 0.006, z: 0.016 },
        { x: 0, y: -0.68, w: isImm ? 0.095 : 0.078, z: 0.075 },
        { x: 0, y: 0.27, w: 0.075, z: 0.075 },
      ], c1, c2, spineCol, emissive + 0.12);
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * (isImm ? 0.34 : 0.28), y: -1.04, w: 0.006, z: 0.014 },
          { x: s * (isImm ? 0.36 : 0.3), y: -0.58, w: 0.055, z: 0.055 },
          { x: s * 0.24, y: -0.32, w: 0.052, z: 0.055 },
          { x: 0, y: -0.22, w: 0.05, z: 0.055 },
        ], acc, c2, glow, emissive + 0.15);
      }
      if (isImm) {
        addWingFin3D(tris, -1, 0.06, 0.56, 0.34, 0.045, [255, 255, 255], [253, 224, 71], emissive + 0.25);
        addWingFin3D(tris, 1, 0.06, 0.56, 0.34, 0.045, [255, 255, 255], [253, 224, 71], emissive + 0.25);
      }
      break;
    }
    case 'floating_monolith': {
      // 3 DISCONNECTED floating crystal-obsidian monolith blade shards hovering over thin glowing spine!
      addBox3D(tris, 0, -0.38, 0, 0.018, 0.65, 0.018, glow, 0.9);
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.008, z: 0.018 },
        { x: 0, y: -0.78, w: 0.145, z: 0.095 },
      ], c1, c2, spineCol, emissive + 0.15);
      addOctahedronGem3D(tris, 0, -0.5, 0, 0.145, 0.19, 0.095, c2, 0.6);
      addOctahedronGem3D(tris, 0, -0.06, 0, 0.16, 0.2, 0.1, c1, 0.65);
      break;
    }
    case 'moon_crescent': {
      // Giant double-horned shadow eclipse half-moon ring head!
      addBox3D(tris, 0, -0.05, 0, 0.052, 0.32, 0.052, c2, emissive);
      addCurvedSweptBlade(tris, [
        { x: -0.38, y: -0.96, w: 0.012, z: 0.02 },
        { x: -0.44, y: -0.62, w: 0.11, z: 0.075 },
        { x: -0.22, y: -0.3, w: 0.12, z: 0.08 },
        { x: 0, y: -0.22, w: 0.1, z: 0.08 },
        { x: 0.22, y: -0.3, w: 0.12, z: 0.08 },
        { x: 0.44, y: -0.62, w: 0.11, z: 0.075 },
        { x: 0.38, y: -0.96, w: 0.012, z: 0.02 },
      ], c1, c2, spineCol, emissive + 0.14);
      addOctahedronGem3D(tris, 0, -0.6, 0, 0.11, 0.11, 0.11, gem, 0.88);
      break;
    }
    case 'obelisk_cubes': {
      // Heavy stepped arcane rune monolith + 4 orbiting floating cube runes!
      addBox3D(tris, 0, -0.35, 0, 0.14, 0.62, 0.095, c2, emissive);
      addBox3D(tris, 0, -0.96, 0, 0.08, 0.12, 0.07, c1, emissive + 0.2);
      addBox3D(tris, -0.26, -0.68, 0.05, 0.055, 0.055, 0.055, glow, 0.85);
      addBox3D(tris, 0.26, -0.68, -0.05, 0.055, 0.055, 0.055, acc, 0.85);
      addBox3D(tris, -0.26, -0.18, -0.05, 0.055, 0.055, 0.055, acc, 0.85);
      addBox3D(tris, 0.26, -0.18, 0.05, 0.055, 0.055, 0.055, glow, 0.85);
      break;
    }
    case 'jagged_ripper': {
      // Terrifying serrated abyssal ripper with alternating spiked barbs on BOTH edges
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.1, w: 0.008, z: 0.018 },
        { x: 0, y: 0.27, w: 0.13, z: 0.09 },
      ], c1, c2, spineCol, emissive);
      for (let i = 0; i < 4; i++) {
        const y = -0.8 + i * 0.24;
        addWingFin3D(tris, -1, y, 0.28, 0.1, 0.03, glow, c2, emissive + 0.14, 0.08);
        addWingFin3D(tris, 1, y - 0.1, 0.28, 0.1, 0.03, acc, c2, emissive + 0.14, 0.08);
      }
      break;
    }
    case 'cathedral_spire': {
      // Gothic cathedral spire blade + flying-buttress arch side pillars!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.14, w: 0.006, z: 0.016 },
        { x: 0, y: -0.6, w: 0.115, z: 0.095 },
        { x: 0, y: 0.27, w: 0.12, z: 0.1 },
      ], c1, c2, spineCol, emissive);
      addWingFin3D(tris, -1, -0.1, 0.36, 0.45, 0.04, acc, c2, emissive + 0.15, 0.12);
      addWingFin3D(tris, 1, -0.1, 0.36, 0.45, 0.04, acc, c2, emissive + 0.15, 0.12);
      addRingTorus3D(tris, 0, 0.1, 0, 0.14, 0.025, 0, glow, acc, 0.78, 10);
      break;
    }
    case 'flamberge_serpent': {
      // Bold wave-edged serpentine flamberge greatsword
      const pts: { x: number; y: number; w: number; z: number }[] = [];
      for (let i = 0; i <= 10; i++) {
        const f = i / 10;
        const y = -1.1 + f * 1.37;
        const wave = i === 0 ? 0 : Math.sin(f * Math.PI * 5) * 0.065;
        const w = i === 0 ? 0.008 : 0.11 + (i % 2 === 0 ? 0.045 : -0.02);
        pts.push({ x: wave, y, w, z: i === 0 ? 0.016 : 0.085 });
      }
      addCurvedSweptBlade(tris, pts, c1, c2, spineCol, emissive + 0.08);
      break;
    }
    case 'clockwork_rapier': {
      // Slender golden-violet rapier with protruding gear-wheel crossguard & floating hour crystals
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.004, z: 0.014 },
        { x: 0, y: -0.5, w: 0.055, z: 0.058 },
        { x: 0, y: 0.27, w: 0.075, z: 0.072 },
      ], c1, c2, spineCol, emissive);
      addRingTorus3D(tris, 0, 0.04, 0, 0.22, 0.032, 0.15, acc, glow, 0.72, 12);
      addOctahedronGem3D(tris, -0.28, -0.35, 0, 0.045, 0.11, 0.045, gem, 0.8);
      addOctahedronGem3D(tris, 0.28, -0.35, 0, 0.045, 0.11, 0.045, glow, 0.8);
      break;
    }
    case 'boulder_colossus':
    case 'volcanic_slab': {
      // Colossal cracked heavy slab greatsword with glowing magma/void fissure ribs!
      const isLava = arch === 'volcanic_slab';
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.12, w: 0.015, z: 0.02 },
        { x: 0, y: -0.82, w: 0.21, z: 0.12 },
        { x: 0, y: -0.35, w: 0.24, z: 0.13 },
        { x: 0, y: 0.27, w: 0.19, z: 0.115 },
      ], c2, [20, 18, 34], spineCol, emissive);
      addBox3D(tris, 0, -0.36, 0, 0.055, 0.56, 0.135, isLava ? glow : acc, 0.88);
      addBox3D(tris, 0, -0.55, 0, 0.23, 0.035, 0.12, glow, 0.85);
      addBox3D(tris, 0, -0.2, 0, 0.22, 0.035, 0.12, acc, 0.85);
      break;
    }
    case 'ghost_nodachi': {
      // Extra-long sweeping spectral S-curve nodachi
      addCurvedSweptBlade(tris, [
        { x: -0.24, y: -1.2, w: 0.006, z: 0.015 },
        { x: -0.15, y: -0.78, w: 0.095, z: 0.072 },
        { x: -0.04, y: -0.26, w: 0.105, z: 0.078 },
        { x: 0, y: 0.27, w: 0.095, z: 0.08 },
      ], c1, c2, spineCol, emissive + 0.1);
      addOctahedronGem3D(tris, -0.34, -0.9, 0, 0.05, 0.1, 0.05, acc, 0.88);
      addOctahedronGem3D(tris, 0.18, -0.52, 0, 0.05, 0.1, 0.05, glow, 0.88);
      break;
    }
    case 'sun_anvil': {
      // Heavy sunforge flat-shouldered broadsword + anvil-winged base
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.1, w: 0.01, z: 0.018 },
        { x: 0, y: -0.76, w: 0.165, z: 0.095 },
        { x: 0, y: -0.12, w: 0.15, z: 0.095 },
        { x: 0, y: 0.27, w: 0.19, z: 0.11 },
      ], c1, c2, spineCol, emissive);
      addBox3D(tris, 0, 0.1, 0, 0.25, 0.08, 0.09, acc, emissive + 0.16);
      break;
    }
    case 'halo_aperture': {
      // Blade splits cleanly around a hollow BLAZING SUN RING window!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.14, w: 0.008, z: 0.018 },
        { x: 0, y: -0.74, w: 0.15, z: 0.088 },
      ], c1, c2, spineCol, emissive + 0.12);
      addRingTorus3D(tris, 0, -0.44, 0, 0.24, 0.042, 0, glow, [255, 255, 255], 0.9, 14);
      addOctahedronGem3D(tris, 0, -0.44, 0, 0.09, 0.09, 0.09, gem, 0.92);
      addBox3D(tris, -0.16, -0.05, 0, 0.045, 0.26, 0.06, c1, emissive);
      addBox3D(tris, 0.16, -0.05, 0, 0.045, 0.26, 0.06, c2, emissive);
      break;
    }
    case 'crown_broad': {
      // Royal flared broadblade crowned with 3 soaring monarch spikes
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.12, w: 0.01, z: 0.018 },
        { x: 0, y: -0.68, w: 0.18, z: 0.095 },
        { x: 0, y: 0.27, w: 0.13, z: 0.09 },
      ], c1, c2, spineCol, emissive + 0.1);
      addWingFin3D(tris, -1, 0.02, 0.42, 0.3, 0.042, acc, glow, emissive + 0.2, 0.1);
      addWingFin3D(tris, 1, 0.02, 0.42, 0.3, 0.042, acc, glow, emissive + 0.2, 0.1);
      break;
    }
    case 'valkyrie_feathered': {
      // Layered twin angel wings sweeping upward from upper & lower blade!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.006, z: 0.016 },
        { x: 0, y: -0.5, w: 0.115, z: 0.085 },
        { x: 0, y: 0.27, w: 0.11, z: 0.088 },
      ], c1, c2, spineCol, emissive + 0.12);
      for (const s of [-1, 1] as const) {
        addWingFin3D(tris, s, 0.14, 0.56, 0.36, 0.045, [255, 255, 255], acc, emissive + 0.22);
        addWingFin3D(tris, s, -0.08, 0.44, 0.28, 0.038, acc, glow, emissive + 0.18);
        addWingFin3D(tris, s, -0.32, 0.28, 0.2, 0.032, glow, c2, emissive + 0.16);
      }
      break;
    }
    case 'sacred_aegis': {
      // Sacred solar greatsword with dual forward-swept wing-flanges + floating sapphires (no cross!)
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.14, w: 0.008, z: 0.018 },
        { x: 0, y: 0.27, w: 0.14, z: 0.095 },
      ], c1, c2, spineCol, emissive + 0.1);
      addWingFin3D(tris, -1, -0.36, 0.38, 0.24, 0.044, acc, glow, emissive + 0.2, 0.1);
      addWingFin3D(tris, 1, -0.36, 0.38, 0.24, 0.044, acc, glow, emissive + 0.2, 0.1);
      addOctahedronGem3D(tris, -0.36, -0.48, 0, 0.06, 0.09, 0.06, gem, 0.85);
      addOctahedronGem3D(tris, 0.36, -0.48, 0, 0.06, 0.09, 0.06, gem, 0.85);
      break;
    }
    case 'phoenix_beak': {
      // Swept fiery phoenix wing-blade with triple flame tail-plumes
      addCurvedSweptBlade(tris, [
        { x: -0.22, y: -1.12, w: 0.008, z: 0.016 },
        { x: -0.1, y: -0.66, w: 0.16, z: 0.09 },
        { x: 0, y: 0.27, w: 0.125, z: 0.088 },
      ], c1, c2, spineCol, emissive + 0.14);
      addWingFin3D(tris, 1, -0.4, 0.48, 0.32, 0.042, glow, acc, emissive + 0.22, 0.06);
      addWingFin3D(tris, 1, -0.12, 0.38, 0.24, 0.036, acc, c2, emissive + 0.18, 0.08);
      break;
    }
    case 'zweihander': {
      // Enormous extra-long two-handed zweihander with second flamberge guard parrying horns!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.2, w: 0.008, z: 0.016 },
        { x: 0, y: -0.65, w: 0.135, z: 0.09 },
        { x: 0, y: 0.27, w: 0.115, z: 0.088 },
      ], c1, c2, spineCol, emissive + 0.1);
      addWingFin3D(tris, -1, -0.22, 0.34, 0.16, 0.038, acc, c2, emissive + 0.15, 0.08);
      addWingFin3D(tris, 1, -0.22, 0.34, 0.16, 0.038, acc, c2, emissive + 0.15, 0.08);
      break;
    }
    case 'chakram_sickle': {
      // Opposing crescent sun-sickle chakram blade mounted on golden pole-hilt!
      addBox3D(tris, 0, -0.05, 0, 0.055, 0.35, 0.055, c2, emissive);
      addCurvedSweptBlade(tris, [
        { x: -0.34, y: -1.04, w: 0.01, z: 0.018 },
        { x: -0.1, y: -0.8, w: 0.135, z: 0.082 },
        { x: 0.32, y: -0.58, w: 0.12, z: 0.075 },
        { x: 0.44, y: -0.3, w: 0.012, z: 0.02 },
      ], c1, glow, [255, 255, 255], emissive + 0.2);
      addRingTorus3D(tris, 0, -0.64, 0, 0.19, 0.03, 0, acc, glow, 0.85, 12);
      break;
    }
    case 'ringed_estoc': {
      // Needle estoc piercing straight through 3 floating horizontal halo rings!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.18, w: 0.005, z: 0.015 },
        { x: 0, y: 0.27, w: 0.072, z: 0.072 },
      ], c1, c2, spineCol, emissive + 0.14);
      addRingTorus3D(tris, 0, -0.78, 0, 0.16, 0.025, 1.15, glow, acc, 0.86, 12);
      addRingTorus3D(tris, 0, -0.45, 0, 0.22, 0.028, 1.15, acc, [255, 255, 255], 0.88, 12);
      addRingTorus3D(tris, 0, -0.12, 0, 0.26, 0.03, 1.15, glow, acc, 0.86, 12);
      break;
    }
    case 'double_glaive': {
      // Double-headed solar war-glaive (huge sun blade UP + bottom spear tip replacing pommel!)
      addCurvedSweptBlade(tris, [
        { x: -0.16, y: -1.16, w: 0.008, z: 0.018 },
        { x: -0.06, y: -0.74, w: 0.175, z: 0.095 },
        { x: 0, y: 0.27, w: 0.11, z: 0.085 },
      ], c1, c2, spineCol, emissive + 0.15);
      addCurvedSweptBlade(tris, [
        { x: 0, y: 0.8, w: 0.07, z: 0.065 },
        { x: 0.12, y: 1.14, w: 0.006, z: 0.015 },
      ], acc, c2, glow, emissive + 0.2);
      break;
    }
    case 'inferno_maw': {
      // Jagged serrated magma demon-blade with gaping jaw fangs flanking core
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.15, w: 0.01, z: 0.018 },
        { x: 0.05, y: -0.82, w: 0.175, z: 0.095 },
        { x: -0.05, y: -0.44, w: 0.195, z: 0.105 },
        { x: 0.04, y: -0.1, w: 0.16, z: 0.095 },
        { x: 0, y: 0.27, w: 0.14, z: 0.095 },
      ], c1, c2, spineCol, emissive + 0.12);
      for (const s of [-1, 1] as const) {
        addWingFin3D(tris, s, -0.68, 0.34, 0.16, 0.036, glow, c2, emissive + 0.2, 0.12);
        addWingFin3D(tris, s, -0.25, 0.38, 0.18, 0.04, acc, c2, emissive + 0.2, 0.12);
      }
      break;
    }
    case 'emperor_petals': {
      // Royal wide inferno spire surrounded by 4 floating flame-petal crystal shields
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.008, z: 0.018 },
        { x: 0, y: -0.58, w: 0.16, z: 0.1 },
        { x: 0, y: 0.27, w: 0.145, z: 0.1 },
      ], c1, c2, spineCol, emissive + 0.14);
      addOctahedronGem3D(tris, -0.34, -0.64, 0, 0.065, 0.16, 0.055, glow, 0.85);
      addOctahedronGem3D(tris, 0.34, -0.64, 0, 0.065, 0.16, 0.055, glow, 0.85);
      addOctahedronGem3D(tris, -0.38, -0.16, 0, 0.075, 0.18, 0.065, acc, 0.85);
      addOctahedronGem3D(tris, 0.38, -0.16, 0, 0.075, 0.18, 0.065, acc, 0.85);
      break;
    }
    case 'apocalypse_trident': {
      // Trident-forked scarlet & azure lightning-apocalypse blade!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.18, w: 0.008, z: 0.018 },
        { x: 0, y: -0.4, w: 0.145, z: 0.095 },
        { x: 0, y: 0.27, w: 0.135, z: 0.095 },
      ], c1, c2, spineCol, emissive + 0.16);
      addWingFin3D(tris, -1, -0.48, 0.44, 0.32, 0.044, glow, [255, 255, 255], 0.86, 0.08);
      addWingFin3D(tris, 1, -0.48, 0.44, 0.32, 0.044, acc, c2, 0.84, 0.08);
      addWingFin3D(tris, -1, -0.12, 0.36, 0.18, 0.04, acc, c2, 0.78, 0.08);
      addWingFin3D(tris, 1, -0.12, 0.36, 0.18, 0.04, glow, c2, 0.78, 0.08);
      break;
    }
    // ======================== IMMORTAL (DISTINCT CELESTIAL PALETTES) ========================
    case 'eternal_infinity_lance': {
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.18, w: 0.006, z: 0.018 },
        { x: 0, y: -0.64, w: 0.145, z: 0.1 },
        { x: 0, y: 0.27, w: 0.125, z: 0.095 },
      ], c1, c2, spineCol, 0.68);
      addRingTorus3D(tris, 0, -0.38, 0, 0.3, 0.028, 0.65, glow, spineCol, 0.9, 14);
      addRingTorus3D(tris, 0, -0.38, 0, 0.3, 0.028, -0.65, acc, c2, 0.9, 14);
      break;
    }
    case 'astral_split_stars': {
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.14, y: -1.16, w: 0.006, z: 0.016 },
          { x: s * 0.17, y: -0.68, w: 0.072, z: 0.075 },
          { x: s * 0.12, y: -0.18, w: 0.068, z: 0.075 },
          { x: s * 0.05, y: 0.27, w: 0.062, z: 0.078 },
        ], c1, c2, spineCol, 0.68);
      }
      addOctahedronGem3D(tris, 0, -0.82, 0, 0.065, 0.085, 0.065, gem, 0.95);
      addOctahedronGem3D(tris, 0, -0.45, 0, 0.08, 0.11, 0.08, acc, 0.95);
      addOctahedronGem3D(tris, 0, -0.08, 0, 0.065, 0.085, 0.065, glow, 0.95);
      break;
    }
    case 'omnipotent_pillar': {
      addBox3D(tris, -0.11, -0.42, 0, 0.048, 0.62, 0.072, c1, 0.65);
      addBox3D(tris, 0.11, -0.42, 0, 0.048, 0.62, 0.072, c2, 0.65);
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.2, w: 0.008, z: 0.018 },
        { x: 0, y: -0.94, w: 0.16, z: 0.095 },
      ], c1, glow, spineCol, 0.78);
      addOctahedronGem3D(tris, 0, -0.45, 0, 0.095, 0.28, 0.095, glow, 0.95);
      break;
    }
    case 'archon_sixwing': {
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.16, w: 0.008, z: 0.018 },
        { x: 0, y: -0.45, w: 0.13, z: 0.095 },
        { x: 0, y: 0.27, w: 0.135, z: 0.095 },
      ], c1, c2, spineCol, 0.72);
      for (const s of [-1, 1] as const) {
        addWingFin3D(tris, s, 0.18, 0.62, 0.44, 0.048, c1, glow, 0.86);
        addWingFin3D(tris, s, -0.1, 0.5, 0.34, 0.042, glow, acc, 0.84);
        addWingFin3D(tris, s, -0.38, 0.36, 0.24, 0.036, acc, c2, 0.82);
      }
      break;
    }
    case 'genesis_supernova_core': {
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.2, w: 0.008, z: 0.018 },
        { x: 0, y: -0.8, w: 0.17, z: 0.1 },
      ], c1, c2, spineCol, 0.82);
      addRingTorus3D(tris, 0, -0.44, 0, 0.29, 0.038, 0.25, c2, glow, 0.94, 14);
      addOctahedronGem3D(tris, 0, -0.44, 0, 0.14, 0.18, 0.14, gem, 0.96);
      addWingFin3D(tris, -1, -0.44, 0.56, 0.28, 0.045, c1, acc, 0.86, 0.18);
      addWingFin3D(tris, 1, -0.44, 0.56, 0.28, 0.045, c1, acc, 0.86, 0.18);
      addBox3D(tris, 0, 0.06, 0, 0.11, 0.24, 0.08, c2, 0.72);
      break;
    }
    case 'absolution_zenith': {
      addBox3D(tris, 0, -0.44, 0, 0.025, 0.72, 0.025, spineCol, 0.95);
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.15, y: -1.2, w: 0.008, z: 0.018 },
          { x: s * 0.21, y: -0.78, w: 0.09, z: 0.08 },
          { x: s * 0.16, y: -0.25, w: 0.085, z: 0.08 },
          { x: s * 0.08, y: 0.27, w: 0.075, z: 0.08 },
        ], c1, glow, acc, 0.8);
        addWingFin3D(tris, s, 0.16, 0.68, 0.48, 0.05, c1, glow, 0.9);
        addWingFin3D(tris, s, -0.24, 0.52, 0.32, 0.042, acc, c2, 0.86);
      }
      addRingTorus3D(tris, 0, -0.48, 0, 0.34, 0.032, 0.5, glow, acc, 0.95, 14);
      addOctahedronGem3D(tris, 0, -0.48, 0, 0.12, 0.16, 0.12, acc, 0.96);
      break;
    }
    // ======================== DIVINE (7 SLEEK, ARCHITECTURALLY UNMISTAKABLE ANGELIC BLADES — ZERO CROSSES) ========================
    case 'divine_solaris_crown': {
      // 1. Solaris Golden Crescent Sun-Scimitar: grand swept curved solar sabre cradling an upper crescent halo arch & blazing sapphire star core
      addCurvedSweptBlade(tris, [
        { x: 0.28, y: -1.34, w: 0.005, z: 0.016 },
        { x: 0.2, y: -0.96, w: 0.088, z: 0.062 },
        { x: 0.07, y: -0.5, w: 0.125, z: 0.08 },
        { x: -0.04, y: -0.06, w: 0.095, z: 0.072 },
        { x: 0.0, y: 0.27, w: 0.075, z: 0.066 },
      ], c1, c2, glow, 0.96);
      // Curved golden solar corona crest sweeping across the back edge
      addRingTorus3D(tris, -0.02, -0.58, 0, 0.34, 0.028, 0.35, c1, acc, 0.95, 14);
      addFeatheredWing3D(tris, -1, 0.16, 0.68, 0.48, 4, c2, c1, 0.94, 0.1);
      addOctahedronGem3D(tris, -0.02, -0.58, 0, 0.095, 0.18, 0.095, gem, 0.99);
      break;
    }
    case 'divine_ivory_wings': {
      // 2. Ivory Seraph Twin-Winged Archangel Rapier: ultra-slender pearl foil + dramatic staggered sweeping mega-wings!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.36, w: 0.004, z: 0.013 },
        { x: 0, y: -0.92, w: 0.044, z: 0.044 },
        { x: 0, y: -0.34, w: 0.052, z: 0.05 },
        { x: 0, y: 0.27, w: 0.062, z: 0.056 },
      ], [255, 255, 255], c2, gem, 0.96);
      // Giant upper right soaring pinion wing + lower sweeping left pinion wing
      addFeatheredWing3D(tris, 1, -0.32, 0.84, 0.66, 6, [255, 255, 255], acc, 0.98, 0.06);
      addFeatheredWing3D(tris, -1, 0.06, 0.64, 0.48, 5, c2, gem, 0.95, 0.06);
      addOctahedronGem3D(tris, 0, -0.78, 0, 0.052, 0.13, 0.052, gem, 0.98);
      addOctahedronGem3D(tris, 0, -0.18, 0, 0.062, 0.15, 0.062, gem, 0.98);
      break;
    }
    case 'divine_sapphire_lance': {
      // 3. Azure Sapphire Lightning Trident-Lance: central cobalt spire flanked by twin outer lightning prongs & golden double helix!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.38, w: 0.004, z: 0.014 },
        { x: 0, y: -0.88, w: 0.072, z: 0.06 },
        { x: 0, y: 0.27, w: 0.068, z: 0.058 },
      ], c1, c2, gem, 0.94);
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.24, y: -1.16, w: 0.004, z: 0.014 },
          { x: s * 0.28, y: -0.72, w: 0.036, z: 0.036 },
          { x: s * 0.15, y: -0.24, w: 0.028, z: 0.03 },
          { x: s * 0.06, y: 0.12, w: 0.018, z: 0.024 },
        ], glow, acc, c1, 0.95);
      }
      addHelixCoil3D(tris, -0.96, 0.14, 0.14, 2.5, 0.02, acc, glow, 0.96);
      addOctahedronGem3D(tris, 0, -0.62, 0, 0.078, 0.17, 0.078, gem, 0.98);
      break;
    }
    case 'divine_dawn_aureole': {
      // 4. Dawnlight Chakram Wing-Glaive: open split golden-azure petal forks encircling a levitating radiant dual-wing sun chakram!
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.02, y: -1.32, w: 0.005, z: 0.015 },
          { x: s * 0.22, y: -0.86, w: 0.056, z: 0.05 },
          { x: s * 0.16, y: -0.26, w: 0.048, z: 0.046 },
          { x: s * 0.06, y: 0.27, w: 0.045, z: 0.046 },
        ], c1, c2, acc, 0.94);
        addFeatheredWing3D(tris, s, 0.14, 0.72, 0.52, 4, acc, c1, 0.96, 0.08);
      }
      addRingTorus3D(tris, 0, -0.58, 0, 0.27, 0.032, 0.55, c1, glow, 0.98, 14);
      addRingTorus3D(tris, 0, -0.58, 0, 0.27, 0.032, -0.55, glow, acc, 0.98, 14);
      addOctahedronGem3D(tris, 0, -0.58, 0, 0.088, 0.16, 0.088, gem, 0.99);
      break;
    }
    case 'divine_pearl_prism': {
      // 5. Pearl Horizon Moon-Halberd & Refracting Prism Array: wide sweeping pearl crescent axe-head + 4 floating hexagonal diamond mirrors!
      addCurvedSweptBlade(tris, [
        { x: -0.05, y: -1.36, w: 0.004, z: 0.015 },
        { x: -0.05, y: -0.7, w: 0.06, z: 0.052 },
        { x: 0, y: 0.27, w: 0.066, z: 0.056 },
      ], c1, c2, glow, 0.94);
      addCurvedSweptBlade(tris, [
        { x: 0.04, y: -1.24, w: 0.035, z: 0.034 },
        { x: 0.42, y: -0.88, w: 0.115, z: 0.068 },
        { x: 0.32, y: -0.36, w: 0.082, z: 0.054 },
        { x: 0.04, y: -0.14, w: 0.025, z: 0.028 },
      ], c1, gem, acc, 0.97);
      addOctahedronGem3D(tris, -0.28, -0.84, 0, 0.055, 0.14, 0.055, gem, 0.98);
      addOctahedronGem3D(tris, -0.24, -0.42, 0, 0.065, 0.16, 0.065, c2, 0.98);
      addOctahedronGem3D(tris, 0.44, -0.62, 0, 0.055, 0.15, 0.055, gem, 0.98);
      addOctahedronGem3D(tris, 0.28, -0.18, 0, 0.048, 0.12, 0.048, acc, 0.98);
      break;
    }
    case 'divine_auric_twinwing': {
      // 6. Auric Zenith Tri-Spire Royal Crown-Blade: 3 parallel razor spires + triple stacked golden cherub wings!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.38, w: 0.005, z: 0.015 },
        { x: 0, y: -0.82, w: 0.072, z: 0.06 },
        { x: 0, y: 0.27, w: 0.074, z: 0.062 },
      ], c1, c2, [255, 255, 255], 0.95);
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.21, y: -1.12, w: 0.004, z: 0.014 },
          { x: s * 0.2, y: -0.58, w: 0.042, z: 0.04 },
          { x: s * 0.13, y: 0.04, w: 0.026, z: 0.026 },
        ], [255, 255, 255], c1, acc, 0.96);
        addFeatheredWing3D(tris, s, 0.22, 0.72, 0.5, 4, c1, acc, 0.96, 0.1);
        addFeatheredWing3D(tris, s, -0.2, 0.46, 0.34, 3, [255, 255, 255], c1, 0.95, 0.1);
      }
      addOctahedronGem3D(tris, 0, -0.44, 0, 0.078, 0.18, 0.078, gem, 0.99);
      break;
    }
    case 'divine_empyrean_throne': {
      // 7. Apex Empyrean Sovereign Canopy: monumental 6-wing seraph fan + twin intersecting celestial crown halos + blazing diamond star heart!
      addCurvedSweptBlade(tris, [
        { x: 0, y: -1.4, w: 0.005, z: 0.016 },
        { x: 0, y: -0.92, w: 0.1, z: 0.072 },
        { x: 0, y: -0.45, w: 0.082, z: 0.066 },
        { x: 0, y: 0.27, w: 0.088, z: 0.072 },
      ], [255, 255, 255], glow, c2, 0.96);
      for (const s of [-1, 1] as const) {
        addFeatheredWing3D(tris, s, 0.2, 0.88, 0.68, 5, c2, acc, 0.98, 0.08);
        addFeatheredWing3D(tris, s, -0.14, 0.64, 0.48, 4, glow, [255, 255, 255], 0.96, 0.08);
        addFeatheredWing3D(tris, s, -0.48, 0.44, 0.32, 3, [255, 255, 255], c2, 0.96, 0.08);
      }
      addRingTorus3D(tris, 0, -0.44, 0, 0.35, 0.032, 0.48, c2, glow, 0.98, 14);
      addRingTorus3D(tris, 0, -0.44, 0, 0.35, 0.032, -0.48, glow, [255, 255, 255], 0.98, 14);
      addOctahedronGem3D(tris, 0, -0.44, 0, 0.115, 0.22, 0.115, glow, 0.99);
      break;
    }

    // ======================== DEMON (5 TERRIFYING, HORNED & WINGED HELLISH RELICS — ZERO CIRCULAR RINGS!) ========================
    case 'demon_amethyst_horn': {
      // 1. Amethyst Reaper Scythe: vertebrae-spined obsidian haft, horned demon skull neck, bat-wing spurs & colossal hooked violet death-scythe!
      addCurvedSweptBlade(tris, [
        { x: -0.05, y: -1.36, w: 0.008, z: 0.02 },
        { x: -0.1, y: -0.84, w: 0.078, z: 0.068 },
        { x: -0.05, y: -0.26, w: 0.072, z: 0.066 },
        { x: 0, y: 0.27, w: 0.088, z: 0.072 },
      ], c2, hilt, c1, 0.82, true);
      // Sweeping Violet Soul-Scythe Crescent + Wicked Inner Hook Fang
      addCurvedSweptBlade(tris, [
        { x: -0.05, y: -1.22, w: 0.082, z: 0.06 },
        { x: 0.44, y: -1.18, w: 0.16, z: 0.082 },
        { x: 0.82, y: -0.78, w: 0.125, z: 0.064 },
        { x: 0.94, y: -0.26, w: 0.068, z: 0.04 },
        { x: 0.66, y: 0.08, w: 0.005, z: 0.014 },
      ], c1, c2, glow, 0.95, true);
      // Horned Demon Neck & Swept Bat-Wings
      addDemonHorn3D(tris, -1, 0.06, -1.04, 0.44, 0.34, 0.056, hilt, glow, 0.9);
      addDemonBatWing3D(tris, -1, -0.68, 0.48, 0.3, glow, c2, 0.88, 0.06);
      addWingFin3D(tris, 1, -0.78, 0.4, -0.22, 0.04, glow, gem, 0.92, 0.06);
      addChainWrap3D(tris, 0, -0.44, 0.24, 0.68, hilt, c1, 0.86);
      addOctahedronGem3D(tris, 0.08, -1.02, 0.055, 0.098, 0.15, 0.095, gem, 0.97, true);
      break;
    }
    case 'demon_obsidian_fang': {
      // 2. Obsidian Voidfang: jagged devil-horned pitch-black greatsword with gaping split-fang jaw clamping a violet singularity core!
      addCurvedSweptBlade(tris, [
        { x: 0.22, y: -1.4, w: 0.006, z: 0.018 },
        { x: 0.14, y: -0.96, w: 0.115, z: 0.082 },
        { x: 0.04, y: -0.5, w: 0.135, z: 0.09 },
        { x: -0.05, y: -0.06, w: 0.112, z: 0.084 },
        { x: 0, y: 0.27, w: 0.105, z: 0.082 },
      ], c1, c2, gem, 0.56, true);
      // Devil-horn dorsal fangs along spine
      for (let t = 0; t < 5; t++) {
        addWingFin3D(tris, -1, -1.04 + t * 0.24, 0.38, -0.18, 0.036, c2, gem, 0.88, 0.06);
      }
      // Twin Curved Demon Horns cradling glowing Void Singularity
      addDemonHorn3D(tris, -1, 0.08, -0.22, 0.36, 0.32, 0.052, hilt, gem, 0.92);
      addDemonHorn3D(tris, 1, 0.08, -0.22, 0.36, 0.32, 0.052, hilt, gem, 0.92);
      addWingFin3D(tris, 1, -0.58, 0.44, 0.26, 0.042, hilt, glow, 0.84, 0.06);
      addOctahedronGem3D(tris, 0.02, -0.48, 0.055, 0.082, 0.16, 0.082, gem, 0.98, true);
      addOctahedronGem3D(tris, 0.12, -0.9, 0.045, 0.058, 0.12, 0.058, gem, 0.95, true);
      break;
    }
    case 'demon_scarlet_reaver': {
      // 3. Scarlet Bloodreaver: brutal spiked demon executioner cleaver with ram-horns, magma fissure spine & blood-crimson jaw hooks!
      addCurvedSweptBlade(tris, [
        { x: -0.16, y: -1.36, w: 0.014, z: 0.024 },
        { x: 0.14, y: -0.92, w: 0.27, z: 0.12 },
        { x: -0.08, y: -0.46, w: 0.26, z: 0.122 },
        { x: 0.06, y: -0.04, w: 0.19, z: 0.105 },
        { x: 0, y: 0.27, w: 0.155, z: 0.098 },
      ], c1, c2, gem, 0.9, true);
      // Jagged Magma Core Spine & Sweeping Demon Ram-Horns
      addBox3D(tris, 0, -0.48, 0, 0.036, 0.62, 0.125, gem, 0.96, true);
      addDemonHorn3D(tris, -1, 0.1, -0.84, 0.42, 0.3, 0.058, c2, gem, 0.94);
      addWingFin3D(tris, 1, -1.06, 0.52, -0.26, 0.052, c1, gem, 0.95, 0.12);
      for (let b = 0; b < 4; b++) {
        addWingFin3D(tris, 1, -0.74 + b * 0.22, 0.44, 0.2, 0.044, gem, glow, 0.92, 0.13);
      }
      addWingFin3D(tris, -1, -0.42, 0.5, 0.3, 0.048, hilt, c1, 0.9, 0.12);
      addOctahedronGem3D(tris, 0, -0.44, 0.09, 0.115, 0.2, 0.11, gem, 0.98, true);
      break;
    }
    case 'demon_nightshade_chain': {
      // 4. Nightshade Chain-Glaive: twin barbed demon harpoon jaws bound in heavy dark-iron chains with swept bat-wing blades!
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.24, y: -1.36, w: 0.008, z: 0.02 },
          { x: s * 0.3, y: -0.88, w: 0.118, z: 0.084 },
          { x: s * 0.15, y: -0.34, w: 0.084, z: 0.072 },
          { x: s * 0.06, y: 0.27, w: 0.078, z: 0.07 },
        ], c1, c2, glow, 0.84, true);
        addWingFin3D(tris, s, -0.98, 0.48, -0.28, 0.046, glow, gem, 0.94, 0.18);
        addDemonBatWing3D(tris, s, -0.46, 0.46, 0.26, glow, c2, 0.9, 0.12);
      }
      addBox3D(tris, 0, -0.48, 0, 0.048, 0.74, 0.048, gem, 0.97, true);
      addChainWrap3D(tris, 0, -0.78, 0.28, 0.75, hilt, glow, 0.92);
      addChainWrap3D(tris, 0, -0.26, 0.3, -0.75, c2, glow, 0.94);
      addOctahedronGem3D(tris, 0, -0.52, 0, 0.12, 0.21, 0.12, gem, 0.98, true);
      break;
    }
    case 'demon_helllord_sovereign': {
      // 5. Helllord Sovereign (#1 Demon Greatblade): fractured obsidian demon jaws, massive ribbed bat-demon wings, curved Overlord horns & blazing magma heart!
      addBox3D(tris, 0, -0.52, 0, 0.05, 0.82, 0.05, gem, 0.98, true);
      for (const s of [-1, 1] as const) {
        addCurvedSweptBlade(tris, [
          { x: s * 0.06, y: -1.38, w: 0.012, z: 0.024 },
          { x: s * 0.26, y: -0.9, w: 0.125, z: 0.096 },
          { x: s * 0.2, y: -0.28, w: 0.115, z: 0.094 },
          { x: s * 0.1, y: 0.27, w: 0.1, z: 0.09 },
        ], c1, hilt, c2, 0.62, true);
        addDemonBatWing3D(tris, s, 0.12, 0.82, 0.56, gem, c2, 0.92, 0.1);
        addDemonBatWing3D(tris, s, -0.36, 0.6, 0.34, c2, hilt, 0.88, 0.12);
        addDemonHorn3D(tris, s, 0.14, -0.76, 0.4, 0.32, 0.054, c2, gem, 0.94);
      }
      addChainWrap3D(tris, 0, -0.66, 0.32, 0.62, hilt, c2, 0.9);
      addChainWrap3D(tris, 0, -0.26, 0.36, -0.64, c2, hilt, 0.92);
      addOctahedronGem3D(tris, 0, -0.48, 0, 0.14, 0.24, 0.14, gem, 0.99, true);
      break;
    }
  }

  // ============================================================================
  // 2. UNIQUE CROSSGUARD ARCHITECTURE
  // ============================================================================
  switch (recipe.guard) {
    case 'bar': {
      addBox3D(tris, 0, 0.3, 0, 0.28, 0.052, 0.075, guardColor, emissive);
      addOctahedronGem3D(tris, -0.29, 0.3, 0, 0.055, 0.065, 0.055, acc, 0.45);
      addOctahedronGem3D(tris, 0.29, 0.3, 0, 0.055, 0.065, 0.055, acc, 0.45);
      break;
    }
    case 'disc': {
      addBox3D(tris, 0, 0.3, 0, 0.26, 0.062, 0.11, guardColor, emissive);
      addRingTorus3D(tris, 0, 0.3, 0, 0.2, 0.035, 1.35, guardColor, acc, emissive + 0.1, 12);
      break;
    }
    case 'slab': {
      addBox3D(tris, 0, 0.3, 0, 0.34, 0.078, 0.098, guardColor, emissive);
      addBox3D(tris, -0.34, 0.3, 0, 0.05, 0.105, 0.11, acc, emissive + 0.1);
      addBox3D(tris, 0.34, 0.3, 0, 0.05, 0.105, 0.11, acc, emissive + 0.1);
      break;
    }
    case 'knuckle': {
      // Asymmetric swept rapier parrying guard & bow down to pommel
      addBox3D(tris, 0, 0.3, 0, 0.24, 0.044, 0.07, guardColor, emissive);
      addBox3D(tris, 0.22, 0.56, 0, 0.032, 0.26, 0.032, acc, emissive + 0.1);
      addWingFin3D(tris, -1, 0.29, 0.34, -0.14, 0.038, acc, c2, emissive + 0.1);
      break;
    }
    case 'v_horn': {
      addBox3D(tris, 0, 0.3, 0, 0.22, 0.055, 0.08, guardColor, emissive);
      addWingFin3D(tris, -1, 0.3, 0.44, 0.22, 0.048, guardColor, acc, emissive + 0.15);
      addWingFin3D(tris, 1, 0.3, 0.44, 0.22, 0.048, guardColor, acc, emissive + 0.15);
      break;
    }
    case 'd_ring': {
      addBox3D(tris, 0, 0.3, 0, 0.24, 0.048, 0.08, guardColor, emissive);
      // Curved D-knuckle bow enclosing grip side
      addBox3D(tris, -0.21, 0.56, 0, 0.035, 0.28, 0.04, guardColor, emissive);
      addBox3D(tris, -0.1, 0.84, 0, 0.11, 0.03, 0.04, guardColor, emissive);
      break;
    }
    case 'crescent': {
      addWingFin3D(tris, -1, 0.32, 0.42, -0.18, 0.045, guardColor, acc, emissive + 0.15);
      addWingFin3D(tris, 1, 0.32, 0.42, -0.18, 0.045, guardColor, acc, emissive + 0.15);
      break;
    }
    case 'tsuba': {
      // Classic thick octagonal samurai tsuba guard
      addRingTorus3D(tris, 0, 0.3, 0, 0.22, 0.05, 1.38, guardColor, acc, emissive + 0.1, 8);
      addBox3D(tris, 0, 0.3, 0, 0.16, 0.038, 0.15, c2, emissive);
      break;
    }
    case 'winged': {
      addBox3D(tris, 0, 0.3, 0, 0.26, 0.052, 0.075, guardColor, emissive);
      addWingFin3D(tris, -1, 0.28, 0.5, 0.24, 0.048, acc, glow, emissive + 0.22);
      addWingFin3D(tris, 1, 0.28, 0.5, 0.24, 0.048, acc, glow, emissive + 0.22);
      break;
    }
    case 'trident': {
      addBox3D(tris, 0, 0.3, 0, 0.34, 0.052, 0.075, guardColor, emissive);
      addWingFin3D(tris, -1, 0.26, 0.38, 0.28, 0.042, acc, glow, emissive + 0.2, 0.26);
      addWingFin3D(tris, 1, 0.26, 0.38, 0.28, 0.042, acc, glow, emissive + 0.2, 0.26);
      break;
    }
    case 'gear': {
      addRingTorus3D(tris, 0, 0.3, 0, 0.24, 0.045, 0.1, guardColor, acc, emissive + 0.15, 10);
      for (let g = 0; g < 6; g++) {
        const a = (g / 6) * Math.PI * 2;
        addBox3D(tris, Math.cos(a) * 0.28, 0.3 + Math.sin(a) * 0.28, 0, 0.045, 0.045, 0.04, acc, emissive + 0.2);
      }
      break;
    }
    case 'crown': {
      addBox3D(tris, 0, 0.32, 0, 0.3, 0.058, 0.088, guardColor, emissive + 0.12);
      addWingFin3D(tris, -1, 0.25, 0.36, 0.26, 0.044, acc, glow, emissive + 0.22, 0.14);
      addWingFin3D(tris, 1, 0.25, 0.36, 0.26, 0.044, acc, glow, emissive + 0.22, 0.14);
      break;
    }
    case 'dragon': {
      addBox3D(tris, 0, 0.3, 0, 0.28, 0.06, 0.095, c2, emissive + 0.1);
      addWingFin3D(tris, -1, 0.32, 0.44, -0.18, 0.05, glow, c2, emissive + 0.2);
      addWingFin3D(tris, 1, 0.32, 0.44, -0.18, 0.05, glow, c2, emissive + 0.2);
      addWingFin3D(tris, -1, 0.24, 0.32, 0.22, 0.04, acc, glow, emissive + 0.2);
      addWingFin3D(tris, 1, 0.24, 0.32, 0.22, 0.04, acc, glow, emissive + 0.2);
      break;
    }
    case 'halo_orbit': {
      addBox3D(tris, 0, 0.3, 0, 0.3, 0.045, 0.072, guardColor, emissive + 0.18);
      addRingTorus3D(tris, 0, 0.3, 0, 0.34, 0.028, 0.95, glow, acc, 0.85, 14);
      break;
    }
    case 'spiked_star': {
      addBox3D(tris, 0, 0.3, 0, 0.34, 0.058, 0.085, guardColor, emissive + 0.15);
      addWingFin3D(tris, -1, 0.28, 0.46, 0.16, 0.044, glow, acc, emissive + 0.2);
      addWingFin3D(tris, 1, 0.28, 0.46, 0.16, 0.044, glow, acc, emissive + 0.2);
      addWingFin3D(tris, -1, 0.34, 0.32, -0.16, 0.036, acc, c2, emissive + 0.16);
      addWingFin3D(tris, 1, 0.34, 0.32, -0.16, 0.036, acc, c2, emissive + 0.16);
      break;
    }
    case 'demon_horned_skull': {
      // Sculpted obsidian demon skull-crown crossguard with curved sweeping devil horns, eye embers & downward jaw fangs!
      addBox3D(tris, 0, 0.31, 0, 0.2, 0.105, 0.11, hilt, 0.72, true);
      addBox3D(tris, -0.07, 0.29, 0.095, 0.038, 0.028, 0.025, gem, 0.98, true);
      addBox3D(tris, 0.07, 0.29, 0.095, 0.038, 0.028, 0.025, gem, 0.98, true);
      addDemonHorn3D(tris, -1, 0.14, 0.3, 0.44, 0.34, 0.068, hilt, glow, 0.92);
      addDemonHorn3D(tris, 1, 0.14, 0.3, 0.44, 0.34, 0.068, hilt, glow, 0.92);
      addWingFin3D(tris, -1, 0.39, 0.22, -0.16, 0.034, c2, gem, 0.88, 0.09);
      addWingFin3D(tris, 1, 0.39, 0.22, -0.16, 0.034, c2, gem, 0.88, 0.09);
      break;
    }
    case 'demon_bat_wings': {
      // Sweeping dark obsidian bat-wing guard with curved devil-horns & jagged downward spurs!
      addBox3D(tris, 0, 0.3, 0, 0.22, 0.07, 0.09, hilt, 0.74, true);
      addDemonBatWing3D(tris, -1, 0.29, 0.62, 0.34, glow, c2, 0.9, 0.1);
      addDemonBatWing3D(tris, 1, 0.29, 0.62, 0.34, glow, c2, 0.9, 0.1);
      addDemonHorn3D(tris, -1, 0.12, 0.31, 0.32, 0.22, 0.05, c2, gem, 0.9);
      addDemonHorn3D(tris, 1, 0.12, 0.31, 0.32, 0.22, 0.05, c2, gem, 0.9);
      break;
    }
  }

  // Center Cut-Crystal Guard Gem
  addOctahedronGem3D(tris, 0, 0.3, 0.072, 0.085, 0.095, 0.075, gem, 0.72, isDemon);
  addOctahedronGem3D(tris, 0, 0.3, -0.072, 0.075, 0.085, 0.065, gem, 0.65, isDemon);

  // ============================================================================
  // 3. HILT GRIP & UNIQUE POMMEL
  // ============================================================================
  addBox3D(tris, 0, 0.55, 0, 0.048, 0.21, 0.048, hilt, 0.14);
  for (let r = 0; r < 3; r++) {
    addBox3D(tris, 0, 0.43 + r * 0.11, 0, 0.062, 0.02, 0.062, acc, 0.38);
  }
  addBox3D(tris, 0, 0.78, 0, 0.082, 0.034, 0.072, guardColor, emissive);

  if (arch !== 'double_glaive') {
    switch (recipe.pommel) {
      case 'gem':
        addOctahedronGem3D(tris, 0, 0.89, 0, 0.085, 0.095, 0.085, gem, 0.72);
        break;
      case 'sphere':
        addBox3D(tris, 0, 0.87, 0, 0.095, 0.075, 0.095, guardColor, emissive);
        break;
      case 'hammer':
        addBox3D(tris, 0, 0.87, 0, 0.14, 0.058, 0.09, guardColor, emissive);
        break;
      case 'ring':
        addRingTorus3D(tris, 0, 0.9, 0, 0.1, 0.026, 0, guardColor, acc, emissive + 0.15, 10);
        break;
      case 'crescent':
        addWingFin3D(tris, -1, 0.85, 0.2, -0.1, 0.032, acc, guardColor, emissive + 0.15, 0.02);
        addWingFin3D(tris, 1, 0.85, 0.2, -0.1, 0.032, acc, guardColor, emissive + 0.15, 0.02);
        break;
      case 'spike':
        addCurvedSweptBlade(tris, [
          { x: 0, y: 0.81, w: 0.085, z: 0.08 },
          { x: 0, y: 1.03, w: 0.006, z: 0.014 },
        ], guardColor, c2, glow, emissive + 0.15);
        break;
      case 'crown':
        addBox3D(tris, 0, 0.86, 0, 0.11, 0.045, 0.085, guardColor, emissive + 0.12);
        addOctahedronGem3D(tris, 0, 0.96, 0, 0.075, 0.085, 0.075, gem, 0.82);
        break;
      case 'star':
        addOctahedronGem3D(tris, 0, 0.9, 0, 0.11, 0.11, 0.09, glow, 0.86);
        addWingFin3D(tris, -1, 0.9, 0.18, 0, 0.026, acc, glow, 0.8, 0.04);
        addWingFin3D(tris, 1, 0.9, 0.18, 0, 0.026, acc, glow, 0.8, 0.04);
        break;
      case 'demon_talons':
        addOctahedronGem3D(tris, 0, 0.9, 0, 0.085, 0.1, 0.085, gem, 0.92, true);
        addWingFin3D(tris, -1, 0.85, 0.24, -0.16, 0.038, hilt, glow, 0.88, 0.03);
        addWingFin3D(tris, 1, 0.85, 0.24, -0.16, 0.038, hilt, glow, 0.88, 0.03);
        addCurvedSweptBlade(tris, [
          { x: 0, y: 0.88, w: 0.055, z: 0.05 },
          { x: 0, y: 1.06, w: 0.005, z: 0.012 },
        ], c2, hilt, gem, 0.9, true);
        break;
    }
  }

  const out =
    centerPivot === 'grip'
      ? tris.map((t) => ({
          color: t.color,
          emissive: t.emissive,
          v: [
            { x: t.v[0].x, y: t.v[0].y - 0.54, z: t.v[0].z },
            { x: t.v[1].x, y: t.v[1].y - 0.54, z: t.v[1].z },
            { x: t.v[2].x, y: t.v[2].y - 0.54, z: t.v[2].z },
          ] as [Vec3, Vec3, Vec3],
        }))
      : tris;

  MESH_CACHE.set(key, out);
  return out;
}
