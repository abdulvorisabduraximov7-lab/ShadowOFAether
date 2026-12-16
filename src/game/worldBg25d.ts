import type { ThemePalette } from './sprites';
import type { WorldTheme } from './types';
import { render3DCrystalParticle, render3DFlameCore } from './objects3d';
import { isArenaTheme, renderArenaBackground25D } from './arenaWorlds';

/**
 * True Volumetric 2.5D Parallax World Backgrounds for all 11 Shadow of Aether worlds.
 * Aligned to the oblique axonometric depth vector (+dx, -dy going up-right into depth,
 * lit from upper-left) matching `world3d.ts` foreground platforms so the background
 * terrain, monuments, spires, and horizon shelves seamlessly unify into 2.5D space.
 */

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

const rgbCache = new Map<string, [number, number, number]>();
const shadeCache = new Map<string, string>();
const mixCache = new Map<string, string>();

function parseHexRgb(hex: string): [number, number, number] {
  const cached = rgbCache.get(hex);
  if (cached) return cached;
  const clean = hex.replace('#', '');
  let res: [number, number, number];
  if (clean.length === 3) {
    res = [
      parseInt(clean[0] + clean[0], 16) || 128,
      parseInt(clean[1] + clean[1], 16) || 128,
      parseInt(clean[2] + clean[2], 16) || 128,
    ];
  } else {
    const num = parseInt(clean.slice(0, 6), 16);
    res = Number.isNaN(num) ? [120, 140, 180] : [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }
  rgbCache.set(hex, res);
  return res;
}

function shadeHex(hex: string, factor: number, alpha = 1): string {
  const key = `${hex}_${factor}_${alpha}`;
  const hit = shadeCache.get(key);
  if (hit) return hit;
  const [r, g, b] = parseHexRgb(hex);
  const nr = clamp(Math.round(r * factor), 0, 255);
  const ng = clamp(Math.round(g * factor), 0, 255);
  const nb = clamp(Math.round(b * factor), 0, 255);
  const out = alpha >= 0.999 ? `rgb(${nr},${ng},${nb})` : `rgba(${nr},${ng},${nb},${alpha})`;
  shadeCache.set(key, out);
  return out;
}

function mixHex(hexA: string, hexB: string, t: number, alpha = 1): string {
  const key = `${hexA}_${hexB}_${t}_${alpha}`;
  const hit = mixCache.get(key);
  if (hit) return hit;
  const [r1, g1, b1] = parseHexRgb(hexA);
  const [r2, g2, b2] = parseHexRgb(hexB);
  const k = clamp(t, 0, 1);
  const nr = Math.round(r1 + (r2 - r1) * k);
  const ng = Math.round(g1 + (g2 - g1) * k);
  const nb = Math.round(b1 + (b2 - b1) * k);
  const out = alpha >= 0.999 ? `rgb(${nr},${ng},${nb})` : `rgba(${nr},${ng},${nb},${alpha})`;
  mixCache.set(key, out);
  return out;
}

/**
 * Reusable 2.5D extruded rectangular prism (front face + oblique top deck + right side wall).
 * Depth extrusion vector: +dx right, -dy up (matching world3d.ts).
 */
function drawExtrudedBox25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  frontFill: string | CanvasGradient,
  topFill: string | CanvasGradient,
  sideFill: string | CanvasGradient,
  rimStroke?: string
): void {
  // Top deck
  ctx.fillStyle = topFill;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y - dy);
  ctx.lineTo(x + w + dx, y - dy);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  // Right oblique wall
  ctx.fillStyle = sideFill;
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + dx, y - dy);
  ctx.lineTo(x + w + dx, y + h - dy);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  // Front face
  ctx.fillStyle = frontFill;
  ctx.fillRect(x, y, w, h);

  if (rimStroke) {
    ctx.strokeStyle = rimStroke;
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dx, y - dy);
    ctx.moveTo(x, y);
    ctx.lineTo(x + w, y);
    ctx.lineTo(x + w, y + h);
    ctx.stroke();
  }
}

/**
 * Reusable 2.5D stepped pyramid / ziggurat / obelisk peak with two lit/shadowed faces.
 */
function drawExtrudedPyramid25D(
  ctx: CanvasRenderingContext2D,
  apexX: number,
  apexY: number,
  leftSpan: number,
  rightSpan: number,
  height: number,
  sideDepthX: number,
  sideDepthY: number,
  leftColor: string | CanvasGradient,
  rightColor: string | CanvasGradient,
  rimColor?: string
): void {
  const baseY = apexY + height;
  // Lit left-front face
  ctx.fillStyle = leftColor;
  ctx.beginPath();
  ctx.moveTo(apexX, apexY);
  ctx.lineTo(apexX - leftSpan, baseY);
  ctx.lineTo(apexX + rightSpan * 0.28, baseY);
  ctx.closePath();
  ctx.fill();

  // Darkened right-oblique receding face
  ctx.fillStyle = rightColor;
  ctx.beginPath();
  ctx.moveTo(apexX, apexY);
  ctx.lineTo(apexX + rightSpan * 0.28, baseY);
  ctx.lineTo(apexX + rightSpan + sideDepthX, baseY - sideDepthY);
  ctx.closePath();
  ctx.fill();

  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(apexX - leftSpan, baseY);
    ctx.lineTo(apexX, apexY);
    ctx.lineTo(apexX + rightSpan * 0.28, baseY);
    ctx.stroke();
  }
}

/**
 * Reusable 2.5D multi-arch stone viaduct / colonnade with interior soffit depth,
 * extruded top parapet walkway, and shadowed right wall.
 */
function drawExtrudedViaduct25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  topY: number,
  spanW: number,
  pillarH: number,
  archCount: number,
  dx: number,
  dy: number,
  frontColor: string,
  topColor: string,
  sideColor: string,
  innerSoffitColor: string,
  rimColor: string
): void {
  const deckH = 7;
  // Top deck
  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x + dx, topY - dy);
  ctx.lineTo(x + spanW + dx, topY - dy);
  ctx.lineTo(x + spanW, topY);
  ctx.closePath();
  ctx.fill();

  // Right oblique end wall
  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.moveTo(x + spanW, topY);
  ctx.lineTo(x + spanW + dx, topY - dy);
  ctx.lineTo(x + spanW + dx, topY + pillarH - dy);
  ctx.lineTo(x + spanW, topY + pillarH);
  ctx.closePath();
  ctx.fill();

  // Front top parapet lintel
  ctx.fillStyle = frontColor;
  ctx.fillRect(x, topY, spanW, deckH);

  // Arches + recessed inner arch depth soffits
  const bayW = spanW / archCount;
  const pierW = Math.max(4, bayW * 0.28);
  const archW = bayW - pierW;
  const archTopY = topY + deckH + 3;
  const archR = archW * 0.5;

  for (let i = 0; i < archCount; i++) {
    const px = x + i * bayW;
    // Front pier
    ctx.fillStyle = frontColor;
    ctx.fillRect(px, topY + deckH, pierW, pillarH - deckH);

    // Pier inner right soffit face (visible depth inside each arch)
    const ax = px + pierW;
    ctx.fillStyle = innerSoffitColor;
    ctx.beginPath();
    ctx.moveTo(ax, archTopY + archR);
    ctx.arc(ax + archR, archTopY + archR, archR, Math.PI, 0);
    ctx.lineTo(ax + archW, topY + pillarH);
    ctx.lineTo(ax + archW - dx * 0.55, topY + pillarH);
    ctx.lineTo(ax + archW - dx * 0.55, archTopY + archR + dy * 0.35);
    ctx.arc(
      ax + archR - dx * 0.25,
      archTopY + archR + dy * 0.35,
      Math.max(2, archR * 0.86),
      0,
      Math.PI,
      true
    );
    ctx.lineTo(ax, topY + pillarH);
    ctx.closePath();
    ctx.fill();

    // Spandrel triangle corners above arch curve
    ctx.fillStyle = frontColor;
    ctx.beginPath();
    ctx.moveTo(ax, topY + deckH);
    ctx.lineTo(ax + archW, topY + deckH);
    ctx.lineTo(ax + archW, archTopY + archR);
    ctx.arc(ax + archR, archTopY + archR, archR, 0, Math.PI, true);
    ctx.closePath();
    ctx.fill();
  }
  // End pier
  ctx.fillStyle = frontColor;
  ctx.fillRect(x + spanW - pierW * 0.55, topY + deckH, pierW * 0.55, pillarH - deckH);

  // Upper-left parapet rim highlight
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(x, topY);
  ctx.lineTo(x + spanW, topY);
  ctx.stroke();
}

/**
 * True 2.5D Extruded Gear Wheel: renders rear depth gear silhouette + radial side bridge +
 * beveled front brass wheel with cut-out spokes and sunken axle boss.
 */
function drawExtrudedGear25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  teeth: number,
  rot: number,
  dx: number,
  dy: number,
  frontColor: string,
  sideColor: string,
  rimColor: string
): void {
  const innerR = r * 0.78;
  const spokeR = r * 0.52;
  const hubR = r * 0.22;

  const traceGear = (ox: number, oy: number) => {
    ctx.beginPath();
    const step = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = rot + i * step;
      const a1 = a0 + step * 0.22;
      const a2 = a0 + step * 0.32;
      const a3 = a0 + step * 0.68;
      const a4 = a0 + step * 0.78;
      if (i === 0) ctx.moveTo(ox + Math.cos(a0) * innerR, oy + Math.sin(a0) * innerR);
      else ctx.lineTo(ox + Math.cos(a0) * innerR, oy + Math.sin(a0) * innerR);
      ctx.lineTo(ox + Math.cos(a1) * innerR, oy + Math.sin(a1) * innerR);
      ctx.lineTo(ox + Math.cos(a2) * r, oy + Math.sin(a2) * r);
      ctx.lineTo(ox + Math.cos(a3) * r, oy + Math.sin(a3) * r);
      ctx.lineTo(ox + Math.cos(a4) * innerR, oy + Math.sin(a4) * innerR);
    }
    ctx.closePath();
  };

  // Multi-slice extrusion thickness from back to front
  ctx.fillStyle = sideColor;
  const slices = 4;
  for (let s = slices; s >= 1; s--) {
    const f = s / slices;
    traceGear(cx + dx * f, cy - dy * f);
    ctx.fill();
  }

  // Front face with cut-out spoke windows
  ctx.save();
  ctx.fillStyle = frontColor;
  traceGear(cx, cy);
  ctx.fill();

  // Inner recessed dark wheel cavity + spokes
  ctx.fillStyle = shadeHex(sideColor, 0.75, 0.85);
  ctx.beginPath();
  ctx.arc(cx, cy, spokeR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = frontColor;
  ctx.lineWidth = Math.max(2, r * 0.11);
  const spokeCount = r >= 26 ? 6 : 4;
  for (let i = 0; i < spokeCount; i++) {
    const a = rot + (i / spokeCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * hubR, cy + Math.sin(a) * hubR);
    ctx.lineTo(cx + Math.cos(a) * (spokeR + 1.5), cy + Math.sin(a) * (spokeR + 1.5));
    ctx.stroke();
  }

  // Extruded center hub cylinder
  ctx.fillStyle = sideColor;
  ctx.beginPath();
  ctx.arc(cx + dx * 0.45, cy - dy * 0.45, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = frontColor;
  ctx.beginPath();
  ctx.arc(cx, cy, hubR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shadeHex(sideColor, 0.45);
  ctx.beginPath();
  ctx.arc(cx, cy, hubR * 0.45, 0, Math.PI * 2);
  ctx.fill();

  // Top-left metallic rim specular arc
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, innerR * 0.94, Math.PI * 0.9, Math.PI * 1.68);
  ctx.stroke();
  ctx.restore();
}

/**
 * Volumetric 2.5D Faceted Crystal Pillar (lit facet + mid core + dark right facet + specular edge).
 */
function draw25DCrystalSpire(
  ctx: CanvasRenderingContext2D,
  bx: number,
  by: number,
  w: number,
  h: number,
  tilt: number,
  litColor: string,
  midColor: string,
  darkColor: string,
  glowAlpha = 0.35
): void {
  const tipX = bx + Math.sin(tilt) * h;
  const tipY = by - h;
  const midY = by - h * 0.36;
  const hw = w * 0.5;
  const shift = Math.sin(tilt) * h * 0.32;

  ctx.save();
  // Soft inner crystal aura
  const auraR = Math.max(2, Math.max(w, h) * 0.72);
  if (Number.isFinite(bx + shift * 0.6) && Number.isFinite(by - h * 0.5) && Number.isFinite(auraR)) {
    const aura = ctx.createRadialGradient(
      bx + shift * 0.6,
      by - h * 0.5,
      1,
      bx + shift * 0.6,
      by - h * 0.5,
      auraR
    );
    aura.addColorStop(0, shadeHex(litColor, 1.2, glowAlpha));
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(bx + shift * 0.6, by - h * 0.5, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Left lit facet
  ctx.fillStyle = litColor;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx - hw + shift, midY);
  ctx.lineTo(bx - hw * 0.72, by);
  ctx.lineTo(bx + shift * 0.25, by);
  ctx.lineTo(bx + shift * 0.45, midY + 2);
  ctx.closePath();
  ctx.fill();

  // Center bright prism ridge
  ctx.fillStyle = midColor;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx + shift * 0.45, midY + 2);
  ctx.lineTo(bx + shift * 0.25, by);
  ctx.lineTo(bx + hw * 0.38, by);
  ctx.lineTo(bx + hw * 0.45 + shift, midY);
  ctx.closePath();
  ctx.fill();

  // Right shadow oblique facet
  ctx.fillStyle = darkColor;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx + hw * 0.45 + shift, midY);
  ctx.lineTo(bx + hw * 0.38, by);
  ctx.lineTo(bx + hw * 0.92, by - 2);
  ctx.lineTo(bx + hw + shift, midY - 2);
  ctx.closePath();
  ctx.fill();

  // Specular ridge line
  ctx.strokeStyle =
    midColor === '#c026d3' || midColor === '#f97316' || midColor === '#e11d48'
      ? 'rgba(253, 224, 71, 0.55)'
      : 'rgba(255,255,255,0.68)';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(tipX, tipY);
  ctx.lineTo(bx + shift * 0.45, midY + 2);
  ctx.lineTo(bx + shift * 0.25, by);
  ctx.stroke();
  ctx.restore();
}

/**
 * Volumetric 3D Shaded Celestial Sphere (moon / sun / blood moon / ringed planetoid / cave crystal nexus).
 */
function draw3DCelestialSphere(
  ctx: CanvasRenderingContext2D,
  theme: WorldTheme,
  pal: ThemePalette,
  cx: number,
  cy: number,
  r: number,
  t: number
): void {
  if (theme === 'caves') {
    const caveR = Math.max(3, r * 2.8);
    // Subterranean 3D Hanging Geode Core with orbiting prism shards
    if (Number.isFinite(cx) && Number.isFinite(cy) && Number.isFinite(caveR)) {
      const aura = ctx.createRadialGradient(cx, cy, 2, cx, cy, caveR);
      aura.addColorStop(0, 'rgba(56, 189, 248, 0.36)');
      aura.addColorStop(0.5, 'rgba(168, 85, 247, 0.16)');
      aura.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(cx, cy, caveR, 0, Math.PI * 2);
      ctx.fill();
    }

    draw25DCrystalSpire(ctx, cx, cy + r * 0.9, r * 0.9, r * 1.5, 0, '#e0f2fe', '#38bdf8', '#4c1d95', 0.45);
    for (let i = 0; i < 4; i++) {
      const a = t * 0.65 + (i * Math.PI) / 2;
      const ox = cx + Math.cos(a) * (r * 1.45);
      const oy = cy + Math.sin(a) * (r * 0.42);
      render3DCrystalParticle(ctx, ox, oy, 3.6, t, i * 1.5, i % 2 === 0 ? '#7dd3fc' : '#c084fc');
    }
    return;
  }

  // Outer atmospheric volumetric halo
  const safeR = Math.max(2, Number.isFinite(r) ? r : 18);
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    const halo = ctx.createRadialGradient(cx, cy, safeR * 0.4, cx, cy, safeR * 2.9);
    halo.addColorStop(0, pal.horizonGlow);
    halo.addColorStop(0.45, shadeHex(pal.celestialColor, 0.8, 0.18));
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, safeR * 2.9, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawTiltedOrbitRing = (frontHalf: boolean, rx: number, ry: number, tilt: number, col: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    if (frontHalf) ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
    else ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  // Back half of 3D planetary/astrolabe rings (occluded behind sphere)
  if (theme === 'secret') {
    drawTiltedOrbitRing(false, r * 1.95, r * 0.48, -0.32, 'rgba(125, 211, 252, 0.58)');
    drawTiltedOrbitRing(false, r * 1.55, r * 0.34, 0.28, 'rgba(253, 224, 71, 0.55)');
  } else if (theme === 'sanctum' || theme === 'ruins') {
    drawTiltedOrbitRing(false, r * 1.72, r * 0.42, -0.24, 'rgba(253, 224, 71, 0.5)');
  } else if (theme === 'stronghold') {
    drawTiltedOrbitRing(false, r * 1.85, r * 0.44, 0.22, 'rgba(249, 115, 22, 0.52)');
  } else if (theme === 'hell_brimstone') {
    drawTiltedOrbitRing(false, r * 2.05, r * 0.42, 0.25, 'rgba(250, 204, 21, 0.55)');
    drawTiltedOrbitRing(false, r * 1.65, r * 0.32, -0.2, 'rgba(249, 115, 22, 0.45)');
  } else if (theme === 'hell_void') {
    drawTiltedOrbitRing(false, r * 2.15, r * 0.52, -0.34, 'rgba(192, 132, 252, 0.55)');
    drawTiltedOrbitRing(false, r * 1.7, r * 0.34, 0.28, 'rgba(244, 63, 94, 0.45)');
  } else if (theme === 'hell_throne') {
    drawTiltedOrbitRing(false, r * 2.0, r * 0.48, -0.22, 'rgba(251, 191, 36, 0.62)');
  }

  // Volumetric 3D shaded sphere body (ZERO white on hell_*!)
  const sphereGrad = ctx.createRadialGradient(
    cx - r * 0.34,
    cy - r * 0.34,
    r * 0.08,
    cx,
    cy,
    r
  );
  if (theme.startsWith('hell_')) {
    if (theme === 'hell_void') {
      sphereGrad.addColorStop(0, '#c084fc');
      sphereGrad.addColorStop(0.32, '#7e22ce');
      sphereGrad.addColorStop(0.75, '#3b0764');
      sphereGrad.addColorStop(1, '#090212');
    } else if (theme === 'hell_nightmare') {
      sphereGrad.addColorStop(0, '#f472b6');
      sphereGrad.addColorStop(0.38, '#be185d');
      sphereGrad.addColorStop(0.76, '#4a044e');
      sphereGrad.addColorStop(1, '#140118');
    } else if (theme === 'hell_obsidian') {
      sphereGrad.addColorStop(0, '#5eead4');
      sphereGrad.addColorStop(0.36, '#0d9488');
      sphereGrad.addColorStop(0.76, '#4c0519');
      sphereGrad.addColorStop(1, '#050508');
    } else if (theme === 'hell_ash') {
      sphereGrad.addColorStop(0, '#fb923c');
      sphereGrad.addColorStop(0.36, '#b91c1c');
      sphereGrad.addColorStop(0.75, '#3f3f46');
      sphereGrad.addColorStop(1, '#09090b');
    } else if (theme === 'hell_crimson') {
      sphereGrad.addColorStop(0, '#fb7185');
      sphereGrad.addColorStop(0.36, '#e11d48');
      sphereGrad.addColorStop(0.76, '#881337');
      sphereGrad.addColorStop(1, '#1a0207');
    } else if (theme === 'hell_chains') {
      sphereGrad.addColorStop(0, '#fdba74');
      sphereGrad.addColorStop(0.38, '#c2410c');
      sphereGrad.addColorStop(0.76, '#451a03');
      sphereGrad.addColorStop(1, '#111827');
    } else if (theme === 'hell_forge') {
      sphereGrad.addColorStop(0, '#fde047');
      sphereGrad.addColorStop(0.38, '#d97706');
      sphereGrad.addColorStop(0.76, '#7c2d12');
      sphereGrad.addColorStop(1, '#1c0a04');
    } else if (theme === 'hell_throne') {
      sphereGrad.addColorStop(0, '#fde047');
      sphereGrad.addColorStop(0.35, '#f59e0b');
      sphereGrad.addColorStop(0.74, '#be123c');
      sphereGrad.addColorStop(1, '#140107');
    } else if (theme === 'hell_inferno' || theme === 'hell_magma') {
      sphereGrad.addColorStop(0, '#fde047');
      sphereGrad.addColorStop(0.36, '#f97316');
      sphereGrad.addColorStop(0.76, '#dc2626');
      sphereGrad.addColorStop(1, '#450a0a');
    } else {
      sphereGrad.addColorStop(0, '#facc15');
      sphereGrad.addColorStop(0.36, '#ea580c');
      sphereGrad.addColorStop(0.76, '#991b1b');
      sphereGrad.addColorStop(1, '#29040a');
    }
  } else if (theme === 'stronghold') {
    sphereGrad.addColorStop(0, '#ffe4e6');
    sphereGrad.addColorStop(0.35, '#fb7185');
    sphereGrad.addColorStop(0.76, '#9f1239');
    sphereGrad.addColorStop(1, '#3b071e');
  } else if (theme === 'sanctum' || theme === 'ruins') {
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.4, '#fef08a');
    sphereGrad.addColorStop(0.82, '#f59e0b');
    sphereGrad.addColorStop(1, '#9a3412');
  } else if (theme === 'secret') {
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.38, '#fef08a');
    sphereGrad.addColorStop(0.75, '#7dd3fc');
    sphereGrad.addColorStop(1, '#1e3a8a');
  } else {
    sphereGrad.addColorStop(0, '#ffffff');
    sphereGrad.addColorStop(0.42, pal.celestialColor);
    sphereGrad.addColorStop(0.82, shadeHex(pal.celestialColor, 0.72));
    sphereGrad.addColorStop(1, shadeHex(pal.skyMid, 0.85));
  }

  ctx.save();
  ctx.fillStyle = sphereGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Clip sphere surface details
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();

  if (theme === 'hell_ash') {
    // Glowing magma fissure cracks across shattered cinder moon
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.6, cy - r * 0.25);
    ctx.lineTo(cx - r * 0.1, cy + r * 0.08);
    ctx.lineTo(cx + r * 0.48, cy - r * 0.35);
    ctx.moveTo(cx - r * 0.1, cy + r * 0.08);
    ctx.lineTo(cx + r * 0.22, cy + r * 0.65);
    ctx.stroke();
  } else if (theme === 'hell_chains') {
    // Diagonal dark iron shackles binding the sun
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - r, cy - r * 0.45);
    ctx.lineTo(cx + r, cy + r * 0.35);
    ctx.moveTo(cx - r, cy + r * 0.35);
    ctx.lineTo(cx + r, cy - r * 0.45);
    ctx.stroke();
  } else if (theme === 'hell_nightmare') {
    // Giant pulsing abyssal vertical slit pupil inside Nightmare Eye-Moon
    ctx.fillStyle = '#09010d';
    ctx.beginPath();
    ctx.ellipse(cx, cy, r * 0.22 + Math.sin(t * 2.4) * 1.1, r * 0.78, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  } else if (theme === 'stronghold' || theme === 'necropolis' || theme === 'forest' || theme === 'armada') {
    const craters = [
      { ox: -0.28, oy: -0.18, cr: 0.2 },
      { ox: 0.22, oy: -0.3, cr: 0.14 },
      { ox: 0.14, oy: 0.24, cr: 0.22 },
      { ox: -0.35, oy: 0.26, cr: 0.12 },
    ];
    for (const c of craters) {
      const mx = cx + c.ox * r;
      const my = cy + c.oy * r;
      const mr = c.cr * r;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.22)';
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.arc(mx, my, mr * 0.9, 0.4, Math.PI * 1.15);
      ctx.stroke();
    }
  } else if (theme === 'secret') {
    ctx.fillStyle = 'rgba(255,255,255,0.2)';
    ctx.fillRect(cx - r, cy - r * 0.35, r * 2, r * 0.14);
    ctx.fillStyle = 'rgba(56,189,248,0.22)';
    ctx.fillRect(cx - r, cy + r * 0.12, r * 2, r * 0.18);
  }
  ctx.restore();

  // Crisp upper-left rim specular highlight (ZERO white in Phase 2 Hell!)
  ctx.strokeStyle = theme.startsWith('hell_')
    ? theme === 'hell_void' || theme === 'hell_nightmare'
      ? 'rgba(240, 171, 252, 0.52)'
      : theme === 'hell_obsidian'
      ? 'rgba(94, 234, 212, 0.52)'
      : 'rgba(253, 224, 71, 0.5)'
    : 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.arc(cx, cy, r - 0.4, Math.PI * 0.92, Math.PI * 1.62);
  ctx.stroke();

  // Front half & unique per-biome Phase 2 Hell celestial phenomena
  if (theme === 'secret') {
    drawTiltedOrbitRing(true, r * 1.95, r * 0.48, -0.32, 'rgba(224, 242, 254, 0.85)');
    drawTiltedOrbitRing(true, r * 1.55, r * 0.34, 0.28, 'rgba(254, 240, 138, 0.82)');
    const mx = cx + Math.cos(t * 0.7) * r * 1.95;
    const my = cy + Math.sin(t * 0.7) * r * 0.48;
    render3DCrystalParticle(ctx, mx, my, 3.2, t, 0, '#fde047');
  } else if (theme === 'sanctum' || theme === 'ruins') {
    drawTiltedOrbitRing(true, r * 1.72, r * 0.42, -0.24, 'rgba(254, 240, 138, 0.82)');
  } else if (theme === 'stronghold') {
    drawTiltedOrbitRing(true, r * 1.85, r * 0.44, 0.22, 'rgba(251, 146, 60, 0.75)');
  } else if (theme === 'hell_brimstone') {
    drawTiltedOrbitRing(true, r * 2.05, r * 0.42, 0.25, 'rgba(253, 224, 71, 0.82)');
    drawTiltedOrbitRing(true, r * 1.65, r * 0.32, -0.2, 'rgba(251, 146, 60, 0.78)');
  } else if (theme === 'hell_void') {
    drawTiltedOrbitRing(true, r * 2.15, r * 0.52, -0.34, 'rgba(216, 180, 254, 0.82)');
    drawTiltedOrbitRing(true, r * 1.7, r * 0.34, 0.28, 'rgba(251, 113, 133, 0.75)');
    ctx.fillStyle = '#06010c';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.64, 0, Math.PI * 2);
    ctx.fill();
  } else if (theme === 'hell_crimson') {
    // Blood comet fragments orbiting crimson moon (no solid planetary ring)
    for (let k = 0; k < 3; k++) {
      const ang = t * 0.8 + k * ((Math.PI * 2) / 3);
      const bx = cx + Math.cos(ang) * r * 1.6;
      const by = cy + Math.sin(ang) * r * 0.55;
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.arc(bx, by, 2.1, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (theme === 'hell_magma' || theme === 'hell_inferno') {
    // Solar prominence flame arcs radiating around fiery inferno sun
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.35);
    ctx.strokeStyle = theme === 'hell_inferno' ? 'rgba(253, 224, 71, 0.72)' : 'rgba(251, 146, 60, 0.72)';
    ctx.lineWidth = 1.6;
    for (let f = 0; f < 6; f++) {
      const a = (f * Math.PI) / 3;
      ctx.beginPath();
      ctx.arc(Math.cos(a) * r * 0.95, Math.sin(a) * r * 0.95, r * 0.32, a - 0.9, a + 0.9);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme === 'hell_forge') {
    // Rotating mechanical brass notched sun-gear around Hellforge star
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.32);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.fillRect(Math.cos(a) * r * 1.5 - 2, Math.sin(a) * r * 1.5 - 2, 4, 4);
    }
    ctx.restore();
  } else if (theme === 'hell_obsidian') {
    // Shattered teal-crimson eclipse shard crystal inside crimson ring corona
    ctx.fillStyle = '#04080a';
    ctx.beginPath();
    ctx.arc(cx + 1.5, cy + 1, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    draw25DCrystalSpire(ctx, cx, cy + r * 0.42, r * 0.4, r * 0.85, 0.14, '#5eead4', '#0f766e', '#042f2e');
  } else if (theme === 'hell_throne') {
    drawTiltedOrbitRing(true, r * 2.0, r * 0.48, -0.22, 'rgba(253, 224, 71, 0.86)');
    ctx.fillStyle = '#090105';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.66, 0, Math.PI * 2);
    ctx.fill();
    // Imperial Twin Crown Horns rising above eclipse sun
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.52, cy - r * 0.62);
    ctx.lineTo(cx - r * 0.86, cy - r * 1.42);
    ctx.lineTo(cx - r * 0.18, cy - r * 0.86);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + r * 0.52, cy - r * 0.62);
    ctx.lineTo(cx + r * 0.86, cy - r * 1.42);
    ctx.lineTo(cx + r * 0.18, cy - r * 0.86);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'clocktower' || theme === 'alchemy_lab') {
    // Rotating tilted 2.5D astrolabe/alchemy concentric rings
    const ringCol = theme === 'clocktower' ? 'rgba(251, 191, 36, 0.52)' : 'rgba(232, 121, 249, 0.48)';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(t * 0.14);
    ctx.strokeStyle = ringCol;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.65, r * 0.62, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-t * 0.26);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.45, r * 0.54, -0.42, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Multi-Plane 2.5D Ridged Mountain / Dune / Cavern Wall Range:
 * Draws each peak with a sunlit left slope AND a darkened right oblique cliff face,
 * aligning mountain geometry cleanly with 2.5D depth.
 */
function draw25DRidgeRange(
  ctx: CanvasRenderingContext2D,
  worldW: number,
  worldH: number,
  camX: number,
  camY: number,
  speedX: number,
  speedY: number,
  baseY: number,
  stepW: number,
  amp1: number,
  amp2: number,
  litColor: string,
  shadowColor: string,
  rimHighlight: string | null,
  duneMode = false,
  lavaVeinColor: string | null = null
): void {
  const yOff = clamp(-camY * speedY, -22, 22);
  const shift = camX * speedX;
  const startIdx = Math.floor(shift / stepW) - 1;
  const count = Math.ceil(worldW / stepW) + 3;

  // Compute ridge vertices first
  const pts: { x: number; y: number; valleyY: number; idx: number }[] = [];
  for (let i = 0; i <= count; i++) {
    const idx = startIdx + i;
    const x = idx * stepW - shift;
    const h =
      baseY +
      yOff -
      Math.abs(Math.sin(idx * 0.83 + 0.4)) * amp1 -
      Math.cos(idx * 1.47 + 0.2) * amp2;
    const valleyY =
      baseY +
      yOff +
      6 -
      Math.abs(Math.sin((idx + 0.5) * 0.83)) * (amp1 * 0.42);
    pts.push({ x, y: h, valleyY, idx });
  }

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const peakX = (p0.x + p1.x) * 0.5 + (duneMode ? stepW * 0.14 : 0);
    const peakY = Math.min(p0.y, p1.y) - (duneMode ? 2 : 7);

    // Sunlit left slope (p0 -> peak -> midValley)
    ctx.fillStyle = litColor;
    ctx.beginPath();
    ctx.moveTo(p0.x, worldH);
    ctx.lineTo(p0.x, p0.valleyY);
    ctx.lineTo(peakX, peakY);
    ctx.lineTo(peakX + stepW * 0.1, worldH);
    ctx.closePath();
    ctx.fill();

    // Shadowed right oblique cliff/leeward slope (peak -> p1)
    ctx.fillStyle = shadowColor;
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(p1.x, p1.valleyY);
    ctx.lineTo(p1.x, worldH);
    ctx.lineTo(peakX + stepW * 0.08, worldH);
    ctx.closePath();
    ctx.fill();

    // Glowing magma / rift fissure veins carved into shadowed cliff slopes (Phase 2 Hell & Crystal Caves)
    if (lavaVeinColor && Math.abs(p0.idx) % 2 === 0) {
      ctx.strokeStyle = lavaVeinColor;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(peakX + 2, peakY + 8);
      ctx.lineTo(peakX + stepW * 0.14, peakY + 26);
      ctx.lineTo(peakX + stepW * 0.09, peakY + 46);
      ctx.stroke();
    }

    if (rimHighlight) {
      ctx.strokeStyle = rimHighlight;
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.valleyY);
      ctx.lineTo(peakX, peakY);
      ctx.stroke();
    }
  }
}

export function renderWorldBackground25D(
  ctx: CanvasRenderingContext2D,
  theme: WorldTheme,
  pal: ThemePalette,
  camX: number,
  camY: number,
  t: number,
  worldW: number,
  worldH: number
): void {
  if (isArenaTheme(theme)) {
    renderArenaBackground25D(ctx, theme, camX, camY, t, pal);
    return;
  }

  const yFar = clamp(-camY * 0.03, -12, 12);
  const yMid = clamp(-camY * 0.07, -20, 20);
  const yNear = clamp(-camY * 0.11, -28, 28);

  // =========================================================================
  // 1. Stars / Constellations & Layered Volumetric Sky Clouds
  // =========================================================================
  if (theme === 'secret') {
    ctx.save();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.28)';
    ctx.lineWidth = 0.7;
    const constShift = -(camX * 0.03) % 180;
    for (let x = constShift - 180; x < worldW + 180; x += 180) {
      ctx.beginPath();
      ctx.moveTo(x + 22, 34 + yFar);
      ctx.lineTo(x + 62, 20 + yFar);
      ctx.lineTo(x + 98, 46 + yFar);
      ctx.lineTo(x + 144, 28 + yFar);
      ctx.stroke();
    }
    ctx.restore();
  }

  const isHellTheme = theme.startsWith('hell_');
  if (theme !== 'caves' && theme !== 'necropolis') {
    for (let i = 0; i < 42; i++) {
      const px = ((i * 73 + 19) % worldW - ((camX * 0.035) % worldW) + worldW) % worldW;
      const py = ((i * 37 + 11) % 126) + yFar * 0.5;
      const pulse = 0.35 + 0.65 * Math.sin(t * 2.4 + i * 1.3);
      ctx.fillStyle = isHellTheme
        ? i % 3 === 0
          ? `rgba(251, 146, 60, ${pulse * 0.7})`
          : i % 2 === 0
          ? `rgba(244, 63, 94, ${pulse * 0.6})`
          : `rgba(253, 224, 71, ${pulse * 0.55})`
        : theme === 'stronghold'
        ? `rgba(253, 164, 175, ${pulse * 0.58})`
        : i % 4 === 0
        ? `rgba(224, 242, 254, ${pulse * 0.85})`
        : `rgba(254, 243, 199, ${pulse * 0.72})`;
      const r = i % 6 === 0 ? 0.95 : 0.45;
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Drifting volumetric cloud decks (top bright rim + dark belly; smoky cinder clouds in Phase 2 Hell)
  ctx.save();
  for (let i = 0; i < 5; i++) {
    const cx =
      ((i * 116 + t * (2.6 + (i % 3) * 1.1) - camX * 0.045) % (worldW + 140) + (worldW + 140)) %
        (worldW + 140) -
      70;
    const cy = 44 + (i % 3) * 20 + yFar * 0.7;
    const cw = 64 + (i % 3) * 22;
    const cloudUnder = isHellTheme
      ? 'rgba(20, 4, 6, 0.38)'
      : theme === 'stronghold'
      ? 'rgba(76, 5, 25, 0.25)'
      : theme === 'ruins' || theme === 'sanctum'
      ? 'rgba(154, 52, 18, 0.22)'
      : 'rgba(15, 23, 42, 0.22)';
    const cloudTop = isHellTheme
      ? theme === 'hell_void' || theme === 'hell_nightmare'
        ? 'rgba(192, 132, 252, 0.16)'
        : theme === 'hell_obsidian'
        ? 'rgba(45, 212, 191, 0.14)'
        : 'rgba(249, 115, 22, 0.16)'
      : theme === 'stronghold'
      ? 'rgba(244, 63, 94, 0.14)'
      : theme === 'ruins' || theme === 'sanctum'
      ? 'rgba(253, 224, 71, 0.16)'
      : theme === 'secret'
      ? 'rgba(186, 230, 253, 0.2)'
      : 'rgba(255, 255, 255, 0.11)';

    ctx.fillStyle = cloudUnder;
    ctx.beginPath();
    ctx.ellipse(cx + 3, cy + 3, cw * 0.52, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = cloudTop;
    ctx.beginPath();
    ctx.ellipse(cx, cy, cw * 0.5, 7, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - cw * 0.22, cy - 2.5, cw * 0.28, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // =========================================================================
  // 2. Volumetric 3D Celestial Sphere / Ringed Planetoid / Cave Geode Core
  // =========================================================================
  const celX =
    theme === 'stronghold' || theme === 'sanctum'
      ? 368 - (camX * 0.014) % 90
      : 356 - (camX * 0.018) % 95;
  const celY =
    (theme === 'ruins' || theme === 'sanctum'
      ? 68
      : theme === 'secret'
      ? 54
      : theme === 'stronghold'
      ? 64
      : 60) + yFar * 0.85;
  const celR =
    theme === 'stronghold'
      ? 24
      : theme === 'ruins' || theme === 'sanctum'
      ? 21
      : theme === 'secret'
      ? 20
      : 18;
  draw3DCelestialSphere(ctx, theme, pal, celX, celY, celR, t);

  // =========================================================================
  // 2b. Ultra-Far Horizon Megastructure Silhouettes (Epic Depth Anchor)
  // =========================================================================
  {
    const megaStep = 190;
    const mShift = camX * 0.042;
    const mStart = Math.floor(mShift / megaStep) - 1;
    const isHell = theme.startsWith('hell_');
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const idx = mStart + i;
      const mx = idx * megaStep - mShift + 24;
      const mh = 68 + ((Math.abs(idx) * 29) % 34);
      const my = 178 + yFar - mh;
      ctx.fillStyle = shadeHex(pal.farLayer, 0.72, 0.68);

      if (isHell) {
        // Distant Horned Abyssal Citadels & Jagged Volcanic Monoliths
        ctx.beginPath();
        ctx.moveTo(mx - 26, 210);
        ctx.lineTo(mx - 18, my + 24);
        ctx.lineTo(mx - 30, my - 8);
        ctx.lineTo(mx - 10, my + 12);
        ctx.lineTo(mx + 10, my + 12);
        ctx.lineTo(mx + 30, my - 8);
        ctx.lineTo(mx + 18, my + 24);
        ctx.lineTo(mx + 26, 210);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = theme === 'hell_void' || theme === 'hell_nightmare' ? 'rgba(192,132,252,0.45)' : theme === 'hell_obsidian' ? 'rgba(45,212,191,0.45)' : 'rgba(249,115,22,0.5)';
        ctx.fillRect(mx - 1.5, my + 18, 3, 22);
      } else if (theme === 'forest' || theme === 'yggdrasil') {
        // Titanic Distant World-Tree Spires & Ancient Crown Silhouettes
        ctx.fillRect(mx - 11, my + 22, 22, 130);
        ctx.beginPath();
        ctx.ellipse(mx, my + 18, 42, 18, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'ruins' || theme === 'sanctum') {
        // Distant Colossal Horizon Pyramids & Sun Obelisks
        ctx.beginPath();
        ctx.moveTo(mx - 44, 210);
        ctx.lineTo(mx, my + 6);
        ctx.lineTo(mx + 44, 210);
        ctx.closePath();
        ctx.fill();
      } else if (theme === 'clocktower' || theme === 'alchemy_lab') {
        // Towering Distant Clockwork / Arcana Cathedral Silhouette
        ctx.fillRect(mx - 18, my + 14, 36, 135);
        ctx.beginPath();
        ctx.moveTo(mx - 22, my + 14);
        ctx.lineTo(mx, my - 16);
        ctx.lineTo(mx + 22, my + 14);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = shadeHex(pal.celestialColor, 0.95, 0.35);
        ctx.fillRect(mx - 4, my + 24, 8, 8);
      } else if (theme === 'secret') {
        // Floating Celestial Citadel Spires on Astral Horizon
        ctx.beginPath();
        ctx.moveTo(mx - 28, my + 48);
        ctx.lineTo(mx + 28, my + 48);
        ctx.lineTo(mx, my + 82);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(mx - 12, my + 12, 24, 36);
        ctx.beginPath();
        ctx.moveTo(mx - 16, my + 12);
        ctx.lineTo(mx, my - 10);
        ctx.lineTo(mx + 16, my + 12);
        ctx.closePath();
        ctx.fill();
      } else {
        // Distant Gothic Fortress Towers & Arches (Stronghold, Caves, Necropolis, Armada)
        ctx.fillRect(mx - 16, my + 16, 32, 130);
        ctx.beginPath();
        ctx.moveTo(mx - 18, my + 16);
        ctx.lineTo(mx, my - 6);
        ctx.lineTo(mx + 18, my + 16);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // =========================================================================
  // 3. Far 2.5D Faceted Mountain Ridges / Dunes / Subterranean Caverns
  // =========================================================================
  const isDuneWorld = theme === 'ruins' || theme === 'sanctum';
  const farVeinCol = isHellTheme
    ? theme === 'hell_void' || theme === 'hell_nightmare'
      ? 'rgba(192, 132, 252, 0.48)'
      : theme === 'hell_obsidian'
      ? 'rgba(45, 212, 191, 0.45)'
      : 'rgba(249, 115, 22, 0.52)'
    : theme === 'caves'
    ? 'rgba(56, 189, 248, 0.32)'
    : null;
  draw25DRidgeRange(
    ctx,
    worldW,
    worldH,
    camX,
    camY,
    0.075,
    0.032,
    180,
    isDuneWorld ? 72 : 52,
    isDuneWorld ? 16 : 26,
    isDuneWorld ? 5 : 9,
    mixHex(pal.farLayer, pal.celestialColor, 0.16, 0.88),
    shadeHex(pal.farLayer, 0.65, 0.94),
    shadeHex(pal.celestialColor, 0.95, 0.28),
    isDuneWorld,
    farVeinCol
  );

  // Distant atmospheric depth mist separating far ridges from midground 2.5D structures
  const farMist = ctx.createLinearGradient(0, 128 + yFar, 0, 215 + yMid);
  farMist.addColorStop(0, 'rgba(0,0,0,0)');
  farMist.addColorStop(1, pal.horizonGlow);
  ctx.fillStyle = farMist;
  ctx.fillRect(0, 128 + yFar, worldW, 95);

  // =========================================================================
  // 4. World-Specific Volumetric 2.5D Midground Landmarks & Architecture
  // =========================================================================
  if (theme === 'forest') {
    // World 1: 3D-Shaded Ancient Redwoods + 2.5D Mossy Stone Viaduct + Hanging Vines
    const treeStep = 86;
    const shift = camX * 0.14;
    const startIdx = Math.floor(shift / treeStep) - 1;
    for (let i = 0; i < 8; i++) {
      const idx = startIdx + i;
      const x = idx * treeStep - shift;
      const h = 112 + ((Math.abs(idx) * 29) % 44);
      const tw = 16 + (Math.abs(idx) % 3) * 4;
      const ty = worldH - h + yMid;

      // Cylindrical 3D bark trunk gradient (lit left -> deep forest shadow right)
      const barkGrad = ctx.createLinearGradient(x - tw * 0.5, 0, x + tw * 0.5, 0);
      barkGrad.addColorStop(0, '#1e4d43');
      barkGrad.addColorStop(0.35, '#12332e');
      barkGrad.addColorStop(1, '#051212');
      ctx.fillStyle = barkGrad;
      ctx.fillRect(x - tw * 0.5, ty, tw, h + 18);

      // Buttress roots in 2.5D
      drawExtrudedPyramid25D(
        ctx,
        x,
        worldH - 28 + yMid,
        tw * 1.05,
        tw * 0.95,
        32,
        4,
        2,
        '#143a34',
        '#051110'
      );

      // Layered 3D conical pine/canopy tiers with sunlit left slopes & dark right depths
      for (let c = 0; c < 3; c++) {
        const tierY = ty - 14 + c * 18;
        const span = 22 + c * 9;
        drawExtrudedPyramid25D(
          ctx,
          x,
          tierY,
          span,
          span * 0.92,
          28 + c * 4,
          6,
          3,
          '#164e42',
          '#071b19',
          'rgba(110, 231, 183, 0.28)'
        );
      }
    }

    // 2.5D Extruded Mossy Stone Viaduct stretching through middle depth
    const bridgePeriod = 340;
    const bShift = camX * 0.21;
    const bStart = Math.floor(bShift / bridgePeriod) - 1;
    for (let i = 0; i < 3; i++) {
      const bx = (bStart + i) * bridgePeriod - bShift + 18;
      const by = 148 + yMid * 1.15;
      drawExtrudedViaduct25D(
        ctx,
        bx,
        by,
        196,
        78,
        4,
        8,
        6,
        '#102c2d',
        '#2b5e4d',
        '#061314',
        '#081b1c',
        'rgba(167, 243, 208, 0.42)'
      );
      // Swaying hanging emerald vines & glowing forest blossom lanterns beneath viaduct arches
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.52)';
      ctx.lineWidth = 1.1;
      for (let v = 0; v < 5; v++) {
        const vx = bx + 26 + v * 36;
        const sway = Math.sin(t * 1.7 + v + i) * 3.5;
        const vLen = 38 + (v % 2) * 10;
        ctx.beginPath();
        ctx.moveTo(vx, by + 7);
        ctx.quadraticCurveTo(vx + sway * 0.6, by + 24, vx + sway, by + vLen);
        ctx.stroke();
        if (v % 2 === 0) {
          ctx.fillStyle = 'rgba(190, 242, 100, 0.72)';
          ctx.beginPath();
          ctx.arc(vx + sway, by + vLen + 1.5, 1.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      // Shrine brazier atop viaduct terrace
      render3DFlameCore(ctx, bx + 98, by - 5, 3.0, t + i, '#34d399', '#ecfccb');
    }
  } else if (theme === 'ruins') {
    // World 2: Stepped 2.5D Sandstone Ziggurats + Extruded Obelisks + Desert Viaduct
    const zigPeriod = 230;
    const shift = camX * 0.14;
    const startIdx = Math.floor(shift / zigPeriod) - 1;
    for (let i = 0; i < 4; i++) {
      const idx = startIdx + i;
      const zx = idx * zigPeriod - shift + 16;
      const baseY = 216 + yMid;
      // 3-tier extruded 2.5D stepped ziggurat
      drawExtrudedBox25D(
        ctx,
        zx,
        baseY - 26,
        118,
        36,
        12,
        9,
        '#4b2126',
        '#9c4c2f',
        '#270f15',
        'rgba(253, 224, 71, 0.35)'
      );
      drawExtrudedBox25D(
        ctx,
        zx + 16,
        baseY - 52,
        86,
        26,
        10,
        7.5,
        '#57262a',
        '#b85c35',
        '#2c1117',
        'rgba(253, 224, 71, 0.4)'
      );
      drawExtrudedBox25D(
        ctx,
        zx + 34,
        baseY - 76,
        50,
        24,
        8,
        6,
        '#692f2e',
        '#d97736',
        '#36151c',
        'rgba(254, 240, 138, 0.5)'
      );

      // Central recessed staircase ramp
      ctx.fillStyle = '#7c382c';
      ctx.beginPath();
      ctx.moveTo(zx + 49, baseY - 76);
      ctx.lineTo(zx + 69, baseY - 76);
      ctx.lineTo(zx + 76, baseY);
      ctx.lineTo(zx + 42, baseY);
      ctx.closePath();
      ctx.fill();

      // Sun-altar flame core at summit
      render3DFlameCore(ctx, zx + 59 + 4, baseY - 82, 4.2, t + idx, '#f59e0b', '#fef08a');

      // Companion 2.5D Obelisk beside ziggurat
      const ox = zx + 150;
      const oh = 86 + (Math.abs(idx) % 2) * 20;
      drawExtrudedBox25D(
        ctx,
        ox,
        baseY - oh,
        16,
        oh + 12,
        6,
        4.5,
        '#592828',
        '#b85c35',
        '#2a1116',
        'rgba(253, 224, 71, 0.35)'
      );
      drawExtrudedPyramid25D(
        ctx,
        ox + 8,
        baseY - oh - 16,
        8,
        8,
        16,
        6,
        4.5,
        '#fef08a',
        '#b45309',
        'rgba(255,255,255,0.65)'
      );
      // Glowing carved rune strip
      ctx.fillStyle = `rgba(253, 224, 71, ${0.45 + 0.3 * Math.sin(t * 2.5 + idx)})`;
      ctx.fillRect(ox + 6.5, baseY - oh + 10, 2.5, oh * 0.52);
    }

    // Drifting golden sandstorm depth ribbons
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.24)';
    ctx.lineWidth = 1.1;
    for (let s = 0; s < 5; s++) {
      const sy = 135 + s * 20 + yMid;
      ctx.beginPath();
      for (let x = 0; x <= worldW; x += 24) {
        const yw = sy + Math.sin((x + t * 75 + s * 60) * 0.025) * 4;
        if (x === 0) ctx.moveTo(x, yw);
        else ctx.lineTo(x, yw);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme === 'caves') {
    // World 3: 2.5D Vault Arch Ribs + Stalactites/Stalagmites + Colossal 3D Crystals + Waterfalls
    const ribStep = 140;
    const rShift = camX * 0.13;
    const rStart = Math.floor(rShift / ribStep) - 1;
    for (let i = 0; i < 6; i++) {
      const rx = (rStart + i) * ribStep - rShift;
      // Overhead 2.5D basalt cavern rib curving into depth
      ctx.fillStyle = '#0d102b';
      ctx.beginPath();
      ctx.moveTo(rx - 14, -10);
      ctx.quadraticCurveTo(rx + 26, 78 + yMid, rx + 18, 225 + yMid);
      ctx.lineTo(rx + 2, 225 + yMid);
      ctx.quadraticCurveTo(rx + 8, 78 + yMid, rx - 28, -10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.22)';
      ctx.lineWidth = 0.8;
      ctx.stroke();
    }

    // 2.5D Ceiling Stalactites (left lit facet + right shadow facet)
    const stalStep = 44;
    const sShift = camX * 0.17;
    const sStart = Math.floor(sShift / stalStep) - 1;
    for (let i = 0; i < 14; i++) {
      const idx = sStart + i;
      const sx = idx * stalStep - sShift;
      const sh = 24 + ((Math.abs(idx) * 19) % 42);
      ctx.fillStyle = '#1b204d';
      ctx.beginPath();
      ctx.moveTo(sx - 9, 0);
      ctx.lineTo(sx, sh + yFar);
      ctx.lineTo(sx + 2, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#090b1f';
      ctx.beginPath();
      ctx.moveTo(sx + 2, 0);
      ctx.lineTo(sx, sh + yFar);
      ctx.lineTo(sx + 10, 0);
      ctx.closePath();
      ctx.fill();
    }

    // Colossal 2.5D Faceted Amethyst & Sapphire Crystal Clusters + Underground Waterfalls
    const crysStep = 98;
    const cShift = camX * 0.22;
    const cStart = Math.floor(cShift / crysStep) - 1;
    for (let i = 0; i < 8; i++) {
      const idx = cStart + i;
      const cx = idx * crysStep - cShift;
      const by = 226 + yMid;
      const isCyan = Math.abs(idx) % 2 === 0;
      const lit = isCyan ? '#bae6fd' : '#f3e8ff';
      const mid = isCyan ? '#38bdf8' : '#a855f7';
      const dark = isCyan ? '#0c4a6e' : '#3b0764';

      draw25DCrystalSpire(ctx, cx - 10, by, 13, 44 + (Math.abs(idx) % 3) * 10, -0.24, lit, mid, dark, 0.34);
      draw25DCrystalSpire(ctx, cx + 2, by, 18, 68 + (Math.abs(idx) % 2) * 16, 0.08, lit, mid, dark, 0.42);
      draw25DCrystalSpire(ctx, cx + 14, by, 11, 36 + (Math.abs(idx) % 3) * 8, 0.28, lit, mid, dark, 0.3);

      // Every 3rd cluster features a cascading bioluminescent waterfall + mist splash ellipse
      if (Math.abs(idx) % 3 === 1) {
        const wfX = cx + 42;
        const wfGrad = ctx.createLinearGradient(wfX, 82 + yMid, wfX, by);
        wfGrad.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
        wfGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.28)');
        wfGrad.addColorStop(1, 'rgba(224, 242, 254, 0.5)');
        ctx.fillStyle = wfGrad;
        ctx.fillRect(wfX - 4, 82 + yMid, 8, by - (82 + yMid));
        // Perspective splash ellipse
        ctx.strokeStyle = 'rgba(186, 230, 253, 0.48)';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        const pulse = (t * 14 + idx * 7) % 12;
        ctx.ellipse(wfX, by - 4, 7 + pulse, 2.2 + pulse * 0.22, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (theme === 'stronghold') {
    // World 4: 2.5D Obsidian Gothic Cathedrals + Demon-Guardian Colossus + Storm Lightning
    const catPeriod = 260;
    const shift = camX * 0.16;
    const startIdx = Math.floor(shift / catPeriod) - 1;

    for (let i = 0; i < 4; i++) {
      const idx = startIdx + i;
      const sx = idx * catPeriod - shift + 12;
      const by = 224 + yMid;

      // Extruded obsidian cathedral nave & flying buttresses
      drawExtrudedBox25D(
        ctx,
        sx,
        by - 108,
        54,
        118,
        14,
        10,
        '#250615',
        '#4c0519',
        '#110209',
        'rgba(251, 113, 133, 0.35)'
      );
      drawExtrudedPyramid25D(
        ctx,
        sx + 27,
        by - 154,
        28,
        27,
        46,
        14,
        10,
        '#4c0519',
        '#14020a',
        'rgba(253, 164, 175, 0.45)'
      );
      // Glowing crimson stained-glass lancet window inside cathedral front
      const wGrad = ctx.createLinearGradient(sx + 20, by - 92, sx + 20, by - 42);
      wGrad.addColorStop(0, '#ffe4e6');
      wGrad.addColorStop(0.5, '#f43f5e');
      wGrad.addColorStop(1, '#881337');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.moveTo(sx + 20, by - 44);
      ctx.lineTo(sx + 20, by - 78);
      ctx.arc(sx + 27, by - 78, 7, Math.PI, 0);
      ctx.lineTo(sx + 34, by - 44);
      ctx.closePath();
      ctx.fill();

      // Monumental 2.5D Horned Demon-Guardian Colossus Statue flanking tower
      const dx = sx + 128;
      drawExtrudedBox25D(
        ctx,
        dx - 22,
        by - 78,
        44,
        88,
        11,
        8,
        '#2d0818',
        '#590d22',
        '#14030b',
        'rgba(244, 63, 94, 0.32)'
      );
      // Chiseled horned helm
      drawExtrudedBox25D(
        ctx,
        dx - 13,
        by - 104,
        26,
        26,
        8,
        6,
        '#3a0a1e',
        '#6e112b',
        '#17030c'
      );
      // Twin curved 2.5D obsidian horns
      drawExtrudedPyramid25D(ctx, dx - 22, by - 126, 4, 9, 24, 5, 3, '#be123c', '#2a0410');
      drawExtrudedPyramid25D(ctx, dx + 22, by - 126, 9, 4, 24, 5, 3, '#9f1239', '#1b0209');
      // Glowing 3D demon eyes
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(dx - 8, by - 95, 5, 2.5);
      ctx.fillRect(dx + 3, by - 95, 5, 2.5);

      // Lava-lit chasm chains dropping from citadel rafters
      ctx.strokeStyle = '#4c0519';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx + 88, 0);
      ctx.lineTo(sx + 88 + Math.sin(t * 1.4 + idx) * 2.5, by - 42);
      ctx.stroke();
    }

    // Distant jagged crimson sky lightning
    if (Math.sin(t * 3.1) * Math.sin(t * 11.7) > 0.72) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 228, 230, 0.85)';
      ctx.lineWidth = 1.4;
      const lx = ((Math.floor(t * 4) * 137) % (worldW - 80)) + 40;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx - 14, 42);
      ctx.lineTo(lx + 10, 74);
      ctx.lineTo(lx - 8, 128);
      ctx.stroke();
      ctx.restore();
    }
  } else if (theme === 'yggdrasil') {
    // World 5: Colossal 3D World-Tree Trunks + Lush Tiered Canopies + Levitating 3D Amethyst Monoliths
    const trunkStep = 136;
    const shift = camX * 0.16;
    const startIdx = Math.floor(shift / trunkStep) - 1;
    for (let i = 0; i < 6; i++) {
      const idx = startIdx + i;
      const x = idx * trunkStep - shift;
      const sway = Math.sin(t * 0.7 + idx) * 2;
      const tw = 24 + (Math.abs(idx) % 2) * 8;

      // Cylindrical 3D shaded bark trunk
      const tGrad = ctx.createLinearGradient(x - tw * 0.5, 0, x + tw * 0.5, 0);
      tGrad.addColorStop(0, '#1e4a3b');
      tGrad.addColorStop(0.4, '#13302b');
      tGrad.addColorStop(1, '#071416');
      ctx.fillStyle = tGrad;
      ctx.fillRect(x - tw * 0.5, 16 + yMid * 0.6, tw, worldH);

      // Sweeping 2.5D curved canopy boughs + volumetric dome clusters
      ctx.fillStyle = '#143f35';
      ctx.beginPath();
      ctx.ellipse(x + sway - 16, 48 + yMid * 0.7, 46, 20, -0.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0c2924';
      ctx.beginPath();
      ctx.ellipse(x + sway + 18, 56 + yMid * 0.7, 44, 19, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.25)';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.arc(x + sway - 16, 48 + yMid * 0.7, 36, Math.PI * 1.05, Math.PI * 1.75);
      ctx.stroke();

      // Levitating 3D Faceted Amethyst Crystal Monoliths between giant trunks
      const bob = Math.sin(t * 1.6 + idx * 1.9) * 5;
      const mx = x + trunkStep * 0.5;
      const my = 128 + bob + yMid;
      draw25DCrystalSpire(ctx, mx, my + 16, 13, 34, 0.04, '#fae8ff', '#a855f7', '#3b0764', 0.4);
      // Inverted bottom crystal pyramid
      ctx.fillStyle = '#581c87';
      ctx.beginPath();
      ctx.moveTo(mx - 6, my + 16);
      ctx.lineTo(mx + 6, my + 16);
      ctx.lineTo(mx, my + 30);
      ctx.closePath();
      ctx.fill();
      render3DCrystalParticle(ctx, mx - 14, my - 4, 3.2, t, idx, '#6ee7b7');
      render3DCrystalParticle(ctx, mx + 14, my + 2, 2.8, t, idx + 2, '#e879f9');
    }
  } else if (theme === 'alchemy_lab') {
    // World 6: Vaulted 2.5D Lab Bays + 3D Cylindrical Glass Alchemy Vats + Leviathan Ribcage Arches
    const bayStep = 148;
    const shift = camX * 0.16;
    const startIdx = Math.floor(shift / bayStep) - 1;

    for (let i = 0; i < 6; i++) {
      const idx = startIdx + i;
      const bx = idx * bayStep - shift;
      const by = 224 + yMid;

      // Extruded stone lab pier
      drawExtrudedBox25D(
        ctx,
        bx,
        42 + yMid,
        20,
        190,
        9,
        6,
        '#141845',
        '#312e81',
        '#090b24',
        'rgba(165, 180, 252, 0.25)'
      );

      // Colossal 2.5D Glass Cylindrical Alembic Vat
      const vx = bx + 78;
      const vw = 34;
      const vh = 96;
      const vy = by - vh;
      // Cylindrical glass reflection body
      const glassGrad = ctx.createLinearGradient(vx - vw * 0.5, 0, vx + vw * 0.5, 0);
      glassGrad.addColorStop(0, 'rgba(165, 180, 252, 0.28)');
      glassGrad.addColorStop(0.28, 'rgba(255, 255, 255, 0.22)');
      glassGrad.addColorStop(0.7, 'rgba(79, 70, 229, 0.18)');
      glassGrad.addColorStop(1, 'rgba(15, 23, 42, 0.4)');
      ctx.fillStyle = glassGrad;
      ctx.fillRect(vx - vw * 0.5, vy, vw, vh);

      // Glowing magenta-indigo elixir inside vat with 3D top meniscus ellipse
      const levelY = vy + 24 + Math.sin(t * 1.4 + idx) * 3;
      const liqGrad = ctx.createLinearGradient(vx - vw * 0.44, 0, vx + vw * 0.44, 0);
      liqGrad.addColorStop(0, 'rgba(232, 121, 249, 0.62)');
      liqGrad.addColorStop(0.4, 'rgba(217, 70, 239, 0.42)');
      liqGrad.addColorStop(1, 'rgba(88, 28, 135, 0.72)');
      ctx.fillStyle = liqGrad;
      ctx.fillRect(vx - vw * 0.44, levelY, vw * 0.88, by - levelY - 12);

      // Meniscus ellipse
      ctx.fillStyle = 'rgba(250, 232, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(vx, levelY, vw * 0.44, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();

      // Extruded brass vat cap & base pedestal
      drawExtrudedBox25D(ctx, vx - vw * 0.58, vy - 8, vw * 1.16, 8, 6, 4.5, '#312e81', '#818cf8', '#1e1b4b');
      drawExtrudedBox25D(ctx, vx - vw * 0.62, by - 12, vw * 1.24, 12, 7, 5, '#1e1b4b', '#6366f1', '#0f0e29');

      // Rising glowing 3D bubbles inside vat
      for (let b = 0; b < 3; b++) {
        const bFrac = ((t * 0.32 + b * 0.33 + idx * 0.17) % 1);
        const bY = by - 16 - bFrac * (by - 16 - levelY);
        const bX = vx + Math.sin(t * 3 + b * 2) * 6;
        ctx.fillStyle = 'rgba(250, 232, 255, 0.8)';
        ctx.beginPath();
        ctx.arc(bX, bY, 1.8 - b * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      // Copper-arcane glowing conduit pipe connecting bays
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(vx + vw * 0.5, vy + 24);
      ctx.quadraticCurveTo(vx + 56, vy + 40, bx + bayStep, vy + 22);
      ctx.stroke();

      // 2.5D Curved Leviathan Ribcage arch wrapping vaulted lab depth
      ctx.save();
      ctx.strokeStyle = 'rgba(129, 140, 248, 0.24)';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.arc(bx + 78, 138 + yMid, 58, Math.PI * 0.78, Math.PI * 1.62);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(224, 231, 255, 0.2)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(bx + 77, 137 + yMid, 59, Math.PI * 0.85, Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
    }
  } else if (theme === 'clocktower') {
    // World 7: True 2.5D Extruded Brass Gears + Swinging Brass Pendulums + Gothic Clock Spires
    const gearSpecs = [
      { baseX: 74, y: 122, r: 34, teeth: 12, speed: 0.42, pSpeed: 0.12 },
      { baseX: 130, y: 152, r: 24, teeth: 9, speed: -0.62, pSpeed: 0.12 },
      { baseX: 256, y: 112, r: 42, teeth: 14, speed: 0.3, pSpeed: 0.14 },
      { baseX: 320, y: 148, r: 28, teeth: 10, speed: -0.5, pSpeed: 0.14 },
      { baseX: 432, y: 128, r: 36, teeth: 12, speed: 0.38, pSpeed: 0.13 },
    ];

    // Background 2.5D Gothic clock spires
    const spStep = 190;
    const sShift = camX * 0.11;
    const sStart = Math.floor(sShift / spStep) - 1;
    for (let i = 0; i < 4; i++) {
      const sx = (sStart + i) * spStep - sShift + 30;
      const by = 228 + yMid;
      drawExtrudedBox25D(ctx, sx, by - 120, 42, 130, 11, 8, '#171d38', '#334155', '#0a0d1c');
      drawExtrudedPyramid25D(ctx, sx + 21, by - 162, 22, 21, 42, 11, 8, '#3b2c1a', '#0f1326', 'rgba(251,191,36,0.35)');
    }

    // Swinging 2.5D extruded heavy brass pendulums
    const pShift = camX * 0.15;
    for (let i = 0; i < 3; i++) {
      const px = ((i * 175 + 90 - pShift) % (worldW + 120) + (worldW + 120)) % (worldW + 120) - 60;
      const pivotY = 24 + yFar;
      const armLen = 136;
      const ang = Math.sin(t * 1.45 + i * 1.2) * 0.24;
      const bobX = px + Math.sin(ang) * armLen;
      const bobY = pivotY + Math.cos(ang) * armLen;

      ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(px, pivotY);
      ctx.lineTo(bobX, bobY);
      ctx.stroke();

      // Extruded pendulum bob cylinder
      ctx.fillStyle = '#78350f';
      ctx.beginPath();
      ctx.arc(bobX + 4, bobY - 3, 12, 0, Math.PI * 2);
      ctx.fill();
      const bobGrad = ctx.createRadialGradient(bobX - 3, bobY - 3, 2, bobX, bobY, 12);
      bobGrad.addColorStop(0, '#fef08a');
      bobGrad.addColorStop(0.55, '#d97706');
      bobGrad.addColorStop(1, '#78350f');
      ctx.fillStyle = bobGrad;
      ctx.beginPath();
      ctx.arc(bobX, bobY, 12, 0, Math.PI * 2);
      ctx.fill();
    }

    // True 2.5D Extruded Interlocking Brass Gears + Astral Clock Dial Ring
    for (let i = 0; i < gearSpecs.length; i++) {
      const g = gearSpecs[i];
      const wrapW = worldW + 120;
      const gx = ((g.baseX - camX * g.pSpeed) % wrapW + wrapW) % wrapW - 60;
      const gy = g.y + yMid;
      if (i % 2 === 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.18)';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.arc(gx, gy, g.r + 12, 0, Math.PI * 2);
        ctx.stroke();
        // Rotating clock hand inside major dial
        const handAng = t * g.speed * 0.45 + i;
        ctx.beginPath();
        ctx.moveTo(gx, gy);
        ctx.lineTo(gx + Math.cos(handAng) * (g.r + 9), gy + Math.sin(handAng) * (g.r + 9));
        ctx.stroke();
        ctx.restore();
      }
      drawExtrudedGear25D(
        ctx,
        gx,
        gy,
        g.r,
        g.teeth,
        t * g.speed + i,
        6.5,
        5,
        i % 2 === 0 ? '#b47420' : '#854d16',
        '#3d2009',
        'rgba(254, 240, 138, 0.6)'
      );
    }
  } else if (theme === 'necropolis') {
    // World 8: 2.5D Stone Mausoleums + Perspective Gravestone Rows + Caged Green Skull Lanterns
    const mausStep = 148;
    const shift = camX * 0.16;
    const startIdx = Math.floor(shift / mausStep) - 1;

    for (let i = 0; i < 6; i++) {
      const idx = startIdx + i;
      const mx = idx * mausStep - shift;
      const by = 224 + yMid;

      // 2.5D Mausoleum stone body + pitched slate roof
      drawExtrudedBox25D(
        ctx,
        mx,
        by - 62,
        56,
        72,
        12,
        9,
        '#142224',
        '#294745',
        '#081012',
        'rgba(163, 230, 53, 0.25)'
      );
      drawExtrudedPyramid25D(
        ctx,
        mx + 28,
        by - 88,
        30,
        29,
        26,
        12,
        9,
        '#1e3b38',
        '#0a1617',
        'rgba(163, 230, 53, 0.35)'
      );

      // Glowing toxic green recessed crypt doorway
      const doorGrad = ctx.createLinearGradient(mx + 20, by - 40, mx + 20, by);
      doorGrad.addColorStop(0, '#d9f99d');
      doorGrad.addColorStop(0.5, '#65a30d');
      doorGrad.addColorStop(1, '#1a2e05');
      ctx.fillStyle = doorGrad;
      ctx.beginPath();
      ctx.moveTo(mx + 20, by);
      ctx.lineTo(mx + 20, by - 32);
      ctx.arc(mx + 28, by - 32, 8, Math.PI, 0);
      ctx.lineTo(mx + 36, by);
      ctx.closePath();
      ctx.fill();

      // Perspective 2.5D monolith & spire row beside mausoleum
      for (let g = 0; g < 3; g++) {
        const gx = mx + 76 + g * 19;
        const gh = 22 - g * 3;
        drawExtrudedBox25D(ctx, gx, by - gh, 10 - g, gh + 8, 4, 3, '#172b2a', '#365e53', '#091213');
      }

      // Floating 2.5D caged skull-lantern with toxic green 3D core
      const lx = mx + 92;
      const ly = 110 + Math.sin(t * 2 + idx) * 5 + yMid;
      ctx.strokeStyle = '#334155';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, 0);
      ctx.lineTo(lx, ly - 8);
      ctx.stroke();
      drawExtrudedBox25D(ctx, lx - 6, ly - 7, 12, 14, 4, 3, 'rgba(15, 23, 42, 0.72)', '#475569', '#090e1a');
      render3DFlameCore(ctx, lx, ly, 3.6, t + idx, '#84cc16', '#ecfccb');
    }
  } else if (theme === 'armada') {
    // World 9: Multi-Plane 2.5D Rolling Ocean Swells + 2.5D Dread Galleons + Harbor Towers + Storm Rain
    // Distant rock-hewn harbor fortresses
    const fortStep = 260;
    const fShift = camX * 0.1;
    const fStart = Math.floor(fShift / fortStep) - 1;
    for (let i = 0; i < 4; i++) {
      const fx = (fStart + i) * fortStep - fShift + 20;
      const fy = 188 + yMid * 0.65;
      drawExtrudedBox25D(ctx, fx, fy - 56, 36, 66, 9, 6.5, '#132145', '#283d70', '#091129');
      drawExtrudedBox25D(ctx, fx - 5, fy - 64, 46, 8, 9, 6.5, '#1b2c59', '#38bdf8', '#0b1430');
      if (i % 2 === 1) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sw = Math.sin(t * 0.9 + i) * 32;
        ctx.fillStyle = 'rgba(186, 230, 253, 0.14)';
        ctx.beginPath();
        ctx.moveTo(fx + 18, fy - 66);
        ctx.lineTo(fx + 140 + sw, fy - 110);
        ctx.lineTo(fx + 150 + sw, fy - 82);
        ctx.closePath();
        ctx.fill();
        render3DFlameCore(ctx, fx + 18, fy - 69, 3.2, t + i, '#38bdf8', '#e0f2fe');
        ctx.restore();
      }
    }

    // Back ocean plane + moonlight specular reflection track
    const seaTop = 178 + yMid;
    const seaGrad = ctx.createLinearGradient(0, seaTop, 0, worldH);
    seaGrad.addColorStop(0, '#0f234d');
    seaGrad.addColorStop(0.55, '#091533');
    seaGrad.addColorStop(1, '#040a1c');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, seaTop, worldW, worldH - seaTop);

    // Moonlight reflection shimmer column on waves
    for (let r = 0; r < 8; r++) {
      const ry = seaTop + 5 + r * 9;
      const rw = 16 + r * 4.5;
      const rx = celX + Math.sin(t * 2.5 + r) * 5;
      ctx.fillStyle = `rgba(186, 230, 253, ${0.26 - r * 0.024})`;
      ctx.fillRect(rx - rw * 0.5, ry, rw, 2);
    }

    // 2.5D Dread Galleon ships rolling on swells
    const shipStep = 225;
    const sShift = camX * 0.18 + t * 8;
    const sStart = Math.floor(sShift / shipStep) - 1;
    for (let i = 0; i < 4; i++) {
      const idx = sStart + i;
      const sx = idx * shipStep - sShift + 45;
      const bob = Math.sin(t * 1.9 + idx * 1.7) * 3.2;
      const roll = Math.sin(t * 1.6 + idx * 1.7) * 0.045;
      const sy = 186 + yMid + bob;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(roll);

      // 2.5D extruded galleon hull (front plank side + oblique stern/deck)
      ctx.fillStyle = '#0b132b';
      ctx.beginPath();
      ctx.moveTo(-42, -8);
      ctx.lineTo(44, -10);
      ctx.lineTo(54, -22);
      ctx.lineTo(36, 12);
      ctx.lineTo(-30, 12);
      ctx.closePath();
      ctx.fill();

      // Lit upper deck rail + crimson lantern at stern
      ctx.fillStyle = '#334155';
      ctx.fillRect(-40, -11, 84, 3);
      render3DFlameCore(ctx, -38, -16, 2.8, t + idx, '#f43f5e', '#ffe4e6');

      // Twin rigged masts + 3/4 perspective billowing curved sails
      for (const mx of [-14, 14]) {
        ctx.fillStyle = '#1e293b';
        ctx.fillRect(mx - 1.5, -62, 3, 52);
        // Dark side sail fold + front billowing canvas
        ctx.fillStyle = '#132040';
        ctx.beginPath();
        ctx.moveTo(mx + 2, -56);
        ctx.quadraticCurveTo(mx + 24, -38, mx + 20, -18);
        ctx.lineTo(mx + 2, -20);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#253969';
        ctx.beginPath();
        ctx.moveTo(mx - 12, -54);
        ctx.quadraticCurveTo(mx + 14, -36, mx + 8, -18);
        ctx.lineTo(mx - 12, -20);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Layered foreground 2.5D ocean wave ridges with cyan foam crests
    for (let layer = 0; layer < 2; layer++) {
      const wy = 198 + layer * 16 + yMid;
      const spd = 0.22 + layer * 0.08;
      ctx.fillStyle = layer === 0 ? '#09183a' : '#050e24';
      ctx.beginPath();
      ctx.moveTo(0, worldH);
      for (let x = 0; x <= worldW; x += 14) {
        const yw = wy + Math.sin((x + camX * spd + t * (28 + layer * 14)) * 0.055) * 4.5;
        ctx.lineTo(x, yw);
      }
      ctx.lineTo(worldW, worldH);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.36)';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    // Slanted storm rain streaks
    ctx.save();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.24)';
    ctx.lineWidth = 0.7;
    for (let r = 0; r < 24; r++) {
      const rx = ((r * 41 + t * 140) % (worldW + 40)) - 20;
      const ry = ((r * 29 + t * 240) % worldH);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 14);
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme === 'sanctum') {
    // World 10: Monumental 2.5D Golden Pyramids + Hovering 3D Capstones + Turquoise Sandstone Colonnades
    const pyrStep = 245;
    const shift = camX * 0.14;
    const startIdx = Math.floor(shift / pyrStep) - 1;

    for (let i = 0; i < 4; i++) {
      const idx = startIdx + i;
      const px = idx * pyrStep - shift + 72;
      const by = 212 + yMid;

      // Grand 2-face 2.5D Golden Pyramid
      const leftGrad = ctx.createLinearGradient(px - 75, by - 115, px, by);
      leftGrad.addColorStop(0, '#fef08a');
      leftGrad.addColorStop(0.45, '#d97706');
      leftGrad.addColorStop(1, '#7c2d12');

      const rightGrad = ctx.createLinearGradient(px, by - 115, px + 88, by);
      rightGrad.addColorStop(0, '#7c2d12');
      rightGrad.addColorStop(1, '#290d0a');

      drawExtrudedPyramid25D(
        ctx,
        px,
        by - 104,
        74,
        78,
        104,
        14,
        8,
        leftGrad,
        rightGrad,
        'rgba(254, 240, 138, 0.65)'
      );

      // Hovering glowing 3D Pyramidion Capstone above apex
      const capBob = Math.sin(t * 2 + idx) * 3.5;
      drawExtrudedPyramid25D(
        ctx,
        px,
        by - 128 + capBob,
        11,
        11,
        16,
        3,
        2,
        '#ffffff',
        '#f59e0b',
        'rgba(255,255,255,0.85)'
      );

      // Foreground 2.5D Sandstone Colonnade Gallery with teal turquoise inlaid trim + Solar Sky Pillar Beam
      const colX = px + 84;
      drawExtrudedViaduct25D(
        ctx,
        colX,
        by - 56,
        96,
        62,
        3,
        8,
        5,
        '#692919',
        '#d97706',
        '#2b0d0a',
        '#3d1510',
        'rgba(45, 212, 191, 0.55)'
      );
      ctx.fillStyle = 'rgba(254, 240, 138, 0.09)';
      ctx.fillRect(px - 2, 0, 4, by - 128 + capBob);
    }
  } else if (theme === 'secret') {
    // World 11 ('secret'): Celestial Astral Sanctum (ZERO PINK! Gold, ivory marble, cyan starlight; NEVER rendered in hell_*!)
    // Multi-layered swaying aurora ribbons
    ctx.save();
    for (let r = 0; r < 2; r++) {
      ctx.beginPath();
      for (let x = 0; x <= worldW; x += 18) {
        const y =
          (r === 0 ? 52 : 76) +
          yFar +
          Math.sin((x + camX * 0.08 + t * 24 + r * 80) * 0.025) * 10;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = r === 0 ? 'rgba(125, 211, 252, 0.34)' : 'rgba(253, 224, 71, 0.24)';
      ctx.lineWidth = r === 0 ? 6 : 4;
      ctx.stroke();
    }
    ctx.restore();

    // Floating 2.5D/3D Marble Sky Islands with miniature temples & starlight waterfalls
    const islStep = 175;
    const shift = camX * 0.18;
    const startIdx = Math.floor(shift / islStep) - 1;
    for (let i = 0; i < 5; i++) {
      const idx = startIdx + i;
      const ix = idx * islStep - shift + 30;
      const bob = Math.sin(t * 1.15 + idx * 1.6) * 3.5;
      const iy = 126 + (Math.abs(idx) % 3) * 20 + bob + yMid;
      const iw = 68 + (Math.abs(idx) % 2) * 20;

      // Multi-faceted conical crystal-rock island underside (lit left cliff + shadowed right cliff)
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(ix, iy + 6);
      ctx.lineTo(ix + iw * 0.44, iy + 6);
      ctx.lineTo(ix + iw * 0.48, iy + 42);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(ix + iw * 0.44, iy + 6);
      ctx.lineTo(ix + iw + 8, iy + 1);
      ctx.lineTo(ix + iw * 0.48, iy + 42);
      ctx.closePath();
      ctx.fill();

      // Extruded ivory marble deck on top of floating island
      drawExtrudedBox25D(
        ctx,
        ix,
        iy,
        iw,
        7,
        9,
        6,
        '#cbd5e1',
        '#ffffff',
        '#64748b',
        'rgba(253, 224, 71, 0.7)'
      );

      // Miniature 2.5D Marble Temple & fluted pillars atop island
      const tx = ix + iw * 0.22;
      drawExtrudedBox25D(ctx, tx, iy - 22, 6, 22, 3, 2, '#e2e8f0', '#ffffff', '#64748b');
      drawExtrudedBox25D(ctx, tx + 24, iy - 22, 6, 22, 3, 2, '#e2e8f0', '#ffffff', '#64748b');
      drawExtrudedBox25D(ctx, tx - 3, iy - 26, 36, 4, 4, 3, '#fde047', '#fef9c3', '#ca8a04');
      drawExtrudedPyramid25D(ctx, tx + 15, iy - 38, 17, 17, 12, 4, 3, '#ffffff', '#94a3b8');

      // Cascading starlight waterfall plunging off the island cliff + Golden Astrolabe Ring
      const wfX = ix + iw * 0.72;
      const wfGrad = ctx.createLinearGradient(wfX, iy + 6, wfX, worldH);
      wfGrad.addColorStop(0, 'rgba(224, 242, 254, 0.62)');
      wfGrad.addColorStop(0.5, 'rgba(125, 211, 252, 0.26)');
      wfGrad.addColorStop(1, 'rgba(125, 211, 252, 0)');
      ctx.fillStyle = wfGrad;
      ctx.fillRect(wfX - 3, iy + 6, 6, worldH - iy);

      ctx.save();
      ctx.translate(tx + 15, iy - 42);
      ctx.scale(1, 0.38);
      ctx.rotate(t * 0.4 + idx);
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  // =========================================================================
  // 4b. Phase 2: The Hell 11 Distinct Volcanic/Abyssal 2.5D Vistas (Zero White / Zero Crosses!)
  // =========================================================================
  if (theme.startsWith('hell_')) {
    const step = 168;
    const shift = camX * 0.16;
    const startIdx = Math.floor(shift / step) - 1;
    for (let i = 0; i < 6; i++) {
      const idx = startIdx + i;
      const bx = idx * step - shift + 16;
      const by = 222 + yMid;

      if (theme === 'hell_brimstone') {
        // Hell I: Jagged Sulfur Volcano Calderas, Smoke Plumes & Bubbling Magma Rivers
        const vh = 86 + (Math.abs(idx * 17) % 36);
        drawExtrudedPyramid25D(ctx, bx + 44, by - vh, 46, 52, vh, 8, 5, '#431407', '#140402', 'rgba(251, 146, 60, 0.48)');
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.ellipse(bx + 44, by - vh + 4, 11, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        // Animated rising sulfur steam puffs above caldera
        for (let sm = 0; sm < 3; sm++) {
          const cyc = (t * 0.35 + sm * 0.33 + idx * 0.19) % 1;
          ctx.fillStyle = `rgba(120, 53, 15, ${(1 - cyc) * 0.48})`;
          ctx.beginPath();
          ctx.arc(bx + 44 - cyc * 14, by - vh - cyc * 32, 6 + cyc * 11, 0, Math.PI * 2);
          ctx.fill();
        }
        // Animated multi-layer tapered magma cascade with scrolling hot veins
        const lg = ctx.createLinearGradient(bx + 39, by - vh + 6, bx + 39, worldH);
        lg.addColorStop(0, '#fde047');
        lg.addColorStop(0.32, '#f97316');
        lg.addColorStop(0.78, '#dc2626');
        lg.addColorStop(1, 'rgba(153, 27, 27, 0.35)');
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.moveTo(bx + 40, by - vh + 6);
        ctx.lineTo(bx + 48, by - vh + 6);
        ctx.quadraticCurveTo(bx + 51, by - vh * 0.3, bx + 53, worldH);
        ctx.lineTo(bx + 35, worldH);
        ctx.quadraticCurveTo(bx + 38, by - vh * 0.3, bx + 40, by - vh + 6);
        ctx.closePath();
        ctx.fill();
        // Scrolling incandescent lava streaks falling inside the stream
        ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
        for (let lv = 0; lv < 4; lv++) {
          const drop = ((t * 0.75 + lv * 0.25 + idx * 0.13) % 1);
          const ly = by - vh + 8 + drop * (worldH - (by - vh + 12));
          ctx.fillRect(bx + 41 + (lv % 2) * 3.2, ly, 2.2, 12);
        }
        drawExtrudedPyramid25D(ctx, bx + 114, by - 58, 26, 28, 58, 7, 4, '#7c2d12', '#1f0904', 'rgba(253, 224, 71, 0.28)');
      } else if (theme === 'hell_ash') {
        // Hell II: Shattered Cinder Viaduct Arches, Cracked Ash Obelisks & Swirling Wind-Ash Streaks
        drawExtrudedViaduct25D(ctx, bx, 168 + yMid, 148, 56, 3, 6, 4, '#18181b', '#3f3f46', '#09090b', '#0f0f14', 'rgba(251, 146, 60, 0.35)');
        const ah = 98 + (Math.abs(idx * 23) % 34);
        drawExtrudedBox25D(ctx, bx + 14, by - ah, 26, ah, 8, 5, '#27272a', '#71717a', '#09090b', '#fb923c');
        // Glowing fissure rune carved down obelisk
        ctx.fillStyle = `rgba(251, 146, 60, ${0.45 + 0.35 * Math.sin(t * 3 + idx)})`;
        ctx.fillRect(bx + 25, by - ah + 16, 3.5, ah * 0.56);
        drawExtrudedBox25D(ctx, bx + 64, by - 68, 22, 68, 6, 4, '#3f3f46', '#9ca3af', '#09090b', '#f43f5e');
        render3DFlameCore(ctx, bx + 75, by - 73, 4.6, t + idx, '#f97316', '#fde047', true);
        // Wind-blown drifting cinder wisps
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.32)';
        ctx.lineWidth = 1.2;
        for (let s = 0; s < 4; s++) {
          const sx = bx + ((t * 58 + s * 38) % 145);
          const sy = 68 + s * 34 + Math.sin(t * 2 + s) * 6;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.lineTo(sx - 26, sy + 9);
          ctx.stroke();
        }
      } else if (theme === 'hell_crimson') {
        // Hell III: Monumental Crimson Blood Colosseum Arches + Flowing Blood-Magma Cascades & War Banners
        drawExtrudedViaduct25D(ctx, bx, 142 + yMid, 154, 86, 3, 7, 5, '#4c0519', '#9f1239', '#1a0207', '#120206', 'rgba(251, 113, 133, 0.45)');
        drawExtrudedBox25D(ctx, bx + 12, 84 + yMid, 24, 58, 7, 4, '#881337', '#f43f5e', '#1a0207', '#fde047');
        // Animated tattered crimson arena war pennant
        const wave = Math.sin(t * 3.1 + idx) * 4;
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.moveTo(bx + 24, 96 + yMid);
        ctx.lineTo(bx + 46 + wave, 106 + yMid);
        ctx.lineTo(bx + 24, 122 + yMid);
        ctx.closePath();
        ctx.fill();
        render3DFlameCore(ctx, bx + 24, 78 + yMid, 4.8, t + idx, '#e11d48', '#fde047', true);
        // Animated tapered crimson blood-magma cascade pouring from central viaduct arch
        const bgGrad = ctx.createLinearGradient(bx + 82, 166 + yMid, bx + 82, worldH);
        bgGrad.addColorStop(0, '#fb7185');
        bgGrad.addColorStop(0.45, '#e11d48');
        bgGrad.addColorStop(1, 'rgba(136, 19, 55, 0.28)');
        ctx.fillStyle = bgGrad;
        ctx.beginPath();
        ctx.moveTo(bx + 78, 166 + yMid);
        ctx.lineTo(bx + 86, 166 + yMid);
        ctx.quadraticCurveTo(bx + 89, 200 + yMid * 0.5, bx + 91, worldH);
        ctx.lineTo(bx + 73, worldH);
        ctx.quadraticCurveTo(bx + 75, 200 + yMid * 0.5, bx + 78, 166 + yMid);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = 'rgba(253, 164, 175, 0.65)';
        for (let lv = 0; lv < 3; lv++) {
          const drop = ((t * 0.8 + lv * 0.33 + idx * 0.17) % 1);
          ctx.fillRect(bx + 80 + (lv % 2) * 2.6, 168 + yMid + drop * (worldH - 170), 2, 10);
        }
      } else if (theme === 'hell_void') {
        // Hell IV: Floating Abyssal Crags + Shattered Void Shards + Rotating Dimensional Violet Rift Portals
        const bob = Math.sin(t * 1.5 + idx * 1.4) * 7;
        drawExtrudedBox25D(ctx, bx + 16, 126 + bob + yMid, 54, 16, 8, 5, '#2e1065', '#9333ea', '#090314', '#d8b4fe');
        drawExtrudedPyramid25D(ctx, bx + 43, 142 + bob + yMid, 24, 24, 30, 6, 4, '#4c1d95', '#090314');
        draw25DCrystalSpire(ctx, bx + 43, 126 + bob + yMid, 12, 34, -0.08, '#e879f9', '#9333ea', '#1e0842');
        // Rotating Abyssal Portal Rift
        ctx.save();
        ctx.translate(bx + 114, 102 - bob * 0.6 + yMid);
        ctx.rotate(t * 0.65 + idx);
        ctx.fillStyle = '#090212';
        ctx.beginPath();
        ctx.ellipse(0, 0, 18, 8, 0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 12, 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#f43f5e';
        ctx.beginPath();
        ctx.ellipse(0, 0, 17, 7.5, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else if (theme === 'hell_magma') {
        // Hell V: Twin Basalt Cliffs & Animated Sculpted Golden Lava Falls + Molten Geyser Plumes
        drawExtrudedBox25D(ctx, bx + 4, 94 + yMid, 38, 130, 10, 6, '#451a03', '#b45309', '#120401', '#fbbf24');
        drawExtrudedBox25D(ctx, bx + 84, 112 + yMid, 36, 112, 9, 5, '#451a03', '#d97706', '#120401', '#fde047');
        for (const lx of [bx + 21, bx + 100]) {
          const mg = ctx.createLinearGradient(lx, 102 + yMid, lx, worldH);
          mg.addColorStop(0, '#fde047');
          mg.addColorStop(0.42, '#f97316');
          mg.addColorStop(0.85, '#dc2626');
          mg.addColorStop(1, '#991b1b');
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.moveTo(lx - 5, 102 + yMid);
          ctx.lineTo(lx + 5, 102 + yMid);
          ctx.quadraticCurveTo(lx + 9, 165 + yMid * 0.5, lx + 11, worldH);
          ctx.lineTo(lx - 11, worldH);
          ctx.quadraticCurveTo(lx - 9, 165 + yMid * 0.5, lx - 5, 102 + yMid);
          ctx.closePath();
          ctx.fill();
          // Falling incandescent lava ribbons & dark basalt slag streaks
          for (let lv = 0; lv < 4; lv++) {
            const drop = ((t * 0.85 + lv * 0.25 + lx * 0.01) % 1);
            const ly = 104 + yMid + drop * (worldH - 110);
            ctx.fillStyle = lv % 2 === 0 ? 'rgba(254, 240, 138, 0.82)' : 'rgba(69, 10, 10, 0.48)';
            ctx.fillRect(lx - 4 + (lv % 3) * 3, ly, 2.4, 14);
          }
        }
        const gJet = 18 + Math.abs(Math.sin(t * 2.8 + idx)) * 32;
        ctx.fillStyle = 'rgba(253, 224, 71, 0.72)';
        ctx.beginPath();
        ctx.ellipse(bx + 62, worldH - gJet, 7, gJet, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (theme === 'hell_chains') {
        // Hell VI: Iron Scaffold Towers + Giant Sky-Chains Descending from Orbit + Swinging Iron Smelter Cages
        drawExtrudedBox25D(ctx, bx + 54, 96 + yMid, 24, 128, 7, 4, '#1e293b', '#475569', '#090c12', '#f97316');
        for (let c = 0; c < 2; c++) {
          const chX = bx + 28 + c * 74;
          const sway = Math.sin(t * 1.35 + idx + c) * 6;
          for (let ly = 0; ly < 156; ly += 14) {
            const lx = chX + (ly / 156) * sway;
            ctx.strokeStyle = ly % 28 === 0 ? '#94a3b8' : '#475569';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.ellipse(lx, ly, 4.5, 8, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          drawExtrudedBox25D(ctx, chX + sway - 16, 146 + yMid, 32, 36, 7, 4, '#334155', '#64748b', '#090d14', '#f97316');
          ctx.fillStyle = `rgba(251, 146, 60, ${0.65 + 0.35 * Math.sin(t * 5 + c)})`;
          ctx.fillRect(chX + sway - 9, 156 + yMid, 18, 14);
        }
      } else if (theme === 'hell_forge') {
        // Hell VII: Twin Meshing Spinning Brass Hellforge Cogs + Blast Furnace Chimneys + Molten Vats
        const gx = bx + 52;
        const gy = 132 + yMid;
        ctx.save();
        ctx.translate(gx, gy);
        ctx.rotate(t * (idx % 2 === 0 ? 0.65 : -0.5));
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.arc(0, 0, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        for (let tooth = 0; tooth < 8; tooth++) {
          const ang = (tooth * Math.PI) / 4;
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(Math.cos(ang) * 35 - 4, Math.sin(ang) * 35 - 4, 8, 8);
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang) * 34, Math.sin(ang) * 34);
          ctx.stroke();
        }
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        // Secondary meshing pinion gear
        ctx.save();
        ctx.translate(gx + 40, gy + 24);
        ctx.rotate(-t * (idx % 2 === 0 ? 1.1 : -0.9));
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        drawExtrudedBox25D(ctx, bx + 106, 110 + yMid, 24, 112, 8, 5, '#452a19', '#f59e0b', '#0f0703', '#fde047');
        render3DFlameCore(ctx, bx + 118, 104 + yMid, 5.4, t + idx, '#f97316', '#fde047', true);
      } else if (theme === 'hell_nightmare') {
        // Hell VIII: Twisted Violet Nightmare Arches + Floating Blinking Demon Eye-Monoliths
        drawExtrudedViaduct25D(ctx, bx + 6, 154 + yMid, 146, 70, 2, 6, 4, '#2e0b38', '#9d174d', '#0d0112', '#1a0321', 'rgba(240, 171, 252, 0.36)');
        const nh = 98 + (Math.abs(idx * 19) % 44);
        drawExtrudedPyramid25D(ctx, bx + 34, by - nh, 22, 22, nh, 7, 4, '#701a75', '#0d0112', '#f0abfc');
        const bob = Math.sin(t * 2 + idx) * 6;
        draw25DCrystalSpire(ctx, bx + 100, 126 + bob + yMid, 13, 34, 0.18, '#f0abfc', '#c026d3', '#3b0764');
        const eyeOpen = 2.6 + Math.sin(t * 2.5 + idx) * 1.2;
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.ellipse(bx + 100, 110 + bob + yMid, 6.5, Math.max(1.2, eyeOpen), 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#09010e';
        ctx.fillRect(bx + 99.2, 107 + bob + yMid, 1.6, 6);
      } else if (theme === 'hell_obsidian') {
        // Hell IX: Razor-Sharp Teal-Obsidian Prism Citadels & Faceted Obsidian Bridges with Crimson Conduits
        const oh = 108 + (Math.abs(idx * 29) % 42);
        drawExtrudedBox25D(ctx, bx + 20, by - oh, 28, oh, 9, 5, '#0f766e', '#2dd4bf', '#03080b', '#f43f5e');
        drawExtrudedPyramid25D(ctx, bx + 34, by - oh - 28, 15, 15, 28, 9, 5, '#5eead4', '#042f2e');
        ctx.fillStyle = `rgba(244, 63, 94, ${0.7 + 0.3 * Math.sin(t * 5 + idx)})`;
        ctx.fillRect(bx + 32, by - oh + 8, 3.5, oh - 12);
        drawExtrudedBox25D(ctx, bx + 48, by - 46, 56, 8, 6, 4, '#0c131a', '#2dd4bf', '#03080b');
        draw25DCrystalSpire(ctx, bx + 104, by - 4, 15, 58, -0.15, '#5eead4', '#0f766e', '#03080b');
      } else if (theme === 'hell_inferno') {
        // Hell X: Erupting Mega-Volcanoes, Roaring Fire Pillars & Molten Shockwaves
        const ih = 96 + (Math.abs(idx * 21) % 36);
        drawExtrudedPyramid25D(ctx, bx + 54, by - ih, 48, 52, ih, 9, 5, '#991b1b', '#1a0302', '#fde047');
        const pH = 48 + Math.sin(t * 4.8 + idx) * 16;
        const pGrad = ctx.createLinearGradient(bx + 54, by - ih - pH, bx + 54, by - ih + 6);
        pGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
        pGrad.addColorStop(0.5, 'rgba(249, 115, 22, 0.82)');
        pGrad.addColorStop(1, '#fde047');
        ctx.fillStyle = pGrad;
        ctx.fillRect(bx + 47, by - ih - pH, 14, pH + 6);
        drawExtrudedPyramid25D(ctx, bx + 124, by - 58, 24, 24, 58, 6, 4, '#7f1d1d', '#1c0402', '#fb923c');
      } else {
        // Hell XI (hell_throne): Azrathor's Sovereign Crimson-Gold Hell Citadel & Twin Horned Battlements (ZERO Crosses!)
        const h = 116 + (Math.abs(idx * 23) % 34);
        drawExtrudedViaduct25D(ctx, bx, 156 + yMid, 165, 70, 3, 7, 5, '#3d0c24', '#be123c', '#0a0106', '#1c0411', 'rgba(251, 191, 36, 0.48)');
        drawExtrudedBox25D(ctx, bx + 20, by - h, 34, h, 10, 6, '#700926', '#fbbf24', '#090205', '#fde047');
        // Sweeping crimson-gold fortress spires (twin curved horns — zero crosses)
        ctx.fillStyle = '#fde047';
        ctx.beginPath();
        ctx.moveTo(bx + 20, by - h);
        ctx.lineTo(bx + 9, by - h - 25);
        ctx.lineTo(bx + 28, by - h);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(bx + 46, by - h);
        ctx.lineTo(bx + 63, by - h - 25);
        ctx.lineTo(bx + 54, by - h);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.fillRect(bx + 33, by - h + 20, 8, 22);
        render3DFlameCore(ctx, bx + 114, 144 + yMid, 5.2, t + idx, '#e11d48', '#fde047', true);
      }
    }
  }

  // =========================================================================
  // 5. Dynamic Sky Phenomena (Auroras, 2.5D Tilted Mandalas, Wisps, Light Shafts)
  // =========================================================================
  if (theme === 'forest' || theme === 'yggdrasil') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 2; band++) {
      ctx.strokeStyle =
        theme === 'yggdrasil'
          ? band === 0
            ? 'rgba(192, 132, 252, 0.22)'
            : 'rgba(52, 211, 153, 0.2)'
          : band === 0
          ? 'rgba(52, 211, 153, 0.22)'
          : 'rgba(125, 211, 252, 0.16)';
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= worldW; x += 24) {
        const y = 32 + yFar + band * 14 + Math.sin(x * 0.022 + t * 1.1 + band * 1.4) * 9;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (theme === 'clocktower' || theme === 'alchemy_lab' || theme === 'sanctum') {
    // Tilted perspective 2.5D Astral Magic Mandala in far sky
    const sx = 240 - camX * 0.025;
    const sy = 76 + yFar;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(1, 0.62);
    ctx.rotate(t * 0.18);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle =
      theme === 'alchemy_lab'
        ? 'rgba(217, 70, 239, 0.28)'
        : theme === 'sanctum'
        ? 'rgba(253, 224, 71, 0.3)'
        : 'rgba(251, 191, 36, 0.26)';
    ctx.lineWidth = 1.25;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 56, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.rotate(-t * 0.32);
    ctx.beginPath();
    ctx.rect(-34, -34, 68, 68);
    ctx.stroke();
    ctx.restore();
  } else if (theme === 'necropolis') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let w = 0; w < 6; w++) {
      const wx = ((w * 84 + Math.sin(t * 1.4 + w) * 18 - camX * 0.14) % worldW + worldW) % worldW;
      const wy = 195 + yMid - ((t * 28 + w * 32) % 110);
      const wGrad = ctx.createRadialGradient(wx, wy, 1, wx, wy, 12);
      wGrad.addColorStop(0, 'rgba(190, 242, 100, 0.45)');
      wGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = wGrad;
      ctx.beginPath();
      ctx.arc(wx, wy, 12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (theme.startsWith('hell_')) {
    // Distinct Phase 2 animated sky phenomenon per biome (ZERO white!)
    ctx.save();
    if (theme === 'hell_void' || theme === 'hell_nightmare') {
      for (let band = 0; band < 2; band++) {
        ctx.strokeStyle = band === 0 ? 'rgba(192, 132, 252, 0.28)' : 'rgba(244, 63, 94, 0.22)';
        ctx.lineWidth = 8;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let x = 0; x <= worldW; x += 24) {
          const y = 34 + yFar + band * 16 + Math.sin(x * 0.025 + t * 1.4 + band * 1.8) * 10;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      // Forked violet abyssal lightning strike
      if (Math.sin(t * 7.3) > 0.78) {
        const lx = 90 + ((Math.floor(t * 3) * 137) % 300);
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx - 10, 32);
        ctx.lineTo(lx + 6, 62);
        ctx.lineTo(lx - 8, 96);
        ctx.stroke();
      }
    } else if (theme === 'hell_inferno' || theme === 'hell_brimstone') {
      // Falling fiery volcanic meteors + crimson lightning
      for (let m = 0; m < 3; m++) {
        const prog = (t * 0.52 + m * 0.34) % 1;
        const mx = 440 - prog * 400 - m * 95;
        const my = 16 + yFar + prog * 110;
        ctx.strokeStyle = theme === 'hell_inferno' ? 'rgba(253, 224, 71, 0.8)' : 'rgba(251, 146, 60, 0.72)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(mx, my);
        ctx.lineTo(mx + 22, my - 9);
        ctx.stroke();
      }
    } else if (theme === 'hell_crimson' || theme === 'hell_throne') {
      // Dramatic scarlet sky lightning + rising golden sparks
      if (Math.sin(t * 6.4) > 0.76) {
        const lx = 70 + ((Math.floor(t * 4) * 113) % 340);
        ctx.strokeStyle = theme === 'hell_throne' ? 'rgba(253, 224, 71, 0.85)' : 'rgba(251, 113, 133, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(lx, 0);
        ctx.lineTo(lx + 11, 28);
        ctx.lineTo(lx - 7, 58);
        ctx.lineTo(lx + 8, 92);
        ctx.stroke();
      }
    }
    // Flying Winged Horned Demons patrolling every Phase 2 Hell sky
    for (let dm = 0; dm < 4; dm++) {
      const dx = ((490 + dm * 125 - t * (18 + dm * 3.5) - camX * 0.08) % (worldW + 120) + (worldW + 120)) % (worldW + 120) - 60;
      const dy = 42 + yFar + dm * 19 + Math.sin(t * 2.3 + dm * 1.6) * 6;
      const flap = Math.sin(t * 6.4 + dm * 1.9) * 6.5;
      const dScale = 0.72 + (dm % 2) * 0.22;
      ctx.save();
      ctx.translate(dx, dy);
      ctx.scale(dScale, dScale);
      // Bat-demon wings with webbed ribs & glowing ember rim
      ctx.fillStyle = '#090106';
      ctx.strokeStyle = theme === 'hell_void' || theme === 'hell_nightmare' ? 'rgba(192, 132, 252, 0.58)' : 'rgba(249, 115, 22, 0.62)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      // Left broad bat wing
      ctx.moveTo(-2, -1);
      ctx.quadraticCurveTo(-10, -10 + flap, -19, -5 + flap * 1.2);
      ctx.lineTo(-14, 1 + flap * 0.7);
      ctx.lineTo(-9, -1 + flap * 0.45);
      ctx.lineTo(-4, 2);
      // Barbed demon tail trailing right-down
      ctx.lineTo(3, 6);
      ctx.lineTo(6, 9);
      ctx.lineTo(4, 4);
      // Right broad bat wing
      ctx.lineTo(9, -1 + flap * 0.45);
      ctx.lineTo(14, 1 + flap * 0.7);
      ctx.lineTo(19, -5 + flap * 1.2);
      ctx.quadraticCurveTo(10, -10 + flap, 2, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // Demon head + curved horns + glowing crimson eyes
      ctx.fillStyle = '#090106';
      ctx.beginPath();
      ctx.arc(0, -3, 2.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(-1.5, -5);
      ctx.quadraticCurveTo(-3.8, -8.5, -5.2, -7.2);
      ctx.moveTo(1.5, -5);
      ctx.quadraticCurveTo(3.8, -8.5, 5.2, -7.2);
      ctx.stroke();
      ctx.fillStyle = theme === 'hell_void' || theme === 'hell_nightmare' ? '#e879f9' : '#fb7185';
      ctx.fillRect(-1.4, -3.5, 1.1, 1.1);
      ctx.fillRect(0.4, -3.5, 1.1, 1.1);
      ctx.restore();
    }

    // Universal rising Hell embers / ash / obsidian sparks
    for (let e = 0; e < 18; e++) {
      const ex = ((e * 33 + Math.sin(t * 2.1 + e) * 14 - camX * 0.18) % worldW + worldW) % worldW;
      const ey = worldH - ((t * (38 + (e % 3) * 14) + e * 29) % worldH);
      ctx.fillStyle =
        theme === 'hell_obsidian'
          ? e % 2 === 0
            ? 'rgba(45, 212, 191, 0.72)'
            : 'rgba(244, 63, 94, 0.68)'
          : theme === 'hell_crimson' || theme === 'hell_throne'
          ? e % 3 === 0
            ? 'rgba(253, 224, 71, 0.72)'
            : 'rgba(244, 63, 94, 0.7)'
          : theme === 'hell_void' || theme === 'hell_nightmare'
          ? e % 2 === 0
            ? 'rgba(192, 132, 252, 0.7)'
            : 'rgba(244, 114, 182, 0.65)'
          : e % 3 === 0
          ? 'rgba(253, 224, 71, 0.72)'
          : 'rgba(249, 115, 22, 0.68)';
      const es = 1.6 + (e % 2) * 0.9;
      ctx.beginPath();
      ctx.moveTo(ex, ey - es);
      ctx.lineTo(ex + es * 0.72, ey);
      ctx.lineTo(ex, ey + es);
      ctx.lineTo(ex - es * 0.72, ey);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (theme === 'secret') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let m = 0; m < 2; m++) {
      const prog = (t * 0.45 + m * 0.5) % 1;
      const mx = 420 - prog * 360 - m * 120;
      const my = 18 + yFar + prog * 95;
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.8)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(mx, my);
      ctx.lineTo(mx + 18, my - 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Theme-colored slanted volumetric light shafts across depth planes
  ctx.save();
  ctx.globalCompositeOperation = theme.startsWith('hell_') ? 'source-over' : 'lighter';
  const rayColors =
    theme === 'forest' || theme === 'yggdrasil'
      ? ['rgba(167, 243, 208, 0.11)', 'rgba(192, 132, 252, 0.08)', 'rgba(52, 211, 153, 0.07)']
      : theme === 'ruins' || theme === 'sanctum'
      ? ['rgba(253, 224, 71, 0.12)', 'rgba(245, 158, 11, 0.095)', 'rgba(251, 146, 60, 0.08)']
      : theme === 'alchemy_lab'
      ? ['rgba(217, 70, 239, 0.11)', 'rgba(129, 140, 248, 0.09)', 'rgba(192, 132, 252, 0.08)']
      : theme === 'clocktower'
      ? ['rgba(251, 191, 36, 0.11)', 'rgba(254, 240, 138, 0.09)', 'rgba(217, 119, 6, 0.07)']
      : theme === 'necropolis'
      ? ['rgba(163, 230, 53, 0.1)', 'rgba(52, 211, 153, 0.08)', 'rgba(132, 204, 22, 0.07)']
      : theme === 'caves' || theme === 'armada'
      ? ['rgba(168, 85, 247, 0.11)', 'rgba(56, 189, 248, 0.1)', 'rgba(125, 211, 252, 0.08)']
      : theme === 'stronghold'
      ? ['rgba(244, 63, 94, 0.12)', 'rgba(192, 132, 252, 0.09)', 'rgba(251, 146, 60, 0.07)']
      : theme.startsWith('hell_')
      ? ['rgba(249, 115, 22, 0.12)', 'rgba(244, 63, 94, 0.1)', 'rgba(253, 224, 71, 0.07)']
      : ['rgba(125, 211, 252, 0.12)', 'rgba(253, 224, 71, 0.1)', 'rgba(192, 132, 252, 0.085)'];
  const beamShift = -(camX * 0.12) % 92;
  let rayIdx = 0;
  for (let x = beamShift - 92; x < worldW + 92; x += 92) {
    const shimmer = 0.78 + 0.22 * Math.sin(t * 1.4 + rayIdx);
    ctx.globalAlpha = shimmer;
    ctx.fillStyle = rayColors[rayIdx % rayColors.length];
    rayIdx++;
    ctx.beginPath();
    ctx.moveTo(x + 18, 0);
    ctx.lineTo(x + 58, 0);
    ctx.lineTo(x + 28, worldH);
    ctx.lineTo(x - 16, worldH);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // =========================================================================
  // 6. Near-Midground 2.5D Stepped Horizon Shelf + Volumetric Mist
  // =========================================================================
  draw25DRidgeRange(
    ctx,
    worldW,
    worldH,
    camX,
    camY,
    0.27,
    0.1,
    224 + yNear * 0.25,
    38,
    12,
    5,
    mixHex(pal.midLayer, pal.tileTrim, 0.14, 0.94),
    shadeHex(pal.nearLayer, 0.85, 0.98),
    shadeHex(pal.tileTrim, 0.9, 0.24),
    isDuneWorld
  );

  const mist = ctx.createLinearGradient(0, 152, 0, worldH);
  mist.addColorStop(0, 'rgba(0,0,0,0)');
  mist.addColorStop(1, pal.horizonGlow);
  ctx.fillStyle = mist;
  ctx.fillRect(0, 152, worldW, worldH - 152);
}
