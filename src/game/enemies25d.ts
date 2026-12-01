import { render3DCrystalParticle } from './objects3d';
import { getExtrudedSprite25D, getSmoothHdSprite, getTintedSpriteSilhouette } from './spriteExtrude25d';
import { getEnemySprite } from './sprites';
import type { Enemy, EnemyKind } from './types';

function getEnemyDepthColors(kind: EnemyKind): {
  depth: string;
  rim: string;
  glow: string;
  isFloater: boolean;
  isHeavy: boolean;
  isSlime: boolean;
} {
  switch (kind) {
    case 'ember_imp':
    case 'core_juggernaut':
    case 'bombardier':
    case 'barrel_grenadier':
    case 'ash_priest':
      return {
        depth: '#3b1206',
        rim: '#fb923c',
        glow: '#f97316',
        isFloater: kind === 'ash_priest',
        isHeavy: kind === 'core_juggernaut',
        isSlime: false,
      };
    case 'sun_pyromancer':
    case 'astral_templar':
    case 'starlight_wraith':
    case 'gold_gorgon':
    case 'obsidian_guardian':
    case 'scarab_swarm':
    case 'sun_spearman':
    case 'royal_guard':
    case 'automaton':
    case 'bell_cursed':
      return {
        depth: '#261705',
        rim: '#fde047',
        glow: '#fbbf24',
        isFloater: kind === 'sun_pyromancer' || kind === 'starlight_wraith' || kind === 'scarab_swarm' || kind === 'bell_cursed',
        isHeavy: kind === 'astral_templar' || kind === 'obsidian_guardian' || kind === 'royal_guard',
        isSlime: false,
      };
    case 'lantern_wisp':
    case 'briar_brute':
    case 'mushroom_brute':
    case 'thorn_weaver':
    case 'moss_zombie':
    case 'forest_warden':
    case 'scorpion_stalker':
    case 'shield_bearer':
    case 'plague_alchemist':
    case 'toxic_spitter':
    case 'bio_juggernaut':
    case 'necromancer_acolyte':
      return {
        depth: '#062413',
        rim: '#4ade80',
        glow: '#a3e635',
        isFloater: kind === 'lantern_wisp' || kind === 'necromancer_acolyte',
        isHeavy: kind === 'briar_brute' || kind === 'forest_warden' || kind === 'bio_juggernaut' || kind === 'shield_bearer' || kind === 'mushroom_brute',
        isSlime: false,
      };
    case 'razor_moth':
    case 'bulwark_demon':
    case 'prism_seraph':
    case 'sea_wraith':
    case 'iron_anchorite':
    case 'tentacle_horror':
    case 'slime_larva':
    case 'storm_slammer':
    case 'void_vaulter':
      return {
        depth: '#081f38',
        rim: '#67e8f9',
        glow: '#22d3ee',
        isFloater: kind === 'razor_moth' || kind === 'prism_seraph' || kind === 'sea_wraith',
        isHeavy: kind === 'bulwark_demon' || kind === 'iron_anchorite' || kind === 'storm_slammer',
        isSlime: kind === 'slime_larva',
      };
    case 'armored_demon':
    case 'void_valkyrie':
    case 'crimson_executioner':
    case 'dual_slasher':
    case 'dark_tracker':
    case 'pirate_cannoneer':
    case 'harpy_crossbow':
    case 'failed_homunculus':
    case 'crimson_pouncer':
      return {
        depth: '#2b0612',
        rim: kind === 'crimson_pouncer' ? '#fde047' : '#fb7185',
        glow: '#f43f5e',
        isFloater: kind === 'void_valkyrie' || kind === 'harpy_crossbow',
        isHeavy: kind === 'armored_demon' || kind === 'crimson_executioner',
        isSlime: false,
      };
    case 'hell_imp':
    case 'blood_gargoyle':
    case 'cinder_wraith':
      return {
        depth: '#2b050a',
        rim: '#fb923c',
        glow: '#f43f5e',
        isFloater: true,
        isHeavy: false,
        isSlime: false,
      };
    case 'magma_hound':
    case 'chain_fiend':
      return {
        depth: '#300b04',
        rim: '#fbbf24',
        glow: '#f97316',
        isFloater: false,
        isHeavy: false,
        isSlime: false,
      };
    case 'abyssal_knight':
    case 'obsidian_colossus':
      return {
        depth: '#1c050d',
        rim: '#f43f5e',
        glow: '#fb923c',
        isFloater: false,
        isHeavy: true,
        isSlime: false,
      };
    case 'inferno_warlock':
      return {
        depth: '#210630',
        rim: '#e879f9',
        glow: '#fb923c',
        isFloater: true,
        isHeavy: false,
        isSlime: false,
      };
    default:
      // flying_imp, portal_fragment, rift_spitter, phase_stalker, aether_drainer, crystal_hound, spore_eye, crystal_sapling, plague_rat, vault_crawler, small_demon
      return {
        depth: '#190830',
        rim: '#c084fc',
        glow: '#e879f9',
        isFloater: kind === 'flying_imp' || kind === 'portal_fragment' || kind === 'spore_eye',
        isHeavy: false,
        isSlime: kind === 'vault_crawler',
      };
  }
}

export function renderEnemy25D(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  worldTime: number,
  isHellPhase = false
): void {
  const spec = getEnemyDepthColors(e.kind);
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;

  // Death animation: Phase 2 Hell -> dark obsidian ash fissure + rising hellfire shards (ZERO white, ZERO circles!)
  // Phase 1 -> radiant prismatic crystal burst
  if (e.animState === 'death') {
    const deathProg = Math.min(1, 1 - Math.max(0, e.deathTimer ?? 0) / 0.38);
    const frame = Math.min(3, Math.floor(deathProg * 4));
    const spr = getEnemySprite(e.kind, frame, e.facing, 'death');
    const smoothDeath = getSmoothHdSprite(`enemy_${e.kind}_death_f${frame}_${e.facing}`, spr);

    if (e.deathMode === 'bisect') {
      const cutAng = e.deathCutAngle ?? 0.34;
      const sep = deathProg * 6.8;
      // Top-right severed half sliding away & rotating
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx + sep * 0.95, footY - sep * 0.72);
      ctx.rotate(cutAng * 0.45 * deathProg);
      ctx.beginPath();
      ctx.rect(-18, -34, 36, 17);
      ctx.clip();
      ctx.drawImage(smoothDeath, -16, -30, 32, 32);
      ctx.restore();

      // Bottom-left severed half collapsing
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx - sep * 0.65, footY + sep * 0.25);
      ctx.rotate(-cutAng * 0.25 * deathProg);
      ctx.beginPath();
      ctx.rect(-18, -17, 36, 20);
      ctx.clip();
      ctx.drawImage(smoothDeath, -16, -30, 32, 32);
      ctx.restore();

      // Glowing cleave cut seam between severed halves
      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.max(0, (1 - deathProg) * 0.95);
      ctx.translate(cx, footY - 14);
      ctx.rotate(-cutAng);
      ctx.strokeStyle = isHellPhase ? '#fb923c' : '#fde047';
      ctx.lineWidth = Math.max(1.0, 2.8 * (1 - deathProg * 0.5));
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(15, 0);
      ctx.stroke();
      ctx.restore();
    } else if (e.deathMode === 'impale') {
      const dir = e.impaleDir ?? 1;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx + dir * deathProg * 7.5, footY);
      ctx.rotate(dir * (0.24 + deathProg * 0.34));
      ctx.scale(1 + deathProg * 0.14, Math.max(0.55, 1 - deathProg * 0.28));
      ctx.drawImage(smoothDeath, -16, -30, 32, 32);
      ctx.restore();

      // Piercing streak erupting straight out the back of the impaled enemy
      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.85);
      ctx.strokeStyle = isHellPhase ? '#e11d48' : '#38bdf8';
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - deathProg * 0.5));
      ctx.beginPath();
      ctx.moveTo(cx - dir * 10, footY - 12);
      ctx.lineTo(cx + dir * (16 + deathProg * 14), footY - 11);
      ctx.stroke();
      ctx.strokeStyle = isHellPhase ? '#fb923c' : '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 6, footY - 12);
      ctx.lineTo(cx + dir * (18 + deathProg * 16), footY - 11);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - deathProg);
      ctx.translate(cx, footY);
      ctx.scale(1 + deathProg * 0.16, Math.max(0.45, 1 - deathProg * 0.38));
      ctx.drawImage(smoothDeath, -16, -30, 32, 32);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.85);
    if (isHellPhase) {
      // Jagged octagonal obsidian fissure + dark smoke burst (ZERO circular rings, ZERO white!)
      const fR = 6 + deathProg * 15;
      ctx.fillStyle = `rgba(9, 2, 10, ${(1 - deathProg) * 0.78})`;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? fR : fR * 0.65;
        const px = cx + Math.cos(a) * rad;
        const py = footY - 2 + Math.sin(a) * rad * 0.34;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 1.6 * (1 - deathProg * 0.5);
      ctx.stroke();
    } else {
      ctx.globalCompositeOperation = 'lighter';
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + e.id;
      const dist = 3 + deathProg * 19;
      render3DCrystalParticle(
        ctx,
        cx + Math.cos(a) * dist,
        e.y + e.h * 0.5 + Math.sin(a) * dist * 0.62 - deathProg * 8,
        2.7 * (1 - deathProg * 0.45),
        worldTime * 2.4,
        i,
        i % 3 === 0 ? spec.rim : spec.glow,
        isHellPhase
      );
    }
    ctx.restore();
    return;
  }

  const facing = e.facing;
  const isStaggered = (e.staggerTimer ?? 0) > 0;
  const isHurt = e.hurtTimer > 0;
  const isHurtBlink = isHurt && Math.floor(worldTime * 30) % 2 === 0;
  const isAtk = e.attackTimer > 0 && !isStaggered;
  const isPreShoot = !isStaggered && e.shootCooldown > 0 && e.shootCooldown < 0.38;
  const isTelegraph = !isStaggered && (e.specialState === 'telegraph' || isPreShoot);
  const atkProg = isAtk ? Math.max(0, Math.min(1, 1 - e.attackTimer / 0.45)) : 0;
  const sprState: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death' =
    isStaggered || isHurt
      ? 'hurt'
      : isAtk
      ? 'attack'
      : e.specialState === 'telegraph'
      ? 'attack'
      : e.animState === 'block'
      ? 'block'
      : spec.isFloater || e.animState === 'fly'
      ? 'fly'
      : Math.abs(e.vx) > 6
      ? 'walk'
      : 'idle';

  const sprFrame = Math.floor(e.animTime * (isAtk ? 14 : isStaggered ? 6 : 9.5) + e.id) % 4;
  const baseSpr = getEnemySprite(e.kind, sprFrame, facing, sprState);
  const extKey = `enemy_${e.kind}_${sprState}_f${sprFrame}`;
  const ext = getExtrudedSprite25D(extKey, baseSpr, facing, 5, spec.depth, spec.rim);

  // Smooth procedural 2.5D volume transforms around feet anchor
  const moving = Math.abs(e.vx) > 6 || spec.isFloater;
  const walkPhase = moving ? Math.sin(e.animTime * 12.2 + e.id) : Math.sin(worldTime * 3.8 + e.id) * 0.35;
  const walkStep = !spec.isFloater && Math.abs(e.vx) > 6 ? Math.abs(walkPhase) : 0;
  const staggerJitterX = isStaggered ? Math.sin(worldTime * 52 + e.id) * 1.45 : 0;
  const bobY = isStaggered
    ? 0.9
    : spec.isFloater
    ? Math.sin(worldTime * 6.8 + e.id) * 2.4 - 2.0
    : walkStep * -1.55 + Math.sin(worldTime * 4.2 + e.id) * 0.35;

  let sx = 1.0;
  let sy = 1.0;
  let tilt = 0;

  if (isStaggered) {
    sx = 1.06 + Math.sin(worldTime * 34) * 0.04;
    sy = 0.92;
    tilt = -facing * (0.21 + Math.sin(worldTime * 28) * 0.05);
  } else if (spec.isSlime) {
    const squish = 1 + Math.sin(worldTime * 8.5 + e.id) * 0.14;
    sx = squish;
    sy = 1 / squish;
  } else if (isHurt) {
    sx = 0.85;
    sy = 1.14;
    tilt = -facing * 0.18;
  } else if (isAtk) {
    const pulse = Math.sin(atkProg * Math.PI);
    sx = 1 + pulse * 0.22;
    sy = 1 - pulse * 0.13;
    tilt = facing * pulse * 0.3;
  } else if (e.specialState === 'diving' || e.specialState === 'dashing') {
    sx = 1.18;
    sy = 0.85;
    tilt = facing * 0.29;
  } else if (isTelegraph) {
    const coil = 0.5 + 0.5 * Math.sin(worldTime * 22);
    sx = 0.87 - coil * 0.03;
    sy = 1.14 + coil * 0.03;
    tilt = -facing * (0.16 + coil * 0.05);
  } else if (!spec.isFloater && Math.abs(e.vy) > 18) {
    const rising = e.vy < 0;
    sx = rising ? 0.88 : 1.11;
    sy = rising ? 1.16 : 0.9;
    tilt = facing * Math.max(-0.34, Math.min(0.36, (e.vy / 360) * 0.34));
  } else if (Math.abs(e.vx) > 10) {
    sx = 1 + walkStep * 0.05;
    sy = 1 - walkStep * 0.04;
    tilt = facing * (0.09 + walkPhase * 0.035);
  }

  const drawSize = spec.isHeavy ? 36 : 32.5;
  const fullW = drawSize * (ext.canvas.width / (ext.srcW * ext.scale));
  const fullH = drawSize * (ext.canvas.height / (ext.srcH * ext.scale));
  const padRatioX = ext.pad / ext.canvas.width;
  const padRatioY = ext.pad / ext.canvas.height;
  const anchorYRatio = spec.isFloater ? 0.84 : 0.89;

  // Grounded 2.5D Contact Shadow directly under demon (stretches slightly with stride/jump)
  ctx.save();
  ctx.fillStyle = isHellPhase ? 'rgba(5, 1, 7, 0.58)' : 'rgba(4, 6, 18, 0.45)';
  ctx.beginPath();
  ctx.ellipse(
    cx + staggerJitterX * 0.5,
    footY + 0.5,
    (spec.isHeavy ? 13 : 10.5) * (spec.isFloater ? 0.92 : 1),
    2.9,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Subtle footstep ash/aether dust wisps during agile run
  if (!spec.isFloater && !isStaggered && Math.abs(e.vx) > 22 && Math.abs(e.vy) < 10) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const dProg = (worldTime * 3.4 + e.id * 0.4) % 1;
    const dx = cx - facing * (5 + dProg * 9);
    const dy = footY - 1.5 - dProg * 4.5;
    ctx.fillStyle = spec.glow;
    ctx.globalAlpha = (1 - dProg) * 0.42;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 1.8);
    ctx.lineTo(dx + 1.8, dy);
    ctx.lineTo(dx, dy + 1.8);
    ctx.lineTo(dx - 1.8, dy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx + staggerJitterX, footY + bobY + 0.8);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);

  const spriteX = -fullW * 0.5;
  const spriteY = -fullH * (padRatioY + (1 - 2 * padRatioY) * anchorYRatio);

  // Bespoke Elite Demon Floor Aura: Hell = Dual Rotating Diamond Runes (ZERO circles!); Aether = Faceted Ring
  if (spec.isHeavy || spec.isFloater || isHellPhase) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.strokeStyle = spec.glow;
    ctx.globalAlpha = isHellPhase ? 0.54 : 0.36;
    ctx.lineWidth = 1.3;
    if (isHellPhase) {
      const rRot = worldTime * 1.9 + e.id;
      const rx = spec.isHeavy ? 13.8 : 11;
      ctx.beginPath();
      for (let i = 0; i < 4; i++) {
        const a = rRot + (i * Math.PI) / 2;
        const px = Math.cos(a) * rx;
        const py = -1 + Math.sin(a) * rx * 0.36;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      if (spec.isHeavy) {
        ctx.strokeStyle = spec.rim;
        ctx.globalAlpha = 0.38;
        ctx.lineWidth = 1.0;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = -rRot * 1.3 + Math.PI / 4 + (i * Math.PI) / 2;
          const px = Math.cos(a) * rx * 0.72;
          const py = -1 + Math.sin(a) * rx * 0.27;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -1, spec.isHeavy ? 12 : 10.2, 3.5, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rising elemental / abyssal aura ember wisps behind heavy, floater & Hell demons
  if (spec.isHeavy || spec.isFloater || isHellPhase) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const wispCount = spec.isHeavy || isHellPhase ? 3 : 2;
    for (let w = 0; w < wispCount; w++) {
      const wp = (worldTime * 1.55 + w * (1 / wispCount) + e.id * 0.3) % 1;
      const wx = Math.sin(worldTime * 5.2 + w * 2.1 + e.id) * (spec.isHeavy ? 9.5 : 7.8);
      const wy = -4 - wp * 21;
      ctx.fillStyle = w === 0 ? spec.glow : spec.rim;
      ctx.globalAlpha = (1 - wp) * 0.72;
      ctx.beginPath();
      ctx.moveTo(wx, wy - 2.6);
      ctx.lineTo(wx + 1.7, wy);
      ctx.lineTo(wx, wy + 2.6);
      ctx.lineTo(wx - 1.7, wy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Crisp 2.5D Extruded Bespoke Demon Sprite
  ctx.drawImage(ext.canvas, spriteX, spriteY, fullW, fullH);

  // Directional rim highlight aura on demon heavies & Hell fiends for razor-sharp readability
  if (spec.isHeavy || spec.isFloater || isHellPhase) {
    const rimSil = getTintedSpriteSilhouette(extKey, baseSpr, spec.rim, facing);
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = (isTelegraph ? 0.28 : 0.16) + Math.sin(worldTime * 7.5 + e.id) * 0.06;
    ctx.drawImage(rimSil, spriteX + fullW * padRatioX - 1.1, spriteY + fullH * padRatioY - 0.9, drawSize + 2.2, drawSize + 1.8);
    ctx.restore();
  }

  // Predatory Glowing Visor / Demon Eye Glint Streak aligned to facing
  if (!isStaggered) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const eyeY = -drawSize * (spec.isHeavy ? 0.64 : 0.61);
    const eyeX = facing * (spec.isHeavy ? 5.2 : 4.2);
    const glintLen = isAtk || e.specialState === 'dashing' || e.specialState === 'diving' ? 7.5 : isTelegraph ? 5.8 : 3.2;
    ctx.strokeStyle = isTelegraph ? '#fde047' : spec.rim;
    ctx.globalAlpha = isTelegraph ? 0.92 : 0.68;
    ctx.lineWidth = isTelegraph ? 1.9 : 1.35;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 1.2, eyeY);
    ctx.lineTo(eyeX + facing * glintLen, eyeY - 0.8);
    ctx.stroke();
    ctx.fillStyle = isHellPhase ? '#fde047' : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY - 1.5);
    ctx.lineTo(eyeX + 1.5, eyeY);
    ctx.lineTo(eyeX, eyeY + 1.5);
    ctx.lineTo(eyeX - 1.5, eyeY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Crisp silhouette-matched flash on hit or stagger (amber-orange in Phase 2 Hell, never white)
  if (isHurtBlink || (isStaggered && Math.floor(worldTime * 18) % 2 === 0)) {
    const sil = getTintedSpriteSilhouette(
      extKey,
      baseSpr,
      isStaggered ? '#fde047' : isHellPhase ? '#fb923c' : '#ffffff',
      facing
    );
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = isStaggered ? 0.42 : isHellPhase ? 0.56 : 0.68;
    ctx.drawImage(
      sil,
      spriteX + fullW * padRatioX,
      spriteY + fullH * padRatioY,
      drawSize,
      drawSize
    );
    ctx.restore();
  }

  // Telegraph Converging Charge Sparks pulled inward before strike
  if (isTelegraph) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const chargeP = (worldTime * 3.8 + e.id * 0.25) % 1;
    for (let c = 0; c < 3; c++) {
      const ca = worldTime * 6 + (c * Math.PI * 2) / 3;
      const cr = (1 - chargeP) * 14 + 2;
      const px = facing * 6 + Math.cos(ca) * cr;
      const py = -drawSize * 0.45 + Math.sin(ca) * cr * 0.7;
      ctx.fillStyle = c === 0 ? '#fde047' : spec.rim;
      ctx.globalAlpha = 0.85 * chargeP;
      ctx.beginPath();
      ctx.moveTo(px, py - 2);
      ctx.lineTo(px + 1.5, py);
      ctx.lineTo(px, py + 2);
      ctx.lineTo(px - 1.5, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Dynamic Triple-Layered 2.5D Slash Wave + Tip Crystal Spark when enemy attacks
  if (isAtk && atkProg > 0.16 && atkProg < 0.92) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.sin(((atkProg - 0.16) / 0.76) * Math.PI) * 0.96;
    ctx.translate(facing * 7, -drawSize * 0.42);

    if (isHellPhase) {
      // Phase 2 Hell: Jagged serrated angular demon claw/fang slash wave (ZERO ctx.arc!)
      const drawHellSlash = (r: number, shiftX: number, stroke: string, lw: number) => {
        ctx.strokeStyle = stroke;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'miter';
        ctx.beginPath();
        const segs = 6;
        for (let i = 0; i <= segs; i++) {
          const t = i / segs;
          const a = -1.08 + t * 2.16;
          const jag = i % 2 === 1 ? 1.2 : 0.86;
          const px = Math.cos(a) * r * jag * facing + shiftX;
          const py = Math.sin(a) * r * jag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
      };
      drawHellSlash(14.8, 0, '#06010a', 4.8);
      drawHellSlash(14.2, 0, spec.glow, 3.0);
      drawHellSlash(11.8, facing * 1.8, '#fde047', 1.45);
    } else {
      ctx.strokeStyle = '#06010a';
      ctx.lineWidth = 4.8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      if (facing === 1) ctx.arc(0, 1, 14.2, -1.08, 1.08);
      else ctx.arc(0, 1, 14.2, Math.PI - 1.08, Math.PI + 1.08);
      ctx.stroke();

      ctx.strokeStyle = spec.glow;
      ctx.lineWidth = 3.1;
      ctx.beginPath();
      if (facing === 1) {
        ctx.arc(0, 0, 13.8, -1.04, 1.04);
      } else {
        ctx.arc(0, 0, 13.8, Math.PI - 1.04, Math.PI + 1.04);
      }
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      if (facing === 1) {
        ctx.arc(1.8, 0, 11.4, -0.78, 0.78);
      } else {
        ctx.arc(-1.8, 0, 11.4, Math.PI - 0.78, Math.PI + 0.78);
      }
      ctx.stroke();
    }

    const tipA = (facing === 1 ? 0 : Math.PI) + (atkProg - 0.5) * 1.7;
    render3DCrystalParticle(ctx, Math.cos(tipA) * 14, Math.sin(tipA) * 14, 2.4, worldTime, 0, spec.rim, isHellPhase);
    ctx.restore();
  }

  ctx.restore();

  // Staggered / Armor-Broken Orbiting Daze Diamonds above demon brow
  if (isStaggered) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let s = 0; s < 3; s++) {
      const a = worldTime * 7.5 + (s * Math.PI * 2) / 3;
      const sxPos = cx + Math.cos(a) * 8.5;
      const syPos = e.y - 4 + Math.sin(a) * 2.6;
      ctx.fillStyle = s === 0 ? '#fde047' : '#fb923c';
      ctx.beginPath();
      ctx.moveTo(sxPos, syPos - 2.4);
      ctx.lineTo(sxPos + 1.8, syPos);
      ctx.lineTo(sxPos, syPos + 2.4);
      ctx.lineTo(sxPos - 1.8, syPos);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }
}

export function renderEnemy25DAfterimage(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  img: { x: number; y: number; facing: 1 | -1; alpha: number; tint: string },
  worldTime: number,
  isHellPhase = false
): void {
  const sprFrame = Math.floor(e.animTime * 10 + e.id) % 4;
  const st = Math.abs(e.vy) > 16 ? 'attack' : 'walk';
  const baseSpr = getEnemySprite(e.kind, sprFrame, img.facing, st);
  const sil = getTintedSpriteSilhouette(`enemy_${e.kind}_${st}_f${sprFrame}`, baseSpr, img.tint, img.facing);
  const drawSize = 31;
  const cx = img.x + e.w / 2;
  const footY = img.y + e.h;

  ctx.save();
  ctx.globalAlpha = Math.max(0, img.alpha * 0.48);
  ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
  ctx.drawImage(sil, cx - drawSize * 0.5, footY - drawSize * 0.89 + Math.sin(worldTime * 8) * 0.3, drawSize, drawSize);
  ctx.restore();
}
