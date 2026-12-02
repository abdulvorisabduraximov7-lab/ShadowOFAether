import type { HeroAnimState } from './sprites';
import type { SwordFinisherPose } from './swordChoreography';
import type { SwordAttackStyle } from './types';

export interface Hero25DParams {
  footX: number;
  footY: number;
  facing: 1 | -1;
  vx: number;
  vy: number;
  squashX: number;
  squashY: number;
  animState: HeroAnimState;
  animTime: number;
  worldTime: number;
  slashProg: number; // 0..1 while slashing
  castProg?: number; // 0..1 while casting K skill
  comboStep: 0 | 1 | 2 | 3;
  attackStyle?: SwordAttackStyle;
  finisherPose?: SwordFinisherPose;
  bodySpinRad?: number;
  attacking: boolean;
  swordColor: string;
  accentColor: string;
  hurtTimer: number;
  isPlunging?: boolean;
  parryFlash?: number;
  isDemonWeapon?: boolean;
  isHellPhase?: boolean;
}

export interface Hero25DGripResult {
  handX: number;
  handY: number;
  swordAngle: number;
  shoulderX: number;
  shoulderY: number;
  elbowX: number;
  elbowY: number;
  forwardLean: number;
  bobY: number;
}

/**
 * Helper to draw a 2.5D oblique-extruded limb/capsule segment with dark shadow depth plane,
 * lit front bevel, and crisp obsidian rim outline.
 */
function drawLimb25D(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  radius: number,
  facing: 1 | -1,
  frontColor: string,
  depthColor: string,
  rimColor = '#090d1a',
  highlightColor?: string
): void {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const depthX = -facing * 1.15;
  const depthY = -0.85;

  // 1. 2.5D Depth extrusion shadow side
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  ctx.strokeStyle = rimColor;
  ctx.lineWidth = radius * 2 + 1.0;
  ctx.beginPath();
  ctx.moveTo(x0 + depthX, y0 + depthY);
  ctx.lineTo(x1 + depthX, y1 + depthY);
  ctx.stroke();

  ctx.strokeStyle = depthColor;
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(x0 + depthX, y0 + depthY);
  ctx.lineTo(x1 + depthX, y1 + depthY);
  ctx.stroke();

  // 2. Main front contoured limb
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = radius * 2 + 0.85;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  ctx.strokeStyle = frontColor;
  ctx.lineWidth = radius * 2;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // 3. Directional top-left light rim bevel
  if (highlightColor) {
    ctx.strokeStyle = highlightColor;
    ctx.lineWidth = Math.max(0.55, radius * 0.62);
    ctx.beginPath();
    ctx.moveTo(x0 + nx * radius * 0.42, y0 + ny * radius * 0.42);
    ctx.lineTo(x1 + nx * radius * 0.42, y1 + ny * radius * 0.42);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draws a 2.5D extruded box / armor plate with oblique top and side depth faces.
 */
function drawExtrudedPlate25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  extX: number,
  extY: number,
  frontFill: string | CanvasGradient,
  topFill: string,
  sideFill: string,
  outline = '#090d1a'
): void {
  const rightEdge = extX >= 0 ? x + w : x;
  // Top oblique bevel face
  ctx.fillStyle = topFill;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + extX, y + extY);
  ctx.lineTo(x + w + extX, y + extY);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.55;
  ctx.stroke();

  // Side depth face
  ctx.fillStyle = sideFill;
  ctx.beginPath();
  ctx.moveTo(rightEdge, y);
  ctx.lineTo(rightEdge + extX, y + extY);
  ctx.lineTo(rightEdge + extX, y + h + extY);
  ctx.lineTo(rightEdge, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Front armored plate face
  ctx.fillStyle = frontFill;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 1.1);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 0.65;
  ctx.stroke();
}

/**
 * Renders genuine volumetric 2.5D Hero Kael (back limb -> extruded armored torso ->
 * aether crystal core -> front leg/boot -> sculpted 2.5D head/hair/visor -> front pauldron),
 * returning exact world-space hand & sword orientation for attaching the 3D sword cleanly.
 */
export function renderHeroKael25DBody(
  ctx: CanvasRenderingContext2D,
  params: Hero25DParams
): Hero25DGripResult {
  const {
    footX,
    footY,
    facing,
    vx,
    vy,
    squashX,
    squashY,
    animState,
    animTime,
    worldTime,
    slashProg,
    comboStep,
    attacking,
    swordColor,
    hurtTimer,
  } = params;

  const t = animTime;
  const runCycle = Math.sin(t * 15);
  const idleBreathe = Math.sin(t * 3.4);

  let bobY = 0;
  let forwardLean = 0;
  let backLegSwing = 0;
  let frontLegSwing = 0;
  let backArmAng = 0.55;
  let frontArmPitch = 0.35;
  let swordAngle = facing * 0.52 + Math.sin(worldTime * 4) * 0.04;
  let crystalPulse = 0.55 + Math.sin(worldTime * 5) * 0.2;

  let spinAngle = params.bodySpinRad ?? 0;
  let extendReach = 0;

  if (animState === 'idle') {
    bobY = idleBreathe * 0.48;
    forwardLean = 0.04;
    backLegSwing = -0.18;
    frontLegSwing = 0.18;
    backArmAng = -0.35 + idleBreathe * 0.08;
    frontArmPitch = 0.36 + idleBreathe * 0.07;
  } else if (animState === 'run') {
    bobY = -Math.abs(runCycle) * 1.1;
    forwardLean = 0.16;
    backLegSwing = -runCycle * 0.82;
    frontLegSwing = runCycle * 0.82;
    backArmAng = runCycle * 0.68 - 0.15;
    frontArmPitch = -runCycle * 0.45 + 0.38;
    swordAngle = facing * (0.68 - runCycle * 0.16);
  } else if (animState === 'jump' || animState === 'double_jump') {
    const rising = vy < 0;
    bobY = rising ? -0.9 : 0.4;
    forwardLean = animState === 'double_jump' ? 0.22 : rising ? 0.1 : -0.05;
    backLegSwing = rising ? -0.58 : -0.22;
    frontLegSwing = rising ? 0.45 : 0.34;
    backArmAng = rising ? -0.95 : -0.4;
    frontArmPitch = rising ? -0.55 : 0.25;
    swordAngle = facing * (rising ? -0.62 : 0.42);
  } else if (animState === 'wall') {
    bobY = 0;
    forwardLean = -0.1;
    backLegSwing = -0.3;
    frontLegSwing = 0.25;
    backArmAng = -1.25;
    frontArmPitch = -0.85;
    swordAngle = facing * -0.95;
  } else if (animState === 'dash') {
    bobY = 1.1;
    forwardLean = 0.36;
    backLegSwing = -0.92;
    frontLegSwing = 0.62;
    backArmAng = -1.1;
    frontArmPitch = 0.85;
    swordAngle = facing * 1.38;
    crystalPulse = 1.1;
  } else if (animState === 'sword_slash') {
    const atkStyle =
      params.attackStyle ??
      (comboStep === 1
        ? 'upper_leap'
        : comboStep === 2
        ? 'spin_whirl'
        : comboStep === 3
        ? 'heavy_cleave'
        : 'slash_sweep');

    if (atkStyle === 'combo_finisher') {
      const fPose = params.finisherPose ?? 'ascend_slam';
      if (fPose === 'blitz_barrage') {
        // Hyper-speed multi-angle anime blitz dashes & lightning skewering pose
        const osc = Math.sin(slashProg * Math.PI * 5);
        bobY = -1.2 + Math.sin(slashProg * Math.PI) * -1.4;
        forwardLean = 0.56;
        backLegSwing = -1.04;
        frontLegSwing = 0.94;
        backArmAng = -1.65;
        frontArmPitch = -0.14 + osc * 0.48;
        extendReach = 1.68;
        swordAngle = facing * (Math.PI * 0.48 + osc * 0.45);
        crystalPulse = 2.0;
      } else if (fPose === 'void_exec') {
        // Spinning full-turn dimensional executioner reaper cut
        spinAngle += facing * slashProg * Math.PI * 2;
        bobY = -Math.sin(slashProg * Math.PI) * 3.8;
        forwardLean = 0.34;
        backLegSwing = -0.92;
        frontLegSwing = 0.88;
        backArmAng = -1.45;
        frontArmPitch = 0.08;
        extendReach = 1.42;
        swordAngle = facing * 1.56 + spinAngle;
        crystalPulse = 2.05;
      } else if (fPose === 'sky_judgment') {
        // Sovereign skyward raise -> blazing vertical judgment cleave
        const drop = slashProg < 0.28 ? 0 : (slashProg - 0.28) / 0.72;
        bobY = slashProg < 0.28 ? -4.2 : -4.2 + Math.pow(drop, 0.72) * 5.2;
        forwardLean = -0.26 + drop * 0.68;
        backLegSwing = -0.68;
        frontLegSwing = 0.76;
        backArmAng = -1.8 + drop * 2.4;
        frontArmPitch = -1.65 + drop * 2.55;
        extendReach = 1.25;
        swordAngle = facing * (-2.25 + drop * 3.85);
        crystalPulse = 2.05;
      } else if (fPose === 'earth_shatter') {
        // Levitating overhead two-handed planet-breaker meteor slam
        const slam = slashProg < 0.26 ? 0 : (slashProg - 0.26) / 0.74;
        bobY = slashProg < 0.26 ? -4.8 : -4.8 + Math.pow(slam, 0.68) * 7.2;
        forwardLean = -0.3 + slam * 0.86;
        backLegSwing = -1.0;
        frontLegSwing = 0.98;
        backArmAng = -1.85 + slam * 2.95;
        frontArmPitch = -1.75 + slam * 3.0;
        extendReach = 1.3;
        swordAngle = facing * (-2.3 + Math.min(1, slashProg * 1.4) * 4.1);
        crystalPulse = 2.15;
      } else {
        // 'ascend_slam' — vaulted soaring apex cross-ascension smash
        const arcP = Math.pow(slashProg, 0.78);
        bobY = -Math.sin(slashProg * Math.PI) * 5.6;
        forwardLean = -0.2 + arcP * 0.72;
        backLegSwing = -0.88;
        frontLegSwing = 0.94;
        backArmAng = -1.6 + arcP * 2.5;
        frontArmPitch = -1.35 + arcP * 2.55;
        extendReach = 1.36;
        swordAngle = facing * (-1.95 + arcP * 3.75);
        crystalPulse = 2.1;
      }
    } else if (atkStyle === 'spin_whirl' || atkStyle === 'air_spin') {
      spinAngle += facing * slashProg * Math.PI * 2;
      bobY = atkStyle === 'air_spin' ? -1.4 : -0.65 * Math.sin(slashProg * Math.PI);
      forwardLean = 0.16;
      backLegSwing = -0.78;
      frontLegSwing = 0.82;
      backArmAng = -1.35;
      frontArmPitch = 0.14;
      extendReach = 0.85;
      swordAngle = facing * 1.42 + spinAngle;
      crystalPulse = 1.45;
    } else if (atkStyle === 'acrobatic_flip') {
      spinAngle += facing * slashProg * Math.PI * 2;
      bobY = -Math.sin(slashProg * Math.PI) * 5.2;
      forwardLean = 0.24;
      backLegSwing = 1.18;
      frontLegSwing = 1.04;
      backArmAng = -1.6;
      frontArmPitch = -1.2 + slashProg * 2.1;
      extendReach = 0.7;
      swordAngle = facing * (-1.45 + slashProg * 2.8) + spinAngle;
      crystalPulse = 1.38;
    } else if (atkStyle === 'belly_impale') {
      const thrustCurve =
        slashProg < 0.16
          ? -(slashProg / 0.16) * 0.32
          : Math.min(1, (slashProg - 0.16) / 0.32);
      bobY = 1.65;
      forwardLean = 0.46 * Math.max(0.22, thrustCurve);
      backLegSwing = -0.98;
      frontLegSwing = 0.92;
      backArmAng = 0.15 + thrustCurve * 0.42;
      frontArmPitch = -0.06;
      extendReach = 1.45 * Math.max(0, thrustCurve);
      swordAngle = facing * (Math.PI * 0.5 + (slashProg < 0.16 ? -0.14 : 0));
      crystalPulse = 1.6;
    } else if (atkStyle === 'horizontal_iaijutsu') {
      const snap = slashProg < 0.18 ? 0 : Math.min(1, (slashProg - 0.18) / 0.26);
      bobY = 2.65;
      forwardLean = 0.54;
      backLegSwing = -1.06;
      frontLegSwing = 0.96;
      backArmAng = 0.45;
      frontArmPitch = -0.12 + snap * 0.22;
      extendReach = snap > 0 ? 1.72 : 0.1;
      swordAngle = facing * (snap < 0.3 ? -1.45 + snap * 5.2 : Math.PI * 0.5);
      crystalPulse = 1.65;
    } else if (atkStyle === 'fencing_flurry') {
      const pokeOsc = Math.abs(Math.sin(slashProg * Math.PI * 3));
      const tiltOsc = Math.sin(slashProg * Math.PI * 3) * 0.22;
      bobY = 0.85;
      forwardLean = 0.34;
      backLegSwing = -0.82;
      frontLegSwing = 0.78;
      backArmAng = -1.78;
      frontArmPitch = -0.08 + tiltOsc * 0.6;
      extendReach = 0.55 + pokeOsc * 1.32;
      swordAngle = facing * (Math.PI * 0.5 + tiltOsc);
      crystalPulse = 1.35;
    } else if (atkStyle === 'corkscrew_pierce') {
      bobY = 1.1;
      forwardLean = 0.58;
      backLegSwing = -1.1;
      frontLegSwing = 0.86;
      backArmAng = 0.52;
      frontArmPitch = -0.04;
      extendReach = 1.65;
      swordAngle = facing * Math.PI * 0.5;
      crystalPulse = 1.55;
    } else if (atkStyle === 'rising_backhand') {
      const snap = slashProg < 0.16 ? 0 : Math.pow((slashProg - 0.16) / 0.84, 0.72);
      bobY = 1.4 - snap * 2.5;
      forwardLean = 0.34 - snap * 0.44;
      backLegSwing = -0.74;
      frontLegSwing = 0.82;
      backArmAng = -1.28 + snap * 0.35;
      frontArmPitch = 1.08 - snap * 2.48;
      extendReach = 0.52 + snap * 0.46;
      swordAngle = facing * (1.72 - snap * 3.45);
      crystalPulse = 1.42;
    } else if (atkStyle === 'backstep_fang') {
      const whip = slashProg < 0.18 ? 0 : Math.min(1, (slashProg - 0.18) / 0.56);
      bobY = -0.95 * Math.sin(slashProg * Math.PI);
      forwardLean = -0.44 + whip * 0.78;
      backLegSwing = 0.55;
      frontLegSwing = -0.72;
      backArmAng = -1.05;
      frontArmPitch = -1.12 + whip * 2.24;
      extendReach = 1.18 * Math.max(0.2, whip);
      swordAngle = facing * (-1.75 + whip * 3.22);
      crystalPulse = 1.45;
    } else if (atkStyle === 'cross_x_rend') {
      const half = slashProg < 0.5;
      const subP = half ? slashProg * 2 : (slashProg - 0.5) * 2;
      bobY = Math.sin(slashProg * Math.PI) * 1.15;
      forwardLean = 0.38;
      backLegSwing = -0.76;
      frontLegSwing = 0.76;
      backArmAng = half ? -1.52 : 0.52;
      frontArmPitch = half ? -1.15 + subP * 2.3 : 1.1 - subP * 2.3;
      extendReach = 0.92;
      swordAngle = facing * (half ? -1.48 + subP * 3.05 : 1.48 - subP * 3.05);
      crystalPulse = 1.56;
    } else if (atkStyle === 'reaper_hook') {
      const castOut = slashProg < 0.38 ? slashProg / 0.38 : 1;
      const yankBack = slashProg < 0.38 ? 0 : (slashProg - 0.38) / 0.62;
      bobY = 0.85 - yankBack * 0.55;
      forwardLean = 0.44 * castOut - yankBack * 0.72;
      backLegSwing = -0.84 + yankBack * 0.38;
      frontLegSwing = 0.86 - yankBack * 0.24;
      backArmAng = -0.55 - yankBack * 0.65;
      frontArmPitch = -0.35 + castOut * 0.22 + yankBack * 0.95;
      extendReach = 1.54 * (1 - yankBack * 0.68);
      swordAngle = facing * (1.92 - slashProg * 3.65);
      crystalPulse = 1.52;
    } else if (atkStyle === 'polearm_sweep') {
      const drive = Math.pow(slashProg, 0.8);
      bobY = 1.1;
      forwardLean = 0.36;
      backLegSwing = -0.92;
      frontLegSwing = 0.94;
      backArmAng = -0.05 + drive * 0.42;
      frontArmPitch = 0.14 + Math.sin(slashProg * Math.PI) * 0.42;
      extendReach = 1.38;
      swordAngle = facing * (-1.68 + drive * 3.34);
      crystalPulse = 1.48;
    } else if (atkStyle === 'earthshaker_slam') {
      const drop = slashProg < 0.3 ? 0 : (slashProg - 0.3) / 0.7;
      bobY = slashProg < 0.3 ? -3.4 : -3.4 + Math.pow(drop, 0.72) * 6.2;
      forwardLean = -0.26 + drop * 0.78;
      backLegSwing = -0.96;
      frontLegSwing = 0.92;
      backArmAng = -1.7 + drop * 2.8;
      frontArmPitch = -1.62 + drop * 2.85;
      extendReach = 0.96;
      swordAngle = facing * (-2.2 + Math.min(1, slashProg * 1.45) * 3.9);
      crystalPulse = 1.68;
    } else if (atkStyle === 'blink_ambush') {
      const cut = Math.min(1, slashProg * 1.65);
      bobY = 1.65;
      forwardLean = 0.52;
      backLegSwing = -1.04;
      frontLegSwing = 0.92;
      backArmAng = -1.48;
      frontArmPitch = -1.08 + cut * 2.34;
      extendReach = 1.36;
      swordAngle = facing * (-1.92 + cut * 3.48);
      crystalPulse = 1.62;
    } else if (atkStyle === 'sky_drop_verdict') {
      const plungeP = slashProg < 0.25 ? 0 : (slashProg - 0.25) / 0.75;
      bobY = slashProg < 0.25 ? -3.1 : -3.1 + plungeP * 3.4;
      forwardLean = 0.16 + plungeP * 0.24;
      backLegSwing = -0.65;
      frontLegSwing = 0.52;
      backArmAng = -1.55;
      frontArmPitch = -1.1 + plungeP * 2.15;
      extendReach = 0.95;
      swordAngle = facing * (slashProg < 0.25 ? -0.1 : Math.PI * 0.9);
      crystalPulse = 1.6;
    } else if (atkStyle === 'aerial_skewer') {
      bobY = 0.5;
      forwardLean = 0.48;
      backLegSwing = -0.84;
      frontLegSwing = 0.55;
      backArmAng = -1.4;
      frontArmPitch = 0.52;
      extendReach = 1.42;
      swordAngle = facing * (Math.PI * 0.72);
      crystalPulse = 1.45;
    } else if (atkStyle === 'aerial_crescent') {
      bobY = -1.1;
      forwardLean = 0.22;
      backLegSwing = -0.7;
      frontLegSwing = 0.65;
      backArmAng = -1.3;
      frontArmPitch = -1.1 + slashProg * 2.3;
      extendReach = 0.85;
      swordAngle = facing * (-2.05 + slashProg * 3.7);
      crystalPulse = 1.44;
    } else if (atkStyle === 'upper_leap') {
      const coil = slashProg < 0.16 ? slashProg / 0.16 : 1;
      const leap = slashProg < 0.16 ? 0 : Math.pow((slashProg - 0.16) / 0.84, 0.72);
      bobY = (slashProg < 0.16 ? 1.4 * coil : -1.5 - Math.sin(leap * Math.PI) * 1.8);
      forwardLean = 0.28 * (1 - leap) - leap * 0.36;
      backLegSwing = -0.92;
      frontLegSwing = 1.04;
      backArmAng = -1.38;
      frontArmPitch = 0.96 - leap * 2.35;
      extendReach = 0.85 * leap;
      swordAngle = facing * (1.36 - leap * 2.95);
      crystalPulse = 1.42;
    } else if (atkStyle === 'heavy_cleave') {
      const slamCurve =
        slashProg < 0.24
          ? (slashProg / 0.24) * 0.16
          : 0.16 + Math.pow((slashProg - 0.24) / 0.76, 0.7) * 0.84;
      bobY = slashProg < 0.24 ? -1.4 : -1.4 + slamCurve * 3.1;
      forwardLean = -0.18 + slamCurve * 0.62;
      backLegSwing = -0.84;
      frontLegSwing = 0.8;
      backArmAng = -1.5 + slamCurve * 2.45;
      frontArmPitch = -1.48 + slamCurve * 2.6;
      extendReach = 0.75;
      swordAngle = facing * (-1.75 + slamCurve * 3.35);
      crystalPulse = 1.58;
    } else if (atkStyle === 'wave_cast') {
      // Dramatic 2-stage G Wave Launch: Coiled Windup -> Explosive Forward Wave Snap!
      const wind = slashProg < 0.2 ? slashProg / 0.2 : 1;
      const snap = slashProg < 0.2 ? 0 : Math.pow((slashProg - 0.2) / 0.8, 0.62);
      bobY = slashProg < 0.2 ? 0.9 * wind : -0.65 * Math.sin(snap * Math.PI) + 0.4;
      forwardLean = -0.24 * wind * (1 - snap) + snap * 0.44;
      backLegSwing = -0.78;
      frontLegSwing = 0.74;
      backArmAng = -1.42 + snap * 0.55;
      frontArmPitch = -1.25 + snap * 1.48;
      extendReach = 1.38 * snap;
      swordAngle = facing * (-1.45 + snap * 2.98);
      crystalPulse = 1.65;
    } else {
      // 'slash_sweep' — crisp kinetic combo opener with snap anticipation
      const snap = slashProg < 0.14 ? 0 : Math.pow((slashProg - 0.14) / 0.86, 0.74);
      bobY = Math.sin(slashProg * Math.PI) * 1.0;
      forwardLean = -0.12 * (1 - snap) + 0.34 * Math.sin(snap * Math.PI * 0.92);
      backLegSwing = -0.68;
      frontLegSwing = 0.66;
      backArmAng = -0.95;
      frontArmPitch = -0.92 + snap * 2.15;
      extendReach = 0.58 * snap;
      swordAngle = facing * (-1.42 + snap * 3.05);
      crystalPulse = 1.34;
    }
  } else if (animState === 'cast_burst') {
    const cp = params.castProg ?? 0.5;
    if (cp < 0.28) {
      // Charge & levitate compression before bilateral detonation
      const p0 = cp / 0.28;
      bobY = -1.8 - p0 * 2.4;
      forwardLean = -0.14 * p0;
      backLegSwing = -0.35;
      frontLegSwing = 0.22;
      backArmAng = -0.25;
      frontArmPitch = -1.15;
      swordAngle = -facing * 0.15; // blade raised skyward at center
      crystalPulse = 1.3 + p0 * 0.8;
    } else {
      // Explosive twin-wing bilateral release pose!
      const p1 = Math.max(0, Math.min(1, (cp - 0.28) / 0.72));
      const relax = Math.pow(p1, 1.6);
      bobY = -4.0 + relax * 2.5;
      forwardLean = 0.22 * (1 - relax * 0.5);
      backLegSwing = -0.78;
      frontLegSwing = 0.68;
      backArmAng = -1.75 + relax * 0.6;
      frontArmPitch = -0.15 + relax * 0.55;
      swordAngle = facing * (1.35 - relax * 0.45);
      crystalPulse = 1.9 - relax * 0.7;
    }
  } else if (animState === 'plunge' || params.isPlunging) {
    // Meteor Air-Plunge Dive Pose: inverted lance stance slicing straight downward!
    bobY = 0.8;
    forwardLean = 0.42;
    backLegSwing = -0.74;
    frontLegSwing = 0.48;
    backArmAng = -1.35;
    frontArmPitch = 0.95;
    swordAngle = facing * 1.52;
    crystalPulse = 1.45;
  } else if (animState === 'hurt') {
    bobY = 0.6;
    forwardLean = -0.26;
    backLegSwing = 0.28;
    frontLegSwing = -0.36;
    backArmAng = 0.8;
    frontArmPitch = -0.45;
    swordAngle = facing * -0.75;
  }

  const extX = -facing * 1.85;
  const extY = -1.3;
  const leanRad = facing * (forwardLean + Math.max(-0.08, Math.min(0.08, vx * 0.00035)));

  // Compute exact world-space shoulder / elbow / hand coordinates matching the canvas transform
  const hipLocalX = 0;
  const hipLocalY = -6.8 + bobY;
  const shoulderLocalX = facing * 1.8;
  const shoulderLocalY = hipLocalY - 5.4;

  const armLen1 = 3.2 + extendReach * 0.45;
  const armLen2 = 3.0 + extendReach * 0.55;
  const upperAng = frontArmPitch * facing + (facing === 1 ? 0.15 : Math.PI - 0.15);
  const elbowLocalX = shoulderLocalX + Math.cos(upperAng) * armLen1;
  const elbowLocalY = shoulderLocalY + Math.sin(upperAng) * armLen1;
  const foreAng = upperAng + facing * (attacking ? 0.06 : -0.35);
  const handLocalX = elbowLocalX + Math.cos(foreAng) * armLen2;
  const handLocalY = elbowLocalY + Math.sin(foreAng) * armLen2;

  const spinPivotX = 0;
  const spinPivotY = hipLocalY - 2.8;
  const hasSpin = Math.abs(spinAngle) > 0.001;
  const cosS = Math.cos(spinAngle);
  const sinS = Math.sin(spinAngle);

  const transformPt = (lx: number, ly: number) => {
    let px = lx;
    let py = ly;
    if (hasSpin) {
      const dx = px - spinPivotX;
      const dy = py - spinPivotY;
      px = spinPivotX + dx * cosS - dy * sinS;
      py = spinPivotY + dx * sinS + dy * cosS;
    }
    const cosL = Math.cos(leanRad);
    const sinL = Math.sin(leanRad);
    const rx = px * cosL - py * sinL;
    const ry = px * sinL + py * cosL;
    return {
      x: footX + rx * squashX,
      y: footY + ry * squashY,
    };
  };

  const wShoulder = transformPt(shoulderLocalX, shoulderLocalY);
  const wElbow = transformPt(elbowLocalX, elbowLocalY);
  const wHand = transformPt(handLocalX, handLocalY);

  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(squashX, squashY);
  ctx.rotate(leanRad);
  if (hasSpin) {
    ctx.translate(spinPivotX, spinPivotY);
    ctx.rotate(spinAngle);
    ctx.translate(-spinPivotX, -spinPivotY);
  }

  const noWhiteHero = Boolean(params.isHellPhase || params.isDemonWeapon);
  const parryGold = (params.parryFlash ?? 0) > 0;
  const hurtFlash = hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;
  const tunicFront = parryGold ? '#78350f' : hurtFlash ? '#fecdd3' : '#28324d';
  const tunicDepth = parryGold ? '#451a03' : hurtFlash ? '#be123c' : '#111629';
  const tunicRim = parryGold ? '#fde047' : hurtFlash ? (noWhiteHero ? '#fb923c' : '#ffffff') : '#64748b';
  const bootFront = hurtFlash ? '#fda4af' : '#9a521d';
  const bootDepth = '#4a2109';
  const bootSpec = '#fbbf24';

  // ---- 0. Twin 2.5D Astral / Abyssal Wings behind torso during K-Skill cast_burst ----
  if (animState === 'cast_burst') {
    const cp = params.castProg ?? 0.5;
    const wingOpen = cp < 0.28 ? cp / 0.28 : Math.max(0, 1 - Math.max(0, cp - 0.62) / 0.38);
    if (wingOpen > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.min(0.92, wingOpen * 0.95);
      const wingSpread = 7 + wingOpen * 11;
      for (const s of [-1, 1]) {
        ctx.fillStyle = noWhiteHero ? (s === 1 ? '#e11d48' : '#7e22ce') : (s === 1 ? '#38bdf8' : '#67e8f9');
        ctx.beginPath();
        ctx.moveTo(s * 1.5, hipLocalY - 4.5);
        ctx.lineTo(s * (4 + wingSpread), hipLocalY - 12 - wingOpen * 4);
        ctx.lineTo(s * (2 + wingSpread * 0.78), hipLocalY - 5);
        ctx.lineTo(s * (3 + wingSpread * 0.55), hipLocalY - 1);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = noWhiteHero ? '#fb923c' : '#fde047';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      if (noWhiteHero) {
        // Angular obsidian-ember diamond frame instead of circular halo ring
        const hr = 5.5 + wingOpen * 4.5;
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        ctx.moveTo(0, hipLocalY - 6 - hr);
        ctx.lineTo(hr, hipLocalY - 6);
        ctx.lineTo(0, hipLocalY - 6 + hr);
        ctx.lineTo(-hr, hipLocalY - 6);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.arc(0, hipLocalY - 6, 5.5 + wingOpen * 4.5, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (animState === 'sword_slash' && params.attackStyle === 'combo_finisher') {
    // Blazing Apex Finisher Aura Wings & Rift Corona behind Hero Kael!
    const fOpen = Math.sin(Math.min(1, Math.max(0.05, slashProg)) * Math.PI);
    if (fOpen > 0.04) {
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.min(0.95, fOpen * 0.96);
      const span = 8.5 + fOpen * 13.5;
      for (const s of [-1, 1]) {
        ctx.fillStyle = noWhiteHero ? (s === 1 ? '#be123c' : '#7e22ce') : (s === 1 ? swordColor : params.accentColor);
        ctx.beginPath();
        ctx.moveTo(s * 1.2, hipLocalY - 4.2);
        ctx.lineTo(s * (4 + span), hipLocalY - 14 - fOpen * 5);
        ctx.lineTo(s * (2.5 + span * 0.76), hipLocalY - 5.5);
        ctx.lineTo(s * (4.5 + span * 0.62), hipLocalY - 1.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = noWhiteHero ? '#fb923c' : '#fde047';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }
      const cr = 6.5 + fOpen * 5.2;
      if (noWhiteHero) {
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(0, hipLocalY - 6 - cr);
        ctx.lineTo(cr, hipLocalY - 6);
        ctx.lineTo(0, hipLocalY - 6 + cr);
        ctx.lineTo(-cr, hipLocalY - 6);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.arc(0, hipLocalY - 6, cr, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
  } else if (animState === 'plunge' || params.isPlunging) {
    // High-speed aerodynamic wind spear lines during meteor plunge
    ctx.save();
    ctx.strokeStyle = noWhiteHero ? '#fb923c' : swordColor;
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-4.2, hipLocalY - 14);
    ctx.lineTo(-2.6, hipLocalY - 2);
    ctx.moveTo(4.2, hipLocalY - 14);
    ctx.lineTo(2.6, hipLocalY - 2);
    ctx.stroke();
    ctx.restore();
  }

  // ---- 1. BACK ARM (behind torso in 2.5D depth) ----
  const bShX = -facing * 2.1;
  const bShY = hipLocalY - 5.2;
  const bArmA = backArmAng * facing + (facing === 1 ? 0.45 : Math.PI - 0.45);
  const bElX = bShX + Math.cos(bArmA) * 2.9;
  const bElY = bShY + Math.sin(bArmA) * 2.9;
  const bHdX = bElX + Math.cos(bArmA - facing * 0.35) * 2.6;
  const bHdY = bElY + Math.sin(bArmA - facing * 0.35) * 2.6;
  drawLimb25D(ctx, bShX, bShY, bElX, bElY, 1.15, facing, '#1b233b', '#0d1120');
  drawLimb25D(ctx, bElX, bElY, bHdX, bHdY, 1.15, facing, '#693412', '#3d1c0a');

  // ---- 2. BACK LEG & 2.5D BOOT ----
  const bHipX = -facing * 1.45;
  const bHipY = hipLocalY + 0.6;
  const bKneeX = bHipX + Math.sin(backLegSwing) * facing * 2.6;
  const bKneeY = bHipY + Math.cos(backLegSwing) * 2.9;
  const bAnkleX = bKneeX + Math.sin(backLegSwing - 0.22) * facing * 2.5;
  const bAnkleY = Math.min(0.1, bKneeY + Math.cos(backLegSwing - 0.22) * 3.1);
  drawLimb25D(ctx, bHipX, bHipY, bKneeX, bKneeY, 1.35, facing, '#1d253d', '#0d111e');
  drawLimb25D(ctx, bKneeX, bKneeY, bAnkleX, bAnkleY, 1.25, facing, '#693412', '#3d1c0a');
  // 2.5D extruded boot sole/toe
  drawExtrudedPlate25D(
    ctx,
    bAnkleX - (facing === 1 ? 1.0 : 2.3),
    bAnkleY - 1.4,
    3.3,
    1.9,
    extX * 0.65,
    extY * 0.65,
    '#693412',
    '#9a521d',
    '#2a1205'
  );

  // ---- 3. 2.5D VOLUMETRIC ARMORED TORSO & CHESTPLATE ----
  const torsoW = 6.2;
  const torsoH = 6.3;
  const torsoX = -torsoW / 2;
  const torsoY = hipLocalY - torsoH + 0.6;

  const torsoGrad = ctx.createLinearGradient(torsoX, torsoY, torsoX + torsoW, torsoY + torsoH);
  torsoGrad.addColorStop(0, hurtFlash ? '#fecdd3' : '#435275');
  torsoGrad.addColorStop(0.45, tunicFront);
  torsoGrad.addColorStop(1, tunicDepth);

  drawExtrudedPlate25D(
    ctx,
    torsoX,
    torsoY,
    torsoW,
    torsoH,
    extX,
    extY,
    torsoGrad,
    tunicRim,
    tunicDepth
  );

  // Bronze/Gold Armored Belt + Buckle
  drawExtrudedPlate25D(
    ctx,
    torsoX - 0.15,
    hipLocalY - 1.15,
    torsoW + 0.3,
    1.55,
    extX * 0.8,
    extY * 0.8,
    bootFront,
    bootSpec,
    bootDepth
  );
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(facing * 0.8 - 0.7, hipLocalY - 1.0, 1.4, 1.2);

  // Diagonal chest sash & Glowing Faceted Aether Core Crystal
  ctx.strokeStyle = '#c97932';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(torsoX + (facing === 1 ? 0.6 : torsoW - 0.6), torsoY + 0.6);
  ctx.lineTo(torsoX + (facing === 1 ? torsoW - 0.6 : 0.6), hipLocalY - 1.2);
  ctx.stroke();

  const coreX = facing * 0.75;
  const coreY = torsoY + 2.6;
  ctx.save();
  ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
  const coreGlowR = Math.max(0.6, Number.isFinite(3.8 * crystalPulse) ? 3.8 * crystalPulse : 3.8);
  const coreGlow = ctx.createRadialGradient(coreX, coreY, 0.2, coreX, coreY, coreGlowR);
  coreGlow.addColorStop(0, noWhiteHero ? '#fb923c' : '#ffffff');
  coreGlow.addColorStop(0.45, swordColor);
  coreGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(coreX, coreY, coreGlowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Faceted diamond crystal in chest armor tuned to equipped blade/phase
  ctx.fillStyle = params.isDemonWeapon ? '#f43f5e' : swordColor;
  ctx.beginPath();
  ctx.moveTo(coreX, coreY - 1.45);
  ctx.lineTo(coreX + 1.2, coreY);
  ctx.lineTo(coreX, coreY + 1.45);
  ctx.lineTo(coreX - 1.2, coreY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = noWhiteHero ? '#fbbf24' : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(coreX, coreY - 1.0);
  ctx.lineTo(coreX + 0.55, coreY - 0.15);
  ctx.lineTo(coreX, coreY + 0.35);
  ctx.lineTo(coreX - 0.55, coreY - 0.15);
  ctx.closePath();
  ctx.fill();

  // ---- 4. FRONT LEG, STEEL GREAVE & 2.5D BOOT ----
  const fHipX = facing * 1.25;
  const fHipY = hipLocalY + 0.6;
  const fKneeX = fHipX + Math.sin(frontLegSwing) * facing * 2.8;
  const fKneeY = fHipY + Math.cos(frontLegSwing) * 2.95;
  const fAnkleX = fKneeX + Math.sin(frontLegSwing - 0.16) * facing * 2.55;
  const fAnkleY = Math.min(0.2, fKneeY + Math.cos(frontLegSwing - 0.16) * 3.1);

  drawLimb25D(ctx, fHipX, fHipY, fKneeX, fKneeY, 1.42, facing, '#334155', '#161b2e', '#090d1a', '#64748b');
  drawLimb25D(ctx, fKneeX, fKneeY, fAnkleX, fAnkleY, 1.32, facing, bootFront, bootDepth, '#090d1a', bootSpec);
  // Steel knee guard bevel
  ctx.fillStyle = '#94a3b8';
  ctx.beginPath();
  ctx.arc(fKneeX + facing * 0.4, fKneeY, 1.05, 0, Math.PI * 2);
  ctx.fill();
  // Front 2.5D boot toe
  drawExtrudedPlate25D(
    ctx,
    fAnkleX - (facing === 1 ? 1.1 : 2.6),
    fAnkleY - 1.5,
    3.7,
    2.0,
    extX * 0.72,
    extY * 0.72,
    bootFront,
    bootSpec,
    bootDepth
  );

  // ---- 5. 2.5D COLLAR SCARF & SCULPTED HEAD / SPIKY DARK-INDIGO HAIR ----
  const headX = facing * 0.35;
  const headY = torsoY - 3.35;
  const headW = 5.4;
  const headH = 5.1;

  // Teal-Cyan 2.5D Armored Neck Collar
  drawExtrudedPlate25D(
    ctx,
    torsoX + 0.35,
    torsoY - 1.15,
    torsoW - 0.7,
    1.65,
    extX * 0.75,
    extY * 0.75,
    '#06b6d4',
    '#67e8f9',
    '#0e7490'
  );

  // 2.5D Sculpted Head Cube with warm skin face + oblique hair back depth
  drawExtrudedPlate25D(
    ctx,
    headX - headW / 2,
    headY - headH / 2,
    headW,
    headH,
    extX * 1.05,
    extY * 1.05,
    hurtFlash ? '#fecdd3' : '#fdb88a',
    '#293a6b',
    '#141b38'
  );

  // Sculpted 2.5D face shadow & cyan visor / determined heroic eyes
  ctx.fillStyle = hurtFlash ? '#fb7185' : '#e08d68';
  ctx.fillRect(headX - headW / 2, headY + 0.8, headW, 1.6);

  // Glowing Aether / Demon Eye Visor & Rim Flare
  const eyeX = headX + facing * 1.15;
  const eyeY = headY + 0.1;
  ctx.fillStyle = '#0c1024';
  ctx.fillRect(eyeX - 1.1, eyeY - 0.55, 2.2, 1.0);
  ctx.fillStyle = params.isDemonWeapon ? '#f43f5e' : params.isHellPhase ? '#fb923c' : '#67e8f9';
  ctx.fillRect(eyeX - 0.75, eyeY - 0.35, 1.5, 0.7);
  ctx.fillStyle = noWhiteHero ? '#fbbf24' : '#ffffff';
  ctx.fillRect(eyeX + facing * 0.15 - 0.25, eyeY - 0.25, 0.5, 0.5);

  // Volumetric Multi-Spiked Dark Navy-Indigo Anime Hero Hair (2.5D layered depth + front crown spikes)
  // Back hair silhouette depth layer
  ctx.fillStyle = '#0c1024';
  ctx.beginPath();
  ctx.moveTo(headX - facing * 2.4 + extX, headY - 2.6 + extY);
  ctx.lineTo(headX - facing * 4.9 + extX, headY - 4.4 + extY);
  ctx.lineTo(headX - facing * 3.5 + extX, headY - 1.2 + extY);
  ctx.lineTo(headX - facing * 5.2 + extX, headY + 0.3 + extY);
  ctx.lineTo(headX - facing * 2.2, headY + 1.8);
  ctx.lineTo(headX + facing * 2.8, headY - 2.2);
  ctx.lineTo(headX + facing * 0.8, headY - 5.2 + extY);
  ctx.closePath();
  ctx.fill();

  // Lit spiky top hair crown
  const hairGrad = ctx.createLinearGradient(headX - 3, headY - 5, headX + 3, headY);
  hairGrad.addColorStop(0, '#465e9e');
  hairGrad.addColorStop(0.55, '#182142');
  hairGrad.addColorStop(1, '#0c1024');
  ctx.fillStyle = hairGrad;
  ctx.strokeStyle = '#090d1a';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(headX - facing * 2.8, headY - 0.4);
  ctx.lineTo(headX - facing * 4.4, headY - 2.9);
  ctx.lineTo(headX - facing * 2.1, headY - 2.5);
  ctx.lineTo(headX - facing * 1.4, headY - 5.1);
  ctx.lineTo(headX + facing * 0.4, headY - 3.3);
  ctx.lineTo(headX + facing * 2.6, headY - 4.6);
  ctx.lineTo(headX + facing * 1.9, headY - 2.2);
  ctx.lineTo(headX + facing * 3.3, headY - 1.3);
  ctx.lineTo(headX + facing * 1.2, headY - 0.8);
  ctx.lineTo(headX - facing * 1.6, headY - 0.7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle cyan hair highlight rim
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(headX - facing * 1.3, headY - 4.8);
  ctx.lineTo(headX + facing * 0.4, headY - 3.2);
  ctx.lineTo(headX + facing * 2.4, headY - 4.3);
  ctx.stroke();

  // ---- 6. FRONT SHOULDER PAULDRON (Upper Arm base) ----
  drawExtrudedPlate25D(
    ctx,
    shoulderLocalX - 1.6,
    shoulderLocalY - 1.4,
    3.2,
    2.4,
    extX * 0.85,
    extY * 0.85,
    '#435275',
    '#94a3b8',
    '#161b2e'
  );
  // Gold pauldron trim
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(shoulderLocalX - 1.4, shoulderLocalY + 0.7);
  ctx.lineTo(shoulderLocalX + 1.4, shoulderLocalY + 0.7);
  ctx.stroke();

  ctx.restore();

  // ---- 7. FRONT UPPER ARM SEGMENT & KINETIC SWING / WAVE LAUNCH WAKE IN WORLD SPACE ----
  if (animState === 'sword_slash' && slashProg > 0.04 && slashProg < 0.94) {
    const wakeCol = params.isDemonWeapon ? '#f43f5e' : swordColor;
    const secWake = params.isDemonWeapon ? '#a855f7' : params.accentColor;
    ctx.save();
    ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
    ctx.globalAlpha = (params.attackStyle === 'combo_finisher' ? 0.9 : params.attackStyle === 'wave_cast' ? 0.82 : 0.68) * Math.sin(slashProg * Math.PI);
    ctx.strokeStyle = wakeCol;
    ctx.lineWidth = params.attackStyle === 'combo_finisher' ? 2.6 : params.attackStyle === 'wave_cast' ? 2.1 : 1.7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(wShoulder.x - facing * 4.5, wShoulder.y - 1.5);
    ctx.quadraticCurveTo(wElbow.x - facing * 5.0, wElbow.y, wHand.x - facing * 3.8, wHand.y + 1.2);
    ctx.stroke();

    // Hand-Grip Wave Charge Seal during G-cast (`wave_cast`)
    if (params.attackStyle === 'wave_cast') {
      const sigR = 4.4 + Math.sin(slashProg * Math.PI) * 3.2;
      ctx.strokeStyle = secWake;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      if (noWhiteHero) {
        ctx.moveTo(wHand.x, wHand.y - sigR);
        ctx.lineTo(wHand.x + sigR * 0.72, wHand.y);
        ctx.lineTo(wHand.x, wHand.y + sigR);
        ctx.lineTo(wHand.x - sigR * 0.72, wHand.y);
        ctx.closePath();
      } else {
        ctx.ellipse(wHand.x, wHand.y, sigR * 0.65, sigR, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  drawLimb25D(
    ctx,
    wShoulder.x,
    wShoulder.y,
    wElbow.x,
    wElbow.y,
    1.25,
    facing,
    '#334155',
    '#111629',
    '#090d1a',
    '#64748b'
  );

  return {
    handX: wHand.x,
    handY: wHand.y,
    swordAngle,
    shoulderX: wShoulder.x,
    shoulderY: wShoulder.y,
    elbowX: wElbow.x,
    elbowY: wElbow.y,
    forwardLean: leanRad,
    bobY,
  };
}

/**
 * Draws the articulated forearm & bronze-leather gauntlet clasp OVER the sword hilt
 * so the 3D sword genuinely sits inside Kael's grip in 2.5D space.
 */
export function renderHeroKael25DFrontGauntlet(
  ctx: CanvasRenderingContext2D,
  grip: Hero25DGripResult,
  facing: 1 | -1,
  hurtTimer: number,
  worldTime: number
): void {
  const hurtFlash = hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;
  drawLimb25D(
    ctx,
    grip.elbowX,
    grip.elbowY,
    grip.handX,
    grip.handY,
    1.28,
    facing,
    hurtFlash ? '#fda4af' : '#9a521d',
    '#4a2109',
    '#090d1a',
    '#fbbf24'
  );

  // Volumetric armored gauntlet fist over sword grip
  ctx.save();
  ctx.fillStyle = hurtFlash ? '#fecdd3' : '#c97932';
  ctx.strokeStyle = '#090d1a';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(grip.handX, grip.handY, 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(grip.handX + facing * 0.35, grip.handY - 0.35, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Volumetric 2.5D silhouette afterimage used during Dash & Shadow Step
 * (replaces flat 2D sprite dash trails).
 */
export function renderHero25DAfterimage(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  facing: 1 | -1,
  alpha: number,
  tint = '#22d3ee',
  noWhite = false
): void {
  const footX = x + w / 2;
  const footY = y + h;
  const extX = -facing * 2.2;
  const extY = -1.4;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha * 0.58);
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';

  // Extruded ghost body
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.moveTo(footX - 3.4, footY - 13);
  ctx.lineTo(footX + 3.2, footY - 13);
  ctx.lineTo(footX + 3.2 + extX, footY - 13 + extY);
  ctx.lineTo(footX + 3.2 + extX, footY - 2 + extY);
  ctx.lineTo(footX - 2.6, footY - 1.5);
  ctx.closePath();
  ctx.fill();

  // Ghost spiky head
  ctx.beginPath();
  ctx.arc(footX + facing * 0.6, footY - 15.6, 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Billowing speed wake
  ctx.strokeStyle = noWhite ? '#fb923c' : '#a5f3fc';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(footX - facing * 2, footY - 11);
  ctx.lineTo(footX - facing * 10, footY - 9);
  ctx.moveTo(footX - facing * 1, footY - 6);
  ctx.lineTo(footX - facing * 8, footY - 5);
  ctx.stroke();

  ctx.restore();
}
