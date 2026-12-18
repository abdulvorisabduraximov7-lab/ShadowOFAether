import {
  getBossAssetSpec,
  getLoadedBossAsset,
  type AssetDemonVisualSpec,
  type DemonPartSlice,
  type LoadedDemonAsset,
} from './demonAssetSprites';
import { render3DCrystalParticle, render3DFacetedProjectile } from './objects3d';
import { getExtrudedSprite25D, getTintedSpriteSilhouette } from './spriteExtrude25d';
import { getBossSprite } from './sprites';
import type { Boss, BossKind } from './types';

interface BossPartTransform {
  rot: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

const bossPartTintCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

function getBossPartTintCanvas(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  let byColor = bossPartTintCache.get(src);
  if (!byColor) {
    byColor = new Map<string, HTMLCanvasElement>();
    bossPartTintCache.set(src, byColor);
  }
  const existing = byColor.get(color);
  if (existing) return existing;

  const c = document.createElement('canvas');
  c.width = src.width;
  c.height = src.height;
  const g = c.getContext('2d');
  if (g) {
    g.drawImage(src, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
  }
  byColor.set(color, c);
  return c;
}

function computeBossAssetPartTransform(
  b: Boss,
  part: DemonPartSlice,
  t: number
): BossPartTransform {
  const breath = Math.sin(t * (b.phase === 2 ? 5.8 : 3.8));
  const isStaggered = (b.staggerTimer ?? 0) > 0 && !b.dying;
  const isHurt = b.hurtTimer > 0;
  const isCharge = b.state === 'charge';
  const isLeap = b.state === 'leap';
  const isSlam = b.state === 'slam';
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
  const moving = Math.abs(b.vx) > 8;
  const walkSw = moving ? Math.sin(b.animTime * (b.phase === 2 ? 12 : 9)) : breath * 0.2;

  let rot = 0;
  let dx = 0;
  let dy = 0;
  let sx = 1;
  let sy = 1;

  if (part.role === 'leg_front' || part.role === 'leg_back') {
    const isFront = part.role === 'leg_front';
    const sign = isFront ? 1 : -1;
    if (isStaggered) {
      rot = sign * 0.14;
      dy = 1.2;
    } else if (isLeap || Math.abs(b.vy) > 28) {
      rot = isFront ? -0.34 : 0.36;
      dy = isFront ? -3.0 : -1.5;
    } else if (isSlam) {
      rot = sign * 0.26;
      dy = 1.8;
    } else if (moving || isCharge) {
      const freq = isCharge ? 16.5 : 11.2;
      const stepPhase = Math.sin((isFront ? 0 : Math.PI) + b.animTime * freq);
      rot = -stepPhase * (isCharge ? 0.48 : 0.38);
      dy = Math.max(0, stepPhase) * -3.4;
      dx = stepPhase * 1.4;
    } else {
      rot = breath * 0.04 * sign;
    }
    return { rot, dx, dy, sx, sy };
  }

  if (part.role === 'skirt') {
    const drag = Math.max(-0.24, Math.min(0.24, -(b.vx * b.facing) / 260));
    rot = drag + Math.sin(t * 7.2) * 0.08 + (isCharge ? -0.18 : 0);
    sx = 1 + breath * 0.025;
    return { rot, dx, dy, sx, sy };
  }

  if (part.role === 'head') {
    if (isStaggered) {
      rot = -0.24 + Math.sin(t * 26) * 0.12;
      dy = 1.6;
    } else if (isHurt) {
      rot = -0.2;
      dx = -1.5;
    } else if (isCast) {
      rot = -0.14 + Math.sin(t * 14) * 0.05;
      dy = -1.2;
    } else if (isCharge || isSlam) {
      rot = 0.18;
      dx = 1.8;
      dy = 0.8;
    } else {
      rot = breath * 0.065;
      dy = breath * 0.65;
    }
    return { rot, dx, dy, sx, sy };
  }

  if (part.role === 'arm_back') {
    // Heavy spiked left gauntlet: hangs fierce at side, winds UP & slams DOWN in slam/charge!
    if (isStaggered) {
      rot = 0.3 + Math.sin(t * 20) * 0.14;
      dy = 2.0;
    } else if (isHurt) {
      rot = 0.24;
      dx = -1.2;
    } else if (isSlam) {
      const slamP = Math.sin(t * 16);
      rot = 0.72 - Math.max(0, slamP) * 1.48;
      dx = 3.2;
      dy = slamP > 0 ? 2.4 : -2.6;
    } else if (isCharge) {
      rot = -0.58 + Math.sin(t * 18) * 0.18;
      dx = 3.6;
      dy = -1.4;
    } else if (isCast) {
      rot = 0.42 + Math.sin(t * 12) * 0.12;
      dy = -1.8;
    } else if (isLeap) {
      rot = 0.82;
      dy = -2.2;
    } else {
      rot = walkSw * 0.3 + breath * 0.08;
      dy = breath * 0.8;
    }
    return { rot, dx, dy, sx, sy };
  }

  // arm_front: raised right violet-flame claw gauntlet
  if (isStaggered) {
    rot = 0.34 + Math.sin(t * 22) * 0.12;
    dy = 2.2;
  } else if (isHurt) {
    rot = -0.22;
    dx = -1.4;
  } else if (isCast) {
    rot = -0.34 - Math.sin(t * 15) * 0.14;
    dx = 2.4;
    dy = -3.4 - Math.cos(t * 15) * 1.2;
    sx = 1.07;
    sy = 1.07;
  } else if (isCharge || isSlam) {
    rot = 0.48 + Math.sin(t * 18) * 0.16;
    dx = 4.0;
    dy = -1.4;
  } else if (isLeap) {
    rot = -0.45;
    dy = -2.4;
  } else {
    rot = -walkSw * 0.24 - breath * 0.09;
    dy = -breath * 1.1;
  }
  return { rot, dx, dy, sx, sy };
}

function drawBossRigPart(
  ctx: CanvasRenderingContext2D,
  part: DemonPartSlice,
  tf: BossPartTransform,
  facing: 1 | -1,
  spriteX: number,
  spriteY: number,
  drawW: number,
  drawH: number,
  tintColor: string | null,
  alpha = 1,
  extraDx = 0,
  extraDy = 0,
  t = 0
): void {
  const baseCanvas = facing === 1 ? part.canvasR : part.canvasL;
  const img = tintColor ? getBossPartTintCanvas(baseCanvas, tintColor) : baseCanvas;
  const pivotPx = facing === 1 ? part.pivotX * drawW : (1 - part.pivotX) * drawW;
  const pivotPy = part.pivotY * drawH;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha !== 1) ctx.globalAlpha *= alpha;
  ctx.translate(spriteX + pivotPx + tf.dx * facing + extraDx, spriteY + pivotPy + tf.dy + extraDy);
  ctx.rotate(tf.rot * facing);
  ctx.scale(tf.sx, tf.sy);

  if (part.role === 'skirt') {
    // 10-slice billowing cloth wave on tattered waist armor/tassets
    const slices = 10;
    const shFull = img.height;
    const swFull = img.width;
    const startY = Math.max(0, part.boundsY * shFull);
    const endY = Math.min(shFull, (part.boundsY + part.boundsH) * shFull);
    const spanPy = Math.max(2, endY - startY);
    const stepSrc = spanPy / slices;
    const pivotSrcY = part.pivotY * shFull;
    const maxDist = Math.max(4, Math.max(Math.abs(startY - pivotSrcY), Math.abs(endY - pivotSrcY)));
    const scaleX = drawW / swFull;
    const scaleY = drawH / shFull;
    const bxR = facing === 1 ? part.boundsX : Math.max(0, 1 - (part.boundsX + part.boundsW));
    const sx0 = Math.max(0, Math.floor(bxR * swFull));
    const sw0 = Math.max(2, Math.min(swFull - sx0, Math.ceil(part.boundsW * swFull)));

    for (let i = 0; i < slices; i++) {
      const sy0 = startY + i * stepSrc;
      const sh0 = Math.min(shFull - sy0, stepSrc + 0.75);
      if (sh0 <= 0.2) continue;
      const u = Math.min(1, Math.abs(sy0 + sh0 * 0.5 - pivotSrcY) / maxDist);
      const bendX = Math.sin(t * 7.8 - u * 3.0) * 2.4 * Math.pow(u, 1.3);
      ctx.drawImage(
        img,
        sx0,
        sy0,
        sw0,
        sh0,
        sx0 * scaleX - pivotPx + bendX * facing,
        sy0 * scaleY - pivotPy,
        sw0 * scaleX,
        sh0 * scaleY + 0.45
      );
    }
  } else {
    ctx.drawImage(img, -pivotPx, -pivotPy, drawW, drawH);
  }
  ctx.restore();
}

function drawAbyssalFlameTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  t: number,
  seed: number,
  outerCol: string,
  midCol: string,
  coreCol: string
): void {
  const sway1 = Math.sin(t * 11.5 + seed) * (w * 0.45);
  const sway2 = Math.cos(t * 15.2 + seed * 1.7) * (w * 0.3);
  const tall = h * (0.86 + 0.24 * Math.sin(t * 13 + seed * 2.1));

  ctx.save();
  ctx.translate(x, y);
  // Outer violet flame body
  ctx.fillStyle = outerCol;
  ctx.beginPath();
  ctx.moveTo(-w * 0.5, 0);
  ctx.quadraticCurveTo(-w * 0.65 + sway1 * 0.4, -tall * 0.48, sway1, -tall);
  ctx.quadraticCurveTo(w * 0.65 + sway2 * 0.4, -tall * 0.44, w * 0.5, 0);
  ctx.closePath();
  ctx.fill();

  // Mid magenta flame tongue
  ctx.fillStyle = midCol;
  ctx.beginPath();
  ctx.moveTo(-w * 0.32, 0);
  ctx.quadraticCurveTo(-w * 0.38 + sway1 * 0.3, -tall * 0.42, sway1 * 0.72, -tall * 0.76);
  ctx.quadraticCurveTo(w * 0.38 + sway2 * 0.3, -tall * 0.36, w * 0.32, 0);
  ctx.closePath();
  ctx.fill();

  // Hot inner core diamond-spire
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.moveTo(-w * 0.14, 0);
  ctx.lineTo(sway1 * 0.45, -tall * 0.48);
  ctx.lineTo(w * 0.14, 0);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function renderArticulatedAssetBoss(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  spec: AssetDemonVisualSpec,
  asset: LoadedDemonAsset,
  drawH: number,
  worldTime: number,
  pal: { depth: string; rim: string; trim: string; core: string; accent: string },
  noWhite: boolean,
  isHurtFlash: boolean,
  isStaggered: boolean
): void {
  const drawW = drawH * asset.aspect;
  const spriteX = -drawW * 0.5;
  const spriteY = -drawH * 0.945;
  const isPhase2 = b.phase === 2;
  const isCharge = b.state === 'charge';
  const isSlam = b.state === 'slam';
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';

  const torsoImg = b.facing === 1 ? asset.torsoR : asset.torsoL;
  const torsoDepthImg = b.facing === 1 ? asset.torsoDepthR : asset.torsoDepthL;
  const bodyBob = Math.sin(worldTime * 4.2) * 1.1;
  const bodyLean = isCharge ? 0.08 * b.facing : isSlam ? 0.06 * b.facing : 0;

  const partTfs = new Map<DemonPartSlice, BossPartTransform>();
  for (const part of asset.parts) {
    partTfs.set(part, computeBossAssetPartTransform(b, part, worldTime));
  }
  const behindParts = asset.parts.filter((p) => p.layer === 'behind');
  const frontParts = asset.parts.filter((p) => p.layer === 'front');

  const depthDx = b.facing * 2.2;
  const depthDy = 1.6;
  const outerFlame = isPhase2 ? '#9333ea' : '#7e22ce';
  const midFlame = isPhase2 ? '#f43f5e' : '#c084fc';
  const coreFlame = isPhase2 ? '#fde047' : '#f5d0fe';

  // Animated Violet-Magenta Flame Plumes rising behind crown, pauldrons & gauntlets
  if (!b.dying) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = isPhase2 ? 0.88 : 0.72;
    // Crown centerpiece flame
    drawAbyssalFlameTongue(
      ctx,
      spriteX + (b.facing === 1 ? 0.46 : 0.54) * drawW,
      spriteY + 0.12 * drawH + bodyBob,
      drawW * 0.16,
      drawH * (isCast ? 0.24 : 0.17),
      worldTime,
      0.5,
      outerFlame,
      midFlame,
      coreFlame
    );
    // Left & Right spiked pauldron shoulder flames
    for (const s of [-1, 1]) {
      drawAbyssalFlameTongue(
        ctx,
        spriteX + (0.5 + s * 0.26) * drawW,
        spriteY + 0.30 * drawH + bodyBob,
        drawW * 0.14,
        drawH * (isCast || isCharge ? 0.22 : 0.15),
        worldTime,
        2.1 + s * 1.4,
        outerFlame,
        midFlame,
        coreFlame
      );
    }
    // Waist / Belt flames
    for (const s of [-1, 1]) {
      drawAbyssalFlameTongue(
        ctx,
        spriteX + (0.5 + s * 0.17) * drawW,
        spriteY + 0.62 * drawH + bodyBob,
        drawW * 0.09,
        drawH * 0.12,
        worldTime,
        4.3 + s,
        outerFlame,
        midFlame,
        coreFlame
      );
    }
    ctx.restore();
  }

  // 1. 2.5D Extruded Dark Depth Silhouette behind articulated torso & limbs
  ctx.save();
  ctx.globalAlpha *= 0.82;
  for (const part of behindParts) {
    drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, spec.depth, 1, depthDx, depthDy, worldTime);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(depthDx, bodyBob + depthDy);
  ctx.rotate(bodyLean);
  ctx.drawImage(torsoDepthImg, spriteX, spriteY, drawW, drawH);
  ctx.restore();
  for (const part of frontParts) {
    drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, spec.depth, 1, depthDx, depthDy, worldTime);
  }
  ctx.restore();

  // 2. Crisp Violet Rim Highlight Aura behind main body
  if (!b.dying) {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = isPhase2 ? 0.48 + Math.sin(worldTime * 11) * 0.12 : 0.28;
    const rimOff = -b.facing * 1.8;
    for (const part of behindParts) {
      drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, isPhase2 ? '#f43f5e' : spec.rim, 1, rimOff, -1.2, worldTime);
    }
    for (const part of frontParts) {
      drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, isPhase2 ? '#f43f5e' : spec.rim, 1, rimOff, -1.2, worldTime);
    }
    ctx.restore();
  }

  // 3. Main Articulated Painted Armor Layers: Behind Parts -> Breathing Torso -> Front Parts
  for (const part of behindParts) {
    drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, null, 1, 0, 0, worldTime);
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(0, bodyBob);
  ctx.rotate(bodyLean);
  ctx.drawImage(torsoImg, spriteX, spriteY, drawW, drawH);
  ctx.restore();
  for (const part of frontParts) {
    const isHeadOrArm = part.role === 'head' || part.role === 'arm_front' || part.role === 'arm_back';
    drawBossRigPart(
      ctx,
      part,
      partTfs.get(part)!,
      b.facing,
      spriteX,
      spriteY,
      drawW,
      drawH,
      null,
      1,
      0,
      isHeadOrArm ? bodyBob * 0.65 : 0,
      worldTime
    );
  }

  // 4. Head-anchored 4 Glowing Violet Eyes + Forehead Abyssal Crystal + Raised Claw Flame Burst!
  if (!b.dying) {
    const headPart = frontParts.find((p) => p.role === 'head');
    if (headPart) {
      const htf = partTfs.get(headPart)!;
      const hpX = b.facing === 1 ? headPart.pivotX * drawW : (1 - headPart.pivotX) * drawW;
      const hpY = headPart.pivotY * drawH;
      const eyePulse = 0.8 + 0.2 * Math.sin(worldTime * 14);
      ctx.save();
      ctx.translate(spriteX + hpX + htf.dx * b.facing, spriteY + hpY + htf.dy + bodyBob * 0.65);
      ctx.rotate(htf.rot * b.facing);
      ctx.scale(htf.sx, htf.sy);
      // Center of helm mask relative to head pivot (0.46, 0.27)
      const faceX = b.facing * (0.02 * drawW);
      const faceY = -0.08 * drawH;
      ctx.globalAlpha = eyePulse;
      // Forehead diamond amethyst gem
      drawStarGlint(ctx, faceX, faceY - drawH * 0.045, isCast ? 4.4 : 3.2, isPhase2 ? '#fde047' : '#e879f9');
      // Four piercing glowing demon eyes (2 upper, 2 lower)
      const eyeColor = isPhase2 ? '#fde047' : '#e879f9';
      const innerEye = isPhase2 ? '#f43f5e' : '#c084fc';
      for (const ex of [-drawW * 0.036, drawW * 0.036]) {
        for (const eyOff of [-drawH * 0.014, drawH * 0.012]) {
          drawEyeSlit(ctx, faceX + ex, faceY + eyOff, 2.3, 1.5, innerEye, eyeColor, b.facing * 0.14);
        }
      }
      ctx.restore();
    }

    // Raised right claw abyssal flame burst & rune sparks
    const clawPart = frontParts.find((p) => p.role === 'arm_front');
    if (clawPart) {
      const ctf = partTfs.get(clawPart)!;
      const cpX = b.facing === 1 ? clawPart.pivotX * drawW : (1 - clawPart.pivotX) * drawW;
      const cpY = clawPart.pivotY * drawH;
      ctx.save();
      ctx.translate(spriteX + cpX + ctf.dx * b.facing, spriteY + cpY + ctf.dy + bodyBob * 0.65);
      ctx.rotate(ctf.rot * b.facing);
      ctx.scale(ctf.sx, ctf.sy);
      const tipX = b.facing * drawW * 0.14;
      const tipY = -drawH * 0.12;
      drawAbyssalFlameTongue(
        ctx,
        tipX,
        tipY,
        drawW * 0.18,
        drawH * (isCast || isCharge || isSlam ? 0.28 : 0.19),
        worldTime,
        7.4,
        outerFlame,
        midFlame,
        coreFlame
      );
      drawStarGlint(ctx, tipX, tipY - drawH * 0.04, isCast ? 5.2 : 3.4, isPhase2 ? '#fde047' : '#e879f9');
      ctx.restore();
    }
  }

  // 5. Hurt / Stagger Emissive Flash Mask across articulated layers (ZERO white in Hell!)
  if ((isHurtFlash || (isStaggered && Math.floor(worldTime * 16) % 2 === 0)) && !b.dying) {
    const flashCol = isStaggered ? '#fde047' : noWhite ? '#fb923c' : '#ffffff';
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = isStaggered ? 0.36 : noWhite ? 0.54 : 0.65;
    for (const part of behindParts) {
      drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, flashCol, 1, 0, 0, worldTime);
    }
    const torsoFlash = getBossPartTintCanvas(torsoImg, flashCol);
    ctx.save();
    ctx.translate(0, bodyBob);
    ctx.rotate(bodyLean);
    ctx.drawImage(torsoFlash, spriteX, spriteY, drawW, drawH);
    ctx.restore();
    for (const part of frontParts) {
      const isHeadOrArm = part.role === 'head' || part.role === 'arm_front' || part.role === 'arm_back';
      drawBossRigPart(
        ctx,
        part,
        partTfs.get(part)!,
        b.facing,
        spriteX,
        spriteY,
        drawW,
        drawH,
        flashCol,
        1,
        0,
        isHeadOrArm ? bodyBob * 0.65 : 0,
        worldTime
      );
    }
    ctx.restore();
  }

  // 6. Phase 2 Overdrive Rim Pulse around articulated frame
  if (isPhase2 && !b.dying) {
    const p2Col = pal.trim;
    ctx.save();
    ctx.globalAlpha = 0.24 + Math.sin(worldTime * 12) * 0.12;
    for (const part of behindParts) {
      drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, p2Col, 1, b.facing * 1.6, -1.2, worldTime);
    }
    for (const part of frontParts) {
      drawBossRigPart(ctx, part, partTfs.get(part)!, b.facing, spriteX, spriteY, drawW, drawH, p2Col, 1, b.facing * 1.6, -1.2, worldTime);
    }
    ctx.restore();
  }
}

function isSovereignRigBoss(kind: BossKind): boolean {
  return (
    kind === 'vorthak_core' ||
    kind === 'seraphiel_fallen' ||
    kind === 'malgrath_abyssblade' ||
    kind === 'drakthar_hydra'
  );
}

function drawPolyShape(
  ctx: CanvasRenderingContext2D,
  pts: ReadonlyArray<readonly [number, number]>,
  fill: string | CanvasGradient,
  stroke?: string,
  lineWidth = 1.4
): void {
  if (pts.length < 3) return;
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i][0], pts[i][1]);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawLimbTaper(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  r1: number,
  r2: number,
  fill: string | CanvasGradient,
  highlight: string,
  outline = '#090612'
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(0.001, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  drawPolyShape(
    ctx,
    [
      [x1 + nx * r1, y1 + ny * r1],
      [x2 + nx * r2, y2 + ny * r2],
      [x2 - nx * r2, y2 - ny * r2],
      [x1 - nx * r1, y1 - ny * r1],
    ],
    fill,
    outline,
    1.5
  );
  // Crisp highlight edge along lit side
  ctx.strokeStyle = highlight;
  ctx.lineWidth = Math.max(1, r2 * 0.48);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1 + nx * (r1 * 0.42), y1 + ny * (r1 * 0.42));
  ctx.lineTo(x2 + nx * (r2 * 0.42), y2 + ny * (r2 * 0.42));
  ctx.stroke();
}

function drawEyeSlit(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  col: string,
  coreCol: string,
  slant = -0.22
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slant);
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(-w * 0.55, 0);
  ctx.lineTo(0, -h * 0.6);
  ctx.lineTo(w * 0.55, 0);
  ctx.lineTo(0, h * 0.55);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.moveTo(-w * 0.25, 0);
  ctx.lineTo(0, -h * 0.28);
  ctx.lineTo(w * 0.28, 0);
  ctx.lineTo(0, h * 0.28);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawStarGlint(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  col: string
): void {
  ctx.fillStyle = col;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.34, y - r * 0.34);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.34, y + r * 0.34);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.34, y + r * 0.34);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.34, y - r * 0.34);
  ctx.closePath();
  ctx.fill();
}

function renderVorthakRig(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  S: number,
  t: number,
  noWhite: boolean
): void {
  const moving = Math.abs(b.vx) > 10;
  const walk = moving ? Math.sin(t * 9.5) : 0;
  const breath = Math.sin(t * 3.4);
  const isCharge = b.state === 'charge';
  const isSlam = b.state === 'slam';
  const isLeap = b.state === 'leap';
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
  const bob = moving ? Math.abs(walk) * -3.2 : breath * 1.4;
  const crouch = isSlam && b.vy >= -20 ? 5.5 : isCharge ? 2.5 : 0;
  const bodyTilt = isCharge ? 0.2 : isSlam && b.vy >= -20 ? 0.16 : isCast ? -0.1 : 0;

  let bSh = -0.16 + walk * 0.48 + breath * 0.08;
  let bEl = 0.42;
  let fSh = 0.14 - walk * 0.48 - breath * 0.08;
  let fEl = 0.48;

  if (isCharge) {
    fSh = -1.35;
    fEl = 0.16;
    bSh = 0.72;
    bEl = 0.85;
  } else if (isSlam || isLeap) {
    if (b.vy < -25) {
      fSh = -2.4;
      bSh = -2.25;
      fEl = 0.3;
      bEl = 0.3;
    } else {
      fSh = 0.65;
      bSh = 0.55;
      fEl = 0.2;
      bEl = 0.2;
    }
  } else if (isCast) {
    const wave = Math.sin(t * 14) * 0.16;
    fSh = -1.05 + wave;
    bSh = -0.85 - wave;
    fEl = 0.28;
    bEl = 0.28;
  }

  ctx.save();
  ctx.scale(S, S);

  const coreHighlight = noWhite ? '#f5d0fe' : '#ffffff';
  const drawMechLeg = (hipX: number, hipY: number, ang: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(ang);
    const kneeY = 16;
    const footY = 33 - crouch * 0.5;
    const thighGrad = ctx.createLinearGradient(-5, 0, 6, kneeY);
    thighGrad.addColorStop(0, isBack ? '#1a152e' : '#2a2247');
    thighGrad.addColorStop(1, isBack ? '#2c244a' : '#4a3d75');
    const shinGrad = ctx.createLinearGradient(-4, kneeY, 5, footY);
    shinGrad.addColorStop(0, isBack ? '#241e3d' : '#3a305e');
    shinGrad.addColorStop(1, isBack ? '#342b57' : '#58498c');
    const hiCol = isBack ? '#4c4175' : '#7c69bf';
    drawLimbTaper(ctx, 0, 0, 1, kneeY, 6.5, 5.2, thighGrad, hiCol);
    drawLimbTaper(ctx, 1, kneeY, 0, footY, 5.4, 4.8, shinGrad, hiCol);
    // Glowing magenta knee sphere + star glint
    ctx.fillStyle = isBack ? '#c026d3' : '#e879f9';
    ctx.beginPath();
    ctx.arc(1, kneeY, 4.2, 0, Math.PI * 2);
    ctx.fill();
    drawStarGlint(ctx, 1, kneeY - 0.5, 2.2, coreHighlight);
    // Armored sabaton + purple glowing toe claws
    drawPolyShape(ctx, [[-6, footY - 2], [9, footY - 2], [11, footY + 5], [-7, footY + 5]], '#181426', '#090612');
    for (const tx of [4, 8, 11]) {
      drawPolyShape(ctx, [[tx - 1.5, footY + 3], [tx + 2.5, footY + 5.5], [tx - 1, footY + 6]], '#d946ef');
    }
    ctx.restore();
  };

  const drawMechArm = (shX: number, shY: number, shAng: number, elAng: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(shAng);
    const uGrad = ctx.createLinearGradient(-4, 2, 5, 16);
    uGrad.addColorStop(0, isBack ? '#1d1733' : '#322954');
    uGrad.addColorStop(1, isBack ? '#2d244d' : '#4f4280');
    const fGrad = ctx.createLinearGradient(-4, 0, 6, 17);
    fGrad.addColorStop(0, isBack ? '#251e40' : '#3e3366');
    fGrad.addColorStop(1, isBack ? '#352b59' : '#63539e');
    const hiCol = isBack ? '#57488a' : '#8d7ad1';
    // Towering armored pauldron + magenta orb + curved violet crystal horn
    drawPolyShape(ctx, [[-9, -6], [8, -8], [10, 4], [-8, 5]], isBack ? '#231c38' : '#3b3161', '#090612', 1.6);
    drawPolyShape(ctx, [[-4, -7], [-11, -20], [-2, -11]], '#7e22ce', '#090612', 1.2);
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(0, -2, 3.8, 0, Math.PI * 2);
    ctx.fill();
    drawStarGlint(ctx, -0.3, -2.3, 2.0, coreHighlight);

    // Upper arm -> elbow
    const elX = 0;
    const elY = 16;
    drawLimbTaper(ctx, 0, 2, elX, elY, 5.2, 4.4, uGrad, hiCol);
    ctx.save();
    ctx.translate(elX, elY);
    ctx.rotate(elAng);
    const handX = 0;
    const handY = 17;
    drawLimbTaper(ctx, 0, 0, handX, handY, 4.8, 5.6, fGrad, hiCol);
    // Forearm wrist crystal blade + surging energy edge on attack
    drawPolyShape(ctx, [[3, 2], [11, 10], [5, 16], [2, 11]], '#c026d3', '#090612', 1.2);
    drawPolyShape(ctx, [[4, 4], [9, 10], [5, 13]], '#f0abfc');
    if ((isCharge || isCast || isSlam) && !isBack) {
      drawPolyShape(ctx, [[5, 0], [16, 11], [6, 20], [3, 12]], 'rgba(232, 121, 249, 0.55)');
    }
    // Armored gauntlet + glowing knuckle orb
    drawPolyShape(ctx, [[-5.5, handY - 2], [6.5, handY - 2], [7, handY + 7], [-5, handY + 7]], '#1f1933', '#090612', 1.4);
    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.arc(4.5, handY + 2.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.restore();
  };

  // Back leg & back arm
  drawMechLeg(-9, -33 + crouch, -walk * 0.44 + (isCharge ? 0.35 : 0), true);

  ctx.save();
  ctx.translate(0, -34 + bob + crouch);
  ctx.rotate(bodyTilt);

  // Dorsal plasma jet thrusters (flare dynamically during dash/leap/cast)
  const thrustLen = isCharge ? 19 : isLeap && b.vy < -25 ? 16 : isCast ? 11 : 5;
  const jetFlicker = thrustLen + Math.sin(t * 28) * 3.5;
  drawPolyShape(ctx, [[-14, -22], [-21, -29], [-18, -17]], '#1e1b38', '#090612', 1.2);
  drawPolyShape(ctx, [[-19, -24], [-19 - jetFlicker, -29], [-18 - jetFlicker * 0.6, -21]], '#0ea5e9');
  drawPolyShape(ctx, [[-19, -24], [-19 - jetFlicker * 0.58, -27], [-18 - jetFlicker * 0.35, -22]], '#67e8f9');

  drawMechArm(-14, -22, bSh, bEl, true);

  // Pelvis + cyan waist core
  drawPolyShape(ctx, [[-13, -6], [13, -6], [10, 5], [-10, 5]], '#211c36', '#090612', 1.5);
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.ellipse(2, 0, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();

  // Heavy Sculpted Cyber Chest Armor with metallic gradient
  const chestGrad = ctx.createLinearGradient(-16, -28, 16, -6);
  chestGrad.addColorStop(0, '#221b3b');
  chestGrad.addColorStop(0.55, '#3b3066');
  chestGrad.addColorStop(1, '#55468f');
  drawPolyShape(ctx, [[-17, -28], [17, -28], [14, -6], [-14, -6]], chestGrad, '#090612', 1.7);
  drawPolyShape(ctx, [[-13, -25], [13, -25], [11, -9], [-11, -9]], '#43386b');
  // Magenta chest vents
  drawPolyShape(ctx, [[-12, -20], [-7, -21], [-8, -16], [-12, -16]], '#d946ef');
  drawPolyShape(ctx, [[8, -21], [13, -20], [13, -16], [9, -16]], '#e879f9');

  // Pulsing Cyan Chest Reactor Core + radiating plasma arcs on cast/Phase 2
  const rScale = 1 + Math.sin(t * 9) * 0.12 + (isCast ? 0.25 : 0);
  ctx.fillStyle = '#0284c7';
  ctx.beginPath();
  ctx.arc(2, -18, 7.2 * rScale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#67e8f9';
  ctx.beginPath();
  ctx.arc(2, -18, 5.0 * rScale, 0, Math.PI * 2);
  ctx.fill();
  drawStarGlint(ctx, 2, -18, 3.6 * rScale, coreHighlight);
  if (isCast || isCharge || b.phase === 2) {
    ctx.strokeStyle = isCast ? '#67e8f9' : '#e879f9';
    ctx.lineWidth = 1.25;
    for (let arc = 0; arc < 3; arc++) {
      const a0 = t * 8 + arc * 2.1;
      const r1 = 6.5 * rScale;
      const r2 = (isCast ? 14.5 : 11) * rScale;
      ctx.beginPath();
      ctx.moveTo(2 + Math.cos(a0) * r1, -18 + Math.sin(a0) * r1);
      ctx.lineTo(2 + Math.cos(a0 + 0.35) * (r1 + r2) * 0.5, -18 + Math.sin(a0 + 0.35) * (r1 + r2) * 0.5);
      ctx.lineTo(2 + Math.cos(a0 + 0.12) * r2, -18 + Math.sin(a0 + 0.12) * r2);
      ctx.stroke();
    }
  }

  // Horned Mech Helm + 5-point Violet Crown + Slanted Magenta Visor Eyes
  ctx.save();
  ctx.translate(1, -33);
  ctx.rotate(isCast ? -0.14 : isCharge ? 0.14 : breath * 0.05);
  drawPolyShape(ctx, [[-8, -10], [8, -10], [9, 1], [3, 5], [-6, 4]], '#26203d', '#090612', 1.5);
  drawPolyShape(ctx, [[-5, -9], [6, -9], [7, -1], [-4, -1]], '#4c4075');
  // Violet Crystal Crown Horns
  drawPolyShape(ctx, [[-2, -9], [1, -21], [4, -9]], '#e879f9', '#090612', 1.1);
  drawPolyShape(ctx, [[-7, -7], [-13, -17], [-3, -9]], '#a855f7', '#090612', 1.1);
  drawPolyShape(ctx, [[4, -9], [13, -17], [8, -7]], '#a855f7', '#090612', 1.1);
  // Fierce slanted visor eye slits
  drawEyeSlit(ctx, 1.8, -4.4, 4.4, 2.5, '#f0abfc', coreHighlight, -0.24);
  drawEyeSlit(ctx, 6.4, -4.4, 3.6, 2.2, '#f0abfc', coreHighlight, 0.22);
  ctx.restore();

  // Front Leg & Front Arm
  ctx.restore();
  drawMechLeg(8, -33 + crouch, walk * 0.44 - (isCharge ? 0.25 : 0), false);
  ctx.save();
  ctx.translate(0, -34 + bob + crouch);
  ctx.rotate(bodyTilt);
  drawMechArm(13, -22, fSh, fEl, false);
  ctx.restore();

  ctx.restore();
}

function renderSeraphielRig(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  S: number,
  t: number
): void {
  const hover = Math.sin(t * 4.4) * 3.8;
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
  const isCharge = b.state === 'charge';
  const isSlam = b.state === 'slam';
  const flapFreq = isCast || isCharge ? 10.2 : 6.4;
  const bodyTilt = isCharge ? 0.24 : isCast ? -0.1 : 0;

  ctx.save();
  ctx.scale(S, S);
  ctx.translate(0, -40 + hover);
  ctx.rotate(bodyTilt);

  // 1. SIX Individually Articulated 2-Segment Feathered Wings (3 Tiers x 2 Sides)
  const drawFeatherWing = (side: -1 | 1, tier: number) => {
    const phase = t * flapFreq - tier * 0.65 + (side === -1 ? 0.15 : 0);
    const flap = Math.sin(phase);
    const whip = Math.sin(phase - 0.65);
    const fold = isCharge ? -0.45 : isCast ? 0.34 : 0;
    const baseAngle = side * (0.28 + tier * 0.24 + flap * 0.36 + fold);
    const sy = 0.8 + (flap + 1) * 0.16;
    const len = 41 - tier * 5.5;
    const midX = side * len * 0.52;
    const midY = -12 + whip * 3.5;
    const tipX = side * len;
    const tipY = -5 + whip * 7.5;
    ctx.save();
    ctx.translate(side * 6, -15 + tier * 7.5);
    ctx.rotate(baseAngle);
    ctx.scale(1, sy);
    const wGrad = ctx.createLinearGradient(0, 0, tipX, tipY);
    wGrad.addColorStop(0, '#09090b');
    wGrad.addColorStop(0.55, tier === 1 ? '#2e1065' : '#181029');
    wGrad.addColorStop(1, tier % 2 === 0 ? '#7e22ce' : '#581c87');
    drawPolyShape(
      ctx,
      [
        [0, 0],
        [midX, midY],
        [tipX, tipY],
        [side * len * 0.84, tipY + 10],
        [side * len * 0.46, 7],
      ],
      wGrad,
      '#04020a',
      1.4
    );
    // Primary fanned feathers + gold-magenta tip glints
    for (let f = 0; f < 3; f++) {
      const fu = 0.55 + f * 0.21;
      const fx = side * len * fu;
      const fy = tipY * fu + f * 2.4;
      drawPolyShape(
        ctx,
        [
          [fx - side * 5, fy + 1],
          [fx + side * (7 - f * 1.2), fy - 5 + whip * 2.5],
          [fx + side * 2, fy + 6],
        ],
        f === 2 ? '#d946ef' : '#4c1d95',
        '#09090b',
        0.8
      );
    }
    drawStarGlint(ctx, tipX + side * 2, tipY - 2, 2.8, '#fde047');
    ctx.restore();
  };

  for (let tier = 2; tier >= 0; tier--) {
    drawFeatherWing(-1, tier);
    drawFeatherWing(1, tier);
  }

  // Faint spinning eclipse rune diamond behind shoulders on cast/Phase 2
  if (isCast || b.phase === 2) {
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(t * 1.6);
    ctx.strokeStyle = 'rgba(217, 70, 239, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const rx = Math.cos(a) * 19;
      const ry = Math.sin(a) * 19;
      if (k === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // 2. Flowing Silver Hair behind torso
  for (let h = 0; h < 3; h++) {
    const hw = Math.sin(t * 7.2 + h * 1.4) * 4.5;
    drawPolyShape(
      ctx,
      [
        [-5 + h * 4, -27],
        [-14 - h * 4 + hw, -6],
        [-10 - h * 3 + hw, -3],
        [0, -22],
      ],
      h === 1 ? '#e2e8f0' : '#94a3b8',
      '#334155',
      1.0
    );
  }

  // 3. Articulated Golden Greaves hovering & swaying
  const legSway = Math.sin(t * 5.0) * 0.16;
  for (const [lx, ang, isFront] of [[-5, 0.22 + legSway, false], [5, 0.14 - legSway, true]] as const) {
    ctx.save();
    ctx.translate(lx, 6);
    ctx.rotate(ang);
    drawLimbTaper(ctx, 0, 0, 0, 24, 3.6, 2.6, isFront ? '#eab308' : '#a16207', '#fef08a', '#451a03');
    drawPolyShape(ctx, [[-3, 22], [5, 22], [6, 28], [-3, 28]], '#ca8a04', '#451a03', 1.2);
    ctx.restore();
  }

  // 4. Flowing Tattered Gold & Violet Tassets/Skirt
  const skirtSway = Math.sin(t * 6.5) * 3.8 - Math.max(-6, Math.min(6, b.vx * 0.03));
  const skirtGrad = ctx.createLinearGradient(0, 3, skirtSway, 28);
  skirtGrad.addColorStop(0, '#581c87');
  skirtGrad.addColorStop(1, '#1e0636');
  drawPolyShape(
    ctx,
    [
      [-9, 3],
      [9, 3],
      [14 + skirtSway, 27],
      [2 + skirtSway * 0.6, 23],
      [-5 + skirtSway, 28],
      [-13 + skirtSway, 22],
    ],
    skirtGrad,
    '#09090b',
    1.3
  );
  drawPolyShape(ctx, [[-6, 4], [6, 4], [8 + skirtSway * 0.5, 20], [-7 + skirtSway * 0.5, 20]], '#ca8a04');

  // 5. Back Arm + Violet Flame Orb
  let bArmAng = 0.5 + Math.sin(t * 4.5) * 0.22;
  let fArmAng = -0.55 - Math.sin(t * 4.5) * 0.22;
  if (isCast) {
    bArmAng = -2.25 + Math.sin(t * 14) * 0.18;
    fArmAng = -1.95 - Math.sin(t * 14) * 0.18;
  } else if (isCharge) {
    bArmAng = 1.15;
    fArmAng = -1.25;
  } else if (isSlam) {
    bArmAng = 0.55;
    fArmAng = 0.45;
  }

  const drawSeraphArm = (shX: number, shY: number, shAng: number, isFront: boolean) => {
    ctx.save();
    ctx.translate(shX, shY);
    ctx.rotate(shAng);
    drawPolyShape(ctx, [[-5, -4], [6, -5], [7, 3], [-4, 4]], isFront ? '#eab308' : '#a16207', '#451a03', 1.3);
    drawLimbTaper(ctx, 0, 2, 0, 18, 3.2, 2.5, isFront ? '#fde047' : '#ca8a04', '#fef08a', '#451a03');
    // Blazing Twin Violet Flame Orb at palm + flame ribbon tail on cast/charge
    const orbR = (isCast ? 7.2 : 5.0) + Math.sin(t * 16 + (isFront ? 0 : 2)) * 1.1;
    if (isCast || isCharge) {
      const tailJ = Math.sin(t * 22 + (isFront ? 0 : 1.7)) * 4;
      drawPolyShape(ctx, [[-orbR * 0.6, 21], [0, 21 + orbR * 2.5 + tailJ], [orbR * 0.6, 21]], 'rgba(217, 70, 239, 0.55)');
    }
    ctx.fillStyle = '#a855f7';
    ctx.beginPath();
    ctx.arc(0, 21, orbR * 1.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(0, 21, orbR * 0.8, 0, Math.PI * 2);
    ctx.fill();
    drawStarGlint(ctx, 0, 21, orbR * 0.68, '#fde047');
    ctx.restore();
  };

  drawSeraphArm(-9, -15, bArmAng, false);

  // 6. Sculpted Golden Seraph Cuirass + Violet Eclipse Heart Gem
  const cuirassGrad = ctx.createLinearGradient(-10, -18, 10, 4);
  cuirassGrad.addColorStop(0, '#fef08a');
  cuirassGrad.addColorStop(0.55, '#eab308');
  cuirassGrad.addColorStop(1, '#a16207');
  drawPolyShape(ctx, [[-10, -18], [10, -18], [8, 4], [-8, 4]], '#ca8a04', '#451a03', 1.5);
  drawPolyShape(ctx, [[-7, -16], [7, -16], [6, 2], [-6, 2]], cuirassGrad);
  drawPolyShape(ctx, [[1, -13], [5, -9], [1, -4], [-3, -9]], '#9333ea', '#09090b', 1.1);
  drawStarGlint(ctx, 1, -9, 2.3, '#f0abfc');

  // 7. Golden Face Mask + Slanted Violet Eyes + Floating Broken Dark Purple-Fire Crown Halo
  ctx.save();
  ctx.translate(1, -24);
  drawPolyShape(ctx, [[-5.5, -6], [5.5, -6], [4.5, 4], [0, 6], [-4.5, 4]], '#fde047', '#451a03', 1.3);
  drawEyeSlit(ctx, -0.4, -1.7, 3.0, 1.9, '#c026d3', '#f5d0fe', -0.2);
  drawEyeSlit(ctx, 3.2, -1.7, 2.8, 1.8, '#c026d3', '#f5d0fe', 0.2);

  // Broken Crown Halo hovering & burning above brow
  ctx.save();
  ctx.translate(0, -12 + Math.sin(t * 5.2) * 1.4);
  ctx.rotate(Math.sin(t * 3.1) * 0.08);
  ctx.strokeStyle = '#09090b';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 12.5, 4.2, 0, 0.25, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = '#a855f7';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  for (const fx of [-8, 0, 8]) {
    const fh = 5.5 + Math.sin(t * 14 + fx) * 2.2;
    drawPolyShape(ctx, [[fx - 2.2, -1], [fx, -1 - fh], [fx + 2.2, -1]], '#d946ef');
    drawPolyShape(ctx, [[fx - 1, -1], [fx, -1 - fh * 0.55], [fx + 1, -1]], '#fde047');
  }
  ctx.restore();
  ctx.restore();

  // 8. Front Arm
  drawSeraphArm(9, -15, fArmAng, true);

  ctx.restore();
}

function renderMalgrathRig(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  S: number,
  t: number,
  noWhite: boolean
): void {
  const moving = Math.abs(b.vx) > 10;
  const walk = moving ? Math.sin(t * 9.8) : 0;
  const breath = Math.sin(t * 3.6);
  const isCharge = b.state === 'charge';
  const isSlam = b.state === 'slam';
  const isLeap = b.state === 'leap';
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
  const bob = moving ? Math.abs(walk) * -3.0 : breath * 1.3;
  const crouch = isSlam && b.vy >= -20 ? 5.5 : isCharge ? 3.5 : 0;
  const bodyTilt = isCharge ? 0.26 : isSlam && b.vy >= -20 ? 0.22 : isCast ? -0.14 : 0;

  // Sword Arm + Colossal Greatsword Kinematics!
  let swSh = -0.35 + breath * 0.14 - walk * 0.22;
  let swWr = -0.35 + breath * 0.08;
  let clawSh = 0.28 + walk * 0.42;
  let clawEl = 0.45;

  if (isCharge) {
    // Levels greatsword horizontally forward for blitz rush!
    swSh = -0.78;
    swWr = 1.05;
    clawSh = -0.85;
    clawEl = 0.25;
  } else if (isSlam || isLeap) {
    if (b.vy < -25) {
      // Rising overhead windup!
      swSh = -2.05;
      swWr = -0.45;
      clawSh = 0.65;
    } else {
      // Crushing downward cleave!
      swSh = 0.65;
      swWr = 0.55;
      clawSh = 0.85;
    }
  } else if (isCast) {
    const wave = Math.sin(t * 15) * 0.55;
    swSh = -1.35 + wave;
    swWr = 0.25 + wave * 0.4;
    clawSh = -0.95;
  }

  ctx.save();
  ctx.scale(S, S);

  // 1. 6-Segment Articulated Spiked Obsidian Tail whipping behind
  ctx.save();
  ctx.translate(-8, -32 + bob + crouch);
  let tx = 0;
  let ty = 0;
  let tang = 0.35 + Math.sin(t * 6.5) * 0.22 + (isCharge || isSlam ? -0.35 : 0);
  for (let seg = 0; seg < 6; seg++) {
    const segLen = 5.8 - seg * 0.4;
    const nx = tx - Math.cos(tang) * segLen;
    const ny = ty + Math.sin(tang) * segLen;
    drawLimbTaper(ctx, tx, ty, nx, ny, 3.6 - seg * 0.42, 3.1 - seg * 0.42, '#09090b', '#3f3f52', '#020205');
    if (seg % 2 === 1) {
      drawPolyShape(ctx, [[nx - 1, ny], [nx - 2, ny - 4], [nx + 2, ny - 1]], '#a855f7');
    }
    tx = nx;
    ty = ny;
    tang += Math.sin(t * 7.4 + seg * 0.85) * 0.26 - 0.16;
  }
  // Glowing purple spear tip
  drawPolyShape(
    ctx,
    [
      [tx + 2, ty - 2],
      [tx - 8, ty - 5],
      [tx - 3, ty + 4],
    ],
    '#d946ef',
    '#09090b',
    1.2
  );
  ctx.restore();

  // 2. Muscular Plated Obsidian Legs
  const drawObsidianLeg = (hipX: number, hipY: number, ang: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(ang);
    const kneeY = 15;
    const footY = 31 - crouch * 0.5;
    drawLimbTaper(ctx, 0, 0, 1, kneeY, 5.5, 4.4, isBack ? '#09090b' : '#181824', isBack ? '#272736' : '#4b4b63');
    drawLimbTaper(ctx, 1, kneeY, 0, footY, 4.5, 3.8, isBack ? '#181824' : '#272736', '#52526b');
    ctx.fillStyle = '#4b4b63';
    ctx.beginPath();
    ctx.arc(1, kneeY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    drawPolyShape(ctx, [[-4, footY - 1], [8, footY - 1], [10, footY + 4], [-5, footY + 4]], '#09090b', '#020205');
    ctx.restore();
  };

  drawObsidianLeg(-7, -31 + crouch, -walk * 0.45 + (isCharge ? 0.35 : 0), true);

  ctx.save();
  ctx.translate(0, -32 + bob + crouch);
  ctx.rotate(bodyTilt);

  // 3. Back Claw Arm
  ctx.save();
  ctx.translate(-11, -21);
  ctx.rotate(clawSh);
  drawLimbTaper(ctx, 0, 0, 0, 14, 4.4, 3.6, '#181821', '#3f3f52');
  ctx.translate(0, 14);
  ctx.rotate(clawEl);
  drawLimbTaper(ctx, 0, 0, 0, 14, 3.8, 3.2, '#272736', '#6b7280');
  for (const cx of [-2.5, 0, 2.5]) {
    drawPolyShape(ctx, [[cx - 1, 13], [cx, 20], [cx + 1.5, 13]], '#cbd5e1', '#09090b', 0.8);
  }
  ctx.restore();

  // 4. Purple Waistband + Tattered Loincloth
  const clothWave = Math.sin(t * 7.2) * 3.5;
  drawPolyShape(ctx, [[-11, -6], [11, -6], [10, 2], [-10, 2]], '#581c87', '#09090b', 1.4);
  drawPolyShape(
    ctx,
    [[-6, 1], [6, 1], [8 + clothWave * 0.5, 19], [0 + clothWave, 15], [-7 + clothWave * 0.6, 20]],
    '#7e22ce',
    '#09090b',
    1.2
  );

  // 5. Muscular Jet-Black Obsidian Chest + Pauldrons + Phase 2 Fissure Runes
  const obChestGrad = ctx.createLinearGradient(-14, -26, 14, -5);
  obChestGrad.addColorStop(0, '#09090d');
  obChestGrad.addColorStop(0.55, '#252538');
  obChestGrad.addColorStop(1, '#3d3d57');
  drawPolyShape(ctx, [[-14, -26], [14, -26], [11, -5], [-11, -5]], obChestGrad, '#020205', 1.6);
  drawPolyShape(ctx, [[-11, -24], [11, -24], [8, -8], [-8, -8]], '#272736');
  drawPolyShape(ctx, [[-6, -22], [6, -22], [4, -14], [-4, -14]], '#4b4b63');
  if (b.phase === 2 || isCast || isSlam) {
    ctx.strokeStyle = b.phase === 2 ? '#e879f9' : '#a855f7';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -23);
    ctx.lineTo(-2.5, -16);
    ctx.lineTo(2, -12);
    ctx.lineTo(0, -7);
    ctx.stroke();
  }

  // 6. Snarling Obsidian Head + Slanted Crimson Eyes + Curved Purple Horns
  ctx.save();
  ctx.translate(2, -31);
  ctx.rotate(isCharge ? 0.14 : breath * 0.05);
  drawPolyShape(ctx, [[-6, -7], [6, -7], [7, 2], [2, 5], [-5, 4]], '#09090b', '#020205', 1.4);
  drawPolyShape(ctx, [[-4, -6], [5, -6], [5, 1], [-3, 1]], '#272736');
  drawEyeSlit(ctx, 1.8, -2.5, 3.6, 2.1, '#f43f5e', '#fde047', -0.26);
  drawEyeSlit(ctx, 5.5, -2.5, 2.8, 1.9, '#f43f5e', '#fde047', 0.24);
  drawPolyShape(ctx, [[-3, -6], [-11, -17], [-6, -18], [0, -7]], '#a855f7', '#09090b', 1.1);
  drawPolyShape(ctx, [[3, -6], [12, -17], [7, -18], [1, -7]], '#e879f9', '#09090b', 1.1);
  ctx.restore();

  ctx.restore();

  // 7. Front Leg
  drawObsidianLeg(7, -31 + crouch, walk * 0.45 - (isCharge ? 0.3 : 0), false);

  // 8. Front Arm + COLOSSAL GLOWING PURPLE GREATSWORD!
  ctx.save();
  ctx.translate(0, -32 + bob + crouch);
  ctx.rotate(bodyTilt);
  ctx.translate(11, -21);
  // Pauldron
  drawPolyShape(ctx, [[-6, -5], [7, -5], [8, 4], [-5, 4]], '#181821', '#09090b', 1.4);
  ctx.rotate(swSh);
  drawLimbTaper(ctx, 0, 0, 0, 14, 4.6, 3.8, '#272736', '#6b7280');
  ctx.translate(0, 14);
  ctx.rotate(swWr);
  drawLimbTaper(ctx, 0, 0, 0, 13, 4.0, 3.6, '#3f3f52', '#94a3b8');

  // Colossal Greatsword gripped in hand (0, 12) extending upward along -Y!
  ctx.save();
  ctx.translate(0, 12);
  // Pommel + grip
  drawLimbTaper(ctx, 0, -4, 0, 14, 2.2, 2.2, '#581c87', '#a855f7', '#09090b');
  // Horned Crossguard
  drawPolyShape(ctx, [[-9, -3], [9, -3], [11, -7], [5, -1], [-5, -1], [-11, -7]], '#cbd5e1', '#09090b', 1.2);
  // Huge Glowing Amethyst Greatsword Blade
  const bladeGrad = ctx.createLinearGradient(-6, -3, 6, -54);
  bladeGrad.addColorStop(0, '#4c1d95');
  bladeGrad.addColorStop(0.6, '#9333ea');
  bladeGrad.addColorStop(1, '#d946ef');
  drawPolyShape(
    ctx,
    [
      [-5.5, -3],
      [5.5, -3],
      [6.5, -44],
      [0, -56],
      [-6.5, -44],
    ],
    bladeGrad,
    '#09090b',
    1.5
  );
  drawPolyShape(
    ctx,
    [
      [-3.5, -5],
      [3.5, -5],
      [4.2, -43],
      [0, -53],
      [-4.2, -43],
    ],
    '#a855f7'
  );
  drawPolyShape(ctx, [[-1.3, -6], [1.3, -6], [1.5, -43], [0, -50], [-1.5, -43]], noWhite ? '#f0abfc' : '#ffffff');

  // Pulsing amethyst rune chevrons up the blade spine
  for (let r = 0; r < 3; r++) {
    const ry = -14 - r * 11;
    drawStarGlint(ctx, 0, ry, 2.4, '#fde047');
  }

  // Multi-layered tapered amethyst cleave arc during charge/slam/cast
  if (isCharge || isSlam || isCast) {
    const sweep = Math.sin(t * 16) * 0.25;
    drawPolyShape(
      ctx,
      [
        [0, -57],
        [-22, -42 + sweep * 12],
        [-19, -18],
        [-6, -24],
        [-11, -40],
      ],
      'rgba(217, 70, 239, 0.42)'
    );
    drawPolyShape(
      ctx,
      [
        [0, -56],
        [-15, -41 + sweep * 8],
        [-12, -21],
        [-7, -38],
      ],
      'rgba(245, 208, 254, 0.68)'
    );
  }
  ctx.restore();
  ctx.restore();

  ctx.restore();
}

function renderDraktharRig(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  S: number,
  t: number
): void {
  const moving = Math.abs(b.vx) > 10;
  const walk = moving ? Math.sin(t * 8.6) : 0;
  const isCast = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
  const isCharge = b.state === 'charge';
  const isSlam = b.state === 'slam';
  const flapFreq = isCast || isCharge || isSlam ? 10.5 : 6.0;
  const flap = Math.sin(t * flapFreq);
  const bob = moving ? Math.abs(walk) * -2.8 : Math.sin(t * 3.8) * 1.8;

  ctx.save();
  ctx.scale(S, S);
  ctx.translate(0, -34 + bob);

  // 1. Giant Articulated Bat Wings (Shoulder -> Elbow -> Finger Ribs + Molten Membrane)
  const drawDragonWing = (side: -1 | 1) => {
    const wingAngle = side * (0.24 + flap * 0.44 + (isCharge ? -0.32 : isCast ? 0.25 : 0));
    const sy = 0.76 + (flap + 1) * 0.19;
    ctx.save();
    ctx.translate(side * 10, -24);
    ctx.rotate(wingAngle);
    ctx.scale(1, sy);

    const elbowX = side * 22;
    const elbowY = -22;
    const tipX = side * 42;
    const tipY = -12 + flap * 5;
    const midEdgeX = side * 34;
    const midEdgeY = 6 + flap * 3;
    const lowEdgeX = side * 20;
    const lowEdgeY = 12;

    const grad = ctx.createLinearGradient(0, -10, tipX, midEdgeY);
    grad.addColorStop(0, '#450a0a');
    grad.addColorStop(0.55, '#b91c1c');
    grad.addColorStop(1, '#f97316');

    drawPolyShape(
      ctx,
      [
        [0, 0],
        [elbowX, elbowY],
        [tipX, tipY],
        [midEdgeX, midEdgeY],
        [lowEdgeX, lowEdgeY],
        [side * 6, 8],
      ],
      grad,
      '#1c080a',
      1.6
    );
    // Glowing magma membrane veins radiating from elbow
    ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(elbowX, elbowY);
    ctx.lineTo((tipX + midEdgeX) * 0.5, (tipY + midEdgeY) * 0.5);
    ctx.moveTo(elbowX, elbowY);
    ctx.lineTo((midEdgeX + lowEdgeX) * 0.5, (midEdgeY + lowEdgeY) * 0.5);
    ctx.stroke();
    // Finger bone struts
    drawLimbTaper(ctx, 0, 0, elbowX, elbowY, 3.4, 2.4, '#1c080a', '#7f1d1d', '#090204');
    drawLimbTaper(ctx, elbowX, elbowY, tipX, tipY, 2.4, 1.4, '#1c080a', '#991b1b', '#090204');
    drawLimbTaper(ctx, elbowX, elbowY, midEdgeX, midEdgeY, 2.0, 1.2, '#450a0a', '#dc2626', '#090204');
    drawLimbTaper(ctx, elbowX, elbowY, lowEdgeX, lowEdgeY, 1.8, 1.1, '#450a0a', '#dc2626', '#090204');
    // Golden wing thumb claw at apex
    drawPolyShape(
      ctx,
      [[elbowX - side * 2, elbowY], [elbowX + side * 4, elbowY - 7], [elbowX + side * 3, elbowY + 1]],
      '#fbbf24',
      '#451a03',
      1.0
    );
    ctx.restore();
  };

  drawDragonWing(-1);
  drawDragonWing(1);

  // 2. 7-Segment Articulated Spiked Fire Dragon Tail
  ctx.save();
  ctx.translate(-9, 10);
  let tx = 0;
  let ty = 0;
  let tang = 0.25 + Math.sin(t * 5.8) * 0.22;
  for (let seg = 0; seg < 7; seg++) {
    const segLen = 6.2 - seg * 0.45;
    const nx = tx - Math.cos(tang) * segLen;
    const ny = ty + Math.sin(tang) * segLen;
    drawLimbTaper(
      ctx,
      tx,
      ty,
      nx,
      ny,
      4.5 - seg * 0.48,
      3.9 - seg * 0.48,
      seg % 2 === 0 ? '#7f1d1d' : '#b91c1c',
      '#f97316',
      '#1c080a'
    );
    drawPolyShape(ctx, [[nx - 1, ny], [nx - 1.5, ny - 4.5], [nx + 2.5, ny - 1]], '#dc2626');
    tx = nx;
    ty = ny;
    tang += Math.sin(t * 6.8 + seg * 0.7) * 0.24 - 0.14;
  }
  ctx.restore();

  // 3. Heavy Clawed Dragon Legs + Forearms
  const drawDragonLeg = (hipX: number, hipY: number, ang: number, isBack: boolean) => {
    ctx.save();
    ctx.translate(hipX, hipY);
    ctx.rotate(ang);
    drawLimbTaper(ctx, 0, 0, 2, 14, 5.4, 4.2, isBack ? '#450a0a' : '#7f1d1d', '#dc2626', '#1c080a');
    drawLimbTaper(ctx, 2, 14, 0, 29, 4.2, 3.6, isBack ? '#7f1d1d' : '#991b1b', '#f97316', '#1c080a');
    for (const cx of [-3, 2, 7]) {
      drawPolyShape(ctx, [[cx - 1.5, 28], [cx + 2, 33], [cx + 2.5, 27]], '#fbbf24', '#451a03', 0.9);
    }
    ctx.restore();
  };

  drawDragonLeg(-8, 6, -walk * 0.38, true);

  // 4. Sculpted Red/Black Dragon Torso with Glowing Molten-Gold Belly Plates
  drawPolyShape(ctx, [[-14, -24], [14, -24], [16, 4], [11, 14], [-11, 14], [-15, 4]], '#450a0a', '#1c080a', 1.7);
  drawPolyShape(ctx, [[-11, -21], [11, -21], [12, 3], [8, 12], [-8, 12], [-11, 3]], '#7f1d1d');
  for (let p = 0; p < 6; p++) {
    const py = -18 + p * 4.8;
    const pw = 8.5 - Math.abs(p - 2.5) * 0.9;
    drawPolyShape(ctx, [[-pw, py], [pw, py], [pw * 0.85, py + 3.6], [0, py + 4.8], [-pw * 0.85, py + 3.6]], p % 2 === 0 ? '#f97316' : '#fbbf24', '#450a0a', 0.9);
    drawPolyShape(ctx, [[-pw * 0.45, py + 0.6], [pw * 0.45, py + 0.6], [0, py + 3.2]], '#fde047');
  }

  drawDragonLeg(7, 6, walk * 0.38, false);

  // Clawed Forearms
  for (const [fx, fAng, isF] of [[-12, -0.35 + walk * 0.28, false], [12, 0.35 - walk * 0.28, true]] as const) {
    ctx.save();
    ctx.translate(fx, -12);
    ctx.rotate(fAng + (isSlam || isCharge ? 0.55 : 0));
    drawLimbTaper(ctx, 0, 0, isF ? 6 : -6, 13, 3.6, 2.8, '#7f1d1d', '#dc2626', '#1c080a');
    drawPolyShape(ctx, [[isF ? 4 : -8, 12], [isF ? 10 : -4, 18], [isF ? 8 : -2, 11]], '#fbbf24');
    ctx.restore();
  }

  // 5. THREE Independently Weaving Serpentine Necks & Heads + Hinged Roaring Jaws!
  const headConfigs = [
    { bx: -7, by: -21, hx: -19, hy: -44, dir: -1 as const, phase: 0, scale: 0.92 },
    { bx: 8, by: -20, hx: 22, hy: -42, dir: 1 as const, phase: 2.1, scale: 0.94 },
    { bx: 1, by: -23, hx: 3, hy: -56, dir: 1 as const, phase: 4.2, scale: 1.06 },
  ];

  const isRoaring = isCast || isCharge || isSlam;
  for (const hc of headConfigs) {
    const swayX = Math.sin(t * 4.2 + hc.phase) * 4.2 + (isCharge ? 5.5 : 0);
    const swayY = Math.cos(t * 5.0 + hc.phase) * 3.4 + (isRoaring ? -2.5 : 0);
    const ex = hc.hx + swayX;
    const ey = hc.hy + swayY;
    const ctrlX = (hc.bx + ex) * 0.5 + hc.dir * 5 + swayX * 0.4;
    const ctrlY = (hc.by + ey) * 0.5 + 3;

    // Segmented Serpentine Neck
    const segs = 5;
    let px = hc.bx;
    let py = hc.by;
    for (let s = 1; s <= segs; s++) {
      const u = s / segs;
      const iu = 1 - u;
      const nx = iu * iu * hc.bx + 2 * iu * u * ctrlX + u * u * ex;
      const ny = iu * iu * hc.by + 2 * iu * u * ctrlY + u * u * ey;
      drawLimbTaper(ctx, px, py, nx, ny, 4.4 * hc.scale, 3.6 * hc.scale, '#7f1d1d', '#f97316', '#1c080a');
      // Sculpted molten belly scale diamond
      const mx = (px + nx) * 0.5;
      const my = (py + ny) * 0.5;
      drawPolyShape(ctx, [[mx - 1.8, my], [mx + 0.5, my - 1.5], [mx + 2.2, my], [mx + 0.5, my + 1.5]], '#fbbf24');
      px = nx;
      py = ny;
    }

    // Articulated Dragon Head + Hinged Roaring Jaw
    ctx.save();
    ctx.translate(ex, ey);
    ctx.scale(hc.scale, hc.scale);
    const headRot = Math.sin(t * 4.2 + hc.phase) * 0.14 + (isCharge ? 0.18 : 0);
    ctx.rotate(headRot);
    const jawOpen = (isRoaring ? 0.52 : 0.22) + Math.abs(Math.sin(t * 7.5 + hc.phase)) * 0.18;

    // Upper skull & curved golden horns
    drawPolyShape(ctx, [[-6, -5], [8, -4], [11, 1], [-4, 2]], '#450a0a', '#1c080a', 1.4);
    drawPolyShape(ctx, [[-4, -4], [7, -3], [8, 0], [-2, 0]], '#b91c1c');
    drawPolyShape(ctx, [[-3, -4], [-10, -13], [-5, -14], [0, -5]], '#d97706', '#451a03', 1.0);
    drawPolyShape(ctx, [[1, -4], [-4, -12], [0, -12], [4, -4]], '#fde047', '#451a03', 1.0);
    // Glowing slanted molten eye slit
    drawEyeSlit(ctx, 3.8, -1.8, 3.6, 2.1, '#f97316', '#fde047', -0.25);

    // Blazing molten throat glow + fire-breath tongues inside roaring jaws
    if (jawOpen > 0.22) {
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(4, 2.2, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(4.5, 2.2, 1.8, 0, Math.PI * 2);
      ctx.fill();
      if (isRoaring) {
        const bLen = 14 + Math.sin(t * 24 + hc.phase) * 4.5;
        drawPolyShape(ctx, [[6, 0.5], [7 + bLen, -3.5], [8 + bLen * 1.15, 3], [6, 4.5]], 'rgba(249, 115, 22, 0.65)');
        drawPolyShape(ctx, [[6, 1.5], [7 + bLen * 0.68, 0], [6 + bLen * 0.55, 3.2]], 'rgba(253, 224, 71, 0.85)');
      }
    }

    // Hinged Lower Jaw + razor fangs
    ctx.save();
    ctx.translate(-2, 1.5);
    ctx.rotate(jawOpen);
    drawPolyShape(ctx, [[0, 0], [10, 0.5], [8, 3.8], [0, 3.5]], '#7f1d1d', '#1c080a', 1.2);
    drawPolyShape(ctx, [[6.2, 0.2], [7.2, -1.7], [8.2, 0.3]], '#fef08a');
    drawPolyShape(ctx, [[3.2, 0.1], [4.1, -1.5], [5.0, 0.2]], '#fef08a');
    ctx.restore();

    ctx.restore();
  }

  ctx.restore();
}

function renderSovereignBossRig(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  drawSize: number,
  worldTime: number,
  pal: { depth: string; rim: string; trim: string; core: string; accent: string },
  noWhite: boolean,
  isHurtFlash: boolean,
  isStaggered: boolean
): void {
  const S = drawSize / 88;
  ctx.save();
  ctx.scale(b.facing, 1);

  const drawSelectedRig = () => {
    if (b.kind === 'vorthak_core') {
      renderVorthakRig(ctx, b, S, worldTime, noWhite);
    } else if (b.kind === 'seraphiel_fallen') {
      renderSeraphielRig(ctx, b, S, worldTime);
    } else if (b.kind === 'malgrath_abyssblade') {
      renderMalgrathRig(ctx, b, S, worldTime, noWhite);
    } else {
      renderDraktharRig(ctx, b, S, worldTime);
    }
  };

  // Phase 2 Crackle Energy Aura Rim backing
  if (b.phase === 2 && !b.dying) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = 0.24 + Math.sin(worldTime * 12) * 0.1;
    ctx.translate(-1.8, -1.4);
    ctx.scale(1.03, 1.02);
    drawSelectedRig();
    ctx.restore();
  }

  drawSelectedRig();

  // Hurt / Stagger flash highlight overlay
  if ((isHurtFlash || (isStaggered && Math.floor(worldTime * 16) % 2 === 0)) && !b.dying) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.globalAlpha = isStaggered ? 0.36 : noWhite ? 0.42 : 0.56;
    drawSelectedRig();
    ctx.restore();
  }

  ctx.restore();
}

function getBossVisualColors(kind: BossKind, phase: 1 | 2): {
  depth: string;
  rim: string;
  trim: string;
  core: string;
  accent: string;
} {
  switch (kind) {
    case 'bramble_fiend':
      return {
        depth: '#072416',
        rim: '#6ee7b7',
        trim: phase === 2 ? '#fb923c' : '#4ade80',
        core: phase === 2 ? '#ef4444' : '#fde047',
        accent: '#a78bfa',
      };
    case 'chain_warden':
      return {
        depth: '#141129',
        rim: phase === 2 ? '#fb923c' : '#cbd5e1',
        trim: phase === 2 ? '#fb923c' : '#f97316',
        core: '#fde047',
        accent: '#38bdf8',
      };
    case 'ruins_sentinel':
      return {
        depth: '#1e1330',
        rim: '#fde047',
        trim: phase === 2 ? '#fb7185' : '#fbbf24',
        core: '#fef08a',
        accent: '#38bdf8',
      };
    case 'abyssal_weaver':
      return {
        depth: '#160933',
        rim: '#c084fc',
        trim: '#c084fc',
        core: phase === 2 ? '#f472b6' : '#38bdf8',
        accent: '#e879f9',
      };
    case 'portal_keeper':
      return {
        depth: '#1b0736',
        rim: '#e879f9',
        trim: '#e879f9',
        core: phase === 2 ? '#fde047' : '#67e8f9',
        accent: '#c084fc',
      };
    case 'vorthak_core':
      return {
        depth: '#1b0d30',
        rim: phase === 2 ? '#f472b6' : '#c084fc',
        trim: phase === 2 ? '#22d3ee' : '#a855f7',
        core: '#67e8f9',
        accent: '#f0abfc',
      };
    case 'yggdrasil':
      return {
        depth: '#0c2920',
        rim: '#34d399',
        trim: '#10b981',
        core: phase === 2 ? '#e879f9' : '#c084fc',
        accent: '#fde047',
      };
    case 'chimera':
      return {
        depth: '#260833',
        rim: '#e879f9',
        trim: '#a3e635',
        core: phase === 2 ? '#f43f5e' : '#d946ef',
        accent: '#fef08a',
      };
    case 'timekeeper':
      return {
        depth: '#1b1408',
        rim: '#fde047',
        trim: '#fbbf24',
        core: '#38bdf8',
        accent: '#ffffff',
      };
    case 'plague_leviathan':
      return {
        depth: '#042624',
        rim: '#2dd4bf',
        trim: '#a3e635',
        core: phase === 2 ? '#bef264' : '#67e8f9',
        accent: '#34d399',
      };
    case 'dread_captain':
      return {
        depth: '#2b0710',
        rim: '#fb7185',
        trim: '#fbbf24',
        core: phase === 2 ? '#fb923c' : '#fde047',
        accent: '#38bdf8',
      };
    case 'sandstone_golem':
      return {
        depth: '#331704',
        rim: '#fde047',
        trim: '#fbbf24',
        core: '#2dd4bf',
        accent: '#ffffff',
      };
    case 'brimstone_warden':
      return {
        depth: '#2b0903',
        rim: '#fb923c',
        trim: phase === 2 ? '#fde047' : '#f97316',
        core: '#fbbf24',
        accent: '#f43f5e',
      };
    case 'ash_reaper':
      return {
        depth: '#1c1917',
        rim: '#fb923c',
        trim: phase === 2 ? '#f43f5e' : '#d97706',
        core: '#fde047',
        accent: '#a8a29e',
      };
    case 'crimson_archfiend':
      return {
        depth: '#310410',
        rim: '#fb7185',
        trim: phase === 2 ? '#fbbf24' : '#e11d48',
        core: '#fda4af',
        accent: '#f97316',
      };
    case 'void_serpent_lord':
      return {
        depth: '#1a0633',
        rim: '#c084fc',
        trim: phase === 2 ? '#e879f9' : '#9333ea',
        core: '#f472b6',
        accent: '#fb923c',
      };
    case 'magma_colossus':
      return {
        depth: '#2f0b02',
        rim: '#fde047',
        trim: phase === 2 ? '#f97316' : '#ef4444',
        core: '#fbbf24',
        accent: '#ea580c',
      };
    case 'chain_sovereign':
      return {
        depth: '#131924',
        rim: '#94a3b8',
        trim: phase === 2 ? '#fb923c' : '#f43f5e',
        core: '#fbbf24',
        accent: '#e11d48',
      };
    case 'hellforge_titan':
      return {
        depth: '#2b1304',
        rim: '#fbbf24',
        trim: phase === 2 ? '#fde047' : '#d97706',
        core: '#f97316',
        accent: '#ef4444',
      };
    case 'seraphiel_fallen':
      return {
        depth: '#1e0829',
        rim: '#fde047',
        trim: phase === 2 ? '#e879f9' : '#c084fc',
        core: '#f0abfc',
        accent: '#fbbf24',
      };
    case 'malgrath_abyssblade':
      return {
        depth: '#0b0814',
        rim: '#c084fc',
        trim: phase === 2 ? '#f43f5e' : '#a855f7',
        core: '#e879f9',
        accent: '#f43f5e',
      };
    case 'drakthar_hydra':
      return {
        depth: '#2b0408',
        rim: '#fb923c',
        trim: phase === 2 ? '#fde047' : '#ef4444',
        core: '#fbbf24',
        accent: '#f97316',
      };
    case 'abyssal_vanguard':
      return {
        depth: '#17042e',
        rim: '#c084fc',
        trim: phase === 2 ? '#f43f5e' : '#a855f7',
        core: phase === 2 ? '#fde047' : '#e879f9',
        accent: '#f43f5e',
      };
    case 'hell_emperor':
      return {
        depth: '#1c0314',
        rim: '#fde047',
        trim: phase === 2 ? '#fef08a' : '#f43f5e',
        core: '#fbbf24',
        accent: '#fb923c',
      };
    case 'malakor':
    default:
      // ZERO pink on Immortal Emperor Malakor: white + sun-gold + celestial cyan + sapphire
      return {
        depth: '#091838',
        rim: '#67e8f9',
        trim: '#fde047',
        core: phase === 2 ? '#ffffff' : '#67e8f9',
        accent: '#38bdf8',
      };
  }
}

function getBossSpriteFrame(b: Boss, worldTime: number): number {
  if (b.dying) return Math.floor(worldTime * 16) % 4;
  if (b.state === 'charge' || b.state === 'barrage') return Math.floor(b.animTime * 12) % 4;
  if (b.state === 'cast' || b.state === 'special') return Math.floor(worldTime * 9) % 4;
  return Math.floor(b.animTime * (b.phase === 2 ? 8 : 6)) % 4;
}

function isHellBossKind(kind: BossKind): boolean {
  return (
    kind === 'brimstone_warden' ||
    kind === 'ash_reaper' ||
    kind === 'crimson_archfiend' ||
    kind === 'void_serpent_lord' ||
    kind === 'magma_colossus' ||
    kind === 'chain_sovereign' ||
    kind === 'hellforge_titan' ||
    kind === 'seraphiel_fallen' ||
    kind === 'malgrath_abyssblade' ||
    kind === 'drakthar_hydra' ||
    kind === 'abyssal_vanguard' ||
    kind === 'hell_emperor'
  );
}

export function renderBoss25D(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  worldTime: number,
  _playerCx: number,
  _playerCy: number,
  isHellPhase = false
): void {
  const noWhite = isHellPhase || isHellBossKind(b.kind);
  const pal = getBossVisualColors(b.kind, b.phase);
  const isStaggered = (b.staggerTimer ?? 0) > 0 && !b.dying;
  const shakeX = b.dying ? (Math.random() - 0.5) * 4.5 : isStaggered ? Math.sin(worldTime * 46) * 2.1 : 0;
  const shakeY = b.dying ? (Math.random() - 0.5) * 4.5 : 0;
  const cx = b.x + b.w / 2 + shakeX;
  const cy = b.y + b.h / 2 + shakeY;
  const footY = b.y + b.h + shakeY;

  const isFloater =
    b.kind === 'portal_keeper' ||
    b.kind === 'ruins_sentinel' ||
    b.kind === 'malakor' ||
    b.kind === 'timekeeper' ||
    b.kind === 'void_serpent_lord' ||
    b.kind === 'seraphiel_fallen';
  const isTitan =
    b.kind === 'yggdrasil' ||
    b.kind === 'chimera' ||
    b.kind === 'plague_leviathan' ||
    b.kind === 'sandstone_golem' ||
    b.kind === 'chain_warden' ||
    b.kind === 'brimstone_warden' ||
    b.kind === 'magma_colossus' ||
    b.kind === 'hellforge_titan' ||
    b.kind === 'vorthak_core' ||
    b.kind === 'malgrath_abyssblade' ||
    b.kind === 'drakthar_hydra' ||
    b.kind === 'abyssal_vanguard';
  const hasCape =
    b.phase === 2 ||
    b.kind === 'malakor' ||
    b.kind === 'hell_emperor' ||
    b.kind === 'abyssal_vanguard' ||
    b.kind === 'dread_captain' ||
    b.kind === 'crimson_archfiend' ||
    b.kind === 'ash_reaper' ||
    b.kind === 'chain_sovereign' ||
    b.kind === 'seraphiel_fallen' ||
    b.kind === 'malgrath_abyssblade';

  const sprFrame = getBossSpriteFrame(b, worldTime);
  const baseSpr = getBossSprite(b.kind, sprFrame, b.facing, b.phase);
  const extKey = `boss_${b.kind}_p${b.phase}_f${sprFrame}`;
  const ext = getExtrudedSprite25D(extKey, baseSpr, b.facing, 6, pal.depth, pal.rim);

  // Smooth procedural 2.5D motion parameters
  const hover = Math.sin(worldTime * (b.phase === 2 ? 6.8 : 4.0)) * (isFloater ? 3.8 : 1.25);
  const breathe = Math.sin(worldTime * 3.5);
  let scaleX = 1 + breathe * 0.028;
  let scaleY = 1 - breathe * 0.028;
  let tiltRad = 0;
  let offsetY = hover;

  if (isStaggered) {
    scaleX = 1.07 + Math.sin(worldTime * 30) * 0.03;
    scaleY = 0.91;
    tiltRad = -b.facing * (0.14 + Math.sin(worldTime * 24) * 0.03);
    offsetY += 2.2;
  } else if (b.state === 'charge') {
    scaleX = 1.12;
    scaleY = 0.91;
    tiltRad = b.facing * 0.16;
  } else if (b.state === 'leap') {
    const rising = b.vy < 0;
    scaleX = rising ? 0.89 : 1.09;
    scaleY = rising ? 1.13 : 0.92;
    tiltRad = b.facing * (rising ? -0.12 : 0.1);
  } else if (b.state === 'slam') {
    scaleX = 1.2;
    scaleY = 0.82;
    tiltRad = b.facing * 0.13;
    offsetY += 2.2;
  } else if (b.state === 'cast' || b.state === 'special' || b.state === 'barrage') {
    offsetY -= 2.8;
    scaleX = 1.05 + Math.sin(worldTime * 18) * 0.035;
    scaleY = 1.05 - Math.sin(worldTime * 18) * 0.035;
  }

  const drawSize =
    b.kind === 'drakthar_hydra'
      ? 92
      : b.kind === 'abyssal_vanguard'
      ? 88
      : b.kind === 'vorthak_core'
      ? 86
      : b.kind === 'malgrath_abyssblade' || b.kind === 'malakor' || b.kind === 'hell_emperor'
      ? 84
      : b.kind === 'seraphiel_fallen'
      ? 82
      : isTitan
      ? 76
      : 68;
  const fullW = drawSize * (ext.canvas.width / (ext.srcW * ext.scale));
  const fullH = drawSize * (ext.canvas.height / (ext.srcH * ext.scale));
  const padRatioX = ext.pad / ext.canvas.width;
  const padRatioY = ext.pad / ext.canvas.height;
  // Sprite feet sit near 90% down the 72px frame
  const anchorYRatio = isFloater ? 0.88 : 0.905;

  // 1. Grounded 2.5D Perspective Ritual Seal directly under boss
  if (!b.dying) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const ringR = b.w * 0.92;
    const fy = b.arenaFloorY - 0.8;

    if (noWhite) {
      // Phase 2 / Hell Bosses: Rotating jagged octagonal obsidian magma seal + fissures (ZERO circular ellipses!)
      const rot1 = worldTime * (b.phase === 2 ? 1.85 : 1.05);
      const pts = 8;
      ctx.strokeStyle = pal.trim;
      ctx.globalAlpha = b.phase === 2 ? 0.68 : 0.44;
      ctx.lineWidth = b.phase === 2 ? 1.9 : 1.35;
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = rot1 + (i * Math.PI * 2) / pts;
        const spike = i % 2 === 0 ? 1.06 : 0.86;
        const px = cx + Math.cos(a) * ringR * spike;
        const py = fy + Math.sin(a) * ringR * 0.25 * spike;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Inner counter-rotating 4-point obsidian diamond seal
      const rot2 = -worldTime * (b.phase === 2 ? 2.6 : 1.45);
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 4; i++) {
        const a = rot2 + (i * Math.PI) / 2;
        const px = cx + Math.cos(a) * ringR * 0.72;
        const py = fy + Math.sin(a) * ringR * 0.19;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Radiating volcanic ground fissure ticks
      ctx.strokeStyle = pal.accent;
      ctx.globalAlpha = b.phase === 2 ? 0.56 : 0.34;
      for (let f = 0; f < 6; f++) {
        const fa = (f * Math.PI) / 3 + rot1 * 0.35;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(fa) * ringR * 0.78, fy + Math.sin(fa) * ringR * 0.2);
        ctx.lineTo(cx + Math.cos(fa + 0.14) * ringR * 1.12, fy + Math.sin(fa + 0.14) * ringR * 0.29);
        ctx.stroke();
      }
    } else {
      ctx.strokeStyle = pal.trim;
      ctx.globalAlpha = b.phase === 2 ? 0.62 : 0.38;
      ctx.lineWidth = b.phase === 2 ? 1.8 : 1.25;
      ctx.beginPath();
      ctx.ellipse(cx, fy, ringR, ringR * 0.24, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Inner spinning arc dashes
      ctx.strokeStyle = pal.core;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        fy,
        ringR * 0.68,
        ringR * 0.17,
        0,
        worldTime * 2.4,
        worldTime * 2.4 + Math.PI * 1.25
      );
      ctx.stroke();

      // Cardinal rune pips on floor astrolabe
      ctx.fillStyle = pal.accent;
      for (let p = 0; p < 4; p++) {
        const pa = worldTime * 1.6 + (p * Math.PI) / 2;
        ctx.fillRect(cx + Math.cos(pa) * ringR - 1.5, fy + Math.sin(pa) * ringR * 0.24 - 1.5, 3, 3);
      }
    }

    // Extra Astral / Hell Emperor sovereign dual-axis tilted cosmic frame
    if (b.kind === 'hell_emperor') {
      const rot = worldTime * (b.phase === 2 ? 2.1 : 1.35);
      for (let frame = 0; frame < 2; frame++) {
        ctx.save();
        ctx.translate(cx, cy + hover * 0.4);
        ctx.rotate((frame === 0 ? 1 : -1) * rot + frame * 0.78);
        const rx = frame === 0 ? 36 : 29;
        const ry = frame === 0 ? 12.5 : 10;
        ctx.strokeStyle = frame === 0 ? (b.phase === 2 ? '#fef08a' : '#f43f5e') : '#fb923c';
        ctx.globalAlpha = b.phase === 2 ? 0.68 : 0.46;
        ctx.lineWidth = frame === 0 ? 1.6 : 1.2;
        ctx.beginPath();
        ctx.moveTo(0, -ry);
        ctx.lineTo(rx, 0);
        ctx.lineTo(0, ry);
        ctx.lineTo(-rx, 0);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
      }
    } else if (b.kind === 'malakor') {
      ctx.strokeStyle = b.phase === 2 ? '#ffffff' : '#67e8f9';
      ctx.globalAlpha = b.phase === 2 ? 0.64 : 0.42;
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.ellipse(cx, cy + hover * 0.4, 36, 11.5, Math.sin(worldTime * 1.2) * 0.32, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#fde047';
      ctx.beginPath();
      ctx.ellipse(cx, cy + hover * 0.4, 30, 9.5, -Math.sin(worldTime * 1.5) * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const deathMax = Math.max(0.1, Number.isFinite(b.deathMaxTimer) ? (b.deathMaxTimer ?? 2.4) : 2.4);
  const safeDeathTimer = Number.isFinite(b.deathTimer) ? (b.deathTimer ?? 0) : 0;
  const deathProg = Math.max(0, Math.min(1, 1 - safeDeathTimer / deathMax));

  // 2. Main Extruded 2.5D Bespoke Boss Sprite + State Transforms
  ctx.save();
  const hellSinkY = b.dying && noWhite ? Math.pow(deathProg, 1.35) * 26 : 0;
  ctx.translate(cx, footY + offsetY + hellSinkY);
  ctx.rotate(tiltRad);
  ctx.scale(scaleX, scaleY);

  const spriteX = -fullW * 0.5;
  const spriteY = -fullH * (padRatioY + (1 - 2 * padRatioY) * anchorYRatio);

  if (b.dying) {
    ctx.globalAlpha = Math.max(0.08, 1 - deathProg * (noWhite ? 0.85 : 0.72));
  }

  // Dynamic Tattered Sovereign War-Cape / Energy Mantle billowing behind boss
  if (hasCape && !b.dying) {
    ctx.save();
    ctx.scale(b.facing, 1);
    const windSpeed = Math.min(16, Math.abs(b.vx) * 0.08);
    const wave1 = Math.sin(worldTime * (b.phase === 2 ? 9.5 : 6.4)) * 5.2;
    const wave2 = Math.cos(worldTime * (b.phase === 2 ? 8.2 : 5.4)) * 4.4;
    const capeLen = (b.kind === 'malakor' || b.kind === 'hell_emperor' ? 32 : 25) + windSpeed;
    const shY = -drawSize * 0.62;
    const hemY = -drawSize * 0.14;
    ctx.fillStyle = noWhite ? pal.depth : 'rgba(15, 23, 42, 0.75)';
    ctx.globalAlpha = b.phase === 2 ? 0.84 : 0.64;
    ctx.beginPath();
    ctx.moveTo(-4, shY);
    ctx.lineTo(-capeLen, shY + 8 + wave1);
    ctx.lineTo(-capeLen * 0.84, hemY - 2 + wave2);
    ctx.lineTo(-capeLen * 1.05, hemY + 5 - wave1 * 0.6);
    ctx.lineTo(-6, hemY + 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = pal.trim;
    ctx.globalAlpha = b.phase === 2 ? 0.72 : 0.45;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
  }

  const isHurtFlash = b.hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;
  const loadedBossAsset = getLoadedBossAsset(b.kind);
  const bossAssetSpec = getBossAssetSpec(b.kind);

  if (loadedBossAsset && bossAssetSpec) {
    renderArticulatedAssetBoss(
      ctx,
      b,
      bossAssetSpec,
      loadedBossAsset,
      drawSize,
      worldTime,
      pal,
      noWhite,
      isHurtFlash,
      isStaggered
    );
  } else if (isSovereignRigBoss(b.kind)) {
    renderSovereignBossRig(ctx, b, drawSize, worldTime, pal, noWhite, isHurtFlash, isStaggered);
  } else {
    ctx.drawImage(ext.canvas, spriteX, spriteY, fullW, fullH);

    // Glowing Boss Visor / Eye Flare aligned to facing direction
    if (!b.dying && !isStaggered) {
      ctx.save();
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      const eyeX = b.facing * (isTitan ? 8.5 : 7);
      const eyeY = -drawSize * (b.kind === 'malakor' || b.kind === 'hell_emperor' ? 0.68 : 0.64);
      const streak = b.state === 'charge' || b.state === 'slam' ? 14 : b.phase === 2 ? 9.5 : 6;
      ctx.strokeStyle = pal.core;
      ctx.globalAlpha = b.phase === 2 ? 0.88 : 0.68;
      ctx.lineWidth = b.phase === 2 ? 2.1 : 1.5;
      ctx.beginPath();
      ctx.moveTo(eyeX - b.facing * 2, eyeY);
      ctx.lineTo(eyeX + b.facing * streak, eyeY - 1.2);
      ctx.stroke();
      ctx.fillStyle = noWhite ? '#fde047' : '#ffffff';
      ctx.beginPath();
      ctx.moveTo(eyeX, eyeY - 2);
      ctx.lineTo(eyeX + 2, eyeY);
      ctx.lineTo(eyeX, eyeY + 2);
      ctx.lineTo(eyeX - 2, eyeY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Hurt / Stagger Emissive Flash Mask matching exact bespoke boss silhouette (amber/crimson in Hell, never white)
    if ((isHurtFlash || (isStaggered && Math.floor(worldTime * 16) % 2 === 0)) && !b.dying) {
      const flashSil = getTintedSpriteSilhouette(
        extKey,
        baseSpr,
        isStaggered ? '#fde047' : noWhite ? '#fb923c' : '#ffffff',
        b.facing
      );
      ctx.save();
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      ctx.globalAlpha = isStaggered ? 0.36 : noWhite ? 0.52 : 0.65;
      ctx.drawImage(
        flashSil,
        spriteX + fullW * padRatioX,
        spriteY + fullH * padRatioY,
        drawSize,
        drawSize
      );
      ctx.restore();
    }

    // Phase 2 Crackle Energy Aura Rim + Rising Ember Flare around extruded silhouette
    if (b.phase === 2 && !b.dying) {
      const p2Sil = getTintedSpriteSilhouette(extKey, baseSpr, pal.trim, b.facing);
      const p2Core = getTintedSpriteSilhouette(extKey, baseSpr, pal.accent, b.facing);
      ctx.save();
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      ctx.globalAlpha = 0.28 + Math.sin(worldTime * 12) * 0.14;
      ctx.drawImage(
        p2Sil,
        spriteX + fullW * padRatioX - 2.0,
        spriteY + fullH * padRatioY - 1.6,
        drawSize + 4,
        drawSize + 3.2
      );
      ctx.globalAlpha = 0.18 + Math.cos(worldTime * 15) * 0.08;
      ctx.drawImage(
        p2Core,
        spriteX + fullW * padRatioX + 1.2,
        spriteY + fullH * padRatioY - 1.0,
        drawSize - 2.4,
        drawSize + 2.0
      );
      ctx.restore();
    }
  }

  // Dynamic 2.5D Boss Cleave Shockwave during Charge / Slam attacks
  if (!b.dying && !isStaggered && (b.state === 'charge' || b.state === 'slam')) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.translate(b.facing * 14, -drawSize * 0.42);

    if (noWhite) {
      // Phase 2 / Hell Bosses: Jagged serrated obsidian-magma fang wave (ZERO ctx.arc!)
      const dir = b.facing;
      const drawJagWave = (r: number, spreadX: number, stroke: string, width: number) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = width;
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        const segs = 6;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const a = -1.08 + t * 2.16;
          const tooth = i % 2 === 1 ? 1.18 : 0.9;
          const px = Math.cos(a) * r * tooth * dir + spreadX;
          const py = Math.sin(a) * r * tooth;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      drawJagWave(27, 0, pal.depth, 6.0);
      drawJagWave(26, 0, pal.trim, 3.6);
      drawJagWave(21.5, dir * 2.2, pal.core, 1.7);

      if (b.state === 'slam') {
        // Sharp ground impact shock diamond on slam
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.8;
        const sr = 25 + Math.sin(worldTime * 22) * 3.5;
        ctx.beginPath();
        ctx.moveTo(0, drawSize * 0.36 - 7);
        ctx.lineTo(sr, drawSize * 0.36);
        ctx.lineTo(0, drawSize * 0.36 + 7);
        ctx.lineTo(-sr, drawSize * 0.36);
        ctx.closePath();
        ctx.stroke();
      }
    } else {
      const startA = b.facing === 1 ? -1.05 : Math.PI - 1.05;
      const endA = b.facing === 1 ? 1.05 : Math.PI + 1.05;

      // Outer dark/deep aura shadow blade
      ctx.strokeStyle = pal.depth;
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 27, startA, endA);
      ctx.stroke();

      // Primary elemental scythe wave
      ctx.strokeStyle = pal.trim;
      ctx.lineWidth = 3.7;
      ctx.beginPath();
      ctx.arc(0, 0, 26, startA, endA);
      ctx.stroke();

      // Inner incandescent edge
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.65;
      ctx.beginPath();
      ctx.arc(b.facing * 2.2, 0, 21.5, b.facing === 1 ? -0.78 : Math.PI - 0.78, b.facing === 1 ? 0.78 : Math.PI + 0.78);
      ctx.stroke();

      if (b.state === 'slam') {
        ctx.strokeStyle = pal.accent;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.ellipse(0, drawSize * 0.36, 25 + Math.sin(worldTime * 22) * 3.5, 6.8, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Flying cleave shards along shockwave rim
    for (let s = -1; s <= 1; s++) {
      const sa = (b.facing === 1 ? 0 : Math.PI) + s * 0.65;
      render3DCrystalParticle(
        ctx,
        Math.cos(sa) * 29,
        Math.sin(sa) * 25,
        2.7,
        worldTime,
        s * 1.4,
        s === 0 ? pal.core : pal.trim,
        noWhite
      );
    }
    ctx.restore();
  }

  // Distinct Cast / Special / Barrage Boss Telegraph Brackets + Converging Energy Wisps
  if (!b.dying && !isStaggered && (b.state === 'cast' || b.state === 'special' || b.state === 'barrage')) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    ctx.translate(0, -drawSize * 0.48);
    ctx.save();
    ctx.rotate(worldTime * (b.phase === 2 ? 3.2 : 2.1));
    const br = drawSize * 0.46;
    ctx.strokeStyle = noWhite ? pal.core : pal.trim;
    ctx.globalAlpha = 0.66 + Math.sin(worldTime * 18) * 0.22;
    ctx.lineWidth = 1.85;
    ctx.beginPath();
    ctx.moveTo(0, -br);
    ctx.lineTo(br, 0);
    ctx.lineTo(0, br);
    ctx.lineTo(-br, 0);
    ctx.closePath();
    ctx.stroke();

    // Outer counter-pulsing diamond bracket tips for razor-clear dodge timing
    const br2 = br * (1.16 + Math.sin(worldTime * 20) * 0.08);
    ctx.strokeStyle = pal.accent;
    ctx.globalAlpha = 0.52;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -br2);
    ctx.lineTo(0, -br2 - 4);
    ctx.lineTo(4, -br2);
    ctx.moveTo(br2, -4);
    ctx.lineTo(br2 + 4, 0);
    ctx.lineTo(br2, 4);
    ctx.moveTo(-4, br2);
    ctx.lineTo(0, br2 + 4);
    ctx.lineTo(4, br2);
    ctx.moveTo(-br2, -4);
    ctx.lineTo(-br2 - 4, 0);
    ctx.lineTo(-br2, 4);
    ctx.stroke();
    ctx.restore();

    const wispP = (worldTime * 2.6) % 1;
    for (let w = 0; w < 4; w++) {
      const wa = worldTime * 4 + (w * Math.PI) / 2;
      const wr = (1 - wispP) * 26 + 4;
      const wx = Math.cos(wa) * wr;
      const wy = Math.sin(wa) * wr * 0.72;
      ctx.fillStyle = w % 2 === 0 ? pal.core : pal.trim;
      ctx.globalAlpha = wispP * 0.85;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 2.6);
      ctx.lineTo(wx + 2, wy);
      ctx.lineTo(wx, wy + 2.6);
      ctx.lineTo(wx - 2, wy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Dying Animation:
  // Secret Bosses (Azrathor / Malakor) get bespoke multi-stage cinematic shatter sequences!
  // Phase 2 Hell Bosses -> Underworld Fractured Sinkhole Abyss + Magma Fissure Cracks + Snapping Chains (ZERO white, ZERO circular ellipses!)
  // Phase 1 Bosses -> Ascension Sky-Beam
  if (b.dying) {
    const prog = deathProg;
    const isSecretHell = b.kind === 'hell_emperor';
    const isSecretMalakor = b.kind === 'malakor';
    ctx.save();
    if (noWhite) {
      // 1. Expanding Jagged Fractured Obsidian Abyssal Sinkhole beneath sinking boss (NO circular ellipse!)
      const pitRx = Math.max(4, (isSecretHell ? 30 : 20) + prog * (isSecretHell ? 70 : 46));
      const pitRy = Math.max(2, (isSecretHell ? 8 : 5.5) + prog * (isSecretHell ? 17 : 12));
      const pitY = Number.isFinite(hellSinkY) ? -hellSinkY : 0;
      const abyssPts = 12;
      if (Number.isFinite(pitY) && Number.isFinite(pitRx) && pitRx > 2.5) {
        const pitGrad = ctx.createRadialGradient(0, pitY, 2, 0, pitY, pitRx);
        pitGrad.addColorStop(0, '#040107');
        pitGrad.addColorStop(0.52, '#450a0a');
        pitGrad.addColorStop(0.84, 'rgba(225, 29, 72, 0.92)');
        pitGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
        ctx.fillStyle = pitGrad;
        ctx.beginPath();
        for (let i = 0; i <= abyssPts; i++) {
          const a = (i * Math.PI * 2) / abyssPts;
          const jag = i % 2 === 0 ? 1.08 : 0.84;
          const px = Math.cos(a) * pitRx * jag;
          const py = pitY + Math.sin(a) * pitRy * jag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      }

      // Rotating molten obsidian sinkhole rim polygon segments
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = (isSecretHell ? 2.6 : 2.0) * (1 - prog * 0.25);
      ctx.beginPath();
      for (let i = 0; i <= abyssPts; i++) {
        const a = worldTime * 3.4 + (i * Math.PI * 2) / abyssPts;
        const jag = i % 2 === 0 ? 0.94 : 0.78;
        const px = Math.cos(a) * pitRx * jag;
        const py = pitY + Math.sin(a) * pitRy * jag;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Azrathor (hell_emperor) exclusive: Dual jagged Abyssal Diamond Rift Frames & Obsidian Pillar Surge (ZERO white, ZERO light rays, ZERO circles!)
      if (isSecretHell) {
        const riftR = Math.max(12, 22 + Math.sin(prog * Math.PI) * 34);
        ctx.save();
        ctx.translate(0, -drawSize * 0.45);
        for (let d = 0; d < 2; d++) {
          ctx.save();
          ctx.rotate((d === 0 ? 1 : -1) * (worldTime * 2.8 + prog * 3.2) + Math.PI * 0.25);
          const dr = riftR * (d === 0 ? 1 : 0.72);
          ctx.strokeStyle = d === 0 ? '#e11d48' : '#a855f7';
          ctx.lineWidth = 2.4 * (1 - prog * 0.25);
          ctx.strokeRect(-dr, -dr, dr * 2, dr * 2);
          ctx.restore();
        }
        // Rising jagged obsidian spike shroud behind Azrathor
        for (let sp = -3; sp <= 3; sp++) {
          const sx = sp * 11;
          const sh = (24 + prog * 42 - Math.abs(sp) * 5) * (0.7 + 0.3 * Math.sin(worldTime * 14 + sp));
          ctx.fillStyle = sp % 2 === 0 ? '#07020c' : '#4c0519';
          ctx.beginPath();
          ctx.moveTo(sx - 4.5, 22);
          ctx.lineTo(sx, 22 - sh);
          ctx.lineTo(sx + 4.5, 22);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = sp === 0 ? '#fde047' : '#f97316';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
        ctx.restore();
      }

      // 2. Jagged glowing lava fracture cracks splitting across boss chest/armor
      ctx.strokeStyle = prog > 0.5 ? '#fde047' : '#f97316';
      ctx.lineWidth = isSecretHell ? 2.2 : 1.7;
      const crackCount = isSecretHell ? 8 : 5;
      for (let c = 0; c < crackCount; c++) {
        const ang = (c * Math.PI * 2) / crackCount + 0.3;
        const len = ((isSecretHell ? 14 : 10) + prog * (isSecretHell ? 32 : 22)) * (c % 2 === 0 ? 1 : 0.8);
        ctx.beginPath();
        ctx.moveTo(0, -drawSize * 0.45);
        ctx.lineTo(Math.cos(ang) * len * 0.55, -drawSize * 0.45 + Math.sin(ang) * len * 0.55 - 2);
        ctx.lineTo(Math.cos(ang + 0.18) * len, -drawSize * 0.45 + Math.sin(ang + 0.18) * len);
        ctx.stroke();
      }

      // 3. Snapping dark iron chains flinging outward from boss
      ctx.strokeStyle = isSecretHell ? '#e11d48' : '#9f1239';
      ctx.setLineDash([4, 2.5]);
      ctx.lineWidth = isSecretHell ? 2.1 : 1.6;
      const chainCount = isSecretHell ? 6 : 4;
      for (let ch = 0; ch < chainCount; ch++) {
        const ca = (ch * Math.PI * 2) / chainCount + Math.sin(worldTime * 6 + ch) * 0.15;
        const rStart = 12 + prog * (isSecretHell ? 24 : 18);
        const rEnd = rStart + (isSecretHell ? 28 : 18) + prog * (isSecretHell ? 22 : 14);
        ctx.beginPath();
        ctx.moveTo(Math.cos(ca) * rStart, -drawSize * 0.4 + Math.sin(ca) * rStart * 0.6);
        ctx.lineTo(Math.cos(ca) * rEnd, -drawSize * 0.4 + Math.sin(ca) * rEnd * 0.6 + prog * 14);
        ctx.stroke();
      }
      ctx.setLineDash([]);

      // 4. Descending molten magma & obsidian shards pulled into underworld vortex
      const shardCount = isSecretHell ? 16 : 10;
      for (let i = 0; i < shardCount; i++) {
        const a = worldTime * (isSecretHell ? 10.5 : 8.5) + (i * Math.PI * 2) / shardCount;
        const rad = Math.max(3, (isSecretHell ? 38 : 28) * (1 - prog * 0.72) + (i % 2) * 8);
        render3DCrystalParticle(
          ctx,
          Math.cos(a) * rad,
          -drawSize * 0.5 + prog * 18 + Math.sin(a) * rad * 0.4,
          (isSecretHell ? 3.8 : 3.1) * (1 - prog * 0.25),
          worldTime,
          i * 1.1,
          i % 3 === 0 ? '#fde047' : i % 3 === 1 ? '#f97316' : '#e11d48',
          true
        );
      }
    } else {
      ctx.globalCompositeOperation = 'lighter';
      const beamW = (isSecretMalakor ? 14 : 8) + prog * (isSecretMalakor ? 46 : 30);
      const dBeam = ctx.createLinearGradient(-beamW, 0, beamW, 0);
      dBeam.addColorStop(0, 'rgba(255,255,255,0)');
      dBeam.addColorStop(0.5, isSecretMalakor ? 'rgba(253, 224, 71, 0.86)' : `${pal.trim}cc`);
      dBeam.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = dBeam;
      ctx.fillRect(-beamW, -250, beamW * 2, 270);

      if (isSecretMalakor) {
        // Malakor exclusive: Shattering Astral Astrolabe Fracture Halos + Starlight Chest Core Fissures
        const coreR = Math.max(4, 14 + prog * 34);
        const starCore = ctx.createRadialGradient(0, -drawSize * 0.45, 2, 0, -drawSize * 0.45, coreR);
        starCore.addColorStop(0, '#ffffff');
        starCore.addColorStop(0.35, 'rgba(253, 224, 71, 0.85)');
        starCore.addColorStop(0.75, 'rgba(56, 189, 248, 0.48)');
        starCore.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = starCore;
        ctx.beginPath();
        ctx.arc(0, -drawSize * 0.45, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Twin counter-rotating fractured astral rings
        for (let r = 0; r < 2; r++) {
          ctx.strokeStyle = r === 0 ? '#fde047' : '#38bdf8';
          ctx.lineWidth = 2.4 * (1 - prog * 0.35);
          const rx = 20 + prog * (r === 0 ? 46 : 34);
          const ry = 8 + prog * (r === 0 ? 18 : 14);
          const rotOff = worldTime * (r === 0 ? 4.8 : -4.2);
          ctx.beginPath();
          ctx.ellipse(0, -drawSize * 0.42, rx, ry, r === 0 ? 0.25 : -0.25, rotOff, rotOff + Math.PI * 1.35);
          ctx.stroke();
        }

        // Jagged astral starlight cracks bursting from Malakor's chest
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.9;
        for (let c = 0; c < 6; c++) {
          const ang = (c * Math.PI * 2) / 6 + worldTime * 0.4;
          const len = 12 + prog * 32;
          ctx.beginPath();
          ctx.moveTo(0, -drawSize * 0.45);
          ctx.lineTo(Math.cos(ang) * len * 0.5, -drawSize * 0.45 + Math.sin(ang) * len * 0.5);
          ctx.lineTo(Math.cos(ang + 0.16) * len, -drawSize * 0.45 + Math.sin(ang + 0.16) * len);
          ctx.stroke();
        }
      }

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isSecretMalakor ? 2.4 : 2.0;
      ctx.beginPath();
      ctx.ellipse(0, -14, 14 + prog * (isSecretMalakor ? 44 : 28), 6 + prog * (isSecretMalakor ? 15 : 10), 0, 0, Math.PI * 2);
      ctx.stroke();

      const pCount = isSecretMalakor ? 14 : 8;
      for (let i = 0; i < pCount; i++) {
        const a = worldTime * (isSecretMalakor ? 9.5 : 7.5) + (i * Math.PI * 2) / pCount;
        const rad = 10 + prog * (isSecretMalakor ? 42 : 28);
        render3DCrystalParticle(
          ctx,
          Math.cos(a) * rad,
          -18 + Math.sin(a) * rad * 0.65 - prog * (isSecretMalakor ? 32 : 18),
          (isSecretMalakor ? 3.9 : 3.3) * (1 - prog * 0.3),
          worldTime,
          i * 1.1,
          i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? pal.trim : pal.core
        );
      }
    }
    ctx.restore();
  }

  ctx.restore();

  // Floating 3D Sovereign Diadem Crest above Phase 2 bosses (non-white in Hell phase)
  if (b.phase === 2 && !b.dying) {
    const diademY = b.y - 13 + hover * 0.5;
    render3DFacetedProjectile(
      ctx,
      cx,
      diademY,
      4.5,
      worldTime * 2.8,
      worldTime,
      pal.trim,
      noWhite ? pal.core : '#ffffff',
      'shard',
      noWhite
    );
    // Flanking sovereign crown shards
    const flankW = 8.5 + Math.sin(worldTime * 6) * 1.4;
    render3DCrystalParticle(ctx, cx - flankW, diademY + 2, 2.3, worldTime, 0.8, pal.accent, noWhite);
    render3DCrystalParticle(ctx, cx + flankW, diademY + 2, 2.3, worldTime, -0.8, pal.accent, noWhite);
  }

  // Orbiting Daze Diamonds when boss is staggered / armor-broken
  if (isStaggered) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    for (let s = 0; s < 4; s++) {
      const a = worldTime * 7.2 + (s * Math.PI) / 2;
      const dx = cx + Math.cos(a) * 16;
      const dy = b.y - 6 + Math.sin(a) * 4.5;
      ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#fb923c';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 3.2);
      ctx.lineTo(dx + 2.4, dy);
      ctx.lineTo(dx, dy + 3.2);
      ctx.lineTo(dx - 2.4, dy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderBoss25DAfterimage(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  img: { x: number; y: number; facing: 1 | -1; alpha: number },
  worldTime: number
): void {
  const noWhite = isHellBossKind(b.kind);
  const pal = getBossVisualColors(b.kind, b.phase);
  const rigBoss = isSovereignRigBoss(b.kind);
  const sil = rigBoss
    ? null
    : (() => {
        const sprFrame = getBossSpriteFrame(b, worldTime);
        const baseSpr = getBossSprite(b.kind, sprFrame, img.facing, b.phase);
        return getTintedSpriteSilhouette(`boss_${b.kind}_p${b.phase}_f${sprFrame}`, baseSpr, pal.trim, img.facing);
      })();

  const isTitan =
    b.kind === 'yggdrasil' ||
    b.kind === 'chimera' ||
    b.kind === 'plague_leviathan' ||
    b.kind === 'sandstone_golem' ||
    b.kind === 'chain_warden' ||
    b.kind === 'brimstone_warden' ||
    b.kind === 'magma_colossus' ||
    b.kind === 'hellforge_titan' ||
    b.kind === 'vorthak_core' ||
    b.kind === 'malgrath_abyssblade' ||
    b.kind === 'drakthar_hydra' ||
    b.kind === 'abyssal_vanguard';
  const drawSize =
    b.kind === 'drakthar_hydra'
      ? 92
      : b.kind === 'abyssal_vanguard'
      ? 88
      : b.kind === 'vorthak_core'
      ? 86
      : b.kind === 'malgrath_abyssblade'
      ? 84
      : b.kind === 'seraphiel_fallen'
      ? 82
      : isTitan
      ? 76
      : b.kind === 'malakor' || b.kind === 'hell_emperor'
      ? 78
      : 68;
  const cx = img.x + b.w / 2;
  const footY = img.y + b.h;
  const anchorYRatio =
    b.kind === 'portal_keeper' ||
    b.kind === 'ruins_sentinel' ||
    b.kind === 'malakor' ||
    b.kind === 'timekeeper' ||
    b.kind === 'void_serpent_lord' ||
    b.kind === 'seraphiel_fallen'
      ? 0.88
      : 0.905;

  const assetAfter = getLoadedBossAsset(b.kind);
  ctx.save();
  ctx.globalAlpha = Math.max(0, img.alpha * (isSovereignRigBoss(b.kind) ? 0.36 : 0.45));
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  if (assetAfter) {
    const aw = drawSize * assetAfter.aspect;
    const baseImg = img.facing === 1 ? assetAfter.right : assetAfter.left;
    const tintedImg = getBossPartTintCanvas(baseImg, pal.trim);
    ctx.drawImage(tintedImg, cx - aw * 0.5, footY - drawSize * 0.945, aw, drawSize);
  } else if (rigBoss) {
    ctx.translate(cx, footY);
    renderSovereignBossRig(
      ctx,
      { ...b, facing: img.facing, dying: false, hurtTimer: 0, staggerTimer: 0 },
      drawSize,
      worldTime,
      pal,
      noWhite,
      false,
      false
    );
  } else if (sil) {
    ctx.drawImage(sil, cx - drawSize * 0.5, footY - drawSize * anchorYRatio, drawSize, drawSize);
  }
  ctx.restore();
}
