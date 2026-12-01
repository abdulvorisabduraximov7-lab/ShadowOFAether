import { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, Volume2, VolumeX } from 'lucide-react';
import { audio } from '../game/audio';
import {
  renderHero25DAfterimage,
  renderHeroKael25DBody,
  renderHeroKael25DFrontGauntlet,
} from '../game/hero25d';
import { render3DCrystalParticle } from '../game/objects3d';
import { renderSwordInWorldHD, renderSwordSwingTrailHD } from '../game/swordCanvas';
import { getSwordById } from '../game/swords';
import { renderMagicFx25D } from '../game/vfx25d';
import { renderHero25DBackPass, renderHero25DFrontRim } from '../game/world3d';
import type { TranslationBundle } from '../game/i18n';
import type { HeroAnimState } from '../game/sprites';
import type { MagicFxInstance } from '../game/types';

interface IntroCinematicProps {
  t?: TranslationBundle;
  onComplete: () => void;
}

// Logical 480x270 scaled 4x -> Crisp Full HD 1920x1080
const W = 480;
const H = 270;
const SCALE = 4;
const PLAZA_TOP_Y = 186;
const GROUND_Y = 216;
const PLAZA_BOTTOM_Y = 258;
const VANISH_X = 240;
const VANISH_Y = 140;
// Hero Kael ~22px native * 1.18 = ~25.9px -> exact same human height as adult villagers (~25.8px)!
const HERO_SCALE = 1.18;
const TOTAL_DURATION = 27.0;

type DemonClass = 'hellblade' | 'ripper' | 'dreadfiend' | 'juggernaut';

interface BloodDroplet {
  dx: number;
  dz: number;
  r: number;
}

interface IntroVillager {
  id: number;
  name: string;
  baseX: number;
  baseZ: number;
  x: number;
  z: number;
  facing: 1 | -1;
  tunicColor: string;
  cloakColor: string;
  trimColor: string;
  hairColor: string;
  skinColor: string;
  heightScale: number;
  hasLantern?: boolean;
  hasBasket?: boolean;
  isElder?: boolean;
  dieAt: number | null;
  fleeTargetX: number;
  fleeTargetZ: number;
  hitFlash: number;
  dead: boolean;
  deathTime: number;
  tripped?: boolean;
  glanceBack?: boolean;
  bloodPoolSeed: BloodDroplet[];
}

interface IntroDemon {
  id: number;
  cls: DemonClass;
  emergeAt: number;
  fissureX: number;
  fissureZ: number;
  x: number;
  y: number;
  z: number;
  facing: 1 | -1;
  scale: number;
  killAt: number;
  dead: boolean;
  deathProgress: number;
  impaled: boolean;
  parriedBack: number;
  hurtHit: number;
  kBeamHitAt: number | null;
  lunge: number;
  roaring: boolean;
  primaryColor: string;
  coreColor: string;
}

interface IntroParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  isCrystal?: boolean;
  isBlood?: boolean;
  additive?: boolean;
}

interface IntroSlashArc {
  x: number;
  y: number;
  startAng: number;
  endAng: number;
  radius: number;
  thickness: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
}

interface IntroShockRing {
  x: number;
  y: number;
  maxRx: number;
  life: number;
  maxLife: number;
  color: string;
  lineWidth: number;
}

interface SoulWisp {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface KaelGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  life: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

/** 2.5D Depth scale: z in [-16 .. +24] -> scale [0.87 .. 1.14] */
function depthScale(z: number): number {
  return 0.87 + ((z + 16) / 40) * 0.27;
}

function zToScreenY(z: number): number {
  return GROUND_Y + z;
}

function drawJaggedLightning(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  color: string,
  width: number,
  seed: number,
  jitter = 11
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const segs = 7;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segs; i++) {
    const f = i / segs;
    const bx = lerp(x0, x1, f);
    const by = lerp(y0, y1, f);
    const offset = i === 0 || i === segs ? 0 : Math.sin(seed * 19.3 + i * 7.7) * jitter;
    pts.push({ x: bx + offset, y: by + Math.cos(seed * 13.1 + i * 5.2) * (jitter * 0.35) });
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = width * 2.2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = width * 0.85;
  ctx.stroke();
  ctx.restore();
}

/**
 * Procedural multi-layered turbulent fire plume (no flat triangles):
 * rising dark combustion smoke, undulating crimson tongues, amber mid licks,
 * white-gold hot base core, and buoyant wind-blown sparks.
 */
function drawRealisticTurbulentFire(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  width: number,
  height: number,
  t: number,
  seed: number,
  windX = 0,
  alpha = 1
): void {
  if (alpha <= 0.01 || height <= 2) return;
  ctx.save();
  ctx.globalAlpha = alpha;

  for (let sm = 0; sm < 4; sm++) {
    const prog = (t * 0.42 + sm * 0.25 + seed * 0.13) % 1;
    const smX =
      baseX +
      windX * (1 + prog * 1.8) +
      Math.sin(t * 2.6 + sm * 1.9 + seed) * (width * 0.45 * (0.5 + prog));
    const smY = baseY - height * (0.62 + prog * 0.92);
    const smR = Math.max(1.2, width * (0.28 + prog * 0.52));
    if (Number.isFinite(smX) && Number.isFinite(smY) && Number.isFinite(smR)) {
      const smG = ctx.createRadialGradient(smX, smY, 0.5, smX, smY, smR);
      smG.addColorStop(0, `rgba(18, 8, 12, ${(1 - prog) * 0.36})`);
      smG.addColorStop(1, 'rgba(18, 8, 12, 0)');
      ctx.fillStyle = smG;
      ctx.beginPath();
      ctx.arc(smX, smY, smR, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.globalCompositeOperation = 'lighter';
  const baseGlow = ctx.createRadialGradient(baseX, baseY - height * 0.18, 1, baseX, baseY - height * 0.18, height * 0.72);
  baseGlow.addColorStop(0, 'rgba(251, 146, 60, 0.44)');
  baseGlow.addColorStop(0.55, 'rgba(220, 38, 38, 0.18)');
  baseGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = baseGlow;
  ctx.beginPath();
  ctx.arc(baseX, baseY - height * 0.18, height * 0.72, 0, Math.PI * 2);
  ctx.fill();

  const layers = [
    { scaleW: 1.0, scaleH: 1.0, freq: 6.2, c0: 'rgba(239, 68, 68, 0.78)', c1: 'rgba(185, 28, 28, 0.42)', c2: 'rgba(127, 29, 29, 0)' },
    { scaleW: 0.68, scaleH: 0.78, freq: 8.8, c0: 'rgba(251, 146, 60, 0.88)', c1: 'rgba(249, 115, 22, 0.48)', c2: 'rgba(234, 88, 12, 0)' },
    { scaleW: 0.4, scaleH: 0.48, freq: 12.4, c0: 'rgba(255, 251, 235, 0.96)', c1: 'rgba(253, 224, 71, 0.62)', c2: 'rgba(251, 146, 60, 0)' },
  ];

  const steps = 10;
  for (let l = 0; l < layers.length; l++) {
    const lay = layers[l];
    const lw = width * lay.scaleW;
    const lh = height * lay.scaleH * (0.88 + 0.14 * Math.sin(t * (7 + l * 3) + seed));
    const fg = ctx.createLinearGradient(baseX, baseY, baseX + windX, baseY - lh);
    fg.addColorStop(0, lay.c0);
    fg.addColorStop(0.52, lay.c1);
    fg.addColorStop(1, lay.c2);
    ctx.fillStyle = fg;

    const leftPts: Array<{ x: number; y: number }> = [];
    const rightPts: Array<{ x: number; y: number }> = [];
    for (let s = 0; s <= steps; s++) {
      const f = s / steps;
      const yy = baseY - f * lh;
      const wave =
        Math.sin(f * 5.2 - t * lay.freq + seed * 2.1 + l) * (lw * 0.34 * f) +
        Math.sin(f * 10.5 - t * (lay.freq * 1.45) + seed * 3.7) * (lw * 0.14 * f) +
        windX * f * f;
      const halfSpan = lw * 0.5 * Math.pow(Math.max(0, 1 - f), 0.74) * (1 + 0.22 * Math.sin(f * 8 - t * 9 + seed));
      leftPts.push({ x: baseX + wave - halfSpan, y: yy });
      rightPts.push({ x: baseX + wave + halfSpan, y: yy });
    }

    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < leftPts.length; i++) {
      const p0 = leftPts[i - 1];
      const p1 = leftPts[i];
      ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
    }
    const tip = leftPts[leftPts.length - 1];
    ctx.lineTo(tip.x, tip.y);
    for (let i = rightPts.length - 1; i >= 1; i--) {
      const p0 = rightPts[i];
      const p1 = rightPts[i - 1];
      ctx.quadraticCurveTo(p0.x, p0.y, (p0.x + p1.x) * 0.5, (p0.y + p1.y) * 0.5);
    }
    ctx.closePath();
    ctx.fill();
  }

  for (let e = 0; e < 3; e++) {
    const cyc = (t * (0.95 + e * 0.24) + seed * 0.31 + e * 0.37) % 1;
    const ex =
      baseX +
      windX * cyc * 1.6 +
      Math.sin(t * 7.5 + e * 3.1 + seed) * (width * 0.45);
    const ey = baseY - height * (0.35 + cyc * 0.95);
    const ea = Math.sin(cyc * Math.PI);
    ctx.fillStyle = e === 0 ? `rgba(254, 240, 138, ${ea})` : `rgba(251, 146, 60, ${ea * 0.9})`;
    ctx.beginPath();
    ctx.arc(ex, ey, 0.9 + (1 - cyc) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCypressTree25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  h: number,
  t: number,
  hellHeat: number
): void {
  const sway = Math.sin(t * 2.1 + x * 0.06) * (1.5 + hellHeat * 3.0);
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 16, 0.42)';
  ctx.beginPath();
  ctx.ellipse(x - 4, groundY + 1, 12, 3.2, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#170d16';
  ctx.beginPath();
  ctx.moveTo(x - 3.2, groundY);
  ctx.lineTo(x - 1.8, groundY - h * 0.28);
  ctx.lineTo(x + 1.8, groundY - h * 0.28);
  ctx.lineTo(x + 3.2, groundY);
  ctx.closePath();
  ctx.fill();

  for (let tier = 0; tier < 4; tier++) {
    const ty = groundY - h * (0.16 + tier * 0.2);
    const tw = 13 - tier * 2.4;
    const th = h * 0.3;
    const tipX = x + sway * (0.35 + tier * 0.25);

    ctx.fillStyle = hellHeat > 0.38 ? '#220916' : '#0d1b2d';
    ctx.beginPath();
    ctx.moveTo(x - tw, ty);
    ctx.quadraticCurveTo(x - tw * 0.42, ty - th * 0.52, tipX, ty - th);
    ctx.quadraticCurveTo(x + tw * 0.42, ty - th * 0.52, x + tw, ty);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = hellHeat > 0.38 ? 'rgba(249, 115, 22, 0.36)' : 'rgba(125, 211, 252, 0.18)';
    ctx.beginPath();
    ctx.moveTo(tipX, ty - th);
    ctx.lineTo(x + tw * 0.72, ty);
    ctx.lineTo(x + tw * 0.18, ty);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function drawCottage25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  groundY: number,
  w: number,
  h: number,
  roofColor: string,
  roofShade: string,
  t: number,
  hellHeat: number
): void {
  const depth = 16;
  ctx.save();

  ctx.fillStyle = 'rgba(4, 5, 14, 0.5)';
  ctx.beginPath();
  ctx.moveTo(x, groundY);
  ctx.lineTo(x + w, groundY);
  ctx.lineTo(x + w + depth + 4, groundY - 6);
  ctx.lineTo(x + w + depth + 12, groundY + 4);
  ctx.lineTo(x - 6, groundY + 4);
  ctx.closePath();
  ctx.fill();

  const chX = x + w * 0.72 + 4.5;
  const chY = groundY - h - 24;
  for (let s = 0; s < 6; s++) {
    const prog = (t * 0.28 + s * 0.17) % 1;
    const sx = chX + Math.sin(t * 2.3 + s * 1.5) * (2.6 + prog * 7.2) + prog * 10;
    const sy = chY - prog * 34;
    const r = 2.4 + prog * 5.2;
    ctx.fillStyle =
      hellHeat > 0.4
        ? `rgba(153, 27, 27, ${(1 - prog) * 0.34})`
        : `rgba(148, 163, 184, ${(1 - prog) * 0.25})`;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#140f1f';
  ctx.beginPath();
  ctx.moveTo(x + w, groundY);
  ctx.lineTo(x + w + depth, groundY - 8);
  ctx.lineTo(x + w + depth, groundY - h - 8);
  ctx.lineTo(x + w, groundY - h);
  ctx.closePath();
  ctx.fill();

  const wallGrad = ctx.createLinearGradient(x, groundY - h, x, groundY);
  wallGrad.addColorStop(0, '#3e304e');
  wallGrad.addColorStop(0.68, '#281f35');
  wallGrad.addColorStop(1, '#1a1324');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(x, groundY - h, w, h);

  ctx.fillStyle = '#473857';
  ctx.fillRect(x, groundY - 10, w, 10);
  ctx.strokeStyle = '#150e1c';
  ctx.lineWidth = 0.75;
  for (let bx = x + 4; bx < x + w - 4; bx += 9) {
    ctx.strokeRect(bx, groundY - 8.5, 7.5, 4);
  }

  ctx.fillStyle = '#170f1c';
  ctx.fillRect(x, groundY - h, 2.8, h);
  ctx.fillRect(x + w - 2.8, groundY - h, 2.8, h);
  ctx.fillRect(x, groundY - h * 0.54, w, 2.6);
  ctx.strokeStyle = '#170f1c';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(x + 2, groundY - h);
  ctx.lineTo(x + w * 0.3, groundY - h * 0.54);
  ctx.moveTo(x + w - 2, groundY - h);
  ctx.lineTo(x + w * 0.7, groundY - h * 0.54);
  ctx.stroke();

  ctx.fillStyle = '#241b30';
  ctx.fillRect(x + w * 0.72, groundY - h - 21, 8, 16);
  ctx.fillStyle = '#453658';
  ctx.fillRect(x + w * 0.72 - 1.5, groundY - h - 23, 11, 2.8);

  ctx.fillStyle = roofShade;
  ctx.beginPath();
  ctx.moveTo(x + w / 2, groundY - h - 20);
  ctx.lineTo(x + w / 2 + depth, groundY - h - 27);
  ctx.lineTo(x + w + depth + 4, groundY - h - 7);
  ctx.lineTo(x + w + 4, groundY - h + 2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = roofColor;
  ctx.beginPath();
  ctx.moveTo(x - 5, groundY - h + 3);
  ctx.lineTo(x + w / 2, groundY - h - 20);
  ctx.lineTo(x + w + 5, groundY - h + 3);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#110917';
  ctx.lineWidth = 1.15;
  ctx.stroke();

  if (hellHeat > 0.25) {
    ctx.strokeStyle = `rgba(251, 146, 60, ${hellHeat * 0.45})`;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, groundY - h - 20);
    ctx.lineTo(x + w + 5, groundY - h + 3);
    ctx.stroke();
  }

  ctx.fillStyle = '#120a14';
  ctx.beginPath();
  ctx.roundRect(x + w * 0.18, groundY - 20, 11, 20, [5.5, 5.5, 0, 0]);
  ctx.fill();
  ctx.strokeStyle = '#5b4260';
  ctx.lineWidth = 0.9;
  ctx.stroke();
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(x + w * 0.18 + 8.5, groundY - 9.5, 1, 0, Math.PI * 2);
  ctx.fill();

  const winX = x + w * 0.56;
  const winY = groundY - h * 0.68;
  const flicker = 0.86 + 0.14 * Math.sin(t * 7.5 + x);
  const winCol =
    hellHeat > 0.42
      ? `rgba(251, 113, 133, ${0.88 * flicker})`
      : `rgba(253, 224, 71, ${flicker})`;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const wHalo = ctx.createRadialGradient(winX + 5.5, winY + 5, 1.5, winX + 5.5, winY + 5, 22);
  wHalo.addColorStop(0, hellHeat > 0.42 ? 'rgba(244, 63, 94, 0.34)' : 'rgba(251, 191, 36, 0.28)');
  wHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = wHalo;
  ctx.beginPath();
  ctx.arc(winX + 5.5, winY + 5, 22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.fillStyle = winCol;
  ctx.fillRect(winX, winY, 11, 9.5);
  ctx.strokeStyle = '#140c1a';
  ctx.lineWidth = 1;
  ctx.strokeRect(winX, winY, 11, 9.5);
  ctx.beginPath();
  ctx.moveTo(winX + 5.5, winY);
  ctx.lineTo(winX + 5.5, winY + 9.5);
  ctx.moveTo(winX, winY + 4.75);
  ctx.lineTo(winX + 11, winY + 4.75);
  ctx.stroke();

  ctx.restore();
}

/**
 * Normal human villagers: sc = v.heightScale * 0.85 * ds -> ~25.8px tall,
 * EXACT same human stature as Hero Kael (HERO_SCALE = 1.18 * 22px = ~25.9px)!
 * Dead villagers remain permanently on ground with blood pools, splatters & props.
 */
function drawArticulatedVillager25D(
  ctx: CanvasRenderingContext2D,
  v: IntroVillager,
  t: number,
  panicking: boolean,
  shocked: boolean,
  relieved: boolean,
  hellHeat: number
): void {
  const ds = depthScale(v.z);
  const footY = zToScreenY(v.z);
  const baseUnit = v.heightScale * 0.85;
  const sc = baseUnit * ds;

  if (v.dead) {
    const collapseP = easeOutCubic(clamp01((t - v.deathTime) / 0.32));
    const poolGrow = easeOutCubic(clamp01((t - v.deathTime) / 0.95));
    ctx.save();
    ctx.translate(v.x, footY);
    ctx.scale(ds, ds);

    if (poolGrow > 0.08) {
      const bloodRx = Math.max(1.6, 16.5 * poolGrow);
      const bloodGrad = ctx.createRadialGradient(-v.facing * 1.5, 0.8, 1, -v.facing * 1.5, 0.8, bloodRx);
      bloodGrad.addColorStop(0, 'rgba(85, 8, 22, 0.96)');
      bloodGrad.addColorStop(0.65, 'rgba(153, 27, 27, 0.88)');
      bloodGrad.addColorStop(1, 'rgba(127, 29, 29, 0)');
      ctx.fillStyle = bloodGrad;
      ctx.beginPath();
      ctx.ellipse(-v.facing * 1.5, 0.8, bloodRx, 5.2 * poolGrow, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(185, 28, 28, 0.86)';
    for (const drop of v.bloodPoolSeed) {
      ctx.beginPath();
      ctx.ellipse(drop.dx * poolGrow, drop.dz * poolGrow, drop.r * 1.4, drop.r * 0.6, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = 'rgba(4, 3, 10, 0.76)';
    ctx.beginPath();
    ctx.ellipse(0, 0.4, 11.5, 3.3, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.scale(baseUnit, baseUnit);
    const rot = lerp(0, -v.facing * 1.38, collapseP);
    ctx.save();
    ctx.translate(0, -1.5);
    ctx.rotate(rot);

    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 3.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-v.facing * 2.5, 1.5);
    ctx.moveTo(0, -6);
    ctx.lineTo(v.facing * 3.0, 2.5);
    ctx.stroke();

    ctx.fillStyle = v.cloakColor;
    ctx.beginPath();
    ctx.roundRect(-5.2, -19, 10.4, 13.5, 3);
    ctx.fill();
    ctx.fillStyle = v.tunicColor;
    ctx.beginPath();
    ctx.roundRect(-4.5, -19, 9.0, 12.8, 2.5);
    ctx.fill();

    ctx.strokeStyle = 'rgba(220, 38, 38, 0.92)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-3.5, -16);
    ctx.lineTo(3.5, -10.5);
    ctx.stroke();

    ctx.strokeStyle = v.tunicColor;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(v.facing * 3, -17);
    ctx.lineTo(v.facing * 8, -11);
    ctx.stroke();

    ctx.fillStyle = v.skinColor;
    ctx.beginPath();
    ctx.arc(0, -23.5, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = v.hairColor;
    ctx.beginPath();
    ctx.arc(-v.facing * 0.7, -24.5, 4.5, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();

    ctx.restore();

    if (v.hasLantern) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(v.facing * 8.8, -1.6, 3.2, 2.4);
      const flick = 0.65 + 0.35 * Math.sin(t * 15);
      ctx.fillStyle = `rgba(251, 191, 36, ${flick})`;
      ctx.beginPath();
      ctx.arc(v.facing * 10.4, -0.5, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
    return;
  }

  const isTripped = Boolean(v.tripped);
  const moveFreq = panicking ? 19.5 : 4.6;
  const stepPhase = t * moveFreq + v.id * 1.9;
  const stride = panicking ? 5.2 : 2.0;
  const bob = isTripped ? 0 : Math.abs(Math.sin(stepPhase)) * (panicking ? 2.1 : 0.65);
  const legA = isTripped ? 3.5 : Math.sin(stepPhase) * stride;
  const legB = isTripped ? -4.2 : -legA;
  const leanTilt = isTripped ? -0.45 : panicking ? v.facing * 0.24 : shocked ? -v.facing * 0.08 : 0;
  const armWave = isTripped
    ? -0.95 + Math.sin(t * 16) * 0.3
    : panicking
    ? Math.sin(stepPhase + 0.8) * 0.95 - 0.35
    : shocked
    ? -0.82
    : relieved
    ? -0.55 + Math.sin(t * 6 + v.id) * 0.28
    : Math.sin(stepPhase) * 0.26;

  ctx.save();
  ctx.translate(v.x, footY);
  ctx.scale(sc, sc);

  ctx.fillStyle = 'rgba(4, 5, 14, 0.56)';
  ctx.beginPath();
  ctx.ellipse(-1.2, 0.6, 8.2, 2.4, 0, 0, Math.PI * 2);
  ctx.fill();

  if (v.hitFlash > 0) {
    ctx.globalAlpha = Math.max(0.25, 1 - v.hitFlash * 0.65);
  }

  if (isTripped) {
    ctx.translate(0, 6.5);
    ctx.rotate(-0.48);
  } else {
    ctx.rotate(leanTilt);
  }

  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(v.facing * 1.1, -9 - bob);
  ctx.lineTo(v.facing * 1.4 + legB * 0.65, -4.5);
  ctx.lineTo(v.facing * 1.8 + legB, -1.1);
  ctx.stroke();
  ctx.fillStyle = '#3f2318';
  ctx.beginPath();
  ctx.ellipse(v.facing * 2.4 + legB, -1.0, 2.2, 1.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const capeSway = (panicking ? -7.2 : -2.4) * v.facing + Math.sin(t * 9 + v.id) * 1.8;
  ctx.fillStyle = v.cloakColor;
  ctx.beginPath();
  ctx.moveTo(-v.facing * 2, -20.5 - bob);
  ctx.quadraticCurveTo(-v.facing * 6 + capeSway * 0.5, -12 - bob, -v.facing * 5.2 + capeSway, -4 - bob * 0.4);
  ctx.lineTo(v.facing * 1.5, -6 - bob);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(-v.facing * 1.0, -9 - bob);
  ctx.lineTo(-v.facing * 0.8 + legA * 0.65, -4.5);
  ctx.lineTo(-v.facing * 0.5 + legA, -1.1);
  ctx.stroke();
  ctx.fillStyle = '#5c3422';
  ctx.beginPath();
  ctx.ellipse(v.facing * 0.8 + legA, -1.0, 2.4, 1.3, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = v.cloakColor;
  ctx.beginPath();
  ctx.roundRect(-5.2 - v.facing * 0.5, -21.2 - bob, 10.4, 13.0, 3);
  ctx.fill();

  ctx.fillStyle = v.tunicColor;
  ctx.beginPath();
  ctx.roundRect(-4.5, -21.2 - bob, 9.0, 12.6, 2.6);
  ctx.fill();
  ctx.strokeStyle = '#090b16';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  ctx.fillStyle = v.trimColor;
  ctx.fillRect(v.facing * 0.8 - 0.6, -20.2 - bob, 1.3, 11.0);
  if (hellHeat > 0.35) {
    ctx.strokeStyle = `rgba(251, 146, 60, ${hellHeat * 0.58})`;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(4.5, -20 - bob);
    ctx.lineTo(4.5, -9.5 - bob);
    ctx.stroke();
  }

  ctx.fillStyle = '#29150d';
  ctx.fillRect(-4.5, -12.4 - bob, 9.0, 2.1);
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(v.facing * 0.9 - 1, -12.6 - bob, 2.1, 2.4);

  ctx.fillStyle = '#cbd5e1';
  ctx.beginPath();
  ctx.ellipse(0, -21.0 - bob, 4.6, 1.9, 0, 0, Math.PI * 2);
  ctx.fill();

  const headLook = v.glanceBack ? (1 as const) : v.facing;
  ctx.fillStyle = v.hitFlash > 0.15 ? '#fda4af' : v.skinColor;
  ctx.beginPath();
  ctx.arc(0, -25.8 - bob, 4.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#090b16';
  ctx.lineWidth = 0.75;
  ctx.stroke();

  ctx.fillStyle = v.hairColor;
  ctx.beginPath();
  ctx.arc(-headLook * 0.7, -26.8 - bob, 4.7, Math.PI * 0.85, Math.PI * 2.15);
  ctx.fill();
  if (v.hasBasket) {
    ctx.fillStyle = v.hairColor;
    ctx.beginPath();
    ctx.ellipse(-headLook * 3.6, -23.2 - bob, 1.4, 4.0, headLook * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  if (v.isElder) {
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.moveTo(headLook * 0.4, -23.3 - bob);
    ctx.lineTo(headLook * 3.5, -22.8 - bob);
    ctx.lineTo(headLook * 1.1, -17.8 - bob);
    ctx.closePath();
    ctx.fill();
  }

  const blink = !panicking && !shocked && !isTripped && Math.sin(t * 2.1 + v.id * 4.1) > 0.96;
  if (blink) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(headLook * 1.2, -26.0 - bob, 1.8, 0.65);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(headLook * 1.1, -26.9 - bob, 2.0, 1.9);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(headLook * 1.75, -26.5 - bob, 1.1, 1.2);
  }

  if (panicking || shocked || isTripped) {
    ctx.fillStyle = '#7f1d1d';
    ctx.beginPath();
    ctx.ellipse(headLook * 2.1, -23.3 - bob, 1.15, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const shX = v.facing * 2.2;
  const shY = -19.2 - bob;
  const handX = shX + Math.sin(armWave) * 5.0 * v.facing + v.facing * 2.3;
  const handY = shY + Math.cos(armWave) * 5.0;

  ctx.strokeStyle = v.tunicColor;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.lineTo(handX, handY);
  ctx.stroke();
  ctx.fillStyle = v.skinColor;
  ctx.beginPath();
  ctx.arc(handX, handY, 1.5, 0, Math.PI * 2);
  ctx.fill();

  if (v.isElder) {
    const stX = handX + v.facing * 1.2;
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(stX, -0.5);
    ctx.lineTo(stX + v.facing * 0.9, -25.2 - bob);
    ctx.stroke();
    ctx.fillStyle = relieved ? '#67e8f9' : '#fde047';
    ctx.beginPath();
    ctx.arc(stX + v.facing * 0.9, -26.6 - bob, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sg = ctx.createRadialGradient(
      stX + v.facing * 0.9,
      -26.6 - bob,
      0.5,
      stX + v.facing * 0.9,
      -26.6 - bob,
      13
    );
    sg.addColorStop(0, relieved ? 'rgba(103, 232, 249, 0.72)' : 'rgba(253, 224, 71, 0.6)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(stX + v.facing * 0.9, -26.6 - bob, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (v.hasLantern) {
    const lx = handX + v.facing * 1.4;
    const ly = handY + 3.4;
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.lineTo(lx, ly);
    ctx.stroke();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(lx, ly + 1.4, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const lg = ctx.createRadialGradient(lx, ly + 1.4, 1, lx, ly + 1.4, 16);
    lg.addColorStop(0, 'rgba(251, 191, 36, 0.48)');
    lg.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = lg;
    ctx.beginPath();
    ctx.arc(lx, ly + 1.4, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (v.hasBasket && !panicking && !isTripped) {
    ctx.fillStyle = '#a16207';
    ctx.beginPath();
    ctx.roundRect(handX - 3.0, handY, 6.0, 4.4, 1.4);
    ctx.fill();
  }

  ctx.restore();
}

function drawDemonOffhand25D(
  ctx: CanvasRenderingContext2D,
  cls: DemonClass,
  handX: number,
  handY: number,
  f: 1 | -1,
  t: number,
  lunge: number,
  fractureP: number
): void {
  ctx.save();
  ctx.translate(handX, handY);
  const edgeCol = fractureP > 0.2 ? '#67e8f9' : '#fb923c';

  if (cls === 'juggernaut') {
    // Spiked Dread-Iron Tower Shield with glowing magma sigil
    ctx.rotate(f * (-0.12 - lunge * 0.18));
    ctx.fillStyle = '#180510';
    ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : '#7f1d1d';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(-f * 4, -10);
    ctx.lineTo(f * 5.5, -8.5);
    ctx.lineTo(f * 6.5, 2.5);
    ctx.lineTo(f * 1.5, 10.5);
    ctx.lineTo(-f * 4.5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Rim studs & spikes
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.moveTo(f * 5.5, -5);
    ctx.lineTo(f * 9.5, -2.5);
    ctx.lineTo(f * 5.8, 0.5);
    ctx.closePath();
    ctx.fill();

    // Glowing cracked magma emblem
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = fractureP > 0.2 ? '#e0f2fe' : '#f97316';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(f * 1, -5.5);
    ctx.lineTo(f * 3.5, 0);
    ctx.lineTo(f * 1, 5.5);
    ctx.lineTo(-f * 1.5, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  } else if (cls === 'ripper') {
    // Reverse-Grip Serrated Executioner Gut-Sickle
    ctx.rotate(f * (0.45 - lunge * 0.9));
    ctx.strokeStyle = '#3f1d14';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-f * 2, 3);
    ctx.lineTo(f * 2, -4);
    ctx.stroke();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(f * 1.5, -3.5);
    ctx.quadraticCurveTo(f * 11, -12, f * 13, 1.5);
    ctx.quadraticCurveTo(f * 8, -5.5, f * 1.5, -1);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (cls === 'dreadfiend') {
    // Swinging Chained Void-Skull Censer leaking cursed soul-fire
    const swing = Math.sin(t * 7.2) * 3.2 - lunge * f * 5;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(swing * 0.5, 5.5);
    ctx.lineTo(swing, 10.5);
    ctx.stroke();

    const cx = swing;
    const cy = 12.2;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const cg = ctx.createRadialGradient(cx, cy, 0.5, cx, cy, 8.5);
    cg.addColorStop(0, fractureP > 0.2 ? 'rgba(103, 232, 249, 0.85)' : 'rgba(244, 63, 94, 0.78)');
    cg.addColorStop(0.55, 'rgba(147, 51, 234, 0.35)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#1e061a';
    ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : '#f43f5e';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 1.3, cy - 0.8, 0.9, 0.9);
    ctx.fillRect(cx + 0.5, cy - 0.8, 0.9, 0.9);
  } else {
    // Hellblade Off-hand: Spiked Hellfire Forearm Gauntlet Blade
    ctx.rotate(f * 0.22);
    ctx.fillStyle = '#1f0612';
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-f * 2, -2);
    ctx.lineTo(f * 7.5, -5.5);
    ctx.lineTo(f * 4.5, 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

function drawDemonWeapon25D(
  ctx: CanvasRenderingContext2D,
  cls: DemonClass,
  handX: number,
  handY: number,
  weaponAngle: number,
  f: 1 | -1,
  t: number,
  lunge: number,
  fractureP: number,
  hurtHit: number
): void {
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(weaponAngle);

  const glowCol = fractureP > 0.2 || hurtHit > 0.35 ? '#67e8f9' : '#fde047';
  const fireCol = fractureP > 0.2 ? '#38bdf8' : '#ef4444';

  // Weapon Slash Motion Arc during Demon Lunges
  if (lunge > 0.16 && fractureP < 0.2) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(0.88, lunge * 0.95);
    ctx.strokeStyle = cls === 'juggernaut' ? '#fb923c' : cls === 'dreadfiend' ? '#f43f5e' : '#ef4444';
    ctx.lineWidth = cls === 'juggernaut' ? 5.2 : 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, cls === 'juggernaut' ? 23 : 21, f === 1 ? -1.4 : Math.PI - 0.35, f === 1 ? 0.35 : Math.PI + 1.4);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  if (cls === 'hellblade') {
    // SERRATED ABYSSAL GREATSWORD: Horned skull guard, obsidian fuller, burning serrated edge!
    ctx.strokeStyle = '#3f1512';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-f * 4.5, 3);
    ctx.lineTo(f * 2, -2);
    ctx.stroke();

    // Pommel orb
    ctx.fillStyle = fireCol;
    ctx.beginPath();
    ctx.arc(-f * 5, 3.5, 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Horned Crossguard
    ctx.fillStyle = '#1e1b2e';
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(-f * 1, -6.5);
    ctx.lineTo(f * 3.5, -1.5);
    ctx.lineTo(f * 6, 3.8);
    ctx.lineTo(f * 1, -0.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Massive Serrated Blade Body
    const blGrad = ctx.createLinearGradient(f * 2, -2, f * 26, -22);
    blGrad.addColorStop(0, '#1e0814');
    blGrad.addColorStop(0.55, '#450a1e');
    blGrad.addColorStop(1, fractureP > 0.2 ? '#e0f2fe' : '#dc2626');
    ctx.fillStyle = blGrad;
    ctx.beginPath();
    ctx.moveTo(f * 2.5, -2.5);
    ctx.lineTo(f * 10, -10.5);
    ctx.lineTo(f * 12.2, -9.2);
    ctx.lineTo(f * 17.5, -17.5);
    ctx.lineTo(f * 19.5, -15.8);
    ctx.lineTo(f * 26.5, -23.5);
    ctx.lineTo(f * 21.5, -12.5);
    ctx.lineTo(f * 14.5, -6.5);
    ctx.lineTo(f * 4.2, -0.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 0.95;
    ctx.stroke();

    // Pulsing Molten Rune Vein down the blade fuller
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 1.2 + Math.sin(t * 16) * 0.35;
    ctx.beginPath();
    ctx.moveTo(f * 4.5, -2.2);
    ctx.lineTo(f * 21, -17.2);
    ctx.stroke();
    ctx.restore();
  } else if (cls === 'ripper') {
    // TWIN-CURVED HELL-SCYTHE WITH DANGLING CHAIN & SAW TEETH
    ctx.strokeStyle = '#2e1012';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-f * 5, 5.5);
    ctx.lineTo(f * 7.5, -15);
    ctx.stroke();

    // Chain link tassel dangling from pommel
    const chainSway = Math.sin(t * 12) * 2.5;
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.moveTo(-f * 5, 5.5);
    ctx.quadraticCurveTo(-f * 7 + chainSway, 10, -f * 5 + chainSway * 1.4, 13.5);
    ctx.stroke();

    // Sweeping Crescent Scythe Head
    const scGrad = ctx.createLinearGradient(f * 5, -15, f * 22, -4);
    scGrad.addColorStop(0, '#1f0612');
    scGrad.addColorStop(0.5, '#9a3412');
    scGrad.addColorStop(1, fractureP > 0.2 ? '#67e8f9' : '#fb923c');
    ctx.fillStyle = scGrad;
    ctx.beginPath();
    ctx.moveTo(f * 6.5, -15.5);
    ctx.quadraticCurveTo(f * 20, -21, f * 23, -3.5);
    ctx.quadraticCurveTo(f * 16.5, -12, f * 7.2, -11.2);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = glowCol;
    ctx.lineWidth = 1.0;
    ctx.stroke();

    // Glowing Eye Socket on Scythe Collar
    ctx.fillStyle = glowCol;
    ctx.beginPath();
    ctx.arc(f * 7.8, -13.5, 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (cls === 'juggernaut') {
    // COLOSSAL VOLCANIC SIEGE-MAUL: Heavy iron shaft, furnace core, flanged spikes!
    ctx.strokeStyle = '#2c1117';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-f * 5.5, 6.5);
    ctx.lineTo(f * 14.5, -15.5);
    ctx.stroke();

    // Brass Haft Bands
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(f * 1, -0.5);
    ctx.lineTo(f * 2.5, -2.2);
    ctx.moveTo(f * 7, -7);
    ctx.lineTo(f * 8.5, -8.8);
    ctx.stroke();

    // Huge Octagonal Hammer Block
    ctx.save();
    ctx.translate(f * 14.5, -15.5);
    ctx.rotate(f * -0.68);
    const hmGrad = ctx.createLinearGradient(-7, -7, 7, 7);
    hmGrad.addColorStop(0, '#1e0612');
    hmGrad.addColorStop(0.5, '#471022');
    hmGrad.addColorStop(1, '#09030b');
    ctx.fillStyle = hmGrad;
    ctx.beginPath();
    ctx.roundRect(-7.5, -6.5, 15, 13, 2);
    ctx.fill();
    ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : '#f97316';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    // Iron Crusher Spikes
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(-2, -6.5);
    ctx.lineTo(0, -10.5);
    ctx.lineTo(2, -6.5);
    ctx.moveTo(-7.5, -2.5);
    ctx.lineTo(-10.8, 0);
    ctx.lineTo(-7.5, 2.5);
    ctx.moveTo(7.5, -2.5);
    ctx.lineTo(10.8, 0);
    ctx.lineTo(7.5, 2.5);
    ctx.fill();

    // Molten Furnace Slits inside Hammer Core
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const heat = 0.72 + 0.28 * Math.sin(t * 14);
    ctx.fillStyle = fractureP > 0.2 ? '#67e8f9' : `rgba(251, 146, 60, ${heat})`;
    ctx.fillRect(-4.5, -3.5, 9, 7);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(-2.2, -1.8, 4.4, 3.6);
    ctx.restore();
    ctx.restore();
  } else {
    // DREADFIEND: ORNATE 3-BLADE VOID-TALON GAUNTLET WITH CRACKLING PLASMA RUNE
    ctx.fillStyle = '#1d051a';
    ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : '#f43f5e';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.roundRect(-f * 2, -3.2, f * 7.5, 6.4, 1.5);
    ctx.fill();
    ctx.stroke();

    for (let c = -1; c <= 1; c++) {
      const len = c === 0 ? 15.5 : 12.0;
      const spreadY = c * 3.4 - 2.2;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.moveTo(f * 3.5, c * 1.8 - 1);
      ctx.lineTo(f * (3.5 + len), spreadY);
      ctx.lineTo(f * 4.5, c * 1.8 + 1.1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = glowCol;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }
  }

  ctx.restore();
}

function drawDetailedDemon25D(
  ctx: CanvasRenderingContext2D,
  d: IntroDemon,
  t: number
): void {
  if (d.dead && d.deathProgress >= 1) return;

  const ds = depthScale(d.z);
  const sc = d.scale * ds;
  const f = d.facing;
  const footY = zToScreenY(d.z);
  const emergeOffsetY = d.y - GROUND_Y;
  const drawY = footY + emergeOffsetY;

  const fractureP =
    d.kBeamHitAt !== null && t >= d.kBeamHitAt
      ? clamp01((t - d.kBeamHitAt) / Math.max(0.18, d.killAt - d.kBeamHitAt))
      : 0;

  const isStaggered = d.parriedBack > 0.05 || d.impaled || fractureP > 0 || d.hurtHit > 0.05;
  const jitterX =
    d.impaled || fractureP > 0.2 || d.hurtHit > 0.2
      ? Math.sin(t * 78 + d.id) * (1.15 + fractureP * 1.5)
      : 0;
  const step = t * (d.cls === 'ripper' ? 13.5 : 9.4) + d.id * 1.9;
  const walkBob = isStaggered ? 0.5 : Math.abs(Math.sin(step)) * 2.3;
  const breath = Math.sin(t * 6.5 + d.id) * 0.7;
  const legS = d.impaled ? -2.4 : fractureP > 0 ? -1.4 : Math.sin(step) * 5.6;
  const armS = d.impaled
    ? -0.25 + Math.sin(t * 36) * 0.14
    : fractureP > 0
    ? -1.2 - fractureP * 0.4
    : d.parriedBack > 0.1 || d.hurtHit > 0.15
    ? -1.05
    : d.lunge > 0
    ? Math.sin(d.lunge * Math.PI) * 1.45
    : Math.sin(step) * 0.38;

  ctx.save();
  if (!d.dead) {
    ctx.fillStyle = 'rgba(20, 2, 12, 0.74)';
    ctx.beginPath();
    ctx.ellipse(d.x - 2, footY + 0.8, 15.2 * sc, 4.3 * sc, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (emergeOffsetY > 0) {
    ctx.beginPath();
    ctx.rect(d.x - 68, -140, 136, footY + 146);
    ctx.clip();
  }

  ctx.translate(d.x + jitterX, drawY);
  if (d.dead) {
    const dp = d.deathProgress;
    ctx.globalAlpha = Math.max(0, 1 - dp);
    ctx.scale(sc * (1 + dp * 0.42), sc * Math.max(0.18, 1 - dp * 0.45));
  } else {
    ctx.scale(sc, sc);
  }

  if (d.impaled) {
    ctx.rotate(-f * 0.16);
  } else if (d.parriedBack > 0.05 || d.hurtHit > 0.08) {
    ctx.rotate(-f * 0.25 * Math.max(d.parriedBack, d.hurtHit));
  } else if (fractureP > 0) {
    ctx.rotate(-f * 0.18 * fractureP);
  } else if (d.lunge > 0.15) {
    ctx.rotate(f * 0.14 * d.lunge);
  }

  // Aura Halo behind demon
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const dHalo = ctx.createRadialGradient(0, -21, 3, 0, -21, 34);
  if (fractureP > 0 || d.hurtHit > 0.25) {
    dHalo.addColorStop(0, `rgba(255, 255, 255, ${0.42 + Math.max(fractureP, d.hurtHit) * 0.55})`);
    dHalo.addColorStop(0.55, `rgba(103, 232, 249, ${0.32 + Math.max(fractureP, d.hurtHit) * 0.5})`);
  } else {
    dHalo.addColorStop(0, `${d.coreColor}58`);
    dHalo.addColorStop(0.55, `${d.primaryColor}2b`);
  }
  dHalo.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = dHalo;
  ctx.beginPath();
  ctx.arc(0, -21, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Articulated Bone-Ribbed Wings (hellblade & dreadfiend) or Dorsal Bone Spikes (ripper & juggernaut)
  if (d.cls === 'dreadfiend' || d.cls === 'hellblade') {
    const wingFlap = Math.sin(t * 14 + d.id) * 5.5;
    ctx.fillStyle = '#240511';
    ctx.strokeStyle = fractureP > 0.25 ? '#67e8f9' : d.primaryColor;
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-f * 3, -24 - walkBob);
    ctx.quadraticCurveTo(-f * 21, -43 - walkBob + wingFlap, -f * 29, -20 - walkBob + wingFlap * 0.5);
    ctx.lineTo(-f * 20, -18 - walkBob);
    ctx.lineTo(-f * 15, -13 - walkBob);
    ctx.lineTo(-f * 8, -13 - walkBob);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner wing bone ribs
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(-f * 4, -24 - walkBob);
    ctx.lineTo(-f * 21, -30 - walkBob + wingFlap * 0.6);
    ctx.moveTo(-f * 4, -22 - walkBob);
    ctx.lineTo(-f * 18, -19 - walkBob + wingFlap * 0.35);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#0c030a';
    ctx.strokeStyle = d.primaryColor;
    ctx.lineWidth = 0.8;
    for (let sp = 0; sp < 3; sp++) {
      const sy = -28 + sp * 5.2 - walkBob;
      ctx.beginPath();
      ctx.moveTo(-f * 4.5, sy);
      ctx.lineTo(-f * (12.5 - sp * 1.4), sy - 4.5);
      ctx.lineTo(-f * 4.5, sy + 2.6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  }

  // Animated Spaded Demon Tail
  const tailSway = Math.sin(t * 9.5 + d.id) * 4.5;
  ctx.strokeStyle = '#2d0615';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-f * 4, -12 - walkBob);
  ctx.quadraticCurveTo(-f * 15, -8 - walkBob + tailSway, -f * 21, -16 - walkBob - tailSway * 0.7);
  ctx.stroke();
  // Tail arrowhead tip
  ctx.fillStyle = fractureP > 0.2 ? '#67e8f9' : d.primaryColor;
  ctx.beginPath();
  ctx.moveTo(-f * 20, -16 - walkBob - tailSway * 0.7);
  ctx.lineTo(-f * 24.5, -18 - walkBob - tailSway * 0.7);
  ctx.lineTo(-f * 21, -13 - walkBob - tailSway * 0.7);
  ctx.closePath();
  ctx.fill();

  // Articulated Digitigrade Legs + Armored Greaves + Cloven Hooves
  const drawDemonLeg = (offsetX: number, swing: number, shade: string, greaveCol: string) => {
    const hipY = -11.5 - walkBob;
    const kneeX = offsetX + f * 4.2 + swing * 0.48;
    const kneeY = -6.0;
    const footX = offsetX + swing;
    ctx.strokeStyle = shade;
    ctx.lineWidth = d.cls === 'juggernaut' ? 4.8 : 3.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(offsetX, hipY);
    ctx.lineTo(kneeX, kneeY);
    ctx.lineTo(footX, -1.2);
    ctx.stroke();

    // Knee armor spike
    ctx.fillStyle = greaveCol;
    ctx.beginPath();
    ctx.moveTo(kneeX - f * 1.2, kneeY - 1.5);
    ctx.lineTo(kneeX + f * 3.2, kneeY - 2.4);
    ctx.lineTo(kneeX + f * 0.5, kneeY + 1.6);
    ctx.closePath();
    ctx.fill();

    // Cloven obsidian hoof
    ctx.fillStyle = '#09030a';
    ctx.beginPath();
    ctx.ellipse(footX + f * 1.6, -0.9, 3.3, 1.55, 0, 0, Math.PI * 2);
    ctx.fill();
  };
  drawDemonLeg(f * 2.6, -legS * 0.75, '#190510', '#450a1e');
  drawDemonLeg(-f * 2.6, legS * 0.85, '#3b091b', '#7f1d1d');

  // Off-hand Back Arm + Off-hand Gear (Shield / Sickle / Censer / Claw) BEHIND/BESIDE Torso
  const offShX = f * 4.2;
  const offShY = -24.5 - walkBob;
  const offAng = d.impaled ? -0.6 : 0.35 - armS * 0.7;
  const offHandX = offShX + Math.cos(offAng) * 8.2 * f + f * 2.0;
  const offHandY = offShY + Math.sin(offAng) * 7.8;
  ctx.strokeStyle = '#270513';
  ctx.lineWidth = 3.0;
  ctx.beginPath();
  ctx.moveTo(offShX, offShY);
  ctx.lineTo(offHandX, offHandY);
  ctx.stroke();
  if (!d.impaled) {
    drawDemonOffhand25D(ctx, d.cls, offHandX, offHandY, f, t, d.lunge, fractureP);
  }

  // Sculpted Muscular Armored Torso
  const torsoW = (d.cls === 'juggernaut' ? 20.5 : 14.5) + breath * 0.55;
  const torsoGrad = ctx.createLinearGradient(-torsoW / 2, -31 - walkBob, torsoW / 2, -10 - walkBob);
  torsoGrad.addColorStop(0, d.hurtHit > 0.3 ? '#67e8f9' : fractureP > 0.35 ? '#38bdf8' : '#650d2e');
  torsoGrad.addColorStop(0.55, '#290616');
  torsoGrad.addColorStop(1, '#10030b');
  ctx.fillStyle = torsoGrad;
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.6, -30 - walkBob);
  ctx.lineTo(torsoW * 0.6, -30 - walkBob);
  ctx.lineTo(torsoW * 0.4, -10.5 - walkBob);
  ctx.lineTo(-torsoW * 0.4, -10.5 - walkBob);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : d.primaryColor;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  // Pulsing Demon Chest Heart Core + Lava Rib Slits
  ctx.fillStyle = d.impaled || fractureP > 0.2 ? '#67e8f9' : d.coreColor;
  ctx.beginPath();
  ctx.moveTo(f * 2, -25.8 - walkBob);
  ctx.lineTo(f * 5.4, -21 - walkBob);
  ctx.lineTo(f * 2, -17.2 - walkBob);
  ctx.lineTo(-f * 1.2, -21 - walkBob);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = d.impaled ? '#ffffff' : 'rgba(251, 146, 60, 0.85)';
  ctx.fillRect(-f * 2.2 - 1, -16.5 - walkBob, 5.4, 2.1);
  ctx.fillRect(-f * 2.2 - 0.5, -13.5 - walkBob, 4.5, 1.8);

  if (fractureP > 0.05) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 1.1 + fractureP * 1.4;
    ctx.beginPath();
    ctx.moveTo(-3, -29 - walkBob);
    ctx.lineTo(2, -22 - walkBob);
    ctx.lineTo(-4, -15 - walkBob);
    ctx.lineTo(3, -11 - walkBob);
    ctx.moveTo(5, -27 - walkBob);
    ctx.lineTo(-1, -21 - walkBob);
    ctx.stroke();
    ctx.restore();
  }

  // Spiked Shoulder Pauldron
  ctx.fillStyle = '#1f0512';
  ctx.beginPath();
  ctx.arc(f * (torsoW * 0.42), -27.8 - walkBob, 5.1, Math.PI * 0.82, Math.PI * 2.2);
  ctx.fill();
  ctx.strokeStyle = fractureP > 0.2 ? '#ffffff' : d.coreColor;
  ctx.lineWidth = 0.95;
  ctx.stroke();
  ctx.fillStyle = '#09020a';
  ctx.beginPath();
  ctx.moveTo(f * (torsoW * 0.36), -31 - walkBob);
  ctx.lineTo(f * (torsoW * 0.65), -36 - walkBob);
  ctx.lineTo(f * (torsoW * 0.54), -29.5 - walkBob);
  ctx.closePath();
  ctx.fill();

  // Horned Demon Head + Burning Eyes + Snarling Maw
  const headY = -34.8 - walkBob;
  ctx.fillStyle = '#2d0617';
  ctx.beginPath();
  ctx.arc(f * 1.4, headY, d.cls === 'juggernaut' ? 6.5 : 5.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#0c030a';
  ctx.beginPath();
  ctx.moveTo(f * 0.5, headY - 3.6);
  ctx.quadraticCurveTo(-f * 7.5, headY - 13.5, -f * 2.2, headY - 17.5);
  ctx.quadraticCurveTo(-f * 1, headY - 10, f * 2.8, headY - 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(f * 3.4, headY - 3.6);
  ctx.quadraticCurveTo(f * 10.5, headY - 11.5, f * 8.5, headY - 16.0);
  ctx.quadraticCurveTo(f * 7, headY - 8.5, f * 4.7, headY - 2.6);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = fractureP > 0.2 ? '#ffffff' : '#fef08a';
  ctx.beginPath();
  ctx.moveTo(f * 2.2, headY - 1.4);
  ctx.lineTo(f * 5.8, headY - 2.7);
  ctx.lineTo(f * 4.5, headY + 0.4);
  ctx.closePath();
  ctx.fill();

  if (d.roaring || d.impaled || d.lunge > 0.25 || fractureP > 0) {
    ctx.fillStyle = d.impaled || fractureP > 0 ? '#67e8f9' : '#fb923c';
    ctx.beginPath();
    ctx.ellipse(f * 4.2, headY + 2.8, 2.3, 1.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(f * 3.2, headY + 1.5, 0.9, 1.2);
    ctx.fillRect(f * 4.8, headY + 1.6, 0.9, 1.2);
  }

  // Articulated Front Arm (Shoulder -> Elbow -> Armored Forearm Bracer -> Clawed Hand)
  const shX = -f * 0.5;
  const shY = -25.5 - walkBob;
  const armAngle = d.impaled ? 0.85 : -0.38 + armS;
  const elbowX = shX + Math.cos(armAngle - f * 0.25) * 5.4 * f;
  const elbowY = shY + Math.sin(armAngle - f * 0.25) * 5.4;
  const handX = d.impaled ? f * 2.2 : elbowX + Math.cos(armAngle + f * 0.15) * 6.2 * f;
  const handY = d.impaled ? -16.5 - walkBob : elbowY + Math.sin(armAngle + f * 0.15) * 6.2;

  ctx.strokeStyle = '#470a21';
  ctx.lineWidth = d.cls === 'juggernaut' ? 4.0 : 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Armored Forearm Bracer Highlight
  ctx.strokeStyle = fractureP > 0.2 ? '#67e8f9' : '#9f1239';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(elbowX, elbowY);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Clawed Fist
  ctx.fillStyle = '#14030d';
  ctx.beginPath();
  ctx.arc(handX, handY, 2.2, 0, Math.PI * 2);
  ctx.fill();

  if (!d.impaled) {
    const weaponAngle = f * (-0.42 + armS * 1.28);
    drawDemonWeapon25D(ctx, d.cls, handX, handY, weaponAngle, f, t, d.lunge, fractureP, d.hurtHit);
  }

  ctx.restore();
}

/**
 * Draws the COLOSSAL ARCH-DEMON WARLORD rising HALFWAY OUT OF THE PORTAL PIT!
 * Lower legs/waist stay submerged inside swirling abyssal rings & fog,
 * while its colossal winged obsidian armor, broken iron crown, glowing magma core,
 * rim-crushing gauntlet, and massive 5-clawed right arm seize Hero Kael!
 */
/**
 * 2.5D Hell-Gate Summoning Portal for each Demon Fissure:
 * Jagged basalt rim rocks, sunken lava pit, rotating 2.5D demonic rune seal,
 * spiraling molten arms, volumetric hellbeam pillar, and turbulent fire!
 */
function drawHellSummonPortal25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  openP: number,
  fadeAlpha: number,
  t: number,
  seed: number
): void {
  if (openP <= 0.02 || fadeAlpha <= 0.01) return;
  const rx = 31 * openP;
  const ry = 10.5 * openP;

  ctx.save();
  ctx.globalAlpha = fadeAlpha;

  // Radiating molten ground cracks around the fissure
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.72)';
  ctx.lineWidth = 1.25;
  for (let c = 0; c < 6; c++) {
    const ang = (c / 6) * Math.PI * 2 + seed * 0.37;
    const len = 1.18 + (c % 2) * 0.38;
    const sx = x + Math.cos(ang) * rx * 0.78;
    const sy = y + Math.sin(ang) * ry * 0.78;
    const mx = x + Math.cos(ang + 0.14) * rx * (len * 0.85);
    const my = y + Math.sin(ang + 0.14) * ry * (len * 1.15);
    const ex = x + Math.cos(ang - 0.08) * rx * (len * 1.32);
    const ey = y + Math.sin(ang - 0.08) * ry * (len * 1.48);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  }

  // Deep sunken volcanic abyss
  const pitGrad = ctx.createRadialGradient(x, y, 1, x, y, rx);
  pitGrad.addColorStop(0, '#090105');
  pitGrad.addColorStop(0.55, '#2b040c');
  pitGrad.addColorStop(0.85, '#7f1d1d');
  pitGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');
  ctx.fillStyle = pitGrad;
  ctx.beginPath();
  ctx.ellipse(x, y, rx * 1.04, ry * 1.06, 0, 0, Math.PI * 2);
  ctx.fill();

  // Perspective-squashed rotating Demonic Summoning Rune Ring
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1, 0.34);
  ctx.rotate(t * 1.45 + seed);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a0 = (i * Math.PI) / 3;
    const a1 = ((i + 2) * Math.PI) / 3;
    ctx.moveTo(Math.cos(a0) * rx * 0.88, Math.sin(a0) * rx * 0.88);
    ctx.lineTo(Math.cos(a1) * rx * 0.88, Math.sin(a1) * rx * 0.88);
  }
  ctx.stroke();
  for (let arm = 0; arm < 4; arm++) {
    const ba = arm * (Math.PI / 2);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.85)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.56, ba, ba + 0.9);
    ctx.stroke();
  }
  ctx.restore();

  // Upturned 3D Basalt Rim Shards around portal perimeter
  for (let r = 0; r < 6; r++) {
    const a = r * 1.05 + seed * 0.7;
    const bx = x + Math.cos(a) * rx * 0.96;
    const by = y + Math.sin(a) * ry * 0.96;
    const sz = 2.8 + (r % 2) * 1.4;
    ctx.fillStyle = '#14040a';
    ctx.beginPath();
    ctx.moveTo(bx - sz, by + 1);
    ctx.lineTo(bx - sz * 0.3, by - sz * 1.15);
    ctx.lineTo(bx + sz * 0.8, by - sz * 0.5);
    ctx.lineTo(bx + sz, by + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
    ctx.lineWidth = 0.7;
    ctx.stroke();
  }

  // Dual-Layer Volumetric Hellfire Beam Pillar
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const beamPulse = 0.74 + 0.26 * Math.sin(t * 7.5 + seed);
  const rCol = ctx.createLinearGradient(x, y, x, y - 155);
  rCol.addColorStop(0, `rgba(253, 224, 71, ${0.68 * beamPulse})`);
  rCol.addColorStop(0.25, `rgba(239, 68, 68, ${0.52 * beamPulse})`);
  rCol.addColorStop(0.62, `rgba(190, 18, 60, ${0.26 * beamPulse})`);
  rCol.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = rCol;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.52, y);
  ctx.lineTo(x - rx * 0.86, y - 155);
  ctx.lineTo(x + rx * 0.86, y - 155);
  ctx.lineTo(x + rx * 0.52, y);
  ctx.closePath();
  ctx.fill();

  const innerBeam = ctx.createLinearGradient(x, y, x, y - 125);
  innerBeam.addColorStop(0, `rgba(255, 251, 235, ${0.72 * beamPulse})`);
  innerBeam.addColorStop(0.45, `rgba(251, 146, 60, ${0.34 * beamPulse})`);
  innerBeam.addColorStop(1, 'rgba(239, 68, 68, 0)');
  ctx.fillStyle = innerBeam;
  ctx.beginPath();
  ctx.moveTo(x - rx * 0.22, y);
  ctx.lineTo(x - rx * 0.36, y - 125);
  ctx.lineTo(x + rx * 0.36, y - 125);
  ctx.lineTo(x + rx * 0.22, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
  drawRealisticTurbulentFire(ctx, x, y, 28 * openP, 42 * openP, t, seed * 0.13, 3, fadeAlpha * 0.92);
}

/**
 * 4K-Crisp Dimensional Abyssal Portal — BACK HALF (behind Half-Emerged Arch-Demon):
 * Deep multi-shelf singularity tunnel, branching magma-violet plaza fractures,
 * rotating outer 16-glyph arcane ring, shattered uplifted cobblestones & volumetric shaft!
 */
function drawAbyssalPortal4KBack(
  ctx: CanvasRenderingContext2D,
  portalX: number,
  portalY: number,
  rx: number,
  ry: number,
  t: number,
  quakeBoost: number
): void {
  if (rx <= 2) return;
  ctx.save();

  // 1. Far-Reaching Seismic Plaza Fissures radiating across cobblestones
  for (let cr = 0; cr < 10; cr++) {
    const ang = cr * 0.628 + 0.18;
    const len1 = rx * (1.28 + (cr % 3) * 0.28 + quakeBoost * 0.32);
    const len2 = len1 * 1.42;
    const x0 = portalX + Math.cos(ang) * rx * 0.84;
    const y0 = portalY + Math.sin(ang) * ry * 0.84;
    const x1 = portalX + Math.cos(ang + 0.09) * len1;
    const y1 = portalY + Math.sin(ang + 0.09) * ry * (1.3 + (cr % 2) * 0.4);
    const x2 = portalX + Math.cos(ang - 0.06) * len2;
    const y2 = portalY + Math.sin(ang - 0.06) * ry * 1.75;

    ctx.strokeStyle = '#07020e';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.strokeStyle = cr % 2 === 0 ? 'rgba(192, 132, 252, 0.88)' : 'rgba(244, 63, 94, 0.85)';
    ctx.lineWidth = 1.05;
    ctx.stroke();
  }

  // 2. Outer Rotating 2.5D Arcane Seal Halo (16 Crisp Glyph Nodes)
  ctx.save();
  ctx.translate(portalX, portalY + 2);
  ctx.scale(1, ry / Math.max(1, rx));
  ctx.rotate(t * 0.68);
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = 'rgba(168, 85, 247, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.setLineDash([7, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, rx * 1.34, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let g = 0; g < 16; g++) {
    const ga = (g * Math.PI * 2) / 16;
    const gx = Math.cos(ga) * rx * 1.34;
    const gy = Math.sin(ga) * rx * 1.34;
    ctx.fillStyle = g % 4 === 0 ? '#67e8f9' : g % 2 === 0 ? '#f43f5e' : '#c084fc';
    ctx.beginPath();
    ctx.arc(gx, gy, g % 4 === 0 ? 2.1 : 1.35, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 3. Multi-Shelf 3D Gravitational Singularity Pit
  const outerGlow = ctx.createRadialGradient(portalX, portalY + 2, rx * 0.25, portalX, portalY + 2, rx * 1.32);
  outerGlow.addColorStop(0, '#010004');
  outerGlow.addColorStop(0.62, '#1e0538');
  outerGlow.addColorStop(0.86, 'rgba(244, 63, 94, 0.52)');
  outerGlow.addColorStop(1, 'rgba(147, 51, 234, 0)');
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.ellipse(portalX, portalY + 2, rx * 1.32, ry * 1.36, 0, 0, Math.PI * 2);
  ctx.fill();

  for (let shelf = 0; shelf < 4; shelf++) {
    const sf = 1.12 - shelf * 0.22;
    ctx.fillStyle = shelf === 3 ? '#010003' : shelf === 2 ? '#080114' : shelf === 1 ? '#120326' : '#240540';
    ctx.beginPath();
    ctx.ellipse(portalX, portalY + 2 + shelf * 0.9, Math.max(1, rx * sf), Math.max(1, ry * sf), 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 4. Uplifted Shattered Basalt Rim Slabs (Upper Back Half)
  for (let s = 0; s < 7; s++) {
    const ang = Math.PI + (s / 6) * Math.PI;
    const sx = portalX + Math.cos(ang) * rx * 1.07;
    const sy = portalY + 1 + Math.sin(ang) * ry * 1.07;
    const w = 5.5 + (s % 2) * 2.5;
    const h = 4.5 + (s % 3) * 2.0 + quakeBoost * 2.5;
    ctx.fillStyle = '#0e0a1c';
    ctx.beginPath();
    ctx.moveTo(sx - w * 0.6, sy + 1);
    ctx.lineTo(sx - w * 0.2, sy - h);
    ctx.lineTo(sx + w * 0.55, sy - h * 0.7);
    ctx.lineTo(sx + w * 0.65, sy + 1.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = s % 2 === 0 ? '#c084fc' : '#f43f5e';
    ctx.lineWidth = 0.85;
    ctx.stroke();
  }

  // 5. Crisp Back Event-Horizon Rings & Volumetric Abyss Shaft
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let r = 0; r < 7; r++) {
    const rs = 1.08 - r * 0.13;
    ctx.strokeStyle =
      r === 0 ? '#7e22ce' : r === 1 ? '#c084fc' : r === 2 ? '#f43f5e' : r === 3 ? '#38bdf8' : r === 4 ? '#fb7185' : r === 5 ? '#e0f2fe' : '#ffffff';
    ctx.lineWidth = 2.6 - r * 0.25;
    ctx.beginPath();
    ctx.ellipse(
      portalX,
      portalY + 1,
      Math.max(1, rx * rs),
      Math.max(1, ry * rs),
      Math.sin(t * 7 + r) * 0.06,
      Math.PI,
      Math.PI * 2
    );
    ctx.stroke();
  }

  const pBeam = ctx.createLinearGradient(portalX, portalY, portalX, portalY - 135);
  pBeam.addColorStop(0, 'rgba(168, 85, 247, 0.78)');
  pBeam.addColorStop(0.35, 'rgba(244, 63, 94, 0.38)');
  pBeam.addColorStop(0.75, 'rgba(56, 189, 248, 0.14)');
  pBeam.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = pBeam;
  ctx.beginPath();
  ctx.moveTo(portalX - rx * 0.92, portalY);
  ctx.lineTo(portalX - rx * 1.65, portalY - 135);
  ctx.lineTo(portalX + rx * 1.65, portalY - 135);
  ctx.lineTo(portalX + rx * 0.92, portalY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  ctx.restore();
}

/**
 * 4K-Crisp Dimensional Abyssal Portal — FRONT HALF (in front of Arch-Demon's submerged waist):
 * Spiraling accretion filaments, sharp front event-horizon refraction rings, foreground stone chunks,
 * volumetric abyss mist, suction streaks, and arcing lightning tendrils!
 */
function drawAbyssalPortal4KFront(
  ctx: CanvasRenderingContext2D,
  portalX: number,
  portalY: number,
  rx: number,
  ry: number,
  t: number,
  quakeBoost: number
): void {
  if (rx <= 2) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // 1. Rotating Spiraling Accretion Plasma Arms
  ctx.save();
  ctx.translate(portalX, portalY + 2);
  ctx.scale(1, ry / Math.max(1, rx));
  for (let arm = 0; arm < 6; arm++) {
    const baseA = t * 2.8 + (arm * Math.PI) / 3;
    ctx.strokeStyle = arm % 3 === 0 ? 'rgba(103, 232, 249, 0.72)' : arm % 2 === 0 ? 'rgba(244, 63, 94, 0.78)' : 'rgba(192, 132, 252, 0.78)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const rad = rx * (0.2 + f * 0.85);
      const ang = baseA + f * 2.1;
      const px = Math.cos(ang) * rad;
      const py = Math.sin(ang) * rad;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }
  ctx.restore();

  // 2. Crisp Concentric Front Event-Horizon Arcs
  for (let r = 0; r < 7; r++) {
    const rs = 1.08 - r * 0.13;
    ctx.strokeStyle =
      r === 0 ? '#7e22ce' : r === 1 ? '#c084fc' : r === 2 ? '#f43f5e' : r === 3 ? '#38bdf8' : r === 4 ? '#fb7185' : r === 5 ? '#e0f2fe' : '#ffffff';
    ctx.lineWidth = 2.6 - r * 0.25;
    ctx.beginPath();
    ctx.ellipse(
      portalX,
      portalY + 1,
      Math.max(1, rx * rs),
      Math.max(1, ry * rs),
      Math.sin(t * 7 + r) * 0.06,
      0,
      Math.PI
    );
    ctx.stroke();
  }

  // 3. Swirling Volumetric Waist-Masking Pit Mist
  const mistG = ctx.createRadialGradient(portalX + 6, portalY + 3, 2, portalX + 6, portalY + 3, rx * 0.96);
  mistG.addColorStop(0, 'rgba(192, 132, 252, 0.36)');
  mistG.addColorStop(0.5, 'rgba(244, 63, 94, 0.22)');
  mistG.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = mistG;
  ctx.beginPath();
  ctx.ellipse(portalX + 6, portalY + 2, rx * 0.96, ry * 0.9, 0, 0, Math.PI * 2);
  ctx.fill();

  // 4. Orbiting 3D Basalt Debris & Gravitational Suction Streaks
  for (let st = 0; st < 12; st++) {
    const a = t * 5.2 + st * 0.56;
    const ox = portalX + Math.cos(a) * rx * (0.7 + (st % 3) * 0.22);
    const oy = portalY - 4 - ((st * 13 + t * 24) % 56) - quakeBoost * 5;
    ctx.fillStyle = st % 3 === 0 ? '#c084fc' : st % 2 === 0 ? '#67e8f9' : '#64748b';
    ctx.fillRect(ox - 2.1, oy - 1.4, 4.2, 2.8);
  }

  // 5. High-Voltage Dimensional Lightning Tendrils
  if (Math.sin(t * 23) > 0.2) {
    drawJaggedLightning(ctx, portalX + Math.sin(t * 17) * rx * 0.72, portalY + 2, portalX + Math.cos(t * 13) * 48, portalY - 76, '#e879f9', 1.35, Math.floor(t * 27), 9);
  }
  if (Math.cos(t * 19) > 0.42) {
    drawJaggedLightning(ctx, portalX - Math.cos(t * 15) * rx * 0.65, portalY + 2, portalX - Math.sin(t * 11) * 42, portalY - 62, '#67e8f9', 1.05, Math.floor(t * 31) + 7, 8);
  }

  ctx.restore();
}

function drawPortalArchDemonHalfEmerged(
  ctx: CanvasRenderingContext2D,
  portalX: number,
  portalY: number,
  rx: number,
  ry: number,
  emergeOffset: number,
  grabTargetX: number,
  grabTargetY: number,
  gripProg: number,
  roaring: boolean,
  t: number
): void {
  if (rx <= 2) return;
  ctx.save();

  // Clip strictly inside upper atmosphere + portal pit bowl so waist & lower body sink inside!
  ctx.beginPath();
  ctx.ellipse(portalX, portalY + 2, rx * 1.12, ry * 1.1, 0, 0, Math.PI);
  ctx.lineTo(portalX - rx * 2.8, portalY - 155);
  ctx.lineTo(portalX + rx * 2.8, portalY - 155);
  ctx.closePath();
  ctx.clip();

  const lordX = portalX + 18;
  const lordY = portalY + 12 + emergeOffset;
  const breath = Math.sin(t * 7.2) * 1.5;

  // Massive Dark-Violet & Crimson Overlord Back Halo + Pulsing Aura
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const aGlow = ctx.createRadialGradient(lordX, lordY - 38, 6, lordX, lordY - 38, 68);
  aGlow.addColorStop(0, 'rgba(244, 63, 94, 0.56)');
  aGlow.addColorStop(0.45, 'rgba(147, 51, 234, 0.36)');
  aGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aGlow;
  ctx.beginPath();
  ctx.arc(lordX, lordY - 38, 68, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Unfurled Colossal Ribbed Demon Wings spreading out from Portal Abyss!
  const wingBeat = Math.sin(t * 9.5) * 4.5;
  for (const wSide of [-1, 1] as const) {
    ctx.fillStyle = '#090112';
    ctx.strokeStyle = wSide === -1 ? '#f43f5e' : '#a855f7';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(lordX + wSide * 14, lordY - 34 + breath);
    ctx.quadraticCurveTo(lordX + wSide * 46, lordY - 82 + wingBeat, lordX + wSide * 62, lordY - 52 + wingBeat * 0.6);
    ctx.lineTo(lordX + wSide * 50, lordY - 36 + wingBeat * 0.3);
    ctx.lineTo(lordX + wSide * 38, lordY - 24);
    ctx.lineTo(lordX + wSide * 26, lordY - 12);
    ctx.lineTo(lordX + wSide * 16, lordY + 18);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing Wing Bone Ribs & Runic Membrane Veins
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = wSide === -1 ? 'rgba(244, 63, 94, 0.55)' : 'rgba(192, 132, 252, 0.55)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(lordX + wSide * 15, lordY - 34 + breath);
    ctx.lineTo(lordX + wSide * 54, lordY - 52 + wingBeat * 0.6);
    ctx.moveTo(lordX + wSide * 15, lordY - 30 + breath);
    ctx.lineTo(lordX + wSide * 44, lordY - 36 + wingBeat * 0.3);
    ctx.stroke();
    ctx.restore();
  }

  // Orbiting Shattered Iron Crown / Abyssal Rune Halo behind Head
  const hx = lordX - 2;
  const hy = lordY - 52 + breath;
  ctx.save();
  ctx.translate(hx, hy - 3);
  ctx.rotate(t * 0.85);
  ctx.strokeStyle = 'rgba(244, 63, 94, 0.65)';
  ctx.lineWidth = 1.1;
  ctx.setLineDash([5, 4]);
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  for (let sp = 0; sp < 6; sp++) {
    const a = (sp * Math.PI) / 3;
    ctx.fillStyle = sp % 2 === 0 ? '#fde047' : '#c084fc';
    ctx.beginPath();
    ctx.arc(Math.cos(a) * 21, Math.sin(a) * 21, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Sculpted Colossal Armored Obsidian Torso (Waist sinks into swirling vortex below)
  const chestGrad = ctx.createLinearGradient(lordX - 26, lordY - 46, lordX + 26, lordY + 18);
  chestGrad.addColorStop(0, '#4a0626');
  chestGrad.addColorStop(0.5, '#1a031d');
  chestGrad.addColorStop(1, '#030006');
  ctx.fillStyle = chestGrad;
  ctx.beginPath();
  ctx.moveTo(lordX - 25, lordY - 44 + breath);
  ctx.lineTo(lordX + 23, lordY - 44 + breath);
  ctx.lineTo(lordX + 18, lordY + 28);
  ctx.lineTo(lordX - 18, lordY + 28);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Segmented Rib-Armor Plates & Lava Fissures across Chest
  ctx.strokeStyle = '#09010d';
  ctx.lineWidth = 1.4;
  for (let rib = 0; rib < 3; rib++) {
    const ryOff = lordY - 22 + rib * 7 + breath;
    ctx.beginPath();
    ctx.moveTo(lordX - 16 + rib * 1.5, ryOff - 2);
    ctx.lineTo(lordX - 2, ryOff + 2.5);
    ctx.lineTo(lordX + 15 - rib * 1.5, ryOff - 2);
    ctx.stroke();
  }

  // Blazing 3D Abyssal Furnace Core + Branching Lava Veins
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const corePulse = 0.85 + 0.15 * Math.sin(t * 14);
  const coreG = ctx.createRadialGradient(lordX - 2, lordY - 28 + breath, 1, lordX - 2, lordY - 28 + breath, 16);
  coreG.addColorStop(0, '#ffffff');
  coreG.addColorStop(0.35, `rgba(253, 224, 71, ${0.95 * corePulse})`);
  coreG.addColorStop(0.7, `rgba(244, 63, 94, ${0.75 * corePulse})`);
  coreG.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.arc(lordX - 2, lordY - 28 + breath, 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#fb7185';
  ctx.beginPath();
  ctx.moveTo(lordX - 2, lordY - 37 + breath);
  ctx.lineTo(lordX + 7, lordY - 28 + breath);
  ctx.lineTo(lordX - 2, lordY - 18 + breath);
  ctx.lineTo(lordX - 11, lordY - 28 + breath);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(lordX - 2, lordY - 28 + breath, 3.6, 0, Math.PI * 2);
  ctx.fill();

  // Glowing Lava Veins into Shoulders
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
  ctx.lineWidth = 1.05;
  ctx.beginPath();
  ctx.moveTo(lordX - 8, lordY - 30 + breath);
  ctx.lineTo(lordX - 20, lordY - 38 + breath);
  ctx.moveTo(lordX + 4, lordY - 30 + breath);
  ctx.lineTo(lordX + 18, lordY - 38 + breath);
  ctx.stroke();
  ctx.restore();

  // Double-Tiered Spiked Obsidian Pauldrons (Shoulders)
  for (const side of [-1, 1] as const) {
    const px = lordX + side * 22;
    const py = lordY - 40 + breath;
    ctx.fillStyle = '#14031b';
    ctx.beginPath();
    ctx.arc(px, py, 10.5, Math.PI * 0.72, Math.PI * 2.28);
    ctx.fill();
    ctx.strokeStyle = side === -1 ? '#f43f5e' : '#c084fc';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Inner Pauldron Tier & Runic Trim
    ctx.fillStyle = '#2e0522';
    ctx.beginPath();
    ctx.arc(px - side * 2, py + 2.5, 6.5, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();

    // Twin Jagged Shoulder Spikes
    ctx.fillStyle = '#07010d';
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(px - 3, py - 5);
    ctx.lineTo(px + side * 11, py - 21);
    ctx.lineTo(px + 4, py - 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(px + side * 4, py - 2);
    ctx.lineTo(px + side * 15, py - 11);
    ctx.lineTo(px + side * 6, py + 3);
    ctx.closePath();
    ctx.fill();
  }

  // Sculpted Towering Horned Demon Overlord Head &Helm
  ctx.fillStyle = '#22041b';
  ctx.beginPath();
  ctx.arc(hx, hy, 11.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#07010a';
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Brow Crest Plate
  ctx.fillStyle = '#0c0212';
  ctx.beginPath();
  ctx.moveTo(hx - 10, hy - 3);
  ctx.lineTo(hx - 1, hy - 11);
  ctx.lineTo(hx + 9, hy - 3);
  ctx.lineTo(hx - 1, hy - 1);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 0.85;
  ctx.stroke();

  // 4 Sweeping Ridged Obsidian Horns (2 Towering Crown Horns + 2 Side Temple Horns)
  for (const hSide of [-1, 1] as const) {
    ctx.fillStyle = '#09010e';
    ctx.beginPath();
    ctx.moveTo(hx + hSide * 4, hy - 7);
    ctx.quadraticCurveTo(hx + hSide * 25, hy - 23, hx + hSide * 15, hy - 38);
    ctx.quadraticCurveTo(hx + hSide * 11, hy - 21, hx + hSide * 8.5, hy - 5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 0.9;
    ctx.stroke();

    // Secondary Side Temple Horn
    ctx.fillStyle = '#140318';
    ctx.beginPath();
    ctx.moveTo(hx + hSide * 8, hy - 2);
    ctx.quadraticCurveTo(hx + hSide * 18, hy - 6, hx + hSide * 20, hy - 15);
    ctx.quadraticCurveTo(hx + hSide * 14, hy - 4, hx + hSide * 8, hy + 2);
    ctx.closePath();
    ctx.fill();
  }

  // Blazing Gold-White Eyes + Trailing Flame Wisps
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.moveTo(hx - 7.5, hy - 3.2);
  ctx.lineTo(hx - 1.5, hy - 0.6);
  ctx.lineTo(hx - 5.8, hy + 1.0);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(hx + 5.5, hy - 3.2);
  ctx.lineTo(hx + 0.2, hy - 0.6);
  ctx.lineTo(hx + 4.0, hy + 1.0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Articulated Roaring Fanged Maw with Inner Hellfire Vapor
  if (roaring) {
    ctx.fillStyle = '#4c0519';
    ctx.beginPath();
    ctx.ellipse(hx - 1.2, hy + 5.6, 5.2, 3.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.ellipse(hx - 1.2, hy + 5.8, 3.4, 2.0, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let fIdx = -2; fIdx <= 2; fIdx++) {
      ctx.fillRect(hx - 1.2 + fIdx * 1.9, hy + 2.8, 0.9, 1.9);
      ctx.fillRect(hx - 1.2 + fIdx * 1.9, hy + 6.9, 0.85, 1.5);
    }
  }

  // Secondary Clawed Arm (Right-Side of Portal): Muscular Bicep + Runic Bracer + Claws Digging Into Cobblestone Rim!
  const rimElbowX = lordX + 34;
  const rimElbowY = lordY - 18 + breath;
  const rimHandX = lordX + 27;
  const rimHandY = portalY + 2;
  ctx.strokeStyle = '#090212';
  ctx.lineWidth = 8.8;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(lordX + 21, lordY - 36 + breath);
  ctx.lineTo(rimElbowX, rimElbowY);
  ctx.lineTo(rimHandX, rimHandY);
  ctx.stroke();
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(rimElbowX, rimElbowY);
  ctx.lineTo(rimHandX, rimHandY);
  ctx.stroke();
  for (let fc = 0; fc < 4; fc++) {
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(rimHandX - 4.5 + fc * 3, rimHandY + 1.5, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  // Giant Grabbing Arm Reaching Across to Hero Kael (Bicep -> Spiked Elbow -> Forearm -> Rear Palm)
  const grip = easeOutCubic(gripProg);
  const shX = lordX - 20;
  const shY = lordY - 34 + breath;
  const armMidX = lerp(shX, grabTargetX, 0.48);
  const armMidY = lerp(shY, grabTargetY, 0.44) - 8;

  ctx.strokeStyle = '#080110';
  ctx.lineWidth = 10.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.quadraticCurveTo(armMidX, armMidY, grabTargetX, grabTargetY);
  ctx.stroke();

  // Spiked Forearm Armor Plating & Molten Vein
  ctx.strokeStyle = '#c084fc';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(shX - 1, shY + 1);
  ctx.quadraticCurveTo(armMidX - 1, armMidY - 1, grabTargetX - 1, grabTargetY - 1);
  ctx.stroke();

  // Elbow Armor Spur
  ctx.fillStyle = '#14031b';
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 0.85;
  ctx.beginPath();
  ctx.moveTo(armMidX - 2, armMidY - 3);
  ctx.lineTo(armMidX + 4, armMidY - 11);
  ctx.lineTo(armMidX + 4, armMidY - 1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Back Palm of Grabbing Hand behind Kael
  ctx.fillStyle = '#11031b';
  ctx.beginPath();
  ctx.ellipse(grabTargetX + 1.5, grabTargetY, 6.8 * lerp(0.85, 1, grip), 4.8, -0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 1.05;
  ctx.stroke();

  ctx.restore();
}

/**
 * Foreground 3D Claw Fingers & Glowing Abyssal Gravity Chains wrapping OVER Hero Kael
 * so Kael visibly struggles INSIDE the Arch-Demon's grip while being hauled into the portal!
 */
function drawArchDemonForegroundGrip(
  ctx: CanvasRenderingContext2D,
  portalX: number,
  portalY: number,
  rx: number,
  ry: number,
  grabTargetX: number,
  grabTargetY: number,
  gripProg: number,
  t: number
): void {
  if (rx <= 2 || gripProg <= 0.02) return;
  const grip = easeOutCubic(gripProg);
  ctx.save();

  ctx.beginPath();
  ctx.ellipse(portalX, portalY + 2, rx * 1.12, ry * 1.1, 0, 0, Math.PI);
  ctx.lineTo(portalX - rx * 2.8, portalY - 155);
  ctx.lineTo(portalX + rx * 2.8, portalY - 155);
  ctx.closePath();
  ctx.clip();

  // Glowing Purple-Crimson Abyssal Gravity Chains tethering Kael into the Pit!
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = grip * 0.92;
  for (let ch = 0; ch < 2; ch++) {
    const startX = portalX + (ch === 0 ? -16 : 12);
    const startY = portalY + 2;
    const targetX = grabTargetX - (ch === 0 ? 3 : 1);
    const targetY = grabTargetY + (ch === 0 ? -4 : 5);
    const sag = Math.sin(t * 22 + ch * 2) * 3;
    ctx.strokeStyle = ch === 0 ? '#c084fc' : '#f43f5e';
    ctx.lineWidth = 1.85;
    ctx.setLineDash([4, 2.5]);
    ctx.lineDashOffset = -t * 28;
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.quadraticCurveTo((startX + targetX) * 0.5, Math.max(startY, targetY) + 6 + sag, targetX, targetY);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.restore();

  // 4 Articulated Foreground Claws + Thumb Curling Tightly Around Hero Kael
  for (let c = 0; c < 4; c++) {
    const sp = (c - 1.5) * 3.1;
    const curl = lerp(9.2, 4.6, grip);
    const knX = grabTargetX - curl;
    const knY = grabTargetY - 4.8 + sp * 0.4;
    const tipX = grabTargetX + 3.8;
    const tipY = grabTargetY - 1.4 + sp * 0.4;

    ctx.strokeStyle = '#12031d';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(grabTargetX + 4.5, grabTargetY + sp * 0.45);
    ctx.quadraticCurveTo(knX, knY, tipX, tipY);
    ctx.stroke();

    // Knuckle Rim Highlight
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(grabTargetX + 3.5, grabTargetY + sp * 0.42);
    ctx.quadraticCurveTo(knX, knY - 0.5, tipX, tipY);
    ctx.stroke();

    // Razor Glowing Talon Tip
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 1.25, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function IntroCinematic({ t, onComplete }: IntroCinematicProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const completedRef = useRef(false);
  const [titlePhase, setTitlePhase] = useState<'none' | 'shadow' | 'of' | 'aether'>('none');
  const [fadeOutOpacity, setFadeOutOpacity] = useState(0);
  const [soundReady, setSoundReady] = useState(() => audio.isRunning() && !audio.isMuted());
  const [muted, setMuted] = useState(() => audio.isMuted());

  const finishIntro = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    audio.unlock();
    onComplete();
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    audio.unlock();
    audio.playSfx('uiClose');
    finishIntro();
  }, [finishIntro]);

  const handleUnlockOrToggleAudio = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    if (!audio.isRunning()) {
      const running = audio.unlock();
      if (audio.isMuted()) {
        audio.setMuted(false);
        setMuted(false);
      }
      setSoundReady(running);
      audio.playSfx('ui');
    } else {
      const nextMuted = audio.toggleMute();
      setMuted(nextMuted);
      setSoundReady(!nextMuted && audio.isRunning());
    }
  }, []);

  useEffect(() => {
    const unlockedInitially = audio.unlock();
    setSoundReady(unlockedInitially && !audio.isMuted());

    const unlockOnGesture = (ev: Event) => {
      const target = ev.target as HTMLElement | null;
      if (target?.closest('[data-intro-skip="true"]')) return;
      const ok = audio.unlock();
      setSoundReady(ok && !audio.isMuted());
    };

    window.addEventListener('pointerdown', unlockOnGesture, { passive: true });
    window.addEventListener('keydown', unlockOnGesture);
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: false }) ?? canvas.getContext('2d');
    if (!ctx) return;

    const introSword = getSwordById('cosmic_genesis') ?? getSwordById('aether_absolution');
    const firedCues = new Set<string>();
    const fireCue = (key: string, fn: () => void) => {
      if (firedCues.has(key)) return;
      firedCues.add(key);
      fn();
    };

    const makeBloodDrops = (seedOffset: number): BloodDroplet[] =>
      Array.from({ length: 8 }, (_, k) => ({
        dx: ((k % 2 === 0 ? 1 : -1) * (6 + ((k * 5 + seedOffset) % 13))),
        dz: ((k * 3 + seedOffset) % 7) - 3,
        r: 1.1 + ((k + seedOffset) % 3) * 0.45,
      }));

    // 5 Villagers (EXACT same adult human size as Hero Kael!)
    const villagers: IntroVillager[] = [
      {
        id: 1,
        name: 'Elder Rowan',
        baseX: 102,
        baseZ: -4,
        x: 102,
        z: -4,
        facing: 1,
        tunicColor: '#4338ca',
        cloakColor: '#1e1b4b',
        trimColor: '#fde047',
        hairColor: '#e2e8f0',
        skinColor: '#f5d0b5',
        heightScale: 1.0,
        isElder: true,
        dieAt: null,
        fleeTargetX: 66,
        fleeTargetZ: 2,
        hitFlash: 0,
        dead: false,
        deathTime: 0,
        bloodPoolSeed: [],
      },
      {
        id: 2,
        name: 'Lira',
        baseX: 158,
        baseZ: 6,
        x: 158,
        z: 6,
        facing: -1,
        tunicColor: '#0f766e',
        cloakColor: '#134e4a',
        trimColor: '#5eead4',
        hairColor: '#9a3412',
        skinColor: '#fde0c8',
        heightScale: 0.96,
        hasBasket: true,
        dieAt: null,
        fleeTargetX: 146,
        fleeTargetZ: 8,
        hitFlash: 0,
        dead: false,
        deathTime: 0,
        bloodPoolSeed: [],
      },
      {
        id: 3,
        name: 'Tomas',
        baseX: 218,
        baseZ: 9,
        x: 218,
        z: 9,
        facing: 1,
        tunicColor: '#b45309',
        cloakColor: '#78350f',
        trimColor: '#fcd34d',
        hairColor: '#451a03',
        skinColor: '#f5cba7',
        heightScale: 1.0,
        hasLantern: true,
        dieAt: 5.75,
        fleeTargetX: 234,
        fleeTargetZ: 10,
        hitFlash: 0,
        dead: false,
        deathTime: 0,
        bloodPoolSeed: makeBloodDrops(3),
      },
      {
        id: 4,
        name: 'Garrick',
        baseX: 286,
        baseZ: -2,
        x: 286,
        z: -2,
        facing: -1,
        tunicColor: '#7c2d12',
        cloakColor: '#431407',
        trimColor: '#fb923c',
        hairColor: '#1e1b4b',
        skinColor: '#e8b998',
        heightScale: 1.03,
        dieAt: 6.72,
        fleeTargetX: 306,
        fleeTargetZ: -1,
        hitFlash: 0,
        dead: false,
        deathTime: 0,
        bloodPoolSeed: makeBloodDrops(7),
      },
      {
        id: 5,
        name: 'Milo',
        baseX: 132,
        baseZ: 12,
        x: 132,
        z: 12,
        facing: 1,
        tunicColor: '#0369a1',
        cloakColor: '#0c4a6e',
        trimColor: '#7dd3fc',
        hairColor: '#713f12',
        skinColor: '#fde2c8',
        heightScale: 0.78,
        dieAt: null,
        fleeTargetX: 94,
        fleeTargetZ: 12,
        hitFlash: 0,
        dead: false,
        deathTime: 0,
        bloodPoolSeed: [],
      },
    ];

    // 4 Towering 2.5D Hell Demons (~45-54px tall, towering over ~25.9px Kael & Villagers!)
    const demons: IntroDemon[] = [
      {
        id: 1,
        cls: 'hellblade',
        emergeAt: 4.18,
        fissureX: 204,
        fissureZ: 8,
        x: 204,
        y: GROUND_Y + 54,
        z: 8,
        facing: 1,
        scale: 1.24,
        killAt: 10.75,
        dead: false,
        deathProgress: 0,
        impaled: false,
        parriedBack: 0,
        hurtHit: 0,
        kBeamHitAt: null,
        lunge: 0,
        roaring: false,
        primaryColor: '#fb7185',
        coreColor: '#fde047',
      },
      {
        id: 2,
        cls: 'ripper',
        emergeAt: 4.46,
        fissureX: 274,
        fissureZ: -2,
        x: 274,
        y: GROUND_Y + 52,
        z: -2,
        facing: 1,
        scale: 1.18,
        killAt: 14.08,
        dead: false,
        deathProgress: 0,
        impaled: false,
        parriedBack: 0,
        hurtHit: 0,
        kBeamHitAt: 13.38,
        lunge: 0,
        roaring: false,
        primaryColor: '#f97316',
        coreColor: '#fb923c',
      },
      {
        id: 3,
        cls: 'dreadfiend',
        emergeAt: 4.76,
        fissureX: 334,
        fissureZ: 11,
        x: 334,
        y: GROUND_Y + 52,
        z: 11,
        facing: -1,
        scale: 1.22,
        killAt: 14.38,
        dead: false,
        deathProgress: 0,
        impaled: false,
        parriedBack: 0,
        hurtHit: 0,
        kBeamHitAt: 13.52,
        lunge: 0,
        roaring: false,
        primaryColor: '#f43f5e',
        coreColor: '#fda4af',
      },
      {
        id: 4,
        cls: 'juggernaut',
        emergeAt: 5.06,
        fissureX: 394,
        fissureZ: 2,
        x: 394,
        y: GROUND_Y + 58,
        z: 2,
        facing: -1,
        scale: 1.38,
        killAt: 14.72,
        dead: false,
        deathProgress: 0,
        impaled: false,
        parriedBack: 0,
        hurtHit: 0,
        kBeamHitAt: 13.68,
        lunge: 0,
        roaring: false,
        primaryColor: '#ef4444',
        coreColor: '#fde047',
      },
    ];

    const particles: IntroParticle[] = [];
    const slashes: IntroSlashArc[] = [];
    const shockRings: IntroShockRing[] = [];
    const wisps: SoulWisp[] = [];
    const ghosts: KaelGhost[] = [];
    const scarfNodes: Array<{ x: number; y: number }> = Array.from({ length: 8 }, () => ({
      x: 90,
      y: -30,
    }));

    const spawnBurst = (
      x: number,
      y: number,
      count: number,
      colors: string[],
      speedScale = 1,
      isCrystal = false,
      additive = true,
      isBlood = false
    ) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (26 + Math.random() * 112) * speedScale;
        particles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 44 * speedScale,
          gravity: isBlood ? 220 : isCrystal ? 115 : 150,
          life: isBlood ? 0.55 + Math.random() * 0.45 : 0.5 + Math.random() * 0.62,
          maxLife: 1.12,
          size: isCrystal ? 2.4 + Math.random() * 1.9 : isBlood ? 1.3 + Math.random() * 1.6 : 1.5 + Math.random() * 2.2,
          color: colors[i % colors.length],
          isCrystal,
          isBlood,
          additive,
        });
      }
    };

    let rafId = 0;
    const startMs = performance.now();
    let prevMs = startMs;
    let lastTitlePhase: 'none' | 'shadow' | 'of' | 'aether' = 'none';
    let flashWhite = 0;
    let flashRed = 0;

    const renderFrame = (nowMs: number) => {
      const t = (nowMs - startMs) / 1000;
      const dt = Math.min(0.033, Math.max(0.001, (nowMs - prevMs) / 1000));
      prevMs = nowMs;

      if (t >= TOTAL_DURATION) {
        finishIntro();
        return;
      }

      // ----------------------------------------------------------------------
      // AUDIO, VOICE & COMBAT CUES (27.0s)
      // ----------------------------------------------------------------------
      if (t >= 0.15) fireCue('village_wind', () => audio.playIntroVillageWind());
      if (t >= 2.75) fireCue('hell_tremor', () => audio.playIntroHellTremor());
      if (t >= 4.0) {
        fireCue('hell_erupt', () => {
          audio.playIntroHellErupt();
          flashRed = 0.52;
          shockRings.push({ x: 280, y: GROUND_Y + 4, maxRx: 140, life: 0.75, maxLife: 0.75, color: '#ef4444', lineWidth: 2.8 });
          for (const fx of [204, 274, 334, 394]) {
            spawnBurst(fx, GROUND_Y, 24, ['#fb923c', '#ef4444', '#fde047', '#dc2626'], 1.2);
          }
        });
      }
      if (t >= 4.45) fireCue('villager_gasp_0', () => audio.playIntroVillagerScream(0));
      if (t >= 5.55) fireCue('villager_gasp_1', () => audio.playIntroVillagerScream(1));
      if (t >= 5.62) {
        fireCue('kill_v1', () => {
          audio.playIntroDemonStrike();
          flashRed = 0.28;
          const vy = zToScreenY(10);
          slashes.push({
            x: 232,
            y: vy - 12,
            startAng: -1.4,
            endAng: 1.05,
            radius: 26,
            thickness: 4.5,
            life: 0.36,
            maxLife: 0.36,
            color: '#dc2626',
            coreColor: '#fde047',
          });
          spawnBurst(234, vy - 11, 24, ['#991b1b', '#dc2626', '#b91c1c', '#ef4444'], 1.05, false, false, true);
          spawnBurst(234, vy - 12, 12, ['#fb923c', '#fde047'], 0.9, false, true, false);
          wisps.push({ x: 234, y: vy - 15, life: 2.2, maxLife: 2.2 });
        });
      }
      if (t >= 6.52) fireCue('villager_gasp_2', () => audio.playIntroVillagerScream(2));
      if (t >= 6.6) {
        fireCue('kill_v2', () => {
          audio.playIntroDemonStrike();
          flashRed = 0.28;
          const vy = zToScreenY(-1);
          slashes.push({
            x: 304,
            y: vy - 12,
            startAng: -1.25,
            endAng: 1.15,
            radius: 26,
            thickness: 4.5,
            life: 0.36,
            maxLife: 0.36,
            color: '#b91c1c',
            coreColor: '#ffffff',
          });
          spawnBurst(306, vy - 11, 24, ['#991b1b', '#dc2626', '#7f1d1d', '#ef4444'], 1.05, false, false, true);
          spawnBurst(306, vy - 12, 12, ['#fb923c', '#fde047'], 0.9, false, true, false);
          wisps.push({ x: 306, y: vy - 15, life: 2.2, maxLife: 2.2 });
        });
      }
      if (t >= 7.45) fireCue('lira_trip_scream', () => audio.playIntroVillagerScream(0));
      if (t >= 7.88) {
        fireCue('hero_leap', () => {
          audio.playIntroHeroDrop();
          flashWhite = 0.32;
          spawnBurst(158, zToScreenY(7) - 6, 16, ['#67e8f9', '#fde047', '#ffffff'], 0.95, true);
        });
      }
      if (t >= 8.18) {
        // LAST-SECOND HERO PARRY RESCUE CLANG!
        fireCue('hero_parry_clash', () => {
          audio.playIntroParryClash();
          flashWhite = 0.48;
          const py = zToScreenY(8);
          shockRings.push({ x: 168, y: py - 12, maxRx: 52, life: 0.48, maxLife: 0.48, color: '#fde047', lineWidth: 2.6 });
          slashes.push({
            x: 168,
            y: py - 14,
            startAng: -1.9,
            endAng: -0.35,
            radius: 28,
            thickness: 5.0,
            life: 0.32,
            maxLife: 0.32,
            color: '#fde047',
            coreColor: '#ffffff',
          });
          spawnBurst(169, py - 15, 34, ['#fde047', '#ffffff', '#67e8f9', '#fb923c'], 1.45, true);
        });
      }
      if (t >= 8.65) {
        // Rapid Sword Duel Exchange hit #1 on Demon 1 before Stomach Impale!
        fireCue('duel_d1_slash', () => {
          audio.playIntroHeroSlay(0);
          const py = zToScreenY(8);
          slashes.push({
            x: 184,
            y: py - 15,
            startAng: -1.1,
            endAng: 0.95,
            radius: 26,
            thickness: 4.5,
            life: 0.3,
            maxLife: 0.3,
            color: '#67e8f9',
            coreColor: '#ffffff',
          });
          spawnBurst(190, py - 16, 20, ['#67e8f9', '#fde047', '#fb7185'], 1.15, true);
        });
      }
      if (t >= 9.25) {
        // STOMACH IMPALE ("qorniga qilich tiqish")!
        fireCue('hero_stomach_impale', () => {
          audio.playIntroHeroImpale();
          flashWhite = 0.42;
          const py = zToScreenY(8);
          slashes.push({
            x: 196,
            y: py - 15,
            startAng: -0.38,
            endAng: 0.38,
            radius: 34,
            thickness: 5.2,
            life: 0.34,
            maxLife: 0.34,
            color: '#67e8f9',
            coreColor: '#ffffff',
          });
          spawnBurst(198, py - 16, 32, ['#67e8f9', '#fb7185', '#fde047', '#ffffff'], 1.35, true);
        });
      }
      if (t >= 10.75) {
        fireCue('demon1_shatter', () => {
          audio.playIntroHeroSlay(2);
          flashWhite = 0.3;
          const py = zToScreenY(8);
          shockRings.push({ x: 202, y: py, maxRx: 44, life: 0.5, maxLife: 0.5, color: '#67e8f9', lineWidth: 2.2 });
          spawnBurst(202, py - 18, 38, ['#fb7185', '#fde047', '#67e8f9', '#ffffff'], 1.45, true);
        });
      }
      if (t >= 11.05) fireCue('demon_charge_roar', () => audio.playIntroDemonCharge());
      if (t >= 11.55) {
        // Clash #1 vs Ripper (Demon 2) during agile plaza melee!
        fireCue('melee_clash_ripper', () => {
          audio.playIntroParryClash();
          const py = zToScreenY(2);
          shockRings.push({ x: 232, y: py - 14, maxRx: 38, life: 0.38, maxLife: 0.38, color: '#67e8f9', lineWidth: 2.2 });
          slashes.push({
            x: 234,
            y: py - 16,
            startAng: -1.35,
            endAng: 1.05,
            radius: 30,
            thickness: 4.8,
            life: 0.32,
            maxLife: 0.32,
            color: '#67e8f9',
            coreColor: '#ffffff',
          });
          spawnBurst(238, py - 16, 26, ['#67e8f9', '#fde047', '#fb923c'], 1.25, true);
        });
      }
      if (t >= 12.12) {
        // Agile crescent sweep knocking Dreadfiend & Juggernaut back into kill zone!
        fireCue('melee_sweep_all', () => {
          audio.playIntroHeroSlay(1);
          const py = zToScreenY(6);
          slashes.push({
            x: 224,
            y: py - 16,
            startAng: -0.95,
            endAng: 0.95,
            radius: 42,
            thickness: 5.5,
            life: 0.34,
            maxLife: 0.34,
            color: '#38bdf8',
            coreColor: '#ffffff',
          });
          spawnBurst(250, py - 18, 28, ['#67e8f9', '#ffffff', '#fde047'], 1.35, true);
        });
      }
      if (t >= 12.65) fireCue('k_skill_cast', () => audio.playIntroSkillK());
      if (t >= 13.32) {
        fireCue('k_skill_detonate', () => {
          audio.playSfx('aetherBurst');
          flashWhite = 0.65;
          shockRings.push({ x: 245, y: GROUND_Y + 4, maxRx: 140, life: 0.72, maxLife: 0.72, color: '#67e8f9', lineWidth: 3.0 });
          spawnBurst(256, GROUND_Y - 16, 30, ['#67e8f9', '#ffffff', '#fde047'], 1.6, true);
        });
      }
      if (t >= 14.08) {
        fireCue('k_shatter_d2', () => {
          audio.playIntroHeroSlay(0);
          spawnBurst(256, zToScreenY(-2) - 18, 36, ['#67e8f9', '#fb923c', '#ffffff', '#fde047'], 1.6, true);
          shockRings.push({ x: 256, y: zToScreenY(-2), maxRx: 42, life: 0.45, maxLife: 0.45, color: '#67e8f9', lineWidth: 2.2 });
        });
      }
      if (t >= 14.38) {
        fireCue('k_shatter_d3', () => {
          audio.playIntroHeroSlay(1);
          spawnBurst(292, zToScreenY(11) - 18, 38, ['#fde047', '#f43f5e', '#67e8f9', '#ffffff'], 1.65, true);
          shockRings.push({ x: 292, y: zToScreenY(11), maxRx: 46, life: 0.45, maxLife: 0.45, color: '#fde047', lineWidth: 2.2 });
        });
      }
      if (t >= 14.72) {
        fireCue('k_shatter_d4', () => {
          audio.playIntroHeroSlay(3);
          flashWhite = 0.42;
          spawnBurst(332, zToScreenY(2) - 22, 52, ['#ffffff', '#38bdf8', '#fde047', '#ef4444'], 1.9, true);
          shockRings.push({ x: 332, y: zToScreenY(2), maxRx: 64, life: 0.6, maxLife: 0.6, color: '#ffffff', lineWidth: 2.8 });
        });
      }

      // Act V: Colossal Half-Emerged Arch-Demon Overlord Portal Ambush!
      if (t >= 15.85) {
        fireCue('portal_open', () => {
          audio.playIntroPortalOpen();
          shockRings.push({ x: 216, y: zToScreenY(8) + 2, maxRx: 78, life: 0.6, maxLife: 0.6, color: '#a855f7', lineWidth: 2.4 });
          spawnBurst(216, zToScreenY(8) + 2, 28, ['#c084fc', '#67e8f9', '#475569'], 1.15, true);
        });
      }
      if (t >= 16.35) {
        fireCue('arch_demon_emerge', () => {
          audio.playIntroHellErupt();
          flashRed = 0.42;
          shockRings.push({ x: 216, y: zToScreenY(8) + 2, maxRx: 118, life: 0.78, maxLife: 0.78, color: '#f43f5e', lineWidth: 3.2 });
          shockRings.push({ x: 216, y: zToScreenY(8) + 2, maxRx: 76, life: 0.56, maxLife: 0.56, color: '#c084fc', lineWidth: 2.5 });
          // Shattered plaza cobblestone boulders + magma-violet eruption!
          spawnBurst(216, zToScreenY(8) + 2, 42, ['#c084fc', '#f43f5e', '#fb7185', '#ffffff'], 1.65, true);
          spawnBurst(216, zToScreenY(8) + 2, 26, ['#334155', '#1e293b', '#475569', '#64748b'], 1.55, false, false, false);
        });
      }
      if (t >= 16.85) {
        fireCue('hand_grab', () => {
          audio.playIntroHandGrab();
          flashWhite = 0.24;
          shockRings.push({ x: 194, y: zToScreenY(8), maxRx: 58, life: 0.48, maxLife: 0.48, color: '#c084fc', lineWidth: 2.4 });
          spawnBurst(194, zToScreenY(8), 28, ['#c084fc', '#f43f5e', '#ffffff'], 1.25, true);
        });
      }
      if (t >= 20.6) {
        fireCue('portal_implode', () => {
          audio.playIntroPortalImplode();
          flashWhite = 0.4;
          spawnBurst(214, zToScreenY(8) + 2, 44, ['#c084fc', '#f43f5e', '#67e8f9'], 1.45, true);
        });
      }

      // Act VI Title Cues (21.1s -> 27.0s)
      let desiredTitlePhase: 'none' | 'shadow' | 'of' | 'aether' = 'none';
      if (t >= 22.85) {
        desiredTitlePhase = 'aether';
        fireCue('title_aether', () => audio.playIntroTitleWord('aether'));
      } else if (t >= 22.05) {
        desiredTitlePhase = 'of';
        fireCue('title_of', () => audio.playIntroTitleWord('of'));
      } else if (t >= 21.25) {
        desiredTitlePhase = 'shadow';
        fireCue('title_shadow', () => audio.playIntroTitleWord('shadow'));
      }
      if (desiredTitlePhase !== lastTitlePhase) {
        lastTitlePhase = desiredTitlePhase;
        setTitlePhase(desiredTitlePhase);
      }

      if (t >= 26.1) {
        setFadeOutOpacity(clamp01((t - 26.1) / 0.9));
      }

      // ----------------------------------------------------------------------
      // UPDATE PARTICLES, SLASHES, SHOCKRINGS, WISPS
      // ----------------------------------------------------------------------
      flashWhite = Math.max(0, flashWhite - dt * 2.1);
      flashRed = Math.max(0, flashRed - dt * 1.9);

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += pt.gravity * dt;
        pt.life -= dt;
        if (pt.life <= 0) particles.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
      for (let i = shockRings.length - 1; i >= 0; i--) {
        shockRings[i].life -= dt;
        if (shockRings[i].life <= 0) shockRings.splice(i, 1);
      }
      for (let i = wisps.length - 1; i >= 0; i--) {
        wisps[i].y -= 22 * dt;
        wisps[i].x += Math.sin(t * 6 + i) * 11 * dt;
        wisps[i].life -= dt;
        if (wisps[i].life <= 0) wisps.splice(i, 1);
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].life -= dt;
        if (ghosts[i].life <= 0) ghosts.splice(i, 1);
      }

      const tremorFactor = t >= 2.75 && t < 4.0 ? clamp01((t - 2.75) / 1.25) : 0;
      const hellFactor =
        t < 3.95
          ? tremorFactor * 0.35
          : t < 13.35
          ? 1
          : t < 15.6
          ? 1 - clamp01((t - 13.35) / 1.8) * 0.82
          : 0.25;

      if (t >= 4.0 && t < 14.8 && particles.length < 135 && Math.random() < 0.72) {
        const rifts = [
          { x: 204, z: 8 },
          { x: 274, z: -2 },
          { x: 334, z: 11 },
          { x: 394, z: 2 },
        ];
        const rf = rifts[Math.floor(Math.random() * rifts.length)];
        particles.push({
          x: rf.x + (Math.random() - 0.5) * 24,
          y: zToScreenY(rf.z) + 2,
          vx: (Math.random() - 0.5) * 26,
          vy: -52 - Math.random() * 72,
          gravity: -14,
          life: 0.7 + Math.random() * 0.9,
          maxLife: 1.6,
          size: 1.3 + Math.random() * 1.9,
          color: Math.random() < 0.5 ? '#fb923c' : Math.random() < 0.7 ? '#ef4444' : '#fde047',
          additive: true,
        });
      }

      // ----------------------------------------------------------------------
      // UPDATE 5 VILLAGERS
      // ----------------------------------------------------------------------
      const panicking = t >= 4.05 && t < 8.4;
      const shocked = t >= 16.4 && t < 20.9;
      const relieved = t >= 10.75 && t < 16.1;

      for (const v of villagers) {
        if (v.dead) continue;
        v.tripped = false;
        v.glanceBack = false;

        if (t < 4.05) {
          v.x = v.baseX + Math.sin(t * 0.78 + v.id * 1.7) * 8;
          v.facing = Math.cos(t * 0.78 + v.id * 1.7) >= 0 ? 1 : -1;
        } else if (v.id === 2) {
          if (t < 7.4) {
            const p = clamp01((t - 4.1) / 2.2);
            v.x = lerp(v.baseX, 146, easeOutCubic(p));
            v.facing = -1;
            v.glanceBack = p < 0.85;
          } else if (t < 8.3) {
            v.x = 146 - (t - 7.4) * 4;
            v.facing = 1;
            v.tripped = true;
          } else {
            const sp = clamp01((t - 8.3) / 1.1);
            v.x = lerp(142, 86, easeOutCubic(sp));
            v.facing = sp < 0.88 ? -1 : 1;
          }
        } else if (v.dieAt === null) {
          if (t < 8.4) {
            const p = clamp01((t - 4.1) / 2.5);
            v.x = lerp(v.baseX, v.fleeTargetX, easeOutCubic(p));
            v.facing = -1;
            v.glanceBack = t < 6.6;
          } else {
            v.x = v.fleeTargetX;
            v.facing = 1;
          }
        } else {
          if (t < v.dieAt) {
            const p = clamp01((t - 4.1) / (v.dieAt - 4.1));
            v.x = lerp(v.baseX, v.fleeTargetX, p);
            v.facing = v.fleeTargetX >= v.baseX ? 1 : -1;
            v.glanceBack = p > 0.35;
          } else {
            v.hitFlash += dt * 4.5;
            if (v.hitFlash >= 1) {
              v.dead = true;
              v.deathTime = t;
            }
          }
        }
      }

      // ----------------------------------------------------------------------
      // UPDATE 4 DEMONS (WITH EXTENDED SWORD COMBAT + K-SKILL ANNIHILATION)
      // ----------------------------------------------------------------------
      for (const d of demons) {
        if (t < d.emergeAt) continue;
        if (d.dead) {
          d.deathProgress = Math.min(1, d.deathProgress + dt * 2.1);
          continue;
        }
        const emergeP = clamp01((t - d.emergeAt) / 0.85);
        d.y = lerp(GROUND_Y + 56, GROUND_Y, easeOutCubic(emergeP));
        d.lunge = Math.max(0, d.lunge - dt * 2.4);
        d.parriedBack = Math.max(0, d.parriedBack - dt * 2.2);
        d.hurtHit = Math.max(0, d.hurtHit - dt * 2.6);
        d.roaring = emergeP > 0.35 && emergeP < 0.95;

        if (emergeP >= 1) {
          if (d.id === 1) {
            if (t < 5.85) {
              d.x = lerp(204, 224, clamp01((t - 5.05) / 0.65));
              d.facing = 1;
              if (Math.abs(t - 5.62) < 0.25) d.lunge = 1;
            } else if (t < 8.18) {
              d.x = lerp(224, 174, clamp01((t - 6.0) / 1.8));
              d.facing = -1;
              if (t >= 7.55) {
                d.lunge = clamp01((t - 7.55) / 0.6);
                d.roaring = true;
              }
            } else if (t < 8.65) {
              const kb = clamp01((t - 8.18) / 0.42);
              d.x = lerp(174, 193, easeOutCubic(kb));
              d.facing = -1;
              d.parriedBack = 1 - kb * 0.35;
              d.lunge = 0;
            } else if (t < 9.25) {
              // Staggers from upward duel slash!
              if (t < 8.75) d.hurtHit = 0.95;
              d.x = lerp(193, 200, clamp01((t - 8.65) / 0.35));
              d.facing = -1;
            } else {
              // IMPALED IN STOMACH ("qorniga")!
              d.impaled = true;
              d.roaring = true;
              d.x = 200;
              d.facing = -1;
              if (t < 10.68 && Math.random() < 0.72) {
                particles.push({
                  x: d.x + 8,
                  y: zToScreenY(d.z) - 16,
                  vx: 26 + Math.random() * 62,
                  vy: -20 + (Math.random() - 0.5) * 42,
                  gravity: 140,
                  life: 0.32,
                  maxLife: 0.32,
                  size: 1.8,
                  color: Math.random() < 0.55 ? '#67e8f9' : '#fb7185',
                  isCrystal: true,
                  additive: true,
                });
              }
            }
          } else if (d.id === 2) {
            if (t < 6.85) {
              d.x = lerp(274, 294, clamp01((t - 5.35) / 1.2));
              d.facing = 1;
              if (Math.abs(t - 6.6) < 0.25) d.lunge = 1;
            } else if (t < 11.0) {
              d.x = lerp(294, 304, clamp01((t - 7.0) / 1.0));
              d.facing = -1;
            } else if (t < 11.55) {
              d.roaring = true;
              d.x = lerp(304, 242, clamp01((t - 11.0) / 0.52));
              d.facing = -1;
              d.lunge = 0.9;
            } else if (t < 12.15) {
              // Knocked back by Kael's parry & sword clash!
              d.x = lerp(242, 260, easeOutCubic(clamp01((t - 11.55) / 0.4)));
              d.parriedBack = 0.85;
              d.facing = -1;
            } else if (t < 13.38) {
              d.x = lerp(260, 254, clamp01((t - 12.15) / 1.0));
              d.facing = -1;
              d.lunge = 0.75;
            } else {
              d.x += dt * 7;
              d.facing = -1;
              d.roaring = true;
            }
          } else if (d.id === 3) {
            if (t < 11.05) {
              d.x = lerp(334, 344, clamp01((t - 5.8) / 1.4));
              d.facing = -1;
            } else if (t < 12.12) {
              d.roaring = true;
              d.x = lerp(344, 272, easeInOutQuad(clamp01((t - 11.05) / 1.02)));
              d.facing = -1;
              d.lunge = 0.8;
            } else if (t < 13.52) {
              if (t < 12.4) d.hurtHit = 0.9;
              d.x = lerp(272, 290, easeOutCubic(clamp01((t - 12.12) / 0.45)));
              d.facing = -1;
            } else {
              d.x += dt * 7;
              d.facing = -1;
              d.roaring = true;
            }
          } else {
            if (t < 11.05) {
              d.x = lerp(394, 386, clamp01((t - 6.0) / 1.4));
              d.facing = -1;
            } else if (t < 12.22) {
              d.roaring = true;
              d.x = lerp(386, 314, easeInOutQuad(clamp01((t - 11.05) / 1.15)));
              d.facing = -1;
            } else if (t < 13.68) {
              if (t < 12.45) d.hurtHit = 0.85;
              d.x = lerp(314, 330, easeOutCubic(clamp01((t - 12.22) / 0.45)));
              d.facing = -1;
            } else {
              d.x += dt * 6;
              d.facing = -1;
              d.roaring = true;
            }
          }
        }

        if (t >= d.killAt) {
          d.dead = true;
        }
      }

      // ----------------------------------------------------------------------
      // HERO KAEL CHOREOGRAPHY (EXACT SAME SIZE AS VILLAGERS, FULL COMBAT -> PORTAL ARCH-DEMON)
      // ----------------------------------------------------------------------
      const portalActive = t >= 15.85 && t < 20.85;
      const portalX = 216;
      const portalZ = 8;
      const portalY = zToScreenY(portalZ) + 2;
      const portalOpenP = portalActive ? clamp01((t - 15.85) / 0.55) : 0;
      const portalCloseP = t > 20.48 ? clamp01((t - 20.48) / 0.35) : 0;
      const portalRx = 56 * portalOpenP * (1 - portalCloseP);
      const portalRy = 19 * portalOpenP * (1 - portalCloseP);

      const archDemonVisible = t >= 16.35 && t < 20.65;
      let archEmergeOffset = 68;
      let archGripProg = 0;

      let heroVisible = t >= 7.88 && t < 20.45;
      let heroX = 140;
      let heroZ = 8;
      let heroLiftY = 0;
      let heroFacing: 1 | -1 = 1;
      let heroState: HeroAnimState = 'idle';
      let heroSlashProg = 0;
      let heroCastProg = 0;
      let heroAttacking = false;
      let heroCombo: 0 | 1 | 2 = 0;
      let heroScaleDown = 1;
      let heroTilt = 0;
      let stomachImpaleSword = false;
      let parryGuardSword = false;
      let impaleTip: { x: number; y: number } | null = null;
      let swordAnchorInGround = false;

      if (t >= 7.88 && t < 8.18) {
        const lp = clamp01((t - 7.88) / 0.3);
        heroX = lerp(96, 160, easeOutCubic(lp));
        heroLiftY = lerp(-230, 0, lp * lp);
        heroState = lp < 0.72 ? 'jump' : 'dash';
        heroTilt = lp < 0.65 ? lp * Math.PI * 2 : 0;
        if (Math.random() < 0.65) {
          ghosts.push({ x: heroX, y: zToScreenY(heroZ) + heroLiftY, facing: 1, life: 0.22 });
        }
      } else if (t >= 8.18 && t < 8.62) {
        // LAST-SECOND PARRY DEFLECTION!
        const pp = clamp01((t - 8.18) / 0.44);
        heroX = lerp(160, 166, easeOutCubic(pp));
        heroLiftY = 0;
        heroFacing = 1;
        heroState = 'sword_slash';
        heroAttacking = true;
        heroSlashProg = 0.26 + pp * 0.2;
        heroCombo = 1;
        parryGuardSword = true;
      } else if (t >= 8.62 && t < 9.25) {
        // FAST MARTIAL EXCHANGE AGAINST DEMON 1!
        const dp = clamp01((t - 8.62) / 0.63);
        heroX = lerp(166, 178, easeOutCubic(dp));
        heroLiftY = dp < 0.5 ? -Math.sin(dp * Math.PI * 2) * 8 : 0;
        heroFacing = 1;
        heroState = 'sword_slash';
        heroAttacking = true;
        heroSlashProg = dp;
        heroCombo = 0;
        if (dp > 0.15 && dp < 0.6 && Math.random() < 0.45) {
          ghosts.push({ x: heroX, y: zToScreenY(heroZ) + heroLiftY, facing: 1, life: 0.18 });
        }
      } else if (t >= 9.25 && t < 10.85) {
        // STOMACH IMPALE ("qorniga qilich tiqish")!
        const thrustP = clamp01((t - 9.25) / 0.14);
        heroX = lerp(178, 181, thrustP);
        heroLiftY = 0;
        heroFacing = 1;
        heroState = 'sword_slash';
        heroAttacking = true;
        heroSlashProg = t < 10.55 ? 0.54 : clamp01(0.54 + (t - 10.55) / 0.24);
        heroCombo = 2;
        if (t < 10.65) {
          stomachImpaleSword = true;
          impaleTip = { x: 221, y: zToScreenY(heroZ) - 16 };
        }
      } else if (t >= 10.85 && t < 11.45) {
        // Turns & dashes cleanly into remaining Demon squad!
        const dp = clamp01((t - 10.85) / 0.6);
        heroX = lerp(181, 214, easeOutCubic(dp));
        heroZ = lerp(8, 3, dp);
        heroFacing = 1;
        heroState = 'dash';
        if (Math.random() < 0.55) ghosts.push({ x: heroX, y: zToScreenY(heroZ), facing: 1, life: 0.2 });
      } else if (t >= 11.45 && t < 12.65) {
        // AGILE MELEE DUEL VS RIPPER, DREADFIEND & JUGGERNAUT BEFORE K-SKILL!
        const mp = clamp01((t - 11.45) / 1.2);
        if (mp < 0.48) {
          heroX = lerp(214, 224, mp / 0.48);
          heroZ = 3;
          heroState = 'sword_slash';
          heroAttacking = true;
          heroSlashProg = mp / 0.48;
          heroCombo = 1;
          parryGuardSword = mp < 0.28;
        } else {
          const sp = (mp - 0.48) / 0.52;
          heroX = lerp(224, 186, easeOutCubic(sp));
          heroZ = 4;
          heroLiftY = -Math.sin(sp * Math.PI) * 14;
          heroState = 'sword_slash';
          heroAttacking = true;
          heroSlashProg = sp;
          heroCombo = 0;
        }
        heroFacing = 1;
      } else if (t >= 12.65 && t < 15.35) {
        // RIGHTWARD-ONLY K-SKILL ("AETHER CATACLYSM")!
        heroX = 186;
        heroZ = 4;
        heroFacing = 1;
        if (t < 13.32) {
          const riseP = easeOutCubic((t - 12.65) / 0.67);
          heroLiftY = lerp(0, -16, riseP);
          heroState = 'cast_burst';
          heroAttacking = true;
          heroCastProg = riseP * 0.3;
        } else {
          const releaseP = clamp01((t - 13.32) / 1.9);
          heroLiftY = lerp(-16, 0, easeInOutQuad(clamp01((t - 14.78) / 0.57)));
          heroState = t < 14.85 ? 'cast_burst' : 'idle';
          heroAttacking = t < 14.85;
          heroCastProg = 0.3 + releaseP * 0.7;
        }
      } else if (t >= 15.35 && t < 16.85) {
        // Lowers blade, steps toward plaza center, turns in alarm as portal & Half-Emerged Arch-Demon rise!
        const walkP = clamp01((t - 15.35) / 0.85);
        heroX = lerp(186, 192, walkP);
        heroZ = lerp(4, 8, walkP);
        heroLiftY = 0;
        heroFacing = t < 16.2 ? -1 : 1;
        heroState = walkP < 0.85 ? 'run' : 'idle';
      } else if (t >= 16.85 && t < 18.65) {
        // COLOSSAL HALF-EMERGED ARCH-DEMON GRABS KAEL AS KAEL JAMS SWORD INTO STONES RESISTING!
        archGripProg = clamp01((t - 16.85) / 0.32);
        const dragP = clamp01((t - 16.85) / 1.8);
        heroX = lerp(192, 199, dragP) + Math.sin(t * 36) * 1.4;
        heroZ = 8;
        heroLiftY = 1;
        heroFacing = 1; // Facing Arch-Demon Warlord towering half-out of portal in front of him!
        heroState = 'hurt';
        heroTilt = -0.32 + Math.sin(t * 32) * 0.05;
        swordAnchorInGround = true;
        if (Math.random() < 0.75) {
          particles.push({
            x: 184,
            y: zToScreenY(8),
            vx: -35 - Math.random() * 55,
            vy: -25 - Math.random() * 50,
            gravity: 165,
            life: 0.38,
            maxLife: 0.38,
            size: 1.8,
            color: Math.random() < 0.5 ? '#fde047' : '#67e8f9',
            additive: true,
          });
        }
      } else if (t >= 18.65 && t < 20.45) {
        // ARCH-DEMON WARLORD SINKS INTO PORTAL DRAGGING HERO KAEL WITH HIM INTO ABYSS!
        archGripProg = 1;
        const pullP = easeInOutQuad((t - 18.65) / 1.8);
        heroX = lerp(199, portalX + 10, pullP);
        heroZ = 8;
        heroLiftY = lerp(0, 34, pullP);
        heroFacing = 1;
        heroState = 'fall';
        heroScaleDown = Math.max(0.05, 1 - pullP * 0.86);
        heroTilt = -0.35 - pullP * 1.1;
        if (Math.random() < 0.55) {
          ghosts.push({ x: heroX, y: zToScreenY(heroZ) + heroLiftY, facing: 1, life: 0.18 });
        }
      } else {
        heroVisible = false;
      }

      // Half-Emerged Portal Arch-Demon vertical emergence animation:
      if (t >= 16.35 && t < 18.65) {
        const em = easeOutCubic((t - 16.35) / 0.72);
        archEmergeOffset = lerp(66, 0, em); // Rises until chest, head & horns sit above portal pit (legs stay hidden below!)
        if (Math.random() < 0.65) {
          particles.push({
            x: portalX + 14 + (Math.random() - 0.5) * 42,
            y: portalY - 26 - Math.random() * 24,
            vx: (Math.random() - 0.5) * 44,
            vy: -36 - Math.random() * 48,
            gravity: -12,
            life: 0.45,
            maxLife: 0.45,
            size: 1.7,
            color: Math.random() < 0.5 ? '#c084fc' : '#f43f5e',
            additive: true,
          });
        }
      } else if (t >= 18.65 && t < 20.65) {
        const sinkP = easeInOutQuad((t - 18.65) / 1.9);
        archEmergeOffset = lerp(0, 74, sinkP); // Drags Kael down into the portal with him!
      }

      const heroFootY = zToScreenY(heroZ) + heroLiftY;
      const archGrabX = heroX + 2;
      const archGrabY = heroFootY - 10 * heroScaleDown;

      // Dynamic Close-Up Cinematic Camera
      let camZoom = 1.06;
      let camFocusX = W * 0.48;
      let camFocusY = H * 0.55;
      if (t >= 4.0 && t < 6.0) {
        const p = Math.sin(clamp01((t - 4.0) / 2.0) * Math.PI);
        camZoom = 1.06 + 0.14 * p;
        camFocusX = lerp(W * 0.48, 282, p);
        camFocusY = lerp(H * 0.55, GROUND_Y - 34, p);
      } else if (t >= 7.6 && t < 11.2) {
        const z = Math.sin(clamp01((t - 7.6) / 3.6) * Math.PI);
        camZoom = 1.08 + 0.48 * Math.min(1, z * 1.25);
        camFocusX = lerp(W * 0.48, 185, z);
        camFocusY = lerp(H * 0.55, GROUND_Y - 18, z);
      } else if (t >= 11.2 && t < 15.3) {
        const z = Math.sin(clamp01((t - 11.2) / 4.1) * Math.PI);
        camZoom = 1.06 + 0.25 * z;
        camFocusX = lerp(W * 0.48, 246, z);
        camFocusY = lerp(H * 0.55, GROUND_Y - 26, z);
      } else if (t >= 15.85 && t < 20.8) {
        const z = clamp01((t - 15.85) / 1.1);
        camZoom = 1.08 + 0.42 * z;
        camFocusX = lerp(W * 0.48, 212, z);
        camFocusY = lerp(H * 0.55, GROUND_Y - 28, z);
      }

      // Seismic Ground Quake when Portal Tears Open & Arch-Demon Erupts (15.85s -> 20.6s)!
      const archQuakeBurst =
        t >= 16.35 && t < 18.2
          ? Math.exp(-(t - 16.35) * 1.45)
          : t >= 15.85 && t < 16.35
          ? clamp01((t - 15.85) / 0.5) * 0.45
          : 0;

      if (archQuakeBurst > 0.16 && particles.length < 165 && Math.random() < 0.82) {
        particles.push({
          x: 118 + Math.random() * 212,
          y: GROUND_Y + 4 + (Math.random() - 0.5) * 16,
          vx: (Math.random() - 0.5) * 48,
          vy: -38 - Math.random() * 64 * archQuakeBurst,
          gravity: 210,
          life: 0.48 + Math.random() * 0.3,
          maxLife: 0.78,
          size: 1.5 + Math.random() * 1.8,
          color: Math.random() < 0.45 ? '#475569' : Math.random() < 0.75 ? '#c084fc' : '#f43f5e',
          additive: Math.random() > 0.4,
        });
      }

      let shakeAmp = 0;
      let shakeRot = 0;
      if (tremorFactor > 0) shakeAmp = tremorFactor * 1.6;
      else if (t >= 4.0 && t < 5.3) shakeAmp = 5.6 * (1 - (t - 4.0) / 1.3);
      else if (t >= 8.18 && t < 8.6) shakeAmp = 3.8 * (1 - (t - 8.18) / 0.42);
      else if (t >= 9.25 && t < 9.85) shakeAmp = 4.2 * (1 - (t - 9.25) / 0.6);
      else if (t >= 13.32 && t < 14.85) shakeAmp = 5.4 * (1 - (t - 13.32) / 1.53);
      else if (t >= 15.85 && t < 16.35) shakeAmp = 1.2 + 2.2 * clamp01((t - 15.85) / 0.5);
      else if (t >= 16.35 && t < 20.6) {
        const emergeSlam = t < 17.85 ? 6.8 * Math.exp(-(t - 16.35) * 1.4) : 0;
        const dragRumble = 2.0 + 2.6 * clamp01((t - 16.45) / 3.8);
        shakeAmp = Math.max(dragRumble, emergeSlam);
        shakeRot = Math.sin(t * 62) * (emergeSlam * 0.0042 + 0.0025);
      }
      const sx = shakeAmp > 0 ? Math.sin(t * 88) * shakeAmp : 0;
      const sy = shakeAmp > 0 ? Math.cos(t * 102) * shakeAmp * 0.78 : 0;

      // ======================================================================
      // RENDER PASS
      // ======================================================================
      ctx.save();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

      // ----------------------------------------------------------------------
      // ACT VI (t >= 20.9s): REALISTIC TURBULENT HELLFIRE VS CELESTIAL LIGHT
      // ----------------------------------------------------------------------
      if (t >= 20.9) {
        ctx.fillStyle = '#020206';
        ctx.fillRect(0, 0, W, H);

        const bgAlpha = clamp01((t - 20.95) / 0.7);
        const ofP = t >= 22.05 ? clamp01((t - 22.05) / 0.8) : 0;
        const aeP = t >= 22.85 ? clamp01((t - 22.85) / 0.8) : 0;

        if (bgAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = bgAlpha;

          const hellGlow = ctx.createRadialGradient(W * 0.24, H * 0.68, 8, W * 0.24, H * 0.68, 190);
          hellGlow.addColorStop(0, 'rgba(220, 38, 38, 0.48)');
          hellGlow.addColorStop(0.5, 'rgba(234, 88, 12, 0.22)');
          hellGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = hellGlow;
          ctx.fillRect(0, 0, W, H);

          const windShift = Math.sin(t * 1.8) * 14 + 6;
          for (let fl = 0; fl < 8; fl++) {
            const fx = 24 + fl * 25 + Math.sin(t * 3.1 + fl) * 4;
            const fw = 22 + ((fl * 7) % 10);
            const fh = 68 + ((fl * 29) % 58) + Math.sin(t * 6.5 + fl * 1.9) * 12;
            drawRealisticTurbulentFire(ctx, fx, H + 6, fw, fh, t, fl * 2.3 + 1.1, windShift, 0.92);
          }

          if (Math.sin(t * 11) > 0.78) {
            drawJaggedLightning(ctx, 42, 16, 154, 152, '#ef4444', 1.4, Math.floor(t * 12), 12);
          }

          if (ofP > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = ofP * 0.85;
            const sGlow = ctx.createRadialGradient(W * 0.5, H * 0.5, 4, W * 0.5, H * 0.5, 105);
            sGlow.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
            sGlow.addColorStop(0.6, 'rgba(37, 99, 235, 0.18)');
            sGlow.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = sGlow;
            ctx.beginPath();
            ctx.arc(W * 0.5, H * 0.5, 105, 0, Math.PI * 2);
            ctx.fill();

            for (let rIdx = 0; rIdx < 3; rIdx++) {
              ctx.save();
              ctx.translate(W * 0.5, H * 0.5);
              ctx.rotate((rIdx % 2 === 0 ? 1 : -1) * t * (0.8 + rIdx * 0.35));
              const rad = (28 + rIdx * 16) * ofP;
              ctx.strokeStyle = rIdx === 1 ? '#fde047' : '#38bdf8';
              ctx.lineWidth = 1.1;
              ctx.beginPath();
              ctx.arc(0, 0, rad, 0, Math.PI * 2);
              ctx.stroke();
              for (let k = 0; k < 4; k++) {
                const a = (k * Math.PI) / 2;
                render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad, 2.1, t, k, rIdx === 0 ? '#67e8f9' : '#fde047');
              }
              ctx.restore();
            }
            ctx.restore();
          }

          if (aeP > 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = aeP;
            const lightGlow = ctx.createRadialGradient(W * 0.74, H * 0.48, 10, W * 0.74, H * 0.48, 185);
            lightGlow.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
            lightGlow.addColorStop(0.45, 'rgba(253, 224, 71, 0.24)');
            lightGlow.addColorStop(0.75, 'rgba(103, 232, 249, 0.14)');
            lightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = lightGlow;
            ctx.fillRect(0, 0, W, H);

            for (let ray = 0; ray < 5; ray++) {
              const rx = W * 0.56 + ray * 42;
              const rayGrad = ctx.createLinearGradient(rx + 45, 0, rx - 30, H);
              rayGrad.addColorStop(0, 'rgba(254, 249, 195, 0.16)');
              rayGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
              ctx.fillStyle = rayGrad;
              ctx.beginPath();
              ctx.moveTo(rx + 25, 0);
              ctx.lineTo(rx + 48, 0);
              ctx.lineTo(rx - 18, H);
              ctx.lineTo(rx - 44, H);
              ctx.closePath();
              ctx.fill();
            }

            const clashP = clamp01((t - 22.85) / 0.9);
            if (clashP < 1) {
              ctx.globalAlpha = (1 - clashP) * 0.95;
              const cGrad = ctx.createLinearGradient(W * 0.15, H * 0.5, W * 0.85, H * 0.5);
              cGrad.addColorStop(0, 'rgba(239, 68, 68, 0)');
              cGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
              cGrad.addColorStop(1, 'rgba(103, 232, 249, 0)');
              ctx.fillStyle = cGrad;
              ctx.fillRect(W * (0.5 - clashP * 0.45), H * 0.5 - 2.5, W * clashP * 0.9, 5);
            }
            ctx.restore();
          }

          for (let e = 0; e < 32; e++) {
            const leftSide = e < 16;
            const cyc = (t * 0.34 + e * 0.19) % 1;
            const ex = leftSide ? 20 + ((e * 41) % 195) : 265 + ((e * 47) % 195);
            const ey = H - cyc * H;
            const ea = Math.sin(cyc * Math.PI) * 0.88;
            if (leftSide) {
              ctx.fillStyle = `rgba(253, 186, 116, ${ea})`;
              ctx.beginPath();
              ctx.arc(ex + Math.sin(t * 4.5 + e) * 8, ey, 1.4, 0, Math.PI * 2);
              ctx.fill();
            } else if (aeP > 0) {
              ctx.save();
              ctx.globalAlpha = ea * aeP;
              render3DCrystalParticle(ctx, ex + Math.sin(t * 2.5 + e) * 5, ey, 1.9, t, e, e % 2 === 0 ? '#fde047' : '#67e8f9');
              ctx.restore();
            }
          }

          ctx.restore();
        }
        ctx.restore();
        rafId = requestAnimationFrame(renderFrame);
        return;
      }

      // Apply Camera Transform (including Seismic Quake Roll!)
      ctx.translate(W * 0.5 + sx, H * 0.5 + sy);
      if (shakeRot !== 0) ctx.rotate(shakeRot);
      ctx.scale(camZoom, camZoom);
      ctx.translate(-camFocusX, -camFocusY);

      // 1. Rich Painted Sky + Volumetric Moonlight Rays
      const skyGrad = ctx.createLinearGradient(0, -40, 0, PLAZA_TOP_Y);
      if (hellFactor > 0.45) {
        skyGrad.addColorStop(0, '#0c0208');
        skyGrad.addColorStop(0.45, '#3b0714');
        skyGrad.addColorStop(0.85, '#881322');
        skyGrad.addColorStop(1, '#c2410c');
      } else if (t >= 15.85) {
        skyGrad.addColorStop(0, '#04020b');
        skyGrad.addColorStop(0.58, '#1b0b38');
        skyGrad.addColorStop(1, '#4c1d95');
      } else {
        skyGrad.addColorStop(0, '#060a22');
        skyGrad.addColorStop(0.55, '#1d1640');
        skyGrad.addColorStop(1, '#683659');
      }
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-80, -80, W + 160, PLAZA_TOP_Y + 95);

      for (let i = 0; i < 40; i++) {
        const starX = (i * 53 + 17) % W;
        const starY = (i * 27 + 9) % 102;
        const tw = 0.35 + 0.65 * Math.sin(t * 2.6 + i * 1.3);
        ctx.fillStyle = `rgba(226, 232, 240, ${tw * (1 - hellFactor * 0.85)})`;
        ctx.beginPath();
        ctx.arc(starX, starY, i % 4 === 0 ? 1.3 : 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.save();
      const moonHalo = ctx.createRadialGradient(386, 48, 5, 386, 48, 44);
      moonHalo.addColorStop(0, hellFactor > 0.45 ? 'rgba(244, 63, 94, 0.38)' : 'rgba(254, 243, 199, 0.32)');
      moonHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = moonHalo;
      ctx.beginPath();
      ctx.arc(386, 48, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hellFactor > 0.45 ? '#fda4af' : '#fef3c7';
      ctx.beginPath();
      ctx.arc(386, 48, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = hellFactor > 0.45 ? '#260612' : '#12102f';
      ctx.beginPath();
      ctx.arc(392, 44, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      if (t >= 2.85 && t < 4.4) {
        const bp = clamp01((t - 2.85) / 1.55);
        ctx.strokeStyle = '#090714';
        ctx.lineWidth = 1.1;
        for (let b = 0; b < 6; b++) {
          const bx = 120 + b * 24 + bp * 210;
          const by = 92 - bp * 62 + Math.sin(t * 14 + b) * 5;
          const flap = Math.sin(t * 22 + b * 2) * 2.5;
          ctx.beginPath();
          ctx.moveTo(bx - 3.5, by + flap);
          ctx.quadraticCurveTo(bx - 1.5, by - 2, bx, by);
          ctx.quadraticCurveTo(bx + 1.5, by - 2, bx + 3.5, by + flap);
          ctx.stroke();
        }
      }

      if (hellFactor > 0.35) {
        for (let cl = 0; cl < 5; cl++) {
          const cx = ((cl * 115 + t * 14) % (W + 120)) - 60;
          const cy = 26 + (cl % 2) * 18;
          ctx.fillStyle = `rgba(38, 6, 16, ${0.42 * hellFactor})`;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 78, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        if (Math.sin(t * 13) > 0.84 && t < 13.5) {
          drawJaggedLightning(ctx, 290, -10, 260, 145, '#ef4444', 1.5, Math.floor(t * 15), 14);
        }
      }

      // 2. Mountains & Citadel
      ctx.fillStyle = hellFactor > 0.45 ? '#1c0612' : '#12102c';
      ctx.beginPath();
      ctx.moveTo(-80, PLAZA_TOP_Y);
      ctx.lineTo(25, 118);
      ctx.lineTo(105, 148);
      ctx.lineTo(192, 108);
      ctx.lineTo(275, 144);
      ctx.lineTo(368, 110);
      ctx.lineTo(445, 142);
      ctx.lineTo(W + 80, 122);
      ctx.lineTo(W + 80, PLAZA_TOP_Y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hellFactor > 0.45 ? '#260818' : '#181538';
      for (const [tx, tw, th] of [
        [296, 9, 44],
        [308, 12, 58],
        [324, 8, 38],
      ]) {
        ctx.fillRect(tx, 144 - th, tw, th);
        ctx.beginPath();
        ctx.moveTo(tx - 1, 144 - th);
        ctx.lineTo(tx + tw / 2, 144 - th - 12);
        ctx.lineTo(tx + tw + 1, 144 - th);
        ctx.closePath();
        ctx.fill();
      }

      // 3. 2.5D PERSPECTIVE COBBLESTONE PLAZA + ORNATE PARAPET WALL
      const pGrad = ctx.createLinearGradient(0, PLAZA_TOP_Y, 0, H + 40);
      pGrad.addColorStop(0, hellFactor > 0.35 ? '#3b101e' : '#252847');
      pGrad.addColorStop(0.45, hellFactor > 0.35 ? '#210913' : '#141730');
      pGrad.addColorStop(0.85, '#0b0e1e');
      pGrad.addColorStop(1, '#04050c');
      ctx.fillStyle = pGrad;
      ctx.fillRect(-80, PLAZA_TOP_Y, W + 160, H - PLAZA_TOP_Y + 60);

      ctx.fillStyle = hellFactor > 0.35 ? '#4c1727' : '#2e3559';
      ctx.fillRect(-80, PLAZA_TOP_Y - 5, W + 160, 5);
      ctx.fillStyle = hellFactor > 0.35 ? 'rgba(251, 146, 60, 0.22)' : 'rgba(148, 163, 184, 0.2)';
      ctx.fillRect(-80, PLAZA_TOP_Y - 5, W + 160, 1.3);

      ctx.save();
      ctx.strokeStyle = hellFactor > 0.35 ? 'rgba(127, 29, 29, 0.42)' : 'rgba(10, 14, 32, 0.55)';
      ctx.lineWidth = 0.85;
      const rowYs = [191, 197, 204, 212, 221, 232, 245];
      for (const ry of rowYs) {
        ctx.beginPath();
        ctx.moveTo(-60, ry);
        ctx.lineTo(W + 60, ry);
        ctx.stroke();
      }
      for (let gx = -180; gx <= W + 180; gx += 32) {
        const dx = gx - VANISH_X;
        const slope = (PLAZA_TOP_Y - VANISH_Y) / (PLAZA_BOTTOM_Y - VANISH_Y);
        ctx.beginPath();
        ctx.moveTo(VANISH_X + dx * slope, PLAZA_TOP_Y);
        ctx.lineTo(gx, PLAZA_BOTTOM_Y);
        ctx.stroke();
      }
      ctx.fillStyle = hellFactor > 0.35 ? 'rgba(251, 146, 60, 0.08)' : 'rgba(148, 163, 184, 0.07)';
      for (let r = 0; r < rowYs.length - 1; r++) {
        const y0 = rowYs[r];
        const y1 = rowYs[r + 1];
        const stepX = 24 + r * 5;
        const tileQuakeY = archQuakeBurst > 0.04 ? Math.sin(t * 48 + r * 2.1) * (archQuakeBurst * 2.1) : 0;
        for (let bx = (r % 2) * (stepX * 0.5); bx < W; bx += stepX * 2) {
          ctx.fillRect(bx, y0 + 0.8 + tileQuakeY, stepX * 0.72, (y1 - y0) * 0.62);
        }
      }

      if (archQuakeBurst > 0.05) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let wave = 0; wave < 3; wave++) {
          const wp = (t * 2.2 + wave * 0.33) % 1;
          const wrx = 34 + wp * 195;
          const wry = wrx * 0.31;
          ctx.strokeStyle = wave === 1 ? `rgba(244, 63, 94, ${(1 - wp) * archQuakeBurst * 0.65})` : `rgba(192, 132, 252, ${(1 - wp) * archQuakeBurst * 0.75})`;
          ctx.lineWidth = 2.4 * (1 - wp * 0.5);
          ctx.beginPath();
          ctx.ellipse(portalX, portalY + 2, wrx, wry, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        // Bouncing seismic dust plumes along plaza floor
        for (let dIdx = 0; dIdx < 8; dIdx++) {
          const dx = 92 + dIdx * 34 + Math.sin(t * 32 + dIdx) * 3;
          const dy = PLAZA_TOP_Y + 22 + (dIdx % 3) * 14 - Math.abs(Math.sin(t * 26 + dIdx * 1.4)) * 7 * archQuakeBurst;
          ctx.fillStyle = `rgba(148, 163, 184, ${0.38 * archQuakeBurst})`;
          ctx.beginPath();
          ctx.ellipse(dx, dy, 6.5 * archQuakeBurst, 2.8 * archQuakeBurst, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // 4. Village Buildings, Trees & Lantern Posts
      drawCypressTree25D(ctx, 14, PLAZA_TOP_Y + 2, 62, t, hellFactor);
      drawCypressTree25D(ctx, 84, PLAZA_TOP_Y + 2, 50, t, hellFactor);
      drawCypressTree25D(ctx, 396, PLAZA_TOP_Y + 2, 56, t, hellFactor);
      drawCypressTree25D(ctx, 464, PLAZA_TOP_Y + 2, 64, t, hellFactor);

      drawCottage25D(ctx, 20, PLAZA_TOP_Y + 3, 56, 44, '#7f1d1d', '#450a0a', t, hellFactor);
      drawCottage25D(ctx, 96, PLAZA_TOP_Y + 3, 50, 38, '#334155', '#1e293b', t, hellFactor);
      drawCottage25D(ctx, 404, PLAZA_TOP_Y + 3, 64, 48, '#7c2d12', '#431407', t, hellFactor);

      for (const lpx of [82, 258, 368]) {
        const lpy = PLAZA_TOP_Y + 4;
        const sway = Math.sin(t * 2.6 + lpx) * (hellFactor > 0.3 ? 3.2 : 0.8);
        ctx.strokeStyle = '#1c182c';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(lpx, lpy);
        ctx.lineTo(lpx, lpy - 36);
        ctx.lineTo(lpx + 7.5, lpy - 36);
        ctx.stroke();
        const lx = lpx + 7.5 + sway;
        const ly = lpy - 30;
        ctx.fillStyle = hellFactor > 0.5 ? '#fb7185' : '#fde047';
        ctx.beginPath();
        ctx.arc(lx, ly, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const lGlow = ctx.createRadialGradient(lx, ly, 1, lx, ly, 24);
        lGlow.addColorStop(0, hellFactor > 0.5 ? 'rgba(244, 63, 94, 0.36)' : 'rgba(253, 224, 71, 0.28)');
        lGlow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = lGlow;
        ctx.beginPath();
        ctx.arc(lx, ly, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (t < 3.5) {
        const ffAlpha = 1 - clamp01((t - 2.8) / 0.7);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = ffAlpha;
        for (let f = 0; f < 10; f++) {
          const fx = 60 + f * 38 + Math.sin(t * 1.9 + f * 2) * 14;
          const fy = GROUND_Y - 18 - ((f * 13) % 34) + Math.cos(t * 2.5 + f) * 6;
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(fx, fy, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 5. 2.5D HELL-GATE SUMMONING PORTALS (4 Fissures + Rotating Seals + Hellfire!)
      const fissures = [
        { x: 204, z: 8 },
        { x: 274, z: -2 },
        { x: 334, z: 11 },
        { x: 394, z: 2 },
      ];
      if (t >= 3.0 && t < 4.0) {
        const cp = clamp01((t - 3.0) / 1.0);
        for (const rf of fissures) {
          const ry = zToScreenY(rf.z);
          ctx.save();
          ctx.strokeStyle = `rgba(249, 115, 22, ${0.48 + 0.5 * Math.sin(t * 24)})`;
          ctx.lineWidth = 1.7 * cp;
          ctx.beginPath();
          ctx.moveTo(rf.x - 16 * cp, ry + 1);
          ctx.lineTo(rf.x, ry + 8 * cp);
          ctx.lineTo(rf.x + 14 * cp, ry + 2);
          ctx.moveTo(rf.x - 4 * cp, ry - 4 * cp);
          ctx.lineTo(rf.x + 5 * cp, ry + 6 * cp);
          ctx.stroke();

          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(251, 146, 60, ${0.42 * cp})`;
          ctx.lineWidth = 1.0;
          ctx.beginPath();
          ctx.ellipse(rf.x, ry + 2, 22 * cp, 7 * cp, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      if (t >= 4.0) {
        const crackP = clamp01((t - 4.0) / 0.55);
        const fadeHellRays = t > 13.4 ? 1 - clamp01((t - 13.4) / 1.8) : 1;
        if (fadeHellRays > 0.01) {
          for (const rf of fissures) {
            drawHellSummonPortal25D(ctx, rf.x, zToScreenY(rf.z) + 2, crackP, fadeHellRays, t, rf.x);
          }
        }
      }

      // 6. K-Skill Octagram Mandala + Protective Aether Ward Dome over Villagers
      if (t >= 12.65 && t < 15.35) {
        const kp = Math.sin(clamp01((t - 12.65) / 2.7) * Math.PI);
        const ky = zToScreenY(4);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = kp * 0.9;
        for (let ring = 0; ring < 2; ring++) {
          ctx.strokeStyle = ring === 0 ? '#67e8f9' : '#fde047';
          ctx.lineWidth = ring === 0 ? 2.2 : 1.5;
          ctx.beginPath();
          ctx.ellipse(186, ky + 2, (48 - ring * 16) * kp, (14 - ring * 5) * kp, 0, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = kp * 0.65;
        const domeG = ctx.createRadialGradient(90, GROUND_Y - 12, 12, 90, GROUND_Y - 12, 52);
        domeG.addColorStop(0, 'rgba(56, 189, 248, 0.02)');
        domeG.addColorStop(0.75, 'rgba(103, 232, 249, 0.18)');
        domeG.addColorStop(1, 'rgba(253, 224, 71, 0.42)');
        ctx.fillStyle = domeG;
        ctx.beginPath();
        ctx.ellipse(90, GROUND_Y + 4, 46, 36, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(90, GROUND_Y + 4, 46, 36, 0, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      for (const sr of shockRings) {
        const sp = 1 - sr.life / sr.maxLife;
        const rx = Math.max(2, sr.maxRx * easeOutCubic(sp));
        const ry = rx * 0.34;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (1 - sp) * 0.9;
        ctx.strokeStyle = sr.color;
        ctx.lineWidth = sr.lineWidth * (1 - sp * 0.55);
        ctx.beginPath();
        ctx.ellipse(sr.x, sr.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 7. 4K ABYSSAL PORTAL BACK HALF (15.85s -> 20.85s) — behind Half-Emerged Arch-Demon!
      if (portalActive) {
        drawAbyssalPortal4KBack(ctx, portalX, portalY, portalRx, portalRy, t, archQuakeBurst);
      }

      // ----------------------------------------------------------------------
      // 8. 2.5D DEPTH-SORTED ENTITIES (Well, Barrels, Villagers, Demons, Hero Kael & Half-Emerged Arch-Demon)
      // ----------------------------------------------------------------------
      type Renderable25D = { z: number; draw: () => void };
      const depthQueue: Renderable25D[] = [];

      depthQueue.push({
        z: -6,
        draw: () => {
          const wy = zToScreenY(-6);
          ctx.save();
          ctx.fillStyle = 'rgba(4, 5, 14, 0.45)';
          ctx.beginPath();
          ctx.ellipse(167, wy + 1, 16, 4.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#334155';
          ctx.fillRect(156, wy - 12, 22, 12);
          ctx.fillStyle = '#475569';
          ctx.fillRect(153, wy - 15, 28, 3.0);
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(158, wy - 29, 2.0, 14);
          ctx.fillRect(174, wy - 29, 2.0, 14);
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.moveTo(151, wy - 28);
          ctx.lineTo(167, wy - 38);
          ctx.lineTo(183, wy - 28);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        },
      });

      depthQueue.push({
        z: -10,
        draw: () => {
          const by = zToScreenY(-10);
          ctx.fillStyle = '#5c3419';
          ctx.beginPath();
          ctx.roundRect(78, by - 9, 7.5, 9, 2);
          ctx.roundRect(392, by - 11, 8.5, 11, 2);
          ctx.fill();
          ctx.fillStyle = '#1e293b';
          ctx.fillRect(78, by - 6.5, 7.5, 1.4);
          ctx.fillRect(392, by - 7.5, 8.5, 1.4);
        },
      });

      for (const v of villagers) {
        depthQueue.push({
          z: v.dead ? v.z - 25 : v.z,
          draw: () => drawArticulatedVillager25D(ctx, v, t, panicking, shocked, relieved, hellFactor),
        });
      }

      for (const d of demons) {
        if (t < d.emergeAt) continue;
        depthQueue.push({
          z: d.z,
          draw: () => drawDetailedDemon25D(ctx, d, t),
        });
      }

      if (heroVisible) {
        depthQueue.push({
          z: heroZ,
          draw: () => {
            const ds = depthScale(heroZ);
            const hSc = HERO_SCALE * heroScaleDown * ds;

            // Clip Hero Kael inside upper atmosphere + portal bowl when being dragged down into the portal!
            const draggingInPortal = t >= 18.65 && portalActive;
            ctx.save();
            if (draggingInPortal) {
              ctx.beginPath();
              ctx.ellipse(portalX, portalY + 2, portalRx * 1.12, portalRy * 1.1, 0, 0, Math.PI);
              ctx.lineTo(portalX - portalRx * 2.6, portalY - 140);
              ctx.lineTo(portalX + portalRx * 2.6, portalY - 140);
              ctx.closePath();
              ctx.clip();
            }

            if (t >= 12.65 && t < 15.3) {
              const wingAlpha = Math.sin(clamp01((t - 12.65) / 2.65) * Math.PI);
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.globalAlpha = wingAlpha * 0.85;
              const wy = heroFootY - 16 * ds;
              for (const wSide of [-1, 1] as const) {
                for (let f = 0; f < 3; f++) {
                  const spread = (f + 1) * 14 + Math.sin(t * 14 + f) * 3;
                  const g = ctx.createLinearGradient(heroX, wy, heroX + wSide * spread, wy - 24 - f * 7);
                  g.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
                  g.addColorStop(0.5, 'rgba(103, 232, 249, 0.7)');
                  g.addColorStop(1, 'rgba(56, 189, 248, 0)');
                  ctx.fillStyle = g;
                  ctx.beginPath();
                  ctx.moveTo(heroX, wy);
                  ctx.quadraticCurveTo(heroX + wSide * spread * 0.6, wy - 28 - f * 6, heroX + wSide * (spread + 10), wy - 12 + f * 4);
                  ctx.quadraticCurveTo(heroX + wSide * spread * 0.4, wy - 6, heroX, wy + 2);
                  ctx.closePath();
                  ctx.fill();
                }
              }
              ctx.restore();
            }

            if (!draggingInPortal) {
              ctx.fillStyle = 'rgba(4, 6, 16, 0.56)';
              ctx.beginPath();
              ctx.ellipse(heroX - 2, zToScreenY(heroZ) + 0.8, 9 * ds, 2.7 * ds, 0, 0, Math.PI * 2);
              ctx.fill();
            }

            scarfNodes[0].x = heroX - heroFacing * 2.0;
            scarfNodes[0].y = heroFootY - 15;
            for (let i = 1; i < scarfNodes.length; i++) {
              const prev = scarfNodes[i - 1];
              const cur = scarfNodes[i];
              const tx = prev.x - heroFacing * 4.2;
              const ty = prev.y + (t >= 16.85 ? 2.0 : 0.4) + Math.sin(t * 16 + i * 1.1) * 1.6;
              cur.x += (tx - cur.x) * Math.min(1, dt * 18);
              cur.y += (ty - cur.y) * Math.min(1, dt * 18);
            }

            ctx.save();
            ctx.translate(heroX, heroFootY);
            ctx.scale(hSc, hSc);
            if (heroTilt !== 0) {
              ctx.translate(0, -10);
              ctx.rotate(heroTilt);
              ctx.translate(0, 10);
            }
            ctx.translate(-heroX, -heroFootY);

            renderHero25DBackPass(ctx, heroX, heroFootY, heroFacing, heroState === 'dash' ? 240 : 0, 0, t, scarfNodes, '#67e8f9');
            const grip = renderHeroKael25DBody(ctx, {
              footX: heroX,
              footY: heroFootY,
              facing: heroFacing,
              vx: heroState === 'dash' ? 220 : 0,
              vy: 0,
              squashX: 1,
              squashY: 1,
              animState: heroState,
              animTime: t,
              worldTime: t,
              slashProg: heroSlashProg,
              castProg: heroCastProg,
              comboStep: heroCombo,
              attacking: heroAttacking,
              swordColor: '#67e8f9',
              accentColor: '#fde047',
              hurtTimer: heroState === 'hurt' ? 0.16 : 0,
            });
            renderHero25DFrontRim(ctx, heroX, heroFootY, heroFacing, 1, 1);

            if (introSword) {
              if (heroSlashProg > 0.02 && !stomachImpaleSword && !parryGuardSword) {
                renderSwordSwingTrailHD(ctx, introSword, heroX, heroFootY - 12, heroFacing, heroSlashProg, heroCombo);
              }
              const customSwordAngle = stomachImpaleSword
                ? Math.PI * 0.5
                : parryGuardSword
                ? -Math.PI * 0.28
                : swordAnchorInGround
                ? -Math.PI * 0.85
                : grip.swordAngle;
              renderSwordInWorldHD(
                ctx,
                introSword,
                grip.handX,
                grip.handY,
                customSwordAngle,
                t,
                heroAttacking || stomachImpaleSword || parryGuardSword,
                heroFacing
              );
            }
            renderHeroKael25DFrontGauntlet(ctx, grip, heroFacing, 0, t);
            ctx.restore();

            if (parryGuardSword) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const clashR = 14 + Math.sin(t * 42) * 3;
              const pg = ctx.createRadialGradient(heroX + 8, heroFootY - 14, 1, heroX + 8, heroFootY - 14, clashR);
              pg.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
              pg.addColorStop(0.45, 'rgba(253, 224, 71, 0.78)');
              pg.addColorStop(1, 'rgba(103, 232, 249, 0)');
              ctx.fillStyle = pg;
              ctx.beginPath();
              ctx.arc(heroX + 8, heroFootY - 14, clashR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }

            if (impaleTip) {
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.moveTo(impaleTip.x - 10, impaleTip.y - 2.8);
              ctx.lineTo(impaleTip.x + 17, impaleTip.y);
              ctx.lineTo(impaleTip.x - 10, impaleTip.y + 2.8);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = '#67e8f9';
              ctx.lineWidth = 2.2;
              ctx.stroke();

              const pulseR = 14 + Math.sin(t * 28) * 3;
              const impG = ctx.createRadialGradient(200, zToScreenY(heroZ) - 16, 2, 200, zToScreenY(heroZ) - 16, pulseR);
              impG.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
              impG.addColorStop(0.45, 'rgba(103, 232, 249, 0.7)');
              impG.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = impG;
              ctx.beginPath();
              ctx.arc(200, zToScreenY(heroZ) - 16, pulseR, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            ctx.restore();
          },
        });
      }

      // COLOSSAL HALF-EMERGED PORTAL ARCH-DEMON WARLORD (Lower half submerged inside portal)
      if (archDemonVisible && portalActive) {
        drawPortalArchDemonHalfEmerged(
          ctx,
          portalX,
          portalY,
          portalRx,
          portalRy,
          archEmergeOffset,
          archGrabX,
          archGrabY,
          archGripProg,
          t < 19.8,
          t
        );
      }

      depthQueue.sort((a, b) => a.z - b.z);
      for (const item of depthQueue) {
        item.draw();
      }

      // FOREGROUND 3D CLAWS & ABYSSAL CHAINS WRAPPING OVER KAEL!
      if (archDemonVisible && portalActive && heroVisible) {
        drawArchDemonForegroundGrip(
          ctx,
          portalX,
          portalY,
          portalRx,
          portalRy,
          archGrabX,
          archGrabY,
          archGripProg,
          t
        );
      }

      // 4K ABYSSAL PORTAL FRONT LIP + SPIRALING PLASMA + DEBRIS + LIGHTNING (in front of Arch-Demon's submerged waist!)
      if (portalActive) {
        drawAbyssalPortal4KFront(ctx, portalX, portalY, portalRx, portalRy, t, archQuakeBurst);
      }

      for (const w of wisps) {
        const wa = clamp01(w.life / 0.85);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = wa * 0.9;
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(w.x, w.y, 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Sky Lightning & Kael Comet Plunge
      if (t >= 7.88 && t < 8.45) {
        const boltAlpha = 1 - clamp01((t - 8.15) / 0.3);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = boltAlpha;
        drawJaggedLightning(ctx, 160, -40, 160, zToScreenY(8), '#67e8f9', 2.6, Math.floor(t * 20), 10);

        const comet = ctx.createLinearGradient(96, -26, heroX, heroFootY - 14);
        comet.addColorStop(0, 'rgba(56, 189, 248, 0)');
        comet.addColorStop(0.55, 'rgba(103, 232, 249, 0.72)');
        comet.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
        ctx.strokeStyle = comet;
        ctx.lineWidth = 6.0;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(96, -26);
        ctx.lineTo(heroX, heroFootY - 14);
        ctx.stroke();
        ctx.restore();
      }

      for (const g of ghosts) {
        renderHero25DAfterimage(ctx, g.x - 9, g.y - 24, 18, 24, g.facing, g.life / 0.24);
      }

      // SAFE RIGHTWARD-ONLY K-SKILL (NEVER TOUCHES VILLAGERS AT x < 140!)
      if (t >= 12.65 && t < 15.25) {
        const kx = 186;
        const ky = heroFootY - 14;

        if (t < 13.32) {
          const chargeElapsed = t - 12.65;
          const chargeFx: MagicFxInstance = {
            id: 101,
            kind: 'crystal_burst_charge',
            x: kx,
            y: ky,
            w: 88,
            h: 88,
            facing: 1,
            elapsed: chargeElapsed,
            duration: 0.67,
            frameCount: 4,
          };
          renderMagicFx25D(ctx, chargeFx, t);
        } else {
          const boomElapsed = t - 13.32;
          const boomDur = 1.85;
          const coreFx: MagicFxInstance = {
            id: 102,
            kind: 'cataclysm_core',
            x: 248,
            y: ky,
            w: 138,
            h: 138,
            facing: 1,
            elapsed: boomElapsed,
            duration: boomDur,
            frameCount: 6,
          };
          renderMagicFx25D(ctx, coreFx, t);

          const wingFxRight: MagicFxInstance = {
            id: 104,
            kind: 'cataclysm_wing_beam',
            x: kx + 10,
            y: ky,
            w: 225,
            h: 68,
            facing: 1,
            elapsed: boomElapsed,
            duration: boomDur,
            frameCount: 6,
          };
          renderMagicFx25D(ctx, wingFxRight, t);

          const kp = clamp01(boomElapsed / boomDur);
          if (kp < 0.85) {
            const beamA = Math.sin(clamp01(kp / 0.85) * Math.PI);
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = beamA;

            const hRay = ctx.createLinearGradient(kx + 8, ky, 445, ky);
            hRay.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
            hRay.addColorStop(0.28, 'rgba(103, 232, 249, 0.82)');
            hRay.addColorStop(0.65, 'rgba(253, 224, 71, 0.65)');
            hRay.addColorStop(1, 'rgba(56, 189, 248, 0)');
            ctx.fillStyle = hRay;
            ctx.fillRect(kx + 8, ky - 14, 265, 28);

            for (const bx of [254, 290, 330]) {
              const pG = ctx.createLinearGradient(bx - 16, 0, bx + 16, 0);
              pG.addColorStop(0, 'rgba(56, 189, 248, 0)');
              pG.addColorStop(0.32, 'rgba(103, 232, 249, 0.72)');
              pG.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
              pG.addColorStop(0.68, 'rgba(253, 224, 71, 0.72)');
              pG.addColorStop(1, 'rgba(56, 189, 248, 0)');
              ctx.fillStyle = pG;
              ctx.fillRect(bx - 16, -40, 32, GROUND_Y + 55);
              drawJaggedLightning(ctx, bx, -30, bx, GROUND_Y + 6, '#67e8f9', 1.8, Math.floor(t * 24) + bx, 7);
            }

            if (boomElapsed > 0.25 && boomElapsed < 1.25) {
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 2.4;
              for (const [cx, cy] of [
                [256, zToScreenY(-2) - 18],
                [292, zToScreenY(11) - 18],
                [332, zToScreenY(2) - 20],
              ]) {
                ctx.beginPath();
                ctx.moveTo(cx - 22, cy - 16);
                ctx.lineTo(cx + 22, cy + 16);
                ctx.moveTo(cx - 20, cy + 16);
                ctx.lineTo(cx + 20, cy - 16);
                ctx.stroke();
              }
            }
            ctx.restore();
          }
        }
      }

      for (const sl of slashes) {
        const sp = 1 - sl.life / sl.maxLife;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, 1 - sp);
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = sl.thickness;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sl.x, sl.y, sl.radius * (0.85 + sp * 0.25), sl.startAng, sl.endAng);
        ctx.stroke();

        ctx.strokeStyle = sl.coreColor;
        ctx.lineWidth = sl.thickness * 0.45;
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of particles) {
        const alpha = clamp01(pt.life / 0.45);
        ctx.save();
        if (pt.additive) ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        if (pt.isCrystal) {
          render3DCrystalParticle(ctx, pt.x, pt.y, pt.size, t * 2.8, pt.vx, pt.color);
        } else {
          ctx.fillStyle = pt.color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      if (flashWhite > 0.01) {
        ctx.fillStyle = `rgba(224, 242, 254, ${flashWhite * 0.52})`;
        ctx.fillRect(-100, -100, W + 200, H + 200);
      }
      if (flashRed > 0.01) {
        ctx.fillStyle = `rgba(220, 38, 38, ${flashRed * 0.36})`;
        ctx.fillRect(-100, -100, W + 200, H + 200);
      }

      ctx.restore();

      ctx.save();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.fillStyle = '#020206';
      ctx.fillRect(0, 0, W, 13);
      ctx.fillRect(0, H - 13, W, 13);

      if (t >= 20.55) {
        const darkP = clamp01((t - 20.55) / 0.35);
        ctx.fillStyle = `rgba(2, 2, 6, ${darkP})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [finishIntro]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#020206] overflow-hidden select-none"
      style={{
        opacity: 1 - fadeOutOpacity,
        transition: 'opacity 140ms linear',
      }}
    >
      <canvas
        ref={canvasRef}
        width={W * SCALE}
        height={H * SCALE}
        className="fixed inset-0 w-full h-full object-cover block"
      />

      <button
        type="button"
        onClick={handleUnlockOrToggleAudio}
        aria-label={muted ? (t?.audioTurnOn ?? 'Enable sound') : (t?.audioTurnOff ?? 'Mute sound')}
        className="fixed top-3 left-3 sm:top-4 sm:left-4 z-30 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-white/15 bg-slate-950/65 backdrop-blur-sm text-[11px] font-medium text-slate-300 hover:text-white hover:border-cyan-400/50 transition-colors cursor-pointer whitespace-nowrap"
      >
        {muted || !soundReady ? (
          <VolumeX className="w-3.5 h-3.5 text-amber-300" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-cyan-300" />
        )}
        <span className="hidden sm:inline">
          {muted
            ? (t?.audioMuted ?? 'Audio Muted')
            : soundReady
            ? (t?.audioReady ?? 'Audio')
            : (t?.audioEnable ?? 'Enable Audio')}
        </span>
      </button>

      <button
        type="button"
        data-intro-skip="true"
        onClick={handleSkip}
        aria-label={t?.skip ?? 'Skip'}
        className="fixed top-3 right-3 sm:top-4 sm:right-4 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-white/20 bg-slate-950/65 backdrop-blur-sm text-[11px] font-semibold tracking-wider uppercase text-slate-200 hover:text-white hover:border-cyan-300/70 transition-colors cursor-pointer whitespace-nowrap"
      >
        <span>{t?.skip ?? 'Skip'}</span>
        <SkipForward className="w-3.5 h-3.5 text-amber-300" />
      </button>

      {titlePhase !== 'none' && (
        <div
          aria-label="Shadow of Aether"
          className="pointer-events-none fixed inset-0 z-20 flex flex-col items-center justify-center px-4 text-center"
        >
          <div className="relative flex flex-wrap items-center justify-center gap-4 sm:gap-6 md:gap-8">
            <span className="relative inline-block">
              <span className="font-display font-black text-4xl sm:text-6xl md:text-7xl lg:text-8xl tracking-[0.14em] uppercase intro-word-shadow">
                SHADOW
              </span>
            </span>

            {(titlePhase === 'of' || titlePhase === 'aether') && (
              <span className="relative inline-flex items-center justify-center px-2 py-1">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-3 rounded-full border border-sky-400/60 shadow-[0_0_20px_rgba(56,189,248,0.45)] animate-emblem-rotate"
                />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute -inset-5 rounded-full border border-amber-300/35 animate-rune-ring-reverse"
                />
                <span className="font-display font-extrabold text-2xl sm:text-4xl md:text-5xl tracking-[0.22em] uppercase intro-word-of">
                  OF
                </span>
              </span>
            )}

            {titlePhase === 'aether' && (
              <span className="relative inline-block">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-[-24%] top-1/2 -translate-y-1/2 h-[3px] bg-gradient-to-r from-transparent via-white to-transparent opacity-90 blur-[1px] intro-flare-bar"
                />
                <span className="font-display font-black text-4xl sm:text-6xl md:text-7xl lg:text-8xl tracking-[0.14em] uppercase intro-word-aether">
                  AETHER
                </span>
              </span>
            )}
          </div>

          {titlePhase === 'aether' && (
            <div className="mt-5 flex flex-col items-center animate-modal-reveal">
              <div className="flex items-center gap-3 w-56 sm:w-80">
                <span className="h-[1.5px] flex-1 bg-gradient-to-r from-transparent via-rose-500 to-sky-400" />
                <span className="w-2.5 h-2.5 rotate-45 border border-amber-200 bg-cyan-300 shadow-[0_0_12px_rgba(103,232,249,0.95)]" />
                <span className="h-[1.5px] flex-1 bg-gradient-to-l from-transparent via-cyan-300 to-sky-400" />
              </div>
              <p className="mt-3 text-xs sm:text-sm font-semibold tracking-[0.34em] uppercase text-cyan-100/90 drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
                {t?.tagline ?? 'Forged in Light · Tested in Shadow'}
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
