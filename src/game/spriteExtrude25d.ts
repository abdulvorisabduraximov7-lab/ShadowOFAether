import type { BossKind, EnemyKind } from './types';
import { getBossSprite, getEnemySprite } from './sprites';

export interface ExtrudedSprite25D {
  canvas: HTMLCanvasElement;
  pad: number;
  scale: number;
  srcW: number;
  srcH: number;
}

const extrudeCache = new Map<string, ExtrudedSprite25D>();
const flashCache = new Map<string, HTMLCanvasElement>();
const smoothCache = new Map<string, HTMLCanvasElement>();

/**
 * Edge-Preserving EPX / Scale2x pass on RGBA ImageData.
 * Converts jagged 8-bit diagonal staircases into crisp, smooth curves while
 * keeping glowing eyes, fangs, runes, and thin weapon silhouettes sharp.
 */
function runEpxPass(
  srcData: Uint32Array,
  w: number,
  h: number
): { data: Uint32Array; w: number; h: number } {
  const dw = w * 2;
  const dh = h * 2;
  const dst = new Uint32Array(dw * dh);

  for (let y = 0; y < h; y++) {
    const yUp = y > 0 ? y - 1 : y;
    const yDn = y < h - 1 ? y + 1 : y;
    const rowOff = y * w;
    const upOff = yUp * w;
    const dnOff = yDn * w;
    const dstRow0 = y * 2 * dw;
    const dstRow1 = dstRow0 + dw;

    for (let x = 0; x < w; x++) {
      const p = srcData[rowOff + x];
      const a = srcData[upOff + x];
      const d = srcData[dnOff + x];
      const c = x > 0 ? srcData[rowOff + x - 1] : p;
      const b = x < w - 1 ? srcData[rowOff + x + 1] : p;

      let p1 = p;
      let p2 = p;
      let p3 = p;
      let p4 = p;

      if (c !== b && a !== d) {
        if (c === a) p1 = a;
        if (a === b) p2 = b;
        if (d === c) p3 = c;
        if (b === d) p4 = d;
      }

      const dx = x * 2;
      dst[dstRow0 + dx] = p1;
      dst[dstRow0 + dx + 1] = p2;
      dst[dstRow1 + dx] = p3;
      dst[dstRow1 + dx + 1] = p4;
    }
  }

  return { data: dst, w: dw, h: dh };
}

/**
 * Transforms a low-res bespoke 2D sprite (36x36 or 72x72) into a 4x HD
 * modern smooth-contour illustration with diagonal EPX smoothing, subtle
 * upper-left volumetric lighting, and anti-aliased edges (cached once!).
 */
export function getSmoothHdSprite(key: string, src: HTMLCanvasElement): HTMLCanvasElement {
  const hit = smoothCache.get(key);
  if (hit) return hit;

  const sw = src.width;
  const sh = src.height;
  const targetScale = 4;
  const out = document.createElement('canvas');
  out.width = sw * targetScale;
  out.height = sh * targetScale;

  const sctx = src.getContext('2d');
  const octx = out.getContext('2d');
  if (!sctx || !octx) {
    smoothCache.set(key, src);
    return src;
  }

  const rawImg = sctx.getImageData(0, 0, sw, sh);
  const src32 = new Uint32Array(rawImg.data.buffer);

  // Pass 1: 1x -> 2x EPX smooth diagonals
  const pass1 = runEpxPass(src32, sw, sh);

  // Pass 2: 2x -> 4x EPX smooth diagonals for enemies (<=48px),
  // or smooth 2x anti-aliased pass for 72x72 bosses for ultra-fast load
  let finalEpxCanvas: HTMLCanvasElement;
  if (sw <= 48) {
    const pass2 = runEpxPass(pass1.data, pass1.w, pass1.h);
    finalEpxCanvas = document.createElement('canvas');
    finalEpxCanvas.width = pass2.w;
    finalEpxCanvas.height = pass2.h;
    const fctx = finalEpxCanvas.getContext('2d');
    if (fctx) {
      const outImg = fctx.createImageData(pass2.w, pass2.h);
      new Uint32Array(outImg.data.buffer).set(pass2.data);
      fctx.putImageData(outImg, 0, 0);
    }
  } else {
    finalEpxCanvas = document.createElement('canvas');
    finalEpxCanvas.width = pass1.w;
    finalEpxCanvas.height = pass1.h;
    const fctx = finalEpxCanvas.getContext('2d');
    if (fctx) {
      const outImg = fctx.createImageData(pass1.w, pass1.h);
      new Uint32Array(outImg.data.buffer).set(pass1.data);
      fctx.putImageData(outImg, 0, 0);
    }
  }

  // Anti-aliased HD polish + gentle volumetric upper-left cel shading
  octx.imageSmoothingEnabled = true;
  octx.imageSmoothingQuality = 'high';
  octx.drawImage(finalEpxCanvas, 0, 0, out.width, out.height);

  // Subtle volumetric light-to-shadow gradient over sprite silhouette
  octx.save();
  octx.globalCompositeOperation = 'source-atop';
  const volGrad = octx.createLinearGradient(0, 0, out.width, out.height);
  volGrad.addColorStop(0, 'rgba(255, 255, 255, 0.14)');
  volGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  volGrad.addColorStop(1, 'rgba(4, 6, 18, 0.24)');
  octx.fillStyle = volGrad;
  octx.fillRect(0, 0, out.width, out.height);
  octx.restore();

  smoothCache.set(key, out);
  return out;
}

function makeTintedSilhouette(
  smoothSrc: HTMLCanvasElement,
  color: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = smoothSrc.width;
  c.height = smoothSrc.height;
  const g = c.getContext('2d');
  if (!g) return c;
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'medium';
  g.drawImage(smoothSrc, 0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

/**
 * Generates and caches a silky-smooth 4x HD 2.5D oblique-extruded volume version
 * of any bespoke sprite (bosses, demons), eliminating jagged 8-bit stair-steps
 * while adding multi-slice 2.5D depth, obsidian rear silhouette, and rim highlight.
 */
export function getExtrudedSprite25D(
  key: string,
  src: HTMLCanvasElement,
  facing: 1 | -1,
  slices: number,
  depthColor: string,
  rimColor: string
): ExtrudedSprite25D {
  const fullKey = `${key}_${facing}_${slices}_${depthColor}`;
  const hit = extrudeCache.get(fullKey);
  if (hit) return hit;

  const scale = 4;
  const pad = 20;
  const smoothSrc = getSmoothHdSprite(`${key}_${facing}`, src);
  const sw = smoothSrc.width;
  const sh = smoothSrc.height;

  const canvas = document.createElement('canvas');
  canvas.width = sw + pad * 2;
  canvas.height = sh + pad * 2;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    const outlineSil = makeTintedSilhouette(smoothSrc, '#070412');
    const depthSil = makeTintedSilhouette(smoothSrc, depthColor);
    const rimSil = makeTintedSilhouette(smoothSrc, rimColor);

    const stepX = -facing * 2.0;
    const stepY = -1.45;

    // 1. Deep smooth obsidian rear contour
    const backX = pad + stepX * slices;
    const backY = pad + stepY * slices;
    ctx.drawImage(outlineSil, backX - facing * 1.4, backY - 1.0);
    ctx.drawImage(outlineSil, backX, backY + 1.2);

    // 2. Smooth 2.5D stepped depth body slices (back to front)
    for (let k = slices; k >= 1; k--) {
      const ox = pad + stepX * k;
      const oy = pad + stepY * k;
      ctx.drawImage(k === slices ? outlineSil : depthSil, ox, oy);
    }

    // 3. Soft front-top specular rim bevel
    ctx.save();
    ctx.globalAlpha = 0.42;
    ctx.drawImage(rimSil, pad + facing * 1.3, pad - 1.1);
    ctx.restore();

    // 4. Crisp 4x HD EPX-smoothed front artwork
    ctx.drawImage(smoothSrc, pad, pad, sw, sh);
  }

  const entry: ExtrudedSprite25D = {
    canvas,
    pad,
    scale,
    srcW: src.width,
    srcH: src.height,
  };
  extrudeCache.set(fullKey, entry);
  return entry;
}

/**
 * Returns a cached HD smooth solid-tinted silhouette canvas matching exact sprite geometry
 * for 2.5D dash afterimages and damage impact flashes.
 */
export function getTintedSpriteSilhouette(
  key: string,
  src: HTMLCanvasElement,
  color: string,
  facing: 1 | -1 = 1
): HTMLCanvasElement {
  const fullKey = `${key}_${facing}_${color}`;
  const hit = flashCache.get(fullKey);
  if (hit) return hit;

  const smoothSrc = getSmoothHdSprite(`${key}_${facing}`, src);
  const sil = makeTintedSilhouette(smoothSrc, color);
  flashCache.set(fullKey, sil);
  return sil;
}

/**
 * Pre-warms level enemy and boss HD 2.5D caches during level load so
 * gameplay combat never suffers a frame-spike from first-time EPX upscaling.
 */
export function prewarmLevelSprites25D(
  enemyKinds: EnemyKind[],
  bossKind?: BossKind
): void {
  const uniqueEnemies = new Set(enemyKinds);
  for (const kind of uniqueEnemies) {
    for (const facing of [-1, 1] as const) {
      for (const st of ['idle', 'walk', 'fly', 'attack'] as const) {
        const spr = getEnemySprite(kind, 0, facing, st);
        getSmoothHdSprite(`enemy_${kind}_${st}_f0_${facing}`, spr);
      }
    }
  }
  if (bossKind) {
    for (const facing of [-1, 1] as const) {
      for (let f = 0; f < 4; f++) {
        const spr = getBossSprite(bossKind, f, facing, 1);
        getSmoothHdSprite(`boss_${bossKind}_p1_f${f}_${facing}`, spr);
      }
    }
  }
}
