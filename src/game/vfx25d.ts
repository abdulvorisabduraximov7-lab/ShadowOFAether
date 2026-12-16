import { render3DCrystalParticle, render3DFacetedProjectile, render3DSpikePyramid } from './objects3d';
import type { ArenaHazard, MagicFxInstance, Projectile } from './types';
import { evalRampInOut } from './vfxPipeline';

let demonFlameSheetCanvas: HTMLCanvasElement | null = null;
let demonFlameSheetRequested = false;

function getDemonFlameSheetCanvas(): HTMLCanvasElement | null {
  if (demonFlameSheetCanvas) return demonFlameSheetCanvas;
  if (demonFlameSheetRequested || typeof window === 'undefined' || typeof Image === 'undefined') {
    return demonFlameSheetCanvas;
  }
  demonFlameSheetRequested = true;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.onload = () => {
    try {
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= 0 || h <= 0) return;
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const cctx = c.getContext('2d');
      if (!cctx) return;
      cctx.drawImage(img, 0, 0, w, h);
      const imgData = cctx.getImageData(0, 0, w, h);
      const data = imgData.data;
      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = Math.max(r, g, b);
        if (lum <= 14) {
          data[i + 3] = 0;
        } else {
          const alpha = Math.min(255, Math.round(((lum - 14) / 140) * 255));
          data[i + 3] = alpha;
          // Boost flame saturation subtly when removing dark background
          const scale = alpha > 24 ? 255 / Math.max(85, alpha) : 1;
          data[i] = Math.min(255, Math.round(r * Math.min(1.35, scale)));
          data[i + 1] = Math.min(255, Math.round(g * Math.min(1.22, scale)));
          data[i + 2] = Math.min(240, Math.round(b * Math.min(1.15, scale)));
        }
      }
      cctx.putImageData(imgData, 0, 0);
      demonFlameSheetCanvas = c;
    } catch {
      // Fallback to raw image if pixel readback blocked
    }
  };
  img.src = '/assets/aistudio/image_c6b45d38.png';
  return demonFlameSheetCanvas;
}

if (typeof window !== 'undefined') {
  getDemonFlameSheetCanvas();
}

function drawMagicStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  outerCol: string,
  innerCol: string,
  noWhite: boolean
): void {
  if (size <= 0.6) return;
  ctx.save();
  ctx.translate(x, y);
  const flareR = size * 1.45;
  const grad = ctx.createRadialGradient(0, 0, 0.2, 0, 0, flareR);
  grad.addColorStop(0, noWhite ? innerCol : '#ffffff');
  grad.addColorStop(0.35, outerCol);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, flareR, 0, Math.PI * 2);
  ctx.fill();

  const drawCross = (len: number, w: number, col: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.lineTo(w, -w);
    ctx.lineTo(len * 1.15, 0);
    ctx.lineTo(w, w);
    ctx.lineTo(0, len);
    ctx.lineTo(-w, w);
    ctx.lineTo(-len * 1.15, 0);
    ctx.lineTo(-w, -w);
    ctx.closePath();
    ctx.fill();
  };

  drawCross(size, size * 0.22, outerCol);
  ctx.rotate(Math.PI * 0.25);
  drawCross(size * 0.68, size * 0.16, noWhite ? innerCol : '#ffffff');
  ctx.restore();
}

/**
 * Draws a volumetric 2.5D extruded oblique crescent shockwave with shadow rim + multi-stop chromatic core
 * for Boss / Demon waves so enemy/boss attacks are 2.5D instead of flat 2D sprites.
 */
export function renderBossWave25D(
  ctx: CanvasRenderingContext2D,
  pr: Projectile,
  worldTime: number,
  noWhite = false
): void {
  const cx = pr.x + pr.w / 2;
  const cy = pr.y + pr.h / 2;
  const dir = pr.vx >= 0 ? 1 : -1;
  const ang = Math.atan2(pr.vy, pr.vx);
  const tint = pr.tint ?? '#f43f5e';
  const coreCol = noWhite ? '#fb923c' : '#fef08a';
  const echoCol = noWhite ? '#c084fc' : '#67e8f9';

  render3DFacetedProjectile(ctx, cx + dir * 2, cy, 4.4, ang, worldTime, tint, coreCol, 'shard', noWhite);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.scale(1, 0.86);

  // Depth back rim
  ctx.strokeStyle = '#09061a';
  ctx.lineWidth = 5.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-4, 1.5, 11.8, -1.08, 1.08);
  ctx.stroke();

  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  const waveGrad = ctx.createLinearGradient(-4, -12, 8, 12);
  waveGrad.addColorStop(0, echoCol);
  waveGrad.addColorStop(0.5, tint);
  waveGrad.addColorStop(1, coreCol);
  ctx.strokeStyle = waveGrad;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.arc(-3, 0, 11.4, -1.04, 1.04);
  ctx.stroke();

  ctx.strokeStyle = noWhite ? '#fde047' : '#ffffff';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(-1, 0, 9.6, -0.84, 0.84);
  ctx.stroke();

  // Leading star glint on boss crescent apex
  drawMagicStarGlint(ctx, 8.6, 0, 5.2, tint, coreCol, noWhite);
  ctx.restore();
}

/**
 * Replaces the flat 2D Aether Shield sprite overlay with tilted 2.5D/3D rotating prismatic geodesic crystal rings.
 */
export function renderShieldPulseRings25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  worldTime: number
): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalCompositeOperation = 'lighter';

  const ringColors = ['#67e8f9', '#fde047', '#e879f9'];
  for (let i = 0; i < 3; i++) {
    const rot = worldTime * (i % 2 === 0 ? 2.6 : -2.2) + i * 1.05;
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = ringColors[i];
    ctx.globalAlpha = i === 0 ? 0.85 : i === 1 ? 0.65 : 0.48;
    ctx.lineWidth = i === 0 ? 1.55 : 1.25;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius + 1.5 - i * 0.6, (radius + 1.5 - i * 0.6) * (0.44 + i * 0.06), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let p = 0; p < 4; p++) {
    const a = worldTime * 3.8 + (p * Math.PI) / 2;
    const rx = Math.cos(a) * (radius + 1.2);
    const ry = Math.sin(a) * (radius + 1.2) * 0.52;
    const pCol = p % 3 === 0 ? '#fde047' : p % 3 === 1 ? '#67e8f9' : '#e879f9';
    render3DCrystalParticle(ctx, rx, ry, 2.0, worldTime, p * 1.7, pCol);
    if (p % 2 === 0) {
      drawMagicStarGlint(ctx, rx, ry, 3.2, pCol, '#fef9c3', false);
    }
  }
  ctx.restore();
}

/**
 * Pure volumetric 2.5D/3D Magic FX renderer replacing all 16 legacy 2D sprite sheets.
 */
export function renderMagicFx25D(
  ctx: CanvasRenderingContext2D,
  fx: MagicFxInstance,
  worldTime: number,
  noWhite = false
): void {
  const prog = Math.max(0, Math.min(1, fx.elapsed / Math.max(0.01, fx.duration)));
  const fade = Math.sin(prog * Math.PI);
  const rampEnv = evalRampInOut(prog, fx.rampInFrac ?? 0.08, 0.36);
  const expand = 0.35 + prog * 0.9;
  const r = Math.max(8, Math.max(fx.w, fx.h) * 0.5);
  const entryScale = (fx.userScale ?? 1) * (0.8 + 0.2 * Math.min(1, rampEnv * 1.4));

  ctx.save();
  ctx.translate(fx.x, fx.y);
  ctx.scale(entryScale, entryScale);
  if (fx.vertical) {
    ctx.rotate(-Math.PI / 2);
  } else if (fx.facing === -1 && fx.kind !== 'shadow_step_trail') {
    ctx.scale(-1, 1);
  }

  if (fx.kind === 'demon_abyss_slash') {
    // Dark pitch-black crescent void tear with crimson/violet shards + outer echo wake (NO white / NO bright ray)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0.18, fade * 0.96);
    ctx.scale(1, 0.82);
    ctx.strokeStyle = '#05010a';
    ctx.lineWidth = 9.2 * (1 - prog * 0.28);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 1.5, r * 0.86, -1.32 + prog * 0.3, 1.32 + prog * 0.3);
    ctx.stroke();

    ctx.strokeStyle = fx.tint ?? '#881337';
    ctx.lineWidth = 4.6 * (1 - prog * 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.84, -1.24 + prog * 0.3, 1.24 + prog * 0.3);
    ctx.stroke();

    ctx.strokeStyle = fx.accentTint ?? '#9333ea';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(1.5, -0.5, r * 0.72, -1.0 + prog * 0.3, 1.0 + prog * 0.3);
    ctx.stroke();

    // Outer echo tear
    ctx.globalAlpha = Math.max(0.1, fade * 0.58);
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(2.5, 0, r * 1.06, -0.95 + prog * 0.4, 0.95 + prog * 0.4);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.18, fade * 0.95);
    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.36 + prog * 0.42;
      render3DCrystalParticle(ctx, Math.cos(a) * r * 0.92, Math.sin(a) * r * 0.92, 2.5 * (1 - prog * 0.38), worldTime, i * 1.3, i % 2 === 0 ? '#be123c' : '#7e22ce', true);
    }
  } else if (fx.kind === 'demon_reaper_scythe') {
    // Twin Sweeping Dark Obsidian-Violet Reaper Scythe Crescent Arcs trailing shadow mist (ZERO circular rings!)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    ctx.rotate((prog - 0.5) * 2.35);
    ctx.fillStyle = '#05010a';
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, -1.75, 1.25);
    ctx.quadraticCurveTo(r * 0.36, -r * 0.18, 0, -r * 1.05);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.05, -1.7, 1.2);
    ctx.stroke();
    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.82, -1.4, 0.92);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const a = -1.1 + i * 0.65;
      render3DCrystalParticle(ctx, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, 2.2, worldTime, i, i % 2 === 0 ? '#a855f7' : '#e11d48', true);
    }
  } else if (fx.kind === 'demon_shadow_eruption') {
    // Erupting jagged octagonal obsidian fissure & crimson abyss spikes (ZERO circular rings!)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.8);
    const burstR = r * (0.5 + prog * 0.8);
    ctx.fillStyle = '#07020d';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? burstR : burstR * 0.72;
      const px = Math.cos(a) * rad;
      const py = 2 + Math.sin(a) * rad * 0.36;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9f1239';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    for (let s = -3; s <= 3; s++) {
      const sx = s * (burstR * 0.26);
      const sh = (r * 1.28 - Math.abs(s) * 4.5) * Math.sin(Math.min(1, prog * 1.4) * Math.PI);
      if (sh > 2) {
        render3DSpikePyramid(ctx, sx, 2, 3.8, sh, s === 0 ? '#e11d48' : '#9f1239', '#4c0519', '#09020f', true);
      }
    }
  } else if (fx.kind === 'demon_chain_snare') {
    // Dark iron-crimson diamond chain-cage snapping inward around target (ZERO circular rings!)
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0.22, 1 - prog * 0.78);
    const snapR = r * (1.3 - prog * 0.56);
    for (let cage = 0; cage < 2; cage++) {
      ctx.save();
      ctx.rotate((cage === 0 ? 0.45 : -0.45) + prog * (cage === 0 ? 2.2 : -2.2));
      ctx.strokeStyle = '#07020c';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        const px = Math.cos(a) * snapR;
        const py = Math.sin(a) * snapR * 0.55;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = cage === 0 ? '#be123c' : '#7e22ce';
      ctx.setLineDash([4.5, 2.5]);
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
  } else if (fx.kind === 'demon_blackhole_vortex') {
    // Abyssal Black-Hole Singularity pulling shadows inward with jagged diamond rift brackets (ZERO circular rings!)
    ctx.globalCompositeOperation = 'source-over';
    const implode = prog < 0.7 ? 1 - prog * 0.45 : (prog - 0.7) * 3.2;
    const bhR = Math.max(4, r * 0.66 * implode);
    ctx.globalAlpha = Math.max(0.2, 1 - prog * 0.7);
    const voidR = Math.max(4, bhR * 1.75);
    const voidG = ctx.createRadialGradient(0, 0, 1, 0, 0, voidR);
    voidG.addColorStop(0, '#020105');
    voidG.addColorStop(0.45, '#12031e');
    voidG.addColorStop(0.75, 'rgba(126, 34, 206, 0.62)');
    voidG.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = voidG;
    ctx.beginPath();
    ctx.arc(0, 0, voidR, 0, Math.PI * 2);
    ctx.fill();

    // Jagged octagonal void core
    ctx.fillStyle = '#030107';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = worldTime * 4 + (i * Math.PI) / 4;
      const rad = bhR * (i % 2 === 0 ? 0.64 : 0.48);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // Swirling inward dark shadow spirals (open arcs, ZERO closed circular rings!)
    for (let sp = 0; sp < 4; sp++) {
      const a0 = worldTime * 9 + (sp * Math.PI) / 2;
      ctx.strokeStyle = sp % 2 === 0 ? '#6b21a8' : '#9f1239';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(0, 0, bhR * (0.85 + (sp % 2) * 0.35), a0, a0 + 1.25);
      ctx.stroke();
      render3DCrystalParticle(
        ctx,
        Math.cos(a0 + 0.6) * bhR * 1.2,
        Math.sin(a0 + 0.6) * bhR * 1.2,
        2.3,
        worldTime,
        sp,
        sp % 2 === 0 ? '#7e22ce' : '#be123c',
        true
      );
    }
  } else if (fx.kind === 'demon_magma_spikes') {
    // Erupting Scarlet Volcanic Basalt-Magma Geyser Row shooting violently upward from jagged diamond crater
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.76);
    const eruptWave = Math.sin(Math.min(1, prog * 1.35) * Math.PI);
    const basePool = ctx.createRadialGradient(0, 4, 2, 0, 4, r * 1.0);
    basePool.addColorStop(0, '#f97316');
    basePool.addColorStop(0.55, '#be123c');
    basePool.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = basePool;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      const rad = i % 2 === 0 ? r * 1.02 : r * 0.76;
      const px = Math.cos(a) * rad;
      const py = 4 + Math.sin(a) * rad * 0.34;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    for (let k = -3; k <= 3; k++) {
      const sx = k * (r * 0.27);
      const delay = Math.abs(k) * 0.08;
      const localP = Math.max(0, Math.min(1, (prog - delay) / Math.max(0.2, 1 - delay)));
      const h = (r * 1.48 - Math.abs(k) * 5.2) * Math.sin(localP * Math.PI) * Math.max(0.35, eruptWave);
      if (h > 3) {
        render3DSpikePyramid(ctx, sx, 4, 4.6, h, k === 0 ? '#fde047' : '#fb923c', '#dc2626', '#1c0307', true);
      }
    }
  } else if (fx.kind === 'divine_sun_nova') {
    // Triple Concentric Prismatic Sun-Gold, Coral, Cyan & Rose Solar Rings + Floating Ember Flares
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.72);
    const sR = Math.max(4, r * (0.42 + prog * 0.98));
    const sGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, sR * 1.38);
    sGrad.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
    sGrad.addColorStop(0.28, 'rgba(253, 224, 71, 0.92)');
    sGrad.addColorStop(0.58, noWhite ? 'rgba(251, 146, 60, 0.66)' : 'rgba(103, 232, 249, 0.58)');
    sGrad.addColorStop(0.84, 'rgba(244, 63, 94, 0.36)');
    sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(0, 0, sR * 1.38, 0, Math.PI * 2);
    ctx.fill();

    if (!noWhite) {
      const ringGrad = ctx.createLinearGradient(-sR, 0, sR, 0);
      ringGrad.addColorStop(0, '#67e8f9');
      ringGrad.addColorStop(0.5, '#fde047');
      ringGrad.addColorStop(1, '#fb7185');
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 3.6 * (1 - prog * 0.45);
      ctx.beginPath();
      ctx.ellipse(0, 0, sR, sR * 0.46, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.0 * (1 - prog * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, -1.5, sR * 0.72, sR * 0.34, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.8 * (1 - prog * 0.45);
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = prog * 1.8 + (i * Math.PI) / 4;
        const px = Math.cos(a) * sR;
        const py = Math.sin(a) * sR * 0.46;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    drawMagicStarGlint(ctx, 0, 0, sR * 0.55 * (1 - prog * 0.45), '#fde047', noWhite ? '#fb923c' : '#67e8f9', noWhite);

    for (let i = 0; i < 8; i++) {
      const a = prog * 5 + (i * Math.PI) / 4;
      const pCol = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? (noWhite ? '#fb923c' : '#ffffff') : noWhite ? '#f43f5e' : '#67e8f9';
      render3DCrystalParticle(ctx, Math.cos(a) * sR, Math.sin(a) * sR * 0.46, 2.7, worldTime, i, pCol, noWhite);
    }
  } else if (fx.kind === 'divine_feather_halo') {
    // Graceful Ivory-Pearl, Sky-Cyan & Champagne-Gold Archangel Feathers spiraling upward around Sanctuary Aura
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.72);
    const fR = r * (0.68 + prog * 0.48);
    const featherPalette = noWhite ? ['#fde047', '#fb923c', '#fda4af', '#f97316'] : ['#ffffff', '#bae6fd', '#fef08a', '#f0abfc'];
    for (let f = 0; f < 8; f++) {
      const a = worldTime * 5.2 + (f * Math.PI * 2) / 8;
      const fxPos = Math.cos(a) * fR * 0.88;
      const fyPos = Math.sin(a) * fR * 0.44 - prog * 18;
      ctx.save();
      ctx.translate(fxPos, fyPos);
      ctx.rotate(a + Math.PI * 0.35);
      const fCol = featherPalette[f % featherPalette.length];
      const fGrad = ctx.createLinearGradient(-6.5, 0, 7.5, 0);
      fGrad.addColorStop(0, '#67e8f9');
      fGrad.addColorStop(0.5, fCol);
      fGrad.addColorStop(1, '#fde047');
      ctx.fillStyle = noWhite ? fCol : fGrad;
      ctx.beginPath();
      ctx.moveTo(8.0, 0);
      ctx.quadraticCurveTo(0, -3.0, -6.8, 0);
      ctx.quadraticCurveTo(0, 3.0, 8.0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      if (f % 2 === 0) {
        drawMagicStarGlint(ctx, fxPos, fyPos, 3.6 * (1 - prog * 0.4), fCol, '#fde047', noWhite);
      }
    }
  } else if (fx.kind === 'divine_prism_dome') {
    // Refracting Geometric Pearl-Cyan-Orchid-Gold Hexagonal Prism Dome (Temporal Slow Field)
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, (1 - prog * 0.65) * 0.92);
    const pR = r * (0.72 + prog * 0.58);
    const domeGrad = ctx.createLinearGradient(-pR, -pR * 0.6, pR, pR * 0.6);
    domeGrad.addColorStop(0, '#67e8f9');
    domeGrad.addColorStop(0.5, noWhite ? '#fde047' : '#e0f2fe');
    domeGrad.addColorStop(1, '#e879f9');
    ctx.strokeStyle = domeGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = worldTime * 2.5 + (i * Math.PI) / 3;
      const pxPos = Math.cos(a) * pR;
      const pyPos = Math.sin(a) * pR * 0.62;
      if (i === 0) ctx.moveTo(pxPos, pyPos);
      else ctx.lineTo(pxPos, pyPos);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.strokeStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -worldTime * 3.2 + (i * Math.PI) / 3;
      const pxPos = Math.cos(a) * pR * 0.64;
      const pyPos = Math.sin(a) * pR * 0.42;
      if (i === 0) ctx.moveTo(pxPos, pyPos);
      else ctx.lineTo(pxPos, pyPos);
    }
    ctx.closePath();
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = worldTime * 2.5 + (i * Math.PI) / 3;
      const vx = Math.cos(a) * pR;
      const vy = Math.sin(a) * pR * 0.62;
      const vCol = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#67e8f9' : '#e879f9';
      render3DCrystalParticle(ctx, vx, vy, 2.2, worldTime, i, vCol, noWhite);
      if (i % 2 === 0) drawMagicStarGlint(ctx, vx, vy, 3.8 * (1 - prog * 0.4), vCol, '#fde047', noWhite);
    }
  } else if (fx.kind === 'sword_slash' || fx.kind === 'crimson_slash') {
    const isCrim = fx.kind === 'crimson_slash';
    const c1 = fx.tint ?? (isCrim ? '#f43f5e' : '#22d3ee');
    const c2 = fx.accentTint ?? (isCrim ? '#fde047' : '#a5f3fc');
    const c3 = isCrim ? '#c084fc' : '#e879f9';
    const sweepShift = prog * 0.34;
    const aStart = -1.26 + sweepShift;
    const aEnd = 1.26 + sweepShift;
    const aMid = (aStart + aEnd) * 0.5;
    const outerR = r * 0.88;
    const innerShift = outerR * (0.28 + prog * 0.08);
    const thickTrim = Math.max(0.45, 1 - prog * 0.36);

    ctx.scale(1, 0.78);

    const traceCrescent = (rad: number, shift: number, startA: number, endA: number, yOff = 0) => {
      const steps = 12;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const a = startA + ((endA - startA) * i) / steps;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad + yOff;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = steps; i >= 0; i--) {
        const a = startA + ((endA - startA) * i) / steps;
        const taper = Math.sin((i / steps) * Math.PI);
        const rIn = rad - shift * (0.22 + 0.78 * taper);
        const px = Math.cos(a) * rIn + Math.cos(aMid) * shift * 0.25 * taper;
        const py = Math.sin(a) * rIn + Math.sin(aMid) * shift * 0.25 * taper + yOff;
        ctx.lineTo(px, py);
      }
      ctx.closePath();
    };

    // 2.5D Deep Contrast Shadow Crescent
    ctx.fillStyle = 'rgba(5, 8, 20, 0.76)';
    traceCrescent(outerR * 1.03, innerShift * 1.18 * thickTrim, aStart - 0.04, aEnd + 0.04, 2.0);
    ctx.fill();

    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, fade);

    // Primary 5-Stop Chromatic Razor Crescent Body
    const slashGrad = ctx.createLinearGradient(
      Math.cos(aStart) * outerR,
      Math.sin(aStart) * outerR,
      Math.cos(aEnd) * outerR,
      Math.sin(aEnd) * outerR
    );
    slashGrad.addColorStop(0, `${c3}55`);
    slashGrad.addColorStop(0.24, c1);
    slashGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
    slashGrad.addColorStop(0.76, c2);
    slashGrad.addColorStop(1, `${c3}55`);
    ctx.fillStyle = slashGrad;
    traceCrescent(outerR, innerShift * thickTrim, aStart, aEnd, 0);
    ctx.fill();

    // Inner Incandescent Cutting Edge
    ctx.fillStyle = noWhite ? '#fde047' : c2;
    traceCrescent(outerR * 0.96, innerShift * 0.42 * thickTrim, aStart + 0.18, aEnd - 0.18, 0);
    ctx.fill();

    // Outer double counter-hue iridescent razor wind wake + apex star flare
    ctx.globalAlpha = Math.max(0.12, fade * 0.78);
    ctx.strokeStyle = c3;
    ctx.lineWidth = Math.max(0.9, 1.9 * thickTrim);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(3.8, 0, r * 1.09, -0.84 + prog * 0.38, 0.84 + prog * 0.38);
    ctx.stroke();

    drawMagicStarGlint(
      ctx,
      Math.cos(aMid) * outerR * 0.96,
      Math.sin(aMid) * outerR * 0.96,
      Math.max(3.5, 7.2 * (1 - prog * 0.45)),
      c2,
      c3,
      noWhite
    );

    for (let i = 0; i < 5; i++) {
      const a = -0.82 + i * 0.41 + prog * 0.42;
      const pCol = i % 3 === 0 ? c1 : i % 3 === 1 ? c2 : c3;
      render3DCrystalParticle(ctx, Math.cos(a) * r * 0.96, Math.sin(a) * r * 0.96, 2.3 * (1 - prog * 0.32), worldTime, i, pCol, noWhite);
    }
  } else if (fx.kind === 'flame_ring') {
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.75);
    const ringGrad = ctx.createLinearGradient(-r * expand, 0, r * expand, 0);
    ringGrad.addColorStop(0, '#be123c');
    ringGrad.addColorStop(0.35, '#f97316');
    ringGrad.addColorStop(0.7, '#fde047');
    ringGrad.addColorStop(1, '#e11d48');
    if (noWhite) {
      // Sharp jagged hexagonal inferno wave (ZERO closed circular rings in Hell!)
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 4.4 * (1 - prog * 0.5);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = worldTime * 2 + (i * Math.PI) / 3;
        const rx = Math.cos(a) * r * expand;
        const ry = Math.sin(a) * r * expand * 0.5;
        if (i === 0) ctx.moveTo(rx, ry);
        else ctx.lineTo(rx, ry);
      }
      ctx.closePath();
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = -worldTime * 2.5 + (i * Math.PI) / 3;
        const rx = Math.cos(a) * r * expand * 0.76;
        const ry = Math.sin(a) * r * expand * 0.38;
        if (i === 0) ctx.moveTo(rx, ry - 1.5);
        else ctx.lineTo(rx, ry - 1.5);
      }
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.strokeStyle = ringGrad;
      ctx.lineWidth = 4.5 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * expand, r * expand * 0.52, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(0, -1.5, r * expand * 0.82, r * expand * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
      const a = prog * 4 + (i * Math.PI * 2) / 6;
      const px = Math.cos(a) * r * expand * 0.88;
      const py = Math.sin(a) * r * expand * 0.46;
      const pCol = i % 3 === 0 ? '#fb923c' : i % 3 === 1 ? '#fde047' : '#e11d48';
      render3DCrystalParticle(ctx, px, py, 2.2, worldTime, i, pCol, noWhite);
      if (i % 2 === 0) drawMagicStarGlint(ctx, px, py, 3.8 * (1 - prog * 0.45), pCol, '#fde047', noWhite);
      ctx.strokeStyle = i % 2 === 0 ? '#fde047' : '#f97316';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(px * 0.72, py * 0.72);
      ctx.lineTo(px * 1.18, py * 1.18 - 2.5);
      ctx.stroke();
    }
  } else if (fx.kind === 'cyan_rune_burst' || fx.kind === 'void_impact' || fx.kind === 'golden_starburst' || fx.kind === 'light_bolt_impact') {
    const isGold = fx.kind === 'golden_starburst';
    const isVoid = fx.kind === 'void_impact';
    const col = isGold ? '#fde047' : isVoid ? '#c084fc' : '#67e8f9';
    const col2 = isGold ? (noWhite ? '#fb923c' : '#fef9c3') : isVoid ? '#f0abfc' : '#38bdf8';
    const col3 = isGold ? '#fb7185' : isVoid ? '#e11d48' : '#e879f9';

    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, rampEnv * 0.96);
    const haloR = Math.max(2, Number.isFinite(r * expand) ? r * expand : 4);
    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, haloR);
    halo.addColorStop(0, noWhite ? col2 : '#e0f2fe');
    halo.addColorStop(0.35, `${col}cc`);
    halo.addColorStop(0.7, `${col3}66`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Tilted 2.5D prismatic shock ring or angular octagon in Hell
    const shockGrad = ctx.createLinearGradient(-r * expand, 0, r * expand, 0);
    shockGrad.addColorStop(0, col);
    shockGrad.addColorStop(0.5, col2);
    shockGrad.addColorStop(1, col3);
    ctx.strokeStyle = shockGrad;
    ctx.lineWidth = 2.4 * (1 - prog * 0.4);
    ctx.beginPath();
    if (noWhite) {
      for (let i = 0; i < 6; i++) {
        const a = prog * 1.4 + (i * Math.PI) / 3;
        const px = Math.cos(a) * r * expand;
        const py = Math.sin(a) * r * expand * 0.52;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.ellipse(0, 0, r * expand, r * expand * 0.48, prog * 1.2, 0, Math.PI * 2);
    }
    ctx.stroke();

    drawMagicStarGlint(ctx, 0, 0, Math.max(4, r * 0.56 * (1 - prog * 0.4)), col, col3, noWhite);

    // Velocity-aligned multi-color burst spark needles
    for (let s = 0; s < 6; s++) {
      const sa = prog * 2.2 + (s * Math.PI) / 3;
      const innerR = r * expand * 0.35;
      const outerR = r * expand * (0.95 + (s % 2) * 0.25);
      ctx.strokeStyle = s % 3 === 0 ? col : s % 3 === 1 ? col2 : col3;
      ctx.lineWidth = 1.5 * (1 - prog * 0.5);
      ctx.beginPath();
      ctx.moveTo(Math.cos(sa) * innerR, Math.sin(sa) * innerR * 0.65);
      ctx.lineTo(Math.cos(sa) * outerR, Math.sin(sa) * outerR * 0.65);
      ctx.stroke();
    }

    const spikes = isGold ? 6 : 4;
    for (let i = 0; i < spikes; i++) {
      const a = prog * 3 + (i * Math.PI * 2) / spikes;
      render3DCrystalParticle(
        ctx,
        Math.cos(a) * r * expand * 0.78,
        Math.sin(a) * r * expand * 0.78,
        2.3 * (1 - prog * 0.3),
        worldTime,
        i,
        i % 3 === 0 ? col : i % 3 === 1 ? col2 : col3,
        noWhite
      );
    }
  } else if (fx.kind === 'parry_clash') {
    // Crisp Blade Clash / Perfect Parry: Multi-hue crossing spark blades + expanding diamond shockframe + central star flare
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.78);
    const clashR = r * (0.45 + prog * 0.9);
    const prim = noWhite ? '#fb923c' : '#fde047';
    const sec = noWhite ? '#f43f5e' : '#ffffff';
    const tert = noWhite ? '#c084fc' : '#67e8f9';

    // Rotated diamond shockwave with prismatic gradient
    ctx.save();
    ctx.rotate(prog * 0.8 + 0.35);
    const dGrad = ctx.createLinearGradient(-clashR, -clashR, clashR, clashR);
    dGrad.addColorStop(0, prim);
    dGrad.addColorStop(0.5, sec);
    dGrad.addColorStop(1, tert);
    ctx.strokeStyle = dGrad;
    ctx.lineWidth = Math.max(1.0, 3.2 * (1 - prog * 0.55));
    ctx.beginPath();
    ctx.moveTo(0, -clashR);
    ctx.lineTo(clashR * 0.85, 0);
    ctx.lineTo(0, clashR);
    ctx.lineTo(-clashR * 0.85, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    drawMagicStarGlint(ctx, 0, 0, Math.max(4.5, clashR * 0.58 * (1 - prog * 0.42)), prim, tert, noWhite);

    // Twin parabolic spark arcs deflecting outward
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side === 1 ? tert : prim;
      ctx.lineWidth = Math.max(1.0, 2.8 * (1 - prog * 0.5));
      ctx.beginPath();
      ctx.arc(side * 2, 0, clashR * 0.85, side === 1 ? -0.95 : Math.PI - 0.95, side === 1 ? 0.95 : Math.PI + 0.95);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = prog * 2.5 + (i * Math.PI) / 3;
      const pCol = i % 3 === 0 ? prim : i % 3 === 1 ? sec : tert;
      render3DCrystalParticle(ctx, Math.cos(a) * clashR, Math.sin(a) * clashR * 0.72, 2.4 * (1 - prog * 0.4), worldTime, i, pCol, noWhite);
    }
  } else if (fx.kind === 'plunge_impact') {
    // Meteor Air-Plunge Slam: Erupting prismatic diamond ground fissure + twin angled shock pillars + focal flare
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.75);
    const slamW = r * (0.55 + prog * 1.05);
    const pillarCol = noWhite ? '#f43f5e' : '#38bdf8';
    const edgeCol = noWhite ? '#fb923c' : '#fde047';
    const tertCol = noWhite ? '#c084fc' : '#e879f9';

    // Angular ground diamond rupture
    const pGrad = ctx.createLinearGradient(-slamW, 0, slamW, 0);
    pGrad.addColorStop(0, pillarCol);
    pGrad.addColorStop(0.5, edgeCol);
    pGrad.addColorStop(1, tertCol);
    ctx.strokeStyle = pGrad;
    ctx.lineWidth = Math.max(1.2, 3.8 * (1 - prog * 0.55));
    ctx.beginPath();
    ctx.moveTo(-slamW, 0);
    ctx.lineTo(-slamW * 0.45, -slamW * 0.24);
    ctx.lineTo(slamW * 0.45, -slamW * 0.24);
    ctx.lineTo(slamW, 0);
    ctx.lineTo(slamW * 0.45, slamW * 0.24);
    ctx.lineTo(-slamW * 0.45, slamW * 0.24);
    ctx.closePath();
    ctx.stroke();

    drawMagicStarGlint(ctx, 0, 0, Math.max(4.5, slamW * 0.34 * (1 - prog * 0.45)), edgeCol, tertCol, noWhite);

    // Upward shatter shards fanning left & right
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const sx = k * slamW * 0.24;
      const h = (1 - prog * 0.5) * r * (0.95 - Math.abs(k) * 0.16);
      render3DSpikePyramid(ctx, sx, 2, 3.2, Math.max(4, h), edgeCol, Math.abs(k) === 2 ? tertCol : pillarCol, '#090514', noWhite);
    }
  } else if (fx.kind === 'dash_sonic') {
    // High-speed directional sonic chevron wedge + chromatic wake + apex star glint
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, (1 - prog) * 0.9);
    const w = r * (0.65 + prog * 0.75);
    const d1 = noWhite ? '#f43f5e' : '#67e8f9';
    const d2 = noWhite ? '#fb923c' : '#fde047';
    const d3 = noWhite ? '#c084fc' : '#e879f9';
    const dGrad = ctx.createLinearGradient(-w * 0.4, 0, w * 0.55, 0);
    dGrad.addColorStop(0, d3);
    dGrad.addColorStop(0.55, d1);
    dGrad.addColorStop(1, d2);
    ctx.strokeStyle = dGrad;
    ctx.lineWidth = Math.max(1.0, 3.0 * (1 - prog * 0.5));
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -w * 0.48);
    ctx.lineTo(w * 0.55, 0);
    ctx.lineTo(-w * 0.4, w * 0.48);
    ctx.stroke();

    ctx.strokeStyle = d2;
    ctx.lineWidth = Math.max(0.8, 1.7 * (1 - prog * 0.5));
    ctx.beginPath();
    ctx.moveTo(-w * 0.85, -w * 0.34);
    ctx.lineTo(-w * 0.05, 0);
    ctx.lineTo(-w * 0.85, w * 0.34);
    ctx.stroke();
    drawMagicStarGlint(ctx, w * 0.55, 0, Math.max(3.0, 5.2 * (1 - prog * 0.5)), d1, d2, noWhite);
  } else if (fx.kind === 'spin_whirl') {
    // 360° Whirlwind cyclone slash rings + counter-hue iridescent wake & orbiting embers
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.75);
    ctx.scale(1, 0.56);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#9333ea' : '#fde047');
    const tert = noWhite ? '#fb923c' : '#e879f9';
    const rot = prog * Math.PI * 3.4;
    const rad = r * (0.8 + prog * 0.58);

    const spinGrad = ctx.createLinearGradient(-rad, 0, rad, 0);
    spinGrad.addColorStop(0, prim);
    spinGrad.addColorStop(0.5, sec);
    spinGrad.addColorStop(1, tert);
    ctx.strokeStyle = spinGrad;
    ctx.lineWidth = Math.max(1.6, 5.2 * (1 - prog * 0.42));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, rad, rot, rot + 3.9);
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(1.2, 3.0 * (1 - prog * 0.42));
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.74, rot + Math.PI, rot + Math.PI + 3.4);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.08, (1 - prog * 0.8) * 0.65);
    ctx.strokeStyle = tert;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.16, rot + 0.6, rot + 2.8);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * Math.PI * 2;
      const pCol = i % 3 === 0 ? prim : i % 3 === 1 ? sec : tert;
      render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad, 2.6 * (1 - prog * 0.36), worldTime, i, pCol, noWhite);
    }
  } else if (fx.kind === 'impale_thrust') {
    // Visceral forward belly-pierce needle entering torso & erupting out back
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const len = r * (0.78 + prog * 1.0);

    ctx.fillStyle = noWhite ? 'rgba(6, 2, 12, 0.82)' : 'rgba(10, 18, 36, 0.58)';
    ctx.beginPath();
    ctx.moveTo(-len * 0.45, -5.4);
    ctx.lineTo(len * 1.32, 0);
    ctx.lineTo(-len * 0.45, 5.4);
    ctx.closePath();
    ctx.fill();

    const impGrad = ctx.createLinearGradient(-len * 0.32, 0, len * 1.38, 0);
    impGrad.addColorStop(0, tert);
    impGrad.addColorStop(0.45, prim);
    impGrad.addColorStop(1, sec);
    ctx.fillStyle = impGrad;
    ctx.beginPath();
    ctx.moveTo(-len * 0.32, -3.2);
    ctx.lineTo(len * 1.38, 0);
    ctx.lineTo(-len * 0.32, 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.lineWidth = Math.max(1.3, 2.5 * (1 - prog * 0.38));
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 1.46, 0);
    ctx.stroke();

    drawMagicStarGlint(ctx, len * 1.38, 0, Math.max(3.5, 6.4 * (1 - prog * 0.4)), prim, sec, noWhite);

    // Twin sonic shock chevrons + expanding pressure collar along pierce shaft
    for (let b = 0; b < 3; b++) {
      const bx = len * (0.2 + b * 0.36);
      const bh = 9.5 - b * 2.1;
      ctx.strokeStyle = b === 0 ? tert : b === 1 ? prim : sec;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(bx - 6, -bh);
      ctx.lineTo(bx + 3.5, 0);
      ctx.lineTo(bx - 6, bh);
      ctx.stroke();
    }

    // Exit burst spikes behind pierced victim
    for (let s = -2; s <= 2; s++) {
      const ex = len * 0.96;
      const ey = s * 4.0;
      render3DCrystalParticle(ctx, ex + (2 - Math.abs(s)) * 4.2, ey, 2.6 * (1 - prog * 0.35), worldTime, s + 3, s === 0 ? sec : Math.abs(s) === 2 ? tert : prim, noWhite);
    }
  } else if (fx.kind === 'bisect_cut') {
    // Razor space-splitting cleave seam flashing cleanly across struck enemies
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.7);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#fde047');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#67e8f9');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const slashLen = r * (1.02 + prog * 0.82);
    ctx.rotate(-0.42);

    ctx.strokeStyle = noWhite ? '#05010a' : '#0b1024';
    ctx.lineWidth = Math.max(2.6, 6.8 * (1 - prog * 0.44));
    ctx.beginPath();
    ctx.moveTo(-slashLen, 0);
    ctx.lineTo(slashLen, 0);
    ctx.stroke();

    const biGrad = ctx.createLinearGradient(-slashLen * 1.18, 0, slashLen * 1.18, 0);
    biGrad.addColorStop(0, tert);
    biGrad.addColorStop(0.35, prim);
    biGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
    biGrad.addColorStop(0.65, sec);
    biGrad.addColorStop(1, tert);
    ctx.strokeStyle = biGrad;
    ctx.lineWidth = Math.max(1.5, 3.8 * (1 - prog * 0.48));
    ctx.beginPath();
    ctx.moveTo(-slashLen * 1.18, 0);
    ctx.lineTo(slashLen * 1.18, 0);
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-slashLen * 0.84, -3.5);
    ctx.lineTo(slashLen * 0.84, -1.4);
    ctx.stroke();

    drawMagicStarGlint(ctx, 0, 0, Math.max(4, 7.6 * (1 - prog * 0.45)), prim, sec, noWhite);

    for (let i = 0; i < 8; i++) {
      const xOff = -slashLen * 0.8 + (i / 7) * slashLen * 1.6;
      const yOff = (i % 2 === 0 ? -1 : 1) * (4.5 + prog * 12);
      render3DCrystalParticle(ctx, xOff, yOff, 2.7 * (1 - prog * 0.35), worldTime, i, i % 3 === 0 ? prim : i % 3 === 1 ? sec : tert, noWhite);
    }
  } else if (fx.kind === 'ground_slash_scar') {
    // Lingering molten/astral/abyssal floor crack fading after leap or heavy cleave
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.1, (1 - prog) * 0.92);
    const scarW = r * (0.65 + Math.min(0.45, prog * 0.6));
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fde047' : '#e879f9');
    const rim = noWhite ? '#07020c' : '#1e293b';

    ctx.strokeStyle = rim;
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-scarW, 1.5);
    ctx.lineTo(-scarW * 0.3, -1.5);
    ctx.lineTo(scarW * 0.25, 1.2);
    ctx.lineTo(scarW, -0.8);
    ctx.stroke();

    const sGrad = ctx.createLinearGradient(-scarW, 0, scarW, 0);
    sGrad.addColorStop(0, prim);
    sGrad.addColorStop(0.5, sec);
    sGrad.addColorStop(1, prim);
    ctx.strokeStyle = sGrad;
    ctx.lineWidth = 2.1 * (1 - prog * 0.4);
    ctx.beginPath();
    ctx.moveTo(-scarW * 0.92, 1.2);
    ctx.lineTo(-scarW * 0.3, -1.5);
    ctx.lineTo(scarW * 0.25, 1.2);
    ctx.lineTo(scarW * 0.92, -0.8);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const ex = (-0.6 + i * 0.4) * scarW;
      const ey = -prog * (10 + i * 2.5);
      render3DCrystalParticle(ctx, ex, ey, 1.8 * (1 - prog * 0.5), worldTime, i * 1.5, i % 2 === 0 ? prim : sec, noWhite);
    }
  } else if (fx.kind === 'iaijutsu_flash') {
    // Razor katana iaijutsu horizontal flash slit + delayed vertical space cuts + lens flare
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.75);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const len = r * (0.95 + prog * 0.92);
    ctx.strokeStyle = noWhite ? '#05010a' : '#090d1a';
    ctx.lineWidth = Math.max(2.4, 6.0 * (1 - prog * 0.46));
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    const iaiGrad = ctx.createLinearGradient(-len, 0, len, 0);
    iaiGrad.addColorStop(0, tert);
    iaiGrad.addColorStop(0.35, prim);
    iaiGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
    iaiGrad.addColorStop(0.65, sec);
    iaiGrad.addColorStop(1, tert);
    ctx.strokeStyle = iaiGrad;
    ctx.lineWidth = Math.max(1.4, 3.2 * (1 - prog * 0.42));
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-len * 0.7, -3.5);
    ctx.lineTo(len * 0.85, 2.5);
    ctx.stroke();

    drawMagicStarGlint(ctx, 0, 0, Math.max(4, 7.2 * (1 - prog * 0.45)), prim, sec, noWhite);

    for (let k = -2; k <= 2; k++) {
      const kx = k * len * 0.36;
      const kh = (12 - Math.abs(k) * 2.2) * (1 - prog * 0.36);
      ctx.strokeStyle = k === 0 ? tert : k % 2 === 0 ? sec : prim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(kx - 2.8, -kh);
      ctx.lineTo(kx + 2.8, kh);
      ctx.stroke();
    }
  } else if (fx.kind === 'x_cross_cut') {
    // Sharp 2.5D glowing X-shaped twin fissure + chromatic star core
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.72);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#a855f7');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#67e8f9';
    const len = r * (0.84 + prog * 0.72);
    for (const ang of [-0.62, 0.62]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.strokeStyle = noWhite ? '#06020d' : '#0b1024';
      ctx.lineWidth = 5.6 * (1 - prog * 0.38);
      ctx.beginPath();
      ctx.moveTo(-len, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      const xGrad = ctx.createLinearGradient(-len, 0, len, 0);
      xGrad.addColorStop(0, ang < 0 ? prim : sec);
      xGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
      xGrad.addColorStop(1, tert);
      ctx.strokeStyle = xGrad;
      ctx.lineWidth = 3.0 * (1 - prog * 0.42);
      ctx.stroke();
      ctx.restore();
    }
    drawMagicStarGlint(ctx, 0, 0, Math.max(4, 6.8 * (1 - prog * 0.4)), sec, tert, noWhite);
    render3DCrystalParticle(ctx, 0, 0, 3.2 * (1 - prog * 0.36), worldTime, 0, sec, noWhite);
  } else if (fx.kind === 'corkscrew_spiral') {
    // Drilling helical multi-color vortex cone + shock chevrons
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#f43f5e' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const len = r * (0.9 + prog * 0.9);
    const cGrad = ctx.createLinearGradient(-len * 0.35, 0, len * 1.1, 0);
    cGrad.addColorStop(0, tert);
    cGrad.addColorStop(0.5, prim);
    cGrad.addColorStop(1, sec);
    ctx.strokeStyle = cGrad;
    ctx.lineWidth = 3.0 * (1 - prog * 0.34);
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const f = s / 18;
      const sx = -len * 0.35 + f * len * 1.45;
      const sy = Math.sin(f * Math.PI * 5 - prog * Math.PI * 8) * (7.8 * (1 - f * 0.5));
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const f = s / 18;
      const sx = -len * 0.35 + f * len * 1.45;
      const sy = -Math.sin(f * Math.PI * 5 - prog * Math.PI * 8) * (5.2 * (1 - f * 0.5));
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();
    drawMagicStarGlint(ctx, len * 0.95, 0, Math.max(3.5, 6.2 * (1 - prog * 0.4)), prim, sec, noWhite);
    render3DCrystalParticle(ctx, len * 0.95, 0, 2.8 * (1 - prog * 0.36), worldTime, 1, sec, noWhite);
  } else if (fx.kind === 'earthshaker_quake') {
    // Erupting tiered ground tremor spikes + ground shockwave diamond bursting upward from impact zone
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.7);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
    const mid = fx.accentTint ?? (noWhite ? '#e11d48' : '#0284c7');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const dark = '#09020f';
    const wWave = r * (0.65 + prog * 0.85);
    const qGrad = ctx.createLinearGradient(-wWave, 0, wWave, 0);
    qGrad.addColorStop(0, mid);
    qGrad.addColorStop(0.5, prim);
    qGrad.addColorStop(1, tert);
    ctx.strokeStyle = qGrad;
    ctx.lineWidth = 2.6 * (1 - prog * 0.5);
    ctx.beginPath();
    ctx.moveTo(-wWave, 3);
    ctx.lineTo(0, -5);
    ctx.lineTo(wWave, 3);
    ctx.stroke();
    for (let k = -3; k <= 3; k++) {
      const sx = k * (r * 0.27);
      const h = (r * 1.16 - Math.abs(k) * 3.0) * Math.sin(Math.min(1, prog * 1.3) * Math.PI);
      if (h > 2) {
        render3DSpikePyramid(ctx, sx, 4, 4.1, h, k === 0 ? '#fde047' : prim, Math.abs(k) >= 2 ? tert : mid, dark, noWhite);
      }
    }
    drawMagicStarGlint(ctx, 0, -2, Math.max(3.5, 6.2 * (1 - prog * 0.45)), prim, tert, noWhite);
  } else if (fx.kind === 'blink_rift') {
    // Angular diamond dimensional tear left behind by blink ambush
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.78);
    const prim = fx.tint ?? (noWhite ? '#9333ea' : '#a855f7');
    const sec = fx.accentTint ?? (noWhite ? '#f43f5e' : '#67e8f9');
    const tert = noWhite ? '#fb923c' : '#f0abfc';
    const rw = r * (0.48 + prog * 0.58);
    const rh = r * (1.0 - prog * 0.32);
    ctx.fillStyle = '#05010a';
    ctx.beginPath();
    ctx.moveTo(0, -rh);
    ctx.lineTo(rw * 0.54, 0);
    ctx.lineTo(0, rh);
    ctx.lineTo(-rw * 0.54, 0);
    ctx.closePath();
    ctx.fill();
    const rGrad = ctx.createLinearGradient(0, -rh, 0, rh);
    rGrad.addColorStop(0, sec);
    rGrad.addColorStop(0.5, prim);
    rGrad.addColorStop(1, tert);
    ctx.strokeStyle = rGrad;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    drawMagicStarGlint(ctx, 0, 0, Math.max(3.5, 5.8 * (1 - prog * 0.4)), sec, tert, noWhite);
    render3DCrystalParticle(ctx, 0, 0, 2.6 * (1 - prog * 0.36), worldTime, 2, sec, noWhite);
  } else if (fx.kind === 'fencing_needles') {
    // Clustered triple rapid needle punctures + multi-color chevrons
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#67e8f9');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const len = r * (0.8 + prog * 0.82);
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(0, i * 5.0);
      ctx.rotate(i * 0.14);
      ctx.strokeStyle = i === 0 ? sec : i < 0 ? prim : tert;
      ctx.lineWidth = 2.4 * (1 - prog * 0.32);
      ctx.beginPath();
      ctx.moveTo(-len * 0.25, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      render3DCrystalParticle(ctx, len, 0, 2.0 * (1 - prog * 0.35), worldTime, i + 2, i === 0 ? sec : i < 0 ? prim : tert, noWhite);
      if (i === 0) drawMagicStarGlint(ctx, len, 0, Math.max(3, 5.2 * (1 - prog * 0.45)), prim, sec, noWhite);
      ctx.restore();
    }
  } else if (fx.kind === 'wave_launch') {
    // Crisp 2.5D Directional Wave Cast Launch Shockwave + Focus Rune Seal + Burst Shards
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.78);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const burstR = r * (0.52 + prog * 0.85);

    // 1. Dark contrast outer crescent rim + chromatic primary forward shock-crescent
    ctx.strokeStyle = noWhite ? '#05010a' : 'rgba(6, 10, 24, 0.65)';
    ctx.lineWidth = Math.max(2.0, 6.2 * (1 - prog * 0.45));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4 + prog * 6, 0, burstR, -1.06, 1.06);
    ctx.stroke();

    const wlGrad = ctx.createLinearGradient(0, -burstR, 0, burstR);
    wlGrad.addColorStop(0, tert);
    wlGrad.addColorStop(0.5, prim);
    wlGrad.addColorStop(1, sec);
    ctx.strokeStyle = wlGrad;
    ctx.lineWidth = Math.max(1.4, 3.8 * (1 - prog * 0.45));
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(0.9, 1.8 * (1 - prog * 0.45));
    ctx.beginPath();
    ctx.arc(-1 + prog * 8, 0, burstR * 0.82, -0.85, 0.85);
    ctx.stroke();

    // 2. Expanding Launch Focus Seal (angular diamond/hex when noWhite, tilted ellipse otherwise)
    ctx.save();
    ctx.translate(prog * 3, 0);
    ctx.strokeStyle = tert;
    ctx.lineWidth = Math.max(0.8, 1.8 * (1 - prog * 0.5));
    const sealR = burstR * 0.68;
    ctx.beginPath();
    if (noWhite) {
      ctx.moveTo(0, -sealR);
      ctx.lineTo(sealR * 0.62, 0);
      ctx.lineTo(0, sealR);
      ctx.lineTo(-sealR * 0.62, 0);
      ctx.closePath();
    } else {
      ctx.ellipse(0, 0, sealR * 0.44, sealR, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Forward directional sonic chevron + apex glint + radiating crystal shards
    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(0.9, 2.0 * (1 - prog * 0.48));
    ctx.beginPath();
    ctx.moveTo(prog * 8 - 4, -burstR * 0.55);
    ctx.lineTo(prog * 14 + 5, 0);
    ctx.lineTo(prog * 8 - 4, burstR * 0.55);
    ctx.stroke();

    drawMagicStarGlint(ctx, prog * 14 + 5, 0, Math.max(3.5, 6.2 * (1 - prog * 0.45)), prim, sec, noWhite);

    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      const pCol = i % 3 === 0 ? sec : i % 3 === 1 ? prim : tert;
      render3DCrystalParticle(
        ctx,
        prog * 6 + Math.cos(a) * burstR,
        Math.sin(a) * burstR,
        2.3 * (1 - prog * 0.4),
        worldTime,
        i + prog * 3,
        pCol,
        noWhite
      );
    }
  } else if (fx.kind === 'shield_appear' || fx.kind === 'shield_break') {
    const isBreak = fx.kind === 'shield_break';
    const rad = isBreak ? r * (0.7 + prog * 0.8) : r * Math.min(1, 0.25 + prog * 0.9);
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = isBreak ? 1 - prog : 0.85;
    const shGrad = ctx.createLinearGradient(-rad, 0, rad, 0);
    shGrad.addColorStop(0, isBreak ? '#f97316' : noWhite ? '#fb923c' : '#67e8f9');
    shGrad.addColorStop(0.5, '#fde047');
    shGrad.addColorStop(1, isBreak ? '#e11d48' : noWhite ? '#c084fc' : '#e879f9');
    ctx.strokeStyle = shGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    if (noWhite) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.68;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.ellipse(0, 0, rad, rad * 0.68, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    const shards = 6;
    for (let i = 0; i < shards; i++) {
      const a = worldTime * 5 + (i * Math.PI * 2) / shards;
      const sx = Math.cos(a) * rad;
      const sy = Math.sin(a) * rad * 0.68;
      const pCol = i % 3 === 0 ? '#fde047' : i % 3 === 1 ? (noWhite ? '#fb923c' : '#a5f3fc') : noWhite ? '#c084fc' : '#e879f9';
      render3DCrystalParticle(ctx, sx, sy, 2.2, worldTime, i, pCol, noWhite);
      if (i % 2 === 0) drawMagicStarGlint(ctx, sx, sy, 3.6 * (isBreak ? 1 - prog : 0.9), pCol, '#fde047', noWhite);
    }
  } else if (fx.kind === 'shadow_step_trail') {
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.08, (1 - prog) * 0.84);
    const prim = noWhite ? '#f43f5e' : '#38bdf8';
    const sec = noWhite ? '#fb923c' : '#a5f3fc';
    ctx.fillStyle = prim;
    ctx.beginPath();
    ctx.moveTo(fx.facing * 9, 0);
    ctx.lineTo(-fx.facing * 4, -8);
    ctx.lineTo(-fx.facing * 11, 0);
    ctx.lineTo(-fx.facing * 4, 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    render3DCrystalParticle(ctx, -fx.facing * 5, 0, 2.5, worldTime, prog * 3, sec, noWhite);
  } else if (fx.kind === 'crystal_burst_charge' || fx.kind === 'crystal_burst_explode' || fx.kind === 'crystal_burst_fade') {
    const mult = fx.kind === 'crystal_burst_charge' ? 1 - prog * 0.45 : expand;
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = fx.kind === 'crystal_burst_fade' ? 1 - prog : 0.92;
    render3DFacetedProjectile(ctx, 0, 0, 5.5 * mult, worldTime * 4, worldTime, noWhite ? '#f97316' : '#38bdf8', '#fde047', 'orb', noWhite);
    for (let i = 0; i < 6; i++) {
      const a = worldTime * 4 + (i * Math.PI * 2) / 6;
      render3DCrystalParticle(ctx, Math.cos(a) * r * mult, Math.sin(a) * r * mult * 0.6, 2.8, worldTime, i, i % 2 === 0 ? '#fde047' : noWhite ? '#fb923c' : '#67e8f9', noWhite);
    }
  } else if (fx.kind === 'cataclysm_core') {
    // Hero K Flagship Core: Imploding Aether Singularity -> Blinding Supernova + Octagram Seal
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const explodeT = prog < 0.28 ? 0 : (prog - 0.28) / 0.72;
    const vanishT = prog > 0.68 ? (prog - 0.68) / 0.32 : 0;
    const coreR = prog < 0.28
      ? (1 - prog / 0.28) * 18 + 5
      : 10 + Math.sin(explodeT * Math.PI) * 32;

    ctx.globalAlpha = Math.max(0, 1 - vanishT);
    const novaR = Math.max(2, Number.isFinite(coreR * 1.45) ? coreR * 1.45 : 8);
    const novaGrad = ctx.createRadialGradient(0, 0, 1, 0, 0, novaR);
    novaGrad.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
    novaGrad.addColorStop(0.24, noWhite ? '#f97316' : '#fde047');
    novaGrad.addColorStop(0.55, noWhite ? 'rgba(225, 29, 72, 0.78)' : 'rgba(56, 189, 248, 0.78)');
    novaGrad.addColorStop(0.82, noWhite ? 'rgba(147, 51, 234, 0.45)' : 'rgba(232, 121, 249, 0.45)');
    novaGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = novaGrad;
    ctx.beginPath();
    ctx.arc(0, 0, novaR, 0, Math.PI * 2);
    ctx.fill();

    drawMagicStarGlint(ctx, 0, 0, Math.max(5, novaR * 0.46), noWhite ? '#fde047' : '#67e8f9', noWhite ? '#f43f5e' : '#e879f9', noWhite);

    // Dual counter-rotating tilted 2.5D octagram magic rings (angular octagons in Hell!)
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.rotate((ring === 0 ? 1 : -1) * (worldTime * 4.2 + prog * 3.1));
      const rr = (18 + explodeT * 28) * (ring === 0 ? 1 : 0.72);
      ctx.strokeStyle = ring === 0 ? (noWhite ? '#f43f5e' : '#67e8f9') : noWhite ? '#c084fc' : '#fbbf24';
      ctx.lineWidth = 1.9 * (1 - vanishT * 0.6);
      ctx.beginPath();
      if (noWhite) {
        for (let k = 0; k < 8; k++) {
          const a = (k * Math.PI) / 4;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr * 0.56;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(0, 0, rr, rr * 0.56, 0, 0, Math.PI * 2);
      }
      ctx.stroke();

      // 4 diamond vertices spinning on ring
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        render3DCrystalParticle(
          ctx,
          Math.cos(a) * rr,
          Math.sin(a) * rr * 0.56,
          2.6 * (1 - vanishT * 0.7),
          worldTime,
          k + ring,
          k % 2 === 0 ? '#fbbf24' : noWhite ? '#c084fc' : '#67e8f9',
          noWhite
        );
      }
      ctx.restore();
    }

    // Symmetrical 2.5D Ground Shockwave at feet (angular diamond shock in Hell)
    if (prog >= 0.22) {
      const waveProg = (prog - 0.22) / 0.78;
      const wx = 14 + waveProg * 72;
      const wy = 4 + waveProg * 16;
      ctx.strokeStyle = noWhite ? '#fb923c' : '#a5f3fc';
      ctx.lineWidth = 2.6 * (1 - waveProg);
      ctx.beginPath();
      if (noWhite) {
        ctx.moveTo(-wx, 10);
        ctx.lineTo(-wx * 0.45, 10 - wy);
        ctx.lineTo(wx * 0.45, 10 - wy);
        ctx.lineTo(wx, 10);
        ctx.lineTo(wx * 0.45, 10 + wy);
        ctx.lineTo(-wx * 0.45, 10 + wy);
        ctx.closePath();
      } else {
        ctx.ellipse(0, 10, wx, wy, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
  } else if (fx.kind === 'cataclysm_wing_beam') {
    // Hero K Bilateral Wing Beam (spawned at center with facing = -1 & facing = +1)
    // Erupts violently outward to BOTH left & right, then cleanly dissolves symmetrically from both sides!
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const maxLen = Math.max(80, fx.w);
    const maxH = Math.max(24, fx.h);

    let startX = 4;
    let endX = maxLen;
    let thickness = 1.0;
    let alpha = 1.0;

    if (prog < 0.24) {
      // Phase 1: Explosive Outward Sweep (0 -> maxLen)
      const p1 = prog / 0.24;
      const easeOut = 1 - Math.pow(1 - p1, 3);
      endX = 10 + (maxLen - 10) * easeOut;
      thickness = 0.65 + 0.45 * Math.sin(p1 * Math.PI * 0.5);
    } else if (prog < 0.56) {
      // Phase 2: Full Bilateral Peak Surge
      const p2 = (prog - 0.24) / 0.32;
      startX = 4;
      endX = maxLen;
      thickness = 1.08 + Math.sin(p2 * Math.PI * 4) * 0.08;
    } else {
      // Phase 3: Clean Bilateral Dissolve from BOTH sides
      const vp = Math.max(0, Math.min(1, (prog - 0.56) / 0.44));
      const easeIn = vp * vp;
      startX = 4 + (maxLen * 0.86) * easeIn;
      endX = maxLen * (1 - vp * 0.14);
      thickness = Math.max(0.05, 1.05 * (1 - Math.pow(vp, 0.85)));
      alpha = Math.max(0, 1 - Math.pow(vp, 1.25));
    }

    const span = Math.max(2, endX - startX);
    const halfH = (maxH * 0.5) * thickness;
    ctx.globalAlpha = alpha;

    // 1. Wide Outer 5-Stop Prismatic Lance Cone
    const outerGrad = ctx.createLinearGradient(startX, -halfH, endX, halfH);
    if (noWhite) {
      outerGrad.addColorStop(0, 'rgba(159, 18, 57, 0.28)');
      outerGrad.addColorStop(0.24, 'rgba(225, 29, 72, 0.88)');
      outerGrad.addColorStop(0.54, 'rgba(147, 51, 234, 0.92)');
      outerGrad.addColorStop(0.8, 'rgba(249, 115, 22, 0.96)');
      outerGrad.addColorStop(1, 'rgba(253, 224, 71, 0.98)');
    } else {
      outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.24)');
      outerGrad.addColorStop(0.24, 'rgba(56, 189, 248, 0.88)');
      outerGrad.addColorStop(0.54, 'rgba(232, 121, 249, 0.85)');
      outerGrad.addColorStop(0.8, 'rgba(103, 232, 249, 0.94)');
      outerGrad.addColorStop(1, 'rgba(253, 224, 71, 0.98)');
    }
    ctx.fillStyle = outerGrad;
    ctx.beginPath();
    ctx.moveTo(startX, -halfH * 0.35);
    ctx.quadraticCurveTo(startX + span * 0.45, -halfH, endX - 6, -halfH * 0.42);
    ctx.lineTo(endX + 10 * thickness, 0);
    ctx.lineTo(endX - 6, halfH * 0.42);
    ctx.quadraticCurveTo(startX + span * 0.45, halfH, startX, halfH * 0.35);
    ctx.closePath();
    ctx.fill();

    // 2. Beam Core
    const coreH = halfH * 0.36;
    ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(startX, -coreH * 0.4);
    ctx.lineTo(endX - 4, -coreH);
    ctx.lineTo(endX + 8 * thickness, 0);
    ctx.lineTo(endX - 4, coreH);
    ctx.lineTo(startX, coreH * 0.4);
    ctx.closePath();
    ctx.fill();

    // 3. Advancing Curved Razor Crescent Warhead at front tip + Warhead Star Glint
    ctx.strokeStyle = noWhite ? '#f43f5e' : '#fde047';
    ctx.lineWidth = Math.max(1.2, 4.2 * thickness);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(endX - 10, 0, Math.max(8, halfH * 1.18), -1.05, 1.05);
    ctx.stroke();

    ctx.strokeStyle = noWhite ? '#fb923c' : '#ffffff';
    ctx.lineWidth = Math.max(0.8, 1.9 * thickness);
    ctx.beginPath();
    ctx.arc(endX - 8, 0, Math.max(7, halfH * 1.06), -0.82, 0.82);
    ctx.stroke();

    drawMagicStarGlint(ctx, endX + 6 * thickness, 0, Math.max(4, halfH * 0.58), noWhite ? '#fb923c' : '#67e8f9', '#fde047', noWhite);

    // 4. Spiral Helical Energy Ribbon + Tilted 2.5D Gate Rings along beam span
    ctx.strokeStyle = noWhite ? '#fb923c' : '#fde047';
    ctx.lineWidth = Math.max(0.8, 1.5 * thickness);
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const rx = startX + span * f;
      const ry = Math.sin(f * Math.PI * 3.5 - worldTime * 28) * (halfH * 0.72);
      if (s === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    for (let ring = 0; ring < 3; ring++) {
      const rf = 0.25 + ring * 0.28;
      const rx = startX + span * rf;
      ctx.strokeStyle = ring % 2 === 0 ? (noWhite ? '#a855f7' : '#67e8f9') : '#fbbf24';
      ctx.lineWidth = Math.max(0.7, 1.3 * thickness);
      ctx.beginPath();
      if (noWhite) {
        ctx.moveTo(rx, -Math.max(2, halfH * 0.92));
        ctx.lineTo(rx + 4, 0);
        ctx.lineTo(rx, Math.max(2, halfH * 0.92));
        ctx.lineTo(rx - 4, 0);
        ctx.closePath();
      } else {
        ctx.ellipse(rx, 0, 3.2, Math.max(2, halfH * 0.92), 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // 5. Shattering 3D Crystal Embers peeling off cleanly during sustain & bilateral dissolve
    const particleCount = prog >= 0.56 ? 6 : 4;
    for (let p = 0; p < particleCount; p++) {
      const pf = (p + 0.5) / particleCount;
      const px = startX + span * pf;
      const scatterY = Math.sin(p * 2.4 + worldTime * 16) * (halfH * 0.85 + (prog >= 0.56 ? (prog - 0.56) * 28 : 0));
      render3DCrystalParticle(
        ctx,
        px,
        scatterY,
        2.6 * Math.max(0.25, alpha),
        worldTime * 1.8,
        p * 1.4,
        p % 3 === 0 ? '#fbbf24' : p % 3 === 1 ? (noWhite ? '#f43f5e' : '#67e8f9') : noWhite ? '#c084fc' : '#e879f9',
        noWhite
      );
    }
  } else if (fx.kind === 'finisher_nova_beam') {
    // Immortal / Divine Nova Beam Finisher: Expanding 5-stop chromatic lance + twin concentric shock arcs + star flares
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = prog > 0.65 ? (prog - 0.65) / 0.35 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const tert = noWhite ? '#c084fc' : '#e879f9';
    const len = Math.max(85, fx.w) * (0.45 + Math.min(1, prog * 1.45) * 0.72);
    const halfH = Math.max(18, fx.h * 0.46) * Math.sin(Math.min(1, prog * 1.1) * Math.PI);

    const beamG = ctx.createLinearGradient(-16, 0, len, 0);
    beamG.addColorStop(0, `${tert}30`);
    beamG.addColorStop(0.24, prim);
    beamG.addColorStop(0.55, tert);
    beamG.addColorStop(0.82, sec);
    beamG.addColorStop(1, noWhite ? '#fde047' : '#ffffff');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(-18, -halfH * 0.4);
    ctx.quadraticCurveTo(len * 0.45, -halfH, len + 12, 0);
    ctx.quadraticCurveTo(len * 0.45, halfH, -18, halfH * 0.4);
    ctx.closePath();
    ctx.fill();

    // Inner bright spear spine
    ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-10, -halfH * 0.18);
    ctx.lineTo(len + 16, 0);
    ctx.lineTo(-10, halfH * 0.18);
    ctx.closePath();
    ctx.fill();

    drawMagicStarGlint(ctx, len + 8, 0, Math.max(4.5, halfH * 0.55), sec, tert, noWhite);

    // Multi-layered curved crescent wavefronts
    for (let c = 0; c < 3; c++) {
      const cxOff = len * (0.42 + c * 0.25);
      const rad = Math.max(8, halfH * (1.28 - c * 0.18));
      ctx.strokeStyle = c === 0 ? sec : c === 1 ? prim : tert;
      ctx.lineWidth = Math.max(1.1, (3.8 - c * 0.8) * (1 - fadeOut));
      ctx.beginPath();
      ctx.arc(cxOff - 8, 0, rad, -1.05, 1.05);
      ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const px = len * (0.1 + (i / 8) * 0.92);
      const py = Math.sin(i * 1.7 + worldTime * 18) * halfH * 0.85;
      render3DCrystalParticle(ctx, px, py, 3.0 * (1 - fadeOut), worldTime * 1.6, i * 1.1, i % 3 === 0 ? sec : i % 3 === 1 ? prim : tert, noWhite);
    }
  } else if (fx.kind === 'finisher_meteor_barrage') {
    // Sky-Splitter Meteor Barrage: Converging blazing meteor streaks + shattering diamond ground burst
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = prog > 0.7 ? (prog - 0.7) / 0.3 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? (noWhite ? '#f97316' : '#fde047');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const span = r * (0.7 + Math.min(1, prog * 1.25) * 0.72);

    // 5 Slanted falling meteor lances
    for (let m = -2; m <= 2; m++) {
      const tx = m * (span * 0.34);
      const fallP = Math.max(0, Math.min(1, prog * 1.8 - Math.abs(m) * 0.12));
      const startY = -span * 1.45;
      const curY = startY + (span * 1.65) * fallP;
      ctx.strokeStyle = m === 0 ? sec : prim;
      ctx.lineWidth = m === 0 ? 4.4 : 2.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tx - 26 * (1 - fallP * 0.4), curY - 46 * (1 - fallP * 0.3));
      ctx.lineTo(tx, curY);
      ctx.stroke();

      if (fallP > 0.72) {
        render3DSpikePyramid(ctx, tx, 6, 4.2, span * 0.55 * (1 - fadeOut), sec, prim, '#0b0414', noWhite);
      }
    }

    // Converging ground shatter crest
    ctx.strokeStyle = prim;
    ctx.lineWidth = 2.6 * (1 - fadeOut);
    ctx.beginPath();
    ctx.moveTo(-span, 4);
    ctx.lineTo(-span * 0.45, -span * 0.2);
    ctx.lineTo(span * 0.45, -span * 0.2);
    ctx.lineTo(span, 4);
    ctx.lineTo(span * 0.45, 4 + span * 0.2);
    ctx.lineTo(-span * 0.45, 4 + span * 0.2);
    ctx.closePath();
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = worldTime * 5 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * span * 0.8, Math.sin(a) * span * 0.36, 2.7 * (1 - fadeOut), worldTime, i, i % 2 === 0 ? prim : sec, noWhite);
    }
  } else if (fx.kind === 'finisher_void_collapse') {
    // Abyssal / Dimensional Void Collapse: Imploding -> Detonating Pitch-Black Octagonal Singularity (ZERO white, ZERO circular rings, ZERO crosses!)
    ctx.globalCompositeOperation = 'source-over';
    const implode = prog < 0.36 ? 1 - (prog / 0.36) * 0.55 : 0.45 + ((prog - 0.36) / 0.64) * 1.15;
    const fadeOut = prog > 0.7 ? (prog - 0.7) / 0.3 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? '#9333ea';
    const sec = fx.accentTint ?? '#e11d48';
    const bhR = Math.max(8, r * 0.85 * implode);

    const auraG = ctx.createRadialGradient(0, 0, 2, 0, 0, bhR * 1.65);
    auraG.addColorStop(0, '#040108');
    auraG.addColorStop(0.5, 'rgba(88, 28, 135, 0.72)');
    auraG.addColorStop(0.82, 'rgba(159, 18, 57, 0.42)');
    auraG.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, 0, bhR * 1.65, 0, Math.PI * 2);
    ctx.fill();

    // Jagged 8-point obsidian abyss star core
    ctx.fillStyle = '#030107';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = worldTime * 5.2 + (i * Math.PI) / 4;
      const rad = bhR * (i % 2 === 0 ? 0.92 : 0.52);
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad * 0.72;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = prim;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Outer rotated diamond rift frame
    ctx.save();
    ctx.rotate(-worldTime * 3.8);
    ctx.strokeStyle = sec;
    ctx.lineWidth = 2.1 * (1 - fadeOut);
    ctx.beginPath();
    ctx.moveTo(0, -bhR * 1.18);
    ctx.lineTo(bhR * 1.18, 0);
    ctx.lineTo(0, bhR * 1.18);
    ctx.lineTo(-bhR * 1.18, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Sweeping open crescent reaper tears around singularity
    for (let s = 0; s < 4; s++) {
      const a0 = worldTime * 7.5 + (s * Math.PI) / 2;
      ctx.strokeStyle = s % 2 === 0 ? sec : prim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 0, bhR * 1.05, a0, a0 + 1.05);
      ctx.stroke();
      render3DCrystalParticle(ctx, Math.cos(a0 + 0.5) * bhR * 1.25, Math.sin(a0 + 0.5) * bhR * 0.9, 2.8 * (1 - fadeOut), worldTime, s, s % 2 === 0 ? sec : prim, true);
    }
  } else if (fx.kind === 'finisher_prism_cataclysm') {
    // Nested Counter-Rotating Geometric Prism Cataclysm + Radiating Diamond Blades
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = prog > 0.68 ? (prog - 0.68) / 0.32 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#67e8f9');
    const sec = fx.accentTint ?? '#fde047';
    const pR = r * (0.65 + prog * 0.78);

    for (let layer = 0; layer < 2; layer++) {
      ctx.save();
      ctx.rotate((layer === 0 ? 1 : -1) * (worldTime * 4.5 + prog * 2.2));
      const rad = pR * (layer === 0 ? 1.0 : 0.68);
      ctx.strokeStyle = layer === 0 ? prim : sec;
      ctx.lineWidth = (layer === 0 ? 3.2 : 2.2) * (1 - fadeOut * 0.7);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * rad;
        const py = Math.sin(a) * rad * 0.78;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Radiating diagonal prism slash arcs (no crosses!)
    for (const a of [-0.55, 0.55]) {
      ctx.save();
      ctx.rotate(a);
      ctx.strokeStyle = noWhite ? '#fb923c' : '#ffffff';
      ctx.lineWidth = 2.6 * (1 - fadeOut);
      ctx.beginPath();
      ctx.moveTo(-pR * 1.15, 0);
      ctx.lineTo(pR * 1.15, 0);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 8; i++) {
      const a = prog * 3.5 + (i * Math.PI) / 4;
      render3DCrystalParticle(ctx, Math.cos(a) * pR * 0.95, Math.sin(a) * pR * 0.74, 2.9 * (1 - fadeOut), worldTime, i, i % 2 === 0 ? sec : prim, noWhite);
    }
  } else if (fx.kind === 'finisher_helllord_cataclysm') {
    // Helllord / Bloodmoon / Abyssal Chain Cataclysm: Colossal Pitch-Black & Magma-Crimson Diagonal Rift + Erupting Basalt Spikes (ZERO white, ZERO circular rings, ZERO crosses!)
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = prog > 0.7 ? (prog - 0.7) / 0.3 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? '#e11d48';
    const sec = fx.accentTint ?? '#f97316';
    const span = r * (0.72 + Math.min(1, prog * 1.3) * 0.75);

    // Jagged obsidian ground rupture diamond
    ctx.fillStyle = '#05010a';
    ctx.beginPath();
    ctx.moveTo(-span * 1.1, 4);
    ctx.lineTo(-span * 0.45, -span * 0.28);
    ctx.lineTo(span * 0.45, -span * 0.28);
    ctx.lineTo(span * 1.1, 4);
    ctx.lineTo(span * 0.45, 4 + span * 0.28);
    ctx.lineTo(-span * 0.45, 4 + span * 0.28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = prim;
    ctx.lineWidth = 3.2 * (1 - fadeOut);
    ctx.stroke();

    // Twin soaring crimson/magma crescent cleaves
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.rotate(side * 0.38);
      ctx.strokeStyle = '#07010c';
      ctx.lineWidth = 8.4 * (1 - fadeOut * 0.45);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, span * 0.94, -1.05, 1.05);
      ctx.stroke();

      ctx.strokeStyle = side === 1 ? prim : '#7e22ce';
      ctx.lineWidth = 4.2 * (1 - fadeOut * 0.45);
      ctx.stroke();

      ctx.strokeStyle = sec;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.arc(2, 0, span * 0.82, -0.82, 0.82);
      ctx.stroke();
      ctx.restore();
    }

    // Erupting magma/obsidian spikes
    for (let k = -3; k <= 3; k++) {
      const sx = k * (span * 0.26);
      const h = (span * 0.92 - Math.abs(k) * 4.5) * Math.sin(Math.min(1, prog * 1.35) * Math.PI);
      if (h > 3) {
        render3DSpikePyramid(ctx, sx, 6, 4.4, h, k === 0 ? '#fde047' : sec, prim, '#07010b', true);
      }
    }

    for (let i = 0; i < 6; i++) {
      const a = -0.9 + i * 0.36 + prog * 0.5;
      render3DCrystalParticle(ctx, Math.cos(a) * span * 0.95, Math.sin(a) * span * 0.55 - prog * 8, 2.8 * (1 - fadeOut), worldTime, i, i % 2 === 0 ? sec : prim, true);
    }
  } else if (fx.kind === 'angel_holy_strike') {
    // Angel Q (Holy Strike): Multi-hue Pearl-Ice, Sky, Champagne & Warm Bronze-Amber crescent wave + secondary echo + tail-to-tip retraction
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.44) / 0.56);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    const span = r * (0.76 + Math.min(1, prog / 0.55) * 0.96);
    const arcTailTrim = Math.pow(exitT, 1.2) * 2.15;

    ctx.save();
    ctx.globalAlpha = fadeOut * 0.94;
    // Champagne, sky-silver & bronze floor rune circle with astrolabe ticks shrinking inward on exit
    const floorScale = 1 - exitT * 0.28;
    ctx.strokeStyle = 'rgba(217, 119, 6, 0.78)';
    ctx.lineWidth = 1.8 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(-span * 0.12, span * 0.48, span * 1.0 * floorScale, span * 0.25 * floorScale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(186, 230, 253, 0.72)';
    ctx.lineWidth = 1.0 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(-span * 0.12, span * 0.48, span * 0.68 * floorScale, span * 0.17 * floorScale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Multi-layered Crescent Arc + Trailing Echo Wave retracting cleanly tail-to-tip
    const startA = -1.36 + arcTailTrim;
    if (startA < 1.42) {
      ctx.globalAlpha = Math.min(1, fadeOut * 1.05);
      ctx.lineCap = 'round';
      // Trailing cool sky-silver wake echo behind main crescent
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.46)';
      ctx.lineWidth = 6.2 * fadeOut;
      ctx.beginPath();
      ctx.arc(-span * 0.24, 0, span * 0.92, Math.min(1.2, startA + 0.04), 1.22);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(180, 83, 9, 0.72)';
      ctx.lineWidth = 12.8 * fadeOut;
      ctx.beginPath();
      ctx.arc(-span * 0.15, 0, span * 1.06, startA, 1.4);
      ctx.stroke();

      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 7.8 * fadeOut;
      ctx.beginPath();
      ctx.arc(-span * 0.11, 0, span * 1.01, Math.min(1.3, startA + 0.08), 1.34);
      ctx.stroke();

      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 4.4 * fadeOut;
      ctx.beginPath();
      ctx.arc(-span * 0.07, 0, span * 0.96, Math.min(1.22, startA + 0.16), 1.26);
      ctx.stroke();

      ctx.strokeStyle = noWhite ? '#e0f2fe' : '#ffffff';
      ctx.lineWidth = 2.2 * fadeOut;
      ctx.beginPath();
      ctx.arc(-span * 0.03, 0, span * 0.93, Math.min(1.12, startA + 0.24), 1.17);
      ctx.stroke();
    }

    // Radiant ice-pearl & warm champagne star-flare + piercing glint on leading horn
    const tipX = -span * 0.03 + Math.cos(0.14 + exitT * 0.65) * span * 0.94;
    const tipY = Math.sin(0.14 + exitT * 0.65) * span * 0.94;
    const starS = (8.2 + Math.sin(Math.min(1, prog * 1.2) * Math.PI) * 4.8) * fadeOut;
    if (starS > 0.6) {
      ctx.globalAlpha = fadeOut;
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(tipX, tipY - starS);
      ctx.lineTo(tipX + starS * 0.22, tipY - starS * 0.22);
      ctx.lineTo(tipX + starS * 1.28, tipY);
      ctx.lineTo(tipX + starS * 0.22, tipY + starS * 0.22);
      ctx.lineTo(tipX, tipY + starS);
      ctx.lineTo(tipX - starS * 0.22, tipY + starS * 0.22);
      ctx.lineTo(tipX - starS * 1.28, tipY);
      ctx.lineTo(tipX - starS * 0.22, tipY - starS * 0.22);
      ctx.closePath();
      ctx.fill();
    }

    // Flying multi-tone feathers with dark slate-silver quill shafts
    const featherCols = noWhite ? ['#fde047', '#fb923c', '#fda4af', '#f43f5e'] : ['#ffffff', '#bae6fd', '#fef3c7', '#fb923c'];
    for (let i = 0; i < 10; i++) {
      const a = -1.18 + i * 0.26 + prog * 0.36;
      const fxP = -span * 0.1 + Math.cos(a) * span * (0.88 + (i % 3) * 0.11);
      const fyP = Math.sin(a) * span * 0.85 - exitT * 7;
      const fFade = Math.max(0, 1 - Math.max(0, exitT - (i / 10) * 0.25) / 0.75);
      if (fFade <= 0.04) continue;
      ctx.save();
      ctx.globalAlpha = fFade;
      ctx.translate(fxP, fyP);
      ctx.rotate(a + 0.6);
      ctx.fillStyle = featherCols[i % featherCols.length];
      ctx.beginPath();
      ctx.ellipse(0, 0, 4.1 * fFade, 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      if (i % 2 === 0) {
        render3DCrystalParticle(ctx, fxP * 0.92, fyP * 0.92, 2.2 * fFade, worldTime, i, i % 4 === 0 ? '#f59e0b' : '#bae6fd', noWhite);
      }
    }
  } else if (fx.kind === 'angel_divine_shield') {
    // Angel F (Divine Shield): Pearl-white, ice-silver, champagne & warm bronze-amber faceted prism dome (ZERO crosses)
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.32) / 0.68);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.2);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.52 + Math.min(1, prog * 1.25) * 1.08) * (1 - exitT * 0.14);

    const auraG = ctx.createRadialGradient(0, 0, rad * 0.16, 0, 0, rad * 1.12);
    auraG.addColorStop(0, 'rgba(224, 242, 254, 0.32)');
    auraG.addColorStop(0.52, 'rgba(254, 243, 199, 0.28)');
    auraG.addColorStop(0.84, 'rgba(245, 158, 11, 0.6)');
    auraG.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Hexagonal translucent prism facet lattice inside dome
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.45)';
    ctx.lineWidth = 1.0 * fadeOut;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = prog * 1.4 + (i * Math.PI) / 3;
      const px = Math.cos(a) * rad * 0.92;
      const py = Math.sin(a) * rad * 0.92;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Swept feathered sanctuary wing silhouettes framing the barrier
    for (const s of [-1, 1] as const) {
      ctx.strokeStyle = 'rgba(254, 243, 199, 0.85)';
      ctx.lineWidth = 1.6 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(s * rad * 0.28, rad * 0.16);
      ctx.quadraticCurveTo(s * rad * 0.95, -rad * 0.18, s * rad * 0.78, -rad * 0.72);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(125, 211, 252, 0.65)';
      ctx.lineWidth = 1.1 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(s * rad * 0.24, rad * 0.26);
      ctx.quadraticCurveTo(s * rad * 0.86, 0, s * rad * 0.68, -rad * 0.5);
      ctx.stroke();
    }

    // Floor bronze-champagne & sky-silver rune circles shrinking inward cleanly
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.86)';
    ctx.lineWidth = 1.7 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, rad * 0.86, rad * 1.12 * (1 - exitT * 0.35), rad * 0.27 * (1 - exitT * 0.35), 0, 0, Math.PI * 2);
    ctx.stroke();

    // Outer pearl-white & amber dual rim + swirling orbital ribbons
    ctx.strokeStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.lineWidth = 3.1 * fadeOut;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    for (let ring = 0; ring < 2; ring++) {
      ctx.strokeStyle = ring === 0 ? '#bae6fd' : '#f59e0b';
      ctx.lineWidth = 1.65 * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * 0.96, rad * 0.4, prog * (ring === 0 ? 3.0 : -2.6) + ring, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Inner Seraph Hexagram Sun-Star Mandala (ZERO crosses)
    for (let tIdx = 0; tIdx < 2; tIdx++) {
      ctx.strokeStyle = tIdx === 0 ? '#fbbf24' : '#e0f2fe';
      ctx.lineWidth = 1.5 * fadeOut;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = prog * (tIdx === 0 ? 2.5 : -2.5) + (i * Math.PI * 2) / 3 + tIdx * (Math.PI / 3);
        const px = Math.cos(a) * rad * 0.82 * (1 - exitT * 0.22);
        const py = Math.sin(a) * rad * 0.82 * (1 - exitT * 0.22);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = prog * 2.5 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad, 2.5 * fadeOut, worldTime, i, i % 3 === 0 ? '#e0f2fe' : i % 3 === 1 ? '#fef3c7' : '#fb923c', noWhite);
    }
  } else if (fx.kind === 'angel_holy_heal') {
    // Angel E (Holy Heal): Champagne-pearl-emerald light columns + ascending twin helixes narrowing side-to-center & top-down
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.45) / 0.55);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    const widthShrink = 1 - Math.pow(exitT, 1.1) * 0.86;
    const heightShrink = 1 - Math.pow(exitT, 1.25) * 0.58;
    const pillarW = r * 1.22 * widthShrink;
    const colH = r * 2.82 * heightShrink;

    ctx.globalAlpha = fadeOut;
    const pillarG = ctx.createLinearGradient(0, r * 0.52 - colH, 0, r * 0.52);
    pillarG.addColorStop(0, 'rgba(167, 243, 208, 0)');
    pillarG.addColorStop(0.25, 'rgba(52, 211, 153, 0.36)');
    pillarG.addColorStop(0.62, 'rgba(254, 243, 199, 0.66)');
    pillarG.addColorStop(0.86, 'rgba(245, 158, 11, 0.6)');
    pillarG.addColorStop(1, noWhite ? 'rgba(253, 224, 71, 0.88)' : 'rgba(255, 255, 255, 0.88)');
    ctx.fillStyle = pillarG;
    ctx.fillRect(-pillarW * 0.64, r * 0.52 - colH, pillarW * 1.28, colH);

    // Outer left & right shafts vanish smoothly earlier than center spine
    for (const [idx, sx] of ([-0.44, 0, 0.44] as const).entries()) {
      const edgeFade = sx === 0 ? fadeOut : Math.max(0, 1 - exitT / 0.72);
      if (edgeFade <= 0.02) continue;
      ctx.save();
      ctx.globalAlpha = edgeFade;
      ctx.fillStyle = sx === 0 ? (noWhite ? 'rgba(253, 224, 71, 0.6)' : 'rgba(255, 255, 255, 0.6)') : idx === 0 ? 'rgba(167, 243, 208, 0.46)' : 'rgba(251, 191, 36, 0.46)';
      ctx.fillRect(pillarW * sx - pillarW * 0.1 * edgeFade, r * 0.45 - colH * 0.94, pillarW * 0.2 * edgeFade, colH * 0.94);
      ctx.restore();
    }

    // Ascending twin intertwined Emerald & Pearl-Gold DNA helix ribbons inside column
    for (let h = 0; h < 2; h++) {
      ctx.strokeStyle = h === 0 ? 'rgba(110, 231, 183, 0.82)' : 'rgba(254, 243, 199, 0.82)';
      ctx.lineWidth = 1.45 * fadeOut;
      ctx.beginPath();
      for (let seg = 0; seg <= 12; seg++) {
        const u = seg / 12;
        const hy = r * 0.44 - u * colH * 0.9;
        const hx = Math.sin(u * Math.PI * 3.2 - prog * 6.5 + h * Math.PI) * pillarW * 0.44;
        if (seg === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
    }

    // Concentric emerald-champagne-amber floor circles contracting inward
    for (let ring = 0; ring < 2; ring++) {
      const rw = pillarW * (1.04 - ring * 0.28);
      ctx.strokeStyle = ring === 0 ? '#34d399' : '#fef3c7';
      ctx.lineWidth = (ring === 0 ? 2.3 : 1.45) * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.46, rw, rw * 0.26, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4 Floating Luminous Mint-Emerald & Pearl-Gold Star-Orbs shrinking outer-in
    const orbAnchors = [
      { ox: -r * 0.85, oy: -r * 0.85, s: 6.0, outer: true },
      { ox: -r * 0.48, oy: -r * 0.42, s: 4.7, outer: false },
      { ox: r * 0.82, oy: -r * 0.88, s: 6.0, outer: true },
      { ox: r * 0.45, oy: -r * 0.44, s: 4.7, outer: false },
    ];
    for (let idx = 0; idx < orbAnchors.length; idx++) {
      const a = orbAnchors[idx];
      const oExit = a.outer ? Math.min(1, exitT / 0.68) : Math.max(0, (exitT - 0.18) / 0.82);
      const oScale = Math.max(0, 1 - oExit);
      if (oScale <= 0.04) continue;
      const ox = a.ox * (1 - exitT * 0.28);
      const oy = a.oy - prog * 18 + Math.sin(worldTime * 8 + idx) * 2.2;
      ctx.save();
      ctx.globalAlpha = oScale;
      const g = ctx.createRadialGradient(ox, oy, 0.5, ox, oy, a.s * 1.9 * oScale);
      g.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
      g.addColorStop(0.4, '#6ee7b7');
      g.addColorStop(0.75, 'rgba(16, 185, 129, 0.6)');
      g.addColorStop(1, 'rgba(16, 185, 129, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(ox, oy, a.s * 1.9 * oScale, 0, Math.PI * 2);
      ctx.fill();

      const ss = a.s * 1.2 * oScale;
      ctx.fillStyle = idx % 2 === 0 ? '#a7f3d0' : '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(ox, oy - ss);
      ctx.lineTo(ox + ss * 0.28, oy - ss * 0.28);
      ctx.lineTo(ox + ss, oy);
      ctx.lineTo(ox + ss * 0.28, oy + ss * 0.28);
      ctx.lineTo(ox, oy + ss);
      ctx.lineTo(ox - ss * 0.28, oy + ss * 0.28);
      ctx.lineTo(ox - ss, oy);
      ctx.lineTo(ox - ss * 0.28, oy - ss * 0.28);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < 8; i++) {
      const ang = worldTime * 5.2 + i * 0.85 + prog * 4;
      const py = r * 0.35 - prog * 62 - i * 4.5;
      const px = Math.cos(ang) * pillarW * 0.58;
      ctx.fillStyle = i % 3 === 0 ? (noWhite ? '#fde047' : '#ffffff') : i % 3 === 1 ? '#34d399' : '#fbbf24';
      ctx.beginPath();
      ctx.ellipse(px, py, 2.8 * fadeOut, 1.0, ang, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (fx.kind === 'angel_grace_ult') {
    // Angel R ULT (Angel's Grace): Rich Multi-Hue Pearl-White, Cool Silver-Sky, Champagne, Warm Apricot-Amber & Bronze Cathedral Ascension (NEVER yellow-only!)
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const bloomIn = Math.min(1, prog / 0.18);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2);
    const exitT = Math.max(0, (prog - 0.48) / 0.52);
    const coreFade = Math.pow(Math.max(0, 1 - exitT), 1.1);
    const beamWidthMult = (0.72 + easeIn * 0.42) * (1 - Math.pow(exitT, 1.15) * 0.82);
    const beamHeightMult = (0.7 + easeIn * 0.34) * (1 - Math.pow(exitT, 1.3) * 0.45);
    const beamR = r * beamWidthMult;
    const beamTopY = -r * 3.45 * beamHeightMult;

    // Towering multi-ray heavenly cathedral light column (Bronze outer -> Warm Apricot -> Champagne -> Pearl-Ice White core)
    ctx.globalAlpha = coreFade;
    const colGrad = ctx.createLinearGradient(-beamR, 0, beamR, 0);
    colGrad.addColorStop(0, 'rgba(180, 83, 9, 0)');
    colGrad.addColorStop(0.15, 'rgba(245, 158, 11, 0.44)');
    colGrad.addColorStop(0.32, 'rgba(254, 243, 199, 0.68)');
    colGrad.addColorStop(0.5, noWhite ? '#fef3c7' : '#ffffff');
    colGrad.addColorStop(0.68, 'rgba(186, 230, 253, 0.68)');
    colGrad.addColorStop(0.85, 'rgba(251, 146, 60, 0.44)');
    colGrad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = colGrad;
    ctx.fillRect(-beamR, beamTopY, beamR * 2, r * 0.62 - beamTopY);

    // Outer flanking vertical shafts retract & dissolve earlier than center shaft
    const outerRayFade = Math.max(0, 1 - exitT / 0.66);
    if (outerRayFade > 0.02) {
      ctx.save();
      ctx.globalAlpha = outerRayFade * 0.68;
      for (const pxOff of [-beamR * 0.78, -beamR * 0.42, beamR * 0.42, beamR * 0.78]) {
        const isFar = Math.abs(pxOff) > beamR * 0.6;
        const rg = ctx.createLinearGradient(0, beamTopY * (isFar ? 0.82 : 0.94), 0, r * 0.42);
        rg.addColorStop(0, 'rgba(224, 242, 254, 0)');
        rg.addColorStop(0.42, isFar ? 'rgba(251, 146, 60, 0.48)' : 'rgba(186, 230, 253, 0.56)');
        rg.addColorStop(1, 'rgba(255, 251, 235, 0.85)');
        ctx.fillStyle = rg;
        ctx.fillRect(pxOff - (isFar ? 5 : 6.5) * outerRayFade, beamTopY * (isFar ? 0.82 : 0.94), (isFar ? 10 : 13) * outerRayFade, r * 0.42 - beamTopY * (isFar ? 0.82 : 0.94));
      }
      ctx.restore();
    }

    // Triple concentric multi-hued floor astrolabe circles + diamond cardinal glyphs
    const ringCols = ['#d97706', '#bae6fd', '#fef3c7'];
    for (let ring = 0; ring < 3; ring++) {
      const rExit = Math.max(0, Math.min(1, (exitT - ring * 0.1) / 0.9));
      const rAlpha = Math.pow(1 - rExit, 1.2);
      const rr = r * (0.64 + easeIn * (1.3 + ring * 0.42) * (1 - rExit * 0.25));
      ctx.save();
      ctx.globalAlpha = rAlpha;
      ctx.strokeStyle = ringCols[ring];
      ctx.lineWidth = (3.2 - ring * 0.45) * rAlpha;
      ctx.beginPath();
      ctx.ellipse(0, 8, rr, rr * 0.28, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Grand Double-Tiered Multi-Tonal Seraph Wings with crisp quill shafts: outer/lower feathers retract & shrink inward first
    for (const s of [-1, 1] as const) {
      for (let f = 0; f < 9; f++) {
        const edgeRatio = f / 8;
        const fExit = Math.max(0, Math.min(1, (exitT - (1 - edgeRatio) * 0.38) / 0.62));
        const fStay = Math.pow(1 - fExit, 1.3);
        if (fStay <= 0.03) continue;

        const len = r * (1.2 + f * 0.13 + easeIn * 0.74) * (0.28 + 0.72 * fStay);
        const angle = s * (0.08 + f * 0.19);
        ctx.save();
        ctx.globalAlpha = fStay;
        ctx.translate(s * 5, -5);
        ctx.rotate(-angle * 0.44);
        const fGrad = ctx.createLinearGradient(0, 0, s * len, -len * 0.25);
        if (f % 3 === 0) {
          fGrad.addColorStop(0, '#94a3b8');
          fGrad.addColorStop(0.32, '#ffffff');
          fGrad.addColorStop(0.75, '#e0f2fe');
          fGrad.addColorStop(1, '#fbbf24');
        } else if (f % 3 === 1) {
          fGrad.addColorStop(0, '#b45309');
          fGrad.addColorStop(0.38, '#fef3c7');
          fGrad.addColorStop(0.78, '#fb923c');
          fGrad.addColorStop(1, '#ffffff');
        } else {
          fGrad.addColorStop(0, '#cbd5e1');
          fGrad.addColorStop(0.42, '#fffbeb');
          fGrad.addColorStop(0.78, '#bae6fd');
          fGrad.addColorStop(1, '#d97706');
        }
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * len * 0.55, -len * 0.58 * fStay, s * len, -len * 0.24);
        ctx.quadraticCurveTo(s * len * 0.65, 6 * fStay, 0, 5 * fStay);
        ctx.closePath();
        ctx.fill();

        // Central rachis quill spine inside each Seraph plume
        ctx.strokeStyle = f % 2 === 0 ? 'rgba(255, 255, 255, 0.75)' : 'rgba(254, 243, 199, 0.72)';
        ctx.lineWidth = 0.85 * fStay;
        ctx.beginPath();
        ctx.moveTo(s * 2, 1);
        ctx.quadraticCurveTo(s * len * 0.5, -len * 0.22 * fStay, s * len * 0.94, -len * 0.2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Radiant multi-ray 8-point Pearl-White & Apricot Sun-Star crown flare above + rotating sky-gold halo ring
    const starY = -r * 0.98;
    const starSz = r * (0.6 + easeIn * 0.28) * coreFade;
    if (starSz > 1) {
      ctx.globalAlpha = coreFade;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.82)';
      ctx.lineWidth = 1.6 * coreFade;
      ctx.beginPath();
      ctx.ellipse(0, starY, starSz * 0.72, starSz * 0.22, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = noWhite ? '#e0f2fe' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, starY - starSz);
      ctx.lineTo(starSz * 0.18, starY - starSz * 0.18);
      ctx.lineTo(starSz, starY);
      ctx.lineTo(starSz * 0.18, starY + starSz * 0.18);
      ctx.lineTo(0, starY + starSz);
      ctx.lineTo(-starSz * 0.18, starY + starSz * 0.18);
      ctx.lineTo(-starSz, starY);
      ctx.lineTo(-starSz * 0.18, starY - starSz * 0.18);
      ctx.closePath();
      ctx.fill();
    }
  } else if (fx.kind === 'demon_slash_wave') {
    // Demon Q (Demon Slash): Obsidian -> Burgundy -> Crimson -> Scarlet -> Molten Orange wave + triple claw gouges & tail-to-tip retraction
    ctx.globalCompositeOperation = 'source-over';
    const exitT = Math.max(0, (prog - 0.44) / 0.56);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    const rad = r * (0.74 + Math.min(1, prog / 0.58) * 0.94);
    const tailTrim = Math.pow(exitT, 1.2) * 2.1;

    ctx.globalAlpha = fadeOut;
    const floorScale = 1 - exitT * 0.3;
    ctx.strokeStyle = 'rgba(225, 29, 72, 0.76)';
    ctx.lineWidth = 1.7 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(-rad * 0.1, rad * 0.48, rad * 0.94 * floorScale, rad * 0.25 * floorScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    const startA = -1.28 + tailTrim;
    if (startA < 1.34) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(9, 2, 5, 0.94)';
      ctx.lineWidth = 14.0 * fadeOut;
      ctx.beginPath();
      ctx.arc(-rad * 0.1, 0, rad, startA, 1.34);
      ctx.stroke();

      ctx.strokeStyle = '#881337';
      ctx.lineWidth = 9.4 * fadeOut;
      ctx.beginPath();
      ctx.arc(-rad * 0.07, 0, rad * 0.99, Math.min(1.26, startA + 0.05), 1.28);
      ctx.stroke();

      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 5.2 * fadeOut;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.95, Math.min(1.16, startA + 0.14), 1.18);
      ctx.stroke();

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.5 * fadeOut;
      ctx.beginPath();
      ctx.arc(3, 0, rad * 0.92, Math.min(1.02, startA + 0.24), 1.04);
      ctx.stroke();

      // Triple jagged crimson claw streaks slicing across outer arc
      for (let claw = -1; claw <= 1; claw++) {
        ctx.strokeStyle = claw === 0 ? '#fbbf24' : '#ef4444';
        ctx.lineWidth = (claw === 0 ? 1.8 : 1.25) * fadeOut;
        ctx.beginPath();
        ctx.arc(4 + claw * 3.2, claw * 2.5, rad * (0.82 + claw * 0.07), Math.min(0.9, startA + 0.28), 0.92);
        ctx.stroke();
      }
    }

    for (let i = 0; i < 8; i++) {
      const a = -1.0 + i * 0.28 + prog * 0.38;
      const eFade = Math.max(0, 1 - Math.max(0, exitT - (i / 8) * 0.22) / 0.78);
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.95, Math.sin(a) * rad * 0.76, 2.7 * eFade, worldTime, i, i % 3 === 0 ? '#fbbf24' : i % 3 === 1 ? '#fb923c' : '#be123c', true);
    }
  } else if (fx.kind === 'demon_hellfire_erupt') {
    // Demon F (Hellfire): Multi-stop Burgundy -> Scarlet -> Coral -> Molten Amber inferno + lava floor fissures + swirling ember vortex
    ctx.globalCompositeOperation = 'source-over';
    const bloomIn = Math.min(1, prog / 0.2);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2);
    const exitT = Math.max(0, (prog - 0.46) / 0.54);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.12);
    const widthShrink = 1 - Math.pow(exitT, 1.1) * 0.76;
    const heightShrink = 1 - Math.pow(exitT, 1.25) * 0.72;
    const span = r * (0.88 + easeIn * 0.58) * widthShrink;
    const colH = r * (2.3 + easeIn * 0.88) * heightShrink;

    ctx.globalAlpha = fadeOut;
    const fireG = ctx.createLinearGradient(0, 8, 0, -colH);
    fireG.addColorStop(0, 'rgba(253, 224, 71, 0.95)');
    fireG.addColorStop(0.24, 'rgba(251, 146, 60, 0.92)');
    fireG.addColorStop(0.54, 'rgba(239, 68, 68, 0.86)');
    fireG.addColorStop(0.8, 'rgba(136, 19, 55, 0.64)');
    fireG.addColorStop(1, 'rgba(10, 2, 5, 0)');
    ctx.fillStyle = fireG;
    ctx.beginPath();
    ctx.moveTo(-span * 0.94, 8);
    ctx.quadraticCurveTo(-span * 0.62, -colH * 0.55, -span * 0.22, -colH);
    ctx.lineTo(0, -colH * 1.1);
    ctx.lineTo(span * 0.24, -colH * 0.96);
    ctx.quadraticCurveTo(span * 0.62, -colH * 0.52, span * 0.94, 8);
    ctx.closePath();
    ctx.fill();

    for (let k = -2; k <= 2; k++) {
      const kEdge = Math.abs(k) / 2;
      const kExit = Math.max(0, Math.min(1, (exitT - (1 - kEdge) * 0.35) / 0.65));
      const kScale = 1 - kExit;
      if (kScale <= 0.04) continue;
      const lx = k * span * 0.26;
      const fh = colH * (0.8 - Math.abs(k) * 0.14) * kScale * (0.85 + Math.sin(worldTime * 24 + k * 2) * 0.15);
      ctx.fillStyle = k === 0 ? 'rgba(253, 224, 71, 0.82)' : Math.abs(k) === 1 ? 'rgba(251, 146, 60, 0.76)' : 'rgba(225, 29, 72, 0.7)';
      ctx.beginPath();
      ctx.moveTo(lx - span * 0.18 * kScale, 6);
      ctx.quadraticCurveTo(lx + Math.sin(worldTime * 18 + k) * 6, -fh * 0.55, lx, -fh);
      ctx.quadraticCurveTo(lx + span * 0.14 * kScale, -fh * 0.45, lx + span * 0.18 * kScale, 6);
      ctx.closePath();
      ctx.fill();
    }

    // Swirling magma ember vortex wrapping up the flame pillar
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
    ctx.lineWidth = 1.6 * fadeOut;
    ctx.beginPath();
    for (let seg = 0; seg <= 10; seg++) {
      const u = seg / 10;
      const vx = Math.sin(u * Math.PI * 2.8 - prog * 7.5) * span * 0.56 * (1 - u * 0.35);
      const vy = 4 - u * colH * 0.86;
      if (seg === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(12, 2, 6, 0.88)';
    ctx.beginPath();
    ctx.ellipse(0, 8, span * 1.16, span * 0.35, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.6 * fadeOut;
    ctx.stroke();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.45 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, 8, span * 0.78, span * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Glowing floor lava fissure cracks
    for (let cr = 0; cr < 4; cr++) {
      const ca = (cr * Math.PI) / 2 + 0.35;
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.15 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ca) * span * 0.22, 8 + Math.sin(ca) * span * 0.08);
      ctx.lineTo(Math.cos(ca + 0.16) * span * 0.65, 8 + Math.sin(ca + 0.16) * span * 0.19);
      ctx.lineTo(Math.cos(ca - 0.08) * span * 1.08, 8 + Math.sin(ca - 0.08) * span * 0.31);
      ctx.stroke();
    }

    // Jagged obsidian-magma perimeter spikes shrinking outer-to-inner cleanly
    for (let k = -3; k <= 3; k++) {
      const kEdge = Math.abs(k) / 3;
      const kExit = Math.max(0, Math.min(1, (exitT - (1 - kEdge) * 0.38) / 0.62));
      const kStay = Math.pow(1 - kExit, 1.25);
      const sx = k * (span * 0.26);
      const sh = (r * 0.96 - Math.abs(k) * 4.0) * easeIn * kStay;
      if (sh > 3) {
        render3DSpikePyramid(ctx, sx, 10, 4.9 * kStay, sh, k === 0 ? '#fde047' : '#fb923c', '#be123c', '#140307', true);
      }
    }
    for (let i = 0; i < 8; i++) {
      const px = (i - 3.5) * span * 0.26;
      const py = -prog * (54 + (i % 3) * 18);
      render3DCrystalParticle(ctx, px, py, 2.4 * fadeOut, worldTime, i * 1.3, i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#fb923c' : '#e11d48', true);
    }
  } else if (fx.kind === 'demon_shadow_dash_fx') {
    // Demon E (Shadow Dash / Hellfire Blitz): 4x2 animated flame sprite sheet (/assets/aistudio/image_c6b45d38.png) + crimson wake
    ctx.globalCompositeOperation = 'source-over';
    const exitT = Math.max(0, (prog - 0.38) / 0.62);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    ctx.globalAlpha = fadeOut;
    const len = r * 1.56;
    const tailX = -len * 1.12 * (1 - Math.pow(exitT, 1.25) * 0.88);

    ctx.fillStyle = 'rgba(12, 2, 6, 0.84)';
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(tailX, -r * 0.44 * fadeOut);
    ctx.lineTo(tailX * 0.65, 0);
    ctx.lineTo(tailX, r * 0.44 * fadeOut);
    ctx.closePath();
    ctx.fill();

    for (let s = -2; s <= 2; s++) {
      const edgeFade = Math.max(0, 1 - Math.max(0, exitT - (1 - Math.abs(s) / 2) * 0.28) / 0.72);
      if (edgeFade <= 0.02) continue;
      const yOff = s * 4.0 * edgeFade;
      ctx.strokeStyle = s === 0 ? '#fbbf24' : Math.abs(s) === 1 ? '#fb923c' : '#be123c';
      ctx.lineWidth = (s === 0 ? 4.0 : 2.0) * edgeFade;
      ctx.beginPath();
      ctx.moveTo(tailX * (1 - Math.abs(s) * 0.14), yOff + s * 1.8);
      ctx.lineTo(len * (0.95 - Math.abs(s) * 0.12), yOff * 0.35);
      ctx.stroke();
    }

    // Layered animated 4x2 sprite-sheet flame sequence (directional fireball darts -> blazing splash -> ember smoke)
    const flameSheet = getDemonFlameSheetCanvas();
    if (flameSheet && flameSheet.width > 0 && flameSheet.height > 0) {
      const cols = 4;
      const rows = 2;
      const cellW = flameSheet.width / cols;
      const cellH = flameSheet.height / rows;
      // Sequence progresses smoothly across sprite-sheet flame forms
      const seq = [1, 2, 3, 4, 5, 6, 7];
      const seqIdx = Math.min(seq.length - 1, Math.floor(prog * seq.length));
      const frameIdx = seq[seqIdx];
      const col = frameIdx % cols;
      const row = Math.floor(frameIdx / cols);
      const sx = col * cellW;
      const sy = row * cellH;
      const drawW = r * (prog < 0.65 ? 2.55 : 2.15);
      const drawH = r * (prog < 0.65 ? 1.55 : 1.75);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(1, fadeOut * 1.15);
      // Primary blazing flame surge aligned to dash direction
      ctx.drawImage(
        flameSheet,
        sx,
        sy,
        cellW,
        cellH,
        -drawW * 0.42,
        -drawH * 0.56,
        drawW,
        drawH
      );
      // Secondary trailing ember tongue frame
      const trailIdx = seq[Math.max(0, seqIdx - 1)];
      const tCol = trailIdx % cols;
      const tRow = Math.floor(trailIdx / cols);
      ctx.globalAlpha = fadeOut * 0.72;
      ctx.drawImage(
        flameSheet,
        tCol * cellW,
        tRow * cellH,
        cellW,
        cellH,
        -drawW * 0.85,
        -drawH * 0.44,
        drawW * 0.78,
        drawH * 0.78
      );
      ctx.restore();
    } else {
      for (let f = 0; f < 6; f++) {
        const fxX = tailX * 0.78 + f * len * 0.34;
        ctx.fillStyle = f % 3 === 0 ? '#fb923c' : f % 3 === 1 ? '#ef4444' : '#881337';
        ctx.beginPath();
        ctx.moveTo(fxX + 10, (f % 2 === 0 ? -1 : 1) * 3);
        ctx.lineTo(fxX - 8, (f % 2 === 0 ? -1 : 1) * 8.5 * fadeOut);
        ctx.lineTo(fxX - 2, (f % 2 === 0 ? -1 : 1) * 2);
        ctx.closePath();
        ctx.fill();
      }
    }
  } else if (fx.kind === 'demon_form_ult') {
    // Demon R ULT (Demonic Form): Multi-hue Wine/Crimson/Scarlet/Orange scalloped demon wings + glowing magma veins + outer-to-inner spikes
    ctx.globalCompositeOperation = 'source-over';
    const bloomIn = Math.min(1, prog / 0.2);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2);
    const exitT = Math.max(0, (prog - 0.48) / 0.52);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    const rad = r * (0.76 + easeIn * 1.34) * (1 - Math.pow(exitT, 1.3) * 0.32);

    ctx.globalAlpha = fadeOut;
    const auraG = ctx.createRadialGradient(0, -r * 0.45, 6, 0, -r * 0.45, rad * 1.08);
    auraG.addColorStop(0, 'rgba(251, 146, 60, 0.76)');
    auraG.addColorStop(0.36, 'rgba(225, 29, 72, 0.68)');
    auraG.addColorStop(0.7, 'rgba(136, 19, 55, 0.44)');
    auraG.addColorStop(1, 'rgba(10, 2, 5, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, -r * 0.45, rad * 1.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2.7 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, 8, rad * 1.04 * (1 - exitT * 0.28), rad * 0.31 * (1 - exitT * 0.28), 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 1.5 * fadeOut;
    ctx.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI * 0.5 + ((i * 2) % 5) * ((Math.PI * 2) / 5) + prog * 0.45;
      const px = Math.cos(a) * rad * 0.92 * (1 - exitT * 0.28);
      const py = 8 + Math.sin(a) * rad * 0.27 * (1 - exitT * 0.28);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();

    // Huge scalloped crimson-burgundy-orange bat wings with glowing magma ribs retracting inward cleanly on exit
    const wingClose = 1 - Math.pow(exitT, 1.15) * 0.72;
    for (const s of [-1, 1] as const) {
      const wGrad = ctx.createLinearGradient(0, -r * 1.4, s * rad * 1.2 * wingClose, 10);
      wGrad.addColorStop(0, '#090205');
      wGrad.addColorStop(0.42, '#6b0f26');
      wGrad.addColorStop(0.78, '#dc2626');
      wGrad.addColorStop(1, '#fb923c');
      ctx.fillStyle = wGrad;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.0 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(s * 5, -8);
      ctx.lineTo(s * rad * 1.2 * wingClose, -r * 1.45 * fadeOut);
      ctx.quadraticCurveTo(s * rad * 0.94 * wingClose, -r * 0.7, s * rad * 0.9 * wingClose, -r * 0.34);
      ctx.quadraticCurveTo(s * rad * 0.92 * wingClose, -r * 0.05, s * rad * 1.02 * wingClose, r * 0.14);
      ctx.lineTo(s * 12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing branching magma membrane veins across each Demon wing
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.25 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(s * 8, -10);
      ctx.quadraticCurveTo(s * rad * 0.6 * wingClose, -r * 0.85 * fadeOut, s * rad * 0.94 * wingClose, -r * 0.56 * fadeOut);
      ctx.moveTo(s * 10, -4);
      ctx.quadraticCurveTo(s * rad * 0.54 * wingClose, -r * 0.3 * fadeOut, s * rad * 0.88 * wingClose, -r * 0.08 * fadeOut);
      ctx.stroke();
    }

    // Rising ember vortex ribbon spiraling around Demon Lord
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
    ctx.lineWidth = 1.35 * fadeOut;
    ctx.beginPath();
    for (let seg = 0; seg <= 10; seg++) {
      const u = seg / 10;
      const rx = Math.sin(u * Math.PI * 3.0 - prog * 6.5) * rad * 0.42;
      const ry = 8 - u * rad * 1.1;
      if (seg === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.stroke();

    // Flame spikes shrink outer-to-inner cleanly!
    for (let k = -4; k <= 4; k++) {
      const kEdge = Math.abs(k) / 4;
      const kExit = Math.max(0, Math.min(1, (exitT - (1 - kEdge) * 0.4) / 0.6));
      const kStay = Math.pow(1 - kExit, 1.3);
      const sh = (rad * 0.92 - Math.abs(k) * 5.0) * easeIn * kStay;
      if (sh > 4) {
        render3DSpikePyramid(
          ctx,
          k * 12 * (1 - exitT * 0.25),
          10,
          5.2 * kStay,
          sh,
          k === 0 ? '#fde047' : Math.abs(k) <= 2 ? '#fb923c' : '#ef4444',
          '#881337',
          '#0c0205',
          true
        );
      }
    }
  } else if (fx.kind === 'hybrid_dual_strike') {
    // Hybrid Q (Dual Strike): Multi-shade Cobalt/Cyan/Frost & Plum/Amethyst/Orchid twin cyclone arcs + collision flare & tail-to-tip retraction
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.44) / 0.56);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    ctx.globalAlpha = fadeOut;
    const span = r * (0.76 + Math.min(1, prog / 0.58) * 0.92);
    const floorScale = 1 - exitT * 0.28;

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.9 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, span * 0.45, span * 1.0 * floorScale, span * 0.24 * floorScale, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.ellipse(0, span * 0.45, span * 1.0 * floorScale, span * 0.24 * floorScale, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();

    const trim = Math.pow(exitT, 1.2) * 2.2;
    ctx.save();
    ctx.rotate(-0.18 + prog * 0.55);
    const bStart = Math.PI * 0.65 + trim;
    if (bStart < Math.PI * 1.92) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(37, 99, 235, 0.7)';
      ctx.lineWidth = 11.4 * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 0, span * 1.1, span * 0.64, 0, bStart, Math.PI * 1.92);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 5.6 * fadeOut;
      ctx.stroke();
      ctx.strokeStyle = '#f0f9ff';
      ctx.lineWidth = 2.1 * fadeOut;
      ctx.stroke();
    }
    ctx.restore();

    ctx.save();
    ctx.rotate(0.18 + prog * 0.55);
    const pStart = -Math.PI * 0.35 + trim;
    if (pStart < Math.PI * 0.88) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(126, 34, 206, 0.7)';
      ctx.lineWidth = 11.4 * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 0, span * 1.1, span * 0.64, 0, pStart, Math.PI * 0.88);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 5.6 * fadeOut;
      ctx.stroke();
      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 2.1 * fadeOut;
      ctx.stroke();
    }
    ctx.restore();

    // Central luminous fusion collision star-flare at crossover apex
    const fStar = (7.2 + Math.sin(prog * Math.PI) * 4.5) * fadeOut;
    if (fStar > 0.6) {
      drawMagicStarGlint(ctx, span * 0.2, 0, fStar, '#38bdf8', '#e879f9', noWhite);
    }

    for (let i = 0; i < 8; i++) {
      const a = prog * 3.8 + (i * Math.PI) / 4;
      render3DCrystalParticle(ctx, Math.cos(a) * span, Math.sin(a) * span * 0.6, 2.5 * fadeOut, worldTime, i, i % 3 === 0 ? '#67e8f9' : i % 3 === 1 ? '#2563eb' : '#e879f9', noWhite);
    }
  } else if (fx.kind === 'hybrid_fusion_shield') {
    // Hybrid F (Fusion Shield): Multi-shade Cobalt-Cyan-Frost & Plum-Amethyst-Orchid faceted lightning barrier
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.32) / 0.68);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.2);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.54 + Math.min(1, prog * 1.25) * 1.06) * (1 - exitT * 0.14);

    const auraG = ctx.createRadialGradient(0, 0, rad * 0.15, 0, 0, rad * 1.1);
    auraG.addColorStop(0, 'rgba(240, 249, 255, 0.28)');
    auraG.addColorStop(0.45, 'rgba(56, 189, 248, 0.3)');
    auraG.addColorStop(0.78, 'rgba(147, 51, 234, 0.58)');
    auraG.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Inner hexagonal plasma lattice
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.48)';
    ctx.lineWidth = 1.0 * fadeOut;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -prog * 1.5 + (i * Math.PI) / 3;
      const hx = Math.cos(a) * rad * 0.9;
      const hy = Math.sin(a) * rad * 0.9;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.lineWidth = 3.2 * fadeOut;
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(0, 0, rad, prog * 3.8, prog * 3.8 + Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(0, 0, rad, prog * 3.8 + Math.PI, prog * 3.8 + Math.PI * 2);
    ctx.stroke();

    for (let b = 0; b < 4; b++) {
      const ba = prog * 5 + (b * Math.PI) / 2;
      ctx.strokeStyle = b % 2 === 0 ? '#67e8f9' : '#f0abfc';
      ctx.lineWidth = 1.7 * fadeOut;
      ctx.beginPath();
      for (let seg = 0; seg <= 4; seg++) {
        const u = seg / 4 - 0.5;
        const px = Math.cos(ba + u * 1.4) * rad * (0.84 + Math.sin(worldTime * 32 + seg + b) * 0.16);
        const py = Math.sin(ba + u * 1.4) * rad * (0.84 + Math.cos(worldTime * 28 + seg * 2) * 0.16);
        if (seg === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.55 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, rad * 0.85, rad * 1.08 * (1 - exitT * 0.32), rad * 0.26 * (1 - exitT * 0.32), 0, 0, Math.PI * 2);
    ctx.stroke();

    for (const s of [-1, 1] as const) {
      const oa = prog * 4.8 + (s === 1 ? 0 : Math.PI);
      render3DCrystalParticle(ctx, Math.cos(oa) * rad, Math.sin(oa) * rad, 3.0 * fadeOut, worldTime, s, s === 1 ? '#67e8f9' : '#e879f9', noWhite);
    }
  } else if (fx.kind === 'hybrid_balance_aura') {
    // Hybrid E (Balance Aura): 5 Star-Orbs retracting from outermost left/right orbs inward + intertwined Cyan & Orchid helixes
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const exitT = Math.max(0, (prog - 0.44) / 0.56);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    const widthShrink = 1 - Math.pow(exitT, 1.1) * 0.85;
    const heightShrink = 1 - Math.pow(exitT, 1.25) * 0.55;
    const rad = r * (0.78 + Math.min(1, prog / 0.55) * 0.74) * (1 - exitT * 0.22);

    ctx.globalAlpha = fadeOut;
    const colHalfW = rad * 0.25 * widthShrink;
    const colTop = -rad * 2.15 * heightShrink;
    const colG = ctx.createLinearGradient(0, colTop, 0, rad * 0.5);
    colG.addColorStop(0, 'rgba(37, 99, 235, 0)');
    colG.addColorStop(0.32, 'rgba(56, 189, 248, 0.46)');
    colG.addColorStop(0.68, 'rgba(168, 85, 247, 0.6)');
    colG.addColorStop(0.92, 'rgba(240, 249, 255, 0.8)');
    colG.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = colG;
    ctx.fillRect(-colHalfW, colTop, colHalfW * 2, rad * 0.5 - colTop);

    // Twin intertwined Cyan & Orchid ascending DNA helixes
    for (let h = 0; h < 2; h++) {
      ctx.strokeStyle = h === 0 ? 'rgba(56, 189, 248, 0.85)' : 'rgba(232, 121, 249, 0.85)';
      ctx.lineWidth = 1.4 * fadeOut;
      ctx.beginPath();
      for (let seg = 0; seg <= 12; seg++) {
        const u = seg / 12;
        const hy = rad * 0.36 - u * (rad * 0.36 - colTop * 0.92);
        const hx = Math.sin(u * Math.PI * 3.0 - prog * 6.5 + h * Math.PI) * rad * 0.36 * widthShrink;
        if (seg === 0) ctx.moveTo(hx, hy);
        else ctx.lineTo(hx, hy);
      }
      ctx.stroke();
    }

    // Energy bow connects remaining orbs and narrows inward cleanly
    const bowTrim = Math.min(0.42, exitT * 0.46);
    const bowGrad = ctx.createLinearGradient(-rad, 0, rad, 0);
    bowGrad.addColorStop(0, '#38bdf8');
    bowGrad.addColorStop(0.5, '#f0f9ff');
    bowGrad.addColorStop(1, '#e879f9');
    ctx.strokeStyle = bowGrad;
    ctx.lineWidth = 2.1 * fadeOut;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.08, Math.PI * (1.06 + bowTrim), Math.PI * (1.94 - bowTrim));
    ctx.stroke();

    // 5 Star-Orbs: outer orbs (idx 0 & 4) shrink & vanish first, then 1 & 3, then center orb 2!
    const orbCols = ['#2563eb', '#67e8f9', '#f0f9ff', '#c084fc', '#e879f9'];
    for (let orbIdx = 0; orbIdx < 5; orbIdx++) {
      const edgeDist = Math.abs(orbIdx - 2) / 2;
      const oExit = Math.max(0, Math.min(1, (exitT - (1 - edgeDist) * 0.36) / 0.64));
      const oScale = Math.pow(1 - oExit, 1.25);
      if (oScale <= 0.04) continue;
      const a = Math.PI * (1.1 + (orbIdx / 4) * 0.8);
      const ox = Math.cos(a) * rad * 1.08;
      const oy = Math.sin(a) * rad * 1.08;
      const oCol = orbCols[orbIdx];

      ctx.save();
      ctx.globalAlpha = oScale;
      const oGlow = ctx.createRadialGradient(ox, oy, 1, ox, oy, 9.8 * oScale);
      oGlow.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
      oGlow.addColorStop(0.45, oCol);
      oGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = oGlow;
      ctx.beginPath();
      ctx.arc(ox, oy, 9.8 * oScale, 0, Math.PI * 2);
      ctx.fill();

      const ss = 7.0 * oScale;
      ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(ox, oy - ss);
      ctx.lineTo(ox + ss * 0.2, oy - ss * 0.2);
      ctx.lineTo(ox + ss, oy);
      ctx.lineTo(ox + ss * 0.2, oy + ss * 0.2);
      ctx.lineTo(ox, oy + ss);
      ctx.lineTo(ox - ss * 0.2, oy + ss * 0.2);
      ctx.lineTo(ox - ss, oy);
      ctx.lineTo(ox - ss * 0.2, oy - ss * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.4 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, 8, rad * 1.06, rad * 0.28, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.ellipse(0, 8, rad * 1.06, rad * 0.28, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.74)';
    ctx.lineWidth = 1.25 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(0, 8, rad * 0.74, rad * 0.19, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'hybrid_fusion_blast_ult') {
    // Hybrid R ULT (Fusion Blast): Fixed staggered left/right crystal collapse + Blue-Cyan-Cobalt & Orchid-Violet-Plum spectrum + plasma lightning arcs!
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const bloomIn = Math.min(1, prog / 0.16);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2.2);
    const exitT = Math.max(0, (prog - 0.45) / 0.55);
    const coreFade = Math.pow(Math.max(0, 1 - exitT), 1.12);
    const baseBurstR = Math.max(54, fx.w * 0.56);
    const peakBurstR = baseBurstR * (0.45 + easeIn * 0.65);

    // Luminous Frost-White -> Ice-Cyan -> Cobalt -> Amethyst-Orchid detonation core
    const coreR = peakBurstR * 0.96 * (1 - Math.pow(exitT, 1.35) * 0.55);
    ctx.globalAlpha = coreFade;
    const coreG = ctx.createRadialGradient(0, -10, 4, 0, -10, coreR);
    coreG.addColorStop(0, noWhite ? 'rgba(253, 224, 71, 0.95)' : 'rgba(255, 255, 255, 0.95)');
    coreG.addColorStop(0.28, 'rgba(103, 232, 249, 0.75)');
    coreG.addColorStop(0.54, 'rgba(37, 99, 235, 0.54)');
    coreG.addColorStop(0.76, 'rgba(168, 85, 247, 0.46)');
    coreG.addColorStop(1, 'rgba(76, 29, 149, 0)');
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, -10, coreR, 0, Math.PI * 2);
    ctx.fill();

    // 15 Staggered Crystal Spikes: outer left & right flanks shrink & fade downward smoothly FIRST, converging inward toward center spire!
    const spikeCount = 15;
    for (let i = 0; i < spikeCount; i++) {
      const tSpike = i / (spikeCount - 1);
      const edgeDist = Math.abs(tSpike - 0.5) * 2;
      const spikeStartExit = (1 - edgeDist) * 0.44;
      const spikeExit = Math.max(0, Math.min(1, (exitT - spikeStartExit) / 0.56));
      const spikeStay = Math.pow(1 - spikeExit, 1.35);
      if (spikeStay <= 0.02) continue;

      const ang = -Math.PI * 0.96 + tSpike * Math.PI * 0.92;
      const fullLen = peakBurstR * (0.68 + ((i * 37) % 5) * 0.11);
      const len = fullLen * (0.14 + 0.86 * spikeStay);
      const baseW = (7.4 + (i % 3) * 2.2) * (0.35 + 0.65 * spikeStay);
      const tipX = Math.cos(ang) * len;
      const tipY = 6 + Math.sin(ang) * len * 0.92;
      const nx = -Math.sin(ang) * baseW;
      const ny = Math.cos(ang) * baseW;

      ctx.save();
      ctx.globalAlpha = spikeStay;
      const spG = ctx.createLinearGradient(0, 6, tipX, tipY);
      if (tSpike < 0.42) {
        spG.addColorStop(0, '#f0f9ff');
        spG.addColorStop(0.36, '#38bdf8');
        spG.addColorStop(0.75, '#2563eb');
        spG.addColorStop(1, '#7dd3fc');
      } else if (tSpike > 0.58) {
        spG.addColorStop(0, '#f5d0fe');
        spG.addColorStop(0.36, '#e879f9');
        spG.addColorStop(0.75, '#7e22ce');
        spG.addColorStop(1, '#c084fc');
      } else {
        spG.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
        spG.addColorStop(0.4, '#818cf8');
        spG.addColorStop(0.78, i % 2 === 0 ? '#38bdf8' : '#c084fc');
        spG.addColorStop(1, '#e0f2fe');
      }
      ctx.fillStyle = spG;
      ctx.beginPath();
      ctx.moveTo(nx, 6 + ny);
      ctx.lineTo(tipX, tipY);
      ctx.lineTo(-nx, 6 - ny);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = tSpike < 0.5 ? '#e0f2fe' : '#f5d0fe';
      ctx.lineWidth = 0.95 * spikeStay;
      ctx.beginPath();
      ctx.moveTo(0, 6);
      ctx.lineTo(tipX * 0.92, 6 + (tipY - 6) * 0.92);
      ctx.stroke();
      ctx.restore();
    }

    // Crackling dual-polarity plasma lightning arcs leaping across center burst
    for (let arc = 0; arc < 3; arc++) {
      const a0 = -Math.PI * (0.2 + arc * 0.3);
      ctx.strokeStyle = arc % 2 === 0 ? '#67e8f9' : '#f0abfc';
      ctx.lineWidth = 1.45 * coreFade;
      ctx.beginPath();
      for (let seg = 0; seg <= 4; seg++) {
        const u = seg / 4;
        const rr = peakBurstR * 0.72 * (1 - exitT * 0.35);
        const px = Math.cos(a0 + u * 0.7) * rr * (0.85 + Math.sin(worldTime * 34 + seg + arc) * 0.14);
        const py = 4 + Math.sin(a0 + u * 0.7) * rr * (0.85 + Math.cos(worldTime * 29 + seg * 2) * 0.14);
        if (seg === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Expanding ground shockwave ellipses thinning smoothly without snapping back
    ctx.globalAlpha = coreFade;
    const waveW = peakBurstR * (0.94 + exitT * 0.24);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.9 * coreFade;
    ctx.beginPath();
    ctx.ellipse(0, 10, waveW, waveW * 0.23, 0, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();
    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.ellipse(0, 10, waveW, waveW * 0.23, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.strokeStyle = '#c4b5fd';
    ctx.lineWidth = 1.45 * coreFade;
    ctx.beginPath();
    ctx.ellipse(0, 10, waveW * 0.68, waveW * 0.16, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (fx.kind === 'shadow_strike_slash') {
    // Shadow Q (Shadow Strike): Midnight-indigo, deep-plum, amethyst & neon-orchid smoky double crescent + phantom kunai sparks
    ctx.globalCompositeOperation = 'source-over';
    const exitT = Math.max(0, (prog - 0.44) / 0.56);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.76 + Math.min(1, prog / 0.58) * 0.9);
    const tailTrim = Math.pow(exitT, 1.2) * 2.15;

    const floorScale = 1 - exitT * 0.28;
    ctx.strokeStyle = 'rgba(147, 51, 234, 0.76)';
    ctx.lineWidth = 1.65 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(-rad * 0.1, rad * 0.48, rad * 0.92 * floorScale, rad * 0.23 * floorScale, 0, 0, Math.PI * 2);
    ctx.stroke();

    const startA = -1.26 + tailTrim;
    if (startA < 1.32) {
      ctx.lineCap = 'round';
      ctx.strokeStyle = '#6d28d9';
      ctx.lineWidth = 11.8 * fadeOut;
      ctx.beginPath();
      ctx.arc(-rad * 0.08, 0, rad, startA, 1.32);
      ctx.stroke();

      ctx.strokeStyle = '#03010a';
      ctx.lineWidth = 8.0 * fadeOut;
      ctx.beginPath();
      ctx.arc(-rad * 0.05, 0, rad * 0.96, Math.min(1.2, startA + 0.06), 1.22);
      ctx.stroke();

      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 3.4 * fadeOut;
      ctx.beginPath();
      ctx.arc(0, 0, rad * 0.92, Math.min(1.08, startA + 0.16), 1.1);
      ctx.stroke();

      // Secondary inner reaper echo arc + neon orchid edge
      ctx.strokeStyle = 'rgba(168, 85, 247, 0.65)';
      ctx.lineWidth = 2.2 * fadeOut;
      ctx.beginPath();
      ctx.arc(5, 0, rad * 0.78, Math.min(0.95, startA + 0.22), 0.98);
      ctx.stroke();

      ctx.strokeStyle = '#f5d0fe';
      ctx.lineWidth = 1.65 * fadeOut;
      ctx.beginPath();
      ctx.arc(2, 0, rad * 0.89, Math.min(0.96, startA + 0.24), 0.98);
      ctx.stroke();
    }

    // Two phantom shadow kunai darts streaking along blade perimeter
    for (const kSide of [-1, 1] as const) {
      const ka = kSide * 0.48 + prog * 0.42;
      const kx = Math.cos(ka) * rad * 0.96;
      const ky = Math.sin(ka) * rad * 0.84;
      ctx.save();
      ctx.translate(kx, ky);
      ctx.rotate(ka + 0.45);
      ctx.fillStyle = '#070212';
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.1 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(6 * fadeOut, 0);
      ctx.lineTo(-4 * fadeOut, -2.1 * fadeOut);
      ctx.lineTo(-2 * fadeOut, 0);
      ctx.lineTo(-4 * fadeOut, 2.1 * fadeOut);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 8; i++) {
      const a = -1.0 + i * 0.28 + prog * 0.35;
      const eFade = Math.max(0, 1 - Math.max(0, exitT - (i / 8) * 0.24) / 0.76);
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.96, Math.sin(a) * rad * 0.78, 2.5 * eFade, worldTime, i, i % 3 === 0 ? '#6d28d9' : i % 3 === 1 ? '#c084fc' : '#f5d0fe', true);
    }
  } else if (fx.kind === 'shadow_void_touch') {
    // Shadow F (Void Touch): Multi-hue Midnight-Indigo -> Royal Amethyst -> Orchid eclipse sphere + spinning accretion ring + tendrils
    ctx.globalCompositeOperation = 'source-over';
    const bloomIn = Math.min(1, prog / 0.2);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2);
    const exitT = Math.max(0, (prog - 0.48) / 0.52);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.74 + easeIn * 0.36) * (1 - exitT * 0.28);

    ctx.strokeStyle = 'rgba(147, 51, 234, 0.8)';
    ctx.lineWidth = 1.7 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(-rad * 0.25, rad * 0.56, rad * 1.06, rad * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();

    const orbX = rad * 0.48;
    const orbY = -rad * 0.24;
    ctx.strokeStyle = '#070212';
    ctx.lineWidth = 5.6 * fadeOut;
    ctx.beginPath();
    ctx.moveTo(-rad * 0.72, rad * 0.14);
    ctx.lineTo(orbX, orbY);
    ctx.stroke();
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 2.2 * fadeOut;
    ctx.stroke();

    const orbR = rad * 0.48;
    const vGlow = ctx.createRadialGradient(orbX, orbY, orbR * 0.35, orbX, orbY, orbR * 1.9);
    vGlow.addColorStop(0, '#020007');
    vGlow.addColorStop(0.45, 'rgba(76, 29, 149, 0.9)');
    vGlow.addColorStop(0.72, 'rgba(168, 85, 247, 0.66)');
    vGlow.addColorStop(0.9, 'rgba(240, 171, 252, 0.42)');
    vGlow.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = vGlow;
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR * 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Tilted glowing purple-magenta accretion ring spinning around black-hole sphere
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.5 * fadeOut;
    ctx.beginPath();
    ctx.ellipse(orbX, orbY, orbR * 1.48, orbR * 0.44, -0.35 + prog * 1.4, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#030108';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2.3 * fadeOut;
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = prog * 2.4 + (i * Math.PI) / 3;
      const tendrilLen = 1.0 + 1.12 * (1 - exitT * 0.85);
      const tx = orbX + Math.cos(a) * orbR * tendrilLen;
      const ty = orbY + Math.sin(a) * orbR * tendrilLen;
      ctx.strokeStyle = i % 3 === 0 ? '#e879f9' : i % 3 === 1 ? '#7c3aed' : '#06020e';
      ctx.lineWidth = 2.0 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(orbX + Math.cos(a) * orbR, orbY + Math.sin(a) * orbR);
      ctx.quadraticCurveTo(orbX + Math.cos(a + 0.4) * orbR * (1 + 0.55 * (1 - exitT)), orbY + Math.sin(a + 0.4) * orbR * (1 + 0.55 * (1 - exitT)), tx, ty);
      ctx.stroke();
    }
  } else if (fx.kind === 'shadow_step_warp') {
    // Shadow E (Shadow Step): Multi-shade Indigo-Violet-Magenta spatial rift + shattered dimensional cracks
    ctx.globalCompositeOperation = 'source-over';
    const exitT = Math.max(0, (prog - 0.32) / 0.68);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.15);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.5 + Math.min(1, prog * 1.35) * 1.12) * (1 - exitT * 0.25);

    const vGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rad);
    vGrad.addColorStop(0, '#04010a');
    vGrad.addColorStop(0.4, 'rgba(76, 29, 149, 0.9)');
    vGrad.addColorStop(0.72, 'rgba(168, 85, 247, 0.7)');
    vGrad.addColorStop(0.9, 'rgba(240, 171, 252, 0.44)');
    vGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    // Jagged dimensional rift fracture cracks radiating outward
    for (let cr = 0; cr < 5; cr++) {
      const ca = (cr * Math.PI * 2) / 5 + 0.3;
      const crackR = rad * (1.05 - exitT * 0.5);
      ctx.strokeStyle = cr % 2 === 0 ? '#f0abfc' : '#8b5cf6';
      ctx.lineWidth = 1.25 * fadeOut;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ca) * rad * 0.28, Math.sin(ca) * rad * 0.28);
      ctx.lineTo(Math.cos(ca + 0.18) * crackR * 0.64, Math.sin(ca + 0.18) * crackR * 0.64);
      ctx.lineTo(Math.cos(ca - 0.08) * crackR, Math.sin(ca - 0.08) * crackR);
      ctx.stroke();
    }

    for (let ring = 0; ring < 2; ring++) {
      ctx.strokeStyle = ring === 0 ? '#f0abfc' : '#7c3aed';
      ctx.lineWidth = 2.0 * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * (0.98 - ring * 0.22), rad * (0.38 + ring * 0.1), prog * (ring === 0 ? 3.5 : -2.8), 0, Math.PI * 2);
      ctx.stroke();
    }

    const streakHalf = rad * 1.42 * (1 - Math.pow(exitT, 1.2) * 0.85);
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 3.5 * fadeOut;
    ctx.beginPath();
    ctx.moveTo(-streakHalf, 2);
    ctx.lineTo(streakHalf, -2);
    ctx.stroke();

    for (let i = 0; i < 6; i++) {
      const a = prog * 4.2 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.9, Math.sin(a) * rad * 0.66, 2.4 * fadeOut, worldTime, i, i % 3 === 0 ? '#a5f3fc' : i % 3 === 1 ? '#a855f7' : '#f0abfc', true);
    }
  } else if (fx.kind === 'shadow_domain_ult') {
    // Shadow R ULT (Shadow Domain): Rich Obsidian-Indigo-Plum-Amethyst-Orchid eclipse + swirling portal spiral + etched monolith runes + outer-to-inner exit
    ctx.globalCompositeOperation = 'source-over';
    const bloomIn = Math.min(1, prog / 0.18);
    const easeIn = 1 - Math.pow(1 - bloomIn, 2);
    const exitT = Math.max(0, (prog - 0.48) / 0.52);
    const fadeOut = Math.pow(Math.max(0, 1 - exitT), 1.12);
    const rad = r * (0.66 + easeIn * 1.4) * (1 - Math.pow(exitT, 1.3) * 0.34);

    // Colossal glowing Indigo-Amethyst-Orchid Eclipse Void Sphere behind center
    const portalY = -rad * 0.36;
    const portalR = rad * 0.64;
    ctx.globalAlpha = fadeOut;
    const dGrad = ctx.createRadialGradient(0, portalY, portalR * 0.22, 0, portalY, portalR * 1.38);
    dGrad.addColorStop(0, 'rgba(3, 1, 10, 0.98)');
    dGrad.addColorStop(0.45, 'rgba(59, 7, 100, 0.86)');
    dGrad.addColorStop(0.7, 'rgba(147, 51, 234, 0.8)');
    dGrad.addColorStop(0.88, 'rgba(240, 171, 252, 0.65)');
    dGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.arc(0, portalY, portalR * 1.38, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#04010c';
    ctx.beginPath();
    ctx.arc(0, portalY, portalR * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 2.5 * fadeOut;
    ctx.stroke();

    // Swirling abyssal vortex arcs inside the Eclipse Portal sphere
    for (let sp = 0; sp < 3; sp++) {
      const sa = prog * 3.8 + (sp * Math.PI * 2) / 3;
      ctx.strokeStyle = sp % 2 === 0 ? 'rgba(232, 121, 249, 0.72)' : 'rgba(124, 58, 237, 0.8)';
      ctx.lineWidth = 1.4 * fadeOut;
      ctx.beginPath();
      ctx.arc(0, portalY, portalR * (0.4 + sp * 0.08), sa, sa + Math.PI * 0.85);
      ctx.stroke();
    }

    // 4 Flanking Shadowy Monoliths with glowing vertical violet runes: outer pair sinks & vanishes before inner pair!
    for (const [mIdx, mxRatio] of ([-0.9, -0.56, 0.56, 0.9] as const).entries()) {
      const isOuter = mIdx === 0 || mIdx === 3;
      const mExit = isOuter ? Math.min(1, exitT / 0.64) : Math.max(0, (exitT - 0.16) / 0.84);
      const mStay = Math.pow(1 - mExit, 1.25);
      if (mStay <= 0.03) continue;
      const mx = rad * mxRatio * (1 - exitT * 0.18);
      const mh = rad * (isOuter ? 0.94 : 0.78) * mStay;
      ctx.save();
      ctx.globalAlpha = mStay;
      ctx.fillStyle = 'rgba(6, 2, 16, 0.95)';
      ctx.strokeStyle = isOuter ? 'rgba(192, 132, 252, 0.82)' : 'rgba(232, 121, 249, 0.88)';
      ctx.lineWidth = 1.45 * mStay;
      ctx.beginPath();
      ctx.moveTo(mx - 6 * mStay, 8);
      ctx.lineTo(mx - 4 * mStay, 8 - mh * 0.84);
      ctx.lineTo(mx, 8 - mh);
      ctx.lineTo(mx + 4 * mStay, 8 - mh * 0.84);
      ctx.lineTo(mx + 6 * mStay, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Etched glowing vertical amethyst rune spine on monolith face
      ctx.strokeStyle = isOuter ? '#a855f7' : '#f0abfc';
      ctx.lineWidth = 1.1 * mStay;
      ctx.beginPath();
      ctx.moveTo(mx, 5);
      ctx.lineTo(mx, 8 - mh * 0.7);
      ctx.stroke();
      ctx.restore();
    }

    // Forged Obsidian-Violet Chains retracting from outer arena anchors inward
    const chainPull = 1 - Math.pow(exitT, 1.15) * 0.75;
    for (const s of [-1, 1] as const) {
      for (let tier = 0; tier < 2; tier++) {
        const yS = -rad * (0.85 - tier * 0.34);
        ctx.strokeStyle = '#120726';
        ctx.lineWidth = 3.4 * fadeOut;
        ctx.beginPath();
        ctx.moveTo(s * rad * 1.16 * chainPull, yS);
        ctx.quadraticCurveTo(s * rad * 0.68 * chainPull, yS + 26, s * rad * 0.22, yS + 8);
        ctx.stroke();
        ctx.strokeStyle = tier === 0 ? '#e879f9' : '#a855f7';
        ctx.setLineDash([4.5, 3]);
        ctx.lineWidth = 1.5 * fadeOut;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    const domainRingCols = ['#7c3aed', '#e879f9'];
    for (let ring = 0; ring < 2; ring++) {
      ctx.strokeStyle = domainRingCols[ring];
      ctx.lineWidth = (ring === 0 ? 2.7 : 1.55) * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 10, rad * (1.14 - ring * 0.26), rad * (0.28 - ring * 0.06), 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else {
    // aether_beam_start / aether_beam_loop / aether_beam_end
    const beamH = Math.max(5, fx.h * (fx.kind === 'aether_beam_end' ? 1 - prog : 0.72 + Math.sin(worldTime * 30) * 0.14));
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = fx.kind === 'aether_beam_end' ? 1 - prog : Math.min(1, rampEnv * 1.15);

    const beamGrad = ctx.createLinearGradient(0, -beamH * 0.5, 0, beamH * 0.5);
    beamGrad.addColorStop(0, noWhite ? 'rgba(225, 29, 72, 0)' : 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.18, noWhite ? '#c084fc' : '#e879f9');
    beamGrad.addColorStop(0.35, noWhite ? '#f97316' : '#38bdf8');
    beamGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
    beamGrad.addColorStop(0.68, noWhite ? '#fb7185' : '#67e8f9');
    beamGrad.addColorStop(0.84, noWhite ? '#e11d48' : '#a855f7');
    beamGrad.addColorStop(1, noWhite ? 'rgba(225, 29, 72, 0)' : 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-fx.w * 0.5, -beamH * 0.5, fx.w, beamH);

    // Sinusoidal Curl Energy Filament twisting inside beam axis
    ctx.strokeStyle = noWhite ? '#fde047' : '#fef9c3';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const sx = -fx.w * 0.48 + (fx.w * 0.96 * s) / 10;
      const sy = Math.sin(worldTime * 22 + s * 1.35) * beamH * 0.28;
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    // 2.5D Rotating Energy Rings along beam axis (angular diamond rings in Hell)
    for (let k = -1; k <= 1; k++) {
      const rx = k * (fx.w * 0.28);
      ctx.strokeStyle = k === 0 ? (noWhite ? '#fde047' : '#e879f9') : noWhite ? '#fb923c' : '#67e8f9';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      if (noWhite) {
        ctx.moveTo(rx, -beamH * 0.58);
        ctx.lineTo(rx + 4.5, 0);
        ctx.lineTo(rx, beamH * 0.58);
        ctx.lineTo(rx - 4.5, 0);
        ctx.closePath();
      } else {
        ctx.ellipse(rx, 0, 3.8, beamH * 0.58, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }

    // Endpoint prismatic star glints on beam muzzle & impact tip
    const tipSize = Math.max(4, beamH * 0.55);
    drawMagicStarGlint(ctx, -fx.w * 0.48, 0, tipSize * 0.85, noWhite ? '#f43f5e' : '#67e8f9', '#fde047', noWhite);
    drawMagicStarGlint(ctx, fx.w * 0.48, 0, tipSize, noWhite ? '#fb923c' : '#e879f9', '#fde047', noWhite);
  }

  ctx.restore();
}

/**
 * Renders ALL boss/world arena hazards as volumetric 2.5D extruded meshes & perspective shock rings.
 */
export function renderArenaHazard25D(
  ctx: CanvasRenderingContext2D,
  hz: ArenaHazard,
  worldTime: number,
  noWhite = false
): void {
  const cx = hz.x + hz.w / 2;
  const cy = hz.y + hz.h / 2;
  const hiCore = noWhite ? '#fbbf24' : '#ffffff';

  ctx.save();
  if (hz.kind === 'chain_platform') {
    const blink = hz.timer < 1.2 && Math.floor(worldTime * 12) % 2 === 0;
    if (blink) ctx.globalAlpha = 0.45;
    // Hanging 2.5D twin chains
    ctx.strokeStyle = '#090d1a';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(hz.x + 4, hz.y);
    ctx.lineTo(hz.x + 4, hz.y - 68);
    ctx.moveTo(hz.x + hz.w - 4, hz.y);
    ctx.lineTo(hz.x + hz.w - 4, hz.y - 68);
    ctx.stroke();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 2.5D Extruded Iron Platform
    const extX = 4;
    const extY = -3;
    ctx.fillStyle = '#64748b';
    ctx.beginPath();
    ctx.moveTo(hz.x, hz.y);
    ctx.lineTo(hz.x + extX, hz.y + extY);
    ctx.lineTo(hz.x + hz.w + extX, hz.y + extY);
    ctx.lineTo(hz.x + hz.w, hz.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(hz.x + hz.w, hz.y);
    ctx.lineTo(hz.x + hz.w + extX, hz.y + extY);
    ctx.lineTo(hz.x + hz.w + extX, hz.y + hz.h + extY);
    ctx.lineTo(hz.x + hz.w, hz.y + hz.h);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#090d1a';
    ctx.lineWidth = 0.9;
    ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
    ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(hz.x + 3, hz.y + 3, 2.5, 2.5);
    ctx.fillRect(hz.x + hz.w - 5.5, hz.y + 3, 2.5, 2.5);
  } else if (hz.kind === 'chain_sweep') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.55 + Math.sin(worldTime * 26) * 0.25;
      ctx.strokeStyle = '#fb923c';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(hz.x - 120, cy);
      ctx.lineTo(hz.x + hz.w + 120, cy);
      ctx.stroke();
    } else {
      // 2.5D Oblique Molten Iron Chain Bar + 3D Spark Ring
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x + 4, hz.y - 2.5);
      ctx.lineTo(hz.x + hz.w + 4, hz.y - 2.5);
      ctx.lineTo(hz.x + hz.w, hz.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.strokeStyle = '#090514';
      ctx.lineWidth = 1;
      ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
      ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);

      for (let lx = hz.x + 3; lx < hz.x + hz.w - 5; lx += 8) {
        ctx.fillStyle = '#f97316';
        ctx.fillRect(lx, hz.y + 1.5, 5, hz.h - 3);
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(lx + 1.5, hz.y + 2, 2, 1.5);
      }

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 15, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (hz.kind === 'falling_cage') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([3, 3]);
      ctx.strokeRect(hz.x, hz.y + 120, hz.w, 26);
      ctx.beginPath();
      ctx.moveTo(cx, hz.y);
      ctx.lineTo(cx, hz.y + 145);
      ctx.stroke();
    } else {
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, hz.y - 60);
      ctx.lineTo(cx, hz.y);
      ctx.stroke();

      // 2.5D Extruded Iron Cage Cube
      ctx.fillStyle = '#475569';
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x + 5, hz.y - 3.5);
      ctx.lineTo(hz.x + hz.w + 5, hz.y - 3.5);
      ctx.lineTo(hz.x + hz.w, hz.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(hz.x + hz.w, hz.y);
      ctx.lineTo(hz.x + hz.w + 5, hz.y - 3.5);
      ctx.lineTo(hz.x + hz.w + 5, hz.y + hz.h - 3.5);
      ctx.lineTo(hz.x + hz.w, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(220, 38, 38, 0.72)';
      ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
      for (let bx = hz.x + 5; bx < hz.x + hz.w - 2; bx += 5) {
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(bx, hz.y + 1, 1.5, hz.h - 2);
      }
      render3DCrystalParticle(ctx, cx, cy, 3.0, worldTime, 0, '#fde047');
    }
  } else if (hz.kind === 'cage_zone') {
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, hz.y + hz.h - 2, hz.w * 0.65, 5, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let bx = hz.x + 3; bx < hz.x + hz.w - 2; bx += 5) {
      const fh = 8 + Math.sin(worldTime * 14 + bx) * 4;
      ctx.fillStyle = '#f97316';
      ctx.fillRect(bx, hz.y + hz.h - fh, 2.2, fh);
    }
  } else if (hz.kind === 'portal_rift') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = '#e879f9';
      ctx.fillRect(hz.x, hz.y + 4, hz.w, 2.5);
    } else {
      ctx.fillStyle = '#2e1065';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, hz.w * 0.62, 8.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.ellipse(cx, cy, hz.w * 0.56, 6.2, 0, 0, Math.PI * 2);
      ctx.stroke();

      render3DFacetedProjectile(ctx, cx, cy - 2, 4.2, worldTime * 3, worldTime, '#e879f9', hiCore, 'orb', noWhite);
    }
  } else if (hz.kind === 'side_beam' || hz.kind === 'starlight_laser' || hz.kind === 'gorgon_beam') {
    const isStarLaser = hz.kind === 'starlight_laser';
    const isGorgon = hz.kind === 'gorgon_beam';
    const isVertical = hz.h > hz.w;
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.65 + Math.sin(worldTime * 30) * 0.25;
      ctx.fillStyle = isGorgon ? '#fbbf24' : isStarLaser ? hz.tint : '#c084fc';
      if (isVertical) ctx.fillRect(cx - 1.5, hz.y, 3, hz.h);
      else ctx.fillRect(hz.x, cy - 1.5, hz.w, 3);
    } else {
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      const outer = isGorgon ? '#f59e0b' : isStarLaser ? (noWhite ? '#e11d48' : '#0284c7') : '#9333ea';
      const inner = isGorgon || isStarLaser ? '#fb923c' : '#e879f9';
      if (isVertical) {
        ctx.fillStyle = outer;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
        ctx.fillStyle = inner;
        ctx.fillRect(hz.x + 2, hz.y, Math.max(2, hz.w - 4), hz.h);
        ctx.fillStyle = hiCore;
        ctx.fillRect(cx - 1.8, hz.y, 3.6, hz.h);
      } else {
        ctx.fillStyle = outer;
        ctx.fillRect(hz.x, hz.y, hz.w, hz.h);
        ctx.fillStyle = inner;
        ctx.fillRect(hz.x, hz.y + 2, hz.w, Math.max(2, hz.h - 4));
        ctx.fillStyle = hiCore;
        ctx.fillRect(hz.x, cy - 1.8, hz.w, 3.6);
        // 2.5D Emitter ring caps
        ctx.strokeStyle = hiCore;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(hz.x + 3, cy, 3.5, hz.h * 0.72, 0, 0, Math.PI * 2);
        ctx.ellipse(hz.x + hz.w - 3, cy, 3.5, hz.h * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  } else if (hz.kind === 'crystal_spike') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.72 + Math.sin(worldTime * 24) * 0.25;
      ctx.strokeStyle = noWhite ? '#f97316' : '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 1, hz.w * 0.6, 3.2, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      render3DSpikePyramid(ctx, cx, hz.y + hz.h, hz.w * 0.5, hz.h, noWhite ? '#fb923c' : '#e0f2fe', noWhite ? '#dc2626' : '#0ea5e9', noWhite ? '#450a0a' : '#082f49', noWhite);
    }
  } else if (hz.kind === 'crystal_explosion' || hz.kind === 'celestial_nova') {
    const isNova = hz.kind === 'celestial_nova';
    if (hz.telegraph > 0) {
      const pct = Math.max(0.12, 1 - hz.telegraph / (isNova ? 0.85 : 0.68));
      ctx.strokeStyle = isNova ? '#fde047' : '#f43f5e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, (hz.w / 2) * pct, (hz.h / 2) * pct * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      render3DFacetedProjectile(
        ctx,
        cx,
        cy,
        hz.w * 0.28,
        worldTime * 5,
        worldTime,
        isNova ? '#fde047' : '#f43f5e',
        hiCore,
        'orb',
        noWhite
      );
      ctx.strokeStyle = isNova ? (noWhite ? '#fb923c' : '#67e8f9') : '#fb7185';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy, hz.w * 0.56, hz.h * 0.34, worldTime * 2, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (hz.kind === 'falling_debris' || hz.kind === 'astral_meteor') {
    const isMeteor = hz.kind === 'astral_meteor';
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.55;
      ctx.strokeStyle = hz.tint;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, hz.y);
      ctx.lineTo(cx + (isMeteor ? -55 : 0), hz.y + 185);
      ctx.stroke();
    } else {
      render3DFacetedProjectile(
        ctx,
        cx,
        cy,
        hz.w * 0.45,
        Math.atan2(hz.vy, hz.vx || 1),
        worldTime,
        hz.tint,
        hiCore,
        isMeteor ? 'orb' : 'shard',
        noWhite
      );
    }
  } else if (hz.kind === 'ent_fist') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.65 + Math.sin(worldTime * 22) * 0.25;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([4, 3]);
      ctx.strokeRect(hz.x, hz.y + 92, hz.w, 12);
      ctx.beginPath();
      ctx.moveTo(cx, hz.y);
      ctx.lineTo(cx, hz.y + 94);
      ctx.stroke();
    } else {
      // 2.5D Extruded Elder Ent Bark Fist
      ctx.fillStyle = '#43200a';
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y);
      ctx.lineTo(hz.x + 5, hz.y - 4);
      ctx.lineTo(hz.x + hz.w + 5, hz.y - 4);
      ctx.lineTo(hz.x + hz.w, hz.y);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#29150a';
      ctx.beginPath();
      ctx.moveTo(hz.x + hz.w, hz.y);
      ctx.lineTo(hz.x + hz.w + 5, hz.y - 4);
      ctx.lineTo(hz.x + hz.w + 5, hz.y + hz.h - 4);
      ctx.lineTo(hz.x + hz.w, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#6d3b1a';
      ctx.strokeStyle = '#1f0d05';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.roundRect(hz.x, hz.y, hz.w, hz.h, 3);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#10b981';
      ctx.fillRect(hz.x + 2, hz.y - 2, hz.w - 4, 2.5);
      render3DCrystalParticle(ctx, cx, cy, 2.4, worldTime, 0, '#c084fc');
    }
  } else if (hz.kind === 'purple_flame' || hz.kind === 'violet_pillar') {
    const isPillar = hz.kind === 'violet_pillar';
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.72 + Math.sin(worldTime * 26) * 0.22;
      ctx.strokeStyle = '#d946ef';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 2, hz.w * 0.65, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const sway = Math.sin(worldTime * 15 + hz.x) * 2.5;
      const grad = ctx.createLinearGradient(cx, hz.y, cx, hz.y + hz.h);
      grad.addColorStop(0, isPillar ? 'rgba(217, 70, 239, 0.92)' : 'rgba(240, 171, 252, 0.92)');
      grad.addColorStop(0.55, '#9333ea');
      grad.addColorStop(1, '#581c87');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y + hz.h);
      ctx.quadraticCurveTo(hz.x - sway, cy, cx + sway * 0.4, hz.y);
      ctx.quadraticCurveTo(hz.x + hz.w + sway, cy, hz.x + hz.w, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 2, hz.w * 0.6, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (hz.kind === 'clock_saw') {
    // 2.5D Oblique Extruded Brass Saw Gear
    ctx.save();
    ctx.translate(cx - 2, cy - 1.5);
    ctx.fillStyle = '#451a03';
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.translate(cx, cy);
    ctx.rotate(worldTime * 9);
    ctx.fillStyle = '#b45309';
    ctx.strokeStyle = '#090d1a';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fbbf24';
    for (let tIdx = 0; tIdx < 8; tIdx++) {
      const ang = (tIdx * Math.PI * 2) / 8;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(hz.w * 0.36, -2.5);
      ctx.lineTo(hz.w * 0.58, 0);
      ctx.lineTo(hz.w * 0.36, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (hz.kind === 'tentacle_spike') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.65 + Math.sin(worldTime * 22) * 0.25;
      ctx.strokeStyle = '#22c55e';
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 2, hz.w * 0.6, 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#042f2e';
      ctx.beginPath();
      ctx.moveTo(hz.x - 1, hz.y + hz.h);
      ctx.quadraticCurveTo(cx - 7, cy, cx - 1, hz.y);
      ctx.quadraticCurveTo(cx + 5, cy, hz.x + hz.w, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#0d9488';
      ctx.beginPath();
      ctx.moveTo(hz.x + 2, hz.y + hz.h);
      ctx.quadraticCurveTo(cx - 3, cy, cx + 1, hz.y + 1);
      ctx.quadraticCurveTo(cx + 6, cy, hz.x + hz.w - 1, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();

      render3DCrystalParticle(ctx, cx, hz.y + 7, 2.0, worldTime, 0, '#a3e635');
      render3DCrystalParticle(ctx, cx - 1, hz.y + 14, 2.2, worldTime, 1.5, '#bef264');
    }
  } else if (hz.kind === 'cannon_bomb') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.6;
      ctx.strokeStyle = '#ef4444';
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + 85, hz.w * 0.85, hz.w * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      render3DFacetedProjectile(ctx, cx, cy, hz.w * 0.42, worldTime * 5, worldTime, '#334155', '#f97316', 'orb');
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(cx + 2, cy - hz.h * 0.45, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (hz.kind === 'judgement_spear') {
    const ang = Math.atan2(hz.vy || 1, hz.vx || 0.001);
    if (hz.telegraph > 0) {
      // Precision golden-cyan Sovereign targeting laser sightline
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.55 + Math.sin(worldTime * 34) * 0.3;
      ctx.strokeStyle = hz.tint || '#fde047';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ang) * 210, cy + Math.sin(ang) * 210);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 9, 4.5, ang, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ang);
      // Blazing Sun-Gold & Celestial Cyan Sovereign Spear
      ctx.fillStyle = '#091838';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-10, -4.2);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-10, 4.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hz.tint || '#fde047';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-9, -3.2);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-9, 3.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = hiCore;
      ctx.fillRect(-6, -1.0, 16, 2.0);
      ctx.strokeStyle = noWhite ? '#fb923c' : '#67e8f9';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-4, 0, 2.6, 5.2, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  } else if (hz.kind === 'lava_geyser') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.75 + Math.sin(worldTime * 26) * 0.22;
      ctx.fillStyle = '#450a0a';
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 1, hz.w * 0.72, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = hz.tint || '#f97316';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    } else {
      const sway = Math.sin(worldTime * 18 + hz.x) * 2.2;
      const gGrad = ctx.createLinearGradient(cx, hz.y, cx, hz.y + hz.h);
      gGrad.addColorStop(0, '#fde047');
      gGrad.addColorStop(0.35, hz.tint || '#f97316');
      gGrad.addColorStop(1, '#991b1b');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.moveTo(hz.x, hz.y + hz.h);
      ctx.quadraticCurveTo(hz.x - sway, cy, cx + sway * 0.5, hz.y);
      ctx.quadraticCurveTo(hz.x + hz.w + sway, cy, hz.x + hz.w, hz.y + hz.h);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(cx, hz.y + hz.h - 1.5, hz.w * 0.68, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (hz.kind === 'scythe_boomerang') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(worldTime * 16);
    ctx.fillStyle = '#09030e';
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.48, -1.7, 1.7);
    ctx.quadraticCurveTo(hz.w * 0.14, 0, 0, -hz.w * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = hz.tint || '#c084fc';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.48, -1.65, 1.65);
    ctx.stroke();
    ctx.strokeStyle = '#fb7185';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, hz.w * 0.34, -1.4, 1.4);
    ctx.stroke();
    ctx.restore();
  } else if (hz.kind === 'inferno_chain_snare') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.65 + Math.sin(worldTime * 24) * 0.25;
      ctx.strokeStyle = '#f43f5e';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.8;
      ctx.strokeRect(hz.x, hz.y, hz.w, hz.h);
      ctx.setLineDash([]);
    } else {
      ctx.strokeStyle = '#09030d';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(hz.x, cy);
      ctx.lineTo(hz.x + hz.w, cy);
      ctx.stroke();
      ctx.strokeStyle = hz.tint || '#e11d48';
      ctx.setLineDash([5, 3]);
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.setLineDash([]);
      for (let bx = hz.x + 6; bx < hz.x + hz.w - 4; bx += 14) {
        render3DSpikePyramid(ctx, bx, hz.y + hz.h, 3.2, hz.h * 0.85, '#fb923c', '#991b1b', '#1c0408', true);
      }
    }
  } else if (hz.kind === 'magma_boulder') {
    if (hz.telegraph > 0) {
      ctx.globalAlpha = 0.65;
      ctx.strokeStyle = '#f97316';
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.ellipse(cx, cy, hz.w * 0.65, hz.h * 0.65, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      render3DFacetedProjectile(ctx, cx, cy, hz.w * 0.48, worldTime * 6, worldTime, '#290c05', hz.tint || '#fb923c', 'orb', true);
    }
  } else if (hz.kind === 'abyss_shockring') {
    ctx.strokeStyle = '#09020e';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.ellipse(cx, hz.y + hz.h - 2, hz.w * 0.5, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = hz.tint || '#f43f5e';
    ctx.lineWidth = 2.1;
    ctx.stroke();
  }
  ctx.restore();
}
