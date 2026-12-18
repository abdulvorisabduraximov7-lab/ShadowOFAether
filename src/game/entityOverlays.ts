import type { Boss, Enemy } from './types';

export interface CombatBeam {
  id: number;
  kind:
    | 'lightning'
    | 'sky_beam'
    | 'drain_tether'
    | 'echo_slash'
    | 'nova_ring'
    | 'meteor'
    | 'vortex_pull';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  color: string;
  accent: string;
  coreColor?: string;
  width: number;
  life: number;
  maxLife: number;
}

function getEnemyTheme(kind: Enemy['kind']): {
  primary: string;
  accent: string;
  archetype:
    | 'flyer_wing'
    | 'caster'
    | 'heavy_blade'
    | 'shield_knight'
    | 'stalker'
    | 'gunner'
    | 'spitter'
    | 'imp'
    | 'vaulter'
    | 'archer'
    | 'censer'
    | 'whip_knight'
    | 'tendril'
    | 'dual_blade'
    | 'warlock'
    | 'asset_clean';
} {
  switch (kind) {
    case 'imp_archer':
      return { primary: '#e879f9', accent: '#fde047', archetype: 'archer' };
    case 'soul_censer_wraith':
      return { primary: '#67e8f9', accent: '#bae6fd', archetype: 'censer' };
    case 'venom_reptile_brute':
      return { primary: '#4ade80', accent: '#bef264', archetype: 'heavy_blade' };
    case 'steel_juggernaut':
      return { primary: '#60a5fa', accent: '#f43f5e', archetype: 'shield_knight' };
    case 'shadow_blade_fiend':
      return { primary: '#c084fc', accent: '#f0abfc', archetype: 'dual_blade' };
    case 'crystal_behemoth':
      return { primary: '#f472b6', accent: '#67e8f9', archetype: 'heavy_blade' };
    case 'bone_reaver':
      return { primary: '#f59e0b', accent: '#fef3c7', archetype: 'stalker' };
    case 'abyssal_tendril_horror':
      return { primary: '#22d3ee', accent: '#a5f3fc', archetype: 'tendril' };
    case 'crimson_wing_imp':
      return { primary: '#e11d48', accent: '#fde047', archetype: 'flyer_wing' };
    case 'hellfire_hound':
      return { primary: '#f97316', accent: '#fde047', archetype: 'stalker' };
    case 'rune_scythe_reaper':
      return { primary: '#a855f7', accent: '#f0abfc', archetype: 'caster' };
    case 'flame_whip_knight':
      return { primary: '#fb923c', accent: '#fde047', archetype: 'whip_knight' };
    case 'dread_horn_knight':
      return { primary: '#f43f5e', accent: '#fbbf24', archetype: 'shield_knight' };
    case 'obsidian_gargoyle':
      return { primary: '#e11d48', accent: '#fb923c', archetype: 'flyer_wing' };
    case 'magma_flame_brute':
      return { primary: '#f97316', accent: '#fde047', archetype: 'heavy_blade' };
    case 'twin_flame_warlock':
      return { primary: '#c084fc', accent: '#f0abfc', archetype: 'warlock' };

    // Newly integrated 15 high-detail articulated asset demons (full limbs/VFX rendered in enemies25d.ts)
    case 'frost_wraith':
      return { primary: '#38bdf8', accent: '#e0f2fe', archetype: 'asset_clean' };
    case 'thunder_fiend':
      return { primary: '#22d3ee', accent: '#fef08a', archetype: 'asset_clean' };
    case 'sand_reaver':
      return { primary: '#f59e0b', accent: '#fde047', archetype: 'asset_clean' };
    case 'swamp_horror':
      return { primary: '#65a30d', accent: '#a3e635', archetype: 'asset_clean' };
    case 'soul_leech':
      return { primary: '#a855f7', accent: '#f0abfc', archetype: 'asset_clean' };
    case 'crimson_butcher':
      return { primary: '#ef4444', accent: '#fde047', archetype: 'asset_clean' };
    case 'spider_queen':
      return { primary: '#c026d3', accent: '#f0abfc', archetype: 'asset_clean' };
    case 'plague_doctor':
      return { primary: '#22c55e', accent: '#bef264', archetype: 'asset_clean' };
    case 'lava_stalker':
      return { primary: '#f97316', accent: '#fde047', archetype: 'asset_clean' };
    case 'phantom_rider':
      return { primary: '#22d3ee', accent: '#bae6fd', archetype: 'asset_clean' };
    case 'rune_breaker':
      return { primary: '#06b6d4', accent: '#a5f3fc', archetype: 'asset_clean' };
    case 'blood_raven':
      return { primary: '#e11d48', accent: '#fb7185', archetype: 'asset_clean' };
    case 'frostfang_beast':
      return { primary: '#38bdf8', accent: '#e0f2fe', archetype: 'asset_clean' };
    case 'chaos_mimic':
      return { primary: '#d946ef', accent: '#f472b6', archetype: 'asset_clean' };
    case 'obsidian_golem':
      return { primary: '#ef4444', accent: '#fde047', archetype: 'asset_clean' };
    case 'star_devourer':
      return { primary: '#0ea5e9', accent: '#a5f3fc', archetype: 'asset_clean' };
    case 'grave_monarch':
      return { primary: '#a855f7', accent: '#fbbf24', archetype: 'asset_clean' };
    case 'crystal_reaper':
      return { primary: '#c084fc', accent: '#22d3ee', archetype: 'asset_clean' };
    case 'dread_leviathan':
      return { primary: '#06b6d4', accent: '#a5f3fc', archetype: 'asset_clean' };
    case 'ashen_knight':
      return { primary: '#f97316', accent: '#fde047', archetype: 'asset_clean' };
    case 'nightmare_weaver':
      return { primary: '#9333ea', accent: '#f0abfc', archetype: 'asset_clean' };
    case 'doom_herald':
      return { primary: '#e11d48', accent: '#fbbf24', archetype: 'asset_clean' };
    case 'eclipse_beast':
      return { primary: '#ef4444', accent: '#fb7185', archetype: 'asset_clean' };

    case 'canopy_bat':
    case 'razor_moth':
    case 'harpy_crossbow':
    case 'sea_wraith':
    case 'scarab_swarm':
      return {
        primary:
          kind === 'harpy_crossbow'
            ? '#fb7185'
            : kind === 'sea_wraith' || kind === 'razor_moth'
            ? '#38bdf8'
            : kind === 'scarab_swarm'
            ? '#fbbf24'
            : '#c084fc',
        accent: '#ffffff',
        archetype: 'flyer_wing',
      };

    case 'portal_fragment':
    case 'sun_pyromancer':
    case 'starlight_wraith':
    case 'spore_eye':
    case 'bell_cursed':
      return {
        primary:
          kind === 'sun_pyromancer'
            ? '#fbbf24'
            : kind === 'spore_eye'
            ? '#a3e635'
            : '#c084fc',
        accent: '#fef08a',
        archetype: 'caster',
      };

    case 'astral_templar':
    case 'forest_warden':
    case 'iron_anchorite':
      return {
        primary:
          kind === 'astral_templar'
            ? '#fde047'
            : kind === 'iron_anchorite'
            ? '#fb923c'
            : kind === 'forest_warden'
            ? '#34d399'
            : '#fb7185',
        accent: '#67e8f9',
        archetype: 'shield_knight',
      };

    case 'automaton':
    case 'failed_homunculus':
      return {
        primary: kind === 'automaton' ? '#fbbf24' : '#4ade80',
        accent: '#fef08a',
        archetype: 'heavy_blade',
      };

    case 'dark_tracker':
    case 'dual_slasher':
    case 'aether_drainer':
      return {
        primary: kind === 'aether_drainer' ? '#38bdf8' : '#c084fc',
        accent: '#fb7185',
        archetype: 'stalker',
      };

    case 'bombardier':
    case 'pirate_cannoneer':
    case 'barrel_grenadier':
    case 'toxic_spitter':
    case 'gold_gorgon':
      return {
        primary:
          kind === 'toxic_spitter'
            ? '#84cc16'
            : kind === 'gold_gorgon'
            ? '#fde047'
            : '#fb923c',
        accent: '#ffffff',
        archetype: 'gunner',
      };

    case 'rift_spitter':
    case 'thorn_weaver':
      return {
        primary: kind === 'thorn_weaver' ? '#34d399' : '#c084fc',
        accent: '#ffffff',
        archetype: 'spitter',
      };

    case 'void_vaulter':
    case 'crimson_pouncer':
      return {
        primary: kind === 'void_vaulter' ? '#22d3ee' : '#fb7185',
        accent: kind === 'void_vaulter' ? '#a5f3fc' : '#fde047',
        archetype: 'vaulter',
      };

    default:
      return {
        primary: '#fb7185',
        accent: '#fb923c',
        archetype: 'imp',
      };
  }
}

export function renderEnemyOverlayHD(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  worldTime: number,
  isHellPhase = false
): void {
  if (e.dead || e.animState === 'death') return;

  const { primary, accent: rawAccent, archetype } = getEnemyTheme(e.kind);
  const accent = isHellPhase && rawAccent === '#ffffff' ? '#fb923c' : rawAccent;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const bob = Math.sin(worldTime * 6 + e.id) * 0.85;
  const isStaggered = (e.staggerTimer ?? 0) > 0;
  const isTelegraph =
    !isStaggered && (e.specialState === 'telegraph' || (e.shootCooldown > 0 && e.shootCooldown < 0.42));
  const isAttack = !isStaggered && e.attackTimer > 0;
  const atkProg = isAttack ? Math.max(0, Math.min(1, 1 - e.attackTimer / 0.48)) : 0;
  const isHellDemonKind =
    isHellPhase ||
    e.kind === 'crimson_wing_imp' ||
    e.kind === 'hellfire_hound' ||
    e.kind === 'rune_scythe_reaper' ||
    e.kind === 'flame_whip_knight' ||
    e.kind === 'dread_horn_knight' ||
    e.kind === 'obsidian_gargoyle' ||
    e.kind === 'magma_flame_brute' ||
    e.kind === 'twin_flame_warlock' ||
    e.kind === 'grave_monarch' ||
    e.kind === 'crystal_reaper' ||
    e.kind === 'dread_leviathan' ||
    e.kind === 'ashen_knight' ||
    e.kind === 'nightmare_weaver' ||
    e.kind === 'doom_herald' ||
    e.kind === 'eclipse_beast';

  ctx.save();

  // 1. Pre-Attack Telegraph Warning Sigil
  if (isTelegraph) {
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    const pulse = 0.65 + Math.sin(worldTime * 28) * 0.35;
    ctx.strokeStyle = primary;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 1.5;
    const tx = cx + e.facing * 5;
    const ty = cy - 1;
    const tr = Math.max(2.5, 7.6 - ((worldTime * 10) % 3.2));
    if (isHellDemonKind) {
      // Sharp diamond warning reticle (NO circular ellipse!)
      ctx.beginPath();
      ctx.moveTo(tx, ty - tr * 0.72);
      ctx.lineTo(tx + tr, ty);
      ctx.lineTo(tx, ty + tr * 0.72);
      ctx.lineTo(tx - tr, ty);
      ctx.closePath();
      ctx.stroke();

      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(cx, e.y - 5.8);
      ctx.lineTo(cx + 2.4, e.y - 3.2);
      ctx.lineTo(cx, e.y - 0.6);
      ctx.lineTo(cx - 2.4, e.y - 3.2);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.ellipse(tx, ty, tr, 4.6, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, e.y - 3.2, 1.9, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 2. Kinetic Dash / Dive Speed Wake
  if (e.specialState === 'diving' || e.specialState === 'dashing') {
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.4;
    for (let i = -1; i <= 1; i++) {
      ctx.globalAlpha = 0.68 - Math.abs(i) * 0.16;
      ctx.beginPath();
      ctx.moveTo(cx - e.facing * 4, cy + i * 3);
      ctx.lineTo(cx - e.facing * 24, cy + i * 5.6);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (archetype === 'asset_clean') {
    ctx.restore();
    return;
  }

  // 3. Bespoke 2.5D Class & Phase 2 Hell Demon Accents
  ctx.translate(cx, cy + bob);
  ctx.scale(e.facing, 1);

  // Curved obsidian demon brow horns on Phase 2 Hell demons
  if (isHellDemonKind) {
    ctx.save();
    ctx.fillStyle = '#09020e';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.0;
    ctx.globalAlpha = 0.86;
    for (const [hx, dir] of [[-2.5, -1], [2.5, 1]] as const) {
      ctx.beginPath();
      ctx.moveTo(hx, -8);
      ctx.lineTo(hx + dir * 4.5, -13.5);
      ctx.lineTo(hx + dir * 1.4, -7.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  if (e.kind === 'dread_horn_knight' || e.kind === 'steel_juggernaut') {
    ctx.save();
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.58 + Math.sin(worldTime * 5 + e.id) * 0.18;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-13, 8.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(13, 8.5);
    ctx.lineTo(0, 13.5);
    ctx.closePath();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.78;
    for (const sx of [-7.5, 7.5]) {
      ctx.beginPath();
      ctx.moveTo(sx - 2.2, -7);
      ctx.lineTo(sx, -13.5 - Math.sin(worldTime * 8 + sx) * 1.6);
      ctx.lineTo(sx + 2.2, -7);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (e.kind === 'hellfire_hound' || e.kind === 'magma_flame_brute') {
    ctx.save();
    for (let k = 0; k < 3; k++) {
      const a = worldTime * 6.0 + (k * Math.PI * 2) / 3 + e.id;
      const ex = Math.cos(a) * 12;
      const ey = Math.sin(a) * 4.8 + 1;
      ctx.fillStyle = k === 0 ? '#f97316' : k === 1 ? '#fde047' : '#e11d48';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 2.5);
      ctx.lineTo(ex + 1.9, ey);
      ctx.lineTo(ex, ey + 2.5);
      ctx.lineTo(ex - 1.9, ey);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (e.kind === 'rune_scythe_reaper') {
    ctx.save();
    ctx.translate(4, -3);
    ctx.rotate(worldTime * 2.8 + e.id);
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(-8, -8, 16, 16);
    ctx.restore();
  } else if (e.kind === 'crystal_behemoth') {
    ctx.save();
    for (let c = 0; c < 3; c++) {
      const ca = worldTime * 3.4 + (c * Math.PI * 2) / 3;
      const cxp = Math.cos(ca) * 14;
      const cyp = -4 + Math.sin(ca) * 6;
      ctx.fillStyle = c === 0 ? '#67e8f9' : '#f472b6';
      ctx.beginPath();
      ctx.moveTo(cxp, cyp - 3.2);
      ctx.lineTo(cxp + 2.2, cyp);
      ctx.lineTo(cxp, cyp + 3.2);
      ctx.lineTo(cxp - 2.2, cyp);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  if (archetype === 'flyer_wing') {
    // Full articulated 2.5D Demon / Seraph Wing with translucent membrane & glowing bone spines
    const beatSpeed = isAttack || e.specialState === 'diving' ? 22 : 15;
    const flap = Math.sin(worldTime * beatSpeed + e.id) * 0.44;
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    ctx.translate(-3, -3);
    ctx.rotate(-0.32 + flap);

    ctx.fillStyle = isHellDemonKind ? 'rgba(69, 10, 26, 0.72)' : 'rgba(56, 189, 248, 0.24)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-17.5, -5.5);
    ctx.lineTo(-12.5, -1);
    ctx.lineTo(-15, 3.5);
    ctx.lineTo(-7, 2.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.82;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-9, -11);
    ctx.lineTo(-17.5, -5.5);
    ctx.moveTo(-4.5, -5);
    ctx.lineTo(-12.5, -1);
    ctx.moveTo(-2, 1);
    ctx.lineTo(-14.5, 3.2);
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.fillRect(-18, -6.2, 2.2, 2.2);
    ctx.restore();
  } else if (archetype === 'caster') {
    // Dual Counter-Rotating Arcane Grimoire Sigils + Orbiting Runestone Shards
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    ctx.strokeStyle = primary;
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 1.25;
    const tilt = -0.3 + Math.sin(worldTime * 2.6 + e.id) * 0.22;
    if (isHellDemonKind) {
      ctx.save();
      ctx.translate(0, -1);
      ctx.rotate(tilt);
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = worldTime * 2.4 + (i * Math.PI) / 3;
        const px = Math.cos(a) * 12.2;
        const py = Math.sin(a) * 4.4;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, -1, 12.2, 4.2, tilt, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (let orb = 0; orb < 2; orb++) {
      const ca = worldTime * 3.8 + orb * Math.PI + e.id;
      const cxOrb = Math.cos(ca) * 12;
      const cyOrb = -1 + Math.sin(ca) * 4.2;
      ctx.fillStyle = orb === 0 ? accent : primary;
      ctx.beginPath();
      ctx.moveTo(cxOrb, cyOrb - 2.5);
      ctx.lineTo(cxOrb + 1.9, cyOrb);
      ctx.lineTo(cxOrb, cyOrb + 2.5);
      ctx.lineTo(cxOrb - 1.9, cyOrb);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (archetype === 'shield_knight' && (e.shieldHp > 0 || (e.blockTimer ?? 0) > 0)) {
    // Extruded 2.5D Spiked Tower-Shield + Pauldron Flare
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    const isBlk = (e.blockTimer ?? 0) > 0;
    ctx.fillStyle = isHellDemonKind ? 'rgba(28, 7, 16, 0.84)' : 'rgba(15, 23, 42, 0.72)';
    ctx.beginPath();
    ctx.moveTo(4, -10.5);
    ctx.lineTo(12.8, -6);
    ctx.lineTo(13.2, 4.5);
    ctx.lineTo(7, 10.5);
    ctx.lineTo(4, 7.5);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = isBlk ? '#fde047' : accent;
    ctx.globalAlpha = isBlk ? 0.94 : 0.8;
    ctx.lineWidth = isBlk ? 2.2 : 1.7;
    ctx.stroke();

    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(7.8, -7);
    ctx.lineTo(7.8, 7);
    ctx.moveTo(5.5, 0);
    ctx.lineTo(11.5, 0);
    ctx.stroke();
    ctx.restore();
  } else if (archetype === 'heavy_blade') {
    // Articulated 2.5D Cleaver / Greatsword swinging dynamically from telegraph into cleave
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    const swingAng = isAttack
      ? -1.1 + atkProg * 2.4
      : isTelegraph
      ? -1.35
      : -0.45 + Math.sin(worldTime * 3.5 + e.id) * 0.08;
    ctx.translate(2, -1);
    ctx.rotate(swingAng);
    ctx.fillStyle = isHellDemonKind ? '#18050d' : '#0f172a';
    ctx.beginPath();
    ctx.moveTo(0, -1.8);
    ctx.lineTo(14.5, -3.2);
    ctx.lineTo(17.5, 0);
    ctx.lineTo(14.5, 2.2);
    ctx.lineTo(0, 1.8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = isAttack || isTelegraph ? accent : primary;
    ctx.globalAlpha = isAttack ? 0.95 : 0.72;
    ctx.lineWidth = isAttack ? 1.8 : 1.3;
    ctx.stroke();
    ctx.restore();
  } else if (archetype === 'stalker') {
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    // Dual extended obsidian/aether wrist-claws + fierce visor flare
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.9;
    ctx.fillRect(3, -5.5, 3.2, 1.5);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.55;
    const extLen = isAttack || e.specialState === 'dashing' ? 16 : isTelegraph ? 12 : 9.5;
    ctx.beginPath();
    ctx.moveTo(4, -3);
    ctx.lineTo(extLen, -0.5);
    ctx.moveTo(4, 1);
    ctx.lineTo(extLen - 1, 4.5);
    ctx.stroke();
    ctx.restore();
  } else if (archetype === 'gunner' || archetype === 'spitter') {
    // Extruded Barrel / Venom Fang Core that flares brightly during telegraph
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(4, -3.2, 7.5, 4.4);
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.25;
    ctx.strokeRect(4, -3.2, 7.5, 4.4);
    if (isTelegraph || isAttack) {
      const chargeR = 2.6 + Math.sin(worldTime * 26) * 1.1;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(11.5, -1 - chargeR);
      ctx.lineTo(11.5 + chargeR, -1);
      ctx.lineTo(11.5, -1 + chargeR);
      ctx.lineTo(11.5 - chargeR, -1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (archetype === 'vaulter') {
    const airborne = Math.abs(e.vy) > 16;
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    ctx.strokeStyle = primary;
    ctx.globalAlpha = airborne ? 0.84 : 0.48;
    ctx.lineWidth = airborne ? 1.9 : 1.2;
    if (isHellDemonKind) {
      const rx = airborne ? 11.5 : 9;
      const ry = airborne ? 4.2 : 2.8;
      ctx.beginPath();
      ctx.moveTo(0, 6.5 - ry);
      ctx.lineTo(rx, 6.5);
      ctx.lineTo(0, 6.5 + ry);
      ctx.lineTo(-rx, 6.5);
      ctx.closePath();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.ellipse(0, 6.5, airborne ? 11 : 8.5, airborne ? 3.8 : 2.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (airborne) {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(-3, 5);
      ctx.lineTo(-11, 12);
      ctx.moveTo(2, 5);
      ctx.lineTo(-6, 13);
      ctx.stroke();
    }
    ctx.restore();
  } else if (archetype === 'archer') {
    ctx.save();
    ctx.globalCompositeOperation = isHellDemonKind ? 'source-over' : 'lighter';
    const pull = isTelegraph ? 4.2 : isAttack ? 0.8 : 2.0;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(12, -2);
    ctx.lineTo(8, 4);
    ctx.stroke();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(10 - pull, -2);
    ctx.lineTo(14.5, -2);
    ctx.stroke();
    ctx.restore();
  } else if (archetype === 'censer') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const swing = Math.sin(worldTime * 5 + e.id) * 3.5;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(9, -6);
    ctx.lineTo(12 + swing, 1);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(12 + swing, -2);
    ctx.lineTo(14.5 + swing, 1);
    ctx.lineTo(12 + swing, 4);
    ctx.lineTo(9.5 + swing, 1);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (archetype === 'whip_knight') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    const wave = Math.sin(worldTime * 11 + e.id) * 4.5;
    ctx.strokeStyle = primary;
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(-6, -2);
    ctx.quadraticCurveTo(-16, 4 + wave, -24, -1 - wave);
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-25, -2.5 - wave, 3.2, 3.2);
    ctx.restore();
  } else if (archetype === 'tendril') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 1.5;
    for (let t = 0; t < 3; t++) {
      const tw = Math.sin(worldTime * 6.5 + t * 1.4 + e.id) * 4.2;
      ctx.beginPath();
      ctx.moveTo(-3, -6 + t * 4);
      ctx.quadraticCurveTo(-13, -12 + t * 4 + tw, -20, -8 + t * 4 - tw);
      ctx.stroke();
    }
    ctx.restore();
  } else if (archetype === 'dual_blade') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const sw = isAttack ? -0.9 + atkProg * 2.1 : -0.35 + Math.sin(worldTime * 5 + e.id) * 0.14;
    ctx.rotate(sw);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.lineTo(17, -1);
    ctx.moveTo(4, 3);
    ctx.lineTo(16, 6);
    ctx.stroke();
    ctx.restore();
  } else if (archetype === 'warlock') {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    for (const side of [-1, 1]) {
      const oy = -4 + Math.sin(worldTime * 6 + side + e.id) * 3.2;
      const ox = side * 13;
      ctx.fillStyle = side === 1 ? primary : accent;
      ctx.beginPath();
      ctx.moveTo(ox, oy - 3.6);
      ctx.lineTo(ox + 2.4, oy);
      ctx.lineTo(ox, oy + 3.6);
      ctx.lineTo(ox - 2.4, oy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (archetype === 'imp') {
    // Jagged dorsal spine crests + pulsing ember chest diamond
    ctx.save();
    ctx.fillStyle = primary;
    ctx.globalAlpha = 0.78;
    for (let sp = 0; sp < 3; sp++) {
      const sy = -5 + sp * 4;
      ctx.beginPath();
      ctx.moveTo(-3, sy - 1.5);
      ctx.lineTo(-7.5, sy);
      ctx.lineTo(-3, sy + 1.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(1, -2.2);
    ctx.lineTo(3, 0);
    ctx.lineTo(1, 2.2);
    ctx.lineTo(-1, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function getBossPalette(kind: Boss['kind'], phase: 1 | 2): { c1: string; c2: string; acc: string } {
  switch (kind) {
    case 'chain_warden':
      return phase === 2
        ? { c1: '#fb923c', c2: '#ef4444', acc: '#fde047' }
        : { c1: '#cbd5e1', c2: '#64748b', acc: '#f97316' };
    case 'ruins_sentinel':
    case 'bramble_fiend':
      return phase === 2
        ? { c1: '#fbbf24', c2: '#f43f5e', acc: '#fef08a' }
        : { c1: '#fbbf24', c2: '#b45309', acc: '#fde047' };
    case 'portal_keeper':
    case 'abyssal_weaver':
      return { c1: '#c084fc', c2: '#6d28d9', acc: '#67e8f9' };
    case 'vorthak_core':
      return phase === 2
        ? { c1: '#22d3ee', c2: '#e879f9', acc: '#ffffff' }
        : { c1: '#c084fc', c2: '#22d3ee', acc: '#f0abfc' };
    case 'yggdrasil':
      return { c1: '#34d399', c2: '#a855f7', acc: '#fde047' };
    case 'chimera':
      return { c1: '#a855f7', c2: '#84cc16', acc: '#f43f5e' };
    case 'timekeeper':
      return { c1: '#fde047', c2: '#38bdf8', acc: '#ffffff' };
    case 'plague_leviathan':
      return { c1: '#a3e635', c2: '#0d9488', acc: '#67e8f9' };
    case 'dread_captain':
      return { c1: '#f43f5e', c2: '#fb923c', acc: '#fde047' };
    case 'sandstone_golem':
      return { c1: '#fbbf24', c2: '#d97706', acc: '#ffffff' };
    case 'brimstone_warden':
      return { c1: '#fb923c', c2: '#ea580c', acc: '#fde047' };
    case 'ash_reaper':
      return { c1: '#d6d3d1', c2: '#78716c', acc: '#f97316' };
    case 'crimson_archfiend':
      return { c1: '#fb7185', c2: '#e11d48', acc: '#fbbf24' };
    case 'void_serpent_lord':
      return { c1: '#c084fc', c2: '#7e22ce', acc: '#f472b6' };
    case 'magma_colossus':
      return { c1: '#fbbf24', c2: '#dc2626', acc: '#f97316' };
    case 'chain_sovereign':
      return { c1: '#94a3b8', c2: '#be123c', acc: '#fb923c' };
    case 'hellforge_titan':
      return { c1: '#fde047', c2: '#d97706', acc: '#ea580c' };
    case 'seraphiel_fallen':
      return { c1: '#e879f9', c2: '#fbbf24', acc: '#c084fc' };
    case 'malgrath_abyssblade':
      return { c1: '#c084fc', c2: '#f43f5e', acc: '#e879f9' };
    case 'drakthar_hydra':
      return { c1: '#f97316', c2: '#dc2626', acc: '#fde047' };
    case 'abyssal_vanguard':
      return { c1: '#c084fc', c2: '#9333ea', acc: '#f43f5e' };
    case 'hell_emperor':
      return { c1: '#fde047', c2: '#f43f5e', acc: '#fb923c' };
    case 'malakor':
    default:
      return { c1: '#fde047', c2: '#38bdf8', acc: '#ffffff' };
  }
}

export function renderBossOverlayHD(
  ctx: CanvasRenderingContext2D,
  b: Boss,
  worldTime: number,
  playerCx: number,
  playerCy: number,
  isHellPhase = false
): void {
  if (b.defeated || b.dying) return;
  const cx = b.x + b.w / 2;
  const cy = b.y + b.h / 2;
  const isHellBoss =
    isHellPhase ||
    b.kind === 'brimstone_warden' ||
    b.kind === 'ash_reaper' ||
    b.kind === 'crimson_archfiend' ||
    b.kind === 'void_serpent_lord' ||
    b.kind === 'magma_colossus' ||
    b.kind === 'chain_sovereign' ||
    b.kind === 'hellforge_titan' ||
    b.kind === 'seraphiel_fallen' ||
    b.kind === 'malgrath_abyssblade' ||
    b.kind === 'drakthar_hydra' ||
    b.kind === 'abyssal_vanguard' ||
    b.kind === 'hell_emperor';
  const { c1, c2, acc: rawAcc } = getBossPalette(b.kind, b.phase);
  const acc = isHellBoss && rawAcc === '#ffffff' ? '#fb923c' : rawAcc;

  ctx.save();

  // 0. Perspective 2.5D Boss Sovereign Ground Seal under boss feet
  ctx.save();
  ctx.globalCompositeOperation = isHellBoss ? 'source-over' : 'lighter';
  ctx.strokeStyle = c1;
  ctx.globalAlpha = b.phase === 2 ? 0.62 : 0.38;
  ctx.lineWidth = 1.5;
  if (isHellBoss) {
    // Sharp octagonal obsidian seal beneath Hell bosses (NO circular ellipse!)
    const rx = b.w * 0.78;
    const ry = 5.4;
    const fy = b.y + b.h - 1;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = worldTime * 1.1 + (i * Math.PI) / 4;
      const px = cx + Math.cos(a) * rx;
      const py = fy + Math.sin(a) * ry;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.ellipse(cx, b.y + b.h - 1, b.w * 0.74, 4.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // 1. State-Driven 2.5D Attack Telegraph & Arcane Octagonal Sigil (NO circular rings in Hell!)
  if (b.state === 'cast' || b.state === 'special' || b.state === 'barrage') {
    ctx.save();
    ctx.globalCompositeOperation = isHellBoss ? 'source-over' : 'lighter';
    ctx.translate(cx, cy);
    ctx.rotate(worldTime * 2.8);
    ctx.strokeStyle = c1;
    ctx.globalAlpha = 0.76;
    ctx.lineWidth = 1.8;
    const rad = b.kind === 'malakor' || b.kind === 'hell_emperor' ? 34 : 27;

    if (!isHellBoss) {
      ctx.beginPath();
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      // Counter-rotating sharp outer diamond rune square
      ctx.save();
      ctx.rotate(-worldTime * 4.2 + Math.PI * 0.25);
      ctx.strokeRect(-rad * 0.78, -rad * 0.78, rad * 1.56, rad * 1.56);
      ctx.restore();
    }

    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rJag = isHellBoss && i % 2 === 0 ? rad * 1.06 : rad * 0.92;
      const px = Math.cos(a) * rJag;
      const py = Math.sin(a) * rJag;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Dash / Charge forward 2.5D shock cone
  if (b.state === 'charge') {
    ctx.save();
    ctx.globalCompositeOperation = isHellBoss ? 'source-over' : 'lighter';
    ctx.strokeStyle = c1;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.moveTo(cx + b.facing * 28, cy);
    ctx.lineTo(cx - b.facing * 12, cy - 17);
    ctx.moveTo(cx + b.facing * 28, cy);
    ctx.lineTo(cx - b.facing * 12, cy + 17);
    ctx.stroke();

    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + b.facing * 32, cy);
    ctx.lineTo(cx - b.facing * 6, cy - 11);
    ctx.moveTo(cx + b.facing * 32, cy);
    ctx.lineTo(cx - b.facing * 6, cy + 11);
    ctx.stroke();
    ctx.restore();
  }

  // 2. Boss-Specific 2.5D Wings / Halos / Crown / Articulated Extruded Weaponry (EVERY Boss Unique!)
  ctx.save();
  ctx.translate(cx, cy);
  if (b.facing === -1) ctx.scale(-1, 1);

  if (b.kind === 'malakor') {
    const isCharging = b.state === 'charge';
    const isCasting = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
    const fanBeat = Math.sin(worldTime * (b.phase === 2 ? 7.8 : 5.6)) * (isCasting ? 0.24 : 0.14);
    const bladeScale = b.phase === 2 ? 1.2 : 1.04;
    ctx.save();
    ctx.globalCompositeOperation = isHellBoss ? 'source-over' : 'lighter';
    // Royal Astral Knight Crest Halo behind helm
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(worldTime * (b.phase === 2 ? 1.8 : 1.0));
    ctx.strokeStyle = '#fde047';
    ctx.globalAlpha = b.phase === 2 ? 0.74 : 0.5;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.stroke();
    for (let ray = 0; ray < 8; ray++) {
      const ra = (ray * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ra) * 14, Math.sin(ra) * 14);
      ctx.lineTo(Math.cos(ra) * 23, Math.sin(ra) * 23);
      ctx.stroke();
    }
    ctx.restore();

    // Sovereign Paladin Floating Greatsword-Pinions arrayed behind cape
    for (let w = 0; w < 3; w++) {
      const baseAng =
        (isCharging ? -0.18 : -0.58) + w * (isCasting ? 0.44 : 0.36) + fanBeat * (w === 0 ? 1 : -0.68);
      ctx.save();
      ctx.translate(-7, -7 + w * 4.5);
      ctx.rotate(baseAng);
      ctx.fillStyle = w === 1 ? '#67e8f9' : w === 0 ? '#fde047' : '#38bdf8';
      ctx.globalAlpha = b.phase === 2 ? 0.76 : 0.6;
      // Sharp armored knight broadsword-pinion silhouette
      ctx.beginPath();
      ctx.moveTo(0, -1.6);
      ctx.lineTo((-32 + w * 3) * bladeScale, (-15 + w * 3.5) * bladeScale);
      ctx.lineTo((-40 + w * 3) * bladeScale, (-18 + w * 4) * bladeScale);
      ctx.lineTo((-28 + w * 2) * bladeScale, (-8 + w * 2) * bladeScale);
      ctx.lineTo(-4, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = isHellBoss ? '#fef08a' : '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo((-38 + w * 3) * bladeScale, (-16 + w * 3.5) * bladeScale);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (b.kind === 'hell_emperor') {
    const isCharging = b.state === 'charge';
    const isCasting = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
    const fanBeat = Math.sin(worldTime * (b.phase === 2 ? 8.2 : 6.0)) * (isCasting ? 0.28 : 0.16);
    const bladeScale = b.phase === 2 ? 1.22 : 1.06;
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    // Jagged Octagonal Abyssal Knight Crown-Seal behind helm (ZERO circular rings, ZERO #ffffff!)
    ctx.save();
    ctx.translate(0, -14);
    ctx.rotate(worldTime * (b.phase === 2 ? 2.0 : 1.15));
    ctx.strokeStyle = '#fb923c';
    ctx.globalAlpha = b.phase === 2 ? 0.78 : 0.56;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? 24 : 16;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Jagged Obsidian Executioner Halberd-Blades arrayed behind armored shoulders
    for (let w = 0; w < 3; w++) {
      const baseAng =
        (isCharging ? -0.18 : -0.62) + w * (isCasting ? 0.45 : 0.36) + fanBeat * (w === 0 ? 1 : -0.72);
      ctx.save();
      ctx.translate(-7, -7 + w * 4.5);
      ctx.rotate(baseAng);
      ctx.fillStyle = w === 1 ? '#e11d48' : w === 0 ? '#fde047' : '#9f1239';
      ctx.globalAlpha = b.phase === 2 ? 0.82 : 0.64;
      ctx.beginPath();
      ctx.moveTo(0, -2);
      ctx.lineTo((-33 + w * 3) * bladeScale, (-15 + w * 3.5) * bladeScale);
      ctx.lineTo((-42 + w * 3) * bladeScale, (-19 + w * 4) * bladeScale);
      ctx.lineTo((-27 + w * 2) * bladeScale, (-6 + w * 2) * bladeScale);
      ctx.lineTo(-5, 3.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo((-39 + w * 3) * bladeScale, (-17 + w * 3.5) * bladeScale);
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (b.kind === 'abyssal_vanguard') {
    const isCasting = b.state === 'cast' || b.state === 'special' || b.state === 'barrage';
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    // Abyssal Violet Flame Crown-Sigil behind horned helm
    ctx.save();
    ctx.translate(0, -16);
    ctx.rotate(worldTime * (b.phase === 2 ? -2.2 : -1.2));
    ctx.strokeStyle = b.phase === 2 ? '#f43f5e' : '#c084fc';
    ctx.globalAlpha = b.phase === 2 ? 0.8 : 0.56;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4;
      const rr = i % 2 === 0 ? 25 : 15;
      const px = Math.cos(a) * rr;
      const py = Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Jagged Obsidian-Violet Dorsal Flame Spires pulsing behind shoulders
    for (let s = -1; s <= 1; s += 2) {
      const flicker = Math.sin(worldTime * 11 + s * 1.4) * (isCasting ? 4.5 : 2.5);
      ctx.fillStyle = b.phase === 2 ? '#a855f7' : '#7e22ce';
      ctx.globalAlpha = b.phase === 2 ? 0.72 : 0.52;
      ctx.beginPath();
      ctx.moveTo(s * 10, -8);
      ctx.lineTo(s * 24, -28 - flicker);
      ctx.lineTo(s * 29, -15);
      ctx.lineTo(s * 17, 2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.kind === 'timekeeper') {
    // Interlocking Dual Clockwork Gear Cogwheels + Sweeping Chrono Hands
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.68)';
    ctx.lineWidth = 1.8;
    const teeth = 8;
    for (let g = 0; g < 2; g++) {
      ctx.save();
      ctx.translate(g === 0 ? 0 : -15, g === 0 ? -2 : 8);
      ctx.rotate(worldTime * (g === 0 ? 1.5 : -2.6));
      const rIn = g === 0 ? 22 : 11;
      const rOut = g === 0 ? 27.5 : 14.5;
      ctx.strokeStyle = g === 0 ? '#fde047' : '#38bdf8';
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const a = (i * Math.PI) / teeth;
        const rr = i % 2 === 0 ? rOut : rIn;
        const px = Math.cos(a) * rr;
        const py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.0;
    const minAng = worldTime * 5.4;
    const hrAng = worldTime * 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(Math.cos(minAng) * 28, -2 + Math.sin(minAng) * 28);
    ctx.moveTo(0, -2);
    ctx.lineTo(Math.cos(hrAng) * 16, -2 + Math.sin(hrAng) * 16);
    ctx.stroke();
    ctx.restore();
  } else if (b.kind === 'sandstone_golem') {
    const hover = Math.sin(worldTime * 3.8) * 2.5;
    ctx.save();
    for (const sx of [-22, 18]) {
      ctx.fillStyle = '#090d1a';
      ctx.fillRect(sx, -16 + hover, 5, 16);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(sx + 0.5, -17 + hover, 4.5, 15);
      ctx.fillStyle = isHellBoss ? '#fde047' : '#2dd4bf';
      ctx.fillRect(sx + 1.5, -14 + hover, 1.5, 9);
    }
    ctx.restore();
  } else if (b.kind === 'bramble_fiend') {
    // Snapping thorn-fangs & drifting poison spores
    ctx.save();
    ctx.strokeStyle = b.phase === 2 ? '#fb923c' : '#4ade80';
    ctx.lineWidth = 2.2;
    for (let v = -1; v <= 1; v += 2) {
      const sway = Math.sin(worldTime * 5.2 + v) * 6;
      ctx.beginPath();
      ctx.moveTo(-6, 8);
      ctx.lineTo(-20, v * 12 + sway);
      ctx.lineTo(-33, v * 7 - sway);
      ctx.stroke();
    }
    for (let sp = 0; sp < 4; sp++) {
      const a = worldTime * 2.8 + (sp * Math.PI) / 2;
      ctx.fillStyle = sp % 2 === 0 ? '#a3e635' : '#a855f7';
      ctx.fillRect(Math.cos(a) * 24 - 1.5, Math.sin(a) * 14 - 1.5, 3, 3);
    }
    ctx.restore();
  } else if (b.kind === 'yggdrasil') {
    // Lush swaying Elder canopy branches & floating spirit blossom diamond motes
    ctx.save();
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 2.2;
    for (const s of [-1, 1]) {
      const sway = Math.sin(worldTime * 2.6 + s) * 4;
      ctx.beginPath();
      ctx.moveTo(s * 8, -14);
      ctx.quadraticCurveTo(s * 24, -20 + sway, s * 33, -8 - sway);
      ctx.stroke();
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(s * 31 - 2, -10 - sway, 4, 4);
    }
    ctx.restore();
  } else if (b.kind === 'chain_warden') {
    // Heavy Swinging Iron Spiked Flails & Snapping Chains
    ctx.save();
    ctx.strokeStyle = b.phase === 2 ? '#fb923c' : '#94a3b8';
    ctx.setLineDash([4, 2]);
    ctx.lineWidth = 2.2;
    for (const side of [-1, 1]) {
      const sw = Math.sin(worldTime * 5.2 + side) * 7;
      const ex = side * 25 + sw;
      const ey = 16;
      ctx.beginPath();
      ctx.moveTo(side * 12, -10);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 5);
      ctx.lineTo(ex + 5, ey);
      ctx.lineTo(ex, ey + 5);
      ctx.lineTo(ex - 5, ey);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = b.phase === 2 ? '#fde047' : '#f97316';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.setLineDash([4, 2]);
      ctx.strokeStyle = b.phase === 2 ? '#fb923c' : '#94a3b8';
      ctx.lineWidth = 2.2;
    }
    ctx.setLineDash([]);
    ctx.restore();
  } else if (b.kind === 'ruins_sentinel') {
    // Floating carved sandstone hieroglyph tablets + solar eye pulse ticks
    ctx.save();
    for (let t = 0; t < 4; t++) {
      const a = worldTime * 1.9 + (t * Math.PI) / 2;
      const tx = Math.cos(a) * 28;
      const ty = -2 + Math.sin(a) * 13;
      ctx.fillStyle = '#92400e';
      ctx.fillRect(tx - 3, ty - 5, 6, 10);
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(tx - 1, ty - 2, 2, 4);
    }
    ctx.restore();
  } else if (b.kind === 'vorthak_core') {
    // Cyan chest reactor lock-on ring + orbiting magenta core nodes
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(0, -10, 14 + Math.sin(worldTime * 6) * 2, 0, Math.PI * 2);
    ctx.stroke();
    for (let p = 0; p < 4; p++) {
      const a = worldTime * 2.7 + (p * Math.PI) / 2;
      const px = Math.cos(a) * 32;
      const py = -4 + Math.sin(a) * 16;
      ctx.fillStyle = p % 2 === 0 ? '#e879f9' : '#22d3ee';
      ctx.beginPath();
      ctx.moveTo(px, py - 5.5);
      ctx.lineTo(px + 3.6, py);
      ctx.lineTo(px, py + 5.5);
      ctx.lineTo(px - 3.6, py);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'abyssal_weaver') {
    // 6 Articulated Jointed Arachnid Legs + Radial Silk Filaments
    ctx.save();
    for (let s = 0; s < 6; s++) {
      const side = s < 3 ? -1 : 1;
      const idx = s % 3;
      const step = Math.sin(worldTime * 7.5 + s * 1.3) * 4.5;
      const kx = side * (16 + idx * 5);
      const ky = -12 + idx * 9 + step * 0.5;
      const fx = side * (25 + idx * 4);
      const fy = -2 + idx * 10 - step;
      ctx.strokeStyle = '#6d28d9';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(side * 6, -4 + idx * 5);
      ctx.lineTo(kx, ky);
      ctx.lineTo(fx, fy);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.fillStyle = idx % 2 === 0 ? '#e879f9' : '#38bdf8';
      ctx.fillRect(fx - 1.5, fy - 1.5, 3, 3);
    }
    ctx.restore();
  } else if (b.kind === 'portal_keeper') {
    // Counter-rotating dimensional diamond singularity gateway
    ctx.save();
    ctx.rotate(worldTime * 2.2);
    ctx.strokeStyle = '#e879f9';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.7;
    ctx.strokeRect(-23, -23, 46, 46);
    ctx.rotate(Math.PI * 0.25);
    ctx.strokeStyle = '#67e8f9';
    ctx.strokeRect(-18, -18, 36, 36);
    ctx.restore();
  } else if (b.kind === 'chimera') {
    // Twin plasma & amethyst wing-tail tendrils
    ctx.save();
    ctx.strokeStyle = b.phase === 2 ? '#f43f5e' : '#d946ef';
    ctx.lineWidth = 2.3;
    for (let t = 0; t < 3; t++) {
      const wave = Math.sin(worldTime * 5.6 + t * 1.4) * 6;
      ctx.beginPath();
      ctx.moveTo(-10, -4 + t * 6);
      ctx.quadraticCurveTo(-24, -8 + t * 7 + wave, -34, -2 + t * 8 - wave);
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.kind === 'plague_leviathan') {
    // Rising corrosive venom diamonds & undulating sea-gill fins
    ctx.save();
    for (let g = 0; g < 5; g++) {
      const wp = (worldTime * 1.6 + g * 0.2) % 1;
      const gx = -18 + g * 9 + Math.sin(worldTime * 5 + g) * 3;
      const gy = 8 - wp * 28;
      ctx.fillStyle = g % 2 === 0 ? '#4ade80' : '#e879f9';
      ctx.globalAlpha = 1 - wp;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 3);
      ctx.lineTo(gx + 2.5, gy);
      ctx.lineTo(gx, gy + 3);
      ctx.lineTo(gx - 2.5, gy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'dread_captain') {
    // Spectral crimson admiral cloak + spinning broadside powder sparks
    ctx.save();
    ctx.fillStyle = 'rgba(225, 29, 72, 0.5)';
    const flap = Math.sin(worldTime * 7.2) * 5.5;
    ctx.beginPath();
    ctx.moveTo(-6, -12);
    ctx.lineTo(-32, -4 + flap);
    ctx.lineTo(-25, 14 - flap * 0.5);
    ctx.lineTo(-6, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.fillRect(-19, -5 + flap * 0.5, 3, 3);
    ctx.restore();
  } else if (b.kind === 'ash_reaper') {
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const a = worldTime * 3.6 + (i * Math.PI * 2) / 3;
      const sx = Math.cos(a) * (25 + i * 3);
      const sy = 1 + Math.sin(a) * 14;
      ctx.fillStyle = i === 0 ? '#f43f5e' : '#fb923c';
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(sx, sy - 6.5);
      ctx.lineTo(sx + 4, sy);
      ctx.lineTo(sx, sy + 6.5);
      ctx.lineTo(sx - 2, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'crimson_archfiend') {
    // Twin articulated razor demon wings with bone edges & magma membrane
    const beat = Math.sin(worldTime * 8.2) * 0.3;
    ctx.save();
    for (const s of [-1, 1]) {
      ctx.save();
      ctx.translate(-4, -7);
      ctx.rotate(s * (0.48 + beat));
      ctx.fillStyle = s === 1 ? 'rgba(159, 18, 57, 0.78)' : 'rgba(234, 88, 12, 0.68)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-22, -24 * s);
      ctx.lineTo(-40, -18 * s);
      ctx.lineTo(-28, -5 * s);
      ctx.lineTo(-34, 4 * s);
      ctx.lineTo(-14, 3 * s);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = s === 1 ? '#fb7185' : '#fde047';
      ctx.lineWidth = 1.35;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (b.kind === 'chain_sovereign') {
    ctx.save();
    ctx.translate(0, -4);
    ctx.rotate(worldTime * (b.phase === 2 ? 2.6 : 1.5));
    ctx.strokeStyle = '#94a3b8';
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 8; i++) {
      const a = (i * Math.PI) / 4;
      const px = Math.cos(a) * 29;
      const py = Math.sin(a) * 29;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.fillStyle = '#f97316';
    for (let t = 0; t < 8; t++) {
      const ta = (t * Math.PI) / 4;
      ctx.fillRect(Math.cos(ta) * 31 - 2.4, Math.sin(ta) * 31 - 2.4, 4.8, 4.8);
    }
    ctx.restore();
  } else if (b.kind === 'hellforge_titan') {
    // Roaring brass blast-furnace twin exhaust plumes & anvil heat sparks
    ctx.save();
    for (const side of [-1, 1]) {
      const plume = (worldTime * 2.4 + (side > 0 ? 0.5 : 0)) % 1;
      ctx.fillStyle = plume < 0.5 ? '#fde047' : '#f97316';
      ctx.globalAlpha = 1 - plume;
      const px = side * 18;
      const py = -16 - plume * 24;
      ctx.beginPath();
      ctx.moveTo(px - 3.8, py + 4.5);
      ctx.lineTo(px, py - 5.5);
      ctx.lineTo(px + 3.8, py + 4.5);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'void_serpent_lord') {
    // Counter-rotating diamond abyssal fang runes
    ctx.save();
    ctx.strokeStyle = '#c084fc';
    ctx.globalAlpha = 0.74;
    ctx.lineWidth = 1.7;
    for (let i = 0; i < 2; i++) {
      ctx.save();
      ctx.translate(0, -2);
      ctx.rotate((i === 0 ? 1 : -1) * worldTime * 2.2);
      const rx = 29 - i * 4;
      const ry = 11.5 + i * 3;
      ctx.beginPath();
      ctx.moveTo(0, -ry);
      ctx.lineTo(rx, 0);
      ctx.lineTo(0, ry);
      ctx.lineTo(-rx, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  } else if (b.kind === 'seraphiel_fallen') {
    // Orbiting obsidian-violet flame diamonds & arcane sparks complementing articulated 6-wing rig
    ctx.save();
    for (let s = 0; s < 4; s++) {
      const a = worldTime * 3.1 + (s * Math.PI) / 2;
      const sx = Math.cos(a) * 32;
      const sy = -10 + Math.sin(a) * 14;
      const fl = Math.sin(worldTime * 14 + s) * 2.0;
      ctx.fillStyle = s % 2 === 0 ? '#e879f9' : '#c084fc';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 5.5 + fl);
      ctx.lineTo(sx + 3.4, sy);
      ctx.lineTo(sx, sy + 5.5);
      ctx.lineTo(sx - 3.4, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'magma_colossus') {
    // Orbiting volcanic basalt boulders trailing molten sparks
    ctx.save();
    for (let bIdx = 0; bIdx < 4; bIdx++) {
      const a = worldTime * 1.8 + (bIdx * Math.PI) / 2;
      const bx = Math.cos(a) * 31;
      const by = -4 + Math.sin(a) * 14.5;
      ctx.fillStyle = '#451a03';
      ctx.fillRect(bx - 3.8, by - 3.8, 7.6, 7.6);
      ctx.fillStyle = '#f97316';
      ctx.fillRect(bx - 1.6, by - 1.6, 3.2, 3.2);
    }
    ctx.restore();
  } else if (b.kind === 'drakthar_hydra') {
    // Rising 3-head inferno embers & molten sparks complementing articulated bat-wing hydra rig
    ctx.save();
    for (let f = 0; f < 6; f++) {
      const ang = -Math.PI * 0.88 + (f / 5) * Math.PI * 0.76;
      const dist = 35 + Math.sin(worldTime * 8.5 + f * 1.3) * 4.5;
      const fx = Math.cos(ang) * dist;
      const fy = -10 + Math.sin(ang) * dist;
      ctx.fillStyle = f % 2 === 0 ? 'rgba(249, 115, 22, 0.84)' : 'rgba(253, 224, 71, 0.76)';
      ctx.beginPath();
      ctx.moveTo(fx - 3.6, fy + 3.8);
      ctx.lineTo(fx, fy - 7.8);
      ctx.lineTo(fx + 3.6, fy + 3.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  } else if (b.kind === 'brimstone_warden') {
    // Molten anvil-heat diamond shockwaves & bull-horn forge embers
    ctx.save();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 1.7;
    for (let s = 0; s < 2; s++) {
      const pulse = 19 + ((worldTime * 18 + s * 11) % 16);
      ctx.globalAlpha = Math.max(0.1, 1 - (pulse - 19) / 16);
      ctx.beginPath();
      ctx.moveTo(0, -pulse * 0.65);
      ctx.lineTo(pulse, 0);
      ctx.lineTo(0, pulse * 0.65);
      ctx.lineTo(-pulse, 0);
      ctx.closePath();
      ctx.stroke();
    }
    ctx.restore();
  } else if (b.kind === 'malgrath_abyssblade') {
    // Orbiting amethyst greatsword shards & abyssal crescent flare
    ctx.save();
    for (let s = 0; s < 5; s++) {
      const a = worldTime * 2.6 + (s * Math.PI * 2) / 5;
      const sx = Math.cos(a) * 32;
      const sy = -4 + Math.sin(a) * 15;
      ctx.fillStyle = s % 2 === 0 ? '#a855f7' : '#f43f5e';
      ctx.beginPath();
      ctx.moveTo(sx, sy - 7.5);
      ctx.lineTo(sx + 3.8, sy);
      ctx.lineTo(sx, sy + 7.5);
      ctx.lineTo(sx - 3.8, sy);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  ctx.restore();

  // Armor-Broken / Staggered Core Fracture Lines across Boss
  if ((b.staggerTimer ?? 0) > 0) {
    ctx.save();
    ctx.globalCompositeOperation = isHellBoss ? 'source-over' : 'lighter';
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.65;
    ctx.globalAlpha = 0.85;
    for (let cr = 0; cr < 5; cr++) {
      const ca = worldTime * 2 + (cr * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(ca) * 14, cy + Math.sin(ca) * 14);
      ctx.lineTo(cx + Math.cos(ca + 0.25) * 24, cy + Math.sin(ca + 0.25) * 22);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Perspective 2.5D Orbiting Elemental Blades with depth scaling (distinct shapes per boss archetype)
  const orbCount =
    b.kind === 'malakor' || b.kind === 'hell_emperor'
      ? b.phase === 2
        ? 8
        : 6
      : b.kind === 'abyssal_vanguard'
      ? b.phase === 2
        ? 6
        : 4
      : b.phase === 2
      ? 5
      : 3;
  const radX =
    b.kind === 'malakor' || b.kind === 'hell_emperor' || b.kind === 'abyssal_vanguard'
      ? b.phase === 2
        ? 34
        : 30
      : b.phase === 2
      ? 25
      : 21;
  const radY =
    b.kind === 'malakor' || b.kind === 'hell_emperor' || b.kind === 'abyssal_vanguard'
      ? b.phase === 2
        ? 24
        : 21
      : b.phase === 2
      ? 17
      : 14;
  ctx.save();
  for (let i = 0; i < orbCount; i++) {
    const ang = worldTime * (b.phase === 2 ? 4.2 : 2.6) + (i * Math.PI * 2) / orbCount;
    const rx = cx + Math.cos(ang) * radX;
    const ry = cy + Math.sin(ang) * radY;
    const depthScale =
      (b.kind === 'malakor' || b.kind === 'hell_emperor' || b.kind === 'abyssal_vanguard' ? 0.92 : 0.8) + 0.25 * Math.sin(ang);
    const aimAngle =
      (b.kind === 'malakor' || b.kind === 'hell_emperor' || b.kind === 'abyssal_vanguard') &&
      (b.state === 'cast' || b.state === 'special')
        ? Math.atan2(playerCy - ry, playerCx - rx) + Math.PI * 0.5
        : ang + Math.PI * 0.5;

    ctx.save();
    ctx.translate(rx, ry);
    ctx.scale(depthScale, depthScale);
    ctx.rotate(aimAngle);
    ctx.fillStyle = '#090d1a';
    ctx.beginPath();
    if (b.kind === 'malakor') {
      // Seraphic feather-blade
      ctx.moveTo(0, -6.4);
      ctx.lineTo(2.4, -1);
      ctx.lineTo(0, 5.2);
      ctx.lineTo(-2.4, -1);
    } else if (isHellBoss) {
      // Barbed obsidian chasm fang
      ctx.moveTo(0, -6.2);
      ctx.lineTo(3.1, 1.4);
      ctx.lineTo(0, 3.8);
      ctx.lineTo(-3.1, 1.4);
    } else {
      ctx.moveTo(0, -5.8);
      ctx.lineTo(2.6, 1);
      ctx.lineTo(0, 4.4);
      ctx.lineTo(-2.6, 1);
    }
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = i % 2 === 0 ? c1 : c2;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(1.7, 0.8);
    ctx.lineTo(0, 3.3);
    ctx.lineTo(-1.7, 0.8);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = acc;
    ctx.fillRect(-0.5, -3.2, 1, 4.6);
    ctx.restore();
  }
  ctx.restore();

  ctx.restore();
}

export function renderCombatBeamsHD(
  ctx: CanvasRenderingContext2D,
  beams: CombatBeam[],
  worldTime: number
): void {
  if (beams.length === 0) return;

  ctx.save();

  const drawBeamGlint = (gx: number, gy: number, sz: number, col1: string, col2: string) => {
    ctx.fillStyle = col1;
    ctx.beginPath();
    ctx.moveTo(gx, gy - sz);
    ctx.lineTo(gx + sz * 0.24, gy - sz * 0.24);
    ctx.lineTo(gx + sz, gy);
    ctx.lineTo(gx + sz * 0.24, gy + sz * 0.24);
    ctx.lineTo(gx, gy + sz);
    ctx.lineTo(gx - sz * 0.24, gy + sz * 0.24);
    ctx.lineTo(gx - sz, gy);
    ctx.lineTo(gx - sz * 0.24, gy - sz * 0.24);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = col2;
    ctx.beginPath();
    ctx.moveTo(gx, gy - sz * 0.45);
    ctx.lineTo(gx + sz * 0.45, gy);
    ctx.lineTo(gx, gy + sz * 0.45);
    ctx.lineTo(gx - sz * 0.45, gy);
    ctx.closePath();
    ctx.fill();
  };

  for (const bm of beams) {
    const isDarkBeam = Boolean(bm.coreColor);
    const coreStroke = bm.coreColor ?? '#ffffff';
    ctx.globalCompositeOperation = isDarkBeam ? 'source-over' : 'lighter';
    const t = Math.max(0, Math.min(1, bm.life / Math.max(0.01, bm.maxLife)));
    ctx.globalAlpha = t;

    if (bm.kind === 'lightning') {
      const dx = bm.x2 - bm.x1;
      const dy = bm.y2 - bm.y1;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / dist;
      const ny = dx / dist;
      const segs = 7;
      let forkX = bm.x1 + dx * 0.45;
      let forkY = bm.y1 + dy * 0.45;

      // Multi-stop Chromatic 2.5D Lightning Gradient
      const lGrad = ctx.createLinearGradient(bm.x1, bm.y1, bm.x2, bm.y2);
      lGrad.addColorStop(0, bm.color);
      lGrad.addColorStop(0.5, bm.accent);
      lGrad.addColorStop(1, isDarkBeam ? '#fde047' : '#e879f9');
      ctx.strokeStyle = lGrad;
      ctx.lineWidth = bm.width * 1.65;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      for (let i = 1; i < segs; i++) {
        const f = i / segs;
        const jit = Math.sin(bm.id * 13 + i * 7 + worldTime * 42) * 6.5;
        const px = bm.x1 + dx * f + nx * jit;
        const py = bm.y1 + dy * f + ny * jit;
        if (i === 3) {
          forkX = px;
          forkY = py;
        }
        ctx.lineTo(px, py);
      }
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      ctx.strokeStyle = coreStroke;
      ctx.lineWidth = bm.width * 0.52;
      ctx.stroke();

      // Secondary forked arc branch mid-bolt
      ctx.strokeStyle = bm.accent;
      ctx.lineWidth = Math.max(1.0, bm.width * 0.46);
      const branchSide = bm.id % 2 === 0 ? 1 : -1;
      ctx.beginPath();
      ctx.moveTo(forkX, forkY);
      ctx.lineTo(
        forkX + dx * 0.16 + nx * branchSide * 11,
        forkY + dy * 0.16 + ny * branchSide * 11
      );
      ctx.lineTo(
        forkX + dx * 0.3 + nx * branchSide * 18,
        forkY + dy * 0.3 + ny * branchSide * 18
      );
      ctx.stroke();

      // Star-glint at bolt strike point + 2.5D ground ripple
      drawBeamGlint(bm.x2, bm.y2, Math.max(4.5, bm.width * 1.4) * t, bm.accent, coreStroke);
      ctx.strokeStyle = bm.color;
      ctx.lineWidth = 1.6;
      const impR = 9.5 * (1.25 - t * 0.4);
      if (isDarkBeam) {
        ctx.beginPath();
        ctx.moveTo(bm.x2, bm.y2 + 4 - 3.6);
        ctx.lineTo(bm.x2 + impR, bm.y2 + 4);
        ctx.lineTo(bm.x2, bm.y2 + 4 + 3.6);
        ctx.lineTo(bm.x2 - impR, bm.y2 + 4);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.ellipse(bm.x2, bm.y2 + 4, impR, 3.2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (bm.kind === 'sky_beam') {
      const w = bm.width * (0.58 + 0.56 * t);
      const grad = ctx.createLinearGradient(bm.x1 - w * 1.2, bm.y1, bm.x1 + w * 1.2, bm.y1);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.25, bm.color);
      grad.addColorStop(0.5, bm.accent);
      grad.addColorStop(0.75, isDarkBeam ? '#c084fc' : '#67e8f9');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(bm.x1 - w * 1.2, bm.y1, w * 2.4, bm.y2 - bm.y1);

      ctx.fillStyle = coreStroke;
      ctx.fillRect(bm.x1 - w * 0.28, bm.y1, w * 0.56, bm.y2 - bm.y1);

      // Pulsing vertical curl ribbon inside sky_beam
      ctx.strokeStyle = bm.accent;
      ctx.lineWidth = Math.max(1.2, w * 0.18);
      ctx.beginPath();
      const segs = 8;
      for (let s = 0; s <= segs; s++) {
        const sy = bm.y1 + ((bm.y2 - bm.y1) * s) / segs;
        const sx = bm.x1 + Math.sin(worldTime * 22 + s * 1.15 + bm.id) * w * 0.45;
        if (s === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      drawBeamGlint(bm.x1, bm.y2 - 2, Math.max(6, w * 0.9) * t, bm.accent, coreStroke);

      // Double 2.5D Ground Impact Perspective Crests (jagged diamond seals for dark beams)
      if (isDarkBeam) {
        ctx.strokeStyle = bm.accent;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y2 - 5.6);
        ctx.lineTo(bm.x1 + w * 1.75, bm.y2);
        ctx.lineTo(bm.x1, bm.y2 + 5.6);
        ctx.lineTo(bm.x1 - w * 1.75, bm.y2);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = coreStroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.moveTo(bm.x1, bm.y2 - 3);
        ctx.lineTo(bm.x1 + w * 0.95, bm.y2);
        ctx.lineTo(bm.x1, bm.y2 + 3);
        ctx.lineTo(bm.x1 - w * 0.95, bm.y2);
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeStyle = bm.accent;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.ellipse(bm.x1, bm.y2, w * 1.7, 5.4, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = coreStroke;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.ellipse(bm.x1, bm.y2, w * 0.95, 2.9, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (bm.kind === 'drain_tether') {
      const tGrad = ctx.createLinearGradient(bm.x1, bm.y1, bm.x2, bm.y2);
      tGrad.addColorStop(0, bm.color);
      tGrad.addColorStop(0.5, bm.accent);
      tGrad.addColorStop(1, isDarkBeam ? '#f43f5e' : '#67e8f9');
      ctx.strokeStyle = tGrad;
      ctx.lineWidth = bm.width * 1.35;
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      const midX = (bm.x1 + bm.x2) / 2;
      const midY = (bm.y1 + bm.y2) / 2 - 15;
      ctx.quadraticCurveTo(midX, midY, bm.x2, bm.y2);
      ctx.stroke();
      ctx.strokeStyle = coreStroke;
      ctx.lineWidth = bm.width * 0.45;
      ctx.stroke();

      // Animated siphon energy beads flowing along Bezier tether
      for (let bIdx = 0; bIdx < 5; bIdx++) {
        const u = (worldTime * 3.4 + bIdx * 0.2 + bm.id * 0.13) % 1;
        const inv = 1 - u;
        const bx = inv * inv * bm.x1 + 2 * inv * u * midX + u * u * bm.x2;
        const by = inv * inv * bm.y1 + 2 * inv * u * midY + u * u * bm.y2;
        const br = Math.max(1.5, bm.width * 0.72);
        drawBeamGlint(bx, by, br * 1.4, bIdx % 2 === 0 ? bm.accent : bm.color, coreStroke);
      }
    } else if (bm.kind === 'echo_slash') {
      const r = bm.width * (1.28 - t * 0.35);
      for (const slope of [0.72, -0.72]) {
        ctx.save();
        ctx.translate(bm.x1, bm.y1);
        ctx.rotate(Math.atan2(slope, 1));
        const eGrad = ctx.createLinearGradient(-r * 1.2, 0, r * 1.2, 0);
        eGrad.addColorStop(0, bm.color);
        eGrad.addColorStop(0.5, bm.accent);
        eGrad.addColorStop(1, isDarkBeam ? '#c084fc' : '#e879f9');
        ctx.fillStyle = eGrad;
        ctx.beginPath();
        ctx.moveTo(-r * 1.22, 0);
        ctx.lineTo(0, -3.0);
        ctx.lineTo(r * 1.22, 0);
        ctx.lineTo(0, 3.0);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = coreStroke;
        ctx.beginPath();
        ctx.moveTo(-r * 0.9, 0);
        ctx.lineTo(0, -1.15);
        ctx.lineTo(r * 0.9, 0);
        ctx.lineTo(0, 1.15);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      drawBeamGlint(bm.x1, bm.y1, r * 0.36, bm.accent, coreStroke);
    } else if (bm.kind === 'nova_ring' || bm.kind === 'vortex_pull') {
      const maxR = bm.width;
      const curR = bm.kind === 'vortex_pull' ? maxR * t : maxR * (1 - t * 0.68);
      if (isDarkBeam) {
        // Dark Abyssal Octagonal Shockwave + Counter-rotating Diamond Frame (ZERO circular ellipses!)
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 2.8 * t + 0.8;
        ctx.beginPath();
        for (let i = 0; i <= 8; i++) {
          const a = worldTime * 3.2 + (i * Math.PI) / 4;
          const jag = i % 2 === 0 ? 1.08 : 0.86;
          const px = bm.x1 + Math.cos(a) * curR * jag;
          const py = bm.y1 + Math.sin(a) * curR * 0.48 * jag;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = bm.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 4; i++) {
          const a = -worldTime * 4.5 + (i * Math.PI) / 2;
          const px = bm.x1 + Math.cos(a) * curR * 0.72;
          const py = bm.y1 + Math.sin(a) * curR * 0.36;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();

        for (let i = 0; i < 4; i++) {
          const a = worldTime * 3.2 + (i * Math.PI) / 2;
          drawBeamGlint(bm.x1 + Math.cos(a) * curR, bm.y1 + Math.sin(a) * curR * 0.48, 3.4 * t, bm.accent, '#fde047');
        }
      } else {
        ctx.strokeStyle = bm.color;
        ctx.lineWidth = 2.8 * t + 0.8;
        ctx.beginPath();
        ctx.ellipse(bm.x1, bm.y1, curR, curR * 0.45, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = bm.accent;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(bm.x1, bm.y1, curR * 0.72, worldTime * 5, worldTime * 5 + Math.PI * 1.4);
        ctx.stroke();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(bm.x1, bm.y1, curR * 0.52, curR * 0.24, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (bm.kind === 'meteor') {
      const mGrad = ctx.createLinearGradient(bm.x1, bm.y1, bm.x2, bm.y2);
      mGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
      mGrad.addColorStop(0.35, isDarkBeam ? '#c084fc' : '#67e8f9');
      mGrad.addColorStop(0.65, bm.color);
      mGrad.addColorStop(1, bm.accent);
      ctx.strokeStyle = mGrad;
      ctx.lineWidth = bm.width * 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(bm.x1, bm.y1);
      ctx.lineTo(bm.x2, bm.y2);
      ctx.stroke();

      ctx.strokeStyle = coreStroke;
      ctx.lineWidth = Math.max(1.1, bm.width * 0.5);
      ctx.stroke();

      drawBeamGlint(bm.x2, bm.y2, bm.width * 1.45, bm.accent, coreStroke);
    }
  }

  ctx.restore();
}
