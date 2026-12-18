import type { HeroAnimState } from './sprites';
import type { SwordFinisherPose } from './swordChoreography';
import type { SwordAttackStyle } from './types';
import type { PlayerRaceId } from './races';
import { sharedHeroPoseBlender } from './joltPhysics';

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
  race?: PlayerRaceId | null;
  angelsGraceActive?: boolean;
  demonicFormActive?: boolean;
  hybridOverdriveActive?: boolean;
  shadowDomainActive?: boolean;
  rageRatio?: number;
  poseKey?: string;
}

const lastPoseFacing = new Map<string, 1 | -1>();
const lastPoseTime = new Map<string, number>();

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

  const poseKey = params.poseKey ?? 'hero';
  const prevFacing = lastPoseFacing.get(poseKey);
  const prevTime = lastPoseTime.get(poseKey) ?? worldTime;
  const poseDt = Math.max(0, Math.min(0.05, worldTime - prevTime || 1 / 60));
  const facingFlipped = prevFacing !== undefined && prevFacing !== facing;
  lastPoseFacing.set(poseKey, facing);
  lastPoseTime.set(poseKey, worldTime);

  // Jolt SkeletalAnimation SLERP/LERP pose blending for fluid transitions between states
  const blended = sharedHeroPoseBlender.blend(
    poseKey,
    {
      forwardLean,
      bobY,
      backArmAng,
      frontArmPitch,
      swordAngle,
      extendReach,
    },
    poseDt,
    attacking ? 42 : animState === 'dash' ? 36 : 22,
    facingFlipped || animState === 'sword_slash'
  );
  forwardLean = blended.forwardLean;
  bobY = blended.bobY;
  backArmAng = blended.backArmAng;
  frontArmPitch = blended.frontArmPitch;
  swordAngle = blended.swordAngle;
  extendReach = blended.extendReach;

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

  const race = params.race ?? null;
  const raceBodyScale =
    race === 'demon' && params.demonicFormActive
      ? 1.13
      : race === 'angel' && params.angelsGraceActive
      ? 1.07
      : race === 'hybrid' && params.hybridOverdriveActive
      ? 1.07
      : race === 'shadow' && params.shadowDomainActive
      ? 1.06
      : 1;

  const transformPt = (lx: number, ly: number) => {
    let px = lx * raceBodyScale;
    let py = ly * raceBodyScale;
    if (hasSpin) {
      const dx = px - spinPivotX * raceBodyScale;
      const dy = py - spinPivotY * raceBodyScale;
      px = spinPivotX * raceBodyScale + dx * cosS - dy * sinS;
      py = spinPivotY * raceBodyScale + dx * sinS + dy * cosS;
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
  ctx.scale(squashX * raceBodyScale, squashY * raceBodyScale);
  ctx.rotate(leanRad);
  if (hasSpin) {
    ctx.translate(spinPivotX, spinPivotY);
    ctx.rotate(spinAngle);
    ctx.translate(-spinPivotX, -spinPivotY);
  }

  const noWhiteHero = Boolean(params.isHellPhase || params.isDemonWeapon);
  const parryGold = (params.parryFlash ?? 0) > 0;
  const hurtFlash = hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;

  // Race-tuned HD 2.5D Armor & Boot Palettes
  let tunicFront = '#28324d';
  let tunicTopGrad = '#435275';
  let tunicDepth = '#111629';
  let tunicRim = '#64748b';
  let bootFront = '#9a521d';
  let bootDepth = '#4a2109';
  let bootSpec = '#fbbf24';
  let collarMain = '#06b6d4';
  let collarTop = '#67e8f9';
  let collarDepth = '#0e7490';
  let pauldronFront = '#435275';
  let pauldronTop = '#94a3b8';
  let pauldronDepth = '#161b2e';
  let pauldronTrim = '#fbbf24';
  let greaveFront = '#334155';
  let greaveDepth = '#161b2e';

  if (race === 'angel') {
    tunicFront = '#f8fafc';
    tunicTopGrad = '#e0f2fe';
    tunicDepth = '#475569';
    tunicRim = '#f59e0b';
    bootFront = '#d97706';
    bootDepth = '#78350f';
    bootSpec = '#fef3c7';
    collarMain = '#f59e0b';
    collarTop = '#fffbeb';
    collarDepth = '#92400e';
    pauldronFront = '#f1f5f9';
    pauldronTop = '#fef3c7';
    pauldronDepth = '#64748b';
    pauldronTrim = '#d97706';
    greaveFront = '#e2e8f0';
    greaveDepth = '#475569';
  } else if (race === 'demon') {
    tunicFront = '#1c050a';
    tunicTopGrad = '#9f1239';
    tunicDepth = '#070104';
    tunicRim = '#f97316';
    bootFront = '#991b1b';
    bootDepth = '#260309';
    bootSpec = '#fb923c';
    collarMain = '#be123c';
    collarTop = '#fb923c';
    collarDepth = '#450a0a';
    pauldronFront = '#2b050d';
    pauldronTop = '#ef4444';
    pauldronDepth = '#0d0205';
    pauldronTrim = '#fbbf24';
    greaveFront = '#380814';
    greaveDepth = '#0d0205';
  } else if (race === 'hybrid') {
    tunicFront = '#1e1b4b';
    tunicTopGrad = '#38bdf8';
    tunicDepth = '#0c0824';
    tunicRim = '#c084fc';
    bootFront = '#4338ca';
    bootDepth = '#17153b';
    bootSpec = '#67e8f9';
    collarMain = '#6d28d9';
    collarTop = '#7dd3fc';
    collarDepth = '#1e1b4b';
    pauldronFront = '#1d4ed8';
    pauldronTop = '#67e8f9';
    pauldronDepth = '#1e1038';
    pauldronTrim = '#e879f9';
    greaveFront = '#1e293b';
    greaveDepth = '#0f0a24';
  } else if (race === 'shadow') {
    tunicFront = '#120b24';
    tunicTopGrad = '#5b21b6';
    tunicDepth = '#030108';
    tunicRim = '#c084fc';
    bootFront = '#2e1065';
    bootDepth = '#04010a';
    bootSpec = '#e879f9';
    collarMain = '#4c1d95';
    collarTop = '#ddd6fe';
    collarDepth = '#120726';
    pauldronFront = '#1e1038';
    pauldronTop = '#9333ea';
    pauldronDepth = '#04010a';
    pauldronTrim = '#e879f9';
    greaveFront = '#170d33';
    greaveDepth = '#04010a';
  }

  if (parryGold) {
    tunicFront = '#78350f';
    tunicDepth = '#451a03';
    tunicRim = '#fde047';
  } else if (hurtFlash) {
    tunicFront = '#fecdd3';
    tunicTopGrad = '#fecdd3';
    tunicDepth = '#be123c';
    tunicRim = noWhiteHero ? '#fb923c' : '#ffffff';
    bootFront = '#fda4af';
  }

  // ---- 0A. PERSISTENT HD RACE WINGS, BLOOD MOON, VOID CHAINS & ULTIMATE CORONAS ----
  if (race) {
    const isMoving = Math.abs(vx) > 25 || Math.abs(vy) > 25;
    const isUltActive =
      (race === 'angel' && params.angelsGraceActive) ||
      (race === 'demon' && params.demonicFormActive) ||
      (race === 'hybrid' && params.hybridOverdriveActive) ||
      (race === 'shadow' && params.shadowDomainActive);
    const isAirborne = animState === 'jump' || animState === 'double_jump' || animState === 'plunge';
    const flapSpeed = isUltActive ? 7.8 : isAirborne ? 9.4 : isMoving ? 6.2 : 4.2;
    const flapAmp = isAirborne ? 2.45 : attacking ? 2.1 : isUltActive ? 2.0 : 1.45;
    const flap = Math.sin(worldTime * flapSpeed + t * 1.35) * flapAmp;
    const slashKick = attacking ? Math.sin(Math.min(1, Math.max(0.05, slashProg)) * Math.PI) * 0.28 : 0;
    const wingSpreadMult =
      (isUltActive ? 1.45 : animState === 'dash' ? 1.28 : isAirborne ? 1.22 : isMoving ? 1.12 : 1.0) +
      slashKick;

    const drawFeatheredAngelWing = (
      s: number,
      ult: boolean,
      span: number,
      palette: 'angel' | 'hybrid_blue' = 'angel'
    ) => {
      const isBlue = palette === 'hybrid_blue';
      const wavePhase = worldTime * flapSpeed;

      // Soft multi-hue backlit halo wash behind wing span (pearl-champagne-amber or frost-cyan-cobalt)
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      ctx.globalAlpha = ult ? 0.48 : 0.28;
      const haloWash = ctx.createRadialGradient(
        s * (3.2 + span * 0.56),
        hipLocalY - 9.4 - flap * 0.45,
        1.2,
        s * (3.2 + span * 0.56),
        hipLocalY - 9.4 - flap * 0.45,
        span * 0.78
      );
      if (isBlue) {
        haloWash.addColorStop(0, 'rgba(240, 249, 255, 0.9)');
        haloWash.addColorStop(0.5, 'rgba(56, 189, 248, 0.56)');
        haloWash.addColorStop(1, 'rgba(37, 99, 235, 0)');
      } else {
        haloWash.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
        haloWash.addColorStop(0.42, 'rgba(224, 242, 254, 0.58)');
        haloWash.addColorStop(0.75, 'rgba(245, 158, 11, 0.32)');
        haloWash.addColorStop(1, 'rgba(180, 83, 9, 0)');
      }
      ctx.fillStyle = haloWash;
      ctx.beginPath();
      ctx.ellipse(s * (3.8 + span * 0.56), hipLocalY - 9.2 - flap * 0.45, span * 0.72, ult ? 8.8 : 6.6, s * -0.28, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Layer 1: Secondary Back-Shadow Pinions (silver-slate / deep sapphire depth so feathers pop cleanly)
      for (let b = 0; b < 6; b++) {
        const bf = b / 5;
        const fWave = Math.sin(wavePhase - b * 0.48) * (isAirborne ? 1.1 : 0.55);
        const bRootX = s * 1.55;
        const bRootY = hipLocalY - 4.6 + bf * 0.9;
        const bTipX = s * (3.6 + span * (1.06 - bf * 0.44));
        const bTipY = hipLocalY - (14.4 - bf * 11.2) - flap * (0.95 - bf * 0.42) + fWave;
        const bGrad = ctx.createLinearGradient(bRootX, bRootY, bTipX, bTipY);
        if (isBlue) {
          bGrad.addColorStop(0, '#1e3a8a');
          bGrad.addColorStop(0.5, '#2563eb');
          bGrad.addColorStop(1, '#7dd3fc');
        } else {
          bGrad.addColorStop(0, '#64748b');
          bGrad.addColorStop(0.45, '#cbd5e1');
          bGrad.addColorStop(0.82, '#fef3c7');
          bGrad.addColorStop(1, '#f59e0b');
        }
        ctx.fillStyle = bGrad;
        ctx.strokeStyle = isBlue ? '#1e40af' : '#475569';
        ctx.lineWidth = 0.46;
        ctx.beginPath();
        ctx.moveTo(bRootX, bRootY);
        ctx.quadraticCurveTo((bRootX + bTipX) * 0.52 + s * 1.5, bTipY - 1.5, bTipX, bTipY);
        ctx.quadraticCurveTo((bRootX + bTipX) * 0.48, bTipY + 2.25, bRootX, bRootY + 1.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Layer 2: 9 Tapered Primary Flight Pinions with Individual Articulated Feather Wave & Rachis Shafts
      for (let f = 0; f < 9; f++) {
        const ff = f / 8;
        const fWave = Math.sin(wavePhase - f * 0.42) * (isAirborne ? 1.35 : 0.68);
        const rootX = s * (1.45 + ff * 0.45);
        const rootY = hipLocalY - 5.2 + ff * 0.95;
        const tipX = s * (3.5 + span * (1.28 - ff * 0.58));
        const tipY = hipLocalY - (17.8 - ff * 14.8) - flap * (1.14 - ff * 0.6) + fWave;
        const midX = (rootX + tipX) * 0.5 + s * 1.75;
        const midY = tipY - 1.9 + ff * 0.65;

        const wGrad = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
        if (isBlue) {
          wGrad.addColorStop(0, '#312e81');
          wGrad.addColorStop(0.25, '#38bdf8');
          wGrad.addColorStop(0.65, '#e0f2fe');
          wGrad.addColorStop(1, ult ? '#ffffff' : '#bae6fd');
        } else {
          wGrad.addColorStop(0, '#94a3b8');
          wGrad.addColorStop(0.24, '#ffffff');
          wGrad.addColorStop(0.56, '#e0f2fe');
          wGrad.addColorStop(0.8, '#fef3c7');
          wGrad.addColorStop(1, ult ? '#fffbeb' : '#f59e0b');
        }
        ctx.fillStyle = wGrad;
        ctx.strokeStyle = isBlue ? '#0284c7' : '#b45309';
        ctx.lineWidth = 0.48;
        ctx.beginPath();
        ctx.moveTo(rootX, rootY);
        ctx.quadraticCurveTo(midX, midY, tipX, tipY);
        ctx.quadraticCurveTo((rootX + tipX) * 0.52, tipY + 2.0, rootX, rootY + 1.12);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Crisp central feather shaft (rachis)
        ctx.strokeStyle = isBlue ? 'rgba(255, 255, 255, 0.78)' : 'rgba(180, 83, 9, 0.48)';
        ctx.lineWidth = 0.42;
        ctx.beginPath();
        ctx.moveTo(rootX + s * 0.3, rootY + 0.35);
        ctx.quadraticCurveTo((rootX + tipX) * 0.5 + s * 0.7, (rootY + tipY) * 0.5 - 0.6, tipX * 0.94, tipY * 0.96 + rootY * 0.04);
        ctx.stroke();
      }

      // Layer 3: 6 Staggered Scalloped Mid-Covert Feathers (pearl-ice / champagne / warm bronze or frost-cyan / cobalt)
      for (let c = 0; c < 6; c++) {
        const cf = c / 5;
        const cRootX = s * 1.45;
        const cRootY = hipLocalY - 4.75 + cf * 0.72;
        const cTipX = s * (2.6 + span * (0.78 - cf * 0.34));
        const cTipY = hipLocalY - (11.8 - cf * 8.4) - flap * (0.72 - cf * 0.3);
        const cGrad = ctx.createLinearGradient(cRootX, cRootY, cTipX, cTipY);
        if (isBlue) {
          cGrad.addColorStop(0, '#0284c7');
          cGrad.addColorStop(0.55, c % 2 === 0 ? '#e0f2fe' : '#bae6fd');
          cGrad.addColorStop(1, c % 2 === 0 ? '#7dd3fc' : '#c7d2fe');
        } else {
          cGrad.addColorStop(0, '#b45309');
          cGrad.addColorStop(0.45, c % 2 === 0 ? '#ffffff' : '#e2e8f0');
          cGrad.addColorStop(0.78, '#fef3c7');
          cGrad.addColorStop(1, c % 2 === 0 ? '#fb923c' : '#fbbf24');
        }
        ctx.fillStyle = cGrad;
        ctx.strokeStyle = isBlue ? '#0369a1' : '#92400e';
        ctx.lineWidth = 0.44;
        ctx.beginPath();
        ctx.moveTo(cRootX, cRootY);
        ctx.quadraticCurveTo((cRootX + cTipX) * 0.56, cTipY - 1.2, cTipX, cTipY);
        ctx.quadraticCurveTo((cRootX + cTipX) * 0.5, cTipY + 1.45, cRootX, cRootY + 1.0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Layer 4: Armored Scapular Wing Crest + Filigree Trim + Jewel Stud
      const crestTipX = s * (4.8 + span * 0.58);
      const crestTipY = hipLocalY - 10.9 - flap * 0.46;
      const crestGrad = ctx.createLinearGradient(s * 1.2, hipLocalY - 5.2, crestTipX, crestTipY);
      if (isBlue) {
        crestGrad.addColorStop(0, '#1e3a8a');
        crestGrad.addColorStop(0.5, '#38bdf8');
        crestGrad.addColorStop(1, '#ffffff');
      } else {
        crestGrad.addColorStop(0, '#92400e');
        crestGrad.addColorStop(0.45, '#f59e0b');
        crestGrad.addColorStop(0.85, '#fef3c7');
        crestGrad.addColorStop(1, '#ffffff');
      }
      ctx.fillStyle = crestGrad;
      ctx.strokeStyle = isBlue ? '#e0f2fe' : '#fef3c7';
      ctx.lineWidth = 0.6;
      ctx.beginPath();
      ctx.moveTo(s * 1.15, hipLocalY - 5.2);
      ctx.quadraticCurveTo(s * (3.7 + span * 0.42), hipLocalY - 12.6 - flap * 0.5, crestTipX, crestTipY);
      ctx.lineTo(s * (2.6 + span * 0.28), hipLocalY - 4.7);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Luminous sapphire-pearl gem stud on wing shoulder elbow
      ctx.fillStyle = isBlue ? '#67e8f9' : '#bae6fd';
      ctx.strokeStyle = isBlue ? '#ffffff' : '#d97706';
      ctx.lineWidth = 0.38;
      ctx.beginPath();
      ctx.arc(s * (2.6 + span * 0.24), hipLocalY - 7.8 - flap * 0.25, 0.92, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Layer 5: Floating iridescent feather motes drifting off wing tips (zero crosses)
      const moteCount = ult ? 4 : 2;
      for (let m = 0; m < moteCount; m++) {
        const mPhase = (worldTime * 1.9 + m * 0.72 + (s > 0 ? 0.3 : 0)) % 1;
        const mx = s * (5.2 + span * (0.72 + m * 0.14)) + Math.sin(worldTime * 3.4 + m) * 1.1;
        const my = hipLocalY - 12.2 + m * 3.2 - flap * 0.55 + mPhase * 4.8;
        ctx.save();
        ctx.globalAlpha = Math.sin(mPhase * Math.PI) * (ult ? 0.9 : 0.65);
        ctx.fillStyle = isBlue ? (m % 2 === 0 ? '#bae6fd' : '#e0f2fe') : (m % 2 === 0 ? '#fef3c7' : '#bae6fd');
        ctx.translate(mx, my);
        ctx.rotate(s * (0.4 + mPhase * 0.5));
        ctx.beginPath();
        ctx.ellipse(0, 0, 1.35, 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawSerratedDemonWing = (
      s: number,
      ult: boolean,
      span: number,
      palette: 'demon' | 'hybrid_purple' = 'demon',
      rageLevel = 0
    ) => {
      const isPurple = palette === 'hybrid_purple';
      const tipJitter = Math.sin(worldTime * flapSpeed - s * 0.6) * (isAirborne ? 1.05 : 0.45);
      const elbowX = s * (3.9 + span * 0.5);
      const elbowY = hipLocalY - 17.6 - flap * 0.72;
      const outerTipX = s * (5.0 + span * 1.24);
      const outerTipY = hipLocalY - 14.0 - flap * 0.8 + tipJitter;
      const rib2X = s * (4.1 + span * 1.04);
      const rib2Y = hipLocalY - 7.2 - flap * 0.36 + tipJitter * 0.6;
      const rib3X = s * (3.3 + span * 0.78);
      const rib3Y = hipLocalY - 2.2 - flap * 0.14;
      const lowTipX = s * (2.2 + span * 0.48);
      const lowTipY = hipLocalY + 0.7;

      // Glowing abyssal haze behind wing
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      ctx.globalAlpha = ult || rageLevel > 0.35 ? 0.42 : 0.24;
      const hazeG = ctx.createRadialGradient(
        s * (3.5 + span * 0.62),
        hipLocalY - 9.0,
        1,
        s * (3.5 + span * 0.62),
        hipLocalY - 9.0,
        span * 0.76
      );
      if (isPurple) {
        hazeG.addColorStop(0, 'rgba(232, 121, 249, 0.8)');
        hazeG.addColorStop(0.52, 'rgba(147, 51, 234, 0.46)');
        hazeG.addColorStop(1, 'rgba(59, 7, 100, 0)');
      } else {
        hazeG.addColorStop(0, 'rgba(251, 146, 60, 0.82)');
        hazeG.addColorStop(0.5, 'rgba(225, 29, 72, 0.48)');
        hazeG.addColorStop(1, 'rgba(76, 5, 25, 0)');
      }
      ctx.fillStyle = hazeG;
      ctx.beginPath();
      ctx.ellipse(s * (3.6 + span * 0.62), hipLocalY - 9.0, span * 0.72, 8.0, s * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Multi-stop scalloped bat/dragon wing membrane across 3 concave scalloped webbing bays
      const dGrad = ctx.createLinearGradient(s * 1.2, elbowY, outerTipX, lowTipY);
      if (isPurple) {
        dGrad.addColorStop(0, '#070214');
        dGrad.addColorStop(0.28, '#3b0764');
        dGrad.addColorStop(0.64, '#9333ea');
        dGrad.addColorStop(1, ult ? '#f5d0fe' : '#e879f9');
      } else {
        dGrad.addColorStop(0, '#090205');
        dGrad.addColorStop(0.28, '#58091b');
        dGrad.addColorStop(0.62, '#dc2626');
        dGrad.addColorStop(0.86, '#f97316');
        dGrad.addColorStop(1, ult || rageLevel > 0.35 ? '#fde047' : '#fb923c');
      }

      const bay1CtrlX = (outerTipX + rib2X) * 0.48 - s * 1.5;
      const bay1CtrlY = (outerTipY + rib2Y) * 0.52 + 0.9;
      const bay2CtrlX = (rib2X + rib3X) * 0.48 - s * 1.3;
      const bay2CtrlY = (rib2Y + rib3Y) * 0.52 + 0.95;
      const bay3CtrlX = (rib3X + lowTipX) * 0.48 - s * 1.05;
      const bay3CtrlY = (rib3Y + lowTipY) * 0.52 + 0.75;

      ctx.fillStyle = dGrad;
      ctx.strokeStyle = isPurple ? '#0c041e' : '#080104';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.moveTo(s * 1.2, hipLocalY - 4.8);
      ctx.quadraticCurveTo((s * 1.2 + elbowX) * 0.5, elbowY + 2.2, elbowX, elbowY);
      ctx.quadraticCurveTo((elbowX + outerTipX) * 0.5, outerTipY - 1.2, outerTipX, outerTipY);
      ctx.quadraticCurveTo(bay1CtrlX, bay1CtrlY, rib2X, rib2Y);
      ctx.quadraticCurveTo(bay2CtrlX, bay2CtrlY, rib3X, rib3Y);
      ctx.quadraticCurveTo(bay3CtrlX, bay3CtrlY, lowTipX, lowTipY);
      ctx.quadraticCurveTo(s * (1.3 + span * 0.2), hipLocalY - 2.3, s * 1.15, hipLocalY - 2.0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Pulsing Glowing Branching Magma / Void Energy Veins inside membrane bays (now properly stroked!)
      const veinPulse = 0.65 + 0.35 * Math.sin(worldTime * 8.0 + s);
      ctx.save();
      ctx.globalAlpha = veinPulse * (ult ? 0.96 : 0.82);
      ctx.strokeStyle = isPurple ? '#f0abfc' : '#fb923c';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo((elbowX + outerTipX) * 0.45, (elbowY + outerTipY) * 0.52);
      ctx.quadraticCurveTo(bay1CtrlX * 0.92, bay1CtrlY - 1.4, (rib2X + bay1CtrlX) * 0.5, (rib2Y + bay1CtrlY) * 0.52);
      ctx.moveTo((elbowX + rib2X) * 0.5, (elbowY + rib2Y) * 0.52);
      ctx.quadraticCurveTo(bay2CtrlX * 0.9, bay2CtrlY - 1.0, (rib3X + bay2CtrlX) * 0.5, (rib3Y + bay2CtrlY) * 0.52);
      ctx.moveTo((elbowX + rib3X) * 0.52, (elbowY + rib3Y) * 0.54);
      ctx.quadraticCurveTo(bay3CtrlX * 0.9, bay3CtrlY - 0.8, (lowTipX + bay3CtrlX) * 0.5, (lowTipY + bay3CtrlY) * 0.54);
      ctx.stroke();
      ctx.restore();

      // Articulated Beveled Wing Arm & 4 Skeletal Finger Ribs
      ctx.strokeStyle = isPurple ? '#c084fc' : ult || rageLevel > 0.35 ? '#fb923c' : '#ef4444';
      ctx.lineWidth = ult ? 1.32 : 0.98;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s * 1.35, hipLocalY - 4.8);
      ctx.quadraticCurveTo((s * 1.35 + elbowX) * 0.5, elbowY + 2.2, elbowX, elbowY);
      ctx.quadraticCurveTo((elbowX + outerTipX) * 0.5, outerTipY - 1.2, outerTipX, outerTipY);
      ctx.moveTo(elbowX, elbowY + 0.7);
      ctx.lineTo(rib2X, rib2Y);
      ctx.moveTo(elbowX, elbowY + 0.9);
      ctx.lineTo(rib3X, rib3Y);
      ctx.moveTo(elbowX, elbowY + 1.1);
      ctx.lineTo(lowTipX, lowTipY);
      ctx.stroke();

      // Razor Wing Apex Talon Horn & Glowing Rib Tip Claws
      const clawRim = isPurple ? '#f0abfc' : '#fbbf24';
      ctx.fillStyle = '#090205';
      ctx.strokeStyle = clawRim;
      ctx.lineWidth = 0.62;
      ctx.beginPath();
      ctx.moveTo(elbowX, elbowY);
      ctx.lineTo(elbowX + s * 1.1, elbowY - 3.4);
      ctx.lineTo(elbowX + s * 1.68, elbowY + 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      for (const [cx, cy] of [
        [outerTipX, outerTipY],
        [rib2X, rib2Y],
        [rib3X, rib3Y],
      ]) {
        ctx.fillStyle = clawRim;
        ctx.beginPath();
        ctx.arc(cx, cy, 0.72, 0, Math.PI * 2);
        ctx.fill();
      }

      // Rising molten ember / void sparks shedding off Demon wing tips
      const emberCount = ult || rageLevel > 0.35 ? 4 : 2;
      for (let e = 0; e < emberCount; e++) {
        const ep = (worldTime * 2.2 + e * 0.63 + (s > 0 ? 0.4 : 0)) % 1;
        const ex = outerTipX * (0.65 + e * 0.1) + Math.sin(worldTime * 6 + e * 2) * 1.1;
        const ey = outerTipY + e * 3.1 - ep * 6.5;
        ctx.save();
        ctx.globalAlpha = Math.sin(ep * Math.PI) * 0.85;
        ctx.fillStyle = isPurple ? (e % 2 === 0 ? '#e879f9' : '#a855f7') : (e % 2 === 0 ? '#fb923c' : '#fbbf24');
        ctx.beginPath();
        ctx.arc(ex, ey, 0.65 * (1 - ep * 0.4), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    };

    const drawArticulatedChain = (
      x0: number,
      y0: number,
      cx1: number,
      cy1: number,
      cx2: number,
      cy2: number,
      x1: number,
      y1: number,
      links: number,
      rimCol: string,
      coreCol: string
    ) => {
      for (let i = 0; i <= links; i++) {
        const u = i / links;
        const m = 1 - u;
        const px = m * m * m * x0 + 3 * m * m * u * cx1 + 3 * m * u * u * cx2 + u * u * u * x1;
        const py = m * m * m * y0 + 3 * m * m * u * cy1 + 3 * m * u * u * cy2 + u * u * u * y1;
        ctx.fillStyle = i % 2 === 0 ? coreCol : '#090412';
        ctx.strokeStyle = rimCol;
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.ellipse(px, py, i % 2 === 0 ? 0.92 : 0.72, i % 2 === 0 ? 0.62 : 0.86, u * 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    };

    if (race === 'angel') {
      const ult = Boolean(params.angelsGraceActive);
      const span = (15.0 + flap * 0.46) * wingSpreadMult;
      ctx.save();
      // Multi-hue radiant pearl-ice-champagne-amber cathedral aura behind upper body
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      const cathG = ctx.createRadialGradient(0, hipLocalY - 9.5, 1.5, 0, hipLocalY - 9.5, ult ? 19.5 : 14.5);
      cathG.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
      cathG.addColorStop(0.38, 'rgba(224, 242, 254, 0.4)');
      cathG.addColorStop(0.68, 'rgba(245, 158, 11, 0.22)');
      cathG.addColorStop(1, 'rgba(180, 83, 9, 0)');
      ctx.fillStyle = cathG;
      ctx.beginPath();
      ctx.arc(0, hipLocalY - 9.5, ult ? 19.5 : 14.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      for (const s of [-1, 1]) {
        drawFeatheredAngelWing(s, ult, span, 'angel');
      }
      if (ult) {
        // Extra Upper Seraph Pinion Pair during Angel's Grace Ult
        ctx.save();
        ctx.translate(0, -4.1);
        ctx.scale(0.84, 0.84);
        for (const s of [-1, 1]) {
          drawFeatheredAngelWing(s, true, span * 0.98, 'angel');
        }
        ctx.restore();
      }
      // Subtle floating pearl-amber waist sash ribbons
      const ribbonSway = Math.sin(worldTime * 6.5) * 1.15 - vx * 0.015;
      for (const rs of [-1, 1]) {
        ctx.strokeStyle = rs === 1 ? '#fef3c7' : '#bae6fd';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.moveTo(rs * 1.8, hipLocalY - 0.5);
        ctx.quadraticCurveTo(rs * 3.0 + ribbonSway * 0.5, hipLocalY + 2.2, rs * 2.5 + ribbonSway, hipLocalY + 4.8);
        ctx.stroke();
      }
      ctx.restore();
    } else if (race === 'demon') {
      const ult = Boolean(params.demonicFormActive);
      const rage = Math.max(0, Math.min(1, params.rageRatio ?? 0));
      const span = (14.6 + flap * 0.42 + rage * 3.2) * wingSpreadMult;
      ctx.save();

      // Sinister Glowing Blood Moon with layered scarlet-amber rim behind Demon silhouette
      const moonR = ult ? 16.0 : 11.8 + rage * 2.8;
      const moonG = ctx.createRadialGradient(-facing * 1.2, hipLocalY - 9.6, 1.5, -facing * 1.2, hipLocalY - 9.6, moonR);
      moonG.addColorStop(0, 'rgba(251, 146, 60, 0.76)');
      moonG.addColorStop(0.36, 'rgba(225, 29, 72, 0.62)');
      moonG.addColorStop(0.72, 'rgba(136, 19, 55, 0.42)');
      moonG.addColorStop(1, 'rgba(10, 2, 5, 0)');
      ctx.fillStyle = moonG;
      ctx.beginPath();
      ctx.arc(-facing * 1.2, hipLocalY - 9.6, moonR, 0, Math.PI * 2);
      ctx.fill();

      for (const s of [-1, 1]) {
        drawSerratedDemonWing(s, ult || rage > 0.35, span, 'demon', rage);
      }
      // Articulated Hanging Crimson-Amber Waist Chains
      for (const cs of [-1, 1]) {
        const swayC = Math.sin(worldTime * 5.4 + cs) * 0.95;
        drawArticulatedChain(
          cs * 2.2,
          hipLocalY - 0.6,
          cs * 3.8 + swayC * 0.4,
          hipLocalY + 1.8,
          cs * 4.1 + swayC,
          hipLocalY + 3.4,
          cs * 3.4 + swayC * 1.2,
          hipLocalY + 4.8,
          5,
          ult ? '#fb923c' : '#e11d48',
          '#1f0409'
        );
      }
      // Whipping Spiked Demon Tail with glowing ember barb
      const tailSway = Math.sin(worldTime * (ult ? 9.5 : 4.8)) * (ult ? 2.8 : 1.5);
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = ult ? 1.8 : 1.3;
      ctx.beginPath();
      ctx.moveTo(-facing * 1.2, hipLocalY - 0.5);
      ctx.quadraticCurveTo(-facing * 7.0, hipLocalY + 1.7 + tailSway, -facing * (ult ? 11.8 : 8.6), hipLocalY - 4.0 + tailSway);
      ctx.stroke();
      ctx.fillStyle = ult ? '#fb923c' : '#e11d48';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 0.45;
      ctx.beginPath();
      const txEnd = -facing * (ult ? 11.8 : 8.6);
      const tyEnd = hipLocalY - 4.0 + tailSway;
      ctx.moveTo(txEnd, tyEnd);
      ctx.lineTo(txEnd - facing * 2.6, tyEnd - 1.8);
      ctx.lineTo(txEnd - facing * 0.6, tyEnd + 1.9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    } else if (race === 'hybrid') {
      // Split Sapphire/Cyan Celestial Wing & Indigo/Amethyst/Magenta Void Wing + Dual Polarity Halo
      const ult = Boolean(params.hybridOverdriveActive);
      const span = (14.8 + flap * 0.44) * wingSpreadMult;
      const angelSide = -facing;
      const demonSide = facing;
      ctx.save();
      if (ult) {
        ctx.save();
        ctx.translate(0, hipLocalY - 6.4);
        ctx.rotate(worldTime * 3.6);
        ctx.lineWidth = 1.75;
        ctx.strokeStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(0, 0, 12.8, 0, Math.PI);
        ctx.stroke();
        ctx.strokeStyle = '#e879f9';
        ctx.beginPath();
        ctx.arc(0, 0, 12.8, Math.PI, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(224, 242, 254, 0.5)';
        ctx.lineWidth = 0.85;
        ctx.beginPath();
        ctx.arc(0, 0, 9.6, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      drawFeatheredAngelWing(angelSide, ult, span, 'hybrid_blue');
      drawSerratedDemonWing(demonSide, ult, span, 'hybrid_purple', ult ? 1 : 0);

      // Articulated Dangling Cyan-Violet Chain on the Void half + Luminous Frost Ribbon on Light half
      const chainSway = Math.sin(worldTime * 5.2) * 0.9;
      drawArticulatedChain(
        demonSide * 2.3,
        hipLocalY - 0.6,
        demonSide * 4.2,
        hipLocalY + 1.4,
        demonSide * 4.4 + chainSway * 0.5,
        hipLocalY + 3.2,
        demonSide * 3.7 + chainSway,
        hipLocalY + 4.9,
        5,
        '#67e8f9',
        '#1e1038'
      );
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(angelSide * 1.9, hipLocalY - 0.5);
      ctx.quadraticCurveTo(angelSide * 3.5 - chainSway * 0.4, hipLocalY + 2.1, angelSide * 2.8 - chainSway, hipLocalY + 4.8);
      ctx.stroke();

      // Orbiting Ice-Cyan, Cobalt & Neon-Orchid Polarity Star-Orbs
      for (let oi = 0; oi < 2; oi++) {
        const oa = worldTime * 4.2 + oi * Math.PI;
        const ox = Math.cos(oa) * (ult ? 12.8 : 9.4);
        const oy = hipLocalY - 5.8 + Math.sin(oa) * 3.4;
        ctx.fillStyle = oi === 0 ? '#67e8f9' : '#e879f9';
        ctx.beginPath();
        ctx.arc(ox, oy, ult ? 1.5 : 1.15, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ox, oy, 0.52, 0, Math.PI * 2);
        ctx.fill();
      }

      // Dual-polarity sparkling energy bridge across shoulders
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      const bridgeGrad = ctx.createLinearGradient(angelSide * 6, hipLocalY - 8, demonSide * 6, hipLocalY - 8);
      bridgeGrad.addColorStop(0, 'rgba(56, 189, 248, 0.58)');
      bridgeGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.65)');
      bridgeGrad.addColorStop(1, 'rgba(232, 121, 249, 0.58)');
      ctx.strokeStyle = bridgeGrad;
      ctx.lineWidth = ult ? 1.25 : 0.82;
      ctx.beginPath();
      ctx.moveTo(angelSide * 5.2, hipLocalY - 8.4 - flap * 0.2);
      ctx.quadraticCurveTo(0, hipLocalY - 11.4 + Math.sin(worldTime * 7) * 0.9, demonSide * 5.2, hipLocalY - 8.4 - flap * 0.2);
      ctx.stroke();
      ctx.restore();
      ctx.restore();
    } else if (race === 'shadow') {
      // Eclipse Void Portal Halo + Purple Flame Wisps + Articulated Obsidian-Violet Chains + Orbiting Shadow Kunai
      const ult = Boolean(params.shadowDomainActive);
      const eclipseR = ult ? 16.0 : 11.6;
      ctx.save();

      // Dark Eclipsed Moon behind shoulders with neon-violet corona & rotating sigil arc
      const eGrad = ctx.createRadialGradient(0, hipLocalY - 7.4, 2.2, 0, hipLocalY - 7.4, eclipseR);
      eGrad.addColorStop(0, 'rgba(3, 1, 9, 0.98)');
      eGrad.addColorStop(0.54, 'rgba(76, 29, 149, 0.76)');
      eGrad.addColorStop(0.84, 'rgba(168, 85, 247, 0.94)');
      eGrad.addColorStop(1, 'rgba(139, 92, 246, 0)');
      ctx.fillStyle = eGrad;
      ctx.beginPath();
      ctx.arc(0, hipLocalY - 7.4, eclipseR, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(240, 171, 252, 0.62)';
      ctx.lineWidth = 0.75;
      ctx.setLineDash([2.8, 2.4]);
      ctx.beginPath();
      ctx.arc(0, hipLocalY - 7.4, eclipseR * 0.84, worldTime * 1.4, worldTime * 1.4 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Spectral Dark-Purple & Magenta Shoulder Flames + Flowing Shadow Veil Wisps
      for (const s of [-1, 1]) {
        const veilWave = Math.sin(worldTime * 7.2 + s * 1.4) * 1.8 - vx * 0.018;
        ctx.strokeStyle = ult ? 'rgba(232, 121, 249, 0.52)' : 'rgba(139, 92, 246, 0.42)';
        ctx.lineWidth = ult ? 1.45 : 1.05;
        ctx.beginPath();
        ctx.moveTo(s * 2.4, hipLocalY - 6.0);
        ctx.quadraticCurveTo(s * 6.5 + veilWave * 0.5, hipLocalY - 9.5, s * 9.8 + veilWave, hipLocalY - 3.5);
        ctx.stroke();

        for (let fl = 0; fl < 3; fl++) {
          const flick = Math.sin(worldTime * 11.5 + s * 2 + fl * 1.9) * 1.25;
          const fx = s * (3.1 + fl * 1.15);
          const fy = hipLocalY - 6.4 - fl * 0.7;
          ctx.fillStyle = fl === 2 ? '#e879f9' : fl === 1 ? '#a855f7' : '#581c87';
          ctx.globalAlpha = 0.88;
          ctx.beginPath();
          ctx.moveTo(fx - 1.25, fy);
          ctx.quadraticCurveTo(fx + s * 0.85 + flick * 0.45, fy - 4.9 - fl * 0.95, fx + s * 1.5, fy - 6.5 - flick);
          ctx.quadraticCurveTo(fx + 1.45, fy - 2.3, fx + 1.0, fy);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;

      // Twin Articulated Link-by-Link Obsidian-Violet Void Chains + Razor Kunai/Scythe Tips
      const whipExt = attacking ? 3.8 : animState === 'dash' ? 2.8 : 0;
      for (const s of [-1, 1]) {
        const wave1 = Math.sin(worldTime * 5.8 + s) * 2.6;
        const wave2 = Math.cos(worldTime * 5.0 + s * 2) * 2.2;
        const endX = s * ((ult ? 18.6 : 14.8) + whipExt);
        const endY = hipLocalY - 4.8 + wave1;

        ctx.strokeStyle = ult ? 'rgba(232, 121, 249, 0.78)' : 'rgba(147, 51, 234, 0.68)';
        ctx.lineWidth = ult ? 2.3 : 1.8;
        ctx.beginPath();
        ctx.moveTo(s * 2.4, hipLocalY - 3.6);
        ctx.bezierCurveTo(s * 7.2, hipLocalY - 7.0 + wave1, s * 11.6, hipLocalY - 0.6 + wave2, endX, endY);
        ctx.stroke();

        drawArticulatedChain(
          s * 2.4,
          hipLocalY - 3.6,
          s * 7.2,
          hipLocalY - 7.0 + wave1,
          s * 11.6,
          hipLocalY - 0.6 + wave2,
          endX,
          endY,
          8,
          ult ? '#e879f9' : '#c084fc',
          '#120826'
        );

        ctx.fillStyle = '#070312';
        ctx.strokeStyle = ult ? '#e879f9' : '#a855f7';
        ctx.lineWidth = 0.88;
        ctx.beginPath();
        ctx.moveTo(endX, endY);
        ctx.quadraticCurveTo(endX + s * 4.0, endY - 3.4, endX + s * 4.9, endY + 1.3);
        ctx.quadraticCurveTo(endX + s * 2.1, endY - 0.2, endX, endY + 1.25);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // 2 Orbiting Phantom Kunai Daggers gliding around Shadow
      for (let ki = 0; ki < 2; ki++) {
        const ka = worldTime * 3.4 + ki * Math.PI;
        const kx = Math.cos(ka) * (ult ? 14.5 : 11.2);
        const ky = hipLocalY - 8.2 + Math.sin(ka * 2) * 2.2;
        ctx.save();
        ctx.translate(kx, ky);
        ctx.rotate(ka + Math.PI * 0.5);
        ctx.fillStyle = '#090314';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 0.55;
        ctx.beginPath();
        ctx.moveTo(0, -2.5);
        ctx.lineTo(0.85, 0.8);
        ctx.lineTo(0, 2.1);
        ctx.lineTo(-0.85, 0.8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // ---- 0B. Twin 2.5D Astral / Abyssal Wings behind torso during K-Skill cast_burst ----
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
  drawLimb25D(ctx, bShX, bShY, bElX, bElY, 1.15, facing, greaveDepth, '#0d1120');
  drawLimb25D(ctx, bElX, bElY, bHdX, bHdY, 1.15, facing, bootFront, bootDepth);

  // ---- 2. BACK LEG & 2.5D BOOT ----
  const bHipX = -facing * 1.45;
  const bHipY = hipLocalY + 0.6;
  const bKneeX = bHipX + Math.sin(backLegSwing) * facing * 2.6;
  const bKneeY = bHipY + Math.cos(backLegSwing) * 2.9;
  const bAnkleX = bKneeX + Math.sin(backLegSwing - 0.22) * facing * 2.5;
  const bAnkleY = Math.min(0.1, bKneeY + Math.cos(backLegSwing - 0.22) * 3.1);
  drawLimb25D(ctx, bHipX, bHipY, bKneeX, bKneeY, 1.35, facing, greaveDepth, '#0d111e');
  drawLimb25D(ctx, bKneeX, bKneeY, bAnkleX, bAnkleY, 1.25, facing, bootFront, bootDepth);
  // 2.5D extruded boot sole/toe
  drawExtrudedPlate25D(
    ctx,
    bAnkleX - (facing === 1 ? 1.0 : 2.3),
    bAnkleY - 1.4,
    3.3,
    1.9,
    extX * 0.65,
    extY * 0.65,
    bootFront,
    bootSpec,
    bootDepth
  );

  // ---- 3. 2.5D VOLUMETRIC ARMORED TORSO & CHESTPLATE ----
  const torsoW = 6.2;
  const torsoH = 6.3;
  const torsoX = -torsoW / 2;
  const torsoY = hipLocalY - torsoH + 0.6;

  const torsoGrad = ctx.createLinearGradient(torsoX, torsoY, torsoX + torsoW, torsoY + torsoH);
  if (race === 'hybrid' && !hurtFlash && !parryGold) {
    // Split Electric-Blue left & Neon-Violet right cuirass
    torsoGrad.addColorStop(0, '#7dd3fc');
    torsoGrad.addColorStop(0.45, '#0284c7');
    torsoGrad.addColorStop(0.55, '#6d28d9');
    torsoGrad.addColorStop(1, '#1e1038');
  } else {
    torsoGrad.addColorStop(0, hurtFlash ? '#fecdd3' : tunicTopGrad);
    torsoGrad.addColorStop(0.45, tunicFront);
    torsoGrad.addColorStop(1, tunicDepth);
  }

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

  // Articulated Sternum Cuirass Rib-Plates & Top Metallic Rim Catchlight
  ctx.strokeStyle = tunicRim;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.moveTo(torsoX + 0.7, torsoY + 1.2);
  ctx.lineTo(facing * 0.6, torsoY + 2.3);
  ctx.lineTo(torsoX + torsoW - 0.7, torsoY + 1.2);
  ctx.moveTo(torsoX + 0.9, torsoY + 3.8);
  ctx.lineTo(facing * 0.6, torsoY + 4.7);
  ctx.lineTo(torsoX + torsoW - 0.9, torsoY + 3.8);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Bronze/Gold or Race Armored Belt + Buckle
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
  ctx.fillStyle = race === 'demon' ? '#ef4444' : race === 'shadow' ? '#a855f7' : race === 'hybrid' ? '#38bdf8' : '#fbbf24';
  ctx.fillRect(facing * 0.8 - 0.7, hipLocalY - 1.0, 1.4, 1.2);

  // Diagonal chest sash & Glowing Faceted Aether/Race Core Crystal
  ctx.strokeStyle = race === 'angel' ? '#f59e0b' : race === 'demon' ? '#e11d48' : race === 'hybrid' ? '#38bdf8' : race === 'shadow' ? '#8b5cf6' : '#c97932';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(torsoX + (facing === 1 ? 0.6 : torsoW - 0.6), torsoY + 0.6);
  ctx.lineTo(torsoX + (facing === 1 ? torsoW - 0.6 : 0.6), hipLocalY - 1.2);
  ctx.stroke();

  const coreColor =
    race === 'angel'
      ? '#fde047'
      : race === 'demon'
      ? '#ef4444'
      : race === 'hybrid'
      ? '#38bdf8'
      : race === 'shadow'
      ? '#a855f7'
      : params.isDemonWeapon
      ? '#f43f5e'
      : swordColor;
  const coreX = facing * 0.75;
  const coreY = torsoY + 2.6;
  ctx.save();
  ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
  const coreGlowR = Math.max(0.6, Number.isFinite(3.8 * crystalPulse) ? 3.8 * crystalPulse : 3.8);
  const coreGlow = ctx.createRadialGradient(coreX, coreY, 0.2, coreX, coreY, coreGlowR);
  coreGlow.addColorStop(0, noWhiteHero ? '#fb923c' : '#ffffff');
  coreGlow.addColorStop(0.45, coreColor);
  coreGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = coreGlow;
  ctx.beginPath();
  ctx.arc(coreX, coreY, coreGlowR, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Faceted Chest Core / Race Sigil Crest
  if (race === 'angel') {
    // Golden Winged Sun-Diamond Crest on Ivory Cuirass (no cross)
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#fffbeb';
    ctx.lineWidth = 0.45;
    ctx.beginPath();
    ctx.moveTo(coreX - 2.1, coreY - 0.9);
    ctx.lineTo(coreX - 0.7, coreY + 0.1);
    ctx.lineTo(coreX, coreY - 1.7);
    ctx.lineTo(coreX + 0.7, coreY + 0.1);
    ctx.lineTo(coreX + 2.1, coreY - 0.9);
    ctx.lineTo(coreX, coreY + 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(coreX, coreY - 0.9);
    ctx.lineTo(coreX + 0.7, coreY);
    ctx.lineTo(coreX, coreY + 0.9);
    ctx.lineTo(coreX - 0.7, coreY);
    ctx.closePath();
    ctx.fill();
  } else if (race === 'demon') {
    // Glowing Crimson-Orange Molten Rib Cracks + Jagged Hellfire Core Crystal
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.88;
    ctx.beginPath();
    ctx.moveTo(coreX - 2.1, coreY - 1.3);
    ctx.lineTo(coreX, coreY);
    ctx.lineTo(coreX + 2.1, coreY - 1.3);
    ctx.moveTo(coreX - 1.7, coreY + 1.1);
    ctx.lineTo(coreX, coreY);
    ctx.lineTo(coreX + 1.7, coreY + 1.1);
    ctx.moveTo(coreX, coreY);
    ctx.lineTo(coreX, coreY + 2.2);
    ctx.stroke();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.moveTo(coreX, coreY - 1.25);
    ctx.lineTo(coreX + 1.05, coreY);
    ctx.lineTo(coreX, coreY + 1.25);
    ctx.lineTo(coreX - 1.05, coreY);
    ctx.closePath();
    ctx.fill();
  } else if (race === 'hybrid') {
    // Split Electric-Blue & Neon-Violet Yin-Yang Fusion Medallion
    ctx.fillStyle = '#4c1d95';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.arc(coreX, coreY, 1.7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(coreX, coreY, 1.5, Math.PI * 0.5, Math.PI * 1.5);
    ctx.fill();
    ctx.fillStyle = '#1e1038';
    ctx.beginPath();
    ctx.arc(coreX, coreY - 0.72, 0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.arc(coreX, coreY + 0.72, 0.36, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // Faceted diamond crystal in chest armor
    ctx.fillStyle = coreColor;
    ctx.beginPath();
    ctx.moveTo(coreX, coreY - 1.45);
    ctx.lineTo(coreX + 1.2, coreY);
    ctx.lineTo(coreX, coreY + 1.45);
    ctx.lineTo(coreX - 1.2, coreY);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = noWhiteHero ? '#fbbf24' : race === 'shadow' ? '#e879f9' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(coreX, coreY - 1.0);
    ctx.lineTo(coreX + 0.55, coreY - 0.15);
    ctx.lineTo(coreX, coreY + 0.35);
    ctx.lineTo(coreX - 0.55, coreY - 0.15);
    ctx.closePath();
    ctx.fill();
  }

  // ---- 4. FRONT LEG, STEEL GREAVE & 2.5D BOOT ----
  const fHipX = facing * 1.25;
  const fHipY = hipLocalY + 0.6;
  const fKneeX = fHipX + Math.sin(frontLegSwing) * facing * 2.8;
  const fKneeY = fHipY + Math.cos(frontLegSwing) * 2.95;
  const fAnkleX = fKneeX + Math.sin(frontLegSwing - 0.16) * facing * 2.55;
  const fAnkleY = Math.min(0.2, fKneeY + Math.cos(frontLegSwing - 0.16) * 3.1);

  drawLimb25D(ctx, fHipX, fHipY, fKneeX, fKneeY, 1.42, facing, greaveFront, greaveDepth, '#090d1a', tunicRim);
  drawLimb25D(ctx, fKneeX, fKneeY, fAnkleX, fAnkleY, 1.32, facing, bootFront, bootDepth, '#090d1a', bootSpec);
  // Steel knee guard bevel
  ctx.fillStyle = race === 'angel' ? '#fde047' : race === 'demon' ? '#e11d48' : race === 'shadow' ? '#7c3aed' : '#94a3b8';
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

  // ---- 5. 2.5D COLLAR SCARF & SCULPTED HEAD / RACE HEADGEAR ----
  const headX = facing * 0.35;
  const headY = torsoY - 3.35;
  const headW = 5.4;
  const headH = 5.1;

  // 2.5D Armored Neck Collar
  drawExtrudedPlate25D(
    ctx,
    torsoX + 0.35,
    torsoY - 1.15,
    torsoW - 0.7,
    1.65,
    extX * 0.75,
    extY * 0.75,
    collarMain,
    collarTop,
    collarDepth
  );

  // 2.5D Sculpted Head / Faceless Shadow Hood / Horned Warlord Helm
  const faceFill = hurtFlash
    ? '#fecdd3'
    : race === 'shadow'
    ? '#030108'
    : race === 'demon'
    ? '#450a0a'
    : '#fdb88a';
  const headTopFill =
    race === 'angel'
      ? '#fef08a'
      : race === 'demon'
      ? '#27050c'
      : race === 'shadow'
      ? '#1e1038'
      : '#293a6b';
  const headSideFill =
    race === 'angel'
      ? '#94a3b8'
      : race === 'demon'
      ? '#120206'
      : race === 'shadow'
      ? '#05020d'
      : '#141b38';

  drawExtrudedPlate25D(
    ctx,
    headX - headW / 2,
    headY - headH / 2,
    headW,
    headH,
    extX * 1.05,
    extY * 1.05,
    faceFill,
    headTopFill,
    headSideFill
  );

  // Face shading & Glowing Race Eyes (Shadow is faceless void dark!)
  ctx.fillStyle = hurtFlash
    ? '#fb7185'
    : race === 'shadow'
    ? '#020105'
    : race === 'demon'
    ? '#1f0409'
    : '#e08d68';
  ctx.fillRect(headX - headW / 2, headY + 0.7, headW, 1.7);

  const eyeX = headX + facing * 1.15;
  const eyeY = headY + 0.1;
  ctx.fillStyle = race === 'shadow' ? '#020105' : '#0c1024';
  ctx.fillRect(eyeX - 1.25, eyeY - 0.55, 2.5, 1.0);
  const eyeColor =
    race === 'angel'
      ? '#fffbeb'
      : race === 'demon'
      ? '#ef4444'
      : race === 'hybrid'
      ? '#38bdf8'
      : race === 'shadow'
      ? '#a855f7'
      : params.isDemonWeapon
      ? '#f43f5e'
      : params.isHellPhase
      ? '#fb923c'
      : '#67e8f9';
  ctx.fillStyle = eyeColor;
  ctx.fillRect(eyeX - 0.85, eyeY - 0.34, 1.7, 0.68);
  ctx.fillStyle = race === 'shadow' ? '#e879f9' : race === 'demon' ? '#fb923c' : race === 'hybrid' ? '#f0abfc' : noWhiteHero ? '#fbbf24' : '#ffffff';
  ctx.fillRect(eyeX + facing * 0.15 - 0.25, eyeY - 0.25, 0.5, 0.5);

  if (race === 'angel') {
    // Pearl-Silver & Warm Champagne-Bronze Seraph Hood + Layered Ivory-Amber Halo
    const hoodGrad = ctx.createLinearGradient(headX - 3, headY - 5, headX + 3, headY + 1);
    hoodGrad.addColorStop(0, '#e2e8f0');
    hoodGrad.addColorStop(0.45, '#ffffff');
    hoodGrad.addColorStop(0.82, '#fef3c7');
    hoodGrad.addColorStop(1, '#d97706');
    ctx.fillStyle = hoodGrad;
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(headX - facing * 3.4, headY + 1.8);
    ctx.lineTo(headX - facing * 3.9, headY - 2.7);
    ctx.quadraticCurveTo(headX, headY - 5.6, headX + facing * 3.3, headY - 2.0);
    ctx.lineTo(headX + facing * 1.4, headY - 1.0);
    ctx.lineTo(headX - facing * 1.6, headY - 1.0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Forehead Radiant Pearl-Cyan-Amber Diamond
    ctx.fillStyle = '#e0f2fe';
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 0.4;
    ctx.beginPath();
    ctx.moveTo(headX + facing * 1.5, headY - 2.6);
    ctx.lineTo(headX + facing * 2.1, headY - 1.9);
    ctx.lineTo(headX + facing * 1.5, headY - 1.2);
    ctx.lineTo(headX + facing * 0.9, headY - 1.9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Floating Multi-Hue Halo (Pearl White inner + Warm Bronze/Amber outer + Cyan-Gold Orbiting Nodes)
    const haloY = headY - 5.7 + Math.sin(worldTime * 4.5) * 0.45;
    ctx.save();
    ctx.strokeStyle = params.angelsGraceActive ? '#ffffff' : '#fef3c7';
    ctx.lineWidth = params.angelsGraceActive ? 1.7 : 1.25;
    ctx.beginPath();
    ctx.ellipse(headX, haloY, 4.8, 1.35, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(headX, haloY, params.angelsGraceActive ? 6.4 : 5.4, 1.6, 0, 0, Math.PI * 2);
    ctx.stroke();
    for (let hn = 0; hn < 4; hn++) {
      const ha = worldTime * 2.4 + (hn * Math.PI) / 2;
      ctx.fillStyle = hn % 2 === 0 ? '#e0f2fe' : '#fb923c';
      ctx.fillRect(headX + Math.cos(ha) * 4.8 - 0.45, haloY + Math.sin(ha) * 1.35 - 0.45, 0.9, 0.9);
    }
    ctx.restore();
  } else if (race === 'demon') {
    // Horned Obsidian-Crimson Warlord Helm + Segmented Sweeping Horns with Molten Tips
    ctx.fillStyle = '#140307';
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.moveTo(headX - facing * 3.1, headY + 0.5);
    ctx.lineTo(headX - facing * 3.5, headY - 3.0);
    ctx.lineTo(headX, headY - 4.8);
    ctx.lineTo(headX + facing * 3.1, headY - 2.2);
    ctx.lineTo(headX + facing * 1.6, headY - 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    const hornScale = params.demonicFormActive ? 1.46 : 1.18;
    for (const hs of [-1, 1]) {
      const hGrad = ctx.createLinearGradient(headX + hs * 1.2, headY - 2.2, headX + hs * (3.2 * hornScale), headY - 7.8 * hornScale);
      hGrad.addColorStop(0, '#450a0a');
      hGrad.addColorStop(0.55, '#dc2626');
      hGrad.addColorStop(1, '#fb923c');
      ctx.fillStyle = hGrad;
      ctx.strokeStyle = '#090205';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      ctx.moveTo(headX + hs * 1.4, headY - 2.2);
      ctx.quadraticCurveTo(
        headX + hs * (4.3 * hornScale),
        headY - 4.9 * hornScale,
        headX + hs * (2.9 * hornScale),
        headY - 7.9 * hornScale
      );
      ctx.quadraticCurveTo(
        headX + hs * (2.3 * hornScale),
        headY - 4.1 * hornScale,
        headX + hs * 0.6,
        headY - 2.4
      );
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (race === 'hybrid') {
    // Split Headpiece: Electric-Blue Crest + Half-Halo vs Neon-Violet Crown + Curved Horn
    const lightSide = -facing;
    const darkSide = facing;
    ctx.fillStyle = '#7dd3fc';
    ctx.beginPath();
    ctx.moveTo(headX + lightSide * 2.9, headY - 0.5);
    ctx.lineTo(headX + lightSide * 4.1, headY - 3.6);
    ctx.lineTo(headX, headY - 4.7);
    ctx.lineTo(headX, headY - 1.1);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#3b0764';
    ctx.strokeStyle = '#a855f7';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(headX, headY - 1.1);
    ctx.lineTo(headX, headY - 4.7);
    ctx.lineTo(headX + darkSide * 3.6, headY - 3.3);
    ctx.lineTo(headX + darkSide * 2.7, headY - 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Glowing split forehead seam
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 0.58;
    ctx.beginPath();
    ctx.moveTo(headX, headY - 4.6);
    ctx.lineTo(headX, headY - 1.1);
    ctx.stroke();

    // Curved Neon-Violet Demon Horn on Dark Half
    ctx.fillStyle = '#9333ea';
    ctx.strokeStyle = '#090314';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(headX + darkSide * 1.4, headY - 2.2);
    ctx.quadraticCurveTo(headX + darkSide * 4.2, headY - 5.1, headX + darkSide * 2.8, headY - 7.6);
    ctx.quadraticCurveTo(headX + darkSide * 2.1, headY - 4.2, headX + darkSide * 0.6, headY - 2.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Half Electric-Blue Halo Arc on Light Half
    const haloY = headY - 5.3 + Math.sin(worldTime * 4.5) * 0.4;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(
      headX + lightSide * 0.4,
      haloY,
      4.0,
      1.25,
      0,
      lightSide === -1 ? Math.PI * 0.65 : -Math.PI * 0.35,
      lightSide === -1 ? Math.PI * 1.95 : Math.PI * 0.95
    );
    ctx.stroke();
  } else if (race === 'shadow') {
    // Pitch-Black Pointed Assassin Cowl with neon-purple trim & slanted violet slit eyes
    ctx.fillStyle = '#020105';
    ctx.fillRect(headX - headW / 2 - 0.25, headY - headH / 2, headW + 0.5, headH);
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(eyeX - 1.05, eyeY - 0.3, 2.1, 0.56);
    ctx.fillStyle = '#f3e8ff';
    ctx.fillRect(eyeX + facing * 0.25 - 0.28, eyeY - 0.22, 0.56, 0.42);

    // Rising dark-purple flame crown crest behind assassin hood peak
    ctx.fillStyle = 'rgba(168, 85, 247, 0.78)';
    ctx.beginPath();
    ctx.moveTo(headX - facing * 2.4, headY - 4.2);
    ctx.lineTo(headX - facing * 1.3 + Math.sin(worldTime * 11) * 0.6, headY - 8.6);
    ctx.lineTo(headX + facing * 0.4, headY - 4.5);
    ctx.closePath();
    ctx.fill();

    const hoodGrad = ctx.createLinearGradient(headX - 3, headY - 7, headX + 3, headY + 1);
    hoodGrad.addColorStop(0, '#7c3aed');
    hoodGrad.addColorStop(0.5, '#1e1038');
    hoodGrad.addColorStop(1, '#04010a');
    ctx.fillStyle = hoodGrad;
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(headX - facing * 3.9, headY + 2.2);
    ctx.lineTo(headX - facing * 5.2, headY - 1.9);
    ctx.lineTo(headX - facing * 1.2, headY - 7.1);
    ctx.lineTo(headX + facing * 3.4, headY - 2.3);
    ctx.lineTo(headX + facing * 2.1, headY - 0.5);
    ctx.lineTo(headX - facing * 1.3, headY - 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    // Original Volumetric Multi-Spiked Dark Navy-Indigo Kael Hair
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

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(headX - facing * 1.3, headY - 4.8);
    ctx.lineTo(headX + facing * 0.4, headY - 3.2);
    ctx.lineTo(headX + facing * 2.4, headY - 4.3);
    ctx.stroke();
  }

  // ---- 6. FRONT SHOULDER PAULDRON (Race-Sculpted Spikes / Winged Fin) ----
  drawExtrudedPlate25D(
    ctx,
    shoulderLocalX - 1.7,
    shoulderLocalY - 1.5,
    3.4,
    2.5,
    extX * 0.85,
    extY * 0.85,
    pauldronFront,
    pauldronTop,
    pauldronDepth
  );
  // Pauldron trim + Race shoulder horn/fin
  ctx.strokeStyle = pauldronTrim;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(shoulderLocalX - 1.4, shoulderLocalY + 0.7);
  ctx.lineTo(shoulderLocalX + 1.4, shoulderLocalY + 0.7);
  ctx.stroke();
  if (race === 'demon' || race === 'shadow') {
    ctx.fillStyle = race === 'demon' ? '#e11d48' : '#7c3aed';
    ctx.beginPath();
    ctx.moveTo(shoulderLocalX - 0.6, shoulderLocalY - 1.4);
    ctx.lineTo(shoulderLocalX - facing * 1.5, shoulderLocalY - 3.5);
    ctx.lineTo(shoulderLocalX + 0.9, shoulderLocalY - 1.4);
    ctx.closePath();
    ctx.fill();
  } else if (race === 'angel') {
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(shoulderLocalX - 0.5, shoulderLocalY - 1.4);
    ctx.lineTo(shoulderLocalX - facing * 1.8, shoulderLocalY - 2.9);
    ctx.lineTo(shoulderLocalX + 0.8, shoulderLocalY - 1.2);
    ctx.closePath();
    ctx.fill();
  }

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
    1.25 * raceBodyScale,
    facing,
    race === 'angel'
      ? '#e2e8f0'
      : race === 'demon'
      ? '#450a0a'
      : race === 'hybrid'
      ? '#581c87'
      : race === 'shadow'
      ? '#1e1038'
      : '#334155',
    '#111629',
    '#090d1a',
    tunicRim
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
  worldTime: number,
  race?: PlayerRaceId | null
): void {
  const hurtFlash = hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;
  const gauntFront = hurtFlash
    ? '#fda4af'
    : race === 'angel'
    ? '#f59e0b'
    : race === 'demon'
    ? '#881337'
    : race === 'hybrid'
    ? '#312e81'
    : race === 'shadow'
    ? '#1e1038'
    : '#9a521d';
  const gauntDepth =
    race === 'angel'
      ? '#78350f'
      : race === 'demon'
      ? '#26040a'
      : race === 'hybrid'
      ? '#17153b'
      : race === 'shadow'
      ? '#05020d'
      : '#4a2109';
  const gauntGem =
    race === 'demon' ? '#ef4444' : race === 'shadow' ? '#c084fc' : race === 'hybrid' ? '#38bdf8' : '#fde047';

  drawLimb25D(
    ctx,
    grip.elbowX,
    grip.elbowY,
    grip.handX,
    grip.handY,
    1.28,
    facing,
    gauntFront,
    gauntDepth,
    '#090d1a',
    gauntGem
  );

  // Volumetric armored gauntlet fist over sword grip
  ctx.save();
  ctx.fillStyle = hurtFlash ? '#fecdd3' : race === 'angel' ? '#f59e0b' : race === 'demon' ? '#dc2626' : race === 'hybrid' ? '#0284c7' : race === 'shadow' ? '#4c1d95' : '#c97932';
  ctx.strokeStyle = '#090d1a';
  ctx.lineWidth = 0.65;
  ctx.beginPath();
  ctx.arc(grip.handX, grip.handY, 1.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = gauntGem;
  ctx.beginPath();
  ctx.arc(grip.handX + facing * 0.35, grip.handY - 0.35, 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Volumetric 2.5D silhouette afterimage used during Dash & Shadow Step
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
  noWhite = false,
  race?: PlayerRaceId | null
): void {
  const footX = x + w / 2;
  const footY = y + h;
  const extX = -facing * 2.2;
  const extY = -1.4;

  const raceTint =
    race === 'angel'
      ? '#fef3c7'
      : race === 'demon'
      ? '#ef4444'
      : race === 'hybrid'
      ? '#38bdf8'
      : race === 'shadow'
      ? '#9333ea'
      : tint;

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha * 0.76);
  ctx.globalCompositeOperation = noWhite || race === 'shadow' || race === 'demon' ? 'source-over' : 'lighter';

  if (race === 'angel') {
    // Feathered pearl-silver & champagne-amber seraph wing afterimage silhouettes
    for (let f = 0; f < 3; f++) {
      ctx.fillStyle = f === 0 ? '#e0f2fe' : f === 1 ? '#fef3c7' : '#f59e0b';
      ctx.beginPath();
      ctx.moveTo(footX - facing * 1, footY - 11 + f * 1.4);
      ctx.lineTo(footX - facing * (16 - f * 2.2), footY - 21 + f * 3.2);
      ctx.lineTo(footX - facing * (9 - f * 1.2), footY - 10 + f * 2.1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (race === 'demon') {
    // Scalloped crimson-ember dragon wing + curved horned afterimage
    ctx.fillStyle = '#881337';
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(footX - facing * 1, footY - 11);
    ctx.lineTo(footX - facing * 16, footY - 20.5);
    ctx.lineTo(footX - facing * 12.5, footY - 13.5);
    ctx.lineTo(footX - facing * 9, footY - 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.moveTo(footX + facing * 0.5, footY - 17);
    ctx.lineTo(footX + facing * 3.9, footY - 23.4);
    ctx.lineTo(footX + facing * 1.4, footY - 16);
    ctx.closePath();
    ctx.fill();
  } else if (race === 'hybrid') {
    // Split ice-cyan & neon-orchid afterimage silhouette
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.moveTo(footX - facing * 1, footY - 11);
    ctx.lineTo(footX - facing * 16, footY - 21);
    ctx.lineTo(footX - facing * 9.5, footY - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.moveTo(footX - facing * 1, footY - 9);
    ctx.lineTo(footX - facing * 14, footY - 15);
    ctx.lineTo(footX - facing * 8, footY - 7);
    ctx.closePath();
    ctx.fill();
  } else if (race === 'shadow') {
    // Flowing hooded phantom cloak trail + razor purple speed streaks (matching Shadow Step E)
    ctx.fillStyle = '#070212';
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(footX, footY - 14);
    ctx.quadraticCurveTo(footX - facing * 9.5, footY - 12, footX - facing * 17, footY - 4);
    ctx.lineTo(footX - facing * 5, footY - 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Extruded ghost body
  ctx.fillStyle = race === 'shadow' ? '#090318' : raceTint;
  ctx.strokeStyle =
    race === 'shadow'
      ? '#e879f9'
      : race === 'demon'
      ? '#fb923c'
      : race === 'angel'
      ? '#bae6fd'
      : race === 'hybrid'
      ? '#e879f9'
      : raceTint;
  ctx.lineWidth = race === 'shadow' ? 0.9 : 0.5;
  ctx.beginPath();
  ctx.moveTo(footX - 3.4, footY - 13);
  ctx.lineTo(footX + 3.2, footY - 13);
  ctx.lineTo(footX + 3.2 + extX, footY - 13 + extY);
  ctx.lineTo(footX + 3.2 + extX, footY - 2 + extY);
  ctx.lineTo(footX - 2.6, footY - 1.5);
  ctx.closePath();
  ctx.fill();
  if (race === 'shadow') ctx.stroke();

  // Ghost head (hooded peak for Shadow/Angel, horned for Demon)
  ctx.beginPath();
  if (race === 'shadow') {
    ctx.moveTo(footX - facing * 3.4, footY - 13);
    ctx.lineTo(footX - facing * 1.2, footY - 20.6);
    ctx.lineTo(footX + facing * 3.1, footY - 13.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else {
    ctx.arc(footX + facing * 0.6, footY - 15.6, 2.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // Billowing multi-tone speed streaks
  ctx.strokeStyle =
    race === 'shadow'
      ? '#e879f9'
      : race === 'demon'
      ? '#fb923c'
      : race === 'hybrid'
      ? '#c084fc'
      : race === 'angel'
      ? '#bae6fd'
      : noWhite
      ? '#fb923c'
      : '#fde047';
  ctx.lineWidth = 1.65;
  ctx.beginPath();
  ctx.moveTo(footX - facing * 2, footY - 11.5);
  ctx.lineTo(footX - facing * 14.5, footY - 9.5);
  ctx.moveTo(footX - facing * 1, footY - 6.5);
  ctx.lineTo(footX - facing * 12.5, footY - 5);
  ctx.stroke();

  ctx.restore();
}
