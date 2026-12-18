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
    case 'forest':
      return {
        topDeck: '#1c5c3e',
        topLip: 'rgba(163, 230, 53, 0.44)',
        rightCliff: '#0c2b21',
        rightDark: '#04120e',
        vein: 'rgba(110, 231, 183, 0.28)',
      };
    case 'ruins':
      return {
        topDeck: '#8c5820',
        topLip: 'rgba(254, 240, 138, 0.44)',
        rightCliff: '#42220b',
        rightDark: '#1c0c04',
        vein: 'rgba(251, 191, 36, 0.28)',
      };
    case 'caves':
      return {
        topDeck: '#28326b',
        topLip: 'rgba(125, 211, 252, 0.44)',
        rightCliff: '#13173d',
        rightDark: '#07091c',
        vein: 'rgba(192, 132, 252, 0.34)',
      };
    case 'stronghold':
      return {
        topDeck: '#63142a',
        topLip: 'rgba(253, 164, 175, 0.4)',
        rightCliff: '#300715',
        rightDark: '#140208',
        vein: 'rgba(244, 63, 94, 0.28)',
      };
    case 'yggdrasil':
      return {
        topDeck: '#1a5948',
        topLip: 'rgba(134, 239, 172, 0.42)',
        rightCliff: '#102e33',
        rightDark: '#07141c',
        vein: 'rgba(192, 132, 252, 0.3)',
      };
    case 'alchemy_lab':
      return {
        topDeck: '#362473',
        topLip: 'rgba(240, 171, 252, 0.44)',
        rightCliff: '#1b1240',
        rightDark: '#09061f',
        vein: 'rgba(232, 121, 249, 0.32)',
      };
    case 'clocktower':
      return {
        topDeck: '#61461c',
        topLip: 'rgba(253, 224, 71, 0.42)',
        rightCliff: '#2e2112',
        rightDark: '#120c07',
        vein: 'rgba(245, 158, 11, 0.28)',
      };
    case 'necropolis':
      return {
        topDeck: '#1d4d2c',
        topLip: 'rgba(217, 249, 157, 0.4)',
        rightCliff: '#0c2618',
        rightDark: '#04100a',
        vein: 'rgba(132, 204, 22, 0.3)',
      };
    case 'armada':
      return {
        topDeck: '#542616',
        topLip: 'rgba(251, 146, 60, 0.4)',
        rightCliff: '#1b263b',
        rightDark: '#090f1c',
        vein: 'rgba(56, 189, 248, 0.28)',
      };
    case 'sanctum':
      return {
        topDeck: '#946218',
        topLip: 'rgba(254, 249, 195, 0.48)',
        rightCliff: '#47250c',
        rightDark: '#1c0c04',
        vein: 'rgba(45, 212, 191, 0.34)',
      };
    case 'secret':
      return {
        topDeck: '#274c94',
        topLip: 'rgba(254, 240, 138, 0.52)',
        rightCliff: '#132654',
        rightDark: '#070f29',
        vein: 'rgba(125, 211, 252, 0.38)',
      };
    case 'hell_brimstone':
      return {
        topDeck: '#611908',
        topLip: 'rgba(251, 146, 60, 0.46)',
        rightCliff: '#2c0a03',
        rightDark: '#120301',
        vein: 'rgba(249, 115, 22, 0.3)',
      };
    case 'hell_ash':
      return {
        topDeck: '#434652',
        topLip: 'rgba(251, 146, 60, 0.38)',
        rightCliff: '#20212b',
        rightDark: '#0c0c12',
        vein: 'rgba(249, 115, 22, 0.26)',
      };
    case 'hell_crimson':
      return {
        topDeck: '#700f28',
        topLip: 'rgba(251, 113, 133, 0.46)',
        rightCliff: '#360512',
        rightDark: '#170207',
        vein: 'rgba(244, 63, 94, 0.32)',
      };
    case 'hell_void':
      return {
        topDeck: '#431675',
        topLip: 'rgba(216, 180, 254, 0.46)',
        rightCliff: '#1d0738',
        rightDark: '#0b0217',
        vein: 'rgba(168, 85, 247, 0.34)',
      };
    case 'hell_magma':
      return {
        topDeck: '#782405',
        topLip: 'rgba(253, 224, 71, 0.48)',
        rightCliff: '#360d02',
        rightDark: '#140401',
        vein: 'rgba(245, 158, 11, 0.36)',
      };
    case 'hell_chains':
      return {
        topDeck: '#37465c',
        topLip: 'rgba(249, 115, 22, 0.44)',
        rightCliff: '#18212e',
        rightDark: '#090c12',
        vein: 'rgba(251, 146, 60, 0.28)',
      };
    case 'hell_forge':
      return {
        topDeck: '#5c340d',
        topLip: 'rgba(253, 224, 71, 0.45)',
        rightCliff: '#2b1605',
        rightDark: '#120801',
        vein: 'rgba(251, 191, 36, 0.3)',
      };
    case 'hell_nightmare':
      return {
        topDeck: '#5b1450',
        topLip: 'rgba(240, 171, 252, 0.46)',
        rightCliff: '#290624',
        rightDark: '#0e020d',
        vein: 'rgba(244, 63, 94, 0.3)',
      };
    case 'hell_obsidian':
      return {
        topDeck: '#143b47',
        topLip: 'rgba(94, 234, 212, 0.42)',
        rightCliff: '#091b24',
        rightDark: '#04090e',
        vein: 'rgba(244, 63, 94, 0.28)',
      };
    case 'hell_inferno':
      return {
        topDeck: '#820e18',
        topLip: 'rgba(253, 224, 71, 0.48)',
        rightCliff: '#3d0409',
        rightDark: '#190104',
        vein: 'rgba(251, 146, 60, 0.34)',
      };
    case 'hell_throne':
      return {
        topDeck: '#632e0c',
        topLip: 'rgba(253, 224, 71, 0.5)',
        rightCliff: '#2e0814',
        rightDark: '#120207',
        vein: 'rgba(251, 191, 36, 0.36)',
      };
    case 'arena_0':
      return {
        topDeck: '#cbd5e1',
        topLip: 'rgba(253, 224, 71, 0.52)',
        rightCliff: '#475569',
        rightDark: '#1e293b',
        vein: 'rgba(56, 189, 248, 0.32)',
      };
    case 'arena_1':
      return {
        topDeck: '#9d174d',
        topLip: 'rgba(251, 207, 232, 0.5)',
        rightCliff: '#500724',
        rightDark: '#1f030e',
        vein: 'rgba(244, 114, 182, 0.32)',
      };
    case 'arena_2':
      return {
        topDeck: '#0891b2',
        topLip: 'rgba(165, 243, 252, 0.55)',
        rightCliff: '#164e63',
        rightDark: '#082f49',
        vein: 'rgba(45, 212, 191, 0.38)',
      };
    case 'arena_3':
      return {
        topDeck: '#155e75',
        topLip: 'rgba(34, 211, 238, 0.54)',
        rightCliff: '#0f172a',
        rightDark: '#020617',
        vein: 'rgba(232, 121, 249, 0.36)',
      };
    case 'arena_4':
      return {
        topDeck: '#0f766e',
        topLip: 'rgba(153, 246, 228, 0.5)',
        rightCliff: '#134e4a',
        rightDark: '#042f2e',
        vein: 'rgba(52, 211, 153, 0.34)',
      };
    case 'arena_5':
      return {
        topDeck: '#b45309',
        topLip: 'rgba(253, 230, 138, 0.5)',
        rightCliff: '#78350f',
        rightDark: '#451a03',
        vein: 'rgba(52, 211, 153, 0.34)',
      };
    case 'arena_6':
      return {
        topDeck: '#7e22ce',
        topLip: 'rgba(250, 232, 255, 0.52)',
        rightCliff: '#4c1d95',
        rightDark: '#2e1065',
        vein: 'rgba(244, 114, 182, 0.36)',
      };
    case 'arena_7':
      return {
        topDeck: '#b45309',
        topLip: 'rgba(254, 215, 170, 0.5)',
        rightCliff: '#451a03',
        rightDark: '#271003',
        vein: 'rgba(251, 191, 36, 0.34)',
      };
    case 'arena_8':
      return {
        topDeck: '#4338ca',
        topLip: 'rgba(221, 214, 254, 0.52)',
        rightCliff: '#1e1b4b',
        rightDark: '#0f0e29',
        vein: 'rgba(251, 191, 36, 0.36)',
      };
    case 'arena_9':
      return {
        topDeck: '#1d4ed8',
        topLip: 'rgba(254, 240, 138, 0.54)',
        rightCliff: '#1e3a8a',
        rightDark: '#0a1433',
        vein: 'rgba(96, 165, 250, 0.38)',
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
  const isHell = theme.startsWith('hell_');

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

    // Overhang drop-shadow cast by top slab onto recessed right cliff face
    ctx.fillStyle = 'rgba(2, 3, 10, 0.52)';
    ctx.beginPath();
    ctx.moveTo(x + w, y);
    ctx.lineTo(x + w + dx, y + dy);
    ctx.lineTo(x + w + dx, y + dy + Math.min(4.2, h * 0.28));
    ctx.lineTo(x + w, y + Math.min(4.2, h * 0.28));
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

      // Glowing magma / crystal / moss fissure running obliquely down side cliff
      ctx.strokeStyle = pal.vein;
      ctx.lineWidth = isHell ? 0.95 : 0.75;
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
    deckGrad.addColorStop(0.42, pal.topDeck);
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
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(x + dx * 0.45 + 1.5, y + dy * 0.45);
    ctx.lineTo(x + w + dx * 0.45 - 1.5, y + dy * 0.45);
    ctx.stroke();

    // Sculpted paver corner glints on alternating stone slabs
    if ((Math.floor(x / Math.max(1, w)) & 1) === 0) {
      ctx.fillStyle = pal.topLip;
      ctx.fillRect(x + dx * 0.22 + 2.2, y + dy * 0.22 - 0.3, 2.2, 0.75);
      ctx.fillRect(x + w * 0.72 + dx * 0.65, y + dy * 0.65 - 0.3, 1.8, 0.7);
    }

    // Crisp front chamfer edge highlight right where player's boots touch the ledge
    ctx.strokeStyle = pal.topLip;
    ctx.lineWidth = 0.72;
    ctx.beginPath();
    ctx.moveTo(x + 0.3, y - 0.15);
    ctx.lineTo(x + w - 0.3, y - 0.15);
    ctx.stroke();

    // Distant horizon bevel highlight along far back top edge (amber/crimson rim in Phase 2 Hell)
    ctx.strokeStyle = isHell ? pal.topLip : 'rgba(255, 255, 255, 0.26)';
    ctx.lineWidth = 0.75;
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
  noWhite = false,
  race?: 'angel' | 'demon' | 'hybrid' | 'shadow' | null,
  shadowGroundY?: number
): void {
  // 1. Dual 2.5D Grounded Shadow projected onto raycast floor plane (scales cleanly with jump altitude)
  const resolvedGroundY =
    typeof shadowGroundY === 'number' && Number.isFinite(shadowGroundY)
      ? Math.max(footY, shadowGroundY)
      : footY;
  const alt = Math.max(0, resolvedGroundY - footY);
  const altScale = 1 / (1 + alt * 0.016);
  const altAlpha = Math.max(0.16, 0.54 * altScale);
  renderGroundShadow25D(ctx, footX, resolvedGroundY + 0.5, 7.8 * altScale, 2.1 * altScale, altAlpha);
  renderGroundShadow25D(ctx, footX + 2.4 * altScale, resolvedGroundY - 0.4, 6.0 * altScale, 1.6 * altScale, altAlpha * 0.52);

  // 1B. Grounded Race Ritual Seal under Boots (matching reference gothic circles)
  if (race) {
    ctx.save();
    const rot = worldTime * 1.55;
    const pulse = 1 + Math.sin(worldTime * 4.5) * 0.06;
    const rx = 13.4 * pulse;
    const ry = 3.8 * pulse;
    if (race === 'angel') {
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      const groundGlow = ctx.createRadialGradient(footX, footY + 0.3, 1, footX, footY + 0.3, rx * 1.24);
      groundGlow.addColorStop(0, 'rgba(224, 242, 254, 0.32)');
      groundGlow.addColorStop(0.45, 'rgba(254, 243, 199, 0.3)');
      groundGlow.addColorStop(0.78, 'rgba(245, 158, 11, 0.22)');
      groundGlow.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = groundGlow;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.24, ry * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#d97706';
      ctx.globalAlpha = 0.88;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.06, ry * 1.06, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = 0.88;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 0.82, ry * 0.82, 0, 0, Math.PI * 2);
      ctx.stroke();

      // Rotating celestial hexagram star + astrolabe ticks inscribed inside halo ring (ZERO crosses)
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 0.78;
      for (let tri = 0; tri < 2; tri++) {
        ctx.beginPath();
        for (let i = 0; i < 3; i++) {
          const a = rot * (tri === 0 ? 1 : -1) + (i * Math.PI * 2) / 3 + tri * (Math.PI / 3);
          const px = footX + Math.cos(a) * rx * 0.9;
          const py = footY + 0.3 + Math.sin(a) * ry * 0.9;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.stroke();
      }
      // 4 multi-hue diamond star nodes + 4 fine bronze astrolabe pips
      for (let i = 0; i < 8; i++) {
        const a = rot + (i * Math.PI) / 4;
        const nx = footX + Math.cos(a) * rx * (i % 2 === 0 ? 1.04 : 0.92);
        const ny = footY + 0.3 + Math.sin(a) * ry * (i % 2 === 0 ? 1.04 : 0.92);
        ctx.fillStyle = i % 2 === 0 ? (i % 4 === 0 ? '#ffffff' : '#7dd3fc') : '#f59e0b';
        const dSize = i % 2 === 0 ? 1.45 : 0.9;
        ctx.beginPath();
        ctx.moveTo(nx, ny - dSize);
        ctx.lineTo(nx + dSize * 0.85, ny);
        ctx.lineTo(nx, ny + dSize);
        ctx.lineTo(nx - dSize * 0.85, ny);
        ctx.closePath();
        ctx.fill();
      }
    } else if (race === 'demon') {
      const bloodGlow = ctx.createRadialGradient(footX, footY + 0.3, 1, footX, footY + 0.3, rx * 1.24);
      bloodGlow.addColorStop(0, 'rgba(251, 146, 60, 0.34)');
      bloodGlow.addColorStop(0.48, 'rgba(225, 29, 72, 0.38)');
      bloodGlow.addColorStop(0.82, 'rgba(127, 29, 29, 0.28)');
      bloodGlow.addColorStop(1, 'rgba(10, 2, 5, 0)');
      ctx.fillStyle = bloodGlow;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.24, ry * 1.26, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cracked 8-point fiery demon seal + inner magma fissures
      ctx.strokeStyle = '#e11d48';
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const a = rot * 0.85 + (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 1.12 : 0.72;
        const px = footX + Math.cos(a) * rx * rad;
        const py = footY + 0.3 + Math.sin(a) * ry * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();

      // Magma crack spokes radiating outward
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 0.85;
      for (let c = 0; c < 4; c++) {
        const ca = -rot * 0.6 + (c * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(footX + Math.cos(ca) * rx * 0.32, footY + 0.3 + Math.sin(ca) * ry * 0.32);
        ctx.lineTo(footX + Math.cos(ca + 0.14) * rx * 0.7, footY + 0.3 + Math.sin(ca + 0.14) * ry * 0.7);
        ctx.lineTo(footX + Math.cos(ca - 0.08) * rx * 1.05, footY + 0.3 + Math.sin(ca - 0.08) * ry * 1.05);
        ctx.stroke();
      }

      // Glowing ember fissure ring + molten runes
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 0.66, ry * 0.66, 0, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = -rot + (i * Math.PI) / 2;
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#fb923c';
        const mx = footX + Math.cos(a) * rx * 0.98;
        const my = footY + 0.3 + Math.sin(a) * ry * 0.98;
        ctx.beginPath();
        ctx.moveTo(mx, my - 1.3);
        ctx.lineTo(mx + 1.1, my);
        ctx.lineTo(mx, my + 1.3);
        ctx.lineTo(mx - 1.1, my);
        ctx.closePath();
        ctx.fill();
      }
    } else if (race === 'hybrid') {
      ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
      const hybGlow = ctx.createRadialGradient(footX, footY + 0.3, 1, footX, footY + 0.3, rx * 1.24);
      hybGlow.addColorStop(0, 'rgba(240, 249, 255, 0.24)');
      hybGlow.addColorStop(0.4, 'rgba(56, 189, 248, 0.3)');
      hybGlow.addColorStop(0.75, 'rgba(168, 85, 247, 0.28)');
      hybGlow.addColorStop(1, 'rgba(232, 121, 249, 0)');
      ctx.fillStyle = hybGlow;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.24, ry * 1.28, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#38bdf8';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.04, ry * 1.04, 0, rot + Math.PI * 0.5, rot + Math.PI * 1.5);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.04, ry * 1.04, 0, rot - Math.PI * 0.5, rot + Math.PI * 0.5);
      ctx.stroke();

      // Inner counter-rotating dual polarity arcs
      ctx.lineWidth = 0.9;
      ctx.strokeStyle = '#67e8f9';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 0.68, ry * 0.68, 0, -rot * 1.3, -rot * 1.3 + Math.PI);
      ctx.stroke();
      ctx.strokeStyle = '#c084fc';
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 0.68, ry * 0.68, 0, -rot * 1.3 + Math.PI, -rot * 1.3 + Math.PI * 2);
      ctx.stroke();

      // Orbiting Electric-Blue & Neon-Violet Polarity Stones on ground plane
      for (let i = 0; i < 4; i++) {
        const a = rot + (i * Math.PI) / 2;
        const sx = footX + Math.cos(a) * rx * 1.04;
        const sy = footY + 0.3 + Math.sin(a) * ry * 1.04;
        ctx.fillStyle = i % 2 === 0 ? '#7dd3fc' : '#e879f9';
        ctx.beginPath();
        ctx.arc(sx, sy, i % 2 === 0 ? 1.45 : 1.35, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (race === 'shadow') {
      // Abyssal void event-horizon puddle + dual counter-spinning deep purple rune rings & vortex crescents
      const vGlow = ctx.createRadialGradient(footX, footY + 0.3, 1.5, footX, footY + 0.3, rx * 1.28);
      vGlow.addColorStop(0, 'rgba(3, 1, 10, 0.96)');
      vGlow.addColorStop(0.55, 'rgba(76, 29, 149, 0.72)');
      vGlow.addColorStop(0.84, 'rgba(168, 85, 247, 0.36)');
      vGlow.addColorStop(1, 'rgba(232, 121, 249, 0)');
      ctx.fillStyle = vGlow;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.26, ry * 1.26, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#9333ea';
      ctx.globalAlpha = 0.92;
      ctx.lineWidth = 1.35;
      ctx.setLineDash([4.5, 2.2]);
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 1.04, ry * 1.04, 0, rot, rot + Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#f0abfc';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.ellipse(footX, footY + 0.3, rx * 0.68, ry * 0.68, 0, -rot * 1.5, -rot * 1.5 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 4 swirling eclipse sigil diamonds on shadow perimeter
      for (let i = 0; i < 4; i++) {
        const a = -rot * 1.2 + (i * Math.PI) / 2;
        const nx = footX + Math.cos(a) * rx * 0.94;
        const ny = footY + 0.3 + Math.sin(a) * ry * 0.94;
        ctx.fillStyle = i % 2 === 0 ? '#e879f9' : '#7c3aed';
        ctx.beginPath();
        ctx.moveTo(nx, ny - 1.3);
        ctx.lineTo(nx + 1.0, ny);
        ctx.lineTo(nx, ny + 1.3);
        ctx.lineTo(nx - 1.0, ny);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // 2. Flowing 2.5D Sculpted Race / Aether / Hellfire Mantle behind Kael
  const wind = Math.sin(worldTime * 7.5) * 1.45 - vx * 0.032;
  const lift = Math.max(-5, Math.min(4, vy * 0.015));
  const shoulderX = footX - facing * 2.2;
  const shoulderY = footY - 12.8;
  const hemX = shoulderX - facing * 8.6 + wind;
  const hemY = footY - 2.3 + lift;

  const cloakTop =
    race === 'angel'
      ? '#e0f2fe'
      : race === 'demon'
      ? '#58091b'
      : race === 'hybrid'
      ? '#67e8f9'
      : race === 'shadow'
      ? '#3b0764'
      : noWhite
      ? '#2e0818'
      : '#1e293b';
  const cloakMid =
    race === 'angel'
      ? '#f8fafc'
      : race === 'demon'
      ? '#160308'
      : race === 'hybrid'
      ? '#2563eb'
      : race === 'shadow'
      ? '#090314'
      : noWhite
      ? '#190512'
      : '#0f172a';
  const cloakBot =
    race === 'angel'
      ? '#d97706'
      : race === 'demon'
      ? '#fb923c'
      : race === 'hybrid'
      ? '#9333ea'
      : race === 'shadow'
      ? '#a855f7'
      : noWhite
      ? '#581c2e'
      : '#164e63';
  const cloakEdge =
    race === 'angel'
      ? '#fef3c7'
      : race === 'demon'
      ? '#ef4444'
      : race === 'hybrid'
      ? '#e879f9'
      : race === 'shadow'
      ? '#e879f9'
      : glowColor;

  ctx.save();
  // Dark depth underside of cloak
  ctx.fillStyle = race === 'angel' ? '#e2e8f0' : noWhite || race === 'demon' ? '#120309' : race === 'shadow' ? '#030108' : race === 'hybrid' ? '#1e1b4b' : '#070b18';
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY);
  ctx.quadraticCurveTo(shoulderX - facing * 5.6 + wind * 0.4, shoulderY + 4, hemX + facing * 1.1, hemY + 0.9);
  ctx.lineTo(footX - facing * 1.5, footY - 3.5);
  ctx.closePath();
  ctx.fill();

  // Lit cloak front bevel with Race-sculpted feathered, jagged, split, or wispy abyssal hem
  const cloakGrad = ctx.createLinearGradient(shoulderX, shoulderY, hemX, hemY);
  cloakGrad.addColorStop(0, cloakTop);
  cloakGrad.addColorStop(0.55, cloakMid);
  cloakGrad.addColorStop(1, cloakBot);
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(shoulderX + facing * 0.6, shoulderY);
  ctx.quadraticCurveTo(shoulderX - facing * 5.0 + wind * 0.5, shoulderY + 3.2, hemX, hemY);
  const hemEndX = footX - facing * 1.2;
  const hemEndY = footY - 4.2;
  if (race === 'shadow' || race === 'demon') {
    const midHemX = (hemX + hemEndX) * 0.5;
    const midHemY = (hemY + hemEndY) * 0.5;
    ctx.lineTo(hemX + facing * 1.8, hemY - 0.9);
    ctx.lineTo(midHemX - facing * 2.9, midHemY + 2.3);
    ctx.lineTo(midHemX + facing * 0.6, midHemY - 0.8);
    ctx.lineTo(hemEndX - facing * 1.8, hemEndY + 1.4);
  } else if (race === 'angel') {
    const midHemX = (hemX + hemEndX) * 0.5;
    const midHemY = (hemY + hemEndY) * 0.5;
    ctx.quadraticCurveTo(midHemX - facing * 1.6, midHemY + 1.4, midHemX, midHemY + 0.2);
    ctx.quadraticCurveTo(hemEndX - facing * 1.2, hemEndY + 1.2, hemEndX, hemEndY);
  }
  ctx.lineTo(hemEndX, hemEndY);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = cloakEdge;
  ctx.globalAlpha = 0.88;
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(shoulderX, shoulderY + 0.5);
  ctx.quadraticCurveTo(shoulderX - facing * 5.0 + wind * 0.5, shoulderY + 3.2, hemX, hemY);
  ctx.stroke();

  if (race === 'hybrid') {
    // Dual-hue frost-cyan & neon-orchid split trim accent along inner mantle ridge
    ctx.strokeStyle = '#38bdf8';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 0.78;
    ctx.beginPath();
    ctx.moveTo(shoulderX - facing * 0.6, shoulderY + 2.0);
    ctx.quadraticCurveTo(shoulderX - facing * 3.8 + wind * 0.4, shoulderY + 5.2, hemX + facing * 1.4, hemY - 1.2);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Smooth Tapered 2.5D Dual-Layer XPBD Scarf Ribbon (quadratic midpoint spline)
  if (scarfNodes.length >= 2) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const scarfBack =
      race === 'angel'
        ? '#b45309'
        : race === 'demon'
        ? '#4c0519'
        : race === 'hybrid'
        ? '#1e1b4b'
        : race === 'shadow'
        ? '#1e1038'
        : noWhite
        ? '#2e0514'
        : '#083344';
    const scarfTip =
      race === 'angel'
        ? '#fef08a'
        : race === 'demon'
        ? '#fb923c'
        : race === 'hybrid'
        ? '#7dd3fc'
        : race === 'shadow'
        ? '#e879f9'
        : noWhite
        ? accentColor
        : '#a5f3fc';
    const scarfRoot =
      race === 'angel'
        ? '#f59e0b'
        : race === 'demon'
        ? '#ef4444'
        : race === 'hybrid'
        ? '#a855f7'
        : race === 'shadow'
        ? '#7c3aed'
        : noWhite
        ? '#9f1239'
        : '#0891b2';

    const drawRibbonSeg = (
      idx: number,
      offX: number,
      offY: number
    ) => {
      const nLen = scarfNodes.length;
      const p0 = idx === 0
        ? scarfNodes[0]
        : {
            x: (scarfNodes[idx - 1].x + scarfNodes[idx].x) * 0.5,
            y: (scarfNodes[idx - 1].y + scarfNodes[idx].y) * 0.5,
          };
      const ctrl = scarfNodes[idx];
      const p1 = idx === nLen - 2
        ? scarfNodes[idx + 1]
        : {
            x: (scarfNodes[idx].x + scarfNodes[idx + 1].x) * 0.5,
            y: (scarfNodes[idx].y + scarfNodes[idx + 1].y) * 0.5,
          };
      ctx.beginPath();
      ctx.moveTo(p0.x + offX, p0.y + offY);
      ctx.quadraticCurveTo(ctrl.x + offX, ctrl.y + offY, p1.x + offX, p1.y + offY);
      ctx.stroke();
    };

    for (let i = 0; i < scarfNodes.length - 1; i++) {
      const t = i / (scarfNodes.length - 1);
      ctx.strokeStyle = scarfBack;
      ctx.lineWidth = Math.max(1.1, 3.0 - t * 1.75);
      drawRibbonSeg(i, 0.7, 0.8);
    }
    for (let i = 0; i < scarfNodes.length - 1; i++) {
      const t = i / (scarfNodes.length - 1);
      ctx.strokeStyle =
        i >= scarfNodes.length - 3
          ? scarfTip
          : i <= 1
          ? scarfRoot
          : cloakEdge;
      ctx.lineWidth = Math.max(0.85, 2.3 - t * 1.35);
      drawRibbonSeg(i, 0, 0);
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
  noWhite = false,
  race?: 'angel' | 'demon' | 'hybrid' | 'shadow' | null
): void {
  // Subtle 2.5D specular visor glint + shoulder pauldron light rim matched to Race
  ctx.save();
  ctx.translate(footX, footY);
  ctx.scale(squashX, squashY);

  const pauldronRim =
    race === 'angel'
      ? '#fef3c7'
      : race === 'demon'
      ? '#fb923c'
      : race === 'hybrid'
      ? '#38bdf8'
      : race === 'shadow'
      ? '#e879f9'
      : rimColor;

  ctx.globalCompositeOperation = noWhite || race === 'shadow' ? 'source-over' : 'lighter';
  ctx.globalAlpha = noWhite ? 0.42 : 0.58;
  ctx.fillStyle = pauldronRim;
  ctx.beginPath();
  ctx.ellipse(facing * 1.2, -14.8, 3.2, 1.0, facing * 0.15, 0, Math.PI * 2);
  ctx.fill();

  if (race === 'hybrid') {
    ctx.fillStyle = '#c084fc';
    ctx.beginPath();
    ctx.ellipse(-facing * 1.1, -14.6, 2.4, 0.85, -facing * 0.15, 0, Math.PI * 2);
    ctx.fill();
  }

  // Glowing 2.5D eye flare
  ctx.globalAlpha = 0.95;
  ctx.fillStyle =
    race === 'angel'
      ? '#e0f2fe'
      : race === 'demon'
      ? '#fbbf24'
      : race === 'hybrid'
      ? '#7dd3fc'
      : race === 'shadow'
      ? '#f0abfc'
      : noWhite
      ? '#fbbf24'
      : '#e0f2fe';
  ctx.beginPath();
  ctx.arc(facing * 2.5, -13.1, race === 'shadow' ? 0.88 : 0.92, 0, Math.PI * 2);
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
  noWhite = false,
  shieldVariant: 'aether' | 'divine' | 'fusion' = 'aether'
): void {
  ctx.save();
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';

  if (shieldVariant === 'divine') {
    // Angel F (Divine Shield): Pearl-white, ice-silver, warm champagne & bronze-amber faceted spherical dome (ZERO crosses)
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.15, cx, cy, radius * 1.1);
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.24)');
    grad.addColorStop(0.52, 'rgba(254, 243, 199, 0.28)');
    grad.addColorStop(0.84, 'rgba(245, 158, 11, 0.58)');
    grad.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Subtle hexagonal prism lattice + Seraph Sun-Wing Mandala inside Divine dome (zero crosses)
    ctx.save();
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.42)';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = time * 0.7 + (i * Math.PI) / 3;
      const hx = cx + Math.cos(a) * radius * 0.94;
      const hy = cy + Math.sin(a) * radius * 0.94;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(224, 242, 254, 0.86)';
    ctx.lineWidth = 1.25;
    for (let tri = 0; tri < 2; tri++) {
      ctx.beginPath();
      for (let i = 0; i < 3; i++) {
        const a = time * (tri === 0 ? 1.25 : -1.25) + (i * Math.PI * 2) / 3 + tri * (Math.PI / 3);
        const px = cx + Math.cos(a) * radius * 0.78;
        const py = cy + Math.sin(a) * radius * 0.78;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }
    for (const s of [-1, 1] as const) {
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.92)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + s * radius * 0.25, cy + radius * 0.15);
      ctx.quadraticCurveTo(cx + s * radius * 0.92, cy - radius * 0.18, cx + s * radius * 0.74, cy - radius * 0.68);
      ctx.stroke();
    }
    ctx.restore();

    // Crisp outer pearl-white & bronze dual rim + swirling sky-silver & warm-amber ribbons
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.07, 0, Math.PI * 2);
    ctx.stroke();

    for (let r = 0; r < 2; r++) {
      ctx.strokeStyle = r === 0 ? '#bae6fd' : '#f59e0b';
      ctx.lineWidth = 1.45;
      ctx.beginPath();
      ctx.ellipse(cx, cy, radius * 0.98, radius * 0.42, time * (r === 0 ? 1.5 : -1.2) + r * 0.8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 4 orbiting multi-hue diamond barrier seals
    for (let i = 0; i < 4; i++) {
      const a = time * 2.4 + (i * Math.PI) / 2;
      const dx = cx + Math.cos(a) * radius;
      const dy = cy + Math.sin(a) * radius;
      ctx.fillStyle = i % 2 === 0 ? '#e0f2fe' : '#fbbf24';
      ctx.beginPath();
      ctx.moveTo(dx, dy - 2.3);
      ctx.lineTo(dx + 1.8, dy);
      ctx.lineTo(dx, dy + 2.3);
      ctx.lineTo(dx - 1.8, dy);
      ctx.closePath();
      ctx.fill();
    }

    ctx.strokeStyle = 'rgba(217, 119, 6, 0.82)';
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.84, radius * 1.05, radius * 0.26, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return;
  }

  if (shieldVariant === 'fusion') {
    // Hybrid F (Fusion Shield): Multi-shade Frost-Cyan-Cobalt & Amethyst-Orchid-Plum faceted lightning dome (zero crosses)
    const grad = ctx.createRadialGradient(cx, cy, radius * 0.14, cx, cy, radius * 1.1);
    grad.addColorStop(0, 'rgba(240, 249, 255, 0.24)');
    grad.addColorStop(0.42, 'rgba(56, 189, 248, 0.3)');
    grad.addColorStop(0.75, 'rgba(147, 51, 234, 0.56)');
    grad.addColorStop(1, 'rgba(232, 121, 249, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.08, 0, Math.PI * 2);
    ctx.fill();

    // Inner hexagonal plasma lattice
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = -time * 0.9 + (i * Math.PI) / 3;
      const hx = cx + Math.cos(a) * radius * 0.92;
      const hy = cy + Math.sin(a) * radius * 0.92;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(103, 232, 249, 0.82)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 0.82, radius * 0.34, time * 1.15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(240, 171, 252, 0.82)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, radius * 0.82, radius * 0.34, -time * 1.15 + 1.0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 2.15;
    ctx.strokeStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, time * 2.1, time * 2.1 + Math.PI);
    ctx.stroke();

    ctx.strokeStyle = '#e879f9';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, time * 2.1 + Math.PI, time * 2.1 + Math.PI * 2);
    ctx.stroke();

    for (let bolt = 0; bolt < 3; bolt++) {
      const ba = time * 4.4 + (bolt * Math.PI * 2) / 3;
      ctx.strokeStyle = bolt % 2 === 0 ? '#67e8f9' : '#f0abfc';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      for (let seg = 0; seg <= 4; seg++) {
        const u = seg / 4 - 0.5;
        const px = cx + Math.cos(ba + u * 1.5) * radius * (0.86 + Math.sin(time * 24 + seg + bolt) * 0.14);
        const py = cy + Math.sin(ba + u * 1.5) * radius * (0.86 + Math.cos(time * 21 + seg * 2) * 0.14);
        if (seg === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    for (let i = 0; i < 4; i++) {
      const a = time * 3.0 + (i * Math.PI) / 2;
      ctx.fillStyle = i % 2 === 0 ? '#67e8f9' : '#e879f9';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, i % 2 === 0 ? 2.2 : 1.7, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = '#818cf8';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(cx, cy + radius * 0.84, radius * 1.04, radius * 0.25, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.restore();
    return;
  }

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
