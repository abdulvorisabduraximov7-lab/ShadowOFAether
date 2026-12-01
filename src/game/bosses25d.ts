import { render3DCrystalParticle, render3DFacetedProjectile } from './objects3d';
import { getExtrudedSprite25D, getTintedSpriteSilhouette } from './spriteExtrude25d';
import { getBossSprite } from './sprites';
import type { Boss, BossKind } from './types';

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
    case 'crystal_tyrant':
      return {
        depth: phase === 2 ? '#36081a' : '#082640',
        rim: phase === 2 ? '#fb7185' : '#67e8f9',
        trim: phase === 2 ? '#fde047' : '#38bdf8',
        core: '#ffffff',
        accent: '#e0f2fe',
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
    case 'nightmare_ducal':
      return {
        depth: '#240529',
        rim: '#e879f9',
        trim: phase === 2 ? '#f43f5e' : '#a855f7',
        core: '#fda4af',
        accent: '#c084fc',
      };
    case 'obsidian_monarch':
      return {
        depth: '#061a21',
        rim: '#2dd4bf',
        trim: phase === 2 ? '#f43f5e' : '#14b8a6',
        core: '#fb923c',
        accent: '#e11d48',
      };
    case 'inferno_overlord':
      return {
        depth: '#360409',
        rim: '#fb923c',
        trim: phase === 2 ? '#fde047' : '#dc2626',
        core: '#f97316',
        accent: '#fb7185',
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
    kind === 'nightmare_ducal' ||
    kind === 'obsidian_monarch' ||
    kind === 'inferno_overlord' ||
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
    b.kind === 'nightmare_ducal';
  const isTitan =
    b.kind === 'yggdrasil' ||
    b.kind === 'chimera' ||
    b.kind === 'plague_leviathan' ||
    b.kind === 'sandstone_golem' ||
    b.kind === 'chain_warden' ||
    b.kind === 'brimstone_warden' ||
    b.kind === 'magma_colossus' ||
    b.kind === 'hellforge_titan' ||
    b.kind === 'obsidian_monarch';
  const hasCape =
    b.phase === 2 ||
    b.kind === 'malakor' ||
    b.kind === 'hell_emperor' ||
    b.kind === 'dread_captain' ||
    b.kind === 'crimson_archfiend' ||
    b.kind === 'inferno_overlord' ||
    b.kind === 'ash_reaper' ||
    b.kind === 'obsidian_monarch' ||
    b.kind === 'chain_sovereign' ||
    b.kind === 'nightmare_ducal';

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

  const drawSize = isTitan ? 76 : b.kind === 'malakor' || b.kind === 'hell_emperor' ? 84 : 68;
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
  const isHurtFlash = b.hurtTimer > 0 && Math.floor(worldTime * 30) % 2 === 0;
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
    ctx.globalAlpha = 0.62 + Math.sin(worldTime * 18) * 0.22;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(0, -br);
    ctx.lineTo(br, 0);
    ctx.lineTo(0, br);
    ctx.lineTo(-br, 0);
    ctx.closePath();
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
  const sprFrame = getBossSpriteFrame(b, worldTime);
  const baseSpr = getBossSprite(b.kind, sprFrame, img.facing, b.phase);
  const sil = getTintedSpriteSilhouette(`boss_${b.kind}_p${b.phase}_f${sprFrame}`, baseSpr, pal.trim, img.facing);

  const isTitan =
    b.kind === 'yggdrasil' ||
    b.kind === 'chimera' ||
    b.kind === 'plague_leviathan' ||
    b.kind === 'sandstone_golem' ||
    b.kind === 'chain_warden' ||
    b.kind === 'brimstone_warden' ||
    b.kind === 'magma_colossus' ||
    b.kind === 'hellforge_titan' ||
    b.kind === 'obsidian_monarch';
  const drawSize = isTitan ? 76 : b.kind === 'malakor' || b.kind === 'hell_emperor' ? 78 : 68;
  const cx = img.x + b.w / 2;
  const footY = img.y + b.h;
  const anchorYRatio =
    b.kind === 'portal_keeper' ||
    b.kind === 'ruins_sentinel' ||
    b.kind === 'malakor' ||
    b.kind === 'timekeeper' ||
    b.kind === 'void_serpent_lord' ||
    b.kind === 'nightmare_ducal'
      ? 0.88
      : 0.905;

  ctx.save();
  ctx.globalAlpha = Math.max(0, img.alpha * 0.45);
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  ctx.drawImage(sil, cx - drawSize * 0.5, footY - drawSize * anchorYRatio, drawSize, drawSize);
  ctx.restore();
}
