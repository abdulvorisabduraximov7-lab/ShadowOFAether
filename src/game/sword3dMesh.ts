import { buildUniqueSwordMesh3D, mixRgb, type Vec3 } from './swordGeometry';
import type { SwordDef } from './swords';
import type { SwordAttackStyle } from './types';

/**
 * Software-projected, Z-sorted, specular-shaded 2.5D/3D Sword Renderer for In-World Combat.
 * Uses the full 64 unique sculptural geometries from swordGeometry.ts, proportioned heroically
 * (~25..33 world px total length) with strong 2.5D/3D depth bevels so swords are bold,
 * unmistakable, and never tiny or flat.
 */

interface ProjectedTri {
  ax: number;
  ay: number;
  bx: number;
  by: number;
  cx: number;
  cy: number;
  zAvg: number;
  rgb: [number, number, number];
  emissive: number;
  diffuse: number;
  spec: number;
}

export function renderSword3DInWorld(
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
  const mesh = buildUniqueSwordMesh3D(sword, 'grip');
  const isDemon = sword.rarity === 'demon';
  const isDivine = sword.rarity === 'divine';
  const isImmortal = sword.rarity === 'immortal';
  const isMythic = sword.rarity === 'mythic';
  const isLegendary = sword.rarity === 'legendary';
  const glowColor = sword.glowColor;
  const accColor = sword.accentColor;

  // Bold heroic proportions relative to 20px-tall Hero Kael (~25px Common -> ~38px Demon)
  const reachFactor =
    isDemon
      ? 24.8
      : isDivine
      ? 23.4
      : isImmortal
      ? 22.0
      : isMythic
      ? 20.6
      : isLegendary
      ? 19.6
      : sword.rarity === 'epic'
      ? 18.6
      : sword.rarity === 'rare'
      ? 17.8
      : sword.rarity === 'uncommon'
      ? 17.0
      : 16.2;
  const styleReachMult =
    attackStyle === 'combo_finisher'
      ? 1.28
      : attackStyle === 'heavy_cleave' || attackStyle === 'earthshaker_slam'
      ? 1.16
      : attackStyle === 'belly_impale' || attackStyle === 'corkscrew_pierce' || attackStyle === 'horizontal_iaijutsu'
      ? 1.14
      : attackStyle === 'polearm_sweep' || attackStyle === 'reaper_hook' || attackStyle === 'wave_cast'
      ? 1.12
      : attackStyle === 'spin_whirl' || attackStyle === 'air_spin' || attackStyle === 'acrobatic_flip'
      ? 1.08
      : attackStyle === 'upper_leap' || attackStyle === 'rising_backhand' || attackStyle === 'backstep_fang' || attackStyle === 'blink_ambush'
      ? 1.05
      : 1.0;
  const scale = (reachFactor + Math.min(2.2, sword.reachBonus * 0.08)) * styleReachMult;

  // Bounded 2.5D/3D oblique angle tailored to active sword attack style
  const phase = (sword.designVariant * 0.65) % (Math.PI * 2);
  let yaw = attacking
    ? facing * 0.44 + Math.sin(worldTime * 14 + phase) * 0.16
    : facing * 0.46 + Math.sin(worldTime * 2.1 + phase) * 0.14;
  let pitch = attacking ? 0.22 : 0.2 + Math.cos(worldTime * 1.7 + phase) * 0.05;

  if (attacking && attackStyle === 'wave_cast') {
    yaw = facing * (0.16 + Math.sin(swingProg * Math.PI) * 0.34);
    pitch = 0.12 + Math.cos(swingProg * Math.PI) * 0.08;
  } else if (attacking && attackStyle === 'combo_finisher') {
    yaw = facing * (0.28 + Math.sin(swingProg * Math.PI * 3) * 0.36);
    pitch = 0.32;
  } else if (attacking && attackStyle === 'belly_impale') {
    yaw = facing * 0.22 + Math.sin(swingProg * Math.PI * 2) * 0.1;
    pitch = 0.08;
  } else if (attacking && attackStyle === 'corkscrew_pierce') {
    // True 3D drill rotation around sword's longitudinal blade axis!
    yaw = swingProg * Math.PI * 6 * facing;
    pitch = 0.06;
  } else if (attacking && attackStyle === 'horizontal_iaijutsu') {
    yaw = facing * 0.12;
    pitch = 0.04;
  } else if (attacking && attackStyle === 'fencing_flurry') {
    yaw = facing * (0.28 + Math.sin(swingProg * Math.PI * 6) * 0.45);
    pitch = 0.12;
  } else if (attacking && (attackStyle === 'spin_whirl' || attackStyle === 'air_spin' || attackStyle === 'acrobatic_flip')) {
    yaw = facing * (0.3 + Math.sin(swingProg * Math.PI * 4) * 0.28);
    pitch = 0.36;
  } else if (attacking && (attackStyle === 'heavy_cleave' || attackStyle === 'earthshaker_slam' || attackStyle === 'sky_drop_verdict')) {
    yaw = facing * (0.56 - Math.sin(swingProg * Math.PI) * 0.18);
    pitch = 0.28;
  } else if (attacking && (attackStyle === 'upper_leap' || attackStyle === 'rising_backhand')) {
    yaw = facing * (0.48 - swingProg * 0.42);
    pitch = -0.18 + swingProg * 0.35;
  } else if (attacking && attackStyle === 'polearm_sweep') {
    yaw = facing * (0.62 - swingProg * 0.55);
    pitch = 0.14;
  } else if (attacking && attackStyle === 'backstep_fang') {
    yaw = facing * (swingProg < 0.4 ? -0.32 : 0.26);
    pitch = 0.12;
  } else if (attacking && (attackStyle === 'cross_x_rend' || attackStyle === 'reaper_hook' || attackStyle === 'blink_ambush')) {
    yaw = facing * (-0.35 + swingProg * 0.9);
    pitch = 0.24;
  }

  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosX = Math.cos(pitch);
  const sinX = Math.sin(pitch);
  const persp = 4.4;

  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);

  // Blade center along local -Y axis (~ -0.82 normalized units from grip)
  const midLocalY = -0.82 * scale;

  // 1. Rank-scaled 2.5D Aura Halo behind sword blade (Demon emits pitch-black abyssal shroud, zero bright flash!)
  if (sword.rarity !== 'common') {
    ctx.save();
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    const auraR = (isDemon ? 21.5 : isDivine ? 20.0 : isImmortal ? 18.5 : isMythic ? 15.5 : isLegendary ? 13.5 : 10.8) * (attacking ? 1.18 : 1);
    const aura = ctx.createRadialGradient(0, midLocalY, 1.5, 0, midLocalY, auraR);
    if (isDemon) {
      aura.addColorStop(0, 'rgba(6, 2, 12, 0.86)');
      aura.addColorStop(0.5, `${glowColor}88`);
      aura.addColorStop(0.84, `${accColor}34`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (isImmortal || isDivine) {
      aura.addColorStop(0, `${sword.secondaryColor}c8`);
      aura.addColorStop(0.45, `${glowColor}82`);
      aura.addColorStop(0.8, `${accColor}40`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      aura.addColorStop(0, `${glowColor}88`);
      aura.addColorStop(0.55, `${glowColor}2c`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, midLocalY, auraR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const project = (pt: Vec3): { sx: number; sy: number; x: number; y: number; z: number } => {
    // Exaggerate X & Z thickness slightly for unmistakable 2.5D chunky blade bevel in world scale
    const vx = pt.x * 1.18;
    const vy = pt.y;
    const vz = pt.z * 1.35;

    const x1 = vx * cosY - vz * sinY;
    const z1 = vx * sinY + vz * cosY;
    const y1 = vy;

    const y2 = y1 * cosX - z1 * sinX;
    const z2 = y1 * sinX + z1 * cosX;
    const x2 = x1;

    const ps = persp / (persp - z2);
    return {
      x: x2,
      y: y2,
      z: z2,
      sx: (x2 + z2 * 0.26 * facing) * scale * ps,
      sy: (y2 - z2 * 0.2) * scale * ps,
    };
  };

  const ringCount = isDivine ? 3 : isImmortal ? 2 : isMythic || isLegendary ? 1 : 0;
  const drawOrbitRings = (frontHalf: boolean) => {
    if (isDemon && frontHalf) {
      // Tight dark shadow-crimson heat shimmer hugging the held blade spine (ZERO floating dots, ZERO rings!)
      ctx.save();
      for (let w = 0; w < 3; w++) {
        const py = -0.32 - w * 0.34 - Math.sin(worldTime * 4.5 + w) * 0.05;
        const p = project({ x: Math.sin(worldTime * 5 + w) * 0.03, y: py, z: 0.04 });
        const wr = Math.max(0.8, 3.0 - w * 0.35);
        const wg = ctx.createRadialGradient(p.sx, p.sy, 0.3, p.sx, p.sy, wr);
        wg.addColorStop(0, w % 2 === 0 ? 'rgba(6, 2, 12, 0.8)' : `${glowColor}78`);
        wg.addColorStop(0.65, `${accColor}34`);
        wg.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = wg;
        ctx.beginPath();
        ctx.arc(p.sx, p.sy, wr, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }
    if (ringCount === 0) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let rIdx = 0; rIdx < ringCount; rIdx++) {
      const rRad = 0.44 + rIdx * 0.13;
      const tilt = (rIdx === 0 ? 0.46 : rIdx === 1 ? -0.52 : 0.85) + Math.sin(worldTime * 1.4 + rIdx) * 0.12;
      ctx.beginPath();
      let started = false;
      const steps = 20;
      for (let s = 0; s <= steps; s++) {
        const a = (s / steps) * Math.PI * 2 + worldTime * (rIdx % 2 === 0 ? 2.6 : -3.0);
        const px = Math.cos(a) * rRad;
        const pz = Math.sin(a) * rRad;
        const py = -0.82 + Math.sin(a) * Math.sin(tilt) * rRad * 0.5;
        const p = project({ x: px, y: py, z: pz });
        const isFront = p.z >= 0;
        if (isFront !== frontHalf) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(p.sx, p.sy);
          started = true;
        } else {
          ctx.lineTo(p.sx, p.sy);
        }
      }
      ctx.strokeStyle = rIdx === 0 ? glowColor : rIdx === 1 ? accColor : sword.gemColor;
      ctx.lineWidth = frontHalf ? 1.28 : 0.82;
      ctx.globalAlpha = frontHalf ? 0.94 : 0.46;
      ctx.stroke();
    }
    ctx.restore();
  };

  drawOrbitRings(false);

  const lx = -0.45;
  const ly = -0.58;
  const lz = 0.68;
  const sorted: ProjectedTri[] = [];

  for (let i = 0; i < mesh.length; i++) {
    const tri = mesh[i];
    const pa = project(tri.v[0]);
    const pb = project(tri.v[1]);
    const pc = project(tri.v[2]);

    const ux = pb.x - pa.x;
    const uy = pb.y - pa.y;
    const uz = pb.z - pa.z;
    const vx = pc.x - pa.x;
    const vy = pc.y - pa.y;
    const vz = pc.z - pa.z;

    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;

    const diffuse = Math.abs(nx * lx + ny * ly + nz * lz);
    const spec = Math.pow(diffuse, 3.8);

    sorted.push({
      ax: pa.sx,
      ay: pa.sy,
      bx: pb.sx,
      by: pb.sy,
      cx: pc.sx,
      cy: pc.sy,
      zAvg: (pa.z + pb.z + pc.z) / 3,
      rgb: tri.color,
      emissive: tri.emissive,
      diffuse,
      spec,
    });
  }

  sorted.sort((a, b) => a.zAvg - b.zAvg);

  for (let i = 0; i < sorted.length; i++) {
    const f = sorted[i];
    const shade = Math.min(1.22, f.emissive + f.diffuse * 0.85);
    const darkBase: [number, number, number] = [
      Math.round(f.rgb[0] * 0.34),
      Math.round(f.rgb[1] * 0.34),
      Math.round(f.rgb[2] * 0.42),
    ];
    const lit = mixRgb(darkBase, f.rgb, shade);
    const demonSpec: [number, number, number] = sword.id.includes('amethyst') || sword.id.includes('obsidian') ? [147, 51, 234] : [190, 18, 60];
    const finalCol = f.spec > 0.44
      ? mixRgb(lit, isDemon ? demonSpec : [255, 255, 255], (f.spec - 0.44) * (isDemon ? 1.15 : 1.45))
      : lit;

    ctx.fillStyle = `rgb(${finalCol[0]},${finalCol[1]},${finalCol[2]})`;
    ctx.beginPath();
    ctx.moveTo(f.ax, f.ay);
    ctx.lineTo(f.bx, f.by);
    ctx.lineTo(f.cx, f.cy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isImmortal || isDivine || isDemon ? `${glowColor}78` : 'rgba(6, 10, 22, 0.48)';
    ctx.lineWidth = 0.42;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  drawOrbitRings(true);

  // Subtle idle blade-edge energy glint for Uncommon+ swords so every held blade feels forged & alive
  if (!attacking && sword.rarity !== 'common') {
    const baseP = project({ x: 0, y: -0.26, z: 0.03 });
    const tipP = project({ x: 0, y: -1.42, z: 0.03 });
    const gleamT = (worldTime * 0.85 + sword.designVariant * 0.17) % 1;
    const gx = baseP.sx + (tipP.sx - baseP.sx) * gleamT;
    const gy = baseP.sy + (tipP.sy - baseP.sy) * gleamT;
    ctx.save();
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = isDivine || isImmortal || isDemon ? 0.55 : 0.38;
    const sg = ctx.createLinearGradient(baseP.sx, baseP.sy, tipP.sx, tipP.sy);
    sg.addColorStop(0, `${glowColor}00`);
    sg.addColorStop(Math.max(0.05, gleamT - 0.18), `${glowColor}00`);
    sg.addColorStop(gleamT, isDemon ? accColor : sword.primaryColor);
    sg.addColorStop(Math.min(0.95, gleamT + 0.18), `${glowColor}00`);
    sg.addColorStop(1, `${glowColor}00`);
    ctx.strokeStyle = sg;
    ctx.lineWidth = isDivine || isDemon ? 1.8 : 1.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseP.sx, baseP.sy);
    ctx.lineTo(tipP.sx, tipP.sy);
    ctx.stroke();

    // Small traveling fuller glint diamond
    ctx.fillStyle = isDemon ? accColor : glowColor;
    ctx.beginPath();
    ctx.moveTo(gx, gy - 2.1);
    ctx.lineTo(gx + 1.5, gy);
    ctx.lineTo(gx, gy + 2.1);
    ctx.lineTo(gx - 1.5, gy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Active blade edge energy spine, tip lance flare & G-Skill muzzle conduit along local -Y blade axis
  if (attacking && attackStyle) {
    const baseP = project({ x: 0, y: -0.22, z: 0 });
    const midP = project({ x: 0, y: -0.88, z: 0 });
    const tipP = project({ x: 0, y: -1.5, z: 0 });
    const pulse = Math.sin(Math.min(1, Math.max(0.05, swingProg)) * Math.PI);
    const isWaveCast = attackStyle === 'wave_cast';
    const isThrustTip =
      attackStyle === 'combo_finisher' ||
      attackStyle === 'belly_impale' ||
      attackStyle === 'corkscrew_pierce' ||
      attackStyle === 'fencing_flurry' ||
      attackStyle === 'horizontal_iaijutsu' ||
      attackStyle === 'aerial_skewer' ||
      attackStyle === 'backstep_fang';

    ctx.save();
    ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.min(1, (isWaveCast ? 0.96 : 0.88) * Math.max(0.28, pulse));

    // Glowing molten/astral edge sheath running along blade spine
    const spineGrad = ctx.createLinearGradient(baseP.sx, baseP.sy, tipP.sx, tipP.sy);
    spineGrad.addColorStop(0, `${glowColor}10`);
    spineGrad.addColorStop(0.45, `${glowColor}cc`);
    spineGrad.addColorStop(1, isDemon ? accColor : sword.primaryColor);
    ctx.strokeStyle = spineGrad;
    ctx.lineWidth =
      attackStyle === 'combo_finisher'
        ? 3.4
        : isWaveCast || attackStyle === 'heavy_cleave' || attackStyle === 'earthshaker_slam'
        ? 2.7
        : 2.0;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(baseP.sx, baseP.sy);
    ctx.quadraticCurveTo(midP.sx + facing * 1.4, midP.sy, tipP.sx, tipP.sy);
    ctx.stroke();

    if (isWaveCast) {
      // G-Skill Muzzle Wave Charge Cone + Launch Seal at sword tip
      const flareLen = (isDemon || isDivine || isImmortal ? 18 : 13.5) * (0.7 + pulse * 0.5);
      const waveG = ctx.createLinearGradient(tipP.sx, tipP.sy + 4, tipP.sx, tipP.sy - flareLen);
      waveG.addColorStop(0, `${glowColor}dd`);
      waveG.addColorStop(0.55, isDemon ? accColor : sword.primaryColor);
      waveG.addColorStop(1, `${accColor}00`);
      ctx.fillStyle = waveG;
      ctx.beginPath();
      ctx.moveTo(tipP.sx - 6.2, tipP.sy + 2);
      ctx.quadraticCurveTo(tipP.sx, tipP.sy - flareLen * 0.65, tipP.sx, tipP.sy - flareLen);
      ctx.quadraticCurveTo(tipP.sx, tipP.sy - flareLen * 0.65, tipP.sx + 6.2, tipP.sy + 2);
      ctx.closePath();
      ctx.fill();

      // Launch rune seal around tip (diamond for Demon, tilted ellipse for non-Demon)
      ctx.strokeStyle = isDemon ? '#f97316' : accColor;
      ctx.lineWidth = 1.45;
      const sealR = 5.4 + pulse * 3.8;
      ctx.beginPath();
      if (isDemon) {
        ctx.moveTo(tipP.sx, tipP.sy - sealR * 0.65);
        ctx.lineTo(tipP.sx + sealR, tipP.sy);
        ctx.lineTo(tipP.sx, tipP.sy + sealR * 0.65);
        ctx.lineTo(tipP.sx - sealR, tipP.sy);
        ctx.closePath();
      } else {
        ctx.ellipse(tipP.sx, tipP.sy - 1.5, sealR, sealR * 0.42, 0, 0, Math.PI * 2);
      }
      ctx.stroke();
    } else if (isThrustTip) {
      const tipLen = attackStyle === 'combo_finisher' ? 22 : attackStyle === 'horizontal_iaijutsu' ? 17 : 13.5;
      const impG = ctx.createLinearGradient(tipP.sx, tipP.sy * 0.35, tipP.sx, tipP.sy - tipLen);
      impG.addColorStop(0, `${glowColor}00`);
      impG.addColorStop(0.5, glowColor);
      impG.addColorStop(1, isDemon ? accColor : '#fde047');
      ctx.fillStyle = impG;
      ctx.beginPath();
      ctx.moveTo(tipP.sx - 3.8, tipP.sy + 5);
      ctx.lineTo(tipP.sx, tipP.sy - tipLen);
      ctx.lineTo(tipP.sx + 3.8, tipP.sy + 5);
      ctx.closePath();
      ctx.fill();

      // Kinetic shock sleeve around piercing tip
      ctx.strokeStyle = isDemon ? accColor : '#fde047';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(tipP.sx - 5.2, tipP.sy + 2.5);
      ctx.lineTo(tipP.sx, tipP.sy - tipLen * 0.45);
      ctx.lineTo(tipP.sx + 5.2, tipP.sy + 2.5);
      ctx.stroke();
    } else if (attackStyle === 'reaper_hook' || attackStyle === 'polearm_sweep') {
      // Swept sickle / halberd crescent flare off blade tip
      ctx.strokeStyle = isDemon ? '#e11d48' : accColor;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(tipP.sx - facing * 4, tipP.sy + 2, 7.2, -1.35, 0.55);
      ctx.stroke();
    } else {
      const tipH = attackStyle === 'slash_sweep' ? 5.8 : 9.2;
      ctx.fillStyle = isDemon ? '#e11d48' : glowColor;
      ctx.beginPath();
      ctx.moveTo(tipP.sx - 2.8, tipP.sy + 3.2);
      ctx.lineTo(tipP.sx, tipP.sy - tipH);
      ctx.lineTo(tipP.sx + 2.8, tipP.sy + 3.2);
      ctx.lineTo(tipP.sx, tipP.sy + 5.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();
}
