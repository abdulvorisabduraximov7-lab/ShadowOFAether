import {
  getAssetDemonSpec,
  getLoadedDemonAsset,
  isAssetDemonKind,
  type AssetDemonVisualSpec,
  type DemonPartRole,
  type DemonPartSlice,
  type LoadedDemonAsset,
} from './demonAssetSprites';
import { render3DCrystalParticle } from './objects3d';
import { getExtrudedSprite25D, getSmoothHdSprite, getTintedSpriteSilhouette } from './spriteExtrude25d';
import { getEnemySprite } from './sprites';
import type { Enemy, EnemyKind } from './types';

interface PartTransform {
  rot: number;
  dx: number;
  dy: number;
  sx: number;
  sy: number;
}

const partTintCache = new WeakMap<HTMLCanvasElement, Map<string, HTMLCanvasElement>>();

function getPartTintCanvas(src: HTMLCanvasElement, color: string): HTMLCanvasElement {
  let byColor = partTintCache.get(src);
  if (!byColor) {
    byColor = new Map<string, HTMLCanvasElement>();
    partTintCache.set(src, byColor);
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

function computeDemonPartTransform(
  spec: AssetDemonVisualSpec,
  part: DemonPartSlice,
  state: {
    t: number;
    id: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    walkPhase: number;
    moving: boolean;
    isAtk: boolean;
    atkProg: number;
    isTelegraph: boolean;
    isPreShoot: boolean;
    isDiving: boolean;
    isDashing: boolean;
    isHurt: boolean;
    isStaggered: boolean;
    isBlock: boolean;
    drawW: number;
    drawH: number;
  }
): PartTransform {
  const {
    t,
    id,
    vx,
    vy,
    facing,
    walkPhase,
    moving,
    isAtk,
    atkProg,
    isTelegraph,
    isPreShoot,
    isDiving,
    isDashing,
    isHurt,
    isStaggered,
    isBlock,
  } = state;

  const role: DemonPartRole = part.role;
  const skill = spec.skillType;
  const breath = Math.sin(t * 4.2 + id * 0.7);
  const atkPulse = isAtk ? Math.sin(atkProg * Math.PI) : 0;
  // Two-stage expressive attack curve: snappy coil back (0..0.22) -> explosive strike (0.22..0.72) -> follow-through
  const windFrac = isAtk ? Math.min(1, atkProg / 0.22) : 0;
  const rawStrike = isAtk && atkProg > 0.22 ? Math.min(1, (atkProg - 0.22) / 0.5) : 0;
  const strikeEase = 1 - Math.pow(1 - rawStrike, 2.35);
  const settle = isAtk && atkProg > 0.72 ? (atkProg - 0.72) / 0.28 : 0;
  const walkSw = moving && !spec.isFloater && Math.abs(vx) > 6 ? walkPhase : breath * 0.24;

  let rot = 0;
  let dx = 0;
  let dy = 0;
  let sx = 1;
  let sy = 1;

  if (role === 'wing_front' || role === 'wing_back') {
    if (
      (skill === 'plague_alchemy' || skill === 'monarch_necromancy' || skill === 'ashen_ember_blade') &&
      role === 'wing_back'
    ) {
      const flutter = Math.sin(t * (skill === 'monarch_necromancy' ? 6.4 : 7.8) + id) * 0.18;
      const drag = Math.max(-0.32, Math.min(0.32, -(vx * facing) / 200));
      rot = flutter + drag + (isAtk || isDashing ? -0.28 * atkPulse : isTelegraph ? 0.16 : 0);
      sx = 0.95 + Math.sin(t * 8.5 + id) * 0.06;
      dy = Math.sin(t * 7.6 + id) * 1.0;
      return { rot, dx, dy, sx, sy };
    }
    const freq = isAtk || isDiving || isDashing ? 20.5 : 13.0;
    const phase = t * freq + id * 1.3 - (role === 'wing_back' ? 0.42 : 0);
    const flap = Math.sin(phase);
    const dirSign = part.comDx >= 0 ? -1 : 1;
    sx = 0.9 + (1 - Math.abs(flap)) * 0.12;
    sy = 0.7 + (flap + 1) * 0.24;
    rot = dirSign * (flap * (isAtk || isDiving ? 0.62 : 0.48) + (isDiving ? -0.26 : 0));
    dy = -flap * 2.1;
    if (isStaggered) {
      rot *= 0.35;
      dy += 1.8;
    }
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'leg_front' || role === 'leg_back') {
    const isFront = role === 'leg_front';
    const sign = isFront ? 1 : -1;
    if (skill === 'spider_scuttle') {
      const speed = Math.abs(vx) > 6 ? 19.5 : 8.8;
      const amp = Math.abs(vx) > 6 ? 0.48 : 0.18;
      const sc = Math.sin(t * speed + id + (isFront ? 0 : Math.PI));
      rot = sc * amp + (isAtk ? -sign * 0.38 * atkPulse : 0);
      dy = Math.max(0, sc) * (Math.abs(vx) > 6 ? -2.9 : -1.1);
      dx = isFront ? sc * 1.6 : -sc * 1.6;
      return { rot, dx, dy, sx, sy };
    }
    if (skill === 'phantom_charge') {
      const gSpeed = isDashing || Math.abs(vx) > 12 ? 16.5 : 7.0;
      const phase = Math.sin(t * gSpeed + id + (isFront ? 0 : Math.PI * 0.85));
      if (isFront) {
        rot = -0.22 + phase * (isDashing ? 0.58 : 0.32) + (isAtk ? -0.52 * atkPulse : 0);
        dy = -1.4 - Math.max(0, phase) * 3.2;
        dx = isDashing ? 2.0 * phase : 0.9 * phase;
      } else {
        rot = 0.14 - phase * (isDashing ? 0.5 : 0.28);
        dy = -Math.max(0, -phase) * 2.4;
        dx = -phase * 1.4;
      }
      return { rot, dx, dy, sx, sy };
    }
    if (spec.isFloater) {
      rot = 0.14 + Math.sin(t * 5.6 + id + (isFront ? 0 : 1.7)) * 0.2;
      dy = Math.sin(t * 5.6 + id) * 0.9;
    } else if (Math.abs(vy) > 18) {
      rot = isFront ? -0.38 : 0.42;
      dy = isFront ? -2.0 : -1.1;
    } else if (Math.abs(vx) > 6) {
      const stepPhase = Math.sin((isFront ? 0 : Math.PI) + t * 13.8 + id);
      rot = -stepPhase * 0.5;
      dy = Math.max(0, stepPhase) * -2.4;
      dx = stepPhase * 0.9;
    } else if (isAtk || isDashing) {
      rot = -sign * 0.3 * atkPulse;
      dx = isFront ? 1.8 * atkPulse : -1.2 * atkPulse;
    } else if (isTelegraph) {
      rot = sign * 0.25;
      dy = 0.7;
    } else {
      rot = breath * 0.05 * sign;
    }
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'head') {
    if (isStaggered) {
      rot = -0.26 + Math.sin(t * 28) * 0.14;
      dy = 1.0;
    } else if (isHurt) {
      rot = -0.3;
      dx = -1.4;
    } else if (isAtk || isDashing) {
      rot = (atkProg < 0.24 ? -0.18 : 0.32 * Math.sin(strikeEase * Math.PI * 0.8)) - settle * 0.08;
      dx = (atkProg < 0.24 ? -0.8 : 2.1 * strikeEase);
      dy = -0.7 * atkPulse;
    } else if (isTelegraph || isPreShoot) {
      rot = -0.18;
      dx = -0.8;
    } else {
      rot = Math.sin(t * 4.5 + id) * 0.09;
      dy = Math.sin(t * 4.5 + id) * 0.5;
    }
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'tail') {
    const whip = Math.sin(t * 7.8 + id) * 0.32;
    rot = whip + (isAtk ? -0.45 + strikeEase * 0.95 : isTelegraph ? -0.35 : 0);
    if (isDashing || isDiving) rot -= 0.3;
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'tendrils') {
    if (skill === 'spider_scuttle') {
      const speed = Math.abs(vx) > 6 ? 19.5 : 8.8;
      const sc = Math.cos(t * speed + id);
      rot = sc * (Math.abs(vx) > 6 ? 0.42 : 0.16) + (isAtk ? 0.32 * atkPulse : 0);
      dy = Math.max(0, sc) * -2.5;
      return { rot, dx, dy, sx, sy };
    }
    if (skill === 'chaos_morph') {
      const morph = Math.sin(t * 8.2 + id);
      rot = morph * 0.36 + (isAtk ? Math.sin(atkProg * Math.PI * 2) * 0.55 : 0);
      sx = 0.94 + Math.sin(t * 10.5 + id) * 0.16 + (isAtk ? 0.28 * atkPulse : 0);
      sy = 0.94 + Math.cos(t * 9.2 + id) * 0.18;
      return { rot, dx, dy, sx, sy };
    }
    const writhe = Math.sin(t * 6.8 + id) * 0.24;
    rot = writhe + (isAtk ? Math.sin(atkProg * Math.PI * 2) * 0.38 : isTelegraph ? -0.22 : 0);
    sx = 1 + Math.sin(t * 8.5 + id) * 0.08 + (isAtk ? 0.18 * atkPulse : 0);
    sy = 1 + Math.cos(t * 7.4 + id) * 0.1 + (isAtk ? 0.2 * atkPulse : 0);
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'mane') {
    if (skill === 'star_vortex') {
      rot = t * (isAtk || isPreShoot ? 6.2 : 2.8) + id;
      const pulse = 1 + Math.sin(t * 6.2 + id) * 0.13 + (isAtk || isTelegraph ? 0.24 : 0);
      sx = pulse;
      sy = pulse;
      return { rot, dx, dy, sx, sy };
    }
    if (skill === 'phantom_charge') {
      const g = Math.sin(t * (isDashing || Math.abs(vx) > 12 ? 16.5 : 7.0) + id);
      rot = isAtk || isDashing ? 0.26 * atkPulse : isTelegraph ? -0.26 : g * 0.13;
      dx = isAtk || isDashing ? 2.2 * atkPulse : 0;
      dy = g * 1.2;
      return { rot, dx, dy, sx, sy };
    }
    const flare = Math.sin(t * 9.8 + id);
    rot = flare * 0.16 + (isAtk ? -0.24 * atkPulse : 0);
    sx = 1 + flare * 0.06;
    sy = 0.96 + (flare + 1) * 0.1 + (isAtk ? 0.2 * atkPulse : 0);
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'skirt') {
    if (skill === 'spider_scuttle') {
      const throb = Math.sin(t * 8.8 + id);
      rot = throb * 0.14 + (isAtk ? -0.24 * atkPulse : 0);
      sx = 1 + throb * 0.1;
      sy = 1 - throb * 0.07;
      dy = throb * 1.0;
      return { rot, dx, dy, sx, sy };
    }
    const drag = Math.max(-0.24, Math.min(0.24, -(vx * facing) / 240));
    rot = Math.sin(t * 5.8 + id) * 0.18 + drag;
    sx = 1 + Math.sin(t * 8.2 + id) * 0.08;
    return { rot, dx, dy, sx, sy };
  }

  if (role === 'quiver') {
    rot = Math.sin(t * 6.0 + id) * 0.07 + (isAtk ? -0.18 * atkPulse : 0);
    dy = Math.abs(walkSw) * -0.8;
    return { rot, dx, dy, sx, sy };
  }

  // Arms & Weapons — true center-of-mass directional joint kinematics!
  const isUpwardOrFwdWeapon = part.comDy <= 0.02 || part.comDx > Math.abs(part.comDy) * 1.15;
  const onLeftSide = part.comDx < -0.015;
  const heavyMult = spec.isHeavy ? 1.08 : 1.0;

  if (skill === 'bow_archer') {
    if (role === 'weapon') {
      if (isAtk) {
        rot = -0.45 + strikeEase * 0.56;
        dx = 2.0 - strikeEase * 1.5;
        dy = -1.2;
      } else if (isPreShoot || isTelegraph) {
        rot = -0.46;
        dx = 1.6;
        dy = -1.4;
      } else {
        rot = Math.sin(t * 4.0 + id) * 0.12 + walkSw * 0.18;
      }
    } else if (role === 'arm_back') {
      if (isAtk) {
        rot = 0.52 - strikeEase * 0.82;
        dx = -2.4 + strikeEase * 3.4;
        dy = -0.8;
      } else if (isPreShoot || isTelegraph) {
        rot = 0.52;
        dx = -2.4;
        dy = -1.0;
      } else {
        rot = walkSw * 0.28;
      }
    }
  } else if (skill === 'soul_censer' && role === 'weapon') {
    if (isAtk) {
      rot = -0.82 + strikeEase * 1.72;
      dx = 2.8 * strikeEase;
      dy = -1.6 * atkPulse;
    } else if (isPreShoot || isTelegraph) {
      rot = -0.82 - Math.sin(t * 18) * 0.1;
      dy = -1.6;
    } else {
      rot = Math.sin(t * 4.8 + id) * 0.34;
    }
  } else if (skill === 'rune_scythe' && role === 'weapon') {
    if (isAtk) {
      rot = -1.18 + windFrac * -0.14 + strikeEase * 2.48;
      dx = 3.2 * strikeEase;
      dy = -2.2 * (1 - strikeEase) + 1.0 * strikeEase;
    } else if (isPreShoot || isTelegraph) {
      rot = -1.22 - Math.sin(t * 16) * 0.1;
      dx = -1.4;
      dy = -2.4;
    } else {
      rot = Math.sin(t * 3.8 + id) * 0.2;
    }
  } else if (skill === 'flame_whip_sword') {
    if (role === 'weapon') {
      if (isAtk || isDashing) {
        rot = -1.28 + strikeEase * 2.38;
        dx = 3.0 * strikeEase;
        dy = -1.8 * (1 - strikeEase) + 1.1 * strikeEase;
      } else if (isTelegraph) {
        rot = -1.26;
        dx = -1.2;
        dy = -2.0;
      } else {
        rot = walkSw * 0.32 + Math.sin(t * 4.6 + id) * 0.12;
      }
    } else if (role === 'arm_back') {
      if (isAtk || isDashing) {
        rot = 1.02 - strikeEase * 2.18;
        dx = 2.8 * strikeEase;
        dy = -1.2 * atkPulse;
      } else if (isTelegraph) {
        rot = 1.02;
        dx = -1.5;
      } else {
        rot = 0.14 + Math.sin(t * 6.8 + id) * 0.28 + walkSw * 0.26;
      }
    }
  } else if (skill === 'crimson_cleaver') {
    if (role === 'weapon') {
      if (isAtk || isDashing) {
        rot = -1.42 + strikeEase * 2.48;
        dx = 3.6 * strikeEase;
        dy = -2.4 * (1 - strikeEase) + 1.5 * strikeEase;
      } else if (isTelegraph) {
        rot = -1.4 - Math.sin(t * 16) * 0.1;
        dx = -1.6;
        dy = -2.6;
      } else {
        rot = Math.sin(t * 4.0 + id) * 0.16 + walkSw * 0.22;
      }
    } else if (role === 'arm_back') {
      if (isAtk || isDashing) {
        rot = 0.84 - strikeEase * 1.75;
        dx = 2.2 * strikeEase;
      } else if (isTelegraph) {
        rot = 0.84;
      } else {
        rot = -walkSw * 0.3 + breath * 0.08;
      }
    }
  } else if (skill === 'plague_alchemy' && role === 'weapon') {
    if (isAtk) {
      rot = -0.52 + strikeEase * 1.16;
      dx = 3.2 * strikeEase;
      dy = -1.6 * atkPulse;
    } else if (isPreShoot || isTelegraph) {
      rot = -0.56 - Math.sin(t * 18) * 0.12;
      dy = -2.0;
    } else {
      rot = Math.sin(t * 5.4 + id) * 0.24;
      dy = Math.cos(t * 5.4 + id) * 1.3;
    }
  } else if (skill === 'phantom_charge' && role === 'weapon') {
    if (isAtk || isDashing) {
      rot = 0.24 + strikeEase * 0.96;
      dx = 4.0 * (isDashing ? 1 : strikeEase);
      dy = 1.8 * (isDashing ? 1 : strikeEase);
    } else if (isTelegraph) {
      rot = -0.45;
      dx = -1.8;
      dy = -1.4;
    } else {
      rot = Math.sin(t * 5.2 + id) * 0.14;
    }
  } else if (skill === 'twin_violet_flames') {
    const off = role === 'arm_front' ? -0.52 : -0.4;
    if (isAtk) {
      rot = off + strikeEase * 1.35;
      dx = 2.8 * strikeEase;
      dy = -1.8 * atkPulse;
    } else if (isPreShoot || isTelegraph) {
      rot = off - Math.sin(t * 18) * 0.1;
      dy = -2.2;
    } else {
      const ph = role === 'arm_front' ? Math.cos(t * 5.2 + id) : Math.sin(t * 5.2 + id);
      rot = ph * 0.28;
      dy = ph * 1.4;
    }
  } else if (skill === 'chaos_morph' && role === 'arm_back') {
    if (isAtk || isDashing) {
      rot = -1.08 + strikeEase * 2.15;
      dx = 3.4 * strikeEase;
      sx = 1 + 0.22 * atkPulse;
    } else if (isTelegraph) {
      rot = -1.02;
      dy = -1.8;
    } else {
      rot = Math.sin(t * 6.8 + id) * 0.25;
      sx = 1 + Math.sin(t * 8 + id) * 0.1;
    }
  } else if (skill === 'monarch_necromancy') {
    if (role === 'weapon') {
      if (isAtk || isPreShoot) {
        rot = -0.34 + strikeEase * 0.78;
        dx = 2.4 * strikeEase;
        dy = -2.8 * (1 - strikeEase) + 1.2 * strikeEase;
      } else if (isTelegraph) {
        rot = -0.38 - Math.sin(t * 16) * 0.08;
        dy = -2.6;
      } else {
        rot = Math.sin(t * 3.8 + id) * 0.12 + walkSw * 0.16;
        dy = Math.cos(t * 3.8 + id) * 0.8;
      }
    } else if (role === 'arm_back') {
      if (isAtk || isPreShoot) {
        rot = 0.65 - strikeEase * 1.45;
        dx = 2.6 * strikeEase;
        dy = -1.6 * atkPulse;
      } else if (isTelegraph) {
        rot = 0.68;
        dy = -1.2;
      } else {
        rot = walkSw * 0.28 + Math.sin(t * 4.4 + id) * 0.14;
      }
    }
  } else if (skill === 'crystal_scythe') {
    if (role === 'weapon') {
      if (isAtk || isDashing) {
        rot = -1.25 - windFrac * 0.15 + strikeEase * 2.45;
        dx = 3.6 * strikeEase;
        dy = -2.2 * (1 - strikeEase) + 1.4 * strikeEase;
      } else if (isTelegraph || isPreShoot) {
        rot = -1.28 - Math.sin(t * 18) * 0.1;
        dx = -1.5;
        dy = -2.2;
      } else {
        rot = Math.sin(t * 4.4 + id) * 0.18 + walkSw * 0.24;
      }
    } else if (role === 'arm_back') {
      if (isAtk || isDashing) {
        rot = 0.86 - strikeEase * 1.65;
        dx = 2.2 * strikeEase;
      } else {
        rot = -walkSw * 0.34 + breath * 0.1;
      }
    }
  } else if (skill === 'leviathan_surge' && role === 'arm_front') {
    if (isAtk || isDashing) {
      rot = 0.62 - strikeEase * 1.52;
      dx = 3.8 * strikeEase;
      dy = -1.8 * atkPulse;
    } else if (isTelegraph || isPreShoot) {
      rot = 0.68;
      dx = -1.4;
      dy = -1.2;
    } else {
      rot = Math.sin(t * 5.2 + id) * 0.26;
      dy = Math.cos(t * 5.2 + id) * 1.1;
    }
  } else if (skill === 'ashen_ember_blade') {
    if (role === 'weapon') {
      if (isAtk || isDashing) {
        rot = -1.72 - windFrac * 0.14 + strikeEase * 2.48;
        dx = 4.0 * strikeEase;
        dy = -3.0 * (1 - strikeEase) + 1.6 * strikeEase;
      } else if (isTelegraph) {
        rot = -1.76 - Math.sin(t * 16) * 0.1;
        dx = -1.4;
        dy = -2.8;
      } else if (isBlock) {
        rot = -0.82 + Math.sin(t * 6.5 + id) * 0.08;
        dx = 1.6;
        dy = -1.4;
      } else {
        rot = Math.sin(t * 4.0 + id) * 0.15 + walkSw * 0.22;
      }
    } else if (role === 'arm_back') {
      if (isAtk || isDashing) {
        rot = 0.72 - strikeEase * 1.45;
        dx = 2.0 * strikeEase;
      } else {
        rot = -walkSw * 0.3 + breath * 0.08;
      }
    }
  } else if (skill === 'doom_herald_edict') {
    const off = role === 'arm_front' ? -0.45 : 0.42;
    if (isAtk || isPreShoot) {
      rot = off + (role === 'arm_front' ? strikeEase * 0.95 : -strikeEase * 0.95);
      dx = 3.0 * strikeEase;
      dy = -2.2 * atkPulse;
    } else if (isTelegraph) {
      rot = off - Math.sin(t * 18) * 0.12;
      dy = -2.4;
    } else {
      const ph = role === 'arm_front' ? Math.sin(t * 5.2 + id) : Math.cos(t * 5.2 + id);
      rot = ph * 0.24;
      dy = ph * 1.3;
    }
  } else if (skill === 'eclipse_cataclysm') {
    if (role === 'arm_front' || role === 'arm_back') {
      const isF = role === 'arm_front';
      if (isAtk || isDashing) {
        rot = (isF ? 0.78 : 0.92) - strikeEase * 2.12;
        dx = 3.8 * strikeEase;
        dy = -2.0 * atkPulse;
      } else if (isTelegraph) {
        rot = isF ? 0.84 : 0.96;
        dx = -1.4;
        dy = -1.8;
      } else if (isBlock) {
        rot = isF ? -0.58 : 0.54;
        dx = 1.4;
      } else {
        rot = (isF ? -walkSw : walkSw) * 0.44 + breath * 0.1;
      }
    }
  } else if (isUpwardOrFwdWeapon) {
    // Extended forward weapon / blade / spell-arm: -rot winds UP overhead, +rot cleaves DOWN forward!
    if (isAtk || isDashing || isDiving) {
      rot = (-1.14 - windFrac * 0.16 + strikeEase * 2.26) * heavyMult;
      dx = 3.2 * strikeEase;
      dy = -1.8 * (1 - strikeEase) + 1.1 * strikeEase;
    } else if (isTelegraph || isPreShoot) {
      rot = -1.16 * heavyMult;
      dx = -1.2;
      dy = -1.8;
    } else if (isBlock) {
      rot = -0.52 + Math.sin(t * 6.5 + id) * 0.08;
      dx = 1.2;
      dy = -0.8;
    } else {
      rot = (role === 'arm_back' ? -walkSw : walkSw) * 0.36 + breath * 0.1;
    }
  } else if (onLeftSide) {
    // Hanging back/left arm or claw: +rot winds UP behind shoulder, -rot punches/slashes FORWARD & UP!
    if (isAtk || isDashing || isDiving) {
      rot = (0.94 + windFrac * 0.16 - strikeEase * 2.14) * heavyMult;
      dx = 3.2 * strikeEase;
      dy = -1.6 * atkPulse;
    } else if (isTelegraph || isPreShoot) {
      rot = 0.96 * heavyMult;
      dx = -1.2;
      dy = -1.6;
    } else if (isBlock) {
      rot = 0.56 + Math.sin(t * 6.5 + id) * 0.08;
      dx = 1.4;
      dy = -1.0;
    } else {
      rot = walkSw * 0.42 + breath * 0.09;
    }
  } else {
    // Hanging right/front arm or claw: +rot pulls BACK behind hip, -rot slashes UP & FORWARD into target!
    if (isAtk || isDashing || isDiving) {
      rot = (0.64 + windFrac * 0.18 - strikeEase * 1.98) * heavyMult;
      dx = 3.2 * strikeEase;
      dy = -1.8 * atkPulse;
    } else if (isTelegraph || isPreShoot) {
      rot = 0.7 * heavyMult;
      dx = -1.0;
      dy = -1.5;
    } else if (isBlock) {
      rot = -0.64 + Math.sin(t * 6.5 + id) * 0.08;
      dx = 1.2;
      dy = -1.0;
    } else {
      rot = -walkSw * 0.42 - breath * 0.09;
    }
  }

  if (isHurt) {
    rot *= 0.38;
    rot -= 0.22;
  } else if (isStaggered) {
    rot = Math.sin(t * 24 + id + part.pivotX * 4) * 0.28;
  }

  return { rot, dx, dy, sx, sy };
}

function isFlexibleWaveRole(role: DemonPartRole, skill: AssetDemonVisualSpec['skillType']): boolean {
  if (role === 'wing_front' || role === 'wing_back' || role === 'tail') return true;
  if (role === 'tendrils') return skill !== 'spider_scuttle';
  if (role === 'skirt') return skill !== 'spider_scuttle';
  if (role === 'mane') return skill !== 'star_vortex' && skill !== 'phantom_charge';
  return false;
}

function drawWaveStripPart(
  ctx: CanvasRenderingContext2D,
  part: DemonPartSlice,
  tf: PartTransform,
  facing: 1 | -1,
  spriteX: number,
  spriteY: number,
  drawW: number,
  drawH: number,
  tintColor: string | null,
  alpha: number,
  t: number,
  id: number,
  vx: number,
  isActive: boolean
): void {
  const baseCanvas = facing === 1 ? part.canvasR : part.canvasL;
  const img = tintColor ? getPartTintCanvas(baseCanvas, tintColor) : baseCanvas;
  const pivotPx = facing === 1 ? part.pivotX * drawW : (1 - part.pivotX) * drawW;
  const pivotPy = part.pivotY * drawH;

  const swFull = img.width;
  const shFull = img.height;
  const bxR = facing === 1 ? part.boundsX : Math.max(0, 1 - (part.boundsX + part.boundsW));
  const byR = part.boundsY;
  const bwR = part.boundsW;
  const bhR = part.boundsH;

  const isWing = part.role === 'wing_front' || part.role === 'wing_back';
  const isHoriz = Math.abs(part.comDx) >= Math.abs(part.comDy) * 0.78 || isWing;
  const freq = isWing ? (isActive ? 19.5 : 12.8) : isActive ? 13.5 : 7.8;
  const waveAmp = isWing ? (isActive ? 4.4 : 2.8) : part.role === 'tendrils' ? (isActive ? 4.0 : 2.7) : 2.1;
  const phase = t * freq + id * 1.4 - (part.role === 'wing_back' ? 0.55 : 0);
  const velDrag = Math.max(-2.6, Math.min(2.6, -(vx * facing) / 72));
  const slices = 11;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha !== 1) ctx.globalAlpha *= alpha;
  ctx.translate(spriteX + pivotPx + tf.dx * facing, spriteY + pivotPy + tf.dy);
  ctx.rotate(tf.rot * facing);
  ctx.scale(tf.sx, tf.sy);

  if (isHoriz) {
    const startX = Math.max(0, bxR * swFull);
    const endX = Math.min(swFull, (bxR + bwR) * swFull);
    const spanPx = Math.max(2, endX - startX);
    const stepSrc = spanPx / slices;
    const pivotSrcX = facing === 1 ? part.pivotX * swFull : (1 - part.pivotX) * swFull;
    const maxDist = Math.max(4, Math.max(Math.abs(startX - pivotSrcX), Math.abs(endX - pivotSrcX)));
    const scaleX = drawW / swFull;
    const scaleY = drawH / shFull;
    const sy0 = Math.max(0, Math.floor(byR * shFull));
    const sh0 = Math.max(2, Math.min(shFull - sy0, Math.ceil(bhR * shFull)));

    for (let i = 0; i < slices; i++) {
      const sx0 = startX + i * stepSrc;
      const sw0 = Math.min(swFull - sx0, stepSrc + 0.75);
      if (sw0 <= 0.2) continue;
      const midSrcX = sx0 + sw0 * 0.5;
      const u = Math.min(1, Math.abs(midSrcX - pivotSrcX) / maxDist);
      const bendY = Math.sin(phase - u * 3.1) * waveAmp * Math.pow(u, 1.35) + velDrag * u * 0.35;
      const dxPos = sx0 * scaleX - pivotPx;
      const dyPos = sy0 * scaleY - pivotPy + bendY;
      ctx.drawImage(img, sx0, sy0, sw0, sh0, dxPos, dyPos, sw0 * scaleX + 0.45, sh0 * scaleY);
    }
  } else {
    const startY = Math.max(0, byR * shFull);
    const endY = Math.min(shFull, (byR + bhR) * shFull);
    const spanPy = Math.max(2, endY - startY);
    const stepSrc = spanPy / slices;
    const pivotSrcY = part.pivotY * shFull;
    const maxDist = Math.max(4, Math.max(Math.abs(startY - pivotSrcY), Math.abs(endY - pivotSrcY)));
    const scaleX = drawW / swFull;
    const scaleY = drawH / shFull;
    const sx0 = Math.max(0, Math.floor(bxR * swFull));
    const sw0 = Math.max(2, Math.min(swFull - sx0, Math.ceil(bwR * swFull)));

    for (let i = 0; i < slices; i++) {
      const sy0 = startY + i * stepSrc;
      const sh0 = Math.min(shFull - sy0, stepSrc + 0.75);
      if (sh0 <= 0.2) continue;
      const midSrcY = sy0 + sh0 * 0.5;
      const u = Math.min(1, Math.abs(midSrcY - pivotSrcY) / maxDist);
      const bendX =
        Math.sin(phase - u * 3.4 + (part.role === 'tendrils' ? i * 0.25 : 0)) * waveAmp * Math.pow(u, 1.35) +
        velDrag * u * u;
      const dxPos = sx0 * scaleX - pivotPx + bendX * facing;
      const dyPos = sy0 * scaleY - pivotPy;
      ctx.drawImage(img, sx0, sy0, sw0, sh0, dxPos, dyPos, sw0 * scaleX, sh0 * scaleY + 0.45);
    }
  }

  ctx.restore();
}

function drawRigPart(
  ctx: CanvasRenderingContext2D,
  part: DemonPartSlice,
  tf: PartTransform,
  facing: 1 | -1,
  spriteX: number,
  spriteY: number,
  drawW: number,
  drawH: number,
  tintColor: string | null,
  alpha = 1,
  extraDx = 0,
  extraDy = 0
): void {
  const baseCanvas = facing === 1 ? part.canvasR : part.canvasL;
  const img = tintColor ? getPartTintCanvas(baseCanvas, tintColor) : baseCanvas;
  const pivotPx = facing === 1 ? part.pivotX * drawW : (1 - part.pivotX) * drawW;
  const pivotPy = part.pivotY * drawH;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha !== 1) ctx.globalAlpha *= alpha;
  ctx.translate(spriteX + pivotPx + tf.dx * facing + extraDx, spriteY + pivotPy + tf.dy + extraDy);
  ctx.rotate(tf.rot * facing);
  ctx.scale(tf.sx, tf.sy);
  ctx.drawImage(img, -pivotPx, -pivotPy, drawW, drawH);
  ctx.restore();
}

function getEnemyDepthColors(kind: EnemyKind): {
  depth: string;
  rim: string;
  glow: string;
  isFloater: boolean;
  isHeavy: boolean;
  isSlime: boolean;
} {
  const assetSpec = getAssetDemonSpec(kind);
  if (assetSpec) {
    return {
      depth: assetSpec.depth,
      rim: assetSpec.rim,
      glow: assetSpec.glow,
      isFloater: assetSpec.isFloater,
      isHeavy: assetSpec.isHeavy,
      isSlime: false,
    };
  }

  switch (kind) {
    case 'bombardier':
    case 'barrel_grenadier':
      return {
        depth: '#3b1206',
        rim: '#fb923c',
        glow: '#f97316',
        isFloater: false,
        isHeavy: false,
        isSlime: false,
      };
    case 'sun_pyromancer':
    case 'astral_templar':
    case 'starlight_wraith':
    case 'gold_gorgon':
    case 'scarab_swarm':
    case 'automaton':
    case 'bell_cursed':
      return {
        depth: '#261705',
        rim: '#fde047',
        glow: '#fbbf24',
        isFloater: kind === 'sun_pyromancer' || kind === 'starlight_wraith' || kind === 'scarab_swarm' || kind === 'bell_cursed',
        isHeavy: kind === 'astral_templar',
        isSlime: false,
      };
    case 'thorn_weaver':
    case 'forest_warden':
    case 'toxic_spitter':
      return {
        depth: '#062413',
        rim: '#4ade80',
        glow: '#a3e635',
        isFloater: false,
        isHeavy: kind === 'forest_warden',
        isSlime: false,
      };
    case 'razor_moth':
    case 'sea_wraith':
    case 'iron_anchorite':
    case 'void_vaulter':
      return {
        depth: '#081f38',
        rim: '#67e8f9',
        glow: '#22d3ee',
        isFloater: kind === 'razor_moth' || kind === 'sea_wraith',
        isHeavy: kind === 'iron_anchorite',
        isSlime: false,
      };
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
        isFloater: kind === 'harpy_crossbow',
        isHeavy: false,
        isSlime: false,
      };
    case 'nightmare_weaver':
      return {
        depth: '#140426',
        rim: '#e879f9',
        glow: '#9333ea',
        isFloater: true,
        isHeavy: false,
        isSlime: false,
      };
    default:
      // canopy_bat, portal_fragment, rift_spitter, aether_drainer, spore_eye, crystal_sapling, plague_rat, vault_crawler
      return {
        depth: '#190830',
        rim: '#c084fc',
        glow: '#e879f9',
        isFloater: kind === 'canopy_bat' || kind === 'portal_fragment' || kind === 'spore_eye',
        isHeavy: false,
        isSlime: kind === 'vault_crawler',
      };
  }
}

function renderAssetDemon25D(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  spec: AssetDemonVisualSpec,
  asset: LoadedDemonAsset,
  worldTime: number,
  isHellPhase: boolean
): void {
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;
  const facing = e.facing;
  const drawH = spec.drawH;
  const drawW = drawH * asset.aspect;
  const spr = facing === 1 ? asset.right : asset.left;
  const torsoImg = facing === 1 ? asset.torsoR : asset.torsoL;
  const torsoDepthImg = facing === 1 ? asset.torsoDepthR : asset.torsoDepthL;

  if (e.animState === 'death') {
    const deathProg = Math.min(1, 1 - Math.max(0, e.deathTimer ?? 0) / 0.38);

    if (e.deathMode === 'bisect') {
      const cutAng = e.deathCutAngle ?? 0.34;
      const sep = deathProg * 7.8;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx + sep * 0.95, footY - sep * 0.72);
      ctx.rotate(cutAng * 0.45 * deathProg);
      ctx.beginPath();
      ctx.rect(-drawW * 0.6, -drawH - 4, drawW * 1.2, drawH * 0.52);
      ctx.clip();
      ctx.drawImage(spr, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx - sep * 0.65, footY + sep * 0.25);
      ctx.rotate(-cutAng * 0.25 * deathProg);
      ctx.beginPath();
      ctx.rect(-drawW * 0.6, -drawH * 0.5, drawW * 1.2, drawH * 0.55);
      ctx.clip();
      ctx.drawImage(spr, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.max(0, (1 - deathProg) * 0.95);
      ctx.translate(cx, footY - drawH * 0.46);
      ctx.rotate(-cutAng);
      ctx.strokeStyle = isHellPhase ? '#fb923c' : '#fde047';
      ctx.lineWidth = Math.max(1.1, 3.0 * (1 - deathProg * 0.5));
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.45, 0);
      ctx.lineTo(drawW * 0.45, 0);
      ctx.stroke();
      ctx.restore();
    } else if (e.deathMode === 'impale') {
      const dir = e.impaleDir ?? 1;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.92);
      ctx.translate(cx + dir * deathProg * 8.0, footY);
      ctx.rotate(dir * (0.24 + deathProg * 0.34));
      ctx.scale(1 + deathProg * 0.14, Math.max(0.55, 1 - deathProg * 0.28));
      ctx.drawImage(spr, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();

      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.85);
      ctx.strokeStyle = isHellPhase ? '#e11d48' : '#38bdf8';
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - deathProg * 0.5));
      ctx.beginPath();
      ctx.moveTo(cx - dir * 12, footY - drawH * 0.42);
      ctx.lineTo(cx + dir * (18 + deathProg * 15), footY - drawH * 0.4);
      ctx.stroke();
      ctx.strokeStyle = isHellPhase ? '#fb923c' : '#fde047';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx - dir * 7, footY - drawH * 0.42);
      ctx.lineTo(cx + dir * (20 + deathProg * 17), footY - drawH * 0.4);
      ctx.stroke();
      ctx.restore();
    } else {
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, 1 - deathProg);
      ctx.translate(cx, footY);
      ctx.scale(1 + deathProg * 0.18, Math.max(0.45, 1 - deathProg * 0.4));
      ctx.drawImage(spr, -drawW * 0.5, -drawH, drawW, drawH);
      ctx.restore();
    }

    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.85);
    if (isHellPhase) {
      const fR = 7 + deathProg * 16;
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
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + e.id;
      const dist = 4 + deathProg * 21;
      render3DCrystalParticle(
        ctx,
        cx + Math.cos(a) * dist,
        e.y + e.h * 0.48 + Math.sin(a) * dist * 0.62 - deathProg * 9,
        2.9 * (1 - deathProg * 0.45),
        worldTime * 2.5,
        i,
        i % 3 === 0 ? spec.rim : i % 2 === 0 ? spec.glow : spec.secondaryGlow,
        isHellPhase
      );
    }
    ctx.restore();
    return;
  }

  const isStaggered = (e.staggerTimer ?? 0) > 0;
  const isHurt = e.hurtTimer > 0;
  const isHurtBlink = isHurt && Math.floor(worldTime * 30) % 2 === 0;
  const isDiving = e.specialState === 'diving';
  const isDashing = e.specialState === 'dashing';
  const isAtk = (e.attackTimer > 0 || e.animState === 'attack') && !isStaggered;
  const isPreShoot = !isStaggered && e.shootCooldown > 0 && e.shootCooldown < 0.42;
  const isTelegraph = !isStaggered && (e.specialState === 'telegraph' || isPreShoot);
  const atkProg = isAtk
    ? e.attackTimer > 0
      ? Math.max(0, Math.min(1, 1 - e.attackTimer / 0.45))
      : (worldTime * 2.4) % 1
    : 0;
  const isBlock = e.animState === 'block' && !isAtk && !isStaggered;

  const moving = Math.abs(e.vx) > 6 || spec.isFloater;
  const walkPhase = moving ? Math.sin(e.animTime * 12.2 + e.id) : Math.sin(worldTime * 3.8 + e.id) * 0.35;
  const walkStep = !spec.isFloater && Math.abs(e.vx) > 6 ? Math.abs(walkPhase) : 0;
  const staggerJitterX = isStaggered ? Math.sin(worldTime * 52 + e.id) * 1.6 : 0;
  const bobY = isStaggered
    ? 1.0
    : spec.isFloater
    ? Math.sin(worldTime * 6.4 + e.id) * 3.1 - 2.6
    : walkStep * -1.8 + Math.sin(worldTime * 4.0 + e.id) * 0.45;

  let sx = 1.0;
  let sy = 1.0;
  let tilt = 0;

  if (isStaggered) {
    sx = 1.05 + Math.sin(worldTime * 34) * 0.03;
    sy = 0.94;
    tilt = -facing * (0.12 + Math.sin(worldTime * 28) * 0.03);
  } else if (isHurt) {
    sx = 0.91;
    sy = 1.07;
    tilt = -facing * 0.1;
  } else if (isAtk) {
    const pulse = Math.sin(atkProg * Math.PI);
    sx = 1 + pulse * 0.06;
    sy = 1 - pulse * 0.05;
    tilt = facing * (atkProg < 0.22 ? -0.05 : pulse * 0.08);
  } else if (isDiving || isDashing) {
    sx = 1.07;
    sy = 0.94;
    tilt = facing * 0.13;
  } else if (isTelegraph) {
    const coil = 0.5 + 0.5 * Math.sin(worldTime * 22);
    sx = 0.95 - coil * 0.02;
    sy = 1.05 + coil * 0.02;
    tilt = -facing * (0.07 + coil * 0.03);
  } else if (isBlock) {
    sx = 1.03;
    sy = 0.97;
    tilt = -facing * 0.04;
  } else if (!spec.isFloater && Math.abs(e.vy) > 18) {
    const rising = e.vy < 0;
    sx = rising ? 0.93 : 1.06;
    sy = rising ? 1.08 : 0.94;
    tilt = facing * Math.max(-0.16, Math.min(0.18, (e.vy / 360) * 0.16));
  } else if (Math.abs(e.vx) > 10) {
    sx = 1 + walkStep * 0.03;
    sy = 1 - walkStep * 0.025;
    tilt = facing * (0.04 + walkPhase * 0.02);
  } else {
    const breath = Math.sin(worldTime * 3.8 + e.id);
    sx = 1 + breath * 0.02;
    sy = 1 - breath * 0.02;
  }

  // Grounded 2.5D Contact Shadow directly under demon
  ctx.save();
  ctx.fillStyle = isHellPhase ? 'rgba(5, 1, 7, 0.62)' : 'rgba(4, 6, 18, 0.48)';
  ctx.beginPath();
  ctx.ellipse(
    cx + staggerJitterX * 0.5,
    footY + 0.6,
    Math.max(10, drawW * 0.36) * (spec.isFloater ? 0.85 : 1),
    3.1,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
  ctx.restore();

  // Subtle footstep ash/aether dust wisps during run
  if (!spec.isFloater && !isStaggered && Math.abs(e.vx) > 22 && Math.abs(e.vy) < 10) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const dProg = (worldTime * 3.4 + e.id * 0.4) % 1;
    const dx = cx - facing * (6 + dProg * 10);
    const dy = footY - 1.5 - dProg * 5.0;
    ctx.fillStyle = spec.glow;
    ctx.globalAlpha = (1 - dProg) * 0.45;
    ctx.beginPath();
    ctx.moveTo(dx, dy - 1.9);
    ctx.lineTo(dx + 1.9, dy);
    ctx.lineTo(dx, dy + 1.9);
    ctx.lineTo(dx - 1.9, dy);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx + staggerJitterX, footY + bobY + 0.6);
  ctx.rotate(tilt);
  ctx.scale(sx, sy);

  // Bespoke Elite Demon Floor Aura
  if (spec.isHeavy || spec.isFloater || isHellPhase) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.strokeStyle = spec.glow;
    ctx.globalAlpha = isHellPhase ? 0.56 : 0.38;
    ctx.lineWidth = 1.35;
    if (isHellPhase) {
      const rRot = worldTime * 1.9 + e.id;
      const rx = spec.isHeavy ? 15.2 : 12.2;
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
        ctx.globalAlpha = 0.4;
        ctx.lineWidth = 1.05;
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
      ctx.ellipse(0, -1, spec.isHeavy ? 13.5 : 11, 3.6, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rising elemental / abyssal aura wisps behind demon
  if (spec.isHeavy || spec.isFloater || isHellPhase) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const wispCount = spec.isHeavy || isHellPhase ? 3 : 2;
    for (let w = 0; w < wispCount; w++) {
      const wp = (worldTime * 1.6 + w * (1 / wispCount) + e.id * 0.3) % 1;
      const wx = Math.sin(worldTime * 5.4 + w * 2.1 + e.id) * (spec.isHeavy ? 11.5 : 9.0);
      const wy = -4 - wp * (drawH * 0.66);
      ctx.fillStyle = w === 0 ? spec.glow : w === 1 ? spec.rim : spec.secondaryGlow;
      ctx.globalAlpha = (1 - wp) * 0.75;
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

  const spriteX = -drawW * 0.5;
  const spriteY = -drawH;
  const partState = {
    t: worldTime,
    id: e.id,
    vx: e.vx,
    vy: e.vy,
    facing,
    walkPhase,
    moving,
    isAtk,
    atkProg,
    isTelegraph,
    isPreShoot,
    isDiving,
    isDashing,
    isHurt,
    isStaggered,
    isBlock,
    drawW,
    drawH,
  };

  const partTransforms = asset.parts.map((part) => ({
    part,
    tf: computeDemonPartTransform(spec, part, partState),
  }));

  const drawAnimatedPart = (
    part: DemonPartSlice,
    tf: PartTransform,
    tint: string | null,
    alpha: number,
    exDx = 0,
    exDy = 0
  ) => {
    if (isFlexibleWaveRole(part.role, spec.skillType)) {
      drawWaveStripPart(
        ctx,
        part,
        tf,
        facing,
        spriteX,
        spriteY,
        drawW,
        drawH,
        tint,
        alpha,
        worldTime,
        e.id,
        e.vx,
        isAtk || isDiving || isDashing
      );
    } else {
      drawRigPart(ctx, part, tf, facing, spriteX, spriteY, drawW, drawH, tint, alpha, exDx, exDy);
    }
  };

  // 1. Behind-torso articulated parts (flexible wave wings/tails/tendrils/skirts + back legs/arms/quivers)
  for (const { part, tf } of partTransforms) {
    if (part.layer !== 'behind') continue;
    if (!isFlexibleWaveRole(part.role, spec.skillType)) {
      drawAnimatedPart(part, tf, spec.depth, 0.56, -facing * 0.7, 0.45);
    }
    drawAnimatedPart(part, tf, null, 1);
  }

  // 2. Live Void Tendrils overlay for Abyssal Tendril Horror
  if (spec.skillType === 'void_tendrils') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let td = 0; td < 4; td++) {
      const wave = Math.sin(worldTime * 7.8 + td * 1.5 + e.id) * (isAtk ? 7.2 : 4.2);
      const bx = -facing * (drawW * (0.04 + td * 0.05));
      const by = -drawH * (0.58 + (td % 2) * 0.12);
      const tx = bx - facing * (10 + td * 2.5);
      const ty = by - 11 - td * 1.5 + wave;
      ctx.strokeStyle = td % 2 === 0 ? '#06b6d4' : '#67e8f9';
      ctx.lineWidth = isAtk ? 2.4 : 1.55;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx - facing * 5.5, by - 6.5 - wave * 0.5, tx, ty);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Central 2.5D Extruded Torso
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = 0.78;
  ctx.drawImage(torsoDepthImg, spriteX - facing * 1.4, spriteY + 0.8, drawW, drawH);
  ctx.globalAlpha = 1;
  ctx.drawImage(torsoImg, spriteX, spriteY, drawW, drawH);
  ctx.restore();

  // 4. Front-torso articulated parts (head, front arm, weapons, front skirts/legs)
  for (const { part, tf } of partTransforms) {
    if (part.layer !== 'front') continue;
    if (!isFlexibleWaveRole(part.role, spec.skillType)) {
      drawAnimatedPart(part, tf, spec.depth, 0.52, -facing * 0.65, 0.45);
    }
    drawAnimatedPart(part, tf, null, 1);
  }

  // 5. Crisp Directional Rim Highlight Aura matched to live articulated pose
  const rimAlpha = (isTelegraph ? 0.24 : 0.1) + Math.sin(worldTime * 7.5 + e.id) * 0.035;
  ctx.save();
  ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = rimAlpha;
  const torsoRim = getPartTintCanvas(torsoImg, spec.rim);
  ctx.drawImage(torsoRim, spriteX + facing * 0.5, spriteY - 0.5, drawW, drawH);
  for (const { part, tf } of partTransforms) {
    drawAnimatedPart(part, tf, spec.rim, 0.85, facing * 0.45, -0.45);
  }
  ctx.restore();

  // 6. Skill-Specific Multi-Layered Live VFX Overlays (sharp diamonds, trails, forked arcs, vapor plumes)
  const drawGlintStar = (gx: number, gy: number, r: number, col: string, coreCol: string) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(gx, gy - r * 1.4);
    ctx.lineTo(gx + r * 0.42, gy - r * 0.42);
    ctx.lineTo(gx + r * 1.25, gy);
    ctx.lineTo(gx + r * 0.42, gy + r * 0.42);
    ctx.lineTo(gx, gy + r * 1.4);
    ctx.lineTo(gx - r * 0.42, gy + r * 0.42);
    ctx.lineTo(gx - r * 1.25, gy);
    ctx.lineTo(gx - r * 0.42, gy - r * 0.42);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = coreCol;
    ctx.beginPath();
    ctx.moveTo(gx, gy - r * 0.55);
    ctx.lineTo(gx + r * 0.55, gy);
    ctx.lineTo(gx, gy + r * 0.55);
    ctx.lineTo(gx - r * 0.55, gy);
    ctx.closePath();
    ctx.fill();
  };

  if (spec.skillType === 'bow_archer' && (isPreShoot || isTelegraph || isAtk)) {
    const drawPull = isAtk ? Math.max(0, 1 - atkProg * 3.0) : 1;
    const bowX = facing * (drawW * 0.26);
    const bowTopY = -drawH * 0.64;
    const bowBotY = -drawH * 0.28;
    const pullX = facing * (drawW * (0.16 - drawPull * 0.22));
    const pullY = -drawH * 0.46;
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.strokeStyle = '#f0abfc';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(bowX, bowTopY);
    ctx.lineTo(pullX, pullY);
    ctx.lineTo(bowX, bowBotY);
    ctx.stroke();
    if (drawPull > 0.15) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(pullX, pullY);
      ctx.lineTo(bowX + facing * 8.5, pullY - 0.8);
      ctx.stroke();
      drawGlintStar(bowX + facing * 8.5, pullY - 0.8, 2.4, '#e879f9', '#fde047');
    }
    ctx.restore();
  } else if (spec.skillType === 'soul_censer') {
    const wTf = partTransforms.find((p) => p.part.role === 'weapon');
    const swingAng = wTf ? wTf.tf.rot : 0;
    const cxOrb = facing * (drawW * 0.28 + Math.sin(swingAng) * 9.5);
    const cyOrb = -drawH * 0.24 - Math.cos(swingAng) * 4.5 + (isAtk ? -3 : 0);
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = isAtk ? 0.94 : 0.72;
    drawGlintStar(cxOrb, cyOrb, (isAtk ? 4.8 : 3.1) + Math.sin(worldTime * 16) * 0.9, '#38bdf8', '#bae6fd');
    ctx.restore();
  } else if (spec.skillType === 'twin_violet_flames') {
    const frontArm = partTransforms.find((p) => p.part.role === 'arm_front');
    const backArm = partTransforms.find((p) => p.part.role === 'arm_back');
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (const entry of [frontArm, backArm]) {
      if (!entry) continue;
      const isF = entry.part.role === 'arm_front';
      const baseOx = facing * (isF ? drawW * 0.34 : -drawW * 0.32);
      const oy = -drawH * 0.78 + Math.sin(worldTime * 12 + (isF ? 0 : 2)) * 2.2 - (isAtk ? 3 : 0);
      const ox = baseOx + facing * (entry.tf.rot * 6 + entry.tf.dx);
      const fr = (isAtk ? 4.8 : 3.2) + Math.sin(worldTime * 18 + (isF ? 1 : 3)) * 1.0;
      ctx.globalAlpha = isAtk ? 0.94 : 0.76;
      drawGlintStar(ox, oy, fr, '#a855f7', '#f0abfc');
    }
    ctx.restore();
  } else if (spec.skillType === 'flame_whip_sword' && (isAtk || isDashing)) {
    const lash = Math.min(1, atkProg * 1.35);
    const wave = Math.sin(worldTime * 26) * 5.6;
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.strokeStyle = '#991b1b';
    ctx.lineWidth = 4.6;
    ctx.globalAlpha = Math.sin(atkProg * Math.PI) * 0.94;
    ctx.beginPath();
    ctx.moveTo(facing * 4, -drawH * 0.52);
    ctx.quadraticCurveTo(facing * (17 + lash * 15), -drawH * 0.64 + wave, facing * (24 + lash * 26), -drawH * 0.4 - wave * 0.6);
    ctx.stroke();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawGlintStar(facing * (24 + lash * 26), -drawH * 0.4 - wave * 0.6, 3.2, '#f97316', '#fde047');
    ctx.restore();
  } else if (spec.skillType === 'magma_fists' || spec.skillType === 'lava_claws') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const fScale = isAtk ? 4.8 : 3.0;
    for (const side of [-1, 1]) {
      const fx = facing * (side > 0 ? drawW * 0.35 : -drawW * 0.28) + (isAtk ? facing * 3.5 : 0);
      const fy = -drawH * (isAtk ? 0.54 : 0.36) + Math.sin(worldTime * 15 + side) * 2.0;
      ctx.globalAlpha = isAtk ? 0.94 : 0.72;
      drawGlintStar(fx, fy, fScale, '#f97316', '#fde047');
    }
    ctx.restore();
  } else if (spec.skillType === 'thunder_surge') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const bolts = isAtk || isTelegraph ? 3 : 2;
    for (let b = 0; b < bolts; b++) {
      const a0 = worldTime * 16 + b * 2.2 + e.id;
      const sx0 = facing * (drawW * (b === 0 ? 0.16 : -0.18));
      const sy0 = -drawH * (b === 0 ? 0.84 : 0.48);
      const m1x = sx0 + facing * 4 + Math.sin(a0) * 5;
      const m1y = sy0 + Math.cos(a0 * 1.4) * 5;
      const m2x = m1x + facing * 5 + Math.cos(a0 * 1.8) * 4;
      const m2y = m1y + Math.sin(a0 * 2.1) * 4;
      const ex = facing * (drawW * (0.32 + (b % 2) * 0.14));
      const ey = -drawH * (0.34 + b * 0.13) + Math.sin(a0 * 2) * 4;
      ctx.strokeStyle = '#0ea5e9';
      ctx.lineWidth = isAtk ? 3.2 : 2.1;
      ctx.globalAlpha = isAtk ? 0.88 : 0.64;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(m1x, m1y);
      ctx.lineTo(m2x, m2y);
      ctx.lineTo(ex, ey);
      ctx.stroke();
      ctx.strokeStyle = isAtk || isTelegraph ? '#fef08a' : '#a5f3fc';
      ctx.lineWidth = isAtk ? 1.4 : 0.95;
      ctx.stroke();
      if (b === 0 && (isAtk || isTelegraph)) {
        drawGlintStar(ex, ey, 2.8, '#22d3ee', '#fef08a');
      }
    }
    ctx.restore();
  } else if (spec.skillType === 'frost_claws' || spec.skillType === 'frostfang_pounce') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let i = 0; i < 4; i++) {
      const p = (worldTime * 1.9 + i * 0.25 + e.id * 0.2) % 1;
      const fx = facing * (drawW * 0.18 + Math.cos(worldTime * 4.5 + i * 1.7) * 9.5);
      const fy = -drawH * (0.2 + p * 0.62);
      const r = isAtk ? 3.6 : 2.5;
      ctx.globalAlpha = (1 - p) * (isAtk ? 0.95 : 0.72);
      drawGlintStar(fx, fy, r, '#38bdf8', '#e0f2fe');
    }
    ctx.restore();
  } else if (spec.skillType === 'sand_blades') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const swirl = (worldTime * 3.8 + e.id) % (Math.PI * 2);
    for (let ring = 0; ring < 2; ring++) {
      const yOff = ring * 6;
      ctx.strokeStyle = ring === 0 ? '#f59e0b' : '#fde047';
      ctx.lineWidth = (isAtk ? 2.6 : 1.4) - ring * 0.5;
      ctx.globalAlpha = (isAtk ? 0.9 : 0.6) - ring * 0.15;
      ctx.beginPath();
      ctx.moveTo(-facing * 14, -drawH * 0.24 - yOff);
      ctx.quadraticCurveTo(facing * 4, -drawH * 0.48 + Math.sin(swirl + ring) * 6, facing * 20, -drawH * 0.34 - yOff * 0.5);
      ctx.stroke();
    }
    if (isAtk || isDashing) {
      drawGlintStar(facing * 19, -drawH * 0.36, 3.0, '#f59e0b', '#fef08a');
    }
    ctx.restore();
  } else if (spec.skillType === 'swamp_smash') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let s = 0; s < 5; s++) {
      const sp = (worldTime * 1.6 + s * 0.2 + e.id * 0.17) % 1;
      const sxp = Math.sin(worldTime * 4.2 + s * 1.6) * 12 + facing * 3;
      const syp = -drawH * (0.16 + sp * 0.68);
      const r = (isAtk ? 3.4 : 2.3) * (1 - sp * 0.35);
      ctx.globalAlpha = (1 - sp) * (isAtk ? 0.94 : 0.68);
      drawGlintStar(sxp, syp, r, '#65a30d', '#bef264');
    }
    if (isAtk) {
      ctx.strokeStyle = '#a3e635';
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = Math.sin(atkProg * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.moveTo(facing * 2, -2);
      ctx.lineTo(facing * 12, -6);
      ctx.lineTo(facing * 22, -1);
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.skillType === 'soul_tentacles') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let st = 0; st < 4; st++) {
      const ca = worldTime * 4.8 + (st * Math.PI) / 2 + e.id;
      const ox = Math.cos(ca) * 11.5 + facing * 3;
      const oy = -drawH * 0.44 + Math.sin(ca) * 6;
      ctx.globalAlpha = isAtk ? 0.92 : 0.72;
      drawGlintStar(ox, oy, isAtk ? 3.4 : 2.5, '#a855f7', '#f0abfc');
    }
    ctx.restore();
  } else if (spec.skillType === 'crimson_cleaver') {
    if (isAtk || isTelegraph || isDashing) {
      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      const ax = facing * (drawW * 0.2);
      const ay = -drawH * 0.48;
      ctx.strokeStyle = '#991b1b';
      ctx.lineWidth = isAtk ? 5.2 : 2.8;
      ctx.globalAlpha = isAtk ? 0.9 : 0.68;
      ctx.beginPath();
      ctx.moveTo(ax - facing * 4, -drawH * 0.84);
      ctx.quadraticCurveTo(ax + facing * 22, ay - 6, facing * (drawW * 0.54), -drawH * 0.22);
      ctx.stroke();
      ctx.strokeStyle = isAtk ? '#fde047' : '#ef4444';
      ctx.lineWidth = isAtk ? 2.1 : 1.4;
      ctx.stroke();
      drawGlintStar(facing * (drawW * 0.52), -drawH * 0.24, 3.6, '#ef4444', '#fde047');
      ctx.restore();
    }
  } else if (spec.skillType === 'spider_scuttle') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const p = 0.6 + 0.4 * Math.sin(worldTime * 9.5 + e.id);
    ctx.globalAlpha = p * (isAtk ? 0.94 : 0.72);
    const ax = -facing * (drawW * 0.24);
    const ay = -drawH * 0.6;
    drawGlintStar(ax, ay, isAtk ? 4.2 : 2.9, '#c026d3', '#f0abfc');
    if (isPreShoot || isAtk) {
      ctx.strokeStyle = '#e879f9';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(facing * (drawW * 0.14), -drawH * 0.78);
      ctx.quadraticCurveTo(facing * (drawW * 0.34), -drawH * 0.86, facing * (drawW * 0.52), -drawH * 0.68);
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.skillType === 'plague_alchemy') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const ox = facing * (drawW * 0.35);
    const oy = -drawH * 0.54 + Math.sin(worldTime * 9 + e.id) * 1.8;
    const rad = (isAtk || isPreShoot ? 6.2 : 4.2) + Math.sin(worldTime * 15) * 0.9;
    ctx.strokeStyle = '#22c55e';
    ctx.lineWidth = 1.6;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.moveTo(ox, oy - rad);
    ctx.lineTo(ox + rad, oy);
    ctx.lineTo(ox, oy + rad);
    ctx.lineTo(ox - rad, oy);
    ctx.closePath();
    ctx.stroke();
    drawGlintStar(ox, oy, rad * 0.62, '#4ade80', '#bef264');
    ctx.restore();
  } else if (spec.skillType === 'phantom_charge') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let h = 0; h < 2; h++) {
      const fx = facing * (h === 0 ? -drawW * 0.22 : drawW * 0.28);
      const fy = h === 0 ? -3 : -drawH * 0.2;
      const fr = (isDashing || isAtk ? 4.8 : 3.0) + Math.sin(worldTime * 18 + h * 2) * 0.9;
      ctx.globalAlpha = 0.88;
      drawGlintStar(fx, fy, fr, '#22d3ee', '#bae6fd');
    }
    if (isDashing || isAtk) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.0;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(facing * 4, -drawH * 0.72);
      ctx.lineTo(facing * (drawW * 0.68), -drawH * 0.64);
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.skillType === 'rune_slam') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let r = 0; r < 2; r++) {
      const a = worldTime * 3.8 + r * Math.PI + e.id;
      const rx = facing * (r === 0 ? drawW * 0.34 : -drawW * 0.28) + Math.cos(a) * 3.2;
      const ry = -drawH * (isAtk ? 0.56 : 0.42) + Math.sin(a) * 3.2;
      ctx.save();
      ctx.translate(rx, ry);
      ctx.rotate(worldTime * (r === 0 ? 4 : -4));
      ctx.strokeStyle = isAtk ? '#a5f3fc' : '#06b6d4';
      ctx.lineWidth = 1.5;
      ctx.globalAlpha = isAtk ? 0.94 : 0.75;
      ctx.strokeRect(-3.4, -3.4, 6.8, 6.8);
      drawGlintStar(0, 0, isAtk ? 3.2 : 2.1, '#06b6d4', '#a5f3fc');
      ctx.restore();
    }
    ctx.restore();
  } else if (spec.skillType === 'blood_raven_dive') {
    if (isDiving || isAtk || Math.abs(e.vx) > 22) {
      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      for (let fIdx = 0; fIdx < 3; fIdx++) {
        const fy = -drawH * (0.42 + fIdx * 0.16) + Math.sin(worldTime * 13 + fIdx) * 3;
        const len = 18 + fIdx * 3;
        ctx.fillStyle = fIdx === 1 ? '#fde047' : '#e11d48';
        ctx.globalAlpha = 0.84;
        ctx.beginPath();
        ctx.moveTo(-facing * 5, fy - 1.4);
        ctx.lineTo(-facing * len, fy + 2.5);
        ctx.lineTo(-facing * 6, fy + 1.8);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  } else if (spec.skillType === 'chaos_morph') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const r = 4.6 + Math.sin(worldTime * 11 + e.id) * 1.4;
    ctx.strokeStyle = '#f472b6';
    ctx.lineWidth = 1.7;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.moveTo(facing * 2 - r * 1.4, -drawH * 0.48);
    ctx.lineTo(facing * 2, -drawH * 0.48 - r * 0.9);
    ctx.lineTo(facing * 2 + r * 1.4, -drawH * 0.48);
    ctx.lineTo(facing * 2, -drawH * 0.48 + r * 0.9);
    ctx.closePath();
    ctx.stroke();
    drawGlintStar(facing * 2, -drawH * 0.48, 2.8, '#d946ef', '#f0abfc');
    ctx.restore();
  } else if (spec.skillType === 'obsidian_quake') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Pulsing magma-crimson diamond core on chest
    const corePulse = 1 + Math.sin(worldTime * 9.5 + e.id) * 0.22 + (isAtk || isTelegraph ? 0.38 : 0);
    const cxCore = facing * (drawW * 0.12);
    const cyCore = -drawH * 0.56;
    ctx.globalAlpha = isAtk || isTelegraph ? 0.96 : 0.78;
    drawGlintStar(cxCore, cyCore, 4.2 * corePulse, '#ef4444', '#fde047');
    // Glowing crystal sparks on massive clawed fists
    for (const side of [-1, 1]) {
      const fx = facing * (side > 0 ? drawW * 0.36 : -drawW * 0.34);
      const fy = -drawH * (isAtk ? 0.44 : 0.32) + Math.sin(worldTime * 14 + side + e.id) * 1.8;
      drawGlintStar(fx, fy, isAtk ? 3.8 : 2.5, '#f97316', '#fde047');
    }
    // Seismic magma crystal spikes erupting along ground on attack or telegraph
    if (isAtk || isTelegraph) {
      const p = isAtk ? Math.sin(atkProg * Math.PI) : 0.72;
      ctx.globalAlpha = p * 0.92;
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(facing * 4, -1.5);
      ctx.lineTo(facing * 15, -5.5);
      ctx.lineTo(facing * 27, -1.5);
      ctx.stroke();
      for (let sp = 0; sp < 3; sp++) {
        const sx = facing * (10 + sp * 7);
        const sh = (6.5 + sp * 2.2) * p;
        ctx.fillStyle = sp % 2 === 0 ? '#ef4444' : '#f97316';
        ctx.beginPath();
        ctx.moveTo(sx - 2.6, 0);
        ctx.lineTo(sx, -sh);
        ctx.lineTo(sx + 2.6, 0);
        ctx.closePath();
        ctx.fill();
        drawGlintStar(sx, -sh, 2.0, '#f97316', '#fde047');
      }
    }
    ctx.restore();
  } else if (spec.skillType === 'star_vortex') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const vxCenter = -facing * (drawW * 0.04);
    const vyCenter = -drawH * 0.76;
    for (let s = 0; s < 5; s++) {
      const sa = worldTime * 4.4 + (s * Math.PI * 2) / 5 + e.id;
      const dist = 7.5 + (isAtk || isPreShoot ? 3.5 : 0);
      const sxp = vxCenter + Math.cos(sa) * dist;
      const syp = vyCenter + Math.sin(sa) * dist;
      ctx.globalAlpha = 0.9;
      drawGlintStar(sxp, syp, isAtk ? 3.0 : 2.2, '#0ea5e9', '#a5f3fc');
    }
    ctx.restore();
  } else if (spec.skillType === 'monarch_necromancy') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const staffTf = partTransforms.find((p) => p.part.role === 'weapon');
    const stAng = staffTf ? staffTf.tf.rot : 0;
    const orbX = facing * (drawW * 0.34 + Math.sin(stAng) * 8) + (staffTf ? staffTf.tf.dx * facing : 0);
    const orbY = -drawH * 0.78 + (staffTf ? staffTf.tf.dy : 0);
    ctx.globalAlpha = isAtk || isTelegraph || isPreShoot ? 0.96 : 0.78;
    drawGlintStar(orbX, orbY, (isAtk ? 5.2 : 3.4) + Math.sin(worldTime * 14) * 0.9, '#a855f7', '#fbbf24');
    // Floating necromantic soul runes orbiting the staff orb
    for (let r = 0; r < 3; r++) {
      const ra = worldTime * 3.8 + (r * Math.PI * 2) / 3 + e.id;
      const rx = orbX + Math.cos(ra) * (isAtk ? 8.5 : 5.5);
      const ry = orbY + Math.sin(ra) * 4.2;
      drawGlintStar(rx, ry, isAtk ? 2.4 : 1.7, '#c084fc', '#fde047');
    }
    ctx.restore();
  } else if (spec.skillType === 'crystal_scythe') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Orbiting translucent cyan crystal diamonds around body
    for (let cd = 0; cd < 4; cd++) {
      const ca = worldTime * 4.2 + (cd * Math.PI) / 2 + e.id;
      const cxp = Math.cos(ca) * 11.5;
      const cyp = -drawH * 0.44 + Math.sin(ca) * 5.0;
      ctx.globalAlpha = isAtk ? 0.92 : 0.7;
      drawGlintStar(cxp, cyp, isAtk ? 3.2 : 2.2, '#22d3ee', '#e879f9');
    }
    if (isAtk || isDashing || isTelegraph) {
      ctx.strokeStyle = '#c084fc';
      ctx.lineWidth = isAtk ? 3.6 : 2.0;
      ctx.globalAlpha = isAtk ? 0.9 : 0.65;
      ctx.beginPath();
      ctx.moveTo(facing * 2, -drawH * 0.88);
      ctx.quadraticCurveTo(facing * (drawW * 0.64), -drawH * 0.54, facing * (drawW * 0.48), -drawH * 0.14);
      ctx.stroke();
      drawGlintStar(facing * (drawW * 0.48), -drawH * 0.68, 3.4, '#e879f9', '#67e8f9');
    }
    ctx.restore();
  } else if (spec.skillType === 'leviathan_surge') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Swirling abyssal cyan surge whips & hydro orbs
    for (let lt = 0; lt < 4; lt++) {
      const p = (worldTime * 2.2 + lt * 0.25 + e.id * 0.2) % 1;
      const wave = Math.sin(worldTime * 8.5 + lt * 1.6 + e.id) * 4.5;
      const bx = facing * (drawW * 0.2 + lt * 2.2);
      const by = -drawH * (0.34 + (lt % 2) * 0.18) + wave * 0.4;
      ctx.globalAlpha = (1 - p) * (isAtk ? 0.94 : 0.74);
      drawGlintStar(bx + facing * p * 10, by - p * 8, isAtk ? 3.4 : 2.3, '#06b6d4', '#a5f3fc');
    }
    if (isAtk || isPreShoot) {
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2.2;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.moveTo(facing * 6, -drawH * 0.52);
      ctx.quadraticCurveTo(facing * 20, -drawH * 0.64, facing * 28, -drawH * 0.36);
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.skillType === 'ashen_ember_blade') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Rising cinders & blazing magma sword sparks
    for (let em = 0; em < 4; em++) {
      const p = (worldTime * 2.1 + em * 0.25 + e.id * 0.15) % 1;
      const ex = facing * (drawW * 0.28) + Math.sin(worldTime * 5.2 + em * 1.8) * 6;
      const ey = -drawH * (0.16 + p * 0.65);
      ctx.globalAlpha = (1 - p) * (isAtk ? 0.94 : 0.72);
      drawGlintStar(ex, ey, isAtk ? 3.2 : 2.2, '#f97316', '#fde047');
    }
    if (isAtk || isDashing || isTelegraph) {
      const p = isAtk ? Math.sin(atkProg * Math.PI) : 0.75;
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = isAtk ? 4.2 : 2.2;
      ctx.globalAlpha = p * 0.92;
      ctx.beginPath();
      ctx.moveTo(facing * 4, -drawH * 0.86);
      ctx.quadraticCurveTo(facing * (drawW * 0.62), -drawH * 0.48, facing * (drawW * 0.56), -drawH * 0.1);
      ctx.stroke();
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      drawGlintStar(facing * (drawW * 0.54), -drawH * 0.14, 3.8, '#fb923c', '#fde047');
    }
    ctx.restore();
  } else if (spec.skillType === 'doom_herald_edict') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Dual crimson hex sigils on raised casting hands + golden herald diamond halo
    for (const side of [-1, 1]) {
      const hx = facing * (side > 0 ? drawW * 0.34 : -drawW * 0.12);
      const hy = -drawH * (side > 0 ? 0.68 : 0.58) + Math.sin(worldTime * 11 + side) * 2.0;
      ctx.globalAlpha = isAtk || isPreShoot ? 0.96 : 0.76;
      drawGlintStar(hx, hy, isAtk || isPreShoot ? 4.4 : 2.8, '#e11d48', '#fbbf24');
    }
    // Swirling crimson herald energy ribbon at hem
    for (let r = 0; r < 2; r++) {
      const sw = worldTime * 5.5 + r * Math.PI + e.id;
      ctx.strokeStyle = r === 0 ? '#e11d48' : '#fbbf24';
      ctx.lineWidth = isAtk ? 2.2 : 1.4;
      ctx.globalAlpha = 0.78;
      ctx.beginPath();
      ctx.moveTo(-drawW * 0.38, -drawH * 0.14);
      ctx.quadraticCurveTo(Math.sin(sw) * 14, -drawH * 0.24 - r * 4, drawW * 0.38, -drawH * 0.12);
      ctx.stroke();
    }
    ctx.restore();
  } else if (spec.skillType === 'eclipse_cataclysm') {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    // Pulsing crimson eclipse chest core + shadow spike flares
    const pulse = 1 + Math.sin(worldTime * 10 + e.id) * 0.22 + (isAtk || isTelegraph ? 0.42 : 0);
    const cxCore = facing * (drawW * 0.08);
    const cyCore = -drawH * 0.6;
    ctx.globalAlpha = isAtk || isTelegraph ? 0.96 : 0.8;
    drawGlintStar(cxCore, cyCore, 4.4 * pulse, '#ef4444', '#fb7185');
    for (const side of [-1, 1]) {
      const fx = facing * (side > 0 ? drawW * 0.36 : -drawW * 0.34);
      const fy = -drawH * (isAtk ? 0.46 : 0.34) + Math.sin(worldTime * 14 + side) * 2.0;
      drawGlintStar(fx, fy, isAtk ? 4.0 : 2.6, '#ef4444', '#fde047');
    }
    ctx.restore();
  }

  // Predatory Glowing Demon Eye Glint Streak aligned to articulated head position
  if (!isStaggered) {
    const headEntry = partTransforms.find((p) => p.part.role === 'head');
    const hdx = headEntry ? headEntry.tf.dx * facing : 0;
    const hdy = headEntry ? headEntry.tf.dy : 0;
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const eyeX = facing * (drawW * spec.eyeOffsetX) + hdx;
    const eyeY = -drawH * spec.eyeOffsetY + hdy;
    const glintLen = isAtk || isDashing || isDiving ? 8.4 : isTelegraph ? 6.2 : 3.5;
    ctx.strokeStyle = isTelegraph ? '#fde047' : spec.rim;
    ctx.globalAlpha = isTelegraph ? 0.94 : 0.72;
    ctx.lineWidth = isTelegraph ? 1.9 : 1.35;
    ctx.beginPath();
    ctx.moveTo(eyeX - facing * 1.0, eyeY);
    ctx.lineTo(eyeX + facing * glintLen, eyeY - 0.7);
    ctx.stroke();
    ctx.fillStyle = isHellPhase ? spec.secondaryGlow : '#ffffff';
    ctx.beginPath();
    ctx.moveTo(eyeX, eyeY - 1.5);
    ctx.lineTo(eyeX + 1.5, eyeY);
    ctx.lineTo(eyeX, eyeY + 1.5);
    ctx.lineTo(eyeX - 1.5, eyeY);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Weapon / Casting Limb Charge Spark during telegraph or strike
  if (isTelegraph || isAtk) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const wx = facing * (drawW * spec.weaponOffsetX);
    const wy = -drawH * spec.weaponOffsetY;
    const flareR = (isAtk ? 4.8 : 3.4) + Math.sin(worldTime * 28) * 1.1;
    ctx.globalAlpha = 0.9;
    drawGlintStar(wx, wy, flareR, isAtk ? spec.rim : spec.glow, isAtk ? spec.secondaryGlow : spec.rim);
    ctx.restore();
  }

  // Hurt / Stagger Emissive Silhouette Flash matched 1:1 to every articulated limb
  if (isHurtBlink || (isStaggered && Math.floor(worldTime * 18) % 2 === 0)) {
    const flashCol = isStaggered ? '#fde047' : isHellPhase ? '#fb923c' : '#ffffff';
    const torsoFlash = getPartTintCanvas(torsoImg, flashCol);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = isStaggered ? 0.38 : isHellPhase ? 0.56 : 0.65;
    for (const { part, tf } of partTransforms) {
      if (part.layer === 'behind') drawAnimatedPart(part, tf, flashCol, 1);
    }
    ctx.drawImage(torsoFlash, spriteX, spriteY, drawW, drawH);
    for (const { part, tf } of partTransforms) {
      if (part.layer === 'front') drawAnimatedPart(part, tf, flashCol, 1);
    }
    ctx.restore();
  }

  // Telegraph Converging Charge Sparks + Directional Danger Chevron
  if (isTelegraph) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const chargeP = (worldTime * 3.8 + e.id * 0.25) % 1;
    const flash = 0.68 + Math.sin(worldTime * 28) * 0.32;
    const chevX = facing * (11 + (1 - chargeP) * 5);
    const chevY = -drawH * 0.48;

    ctx.strokeStyle = '#fde047';
    ctx.globalAlpha = flash * 0.92;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(chevX - facing * 4.2, chevY - 5.2);
    ctx.lineTo(chevX + facing * 1.8, chevY);
    ctx.lineTo(chevX - facing * 4.2, chevY + 5.2);
    ctx.stroke();

    ctx.strokeStyle = isHellPhase ? '#fb923c' : spec.rim;
    ctx.globalAlpha = flash * 0.72;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(chevX - facing * 8.2, chevY - 3.8);
    ctx.lineTo(chevX - facing * 3.0, chevY);
    ctx.lineTo(chevX - facing * 8.2, chevY + 3.8);
    ctx.stroke();

    for (let c = 0; c < 3; c++) {
      const ca = worldTime * 6 + (c * Math.PI * 2) / 3;
      const cr = (1 - chargeP) * 14 + 2;
      const px = facing * 6 + Math.cos(ca) * cr;
      const py = -drawH * 0.46 + Math.sin(ca) * cr * 0.7;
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

  // Dynamic Tapered 2.5D Crescent Slash Wave when attacking
  if (isAtk && atkProg > 0.22 && atkProg < 0.96) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.globalAlpha = Math.sin(((atkProg - 0.22) / 0.74) * Math.PI) * 0.96;
    ctx.translate(facing * (drawW * 0.28), -drawH * 0.46);

    const drawTaperCrescent = (outerR: number, thick: number, fillCol: string) => {
      const segs = 10;
      ctx.fillStyle = fillCol;
      ctx.beginPath();
      for (let i = 0; i <= segs; i++) {
        const u = i / segs;
        const a = -1.18 + u * 2.36;
        const jag = isHellPhase && i % 2 === 1 ? 1.12 : 1.0;
        const px = Math.cos(a) * outerR * jag * facing;
        const py = Math.sin(a) * outerR * jag;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      for (let i = segs; i >= 0; i--) {
        const u = i / segs;
        const a = -1.18 + u * 2.36;
        const pinch = Math.sin(u * Math.PI);
        const rIn = outerR - thick * pinch;
        const px = Math.cos(a) * rIn * facing;
        const py = Math.sin(a) * rIn;
        ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    };

    const baseR = spec.isHeavy ? 18.2 : 15.6;
    drawTaperCrescent(baseR + 1.2, 6.2, '#06010a');
    drawTaperCrescent(baseR, 4.6, spec.glow);
    drawTaperCrescent(baseR - 1.2, 2.1, isHellPhase ? spec.secondaryGlow : '#ffffff');

    if (
      spec.skillType === 'dual_blades' ||
      spec.skillType === 'sand_blades' ||
      spec.skillType === 'crimson_cleaver' ||
      spec.skillType === 'crystal_scythe' ||
      spec.skillType === 'ashen_ember_blade' ||
      spec.skillType === 'eclipse_cataclysm'
    ) {
      ctx.strokeStyle =
        spec.skillType === 'sand_blades' || spec.skillType === 'ashen_ember_blade' ? '#fde047' : spec.rim;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-facing * 6, -13);
      ctx.lineTo(facing * 16, 13);
      ctx.stroke();
    }

    const tipA = (facing === 1 ? 0 : Math.PI) + (atkProg - 0.5) * 1.8;
    render3DCrystalParticle(ctx, Math.cos(tipA) * baseR, Math.sin(tipA) * baseR, 2.7, worldTime, 0, spec.rim, isHellPhase);
    ctx.restore();
  }

  ctx.restore();

  // Staggered / Armor-Broken Orbiting Daze Diamonds above demon brow
  if (isStaggered) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    for (let s = 0; s < 3; s++) {
      const a = worldTime * 7.5 + (s * Math.PI * 2) / 3;
      const sxPos = cx + Math.cos(a) * 9.5;
      const syPos = e.y - 6 + Math.sin(a) * 2.8;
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

function renderNightmareWeaver25D(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  worldTime: number,
  isHellPhase: boolean
): void {
  const cx = e.x + e.w / 2;
  const footY = e.y + e.h;
  const facing = e.facing;

  if (e.animState === 'death') {
    const deathProg = Math.min(1, 1 - Math.max(0, e.deathTimer ?? 0) / 0.38);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - deathProg * 0.9);
    const burstR = 8 + deathProg * 20;
    ctx.strokeStyle = '#9333ea';
    ctx.lineWidth = 2.0 * (1 - deathProg * 0.5);
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + deathProg * 0.8;
      ctx.beginPath();
      ctx.moveTo(cx, footY - 16);
      ctx.lineTo(cx + Math.cos(a) * burstR, footY - 16 + Math.sin(a) * burstR * 0.72);
      ctx.stroke();
    }
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2 + e.id;
      const dist = 4 + deathProg * 20;
      render3DCrystalParticle(
        ctx,
        cx + Math.cos(a) * dist,
        footY - 16 + Math.sin(a) * dist * 0.65 - deathProg * 8,
        2.8 * (1 - deathProg * 0.45),
        worldTime * 2.5,
        i,
        i % 2 === 0 ? '#e879f9' : '#9333ea',
        isHellPhase
      );
    }
    ctx.restore();
    return;
  }

  const isStaggered = (e.staggerTimer ?? 0) > 0;
  const isHurt = e.hurtTimer > 0;
  const isAtk = (e.attackTimer > 0 || e.animState === 'attack') && !isStaggered;
  const isPreShoot = !isStaggered && e.shootCooldown > 0 && e.shootCooldown < 0.42;
  const isTelegraph = !isStaggered && (e.specialState === 'telegraph' || isPreShoot);
  const atkProg = isAtk ? Math.max(0, Math.min(1, 1 - e.attackTimer / 0.46)) : 0;
  const hoverY = isStaggered ? 1.5 : Math.sin(worldTime * 6.2 + e.id) * 3.4 - 9.0;
  const jitterX = isStaggered ? Math.sin(worldTime * 50 + e.id) * 1.5 : 0;
  const bodyY = footY - 18 + hoverY;

  // Ground shadow
  ctx.save();
  ctx.fillStyle = isHellPhase ? 'rgba(5, 1, 7, 0.58)' : 'rgba(4, 6, 18, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx + jitterX * 0.5, footY + 0.5, 13.5, 3.0, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Rotating diamond ground sigil
  ctx.save();
  ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
  ctx.strokeStyle = '#9333ea';
  ctx.globalAlpha = 0.52;
  ctx.lineWidth = 1.25;
  const rRot = worldTime * 2.1 + e.id;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = rRot + (i * Math.PI) / 2;
    const px = cx + Math.cos(a) * 13.5;
    const py = footY - 0.5 + Math.sin(a) * 4.8;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.translate(cx + jitterX, bodyY);
  const tilt = isStaggered ? -facing * 0.2 : isAtk ? facing * 0.18 * Math.sin(atkProg * Math.PI) : Math.sin(worldTime * 3.8 + e.id) * 0.06;
  ctx.rotate(tilt);

  // Back 3 articulated spider legs + purple silk threads weaving between joints
  const legDefs = [
    { side: -1, ox: -5, oy: -4, kx: -14, ky: -12, tx: -18, ty: 8, phase: 0.0 },
    { side: -1, ox: -6, oy: 0, kx: -17, ky: -4, tx: -20, ty: 15, phase: 1.4 },
    { side: -1, ox: -4, oy: 4, kx: -12, ky: 6, tx: -14, ty: 20, phase: 2.7 },
    { side: 1, ox: 5, oy: -4, kx: 15, ky: -11, tx: 19, ty: 7, phase: 0.7 },
    { side: 1, ox: 6, oy: 0, kx: 18, ky: -3, tx: 22, ty: 14, phase: 2.1 },
    { side: 1, ox: 4, oy: 4, kx: 13, ky: 6, tx: 15, ty: 20, phase: 3.4 },
  ];

  // Trailing silk threads under body
  ctx.save();
  ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
  for (let s = 0; s < 3; s++) {
    const sw = Math.sin(worldTime * 7.2 + s * 1.9 + e.id) * 4.5;
    ctx.strokeStyle = s === 1 ? '#f0abfc' : '#a855f7';
    ctx.globalAlpha = isAtk || isTelegraph ? 0.88 : 0.62;
    ctx.lineWidth = s === 1 ? 1.4 : 1.05;
    ctx.beginPath();
    ctx.moveTo((s - 1) * 4, 4);
    ctx.quadraticCurveTo((s - 1) * 7 + sw, 13, (s - 1) * 9 - sw * 0.6, 22);
    ctx.stroke();
  }
  ctx.restore();

  // Draw articulated spider limbs (layer 0 = far, layer 1 = near)
  for (const leg of legDefs) {
    const swing = Math.sin(worldTime * (isAtk ? 15 : 8.2) + leg.phase + e.id) * (isAtk ? 5.2 : 2.8);
    const strikeReach = isAtk && leg.side === facing ? Math.sin(atkProg * Math.PI) * 7.5 : 0;
    const kx = leg.kx + swing * 0.45 + strikeReach * facing * 0.5;
    const ky = leg.ky - Math.abs(swing) * 0.6 - strikeReach * 0.45;
    const tx = leg.tx + swing * 0.75 + strikeReach * facing;
    const ty = leg.ty + Math.cos(worldTime * 7.5 + leg.phase) * 2.2 - strikeReach * 0.2;

    // 2.5D depth outline
    ctx.strokeStyle = '#07020f';
    ctx.lineWidth = 4.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(leg.ox, leg.oy);
    ctx.lineTo(kx, ky);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    // Dark obsidian-violet chitin segment
    ctx.strokeStyle = isHurt && Math.floor(worldTime * 30) % 2 === 0 ? '#fb923c' : '#3b0764';
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Inner bright purple highlight & claw tip
    ctx.strokeStyle = '#c084fc';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.moveTo(leg.ox, leg.oy - 0.5);
    ctx.lineTo(kx, ky - 0.6);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.fillStyle = '#f0abfc';
    ctx.beginPath();
    ctx.moveTo(tx, ty - 2.0);
    ctx.lineTo(tx + 2.0, ty);
    ctx.lineTo(tx, ty + 2.0);
    ctx.lineTo(tx - 2.0, ty);
    ctx.closePath();
    ctx.fill();
  }

  // Pulsing shadow abdomen behind carapace
  ctx.fillStyle = '#0c0318';
  ctx.strokeStyle = '#7e22ce';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-facing * 3, -9);
  ctx.lineTo(-facing * 11, -3);
  ctx.lineTo(-facing * 9, 7);
  ctx.lineTo(-facing * 1, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Main floating shadow-spider carapace
  ctx.fillStyle = isHurt && Math.floor(worldTime * 30) % 2 === 0 ? '#fb923c' : '#1e0836';
  ctx.strokeStyle = '#e879f9';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(facing * 8, -5);
  ctx.lineTo(facing * 9, 3);
  ctx.lineTo(0, 8);
  ctx.lineTo(-facing * 7, 3);
  ctx.lineTo(-facing * 6, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Central Nightmare Amethyst Core
  const coreR = (isAtk || isTelegraph ? 4.2 : 3.0) + Math.sin(worldTime * 11 + e.id) * 0.7;
  ctx.fillStyle = '#a855f7';
  ctx.beginPath();
  ctx.moveTo(0, -coreR);
  ctx.lineTo(coreR, 0);
  ctx.lineTo(0, coreR);
  ctx.lineTo(-coreR, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f5d0fe';
  ctx.fillRect(-1.1, -1.1, 2.2, 2.2);

  // Crown horns + 4 Glowing Crimson-Violet Spider Eyes
  ctx.fillStyle = '#4c1d95';
  ctx.beginPath();
  ctx.moveTo(-3, -8);
  ctx.lineTo(-7, -16);
  ctx.lineTo(-1, -10);
  ctx.moveTo(3, -8);
  ctx.lineTo(7, -16);
  ctx.lineTo(1, -10);
  ctx.fill();

  const eyeOffsets: Array<[number, number, string]> = [
    [facing * 3.5, -4.5, '#f43f5e'],
    [facing * 6.2, -3.5, '#f0abfc'],
    [facing * 4.5, -1.5, '#fb7185'],
    [facing * 7.0, -1.0, '#f43f5e'],
  ];
  for (const [ex, ey, col] of eyeOffsets) {
    ctx.fillStyle = col;
    ctx.fillRect(ex - 1, ey - 1, 2, 2);
  }

  // Telegraph or Attack Magic Thread Volley Flare
  if (isTelegraph || isAtk) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    ctx.strokeStyle = isTelegraph ? '#fde047' : '#e879f9';
    ctx.lineWidth = isAtk ? 2.2 : 1.5;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(facing * 8, -2);
    ctx.quadraticCurveTo(facing * 18, -10 + Math.sin(worldTime * 22) * 4, facing * 26, -2);
    ctx.moveTo(facing * 8, 2);
    ctx.quadraticCurveTo(facing * 18, 10 - Math.sin(worldTime * 22) * 4, facing * 26, 2);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function renderEnemy25D(
  ctx: CanvasRenderingContext2D,
  e: Enemy,
  worldTime: number,
  isHellPhase = false
): void {
  if (e.kind === 'nightmare_weaver') {
    renderNightmareWeaver25D(ctx, e, worldTime, isHellPhase);
    return;
  }
  if (isAssetDemonKind(e.kind)) {
    const assetSpec = getAssetDemonSpec(e.kind);
    const asset = getLoadedDemonAsset(e.kind);
    if (assetSpec && asset) {
      renderAssetDemon25D(ctx, e, assetSpec, asset, worldTime, isHellPhase);
      return;
    }
  }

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

  // Telegraph Converging Charge Sparks + Crisp Directional Danger Chevron pulled inward before strike
  if (isTelegraph) {
    ctx.save();
    ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
    const chargeP = (worldTime * 3.8 + e.id * 0.25) % 1;
    const flash = 0.68 + Math.sin(worldTime * 28) * 0.32;
    const chevX = facing * (10 + (1 - chargeP) * 5);
    const chevY = -drawSize * 0.48;

    ctx.strokeStyle = '#fde047';
    ctx.globalAlpha = flash * 0.92;
    ctx.lineWidth = 1.65;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(chevX - facing * 4.2, chevY - 5.2);
    ctx.lineTo(chevX + facing * 1.8, chevY);
    ctx.lineTo(chevX - facing * 4.2, chevY + 5.2);
    ctx.stroke();

    ctx.strokeStyle = isHellPhase ? '#fb923c' : spec.rim;
    ctx.globalAlpha = flash * 0.72;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.moveTo(chevX - facing * 8.2, chevY - 3.8);
    ctx.lineTo(chevX - facing * 3.0, chevY);
    ctx.lineTo(chevX - facing * 8.2, chevY + 3.8);
    ctx.stroke();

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
  if (isAssetDemonKind(e.kind)) {
    const assetSpec = getAssetDemonSpec(e.kind);
    const asset = getLoadedDemonAsset(e.kind);
    if (assetSpec && asset) {
      const drawH = assetSpec.drawH;
      const drawW = drawH * asset.aspect;
      const sil = img.facing === 1 ? asset.rimR : asset.rimL;
      const cx = img.x + e.w / 2;
      const footY = img.y + e.h;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = Math.max(0, img.alpha * 0.44);
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      ctx.drawImage(sil, cx - drawW * 0.5, footY - drawH + Math.sin(worldTime * 8) * 0.4, drawW, drawH);
      ctx.restore();
      return;
    }
  }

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
