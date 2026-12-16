import { render3DCrystalParticle } from './objects3d';
import type { Particle, VfxParticleShape } from './types';

/**
 * Niagara-Inspired 2.5D VFX Pipeline for Shadow of Aether.
 * Mirrors UE 5.8 Niagara architectural guarantees:
 * 1. Explicit `User` parameter namespace (`VfxEmitterUserParams`) with multi-hue chromatic `palette`.
 * 2. Ordered simulation module stack: Initialize -> Forces (Gravity, Curl Turbulence, Random Jitter)
 *    -> Drag -> Position/Socket Integration -> Ramp In/Out dynamic curves.
 * 3. Pre-allocated object pool (`AutoRelease`-style slot recycling) preventing GC churn & leaks.
 * 4. Fixed expanded camera bounds culling + Spawn-By-Trigger sub-emitter support (`star_glint` & `ribbon_arc`).
 */

export interface VfxEmitterUserParams {
  x: number;
  y: number;
  primaryColor: string;
  secondaryColor?: string;
  palette?: string[];
  count: number;
  speedMin: number;
  speedMax: number;
  angleMin?: number;
  angleMax?: number;
  upwardBias?: number;
  sizeMin?: number;
  sizeMax?: number;
  lifeMin?: number;
  lifeMax?: number;
  gravity?: number;
  drag?: number;
  curl?: number;
  jitter?: number;
  rampInFrac?: number;
  rampOutFrac?: number;
  shape?: VfxParticleShape;
  velocityAlign?: boolean;
  glow?: boolean;
  attachPlayer?: boolean;
  spreadRadius?: number;
}

export const MAX_PARTICLE_POOL = 480;
export const VFX_BOUNDS_PAD_X = 160;
export const VFX_BOUNDS_PAD_Y = 140;

const particleRecyclePool: Particle[] = [];

/**
 * Expands any single color into a rich 5-color chromatic spectrum palette
 * so every single burst emits layered luminous multi-tone particles rather than monochrome dots.
 * Respects Hell/Demon zero-#ffffff invariant.
 */
export function expandChromaticPalette(
  baseColor: string,
  secondaryColor?: string,
  isHell = false
): string[] {
  const clean = (c: string) =>
    isHell && c.toLowerCase() === '#ffffff' ? '#fde047' : c;
  const c0 = clean(baseColor);
  const c1 = secondaryColor ? clean(secondaryColor) : '';
  const l = c0.toLowerCase();

  let spectrum: string[];
  if (l === '#f43f5e' || l === '#e11d48' || l === '#be123c' || l === '#9f1239' || l === '#ef4444') {
    spectrum = isHell
      ? ['#fde047', '#fb923c', '#f43f5e', '#e11d48', '#c084fc']
      : ['#fef08a', '#fb923c', '#f43f5e', '#e879f9', '#67e8f9'];
  } else if (l === '#fb923c' || l === '#f97316' || l === '#ea580c' || l === '#fdba74') {
    spectrum = isHell
      ? ['#fde047', '#fb923c', '#f97316', '#f43f5e', '#d946ef']
      : ['#fef9c3', '#fde047', '#fb923c', '#f43f5e', '#67e8f9'];
  } else if (l === '#fde047' || l === '#fbbf24' || l === '#f59e0b' || l === '#fef3c7' || l === '#fef08a') {
    spectrum = isHell
      ? ['#fde047', '#fbbf24', '#fb923c', '#f43f5e', '#c084fc']
      : ['#ffffff', '#fef08a', '#fbbf24', '#67e8f9', '#fb923c'];
  } else if (l === '#38bdf8' || l === '#67e8f9' || l === '#7dd3fc' || l === '#a5f3fc' || l === '#0ea5e9' || l === '#2563eb' || l === '#22d3ee') {
    spectrum = isHell
      ? ['#fde047', '#67e8f9', '#38bdf8', '#c084fc', '#fb923c']
      : ['#e0f2fe', '#67e8f9', '#38bdf8', '#818cf8', '#fde047'];
  } else if (l === '#a855f7' || l === '#c084fc' || l === '#9333ea' || l === '#7c3aed' || l === '#8b5cf6' || l === '#e879f9' || l === '#f0abfc') {
    spectrum = isHell
      ? ['#f0abfc', '#c084fc', '#9333ea', '#f43f5e', '#fde047']
      : ['#f5d0fe', '#e879f9', '#a855f7', '#67e8f9', '#fde047'];
  } else if (l === '#4ade80' || l === '#34d399' || l === '#10b981' || l === '#84cc16' || l === '#a3e635') {
    spectrum = isHell
      ? ['#a3e635', '#34d399', '#fde047', '#38bdf8', '#fb923c']
      : ['#ecfdf5', '#6ee7b7', '#34d399', '#fde047', '#67e8f9'];
  } else {
    spectrum = isHell
      ? [c0, '#fde047', '#fb923c', '#f43f5e', '#c084fc']
      : [c0, '#e0f2fe', '#67e8f9', '#fde047', '#e879f9'];
  }

  if (c1 && !spectrum.some((s) => s.toLowerCase() === c1.toLowerCase())) {
    spectrum = [c0, c1, ...spectrum.slice(0, 3)];
  }
  return spectrum;
}

export function acquirePooledParticle(): Particle {
  const reused = particleRecyclePool.pop();
  if (reused) return reused;
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 2,
    color: '#38bdf8',
    life: 0.3,
    maxLife: 0.3,
    gravity: 0,
  };
}

export function releasePooledParticle(pt: Particle): void {
  if (particleRecyclePool.length < MAX_PARTICLE_POOL) {
    particleRecyclePool.push(pt);
  }
}

export function clearParticlePoolRecycle(particles: Particle[]): void {
  for (let i = 0; i < particles.length; i++) {
    releasePooledParticle(particles[i]);
  }
  particles.length = 0;
}

/**
 * UE 5.8 Ramp In / Ramp Out dynamic input curve evaluator.
 * Returns normalized 0..1 multiplier smoothly blooming in and tapering out.
 */
export function evalRampInOut(
  ageRatio: number,
  rampInFrac = 0.12,
  rampOutFrac = 0.45
): number {
  const u = Math.max(0, Math.min(1, ageRatio));
  const inMult = rampInFrac > 0.001 ? Math.min(1, u / rampInFrac) : 1;
  const outStart = Math.max(rampInFrac, 1 - rampOutFrac);
  const outMult =
    u >= outStart && rampOutFrac > 0.001
      ? Math.max(0, 1 - (u - outStart) / rampOutFrac)
      : 1;
  const smoothIn = 1 - Math.pow(1 - inMult, 2);
  const smoothOut = Math.pow(outMult, 1.15);
  return smoothIn * smoothOut;
}

/**
 * Spawns a parameterized multi-shape, multi-color Niagara-style emitter burst into the live particle array,
 * enforcing pool budget and auto-recycling old particles if capped.
 */
export function spawnNiagaraBurst(
  particles: Particle[],
  params: VfxEmitterUserParams,
  playerCx?: number,
  playerCy?: number,
  isHellPhase = false
): void {
  const room = Math.max(0, MAX_PARTICLE_POOL - particles.length);
  const actualCount = Math.min(params.count, room);
  if (actualCount <= 0) return;

  const aMin = params.angleMin ?? 0;
  const aMax = params.angleMax ?? Math.PI * 2;
  const aSpan = aMax - aMin;
  const sMin = params.sizeMin ?? 1.7;
  const sMax = params.sizeMax ?? 3.1;
  const lMin = params.lifeMin ?? 0.25;
  const lMax = params.lifeMax ?? 0.56;
  const spread = params.spreadRadius ?? 0;

  const pal = (params.palette && params.palette.length > 0
    ? params.palette
    : expandChromaticPalette(params.primaryColor, params.secondaryColor, isHellPhase)
  ).map((col) => (isHellPhase && col.toLowerCase() === '#ffffff' ? '#fde047' : col));

  for (let i = 0; i < actualCount; i++) {
    const pt = acquirePooledParticle();
    const frac = actualCount > 1 ? i / actualCount : 0.5;
    const ang = aMin + aSpan * frac + (Math.random() - 0.5) * (aSpan / Math.max(2, actualCount));
    const spd = params.speedMin + Math.random() * Math.max(0, params.speedMax - params.speedMin);
    const maxLife = lMin + Math.random() * Math.max(0.02, lMax - lMin);
    const ox = spread > 0 ? (Math.random() - 0.5) * spread * 2 : 0;
    const oy = spread > 0 ? (Math.random() - 0.5) * spread * 2 : 0;

    pt.x = params.x + ox;
    pt.y = params.y + oy;
    pt.vx = Math.cos(ang) * spd;
    pt.vy = Math.sin(ang) * spd + (params.upwardBias ?? -18);
    pt.size = sMin + Math.random() * Math.max(0, sMax - sMin);
    pt.color = pal[i % pal.length];
    pt.secondaryColor = pal[(i + 1) % pal.length];
    pt.tertiaryColor = pal[(i + 2) % pal.length];
    pt.life = maxLife;
    pt.maxLife = maxLife;
    pt.gravity = params.gravity ?? 150;
    pt.drag = params.drag ?? 1.85;
    pt.curl = params.curl ?? 0;
    pt.jitter = params.jitter ?? 0;
    pt.rampInFrac = params.rampInFrac ?? 0.09;
    pt.rampOutFrac = params.rampOutFrac ?? 0.52;
    pt.shape = params.shape ?? (params.glow ? 'spark' : 'shard');
    pt.velocityAlign = params.velocityAlign ?? (pt.shape === 'spark' || pt.shape === 'ribbon_arc');
    pt.glow = isHellPhase ? false : Boolean(params.glow);
    pt.attachPlayer = Boolean(params.attachPlayer && playerCx !== undefined && playerCy !== undefined);
    pt.relX = pt.attachPlayer && playerCx !== undefined ? pt.x - playerCx : 0;
    pt.relY = pt.attachPlayer && playerCy !== undefined ? pt.y - playerCy : 0;
    pt.seed = i * 1.37 + Math.random() * 6.28;

    particles.push(pt);
  }
}

/**
 * Stage-Ordered Particle Update Stack:
 * 1. Lifetime Update
 * 2. Forces (Gravity -> Curl Turbulence -> Random Jitter)
 * 3. Linear Drag
 * 4. Position / Player Socket Integration
 * 5. Fixed Bounds Culling
 */
export function updateNiagaraParticles(
  particles: Particle[],
  dt: number,
  worldTime: number,
  camX: number,
  camY: number,
  worldW: number,
  worldH: number,
  playerCx: number,
  playerCy: number
): void {
  const minX = camX - VFX_BOUNDS_PAD_X;
  const maxX = camX + worldW + VFX_BOUNDS_PAD_X;
  const minY = camY - VFX_BOUNDS_PAD_Y;
  const maxY = camY + worldH + VFX_BOUNDS_PAD_Y;

  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];

    // 1. Lifetime advance
    pt.life -= dt;
    if (pt.life <= 0) {
      releasePooledParticle(pt);
      const last = particles.pop()!;
      if (i < particles.length) particles[i] = last;
      continue;
    }

    // 2. Forces (Gravity + Curl Turbulence + UE 5.8 Random Jitter)
    pt.vy += pt.gravity * dt;

    if (pt.curl && pt.curl !== 0) {
      const s = pt.seed ?? 0;
      const phase = worldTime * 7.5 + s + pt.x * 0.04 + pt.y * 0.04;
      pt.vx += Math.cos(phase) * pt.curl * dt;
      pt.vy += Math.sin(phase * 1.15) * pt.curl * dt;
    }

    if (pt.jitter && pt.jitter > 0) {
      const s = pt.seed ?? 0;
      pt.vx += Math.sin(worldTime * 43 + s * 5.1) * pt.jitter * dt;
      pt.vy += Math.cos(worldTime * 39 + s * 3.7) * pt.jitter * dt;
    }

    // 3. Linear Drag
    const drag = pt.drag ?? 0;
    if (drag > 0) {
      const damp = Math.exp(-drag * dt);
      pt.vx *= damp;
      pt.vy *= damp;
    }

    // 4. Position or Socket Attachment Integration
    if (pt.attachPlayer) {
      pt.relX = (pt.relX ?? 0) + pt.vx * dt;
      pt.relY = (pt.relY ?? 0) + pt.vy * dt;
      pt.x = playerCx + pt.relX;
      pt.y = playerCy + pt.relY;
    } else {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }

    // 5. Fixed Arena Camera Bounds Check (prevents off-screen leaks without early edge pop)
    if (pt.x < minX || pt.x > maxX || pt.y < minY || pt.y > maxY) {
      releasePooledParticle(pt);
      const last = particles.pop()!;
      if (i < particles.length) particles[i] = last;
    }
  }
}

/**
 * Multi-shape 2.5D Niagara Particle Renderer supporting Ramp In/Out alpha & scale curves,
 * 3-color chromatic gradients, luminous bloom halos, lens-flare star glints, speed ribbons,
 * velocity-aligned streaks, feathers, embers, void wisps, expanding shock rings, and 3D shards.
 */
export function renderNiagaraParticles25D(
  ctx: CanvasRenderingContext2D,
  particles: readonly Particle[],
  worldTime: number,
  camX: number,
  camY: number,
  worldW: number,
  worldH: number,
  isHell: boolean
): void {
  const cullPad = 48;
  const vMinX = camX - cullPad;
  const vMaxX = camX + worldW + cullPad;
  const vMinY = camY - cullPad;
  const vMaxY = camY + worldH + cullPad;

  for (let i = 0; i < particles.length; i++) {
    const pt = particles[i];
    if (pt.x < vMinX || pt.x > vMaxX || pt.y < vMinY || pt.y > vMaxY) continue;

    const maxL = Math.max(0.01, pt.maxLife);
    const ageRatio = 1 - Math.max(0, Math.min(1, pt.life / maxL));
    const ramp = evalRampInOut(ageRatio, pt.rampInFrac ?? 0.09, pt.rampOutFrac ?? 0.5);
    if (ramp <= 0.02) continue;

    const shape: VfxParticleShape =
      pt.shape ?? (pt.glow || pt.size >= 2.1 ? 'shard' : 'spark');

    ctx.save();
    if (pt.glow && !isHell) ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, Math.min(1, ramp * 0.98));

    const safeCol =
      isHell && pt.color.toLowerCase() === '#ffffff' ? '#fb923c' : pt.color;
    const rawSec = pt.secondaryColor ?? safeCol;
    const safeSec =
      isHell && rawSec.toLowerCase() === '#ffffff' ? '#fde047' : rawSec;
    const rawTert = pt.tertiaryColor ?? safeSec;
    const safeTert =
      isHell && rawTert.toLowerCase() === '#ffffff' ? '#f43f5e' : rawTert;

    if (shape === 'star_glint') {
      const sz = pt.size * 1.85 * (0.55 + ramp * 0.72);
      ctx.translate(pt.x, pt.y);
      ctx.rotate((pt.seed ?? 0) + ageRatio * 1.4);

      if (!isHell) {
        const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, sz * 1.45);
        g.addColorStop(0, safeCol);
        g.addColorStop(0.45, `${safeSec}88`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, sz * 1.45, 0, Math.PI * 2);
        ctx.fill();
      }

      // Primary 4-point diamond flare
      ctx.fillStyle = safeCol;
      ctx.beginPath();
      ctx.moveTo(0, -sz);
      ctx.lineTo(sz * 0.24, -sz * 0.24);
      ctx.lineTo(sz, 0);
      ctx.lineTo(sz * 0.24, sz * 0.24);
      ctx.lineTo(0, sz);
      ctx.lineTo(-sz * 0.24, sz * 0.24);
      ctx.lineTo(-sz, 0);
      ctx.lineTo(-sz * 0.24, -sz * 0.24);
      ctx.closePath();
      ctx.fill();

      // Secondary 45-degree counter-spark cross-gleam
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = safeTert;
      const sz2 = sz * 0.62;
      ctx.beginPath();
      ctx.moveTo(0, -sz2);
      ctx.lineTo(sz2 * 0.2, -sz2 * 0.2);
      ctx.lineTo(sz2, 0);
      ctx.lineTo(sz2 * 0.2, sz2 * 0.2);
      ctx.lineTo(0, sz2);
      ctx.lineTo(-sz2 * 0.2, sz2 * 0.2);
      ctx.lineTo(-sz2, 0);
      ctx.lineTo(-sz2 * 0.2, -sz2 * 0.2);
      ctx.closePath();
      ctx.fill();

      // Luminous hot core diamond
      ctx.fillStyle = isHell ? '#fde047' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.34);
      ctx.lineTo(sz * 0.34, 0);
      ctx.lineTo(0, sz * 0.34);
      ctx.lineTo(-sz * 0.34, 0);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'ribbon_arc') {
      const spd = Math.hypot(pt.vx, pt.vy);
      const ang = pt.velocityAlign && spd > 6 ? Math.atan2(pt.vy, pt.vx) : (pt.seed ?? 0);
      const len = Math.max(pt.size * 3.0, Math.min(18, spd * 0.085)) * (0.55 + ramp * 0.65);
      const curve = Math.sin((pt.seed ?? 0) + worldTime * 11) * pt.size * 1.4;
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);

      const rg = ctx.createLinearGradient(-len, 0, len * 0.65, 0);
      rg.addColorStop(0, `${safeTert}00`);
      rg.addColorStop(0.35, safeTert);
      rg.addColorStop(0.7, safeCol);
      rg.addColorStop(1, safeSec);

      ctx.strokeStyle = rg;
      ctx.lineCap = 'round';
      ctx.lineWidth = Math.max(1.1, pt.size * 0.85 * ramp);
      ctx.beginPath();
      ctx.moveTo(-len, curve);
      ctx.quadraticCurveTo(-len * 0.2, -curve * 0.65, len * 0.65, 0);
      ctx.stroke();

      ctx.strokeStyle = isHell ? '#fde047' : '#ffffff';
      ctx.lineWidth = Math.max(0.6, pt.size * 0.32 * ramp);
      ctx.beginPath();
      ctx.moveTo(-len * 0.45, curve * 0.3);
      ctx.quadraticCurveTo(0, -curve * 0.25, len * 0.6, 0);
      ctx.stroke();
    } else if (shape === 'spark') {
      const spd = Math.hypot(pt.vx, pt.vy);
      const ang = pt.velocityAlign && spd > 8 ? Math.atan2(pt.vy, pt.vx) : (pt.seed ?? 0);
      const streak = Math.max(pt.size * 1.65, Math.min(13.5, spd * 0.068)) * (0.55 + ramp * 0.72);
      const thick = Math.max(0.8, pt.size * 0.5 * ramp);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);

      // Soft outer chromatic glow sheath
      if (!isHell) {
        ctx.globalAlpha = Math.max(0, Math.min(1, ramp * 0.44));
        ctx.fillStyle = safeTert;
        ctx.beginPath();
        ctx.moveTo(streak * 0.85, 0);
        ctx.lineTo(0, -thick * 1.85);
        ctx.lineTo(-streak * 1.05, 0);
        ctx.lineTo(0, thick * 1.85);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = Math.max(0, Math.min(1, ramp * 0.98));
      }

      const spG = ctx.createLinearGradient(-streak * 0.85, 0, streak * 0.7, 0);
      spG.addColorStop(0, safeTert);
      spG.addColorStop(0.5, safeCol);
      spG.addColorStop(1, safeSec);
      ctx.fillStyle = spG;
      ctx.beginPath();
      ctx.moveTo(streak * 0.72, 0);
      ctx.lineTo(0, -thick);
      ctx.lineTo(-streak * 0.9, 0);
      ctx.lineTo(0, thick);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isHell ? '#fde047' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(streak * 0.48, 0);
      ctx.lineTo(0, -thick * 0.45);
      ctx.lineTo(-streak * 0.45, 0);
      ctx.lineTo(0, thick * 0.45);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'feather') {
      const rot = (pt.seed ?? 0) + Math.sin(worldTime * 7 + (pt.seed ?? 0)) * 0.65 + ageRatio * 1.5;
      const len = pt.size * 2.35 * (0.48 + ramp * 0.68);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(rot);

      const fg = ctx.createLinearGradient(-len * 0.85, 0, len, 0);
      fg.addColorStop(0, safeTert);
      fg.addColorStop(0.55, safeCol);
      fg.addColorStop(1, safeSec);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.moveTo(len, 0);
      ctx.quadraticCurveTo(0, -len * 0.38, -len * 0.85, 0);
      ctx.quadraticCurveTo(0, len * 0.38, len, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isHell ? '#fde047' : '#ffffff';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(-len * 0.68, 0);
      ctx.lineTo(len * 0.84, 0);
      ctx.stroke();

      // Tip star glint
      ctx.fillStyle = safeSec;
      ctx.beginPath();
      ctx.moveTo(len, -1.4);
      ctx.lineTo(len + 1.4, 0);
      ctx.lineTo(len, 1.4);
      ctx.lineTo(len - 1.4, 0);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'ember') {
      const sz = pt.size * (0.62 + ramp * 0.78);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ageRatio * 4.5 + (pt.seed ?? 0));

      // Outer crimson/amber aura
      ctx.fillStyle = safeTert;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.65);
      ctx.lineTo(sz * 0.96, 0);
      ctx.lineTo(0, sz * 1.65);
      ctx.lineTo(-sz * 0.96, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = safeCol;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 1.28);
      ctx.lineTo(sz * 0.75, 0);
      ctx.lineTo(0, sz * 1.28);
      ctx.lineTo(-sz * 0.75, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isHell ? '#fde047' : safeSec;
      ctx.beginPath();
      ctx.moveTo(0, -sz * 0.62);
      ctx.lineTo(sz * 0.36, 0);
      ctx.lineTo(0, sz * 0.62);
      ctx.lineTo(-sz * 0.36, 0);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'void_wisp') {
      const sz = pt.size * (0.7 + ramp * 0.78);
      const ang = Math.atan2(pt.vy, pt.vx) || (pt.seed ?? 0);
      ctx.translate(pt.x, pt.y);
      ctx.rotate(ang);

      ctx.strokeStyle = safeTert;
      ctx.lineWidth = Math.max(1.2, sz * 0.52);
      ctx.beginPath();
      ctx.moveTo(sz * 1.85, 0);
      ctx.quadraticCurveTo(0, -sz * 1.05, -sz * 1.55, 0);
      ctx.quadraticCurveTo(0, sz * 1.05, sz * 1.85, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#070210';
      ctx.beginPath();
      ctx.moveTo(sz * 1.6, 0);
      ctx.quadraticCurveTo(0, -sz * 0.85, -sz * 1.4, 0);
      ctx.quadraticCurveTo(0, sz * 0.85, sz * 1.6, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = safeCol;
      ctx.lineWidth = Math.max(0.8, sz * 0.34);
      ctx.stroke();

      ctx.fillStyle = safeSec;
      ctx.beginPath();
      ctx.moveTo(sz * 0.8, 0);
      ctx.lineTo(0, -sz * 0.25);
      ctx.lineTo(-sz * 0.5, 0);
      ctx.lineTo(0, sz * 0.25);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'ring_pulse') {
      const rad = pt.size * (1.2 + ageRatio * 4.5);
      // Outer secondary ring/hex
      ctx.strokeStyle = safeCol;
      ctx.lineWidth = Math.max(0.9, 2.2 * ramp);
      ctx.beginPath();
      if (isHell) {
        for (let k = 0; k < 6; k++) {
          const ka = (k * Math.PI) / 3 + (pt.seed ?? 0);
          const kx = pt.x + Math.cos(ka) * rad;
          const ky = pt.y + Math.sin(ka) * rad * 0.48;
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(pt.x, pt.y, rad, rad * 0.48, 0, 0, Math.PI * 2);
      }
      ctx.stroke();

      // Inner counter-color ring/diamond
      ctx.strokeStyle = safeSec;
      ctx.lineWidth = Math.max(0.65, 1.35 * ramp);
      ctx.beginPath();
      if (isHell) {
        for (let k = 0; k < 4; k++) {
          const ka = (k * Math.PI) / 2 - (pt.seed ?? 0) + ageRatio * 1.5;
          const kx = pt.x + Math.cos(ka) * rad * 0.72;
          const ky = pt.y + Math.sin(ka) * rad * 0.35;
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(pt.x, pt.y, rad * 0.72, rad * 0.35, 0, 0, Math.PI * 2);
      }
      ctx.stroke();

      // Cardinal micro-sparks on perimeter
      for (let k = 0; k < 4; k++) {
        const ka = ageRatio * 3.5 + (k * Math.PI) / 2;
        const kx = pt.x + Math.cos(ka) * rad;
        const ky = pt.y + Math.sin(ka) * rad * 0.48;
        ctx.fillStyle = k % 2 === 0 ? safeSec : safeTert;
        ctx.beginPath();
        ctx.moveTo(kx, ky - 2.1 * ramp);
        ctx.lineTo(kx + 2.1 * ramp, ky);
        ctx.lineTo(kx, ky + 2.1 * ramp);
        ctx.lineTo(kx - 2.1 * ramp, ky);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // 'shard' -> faceted 3D diamond crystal particle with chromatic outer rim halo
      if (!isHell) {
        const hR = Math.max(2.2, pt.size * 1.55 * (0.5 + ramp * 0.65));
        const g = ctx.createRadialGradient(pt.x, pt.y, 0.2, pt.x, pt.y, hR);
        g.addColorStop(0, `${safeSec}88`);
        g.addColorStop(0.55, `${safeTert}33`);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, hR, 0, Math.PI * 2);
        ctx.fill();
      }
      render3DCrystalParticle(
        ctx,
        pt.x,
        pt.y,
        Math.max(1.1, pt.size * 0.76 * (0.48 + ramp * 0.68)),
        worldTime,
        (pt.seed ?? 0) + pt.x * 0.17,
        safeCol,
        isHell
      );
    }

    ctx.restore();
  }
}
