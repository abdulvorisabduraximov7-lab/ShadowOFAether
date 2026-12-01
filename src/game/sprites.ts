import type { BossKind, CollectibleKind, EnemyKind, WorldTheme } from './types';

const cache = new Map<string, HTMLCanvasElement>();

type Px = (x: number, y: number, color: string) => void;
type Rect = (x: number, y: number, w: number, h: number, color: string) => void;
type Line = (x0: number, y0: number, x1: number, y1: number, color: string) => void;
type Ellipse = (cx: number, cy: number, rx: number, ry: number, color: string) => void;
type DitherRect = (x: number, y: number, w: number, h: number, c1: string, c2?: string) => void;

// Limited, Hue-Shifted Modern HD Pixel Art Palettes (zero pure #000000)
export const HERO_PAL = {
  // Selective outlines (crisp dark navy-indigo on shadow, cool slate-cyan on light)
  outLight: '#283b63',
  outShadow: '#0b0e1e',
  outGold: '#6b3410',
  outCrystal: '#0369a1',
  // Spiky Dark Navy-Indigo Hair (matches aetherblade_hero_sheet.png)
  hairDeep: '#0c1024',
  hairMid: '#182142',
  hairLight: '#293a6b',
  hairSpec: '#465e9e',
  // Skin (warm peach shading + crisp form contrast)
  skinAo: '#b8624d',
  skinShadow: '#e08d68',
  skinMid: '#fdb88a',
  skinLight: '#ffe4cc',
  // Flowing Teal-Cyan Cape & Scarf
  capeAo: '#072a38',
  capeShadow: '#0d4e66',
  capeMid: '#0e7490',
  capeLight: '#06b6d4',
  capeFold: '#22d3ee',
  capeRim: '#67e8f9',
  capeRimBright: '#cffafe',
  // Charcoal-Slate Jerkin, Straps & Steel Greaves
  tunicDark: '#161b2e',
  tunicMid: '#28324d',
  tunicLight: '#435275',
  tunicRim: '#64748b',
  // Brown Leather Boots, Belt & Gauntlets
  goldAo: '#3d1c0a',
  goldShadow: '#693412',
  goldMid: '#9a521d',
  goldLight: '#c97932',
  goldSpec: '#fbbf24',
  // Steel Broadsword & Glowing Cyan Aether Crystal
  bladeDark: '#475569',
  bladeMid: '#94a3b8',
  bladeLight: '#e2e8f0',
  bladeSpec: '#ffffff',
  crysDeep: '#0284c7',
  crysMid: '#0ea5e9',
  crysLight: '#38bdf8',
  crysBright: '#bae6fd',
  crysCore: '#ffffff',
};

function buildShadedSprite(
  key: string,
  w: number,
  h: number,
  selOutResolver: (neighborColor: string, isLightSide: boolean) => string,
  draw: (helpers: {
    px: Px;
    rect: Rect;
    line: Line;
    ellipse: Ellipse;
    dither: DitherRect;
  }) => void,
  flipX = false
): HTMLCanvasElement {
  const fullKey = `${key}:${flipX ? 'L' : 'R'}`;
  const existing = cache.get(fullKey);
  if (existing) return existing;

  const grid: (string | null)[][] = Array.from({ length: h }, () => Array(w).fill(null));

  const px: Px = (x, y, color) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 1 && ix < w - 1 && iy >= 1 && iy < h - 1) {
      grid[iy][ix] = color;
    }
  };

  const rect: Rect = (x, y, rw, rh, color) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + rw);
    const y1 = Math.round(y + rh);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        px(xx, yy, color);
      }
    }
  };

  const line: Line = (x0, y0, x1, y1, color) => {
    let ix0 = Math.round(x0);
    let iy0 = Math.round(y0);
    const ix1 = Math.round(x1);
    const iy1 = Math.round(y1);
    const dx = Math.abs(ix1 - ix0);
    const dy = Math.abs(iy1 - iy0);
    const sx = ix0 < ix1 ? 1 : -1;
    const sy = iy0 < iy1 ? 1 : -1;
    let err = dx - dy;
    while (true) {
      px(ix0, iy0, color);
      if (ix0 === ix1 && iy0 === iy1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        ix0 += sx;
      }
      if (e2 < dx) {
        err += dx;
        iy0 += sy;
      }
    }
  };

  const ellipse: Ellipse = (cx, cy, rx, ry, color) => {
    const minX = Math.floor(cx - rx);
    const maxX = Math.ceil(cx + rx);
    const minY = Math.floor(cy - ry);
    const maxY = Math.ceil(cy + ry);
    for (let y = minY; y <= maxY; y++) {
      for (let x = minX; x <= maxX; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          px(x, y, color);
        }
      }
    }
  };

  const dither: DitherRect = (x, y, dw, dh, c1, c2) => {
    const x0 = Math.round(x);
    const y0 = Math.round(y);
    const x1 = Math.round(x + dw);
    const y1 = Math.round(y + dh);
    for (let yy = y0; yy < y1; yy++) {
      for (let xx = x0; xx < x1; xx++) {
        if ((xx + yy) % 2 === 0) px(xx, yy, c1);
        else if (c2) px(xx, yy, c2);
      }
    }
  };

  draw({ px, rect, line, ellipse, dither });

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Pass 1: Selective Outline (hue-shifted dark local colors, lighter on top-left lit edges)
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (grid[y][x] !== null) continue;
        const rightCol = x < w - 1 ? grid[y][x + 1] : null;
        const downCol = y < h - 1 ? grid[y + 1][x] : null;
        const leftCol = x > 0 ? grid[y][x - 1] : null;
        const upCol = y > 0 ? grid[y - 1][x] : null;

        const neighbor = rightCol || downCol || leftCol || upCol;
        if (!neighbor) continue;

        const isLightSide = Boolean(rightCol || downCol) && !(leftCol && upCol);
        ctx.fillStyle = selOutResolver(neighbor, isLightSide);
        const drawX = flipX ? w - 1 - x : x;
        ctx.fillRect(drawX, y, 1, 1);
      }
    }

    // Pass 2: Shaded interior pixels
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        const drawX = flipX ? w - 1 - x : x;
        ctx.fillRect(drawX, y, 1, 1);
      }
    }
  }

  cache.set(fullKey, canvas);
  return canvas;
}

function heroSelOut(neighbor: string, isLightSide: boolean): string {
  if (
    neighbor === HERO_PAL.crysCore ||
    neighbor === HERO_PAL.crysBright ||
    neighbor === HERO_PAL.crysLight ||
    neighbor === HERO_PAL.crysMid ||
    neighbor === HERO_PAL.capeRimBright
  ) {
    return isLightSide ? HERO_PAL.crysDeep : HERO_PAL.outCrystal;
  }
  if (
    neighbor === HERO_PAL.goldSpec ||
    neighbor === HERO_PAL.goldLight ||
    neighbor === HERO_PAL.goldMid
  ) {
    return isLightSide ? HERO_PAL.outGold : HERO_PAL.outShadow;
  }
  return isLightSide ? HERO_PAL.outLight : HERO_PAL.outShadow;
}

// ============================================================================
// HERO SPRITES (44x40 Sculpted Modern HD Pixel Art - Kael + Aether Broadsword)
// Matched to aetherblade_hero_sheet.png: spiky dark-indigo hair, teal-cyan
// flowing cape, charcoal tunic, leather gauntlets/boots, silver crystal blade.
// ============================================================================
export type HeroAnimState =
  | 'idle'
  | 'run'
  | 'jump'
  | 'double_jump'
  | 'fall'
  | 'wall'
  | 'dash'
  | 'sword_slash'
  | 'cast'
  | 'cast_bolt'
  | 'cast_shield'
  | 'cast_burst'
  | 'plunge'
  | 'hurt';

export const HERO_FRAME_COUNTS: Record<HeroAnimState, number> = {
  idle: 6,
  run: 8,
  jump: 3,
  double_jump: 2,
  fall: 3,
  wall: 2,
  dash: 4,
  sword_slash: 4,
  cast: 4,
  cast_bolt: 4,
  cast_shield: 5,
  cast_burst: 6,
  plunge: 2,
  hurt: 3,
};

export function getHeroSprite(
  state: HeroAnimState,
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const normState: HeroAnimState =
    state === 'cast' ? 'cast_bolt' : state === 'fall' ? 'jump' : state;
  const maxF = HERO_FRAME_COUNTS[normState] ?? 4;
  const f = state === 'fall' ? 2 : ((frame % maxF) + maxF) % maxF;

  return buildShadedSprite(
    `hero_blade_hd_v3_${normState}_${f}`,
    44,
    40,
    heroSelOut,
    ({ px, rect, line, ellipse, dither }) => {
      let bob = 0;
      let lean = 0;
      let capeLift = 0;
      let swordMode: 'ready' | 'run' | 'up_diag' | 'vertical' | 'windup' | 'cleave' | 'recoil' = 'ready';
      let crystalFlare = 0;

      if (normState === 'idle') {
        bob = [0, 0, 1, 1, 1, 0][f];
        capeLift = [0, 1, 1, 0, -1, 0][f];
        crystalFlare = 0;
        swordMode = 'ready';
      } else if (normState === 'run') {
        bob = [0, 1, 0, -1, 0, 1, 0, -1][f];
        lean = [1, 2, 2, 1, 1, 2, 2, 1][f];
        capeLift = [-2, -1, 0, 1, 0, -1, -2, -2][f];
        swordMode = 'run';
      } else if (normState === 'jump') {
        bob = [2, -1, 0][f];
        lean = [1, 1, 0][f];
        capeLift = [1, -3, -4][f];
        swordMode = f <= 1 ? 'up_diag' : 'ready';
      } else if (normState === 'double_jump') {
        bob = [0, -2][f];
        lean = [2, 2][f];
        capeLift = [-3, -4][f];
        swordMode = 'up_diag';
        crystalFlare = 0;
      } else if (normState === 'dash') {
        bob = [1, 0, 0, 0][f];
        lean = [2, 4, 4, 2][f];
        capeLift = [-3, -5, -4, -2][f];
        swordMode = f === 1 || f === 2 ? 'cleave' : 'run';
        crystalFlare = f === 1 || f === 2 ? 2 : 1;
      } else if (normState === 'sword_slash') {
        // 0: windup guard -> 1: wide lunge cleave -> 2: extended follow-through -> 3: snap recover
        bob = [1, 1, 0, 0][f];
        lean = [-1, 3, 4, 2][f];
        capeLift = [1, -3, -4, -1][f];
        swordMode = f === 0 ? 'windup' : f === 1 || f === 2 ? 'cleave' : 'ready';
        crystalFlare = f === 1 || f === 2 ? 2 : 1;
      } else if (normState === 'cast_bolt') {
        bob = [0, 0, -1, 0][f];
        lean = [0, 2, 3, 1][f];
        capeLift = [-1, -2, -3, 0][f];
        swordMode = f === 0 ? 'vertical' : 'cleave';
        crystalFlare = f === 1 || f === 2 ? 2 : 1;
      } else if (normState === 'cast_shield') {
        bob = [1, 0, -1, -1, 0][f];
        lean = [0, 0, 1, 1, 0][f];
        capeLift = [0, -2, -3, -2, -1][f];
        swordMode = 'vertical';
        crystalFlare = f >= 1 && f <= 3 ? 2 : 1;
      } else if (normState === 'cast_burst') {
        bob = [2, 1, -1, -2, -1, 0][f];
        lean = [-1, 0, 1, 2, 1, 0][f];
        capeLift = [1, -2, -4, -5, -3, -1][f];
        swordMode = 'vertical';
        crystalFlare = f >= 2 && f <= 4 ? 2 : 1;
      } else if (normState === 'hurt') {
        bob = [0, -1, 1][f];
        lean = [-2, -3, -1][f];
        capeLift = [2, 3, 1][f];
        swordMode = 'recoil';
      } else if (normState === 'wall') {
        bob = f === 1 ? 1 : 0;
        lean = -1;
        capeLift = -2;
        swordMode = 'up_diag';
      }

      // Shift anchor by +1px so hero sits centered at x=21 inside 44x40 canvas
      const cx = 8 + lean;
      const cy = 14 + bob;
      const capeWave =
        normState === 'idle'
          ? [0, 1, 1, 0, -1, 0][f]
          : normState === 'run'
          ? [-1, 0, 1, 1, 0, -1, -1, 0][f]
          : 0;

      // 1. Flowing Teal-Cyan Cape (behind shoulders & blowing dynamically in wind)
      for (let row = 0; row < 15; row++) {
        const spread = Math.floor(row * 0.56);
        const shiftX = Math.floor((capeLift * row) / 13) + (row > 7 ? capeWave : 0);
        const rx0 = Math.max(2, cx + 4 - spread + shiftX);
        const rx1 = cx + 11;
        for (let x = rx0; x <= rx1; x++) {
          const foldWave = (x + Math.floor(row * 0.55) + (normState === 'run' ? f : 0)) % 5;
          let col = HERO_PAL.capeMid;
          if (row < 3 && x > cx + 6) col = HERO_PAL.capeAo;
          else if (foldWave === 0) col = HERO_PAL.capeShadow;
          else if (foldWave === 1 && row > 3) col = HERO_PAL.capeAo;
          else if (x - rx0 <= 2 && row < 12) col = HERO_PAL.capeLight;
          else if (x - rx0 === 1 && row < 9) col = HERO_PAL.capeFold;
          px(x, cy + row, col);
        }
        // Bright cyan rim along flowing edge
        px(
          rx0,
          cy + row,
          crystalFlare >= 2 && row < 9
            ? HERO_PAL.crysCore
            : row > 10
            ? HERO_PAL.capeRimBright
            : HERO_PAL.capeRim
        );
      }
      // Jagged notched cape hem silhouette
      line(cx - 1 + capeWave, cy + 14 + Math.min(1, capeLift), cx + 6, cy + 14, HERO_PAL.capeLight);
      px(cx + capeWave, cy + 15 + Math.min(1, capeLift), HERO_PAL.capeShadow);

      // 2. Sculpted Charcoal Trousers & Folded-Cuff Brown Leather Boots
      if (normState === 'run') {
        const stride = [
          [-5, 4],
          [-3, 3],
          [-1, 1],
          [2, -2],
          [5, -4],
          [3, -3],
          [1, -1],
          [-2, 2],
        ][f];
        const liftA = f === 2 || f === 3 ? -1 : 0;
        const liftB = f === 6 || f === 7 ? -1 : 0;

        line(18 + lean, 26 + bob, 17 + stride[1] + lean, 31 + liftB, HERO_PAL.tunicDark);
        line(19 + lean, 26 + bob, 18 + stride[1] + lean, 31 + liftB, HERO_PAL.tunicMid);
        rect(16 + stride[1] + lean, 30 + liftB, 4, 4, HERO_PAL.goldShadow);
        rect(17 + stride[1] + lean, 31 + liftB, 3, 2, HERO_PAL.goldMid);

        line(20 + lean, 26 + bob, 20 + stride[0] + lean, 31 + liftA, HERO_PAL.tunicMid);
        line(21 + lean, 26 + bob, 21 + stride[0] + lean, 31 + liftA, HERO_PAL.tunicLight);
        rect(19 + stride[0] + lean, 30 + liftA, 5, 4, HERO_PAL.goldMid);
        rect(20 + stride[0] + lean, 30 + liftA, 3, 2, HERO_PAL.goldLight);
        px(23 + stride[0] + lean, 32 + liftA, HERO_PAL.goldLight);
      } else if (normState === 'sword_slash' && (f === 1 || f === 2)) {
        // Wide hero lunge stance (like aetherblade_hero_sheet bottom-left!)
        line(18 + lean, 26 + bob, 12 + lean, 32, HERO_PAL.tunicDark);
        rect(10 + lean, 31, 4, 3, HERO_PAL.goldShadow);
        line(22 + lean, 26 + bob, 26 + lean, 32, HERO_PAL.tunicLight);
        rect(25 + lean, 30, 5, 4, HERO_PAL.goldMid);
        rect(26 + lean, 30, 3, 2, HERO_PAL.goldLight);
      } else if (normState === 'double_jump') {
        const tuck = f === 0 ? 1 : -1;
        rect(15 + lean, 23 + tuck, 4, 4, HERO_PAL.tunicDark);
        rect(14 + lean, 26 + tuck, 4, 4, HERO_PAL.goldShadow);
        rect(20 + lean, 22 + tuck, 4, 4, HERO_PAL.tunicLight);
        rect(21 + lean, 25 + tuck, 4, 4, HERO_PAL.goldLight);
        dither(15 + lean, 29 + tuck, 9, f === 1 ? 4 : 2, HERO_PAL.crysLight);
      } else if (normState === 'jump') {
        if (f === 0) {
          rect(16 + lean, 27, 4, 4, HERO_PAL.tunicDark);
          rect(15 + lean, 30, 5, 4, HERO_PAL.goldShadow);
          rect(21 + lean, 27, 4, 4, HERO_PAL.tunicLight);
          rect(21 + lean, 30, 5, 4, HERO_PAL.goldMid);
        } else if (f === 1) {
          rect(16 + lean, 25, 4, 4, HERO_PAL.tunicDark);
          rect(15 + lean, 28, 4, 4, HERO_PAL.goldShadow);
          rect(21 + lean, 23, 4, 5, HERO_PAL.tunicLight);
          rect(22 + lean, 27, 4, 4, HERO_PAL.goldLight);
        } else {
          rect(17, 26, 3, 6, HERO_PAL.tunicDark);
          rect(16, 31, 4, 3, HERO_PAL.goldShadow);
          rect(21, 25, 3, 7, HERO_PAL.tunicLight);
          rect(21, 31, 5, 3, HERO_PAL.goldLight);
        }
      } else if (normState === 'dash') {
        rect(14 + lean, 26 + bob, 5, 4, HERO_PAL.tunicDark);
        rect(12 + lean, 29 + bob, 4, 4, HERO_PAL.goldShadow);
        rect(20 + lean, 24 + bob, 5, 5, HERO_PAL.tunicLight);
        rect(22 + lean, 28 + bob, 4, 4, HERO_PAL.goldLight);
        if (f === 1 || f === 2) dither(10 + lean, 27 + bob, 6, 4, HERO_PAL.crysLight);
      } else if (normState === 'hurt') {
        rect(15 + lean, 26 + bob, 4, 5, HERO_PAL.tunicDark);
        rect(14 + lean, 30 + bob, 4, 4, HERO_PAL.goldShadow);
        rect(20 + lean, 25 + bob, 4, 5, HERO_PAL.tunicLight);
        rect(21 + lean, 29 + bob, 4, 4, HERO_PAL.goldMid);
      } else {
        rect(17 + Math.floor(lean * 0.5), 26 + bob, 3, 5 - bob, HERO_PAL.tunicDark);
        rect(16 + Math.floor(lean * 0.5), 30, 4, 4, HERO_PAL.goldShadow);
        px(17 + Math.floor(lean * 0.5), 30, HERO_PAL.goldMid);

        rect(21 + lean, 26 + bob, 3, 5 - bob, HERO_PAL.tunicMid);
        rect(21 + lean, 27 + bob, 2, 4 - bob, HERO_PAL.tunicLight);
        rect(21 + lean, 30, 5, 4, HERO_PAL.goldMid);
        rect(22 + lean, 30, 3, 2, HERO_PAL.goldLight);
      }

      // 3. Charcoal-Slate Tunic, Diagonal Leather Strap & Draped Teal Shoulder Scarf
      const tx = 16 + lean;
      const ty = 15 + bob;
      ellipse(tx + 4.5, ty + 5, 4.8, 5.5, HERO_PAL.tunicDark);
      ellipse(tx + 3.8, ty + 4, 3.6, 4.2, HERO_PAL.tunicMid);
      rect(tx + 2, ty + 2, 3, 3, HERO_PAL.tunicLight);
      // Tunic hem split + belt + buckle
      rect(tx + 1, ty + 9, 8, 2, HERO_PAL.tunicMid);
      rect(tx + 1, ty + 7, 8, 2, HERO_PAL.goldShadow);
      rect(tx + 2, ty + 7, 5, 1, HERO_PAL.goldLight);
      rect(tx + 4, ty + 7, 2, 2, HERO_PAL.bladeLight);
      // Diagonal chest belt strap
      line(tx + 1, ty + 2, tx + 7, ty + 7, HERO_PAL.goldMid);
      px(tx + 4, ty + 4, HERO_PAL.goldLight);

      // Draped Teal-Cyan Scarf Collar around Neck & Shoulders
      ellipse(tx + 4, ty + 1, 5, 2.2, HERO_PAL.capeMid);
      rect(tx + 1, ty, 6, 2, HERO_PAL.capeLight);
      rect(tx + 2, ty, 4, 1, HERO_PAL.capeFold);
      px(tx + 1, ty + 1, HERO_PAL.capeRim);

      // 4. Head, Expressive Fierce Eyes & Layered Spiky Dark-Indigo Hair
      const hx = 16 + lean;
      const hy = 5 + bob;
      rect(hx + 3, hy + 9, 4, 2, HERO_PAL.skinAo);
      ellipse(hx + 5, hy + 6, 3.8, 3.6, HERO_PAL.skinMid);
      ellipse(hx + 4, hy + 5, 2.4, 2.2, HERO_PAL.skinLight);
      rect(hx + 3, hy + 9, 5, 1, HERO_PAL.skinShadow);

      if (normState === 'hurt') {
        line(hx + 6, hy + 5, hx + 8, hy + 6, HERO_PAL.outShadow);
        line(hx + 6, hy + 7, hx + 8, hy + 6, HERO_PAL.outShadow);
        // Hurt blue shock sparks above head (like aetherblade_hero_sheet frame 7!)
        line(hx + 9, hy + 1, hx + 11, hy - 1, HERO_PAL.crysLight);
        line(hx + 10, hy + 4, hx + 13, hy + 4, HERO_PAL.crysBright);
      } else {
        rect(hx + 6, hy + 5, 2, 2, HERO_PAL.hairDeep);
        px(hx + 7, hy + 5, '#ffffff');
      }

      // Layered Spiky Dark Navy-Indigo Hair
      ellipse(hx + 4.5, hy + 2.5, 4.6, 2.8, HERO_PAL.hairMid);
      rect(hx, hy + 2, 3, 5, HERO_PAL.hairDeep);
      rect(hx + 2, hy + 1, 5, 2, HERO_PAL.hairLight);
      // Iconic swept spiky tuft silhouette
      line(hx + 1, hy + 2, hx - 2, hy + 1, HERO_PAL.hairDeep);
      line(hx + 2, hy + 1, hx + 1, hy - 2, HERO_PAL.hairMid);
      line(hx + 4, hy, hx + 5, hy - 2, HERO_PAL.hairLight);
      line(hx + 7, hy + 1, hx + 10, hy + 1, HERO_PAL.hairLight);
      px(hx + 10, hy + 2, HERO_PAL.hairSpec);
      px(hx + 4, hy, HERO_PAL.hairSpec);

      // 5. Brown Leather Gauntlet + Gleaming Aether Crystal Broadsword
      const armX = tx + 6;
      const armY = ty + 3;

      const drawHiltGem = (gx: number, gy: number) => {
        rect(gx - 1, gy - 1, 3, 3, HERO_PAL.goldAo);
        px(gx, gy - 2, HERO_PAL.goldMid);
        px(gx, gy + 2, HERO_PAL.goldAo);
        if (crystalFlare >= 1) {
          px(gx, gy, HERO_PAL.crysCore);
          px(gx - 1, gy, HERO_PAL.crysLight);
          px(gx + 1, gy, HERO_PAL.crysLight);
          if (crystalFlare >= 2) {
            px(gx, gy - 1, HERO_PAL.crysCore);
            px(gx, gy + 1, HERO_PAL.crysCore);
          }
        } else {
          px(gx, gy, HERO_PAL.goldLight);
        }
      };

      if (swordMode === 'ready' || swordMode === 'recoil') {
        // Ready angled-down broadsword held forward (frame 1 & 7 of sheet)
        line(tx + 3, ty + 2, armX, armY + 1, HERO_PAL.tunicMid);
        rect(armX - 1, armY + 1, 3, 3, HERO_PAL.goldMid); // leather glove
        px(armX, armY + 1, HERO_PAL.goldLight);
        const gx = armX + 2;
        const gy = armY + 2;
        // Hilt grip
        line(gx - 2, gy - 1, gx, gy, HERO_PAL.goldAo);
        // Gleaming double-edge silver blade pointing down-right
        line(gx + 1, gy + 1, gx + 10, gy + 7, HERO_PAL.bladeDark);
        line(gx + 1, gy, gx + 11, gy + 6, HERO_PAL.bladeMid);
        line(gx + 2, gy, gx + 10, gy + 5, HERO_PAL.bladeLight);
        px(gx + 11, gy + 6, HERO_PAL.bladeSpec);
        drawHiltGem(gx, gy);
      } else if (swordMode === 'run') {
        // Run grip: sleek horizontal/slight-down sword
        line(tx + 3, ty + 2, armX + 1, armY + 1, HERO_PAL.tunicMid);
        rect(armX, armY + 1, 3, 3, HERO_PAL.goldMid);
        const gx = armX + 3;
        const gy = armY + 2;
        line(gx - 2, gy, gx, gy, HERO_PAL.goldAo);
        line(gx + 1, gy + 1, gx + 11, gy + 3, HERO_PAL.bladeDark);
        line(gx + 1, gy, gx + 12, gy + 2, HERO_PAL.bladeMid);
        line(gx + 2, gy - 1, gx + 11, gy + 1, HERO_PAL.bladeLight);
        px(gx + 12, gy + 2, HERO_PAL.bladeSpec);
        drawHiltGem(gx, gy);
      } else if (swordMode === 'up_diag') {
        // Jumping diagonal raised broadsword (frame 4 of sheet!)
        line(tx + 3, ty + 2, armX + 2, armY, HERO_PAL.tunicMid);
        rect(armX + 1, armY - 1, 3, 3, HERO_PAL.goldMid);
        const gx = armX + 4;
        const gy = armY - 1;
        line(gx - 1, gy + 1, gx, gy, HERO_PAL.goldAo);
        line(gx + 1, gy, gx + 10, gy - 8, HERO_PAL.bladeDark);
        line(gx + 1, gy - 1, gx + 10, gy - 9, HERO_PAL.bladeMid);
        line(gx, gy - 1, gx + 9, gy - 9, HERO_PAL.bladeLight);
        px(gx + 10, gy - 9, HERO_PAL.bladeSpec);
        drawHiltGem(gx, gy);
      } else if (swordMode === 'vertical') {
        // Guard / Channeling Spell: vertical sword held up before face (frame 6 of sheet!)
        line(tx + 4, ty + 3, armX + 3, armY + 1, HERO_PAL.tunicLight);
        rect(armX + 2, armY, 3, 3, HERO_PAL.goldLight);
        const gx = armX + 3;
        const gy = armY - 1;
        line(gx, gy + 1, gx, gy + 3, HERO_PAL.goldAo);
        rect(gx - 1, gy - 12, 1, 11, HERO_PAL.bladeLight);
        rect(gx, gy - 13, 1, 12, HERO_PAL.bladeSpec);
        rect(gx + 1, gy - 12, 1, 11, HERO_PAL.bladeMid);
        drawHiltGem(gx, gy);
        if (crystalFlare >= 2) {
          dither(gx - 4, gy - 14, 9, 14, HERO_PAL.crysLight);
        }
      } else if (swordMode === 'windup') {
        // Slash frame 0: coiled guard back-high
        line(tx + 2, ty + 2, tx - 1, ty - 1, HERO_PAL.tunicLight);
        rect(tx - 2, ty - 2, 3, 3, HERO_PAL.goldMid);
        const gx = tx - 1;
        const gy = ty - 3;
        line(gx, gy - 1, gx - 5, gy - 9, HERO_PAL.bladeLight);
        line(gx + 1, gy - 1, gx - 4, gy - 9, HERO_PAL.bladeSpec);
        drawHiltGem(gx, gy);
      } else {
        // Slash cleave (frames 1 & 2): outstretched horizontal lunge + gleaming cyan arc trail!
        line(tx + 4, ty + 2, armX + 4, armY, HERO_PAL.tunicLight);
        rect(armX + 3, armY - 1, 3, 3, HERO_PAL.goldLight);
        const gx = armX + 6;
        const gy = armY;
        line(gx + 1, gy + 1, gx + 12, gy + 1, HERO_PAL.bladeDark);
        line(gx + 1, gy, gx + 13, gy, HERO_PAL.bladeMid);
        line(gx + 1, gy - 1, gx + 12, gy - 1, HERO_PAL.bladeSpec);
        drawHiltGem(gx, gy);

        // Sweeping cyan Aether crescent wave right in the hero frame (like bottom-left of sheet!)
        const waveCol = f === 1 ? HERO_PAL.crysCore : HERO_PAL.crysBright;
        line(gx - 2, gy - 10, gx + 11, gy - 6, HERO_PAL.crysLight);
        line(gx + 11, gy - 6, gx + 14, gy - 1, waveCol);
        line(gx + 14, gy, gx + 10, gy + 4, HERO_PAL.crysBright);
        line(gx + 9, gy - 7, gx + 13, gy - 1, waveCol);
        px(gx + 14, gy - 1, HERO_PAL.crysCore);
        if (f === 1) {
          dither(gx + 4, gy - 9, 10, 12, HERO_PAL.crysLight);
        }
      }
    },
    facing === -1
  );
}

function buildCrescentSlashSprite(
  prefix: string,
  palette: {
    outline: string;
    deep: string;
    mid: string;
    bright: string;
    core: string;
    sparkFill: string;
  },
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  const key = `${prefix}_v4_${f}:${facing === -1 ? 'L' : 'R'}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const w = 56;
  const h = 48;
  const grid: (string | null)[][] = Array.from({ length: h }, () => Array(w).fill(null));
  const cy = 24;
  const cx = [16, 18, 21, 24][f];
  const rx = [16, 21, 23, 21][f];
  const ry = [16, 20, 20, 17][f];
  const innerOffset = [4.5, 6.2, 5.2, 3.6][f];
  const innerRx = Math.max(6, rx - innerOffset);
  const innerRy = Math.max(6, ry - innerOffset * 0.55);

  // Fill crescent arc body with crisp layered shading
  for (let y = 2; y < h - 2; y++) {
    for (let x = 3; x < w - 2; x++) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx < -10) continue;
      const outerD = Math.hypot(dx / rx, dy / ry);
      const innerD = Math.hypot((dx + innerOffset * 0.82) / innerRx, dy / innerRy);
      if (outerD <= 1.0 && innerD >= 0.96) {
        if (f === 3 && (x + y) % 2 === 1) continue;
        // Thin trailing tapering edge near top/bottom tips
        const edgeRatio = (outerD - 0.72) / 0.28;
        if (outerD > 0.91 && dx > 0 && f <= 2) {
          grid[y][x] = palette.core;
        } else if (edgeRatio > 0.58) {
          grid[y][x] = palette.bright;
        } else if (edgeRatio > 0.22) {
          grid[y][x] = palette.mid;
        } else {
          grid[y][x] = palette.deep;
        }
      }
    }
  }

  // Horizontal trailing speed streaks peeling backward off the crescent
  const streakRows = [cy - 13, cy - 8, cy - 3, cy + 4, cy + 10, cy + 14];
  for (let i = 0; i < streakRows.length; i++) {
    const sy = streakRows[i] + (f % 2 === 0 ? 0 : 1);
    const maxLen = [5, 8, 10, 7, 9, 5][i] - f;
    if (maxLen <= 1 || sy < 2 || sy >= h - 2) continue;
    const endX = Math.max(10, cx + 6 - Math.abs(sy - cy) * 0.45);
    for (let sx = Math.round(endX - maxLen); sx < Math.round(endX); sx++) {
      if (sx >= 2 && sx < w - 2 && !grid[sy][sx]) {
        grid[sy][sx] = sx > endX - 3 ? palette.mid : palette.deep;
      }
    }
  }

  // Scattered flying pixel sparks around the leading & trailing arcs
  const sparkCoords = [
    [cx + rx - 6, cy - 16],
    [cx + rx + 1, cy - 10],
    [cx + rx + 3, cy - 3],
    [cx + rx + 2, cy + 5],
    [cx + rx - 4, cy + 13],
    [cx + 6, cy - 18],
    [cx + 5, cy + 17],
    [cx - 3, cy - 10],
    [cx - 4, cy + 9],
  ];
  for (let i = 0; i < sparkCoords.length; i++) {
    const sx = Math.round(sparkCoords[i][0] + f * 1.4);
    const sy = Math.round(sparkCoords[i][1] + (i % 2 === 0 ? -f * 0.6 : f * 0.6));
    if (sx >= 2 && sx < w - 3 && sy >= 2 && sy < h - 3) {
      grid[sy][sx] = i % 2 === 0 ? palette.core : palette.sparkFill;
      if (f <= 2 && i < 4) {
        grid[sy][sx + 1] = palette.bright;
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    // Selective dark pixel outline around crescent & bright sparks
    ctx.fillStyle = palette.outline;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          const drawX = facing === -1 ? w - 1 - x : x;
          ctx.fillRect(drawX, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        const drawX = facing === -1 ? w - 1 - x : x;
        ctx.fillRect(drawX, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getSwordSlashSprite(frame: number, facing: 1 | -1): HTMLCanvasElement {
  return buildCrescentSlashSprite(
    'magic_sword_slash',
    {
      outline: '#082f49',
      deep: '#0284c7',
      mid: '#06b6d4',
      bright: '#38bdf8',
      core: '#ffffff',
      sparkFill: '#bae6fd',
    },
    frame,
    facing
  );
}

export function getCrimsonSlashSprite(frame: number, facing: 1 | -1): HTMLCanvasElement {
  return buildCrescentSlashSprite(
    'magic_crimson_slash',
    {
      outline: '#450a0a',
      deep: '#991b1b',
      mid: '#dc2626',
      bright: '#f87171',
      core: '#ffffff',
      sparkFill: '#fecaca',
    },
    frame,
    facing
  );
}

export function getCrescentWaveSprite(frame: number, facing: 1 | -1): HTMLCanvasElement {
  return buildCrescentSlashSprite(
    'magic_astral_crescent_wave',
    {
      outline: '#164e63',
      deep: '#0ea5e9',
      mid: '#22d3ee',
      bright: '#fde047',
      core: '#ffffff',
      sparkFill: '#fef08a',
    },
    frame,
    facing
  );
}

export function getFlameRingSprite(frame: number): HTMLCanvasElement {
  const f = ((frame % 5) + 5) % 5;
  const key = `magic_flame_ring_v1_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const w = 68;
  const h = 48;
  const grid: (string | null)[][] = Array.from({ length: h }, () => Array(w).fill(null));
  const cx = 34;
  const cy = 34;
  const rx = [14, 21, 26, 28, 29][f];
  const ry = Math.max(4.5, rx * 0.34);

  // Ground perspective fiery ring
  for (let y = 18; y < h - 2; y++) {
    for (let x = 2; x < w - 2; x++) {
      const outer = Math.hypot((x - cx) / rx, (y - cy) / ry);
      const inner = Math.hypot((x - cx) / (rx - 3.6), (y - cy) / (ry - 2.2));
      if (outer <= 1.0 && inner >= 0.94) {
        if (f === 4 && (x + y) % 2 === 1) continue;
        if (outer < 0.88) {
          grid[y][x] = '#fde047';
        } else if (outer < 0.95) {
          grid[y][x] = '#f97316';
        } else {
          grid[y][x] = '#dc2626';
        }
      }
    }
  }

  // Tall licking vertical flame spires rising around the ring (crown silhouette!)
  const spires = [
    { ang: -Math.PI * 0.5, h: [10, 17, 22, 18, 10][f], w: 3 },
    { ang: -Math.PI * 0.78, h: [6, 11, 13, 10, 5][f], w: 2 },
    { ang: -Math.PI * 0.22, h: [6, 10, 14, 11, 6][f], w: 2 },
    { ang: Math.PI * 0.94, h: [5, 9, 10, 8, 4][f], w: 2 },
    { ang: Math.PI * 0.06, h: [5, 8, 11, 8, 4][f], w: 2 },
    { ang: Math.PI * 0.65, h: [4, 7, 9, 6, 3][f], w: 2 },
    { ang: Math.PI * 0.35, h: [4, 8, 9, 7, 3][f], w: 2 },
  ];
  for (const sp of spires) {
    const sx = Math.round(cx + Math.cos(sp.ang) * (rx - 1.5));
    const sy = Math.round(cy + Math.sin(sp.ang) * (ry - 0.5));
    for (let dy = 0; dy < sp.h; dy++) {
      const py = sy - dy;
      if (py < 2 || py >= h - 2) continue;
      const frac = dy / Math.max(1, sp.h);
      const halfW = frac < 0.3 ? sp.w - 1 : frac < 0.7 ? 1 : 0;
      const col = frac < 0.25 ? '#fef08a' : frac < 0.6 ? '#f97316' : '#dc2626';
      for (let dx = -halfW; dx <= halfW; dx++) {
        const px = sx + dx + (dy > sp.h * 0.6 && f % 2 === 1 ? 1 : 0);
        if (px >= 2 && px < w - 2) {
          grid[py][px] = dx === 0 && frac < 0.45 ? '#fde047' : col;
        }
      }
    }
  }

  // Rising square fire embers above the crown
  for (let i = 0; i < 8; i++) {
    const ang = -Math.PI * 0.85 + (i / 7) * Math.PI * 1.1;
    const ex = Math.round(cx + Math.cos(ang) * (rx - 3));
    const ey = Math.round(cy + Math.sin(ang) * ry - 8 - ((f * 3 + i * 5) % 14));
    if (ex >= 2 && ex < w - 2 && ey >= 2 && ey < h - 2) {
      grid[ey][ex] = i % 2 === 0 ? '#fde047' : '#fb923c';
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#7f1d1d';
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getCyanRuneBurstSprite(frame: number): HTMLCanvasElement {
  const f = ((frame % 5) + 5) % 5;
  const key = `magic_cyan_rune_burst_v1_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 60;
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const cx = 30;
  const cy = 30;
  const armLen = [13, 21, 25, 21, 12][f];
  const ringR = [9, 13, 16, 19, 21][f];

  // Central blazing 4-point cross star & core diamond
  for (let d = -armLen; d <= armLen; d++) {
    const ad = Math.abs(d);
    const thick = ad <= 3 ? 3 : ad <= 8 ? 2 : ad <= 14 ? 1 : 0;
    const col = ad <= 4 ? '#ffffff' : ad <= 10 ? '#bae6fd' : ad <= 17 ? '#22d3ee' : '#0284c7';
    for (let t = -thick; t <= thick; t++) {
      if (f === 4 && (ad + Math.abs(t)) % 2 === 1) continue;
      if (cx + d >= 2 && cx + d < size - 2 && cy + t >= 2 && cy + t < size - 2) {
        grid[cy + t][cx + d] = Math.abs(t) === 0 ? '#ffffff' : col;
      }
      if (cy + d >= 2 && cy + d < size - 2 && cx + t >= 2 && cx + t < size - 2) {
        grid[cy + d][cx + t] = Math.abs(t) === 0 ? '#ffffff' : col;
      }
    }
  }

  // 4 segmented arcane rune circle arcs
  for (let y = 3; y < size - 3; y++) {
    for (let x = 3; x < size - 3; x++) {
      const dx = x - cx;
      const dy = y - cy;
      const dist = Math.hypot(dx, dy);
      if (dist >= ringR - 1.6 && dist <= ringR + 1.4) {
        // Leave clean gaps along cardinal & 45° axes
        if (Math.abs(dx) < 4 || Math.abs(dy) < 4 || Math.abs(Math.abs(dx) - Math.abs(dy)) < 3) {
          continue;
        }
        if (f === 4 && (x + y) % 2 === 1) continue;
        grid[y][x] = dist < ringR ? '#67e8f9' : '#0ea5e9';
      }
    }
  }

  // 4 diagonal piercing crystal spears
  const spearStart = [4, 7, 10, 14, 17][f];
  const spearEnd = Math.min(26, spearStart + (f < 3 ? 10 : 7));
  for (const sxSign of [-1, 1]) {
    for (const sySign of [-1, 1]) {
      for (let d = spearStart; d <= spearEnd; d++) {
        const px = cx + sxSign * d;
        const py = cy + sySign * d;
        if (px < 3 || px >= size - 3 || py < 3 || py >= size - 3) continue;
        grid[py][px] = d < spearStart + 4 ? '#ffffff' : '#67e8f9';
        if (d > spearStart + 1 && d < spearEnd - 1) {
          grid[py][px - sxSign] = '#0ea5e9';
          grid[py - sySign][px] = '#0ea5e9';
        }
      }
    }
  }

  // Symmetrical floating pixel sparks
  const sparkD = ringR + 4;
  const sparkOffsets = [
    [sparkD, -6],
    [-sparkD, 6],
    [6, sparkD],
    [-6, -sparkD],
  ];
  for (const [ox, oy] of sparkOffsets) {
    const px = Math.round(cx + ox);
    const py = Math.round(cy + oy);
    if (px >= 2 && px < size - 2 && py >= 2 && py < size - 2) {
      grid[py][px] = '#bae6fd';
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#082f49';
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getVoidImpactSprite(frame: number): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  const key = `magic_void_impact_v1_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 52;
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const cx = 26;
  const cy = 26;
  const rScale = [0.65, 1.0, 1.12, 0.85][f];
  const rays = [
    { ang: -Math.PI * 0.5, len: 20 },
    { ang: -Math.PI * 0.22, len: 16 },
    { ang: 0.05, len: 21 },
    { ang: Math.PI * 0.3, len: 17 },
    { ang: Math.PI * 0.55, len: 19 },
    { ang: Math.PI * 0.8, len: 15 },
    { ang: Math.PI * 1.04, len: 18 },
    { ang: -Math.PI * 0.76, len: 17 },
  ];

  // Blazing white-violet starburst core
  const coreR = [5.5, 6.5, 5, 3][f];
  for (let y = cy - 8; y <= cy + 8; y++) {
    for (let x = cx - 8; x <= cx + 8; x++) {
      const d = Math.hypot(x - cx, y - cy);
      if (d <= coreR) {
        grid[y][x] = d <= coreR * 0.5 ? '#ffffff' : '#f5d0fe';
      }
    }
  }

  // Jagged asymmetrical violet-purple starburst spikes
  for (const r of rays) {
    const maxD = Math.round(r.len * rScale);
    const cos = Math.cos(r.ang + f * 0.05);
    const sin = Math.sin(r.ang + f * 0.05);
    for (let d = 2; d <= maxD; d++) {
      const frac = d / Math.max(1, maxD);
      const px = Math.round(cx + cos * d);
      const py = Math.round(cy + sin * d);
      if (px < 2 || px >= size - 2 || py < 2 || py >= size - 2) continue;
      if (f === 3 && d % 2 === 1) continue;
      const col = frac < 0.35 ? '#f5d0fe' : frac < 0.65 ? '#a855f7' : '#6b21a8';
      grid[py][px] = col;
      if (frac < 0.55) {
        grid[py + 1][px] = frac < 0.3 ? '#e879f9' : '#7e22ce';
        grid[py][px + 1] = frac < 0.3 ? '#e879f9' : '#7e22ce';
      }
    }
  }

  // Flying purple shard splinters
  for (let i = 0; i < 6; i++) {
    const ang = (Math.PI * 2 * i) / 6 + 0.4 + f * 0.12;
    const dist = 12 + f * 3.8;
    const sx = Math.round(cx + Math.cos(ang) * dist);
    const sy = Math.round(cy + Math.sin(ang) * dist);
    if (sx >= 2 && sx < size - 2 && sy >= 2 && sy < size - 2) {
      grid[sy][sx] = i % 2 === 0 ? '#e879f9' : '#a855f7';
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#2e1065';
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getGoldenStarburstSprite(frame: number): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  const key = `magic_golden_starburst_v1_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 52;
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const cx = 26;
  const cy = 26;
  const arm = [13, 21, 19, 14][f];

  // Crisp 4-point golden cross with white-hot core & diamond inner flare
  for (let d = -arm; d <= arm; d++) {
    const ad = Math.abs(d);
    const thick = ad <= 2 ? 3 : ad <= 6 ? 2 : ad <= 12 ? 1 : 0;
    const col = ad <= 3 ? '#ffffff' : ad <= 8 ? '#fef08a' : ad <= 15 ? '#fbbf24' : '#d97706';
    for (let t = -thick; t <= thick; t++) {
      if (f === 3 && (ad + Math.abs(t)) % 2 === 1) continue;
      if (cx + d >= 2 && cx + d < size - 2 && cy + t >= 2 && cy + t < size - 2) {
        grid[cy + t][cx + d] = Math.abs(t) === 0 && ad <= 10 ? '#ffffff' : col;
      }
      if (cy + d >= 2 && cy + d < size - 2 && cx + t >= 2 && cx + t < size - 2) {
        grid[cy + d][cx + t] = Math.abs(t) === 0 && ad <= 10 ? '#ffffff' : col;
      }
    }
  }
  // Diagonal bevel diamond around center
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (Math.abs(dx) + Math.abs(dy) <= 5) {
        grid[cy + dy][cx + dx] = Math.abs(dx) + Math.abs(dy) <= 2 ? '#ffffff' : '#fef08a';
      }
    }
  }

  // 4 twinkling corner diamond mini-stars
  const cornerDist = [9, 12, 14, 15][f];
  for (const sxSign of [-1, 1]) {
    for (const sySign of [-1, 1]) {
      const mx = cx + sxSign * cornerDist;
      const my = cy + sySign * cornerDist;
      if (mx >= 3 && mx < size - 3 && my >= 3 && my < size - 3) {
        grid[my][mx] = '#fef08a';
        if (f < 3) {
          grid[my - 1][mx] = '#fbbf24';
          grid[my + 1][mx] = '#fbbf24';
          grid[my][mx - 1] = '#fbbf24';
          grid[my][mx + 1] = '#fbbf24';
        }
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#92400e';
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

// ============================================================================
// DEMON ENEMY SPRITE SHEETS (36x36 Modern HD Pixel Art)
// Small Imp: idle(4), walk(6), attack(4), hurt(2), death(4)
// Flying Demon: fly(6), attack(5), hurt(2), death(4)
// Armored Demon: idle(4), walk(6), attack(5), block(3), hurt(3), death(5)
// ============================================================================
function demonSelOut(neighbor: string, isLightSide: boolean): string {
  if (neighbor === '#fde047' || neighbor === '#ffffff' || neighbor === '#fb7185') {
    return '#581c87';
  }
  return isLightSide ? '#4c1d95' : '#170726';
}

export function getSmallImpSprite(
  state: 'idle' | 'walk' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const maxFrames = state === 'walk' ? 6 : state === 'hurt' ? 2 : 4;
  const f = ((frame % maxFrames) + maxFrames) % maxFrames;
  return buildShadedSprite(
    `demon_imp_v2_${state}_${f}`,
    36,
    36,
    demonSelOut,
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        // 4-frame violet-ember soul burst dissipation
        const r = [6, 5, 3, 1][f];
        if (f < 2) {
          ellipse(18, 19 + f * 2, r, r, f === 0 ? '#581c87' : '#3b0764');
          px(16, 18 + f * 2, '#fde047');
          px(20, 18 + f * 2, '#fde047');
        }
        dither(11 - f * 2, 12 - f, 14 + f * 4, 15, f < 2 ? '#e879f9' : '#c084fc');
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + f * 0.35;
          const dist = 4 + f * 3.6;
          px(
            Math.round(18 + Math.cos(ang) * dist),
            Math.round(19 + Math.sin(ang) * dist),
            i % 2 === 0 ? '#fde047' : '#f472b6'
          );
        }
        return;
      }

      const bob =
        state === 'idle'
          ? [0, 1, 1, 0][f]
          : state === 'walk'
          ? [0, -1, 0, 1, -1, 0][f]
          : state === 'hurt'
          ? [-1, 1][f]
          : [1, -1, 0, 1][f]; // crouch wind-up -> forward snap -> follow-through
      const lungeX = state === 'attack' ? [-2, 3, 4, 1][f] : state === 'hurt' ? [-2, -1][f] : 0;
      const tailWave = state === 'walk' ? [-1, 0, 1, 1, 0, -1][f] : state === 'attack' ? [2, -2, -1, 0][f] : [0, -1, -1, 1][f];

      // Ambient shadow-aura behind imp on attack or walk
      if (state === 'attack' && (f === 1 || f === 2)) {
        dither(10 + lungeX, 11 + bob, 14, 16, '#9333ea');
      }

      // Dynamic whip-tail with blazing violet-gold diamond tip
      line(12 + lungeX, 23 + bob, 8 + lungeX, 21 + bob + tailWave, '#4c1d95');
      line(8 + lungeX, 21 + bob + tailWave, 5 + lungeX, 17 + bob + tailWave, '#7e22ce');
      rect(4 + lungeX, 15 + bob + tailWave, 2, 2, '#f43f5e');
      px(4 + lungeX, 15 + bob + tailWave, '#fde047');

      // Athletic clawed legs (6-frame nimble stride)
      if (state === 'walk') {
        const legA = [-3, -2, 0, 3, 2, 0][f];
        const legB = [3, 2, 0, -3, -2, 0][f];
        line(15 + legA, 25 + bob, 13 + legA, 31, '#3b0764');
        rect(13 + legA, 30, 3, 2, '#6b21a8');
        line(20 + legB, 25 + bob, 21 + legB, 31, '#6b21a8');
        rect(20 + legB, 30, 3, 2, '#a855f7');
        px(23 + legB, 31, '#e9d5ff');
      } else {
        line(15 + Math.floor(lungeX * 0.5), 25 + bob, 14 + Math.floor(lungeX * 0.5), 31, '#3b0764');
        rect(13 + Math.floor(lungeX * 0.5), 30, 3, 2, '#6b21a8');
        line(20 + lungeX, 25 + bob, 21 + lungeX, 31, '#6b21a8');
        rect(20 + lungeX, 30, 3, 2, '#a855f7');
      }

      // Sleek form-shaded torso + tattered arcane shoulder scarf + strong rim lighting
      const bodyDark = state === 'hurt' && f === 0 ? '#9f1239' : '#4c1d95';
      const bodyMid = state === 'hurt' && f === 0 ? '#e11d48' : '#7e22ce';
      const bodyLit = state === 'hurt' && f === 0 ? '#fb7185' : '#a855f7';
      ellipse(18 + lungeX, 21 + bob, 5, 5.2, bodyDark);
      ellipse(17 + lungeX, 20 + bob, 3.6, 3.8, bodyMid);
      rect(15 + lungeX, 17 + bob, 3, 2, bodyLit);
      // Strong rim highlight on back/right edge
      line(22 + lungeX, 18 + bob, 22 + lungeX, 23 + bob, '#e879f9');

      // Pulsing chest energy core
      const corePulse = state === 'idle' ? (f === 1 || f === 2 ? '#fde047' : '#fb7185') : '#fde047';
      rect(17 + lungeX, 20 + bob, 2, 2, '#e11d48');
      px(18 + lungeX, 20 + bob, corePulse);

      // Tattered violet-crimson scarf trailing from neck
      line(13 + lungeX, 16 + bob, 8 + lungeX, 17 + bob + Math.floor(tailWave * 0.5), '#be123c');
      line(12 + lungeX, 17 + bob, 7 + lungeX, 19 + bob + Math.floor(tailWave * 0.5), '#e11d48');
      px(7 + lungeX, 18 + bob + Math.floor(tailWave * 0.5), '#fda4af');

      // Sharp horned head & glowing crest
      ellipse(18 + lungeX, 12 + bob, 5.4, 4.4, '#3b0764');
      ellipse(17 + lungeX, 11 + bob, 3.8, 3, bodyMid);
      rect(15 + lungeX, 9 + bob, 4, 2, bodyLit);
      px(23 + lungeX, 12 + bob, '#e879f9');

      // Swept-back curved horns with crimson-gold ember tips
      line(14 + lungeX, 9 + bob, 11 + lungeX, 5 + bob, '#991b1b');
      line(13 + lungeX, 8 + bob, 9 + lungeX, 3 + bob, '#ef4444');
      px(9 + lungeX, 3 + bob, '#fde047');

      line(22 + lungeX, 9 + bob, 24 + lungeX, 5 + bob, '#991b1b');
      line(23 + lungeX, 8 + bob, 26 + lungeX, 3 + bob, '#ef4444');
      px(26 + lungeX, 3 + bob, '#fde047');

      // Sharp expressive glowing eyes + brow rim
      if (state === 'hurt') {
        line(14 + lungeX, 12 + bob, 17 + lungeX, 13 + bob, '#fde047');
        line(19 + lungeX, 13 + bob, 22 + lungeX, 12 + bob, '#fde047');
      } else {
        const eyeCore = (state === 'attack' && (f === 1 || f === 2)) || (state === 'idle' && f === 2) ? '#ffffff' : '#fef08a';
        rect(14 + lungeX, 11 + bob, 3, 2, '#f59e0b');
        px(16 + lungeX, 12 + bob, eyeCore);
        rect(19 + lungeX, 11 + bob, 3, 2, '#f59e0b');
        px(21 + lungeX, 12 + bob, eyeCore);
      }

      // Anticipation & Crescent Slash Attack Animation
      if (state === 'attack') {
        if (f === 0) {
          // Coiled anticipation: claw pulled back glowing hot
          line(18 + lungeX, 19 + bob, 12 + lungeX, 17 + bob, '#9333ea');
          rect(10 + lungeX, 16 + bob, 3, 2, '#fb7185');
          px(10 + lungeX, 16 + bob, '#fde047');
        } else if (f === 1 || f === 2) {
          // Explosive forward claw slash + crescent crimson-gold energy arc
          line(20 + lungeX, 19 + bob, 28 + lungeX, 17 + bob, '#a855f7');
          px(29 + lungeX, 17 + bob, '#ffffff');
          dither(25 + lungeX, 11 + bob, 7, 13, '#f43f5e');
          line(27 + lungeX, 10 + bob, 31 + lungeX, 17 + bob, '#fde047');
          line(31 + lungeX, 17 + bob, 27 + lungeX, 24 + bob, '#fda4af');
          px(31 + lungeX, 17 + bob, '#ffffff');
        } else {
          // Follow-through dissipation
          line(20 + lungeX, 20 + bob, 27 + lungeX, 23 + bob, '#7e22ce');
          px(28 + lungeX, 23 + bob, '#e879f9');
        }
      } else {
        const armSwing = state === 'walk' ? (f % 2 === 0 ? 1 : -1) : 0;
        line(21 + lungeX, 20 + bob, 25 + lungeX, 22 + bob + armSwing, '#9333ea');
        px(26 + lungeX, 22 + bob + armSwing, '#fb7185');
      }
    },
    facing === -1
  );
}

export function getFlyingDemonSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const maxFrames = state === 'fly' ? 6 : state === 'attack' ? 5 : state === 'hurt' ? 2 : 4;
  const f = ((frame % maxFrames) + maxFrames) % maxFrames;
  return buildShadedSprite(
    `demon_flying_v2_${state}_${f}`,
    36,
    36,
    demonSelOut,
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        const r = [6, 4, 2, 1][f];
        if (f < 2) {
          ellipse(18, 17 + f * 2, r, r, '#581c87');
          px(18, 17 + f * 2, '#fde047');
        }
        dither(9 - f * 2, 9 - f, 18 + f * 4, 16, '#e879f9');
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + f * 0.28;
          const dist = 5 + f * 3.6;
          px(
            Math.round(18 + Math.cos(ang) * dist),
            Math.round(17 + Math.sin(ang) * dist),
            i % 2 === 0 ? '#fb7185' : '#fde047'
          );
        }
        return;
      }

      const wingOffsets = [-6, -4, 0, 5, 3, -2];
      const wingY = state === 'fly' ? wingOffsets[f] : state === 'hurt' ? [4, -2][f] : [-4, -6, 0, 4, 1][f];
      const hover = state === 'fly' ? [0, -1, -2, 0, 1, 1][f] : state === 'hurt' ? [-2, 1][f] : [0, -1, 0, 1, 0][f];
      const recoil = state === 'hurt' ? [-2, -1][f] : state === 'attack' ? [-1, -2, 2, 1, 0][f] : 0;

      // Sculpted Bat-Wyvern Wings with bony ribs, membrane shading & glowing arcane veins
      for (const side of [-1, 1]) {
        const wx = (side === -1 ? 14 : 21) + recoil;
        const tipX = wx + side * 12;
        const tipY = 8 + wingY + hover;
        const midX = wx + side * 7;
        const midY = 11 + Math.floor(wingY * 0.55) + hover;
        // Wing membrane fill (layered ribs)
        line(wx, 14 + hover, midX, midY, '#7e22ce');
        line(midX, midY, tipX, tipY, '#6b21a8');
        line(wx, 15 + hover, wx + side * 10, tipY + 3, '#581c87');
        line(wx, 16 + hover, wx + side * 8, tipY + 6, '#4c1d95');
        line(wx, 17 + hover, wx + side * 5, 20 + Math.floor(wingY * 0.3) + hover, '#3b0764');
        // Glowing rim edge & bony wing claw tip
        line(wx + side * 1, 13 + hover, tipX, tipY, '#e879f9');
        px(tipX, tipY, '#fde047');
        px(midX, midY - 1, '#f0abfc');
      }

      // Pulsing arcane aura around chest
      dither(13 + recoil, 12 + hover, 10, 11, state === 'attack' && f <= 3 ? '#f43f5e' : '#9333ea');

      // Tapered aerodynamic demon torso
      ellipse(18 + recoil, 18 + hover, 4.4, 5.4, '#4c1d95');
      ellipse(17 + recoil, 17 + hover, 3.2, 4, state === 'hurt' && f === 0 ? '#e11d48' : '#7e22ce');
      px(21 + recoil, 19 + hover, '#e879f9');

      // Pulsing chest furnace core
      const corePulse = (state === 'attack' && (f === 1 || f === 2)) || (state === 'fly' && f % 3 === 0);
      const coreR = corePulse ? 2.8 : 2.1;
      ellipse(18 + recoil, 18 + hover, coreR, coreR, '#f43f5e');
      px(18 + recoil, 18 + hover, '#fde047');
      if (corePulse) {
        rect(17 + recoil, 17 + hover, 2, 2, '#ffffff');
      }

      // Sharp crowned head & sweeping twin horns
      ellipse(18 + recoil, 11 + hover, 5, 4, '#581c87');
      ellipse(17 + recoil, 10 + hover, 3.4, 2.5, state === 'hurt' && f === 0 ? '#fb7185' : '#9333ea');
      px(21 + recoil, 10 + hover, '#e879f9');

      line(14 + recoil, 8 + hover, 9 + recoil, 2 + hover, '#991b1b');
      line(13 + recoil, 8 + hover, 9 + recoil, 3 + hover, '#ef4444');
      px(9 + recoil, 2 + hover, '#fde047');
      line(22 + recoil, 8 + hover, 27 + recoil, 2 + hover, '#991b1b');
      line(23 + recoil, 8 + hover, 27 + recoil, 3 + hover, '#ef4444');
      px(27 + recoil, 2 + hover, '#fde047');

      // Glowing eyes
      if (state === 'hurt') {
        line(14 + recoil, 11 + hover, 17 + recoil, 12 + hover, '#ffffff');
        line(19 + recoil, 12 + hover, 22 + recoil, 11 + hover, '#ffffff');
      } else {
        rect(14 + recoil, 11 + hover, 3, 2, '#f59e0b');
        px(15 + recoil, 11 + hover, '#ffffff');
        rect(19 + recoil, 11 + hover, 3, 2, '#f59e0b');
        px(20 + recoil, 11 + hover, '#ffffff');
      }

      // Anticipation & Crimson-Gold Arcane Orb Charge Attack
      if (state === 'attack') {
        if (f === 1) {
          dither(22 + recoil, 14 + hover, 6, 6, '#fbbf24');
          px(25 + recoil, 17 + hover, '#fde047');
        } else if (f === 2 || f === 3) {
          dither(23 + recoil, 13 + hover, 8, 8, '#f43f5e');
          ellipse(27 + recoil, 17 + hover, 2.6, 2.6, '#fb7185');
          rect(26 + recoil, 16 + hover, 2, 2, '#ffffff');
        }
      }

      // Trailing ethereal energy wisps beneath legs
      line(16 + recoil, 23 + hover, 14 + recoil, 27 + hover, '#4c1d95');
      px(14 + recoil, 28 + hover, '#c084fc');
      line(20 + recoil, 23 + hover, 22 + recoil, 27 + hover, '#4c1d95');
      px(22 + recoil, 28 + hover, '#c084fc');
    },
    facing === -1
  );
}

export function getArmoredDemonSprite(
  state: 'idle' | 'walk' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const maxFrames =
    state === 'walk'
      ? 6
      : state === 'attack' || state === 'death'
      ? 5
      : state === 'block' || state === 'hurt'
      ? 3
      : 4;
  const f = ((frame % maxFrames) + maxFrames) % maxFrames;
  return buildShadedSprite(
    `demon_armored_v2_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#64748b' : '#0f1324'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        if (f < 3) {
          const drop = f * 3;
          ellipse(18, 22 + drop, 6 - f, 4 - Math.floor(f * 0.5), '#334155');
          rect(14, 24 + drop, 8, 5 - f, '#1e293b');
          px(18, 21 + drop, '#fde047');
        }
        dither(9 - f, 11 - f, 18 + f * 2, 17, f < 3 ? '#f43f5e' : '#a855f7');
        for (let i = 0; i < 10; i++) {
          const ang = (Math.PI * 2 * i) / 10 + f * 0.22;
          const dist = 4 + f * 3.3;
          px(
            Math.round(18 + Math.cos(ang) * dist),
            Math.round(20 + Math.sin(ang) * dist),
            i % 2 === 0 ? '#fde047' : '#cbd5e1'
          );
        }
        return;
      }

      const bob =
        state === 'idle'
          ? [0, 1, 1, 0][f]
          : state === 'walk'
          ? [0, 1, 0, 0, 1, 0][f]
          : state === 'block'
          ? [1, 1, 0][f]
          : state === 'hurt'
          ? [-1, 1, 0][f]
          : [0, -1, 1, 1, 0][f];
      const shiftX =
        state === 'attack'
          ? [-1, -2, 3, 2, 1][f]
          : state === 'hurt'
          ? [-2, -2, -1][f]
          : state === 'block'
          ? -1
          : 0;

      // Flowing Crimson War-Mantle with diagonal folds & gold hem glint
      for (let r = 0; r < 15; r++) {
        const wave = state === 'walk' ? Math.floor(Math.sin(f + r * 0.3) * 1.2) : state === 'idle' && f % 2 === 1 ? -1 : 0;
        rect(6 + shiftX + wave, 15 + bob + r, 6, 1, r % 4 < 2 ? '#b91c1c' : '#7f1d1d');
      }
      px(6 + shiftX, 29 + bob, '#fde047');

      // Heavy Greaves with knee guards & rim shine
      if (state === 'walk') {
        const legA = [-2, -1, 0, 2, 1, 0][f];
        const legB = [2, 1, 0, -2, -1, 0][f];
        rect(13 + legA, 26, 4, 6, '#1e293b');
        rect(14 + legA, 27, 2, 4, '#475569');
        px(14 + legA, 26, '#94a3b8');
        rect(19 + legB, 26, 4, 6, '#1e293b');
        rect(20 + legB, 27, 2, 4, '#64748b');
        px(22 + legB, 30, '#e2e8f0');
      } else {
        rect(13, 26, 4, 6, '#1e293b');
        rect(14, 27, 2, 4, '#475569');
        rect(19 + Math.floor(shiftX * 0.5), 26, 4, 6, '#1e293b');
        rect(20 + Math.floor(shiftX * 0.5), 27, 2, 4, '#64748b');
        px(22 + Math.floor(shiftX * 0.5), 30, '#e2e8f0');
      }

      // Layered Obsidian Breastplate + crimson rune engravings + bright right steel rim
      ellipse(18 + shiftX, 20 + bob, 6.5, 6, '#1e293b');
      ellipse(17 + shiftX, 19 + bob, 4.5, 4.2, state === 'hurt' && f === 0 ? '#be123c' : '#334155');
      rect(15 + shiftX, 16 + bob, 3, 3, state === 'hurt' && f === 0 ? '#fb7185' : '#64748b');
      line(23 + shiftX, 17 + bob, 23 + shiftX, 23 + bob, '#e2e8f0');

      // Glowing Pulsing Furnace Core
      const coreBright = (state === 'idle' && (f === 1 || f === 2)) || (state === 'attack' && f <= 3);
      ellipse(18 + shiftX, 20 + bob, coreBright ? 2.6 : 2.1, coreBright ? 2.6 : 2.1, '#e11d48');
      px(18 + shiftX, 20 + bob, '#fde047');
      if (coreBright) px(17 + shiftX, 19 + bob, '#ffffff');

      // Spiked Metallic Pauldrons with golden rivets
      ellipse(11 + shiftX, 14 + bob, 3.4, 2.5, '#334155');
      rect(10 + shiftX, 13 + bob, 3, 2, '#94a3b8');
      line(9 + shiftX, 12 + bob, 8 + shiftX, 9 + bob, '#e2e8f0');
      px(11 + shiftX, 14 + bob, '#fbbf24');

      ellipse(25 + shiftX, 14 + bob, 3.4, 2.5, '#334155');
      rect(24 + shiftX, 13 + bob, 3, 2, '#94a3b8');
      line(27 + shiftX, 12 + bob, 28 + shiftX, 9 + bob, '#e2e8f0');
      px(25 + shiftX, 14 + bob, '#fbbf24');

      // Horned Greathelm with crown crest
      ellipse(18 + shiftX, 9 + bob, 5.2, 4.3, '#1e293b');
      ellipse(17 + shiftX, 8 + bob, 3.6, 2.6, '#475569');
      rect(15 + shiftX, 5 + bob, 4, 2, '#cbd5e1');
      px(18 + shiftX, 4 + bob, '#fbbf24');
      line(13 + shiftX, 7 + bob, 8 + shiftX, 2 + bob, '#b45309');
      px(8 + shiftX, 2 + bob, '#fde047');
      line(23 + shiftX, 7 + bob, 28 + shiftX, 2 + bob, '#b45309');
      px(28 + shiftX, 2 + bob, '#fde047');

      // Blazing Visor Slit
      rect(15 + shiftX, 10 + bob, 7, 2, '#0f1324');
      rect(16 + shiftX, 10 + bob, 2, 2, '#f43f5e');
      px(17 + shiftX, 10 + bob, '#fde047');
      rect(20 + shiftX, 10 + bob, 2, 2, '#f43f5e');
      px(21 + shiftX, 10 + bob, '#fde047');

      if (state === 'block') {
        // 3-frame Heavy Rune Tower Shield + shimmering gold/rose ward field
        rect(22 + shiftX, 11 + bob, 6, 16, '#1e293b');
        rect(23 + shiftX, 12 + bob, 4, 14, '#475569');
        rect(24 + shiftX, 14 + bob, 2, 10, '#e2e8f0');
        dither(27 + shiftX, 10 + bob, 5, 17, f === 1 ? '#fde047' : '#fb7185');
        rect(24 + shiftX, 17 + bob, 2, 2, '#fde047');
      } else if (state === 'attack') {
        if (f === 0 || f === 1) {
          // Overhead charge wind-up: Demon Greatsword raised high, blade igniting
          line(21 + shiftX, 14 + bob, 25 + shiftX, 4 + bob, '#94a3b8');
          line(22 + shiftX, 14 + bob, 26 + shiftX, 4 + bob, '#e2e8f0');
          px(26 + shiftX, 4 + bob, '#fde047');
          if (f === 1) dither(23 + shiftX, 3 + bob, 5, 6, '#fbbf24');
        } else if (f === 2 || f === 3) {
          // Heavy downward cleave + wide crimson-gold crescent slash
          line(22 + shiftX, 18 + bob, 31 + shiftX, 26 + bob, '#cbd5e1');
          dither(26 + shiftX, 12 + bob, 7, 17, '#f43f5e');
          line(29 + shiftX, 11 + bob, 33 + shiftX, 20 + bob, '#fde047');
          line(33 + shiftX, 20 + bob, 28 + shiftX, 29 + bob, '#fde047');
          px(33 + shiftX, 20 + bob, '#ffffff');
        } else {
          // Follow-through stance
          line(23 + shiftX, 18 + bob, 28 + shiftX, 28 + bob, '#64748b');
          px(28 + shiftX, 28 + bob, '#e2e8f0');
        }
      } else {
        // Ready warblade at side with subtle rune glint
        line(24 + shiftX, 17 + bob, 27 + shiftX, 27 + bob, '#475569');
        line(25 + shiftX, 17 + bob, 28 + shiftX, 26 + bob, '#cbd5e1');
        px(28 + shiftX, 18 + bob, '#f43f5e');
        px(26 + shiftX, 21 + bob, '#fde047');
      }
    },
    facing === -1
  );
}

// ============================================================================
// 8 NEW STYLIZED DEMON ARCHETYPES (36x36 Modern HD Pixel Art)
// 1. Ember Imp / Spark Imp     5. Bulwark Demon / Shielded Brute
// 2. Lantern Wisp / Glow Wisp  6. Rift Spitter / Portal Spitter
// 3. Vault Crawler / Chain Crawler  7. Phase Stalker / Shadow Leaper
// 4. Razor Moth / Crystal Bat  8. Aether Drainer / Aether Leech
// ============================================================================

function getEmberImpSprite(
  state: 'idle' | 'walk' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_ember_imp_${state}_${f}`,
    36,
    36,
    demonSelOut,
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(10 - f, 12 - f, 16 + f * 2, 16, '#fb923c');
        for (let i = 0; i < 8; i++) {
          const ang = (Math.PI * 2 * i) / 8 + f * 0.4;
          const dist = 4 + f * 3.4;
          px(Math.round(18 + Math.cos(ang) * dist), Math.round(19 + Math.sin(ang) * dist), i % 2 === 0 ? '#fde047' : '#f97316');
        }
        return;
      }
      const bob = state === 'walk' ? [0, -1, 0, 1][f] : state === 'attack' ? [1, -2, 0, 1][f] : [0, 1, 1, 0][f];
      const lunge = state === 'attack' ? [-2, 3, 4, 1][f] : 0;
      const step = state === 'walk' ? [-2, 0, 2, 0][f] : 0;

      // Ember sparks trailing behind
      px(10 + lunge, 19 + bob, f % 2 === 0 ? '#fde047' : '#fb923c');
      px(8 + lunge, 22 + bob, '#f97316');

      // Nimble legs
      line(15 + step, 25 + bob, 14 + step, 31, '#2e1065');
      rect(13 + step, 30, 3, 2, '#581c87');
      line(20 - step, 25 + bob, 21 - step, 31, '#581c87');
      rect(20 - step, 30, 3, 2, '#9333ea');

      // Obsidian torso with glowing orange magma cracks
      ellipse(18 + lunge, 21 + bob, 4.8, 5, '#2e1065');
      ellipse(17 + lunge, 20 + bob, 3.4, 3.6, state === 'hurt' ? '#e11d48' : '#4c1d95');
      line(16 + lunge, 18 + bob, 19 + lunge, 23 + bob, '#f97316');
      px(18 + lunge, 21 + bob, '#fde047');
      line(22 + lunge, 18 + bob, 22 + lunge, 23 + bob, '#fb923c');

      // Horned head + glowing magma eyes
      ellipse(18 + lunge, 12 + bob, 5, 4.2, '#2e1065');
      ellipse(17 + lunge, 11 + bob, 3.4, 2.8, '#581c87');
      line(14 + lunge, 9 + bob, 10 + lunge, 4 + bob, '#c2410c');
      px(10 + lunge, 4 + bob, '#fde047');
      line(22 + lunge, 9 + bob, 26 + lunge, 4 + bob, '#c2410c');
      px(26 + lunge, 4 + bob, '#fde047');
      rect(15 + lunge, 11 + bob, 2, 2, '#fb923c');
      px(16 + lunge, 11 + bob, '#ffffff');
      rect(19 + lunge, 11 + bob, 2, 2, '#fb923c');
      px(20 + lunge, 11 + bob, '#ffffff');

      // Fiery lunge claw
      if (state === 'attack' && (f === 1 || f === 2)) {
        line(21 + lunge, 19 + bob, 29 + lunge, 17 + bob, '#fb923c');
        px(30 + lunge, 17 + bob, '#ffffff');
      } else {
        line(21 + lunge, 20 + bob, 25 + lunge, 22 + bob, '#f97316');
      }
    },
    facing === -1
  );
}

function getLanternWispSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_lantern_wisp_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#c084fc' : '#2e1065'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(11 - f, 11 - f, 14 + f * 2, 14 + f * 2, '#c084fc');
        px(18, 17, '#ffffff');
        return;
      }
      const hover = [0, -1, -2, -1][f];
      const flameTip = [0, 1, -1, 1][f];

      // Outer floating purple flame halo
      dither(11, 10 + hover, 14, 15, '#9333ea');
      ellipse(18, 18 + hover, 6.2, 6.8, '#581c87');
      ellipse(17, 17 + hover, 4.8, 5.2, state === 'hurt' ? '#f43f5e' : '#7e22ce');
      // Wispy upper flame tongue
      line(18, 11 + hover, 17 + flameTip, 5 + hover, '#a855f7');
      line(19, 12 + hover, 20 + flameTip, 7 + hover, '#e879f9');
      px(17 + flameTip, 5 + hover, '#fde047');

      // Lower trailing flame ribbons
      line(15, 24 + hover, 13, 29 + hover, '#6b21a8');
      line(18, 25 + hover, 18, 31 + hover, '#a855f7');
      line(21, 24 + hover, 23, 29 + hover, '#6b21a8');

      // Mischievous glowing demonic face inside the flame
      rect(14, 16 + hover, 3, 2, '#fde047');
      px(15, 16 + hover, '#ffffff');
      rect(19, 16 + hover, 3, 2, '#fde047');
      px(20, 16 + hover, '#ffffff');
      line(15, 20 + hover, 17, 21 + hover, '#f0abfc');
      line(18, 21 + hover, 21, 20 + hover, '#f0abfc');

      if (state === 'attack' && (f === 1 || f === 2)) {
        ellipse(25, 17 + hover, 3, 3, '#e879f9');
        px(25, 17 + hover, '#ffffff');
      }
    },
    facing === -1
  );
}

function getVaultCrawlerSprite(
  state: 'walk' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_vault_crawler_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#94a3b8' : '#0f172a'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(9 - f, 12 - f, 18 + f * 2, 14, '#64748b');
        return;
      }
      const crawl = [0, 1, 0, -1][f];
      // Long-limbed shadow demon wrapped in glowing iron chains
      line(10, 18, 7, 29 + crawl, '#1e293b');
      line(14, 21, 12, 31 - crawl, '#334155');
      line(22, 21, 25, 31 + crawl, '#334155');
      line(26, 18, 29, 29 - crawl, '#1e293b');
      px(7, 29 + crawl, '#cbd5e1');
      px(29, 29 - crawl, '#cbd5e1');

      // Hunched chain-bound body
      ellipse(18, 17, 7, 4.5, '#1e1b4b');
      ellipse(17, 16, 5.2, 3.2, state === 'hurt' ? '#e11d48' : '#312e81');
      // Wrapped luminous chains
      line(12, 14, 15, 21, '#94a3b8');
      line(17, 13, 21, 21, '#cbd5e1');
      line(21, 14, 24, 20, '#94a3b8');
      px(15, 17, '#38bdf8');
      px(20, 16, '#38bdf8');

      // Low horned skull & cyan-amber eyes
      ellipse(22, 16, 4.2, 3.4, '#1e1b4b');
      rect(21, 15, 2, 2, '#fde047');
      px(22, 15, '#ffffff');
      rect(24, 15, 2, 2, '#fb7185');
      line(21, 13, 19, 9, '#64748b');
    },
    facing === -1
  );
}

function getRazorMothSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_razor_moth_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#67e8f9' : '#1e1b4b'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(9 - f, 10 - f, 18 + f * 2, 16, '#38bdf8');
        return;
      }
      const flap = [-5, 0, 5, 1][f];
      const hover = state === 'attack' ? [0, 2, 3, 1][f] : [0, -1, 0, 1][f];

      // Sharp glowing razor wings
      for (const side of [-1, 1]) {
        const wx = 18 + side * 3;
        line(wx, 17 + hover, wx + side * 12, 10 + flap + hover, '#0891b2');
        line(wx, 18 + hover, wx + side * 10, 15 + flap + hover, '#6366f1');
        line(wx, 19 + hover, wx + side * 8, 21 + Math.floor(flap * 0.4) + hover, '#4c1d95');
        line(wx + side * 2, 16 + hover, wx + side * 12, 10 + flap + hover, '#67e8f9');
        px(wx + side * 12, 10 + flap + hover, '#ffffff');
      }

      // Sleek crystalline thorax
      ellipse(18, 18 + hover, 3.6, 5, '#312e81');
      ellipse(17, 17 + hover, 2.5, 3.8, state === 'hurt' ? '#e11d48' : '#4f46e5');
      px(18, 18 + hover, '#67e8f9');
      rect(16, 13 + hover, 2, 2, '#f43f5e');
      px(16, 13 + hover, '#ffffff');
      rect(19, 13 + hover, 2, 2, '#f43f5e');
      px(19, 13 + hover, '#ffffff');
      // Antennae crests
      line(16, 12 + hover, 13, 7 + hover, '#38bdf8');
      line(20, 12 + hover, 23, 7 + hover, '#38bdf8');
    },
    facing === -1
  );
}

function getBulwarkDemonSprite(
  state: 'idle' | 'walk' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_bulwark_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#94a3b8' : '#0f172a'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(8 - f, 10 - f, 20 + f * 2, 18, '#fb7185');
        return;
      }
      const bob = state === 'walk' ? [0, 1, 0, 1][f] : 0;
      // Heavy boots
      rect(12, 26, 5, 6, '#1e293b');
      rect(19, 26, 5, 6, '#334155');
      // Bulky armor torso
      ellipse(17, 19 + bob, 6.8, 6.2, '#1e293b');
      ellipse(16, 18 + bob, 5, 4.4, state === 'hurt' ? '#e11d48' : '#475569');
      rect(14, 15 + bob, 4, 2, '#cbd5e1');
      // Pauldrons + helm
      ellipse(11, 14 + bob, 3.6, 2.6, '#334155');
      ellipse(17, 9 + bob, 5, 4, '#1e293b');
      rect(15, 9 + bob, 6, 2, '#0f172a');
      rect(16, 9 + bob, 2, 2, '#fb7185');
      px(17, 9 + bob, '#fde047');
      line(13, 6 + bob, 9, 2 + bob, '#f59e0b');
      line(21, 6 + bob, 25, 2 + bob, '#f59e0b');

      // Large front Rune Tower Shield / Energy Barrier
      rect(22, 10 + bob, 6, 18, '#334155');
      rect(23, 11 + bob, 4, 16, '#64748b');
      rect(24, 13 + bob, 2, 12, '#e2e8f0');
      rect(24, 17 + bob, 2, 3, '#38bdf8');
      if (state === 'block' || state === 'idle' || state === 'walk') {
        dither(27, 9 + bob, 5, 19, f % 2 === 0 ? '#38bdf8' : '#c084fc');
        line(29, 9 + bob, 29, 28 + bob, '#7dd3fc');
      }
    },
    facing === -1
  );
}

function getRiftSpitterSprite(
  state: 'idle' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_rift_spitter_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#e879f9' : '#2e1065'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(10 - f, 10 - f, 16 + f * 2, 16, '#e879f9');
        return;
      }
      const pulse = [0, 1, 0, -1][f];
      // Mini violet portal ring at base
      ellipse(18, 28, 8 + pulse, 3.2, '#4c1d95');
      ellipse(18, 28, 5.5, 2, '#c084fc');
      ellipse(18, 28, 3, 1, '#ffffff');

      // Demon torso emerging halfway out of the mini portal
      ellipse(18, 20, 5.2, 5.6, '#3b0764');
      ellipse(17, 19, 3.8, 4.2, state === 'hurt' ? '#e11d48' : '#7e22ce');
      ellipse(18, 12, 4.8, 4.2, '#4c1d95');
      line(14, 9, 10, 4, '#a855f7');
      px(10, 4, '#67e8f9');
      line(22, 9, 26, 4, '#a855f7');
      px(26, 4, '#67e8f9');

      // Glowing mouth/eyes charging energy burst
      rect(15, 11, 2, 2, '#fde047');
      rect(20, 11, 2, 2, '#fde047');
      if (state === 'attack') {
        ellipse(24, 16, 3, 3, '#e879f9');
        px(24, 16, '#ffffff');
      } else {
        rect(17, 18, 3, 3, '#c084fc');
      }
    },
    facing === -1
  );
}

function getPhaseStalkerSprite(
  state: 'idle' | 'walk' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_phase_stalker_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#f472b6' : '#090d1f'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(9 - f, 8 - f, 18 + f * 2, 20, '#c084fc');
        return;
      }
      const flicker = f % 2 === 1 ? -1 : 0;
      const lunge = state === 'attack' ? 3 : 0;
      // Ghostly phase echo trails
      dither(7 + lunge, 10, 7, 18, '#6b21a8');
      // Slim agile shadow-assassin silhouette
      line(16 + lunge, 23, 14 + lunge, 31, '#1e1b4b');
      line(20 + lunge, 23, 22 + lunge, 31, '#312e81');
      ellipse(18 + lunge + flicker, 18, 3.6, 5.5, '#1e1b4b');
      ellipse(18 + lunge + flicker, 17, 2.4, 4.2, state === 'hurt' ? '#f43f5e' : '#4c1d95');
      // Razor shoulder blades & horned hood
      line(14 + lunge, 15, 9 + lunge, 10, '#c084fc');
      line(21 + lunge, 15, 25 + lunge, 11, '#f472b6');
      ellipse(19 + lunge, 10, 4, 3.6, '#1e1b4b');
      rect(18 + lunge, 9, 2, 2, '#f43f5e');
      px(19 + lunge, 9, '#ffffff');
      rect(21 + lunge, 9, 2, 2, '#f43f5e');
      // Phase claw blade
      line(21 + lunge, 18, 29 + lunge, state === 'attack' ? 16 : 21, '#f472b6');
      px(30 + lunge, state === 'attack' ? 16 : 21, '#ffffff');
    },
    facing === -1
  );
}

function getAetherDrainerSprite(
  state: 'walk' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_aether_drainer_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#67e8f9' : '#1e1b4b'),
    ({ px, rect, ellipse, dither }) => {
      if (state === 'death') {
        dither(11 - f, 16 - f, 14 + f * 2, 12, '#38bdf8');
        return;
      }
      const squirm = [0, 1, 0, -1][f];
      // Sinuous leech body low to ground with glowing cyan-magenta veins
      ellipse(13, 27 + squirm, 3.6, 2.6, '#3b0764');
      ellipse(18, 25 - squirm, 4.2, 3.2, state === 'hurt' ? '#f43f5e' : '#581c87');
      ellipse(23, 26 + squirm, 3.8, 3, '#6b21a8');
      // Pulsing Aether-siphon veins along spine
      rect(12, 26 + squirm, 2, 1, '#38bdf8');
      rect(17, 23 - squirm, 3, 2, '#67e8f9');
      px(18, 23 - squirm, '#ffffff');
      rect(22, 25 + squirm, 2, 1, '#f472b6');
      // Hungry pincer jaws + eyes
      rect(25, 25 + squirm, 2, 2, '#fde047');
      px(27, 24 + squirm, '#ffffff');
      px(27, 27 + squirm, '#ffffff');
    },
    facing === -1
  );
}

function getBriarBruteSprite(
  state: 'idle' | 'walk' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_briar_brute_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#65a30d' : '#052e16'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(8 - f, 10 - f, 20 + f * 2, 18, '#4ade80');
        for (let i = 0; i < 6; i++) {
          const a = (Math.PI * 2 * i) / 6 + f * 0.3;
          px(Math.round(18 + Math.cos(a) * (4 + f * 3)), Math.round(18 + Math.sin(a) * (4 + f * 3)), '#bef264');
        }
        return;
      }
      const bob = state === 'walk' ? [0, 1, 0, -1][f] : 0;
      const lunge = state === 'attack' ? [0, -1, 3, 2][f] : 0;
      // Heavy moss-covered roots & legs
      rect(11, 25, 5, 7, '#14532d');
      rect(20 + lunge, 25, 5, 7, '#166534');
      // Broad gnarled wood-and-iron torso
      ellipse(17 + lunge, 18 + bob, 7, 6.5, '#14532d');
      ellipse(16 + lunge, 17 + bob, 5.2, 4.8, state === 'hurt' ? '#e11d48' : '#365314');
      line(13 + lunge, 14 + bob, 20 + lunge, 21 + bob, '#84cc16');
      // Horned timber skull + blazing amber eyes
      ellipse(17 + lunge, 9 + bob, 5, 4, '#14532d');
      line(13 + lunge, 7 + bob, 8 + lunge, 2 + bob, '#65a30d');
      px(8 + lunge, 2 + bob, '#bef264');
      line(21 + lunge, 7 + bob, 26 + lunge, 2 + bob, '#65a30d');
      px(26 + lunge, 2 + bob, '#bef264');
      rect(15 + lunge, 9 + bob, 2, 2, '#fde047');
      rect(19 + lunge, 9 + bob, 2, 2, '#fde047');
      // Thorny iron-oak tower shield & heavy club
      rect(22 + lunge, 11 + bob, 6, 17, '#3f6212');
      rect(23 + lunge, 12 + bob, 4, 15, '#65a30d');
      px(28 + lunge, 13 + bob, '#bef264');
      px(28 + lunge, 20 + bob, '#bef264');
      if (state === 'attack' && (f === 2 || f === 3)) {
        dither(25 + lunge, 11 + bob, 7, 16, '#f43f5e');
        line(29 + lunge, 10 + bob, 32 + lunge, 19 + bob, '#fde047');
      }
    },
    facing === -1
  );
}

function getSunPyromancerSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_sun_pyro_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#fbbf24' : '#450a0a'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(9 - f, 9 - f, 18 + f * 2, 18, '#f97316');
        px(18, 18, '#fef08a');
        return;
      }
      const hover = [0, -1, -2, -1][f];
      // Spinning golden solar halo behind cultist
      ellipse(18, 15 + hover, 8, 8, '#7c2d12');
      ellipse(18, 15 + hover, 6, 6, '#ea580c');
      ellipse(18, 15 + hover, 4, 4, '#290c14');
      // Flowing crimson-gold sand robes
      for (let r = 0; r < 14; r++) {
        const w = 3 + Math.floor(r * 0.28);
        rect(18 - w, 17 + hover + r, w * 2, 1, r % 3 === 0 ? '#b91c1c' : '#7f1d1d');
      }
      rect(15, 29 + hover, 6, 2, '#fbbf24');
      // Golden sun-mask & blazing eyes
      ellipse(18, 11 + hover, 4.5, 4.2, state === 'hurt' ? '#f43f5e' : '#b45309');
      rect(16, 10 + hover, 2, 2, '#fef08a');
      px(17, 10 + hover, '#ffffff');
      rect(19, 10 + hover, 2, 2, '#fef08a');
      // Solar flame staff & casting flare
      line(23, 25 + hover, 27, 8 + hover, '#d97706');
      ellipse(27, 7 + hover, state === 'attack' ? 3.5 : 2.2, state === 'attack' ? 3.5 : 2.2, '#f97316');
      px(27, 7 + hover, '#ffffff');
    },
    facing === -1
  );
}

function getCoreJuggernautSprite(
  state: 'idle' | 'walk' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_core_juggernaut_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#fb7185' : '#0c0612'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(7 - f, 8 - f, 22 + f * 2, 20, '#f43f5e');
        return;
      }
      const bob = state === 'walk' ? [0, 1, 0, 1][f] : 0;
      const slam = state === 'attack' ? [0, -2, 3, 2][f] : 0;
      // Colossal obsidian-magma legs
      rect(11, 24, 5, 8, '#1e1b2e');
      rect(20, 24, 5, 8, '#2d1f3d');
      // Massive furnace-plated torso with glowing crimson magma veins
      ellipse(18, 18 + bob + slam, 8, 7.2, '#1c1229');
      ellipse(17, 17 + bob + slam, 6.2, 5.4, state === 'hurt' ? '#f43f5e' : '#3b1d36');
      ellipse(18, 18 + bob + slam, 2.8, 2.8, '#fb923c');
      px(18, 18 + bob + slam, '#ffffff');
      // Giant spiked magma pauldrons
      ellipse(10, 13 + bob + slam, 4.2, 3.4, '#4c1d2e');
      ellipse(26, 13 + bob + slam, 4.2, 3.4, '#4c1d2e');
      line(8, 11 + bob + slam, 5, 6 + bob + slam, '#f43f5e');
      line(28, 11 + bob + slam, 31, 6 + bob + slam, '#f43f5e');
      // Crowned horned magma helm
      ellipse(18, 9 + bob + slam, 5, 4, '#1c1229');
      rect(15, 9 + bob + slam, 6, 2, '#f43f5e');
      px(17, 9 + bob + slam, '#fef08a');
      px(20, 9 + bob + slam, '#fef08a');
      // Giant siege hammer fist
      rect(25, 16 + bob + slam, 6, 11, '#475569');
      rect(26, 18 + bob + slam, 4, 7, '#f97316');
      if (state === 'attack' && f >= 2) {
        dither(22, 24, 12, 8, '#fde047');
      }
    },
    facing === -1
  );
}

function getVoidValkyrieSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_void_valkyrie_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#f472b6' : '#1b072e'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(8 - f, 8 - f, 20 + f * 2, 18, '#e879f9');
        return;
      }
      const wing = [-4, -1, 4, 0][f];
      const hover = [0, -1, -2, -1][f];
      // Swept crimson-feather razor wings
      for (const s of [-1, 1]) {
        const wx = 18 + s * 3;
        line(wx, 14 + hover, wx + s * 12, 6 + wing + hover, '#9f1239');
        line(wx, 15 + hover, wx + s * 11, 10 + wing + hover, '#e11d48');
        line(wx, 16 + hover, wx + s * 9, 14 + wing + hover, '#f472b6');
        px(wx + s * 12, 6 + wing + hover, '#ffffff');
      }
      // Sleek obsidian-rose armored body
      ellipse(18, 17 + hover, 4, 5.5, '#3b0764');
      ellipse(18, 16 + hover, 2.8, 4, state === 'hurt' ? '#ffffff' : '#be123c');
      // Helmed Valkyrie head + twin plumes
      ellipse(18, 10 + hover, 4, 3.6, '#1e1b4b');
      line(15, 8 + hover, 10, 3 + hover, '#f43f5e');
      line(21, 8 + hover, 26, 3 + hover, '#f43f5e');
      rect(17, 10 + hover, 3, 2, '#fef08a');
      // Long crimson-white energy lance
      line(14, 21 + hover, 32, state === 'attack' ? 16 + hover : 19 + hover, '#f43f5e');
      line(22, 19 + hover, 33, state === 'attack' ? 16 + hover : 19 + hover, '#ffffff');
    },
    facing === -1
  );
}

function getStarlightWraithSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_starlight_wraith_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#7dd3fc' : '#091538'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(9 - f, 9 - f, 18 + f * 2, 18, '#fde047');
        return;
      }
      const hover = [0, -1, -2, -1][f];
      dither(11, 10 + hover, 14, 18, '#0284c7');
      // Flowing star-spotted indigo shroud
      for (let r = 0; r < 15; r++) {
        const w = 4 + Math.floor(r * 0.22);
        rect(18 - w, 15 + hover + r, w * 2, 1, r % 2 === 0 ? '#1e3a8a' : '#172554');
      }
      px(16, 22 + hover, '#fde047');
      px(20, 26 + hover, '#67e8f9');
      // Celestial crown & glowing star face
      ellipse(18, 11 + hover, 4.4, 4, state === 'hurt' ? '#f43f5e' : '#1e40af');
      line(14, 8 + hover, 14, 4 + hover, '#fde047');
      line(18, 7 + hover, 18, 2 + hover, '#ffffff');
      line(22, 8 + hover, 22, 4 + hover, '#fde047');
      rect(16, 11 + hover, 2, 2, '#fde047');
      rect(19, 11 + hover, 2, 2, '#fde047');
      // Orbiting golden star core
      const sx = 24 + (f % 2);
      const sy = 16 + hover;
      rect(sx - 1, sy - 1, 3, 3, '#fbbf24');
      px(sx, sy, '#ffffff');
    },
    facing === -1
  );
}

function getAstralTemplarSprite(
  state: 'idle' | 'walk' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_astral_templar_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#fde047' : '#0f172a'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(8 - f, 9 - f, 20 + f * 2, 18, '#38bdf8');
        return;
      }
      const bob = state === 'walk' ? [0, 1, 0, 1][f] : 0;
      const lunge = state === 'attack' ? [0, -1, 3, 2][f] : 0;
      rect(13, 25, 4, 7, '#1e3a8a');
      rect(19 + lunge, 25, 4, 7, '#1d4ed8');
      ellipse(18 + lunge, 19 + bob, 6.2, 6, '#1e3a8a');
      ellipse(17 + lunge, 18 + bob, 4.6, 4.2, state === 'hurt' ? '#e11d48' : '#3b82f6');
      rect(15 + lunge, 16 + bob, 5, 4, '#fbbf24');
      // Golden Templar Greathelm
      ellipse(18 + lunge, 9 + bob, 4.8, 4.2, '#b45309');
      ellipse(17 + lunge, 8 + bob, 3.6, 3, '#fbbf24');
      rect(16 + lunge, 9 + bob, 5, 2, '#082f49');
      px(19 + lunge, 9 + bob, '#38bdf8');
      // Towering Aether-Gold Shield & Rune Blade
      rect(22 + lunge, 11 + bob, 5, 16, '#eab308');
      rect(23 + lunge, 13 + bob, 3, 12, '#38bdf8');
      if (state === 'attack' && f >= 2) {
        line(24 + lunge, 17 + bob, 33 + lunge, 14 + bob, '#67e8f9');
        px(33 + lunge, 14 + bob, '#ffffff');
      }
    },
    facing === -1
  );
}

function getPrismSeraphSprite(
  state: 'fly' | 'attack' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_prism_seraph_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? '#e0f2fe' : '#1e1b4b'),
    ({ px, rect, line, ellipse, dither }) => {
      if (state === 'death') {
        dither(8 - f, 8 - f, 20 + f * 2, 20, '#67e8f9');
        return;
      }
      const flap = [-4, 0, 4, 0][f];
      const hover = [0, -1, -2, -1][f];
      // Four crystalline prism wings
      for (const s of [-1, 1]) {
        line(18 + s * 3, 14 + hover, 18 + s * 13, 6 + flap + hover, '#38bdf8');
        line(18 + s * 3, 17 + hover, 18 + s * 11, 14 + flap + hover, '#e879f9');
        line(18 + s * 3, 20 + hover, 18 + s * 9, 22 - flap + hover, '#fde047');
        px(18 + s * 13, 6 + flap + hover, '#ffffff');
      }
      // Geometric faceted crystal diamond core body
      line(18, 7 + hover, 23, 16 + hover, '#0284c7');
      line(23, 16 + hover, 18, 27 + hover, '#0284c7');
      line(18, 27 + hover, 13, 16 + hover, '#0284c7');
      line(13, 16 + hover, 18, 7 + hover, '#0284c7');
      ellipse(18, 16 + hover, 4, 6, state === 'hurt' ? '#f43f5e' : '#38bdf8');
      rect(17, 13 + hover, 2, 5, '#ffffff');
      px(18, 12 + hover, '#fde047');
    },
    facing === -1
  );
}

// ============================================================================
// WORLDS 5-10 EXCLUSIVE DEMON SPRITES (36 Bespoke Animated Pixel Sprites)
// ============================================================================

type NewSpritePainter = (
  helpers: {
    px: (x: number, y: number, c: string) => void;
    rect: (x: number, y: number, w: number, h: number, c: string) => void;
    line: (x0: number, y0: number, x1: number, y1: number, c: string) => void;
    ellipse: (cx: number, cy: number, rx: number, ry: number, c: string) => void;
    dither: (x: number, y: number, w: number, h: number, c: string) => void;
  },
  f: number,
  state: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death'
) => void;

function buildCustomDemon(
  key: string,
  outlineLight: string,
  outlineDark: string,
  deathColor: string,
  state: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1,
  painter: NewSpritePainter
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  return buildShadedSprite(
    `demon_v5_${key}_${state}_${f}`,
    36,
    36,
    (_n, isLightSide) => (isLightSide ? outlineLight : outlineDark),
    (h) => {
      if (state === 'death') {
        h.dither(8 - f, 9 - f, 20 + f * 2, 18, deathColor);
        return;
      }
      painter(h, f, state);
    },
    facing === -1
  );
}

function getWorld5to10EnemySprite(
  kind: EnemyKind,
  state: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death',
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement | null {
  switch (kind) {
    // ---------------- WORLD 5: TWILIGHT ENT CITADEL (Image 1 & 3) ----------------
    case 'mushroom_brute':
      return buildCustomDemon('mushroom_brute', '#fca5a5', '#2a0a0a', '#ef4444', state, frame, facing, ({ px, rect, ellipse, line }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, -1][f] : 0;
        const slam = st === 'attack' ? [0, -2, 3, 1][f] : 0;
        // Root legs
        rect(12, 25, 4, 7, '#5c4033');
        rect(20, 25, 4, 7, '#78523d');
        // Mushroom stalk body
        ellipse(18, 22 + bob + slam, 6, 5.5, st === 'hurt' ? '#f43f5e' : '#f5d0a9');
        rect(16, 19 + bob + slam, 2, 2, '#1e1b4b');
        px(16, 19 + bob + slam, '#fde047');
        rect(20, 19 + bob + slam, 2, 2, '#1e1b4b');
        px(20, 19 + bob + slam, '#fde047');
        // Wide spotted red cap
        ellipse(18, 12 + bob + slam, 10.5, 5.8, '#b91c1c');
        ellipse(17, 11 + bob + slam, 8, 4, '#ef4444');
        rect(12, 9 + bob + slam, 3, 2, '#fef3c7');
        rect(19, 8 + bob + slam, 3, 2, '#fef3c7');
        rect(24, 11 + bob + slam, 2, 2, '#fef3c7');
        if (st === 'attack') {
          line(8, 26, 28, 26, '#fb923c');
        }
      });
    case 'canopy_bat':
      return buildCustomDemon('canopy_bat', '#e879f9', '#1e082b', '#c084fc', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const flap = [-5, -1, 5, 1][f];
        const hov = [0, -1, -2, -1][f];
        for (const s of [-1, 1]) {
          line(18 + s * 3, 16 + hov, 18 + s * 13, 10 + flap + hov, '#6b21a8');
          line(18 + s * 3, 18 + hov, 18 + s * 12, 14 + flap + hov, '#a855f7');
          px(18 + s * 13, 10 + flap + hov, '#f0abfc');
        }
        ellipse(18, 17 + hov, 4.5, 5, st === 'hurt' ? '#f43f5e' : '#3b0764');
        line(15, 12 + hov, 14, 7 + hov, '#7e22ce');
        line(21, 12 + hov, 22, 7 + hov, '#7e22ce');
        rect(16, 15 + hov, 2, 2, '#f43f5e');
        rect(19, 15 + hov, 2, 2, '#f43f5e');
        px(17, 19 + hov, '#ffffff');
        px(19, 19 + hov, '#ffffff');
      });
    case 'moss_zombie':
      return buildCustomDemon('moss_zombie', '#86efac', '#0a2614', '#4ade80', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const limp = st === 'walk' ? [0, 1, -1, 0][f] : 0;
        const lunge = st === 'attack' ? [0, 1, 3, 2][f] : 0;
        rect(14, 25, 3, 7, '#166534');
        rect(19 + lunge, 25, 3, 7, '#15803d');
        ellipse(17 + lunge, 19 + limp, 4.5, 6, st === 'hurt' ? '#f43f5e' : '#14532d');
        rect(14 + lunge, 14 + limp, 6, 3, '#4ade80');
        ellipse(18 + lunge, 11 + limp, 4.2, 4, '#22c55e');
        px(19 + lunge, 10 + limp, '#fde047');
        // Clawed zombie arms outstretched
        line(20 + lunge, 17 + limp, 29 + lunge, 15 + limp, '#4ade80');
        px(29 + lunge, 15 + limp, '#dcfce7');
      });
    case 'thorn_weaver':
      return buildCustomDemon('thorn_weaver', '#bef264', '#122409', '#84cc16', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hover = [0, -1, -2, -1][f];
        const whip = st === 'attack' ? [0, -3, 5, 2][f] : [-1, 1, 2, 0][f];
        for (let r = 0; r < 13; r++) {
          const sway = Math.round(Math.sin(r * 0.4 + f * 1.2) * 1.2);
          const w = 3 + Math.floor(r * 0.28);
          rect(18 - w + sway, 17 + hover + r, w * 2, 1, r > 10 ? '#84cc16' : r % 2 === 0 ? '#3f6212' : '#1a2e05');
        }
        ellipse(18, 12 + hover, 4.8, 4.4, st === 'hurt' ? '#f43f5e' : '#4d7c0f');
        line(15, 8 + hover, 12, 3 + hover, '#a3e635');
        line(21, 8 + hover, 24, 3 + hover, '#a3e635');
        rect(16, 11 + hover, 2, 2, '#fef08a');
        rect(19, 11 + hover, 2, 2, '#fef08a');
        line(22, 17 + hover, 29, 11 + hover + whip, '#84cc16');
        line(23, 18 + hover, 31, 13 + hover + whip, '#bef264');
        px(31, 13 + hover + whip, '#fef08a');
      });
    case 'crystal_sapling':
      return buildCustomDemon('crystal_sapling', '#c084fc', '#1a0a2e', '#a855f7', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = st === 'walk' ? [-1, 1, 1, -1][f] : 0;
        const bob = [0, -1, 0, 1][f];
        const lunge = st === 'attack' ? 2 : 0;
        rect(14 - stride, 24, 3, 7, '#78350f');
        rect(19 + stride + lunge, 24, 3, 7, '#92400e');
        ellipse(18 + lunge, 19 + bob, 5, 5.2, st === 'hurt' ? '#f43f5e' : '#78350f');
        line(18 + lunge, 14 + bob, 18 + lunge, 4 + bob, '#a855f7');
        line(15 + lunge, 13 + bob, 12 + lunge, 7 + bob, '#c084fc');
        line(21 + lunge, 13 + bob, 24 + lunge, 7 + bob, '#e879f9');
        px(18 + lunge, 4 + bob, '#ffffff');
        rect(16 + lunge, 17 + bob, 2, 2, '#e879f9');
        rect(19 + lunge, 17 + bob, 2, 2, '#f0abfc');
      });
    case 'forest_warden':
      return buildCustomDemon('forest_warden', '#a7f3d0', '#0b1c14', '#34d399', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const lunge = st === 'attack' ? [0, -1, 3, 2][f] : 0;
        rect(13, 24, 4, 8, '#451a03');
        rect(19 + lunge, 24, 4, 8, '#78350f');
        ellipse(18 + lunge, 17 + bob, 6.5, 6.5, st === 'hurt' ? '#f43f5e' : '#573b26');
        rect(14 + lunge, 11 + bob, 8, 4, '#10b981');
        // Bark shield & horned visor
        ellipse(18 + lunge, 9 + bob, 4.5, 4, '#451a03');
        line(14 + lunge, 7 + bob, 11 + lunge, 3 + bob, '#34d399');
        line(22 + lunge, 7 + bob, 25 + lunge, 3 + bob, '#34d399');
        rect(19 + lunge, 9 + bob, 3, 2, '#f43f5e');
        rect(23 + lunge, 12 + bob, 4, 14, '#15803d');
        px(24 + lunge, 18 + bob, '#a855f7');
      });

    // ---------------- WORLD 6: OBSIDIAN ALCHEMY LAB (Image 1 & 2) ----------------
    case 'slime_larva':
      return buildCustomDemon('slime_larva', '#67e8f9', '#083344', '#22d3ee', state, frame, facing, ({ px, rect, ellipse }, f, st) => {
        const squish = [0, 1, 0, -1][f];
        ellipse(18, 24 + squish, 9 - squish, 5 + squish, st === 'hurt' ? '#f43f5e' : '#0891b2');
        ellipse(17, 23 + squish, 7, 3.5, '#22d3ee');
        // Magenta crystal spines along back
        rect(12, 16 + squish, 2, 4, '#e879f9');
        rect(16, 15 + squish, 2, 5, '#d946ef');
        rect(20, 17 + squish, 2, 4, '#e879f9');
        rect(22, 22 + squish, 3, 2, '#cffafe');
        px(24, 22 + squish, '#082f49');
      });
    case 'failed_homunculus':
      return buildCustomDemon('failed_homunculus', '#fda4af', '#24091e', '#f43f5e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = [0, 1, 0, -1][f];
        const atk = st === 'attack' ? [0, 1, 3, 1][f] : 0;
        rect(14, 25, 3, 7, '#64748b');
        rect(19 + atk, 25, 3, 7, '#475569');
        ellipse(18 + atk, 18 + bob, 5, 5.5, st === 'hurt' ? '#ffffff' : '#be123c');
        rect(14 + atk, 15 + bob, 8, 3, '#c084fc');
        ellipse(18 + atk, 10 + bob, 4.2, 4, '#9f1239');
        rect(19 + atk, 9 + bob, 3, 2, '#67e8f9');
        line(22 + atk, 18 + bob, 30 + atk, 16 + bob, '#38bdf8');
        px(30 + atk, 16 + bob, '#ffffff');
      });
    case 'plague_alchemist':
      return buildCustomDemon('plague_alchemist', '#a855f7', '#0f0721', '#c084fc', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        for (let r = 0; r < 14; r++) {
          const w = 3 + Math.floor(r * 0.25);
          rect(18 - w, 17 + hov + r, w * 2, 1, r % 2 === 0 ? '#4c1d95' : '#2e1065');
        }
        ellipse(18, 11 + hov, 4.5, 4, st === 'hurt' ? '#f43f5e' : '#6b21a8');
        // Pointed plague beak mask
        line(20, 11 + hov, 25, 13 + hov, '#e2e8f0');
        px(19, 10 + hov, '#38bdf8');
        // Glowing vial tank on back & flask
        rect(10, 15 + hov, 4, 8, '#0284c7');
        rect(11, 16 + hov, 2, 6, '#67e8f9');
        ellipse(25, 18 + hov, 2.5, 2.5, st === 'attack' ? '#e879f9' : '#22d3ee');
      });
    case 'crystal_hound':
      return buildCustomDemon('crystal_hound', '#c084fc', '#140826', '#d946ef', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = [0, 3, 0, -3][f];
        const lunge = st === 'attack' ? 3 : 0;
        line(11, 24, 10 + stride, 30, '#4c1d95');
        line(14, 24, 14 - stride, 30, '#581c87');
        line(22, 24, 21 + stride, 30, '#4c1d95');
        line(25, 24, 26 - stride, 30, '#7e22ce');
        ellipse(18 + lunge, 21, 7.8, 4.4, st === 'hurt' ? '#f43f5e' : '#3b0764');
        line(12 + lunge, 17, 9 + lunge, 10, '#c084fc');
        line(16 + lunge, 16, 15 + lunge, 8, '#e879f9');
        line(20 + lunge, 17, 21 + lunge, 10, '#a855f7');
        px(15 + lunge, 8, '#ffffff');
        ellipse(25 + lunge, 17, 4.2, 3.4, '#581c87');
        rect(26 + lunge, 16, 2, 2, '#fde047');
        px(29 + lunge, 19, '#ffffff');
      });
    case 'spore_eye':
      return buildCustomDemon('spore_eye', '#f0abfc', '#1e0836', '#e879f9', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const glare = st === 'attack' ? 2 : 0;
        ellipse(18, 15 + hov, 6.5, 6.5, st === 'hurt' ? '#f43f5e' : '#6b21a8');
        ellipse(18, 15 + hov, 4.1, 4.1, '#fae8ff');
        ellipse(19 + glare, 15 + hov, 2.2, 2.7, st === 'attack' ? '#f43f5e' : '#d946ef');
        px(19 + glare, 14 + hov, '#ffffff');
        line(14, 21 + hov, 12 + (f % 2) * 2, 30 + hov, '#a855f7');
        line(18, 22 + hov, 18 - (f % 2), 31 + hov, '#c084fc');
        line(22, 21 + hov, 24 - (f % 2) * 2, 30 + hov, '#a855f7');
      });
    case 'bio_juggernaut':
      return buildCustomDemon('bio_juggernaut', '#38bdf8', '#09152b', '#06b6d4', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const slam = st === 'attack' ? [0, -2, 3, 2][f] : 0;
        rect(11, 24, 5, 8, '#1e293b');
        rect(20, 24, 5, 8, '#334155');
        ellipse(18, 17 + bob + slam, 8.2, 7.2, st === 'hurt' ? '#f43f5e' : '#312e81');
        // Glass mutagen dome core
        ellipse(18, 16 + bob + slam, 4.2, 4.2, '#0284c7');
        ellipse(18, 15 + bob + slam, 2.5, 2.5, '#67e8f9');
        px(17, 14 + bob + slam, '#ffffff');
        // Heavy crystal gauntlet
        rect(25, 16 + bob + slam, 6, 11, '#4c1d95');
        rect(26, 18 + bob + slam, 4, 7, '#e879f9');
        line(9, 12 + bob + slam, 6, 6 + bob + slam, '#c084fc');
      });

    // ---------------- WORLD 7: ASTRAL CLOCKTOWER (Image 1) ----------------
    case 'automaton':
      return buildCustomDemon('automaton', '#fde047', '#291705', '#f59e0b', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? [0, 1, 3, 2][f] : 0;
        rect(14, 24, 3, 8, '#78350f');
        rect(19 + atk, 24, 3, 8, '#b45309');
        rect(13 + atk, 14 + bob, 10, 10, st === 'hurt' ? '#f43f5e' : '#d97706');
        ellipse(18 + atk, 19 + bob, 2.5, 2.5, '#38bdf8');
        px(18 + atk, 19 + bob, '#ffffff');
        rect(15 + atk, 7 + bob, 6, 6, '#92400e');
        rect(18 + atk, 9 + bob, 3, 2, '#fef08a');
        // Clock-key winding handle on back
        line(10 + atk, 16 + bob, 7 + atk, 16 + bob, '#fbbf24');
        ellipse(6 + atk, 16 + bob, 2, 2.5, '#fde047');
        line(23 + atk, 17 + bob, 31 + atk, 14 + bob, '#cbd5e1');
      });
    case 'dark_tracker':
      return buildCustomDemon('dark_tracker', '#94a3b8', '#090d16', '#38bdf8', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = [0, 3, 0, -3][f];
        const slash = st === 'attack' ? [0, -3, 4, 1][f] : 0;
        line(14, 16, 6, 14 + (f % 2) * 2, '#1e293b');
        rect(14 + stride, 24, 3, 8, '#1e293b');
        rect(19 - stride, 24, 3, 8, '#334155');
        ellipse(18 + (st === 'attack' ? 2 : 0), 17, 5.2, 6, st === 'hurt' ? '#f43f5e' : '#1e293b');
        ellipse(18 + (st === 'attack' ? 2 : 0), 10, 4.2, 4, '#0f172a');
        rect(19 + (st === 'attack' ? 2 : 0), 9, 3, 2, '#f43f5e');
        line(22, 17, 31, 13 + slash, '#cbd5e1');
        line(14, 17, 7, 20 - slash, '#38bdf8');
        px(31, 13 + slash, '#ffffff');
      });
    case 'dual_slasher':
      return buildCustomDemon('dual_slasher', '#fb7185', '#1c0512', '#f43f5e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const lean = st === 'attack' ? 3 : 1;
        const slash = st === 'attack' ? [0, -3, 4, 2][f] : 0;
        rect(13, 24, 3, 8, '#4c0519');
        rect(20 + (st === 'walk' ? f % 2 : 0), 24, 3, 8, '#881337');
        ellipse(18 + lean, 17, 5.2, 6, st === 'hurt' ? '#ffffff' : '#9f1239');
        line(11 + lean, 10, 25 + lean, 10, '#fbbf24');
        ellipse(18 + lean, 9, 5.5, 2.2, '#b45309');
        rect(19 + lean, 11, 2, 2, '#fde047');
        line(22 + lean, 16, 32 + lean, 11 + slash, '#fb7185');
        line(22 + lean, 19, 32 + lean, 22 - slash, '#f43f5e');
        px(32 + lean, 11 + slash, '#ffffff');
      });
    case 'bell_cursed':
      return buildCustomDemon('bell_cursed', '#fbbf24', '#1a1005', '#eab308', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const ringSway = st === 'attack' ? [-2, 2, -2, 2][f] : [-1, 0, 1, 0][f];
        ellipse(18 + ringSway, 16 + hov, 7.6, 8.6, st === 'hurt' ? '#f43f5e' : '#b45309');
        rect(10 + ringSway, 19 + hov, 16, 4, '#eab308');
        rect(12 + ringSway, 12 + hov, 12, 3, '#fde047');
        ellipse(18 - ringSway, 25 + hov, 2.6, 2.6, '#fef08a');
        rect(15 + ringSway, 16 + hov, 2, 2, '#090d16');
        rect(19 + ringSway, 16 + hov, 2, 2, '#090d16');
        px(16 + ringSway, 16 + hov, '#38bdf8');
        px(20 + ringSway, 16 + hov, '#38bdf8');
      });
    case 'bombardier':
      return buildCustomDemon('bombardier', '#fb923c', '#1f0b05', '#f97316', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = [0, 1, 0, -1][f];
        const heave = st === 'attack' ? [0, -3, 2, 0][f] : 0;
        rect(13, 24, 4, 8, '#334155');
        rect(19, 24, 4, 8, '#475569');
        ellipse(18, 17 + bob, 6, 6, st === 'hurt' ? '#ffffff' : '#7c2d12');
        rect(11, 14 + bob, 4, 9, '#94a3b8');
        ellipse(18, 9 + bob, 4, 3.8, '#9a3412');
        rect(19, 9 + bob, 3, 2, '#fde047');
        ellipse(26 + heave, 12 + bob + heave, 3.4, 3.4, '#1e293b');
        px(26 + heave, 8 + bob + heave, '#fb923c');
        px(27 + heave, 7 + bob + heave, '#fef08a');
      });
    case 'royal_guard':
      return buildCustomDemon('royal_guard', '#38bdf8', '#09112b', '#60a5fa', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? [0, -1, 3, 2][f] : 0;
        rect(12, 24, 4, 8, '#1e3a8a');
        rect(20 + atk, 24, 4, 8, '#1d4ed8');
        ellipse(18 + atk, 17 + bob, 6.2, 6.2, st === 'hurt' ? '#f43f5e' : '#1e40af');
        rect(15 + atk, 14 + bob, 6, 5, '#fbbf24');
        ellipse(18 + atk, 8 + bob, 4.5, 4.2, '#eab308');
        rect(19 + atk, 8 + bob, 3, 2, '#67e8f9');
        // Heavy Brass Halberd + Shield
        line(24 + atk, 27, 27 + atk, 4 + bob, '#cbd5e1');
        line(27 + atk, 5 + bob, 31 + atk, 9 + bob, '#fde047');
        px(27 + atk, 4 + bob, '#ffffff');
      });

    // ---------------- WORLD 8: TOXIC NECROPOLIS (Image 1) ----------------
    case 'plague_rat':
      return buildCustomDemon('plague_rat', '#f472b6', '#24081e', '#e879f9', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hop = [0, -1, 0, 1][f];
        const lunge = st === 'attack' ? 3 : 0;
        line(4, 25 - (f % 2), 11 + lunge, 22, '#be185d');
        ellipse(17 + lunge, 23 + hop, 7.6, 4.5, st === 'hurt' ? '#ffffff' : '#6b21a8');
        ellipse(24 + lunge, 22 + hop, 3.8, 3, '#9333ea');
        rect(24 + lunge, 20 + hop, 2, 2, '#4ade80');
        px(28 + lunge, 22 + hop, '#f472b6');
        rect(13 + (st === 'walk' ? f % 2 : 0), 26, 3, 4, '#581c87');
        rect(21 - (st === 'walk' ? f % 2 : 0) + lunge, 26, 3, 4, '#7e22ce');
      });
    case 'scorpion_stalker':
      return buildCustomDemon('scorpion_stalker', '#4ade80', '#062111', '#22c55e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const scurry = [0, 1, -1, 0][f];
        const sting = st === 'attack' ? 3 : 0;
        ellipse(17, 23, 6.5, 4, st === 'hurt' ? '#f43f5e' : '#15803d');
        for (let l = 0; l < 3; l++) {
          line(13 + l * 4, 26, 12 + l * 4 + scurry, 30, '#86efac');
        }
        line(11, 21, 8, 13, '#166534');
        line(8, 13, 14 + sting, 9, '#22c55e');
        line(14 + sting, 9, 20 + sting, 11, '#a3e635');
        px(21 + sting, 11, '#fef08a');
        line(23, 21, 30 + sting, 18, '#4ade80');
        rect(24, 21, 2, 2, '#fde047');
      });
    case 'tentacle_horror':
      return buildCustomDemon('tentacle_horror', '#38bdf8', '#081b33', '#22d3ee', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const writhe = [-3, 0, 3, 0][f];
        ellipse(18, 22, 7.5, 6.5, st === 'hurt' ? '#f43f5e' : '#0f766e');
        ellipse(18, 16, 4.6, 4.6, '#0d9488');
        ellipse(19, 15, 2.5, 2.5, '#fef08a');
        px(19, 15, '#dc2626');
        line(12, 20, 5, 11 + writhe, '#2dd4bf');
        line(24, 20, 31, 12 - writhe, '#5eead4');
        px(31, 12 - writhe, '#ffffff');
      });
    case 'toxic_spitter':
      return buildCustomDemon('toxic_spitter', '#a3e635', '#112104', '#84cc16', state, frame, facing, ({ px, rect, ellipse }, f, st) => {
        const pulse = [0, 1, 0, -1][f];
        const spit = st === 'attack' ? 3 : 0;
        ellipse(18, 22, 6.2, 6.6, st === 'hurt' ? '#f43f5e' : '#365314');
        ellipse(18, 20 + pulse, 4.8, 4.8, '#65a30d');
        ellipse(18 + spit, 12, 4.6, 3.8, '#4d7c0f');
        rect(19 + spit, 11, 3, 2, '#fef08a');
        rect(22 + spit, 13, 5, 2, '#bef264');
        px(26 + spit, 13, '#ffffff');
      });
    case 'shield_bearer':
      return buildCustomDemon('shield_bearer', '#4ade80', '#071f14', '#10b981', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? 3 : 0;
        rect(13, 24, 4, 8, '#1e293b');
        rect(19 + atk, 24, 4, 8, '#334155');
        ellipse(17 + atk, 18 + bob, 5.5, 6, st === 'hurt' ? '#f43f5e' : '#065f46');
        ellipse(17 + atk, 10 + bob, 4, 3.8, '#047857');
        rect(18 + atk, 9 + bob, 2, 2, '#fde047');
        // Huge toxic-trimmed tower shield
        rect(22 + atk, 10 + bob, 5, 18, '#334155');
        rect(23 + atk, 12 + bob, 3, 14, '#22c55e');
        line(24 + atk, 14 + bob, 24 + atk, 22 + bob, '#bbf7d0');
      });
    case 'necromancer_acolyte':
      return buildCustomDemon('necromancer_acolyte', '#c084fc', '#140624', '#a855f7', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        for (let r = 0; r < 14; r++) {
          const w = 3 + Math.floor(r * 0.28);
          rect(18 - w, 17 + hov + r, w * 2, 1, r % 2 === 0 ? '#3b0764' : '#1e1b4b');
        }
        ellipse(18, 11 + hov, 4.5, 4.2, st === 'hurt' ? '#f43f5e' : '#581c87');
        rect(16, 10 + hov, 2, 2, '#4ade80');
        rect(19, 10 + hov, 2, 2, '#4ade80');
        // Bone staff with green soul flame
        line(24, 26 + hov, 26, 7 + hov, '#e2e8f0');
        ellipse(26, 6 + hov, 2.5, 2.5, '#4ade80');
        px(26, 6 + hov, '#ffffff');
      });

    // ---------------- WORLD 9: CRIMSON DREAD ARMADA (Image 1) ----------------
    case 'storm_slammer':
      return buildCustomDemon('storm_slammer', '#38bdf8', '#08162e', '#0ea5e9', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = [0, 1, 0, -1][f];
        const slam = st === 'attack' ? [0, -2, 3, 2][f] : 0;
        rect(12, 24, 5, 8, '#0f172a');
        rect(19, 24, 5, 8, '#1e293b');
        ellipse(18, 17 + bob + slam, 8.2, 6.8, st === 'hurt' ? '#f43f5e' : '#0369a1');
        // Snapping toothed maw across chest
        rect(14, 17 + bob + slam, 8, 3, '#090d16');
        px(15, 17 + bob + slam, '#ffffff');
        px(18, 19 + bob + slam, '#ffffff');
        px(20, 17 + bob + slam, '#ffffff');
        ellipse(18, 10 + bob + slam, 4.5, 3.8, '#0284c7');
        rect(19, 9 + bob + slam, 3, 2, '#fde047');
      });
    case 'pirate_cannoneer':
      return buildCustomDemon('pirate_cannoneer', '#fb7185', '#24050e', '#f43f5e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        rect(13, 24, 4, 8, '#450a0a');
        rect(19, 24, 4, 8, '#7f1d1d');
        ellipse(18, 18 + bob, 5.8, 5.8, st === 'hurt' ? '#ffffff' : '#991b1b');
        ellipse(18, 11 + bob, 4.2, 3.8, '#dc2626');
        // Pirate bandana & eye gleam
        rect(13, 7 + bob, 10, 3, '#1e293b');
        rect(19, 10 + bob, 2, 2, '#fde047');
        // Heavy iron deck cannon
        rect(20, 14 + bob, 11, 5, '#334155');
        rect(28, 15 + bob, 3, 3, '#fb923c');
        px(30, 16 + bob, '#fef08a');
      });
    case 'harpy_crossbow':
      return buildCustomDemon('harpy_crossbow', '#60a5fa', '#09142e', '#3b82f6', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const flap = [-5, 0, 5, 0][f];
        const hov = [0, -1, -2, -1][f];
        const drawBack = st === 'attack' ? -2 : 0;
        for (const s of [-1, 1]) {
          line(18 + s * 3, 15 + hov, 18 + s * 14, 7 + flap + hov, '#1d4ed8');
          line(18 + s * 3, 17 + hov, 18 + s * 12, 13 + flap + hov, '#60a5fa');
        }
        ellipse(18, 17 + hov, 4.6, 5.2, st === 'hurt' ? '#f43f5e' : '#1e3a8a');
        ellipse(18, 11 + hov, 4, 3.6, '#2563eb');
        rect(19, 10 + hov, 2, 2, '#fde047');
        line(22 + drawBack, 16 + hov, 31 + drawBack, 16 + hov, '#b45309');
        line(27 + drawBack, 11 + hov, 27 + drawBack, 21 + hov, '#cbd5e1');
        px(31 + drawBack, 16 + hov, '#38bdf8');
      });
    case 'barrel_grenadier':
      return buildCustomDemon('barrel_grenadier', '#fbbf24', '#261404', '#f59e0b', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hop = [0, 1, 0, -1][f];
        rect(13, 25, 3, 7, '#78350f');
        rect(20, 25, 3, 7, '#92400e');
        ellipse(18, 18 + hop, 6.5, 6.8, st === 'hurt' ? '#f43f5e' : '#92400e');
        rect(12, 15 + hop, 12, 2, '#475569');
        rect(12, 20 + hop, 12, 2, '#475569');
        rect(16, 17 + hop, 2, 2, '#fef08a');
        rect(20, 17 + hop, 2, 2, '#fef08a');
        line(18, 11 + hop, 18, 6 + hop, '#cbd5e1');
        px(18, 5 + hop, '#f97316');
        px(19, 4 + hop, '#fef08a');
      });
    case 'iron_anchorite':
      return buildCustomDemon('iron_anchorite', '#cbd5e1', '#090f1a', '#64748b', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? [0, -1, 4, 2][f] : 0;
        rect(12, 24, 5, 8, '#1e293b');
        rect(19 + atk, 24, 5, 8, '#334155');
        ellipse(18 + atk, 17 + bob, 6.5, 6.5, st === 'hurt' ? '#f43f5e' : '#334155');
        ellipse(18 + atk, 9 + bob, 5, 4.6, '#475569');
        ellipse(19 + atk, 9 + bob, 2.2, 2.2, '#38bdf8');
        px(19 + atk, 9 + bob, '#ffffff');
        line(25 + atk, 12 + bob, 26 + atk, 29, '#94a3b8');
        line(21 + atk, 25, 30 + atk, 25, '#cbd5e1');
      });
    case 'sea_wraith':
      return buildCustomDemon('sea_wraith', '#67e8f9', '#051e29', '#22d3ee', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const slash = st === 'attack' ? [0, -3, 4, 1][f] : 0;
        for (let r = 0; r < 14; r++) {
          const sway = Math.round(Math.sin(r * 0.4 + f * 1.2) * 1.2);
          const w = 3 + Math.floor(r * 0.25);
          rect(18 - w + sway, 16 + hov + r, w * 2, 1, r % 2 === 0 ? '#0e7490' : '#164e63');
        }
        ellipse(18, 11 + hov, 4.5, 4.2, st === 'hurt' ? '#f43f5e' : '#0891b2');
        rect(16, 10 + hov, 2, 2, '#cffafe');
        rect(19, 10 + hov, 2, 2, '#cffafe');
        line(23, 18 + hov, 30, 8 + hov + slash, '#67e8f9');
        px(30, 8 + hov + slash, '#ffffff');
      });

    // ---------------- WORLD 10: GOLDEN SANDSTONE SANCTUM (Image 1) ----------------
    case 'gold_gorgon':
      return buildCustomDemon('gold_gorgon', '#fde047', '#2b1904', '#f59e0b', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const sway = [-1, 0, 1, 0][f];
        ellipse(16, 26, 7.5, 3.8, '#b45309');
        ellipse(18, 20, 4.8, 5, st === 'hurt' ? '#f43f5e' : '#d97706');
        ellipse(18 + sway, 12, 4.5, 4, '#fbbf24');
        line(15 + sway, 9, 12 + sway, 4, '#2dd4bf');
        line(18 + sway, 8, 18 + sway, 3, '#fde047');
        line(21 + sway, 9, 24 + sway, 4, '#2dd4bf');
        rect(19 + sway, 11, 3, 2, '#38bdf8');
        px(20 + sway, 11, '#ffffff');
      });
    case 'obsidian_guardian':
      return buildCustomDemon('obsidian_guardian', '#f59e0b', '#0d0914', '#fbbf24', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? [0, -1, 4, 2][f] : 0;
        rect(12, 24, 5, 8, '#1e1b2e');
        rect(19 + atk, 24, 5, 8, '#2e294e');
        ellipse(18 + atk, 17 + bob, 6.8, 6.6, st === 'hurt' ? '#f43f5e' : '#1f1a33');
        rect(15 + atk, 15 + bob, 6, 4, '#f59e0b');
        ellipse(18 + atk, 9 + bob, 4.5, 4.2, '#1f1a33');
        rect(19 + atk, 8 + bob, 3, 2, '#fbbf24');
        rect(22 + atk, 10 + bob, 5, 17, '#0f172a');
        rect(23 + atk, 12 + bob, 3, 13, '#eab308');
      });
    case 'scarab_swarm':
      return buildCustomDemon('scarab_swarm', '#38bdf8', '#091a2e', '#67e8f9', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const flap = [-5, 0, 5, 0][f];
        const hov = [0, -1, -2, -1][f];
        for (const s of [-1, 1]) {
          line(18 + s * 3, 15 + hov, 18 + s * 13, 8 + flap + hov, '#38bdf8');
          line(18 + s * 3, 17 + hov, 18 + s * 11, 14 + flap + hov, '#bae6fd');
        }
        ellipse(18, 17 + hov, 5.4, 6.2, st === 'hurt' ? '#f43f5e' : '#ca8a04');
        ellipse(18, 16 + hov, 3.2, 4.2, '#0284c7');
        px(18, 14 + hov, '#fef08a');
        rect(16, 12 + hov, 2, 2, '#f43f5e');
        rect(19, 12 + hov, 2, 2, '#f43f5e');
      });
    case 'sun_spearman':
      return buildCustomDemon('sun_spearman', '#fef08a', '#291a04', '#fbbf24', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const lunge = st === 'attack' ? [0, -1, 5, 2][f] : 0;
        rect(13, 24, 3, 8, '#78350f');
        rect(19 + lunge, 24, 3, 8, '#b45309');
        ellipse(18 + lunge, 17 + bob, 5, 6, st === 'hurt' ? '#f43f5e' : '#d97706');
        ellipse(18 + lunge, 9 + bob, 4.2, 4, '#f59e0b');
        line(18 + lunge, 5 + bob, 18 + lunge, 1 + bob, '#fde047');
        rect(19 + lunge, 9 + bob, 2, 2, '#38bdf8');
        line(10 + lunge, 18 + bob, 33 + lunge, 14 + bob, '#fbbf24');
        px(33 + lunge, 14 + bob, '#ffffff');
      });
    case 'crimson_executioner':
      return buildCustomDemon('crimson_executioner', '#fb7185', '#21040b', '#e11d48', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const slam = st === 'attack' ? [0, -2, 4, 2][f] : 0;
        rect(12, 24, 4, 8, '#4c0519');
        rect(19 + slam, 24, 4, 8, '#881337');
        ellipse(18 + slam, 17 + bob, 6, 6.2, st === 'hurt' ? '#ffffff' : '#9f1239');
        ellipse(18 + slam, 9 + bob, 4.2, 4.2, '#4c0519');
        rect(19 + slam, 9 + bob, 3, 2, '#fde047');
        line(23 + slam, 25 + bob, 29 + slam, 6 + bob + slam, '#94a3b8');
        ellipse(30 + slam, 10 + bob + slam, 3.6, 5.2, '#e11d48');
        px(32 + slam, 10 + bob + slam, '#ffffff');
      });
    case 'ash_priest':
      return buildCustomDemon('ash_priest', '#fb923c', '#1f0b04', '#f97316', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const cast = st === 'attack' ? [0, -2, 2, 0][f] : 0;
        for (let r = 0; r < 14; r++) {
          const sway = Math.round(Math.sin(r * 0.4 + f) * 1.1);
          const w = 3 + Math.floor(r * 0.25);
          rect(18 - w + sway, 17 + hov + r, w * 2, 1, r % 2 === 0 ? '#7c2d12' : '#431407');
        }
        ellipse(18, 11 + hov, 4.5, 4, st === 'hurt' ? '#ffffff' : '#b45309');
        line(15, 7 + hov, 15, 3 + hov, '#fde047');
        line(21, 7 + hov, 21, 3 + hov, '#fde047');
        rect(16, 10 + hov, 2, 2, '#fef08a');
        rect(19, 10 + hov, 2, 2, '#fef08a');
        ellipse(25 + cast, 15 + hov + cast, 3.2, 3.2, '#f97316');
        px(25 + cast, 15 + hov + cast, '#ffffff');
      });
    // ---------------- AGILE PLATFORM-JUMPING HUNTERS (WORLDS 6+) ----------------
    case 'void_vaulter':
      return buildCustomDemon('void_vaulter', '#67e8f9', '#090d26', '#22d3ee', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = st === 'walk' ? [-2, 1, 2, -1][f] : 0;
        const bob = st === 'walk' ? [0, -1, 0, -1][f] : st === 'attack' ? -2 : 0;
        const capeWave = [-1, 1, 2, 0][f];
        // Flowing twin plasma scarf tails
        line(14, 15 + bob, 4, 12 + bob + capeWave, '#0e7490');
        line(14, 17 + bob, 5, 19 + bob - capeWave, '#38bdf8');
        line(6, 13 + bob + capeWave, 3, 14 + bob + capeWave, '#a5f3fc');
        // Spring-coil kinetic ninja legs & cyan heel thrusters
        line(15, 23 + bob, 13 - stride, 30, '#1e293b');
        line(20, 23 + bob, 22 + stride, 30, '#334155');
        rect(11 - stride, 29, 5, 3, '#0284c7');
        px(11 - stride, 31, '#67e8f9');
        rect(20 + stride, 29, 5, 3, '#22d3ee');
        px(24 + stride, 31, '#ffffff');
        // Sleek obsidian-indigo ninja torso + glowing Aether core chest plate
        ellipse(18, 18 + bob, 5, 6, st === 'hurt' ? '#f43f5e' : '#111834');
        rect(16, 15 + bob, 4, 6, '#1e293b');
        rect(17, 16 + bob, 2, 3, '#22d3ee');
        px(18, 17 + bob, '#ffffff');
        // Hooded horned demon helm + cyber-optic cyan visor
        ellipse(18, 10 + bob, 5.2, 4.8, '#0f172a');
        line(15, 7 + bob, 11, 2 + bob, '#0284c7');
        line(21, 7 + bob, 25, 2 + bob, '#38bdf8');
        px(25, 2 + bob, '#ffffff');
        rect(18, 9 + bob, 4, 2, '#67e8f9');
        px(21, 9 + bob, '#ffffff');
        // Dual curved Astral Energy Glaives
        const swing = st === 'attack' ? [0, -4, 4, 2][f] : 0;
        line(22, 18 + bob, 30, 12 + bob + swing, '#22d3ee');
        line(23, 19 + bob, 31, 13 + bob + swing, '#ffffff');
        line(13, 19 + bob, 8, 25 + bob - swing, '#0ea5e9');
      });
    case 'crimson_pouncer':
      return buildCustomDemon('crimson_pouncer', '#fbbf24', '#2e0712', '#f43f5e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = st === 'walk' ? [-2, 1, 2, -1][f] : 0;
        const bob = st === 'walk' ? [0, -1, 0, -1][f] : st === 'attack' ? -2 : 0;
        const wingFlick = [-2, 0, 2, 1][f];
        // Jagged scarlet jet-cape
        line(14, 15 + bob, 4, 10 + bob + wingFlick, '#9f1239');
        line(14, 18 + bob, 5, 21 + bob - wingFlick, '#e11d48');
        line(6, 12 + bob + wingFlick, 4, 14 + bob + wingFlick, '#fbbf24');
        // Spring-claw pouncer legs
        line(14, 23 + bob, 12 - stride, 30, '#4c0519');
        line(20, 23 + bob, 23 + stride, 30, '#881337');
        rect(10 - stride, 29, 5, 3, '#b45309');
        rect(21 + stride, 29, 5, 3, '#fbbf24');
        px(25 + stride, 31, '#ffffff');
        // Armored obsidian-crimson torso with gold chest sigil
        ellipse(18, 18 + bob, 5.5, 6, st === 'hurt' ? '#ffffff' : '#4c0519');
        rect(15, 14 + bob, 6, 7, '#9f1239');
        px(18, 16 + bob, '#fde047');
        px(18, 18 + bob, '#ffffff');
        // Predatory swept demon horns & glowing amber eyes
        ellipse(18, 10 + bob, 5, 4.5, '#2b0612');
        line(15, 7 + bob, 10, 2 + bob, '#fbbf24');
        line(20, 7 + bob, 25, 1 + bob, '#fde047');
        px(25, 1 + bob, '#ffffff');
        rect(18, 9 + bob, 4, 2, '#fde047');
        px(20, 9 + bob, '#ffffff');
        // Twin serrated Scarlet-Gold Pounce Claws
        const clawY = st === 'attack' ? [0, -3, 3, 1][f] : 0;
        line(22, 17 + bob, 31, 14 + bob + clawY, '#fb7185');
        line(22, 19 + bob, 32, 18 + bob + clawY, '#fde047');
        px(32, 18 + bob + clawY, '#ffffff');
      });
    // ---------------- PHASE 2: THE HELL DEMONS (Zero White, High-Detail Bespoke Silhouettes) ----------------
    case 'hell_imp':
      return buildCustomDemon('hell_imp', '#fb923c', '#260804', '#ef4444', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const wing = [-5, -1, 5, 0][f];
        const hov = [0, -1, -2, -1][f];
        const atk = st === 'attack' ? 3 : 0;
        for (const s of [-1, 1]) {
          line(18 + s * 3, 15 + hov, 18 + s * 14, 5 + wing + hov, '#7f1d1d');
          line(18 + s * 3, 16 + hov, 18 + s * 13, 9 + wing + hov, '#dc2626');
          line(18 + s * 3, 18 + hov, 18 + s * 11, 14 + wing + hov, '#f97316');
          px(18 + s * 14, 5 + wing + hov, '#fde047');
        }
        line(15, 22 + hov, 13, 28 + hov, '#991b1b');
        line(21, 22 + hov, 23, 28 + hov, '#991b1b');
        line(17, 21 + hov, 9, 25 + hov, '#dc2626');
        line(9, 25 + hov, 6, 21 + hov, '#f97316');
        px(6, 21 + hov, '#fde047');
        ellipse(18 + atk, 17 + hov, 5, 5.6, st === 'hurt' ? '#fb923c' : '#991b1b');
        rect(17 + atk, 15 + hov, 2, 4, '#f97316');
        px(18 + atk, 16 + hov, '#fde047');
        ellipse(18 + atk, 10 + hov, 4.4, 4, '#b91c1c');
        line(15 + atk, 7 + hov, 11 + atk, 1 + hov, '#fbbf24');
        line(21 + atk, 7 + hov, 25 + atk, 1 + hov, '#fbbf24');
        rect(16 + atk, 9 + hov, 2, 2, '#fde047');
        rect(20 + atk, 9 + hov, 2, 2, '#fde047');
        line(22 + atk, 17 + hov, 29 + atk, 14 + hov, '#fb923c');
        px(29 + atk, 14 + hov, '#fde047');
      });
    case 'magma_hound':
      return buildCustomDemon('magma_hound', '#fbbf24', '#260a04', '#f97316', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const stride = [0, 3, 0, -3][f];
        const lunge = st === 'attack' ? 4 : 0;
        const jawDrop = st === 'attack' ? 2 : 0;
        line(11, 22, 9 + stride, 30, '#450a0a');
        line(14, 22, 14 - stride, 30, '#7c2d12');
        line(22, 22, 21 + stride, 30, '#450a0a');
        line(25, 22, 26 - stride, 30, '#9a3412');
        px(9 + stride, 30, '#f97316');
        px(26 - stride, 30, '#fbbf24');
        line(10, 19, 4, 13 - (f % 3), '#ea580c');
        px(4, 13 - (f % 3), '#fde047');
        ellipse(17 + lunge, 19, 8.4, 4.8, st === 'hurt' ? '#f97316' : '#57150a');
        rect(13 + lunge, 17, 7, 2, '#f97316');
        rect(15 + lunge, 18, 4, 2, '#fde047');
        for (const sx of [12, 16, 20]) {
          line(sx + lunge, 15, sx - 2 + lunge, 9, '#fb923c');
          px(sx - 2 + lunge, 9, '#fde047');
        }
        ellipse(25 + lunge, 15, 4.8, 3.8, '#7c2d12');
        rect(26 + lunge, 14, 2, 2, '#fde047');
        line(24 + lunge, 12, 20 + lunge, 6, '#fbbf24');
        line(27 + lunge, 17 + jawDrop, 32 + lunge, 18 + jawDrop, '#ef4444');
        px(31 + lunge, 18 + jawDrop, '#fbbf24');
      });
    case 'cinder_wraith':
      return buildCustomDemon('cinder_wraith', '#fb7185', '#1c0609', '#f43f5e', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const slash = st === 'attack' ? [0, -3, 5, 2][f] : 0;
        for (let r = 0; r < 16; r++) {
          const sway = Math.round(Math.sin(r * 0.4 + f * 1.4) * 1.8);
          const w = 3 + Math.floor(r * 0.32);
          rect(18 - w + sway, 15 + hov + r, w * 2, 1, r > 12 && (r + f) % 2 === 0 ? '#9f1239' : r % 3 === 0 ? '#52525b' : '#290a0d');
        }
        rect(16, 17 + hov, 4, 1, '#fb923c');
        rect(16, 19 + hov, 4, 1, '#f43f5e');
        ellipse(18, 10 + hov, 5.2, 4.8, '#27272a');
        ellipse(18, 11 + hov, 3.6, 3.6, st === 'hurt' ? '#fb7185' : '#450a0a');
        line(15, 7 + hov, 11, 2 + hov, '#f97316');
        line(21, 7 + hov, 25, 2 + hov, '#f97316');
        rect(16, 10 + hov, 2, 2, '#fde047');
        rect(19, 10 + hov, 2, 2, '#fde047');
        line(22 + slash, 21 + hov, 30 + slash, 8 + hov, '#71717a');
        line(30 + slash, 8 + hov, 22 + slash, 3 + hov, '#f43f5e');
        line(29 + slash, 9 + hov, 23 + slash, 5 + hov, '#fb923c');
        px(22 + slash, 3 + hov, '#fde047');
      });
    case 'abyssal_knight':
      return buildCustomDemon('abyssal_knight', '#f43f5e', '#1a050b', '#e11d48', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const atk = st === 'attack' ? [0, -1, 4, 2][f] : 0;
        const bladeDrop = st === 'attack' ? [0, -4, 5, 2][f] : 0;
        line(14, 15 + bob, 7 - (f % 2), 29 + bob, '#4c0519');
        line(15, 16 + bob, 9 - (f % 2), 29 + bob, '#9f1239');
        rect(12, 23, 4, 9, '#18181b');
        rect(20 + atk, 23, 5, 9, '#2e0814');
        rect(20 + atk, 25, 5, 2, '#e11d48');
        ellipse(18 + atk, 17 + bob, 6.8, 6.6, st === 'hurt' ? '#e11d48' : '#2e0814');
        rect(15 + atk, 14 + bob, 6, 5, '#be123c');
        px(18 + atk, 16 + bob, '#fde047');
        ellipse(12 + atk, 13 + bob, 3.2, 2.5, '#4c0519');
        ellipse(24 + atk, 13 + bob, 3.4, 2.6, '#881337');
        line(25 + atk, 11 + bob, 28 + atk, 6 + bob, '#fb7185');
        ellipse(18 + atk, 9 + bob, 4.8, 4.4, '#18181b');
        line(15 + atk, 6 + bob, 10 + atk, 1 + bob, '#fb7185');
        line(21 + atk, 6 + bob, 26 + atk, 1 + bob, '#fb7185');
        rect(19 + atk, 8 + bob, 3, 2, '#fde047');
        line(24 + atk, 19 + bob, 33 + atk, 9 + bob + bladeDrop, '#be123c');
        line(25 + atk, 18 + bob, 32 + atk, 10 + bob + bladeDrop, '#fbbf24');
        px(33 + atk, 9 + bob + bladeDrop, '#fde047');
      });
    case 'chain_fiend':
      return buildCustomDemon('chain_fiend', '#fb923c', '#1c0a06', '#ea580c', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = [0, 1, 0, -1][f];
        const whip = st === 'attack' ? [0, -2, 5, 2][f] : 0;
        const flailY = [-2, 1, 3, -1][f];
        rect(12, 23, 4, 9, '#27272a');
        rect(19 + whip, 23, 5, 9, '#3f3f46');
        ellipse(18 + whip, 17 + bob, 6.4, 6.2, st === 'hurt' ? '#ea580c' : '#57150a');
        line(13 + whip, 14 + bob, 23 + whip, 20 + bob, '#78716c');
        line(23 + whip, 14 + bob, 13 + whip, 20 + bob, '#78716c');
        rect(16 + whip, 16 + bob, 4, 3, '#f97316');
        px(18 + whip, 17 + bob, '#fde047');
        ellipse(18 + whip, 10 + bob, 4.6, 4.2, '#3f3f46');
        rect(19 + whip, 9 + bob, 3, 2, '#fde047');
        line(14 + whip, 8 + bob, 12 + whip, 4 + bob, '#94a3b8');
        line(22 + whip, 17 + bob, 29 + whip, 18 + bob + flailY, '#94a3b8');
        ellipse(31 + whip, 15 + bob + flailY, 3.4, 3.4, '#ea580c');
        px(31 + whip, 15 + bob + flailY, '#fde047');
        px(34 + whip, 15 + bob + flailY, '#fb923c');
        px(31 + whip, 11 + bob + flailY, '#fb923c');
      });
    case 'blood_gargoyle':
      return buildCustomDemon('blood_gargoyle', '#e11d48', '#14050d', '#be123c', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const flap = [-5, 0, 5, 1][f];
        const hov = [0, -1, -2, -1][f];
        const swoop = st === 'attack' ? 3 : 0;
        for (const s of [-1, 1]) {
          line(18 + s * 3, 14 + hov, 18 + s * 15, 4 + flap + hov, '#881337');
          line(18 + s * 15, 4 + flap + hov, 18 + s * 13, 14 + flap + hov, '#e11d48');
          line(18 + s * 3, 17 + hov, 18 + s * 13, 14 + flap + hov, '#4c0519');
          px(18 + s * 15, 4 + flap + hov, '#fbbf24');
        }
        ellipse(18 + swoop, 17 + hov, 5.4, 5.8, st === 'hurt' ? '#f43f5e' : '#3f1d2b');
        rect(16 + swoop, 15 + hov, 4, 3, '#be123c');
        ellipse(18 + swoop, 10 + hov, 4.4, 4.2, '#240b18');
        line(15 + swoop, 7 + hov, 10 + swoop, 1 + hov, '#fb7185');
        line(21 + swoop, 7 + hov, 26 + swoop, 1 + hov, '#fb7185');
        rect(16 + swoop, 9 + hov, 2, 2, '#f43f5e');
        rect(19 + swoop, 9 + hov, 2, 2, '#fde047');
        line(14 + swoop, 22 + hov, 12 + swoop, 28 + hov, '#9f1239');
        line(22 + swoop, 22 + hov, 25 + swoop, 28 + hov, '#e11d48');
      });
    case 'obsidian_colossus':
      return buildCustomDemon('obsidian_colossus', '#f97316', '#0d070c', '#dc2626', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const bob = st === 'walk' ? [0, 1, 0, 1][f] : 0;
        const slam = st === 'attack' ? [0, -3, 4, 2][f] : 0;
        rect(10, 23, 6, 9, '#18181b');
        rect(20, 23, 6, 9, '#27272a');
        ellipse(18, 16 + bob, 9.2, 8, st === 'hurt' ? '#f97316' : '#18181b');
        ellipse(10, 13 + bob, 4, 4, '#27272a');
        ellipse(26, 13 + bob, 4, 4, '#3f3f46');
        line(12, 11 + bob, 9, 4 + bob, '#fb923c');
        line(24, 11 + bob, 27, 4 + bob, '#fb923c');
        ellipse(18, 17 + bob, 4.4, 4.4, '#ea580c');
        ellipse(18, 17 + bob, 2.3, 2.3, '#fde047');
        rect(25, 16 + bob + slam, 7, 13, '#27272a');
        rect(26, 18 + bob + slam, 5, 9, '#f97316');
        px(28, 22 + bob + slam, '#fde047');
        rect(17, 11 + bob, 3, 2, '#fde047');
      });
    case 'inferno_warlock':
      return buildCustomDemon('inferno_warlock', '#c084fc', '#1a041f', '#a855f7', state, frame, facing, ({ px, rect, line, ellipse }, f, st) => {
        const hov = [0, -1, -2, -1][f];
        const staffLift = st === 'attack' ? [0, -3, 2, 0][f] : 0;
        for (let r = 0; r < 15; r++) {
          const sway = Math.round(Math.sin(r * 0.35 + f * 1.2) * 1.6);
          const w = 3 + Math.floor(r * 0.3);
          rect(18 - w + sway, 16 + hov + r, w * 2, 1, r === 14 ? '#f97316' : r % 2 === 0 ? '#581c87' : '#3b0764');
        }
        ellipse(18, 10 + hov, 4.8, 4.6, st === 'hurt' ? '#e879f9' : '#7e22ce');
        line(14, 7 + hov, 10, 1 + hov, '#fb923c');
        line(22, 7 + hov, 26, 1 + hov, '#fb923c');
        rect(16, 10 + hov, 2, 2, '#fde047');
        rect(19, 10 + hov, 2, 2, '#fde047');
        line(25, 28 + hov, 27, 6 + hov + staffLift, '#52525b');
        ellipse(27, 5 + hov + staffLift, 3.4, 3.4, '#f97316');
        px(27, 5 + hov + staffLift, '#fde047');
        px(9, 12 + hov + (f % 3), '#e879f9');
      });
    default:
      return null;
  }
}

export function getEnemySprite(
  kind: EnemyKind,
  frame: number,
  facing: 1 | -1,
  animState: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death' = 'walk'
): HTMLCanvasElement {
  const customW5to10 = getWorld5to10EnemySprite(kind, animState, frame, facing);
  if (customW5to10) return customW5to10;

  if (kind === 'flying_imp') {
    const st =
      animState === 'attack' || animState === 'hurt' || animState === 'death'
        ? animState
        : 'fly';
    return getFlyingDemonSprite(st, frame, facing);
  }
  if (kind === 'armored_demon') {
    const st =
      animState === 'idle' ||
      animState === 'attack' ||
      animState === 'block' ||
      animState === 'hurt' ||
      animState === 'death'
        ? animState
        : 'walk';
    return getArmoredDemonSprite(st, frame, facing);
  }
  if (kind === 'ember_imp') {
    const st =
      animState === 'idle' || animState === 'attack' || animState === 'hurt' || animState === 'death'
        ? animState
        : 'walk';
    return getEmberImpSprite(st, frame, facing);
  }
  if (kind === 'lantern_wisp' || kind === 'portal_fragment') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getLanternWispSprite(st, frame, facing);
  }
  if (kind === 'briar_brute') {
    const st =
      animState === 'idle' ||
      animState === 'attack' ||
      animState === 'block' ||
      animState === 'hurt' ||
      animState === 'death'
        ? animState
        : 'walk';
    return getBriarBruteSprite(st, frame, facing);
  }
  if (kind === 'vault_crawler') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'walk';
    return getVaultCrawlerSprite(st, frame, facing);
  }
  if (kind === 'sun_pyromancer') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getSunPyromancerSprite(st, frame, facing);
  }
  if (kind === 'razor_moth') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getRazorMothSprite(st, frame, facing);
  }
  if (kind === 'bulwark_demon') {
    const st =
      animState === 'idle' ||
      animState === 'attack' ||
      animState === 'block' ||
      animState === 'hurt' ||
      animState === 'death'
        ? animState
        : 'walk';
    return getBulwarkDemonSprite(st, frame, facing);
  }
  if (kind === 'rift_spitter') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'idle';
    return getRiftSpitterSprite(st, frame, facing);
  }
  if (kind === 'phase_stalker') {
    const st =
      animState === 'idle' || animState === 'attack' || animState === 'hurt' || animState === 'death'
        ? animState
        : 'walk';
    return getPhaseStalkerSprite(st, frame, facing);
  }
  if (kind === 'aether_drainer') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'walk';
    return getAetherDrainerSprite(st, frame, facing);
  }
  if (kind === 'core_juggernaut') {
    const st =
      animState === 'idle' ||
      animState === 'attack' ||
      animState === 'block' ||
      animState === 'hurt' ||
      animState === 'death'
        ? animState
        : 'walk';
    return getCoreJuggernautSprite(st, frame, facing);
  }
  if (kind === 'void_valkyrie') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getVoidValkyrieSprite(st, frame, facing);
  }
  if (kind === 'starlight_wraith') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getStarlightWraithSprite(st, frame, facing);
  }
  if (kind === 'astral_templar') {
    const st =
      animState === 'idle' ||
      animState === 'attack' ||
      animState === 'block' ||
      animState === 'hurt' ||
      animState === 'death'
        ? animState
        : 'walk';
    return getAstralTemplarSprite(st, frame, facing);
  }
  if (kind === 'prism_seraph') {
    const st = animState === 'attack' || animState === 'hurt' || animState === 'death' ? animState : 'fly';
    return getPrismSeraphSprite(st, frame, facing);
  }
  const st =
    animState === 'idle' || animState === 'attack' || animState === 'hurt' || animState === 'death'
      ? animState
      : 'walk';
  return getSmallImpSprite(st, frame, facing);
}

// ============================================================================
// BOSS SPRITES (68x68 Modern HD Pixel Art - Armored Aether Warden / Void Knight)
// Matched to aether_warden_boss.png: Swept 3-crest obsidian helm, neon magenta
// visor, gold-trimmed dark obsidian plate, cyan runes on pauldron/bracer/knee/
// tabard, diamond chest core, tattered violet cape, runed Void Greatsword.
// ============================================================================
interface BossStyle {
  outLight: string;
  outShadow: string;
  bodyAo: string;
  bodyDark: string;
  bodyMid: string;
  bodyLight: string;
  bodyRim: string;
  armorDark: string;
  armorMid: string;
  armorLight: string;
  goldDark: string;
  goldMid: string;
  goldLight: string;
  runeColor: string;
  coreOuter: string;
  coreInner: string;
  cloakDark: string;
  cloakMid: string;
  cloakLight: string;
  bladeEdge: string;
}

const BOSS_STYLES: Record<BossKind, BossStyle> = {
  bramble_fiend: {
    outLight: '#4c3778',
    outShadow: '#080514',
    bodyAo: '#110a24',
    bodyDark: '#1c133b',
    bodyMid: '#2d2159',
    bodyLight: '#4c3b85',
    bodyRim: '#a78bfa',
    armorDark: '#142621',
    armorMid: '#254a3d',
    armorLight: '#6ee7b7',
    goldDark: '#92400e',
    goldMid: '#eab308',
    goldLight: '#fef08a',
    runeColor: '#38bdf8',
    coreOuter: '#e879f9',
    coreInner: '#ffffff',
    cloakDark: '#1e1038',
    cloakMid: '#4c1d95',
    cloakLight: '#7e22ce',
    bladeEdge: '#f0abfc',
  },
  chain_warden: {
    outLight: '#5a468a',
    outShadow: '#090617',
    bodyAo: '#110b26',
    bodyDark: '#1b143b',
    bodyMid: '#2b2259',
    bodyLight: '#4c3e8c',
    bodyRim: '#c4b5fd',
    armorDark: '#171a33',
    armorMid: '#2f355c',
    armorLight: '#8a94bd',
    goldDark: '#92400e',
    goldMid: '#d97706',
    goldLight: '#fde047',
    runeColor: '#38bdf8',
    coreOuter: '#e879f9',
    coreInner: '#ffffff',
    cloakDark: '#200f42',
    cloakMid: '#4c1d95',
    cloakLight: '#7e22ce',
    bladeEdge: '#e879f9',
  },
  ruins_sentinel: {
    outLight: '#6b4c9a',
    outShadow: '#0c071a',
    bodyAo: '#17102e',
    bodyDark: '#231947',
    bodyMid: '#3a2b6e',
    bodyLight: '#5c469e',
    bodyRim: '#ddd6fe',
    armorDark: '#292242',
    armorMid: '#4a3f75',
    armorLight: '#9f94cf',
    goldDark: '#a16207',
    goldMid: '#f59e0b',
    goldLight: '#fef08a',
    runeColor: '#38bdf8',
    coreOuter: '#c084fc',
    coreInner: '#ffffff',
    cloakDark: '#2e1065',
    cloakMid: '#5b21b6',
    cloakLight: '#8b5cf6',
    bladeEdge: '#f0abfc',
  },
  abyssal_weaver: {
    outLight: '#5c4b9e',
    outShadow: '#080517',
    bodyAo: '#120d2b',
    bodyDark: '#1d1545',
    bodyMid: '#30246b',
    bodyLight: '#51419e',
    bodyRim: '#c4b5fd',
    armorDark: '#1e1b4b',
    armorMid: '#3730a3',
    armorLight: '#818cf8',
    goldDark: '#92400e',
    goldMid: '#eab308',
    goldLight: '#fef08a',
    runeColor: '#67e8f9',
    coreOuter: '#f472b6',
    coreInner: '#ffffff',
    cloakDark: '#240b4d',
    cloakMid: '#581c87',
    cloakLight: '#9333ea',
    bladeEdge: '#f472b6',
  },
  portal_keeper: {
    outLight: '#6350a6',
    outShadow: '#080517',
    bodyAo: '#120c2b',
    bodyDark: '#1f154a',
    bodyMid: '#342373',
    bodyLight: '#5b43a8',
    bodyRim: '#e9d5ff',
    armorDark: '#1e1640',
    armorMid: '#3b2b73',
    armorLight: '#9381d4',
    goldDark: '#a16207',
    goldMid: '#eab308',
    goldLight: '#fef08a',
    runeColor: '#67e8f9',
    coreOuter: '#e879f9',
    coreInner: '#ffffff',
    cloakDark: '#240c4f',
    cloakMid: '#581c87',
    cloakLight: '#9333ea',
    bladeEdge: '#e879f9',
  },
  crystal_tyrant: {
    outLight: '#5a50a3',
    outShadow: '#09061a',
    bodyAo: '#130e2e',
    bodyDark: '#1d1647',
    bodyMid: '#2e2466',
    bodyLight: '#4e4199',
    bodyRim: '#bae6fd',
    armorDark: '#1a203b',
    armorMid: '#323c66',
    armorLight: '#7b8ac2',
    goldDark: '#92400e',
    goldMid: '#eab308',
    goldLight: '#fef08a',
    runeColor: '#38bdf8',
    coreOuter: '#e879f9',
    coreInner: '#ffffff',
    cloakDark: '#24104f',
    cloakMid: '#5b21b6',
    cloakLight: '#7e22ce',
    bladeEdge: '#f0abfc',
  },
  yggdrasil: {
    outLight: '#6b4f3a',
    outShadow: '#0f0a06',
    bodyAo: '#2e1d12',
    bodyDark: '#4a2e1b',
    bodyMid: '#6b4228',
    bodyLight: '#8c5838',
    bodyRim: '#c48f65',
    armorDark: '#0f3320',
    armorMid: '#166534',
    armorLight: '#4ade80',
    goldDark: '#581c87',
    goldMid: '#9333ea',
    goldLight: '#d8b4fe',
    runeColor: '#f43f5e',
    coreOuter: '#a855f7',
    coreInner: '#fae8ff',
    cloakDark: '#0d291a',
    cloakMid: '#14532d',
    cloakLight: '#22c55e',
    bladeEdge: '#c084fc',
  },
  chimera: {
    outLight: '#c084fc',
    outShadow: '#0d041a',
    bodyAo: '#1e0b2e',
    bodyDark: '#3b1047',
    bodyMid: '#5c1b5e',
    bodyLight: '#85297a',
    bodyRim: '#f0abfc',
    armorDark: '#1e1b4b',
    armorMid: '#4c1d95',
    armorLight: '#a855f7',
    goldDark: '#701a75',
    goldMid: '#d946ef',
    goldLight: '#f5d0fe',
    runeColor: '#e879f9',
    coreOuter: '#d946ef',
    coreInner: '#ffffff',
    cloakDark: '#1f0836',
    cloakMid: '#6b21a8',
    cloakLight: '#c026d3',
    bladeEdge: '#f0abfc',
  },
  timekeeper: {
    outLight: '#fde047',
    outShadow: '#0f0a04',
    bodyAo: '#1e192e',
    bodyDark: '#2a2240',
    bodyMid: '#3f3461',
    bodyLight: '#635391',
    bodyRim: '#fef08a',
    armorDark: '#78350f',
    armorMid: '#d97706',
    armorLight: '#fbbf24',
    goldDark: '#92400e',
    goldMid: '#eab308',
    goldLight: '#fef9c3',
    runeColor: '#38bdf8',
    coreOuter: '#fbbf24',
    coreInner: '#ffffff',
    cloakDark: '#17153b',
    cloakMid: '#312e81',
    cloakLight: '#4f46e5',
    bladeEdge: '#7dd3fc',
  },
  plague_leviathan: {
    outLight: '#4ade80',
    outShadow: '#04140e',
    bodyAo: '#072419',
    bodyDark: '#0e3b2b',
    bodyMid: '#185e46',
    bodyLight: '#2a8a69',
    bodyRim: '#86efac',
    armorDark: '#1e1b4b',
    armorMid: '#4c1d95',
    armorLight: '#a855f7',
    goldDark: '#166534',
    goldMid: '#22c55e',
    goldLight: '#bbf7d0',
    runeColor: '#e879f9',
    coreOuter: '#4ade80',
    coreInner: '#ffffff',
    cloakDark: '#092e20',
    cloakMid: '#15803d',
    cloakLight: '#4ade80',
    bladeEdge: '#86efac',
  },
  dread_captain: {
    outLight: '#fb7185',
    outShadow: '#120309',
    bodyAo: '#240812',
    bodyDark: '#450a1a',
    bodyMid: '#7f1d1d',
    bodyLight: '#b91c1c',
    bodyRim: '#fda4af',
    armorDark: '#1e293b',
    armorMid: '#334155',
    armorLight: '#94a3b8',
    goldDark: '#92400e',
    goldMid: '#d97706',
    goldLight: '#fde047',
    runeColor: '#38bdf8',
    coreOuter: '#fb923c',
    coreInner: '#ffffff',
    cloakDark: '#1f070e',
    cloakMid: '#7f1d1d',
    cloakLight: '#e11d48',
    bladeEdge: '#cbd5e1',
  },
  sandstone_golem: {
    outLight: '#fde047',
    outShadow: '#1c1003',
    bodyAo: '#451a03',
    bodyDark: '#78350f',
    bodyMid: '#b45309',
    bodyLight: '#d97706',
    bodyRim: '#fef08a',
    armorDark: '#0f172a',
    armorMid: '#1e293b',
    armorLight: '#38bdf8',
    goldDark: '#a16207',
    goldMid: '#eab308',
    goldLight: '#fef9c3',
    runeColor: '#2dd4bf',
    coreOuter: '#2dd4bf',
    coreInner: '#ffffff',
    cloakDark: '#451a03',
    cloakMid: '#92400e',
    cloakLight: '#f59e0b',
    bladeEdge: '#5eead4',
  },
  malakor: {
    outLight: '#38bdf8',
    outShadow: '#04091a',
    bodyAo: '#071026',
    bodyDark: '#0f1f42',
    bodyMid: '#1e3a6e',
    bodyLight: '#3867a8',
    bodyRim: '#e0f2fe',
    armorDark: '#0f172a',
    armorMid: '#1e293b',
    armorLight: '#7dd3fc',
    goldDark: '#92400e',
    goldMid: '#eab308',
    goldLight: '#fef08a',
    runeColor: '#67e8f9',
    coreOuter: '#fde047',
    coreInner: '#ffffff',
    cloakDark: '#0c1b3d',
    cloakMid: '#1d4ed8',
    cloakLight: '#38bdf8',
    bladeEdge: '#fef08a',
  },
  // ---------------- PHASE 2: THE HELL BOSSES (11 SOVEREIGNS, Zero White) ----------------
  brimstone_warden: {
    outLight: '#fb923c',
    outShadow: '#120503',
    bodyAo: '#240b06',
    bodyDark: '#431407',
    bodyMid: '#7c2d12',
    bodyLight: '#c2410c',
    bodyRim: '#fdba74',
    armorDark: '#1c1917',
    armorMid: '#44403c',
    armorLight: '#a8a29e',
    goldDark: '#9a3412',
    goldMid: '#f97316',
    goldLight: '#fde047',
    runeColor: '#fbbf24',
    coreOuter: '#f97316',
    coreInner: '#fde047',
    cloakDark: '#2a0905',
    cloakMid: '#7c2d12',
    cloakLight: '#ea580c',
    bladeEdge: '#fed7aa',
  },
  ash_reaper: {
    outLight: '#f43f5e',
    outShadow: '#0d0406',
    bodyAo: '#171717',
    bodyDark: '#27272a',
    bodyMid: '#3f3f46',
    bodyLight: '#71717a',
    bodyRim: '#fb7185',
    armorDark: '#18181b',
    armorMid: '#3f3f46',
    armorLight: '#71717a',
    goldDark: '#881337',
    goldMid: '#e11d48',
    goldLight: '#fb7185',
    runeColor: '#fb923c',
    coreOuter: '#ef4444',
    coreInner: '#fbbf24',
    cloakDark: '#09090b',
    cloakMid: '#27272a',
    cloakLight: '#9f1239',
    bladeEdge: '#fda4af',
  },
  crimson_archfiend: {
    outLight: '#f43f5e',
    outShadow: '#120207',
    bodyAo: '#24040e',
    bodyDark: '#4c0519',
    bodyMid: '#881337',
    bodyLight: '#be123c',
    bodyRim: '#fda4af',
    armorDark: '#1f0710',
    armorMid: '#450a1a',
    armorLight: '#e11d48',
    goldDark: '#92400e',
    goldMid: '#f59e0b',
    goldLight: '#fde047',
    runeColor: '#fb7185',
    coreOuter: '#f43f5e',
    coreInner: '#fbbf24',
    cloakDark: '#24040e',
    cloakMid: '#881337',
    cloakLight: '#e11d48',
    bladeEdge: '#fda4af',
  },
  void_serpent_lord: {
    outLight: '#c084fc',
    outShadow: '#090314',
    bodyAo: '#140729',
    bodyDark: '#240c47',
    bodyMid: '#3b0764',
    bodyLight: '#6b21a8',
    bodyRim: '#d8b4fe',
    armorDark: '#18102e',
    armorMid: '#312e81',
    armorLight: '#818cf8',
    goldDark: '#581c87',
    goldMid: '#a855f7',
    goldLight: '#e879f9',
    runeColor: '#f43f5e',
    coreOuter: '#a855f7',
    coreInner: '#f0abfc',
    cloakDark: '#140529',
    cloakMid: '#4c1d95',
    cloakLight: '#9333ea',
    bladeEdge: '#d8b4fe',
  },
  magma_colossus: {
    outLight: '#fbbf24',
    outShadow: '#170602',
    bodyAo: '#290d03',
    bodyDark: '#451a03',
    bodyMid: '#9a3412',
    bodyLight: '#ea580c',
    bodyRim: '#fde047',
    armorDark: '#1c1917',
    armorMid: '#44403c',
    armorLight: '#78716c',
    goldDark: '#b45309',
    goldMid: '#f59e0b',
    goldLight: '#fde047',
    runeColor: '#fb923c',
    coreOuter: '#f97316',
    coreInner: '#fde047',
    cloakDark: '#2e0d04',
    cloakMid: '#7c2d12',
    cloakLight: '#f97316',
    bladeEdge: '#fde047',
  },
  chain_sovereign: {
    outLight: '#fb923c',
    outShadow: '#0f0507',
    bodyAo: '#1f0b0f',
    bodyDark: '#3b1119',
    bodyMid: '#6b1d2b',
    bodyLight: '#9f1239',
    bodyRim: '#94a3b8',
    armorDark: '#1e293b',
    armorMid: '#475569',
    armorLight: '#94a3b8',
    goldDark: '#9a3412',
    goldMid: '#ea580c',
    goldLight: '#fdba74',
    runeColor: '#f97316',
    coreOuter: '#ef4444',
    coreInner: '#fb923c',
    cloakDark: '#1a080c',
    cloakMid: '#450a0a',
    cloakLight: '#dc2626',
    bladeEdge: '#94a3b8',
  },
  hellforge_titan: {
    outLight: '#fb923c',
    outShadow: '#140603',
    bodyAo: '#240b06',
    bodyDark: '#431407',
    bodyMid: '#7c2d12',
    bodyLight: '#c2410c',
    bodyRim: '#fde047',
    armorDark: '#27272a',
    armorMid: '#52525b',
    armorLight: '#a1a1aa',
    goldDark: '#b45309',
    goldMid: '#f59e0b',
    goldLight: '#fde047',
    runeColor: '#fb923c',
    coreOuter: '#f97316',
    coreInner: '#fbbf24',
    cloakDark: '#260b04',
    cloakMid: '#9a3412',
    cloakLight: '#ea580c',
    bladeEdge: '#fbbf24',
  },
  nightmare_ducal: {
    outLight: '#d946ef',
    outShadow: '#0c0314',
    bodyAo: '#190629',
    bodyDark: '#2e0b47',
    bodyMid: '#581c87',
    bodyLight: '#7e22ce',
    bodyRim: '#f0abfc',
    armorDark: '#18181b',
    armorMid: '#3f1d59',
    armorLight: '#a855f7',
    goldDark: '#701a75',
    goldMid: '#d946ef',
    goldLight: '#f0abfc',
    runeColor: '#f43f5e',
    coreOuter: '#e879f9',
    coreInner: '#fb7185',
    cloakDark: '#1a0526',
    cloakMid: '#4c1d95',
    cloakLight: '#a855f7',
    bladeEdge: '#f0abfc',
  },
  obsidian_monarch: {
    outLight: '#2dd4bf',
    outShadow: '#050507',
    bodyAo: '#0d0d12',
    bodyDark: '#18181f',
    bodyMid: '#272733',
    bodyLight: '#3f3f52',
    bodyRim: '#f43f5e',
    armorDark: '#09090b',
    armorMid: '#18181b',
    armorLight: '#52525b',
    goldDark: '#881337',
    goldMid: '#e11d48',
    goldLight: '#fb7185',
    runeColor: '#f43f5e',
    coreOuter: '#dc2626',
    coreInner: '#fb7185',
    cloakDark: '#09090b',
    cloakMid: '#115e59',
    cloakLight: '#9f1239',
    bladeEdge: '#fb7185',
  },
  inferno_overlord: {
    outLight: '#fde047',
    outShadow: '#1a0404',
    bodyAo: '#2e0808',
    bodyDark: '#540d0d',
    bodyMid: '#991b1b',
    bodyLight: '#dc2626',
    bodyRim: '#fbbf24',
    armorDark: '#1c1917',
    armorMid: '#450a0a',
    armorLight: '#ef4444',
    goldDark: '#b45309',
    goldMid: '#f59e0b',
    goldLight: '#fde047',
    runeColor: '#fbbf24',
    coreOuter: '#f97316',
    coreInner: '#fde047',
    cloakDark: '#2b0606',
    cloakMid: '#7f1d1d',
    cloakLight: '#f97316',
    bladeEdge: '#fde047',
  },
  hell_emperor: {
    outLight: '#f43f5e',
    outShadow: '#080208',
    bodyAo: '#170414',
    bodyDark: '#2e0722',
    bodyMid: '#5c0c36',
    bodyLight: '#9f1239',
    bodyRim: '#fde047',
    armorDark: '#09090b',
    armorMid: '#271224',
    armorLight: '#7c2d12',
    goldDark: '#92400e',
    goldMid: '#f59e0b',
    goldLight: '#fde047',
    runeColor: '#fb7185',
    coreOuter: '#e11d48',
    coreInner: '#fde047',
    cloakDark: '#1a0414',
    cloakMid: '#6b0f2b',
    cloakLight: '#e11d48',
    bladeEdge: '#fde047',
  },
};

export function getBossSprite(
  kind: BossKind,
  frame: number,
  facing: 1 | -1,
  phase: 1 | 2 = 1
): HTMLCanvasElement {
  const f = ((frame % 4) + 4) % 4;
  const st = BOSS_STYLES[kind];
  const isP2 = phase === 2;
  const isHellBoss =
    kind === 'brimstone_warden' ||
    kind === 'ash_reaper' ||
    kind === 'crimson_archfiend' ||
    kind === 'void_serpent_lord' ||
    kind === 'magma_colossus' ||
    kind === 'chain_sovereign' ||
    kind === 'hellforge_titan' ||
    kind === 'nightmare_ducal' ||
    kind === 'obsidian_monarch' ||
    kind === 'inferno_overlord' ||
    kind === 'hell_emperor';
  return buildShadedSprite(
    `boss_warden_v7_${kind}_p${phase}_${f}`,
    72,
    72,
    (_n, isLightSide) => (isLightSide ? (isP2 ? (isHellBoss ? '#fb923c' : '#e879f9') : st.outLight) : st.outShadow),
    ({ px, rect, line, ellipse }) => {
      const hover = [0, -1, -2, -1][f];
      const ox = 2; // centered in 72x72
      const oy = 3;

      // Dynamic 4-frame animation curves for weapons, limbs, jaws & crests
      const swing = [0, -3, 3, 1][f];
      const step = [-2, 1, 2, -1][f];
      const jawOpen = f === 1 || f === 2 ? 2 : 0;

      if (kind === 'yggdrasil') {
        ellipse(35 + ox, 18 + oy + hover, 26, 15, '#115e59');
        ellipse(35 + ox, 16 + oy + hover, 21, 12, '#0f766e');
        line(21 + ox, 12 + oy + hover, 15 + ox, 3 + oy + hover - (f % 2), '#a855f7');
        line(49 + ox, 12 + oy + hover, 55 + ox, 3 + oy + hover - (f % 2), '#a855f7');
        px(15 + ox, 3 + oy + hover - (f % 2), '#f0abfc');
        px(55 + ox, 3 + oy + hover - (f % 2), '#f0abfc');
        ellipse(35 + ox, 40 + oy + hover, 15, 19, '#4a2e1b');
        ellipse(35 + ox, 37 + oy + hover, 12, 16, '#6b4228');
        ellipse(35 + ox, 24 + oy + hover, 11, 10, '#7c4d30');
        // Swaying root arms
        line(22 + ox, 34 + oy + hover, 10 + ox, 44 + oy + swing, '#4a2e1b');
        line(48 + ox, 34 + oy + hover, 60 + ox, 42 + oy - swing, '#6b4228');
        line(28 + ox, 18 + oy + hover, 20 + ox, 8 + oy + hover, '#4a2e1b');
        line(42 + ox, 18 + oy + hover, 50 + ox, 8 + oy + hover, '#4a2e1b');
        ellipse(35 + ox, 19 + oy + hover, 2.5, 4, '#c084fc');
        px(35 + ox, 18 + oy + hover, '#ffffff');
        rect(29 + ox, 24 + oy + hover, 4, 2, '#ef4444');
        px(31 + ox, 24 + oy + hover, '#fef08a');
        rect(38 + ox, 24 + oy + hover, 4, 2, '#ef4444');
        px(39 + ox, 24 + oy + hover, '#fef08a');
        for (let t = -3; t <= 3; t += 2) {
          line(35 + ox + t * 2, 31 + oy + hover, 35 + ox + t * 2, 37 + oy + hover + (t % 3 === 0 ? jawOpen : 0), '#a38136');
        }
        return;
      }

      if (kind === 'chimera') {
        line(20 + ox, 28 + oy + hover, 9 + ox, 10 + oy + swing, '#7e22ce');
        line(15 + ox, 22 + oy + hover, 7 + ox, 6 + oy + swing, '#c084fc');
        ellipse(37 + ox, 36 + oy + hover, 17, 15, '#3b1047');
        ellipse(37 + ox, 34 + oy + hover, 14, 12, '#5c1b5e');
        for (let k = 0; k < 5; k++) {
          const sx = 24 + ox + k * 6;
          line(sx, 26 + oy + hover, sx - 2, 12 + oy + hover - (k % 2), '#a855f7');
          px(sx - 2, 12 + oy + hover - (k % 2), '#ffffff');
        }
        ellipse(50 + ox, 21 + oy + hover - (jawOpen ? 1 : 0), 8, 6, '#7c2d12');
        ellipse(53 + ox, 33 + oy + hover + jawOpen, 9, 7, '#d946ef');
        rect(54 + ox, 19 + oy + hover - (jawOpen ? 1 : 0), 3, 2, '#fef08a');
        rect(56 + ox, 31 + oy + hover + jawOpen, 3, 2, '#ffffff');
        for (let fx = 0; fx < 4; fx++) {
          px(51 + ox + fx * 2, 25 + oy + hover, '#ffffff');
          px(52 + ox + fx * 2, 38 + oy + hover + jawOpen, '#ffffff');
        }
        rect(24 + ox + step, 50 + oy + hover, 8, 5, '#cbd5e1');
        rect(44 + ox - step, 50 + oy + hover, 9, 5, '#f0abfc');
        return;
      }

      if (kind === 'ash_reaper') {
        for (let r = 0; r < 34; r++) {
          const sway = Math.round(Math.sin(r * 0.28 + f * 1.4) * 2.6);
          const halfW = 10 + Math.floor(r * 0.44);
          for (let x = 35 + ox - halfW + sway; x <= 35 + ox + halfW + sway; x++) {
            if (r > 22 && (x + r + f) % 5 === 0) continue;
            px(x, 22 + oy + r + hover, r > 26 ? '#f97316' : (x + r) % 4 === 0 ? '#57534e' : '#292524');
          }
        }
        ellipse(35 + ox, 31 + oy + hover, 7, 9, '#1c1917');
        for (let rb = 0; rb < 4; rb++) {
          rect(29 + ox, 25 + oy + rb * 3 + hover, 12, 1.5, '#d6d3d1');
        }
        ellipse(35 + ox, 31 + oy + hover, 3.4, 3.4, '#f97316');
        px(35 + ox, 31 + oy + hover, '#fde047');
        ellipse(35 + ox, 15 + oy + hover, 9.5, 8.5, '#1c1917');
        ellipse(36 + ox, 16 + oy + hover, 5.5, 5.2, '#09090b');
        line(29 + ox, 11 + oy + hover, 21 + ox, 3 + oy + hover, '#fb923c');
        line(41 + ox, 11 + oy + hover, 49 + ox, 3 + oy + hover, '#fb923c');
        rect(33 + ox, 15 + oy + hover, 2, 2, '#fde047');
        rect(38 + ox, 15 + oy + hover, 2, 2, '#fde047');
        line(22 + ox, 46 + oy + hover, 57 + ox, 14 + oy + hover + swing, '#78716c');
        line(57 + ox, 14 + oy + hover + swing, 41 + ox, 4 + oy + hover + swing, '#e11d48');
        line(56 + ox, 15 + oy + hover + swing, 43 + ox, 7 + oy + hover + swing, '#fb923c');
        line(41 + ox, 4 + oy + hover + swing, 33 + ox, 11 + oy + hover + swing, '#fde047');
        return;
      }

      if (kind === 'void_serpent_lord') {
        for (let seg = 0; seg < 28; seg++) {
          const sx = Math.round(32 + ox + Math.sin(seg * 0.34 + f * 0.8) * 14);
          const sy = 36 + oy + Math.floor(seg * 0.92) + hover;
          const rad = Math.max(3, 10 - Math.floor(seg * 0.25));
          ellipse(sx, sy, rad, 4, seg % 3 === 0 ? '#9333ea' : '#2e1065');
          px(sx - rad + 1, sy, '#e879f9');
        }
        ellipse(35 + ox, 22 + oy + hover, 16, 11, '#3b0764');
        ellipse(35 + ox, 22 + oy + hover, 12, 8, '#6b21a8');
        line(21 + ox, 19 + oy + hover, 11 + ox, 8 + oy + hover - (f % 2), '#f43f5e');
        line(49 + ox, 19 + oy + hover, 59 + ox, 8 + oy + hover - (f % 2), '#f43f5e');
        ellipse(37 + ox, 19 + oy + hover, 7.5, 6, '#1e063b');
        rect(34 + ox, 16 + oy + hover, 2, 2, '#f472b6');
        rect(39 + ox, 16 + oy + hover, 2, 2, '#fde047');
        rect(35 + ox, 19 + oy + hover, 2, 1.5, '#e879f9');
        rect(40 + ox, 19 + oy + hover, 2, 1.5, '#e879f9');
        line(52 + ox, 52 + oy + hover, 56 + ox, 12 + oy + hover + swing, '#a855f7');
        line(56 + ox, 12 + oy + hover + swing, 51 + ox, 4 + oy + hover + swing, '#fde047');
        line(56 + ox, 12 + oy + hover + swing, 61 + ox, 4 + oy + hover + swing, '#f472b6');
        return;
      }

      if (kind === 'magma_colossus') {
        rect(20 + ox - step, 44 + oy + hover, 11, 18, '#290903');
        rect(39 + ox + step, 44 + oy + hover, 11, 18, '#451a03');
        ellipse(35 + ox, 31 + oy + hover, 19, 17, '#1c0804');
        ellipse(35 + ox, 29 + oy + hover, 15, 13, '#451a03');
        ellipse(17 + ox, 22 + oy + hover, 8, 7, '#290903');
        ellipse(53 + ox, 22 + oy + hover, 8, 7, '#290903');
        ellipse(17 + ox, 14 + oy + hover - (f % 2), 4, 3, '#fde047');
        ellipse(53 + ox, 14 + oy + hover - ((f + 1) % 2), 4, 3, '#fb923c');
        line(24 + ox, 24 + oy + hover, 35 + ox, 34 + oy + hover, '#f97316');
        line(46 + ox, 24 + oy + hover, 35 + ox, 34 + oy + hover, '#f97316');
        ellipse(35 + ox, 33 + oy + hover, 5.5, 5.5, '#dc2626');
        ellipse(35 + ox, 33 + oy + hover, 3.2, 3.2, '#fde047');
        ellipse(35 + ox, 15 + oy + hover, 8, 7, '#290903');
        rect(32 + ox, 14 + oy + hover, 7, 2.5, '#fde047');
        ellipse(14 + ox, 39 + oy + hover - swing, 7, 7, '#7c2d12');
        ellipse(56 + ox, 39 + oy + hover + swing, 7, 7, '#ea580c');
        px(56 + ox, 39 + oy + hover + swing, '#fde047');
        return;
      }

      if (kind === 'chain_sovereign') {
        ellipse(35 + ox, 28 + oy + hover, 25, 25, '#1e293b');
        ellipse(35 + ox, 28 + oy + hover, 22, 22, '#64748b');
        ellipse(35 + ox, 28 + oy + hover, 18, 18, '#09090b');
        for (let sp = 0; sp < 8; sp++) {
          const a = (sp * Math.PI) / 4 + f * 0.35;
          line(35 + ox, 28 + oy + hover, Math.round(35 + ox + Math.cos(a) * 28), Math.round(28 + oy + hover + Math.sin(a) * 28), '#f97316');
        }
        rect(25 + ox - step, 43 + oy + hover, 7, 18, '#1e293b');
        rect(39 + ox + step, 43 + oy + hover, 7, 18, '#334155');
        ellipse(35 + ox, 32 + oy + hover, 12, 11, '#3b1119');
        rect(29 + ox, 27 + oy + hover, 12, 9, '#ea580c');
        line(29 + ox, 29 + oy + hover, 41 + ox, 29 + oy + hover, '#94a3b8');
        line(29 + ox, 33 + oy + hover, 41 + ox, 33 + oy + hover, '#94a3b8');
        ellipse(35 + ox, 16 + oy + hover, 7.5, 6.5, '#334155');
        line(28 + ox, 13 + oy + hover, 21 + ox, 5 + oy + hover, '#fb923c');
        line(42 + ox, 13 + oy + hover, 49 + ox, 5 + oy + hover, '#fb923c');
        rect(33 + ox, 15 + oy + hover, 5, 2, '#fde047');
        line(48 + ox, 26 + oy + hover, 63 + ox, 46 + oy + hover + swing, '#94a3b8');
        ellipse(63 + ox, 48 + oy + hover + swing, 5.2, 5.2, '#e11d48');
        px(63 + ox, 48 + oy + hover + swing, '#fde047');
        return;
      }

      if (kind === 'hellforge_titan') {
        rect(22 + ox - step, 44 + oy + hover, 9, 18, '#27272a');
        rect(39 + ox + step, 44 + oy + hover, 9, 18, '#3f3f46');
        ellipse(35 + ox, 31 + oy + hover, 16, 15, '#7c2d12');
        rect(25 + ox, 23 + oy + hover, 20, 15, '#431407');
        rect(27 + ox, 25 + oy + hover, 16, 11, f % 2 === 0 ? '#f97316' : '#fb923c');
        for (let bar = 0; bar < 4; bar++) {
          line(29 + ox + bar * 4, 25 + oy + hover, 29 + ox + bar * 4, 36 + oy + hover, '#27272a');
        }
        rect(16 + ox, 13 + oy + hover, 7, 13, '#d97706');
        rect(47 + ox, 13 + oy + hover, 7, 13, '#d97706');
        px(19 + ox, 9 + oy + hover - (f % 3), '#fde047');
        px(50 + ox, 9 + oy + hover - ((f + 1) % 3), '#fb923c');
        ellipse(35 + ox, 15 + oy + hover, 7.5, 6.5, '#b45309');
        rect(31 + ox, 14 + oy + hover, 8, 2.5, '#fde047');
        line(46 + ox, 32 + oy + hover, 62 + ox, 45 + oy + hover + swing, '#71717a');
        rect(56 + ox, 41 + oy + hover + swing, 12, 9, '#f59e0b');
        rect(58 + ox, 43 + oy + hover + swing, 8, 5, '#ea580c');
        return;
      }

      if (kind === 'nightmare_ducal') {
        for (let tIdx = 0; tIdx < 4; tIdx++) {
          const dir = tIdx < 2 ? -1 : 1;
          const wave = Math.sin(f * 1.6 + tIdx) * 5;
          line(35 + ox + dir * 7, 36 + oy + hover, 35 + ox + dir * (22 + (tIdx % 2) * 8), 28 + oy + hover + wave + (tIdx % 2) * 10, '#c084fc');
          ellipse(35 + ox + dir * (22 + (tIdx % 2) * 8), 28 + oy + hover + wave + (tIdx % 2) * 10, 2.6, 2.6, '#f43f5e');
        }
        for (let r = 0; r < 34; r++) {
          const sway = Math.round(Math.sin(r * 0.25 + f * 1.3) * 1.8);
          const w = 8 + Math.floor(r * 0.42);
          rect(35 + ox - w + sway, 21 + oy + r + hover, w * 2, 1, r % 4 === 0 ? '#7e22ce' : '#2e0b47');
        }
        ellipse(35 + ox, 30 + oy + hover, 6, 4 + (f % 2), '#f43f5e');
        rect(34 + ox, 27 + oy + hover, 2, 6, '#09010d');
        ellipse(35 + ox, 15 + oy + hover, 8, 7, '#4c1d95');
        line(28 + ox, 11 + oy + hover, 23 + ox, 2 + oy + hover, '#f0abfc');
        line(42 + ox, 11 + oy + hover, 47 + ox, 2 + oy + hover, '#f0abfc');
        rect(31 + ox, 14 + oy + hover, 2, 2, '#fde047');
        rect(37 + ox, 14 + oy + hover, 2, 2, '#fde047');
        rect(34 + ox, 11 + oy + hover, 2, 2, '#f43f5e');
        return;
      }

      if (kind === 'obsidian_monarch') {
        for (const side of [-1, 1]) {
          line(35 + ox + side * 6, 26 + oy + hover, 35 + ox + side * 29, 7 + oy + hover + (f % 2), '#2dd4bf');
          line(35 + ox + side * 6, 30 + oy + hover, 35 + ox + side * 26, 20 + oy + hover - (f % 2), '#e11d48');
          px(35 + ox + side * 29, 7 + oy + hover + (f % 2), '#5eead4');
        }
        rect(25 + ox - step, 43 + oy + hover, 7, 18, '#09090b');
        rect(39 + ox + step, 43 + oy + hover, 7, 18, '#18181b');
        ellipse(35 + ox, 31 + oy + hover, 12, 12, '#18181f');
        ellipse(35 + ox, 31 + oy + hover, 5, 5, '#e11d48');
        px(35 + ox, 31 + oy + hover, '#fb923c');
        ellipse(35 + ox, 15 + oy + hover, 7.5, 6.5, '#09090b');
        line(31 + ox, 11 + oy + hover, 28 + ox, 1 + oy + hover, '#2dd4bf');
        line(35 + ox, 10 + oy + hover, 35 + ox, 0 + oy + hover, '#f43f5e');
        line(39 + ox, 11 + oy + hover, 42 + ox, 1 + oy + hover, '#2dd4bf');
        rect(37 + ox, 15 + oy + hover, 4, 2, '#2dd4bf');
        line(46 + ox, 37 + oy + hover, 67 + ox, 54 + oy + hover + swing, '#2dd4bf');
        line(45 + ox, 38 + oy + hover, 65 + ox, 55 + oy + hover + swing, '#e11d48');
        return;
      }

      if (kind === 'inferno_overlord') {
        for (let fl = 0; fl < 9; fl++) {
          const ang = -Math.PI * 0.9 + (fl / 8) * Math.PI * 0.8;
          const len = 18 + ((fl + f) % 3) * 4;
          line(35 + ox, 20 + oy + hover, Math.round(35 + ox + Math.cos(ang) * len), Math.round(20 + oy + hover + Math.sin(ang) * len), fl % 2 === 0 ? '#fde047' : '#f97316');
        }
        rect(24 + ox - step, 43 + oy + hover, 8, 18, '#450a0a');
        rect(39 + ox + step, 43 + oy + hover, 8, 18, '#7f1d1d');
        ellipse(35 + ox, 31 + oy + hover, 13, 12, '#991b1b');
        ellipse(35 + ox, 31 + oy + hover, 6, 5, '#fde047');
        ellipse(35 + ox, 16 + oy + hover, 8, 7, '#450a0a');
        line(28 + ox, 13 + oy + hover, 19 + ox, 4 + oy + hover, '#fbbf24');
        line(42 + ox, 13 + oy + hover, 51 + ox, 4 + oy + hover, '#fbbf24');
        rect(33 + ox, 15 + oy + hover, 5, 2, '#fde047');
        line(46 + ox, 35 + oy + hover, 65 + ox, 53 + oy + hover + swing, '#78716c');
        ellipse(62 + ox, 49 + oy + hover + swing, 6, 7, '#f97316');
        px(62 + ox, 49 + oy + hover + swing, '#fde047');
        return;
      }

      if (kind === 'bramble_fiend') {
        // Hunched thorny briar-wolf beast with stag root antlers & snapping timber maw
        line(24 + ox, 36 + oy + hover, 8 + ox, 24 + oy + swing, '#15803d');
        line(24 + ox, 39 + oy + hover, 10 + ox, 47 + oy - swing, '#4ade80');
        rect(22 + ox - step, 45 + oy + hover, 8, 16, '#3f2e18');
        rect(40 + ox + step, 45 + oy + hover, 8, 16, '#5c4020');
        ellipse(35 + ox, 36 + oy + hover, 15, 13, '#14532d');
        ellipse(35 + ox, 34 + oy + hover, 11, 9, '#3f6212');
        ellipse(38 + ox, 34 + oy + hover, 4, 4, '#a3e635');
        px(38 + ox, 34 + oy + hover, '#fef08a');
        // Stag branch antlers
        line(31 + ox, 18 + oy + hover, 21 + ox, 4 + oy + hover, '#78350f');
        line(21 + ox, 4 + oy + hover, 16 + ox, 8 + oy + hover, '#4ade80');
        line(41 + ox, 18 + oy + hover, 51 + ox, 4 + oy + hover, '#78350f');
        line(51 + ox, 4 + oy + hover, 56 + ox, 8 + oy + hover, '#4ade80');
        // Wolf timber jaw + thorn claws
        ellipse(44 + ox, 22 + oy + hover, 9, 6, '#3f2e18');
        ellipse(46 + ox, 28 + oy + hover + jawOpen, 7, 3, '#1a2e05');
        rect(45 + ox, 20 + oy + hover, 3, 2, '#f43f5e');
        for (let tx = 0; tx < 3; tx++) {
          px(44 + ox + tx * 2, 26 + oy + hover + jawOpen, '#bef264');
        }
        line(46 + ox, 36 + oy + hover, 65 + ox, 44 + oy + hover + swing, '#22c55e');
        line(46 + ox, 40 + oy + hover, 64 + ox, 51 + oy + hover + swing, '#a3e635');
        return;
      }

      if (kind === 'chain_warden') {
        // Broad iron-maiden cage executioner with open spiked belly grate & dangling shackle-cleaver
        rect(22 + ox - step, 44 + oy + hover, 9, 18, '#1e293b');
        rect(40 + ox + step, 44 + oy + hover, 9, 18, '#334155');
        ellipse(35 + ox, 31 + oy + hover, 16, 15, '#1e293b');
        rect(25 + ox, 22 + oy + hover, 20, 17, '#0f172a');
        rect(28 + ox, 24 + oy + hover, 14, 13, '#ea580c');
        for (let bar = 0; bar < 4; bar++) {
          line(29 + ox + bar * 4, 23 + oy + hover, 29 + ox + bar * 4, 38 + oy + hover, '#94a3b8');
        }
        line(22 + ox, 24 + oy + hover, 15 + ox, 42 + oy + swing, '#cbd5e1');
        ellipse(15 + ox, 44 + oy + swing, 4, 4, '#64748b');
        // Iron mask cage hood
        ellipse(35 + ox, 14 + oy + hover, 7.5, 6.5, '#334155');
        rect(32 + ox, 13 + oy + hover, 6, 2, '#fde047');
        line(29 + ox, 10 + oy + hover, 24 + ox, 2 + oy + hover, '#94a3b8');
        line(41 + ox, 10 + oy + hover, 46 + ox, 2 + oy + hover, '#94a3b8');
        // Massive hooked executioner meat cleaver
        line(47 + ox, 34 + oy + hover, 64 + ox, 52 + oy + hover + swing, '#94a3b8');
        rect(55 + ox, 42 + oy + hover + swing, 11, 12, '#cbd5e1');
        line(57 + ox, 53 + oy + hover + swing, 65 + ox, 53 + oy + hover + swing, '#f97316');
        return;
      }

      if (kind === 'ruins_sentinel') {
        // Levitating carved sandstone sun-obelisk construct with floating rune boulder fists & solar-eye core
        for (let s = 0; s < 4; s++) {
          const sa = (s * Math.PI) / 2 + f * 0.4;
          ellipse(Math.round(35 + ox + Math.cos(sa) * 23), Math.round(28 + oy + hover + Math.sin(sa) * 16), 3, 4, '#fbbf24');
        }
        // Tapered sandstone obelisk monolith torso (no legs!)
        for (let row = 0; row < 40; row++) {
          const halfW = Math.max(3, 14 - Math.floor(row * 0.25));
          rect(35 + ox - halfW, 14 + oy + row + hover, halfW * 2, 1, row % 6 === 0 ? '#92400e' : '#d97706');
        }
        // Golden pyramidion capstone
        line(35 + ox, 3 + oy + hover, 25 + ox, 14 + oy + hover, '#fde047');
        line(35 + ox, 3 + oy + hover, 45 + ox, 14 + oy + hover, '#fbbf24');
        // Glowing Cyan Solar Eye in center chest
        ellipse(35 + ox, 26 + oy + hover, 6, 6, '#0f172a');
        ellipse(35 + ox, 26 + oy + hover, 3.8, 3.8, '#38bdf8');
        px(35 + ox, 26 + oy + hover, '#ffffff');
        // Detached levitating rune boulder fists
        ellipse(14 + ox, 30 + oy + swing, 6, 7, '#b45309');
        ellipse(56 + ox, 30 + oy - swing, 6, 7, '#f59e0b');
        px(56 + ox, 30 + oy - swing, '#38bdf8');
        return;
      }

      if (kind === 'abyssal_weaver') {
        // Multi-legged arachnid void weaver with glowing silk-sac abdomen & 6 articulated spider limbs
        for (let l = 0; l < 3; l++) {
          const legY = 48 + oy + (l % 2 === 0 ? step : -step);
          line(26 + ox - l * 3, 36 + oy + hover, 11 + ox - l * 3, legY, '#6b21a8');
          line(44 + ox + l * 3, 36 + oy + hover, 59 + ox + l * 3, legY, '#a855f7');
          px(59 + ox + l * 3, legY, '#e879f9');
        }
        // Bulbous glowing silk sac behind
        ellipse(24 + ox, 36 + oy + hover, 12, 10, '#3b0764');
        ellipse(22 + ox, 35 + oy + hover, 6, 5, '#d946ef');
        // Slender weaver torso + 4 glowing arachnid eyes
        ellipse(40 + ox, 29 + oy + hover, 7, 9, '#581c87');
        ellipse(41 + ox, 15 + oy + hover, 6, 6, '#1e063b');
        px(39 + ox, 13 + oy + hover, '#38bdf8');
        px(43 + ox, 13 + oy + hover, '#38bdf8');
        px(40 + ox, 16 + oy + hover, '#f472b6');
        px(44 + ox, 16 + oy + hover, '#f472b6');
        // Twin cosmic web-spinner staves
        line(48 + ox, 27 + oy + hover, 61 + ox, 10 + oy + hover + swing, '#e879f9');
        ellipse(61 + ox, 10 + oy + hover + swing, 3.5, 3.5, '#38bdf8');
        return;
      }

      if (kind === 'portal_keeper') {
        // Levitating 4-armed dimensional void lich inside fractured spinning portal halo
        const ringR = isP2 ? 26 : 22;
        ellipse(34 + ox, 32 + oy + hover, ringR, ringR + 3, '#2e1065');
        ellipse(34 + ox, 32 + oy + hover, ringR - 3, ringR, isP2 ? '#ec4899' : '#9333ea');
        ellipse(34 + ox, 32 + oy + hover, ringR - 6, ringR - 3, '#09061f');
        for (let r = 0; r < 8; r++) {
          const ang = (Math.PI * 2 * r) / 8 + f * 0.35;
          rect(Math.round(34 + ox + Math.cos(ang) * (ringR - 3)) - 1, Math.round(32 + oy + hover + Math.sin(ang) * (ringR - 1)) - 1, 2, 2, r % 2 === 0 ? '#ffffff' : '#67e8f9');
        }
        // Flowing astral robe tails (no legs)
        for (let t = 0; t < 5; t++) {
          const tx = 26 + ox + t * 4;
          line(tx, 46 + oy + hover, tx - 2, 57 + oy + hover + ((t + f) % 3) * 3, '#a855f7');
        }
        ellipse(35 + ox, 31 + oy + hover, 8, 12, '#3b0764');
        ellipse(35 + ox, 30 + oy + hover, 4, 4, '#67e8f9');
        px(35 + ox, 30 + oy + hover, '#ffffff');
        // 4 arms wielding orbiting singularity orbs
        line(27 + ox, 25 + oy + hover, 12 + ox, 17 + oy + swing, '#c084fc');
        line(27 + ox, 33 + oy + hover, 13 + ox, 40 + oy - swing, '#e879f9');
        line(43 + ox, 25 + oy + hover, 58 + ox, 17 + oy - swing, '#c084fc');
        line(43 + ox, 33 + oy + hover, 57 + ox, 40 + oy + swing, '#e879f9');
        ellipse(12 + ox, 17 + oy + swing, 3, 3, '#67e8f9');
        ellipse(58 + ox, 17 + oy - swing, 3, 3, '#fde047');
        // Hooded dimensional lich crown
        ellipse(35 + ox, 15 + oy + hover, 6.5, 6, '#1e1b4b');
        rect(33 + ox, 14 + oy + hover, 4, 2, '#f0abfc');
        return;
      }

      if (kind === 'crystal_tyrant') {
        // Asymmetric jagged glacier-diamond prism colossus with colossal faceted slam-arm
        rect(22 + ox - step, 45 + oy + hover, 8, 17, '#0c4a6e');
        rect(38 + ox + step, 45 + oy + hover, 9, 17, '#0284c7');
        ellipse(34 + ox, 31 + oy + hover, 14, 15, '#0369a1');
        // Jagged glacier spike ridge along back
        for (let k = 0; k < 4; k++) {
          line(22 + ox + k * 5, 22 + oy + hover, 16 + ox + k * 6, 5 + oy + hover, '#38bdf8');
          px(16 + ox + k * 6, 5 + oy + hover, '#ffffff');
        }
        ellipse(35 + ox, 30 + oy + hover, 4.5, 6, '#67e8f9');
        px(35 + ox, 29 + oy + hover, '#ffffff');
        // Prism shard crown
        ellipse(35 + ox, 15 + oy + hover, 7, 6.5, '#075985');
        line(35 + ox, 9 + oy + hover, 36 + ox, 0 + oy + hover, '#bae6fd');
        rect(36 + ox, 14 + oy + hover, 4, 2, '#ffffff');
        // Colossal faceted diamond slam-arm on right
        line(46 + ox, 27 + oy + hover, 63 + ox, 42 + oy + hover + swing * 2, '#38bdf8');
        ellipse(59 + ox, 44 + oy + hover + swing * 2, 8, 11, '#7dd3fc');
        ellipse(59 + ox, 42 + oy + hover + swing * 2, 4, 6, '#ffffff');
        return;
      }

      if (kind === 'timekeeper') {
        // Hovering brass astrolabe-hourglass chronomancer construct (ZERO knight armor)
        ellipse(35 + ox, 28 + oy + hover, 24, 24, '#78350f');
        ellipse(35 + ox, 28 + oy + hover, 21, 21, '#d97706');
        ellipse(35 + ox, 28 + oy + hover, 18, 18, '#09061a');
        const ang1 = f * 0.78;
        const ang2 = -f * 0.45;
        line(35 + ox, 28 + oy + hover, Math.round(35 + ox + Math.cos(ang1) * 16), Math.round(28 + oy + hover + Math.sin(ang1) * 16), '#fde047');
        line(35 + ox, 28 + oy + hover, Math.round(35 + ox + Math.cos(ang2) * 11), Math.round(28 + oy + hover + Math.sin(ang2) * 11), '#38bdf8');
        // Sculpted hourglass sand torso
        line(26 + ox, 19 + oy + hover, 44 + ox, 19 + oy + hover, '#fbbf24');
        line(26 + ox, 19 + oy + hover, 44 + ox, 43 + oy + hover, '#fde047');
        line(44 + ox, 19 + oy + hover, 26 + ox, 43 + oy + hover, '#fde047');
        line(26 + ox, 43 + oy + hover, 44 + ox, 43 + oy + hover, '#fbbf24');
        ellipse(35 + ox, 31 + oy + hover, 3, 5, '#38bdf8');
        px(35 + ox, 31 + oy + hover, '#ffffff');
        // Astral eye-orb head
        ellipse(35 + ox, 13 + oy + hover, 6, 5.5, '#1e1b4b');
        ellipse(35 + ox, 13 + oy + hover, 2.5, 2.5, '#fde047');
        // Dual swinging pendulum scythes
        line(23 + ox, 28 + oy + hover, 8 + ox, 48 + oy + swing * 2, '#fbbf24');
        line(47 + ox, 28 + oy + hover, 62 + ox, 48 + oy - swing * 2, '#fbbf24');
        line(8 + ox, 48 + oy + swing * 2, 15 + ox, 57 + oy + swing * 2, '#38bdf8');
        line(62 + ox, 48 + oy - swing * 2, 55 + ox, 57 + oy - swing * 2, '#38bdf8');
        return;
      }

      if (kind === 'plague_leviathan') {
        // Sinuous deep-sea plague serpent-dragon with flaring gill fins & dripping venom jaw (completely horizontal-serpentine vs cobra)
        for (let seg = 0; seg < 24; seg++) {
          const sx = Math.round(14 + ox + seg * 1.4);
          const sy = Math.round(44 + oy + Math.sin(seg * 0.45 + f * 1.2) * 6 + hover);
          const rad = Math.max(3, 9 - Math.floor(Math.abs(seg - 10) * 0.4));
          ellipse(sx, sy, rad, rad * 0.65, seg % 3 === 0 ? '#22c55e' : '#0e3b2b');
        }
        // Flaring bioluminescent gill fins
        for (const s of [-1, 1]) {
          line(38 + ox, 24 + oy + hover, 38 + ox + s * 16, 12 + oy + hover + (f % 2) * 2, '#4ade80');
          line(38 + ox, 27 + oy + hover, 38 + ox + s * 18, 23 + oy + hover - (f % 2) * 2, '#e879f9');
        }
        // Snapping dragon leviathan jaw + toxic acid sac
        ellipse(46 + ox, 24 + oy + hover, 10, 7, '#185e46');
        ellipse(48 + ox, 31 + oy + hover + jawOpen, 8, 3.5, '#0e3b2b');
        ellipse(39 + ox, 34 + oy + hover, 5, 4, '#a3e635');
        rect(49 + ox, 21 + oy + hover, 3, 2, '#e879f9');
        for (let fx = 0; fx < 4; fx++) {
          px(47 + ox + fx * 2, 28 + oy + hover + jawOpen, '#bbf7d0');
        }
        return;
      }

      if (kind === 'dread_captain') {
        // Undead skeletal pirate admiral with tricorn hat, exposed glowing ribcage & spectral ship helm wheel
        ellipse(35 + ox, 28 + oy + hover, 22, 22, '#450a1a');
        for (let sp = 0; sp < 8; sp++) {
          const a = (sp * Math.PI) / 4 + f * 0.2;
          line(35 + ox, 28 + oy + hover, Math.round(35 + ox + Math.cos(a) * 25), Math.round(28 + oy + hover + Math.sin(a) * 25), '#b45309');
        }
        rect(26 + ox - step, 44 + oy + hover, 5, 17, '#1e293b');
        rect(40 + ox + step, 44 + oy + hover, 5, 17, '#334155');
        // Tattered crimson admiral coat + exposed glowing ribcage
        ellipse(35 + ox, 31 + oy + hover, 12, 12, '#7f1d1d');
        rect(30 + ox, 25 + oy + hover, 10, 12, '#090d16');
        for (let rb = 0; rb < 3; rb++) {
          rect(31 + ox, 26 + oy + rb * 3 + hover, 8, 1.5, '#e2e8f0');
        }
        px(35 + ox, 29 + oy + hover, '#38bdf8');
        // Skull head + Grand Tricorn Admiral Hat
        ellipse(35 + ox, 16 + oy + hover, 6, 5.5, '#e2e8f0');
        rect(36 + ox, 15 + oy + hover, 2, 2, '#f43f5e');
        line(21 + ox, 12 + oy + hover, 49 + ox, 12 + oy + hover, '#1e293b');
        ellipse(35 + ox, 9 + oy + hover, 11, 4, '#7f1d1d');
        line(24 + ox, 11 + oy + hover, 46 + ox, 11 + oy + hover, '#fde047');
        // Broadside arm cannon (left) + Cutlass (right)
        rect(12 + ox, 29 + oy + hover, 12, 6, '#334155');
        px(12 + ox, 31 + oy + hover, '#fb923c');
        line(46 + ox, 36 + oy + hover, 65 + ox, 20 + oy + hover + swing * 2, '#cbd5e1');
        px(65 + ox, 20 + oy + hover + swing * 2, '#ffffff');
        return;
      }

      if (kind === 'sandstone_golem') {
        // Jackal-headed Anubis/Scarab Solar Sphinx Guardian (zero white if Hell phase)
        const hi = isHellBoss ? '#fde047' : '#ffffff';
        rect(23 + ox - step, 43 + oy + hover, 8, 18, '#78350f');
        rect(39 + ox + step, 43 + oy + hover, 8, 18, '#b45309');
        // Golden winged scarab mantle behind shoulders
        for (const s of [-1, 1]) {
          line(35 + ox + s * 6, 25 + oy + hover, 35 + ox + s * 27, 13 + oy + hover - (f % 2) * 2, '#fbbf24');
          line(35 + ox + s * 6, 29 + oy + hover, 35 + ox + s * 24, 24 + oy + hover + (f % 2), '#2dd4bf');
        }
        ellipse(35 + ox, 31 + oy + hover, 12, 12, '#92400e');
        rect(29 + ox, 24 + oy + hover, 12, 4, '#eab308');
        ellipse(35 + ox, 32 + oy + hover, 4, 4, '#2dd4bf');
        px(35 + ox, 32 + oy + hover, hi);
        // Jackal Anubis head with tall upright ears & nemes collar
        ellipse(35 + ox, 15 + oy + hover, 6.5, 5.5, '#0f172a');
        rect(38 + ox, 15 + oy + hover, 7, 3.5, '#1e293b');
        line(30 + ox, 11 + oy + hover, 27 + ox, 0 + oy + hover, '#eab308');
        line(37 + ox, 11 + oy + hover, 36 + ox, 0 + oy + hover, '#eab308');
        rect(38 + ox, 14 + oy + hover, 2, 2, '#2dd4bf');
        // Levitating hieroglyph stone tablet gauntlets
        rect(10 + ox, 28 + oy + swing, 8, 14, '#78350f');
        rect(52 + ox, 28 + oy - swing, 8, 14, '#d97706');
        px(56 + ox, 34 + oy - swing, '#2dd4bf');
        return;
      }

      if (kind === 'brimstone_warden') {
        // Towering bull-headed lava-furnace minotaur with huge curved horns, molten beard & dual anvil gauntlets (ZERO #ffffff!)
        rect(21 + ox - step, 43 + oy + hover, 10, 18, '#240b06');
        rect(39 + ox + step, 43 + oy + hover, 10, 18, '#431407');
        ellipse(35 + ox, 31 + oy + hover, 16, 15, '#431407');
        ellipse(35 + ox, 31 + oy + hover, 9, 8, '#f97316');
        ellipse(35 + ox, 31 + oy + hover, 4.5, 4.5, '#fde047');
        // Massive curved bull horns & brass nose ring
        ellipse(35 + ox, 16 + oy + hover, 8.5, 7, '#7c2d12');
        line(27 + ox, 14 + oy + hover, 14 + ox, 4 + oy + hover, '#fdba74');
        line(43 + ox, 14 + oy + hover, 56 + ox, 4 + oy + hover, '#fdba74');
        rect(33 + ox, 19 + oy + hover, 4, 2, '#fbbf24');
        rect(32 + ox, 14 + oy + hover, 2, 2, '#fde047');
        rect(38 + ox, 14 + oy + hover, 2, 2, '#fde047');
        // Molten dripping beard
        line(33 + ox, 21 + oy + hover, 32 + ox, 26 + oy + hover + (f % 2), '#fb923c');
        line(37 + ox, 21 + oy + hover, 38 + ox, 26 + oy + hover - (f % 2), '#fde047');
        // Dual blazing anvil foundry gauntlets
        rect(10 + ox, 30 + oy - swing, 9, 13, '#44403c');
        rect(51 + ox, 30 + oy + swing, 9, 13, '#f97316');
        px(55 + ox, 36 + oy + swing, '#fde047');
        return;
      }

      if (kind === 'crimson_archfiend') {
        // Winged horned vampire-lord archdemon with beating blood-bat wings & dual curved blood scimitars (ZERO #ffffff!)
        const beat = [-4, -1, 4, 0][f];
        for (const s of [-1, 1]) {
          line(35 + ox + s * 6, 22 + oy + hover, 35 + ox + s * 30, 5 + oy + hover + beat, '#e11d48');
          line(35 + ox + s * 30, 5 + oy + hover + beat, 35 + ox + s * 25, 25 + oy + hover + beat, '#881337');
          line(35 + ox + s * 6, 27 + oy + hover, 35 + ox + s * 25, 25 + oy + hover + beat, '#4c0519');
          px(35 + ox + s * 30, 5 + oy + hover + beat, '#fde047');
        }
        rect(26 + ox - step, 43 + oy + hover, 6, 18, '#24040e');
        rect(39 + ox + step, 43 + oy + hover, 6, 18, '#4c0519');
        // High spiked vampire collar + sleek crimson breastplate
        line(26 + ox, 21 + oy + hover, 22 + ox, 11 + oy + hover, '#fb7185');
        line(44 + ox, 21 + oy + hover, 48 + ox, 11 + oy + hover, '#fb7185');
        ellipse(35 + ox, 31 + oy + hover, 9.5, 11, '#881337');
        ellipse(35 + ox, 30 + oy + hover, 4, 4, '#f43f5e');
        px(35 + ox, 30 + oy + hover, '#fde047');
        ellipse(35 + ox, 15 + oy + hover, 6.5, 6, '#4c0519');
        line(30 + ox, 11 + oy + hover, 25 + ox, 2 + oy + hover, '#fda4af');
        line(40 + ox, 11 + oy + hover, 45 + ox, 2 + oy + hover, '#fda4af');
        rect(36 + ox, 14 + oy + hover, 4, 2, '#fde047');
        // Dual curved blood scimitars
        line(24 + ox, 34 + oy + hover, 10 + ox, 47 + oy - swing * 2, '#f43f5e');
        line(46 + ox, 34 + oy + hover, 61 + ox, 47 + oy + swing * 2, '#fbbf24');
        return;
      }

      if (kind === 'malakor') {
        // Astral Paladin Emperor Malakor: Sovereign Royal Silver-Sapphire Full Plate Knight with Crowned Armet Great-Helm, Flowing Cape, Heater Shield & Grand Astral Claymore
        const capeWave = [-2, 0, 2, 0][f];
        // Flowing Royal Astral War-Cloak behind back
        for (let r = 0; r < 30; r++) {
          const cw = 8 + Math.floor(r * 0.34);
          const shift = Math.round(Math.sin(r * 0.25 + f * 1.4) * 1.5 + capeWave * 0.5);
          rect(27 + ox - cw + shift, 21 + oy + r + hover, cw + 8, 1, r % 5 === 0 ? '#fde047' : r % 2 === 0 ? '#1d4ed8' : '#0f1f42');
        }
        // Floating Astral Knight Pennant-Pinions from shoulder backplate
        for (const side of [-1, 1]) {
          line(35 + ox + side * 8, 22 + oy + hover, 35 + ox + side * 27, 8 + oy + hover + capeWave, '#38bdf8');
          line(35 + ox + side * 9, 25 + oy + hover, 35 + ox + side * 24, 15 + oy + hover + capeWave, '#fde047');
        }
        // Armored Greaves, Knee-Cops & Pointed Knight Sabatons
        rect(26 + ox - step, 44 + oy + hover, 6, 17, '#0f172a');
        rect(27 + ox - step, 45 + oy + hover, 4, 14, '#1e3a6e');
        rect(26 + ox - step, 50 + oy + hover, 6, 3, '#7dd3fc');
        rect(24 + ox - step, 59 + oy + hover, 8, 3, '#eab308');

        rect(38 + ox + step, 44 + oy + hover, 6, 17, '#0f172a');
        rect(39 + ox + step, 45 + oy + hover, 4, 14, '#3867a8');
        rect(38 + ox + step, 50 + oy + hover, 6, 3, '#fef08a');
        rect(38 + ox + step, 59 + oy + hover, 8, 3, '#fde047');

        // Segmented Knight Tassets & Golden Waist Clasp
        rect(24 + ox, 37 + oy + hover, 22, 8, '#0f172a');
        rect(26 + ox, 38 + oy + hover, 18, 6, '#1e293b');
        rect(32 + ox, 37 + oy + hover, 6, 4, '#fde047');
        px(35 + ox, 39 + oy + hover, '#ffffff');

        // Sculpted Royal Knight Cuirass & Starlight Heart Crest
        rect(24 + ox, 22 + oy + hover, 22, 16, '#0f172a');
        rect(26 + ox, 23 + oy + hover, 18, 13, '#1e3a6e');
        rect(28 + ox, 24 + oy + hover, 14, 9, '#3867a8');
        line(26 + ox, 23 + oy + hover, 35 + ox, 35 + oy + hover, '#fde047');
        line(44 + ox, 23 + oy + hover, 35 + ox, 35 + oy + hover, '#fde047');
        ellipse(35 + ox, 28 + oy + hover, 3.2, 3.5, '#67e8f9');
        px(35 + ox, 28 + oy + hover, '#ffffff');

        // Grand Layered Paladin Shoulder Pauldrons
        ellipse(22 + ox, 23 + oy + hover, 6.5, 5, '#1e3a6e');
        line(16 + ox, 22 + oy + hover, 26 + ox, 19 + oy + hover, '#fde047');
        line(18 + ox, 19 + oy + hover, 15 + ox, 13 + oy + hover, '#7dd3fc');
        ellipse(48 + ox, 23 + oy + hover, 6.5, 5, '#3867a8');
        line(44 + ox, 19 + oy + hover, 54 + ox, 22 + oy + hover, '#fde047');
        line(52 + ox, 19 + oy + hover, 55 + ox, 13 + oy + hover, '#ffffff');

        // Royal Flowing Helmet Plume
        line(33 + ox, 7 + oy + hover, 20 + ox, 3 + oy + hover + capeWave, '#1d4ed8');
        line(33 + ox, 9 + oy + hover, 18 + ox, 7 + oy + hover + capeWave, '#38bdf8');
        line(33 + ox, 8 + oy + hover, 23 + ox, 5 + oy + hover + capeWave, '#fde047');

        // Crowned Armet Great-Helm + Glowing Astral Visor Slit
        ellipse(35 + ox, 14 + oy + hover, 6.5, 7, '#0f172a');
        ellipse(35 + ox, 13 + oy + hover, 5.2, 5.5, '#7dd3fc');
        rect(30 + ox, 14 + oy + hover, 10, 6, '#1e3a6e');
        // Crown brow spikes
        px(31 + ox, 7 + oy + hover, '#fde047');
        px(35 + ox, 6 + oy + hover, '#ffffff');
        px(39 + ox, 7 + oy + hover, '#fde047');
        rect(30 + ox, 8 + oy + hover, 10, 2, '#eab308');
        // Glowing Knight T-Visor
        rect(32 + ox, 13 + oy + hover, 7, 2, '#67e8f9');
        rect(34 + ox, 14 + oy + hover, 2, 4, '#ffffff');

        // Left Arm: Sovereign Astral Heater Shield
        rect(11 + ox, 26 + oy + hover, 11, 14, '#0f1f42');
        rect(12 + ox, 27 + oy + hover, 9, 11, '#1d4ed8');
        line(11 + ox, 40 + oy + hover, 16 + ox, 45 + oy + hover, '#fde047');
        line(21 + ox, 40 + oy + hover, 16 + ox, 45 + oy + hover, '#fde047');
        rect(11 + ox, 26 + oy + hover, 11, 1, '#fde047');
        rect(15 + ox, 30 + oy + hover, 3, 6, '#67e8f9');
        px(16 + ox, 32 + oy + hover, '#ffffff');

        // Right Arm: Colossal Astral Knight Claymore (4-frame dynamic cleave)
        rect(48 + ox, 31 + oy + hover, 5, 6, '#7dd3fc');
        const bladeTipX = 67 + ox;
        const bladeTipY = 7 + oy + hover + swing * 2;
        line(47 + ox, 36 + oy + hover, 55 + ox, 29 + oy + hover + Math.round(swing * 0.5), '#eab308');
        line(50 + ox, 33 + oy + hover, bladeTipX, bladeTipY, '#7dd3fc');
        line(51 + ox, 34 + oy + hover, bladeTipX, bladeTipY + 1, '#ffffff');
        line(49 + ox, 32 + oy + hover, bladeTipX - 1, bladeTipY, '#fde047');
        px(bladeTipX, bladeTipY, '#ffffff');
        return;
      }

      // hell_emperor (Azrathor): Dread Obsidian Hell-Knight Emperor with Horned Gothic Great-Helm, Tattered Crimson War-Cape, Spiked Tower Shield & Infernal Executioner Claymore (ZERO #ffffff!)
      const capeWave = [-2, 1, 2, -1][f];
      // Tattered Crimson-Obsidian Imperial War-Cape
      for (let r = 0; r < 31; r++) {
        const cw = 9 + Math.floor(r * 0.35);
        const shift = Math.round(Math.sin(r * 0.3 + f * 1.5) * 1.6 + capeWave * 0.6);
        rect(26 + ox - cw + shift, 21 + oy + r + hover, cw + 9, 1, r % 6 === 0 ? '#fb923c' : r % 2 === 0 ? '#6b0f2b' : '#1a0414');
      }
      // Armored Obsidian Greaves, Spiked Knee-Guards & Heavy War-Sabatons
      rect(25 + ox - step, 44 + oy + hover, 7, 18, '#09090b');
      rect(26 + ox - step, 45 + oy + hover, 5, 15, '#271224');
      rect(25 + ox - step, 50 + oy + hover, 7, 3, '#f43f5e');
      rect(23 + ox - step, 59 + oy + hover, 9, 3, '#7c2d12');

      rect(38 + ox + step, 44 + oy + hover, 7, 18, '#09090b');
      rect(39 + ox + step, 45 + oy + hover, 5, 15, '#5c0c36');
      rect(38 + ox + step, 50 + oy + hover, 7, 3, '#fb923c');
      rect(38 + ox + step, 59 + oy + hover, 9, 3, '#f59e0b');

      // Segmented Gothic Tassets & Molten-Gold Belt Clasp
      rect(23 + ox, 37 + oy + hover, 24, 8, '#09090b');
      rect(25 + ox, 38 + oy + hover, 20, 6, '#271224');
      rect(32 + ox, 37 + oy + hover, 6, 4, '#f59e0b');
      px(35 + ox, 39 + oy + hover, '#fde047');

      // Heavy Obsidian Gothic Plate Cuirass & Molten Magma Core (NO cross!)
      rect(23 + ox, 22 + oy + hover, 24, 16, '#09090b');
      rect(25 + ox, 23 + oy + hover, 20, 13, '#271224');
      rect(27 + ox, 24 + oy + hover, 16, 10, '#5c0c36');
      line(25 + ox, 23 + oy + hover, 35 + ox, 35 + oy + hover, '#f43f5e');
      line(45 + ox, 23 + oy + hover, 35 + ox, 35 + oy + hover, '#f43f5e');
      ellipse(35 + ox, 29 + oy + hover, 3.8, 4.2, '#e11d48');
      ellipse(35 + ox, 29 + oy + hover, 1.8, 2.2, '#fde047');

      // Spiked Dragon-Steel Knight Pauldrons
      ellipse(21 + ox, 23 + oy + hover, 7, 5.2, '#271224');
      line(14 + ox, 21 + oy + hover, 26 + ox, 19 + oy + hover, '#fb923c');
      line(16 + ox, 19 + oy + hover, 12 + ox, 10 + oy + hover, '#fde047');
      ellipse(49 + ox, 23 + oy + hover, 7, 5.2, '#5c0c36');
      line(44 + ox, 19 + oy + hover, 56 + ox, 21 + oy + hover, '#fb923c');
      line(53 + ox, 19 + oy + hover, 58 + ox, 10 + oy + hover, '#fde047');

      // Crimson-Ember Knight Helm Plume
      line(33 + ox, 7 + oy + hover, 18 + ox, 3 + oy + hover + capeWave, '#9f1239');
      line(33 + ox, 9 + oy + hover, 17 + ox, 7 + oy + hover + capeWave, '#e11d48');
      line(33 + ox, 8 + oy + hover, 22 + ox, 5 + oy + hover + capeWave, '#fb923c');

      // Dread Horned Sallet / Barbute Knight Great-Helm
      ellipse(35 + ox, 14 + oy + hover, 7, 7, '#09090b');
      ellipse(35 + ox, 13 + oy + hover, 5.5, 5.5, '#271224');
      rect(29 + ox, 14 + oy + hover, 12, 6, '#170414');
      // Jagged Iron Crown + Sweeping Knight Emperor Horns
      rect(29 + ox, 8 + oy + hover, 12, 2, '#b45309');
      px(32 + ox, 6 + oy + hover, '#fde047');
      px(35 + ox, 5 + oy + hover, '#fde047');
      px(38 + ox, 6 + oy + hover, '#fde047');
      line(29 + ox, 10 + oy + hover, 19 + ox, 1 + oy + hover, '#f59e0b');
      line(41 + ox, 10 + oy + hover, 51 + ox, 1 + oy + hover, '#f59e0b');
      px(19 + ox, 1 + oy + hover, '#fde047');
      px(51 + ox, 1 + oy + hover, '#fde047');
      // Blazing Molten-Gold Knight Visor Eyes
      rect(31 + ox, 13 + oy + hover, 3.2, 2, '#fde047');
      rect(36 + ox, 13 + oy + hover, 3.2, 2, '#fde047');
      px(35 + ox, 16 + oy + hover, '#f97316');

      // Left Arm: Spiked Obsidian Tower-Aegis Shield
      rect(9 + ox, 25 + oy + hover, 12, 16, '#09090b');
      rect(10 + ox, 26 + oy + hover, 10, 13, '#271224');
      line(9 + ox, 25 + oy + hover, 20 + ox, 25 + oy + hover, '#f43f5e');
      line(9 + ox, 41 + oy + hover, 15 + ox, 47 + oy + hover, '#fde047');
      line(20 + ox, 41 + oy + hover, 15 + ox, 47 + oy + hover, '#fde047');
      ellipse(15 + ox, 33 + oy + hover, 2.5, 3, '#e11d48');
      px(15 + ox, 33 + oy + hover, '#fde047');

      // Right Arm: Infernal Executioner Greatsword (4-frame cleave)
      rect(49 + ox, 31 + oy + hover, 5, 6, '#5c0c36');
      const gTipX = 68 + ox;
      const gTipY = 53 + oy + hover + swing * 2;
      line(46 + ox, 35 + oy + hover, 56 + ox, 29 + oy + hover, '#f59e0b');
      line(50 + ox, 33 + oy + hover, gTipX, gTipY, '#09090b');
      line(51 + ox, 34 + oy + hover, gTipX, gTipY + 1, '#f43f5e');
      line(49 + ox, 32 + oy + hover, gTipX - 1, gTipY - 1, '#fde047');
      px(gTipX, gTipY, '#fb923c');
    },
    facing === -1
  );
}

// ============================================================================
// COLLECTIBLES (24x24 Modern HD Shaded Pixel Sprites with Specular & Dither Glow)
// ============================================================================
export function getCollectibleSprite(kind: CollectibleKind): HTMLCanvasElement {
  if (kind === 'aether_shard') {
    return buildShadedSprite(
      'col_pro_shard',
      24,
      24,
      (_n, isLightSide) => (isLightSide ? '#0369a1' : '#082f49'),
      ({ px, rect, dither }) => {
        dither(7, 4, 10, 16, HERO_PAL.crysLight);
        rect(10, 4, 4, 16, HERO_PAL.crysDeep);
        rect(8, 7, 8, 10, HERO_PAL.crysMid);
        rect(9, 6, 5, 11, HERO_PAL.crysLight);
        rect(10, 7, 3, 6, HERO_PAL.crysBright);
        px(11, 7, HERO_PAL.crysCore);
        px(11, 8, HERO_PAL.crysCore);
        px(14, 15, HERO_PAL.crysBright);
      }
    );
  }
  if (kind === 'health_orb') {
    return buildShadedSprite(
      'col_pro_health',
      24,
      24,
      (_n, isLightSide) => (isLightSide ? '#9f1239' : '#450a18'),
      ({ px, rect, ellipse }) => {
        ellipse(12, 12, 6, 6, '#be123c');
        ellipse(11, 11, 4.5, 4.5, '#e11d48');
        ellipse(10, 10, 3, 2.5, '#fb7185');
        rect(11, 9, 2, 6, '#ffe4e6');
        rect(9, 11, 6, 2, '#ffe4e6');
        px(8, 8, '#ffffff');
        px(16, 15, '#fda4af');
      }
    );
  }
  if (kind === 'power_orb') {
    return buildShadedSprite(
      'col_pro_power',
      24,
      24,
      (_n, isLightSide) => (isLightSide ? '#b45309' : '#451a03'),
      ({ px, rect, ellipse, dither }) => {
        dither(6, 5, 12, 14, '#fbbf24');
        ellipse(12, 12, 6, 6, '#d97706');
        ellipse(11, 11, 4.5, 4.5, '#f59e0b');
        rect(10, 9, 4, 6, '#38bdf8');
        rect(11, 10, 2, 4, '#ffffff');
        px(8, 8, '#fef08a');
        px(16, 15, '#fde047');
      }
    );
  }
  if (kind === 'diamond') {
    return buildShadedSprite(
      'col_pro_diamond',
      24,
      24,
      (_n, isLightSide) => (isLightSide ? '#0284c7' : '#1e1b4b'),
      ({ px, rect, dither }) => {
        dither(5, 5, 14, 14, '#7dd3fc');
        // Crown facets
        rect(7, 5, 10, 3, '#e0f2fe');
        rect(5, 8, 14, 3, '#38bdf8');
        rect(8, 5, 8, 3, '#ffffff');
        // Pavilion tapered facets
        rect(6, 11, 12, 3, '#0284c7');
        rect(8, 14, 8, 3, '#0369a1');
        rect(10, 17, 4, 2, '#1d4ed8');
        rect(11, 19, 2, 1, '#312e81');
        // Luminous center specular facet
        rect(10, 8, 4, 6, '#bae6fd');
        rect(11, 8, 2, 4, '#ffffff');
        px(6, 9, '#ffffff');
        px(16, 12, '#a5f3fc');
      }
    );
  }
  return buildShadedSprite(
    'col_pro_relic',
    24,
    24,
    (_n, isLightSide) => (isLightSide ? '#b45309' : '#451a03'),
    ({ px, rect, dither }) => {
      dither(5, 5, 14, 14, '#fde047');
      rect(10, 4, 4, 15, '#d97706');
      rect(5, 8, 14, 5, '#f59e0b');
      rect(7, 13, 10, 4, '#fbbf24');
      rect(7, 17, 3, 3, '#b45309');
      rect(14, 17, 3, 3, '#b45309');
      rect(10, 8, 4, 5, '#38bdf8');
      px(11, 9, '#ffffff');
      px(6, 9, '#fef08a');
      px(17, 12, '#fef08a');
    }
  );
}

// ============================================================================
// MAGIC EFFECT SPRITE SHEETS
// Light Bolt: 4 travel + 3 impact
// Aether Shield: 3 appear + 4 pulse + 3 break
// Shadow Step Trail: 5 frames
// Crystal Burst: 4 charge + 6 explode
// Aether Beam: 3 start + 4 loop + 3 end
// ============================================================================

export function getLightBoltSprite(
  state: 'travel' | 'impact',
  frame: number
): HTMLCanvasElement {
  if (state === 'travel') {
    const f = ((frame % 4) + 4) % 4;
    const key = `magic_bolt_v2_travel_${f}`;
    const existing = cache.get(key);
    if (existing) return existing;

    const canvas = document.createElement('canvas');
    canvas.width = 32;
    canvas.height = 20;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Swept velocity dithered wake & shimmering azure sheath
      ctx.fillStyle = '#0284c7';
      for (let x = 1; x < 28; x++) {
        for (let y = 2; y < 18; y++) {
          const d = Math.hypot((x - 19) * 0.55, y - 10);
          if (d < 7.8 && (x + y + f) % 2 === 0) ctx.fillRect(x, y, 1, 1);
        }
      }
      // Feathered energy fins & tapered spear tip
      const flare = f % 2 === 0 ? 1 : 0;
      ctx.fillStyle = '#0ea5e9';
      ctx.fillRect(4 + (f % 2), 7, 22, 6);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(8, 5 - flare, 18, 10 + flare * 2);
      ctx.fillRect(26, 7, 3, 6);
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(10, 7, 17, 6);
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(14, 8, 13, 4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(18, 9, 9, 2);
      // High-velocity light streaks & sparks peeling off tail
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(1 + f, 5, 4, 1);
      ctx.fillRect(2 + ((f + 1) % 3), 14, 4, 1);
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(0, 9 + (f % 2), 6, 2);
    }
    cache.set(key, canvas);
    return canvas;
  }

  // 3-frame punchy star-nova impact flare
  const f = ((frame % 3) + 3) % 3;
  const key = `magic_bolt_v2_impact_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 36;
  canvas.height = 36;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 18;
    const cy = 18;
    const rad = [8, 13, 16][f];
    for (let y = 0; y < 36; y++) {
      for (let x = 0; x < 36; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (f === 0 && d <= 5) {
          ctx.fillStyle = d <= 2.5 ? '#ffffff' : '#fef08a';
          ctx.fillRect(x, y, 1, 1);
        } else if (d <= rad && d >= rad - 4) {
          if ((x + y + f) % 2 === 0 || f === 1) {
            ctx.fillStyle = d >= rad - 2 ? '#fde047' : '#38bdf8';
            ctx.fillRect(x, y, 1, 1);
          }
        } else if (
          f < 2 &&
          (Math.abs(x - cx) <= 1 || Math.abs(y - cy) <= 1 || Math.abs(Math.abs(x - cx) - Math.abs(y - cy)) <= 0.8) &&
          d <= rad + 2
        ) {
          ctx.fillStyle = f === 0 ? '#ffffff' : '#bae6fd';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
  }
  cache.set(key, canvas);
  return canvas;
}

export function getMagicBoltSprite(fromPlayer: boolean, frame = 0): HTMLCanvasElement {
  if (fromPlayer) {
    return getLightBoltSprite('travel', frame);
  }
  const f = ((frame % 4) + 4) % 4;
  const key = `magic_demon_orb_v2_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 28;
  canvas.height = 18;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#9333ea';
    for (let x = 4; x < 24; x++) {
      for (let y = 1; y < 17; y++) {
        const dist = Math.hypot(x - 14, y - 9);
        if (dist < 7.5 && dist > 4.2 && (x + y + f) % 2 === 0) ctx.fillRect(x, y, 1, 1);
      }
    }
    ctx.fillStyle = '#be123c';
    ctx.fillRect(9, 4, 10, 10);
    ctx.fillStyle = '#f43f5e';
    ctx.fillRect(10, 5, 8, 8);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(12, 7, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(13, 8, 2, 2);
    const ang = (Math.PI * 2 * f) / 4;
    ctx.fillStyle = '#fde047';
    ctx.fillRect(Math.round(14 + Math.cos(ang) * 6), Math.round(9 + Math.sin(ang) * 6), 2, 2);
  }
  cache.set(key, canvas);
  return canvas;
}

export function getAetherShieldSprite(
  state: 'appear' | 'pulse' | 'break',
  frame: number
): HTMLCanvasElement {
  const maxF = state === 'pulse' ? 4 : 3;
  const f = ((frame % maxF) + maxF) % maxF;
  const key = `magic_shield_v2_${state}_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 52;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = 26;
    const cy = 26;
    if (state === 'appear') {
      const r = [9, 17, 23][f];
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (Math.abs(d - r) <= 1.6) {
            ctx.fillStyle = f === 0 ? '#ffffff' : '#fef08a';
            ctx.fillRect(x, y, 1, 1);
          } else if (d < r && (x + y) % 2 === 0) {
            ctx.fillStyle = 'rgba(56, 189, 248, 0.4)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI / 2) * i;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(cx + Math.cos(ang) * r) - 1, Math.round(cy + Math.sin(ang) * r) - 1, 3, 3);
      }
    } else if (state === 'pulse') {
      const rShift = f === 1 ? 0.6 : f === 3 ? -0.4 : 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const d = Math.hypot(x - cx, y - cy);
          if (d >= 21.5 + rShift && d <= 24 + rShift) {
            ctx.fillStyle = (x + y + f) % 3 === 0 ? '#ffffff' : (x + y) % 2 === 0 ? '#fef08a' : '#fbbf24';
            ctx.fillRect(x, y, 1, 1);
          } else if (d >= 18 && d < 21.5 + rShift && (x + y + f) % 2 === 0) {
            ctx.fillStyle = '#38bdf8';
            ctx.fillRect(x, y, 1, 1);
          } else if (d >= 14.5 && d < 18 && (x + y) % 3 === 0) {
            ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
            ctx.fillRect(x, y, 1, 1);
          }
        }
      }
      for (let i = 0; i < 4; i++) {
        const ang = (Math.PI / 2) * i + (f * Math.PI) / 8;
        const rx = Math.round(cx + Math.cos(ang) * 22.5);
        const ry = Math.round(cy + Math.sin(ang) * 22.5);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(rx - 2, ry - 2, 4, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(rx - 1, ry - 1, 2, 2);
      }
    } else {
      const r = [22, 24, 25][f];
      for (let i = 0; i < 16; i++) {
        const ang = (Math.PI * 2 * i) / 16 + f * 0.14;
        const sx = Math.round(cx + Math.cos(ang) * (r + f * 2));
        const sy = Math.round(cy + Math.sin(ang) * (r + f * 2));
        ctx.fillStyle = i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#38bdf8';
        ctx.fillRect(sx - 1, sy - 1, Math.max(1, 3 - f), Math.max(1, 3 - f));
      }
    }
  }
  cache.set(key, canvas);
  return canvas;
}

export function getShieldAuraSprite(frame = 0): HTMLCanvasElement {
  return getAetherShieldSprite('pulse', frame);
}

export function getShadowStepTrailSprite(
  frame: number,
  facing: 1 | -1
): HTMLCanvasElement {
  const f = ((frame % 5) + 5) % 5;
  const key = `magic_shadow_step_v2_${f}:${facing === -1 ? 'L' : 'R'}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const base = getHeroSprite('dash', 0, facing);
  const canvas = document.createElement('canvas');
  canvas.width = 44;
  canvas.height = 40;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.globalAlpha = Math.max(0.22, 0.94 - f * 0.16);
    ctx.drawImage(base, 2, 0);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = f === 0 ? '#e0f2fe' : f === 1 ? '#c084fc' : f <= 3 ? '#38bdf8' : '#7e22ce';
    ctx.fillRect(0, 0, 44, 40);

    ctx.globalCompositeOperation = 'source-over';
    for (let i = 0; i < 7 - f; i++) {
      const sy = 8 + i * 4;
      const len = 8 - f;
      const sx = facing === 1 ? 1 + f * 2 : 34 - f * 2;
      ctx.fillStyle = i % 2 === 0 ? '#f0abfc' : '#7dd3fc';
      ctx.fillRect(sx, sy, len, 1);
      if (i % 2 === 0 && f < 3) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(facing === 1 ? sx + len - 2 : sx, sy, 2, 1);
      }
    }
  }
  cache.set(key, canvas);
  return canvas;
}

export function getCrystalBurstSprite(
  state: 'charge' | 'explode' | 'fade',
  frame: number
): HTMLCanvasElement {
  const maxF = state === 'charge' ? 4 : state === 'explode' ? 6 : 4;
  const f = ((frame % maxF) + maxF) % maxF;
  const key = `magic_crystal_burst_v3_${state}_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const size = 88;
  const grid: (string | null)[][] = Array.from({ length: size }, () => Array(size).fill(null));
  const cx = 44;
  const cy = 44;

  const setPx = (x: number, y: number, col: string) => {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix >= 2 && ix < size - 2 && iy >= 2 && iy < size - 2) {
      grid[iy][ix] = col;
    }
  };

  if (state === 'charge') {
    const coreR = 3 + f * 1.9;
    const shardDist = 28 - f * 5.8;
    for (let y = 16; y < size - 16; y++) {
      for (let x = 16; x < size - 16; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= coreR) {
          setPx(x, y, d <= coreR * 0.55 ? '#ffffff' : '#fef08a');
        } else if (d >= coreR + 3 && d <= coreR + 5.5 && (x + y + f) % 2 === 0) {
          setPx(x, y, '#38bdf8');
        }
      }
    }
    // 4 converging rune beams from diagonal outer corners toward center!
    for (const sxSign of [-1, 1]) {
      for (const sySign of [-1, 1]) {
        for (let t = 0; t < 10; t++) {
          const dist = shardDist + t;
          const bx = cx + sxSign * dist * 0.85;
          const by = cy + sySign * dist * 0.65;
          setPx(bx, by, t < 3 ? '#ffffff' : t < 7 ? '#67e8f9' : '#fbbf24');
          setPx(bx - sxSign, by, '#0ea5e9');
        }
      }
    }
  } else if (state === 'explode') {
    const outerR = 11 + f * 4.5; // max 33.5 inside 44 half-size -> NEVER clips!
    const innerR = Math.max(0, outerR - 8);
    // Crisp white-gold flash core
    if (f <= 2) {
      const coreR = 11 - f * 2.5;
      for (let dy = -12; dy <= 12; dy++) {
        for (let dx = -12; dx <= 12; dx++) {
          const d = Math.hypot(dx, dy);
          if (d <= coreR) {
            setPx(cx + dx, cy + dy, d <= coreR * 0.5 ? '#ffffff' : '#fef08a');
          }
        }
      }
    }
    // High-contrast expanding rune shockwave ring
    for (let y = 4; y < size - 4; y++) {
      for (let x = 4; x < size - 4; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d <= outerR && d >= outerR - 3.6) {
          setPx(x, y, d >= outerR - 1.4 ? '#fde047' : d >= outerR - 2.5 ? '#ffffff' : '#38bdf8');
        } else if (innerR > 4 && d <= innerR && d >= innerR - 2.2) {
          setPx(x, y, '#67e8f9');
        }
      }
    }
    // 8 radial piercing starburst spears
    const spearLen = Math.min(37, 13 + f * 4.8);
    for (let i = 0; i < 8; i++) {
      const ang = (Math.PI * 2 * i) / 8 + f * 0.04;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      for (let d = 5; d <= spearLen; d++) {
        const col = d > spearLen - 5 ? '#ffffff' : i % 2 === 0 ? '#fde047' : '#38bdf8';
        setPx(cx + cos * d, cy + sin * d, col);
        if (d < spearLen - 4) {
          setPx(cx + cos * d - sin, cy + sin * d + cos, i % 2 === 0 ? '#fbbf24' : '#0ea5e9');
        }
      }
    }
  } else {
    // Full 4-frame graceful dissipation fade: outer broken rune ring + corner diamonds!
    const ringR = 26 + f * 3.4;
    const armLen = Math.max(8, 28 - f * 5);
    // Cardinal fading rays
    for (let d = -armLen; d <= armLen; d++) {
      if ((Math.abs(d) + f) % 2 === 1 && f >= 2) continue;
      const col = Math.abs(d) < 8 ? '#ffffff' : Math.abs(d) < 16 ? '#fef08a' : '#38bdf8';
      setPx(cx + d, cy, col);
      setPx(cx, cy + d, col);
    }
    // Expanding dotted arcane halo ring
    for (let y = 3; y < size - 3; y++) {
      for (let x = 3; x < size - 3; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= ringR - 1.8 && d <= ringR + 1.2 && (x + y + f) % (f >= 2 ? 3 : 2) === 0) {
          setPx(x, y, (x + y) % 2 === 0 ? '#67e8f9' : '#fef08a');
        }
      }
    }
    // 12 outward sparkling shards tapering gracefully
    for (let i = 0; i < 12; i++) {
      const ang = (Math.PI * 2 * i) / 12 + f * 0.1;
      const dist = 22 + f * 4.5;
      const sx = cx + Math.cos(ang) * dist;
      const sy = cy + Math.sin(ang) * dist;
      setPx(sx, sy, i % 2 === 0 ? '#ffffff' : '#7dd3fc');
      if (f < 2) {
        setPx(sx + 1, sy, '#fde047');
        setPx(sx, sy + 1, '#38bdf8');
      }
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#082f49';
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        if (grid[y][x] !== null) continue;
        if (grid[y][x + 1] || grid[y][x - 1] || grid[y + 1][x] || grid[y - 1][x]) {
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = grid[y][x];
        if (!col) continue;
        ctx.fillStyle = col;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  cache.set(key, canvas);
  return canvas;
}

export function getAetherBeamSprite(
  state: 'start' | 'loop' | 'end',
  frame: number
): HTMLCanvasElement {
  const maxF = state === 'loop' ? 4 : 3;
  const f = ((frame % maxF) + maxF) % maxF;
  const key = `magic_aether_beam_v3_${state}_${f}`;
  const existing = cache.get(key);
  if (existing) return existing;

  const w = 80;
  const h = 32;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cy = 16;
    const halfThick =
      state === 'start'
        ? [3, 6, 10][f]
        : state === 'loop'
        ? [10, 9, 10, 8][f]
        : [8, 4, 1][f];

    // Dark outline top & bottom border matching image_84dd7267.png style
    ctx.fillStyle = '#082f49';
    ctx.fillRect(0, cy - halfThick - 1, w - 3, halfThick * 2 + 2);

    // Tapered spear point at tip (right end)
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, cy - halfThick, w - 4, halfThick * 2);
    for (let dx = 0; dx < 5; dx++) {
      const tHalf = Math.max(1, Math.round(halfThick * (1 - dx / 5)));
      ctx.fillRect(w - 5 + dx, cy - tHalf, 1, tHalf * 2);
    }

    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, cy - Math.max(1, halfThick - 1), w - 5, Math.max(2, (halfThick - 1) * 2));
    if (halfThick >= 3) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(0, cy - Math.floor(halfThick * 0.65), w - 6, Math.max(2, Math.floor(halfThick * 1.3)));
      ctx.fillStyle = '#fef08a';
      ctx.fillRect(0, cy - Math.max(1, Math.floor(halfThick * 0.4)), w - 7, Math.max(2, Math.floor(halfThick * 0.8)));
      for (let x = 0; x < w - 8; x++) {
        const waveY = Math.round(cy + Math.sin(x * 0.28 - f * 1.8) * (halfThick * 0.55));
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(x, waveY, 2, 1);
      }
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, cy - 1, w - 4, 2);

    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 8; i++) {
      const sx = (i * 10 + f * 11) % (w - 6);
      const sy = i % 2 === 0 ? cy - halfThick - 2 : cy + halfThick + 1;
      if (sy >= 1 && sy < h - 2) {
        ctx.fillStyle = '#082f49';
        ctx.fillRect(sx - 1, sy - 1, 4, 3);
        ctx.fillStyle = '#fde047';
        ctx.fillRect(sx, sy, 2, 1);
      }
    }
  }
  cache.set(key, canvas);
  return canvas;
}

// ============================================================================
// ENVIRONMENT THEME PALETTES (Limited Curated Hue-Shifted Ramps)
// ============================================================================
export interface ThemePalette {
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  horizonGlow: string;
  celestialColor: string;
  farLayer: string;
  midLayer: string;
  nearLayer: string;
  tileTopLight: string;
  tileTopBase: string;
  tileTopDark: string;
  tileBodyLight: string;
  tileBody: string;
  tileBodyDark: string;
  tileTrim: string;
  platformTop: string;
  platformBody: string;
  platformShadow: string;
  spikeLight: string;
  spikeMid: string;
  spikeDark: string;
  ambientParticle: string;
}

export const THEME_PALETTES: Record<WorldTheme, ThemePalette> = {
  forest: {
    // World 1: Emerald Mystic Forest Ruins — deep pine-emerald dusk, mossy limestone coping & forest-slate stone
    skyTop: '#061a1c',
    skyMid: '#0f3d3e',
    skyBottom: '#348e74',
    horizonGlow: 'rgba(110, 231, 183, 0.34)',
    celestialColor: '#d1fae5',
    farLayer: '#113336',
    midLayer: '#0d2629',
    nearLayer: '#08171a',
    tileTopLight: '#bef264',
    tileTopBase: '#4d7c0f',
    tileTopDark: '#1a4314',
    tileBodyLight: '#28423f',
    tileBody: '#132424',
    tileBodyDark: '#071112',
    tileTrim: '#6ee7b7',
    platformTop: '#a3e635',
    platformBody: '#1e3a32',
    platformShadow: '#0a1715',
    spikeLight: '#ecfccb',
    spikeMid: '#84cc16',
    spikeDark: '#365314',
    ambientParticle: '#a7f3d0',
  },
  ruins: {
    // World 2: Sunstone Desert Ziggurats — fiery amber-violet dusk, golden sandstone slabs & bronze ashlar
    skyTop: '#29102e',
    skyMid: '#8f3926',
    skyBottom: '#f2a65a',
    horizonGlow: 'rgba(251, 191, 36, 0.4)',
    celestialColor: '#fef08a',
    farLayer: '#5c2b29',
    midLayer: '#3d1c24',
    nearLayer: '#241118',
    tileTopLight: '#fef08a',
    tileTopBase: '#d97706',
    tileTopDark: '#78350f',
    tileBodyLight: '#5c3c2e',
    tileBody: '#2b1b18',
    tileBodyDark: '#140b0a',
    tileTrim: '#fbbf24',
    platformTop: '#fde047',
    platformBody: '#523426',
    platformShadow: '#1f100b',
    spikeLight: '#fef9c3',
    spikeMid: '#f59e0b',
    spikeDark: '#78350f',
    ambientParticle: '#fde047',
  },
  caves: {
    // World 3: Subterranean Crystal Abyss — deep sapphire-amethyst vault, crystal slate & glowing amethyst veins
    skyTop: '#07081a',
    skyMid: '#181a42',
    skyBottom: '#3c1f61',
    horizonGlow: 'rgba(56, 189, 248, 0.28)',
    celestialColor: '#7dd3fc',
    farLayer: '#191d42',
    midLayer: '#111633',
    nearLayer: '#090d21',
    tileTopLight: '#bae6fd',
    tileTopBase: '#38bdf8',
    tileTopDark: '#0369a1',
    tileBodyLight: '#2c3259',
    tileBody: '#13172e',
    tileBodyDark: '#070917',
    tileTrim: '#c084fc',
    platformTop: '#7dd3fc',
    platformBody: '#23294d',
    platformShadow: '#0b0e1f',
    spikeLight: '#e0f2fe',
    spikeMid: '#38bdf8',
    spikeDark: '#1e3a8a',
    ambientParticle: '#c084fc',
  },
  stronghold: {
    // World 4: Crimson Bloodstone Citadel — apocalyptic crimson-obsidian sky, blood-forged iron & charred basalt
    skyTop: '#170612',
    skyMid: '#590d22',
    skyBottom: '#a4133c',
    horizonGlow: 'rgba(244, 63, 94, 0.36)',
    celestialColor: '#fda4af',
    farLayer: '#3b0c22',
    midLayer: '#260818',
    nearLayer: '#14040e',
    tileTopLight: '#fda4af',
    tileTopBase: '#be123c',
    tileTopDark: '#4c0519',
    tileBodyLight: '#3f2232',
    tileBody: '#1a0f18',
    tileBodyDark: '#0a0408',
    tileTrim: '#f43f5e',
    platformTop: '#fb7185',
    platformBody: '#3d1522',
    platformShadow: '#17050c',
    spikeLight: '#ffe4e6',
    spikeMid: '#e11d48',
    spikeDark: '#881337',
    ambientParticle: '#fb923c',
  },
  yggdrasil: {
    // World 5: Twilight Ent Citadel — deep twilight lavender-slate, verdant canopy moss & amethyst crystal glow (Image 3)
    skyTop: '#161b33',
    skyMid: '#373b66',
    skyBottom: '#7c5f8c',
    horizonGlow: 'rgba(168, 85, 247, 0.34)',
    celestialColor: '#f5d0fe',
    farLayer: '#23284a',
    midLayer: '#162c2b',
    nearLayer: '#0d1a1e',
    tileTopLight: '#6ee7b7',
    tileTopBase: '#16a34a',
    tileTopDark: '#14532d',
    tileBodyLight: '#283652',
    tileBody: '#131b2e',
    tileBodyDark: '#080d1a',
    tileTrim: '#4ade80',
    platformTop: '#86efac',
    platformBody: '#1e3a2f',
    platformShadow: '#0b1713',
    spikeLight: '#f5d0fe',
    spikeMid: '#a855f7',
    spikeDark: '#581c87',
    ambientParticle: '#a7f3d0',
  },
  alchemy_lab: {
    // World 6: Obsidian Alchemy Lab — dark sapphire indigo vault, hexagonal glass windows & neon magenta-violet crystals (Image 2)
    skyTop: '#07091f',
    skyMid: '#151947',
    skyBottom: '#312e81',
    horizonGlow: 'rgba(217, 70, 239, 0.36)',
    celestialColor: '#e879f9',
    farLayer: '#171c4a',
    midLayer: '#101436',
    nearLayer: '#090b21',
    tileTopLight: '#a5b4fc',
    tileTopBase: '#4f46e5',
    tileTopDark: '#1e1b4b',
    tileBodyLight: '#2c3159',
    tileBody: '#161933',
    tileBodyDark: '#090b1a',
    tileTrim: '#e879f9',
    platformTop: '#c084fc',
    platformBody: '#24274f',
    platformShadow: '#0b0c1f',
    spikeLight: '#fae8ff',
    spikeMid: '#d946ef',
    spikeDark: '#701a75',
    ambientParticle: '#f0abfc',
  },
  clocktower: {
    // World 7: Astral Clocktower — midnight cobalt sky, brass gearwork coping & bronze-slate masonry
    skyTop: '#090d1e',
    skyMid: '#1e2749',
    skyBottom: '#57452a',
    horizonGlow: 'rgba(251, 191, 36, 0.36)',
    celestialColor: '#fde047',
    farLayer: '#1c223d',
    midLayer: '#161a30',
    nearLayer: '#0c0f1d',
    tileTopLight: '#fef08a',
    tileTopBase: '#d97706',
    tileTopDark: '#78350f',
    tileBodyLight: '#333b5c',
    tileBody: '#1a1f36',
    tileBodyDark: '#0b0e1a',
    tileTrim: '#fbbf24',
    platformTop: '#fde047',
    platformBody: '#3d2c1e',
    platformShadow: '#17100a',
    spikeLight: '#fef9c3',
    spikeMid: '#f59e0b',
    spikeDark: '#78350f',
    ambientParticle: '#fde047',
  },
  necropolis: {
    // World 8: Toxic Necropolis — venomous bog mist, glowing toxic moss slabs & sewer obsidian
    skyTop: '#04120c',
    skyMid: '#0c2e1e',
    skyBottom: '#1c5434',
    horizonGlow: 'rgba(74, 222, 128, 0.36)',
    celestialColor: '#bef264',
    farLayer: '#0e291c',
    midLayer: '#091d14',
    nearLayer: '#05120c',
    tileTopLight: '#d9f99d',
    tileTopBase: '#4ade80',
    tileTopDark: '#166534',
    tileBodyLight: '#22382f',
    tileBody: '#101d18',
    tileBodyDark: '#060d0a',
    tileTrim: '#22c55e',
    platformTop: '#86efac',
    platformBody: '#163024',
    platformShadow: '#07140e',
    spikeLight: '#ecfccb',
    spikeMid: '#84cc16',
    spikeDark: '#365314',
    ambientParticle: '#86efac',
  },
  armada: {
    // World 9: Crimson Dread Armada — tempestuous storm-indigo ocean dusk, wet timber coping & barnacled iron
    skyTop: '#080e1c',
    skyMid: '#182b47',
    skyBottom: '#6b2238',
    horizonGlow: 'rgba(244, 63, 94, 0.34)',
    celestialColor: '#bae6fd',
    farLayer: '#14233b',
    midLayer: '#0e192b',
    nearLayer: '#070d17',
    tileTopLight: '#fed7aa',
    tileTopBase: '#c2410c',
    tileTopDark: '#7c2d12',
    tileBodyLight: '#333b4a',
    tileBody: '#181e29',
    tileBodyDark: '#0a0d14',
    tileTrim: '#38bdf8',
    platformTop: '#fb923c',
    platformBody: '#431407',
    platformShadow: '#1a0702',
    spikeLight: '#e0f2fe',
    spikeMid: '#38bdf8',
    spikeDark: '#0369a1',
    ambientParticle: '#7dd3fc',
  },
  sanctum: {
    // World 10: Golden Sandstone Sanctum — burning royal sunset amber, polished sandstone gold & obsidian pillars
    skyTop: '#1c0b1e',
    skyMid: '#692422',
    skyBottom: '#e08b36',
    horizonGlow: 'rgba(253, 224, 71, 0.42)',
    celestialColor: '#fef08a',
    farLayer: '#4a1c21',
    midLayer: '#331218',
    nearLayer: '#1c090e',
    tileTopLight: '#fef9c3',
    tileTopBase: '#eab308',
    tileTopDark: '#854d0e',
    tileBodyLight: '#593b28',
    tileBody: '#2b1a12',
    tileBodyDark: '#120a07',
    tileTrim: '#2dd4bf',
    platformTop: '#fde047',
    platformBody: '#52341c',
    platformShadow: '#1f1208',
    spikeLight: '#ccfbf1',
    spikeMid: '#14b8a6',
    spikeDark: '#115e59',
    ambientParticle: '#fef08a',
  },
  secret: {
    // Secret World 11: Celestial Starlight Sanctum — astral night blue, gleaming marble & radiant starlight gold
    skyTop: '#03081f',
    skyMid: '#132a63',
    skyBottom: '#2b6cb0',
    horizonGlow: 'rgba(125, 211, 252, 0.35)',
    celestialColor: '#fef08a',
    farLayer: '#132859',
    midLayer: '#0e1e45',
    nearLayer: '#08122e',
    tileTopLight: '#ffffff',
    tileTopBase: '#fde047',
    tileTopDark: '#ca8a04',
    tileBodyLight: '#3b5998',
    tileBody: '#172554',
    tileBodyDark: '#0a112b',
    tileTrim: '#7dd3fc',
    platformTop: '#fef08a',
    platformBody: '#1e3a8a',
    platformShadow: '#091230',
    spikeLight: '#e0f2fe',
    spikeMid: '#38bdf8',
    spikeDark: '#1e40af',
    ambientParticle: '#fef08a',
  },
  // ---------------- PHASE 2: THE HELL WORLDS (11 DISTINCT BIOMES, ZERO WHITE) ----------------
  hell_brimstone: {
    skyTop: '#140502',
    skyMid: '#4f1204',
    skyBottom: '#b43209',
    horizonGlow: 'rgba(249, 115, 22, 0.44)',
    celestialColor: '#fb923c',
    farLayer: '#380d04',
    midLayer: '#240803',
    nearLayer: '#120402',
    tileTopLight: '#fdba74',
    tileTopBase: '#ea580c',
    tileTopDark: '#7c2d12',
    tileBodyLight: '#4a1b0e',
    tileBody: '#240b06',
    tileBodyDark: '#0f0402',
    tileTrim: '#f97316',
    platformTop: '#fb923c',
    platformBody: '#3d150b',
    platformShadow: '#170603',
    spikeLight: '#fde047',
    spikeMid: '#f97316',
    spikeDark: '#9a3412',
    ambientParticle: '#fb923c',
  },
  hell_ash: {
    skyTop: '#0b0c10',
    skyMid: '#242730',
    skyBottom: '#4f3a3e',
    horizonGlow: 'rgba(249, 115, 22, 0.28)',
    celestialColor: '#fb923c',
    farLayer: '#1d1f26',
    midLayer: '#15161c',
    nearLayer: '#0a0b0e',
    tileTopLight: '#9ca3af',
    tileTopBase: '#4b5563',
    tileTopDark: '#1f2937',
    tileBodyLight: '#374151',
    tileBody: '#18181b',
    tileBodyDark: '#09090b',
    tileTrim: '#f97316',
    platformTop: '#a1a1aa',
    platformBody: '#27272a',
    platformShadow: '#09090b',
    spikeLight: '#fb923c',
    spikeMid: '#9f1239',
    spikeDark: '#450a0a',
    ambientParticle: '#fb923c',
  },
  hell_crimson: {
    skyTop: '#1a0207',
    skyMid: '#63041c',
    skyBottom: '#c81432',
    horizonGlow: 'rgba(225, 29, 72, 0.45)',
    celestialColor: '#f43f5e',
    farLayer: '#420415',
    midLayer: '#29020d',
    nearLayer: '#140106',
    tileTopLight: '#fb7185',
    tileTopBase: '#e11d48',
    tileTopDark: '#881337',
    tileBodyLight: '#520c20',
    tileBody: '#26040e',
    tileBodyDark: '#0f0105',
    tileTrim: '#f43f5e',
    platformTop: '#f43f5e',
    platformBody: '#3d0916',
    platformShadow: '#170308',
    spikeLight: '#fb7185',
    spikeMid: '#e11d48',
    spikeDark: '#6b0f26',
    ambientParticle: '#fb7185',
  },
  hell_void: {
    skyTop: '#060214',
    skyMid: '#1e0842',
    skyBottom: '#4c107a',
    horizonGlow: 'rgba(168, 85, 247, 0.42)',
    celestialColor: '#c084fc',
    farLayer: '#1b0738',
    midLayer: '#110424',
    nearLayer: '#080114',
    tileTopLight: '#d8b4fe',
    tileTopBase: '#9333ea',
    tileTopDark: '#4c1d95',
    tileBodyLight: '#2e1065',
    tileBody: '#150630',
    tileBodyDark: '#070212',
    tileTrim: '#c084fc',
    platformTop: '#c084fc',
    platformBody: '#240c40',
    platformShadow: '#0d041a',
    spikeLight: '#e879f9',
    spikeMid: '#9333ea',
    spikeDark: '#4c1d95',
    ambientParticle: '#c084fc',
  },
  hell_magma: {
    skyTop: '#240801',
    skyMid: '#782205',
    skyBottom: '#ea580c',
    horizonGlow: 'rgba(251, 191, 36, 0.48)',
    celestialColor: '#fde047',
    farLayer: '#521504',
    midLayer: '#330c02',
    nearLayer: '#1a0501',
    tileTopLight: '#fde047',
    tileTopBase: '#f59e0b',
    tileTopDark: '#b45309',
    tileBodyLight: '#541e09',
    tileBody: '#290c04',
    tileBodyDark: '#120401',
    tileTrim: '#fbbf24',
    platformTop: '#fde047',
    platformBody: '#451407',
    platformShadow: '#1a0602',
    spikeLight: '#fde047',
    spikeMid: '#f97316',
    spikeDark: '#9a3412',
    ambientParticle: '#fde047',
  },
  hell_chains: {
    skyTop: '#080c12',
    skyMid: '#1e293b',
    skyBottom: '#6b211a',
    horizonGlow: 'rgba(249, 115, 22, 0.36)',
    celestialColor: '#94a3b8',
    farLayer: '#18202c',
    midLayer: '#10151d',
    nearLayer: '#070a0f',
    tileTopLight: '#94a3b8',
    tileTopBase: '#475569',
    tileTopDark: '#1e293b',
    tileBodyLight: '#334155',
    tileBody: '#1e2430',
    tileBodyDark: '#0b0e14',
    tileTrim: '#f97316',
    platformTop: '#64748b',
    platformBody: '#1e293b',
    platformShadow: '#090d14',
    spikeLight: '#fdba74',
    spikeMid: '#dc2626',
    spikeDark: '#7f1d1d',
    ambientParticle: '#fb923c',
  },
  hell_forge: {
    skyTop: '#170a02',
    skyMid: '#4a1d06',
    skyBottom: '#b45309',
    horizonGlow: 'rgba(251, 191, 36, 0.42)',
    celestialColor: '#fbbf24',
    farLayer: '#331607',
    midLayer: '#210e04',
    nearLayer: '#120702',
    tileTopLight: '#fde047',
    tileTopBase: '#d97706',
    tileTopDark: '#78350f',
    tileBodyLight: '#452a19',
    tileBody: '#24140b',
    tileBodyDark: '#0f0703',
    tileTrim: '#fbbf24',
    platformTop: '#f59e0b',
    platformBody: '#38221a',
    platformShadow: '#140b08',
    spikeLight: '#fde047',
    spikeMid: '#ea580c',
    spikeDark: '#7c2d12',
    ambientParticle: '#fbbf24',
  },
  hell_nightmare: {
    skyTop: '#0d0112',
    skyMid: '#3b0747',
    skyBottom: '#9d174d',
    horizonGlow: 'rgba(217, 70, 239, 0.42)',
    celestialColor: '#e879f9',
    farLayer: '#2b0536',
    midLayer: '#1a0321',
    nearLayer: '#0d0112',
    tileTopLight: '#f0abfc',
    tileTopBase: '#c026d3',
    tileTopDark: '#701a75',
    tileBodyLight: '#3f124d',
    tileBody: '#1e0726',
    tileBodyDark: '#0b0210',
    tileTrim: '#e879f9',
    platformTop: '#d946ef',
    platformBody: '#2e0b38',
    platformShadow: '#110414',
    spikeLight: '#fb7185',
    spikeMid: '#e11d48',
    spikeDark: '#701a75',
    ambientParticle: '#e879f9',
  },
  hell_obsidian: {
    skyTop: '#02090d',
    skyMid: '#0b2229',
    skyBottom: '#3d0c1e',
    horizonGlow: 'rgba(20, 184, 166, 0.34)',
    celestialColor: '#2dd4bf',
    farLayer: '#0a1c21',
    midLayer: '#061217',
    nearLayer: '#03080b',
    tileTopLight: '#5eead4',
    tileTopBase: '#0f766e',
    tileTopDark: '#134e4a',
    tileBodyLight: '#1e293b',
    tileBody: '#0c131a',
    tileBodyDark: '#04070a',
    tileTrim: '#f43f5e',
    platformTop: '#2dd4bf',
    platformBody: '#0f1e24',
    platformShadow: '#050b0e',
    spikeLight: '#fb7185',
    spikeMid: '#be123c',
    spikeDark: '#4c0519',
    ambientParticle: '#2dd4bf',
  },
  hell_inferno: {
    skyTop: '#240302',
    skyMid: '#8a0a06',
    skyBottom: '#f97316',
    horizonGlow: 'rgba(253, 224, 71, 0.5)',
    celestialColor: '#fde047',
    farLayer: '#5e0704',
    midLayer: '#3b0402',
    nearLayer: '#1f0201',
    tileTopLight: '#fde047',
    tileTopBase: '#ef4444',
    tileTopDark: '#991b1b',
    tileBodyLight: '#57120e',
    tileBody: '#290605',
    tileBodyDark: '#120202',
    tileTrim: '#fde047',
    platformTop: '#fb923c',
    platformBody: '#4a0906',
    platformShadow: '#1a0302',
    spikeLight: '#fde047',
    spikeMid: '#f97316',
    spikeDark: '#7f1d1d',
    ambientParticle: '#fde047',
  },
  hell_throne: {
    skyTop: '#0d010a',
    skyMid: '#450424',
    skyBottom: '#a80c31',
    horizonGlow: 'rgba(251, 191, 36, 0.45)',
    celestialColor: '#fde047',
    farLayer: '#2e0218',
    midLayer: '#1c010f',
    nearLayer: '#0d0107',
    tileTopLight: '#fde047',
    tileTopBase: '#be123c',
    tileTopDark: '#700926',
    tileBodyLight: '#3d0c24',
    tileBody: '#1c0411',
    tileBodyDark: '#0a0106',
    tileTrim: '#fbbf24',
    platformTop: '#fbbf24',
    platformBody: '#2e0819',
    platformShadow: '#120309',
    spikeLight: '#fde047',
    spikeMid: '#f43f5e',
    spikeDark: '#881337',
    ambientParticle: '#fde047',
  },
};

