import { render3DDiamond } from './diamond3d';
import {
  render3DAetherShard,
  render3DHealthOrb,
  render3DPowerOrb,
  render3DSecretRelic,
} from './objects3d';
import type { Collectible, WorldTheme } from './types';

/**
 * 2.5D+ ("~2.75D") Axonometric Depth & 3D Collectible Primitives for Shadow of Aether.
 * Provides neighbor-aware extruded stone/platform decks & cliff faces (top+right projection
 * dx = +4.8, dy = -3.8), deep overhang drop shadows, true 3D Z-sorted collectibles,
 * volumetric 2.5D Hero Kael depth extrusion + flowing scarf/cloak, and 3D shield domes.
 */

export const DEPTH_DX = 4.8;
export const DEPTH_DY = -3.8;

export interface TileNeighborOpen {
  topOpen: boolean;
  botOpen: boolean;
  leftOpen: boolean;
  rightOpen: boolean;
}

function getThemeDepthColors(theme: WorldTheme): {
  topDeck: string;
  topLip: string;
  rightCliff: string;
  rightDark: string;
  vein: string;
} {
  switch (theme) {
    case 'ruins':
    case 'sanctum':
      return {
        topDeck: '#85581f',
        topLip: 'rgba(253, 224, 71, 0.42)',
        rightCliff: '#3b2009',
        rightDark: '#1c0e03',
        vein: 'rgba(251, 191, 36, 0.25)',
      };
    case 'stronghold':
    case 'armada':
      return {
        topDeck: '#5c182d',
        topLip: 'rgba(251, 113, 133, 0.36)',
        rightCliff: '#2d0815',
        rightDark: '#16030a',
        vein: 'rgba(244, 63, 94, 0.22)',
      };
    case 'caves':
    case 'alchemy_lab':
    case 'secret':
      return {
        topDeck: '#33225e',
        topLip: 'rgba(103, 232, 249, 0.4)',
        rightCliff: '#1b1138',
        rightDark: '#0b061a',
        vein: 'rgba(192, 132, 252, 0.28)',
      };
    case 'yggdrasil':
    case 'forest':
    case 'necropolis':
      return {
        topDeck: '#144d35',
        topLip: 'rgba(74, 222, 128, 0.36)',
        rightCliff: '#08291b',
        rightDark: '#03120b',
        vein: 'rgba(52, 211, 153, 0.22)',
      };
    case 'clocktower':
      return {
        topDeck: '#543e1b',
        topLip: 'rgba(251, 191, 36, 0.38)',
        rightCliff: '#291c0a',
        rightDark: '#140c04',
        vein: 'rgba(245, 158, 11, 0.24)',
      };
    case 'hell_brimstone':
      return {
        topDeck: '#5c1808',
        topLip: 'rgba(251, 146, 60, 0.44)',
        rightCliff: '#2a0903',
        rightDark: '#120301',
        vein: 'rgba(249, 115, 22, 0.28)',
      };
    case 'hell_ash':
      return {
        topDeck: '#3f3f46',
        topLip: 'rgba(245, 158, 11, 0.36)',
        rightCliff: '#1e1b24',
        rightDark: '#0b0910',
        vein: 'rgba(251, 113, 133, 0.22)',
      };
    case 'hell_crimson':
      return {
        topDeck: '#6b0f26',
        topLip: 'rgba(251, 113, 133, 0.44)',
        rightCliff: '#340511',
        rightDark: '#170207',
        vein: 'rgba(244, 63, 94, 0.3)',
      };
    case 'hell_void':
      return {
        topDeck: '#3d1569',
        topLip: 'rgba(192, 132, 252, 0.44)',
        rightCliff: '#1b0733',
        rightDark: '#0b0217',
        vein: 'rgba(168, 85, 247, 0.3)',
      };
    case 'hell_magma':
      return {
        topDeck: '#6e2104',
        topLip: 'rgba(251, 191, 36, 0.46)',
        rightCliff: '#330c02',
        rightDark: '#140401',
        vein: 'rgba(245, 158, 11, 0.32)',
      };
    case 'hell_chains':
      return {
        topDeck: '#334155',
        topLip: 'rgba(249, 115, 22, 0.42)',
        rightCliff: '#17202b',
        rightDark: '#090c12',
        vein: 'rgba(251, 146, 60, 0.26)',
      };
    case 'hell_forge':
      return {
        topDeck: '#54300c',
        topLip: 'rgba(253, 224, 71, 0.42)',
        rightCliff: '#291504',
        rightDark: '#120801',
        vein: 'rgba(251, 191, 36, 0.28)',
      };
    case 'hell_nightmare':
      return {
        topDeck: '#54124a',
        topLip: 'rgba(232, 121, 249, 0.44)',
        rightCliff: '#260622',
        rightDark: '#0e020d',
        vein: 'rgba(244, 63, 94, 0.28)',
      };
    case 'hell_obsidian':
      return {
        topDeck: '#14333d',
        topLip: 'rgba(45, 212, 191, 0.38)',
        rightCliff: '#091921',
        rightDark: '#04090e',
        vein: 'rgba(244, 63, 94, 0.26)',
      };
    case 'hell_inferno':
      return {
        topDeck: '#7a0d17',
        topLip: 'rgba(251, 146, 60, 0.46)',
        rightCliff: '#3b0409',
        rightDark: '#190104',
        vein: 'rgba(253, 224, 71, 0.3)',
      };
    case 'hell_throne':
      return {
        topDeck: '#5c2c0a',
        topLip: 'rgba(253, 224, 71, 0.48)',
        rightCliff: '#2b0912',
        rightDark: '#120207',
        vein: 'rgba(251, 191, 36, 0.34)',
      };
    default:
      return {
        topDeck: '#334663',
        topLip: 'rgba(125, 211, 252, 0.34)',
        rightCliff: '#141e33',
        rightDark: '#090e1a',
        vein: 'rgba(148, 163, 184, 0.22)',
      };
  }
}

export function renderGroundShadow25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  groundY: number,
  rx: number,
  ry = Math.max(1.4, rx * 0.28),
  alpha = 0.45
): void {
  ctx.save();
  const grad = ctx.createRadialGradient(cx, groundY, rx * 0.08, cx, groundY, rx);
  grad.addColorStop(0, `rgba(4, 6, 16, ${alpha})`);
  grad.addColorStop(0.62, `rgba(4, 6, 16, ${alpha * 0.55})`);
  grad.addColorStop(1, 'rgba(4, 6, 16, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(cx, groundY, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Pass-1 Neighbor-Aware Axonometric 2.5D+ Depth Plane Renderer:
 * Draws cohesive perspective walkable top deck faces, extruded right-hand cliff walls
 * (only on open edges so adjacent tiles merge seamlessly), and overhang soffit shadows.
 */
export function renderTileDepth25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: WorldTheme,
  neighbors: TileNeighborOpen,
  isOneWay = false
): void {
  const dx = isOneWay ? 3.8 : DEPTH_DX;
  const dy = isOneWay ? -3.0 : DEPTH_DY;
  const pal = getThemeDepthColors(theme);

  ctx.save();

  // 1. Extruded Right Cliff Side Wall (drawn ONLY on open right edges so seams never overlap)
  if (neighbors.rightOpen) {
    const g = ctx.createLinearGradient(x + w, y, x + w + dx, y);
    g.addColorStop(0, pal.rightCliff);
    g.addColorStop(0.55, pal.rightDark);
    g.addColorStop(1, '#040208');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.lineTo(x + w + dx, y + h + dy);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();

    // Stratified 2.5D masonry/rock seam lines & glowing mineral/magma fissures on side wall
    if (!isOneWay && h >= 12) {
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x + w, y + h * 0.36);
      ctx.lineTo(x + w + dx, y + h * 0.36 + dy);
      ctx.moveTo(x + w, y + h * 0.72);
      ctx.lineTo(x + w + dx, y + h * 0.72 + dy);
      ctx.stroke();

      // Glowing magma / crystal fissure running obliquely down side cliff
      ctx.strokeStyle = pal.vein;
      ctx.lineWidth = theme.startsWith('hell_') ? 0.9 : 0.7;
      ctx.beginPath();
      ctx.moveTo(x + w + 0.35, y + 1);
      ctx.lineTo(x + w + 0.35, y + h - 1);
      ctx.moveTo(x + w + dx * 0.35, y + h * 0.25 + dy * 0.35);
      ctx.lineTo(x + w + dx * 0.72, y + h * 0.62 + dy * 0.72);
      ctx.stroke();
    }
  }

  // 2. Oblique Perspective Walkable Top Deck Plane (drawn ONLY on open top surfaces)
  if (neighbors.topOpen) {
    const deckGrad = ctx.createLinearGradient(x, y + dy, x, y);
    deckGrad.addColorStop(0, pal.rightDark);
    deckGrad.addColorStop(0.45, pal.topDeck);
    deckGrad.addColorStop(1, pal.topLip);
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.moveTo(x - 0.08, y);
    ctx.lineTo(x + dx, y + dy);
    ctx.lineTo(x + w + dx + 0.08, y + dy);
    ctx.lineTo(x + w + 0.08, y);
    ctx.closePath();
    ctx.fill();

    // Dual receding perspective paver joints & chamfer rim highlight
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.34)';
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.33, y);
    ctx.lineTo(x + w * 0.33 + dx, y + dy);
    ctx.moveTo(x + w * 0.68, y);
    ctx.lineTo(x + w * 0.68 + dx, y + dy);
    ctx.stroke();

    // Glowing mineral / lava inlay along the mid-depth seam on every tile deck
    ctx.strokeStyle = pal.vein;
    ctx.lineWidth = 0.65;
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.45 + 1.5, y + dy * 0.45);
    ctx.lineTo(x + w + dx * 0.45 - 1.5, y + dy * 0.45);
    ctx.stroke();

    // Distant horizon bevel highlight along far back top edge (amber/crimson rim in Phase 2 Hell)
    ctx.strokeStyle = theme.startsWith('hell_') ? pal.topLip : 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(x + dx, y + dy);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.stroke();
  }

  // 3. Deep Overhang Ambient Occlusion Drop-Shadow beneath ceilings / floating blocks
  if (neighbors.botOpen) {
    const drop = isOneWay ? 4.2 : 6.4;
    const shGrad = ctx.createLinearGradient(x, y + h, x, y + h + drop);
    shGrad.addColorStop(0, 'rgba(3, 4, 12, 0.68)');
    shGrad.addColorStop(0.55, 'rgba(3, 4, 12, 0.28)');
    shGrad.addColorStop(1, 'rgba(3, 4, 12, 0)');
    ctx.fillStyle = shGrad;
    ctx.fillRect(x, y + h, w + (neighbors.rightOpen ? dx * 0.65 : 0), drop);
  }

  ctx.restore();
}

export function renderTileExtrusion25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: WorldTheme,
  isOneWay = false
): void {
  renderTileDepth25D(
    ctx,
    x,
    y,
    w,
    h,
    theme,
    { topOpen: true, botOpen: true, leftOpen: true, rightOpen: true },
    isOneWay
  );
}

/**
 * Draws a crisp 2.5D+ extruded rectangular block (pillars, breakables, altars, battlements).
 */
export function renderBoxExtrusion25D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  theme: WorldTheme,
  dx = 4.2,
  dy = -3.4
): void {
  const pal = getThemeDepthColors(theme);
  ctx.save();
  // Top deck
  ctx.fillStyle = pal.topDeck;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w, y);
  ctx.closePath();
  ctx.fill();

  // Right depth plane
  ctx.fillStyle = pal.rightCliff;
  ctx.beginPath();
  ctx.moveTo(x + w, y);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.lineTo(x + w + dx, y + h + dy);
  ctx.lineTo(x + w, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = theme.startsWith('hell_') ? 'rgba(251, 146, 60, 0.16)' : 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 0.6;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + dx, y + dy);
  ctx.lineTo(x + w + dx, y + dy);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders EVERY in-world collectible as a genuine 3D projected Z-sorted polyhedron
 * floating cleanly above a 2.5D elliptical ground shadow & energy reflection.
 */
export function renderCollectible25D(
  ctx: CanvasRenderingContext2D,
  kind: Collectible['kind'],
  cx: number,
  cy: number,
  baseY: number,
  time: number,
  id: number,
  noWhite = false
): void {
  const bob = Math.sin(time * 4.2 + id * 1.3) * 1.7;
  const drawY = cy + bob;
  const shadowY = baseY + 0.5;

  // Grounded 2.5D shadow shrinks subtly as collectible bobs higher
  const heightRatio = 1 - Math.max(-1.7, Math.min(1.7, bob)) * 0.08;
  renderGroundShadow25D(
    ctx,
    cx,
    shadowY,
    (kind === 'secret_relic' ? 7.4 : 6.0) * heightRatio,
    1.6,
    0.5
  );

  // Subtle colored ground reflection under floating 3D object
  ctx.save();
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  ctx.fillStyle =
    kind === 'diamond' || kind === 'aether_shard'
      ? 'rgba(56, 189, 248, 0.25)'
      : kind === 'health_orb'
      ? 'rgba(244, 63, 94, 0.26)'
      : 'rgba(253, 224, 71, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, shadowY - 0.3, 4.2 * heightRatio, 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (kind === 'diamond') {
    render3DDiamond(ctx, cx, drawY, 6.4, time, id * 1.15, { glow: true, sparkles: !noWhite, noWhite });
    return;
  }
  if (kind === 'aether_shard') {
    render3DAetherShard(ctx, cx, drawY, 5.4, time, id * 0.9, noWhite);
    return;
  }
  if (kind === 'health_orb') {
    render3DHealthOrb(ctx, cx, drawY, 5.1, time, id * 0.9, noWhite);
    return;
  }
  if (kind === 'power_orb') {
    render3DPowerOrb(ctx, cx, drawY, 5.2, time, id * 0.9, noWhite);
    return;
  }
  render3DSecretRelic(ctx, cx, drawY, 6.2, time, id * 0.9, noWhite);
}

/**
 * Renders volumetric 2.5D+ depth layering around Hero Kael:
 * - Projected directional drop silhouette shadow + ground contact shadow
 * - Sculpted flowing 2.5D obsidian-cyan cape behind shoulder/torso
 * - Volumetric tapered dual-tone 2.5D scarf ribbon
 */
export function renderHero25DBackPass(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: 1 | -1,
  vx: number,
  vy: number,
  worldTime: number,
  scarfNodes: { x: number; y: number }[],
  glowColor: string,
  accentColor = '#a5f3fc',
  noWhite = false
): void {
  // 1. Dual 2.5D Grounded Shadow (contact puddle + oblique direction cast shadow)
  renderGroundShadow25D(ctx, footX, footY + 0.5, 7.6, 2.0, 0.52);
  renderGroundShadow25D(ctx, footX + 2.4, footY - 0.4, 5.8, 1.5, 0.26);

  // 2. Flowing 2.5D Sculpted Obsidian Aether / Hellfire Mantle behind Kael
  const wind = Math.sin(worldTime * 7.5) * 1.4 - vx * 0.032;
  const lift = Math.max(-5, Math.min(4, vy * 0.015));
  const shoulderX = footX - facing * 2.2;
  const shoulderY = footY - 12.8;
  const hemX = shoulderX - facing * 7.8 + wind;
  const hemY = footY - 2.6 + lift;

  ctx.save();
  // Dark depth underside of cloak
  ctx.fillStyle = noWhite ? '#120309' : '#070b18';
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(shoulderX - facing * 5.2 + wind * 0.4, shoulderY + 4, hemX + facing * 1.1, hemY + 0.8);
  ctx.lineTo(footX - facing * 1.5, footY - 3.5);
  ctx.closePath();
  ctx.fill();

  // Lit cloak front bevel with glowing trim edge matched to phase/sword
  const cloakGrad = ctx.createLinearGradient(shoulderX, shoulderY, hemX, hemY);
  cloakGrad.addColorStop(0, noWhite ? '#2e0818' : '#1e293b');
  cloakGrad.addColorStop(0.55, noWhite ? '#190512' : '#0f172a');
  cloakGrad.addColorStop(1, noWhite ? '#581c2e' : '#164e63');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(shoulderX + facing * 0.6, shoulderY);
  ctx.quadraticCurveTo(shoulderX - facing * 4.5 + wind * 0.5, shoulderY + 3.2, hemX, hemY);
  ctx.lineTo(footX - facing * 1.2, footY - 4.2);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = glowColor;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 0.5);
  ctx.quadraticCurveTo(shoulderX - facing * 4.6 + wind * 0.5, shoulderY + 3.2, hemX, hemY);
  ctx.stroke();
  ctx.restore();

  // 3. Smooth Tapered 2.5D Dual-Layer Scarf Ribbon
  if (scarfNodes.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Dark shadow depth back-ribbon
    for (let i = 0; i < scarfNodes.length - 1; i++) {
      const a = scarfNodes[i];
      const b = scarfNodes[i + 1];
      const t = i / (scarfNodes.length - 1);
      ctx.strokeStyle = noWhite ? '#2e0514' : '#083344';
      ctx.lineWidth = Math.max(1.2, 3.0 - t * 1.5);
      ctx.beginPath();
      ctx.moveTo(a.x + 0.7, a.y + 0.8);
      ctx.lineTo(b.x + 0.7, b.y + 0.8);
      ctx.stroke();
    }
    // Front luminous ribbon matched to equipped sword / phase
    for (let i = 0; i < scarfNodes.length - 1; i++) {
      const a = scarfNodes[i];
      const b = scarfNodes[i + 1];
      const t = i / (scarfNodes.length - 1);
      ctx.strokeStyle =
        i === scarfNodes.length - 2
          ? noWhite
            ? accentColor
            : '#a5f3fc'
          : i === 0
          ? noWhite
            ? '#9f1239'
            : '#0891b2'
          : glowColor;
      ctx.lineWidth = Math.max(0.9, 2.3 - t * 1.15);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
}

export function renderHero25DFrontRim(
  ctx: CanvasRenderingContext2D,
  footX: number,
  footY: number,
  facing: 1 | -1,
  squashX: number,
  squashY: number,
  rimColor = '#a5f3fc',
  noWhite = false
): void {
  // Subtle 2.5D specular visor glint + shoulder pauldron light rim
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(squashX, squashY);

  // Specular pauldron & brow rim-highlight
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  ctx.globalAlpha = noWhite ? 0.34 : 0.42;
  ctx.fillStyle = rimColor;
  ctx.beginPath();
  ctx.ellipse(facing * 1.2, -14.8, 3.2, 1.0, facing * 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Glowing 2.5D visor crystal eye flare
  ctx.globalAlpha = 0.8;
  ctx.fillStyle = noWhite ? '#fbbf24' : '#e0f2fe';
  ctx.beginPath();
  ctx.arc(facing * 2.5, -13.1, 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

export function renderShieldDome25D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  primaryColor: string,
  accentColor: string,
  noWhite = false
): void {
  ctx.save();
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';

  if (noWhite) {
    // Angular octagonal barrier fortress in Hell / Demon phase (ZERO closed circular halo rings!)
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
    grad.addColorStop(0, 'rgba(251, 146, 60, 0.08)');
    grad.addColorStop(0.75, `${primaryColor}28`);
    grad.addColorStop(1, `${accentColor}58`);
    ctx.fillStyle = grad;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = time * 0.8 + (i * Math.PI) / 4;
      const px = cx + Math.cos(a) * radius;
      const py = cy + Math.sin(a) * radius;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = primaryColor;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 0.9;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    for (let i = 0; i < 4; i++) {
      const a = -time * 1.6 + (i * Math.PI) / 2;
      const px = cx + Math.cos(a) * radius * 0.84;
      const py = cy + Math.sin(a) * radius * 0.84;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
    return;
  }

  const grad = ctx.createRadialGradient(cx - radius * 0.28, cy - radius * 0.28, radius * 0.1, cx, cy, radius);
  grad.addColorStop(0, 'rgba(255,255,255,0.1)');
  grad.addColorStop(0.75, `${primaryColor}2b`);
  grad.addColorStop(1, `${accentColor}6a`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = primaryColor;
  ctx.lineWidth = 1.35;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = accentColor;
  ctx.lineWidth = 0.9;
  ctx.globalAlpha = 0.76;
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius, radius * 0.34, 0.28, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(cx, cy, radius * Math.max(0.18, Math.abs(Math.cos(time * 1.8))), radius, -0.22, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}
