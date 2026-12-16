import { render3DCrystalParticle, render3DFacetedProjectile, render3DSpikePyramid } from './objects3d';
import { renderSword3DInWorld } from './sword3dMesh';
import type { SwordChoreographyProfile, SwordSparkShape } from './swordChoreography';
import type { SwordAbilityKind, SwordDef } from './swords';
import type { Projectile, SwordAttackStyle } from './types';

function drawTipStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  outerCol: string,
  innerCol: string,
  noWhite: boolean
): void {
  ctx.save();
  ctx.translate(x, y);
  if (!noWhite) {
    const g = ctx.createRadialGradient(0, 0, 0.2, 0, 0, size * 1.45);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.45, outerCol);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, size * 1.45, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = outerCol;
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.22, -size * 0.22);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * 0.22, size * 0.22);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.22, size * 0.22);
  ctx.lineTo(-size, 0);
  ctx.lineTo(-size * 0.22, -size * 0.22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = noWhite ? '#fde047' : innerCol;
  ctx.beginPath();
  ctx.moveTo(0, -size * 0.48);
  ctx.lineTo(size * 0.48, 0);
  ctx.lineTo(0, size * 0.48);
  ctx.lineTo(-size * 0.48, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderChoreoSpark(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  phase: number,
  rot: number,
  color: string,
  shape: SwordSparkShape,
  noWhite: boolean
): void {
  if (shape === 'spike') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    render3DSpikePyramid(ctx, 0, size * 0.6, size * 0.65, size * 2.1, color, noWhite ? '#fb923c' : '#fde047', '#07020e', noWhite);
    ctx.restore();
    return;
  }
  if (shape === 'orb') {
    ctx.save();
    const r = Math.max(1.2, size * 1.05);
    const g = ctx.createRadialGradient(x, y, 0.2, x, y, r * 1.6);
    g.addColorStop(0, noWhite ? '#fde047' : '#ffffff');
    g.addColorStop(0.45, color);
    g.addColorStop(0.8, noWhite ? 'rgba(244,63,94,0.42)' : 'rgba(103,232,249,0.42)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.6, 0, Math.PI * 2);
    ctx.fill();
    drawTipStarGlint(ctx, x, y, r * 0.72, color, '#ffffff', noWhite);
    ctx.restore();
    return;
  }
  if (shape === 'feather') {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot + Math.sin(phase) * 0.25);
    const fg = ctx.createLinearGradient(-size * 1.6, 0, size * 1.9, 0);
    fg.addColorStop(0, color);
    fg.addColorStop(0.65, noWhite ? '#fb923c' : '#e0f2fe');
    fg.addColorStop(1, noWhite ? '#fde047' : '#ffffff');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(size * 2.0, 0);
    ctx.quadraticCurveTo(0, -size * 0.9, -size * 1.6, 0);
    ctx.quadraticCurveTo(0, size * 0.9, size * 2.0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }
  if (!noWhite) {
    ctx.save();
    const hr = Math.max(1.8, size * 1.45);
    const g = ctx.createRadialGradient(x, y, 0.2, x, y, hr);
    g.addColorStop(0, `${color}aa`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, hr, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  render3DCrystalParticle(ctx, x, y, size, phase, rot, color, noWhite);
}

/**
 * Renders the equipped sword inside the gameplay world using genuine 3D projected,
 * Z-sorted, specular-shaded polygon meshes calibrated harmoniously to Hero Kael.
 */
export function renderSwordInWorldHD(
  ctx: CanvasRenderingContext2D,
  sword: SwordDef,
  handX: number,
  handY: number,
  angle: number,
  worldTime: number,
  attacking: boolean,
  facing: 1 | -1 = 1,
  attackStyle?: SwordAttackStyle,
  swingProg = 0
): void {
  renderSword3DInWorld(ctx, sword, handX, handY, angle, worldTime, attacking, facing, attackStyle, swingProg);
}

/**
 * Draws a sword-tailored 2.5D/3D beveled slash ribbon matching each sword's bespoke
 * combat choreography, trail motif, tilt plane, and spark geometry.
 */
export function renderSwordSwingTrailHD(
  ctx: CanvasRenderingContext2D,
  sword: SwordDef,
  cx: number,
  cy: number,
  facing: 1 | -1,
  swingProg: number,
  comboStep: 0 | 1 | 2 | 3,
  attackStyle?: SwordAttackStyle,
  choreo?: SwordChoreographyProfile
): void {
  const style: SwordAttackStyle =
    attackStyle ??
    (comboStep === 1
      ? 'upper_leap'
      : comboStep === 2
      ? 'spin_whirl'
      : comboStep === 3
      ? 'heavy_cleave'
      : 'slash_sweep');

  const reachScale =
    style === 'combo_finisher'
      ? 1.78
      : style === 'heavy_cleave' || style === 'earthshaker_slam' || style === 'sky_drop_verdict'
      ? 1.36
      : style === 'polearm_sweep' || style === 'reaper_hook'
      ? 1.28
      : style === 'wave_cast'
      ? 1.22
      : style === 'spin_whirl' || style === 'air_spin' || style === 'acrobatic_flip'
      ? 1.22
      : style === 'blink_ambush' || style === 'upper_leap' || style === 'rising_backhand' || style === 'backstep_fang'
      ? 1.15
      : 1.08;
  const stageScale = 1 + comboStep * 0.06;
  const reach = (18.5 + Math.min(14.0, sword.reachBonus * 0.56)) * reachScale * stageScale;
  const alpha = Math.sin(Math.min(1, Math.max(0, swingProg)) * Math.PI);
  if (alpha <= 0.05) return;

  const isDemon = sword.rarity === 'demon';
  const isDivine = sword.rarity === 'divine';
  const isImmortal = sword.rarity === 'immortal';
  const mainCol = sword.glowColor;
  const secCol = sword.accentColor;
  const motif = choreo?.trailMotif ?? 'arc_razor';
  const tiltRad = choreo?.swingTiltRad ?? 0;
  const sparkShape: SwordSparkShape = choreo?.sparkShape ?? 'shard';

  // Special Style 0: G-Skill Wave Cast Muzzle Crescent, Launch Rune & Velocity Chevrons
  if (style === 'wave_cast') {
    const snap = Math.min(1, swingProg * 1.35);
    const arcR = reach * (0.72 + snap * 0.34);
    ctx.save();
    ctx.translate(cx + facing * (6 + snap * 8), cy - 1);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.16);

    // 1. Dark contrast outer crescent rim
    ctx.strokeStyle = isDemon ? '#05010a' : 'rgba(6, 10, 24, 0.72)';
    ctx.lineWidth = isDemon || isDivine || isImmortal ? 8.4 : 6.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4, 0, arcR, -1.08, 1.08);
    ctx.stroke();

    // 2. Primary multi-stop chromatic launch crescent
    const wGrad = ctx.createLinearGradient(-4, -arcR, -4, arcR);
    wGrad.addColorStop(0, secCol);
    wGrad.addColorStop(0.35, mainCol);
    wGrad.addColorStop(0.5, isDemon ? '#fde047' : '#ffffff');
    wGrad.addColorStop(0.65, mainCol);
    wGrad.addColorStop(1, isDemon ? '#c084fc' : '#e879f9');
    ctx.strokeStyle = wGrad;
    ctx.lineWidth = isDemon || isDivine || isImmortal ? 5.2 : 3.8;
    ctx.beginPath();
    ctx.arc(-4, 0, arcR, -1.04, 1.04);
    ctx.stroke();

    // 3. Bright razor inner edge
    ctx.strokeStyle = isDemon ? '#fde047' : sword.primaryColor;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-1.5, 0, arcR - 2.6, -0.84, 0.84);
    ctx.stroke();

    // 4. Twin directional forward sonic chevrons
    for (let c = 0; c < 2; c++) {
      const cxOff = 4 + snap * 10 + c * 7.5;
      const ch = (9.5 - c * 2.5) * (0.7 + snap * 0.45);
      ctx.strokeStyle = c === 0 ? secCol : mainCol;
      ctx.lineWidth = 2.2 - c * 0.55;
      ctx.beginPath();
      ctx.moveTo(cxOff - 6, -ch);
      ctx.quadraticCurveTo(cxOff + 4, 0, cxOff - 6, ch);
      ctx.stroke();
    }

    // 5. Launch Focus Rune Seal behind wave muzzle (diamond for Demon, ellipse for others)
    ctx.save();
    ctx.translate(2, 0);
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.5;
    ctx.globalAlpha = alpha * 0.82;
    const sealR = 8.5 + snap * 5.0;
    ctx.beginPath();
    if (isDemon) {
      ctx.moveTo(0, -sealR);
      ctx.lineTo(sealR * 0.65, 0);
      ctx.lineTo(0, sealR);
      ctx.lineTo(-sealR * 0.65, 0);
      ctx.closePath();
    } else {
      ctx.ellipse(0, 0, sealR * 0.42, sealR, 0, 0, Math.PI * 2);
    }
    ctx.stroke();
    ctx.restore();

    // 6. Sword-matched launch shards + muzzle star-flare along crescent horns
    drawTipStarGlint(ctx, -4 + arcR, 0, 4.8 * alpha, mainCol, secCol, isDemon);
    const waveCols = isDemon ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc'] : [mainCol, secCol, '#fde047', '#67e8f9', '#e879f9'];
    for (let i = 0; i < 7; i++) {
      const a = -0.9 + i * 0.3;
      const sx = -4 + Math.cos(a) * (arcR + 3.4);
      const sy = Math.sin(a) * (arcR + 3.4);
      renderChoreoSpark(ctx, sx, sy, 2.6 * alpha, swingProg * 5, a + 0.6, waveCols[i % waveCols.length], sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Apex 10+ Streak Combo Finisher Super-Trail (Immortal / Divine / Demon ONLY)
  if (style === 'combo_finisher') {
    const sweepRot = -0.35 + swingProg * 0.85;
    ctx.save();
    ctx.translate(cx + facing * 6, cy - 2);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.rotate(sweepRot);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.18);

    // 1. Dark sculpted 2.5D shadow rim for massive contrast
    ctx.strokeStyle = isDemon ? '#040108' : 'rgba(5, 8, 22, 0.72)';
    ctx.lineWidth = 11.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 2, reach, -1.65, 1.55);
    ctx.stroke();

    // 2. Primary colossal chromatic prism crescent ribbon
    const fGrad = ctx.createLinearGradient(0, -reach, 0, reach);
    fGrad.addColorStop(0, secCol);
    fGrad.addColorStop(0.32, mainCol);
    fGrad.addColorStop(0.52, isDemon ? '#fde047' : '#ffffff');
    fGrad.addColorStop(0.75, mainCol);
    fGrad.addColorStop(1, isDemon ? '#c084fc' : '#e879f9');
    ctx.strokeStyle = fGrad;
    ctx.lineWidth = 7.8;
    ctx.beginPath();
    ctx.arc(0, 0, reach, -1.6, 1.5);
    ctx.stroke();

    // 3. Secondary counter-ribbon & outer pressure wave
    ctx.strokeStyle = isDemon ? '#c084fc' : secCol;
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.arc(0, 0, reach + 5.8, -1.38, 1.65);
    ctx.stroke();

    ctx.strokeStyle = isDemon ? '#fb923c' : sword.primaryColor;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(2, 0, reach - 4.2, -1.45, 1.35);
    ctx.stroke();

    const finCols = isDemon ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc'] : ['#ffffff', mainCol, secCol, '#fde047', '#e879f9'];
    drawTipStarGlint(ctx, Math.cos(1.45) * reach, Math.sin(1.45) * reach, 5.6 * alpha, mainCol, secCol, isDemon);
    for (let i = 0; i < 11; i++) {
      const a = -1.45 + (i / 10) * 2.95;
      const sx = Math.cos(a) * (reach + (i % 2 === 0 ? 5.2 : -2.2));
      const sy = Math.sin(a) * (reach + (i % 2 === 0 ? 5.2 : -2.2));
      renderChoreoSpark(ctx, sx, sy, 3.2 * alpha, swingProg * 6, a + 1.2, finCols[i % finCols.length], sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Special Style 1: Belly-Impale Piercing Thrust Lance & Shock Brackets
  if (style === 'belly_impale' || style === 'aerial_skewer') {
    const ext = reach * (0.65 + Math.min(1, swingProg * 1.45) * 0.85);
    ctx.save();
    ctx.translate(cx + facing * 4, cy + (style === 'aerial_skewer' ? 3 : 1));
    if (facing === -1) ctx.scale(-1, 1);
    if (style === 'aerial_skewer') ctx.rotate(0.58);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.15);

    ctx.fillStyle = isDemon ? 'rgba(6, 2, 12, 0.88)' : 'rgba(6, 10, 24, 0.55)';
    ctx.beginPath();
    ctx.moveTo(-4, -5.5);
    ctx.lineTo(ext + 9, 0);
    ctx.lineTo(-4, 5.5);
    ctx.closePath();
    ctx.fill();

    const lanceG = ctx.createLinearGradient(-4, 0, ext + 12, 0);
    lanceG.addColorStop(0, `${mainCol}22`);
    lanceG.addColorStop(0.5, mainCol);
    lanceG.addColorStop(1, isDemon ? secCol : sword.primaryColor);
    ctx.fillStyle = lanceG;
    ctx.beginPath();
    ctx.moveTo(-2, -3.6);
    ctx.lineTo(ext + 12, 0);
    ctx.lineTo(-2, 3.6);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isDemon ? '#fb923c' : '#fde047';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-6, 0);
    ctx.lineTo(ext + 14, 0);
    ctx.stroke();

    for (let b = 0; b < 2; b++) {
      const bx = ext * (0.42 + b * 0.42);
      const bh = (8.5 - b * 2.2) * (0.7 + swingProg * 0.65);
      ctx.strokeStyle = b === 0 ? mainCol : secCol;
      ctx.lineWidth = 2.1 - b * 0.5;
      ctx.beginPath();
      ctx.moveTo(bx - 5.5, -bh);
      ctx.quadraticCurveTo(bx + 3.5, 0, bx - 5.5, bh);
      ctx.stroke();
    }

    for (let i = 0; i < 6; i++) {
      const sx = ext * (0.25 + i * 0.16);
      const sy = (i % 2 === 0 ? -1 : 1) * (2.5 + (i % 3) * 2.2);
      renderChoreoSpark(ctx, sx, sy, 2.4 * alpha, swingProg * 5, i * 1.1, i % 2 === 0 ? mainCol : secCol, sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Special Style 2: Katana Horizontal Iaijutsu Flash-Draw Band
  if (style === 'horizontal_iaijutsu') {
    const ext = reach * (0.9 + swingProg * 1.15);
    ctx.save();
    ctx.translate(cx + facing * 2, cy);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.rotate(tiltRad * 0.35);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.2);

    ctx.fillStyle = isDemon ? '#05010a' : 'rgba(6, 12, 28, 0.72)';
    ctx.fillRect(-12, -3.2, ext + 26, 6.4);

    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 3.2 * (1 - swingProg * 0.35);
    ctx.beginPath();
    ctx.moveTo(-14, 0);
    ctx.lineTo(ext + 18, 0);
    ctx.stroke();

    ctx.strokeStyle = isDemon ? secCol : sword.primaryColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -1.5);
    ctx.lineTo(ext + 22, 0.5);
    ctx.stroke();

    // Vertical katana space-slice glints along flash band
    for (let k = 0; k < 4; k++) {
      const kx = ext * (0.24 + k * 0.23);
      const kh = (8.5 - k * 1.2) * alpha;
      ctx.strokeStyle = k % 2 === 0 ? secCol : mainCol;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(kx - 2.5, -kh);
      ctx.lineTo(kx + 2.5, kh);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Special Style 3: Rapier/Estoc Triple Needle Thrust Flurry
  if (style === 'fencing_flurry') {
    const ext = reach * 1.28;
    ctx.save();
    ctx.translate(cx + facing * 5, cy);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.15);

    const offsets = [
      { y: -6.5, ang: -0.14, phase: 0 },
      { y: 0.5, ang: 0.02, phase: 0.25 },
      { y: 6.5, ang: 0.16, phase: 0.5 },
    ];
    for (let i = 0; i < offsets.length; i++) {
      const o = offsets[i];
      const pulse = 0.5 + 0.5 * Math.sin(swingProg * Math.PI * 3 + o.phase * Math.PI * 2);
      const len = ext * (0.65 + pulse * 0.48);
      ctx.save();
      ctx.translate(0, o.y);
      ctx.rotate(o.ang);
      ctx.strokeStyle = isDemon ? '#06020d' : 'rgba(5, 10, 24, 0.65)';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(-2, 0);
      ctx.lineTo(len, 0);
      ctx.stroke();

      ctx.strokeStyle = i === 1 ? secCol : mainCol;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(len + 3, 0);
      ctx.stroke();

      render3DCrystalParticle(ctx, len + 2, 0, 2.2 * alpha, swingProg * 6, i, i % 2 === 0 ? mainCol : secCol, isDemon);
      ctx.restore();
    }
    ctx.restore();
    return;
  }

  // Special Style 4: Corkscrew Drill Spiral Pierce
  if (style === 'corkscrew_pierce') {
    const ext = reach * (0.85 + swingProg * 0.9);
    ctx.save();
    ctx.translate(cx + facing * 4, cy);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.15);

    ctx.strokeStyle = isDemon ? '#06020d' : 'rgba(5, 10, 24, 0.65)';
    ctx.lineWidth = 5.4;
    ctx.beginPath();
    for (let s = 0; s <= 18; s++) {
      const f = s / 18;
      const sx = f * ext;
      const sy = Math.sin(f * Math.PI * 5 - swingProg * Math.PI * 8) * (7.5 * (1 - f * 0.65));
      if (s === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.stroke();

    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    ctx.strokeStyle = isDemon ? secCol : sword.primaryColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-2, 0);
    ctx.lineTo(ext + 10, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Special Style 5: Dual Criss-Cross X Laceration
  if (style === 'cross_x_rend') {
    const span = reach * 1.08;
    ctx.save();
    ctx.translate(cx + facing * 10, cy - 1);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.18);

    const arms = [-0.62, 0.62];
    for (let aIdx = 0; aIdx < arms.length; aIdx++) {
      ctx.save();
      ctx.rotate(arms[aIdx] + tiltRad * 0.25);
      ctx.strokeStyle = isDemon ? '#05010a' : 'rgba(5, 8, 22, 0.6)';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-span * 0.72, 0);
      ctx.lineTo(span * 0.92, 0);
      ctx.stroke();

      ctx.strokeStyle = aIdx === 0 ? mainCol : secCol;
      ctx.lineWidth = 3.0;
      ctx.stroke();

      ctx.strokeStyle = isDemon ? (sword.secondaryColor || '#fb923c') : sword.primaryColor;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.restore();
    }
    render3DCrystalParticle(ctx, 2, 0, 2.8 * alpha, swingProg * 5, 0.8, secCol, isDemon);
    ctx.restore();
    return;
  }

  // Special Style 6: Vertical Sky-Drop Verdict / Earthshaker Pillar Wedge
  if (style === 'sky_drop_verdict' || style === 'earthshaker_slam') {
    ctx.save();
    ctx.translate(cx + facing * 9, cy);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.16);

    const topY = style === 'sky_drop_verdict' ? -reach * 1.25 : -reach * 0.92;
    const botY = reach * 0.96;
    ctx.fillStyle = isDemon ? 'rgba(6, 2, 12, 0.85)' : 'rgba(6, 10, 24, 0.5)';
    ctx.beginPath();
    ctx.moveTo(-5, topY);
    ctx.lineTo(14, (topY + botY) * 0.45);
    ctx.lineTo(-2, botY);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 4.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, topY);
    ctx.quadraticCurveTo(15, 0, 2, botY);
    ctx.stroke();

    ctx.strokeStyle = isDemon ? secCol : sword.primaryColor;
    ctx.lineWidth = 2.0;
    ctx.stroke();

    // Ground tremor bracket at foot impact
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-16, botY - 2);
    ctx.quadraticCurveTo(4, botY - 9, 24, botY - 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // Special Style 7: Acrobatic Front-Flip Arc
  if (style === 'acrobatic_flip') {
    const flipRot = swingProg * Math.PI * 2;
    ctx.save();
    ctx.translate(cx + facing * 4, cy - 3);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.scale(0.86, 1.16);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.18);

    ctx.strokeStyle = isDemon ? '#06020d' : 'rgba(5, 8, 22, 0.58)';
    ctx.lineWidth = 6.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, reach * 0.96, flipRot - 2.25, flipRot + 0.72);
    ctx.stroke();

    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 3.8;
    ctx.stroke();

    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.arc(0, 0, reach * 0.78, flipRot - 1.7, flipRot + 0.55);
    ctx.stroke();

    ctx.globalAlpha = alpha * 0.65;
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(-2, 0, reach * 1.12, flipRot - 1.35, flipRot + 0.4);
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const a = flipRot + 0.45 - i * 0.38;
      renderChoreoSpark(ctx, Math.cos(a) * reach, Math.sin(a) * reach, 2.5 * alpha, swingProg * 5, a + 1.2, i % 2 === 0 ? mainCol : secCol, sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Special Style 8: 360° Whirlwind Spin Slash (Cyclone/Tempest swords ONLY)
  if (style === 'spin_whirl' || style === 'air_spin') {
    const spinRot = swingProg * Math.PI * 2;
    ctx.save();
    ctx.translate(cx, cy - 1);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.scale(1, 0.72);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';

    for (let layer = 0; layer < 2; layer++) {
      const a0 = spinRot + layer * Math.PI - 2.05;
      const a1 = a0 + 3.85;
      const rad = reach + (layer === 0 ? 2.2 : -3.2);

      ctx.globalAlpha = alpha * (isDemon ? 0.94 : 0.78);
      ctx.strokeStyle = isDemon ? '#06020d' : 'rgba(5, 8, 22, 0.58)';
      ctx.lineWidth = (isDemon ? 8.0 : 6.2) - layer * 1.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 1.8, rad, a0, a1);
      ctx.stroke();

      ctx.globalAlpha = alpha * (layer === 0 ? 0.96 : 0.82);
      ctx.strokeStyle = layer === 0 ? mainCol : secCol;
      ctx.lineWidth = (isDemon || isDivine || isImmortal ? 5.2 : 3.8) - layer * 1.0;
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a1);
      ctx.stroke();

      if (layer === 0) {
        ctx.strokeStyle = isDemon ? (sword.secondaryColor || '#fb923c') : sword.primaryColor;
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.arc(0, 0, rad - 2.2, a0 + 0.3, a1 - 0.12);
        ctx.stroke();
      }
    }

    // Outer razor cyclone wake
    ctx.globalAlpha = alpha * 0.56;
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, 0, reach + 7.2, spinRot - 0.8, spinRot + 2.5);
    ctx.stroke();

    const shardN = isDivine || isDemon || isImmortal ? 9 : 6;
    for (let i = 0; i < shardN; i++) {
      const a = spinRot + (i / shardN) * Math.PI * 2;
      const sx = Math.cos(a) * (reach + (i % 2 === 0 ? 4.4 : -2.2));
      const sy = Math.sin(a) * (reach + (i % 2 === 0 ? 4.4 : -2.2));
      renderChoreoSpark(ctx, sx, sy, 2.7 * alpha, swingProg * 6, a + 1.1, i % 2 === 0 ? mainCol : secCol, sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Special Style 9: Blink Ambush Dimensional Warp Ribbon & Dual Ambush Cuts
  if (style === 'blink_ambush') {
    const warpReach = reach * 1.14;
    ctx.save();
    ctx.translate(cx + facing * 6, cy - 1);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.16);

    // Shadow/astral warp streak behind ambush
    ctx.strokeStyle = isDemon ? '#05010a' : 'rgba(6, 10, 24, 0.7)';
    ctx.lineWidth = 7.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-warpReach * 0.9, 6);
    ctx.quadraticCurveTo(0, -10, warpReach, -4);
    ctx.stroke();

    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 3.6;
    ctx.stroke();

    // Twin slanted ambush cuts + diamond warp tear
    for (const ang of [-0.52, 0.42]) {
      ctx.save();
      ctx.rotate(ang);
      ctx.strokeStyle = ang < 0 ? secCol : mainCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-warpReach * 0.45, 0);
      ctx.lineTo(warpReach * 0.95, 0);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-8, -9);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-8, 9);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.stroke();

    for (let i = 0; i < 5; i++) {
      const px = -warpReach * 0.4 + i * (warpReach * 0.34);
      const py = Math.sin(i * 1.7 + swingProg * 6) * 6.5;
      renderChoreoSpark(ctx, px, py, 2.3 * alpha, swingProg * 5, i, i % 2 === 0 ? secCol : mainCol, sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  // Special Style 10: Backstep Fang Evasive Crescent + Counter-Pierce Needle
  if (style === 'backstep_fang') {
    const ext = reach * 1.15;
    ctx.save();
    ctx.translate(cx + facing * 4, cy);
    if (facing === -1) ctx.scale(-1, 1);
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, alpha * 1.14);

    // Recoil crescent arc
    ctx.strokeStyle = isDemon ? '#05010a' : 'rgba(6, 10, 24, 0.65)';
    ctx.lineWidth = 5.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-4, 0, reach * 0.72, -1.3, 1.0);
    ctx.stroke();

    ctx.strokeStyle = secCol;
    ctx.lineWidth = 2.6;
    ctx.stroke();

    // Forward snapping counter-fang needle
    const snap = Math.max(0, (swingProg - 0.18) / 0.82);
    if (snap > 0.05) {
      const fLen = ext * (0.45 + snap * 0.75);
      ctx.fillStyle = mainCol;
      ctx.beginPath();
      ctx.moveTo(-2, -3.2);
      ctx.lineTo(fLen, 0);
      ctx.lineTo(-2, 3.2);
      ctx.closePath();
      ctx.fill();
      renderChoreoSpark(ctx, fLen + 2, 0, 2.8 * alpha, swingProg * 6, 0.5, secCol, sparkShape, isDemon);
    }
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.translate(cx + facing * (style === 'heavy_cleave' || style === 'polearm_sweep' ? 5 : 3), cy);
  if (facing === -1) ctx.scale(-1, 1);

  const sweepDir = style === 'upper_leap' || style === 'rising_backhand' || style === 'reaper_hook' ? -1 : 1;
  ctx.rotate(tiltRad);
  if (style === 'upper_leap' || style === 'rising_backhand') ctx.rotate(-0.28);
  if (style === 'heavy_cleave') ctx.rotate(0.14);
  if (style === 'polearm_sweep') ctx.scale(1.24, 0.54);
  else if (style === 'reaper_hook') ctx.scale(1.14, sweepDir * 0.94);
  else ctx.scale(1, sweepDir * (style === 'heavy_cleave' ? 0.98 : 0.88));

  const startAng =
    style === 'heavy_cleave'
      ? -1.55 + swingProg * 0.42
      : style === 'reaper_hook'
      ? -0.95 + swingProg * 0.35
      : style === 'upper_leap' || style === 'rising_backhand'
      ? -1.45 + swingProg * 0.4
      : -1.28 + swingProg * 0.45;
  const endAng =
    startAng +
    (style === 'heavy_cleave'
      ? 2.48
      : style === 'polearm_sweep'
      ? 2.42
      : style === 'reaper_hook'
      ? 2.32
      : style === 'upper_leap' || style === 'rising_backhand'
      ? 2.15
      : 1.94);

  // Depth shadow rim underneath slash arc for crisp 2.5D contrast
  ctx.save();
  ctx.translate(2, 1.5);
  ctx.globalAlpha = alpha * (isDemon ? 0.82 : 0.46);
  ctx.strokeStyle = '#050109';
  ctx.lineWidth = (isDemon ? 8.2 : isDivine ? 6.8 : isImmortal ? 6.2 : 4.8) + (style === 'heavy_cleave' ? 2.4 : 0);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, reach, startAng, endAng);
  ctx.stroke();
  ctx.restore();

  // Trail Motif signature overlay covering ALL 10 SlashTrailMotifs!
  ctx.save();
  ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
  ctx.globalAlpha = alpha * 0.84;
  if (motif === 'chain_whip') {
    ctx.setLineDash([4.2, 3.2]);
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(0, 0, reach + 4.8, startAng + 0.08, endAng + 0.16);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (motif === 'winged_plume') {
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, reach + 5.5, startAng - 0.12, endAng - 0.06);
    ctx.stroke();
    for (let f = 0; f < 3; f++) {
      const fa = startAng + (endAng - startAng) * (0.3 + f * 0.25);
      renderChoreoSpark(ctx, Math.cos(fa) * (reach + 6.5), Math.sin(fa) * (reach + 6.5), 2.3 * alpha, swingProg * 4, fa + 0.7, secCol, 'feather', isDemon);
    }
  } else if (motif === 'crescent_double') {
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-2, 0, reach - 5.2, startAng - 0.15, endAng + 0.12);
    ctx.stroke();
  } else if (motif === 'cross_x') {
    const midA = (startAng + endAng) * 0.5;
    const mx = Math.cos(midA) * (reach * 0.82);
    const my = Math.sin(midA) * (reach * 0.82);
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.9;
    ctx.beginPath();
    ctx.moveTo(mx - 6, my - 6);
    ctx.lineTo(mx + 6, my + 6);
    ctx.moveTo(mx - 6, my + 6);
    ctx.lineTo(mx + 6, my - 6);
    ctx.stroke();
  } else if (motif === 'needle_triple') {
    for (let n = -1; n <= 1; n++) {
      const na = endAng + n * 0.22;
      ctx.strokeStyle = n === 0 ? mainCol : secCol;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(Math.cos(na) * (reach * 0.45), Math.sin(na) * (reach * 0.45));
      ctx.lineTo(Math.cos(na) * (reach + 6.5), Math.sin(na) * (reach + 6.5));
      ctx.stroke();
    }
  } else if (motif === 'iaijutsu_band') {
    ctx.strokeStyle = isDemon ? secCol : sword.primaryColor;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-4, 0);
    ctx.lineTo(reach + 10, Math.sin(endAng) * 4);
    ctx.stroke();
  } else if (motif === 'scythe_hook') {
    const tipA = endAng;
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    ctx.arc(Math.cos(tipA) * reach * 0.75, Math.sin(tipA) * reach * 0.75, reach * 0.32, tipA - 0.5, tipA + 1.45);
    ctx.stroke();
  } else if (motif === 'heavy_wedge') {
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(1.5, 0, reach + 4.4, startAng + 0.15, endAng + 0.05);
    ctx.stroke();
  } else if (motif === 'spiral_drill') {
    ctx.strokeStyle = secCol;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let s = 0; s <= 10; s++) {
      const f = s / 10;
      const sa = startAng + (endAng - startAng) * f;
      const sr = reach + Math.sin(f * Math.PI * 4) * 3.8;
      const px = Math.cos(sa) * sr;
      const py = Math.sin(sa) * sr;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else {
    // arc_razor crisp outer razor edge
    ctx.strokeStyle = isDemon ? secCol : sword.primaryColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, reach + 4.2, startAng + 0.25, endAng + 0.08);
    ctx.stroke();
  }
  ctx.restore();

  if (isDemon) {
    // DEMON — Unique per-sword Pitch-Black & Crimson/Violet swing trails (ZERO white, ZERO crosses, ZERO circular rings!)
    ctx.globalCompositeOperation = 'source-over';
    const ab = sword.abilityKind;
    ctx.globalAlpha = alpha * 0.94;
    ctx.strokeStyle = '#07020c';
    ctx.lineWidth = ab === 'demon_helllord_dominion' ? 8.0 : ab === 'demon_crimson_cataclysm' ? 7.6 : 6.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, reach, startAng, endAng);
    ctx.stroke();

    if (ab === 'demon_violet_tempest') {
      // Wide Reaper Scythe double violet crescent arc
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 3.2, startAng - 0.14, endAng + 0.18);
      ctx.stroke();
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 2.4, startAng + 0.1, endAng - 0.05);
      ctx.stroke();
    } else if (ab === 'demon_obsidian_devour') {
      // Jagged pitch-black fissure slash with deep purple rim
      ctx.globalAlpha = alpha * 0.96;
      ctx.strokeStyle = '#030106';
      ctx.lineWidth = 5.4;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 1.0, startAng, endAng);
      ctx.stroke();
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 2.8, startAng + 0.18, endAng + 0.08);
      ctx.stroke();
    } else if (ab === 'demon_crimson_cataclysm') {
      // Serrated magma-blood twin arc
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 0.6, startAng + 0.05, endAng);
      ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 3.8, startAng + 0.2, endAng + 0.12);
      ctx.stroke();
    } else if (ab === 'demon_abyssal_cleave') {
      // Linked twin chain-whip arc
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = '#9f1239';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 2.4, startAng, endAng);
      ctx.stroke();
      ctx.setLineDash([4.5, 3]);
      ctx.strokeStyle = '#a855f7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 2.6, startAng + 0.1, endAng + 0.14);
      ctx.stroke();
      ctx.setLineDash([]);
    } else {
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = sword.secondaryColor;
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 1.2, startAng + 0.08, endAng - 0.04);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.96;
      ctx.strokeStyle = sword.primaryColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 2.6, startAng + 0.22, endAng + 0.08);
      ctx.stroke();
    }

    // Kinetic trailing motion echo arc + leading prism flare behind main Demon slash
    ctx.globalAlpha = alpha * 0.56;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.arc(-2.5, 0, reach + 5.0, startAng - 0.16, endAng - 0.18);
    ctx.stroke();

    const dTipX = Math.cos(endAng) * reach;
    const dTipY = Math.sin(endAng) * reach;
    ctx.globalAlpha = alpha * 0.96;
    drawTipStarGlint(ctx, dTipX, dTipY, 4.2 + comboStep * 0.35, mainCol, '#fde047', true);
    const demonSparkCols = ['#fde047', '#fb923c', mainCol, secCol, '#c084fc'];
    for (let i = 0; i < 7 + comboStep; i++) {
      const a = endAng - i * 0.25;
      const sx = Math.cos(a) * (reach + (i % 2 === 0 ? 3.8 : -1.5));
      const sy = Math.sin(a) * (reach + (i % 2 === 0 ? 3.8 : -1.5));
      renderChoreoSpark(ctx, sx, sy, 2.9, swingProg * 4.5, a + 1.2, demonSparkCols[i % demonSparkCols.length], sparkShape, true);
    }
    ctx.restore();
    return;
  }

  ctx.globalCompositeOperation = 'lighter';

  // Outer multi-stop chromatic elemental ribbon
  ctx.globalAlpha = alpha * (sword.rarity === 'common' ? 0.68 : 0.96);
  const arcG = ctx.createLinearGradient(
    Math.cos(startAng) * reach,
    Math.sin(startAng) * reach,
    Math.cos(endAng) * reach,
    Math.sin(endAng) * reach
  );
  arcG.addColorStop(0, `${secCol}aa`);
  arcG.addColorStop(0.32, mainCol);
  arcG.addColorStop(0.68, secCol);
  arcG.addColorStop(1, sword.primaryColor);
  ctx.strokeStyle = arcG;
  ctx.lineWidth = isDivine ? 6.8 : isImmortal ? 5.9 : sword.rarity === 'mythic' || sword.rarity === 'legendary' ? 4.9 : 3.8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(0, 0, reach, startAng, endAng);
  ctx.stroke();

  // Inner bright core arc
  ctx.globalAlpha = alpha * 0.98;
  ctx.strokeStyle = sword.primaryColor;
  ctx.lineWidth = isDivine ? 3.0 : isImmortal ? 2.6 : 1.95;
  ctx.beginPath();
  ctx.arc(0, 0, reach - 2.2, startAng + 0.1, endAng - 0.02);
  ctx.stroke();

  // Secondary iridescent 3D prism rim arc for ALL ranks (richer on higher tiers)
  ctx.globalAlpha = alpha * (sword.rarity === 'common' ? 0.56 : 0.84);
  ctx.strokeStyle = sword.rarity === 'common' ? '#67e8f9' : secCol;
  ctx.lineWidth = isDivine ? 2.3 : 1.75;
  ctx.beginPath();
  ctx.arc(0, 0, reach + 3.2, startAng + 0.2, endAng + 0.12);
  ctx.stroke();

  // Divine bespoke per-sword swing ribbons & plumes
  if (isDivine) {
    const ab = sword.abilityKind;
    ctx.globalAlpha = alpha * 0.88;
    if (ab === 'divine_sunburst') {
      // Double sun-corona flare sweep
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 5.8, startAng + 0.15, endAng + 0.05);
      ctx.stroke();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 4.8, startAng + 0.22, endAng - 0.1);
      ctx.stroke();
    } else if (ab === 'divine_ivory_sanctum') {
      // Soft feather-cascade layered ivory-cyan trails
      for (let f = 0; f < 3; f++) {
        ctx.strokeStyle = f === 1 ? '#7dd3fc' : '#f8fafc';
        ctx.lineWidth = 2.1 - f * 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, reach + 3.8 + f * 2.5, startAng + 0.18 + f * 0.1, endAng - f * 0.12);
        ctx.stroke();
      }
    } else if (ab === 'divine_azure_spear') {
      // Jagged cobalt lightning arc along outer sweep
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let s = 0; s <= 6; s++) {
        const a = startAng + ((endAng - startAng) * s) / 6;
        const r = reach + 4.5 + (s % 2 === 0 ? 3.2 : -2.6);
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else if (ab === 'divine_seraph_tempest') {
      // Counter-whirling golden-azure figure-8 feather ribbon
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 5.2, startAng - 0.1, endAng + 0.15);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, reach - 5.2, startAng + 0.18, endAng - 0.05);
      ctx.stroke();
    } else if (ab === 'divine_astral_bastion') {
      // Faceted hexagonal moon-prism sweep
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 5.4, startAng + 0.2, endAng + 0.06);
      ctx.stroke();
    } else if (ab === 'divine_solar_edict') {
      // Triple royal auric edict sweep
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 6.2, startAng + 0.1, endAng + 0.12);
      ctx.stroke();
    } else {
      // Empyrean Crown 6-wing cosmic flare
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 6.8, startAng, endAng + 0.18);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, reach + 3.2, startAng + 0.15, endAng - 0.05);
      ctx.stroke();
    }
  }

  // Blade-shape / element edge notches & extra finisher shock rim
  if (
    style === 'heavy_cleave' ||
    sword.bladeShape === 'serrated_flame' ||
    sword.bladeShape === 'demon_fang' ||
    sword.bladeShape === 'frost' ||
    sword.element === 'frost' ||
    sword.element === 'inferno'
  ) {
    const toothCount = style === 'heavy_cleave' ? 7 : 4;
    ctx.globalAlpha = alpha * 0.85;
    ctx.strokeStyle = sword.element === 'frost' ? '#bae6fd' : secCol;
    ctx.lineWidth = style === 'heavy_cleave' ? 1.8 : 1.3;
    for (let tIdx = 0; tIdx < toothCount; tIdx++) {
      const ta = startAng + ((endAng - startAng) * (tIdx + 0.5)) / toothCount;
      const rIn = reach + 1.5;
      const rOut = reach + (style === 'heavy_cleave' ? 7.8 : 5.2);
      ctx.beginPath();
      ctx.moveTo(Math.cos(ta - 0.06) * rIn, Math.sin(ta - 0.06) * rIn);
      ctx.lineTo(Math.cos(ta) * rOut, Math.sin(ta) * rOut);
      ctx.lineTo(Math.cos(ta + 0.06) * rIn, Math.sin(ta + 0.06) * rIn);
      ctx.stroke();
    }
  }

  // Trailing kinetic motion-echo arc + outer pressure shockwave for ALL swords
  ctx.globalAlpha = alpha * (0.44 + comboStep * 0.11);
  ctx.strokeStyle = secCol;
  ctx.lineWidth = 1.75 + comboStep * 0.35;
  ctx.beginPath();
  ctx.arc(-2.5, 0, reach + 5.6 + comboStep * 1.0, startAng - 0.22, endAng - 0.12);
  ctx.stroke();

  // Sharp forward tip star-flare glint at the leading edge of the crescent arc
  const tipX = Math.cos(endAng) * reach;
  const tipY = Math.sin(endAng) * reach;
  ctx.globalAlpha = alpha * 0.96;
  drawTipStarGlint(ctx, tipX, tipY, 4.4 + comboStep * 0.4, mainCol, sword.primaryColor, false);
  renderChoreoSpark(ctx, tipX, tipY, 3.2 + comboStep * 0.25, swingProg * 5, endAng + 0.9, sword.primaryColor, sparkShape, false);

  // Spinning multi-hue spark particles (shard / orb / spike / feather) along arc tip
  const count =
    (isDivine ? 7 : isImmortal ? 6 : sword.rarity === 'mythic' || sword.rarity === 'legendary' ? 5 : 3) +
    (style === 'heavy_cleave' ? 2 : 0) +
    (comboStep === 3 ? 2 : comboStep >= 1 ? 1 : 0);
  const trailSpectrum = [mainCol, secCol, sword.primaryColor, '#fde047', '#e879f9'];
  ctx.globalAlpha = alpha * 0.96;
  for (let i = 0; i < count; i++) {
    const a = endAng - i * 0.24;
    const sx = Math.cos(a) * (reach + (i % 2 === 0 ? 3.2 : -1.4));
    const sy = Math.sin(a) * (reach + (i % 2 === 0 ? 3.2 : -1.4));
    renderChoreoSpark(
      ctx,
      sx,
      sy,
      (isDivine ? 3.1 : isImmortal ? 2.8 : 2.3) + comboStep * 0.14,
      swingProg * 4.5,
      a + 1.25,
      trailSpectrum[i % trailSpectrum.length],
      sparkShape,
      false
    );
  }

  ctx.restore();
}

/**
 * Custom 3D-faceted projectile visuals per SwordAbilityKind so each sword's wave looks volumetric in combat!
 */
export function renderSwordProjectileHD(
  ctx: CanvasRenderingContext2D,
  pr: Projectile,
  worldTime: number
): boolean {
  const kind: string | undefined = pr.swordAbility;
  if (!pr.fromPlayer) return false;

  const cx = pr.x + pr.w / 2;
  const cy = pr.y + pr.h / 2;
  const dir = pr.vx >= 0 ? 1 : -1;
  const ang = Math.atan2(pr.vy, pr.vx);
  const isDemonProj = Boolean(kind?.startsWith('demon_'));
  const tint = pr.tint ?? (isDemonProj ? '#9f1239' : '#38bdf8');
  const acc = pr.accentTint ?? (isDemonProj ? '#7e22ce' : '#fde047');
  const stageScale = 1 + (pr.gStage ?? 0) * 0.13;

  // Handle Common & Uncommon ('none' / undefined) swords with sculpted 2.5D steel/leaf crescent waves!
  if (!kind || kind === 'none') {
    const isLeaf = pr.bladeShape === 'leaf' || pr.swordRarity === 'uncommon';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(ang);
    ctx.scale(stageScale, stageScale);

    // Aerodynamic trailing wake ribbon
    const wakeG = ctx.createLinearGradient(-16, 0, 8, 0);
    wakeG.addColorStop(0, 'rgba(0,0,0,0)');
    wakeG.addColorStop(0.55, `${tint}55`);
    wakeG.addColorStop(1, `${acc}99`);
    ctx.fillStyle = wakeG;
    ctx.beginPath();
    ctx.moveTo(6, -8.5);
    ctx.lineTo(-16, -2.5);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-16, 2.5);
    ctx.lineTo(6, 8.5);
    ctx.closePath();
    ctx.fill();

    // Dark contrast 2.5D outer silhouette rim
    ctx.fillStyle = '#060919';
    ctx.beginPath();
    ctx.moveTo(13.5, 0);
    ctx.quadraticCurveTo(3, -12, -8.5, -10.5);
    ctx.quadraticCurveTo(-1, -4, -4, 0);
    ctx.quadraticCurveTo(-1, 4, -8.5, 10.5);
    ctx.quadraticCurveTo(3, 12, 13.5, 0);
    ctx.closePath();
    ctx.fill();

    ctx.globalCompositeOperation = 'lighter';
    if (isLeaf) {
      // Sculpted Emerald/Jade Twin-Petal Leaf-Scythe Wave + Spiraling Vine Edge
      const leafG = ctx.createLinearGradient(-6, 0, 12, 0);
      leafG.addColorStop(0, tint);
      leafG.addColorStop(0.65, acc);
      leafG.addColorStop(1, '#ecfdf5');
      ctx.fillStyle = leafG;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.quadraticCurveTo(3, -10, -7, -8.8);
      ctx.quadraticCurveTo(1, -3, -2.5, 0);
      ctx.quadraticCurveTo(1, 3, -7, 8.8);
      ctx.quadraticCurveTo(3, 10, 12, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#a7f3d0';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-1, 0, 9.2, -0.92, 0.92);
      ctx.stroke();
      render3DCrystalParticle(ctx, 10, 0, 2.2, worldTime, ang, acc);
    } else {
      // Crisp Forged Steel Crescent Wave + Supersonic Leading Edge
      const steelG = ctx.createLinearGradient(-6, 0, 12, 0);
      steelG.addColorStop(0, `${tint}cc`);
      steelG.addColorStop(0.7, tint);
      steelG.addColorStop(1, acc);
      ctx.fillStyle = steelG;
      ctx.beginPath();
      ctx.moveTo(11.5, 0);
      ctx.quadraticCurveTo(3, -9.5, -6.8, -8.5);
      ctx.quadraticCurveTo(0.5, -3.2, -2.5, 0);
      ctx.quadraticCurveTo(0.5, 3.2, -6.8, 8.5);
      ctx.quadraticCurveTo(3, 9.5, 11.5, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(-1.5, 0, 9.0, -0.88, 0.88);
      ctx.stroke();
    }
    ctx.restore();
    return true;
  }

  // Core 3D rotating crystal or orb at heart of projectile (skip generic center orb on colossal Dark-Rift wave)
  const isColossalWave = isDemonProj && pr.h >= 40;
  const useOrbCore =
    kind === 'frost_nova' ||
    kind === 'tidal_vortex' ||
    kind === 'maelstrom_pull' ||
    kind === 'abyss_nova' ||
    kind === 'gravity_slam' ||
    kind === 'helios_disc' ||
    kind === 'aureole_burst' ||
    kind === 'crown_detonation' ||
    kind === 'hellfire_detonate' ||
    kind === 'bloodmoon_feast' ||
    kind === 'void_maelstrom' ||
    kind === 'archon_halo' ||
    kind === 'genesis_supernova' ||
    kind === 'divine_heavenly_nova';

  if (!isColossalWave) {
    render3DFacetedProjectile(
      ctx,
      cx + Math.cos(ang) * 2,
      cy + Math.sin(ang) * 2,
      (isDemonProj
        ? 4.8
        : kind === 'genesis_supernova' || kind === 'absolution_judgement' || kind === 'divine_heavenly_nova'
        ? 5.8
        : 4.5) * stageScale,
      ang,
      worldTime,
      tint,
      acc,
      useOrbCore ? 'orb' : 'shard',
      isDemonProj
    );
  }

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  if (isDemonProj && !isColossalWave) {
    const demonScale = Math.max(0.92, Math.min(1.28, pr.h / 19)) * (1 + (pr.gStage ?? 0) * 0.08);
    ctx.scale(demonScale, demonScale);
  } else if (!isColossalWave) {
    ctx.scale(stageScale, stageScale);
  }
  ctx.globalCompositeOperation = isDemonProj ? 'source-over' : 'lighter';

  switch (kind) {
    // --- RARE (FROST / STORM / WATER / LIGHT) ---
    case 'frost_nova': {
      ctx.rotate(worldTime * 6.5 * dir);
      ctx.fillStyle = '#060919';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.lineTo(Math.cos(a) * 11.5, Math.sin(a) * 11.5);
        ctx.lineTo(Math.cos(a + Math.PI / 6) * 4.8, Math.sin(a + Math.PI / 6) * 4.8);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.0;
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.25;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11);
        ctx.stroke();
      }
      break;
    }
    case 'glacier_pierce': {
      ctx.fillStyle = '#060919';
      ctx.beginPath();
      ctx.moveTo(16.5, 0);
      ctx.lineTo(-4, -6.8);
      ctx.lineTo(-12.5, 0);
      ctx.lineTo(-4, 6.8);
      ctx.closePath();
      ctx.fill();

      const gGrad = ctx.createLinearGradient(-11, 0, 15, 0);
      gGrad.addColorStop(0, tint);
      gGrad.addColorStop(0.7, acc);
      gGrad.addColorStop(1, '#f0f9ff');
      ctx.fillStyle = gGrad;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-3.5, -5);
      ctx.lineTo(-10.5, 0);
      ctx.lineTo(-3.5, 5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(13, 0);
      ctx.stroke();
      break;
    }
    case 'chain_lightning':
    case 'storm_surge': {
      const freq = kind === 'storm_surge' ? 28 : 18;
      const amp = kind === 'storm_surge' ? 3.8 : 2.6;
      const drawBolt = (w: number, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = w;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(-14, -3.5);
        ctx.lineTo(-6, 3.2 + Math.sin(worldTime * freq) * amp);
        ctx.lineTo(1, -4.2);
        ctx.lineTo(7, 2.2);
        ctx.lineTo(14.5, 0);
        ctx.stroke();
      };
      drawBolt(4.4, '#060919');
      drawBolt(2.8, tint);
      drawBolt(1.2, '#ffffff');
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(4, 0, 7.5, -0.95, 0.95);
      ctx.stroke();
      break;
    }
    case 'ice_ward': {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.28)';
      ctx.strokeStyle = '#060919';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(12, 0);
      ctx.lineTo(5, -8.5);
      ctx.lineTo(-6, -6.5);
      ctx.lineTo(-10, 0);
      ctx.lineTo(-6, 6.5);
      ctx.lineTo(5, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(4, -5);
      ctx.lineTo(8.5, 0);
      ctx.lineTo(4, 5);
      ctx.stroke();
      break;
    }
    case 'tidal_vortex':
    case 'maelstrom_pull':
    case 'void_maelstrom': {
      const rings = kind === 'void_maelstrom' ? 3 : 2;
      ctx.rotate(worldTime * 11 * dir);
      for (let r = 0; r < rings; r++) {
        ctx.strokeStyle = '#060919';
        ctx.lineWidth = 3.6 - r * 0.4;
        ctx.beginPath();
        ctx.arc(0, 0, 6.5 + r * 3.4, 0, Math.PI * 1.48);
        ctx.stroke();
        ctx.strokeStyle = r % 2 === 0 ? tint : acc;
        ctx.lineWidth = 2.1 - r * 0.3;
        ctx.stroke();
      }
      render3DCrystalParticle(ctx, 0, 0, 2.5, worldTime, 0, acc);
      break;
    }
    case 'blizzard_shatter': {
      for (let i = -1; i <= 1; i++) {
        const xOff = -Math.abs(i) * 3;
        const yOff = i * 5.8;
        ctx.fillStyle = '#060919';
        ctx.beginPath();
        ctx.moveTo(13 + xOff, yOff);
        ctx.lineTo(-6.5, yOff - 3.4);
        ctx.lineTo(-6.5, yOff + 3.4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = i === 0 ? '#ffffff' : tint;
        ctx.beginPath();
        ctx.moveTo(11.5 + xOff, yOff);
        ctx.lineTo(-5, yOff - 2.3);
        ctx.lineTo(-5, yOff + 2.3);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }
    case 'volt_spear': {
      ctx.fillStyle = '#060919';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(-4, -5.2);
      ctx.lineTo(-16, 0);
      ctx.lineTo(-4, 5.2);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(15.5, 0);
      ctx.lineTo(-2, -3.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-2, 3.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(-2, 0, 6.2, -1.1, 1.1);
      ctx.stroke();
      break;
    }
    case 'aurora_prism': {
      const drawRibbon = (sign: 1 | -1, col: string) => {
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = -12; x <= 12; x += 2) {
          const y = sign * Math.sin(x * 0.45 + worldTime * 14) * 5.2;
          if (x === -12) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      };
      drawRibbon(1, tint);
      drawRibbon(-1, acc);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(5, -3.5);
      ctx.lineTo(0, 0);
      ctx.lineTo(5, 3.5);
      ctx.closePath();
      ctx.fill();
      break;
    }

    // --- EPIC (VOID / TIME / GRAVITY / SOUL) ---
    case 'rift_shatter':
    case 'eclipse_crit': {
      ctx.fillStyle = '#060212';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(-5, -9.5);
      ctx.lineTo(1, 0);
      ctx.lineTo(-5, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(11, 7.5);
      ctx.moveTo(-8, 8);
      ctx.lineTo(11, -7.5);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(-1, 0, 9.2, -1.0, 1.0);
      ctx.stroke();
      break;
    }
    case 'soul_harvest':
    case 'phantom_strike':
    case 'spectral_barrage': {
      ctx.fillStyle = '#060212';
      ctx.beginPath();
      ctx.moveTo(13.5, 0);
      ctx.quadraticCurveTo(0, -9, -13, -3.5);
      ctx.quadraticCurveTo(-5, 0, -13, 3.5);
      ctx.quadraticCurveTo(0, 9, 13.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(11.8, 0);
      ctx.quadraticCurveTo(0, -7, -11, -2.2);
      ctx.quadraticCurveTo(-4.5, 0, -11, 2.2);
      ctx.quadraticCurveTo(0, 7, 11.8, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.25;
      ctx.stroke();
      render3DCrystalParticle(ctx, 4, 0, 2.3, worldTime, 0, acc);
      break;
    }
    case 'mana_overflow': {
      ctx.rotate(worldTime * 8.5 * dir);
      ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.strokeStyle = '#060919';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(0, -11);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 11);
      ctx.lineTo(-11, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.5, 5, 0.4, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'abyss_nova':
    case 'gravity_slam': {
      ctx.fillStyle = '#070214';
      ctx.beginPath();
      ctx.arc(0, 0, 7.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 5.2, worldTime * 6.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 5.2, -worldTime * 5.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'nether_burn': {
      ctx.fillStyle = '#09020e';
      ctx.beginPath();
      ctx.moveTo(13.5, 0);
      ctx.lineTo(3, -7.5);
      ctx.lineTo(-12, -3.5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, 3.5);
      ctx.lineTo(3, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(11.5, 0);
      ctx.lineTo(2, -5.5);
      ctx.lineTo(-10, -2);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-10, 2);
      ctx.lineTo(2, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.3;
      ctx.stroke();
      break;
    }
    case 'time_dilation': {
      ctx.strokeStyle = '#060919';
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, 10.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      const handAng = worldTime * 11;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(handAng) * 8.2, Math.sin(handAng) * 8.2);
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(-handAng * 0.4) * 5.4, Math.sin(-handAng * 0.4) * 5.4);
      ctx.stroke();
      break;
    }

    // --- LEGENDARY (SOLAR / VALKYRIE / PHOENIX / FEATHER) ---
    case 'solar_flare':
    case 'solaris_pillar':
    case 'crown_detonation': {
      ctx.rotate(worldTime * 7.5 * dir);
      ctx.fillStyle = '#090616';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 13.5 : 5.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 11.8 : 4.5;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      render3DCrystalParticle(ctx, 0, 0, 2.8, worldTime, 0, acc);
      break;
    }
    case 'aureole_burst':
    case 'helios_disc': {
      ctx.rotate(worldTime * 14 * dir);
      ctx.strokeStyle = '#090616';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.ellipse(0, 0, 12.2, 6.8, 0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * 4, Math.sin(a) * 4);
        ctx.lineTo(Math.cos(a) * 13, Math.sin(a) * 13);
      }
      ctx.stroke();
      break;
    }
    case 'royal_execute': {
      ctx.fillStyle = '#090616';
      ctx.beginPath();
      ctx.moveTo(15.5, 0);
      ctx.lineTo(-3, -8.5);
      ctx.lineTo(1, 0);
      ctx.lineTo(-3, 8.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(-1.5, -6.8);
      ctx.lineTo(1.5, 0);
      ctx.lineTo(-1.5, 6.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(12, 0);
      ctx.stroke();
      break;
    }
    case 'valkyrie_blitz':
    case 'feather_volley':
    case 'phoenix_rebirth': {
      ctx.fillStyle = '#090616';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.quadraticCurveTo(3, -9.2, -12, -5.8);
      ctx.lineTo(-4.5, 0);
      ctx.lineTo(-12, 5.8);
      ctx.quadraticCurveTo(3, 9.2, 15, 0);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(13.5, 0);
      ctx.quadraticCurveTo(2, -7.2, -10, -4.2);
      ctx.lineTo(-4, 0);
      ctx.lineTo(-10, 4.2);
      ctx.quadraticCurveTo(2, 7.2, 13.5, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(11.5, 0);
      ctx.stroke();
      break;
    }
    case 'seraph_sanctuary': {
      // Sculpted Winged Sanctuary Crest (zero plain + cross!)
      for (const s of [-1, 1]) {
        ctx.fillStyle = tint;
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.quadraticCurveTo(3, s * 9.5, -10, s * 6.5);
        ctx.quadraticCurveTo(-3, s * 2.5, 12, 0);
        ctx.fill();
      }
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(10, 0);
      ctx.lineTo(0, -6.5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(0, 6.5);
      ctx.closePath();
      ctx.stroke();
      break;
    }

    // --- MYTHIC (INFERNO / BLOODMOON / CATACLYSM) ---
    case 'hellfire_detonate':
    case 'emperor_ignition':
    case 'ashen_quake': {
      ctx.fillStyle = '#09030e';
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(4, -9.2);
      ctx.lineTo(-2, -4.2);
      ctx.lineTo(-13, -7);
      ctx.lineTo(-8, 0);
      ctx.lineTo(-13, 7);
      ctx.lineTo(-2, 4.2);
      ctx.lineTo(4, 9.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.lineTo(3, -7);
      ctx.lineTo(-2, -3);
      ctx.lineTo(-11, -5);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-11, 5);
      ctx.lineTo(-2, 3);
      ctx.lineTo(3, 7);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'bloodmoon_feast': {
      ctx.strokeStyle = '#09020b';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 0, 11.5, -1.32, 1.32);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 3.6;
      ctx.stroke();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0.5, 0, 9.0, -1.05, 1.05);
      ctx.stroke();
      break;
    }
    case 'dragon_wave': {
      ctx.fillStyle = '#09030e';
      ctx.beginPath();
      ctx.moveTo(14.5, 0);
      ctx.lineTo(0, -10);
      ctx.lineTo(-12, -5);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 5);
      ctx.lineTo(0, 10);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-10, -4.5);
      ctx.lineTo(13, 0);
      ctx.lineTo(-10, 4.5);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(11, 0);
      ctx.stroke();
      break;
    }
    case 'crimson_cataclysm': {
      ctx.strokeStyle = '#09020b';
      ctx.lineWidth = 5.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-11, -8.5);
      ctx.lineTo(13, 8.5);
      ctx.moveTo(-11, 8.5);
      ctx.lineTo(13, -8.5);
      ctx.stroke();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 2.8;
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(0, 0, 8.5, -0.9, 0.9);
      ctx.stroke();
      break;
    }

    // --- IMMORTAL (DISTINCT LUMINOUS WHITE & GOLD-HARMONIZED PALETTES) ---
    case 'celestial_judgment': {
      // Sovereign Judgment Halberd Lance (replaces flat cross)
      ctx.fillStyle = '#07122a';
      ctx.beginPath();
      ctx.moveTo(17, 0);
      ctx.lineTo(2, -7.2);
      ctx.lineTo(-14, 0);
      ctx.lineTo(2, 7.2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.moveTo(15.5, 0);
      ctx.lineTo(3, -5.0);
      ctx.lineTo(-12, 0);
      ctx.lineTo(3, 5.0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(3, 0, 8.8, -1.15, 1.15);
      ctx.stroke();
      break;
    }
    case 'starlight_rain': {
      for (let i = -1; i <= 1; i++) {
        render3DCrystalParticle(ctx, i * -4.2, i * 5.6, 3.1, worldTime, i * 1.4, i === 0 ? acc : tint);
      }
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(-2, 0, 9.5, -0.8, 0.8);
      ctx.stroke();
      break;
    }
    case 'omnipotent_beam': {
      ctx.fillStyle = '#07122a';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-15, -4.8);
      ctx.lineTo(-15, 4.8);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(17, 0);
      ctx.stroke();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 1.9;
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.ellipse(-2, 0, 3.0, 7.0, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'archon_halo': {
      ctx.rotate(worldTime * 10.5 * dir);
      ctx.strokeStyle = '#07122a';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 13, 5.6, 0.35, 0, Math.PI * 2);
      ctx.ellipse(0, 0, 13, 5.6, -0.35, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      render3DCrystalParticle(ctx, 0, 0, 2.8, worldTime, 0, acc);
      break;
    }
    case 'genesis_supernova': {
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.arc(0, 0, 6.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = acc;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 14, 5.4, worldTime * 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 11.5, 4.4, -worldTime * 4.5, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'seraph_choir': {
      for (let w = -1; w <= 1; w++) {
        ctx.strokeStyle = '#07122a';
        ctx.lineWidth = w === 0 ? 4.8 : 3.2;
        ctx.beginPath();
        ctx.moveTo(15 - Math.abs(w) * 4, w * 5.8);
        ctx.lineTo(-10, w * 5.8);
        ctx.stroke();
        ctx.strokeStyle = w === 0 ? acc : tint;
        ctx.lineWidth = w === 0 ? 2.8 : 1.8;
        ctx.stroke();
      }
      break;
    }
    case 'absolution_judgement': {
      ctx.fillStyle = '#07122a';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(2, -7.5);
      ctx.lineTo(-15, 0);
      ctx.lineTo(2, 7.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = tint;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(17, 0);
      ctx.moveTo(5, -10.5);
      ctx.lineTo(-3, 0);
      ctx.lineTo(5, 10.5);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      render3DCrystalParticle(ctx, 13, 0, 3.2, worldTime, 0, acc);
      break;
    }

    // --- DIVINE (7 BESPOKE CELESTIAL PROJECTILES) ---
    case 'divine_sunburst': {
      // Blazing Solaris Sun-Corona Disc with tapered radiant spikes
      ctx.rotate(worldTime * 8.5 * dir);
      const coronaGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, 14);
      coronaGrad.addColorStop(0, '#fef08a');
      coronaGrad.addColorStop(0.55, '#f59e0b');
      coronaGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = coronaGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6;
        const r = i % 2 === 0 ? 15 : 6.2;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      render3DCrystalParticle(ctx, 0, 0, 3.6, worldTime, 0, '#fef08a');
      break;
    }
    case 'divine_ivory_sanctum': {
      // Twin-Pinion Seraphic Ivory Feather Spear with glowing sapphire spine
      for (let s = -1; s <= 1; s += 2) {
        ctx.fillStyle = '#f8fafc';
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.quadraticCurveTo(4, s * 11, -12, s * 7.5);
        ctx.quadraticCurveTo(-5, s * 2.5, 16, 0);
        ctx.fill();
        ctx.strokeStyle = '#7dd3fc';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(2, -2.5);
      ctx.lineTo(-14, 0);
      ctx.lineTo(2, 2.5);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'divine_azure_spear': {
      // Hyper-Velocity Tri-Prong Sapphire Sky-Trident with crackling lightning wake
      ctx.fillStyle = '#0ea5e9';
      ctx.beginPath();
      ctx.moveTo(20, 0);
      ctx.lineTo(4, -5.5);
      ctx.lineTo(-15, 0);
      ctx.lineTo(4, 5.5);
      ctx.closePath();
      ctx.fill();
      // Twin trident side prongs
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-2, -3.5);
      ctx.lineTo(13, -7.2);
      ctx.moveTo(-2, 3.5);
      ctx.lineTo(13, 7.2);
      ctx.stroke();
      // Trailing jagged cobalt bolt tail
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-20, -3.5);
      ctx.lineTo(-25, 2.5);
      ctx.stroke();
      break;
    }
    case 'divine_seraph_tempest': {
      // Dawnlight Four-Blade Wing-Chakram (hovers & shreds on hit!)
      ctx.rotate(worldTime * 14 * dir);
      for (let k = 0; k < 4; k++) {
        ctx.save();
        ctx.rotate((k * Math.PI) / 2);
        ctx.fillStyle = k % 2 === 0 ? '#f59e0b' : '#0284c7';
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(8, -7, 15, -1);
        ctx.quadraticCurveTo(7, 3.5, 0, 0);
        ctx.fill();
        ctx.restore();
      }
      render3DCrystalParticle(ctx, 0, 0, 3.2, worldTime, 0, '#7dd3fc');
      break;
    }
    case 'divine_astral_bastion': {
      // Pearl Horizon Rotating Hexagonal Prism Mirror (splits into prism beams on impact!)
      ctx.rotate(worldTime * 6.5 * dir);
      ctx.fillStyle = 'rgba(186, 230, 253, 0.35)';
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * 12;
        const py = Math.sin(a) * 12;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = (i * Math.PI) / 3;
        ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.lineTo(-Math.cos(a) * 10, -Math.sin(a) * 10);
      }
      ctx.stroke();
      break;
    }
    case 'divine_solar_edict': {
      // Royal Tri-Spire Auric Sovereign Decree Lance with twin crescent wings
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(19, 0);
      ctx.lineTo(2, -5.5);
      ctx.lineTo(-16, 0);
      ctx.lineTo(2, 5.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(4, 0, 9.5, -1.25, 1.25);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      break;
    }
    case 'divine_heavenly_nova': {
      // Apex Empyrean 6-Wing Supernova Orbit with dual intersecting celestial halos
      ctx.rotate(worldTime * 9.5 * dir);
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5.5, 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 5.5, -0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const r = i % 2 === 0 ? 11 : 4;
        if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      ctx.closePath();
      ctx.fill();
      render3DCrystalParticle(ctx, 0, 0, 3.8, worldTime, 0, '#7dd3fc');
      break;
    }

    // --- DEMON (UNIQUE BOOMERANG SCYTHE / BLACK-HOLE FANG / MAGMA CLEAVER / CHAIN HARPOON; #1 COLOSSAL ON 3RD HIT!) ---
    case 'demon_violet_tempest': {
      // Spinning Double-Bladed Void-Violet Reaper Scythe Boomerang (ZERO circular rings!)
      ctx.rotate(worldTime * 16 * dir);
      for (let b = 0; b < 2; b++) {
        ctx.save();
        ctx.rotate(b * Math.PI);
        ctx.fillStyle = '#07020d';
        ctx.beginPath();
        ctx.moveTo(1, -2);
        ctx.quadraticCurveTo(11, -12, 13.5, 2);
        ctx.quadraticCurveTo(8, -2, 0, 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#9333ea';
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(4, -5);
        ctx.quadraticCurveTo(10, -7, 11.5, 0);
        ctx.stroke();
        ctx.restore();
      }
      render3DCrystalParticle(ctx, 0, 0, 2.4, worldTime, 0, '#be123c', true);
      break;
    }
    case 'demon_obsidian_devour': {
      // Jagged Pitch-Black Black-Hole Void Shard with inward gravity ribbons (ZERO circular rings!)
      const darkWake = ctx.createLinearGradient(-16, 0, 10, 0);
      darkWake.addColorStop(0, 'rgba(4, 2, 10, 0)');
      darkWake.addColorStop(0.55, 'rgba(88, 28, 135, 0.55)');
      darkWake.addColorStop(1, 'rgba(2, 1, 6, 0.96)');
      ctx.fillStyle = darkWake;
      ctx.beginPath();
      ctx.moveTo(10, -7);
      ctx.lineTo(-16, 0);
      ctx.lineTo(10, 7);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#030106';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(3, -8.2);
      ctx.lineTo(-3, -4);
      ctx.lineTo(-10.5, -7);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10.5, 7);
      ctx.lineTo(-3, 4);
      ctx.lineTo(3, 8.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.7;
      ctx.stroke();

      // Asymmetric gravity warp arcs (open V-chevrons, NOT closed circles!)
      ctx.strokeStyle = '#9333ea';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-5, -6);
      ctx.lineTo(3, -1);
      ctx.lineTo(-5, 6);
      ctx.moveTo(2, -4.5);
      ctx.lineTo(11, 0);
      ctx.lineTo(2, 4.5);
      ctx.stroke();
      break;
    }
    case 'demon_crimson_cataclysm': {
      // Jagged Molten Magma Blood-Cleaver Meteor Dart with fiery ember spikes
      const bloodWake = ctx.createLinearGradient(-18, 0, 10, 0);
      bloodWake.addColorStop(0, 'rgba(45, 2, 10, 0)');
      bloodWake.addColorStop(0.5, 'rgba(220, 38, 38, 0.65)');
      bloodWake.addColorStop(1, 'rgba(18, 1, 6, 0.96)');
      ctx.fillStyle = bloodWake;
      ctx.beginPath();
      ctx.moveTo(10, -8);
      ctx.lineTo(-18, -3.5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-18, 3.5);
      ctx.lineTo(10, 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#140206';
      ctx.beginPath();
      ctx.moveTo(14.5, 0);
      ctx.lineTo(4, -9);
      ctx.lineTo(-1, -4.5);
      ctx.lineTo(-10, -8);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-10, 8);
      ctx.lineTo(-1, 4.5);
      ctx.lineTo(4, 9);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 2.1;
      ctx.stroke();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(11.5, 0);
      ctx.stroke();
      render3DCrystalParticle(ctx, -8, Math.sin(worldTime * 16) * 4, 2.0, worldTime, 0, '#f97316', true);
      break;
    }
    case 'demon_abyssal_cleave': {
      // Twin-Hooked Forged Dark-Iron Executioner Chain Harpoon
      ctx.fillStyle = '#07020c';
      ctx.beginPath();
      ctx.moveTo(14, 0);
      ctx.lineTo(3, -9.5);
      ctx.lineTo(-3, -4.5);
      ctx.lineTo(-8, -8);
      ctx.lineTo(-2.5, 0);
      ctx.lineTo(-8, 8);
      ctx.lineTo(-3, 4.5);
      ctx.lineTo(3, 9.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#9f1239';
      ctx.lineWidth = 2.0;
      ctx.stroke();

      ctx.strokeStyle = '#7e22ce';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, -3.5);
      ctx.lineTo(-4, -3.5);
      ctx.moveTo(-14, 3.5);
      ctx.lineTo(-4, 3.5);
      ctx.stroke();
      render3DCrystalParticle(ctx, 9, 0, 2.2, worldTime, 0, '#dc2626', true);
      break;
    }
    case 'demon_helllord_dominion': {
      if (!isColossalWave) {
        // Hits 1 & 2 Compact Skill: Crisp Helllord Dark-Rift Obsidian Fang Bolt
        const boltWake = ctx.createLinearGradient(-15, 0, 9, 0);
        boltWake.addColorStop(0, 'rgba(10, 2, 16, 0)');
        boltWake.addColorStop(0.55, 'rgba(136, 19, 55, 0.58)');
        boltWake.addColorStop(1, 'rgba(5, 1, 8, 0.96)');
        ctx.fillStyle = boltWake;
        ctx.beginPath();
        ctx.moveTo(9, -6.5);
        ctx.lineTo(-15, -2);
        ctx.lineTo(-10, 0);
        ctx.lineTo(-15, 2);
        ctx.lineTo(9, 6.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#050109';
        ctx.beginPath();
        ctx.moveTo(13.5, 0);
        ctx.lineTo(2, -7.8);
        ctx.lineTo(-8, -4.5);
        ctx.lineTo(-3.5, 0);
        ctx.lineTo(-8, 4.5);
        ctx.lineTo(2, 7.8);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#be123c';
        ctx.lineWidth = 1.9;
        ctx.stroke();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-2.5, 0);
        ctx.lineTo(10.5, 0);
        ctx.stroke();
        break;
      }

      // 3RD HIT FINISHER ONLY: NATIVE-RES COLOSSAL ~3M HELLLORD DARK-RIFT CRESCENT WAVE
      const lifeFade = pr.life < 0.14 ? Math.max(0.08, pr.life / 0.14) : 1;
      const launchProg = Math.min(1, Math.max(0.45, (0.95 - pr.life) / 0.1));
      const spanH = Math.max(30, pr.h * 0.54) * (0.86 + 0.14 * launchProg);
      const noseX = Math.max(22, pr.w * 0.52);
      const wakeLen = 58 + Math.sin(worldTime * 18) * 3.5;

      ctx.globalAlpha = lifeFade;

      // 1. Deep Abyssal Rift Shock-Glow behind crescent (strictly finite radius, zero white)
      if (Number.isFinite(spanH) && spanH > 2) {
        const riftAura = ctx.createRadialGradient(-4, 0, 3, -4, 0, spanH * 1.18);
        riftAura.addColorStop(0, 'rgba(225, 29, 72, 0.34)');
        riftAura.addColorStop(0.45, 'rgba(126, 34, 206, 0.24)');
        riftAura.addColorStop(0.78, 'rgba(15, 3, 24, 0.18)');
        riftAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = riftAura;
        ctx.beginPath();
        ctx.ellipse(-6, 0, spanH * 0.95, spanH * 1.15, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Sculpted Flowing Dark-Matter & Hellfire Wake Ribbons trailing from upper & lower horns
      const wWave1 = Math.sin(worldTime * 22) * 3.2;
      const wWave2 = Math.cos(worldTime * 19 + 1.1) * 2.8;
      const wakeGrad = ctx.createLinearGradient(-wakeLen, 0, noseX * 0.4, 0);
      wakeGrad.addColorStop(0, 'rgba(5, 1, 9, 0)');
      wakeGrad.addColorStop(0.32, 'rgba(88, 28, 135, 0.42)');
      wakeGrad.addColorStop(0.68, 'rgba(159, 18, 57, 0.78)');
      wakeGrad.addColorStop(1, 'rgba(5, 1, 9, 0.96)');
      ctx.fillStyle = wakeGrad;
      ctx.beginPath();
      ctx.moveTo(6, -spanH * 0.72);
      ctx.bezierCurveTo(-18, -spanH * 1.02 + wWave1, -38, -spanH * 0.76 - wWave2, -wakeLen, -spanH * 0.36 + wWave1);
      ctx.quadraticCurveTo(-36, -spanH * 0.32, -28, -spanH * 0.18);
      ctx.lineTo(-42, 0);
      ctx.lineTo(-28, spanH * 0.18);
      ctx.quadraticCurveTo(-36, spanH * 0.32, -wakeLen, spanH * 0.36 - wWave1);
      ctx.bezierCurveTo(-38, spanH * 0.76 + wWave2, -18, spanH * 1.02 - wWave1, 6, spanH * 0.72);
      ctx.closePath();
      ctx.fill();

      // Secondary undulating crimson-orange flame whip ribbons peeling off the sweeping crescent tips
      for (const side of [-1, 1] as const) {
        const sWave = Math.sin(worldTime * 25 + side * 1.4) * 3.0;
        const tipGrad = ctx.createLinearGradient(-wakeLen * 0.85, side * spanH * 0.9, -4, side * spanH * 0.95);
        tipGrad.addColorStop(0, 'rgba(249, 115, 22, 0)');
        tipGrad.addColorStop(0.55, 'rgba(225, 29, 72, 0.86)');
        tipGrad.addColorStop(1, 'rgba(253, 224, 71, 0.92)');
        ctx.strokeStyle = tipGrad;
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-8, side * spanH * 0.92);
        ctx.bezierCurveTo(
          -24,
          side * (spanH * 1.06) + sWave,
          -38,
          side * (spanH * 0.78) - sWave * 0.8,
          -wakeLen * 0.86,
          side * (spanH * 0.62) + sWave * 0.6
        );
        ctx.stroke();
      }

      // 3. Armored Pitch-Black Obsidian Crescent Blade with Swept Aerodynamic Dorsal Fangs
      const bodyGrad = ctx.createLinearGradient(-22, 0, noseX, 0);
      bodyGrad.addColorStop(0, '#040107');
      bodyGrad.addColorStop(0.55, '#120319');
      bodyGrad.addColorStop(1, '#260417');
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      // Razor forward crescent arc from upper horn -> spearhead tip -> lower horn
      ctx.moveTo(-14, -spanH);
      ctx.bezierCurveTo(6, -spanH * 0.74, noseX * 0.95, -spanH * 0.34, noseX + 6, 0);
      ctx.bezierCurveTo(noseX * 0.95, spanH * 0.34, 6, spanH * 0.74, -14, spanH);
      // Lower swept dorsal fangs & notched inner belly
      ctx.quadraticCurveTo(-8, spanH * 0.74, -22, spanH * 0.68);
      ctx.quadraticCurveTo(-11, spanH * 0.44, -15, spanH * 0.34);
      ctx.quadraticCurveTo(-4, spanH * 0.16, -18, 0);
      // Upper swept dorsal fangs
      ctx.quadraticCurveTo(-4, -spanH * 0.16, -15, -spanH * 0.34);
      ctx.quadraticCurveTo(-11, -spanH * 0.44, -22, -spanH * 0.68);
      ctx.quadraticCurveTo(-8, -spanH * 0.74, -14, -spanH);
      ctx.closePath();
      ctx.fill();

      // 4. Multi-Layered Glowing Beveled Cutting Edge (Crimson Outer Flare -> Magma Orange -> Gold Apex)
      ctx.strokeStyle = '#9f1239';
      ctx.lineWidth = 4.2;
      ctx.lineJoin = 'round';
      ctx.stroke();

      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-13, -spanH * 0.98);
      ctx.bezierCurveTo(6, -spanH * 0.73, noseX * 0.95, -spanH * 0.33, noseX + 5.5, 0);
      ctx.bezierCurveTo(noseX * 0.95, spanH * 0.33, 6, spanH * 0.73, -13, spanH * 0.98);
      ctx.stroke();

      const edgeGrad = ctx.createLinearGradient(-4, 0, noseX + 5, 0);
      edgeGrad.addColorStop(0, '#ea580c');
      edgeGrad.addColorStop(0.55, '#fb923c');
      edgeGrad.addColorStop(1, '#fde047');
      ctx.strokeStyle = edgeGrad;
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.moveTo(-7, -spanH * 0.84);
      ctx.bezierCurveTo(8, -spanH * 0.56, noseX * 0.9, -spanH * 0.22, noseX + 3.5, 0);
      ctx.bezierCurveTo(noseX * 0.9, spanH * 0.22, 8, spanH * 0.56, -7, spanH * 0.84);
      ctx.stroke();

      // 5. Etched Flowing Abyssal Runes & Traveling Magma Pulse Nodes Along Blade Spine
      const pulsePhase = (worldTime * 4.5) % 1;
      for (const side of [-1, 1] as const) {
        for (let r = 0; r < 4; r++) {
          const frac = ((r / 4) + pulsePhase) % 1;
          const rx = noseX * (1 - frac * 0.82) - 4;
          const ry = side * spanH * Math.pow(frac, 0.82) * 0.78;
          const glowAlpha = Math.sin(frac * Math.PI) * 0.92;
          ctx.fillStyle = r % 2 === 0 ? `rgba(253, 224, 71, ${glowAlpha})` : `rgba(244, 63, 94, ${glowAlpha})`;
          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(side * (-0.42 - frac * 0.38));
          ctx.beginPath();
          ctx.moveTo(4.2, 0);
          ctx.lineTo(0, -2.1);
          ctx.lineTo(-4.2, 0);
          ctx.lineTo(0, 2.1);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
      }

      // 6. Crackling Violet Abyssal Rift Fractures Across Obsidian Armor Plate
      const crackFlicker = 0.72 + 0.28 * Math.sin(worldTime * 32);
      ctx.strokeStyle = `rgba(192, 132, 252, ${crackFlicker})`;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const side of [-1, 1] as const) {
        const jx = Math.sin(worldTime * 27 + side) * 1.4;
        ctx.moveTo(-11, side * spanH * 0.48);
        ctx.lineTo(-1 + jx, side * spanH * 0.28);
        ctx.lineTo(9, side * spanH * 0.14);
        ctx.lineTo(15, 0);
        ctx.moveTo(-4, side * spanH * 0.62);
        ctx.lineTo(4 + jx, side * spanH * 0.38);
      }
      ctx.stroke();

      // 7. Real Forged Interlocking Demon Iron Chains Undulating in the Wake (NO dashed lines!)
      for (const side of [-1, 1] as const) {
        const anchorX = -10;
        const anchorY = side * spanH * 0.42;
        for (let c = 0; c < 6; c++) {
          const cf = c / 5;
          const lx = anchorX - c * 7.2;
          const ly = anchorY + side * (cf * 4.5) + Math.sin(worldTime * 22 - c * 0.9 + side) * 2.2;
          const linkAng = Math.sin(worldTime * 18 - c) * 0.22;
          ctx.save();
          ctx.translate(lx, ly);
          ctx.rotate(linkAng);
          if (c % 2 === 0) {
            ctx.strokeStyle = '#09020e';
            ctx.lineWidth = 2.4;
            ctx.beginPath();
            ctx.moveTo(-4.2, 0);
            ctx.lineTo(0, -2.2);
            ctx.lineTo(4.2, 0);
            ctx.lineTo(0, 2.2);
            ctx.closePath();
            ctx.stroke();
            ctx.strokeStyle = c < 2 ? '#e11d48' : '#7f1d1d';
            ctx.lineWidth = 1.25;
            ctx.stroke();
          } else {
            ctx.fillStyle = '#1f0711';
            ctx.fillRect(-3.6, -1.3, 7.2, 2.6);
            ctx.fillStyle = '#fb923c';
            ctx.fillRect(-2.8, -0.5, 5.6, 1.0);
          }
          ctx.restore();
        }
      }

      // 8. Blazing Magma Spearhead Core & Tightly Anchored Obsidian-Magma Wake Shards
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(noseX + 8.5, 0);
      ctx.lineTo(noseX - 4, -4.5);
      ctx.lineTo(noseX - 9, 0);
      ctx.lineTo(noseX - 4, 4.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e11d48';
      ctx.lineWidth = 1.3;
      ctx.stroke();

      for (let s = 0; s < 4; s++) {
        const side = s % 2 === 0 ? -1 : 1;
        const tier = Math.floor(s / 2);
        const drift = (worldTime * 15 + s * 2.8) % 14;
        const sx = -8 - tier * 10 - drift;
        const sy = side * (spanH * (0.14 + tier * 0.14)) + Math.sin(worldTime * 14 + s) * 1.5;
        render3DCrystalParticle(
          ctx,
          sx,
          sy,
          2.2 - tier * 0.3,
          worldTime * 1.4,
          s * 1.15,
          s % 2 === 0 ? '#f97316' : '#be123c',
          true
        );
      }
      break;
    }
    case 'race_angel_holy_spear': {
      // Celestial Feathered Pure White-Gold Seraph Crescent Wave
      const wakeG = ctx.createLinearGradient(-22, 0, 14, 0);
      wakeG.addColorStop(0, 'rgba(245, 158, 11, 0)');
      wakeG.addColorStop(0.55, 'rgba(253, 224, 71, 0.58)');
      wakeG.addColorStop(1, 'rgba(255, 255, 255, 0.94)');
      ctx.fillStyle = wakeG;
      ctx.beginPath();
      ctx.moveTo(15, 0);
      ctx.lineTo(-10, -12.5);
      ctx.lineTo(-20, 0);
      ctx.lineTo(-10, 12.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 4.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 0, 12.6, -1.1, 1.1);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(1, 0, 11.2, -0.92, 0.92);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(3, 0, 10.2, -0.78, 0.78);
      ctx.stroke();

      for (const fy of [-11, 11]) {
        ctx.fillStyle = '#fffbeb';
        ctx.beginPath();
        ctx.ellipse(-9, fy, 4.0, 1.25, fy < 0 ? -0.45 : 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'race_hybrid_light_wave':
    case 'race_hybrid_shadow_wave': {
      const isLightSide = kind === 'race_hybrid_light_wave';
      const mainC = isLightSide ? '#38bdf8' : '#a855f7';
      const coreC = isLightSide ? '#ffffff' : '#e879f9';
      if (!isLightSide) ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = isLightSide ? 'rgba(56, 189, 248, 0.28)' : 'rgba(168, 85, 247, 0.28)';
      ctx.beginPath();
      ctx.moveTo(13, 0);
      ctx.quadraticCurveTo(3, -10.5, -10, -9.2);
      ctx.quadraticCurveTo(-2, -3, -6, 0);
      ctx.quadraticCurveTo(-2, 3, -10, 9.2);
      ctx.quadraticCurveTo(3, 10.5, 13, 0);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = mainC;
      ctx.lineWidth = 3.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-1, 0, 10.4, -1.0, 1.0);
      ctx.stroke();

      ctx.strokeStyle = coreC;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(2, 0, 9.2, -0.8, 0.8);
      ctx.stroke();
      break;
    }
    default: {
      ctx.strokeStyle = tint;
      ctx.lineWidth = 3.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-2, 0, 9.5, -1.0, 1.0);
      ctx.stroke();
      break;
    }
  }

  ctx.restore();
  return true;
}
