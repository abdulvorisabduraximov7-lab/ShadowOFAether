import { render3DCrystalParticle, render3DFacetedProjectile, render3DSpikePyramid } from './objects3d';
import type { ArenaHazard, MagicFxInstance, Projectile } from './types';

/**
 * Draws a volumetric 2.5D extruded oblique crescent shockwave with shadow rim + bright core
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

  render3DFacetedProjectile(ctx, cx + dir * 2, cy, 4.4, ang, worldTime, tint, coreCol, 'shard', noWhite);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.scale(1, 0.86);

  // Depth back rim
  ctx.strokeStyle = '#09061a';
  ctx.lineWidth = 5.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-4, 1.5, 11.5, -1.05, 1.05);
  ctx.stroke();

  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  ctx.strokeStyle = tint;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.arc(-3, 0, 11.2, -1.02, 1.02);
  ctx.stroke();

  ctx.strokeStyle = noWhite ? '#fde047' : '#ffffff';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.arc(-1, 0, 9.6, -0.82, 0.82);
  ctx.stroke();
  ctx.restore();
}

/**
 * Replaces the flat 2D Aether Shield sprite overlay with tilted 2.5D/3D rotating geodesic crystal rings.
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

  for (let i = 0; i < 2; i++) {
    const rot = worldTime * (i === 0 ? 2.6 : -2.1) + i * 1.1;
    ctx.save();
    ctx.rotate(rot);
    ctx.strokeStyle = i === 0 ? '#67e8f9' : '#fde047';
    ctx.globalAlpha = i === 0 ? 0.8 : 0.6;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius + 1.5, (radius + 1.5) * 0.44, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  for (let p = 0; p < 3; p++) {
    const a = worldTime * 3.8 + (p * Math.PI * 2) / 3;
    const rx = Math.cos(a) * (radius + 1.2);
    const ry = Math.sin(a) * (radius + 1.2) * 0.52;
    render3DCrystalParticle(ctx, rx, ry, 2.0, worldTime, p * 1.7, p === 0 ? '#fde047' : '#67e8f9');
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
  const expand = 0.35 + prog * 0.9;
  const r = Math.max(8, Math.max(fx.w, fx.h) * 0.5);

  ctx.save();
  ctx.translate(fx.x, fx.y);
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
    // Triple Concentric Burning Sun-Gold Solar Rings + Floating Ember Flares
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.72);
    const sR = Math.max(4, r * (0.42 + prog * 0.98));
    const sGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, sR * 1.3);
    sGrad.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
    sGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.88)');
    sGrad.addColorStop(0.75, 'rgba(245, 158, 11, 0.45)');
    sGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sGrad;
    ctx.beginPath();
    ctx.arc(0, 0, sR * 1.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3.4 * (1 - prog * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, sR, sR * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.0 * (1 - prog * 0.4);
    ctx.beginPath();
    ctx.ellipse(0, -1.5, sR * 0.72, sR * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = prog * 5 + (i * Math.PI) / 4;
      render3DCrystalParticle(ctx, Math.cos(a) * sR, Math.sin(a) * sR * 0.46, 2.7, worldTime, i, i % 2 === 0 ? '#fde047' : '#ffffff', noWhite);
    }
  } else if (fx.kind === 'divine_feather_halo') {
    // Graceful Ivory-Pearl Archangel Feathers spiraling upward around Sanctuary Aura
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.72);
    const fR = r * (0.68 + prog * 0.48);
    for (let f = 0; f < 8; f++) {
      const a = worldTime * 5.2 + (f * Math.PI * 2) / 8;
      const fxPos = Math.cos(a) * fR * 0.88;
      const fyPos = Math.sin(a) * fR * 0.44 - prog * 18;
      ctx.save();
      ctx.translate(fxPos, fyPos);
      ctx.rotate(a + Math.PI * 0.35);
      ctx.fillStyle = f % 2 === 0 ? '#ffffff' : '#bae6fd';
      ctx.beginPath();
      ctx.moveTo(7.5, 0);
      ctx.quadraticCurveTo(0, -2.8, -6.5, 0);
      ctx.quadraticCurveTo(0, 2.8, 7.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  } else if (fx.kind === 'divine_prism_dome') {
    // Refracting Geometric Pearl-Cyan Hexagonal Prism Dome (Temporal Slow Field)
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, (1 - prog * 0.65) * 0.92);
    const pR = r * (0.72 + prog * 0.58);
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.2;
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
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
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
      render3DCrystalParticle(ctx, Math.cos(a) * pR, Math.sin(a) * pR * 0.62, 2.2, worldTime, i, i % 2 === 0 ? '#fde047' : '#67e8f9', noWhite);
    }
  } else if (fx.kind === 'sword_slash' || fx.kind === 'crimson_slash') {
    const isCrim = fx.kind === 'crimson_slash';
    const c1 = fx.tint ?? (isCrim ? '#f43f5e' : '#22d3ee');
    const c2 = fx.accentTint ?? (isCrim ? '#fde047' : '#a5f3fc');
    ctx.scale(1, 0.78);
    // 2.5D Shadow Rim
    ctx.strokeStyle = 'rgba(5, 8, 20, 0.76)';
    ctx.lineWidth = 7.6 * (1 - prog * 0.3);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2.2, r * 0.8, -1.24 + prog * 0.32, 1.24 + prog * 0.32);
    ctx.stroke();

    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, fade);
    ctx.strokeStyle = c1;
    ctx.lineWidth = 5.4 * (1 - prog * 0.26);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.8, -1.2 + prog * 0.32, 1.2 + prog * 0.32);
    ctx.stroke();

    ctx.strokeStyle = c2;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(1.8, 0, r * 0.65, -0.98 + prog * 0.32, 0.98 + prog * 0.32);
    ctx.stroke();

    // Outer double razor wind wake + tip shards
    ctx.globalAlpha = Math.max(0.12, fade * 0.72);
    ctx.strokeStyle = c2;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.arc(3.5, 0, r * 1.04, -0.88 + prog * 0.38, 0.88 + prog * 0.38);
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const a = -0.78 + i * 0.39 + prog * 0.4;
      render3DCrystalParticle(ctx, Math.cos(a) * r * 0.94, Math.sin(a) * r * 0.94, 2.2 * (1 - prog * 0.32), worldTime, i, i % 2 === 0 ? c1 : c2, noWhite);
    }
  } else if (fx.kind === 'flame_ring') {
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.75);
    if (noWhite) {
      // Sharp jagged hexagonal inferno wave (ZERO closed circular rings in Hell!)
      ctx.strokeStyle = '#ea580c';
      ctx.lineWidth = 4.2 * (1 - prog * 0.5);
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

      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.9;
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
      ctx.strokeStyle = '#ea580c';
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

    for (let i = 0; i < 5; i++) {
      const a = prog * 4 + (i * Math.PI * 2) / 5;
      render3DCrystalParticle(
        ctx,
        Math.cos(a) * r * expand * 0.85,
        Math.sin(a) * r * expand * 0.44,
        2.2,
        worldTime,
        i,
        i % 2 === 0 ? '#fb923c' : '#fde047',
        noWhite
      );
    }
  } else if (fx.kind === 'cyan_rune_burst' || fx.kind === 'void_impact' || fx.kind === 'golden_starburst' || fx.kind === 'light_bolt_impact') {
    const isGold = fx.kind === 'golden_starburst';
    const isVoid = fx.kind === 'void_impact';
    const col = isGold ? '#fde047' : isVoid ? '#c084fc' : '#67e8f9';
    const col2 = isGold ? (noWhite ? '#fb923c' : '#ffffff') : isVoid ? '#e879f9' : '#38bdf8';

    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.7);
    const haloR = Math.max(2, Number.isFinite(r * expand) ? r * expand : 4);
    const halo = ctx.createRadialGradient(0, 0, 1, 0, 0, haloR);
    halo.addColorStop(0, noWhite ? col2 : '#ffffff');
    halo.addColorStop(0.45, `${col}aa`);
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();

    // Tilted 2.5D shock ring or angular octagon in Hell
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.2 * (1 - prog * 0.4);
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
        i % 2 === 0 ? col : col2,
        noWhite
      );
    }
  } else if (fx.kind === 'parry_clash') {
    // Crisp Blade Clash / Perfect Parry: Twin crossing curved spark blades + expanding diamond shockframe (zero crosses/circles in Hell)
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.78);
    const clashR = r * (0.45 + prog * 0.9);
    const prim = noWhite ? '#fb923c' : '#fde047';
    const sec = noWhite ? '#f43f5e' : '#ffffff';

    // Rotated diamond shockwave
    ctx.save();
    ctx.rotate(prog * 0.8 + 0.35);
    ctx.strokeStyle = prim;
    ctx.lineWidth = Math.max(1.0, 3.0 * (1 - prog * 0.55));
    ctx.beginPath();
    ctx.moveTo(0, -clashR);
    ctx.lineTo(clashR * 0.85, 0);
    ctx.lineTo(0, clashR);
    ctx.lineTo(-clashR * 0.85, 0);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Twin parabolic spark arcs deflecting outward
    for (const side of [-1, 1]) {
      ctx.strokeStyle = side === 1 ? sec : prim;
      ctx.lineWidth = Math.max(1.0, 2.8 * (1 - prog * 0.5));
      ctx.beginPath();
      ctx.arc(side * 2, 0, clashR * 0.85, side === 1 ? -0.95 : Math.PI - 0.95, side === 1 ? 0.95 : Math.PI + 0.95);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = prog * 2.5 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * clashR, Math.sin(a) * clashR * 0.72, 2.4 * (1 - prog * 0.4), worldTime, i, i % 2 === 0 ? prim : sec, noWhite);
    }
  } else if (fx.kind === 'plunge_impact') {
    // Meteor Air-Plunge Slam: Erupting diamond ground fissure + twin angled shock pillars
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.75);
    const slamW = r * (0.55 + prog * 1.05);
    const pillarCol = noWhite ? '#f43f5e' : '#38bdf8';
    const edgeCol = noWhite ? '#fb923c' : '#fde047';

    // Angular ground diamond rupture
    ctx.strokeStyle = edgeCol;
    ctx.lineWidth = Math.max(1.2, 3.6 * (1 - prog * 0.55));
    ctx.beginPath();
    ctx.moveTo(-slamW, 0);
    ctx.lineTo(-slamW * 0.45, -slamW * 0.24);
    ctx.lineTo(slamW * 0.45, -slamW * 0.24);
    ctx.lineTo(slamW, 0);
    ctx.lineTo(slamW * 0.45, slamW * 0.24);
    ctx.lineTo(-slamW * 0.45, slamW * 0.24);
    ctx.closePath();
    ctx.stroke();

    // Upward shatter shards fanning left & right
    for (let k = -2; k <= 2; k++) {
      if (k === 0) continue;
      const sx = k * slamW * 0.24;
      const h = (1 - prog * 0.5) * r * (0.95 - Math.abs(k) * 0.16);
      render3DSpikePyramid(ctx, sx, 2, 3.2, Math.max(4, h), edgeCol, pillarCol, '#090514', noWhite);
    }
  } else if (fx.kind === 'dash_sonic') {
    // High-speed directional sonic chevron wedge
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, (1 - prog) * 0.9);
    const w = r * (0.65 + prog * 0.75);
    ctx.strokeStyle = noWhite ? '#f43f5e' : '#67e8f9';
    ctx.lineWidth = Math.max(1.0, 2.8 * (1 - prog * 0.5));
    ctx.beginPath();
    ctx.moveTo(-w * 0.4, -w * 0.48);
    ctx.lineTo(w * 0.55, 0);
    ctx.lineTo(-w * 0.4, w * 0.48);
    ctx.stroke();

    ctx.strokeStyle = noWhite ? '#fb923c' : '#fde047';
    ctx.lineWidth = Math.max(0.8, 1.6 * (1 - prog * 0.5));
    ctx.beginPath();
    ctx.moveTo(-w * 0.85, -w * 0.34);
    ctx.lineTo(-w * 0.05, 0);
    ctx.lineTo(-w * 0.85, w * 0.34);
    ctx.stroke();
  } else if (fx.kind === 'spin_whirl') {
    // 360° Whirlwind cyclone slash rings + pressure wake & orbiting embers
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.75);
    ctx.scale(1, 0.56);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#9333ea' : '#fde047');
    const rot = prog * Math.PI * 3.4;
    const rad = r * (0.8 + prog * 0.58);

    ctx.strokeStyle = prim;
    ctx.lineWidth = Math.max(1.6, 5.0 * (1 - prog * 0.42));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, rad, rot, rot + 3.9);
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(1.2, 3.0 * (1 - prog * 0.42));
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.74, rot + Math.PI, rot + Math.PI + 3.4);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.08, (1 - prog * 0.8) * 0.6);
    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 1.16, rot + 0.6, rot + 2.8);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    for (let i = 0; i < 8; i++) {
      const a = rot + (i / 8) * Math.PI * 2;
      render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad, 2.6 * (1 - prog * 0.36), worldTime, i, i % 2 === 0 ? prim : sec, noWhite);
    }
  } else if (fx.kind === 'impale_thrust') {
    // Visceral forward belly-pierce needle entering torso & erupting out back
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const len = r * (0.78 + prog * 1.0);

    ctx.fillStyle = noWhite ? 'rgba(6, 2, 12, 0.82)' : 'rgba(10, 18, 36, 0.58)';
    ctx.beginPath();
    ctx.moveTo(-len * 0.45, -5.4);
    ctx.lineTo(len * 1.32, 0);
    ctx.lineTo(-len * 0.45, 5.4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = prim;
    ctx.beginPath();
    ctx.moveTo(-len * 0.32, -3.2);
    ctx.lineTo(len * 1.38, 0);
    ctx.lineTo(-len * 0.32, 3.2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(1.3, 2.5 * (1 - prog * 0.38));
    ctx.beginPath();
    ctx.moveTo(-len * 0.5, 0);
    ctx.lineTo(len * 1.46, 0);
    ctx.stroke();

    // Twin sonic shock chevrons + expanding pressure collar along pierce shaft
    for (let b = 0; b < 3; b++) {
      const bx = len * (0.2 + b * 0.36);
      const bh = 9.5 - b * 2.1;
      ctx.strokeStyle = b % 2 === 0 ? prim : sec;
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
      render3DCrystalParticle(ctx, ex + (2 - Math.abs(s)) * 4.2, ey, 2.6 * (1 - prog * 0.35), worldTime, s + 3, s === 0 ? sec : prim, noWhite);
    }
  } else if (fx.kind === 'bisect_cut') {
    // Razor space-splitting cleave seam flashing cleanly across struck enemies
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.7);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#fde047');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#67e8f9');
    const slashLen = r * (1.02 + prog * 0.82);
    ctx.rotate(-0.42);

    ctx.strokeStyle = noWhite ? '#05010a' : '#0b1024';
    ctx.lineWidth = Math.max(2.6, 6.8 * (1 - prog * 0.44));
    ctx.beginPath();
    ctx.moveTo(-slashLen, 0);
    ctx.lineTo(slashLen, 0);
    ctx.stroke();

    ctx.strokeStyle = prim;
    ctx.lineWidth = Math.max(1.5, 3.6 * (1 - prog * 0.48));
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

    for (let i = 0; i < 8; i++) {
      const xOff = -slashLen * 0.8 + (i / 7) * slashLen * 1.6;
      const yOff = (i % 2 === 0 ? -1 : 1) * (4.5 + prog * 12);
      render3DCrystalParticle(ctx, xOff, yOff, 2.7 * (1 - prog * 0.35), worldTime, i, i % 2 === 0 ? prim : sec, noWhite);
    }
  } else if (fx.kind === 'ground_slash_scar') {
    // Lingering molten/astral/abyssal floor crack fading after leap or heavy cleave
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.1, (1 - prog) * 0.92);
    const scarW = r * (0.65 + Math.min(0.45, prog * 0.6));
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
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

    ctx.strokeStyle = prim;
    ctx.lineWidth = 1.9 * (1 - prog * 0.4);
    ctx.beginPath();
    ctx.moveTo(-scarW * 0.92, 1.2);
    ctx.lineTo(-scarW * 0.3, -1.5);
    ctx.lineTo(scarW * 0.25, 1.2);
    ctx.lineTo(scarW * 0.92, -0.8);
    ctx.stroke();

    for (let i = 0; i < 4; i++) {
      const ex = (-0.6 + i * 0.4) * scarW;
      const ey = -prog * (10 + i * 2.5);
      render3DCrystalParticle(ctx, ex, ey, 1.8 * (1 - prog * 0.5), worldTime, i * 1.5, prim, noWhite);
    }
  } else if (fx.kind === 'iaijutsu_flash') {
    // Razor katana iaijutsu horizontal flash slit + delayed vertical space cuts
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.75);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#fde047');
    const len = r * (0.95 + prog * 0.92);
    ctx.strokeStyle = noWhite ? '#05010a' : '#090d1a';
    ctx.lineWidth = Math.max(2.4, 6.0 * (1 - prog * 0.46));
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(len, 0);
    ctx.stroke();

    ctx.strokeStyle = prim;
    ctx.lineWidth = Math.max(1.4, 3.0 * (1 - prog * 0.42));
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(-len * 0.7, -3.5);
    ctx.lineTo(len * 0.85, 2.5);
    ctx.stroke();

    for (let k = -2; k <= 2; k++) {
      const kx = k * len * 0.36;
      const kh = (12 - Math.abs(k) * 2.2) * (1 - prog * 0.36);
      ctx.strokeStyle = k % 2 === 0 ? sec : prim;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(kx - 2.8, -kh);
      ctx.lineTo(kx + 2.8, kh);
      ctx.stroke();
    }
  } else if (fx.kind === 'x_cross_cut') {
    // Sharp 2.5D glowing X-shaped twin fissure
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.72);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#a855f7');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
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
      ctx.strokeStyle = ang < 0 ? prim : sec;
      ctx.lineWidth = 2.8 * (1 - prog * 0.42);
      ctx.stroke();
      ctx.restore();
    }
    render3DCrystalParticle(ctx, 0, 0, 3.2 * (1 - prog * 0.36), worldTime, 0, sec, noWhite);
  } else if (fx.kind === 'corkscrew_spiral') {
    // Drilling helical vortex cone + shock chevrons
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#f43f5e' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const len = r * (0.9 + prog * 0.9);
    ctx.strokeStyle = prim;
    ctx.lineWidth = 2.8 * (1 - prog * 0.34);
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
    render3DCrystalParticle(ctx, len * 0.95, 0, 2.8 * (1 - prog * 0.36), worldTime, 1, sec, noWhite);
  } else if (fx.kind === 'earthshaker_quake') {
    // Erupting tiered ground tremor spikes + ground shockwave diamond bursting upward from impact zone
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.18, 1 - prog * 0.7);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#38bdf8');
    const mid = fx.accentTint ?? (noWhite ? '#e11d48' : '#0284c7');
    const dark = '#09020f';
    const wWave = r * (0.65 + prog * 0.85);
    ctx.strokeStyle = prim;
    ctx.lineWidth = 2.4 * (1 - prog * 0.5);
    ctx.beginPath();
    ctx.moveTo(-wWave, 3);
    ctx.lineTo(0, -5);
    ctx.lineTo(wWave, 3);
    ctx.stroke();
    for (let k = -3; k <= 3; k++) {
      const sx = k * (r * 0.27);
      const h = (r * 1.16 - Math.abs(k) * 3.0) * Math.sin(Math.min(1, prog * 1.3) * Math.PI);
      if (h > 2) {
        render3DSpikePyramid(ctx, sx, 4, 4.1, h, k === 0 ? '#fde047' : prim, mid, dark, noWhite);
      }
    }
  } else if (fx.kind === 'blink_rift') {
    // Angular diamond dimensional tear left behind by blink ambush
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.15, 1 - prog * 0.78);
    const prim = fx.tint ?? (noWhite ? '#9333ea' : '#a855f7');
    const sec = fx.accentTint ?? (noWhite ? '#f43f5e' : '#67e8f9');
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
    ctx.strokeStyle = prim;
    ctx.lineWidth = 2.2;
    ctx.stroke();
    render3DCrystalParticle(ctx, 0, 0, 2.6 * (1 - prog * 0.36), worldTime, 2, sec, noWhite);
  } else if (fx.kind === 'fencing_needles') {
    // Clustered triple rapid needle punctures + trailing chevrons
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.16, 1 - prog * 0.74);
    const prim = fx.tint ?? (noWhite ? '#fb923c' : '#67e8f9');
    const sec = fx.accentTint ?? (noWhite ? '#e11d48' : '#fde047');
    const len = r * (0.8 + prog * 0.82);
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(0, i * 5.0);
      ctx.rotate(i * 0.14);
      ctx.strokeStyle = i === 0 ? sec : prim;
      ctx.lineWidth = 2.2 * (1 - prog * 0.32);
      ctx.beginPath();
      ctx.moveTo(-len * 0.25, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();
      render3DCrystalParticle(ctx, len, 0, 2.0 * (1 - prog * 0.35), worldTime, i + 2, i === 0 ? sec : prim, noWhite);
      ctx.restore();
    }
  } else if (fx.kind === 'wave_launch') {
    // Crisp 2.5D Directional Wave Cast Launch Shockwave + Focus Rune Seal + Burst Shards
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0.14, 1 - prog * 0.78);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const burstR = r * (0.52 + prog * 0.85);

    // 1. Dark contrast outer crescent rim + primary forward shock-crescent
    ctx.strokeStyle = noWhite ? '#05010a' : 'rgba(6, 10, 24, 0.65)';
    ctx.lineWidth = Math.max(2.0, 6.2 * (1 - prog * 0.45));
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4 + prog * 6, 0, burstR, -1.06, 1.06);
    ctx.stroke();

    ctx.strokeStyle = prim;
    ctx.lineWidth = Math.max(1.4, 3.6 * (1 - prog * 0.45));
    ctx.stroke();

    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(0.9, 1.8 * (1 - prog * 0.45));
    ctx.beginPath();
    ctx.arc(-1 + prog * 8, 0, burstR * 0.82, -0.85, 0.85);
    ctx.stroke();

    // 2. Expanding Launch Focus Seal (angular diamond/hex when noWhite, tilted ellipse otherwise)
    ctx.save();
    ctx.translate(prog * 3, 0);
    ctx.strokeStyle = sec;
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

    // 3. Forward directional sonic chevron + radiating crystal shards
    ctx.strokeStyle = sec;
    ctx.lineWidth = Math.max(0.9, 2.0 * (1 - prog * 0.48));
    ctx.beginPath();
    ctx.moveTo(prog * 8 - 4, -burstR * 0.55);
    ctx.lineTo(prog * 14 + 5, 0);
    ctx.lineTo(prog * 8 - 4, burstR * 0.55);
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4;
      render3DCrystalParticle(
        ctx,
        prog * 6 + Math.cos(a) * burstR,
        Math.sin(a) * burstR,
        2.3 * (1 - prog * 0.4),
        worldTime,
        i + prog * 3,
        i % 2 === 0 ? sec : prim,
        noWhite
      );
    }
  } else if (fx.kind === 'shield_appear' || fx.kind === 'shield_break') {
    const isBreak = fx.kind === 'shield_break';
    const rad = isBreak ? r * (0.7 + prog * 0.8) : r * Math.min(1, 0.25 + prog * 0.9);
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = isBreak ? 1 - prog : 0.85;
    ctx.strokeStyle = isBreak ? '#fde047' : noWhite ? '#fb923c' : '#67e8f9';
    ctx.lineWidth = 2.2;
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
      render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad * 0.68, 2.2, worldTime, i, noWhite ? '#fb923c' : '#a5f3fc', noWhite);
    }
  } else if (fx.kind === 'shadow_step_trail') {
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = (1 - prog) * 0.75;
    ctx.fillStyle = noWhite ? '#f43f5e' : '#38bdf8';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    render3DCrystalParticle(ctx, -fx.facing * 4, 0, 2.4, worldTime, prog * 3, noWhite ? '#fb923c' : '#a5f3fc', noWhite);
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
    novaGrad.addColorStop(0.28, noWhite ? '#f97316' : '#fde047');
    novaGrad.addColorStop(0.62, noWhite ? 'rgba(225, 29, 72, 0.72)' : 'rgba(56, 189, 248, 0.72)');
    novaGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = novaGrad;
    ctx.beginPath();
    ctx.arc(0, 0, novaR, 0, Math.PI * 2);
    ctx.fill();

    // Dual counter-rotating tilted 2.5D octagram magic rings (angular octagons in Hell!)
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.rotate((ring === 0 ? 1 : -1) * (worldTime * 4.2 + prog * 3.1));
      const rr = (18 + explodeT * 28) * (ring === 0 ? 1 : 0.72);
      ctx.strokeStyle = ring === 0 ? (noWhite ? '#f43f5e' : '#67e8f9') : '#fbbf24';
      ctx.lineWidth = 1.8 * (1 - vanishT * 0.6);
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
          k % 2 === 0 ? '#fbbf24' : noWhite ? '#f43f5e' : '#67e8f9',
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
      // Phase 3: Clean Bilateral Dissolve from BOTH sides ("2 ta tomondan yo'q bo'lsin")
      const vp = Math.max(0, Math.min(1, (prog - 0.56) / 0.44));
      const easeIn = vp * vp;
      // Inner edge sweeps outward toward vanishing point while outer edge pinches slightly inward
      startX = 4 + (maxLen * 0.86) * easeIn;
      endX = maxLen * (1 - vp * 0.14);
      thickness = Math.max(0.05, 1.05 * (1 - Math.pow(vp, 0.85)));
      alpha = Math.max(0, 1 - Math.pow(vp, 1.25));
    }

    const span = Math.max(2, endX - startX);
    const halfH = (maxH * 0.5) * thickness;
    ctx.globalAlpha = alpha;

    // 1. Wide Outer Prismatic Lance Cone
    const outerGrad = ctx.createLinearGradient(startX, -halfH, endX, halfH);
    if (noWhite) {
      outerGrad.addColorStop(0, 'rgba(159, 18, 57, 0.25)');
      outerGrad.addColorStop(0.28, 'rgba(225, 29, 72, 0.85)');
      outerGrad.addColorStop(0.75, 'rgba(147, 51, 234, 0.9)');
      outerGrad.addColorStop(1, 'rgba(249, 115, 22, 0.96)');
    } else {
      outerGrad.addColorStop(0, 'rgba(56, 189, 248, 0.2)');
      outerGrad.addColorStop(0.28, 'rgba(56, 189, 248, 0.85)');
      outerGrad.addColorStop(0.75, 'rgba(103, 232, 249, 0.92)');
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
    ctx.fillStyle = noWhite ? '#1f0314' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(startX, -coreH * 0.4);
    ctx.lineTo(endX - 4, -coreH);
    ctx.lineTo(endX + 8 * thickness, 0);
    ctx.lineTo(endX - 4, coreH);
    ctx.lineTo(startX, coreH * 0.4);
    ctx.closePath();
    ctx.fill();

    // 3. Advancing Curved Razor Crescent Warhead at front tip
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
      ctx.ellipse(rx, 0, 3.2, Math.max(2, halfH * 0.92), 0, 0, Math.PI * 2);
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
        p % 2 === 0 ? '#fbbf24' : noWhite ? '#f43f5e' : '#67e8f9',
        noWhite
      );
    }
  } else if (fx.kind === 'finisher_nova_beam') {
    // Immortal / Divine Nova Beam Finisher: Expanding plasma lance + twin concentric shock arcs + star flares
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = prog > 0.65 ? (prog - 0.65) / 0.35 : 0;
    ctx.globalAlpha = Math.max(0, 1 - fadeOut);
    const prim = fx.tint ?? (noWhite ? '#e11d48' : '#38bdf8');
    const sec = fx.accentTint ?? (noWhite ? '#fb923c' : '#fde047');
    const len = Math.max(85, fx.w) * (0.45 + Math.min(1, prog * 1.45) * 0.72);
    const halfH = Math.max(18, fx.h * 0.46) * Math.sin(Math.min(1, prog * 1.1) * Math.PI);

    const beamG = ctx.createLinearGradient(-16, 0, len, 0);
    beamG.addColorStop(0, `${prim}20`);
    beamG.addColorStop(0.28, prim);
    beamG.addColorStop(0.82, sec);
    beamG.addColorStop(1, noWhite ? '#fb923c' : '#ffffff');
    ctx.fillStyle = beamG;
    ctx.beginPath();
    ctx.moveTo(-18, -halfH * 0.4);
    ctx.quadraticCurveTo(len * 0.45, -halfH, len + 12, 0);
    ctx.quadraticCurveTo(len * 0.45, halfH, -18, halfH * 0.4);
    ctx.closePath();
    ctx.fill();

    // Inner bright spear spine
    ctx.fillStyle = noWhite ? '#fbbf24' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-10, -halfH * 0.18);
    ctx.lineTo(len + 16, 0);
    ctx.lineTo(-10, halfH * 0.18);
    ctx.closePath();
    ctx.fill();

    // Multi-layered curved crescent wavefronts
    for (let c = 0; c < 3; c++) {
      const cxOff = len * (0.42 + c * 0.25);
      const rad = Math.max(8, halfH * (1.28 - c * 0.18));
      ctx.strokeStyle = c % 2 === 0 ? sec : prim;
      ctx.lineWidth = Math.max(1.1, (3.8 - c * 0.8) * (1 - fadeOut));
      ctx.beginPath();
      ctx.arc(cxOff - 8, 0, rad, -1.05, 1.05);
      ctx.stroke();
    }

    for (let i = 0; i < 8; i++) {
      const px = len * (0.1 + (i / 8) * 0.92);
      const py = Math.sin(i * 1.7 + worldTime * 18) * halfH * 0.85;
      render3DCrystalParticle(ctx, px, py, 3.0 * (1 - fadeOut), worldTime * 1.6, i * 1.1, i % 2 === 0 ? sec : prim, noWhite);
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
    // Angel Q: Radiant Cathedral Crescent + Piercing Celestial Lance + 4-Point Star Flare & Feathers
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - prog * 0.85);
    ctx.globalAlpha = fadeOut;
    const span = r * (0.68 + prog * 0.78);

    // Outer celestial golden aura arc
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
    ctx.lineWidth = 8.5 * (1 - prog * 0.45);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-2, 0, span, -1.08, 1.08);
    ctx.stroke();

    // Primary luminous gold blade arc
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4.4 * (1 - prog * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, span * 0.96, -1.0, 1.0);
    ctx.stroke();

    // Crisp pearl-white leading edge
    ctx.strokeStyle = noWhite ? '#fef08a' : '#ffffff';
    ctx.lineWidth = 1.9 * (1 - prog * 0.4);
    ctx.beginPath();
    ctx.arc(4, 0, span * 0.88, -0.82, 0.82);
    ctx.stroke();

    // Smiting celestial spear lance beam forward
    const lanceGrad = ctx.createLinearGradient(-span * 0.35, 0, span * 1.28, 0);
    lanceGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
    lanceGrad.addColorStop(0.45, 'rgba(253, 224, 71, 0.85)');
    lanceGrad.addColorStop(0.82, '#fef9c3');
    lanceGrad.addColorStop(1, noWhite ? '#fde047' : '#ffffff');
    ctx.fillStyle = lanceGrad;
    ctx.beginPath();
    ctx.moveTo(-span * 0.3, -7.5 * (1 - prog * 0.45));
    ctx.lineTo(span * 1.28, 0);
    ctx.lineTo(-span * 0.3, 7.5 * (1 - prog * 0.45));
    ctx.closePath();
    ctx.fill();

    // 4-point star flare at lance apex
    const tipX = span * 1.08;
    const starS = (7 + Math.sin(prog * Math.PI) * 5) * (1 - prog * 0.4);
    ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tipX, -starS);
    ctx.lineTo(tipX + starS * 0.22, -starS * 0.22);
    ctx.lineTo(tipX + starS * 1.15, 0);
    ctx.lineTo(tipX + starS * 0.22, starS * 0.22);
    ctx.lineTo(tipX, starS);
    ctx.lineTo(tipX - starS * 0.22, starS * 0.22);
    ctx.lineTo(tipX - starS * 1.15, 0);
    ctx.lineTo(tipX - starS * 0.22, -starS * 0.22);
    ctx.closePath();
    ctx.fill();

    // Fluttering seraph feathers & golden crystals
    for (let i = 0; i < 6; i++) {
      const a = -0.82 + i * 0.33 + prog * 0.22;
      const fxP = Math.cos(a) * span * 0.92;
      const fyP = Math.sin(a) * span * 0.72;
      ctx.save();
      ctx.translate(fxP, fyP);
      ctx.rotate(a + 0.5);
      ctx.fillStyle = i % 2 === 0 ? '#fef9c3' : '#fde047';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.6 * (1 - prog * 0.4), 1.15, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      render3DCrystalParticle(ctx, fxP * 0.88, fyP * 0.9, 2.3 * (1 - prog * 0.5), worldTime, i * 1.1, '#fde047', noWhite);
    }
  } else if (fx.kind === 'angel_divine_shield') {
    // Angel F: Sacred Golden Hexagram Mandala + Rotating Cathedral Sigils & Ripple
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - prog);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.45 + prog * 1.15);

    const auraG = ctx.createRadialGradient(0, 0, rad * 0.2, 0, 0, rad);
    auraG.addColorStop(0, 'rgba(254, 249, 195, 0.32)');
    auraG.addColorStop(0.7, 'rgba(253, 224, 71, 0.16)');
    auraG.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = auraG;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 251, 235, 0.82)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.84, 0, Math.PI * 2);
    ctx.stroke();

    // Counter-rotating sacred triangles (hexagram seal)
    for (let tIdx = 0; tIdx < 2; tIdx++) {
      ctx.strokeStyle = tIdx === 0 ? '#fde047' : '#fffbeb';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = prog * (tIdx === 0 ? 2.4 : -2.4) + (i * Math.PI * 2) / 3 + tIdx * (Math.PI / 3);
        const px = Math.cos(a) * rad * 0.88;
        const py = Math.sin(a) * rad * 0.88;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = prog * 2.4 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * rad, Math.sin(a) * rad, 2.2 * fadeOut, worldTime, i, '#fde047', noWhite);
    }
  } else if (fx.kind === 'angel_holy_heal') {
    // Angel E: Cathedral Blessing Shaft + Spiraling Emerald/Gold Ribbons & Ascending Feathers
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, (1 - prog) * 0.96);
    ctx.globalAlpha = fadeOut;
    const pillarW = r * (0.98 - prog * 0.3);

    const pillarG = ctx.createLinearGradient(0, -r * 2.1, 0, r * 0.45);
    pillarG.addColorStop(0, 'rgba(253, 224, 71, 0)');
    pillarG.addColorStop(0.35, 'rgba(74, 222, 128, 0.28)');
    pillarG.addColorStop(0.75, 'rgba(253, 224, 71, 0.56)');
    pillarG.addColorStop(1, 'rgba(254, 249, 195, 0.72)');
    ctx.fillStyle = pillarG;
    ctx.fillRect(-pillarW * 0.52, -r * 1.9, pillarW * 1.04, r * 2.35);

    // Core beam shaft
    ctx.fillStyle = 'rgba(255, 251, 235, 0.35)';
    ctx.fillRect(-pillarW * 0.16, -r * 1.85, pillarW * 0.32, r * 2.2);

    // Double ascending blessing rings
    for (let ring = 0; ring < 2; ring++) {
      const ry = r * 0.28 - prog * (28 + ring * 18);
      const rw = pillarW * (0.68 - ring * 0.14);
      ctx.strokeStyle = ring === 0 ? '#fde047' : '#4ade80';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(0, ry, rw, rw * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Spiraling feathers & healing crystals
    for (let i = 0; i < 8; i++) {
      const ang = worldTime * 5 + i * 0.85 + prog * 4;
      const py = r * 0.35 - prog * 54 - i * 4.2;
      const px = Math.cos(ang) * pillarW * 0.52;
      ctx.fillStyle = i % 2 === 0 ? '#fef9c3' : '#86efac';
      ctx.beginPath();
      ctx.ellipse(px, py, 2.8, 1.0, ang, 0, Math.PI * 2);
      ctx.fill();
      render3DCrystalParticle(ctx, px, py - 2, 2.1 * (1 - prog * 0.6), worldTime, i, i % 2 === 0 ? '#4ade80' : '#fde047', noWhite);
    }
  } else if (fx.kind === 'angel_grace_ult') {
    // Angel R ULT: Heaven-Splitting Seraph Ascension Beam, Unfurling 6-Plume Light Wings & Star Flare
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - Math.max(0, prog - 0.65) / 0.35);
    ctx.globalAlpha = fadeOut;
    const beamR = r * (0.85 + Math.sin(prog * Math.PI) * 0.72);

    const colGrad = ctx.createLinearGradient(-beamR, 0, beamR, 0);
    colGrad.addColorStop(0, 'rgba(251, 191, 36, 0)');
    colGrad.addColorStop(0.24, 'rgba(253, 224, 71, 0.52)');
    colGrad.addColorStop(0.5, noWhite ? '#fef08a' : '#ffffff');
    colGrad.addColorStop(0.76, 'rgba(253, 224, 71, 0.52)');
    colGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
    ctx.fillStyle = colGrad;
    ctx.fillRect(-beamR, -r * 3.1, beamR * 2, r * 3.8);

    // Expanding concentric celestial floor rings
    for (let ring = 0; ring < 3; ring++) {
      const rr = r * (0.52 + prog * (1.28 + ring * 0.44));
      ctx.strokeStyle = ring === 1 ? '#ffffff' : '#fde047';
      ctx.lineWidth = (2.8 - ring * 0.4) * fadeOut;
      ctx.beginPath();
      ctx.ellipse(0, 6, rr, rr * 0.3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Grand multi-feather Seraph Wings unfurling from center
    for (const s of [-1, 1] as const) {
      for (let f = 0; f < 4; f++) {
        const len = r * (1.1 + f * 0.16 + prog * 0.75);
        const angle = s * (0.28 + f * 0.24);
        ctx.save();
        ctx.translate(s * 6, -4);
        ctx.rotate(-angle * 0.45);
        ctx.fillStyle = f % 2 === 0 ? 'rgba(254, 249, 195, 0.82)' : 'rgba(253, 224, 71, 0.65)';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(s * len * 0.55, -len * 0.55, s * len, -len * 0.22);
        ctx.quadraticCurveTo(s * len * 0.65, 6, 0, 5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Radiant 4-point celestial crown flare overhead
    const starY = -r * 0.9;
    const starSz = r * (0.55 + Math.sin(prog * Math.PI) * 0.25);
    ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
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
  } else if (fx.kind === 'demon_slash_wave') {
    // Demon Q: Triple Jagged Obsidian-Crimson Claw Rip + Magma Sparks & Ember Wake
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0, 1 - prog * 0.84);
    const rad = r * (0.64 + prog * 0.78);

    // Dark abyssal smoke sweep backing
    ctx.strokeStyle = 'rgba(10, 2, 8, 0.86)';
    ctx.lineWidth = 11.5 * (1 - prog * 0.35);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-2, 0, rad * 0.96, -1.08, 1.08);
    ctx.stroke();

    for (let c = -1; c <= 1; c++) {
      ctx.save();
      ctx.rotate(c * 0.31);
      ctx.strokeStyle = '#090205';
      ctx.lineWidth = 6.6 * (1 - prog * 0.42);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, c * 4.5, rad, -0.98, 0.98);
      ctx.stroke();
      ctx.strokeStyle = c === 0 ? '#f97316' : '#e11d48';
      ctx.lineWidth = 3.3 * (1 - prog * 0.42);
      ctx.stroke();
      ctx.strokeStyle = c === 0 ? '#fbbf24' : '#fb7185';
      ctx.lineWidth = 1.3 * (1 - prog * 0.45);
      ctx.stroke();
      ctx.restore();
    }

    for (let i = 0; i < 6; i++) {
      const a = -0.85 + i * 0.34 + prog * 0.4;
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.95, Math.sin(a) * rad * 0.72, 2.5 * (1 - prog * 0.5), worldTime, i, i % 2 === 0 ? '#f97316' : '#e11d48', true);
    }
  } else if (fx.kind === 'demon_hellfire_erupt') {
    // Demon F: Fractured Abyssal Lava Fissure + 7 Volumetric 3D Basalt Magma Spikes
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = Math.max(0, 1 - Math.max(0, prog - 0.55) / 0.45);
    ctx.globalAlpha = fadeOut;
    const span = r * (0.76 + prog * 0.6);

    // Jagged obsidian magma crater base
    ctx.fillStyle = '#0c0206';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? span * 1.18 : span * 0.76;
      const px = Math.cos(a) * rad;
      const py = 10 + Math.sin(a) * rad * 0.25;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.4 * fadeOut;
    ctx.stroke();

    // 7 surging 3D magma spikes
    for (let k = -3; k <= 3; k++) {
      const sx = k * (span * 0.26);
      const sh = (span * 1.08 - Math.abs(k) * 5.2) * Math.sin(Math.min(1, prog * 1.38) * Math.PI);
      if (sh > 3) {
        render3DSpikePyramid(ctx, sx, 10, 5.4, sh, k === 0 ? '#fbbf24' : '#f97316', '#e11d48', '#140307', true);
      }
    }

    // Rising magma shards
    for (let i = 0; i < 5; i++) {
      const px = (i - 2) * span * 0.34;
      const py = 4 - prog * (28 + (i % 2) * 14);
      render3DCrystalParticle(ctx, px, py, 2.4 * fadeOut, worldTime, i * 1.3, i % 2 === 0 ? '#fbbf24' : '#e11d48', true);
    }
  } else if (fx.kind === 'demon_shadow_dash_fx') {
    // Demon E: Blood-Crimson Blitz Ribbon + Sweeping Demon Wing Wake & Fang Chevrons
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0, 1 - prog);
    ctx.fillStyle = 'rgba(10, 2, 6, 0.78)';
    ctx.beginPath();
    ctx.moveTo(r * 1.22, 0);
    ctx.lineTo(-r * 1.28, -r * 0.42);
    ctx.lineTo(-r * 0.82, 0);
    ctx.lineTo(-r * 1.28, r * 0.42);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#be123c';
    ctx.lineWidth = 4.4 * (1 - prog * 0.55);
    ctx.beginPath();
    ctx.moveTo(-r * 1.25, 0);
    ctx.lineTo(r * 1.15, 0);
    ctx.stroke();

    // Twin fiery fangs
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2.0;
    for (let f = 0; f < 3; f++) {
      const fxX = -r * 0.65 + f * r * 0.58;
      ctx.beginPath();
      ctx.moveTo(fxX - 8, -7);
      ctx.lineTo(fxX + 6, 0);
      ctx.lineTo(fxX - 8, 7);
      ctx.stroke();
    }
  } else if (fx.kind === 'demon_form_ult') {
    // Demon R ULT: Abyssal Inferno Demon-Lord Cataclysm + Blood Moon & Horned Crown Aura
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = Math.max(0, 1 - Math.max(0, prog - 0.62) / 0.38);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.72 + prog * 1.32);

    // Blood-moon halo behind
    const moonG = ctx.createRadialGradient(0, -r * 0.35, 3, 0, -r * 0.35, rad * 0.72);
    moonG.addColorStop(0, 'rgba(225, 29, 72, 0.72)');
    moonG.addColorStop(0.55, 'rgba(159, 18, 57, 0.4)');
    moonG.addColorStop(1, 'rgba(10, 2, 5, 0)');
    ctx.fillStyle = moonG;
    ctx.beginPath();
    ctx.arc(0, -r * 0.35, rad * 0.72, 0, Math.PI * 2);
    ctx.fill();

    // Jagged 12-point obsidian-crimson demon rupture
    ctx.fillStyle = '#090205';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + prog * 0.65;
      const rr = i % 2 === 0 ? rad : rad * 0.54;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr * 0.52 + 8;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 3.4;
    ctx.stroke();

    // Serrated bat-wing shock silhouettes
    for (const s of [-1, 1] as const) {
      ctx.fillStyle = 'rgba(15, 3, 8, 0.88)';
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(s * 5, -6);
      ctx.lineTo(s * rad * 0.98, -r * 1.15);
      ctx.lineTo(s * rad * 0.72, -r * 0.25);
      ctx.lineTo(s * rad * 0.88, r * 0.12);
      ctx.lineTo(s * 12, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    for (let k = -3; k <= 3; k++) {
      const sh = (rad * 0.88 - Math.abs(k) * 6.5) * Math.sin(Math.min(1, prog * 1.32) * Math.PI);
      if (sh > 4) {
        render3DSpikePyramid(ctx, k * 13, 10, 5.4, sh, k === 0 ? '#fbbf24' : '#f97316', '#e11d48', '#140307', true);
      }
    }
  } else if (fx.kind === 'hybrid_dual_strike') {
    // Hybrid Q: Intersecting Celestial Gold & Abyssal Violet Twin Blades + Yin-Yang Core Flash
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.max(0, 1 - prog * 0.84);
    const span = r * (0.66 + prog * 0.78);
    for (const s of [-1, 1] as const) {
      ctx.save();
      ctx.rotate(s * 0.52);
      ctx.strokeStyle = s === -1 ? 'rgba(253, 224, 71, 0.45)' : 'rgba(168, 85, 247, 0.45)';
      ctx.lineWidth = 8.2 * (1 - prog * 0.4);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, span, -1.04, 1.04);
      ctx.stroke();

      ctx.strokeStyle = s === -1 ? '#fde047' : '#a855f7';
      ctx.lineWidth = 4.4 * (1 - prog * 0.45);
      ctx.stroke();

      ctx.strokeStyle = noWhite ? '#fef08a' : '#ffffff';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(3, 0, span * 0.88, -0.8, 0.8);
      ctx.stroke();
      ctx.restore();
    }
    // Central dual-polarity diamond spark
    for (let i = 0; i < 6; i++) {
      const a = -0.75 + i * 0.3;
      render3DCrystalParticle(ctx, Math.cos(a) * span * 0.86, Math.sin(a) * span * 0.72, 2.3 * (1 - prog * 0.5), worldTime, i, i % 2 === 0 ? '#fde047' : '#c084fc', noWhite);
    }
  } else if (fx.kind === 'hybrid_fusion_shield') {
    // Hybrid F: Rotating Split Gold/Violet Yin-Yang Barrier Mandala + Polarity Orbs
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - prog);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.5 + prog * 1.02);

    ctx.lineWidth = 3.2;
    ctx.strokeStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(0, 0, rad, prog * 3.4, prog * 3.4 + Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(0, 0, rad, prog * 3.4 + Math.PI, prog * 3.4 + Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.76, 0, Math.PI * 2);
    ctx.stroke();

    for (const s of [-1, 1] as const) {
      const oa = prog * 4.5 + (s === 1 ? 0 : Math.PI);
      render3DCrystalParticle(ctx, Math.cos(oa) * rad, Math.sin(oa) * rad, 3.0 * fadeOut, worldTime, s, s === 1 ? '#fde047' : '#c084fc', noWhite);
    }
  } else if (fx.kind === 'hybrid_balance_aura') {
    // Hybrid E: Yin-Yang Ground Sigil + Ascending Gold & Violet Spiral Ribbons
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - prog);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.62 + prog * 0.88);

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 4, rad, rad * 0.34, 0, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#a855f7';
    ctx.beginPath();
    ctx.ellipse(0, 4, rad, rad * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 4 - prog * 24, rad * 0.72, rad * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();

    for (let i = 0; i < 8; i++) {
      const a = prog * 5.8 + i * 0.78;
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.72, Math.sin(a) * rad * 0.28 - prog * 34 - i * 2.5, 2.5 * fadeOut, worldTime, i, i % 2 === 0 ? '#fde047' : '#c084fc', noWhite);
    }
  } else if (fx.kind === 'hybrid_fusion_blast_ult') {
    // Hybrid R ULT: Colossal Yin-Yang Orbital Cannon Beam + Dual-Polarity Nova Rings
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const fadeOut = Math.max(0, 1 - Math.max(0, prog - 0.65) / 0.35);
    ctx.globalAlpha = fadeOut;
    const beamH = Math.max(10, fx.h * (1.06 - prog * 0.42));

    const grad = ctx.createLinearGradient(0, -beamH * 0.5, 0, beamH * 0.5);
    grad.addColorStop(0, 'rgba(168, 85, 247, 0)');
    grad.addColorStop(0.22, '#9333ea');
    grad.addColorStop(0.5, noWhite ? '#fef08a' : '#ffffff');
    grad.addColorStop(0.78, '#facc15');
    grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-fx.w * 0.5, -beamH * 0.5, fx.w, beamH);

    // Core hyper-laser stripe
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.fillRect(-fx.w * 0.5, -beamH * 0.14, fx.w, beamH * 0.28);

    // Yin-Yang spinning muzzle seal at emitter
    ctx.save();
    ctx.translate(-fx.w * 0.46, 0);
    ctx.rotate(prog * 7.5);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.6 * fadeOut;
    ctx.beginPath();
    ctx.arc(0, 0, beamH * 0.48, 0, Math.PI);
    ctx.stroke();
    ctx.strokeStyle = '#c084fc';
    ctx.beginPath();
    ctx.arc(0, 0, beamH * 0.48, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Split gold/purple shock rings pulsing along the orbital blast
    for (let k = -2; k <= 2; k++) {
      const ox = k * (fx.w * 0.2) + ((prog * 36) % 24);
      ctx.strokeStyle = k % 2 === 0 ? '#fde047' : '#e879f9';
      ctx.lineWidth = 2.2 * fadeOut;
      ctx.beginPath();
      ctx.ellipse(ox, 0, 6.5, beamH * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (fx.kind === 'shadow_strike_slash') {
    // Shadow Q: Razor Abyssal Void Tear + Electric Violet Edge + Cyan Spatial Glint & Echoes
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = Math.max(0, 1 - prog * 0.84);
    const rad = r * (0.68 + prog * 0.78);

    // Outer echo tear
    ctx.strokeStyle = 'rgba(139, 92, 246, 0.48)';
    ctx.lineWidth = 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(4, 0, rad * 1.12, -0.96, 0.96);
    ctx.stroke();

    // Pitch-black abyssal void cleave
    ctx.strokeStyle = '#05020d';
    ctx.lineWidth = 8.4 * (1 - prog * 0.42);
    ctx.beginPath();
    ctx.arc(0, 0, rad, -1.08, 1.08);
    ctx.stroke();

    ctx.strokeStyle = '#8b5cf6';
    ctx.lineWidth = 3.8 * (1 - prog * 0.45);
    ctx.stroke();

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(3, 0, rad * 0.88, -0.84, 0.84);
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const a = -0.8 + i * 0.4 + prog * 0.35;
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.92, Math.sin(a) * rad * 0.75, 2.3 * (1 - prog * 0.5), worldTime, i, i % 2 === 0 ? '#a855f7' : '#67e8f9', true);
    }
  } else if (fx.kind === 'shadow_void_touch') {
    // Shadow F: Articulated Abyssal Chains with Glowing Sickle Heads Tightening Around Eclipse Core
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = Math.max(0, 1 - prog);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.94 - prog * 0.3);

    for (let i = 0; i < 6; i++) {
      const a = prog * 2.3 + (i * Math.PI) / 3;
      const ox = Math.cos(a) * rad * 1.45;
      const oy = Math.sin(a) * rad * 1.45;
      ctx.strokeStyle = '#1e0b36';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(ox, oy);
      ctx.lineTo(Math.cos(a) * 4, Math.sin(a) * 4);
      ctx.stroke();

      ctx.strokeStyle = i % 2 === 0 ? '#8b5cf6' : '#a855f7';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.8;
      ctx.stroke();
      ctx.setLineDash([]);

      // Sickle tip glint
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(Math.cos(a) * rad * 0.55, Math.sin(a) * rad * 0.55, 2.0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Central abyssal eclipse eye sigil
    ctx.fillStyle = 'rgba(5, 2, 14, 0.9)';
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e879f9';
    ctx.lineWidth = 1.7;
    ctx.stroke();

    // Glowing cyan slit eye
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.ellipse(0, 0, rad * 0.24, rad * 0.1, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (fx.kind === 'shadow_step_warp') {
    // Shadow E: Eclipse Spatial Rift Implosion + Swirling Event-Horizon Rings & Void Shards
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = Math.max(0, 1 - prog);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.42 + prog * 1.12);

    const vGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, rad);
    vGrad.addColorStop(0, '#04020a');
    vGrad.addColorStop(0.55, 'rgba(91, 33, 182, 0.72)');
    vGrad.addColorStop(0.85, 'rgba(168, 85, 247, 0.42)');
    vGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = vGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    for (let ring = 0; ring < 2; ring++) {
      ctx.strokeStyle = ring === 0 ? '#67e8f9' : '#c084fc';
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.ellipse(0, 0, rad * (0.94 - ring * 0.22), rad * (0.38 + ring * 0.1), prog * (ring === 0 ? 3.2 : -2.6), 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let i = 0; i < 6; i++) {
      const a = prog * 4 + (i * Math.PI) / 3;
      render3DCrystalParticle(ctx, Math.cos(a) * rad * 0.85, Math.sin(a) * rad * 0.65, 2.2 * fadeOut, worldTime, i, i % 2 === 0 ? '#c084fc' : '#67e8f9', true);
    }
  } else if (fx.kind === 'shadow_domain_ult') {
    // Shadow R ULT: Colossal Eclipse Void Domain + Eclipsed Moon & Crisscrossing Spatial Cuts
    ctx.globalCompositeOperation = 'source-over';
    const fadeOut = Math.max(0, 1 - Math.max(0, prog - 0.65) / 0.35);
    ctx.globalAlpha = fadeOut;
    const rad = r * (0.58 + prog * 1.42);

    const dGrad = ctx.createRadialGradient(0, 0, rad * 0.12, 0, 0, rad);
    dGrad.addColorStop(0, 'rgba(4, 1, 12, 0.94)');
    dGrad.addColorStop(0.6, 'rgba(76, 29, 149, 0.64)');
    dGrad.addColorStop(0.9, 'rgba(168, 85, 247, 0.88)');
    dGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
    ctx.fillStyle = dGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    // Floating eclipsed void sun inside domain
    ctx.fillStyle = '#03010a';
    ctx.beginPath();
    ctx.arc(0, -rad * 0.28, rad * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.0 * fadeOut;
    ctx.stroke();

    // Crisscrossing eclipse dimensional cuts
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 6 + prog * 0.85;
      ctx.strokeStyle = i % 2 === 0 ? '#e879f9' : '#67e8f9';
      ctx.lineWidth = (i % 2 === 0 ? 2.8 : 1.7) * fadeOut;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * -rad * 0.92, Math.sin(a) * -rad * 0.92);
      ctx.lineTo(Math.cos(a) * rad * 0.92, Math.sin(a) * rad * 0.92);
      ctx.stroke();
    }

    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2.0 * fadeOut;
    ctx.beginPath();
    ctx.arc(0, 0, rad * 0.95, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    // aether_beam_start / aether_beam_loop / aether_beam_end
    const beamH = Math.max(5, fx.h * (fx.kind === 'aether_beam_end' ? 1 - prog : 0.72 + Math.sin(worldTime * 30) * 0.14));
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = fx.kind === 'aether_beam_end' ? 1 - prog : 0.95;

    const beamGrad = ctx.createLinearGradient(0, -beamH * 0.5, 0, beamH * 0.5);
    beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
    beamGrad.addColorStop(0.25, noWhite ? '#f97316' : '#38bdf8');
    beamGrad.addColorStop(0.5, noWhite ? '#fde047' : '#ffffff');
    beamGrad.addColorStop(0.75, noWhite ? '#fb7185' : '#67e8f9');
    beamGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-fx.w * 0.5, -beamH * 0.5, fx.w, beamH);

    // 2.5D Rotating Energy Rings along beam axis
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    for (let k = -1; k <= 1; k++) {
      ctx.beginPath();
      ctx.ellipse(k * (fx.w * 0.28), 0, 3.5, beamH * 0.56, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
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
