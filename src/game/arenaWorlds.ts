import type { ThemePalette } from './sprites';
import type { ArenaWorldTheme, LevelConfig } from './types';

export interface ArenaWorldDef {
  id: ArenaWorldTheme;
  index: number;
  name: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
  badgeTag: string;
  levelConfig: LevelConfig;
  challengerSpawn: { tx: number; ty: number };
  opponentSpawn: { tx: number; ty: number };
}

function buildArenaGrid(rows: string[]): string[] {
  const width = 80;
  return rows.map((r) => (r.length >= width ? r.slice(0, width) : r.padEnd(width, '.')));
}

// 80 tiles wide x 18 tiles tall open PvP colosseum variants (zero demons, zero spikes, generous multi-tier platforms!)
const ARENA_GRID_TEMPLATES: string[][] = [
  // 0: Zenith Sky Colosseum (balanced stepped grand stands + central sky deck)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..................................==========..................................#',
    '#..............................................................................#',
    '#....................========......................========....................#',
    '#..............................................................................#',
    '#........=======....................========....................=======........#',
    '#..............................................................................#',
    '#......................========..................========......................#',
    '#..............................................................................#',
    '#....====..............................................................====....#',
    '#.............=======..............==========..............=======.............#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 1: Sakura Moonfall Dojo (wide layered pagoda eaves + twin lantern balconies)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#.............................====================.............................#',
    '#..............................................................................#',
    '#...............========................................========...............#',
    '#..............................................................................#',
    '#.....======.......................========.......................======.......#',
    '#..............................................................................#',
    '#....................=========..................=========......................#',
    '#..............................................................................#',
    '#..........======..........................................======..............#',
    '#..............................================................................#',
    '#...=====..............................................................=====...#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 2: Cryo Aurora Bastion (high suspended ice catwalks + deep valley floor)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............=========..............................=========................#',
    '#..............................................................................#',
    '#..................................==========..................................#',
    '#..............................................................................#',
    '#......=======................====............====................=======......#',
    '#..............................................................................#',
    '#...................========........................========...................#',
    '#..............................................................................#',
    '#...................................========...................................#',
    '#..........=======............................................=======..........#',
    '#........................======..................======........................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 3: Cyber Astral Nexus (symmetrical neon skyways & triple holographic decks)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..........................==========================..........................#',
    '#..............................................................................#',
    '#..........========..........................................========..........#',
    '#..............................................................................#',
    '#.....................=========..................=========.....................#',
    '#..............................................................................#',
    '#.....=======.......................========.......................=======.....#',
    '#..............................................................................#',
    '#..............=========................................=========..............#',
    '#..............................................................................#',
    '#.................................==========...................................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 4: Sunken Atlantis Vault (coral terrace tiers & buoyant central arch)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..................................==========..................................#',
    '#..............................................................................#',
    '#.................=========..........................=========.................#',
    '#..............................................................................#',
    '#.......=======..................................................=======.......#',
    '#............................======================............................#',
    '#..............................................................................#',
    '#...............=======..................................=======...............#',
    '#..............................................................................#',
    '#....======.......................==========.......................======......#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 5: Astral Mirage Oasis (hanging aqueduct balconies & desert sky spans)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#...................============................============...................#',
    '#..............................................................................#',
    '#..................................==========..................................#',
    '#..............................................................................#',
    '#.......========................................................========.......#',
    '#......................========..................========......................#',
    '#..............................................................................#',
    '#.................................==========...................................#',
    '#.............========....................................========.............#',
    '#..............................................................................#',
    '#....======..........................................................======....#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 6: Prism Cathedral Spire (floating crystal shards rising toward central crown)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#...................................========...................................#',
    '#..............................................................................#',
    '#......................=======....................=======......................#',
    '#..............................................................................#',
    '#............======...................====...................======............#',
    '#..............................................................................#',
    '#..........................==========================..........................#',
    '#..............................................................................#',
    '#.......======....................................................======.......#',
    '#..................======..............................======..................#',
    '#...................................========...................................#',
    '#...=====..............................................................=====...#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 7: Steampunk Sky-Zeppelin (upper airship rigging & twin engine catwalks)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#....................======================================....................#',
    '#..............................................................................#',
    '#.........=======..............................................=======.........#',
    '#..............................................................................#',
    '#..................=========........................=========..................#',
    '#..............................................................................#',
    '#......=======....................==========....................=======........#',
    '#..............................................................................#',
    '#.......................========..............========.........................#',
    '#...........======..........................................======.............#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 8: Eclipse Observatory (concentric astrolabe rings & horizon balconies)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#...............................================...............................#',
    '#..............................................................................#',
    '#.................========............................========.................#',
    '#..............................................................................#',
    '#......=======...................==========...................=======..........#',
    '#..............................................................................#',
    '#.....................=======..................=======.........................#',
    '#..............................................................................#',
    '#..........=======..........................................=======............#',
    '#............................==================................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
  // 9: Valhalla Storm Bridge (grand elevated Bifrost decks + storm tower ledges)
  buildArenaGrid([
    '#..............................................................................#',
    '#..............................................................................#',
    '#..............................................................................#',
    '#..........................==========================..........................#',
    '#..............................................................................#',
    '#...........======............................................======...........#',
    '#..............................................................................#',
    '#...................========........................========...................#',
    '#..............................................................................#',
    '#......=======....................==========....................=======........#',
    '#..............................................................................#',
    '#......................=======..................=======........................#',
    '#..........=======..........................................=======............#',
    '#.................................==========...................................#',
    '#..............................................................................#',
    '#..##########################################################################..#',
    '################################################################################',
    '################################################################################',
  ]),
];

const ARENA_METADATA: Array<{
  id: ArenaWorldTheme;
  name: string;
  subtitle: string;
  accentColor: string;
  secondaryColor: string;
  badgeTag: string;
  movingPlatforms: LevelConfig['movingPlatforms'];
}> = [
  {
    id: 'arena_0',
    name: 'Zenith Sky Colosseum',
    subtitle: 'Sunlit Ivory Sky Arches & Celestial Cloud Tiers',
    accentColor: '#38bdf8',
    secondaryColor: '#fde047',
    badgeTag: 'CELESTIAL SKY',
    movingPlatforms: [
      { tx: 22, ty: 12, wTiles: 4, endTx: 30, endTy: 10, speed: 46 },
      { tx: 54, ty: 12, wTiles: 4, endTx: 46, endTy: 10, speed: 46 },
    ],
  },
  {
    id: 'arena_1',
    name: 'Sakura Moonfall Dojo',
    subtitle: 'Crimson Lacquer Bridges Beneath the Pearl Moon',
    accentColor: '#f472b6',
    secondaryColor: '#fda4af',
    badgeTag: 'BLOSSOM NIGHT',
    movingPlatforms: [
      { tx: 14, ty: 11, wTiles: 4, endTx: 14, endTy: 7, speed: 40 },
      { tx: 62, ty: 11, wTiles: 4, endTx: 62, endTy: 7, speed: 40 },
    ],
  },
  {
    id: 'arena_2',
    name: 'Cryo Aurora Bastion',
    subtitle: 'Glacial Mirror Spires & Emerald Northern Lights',
    accentColor: '#2dd4bf',
    secondaryColor: '#a5f3fc',
    badgeTag: 'ARCTIC AURORA',
    movingPlatforms: [
      { tx: 30, ty: 10, wTiles: 4, endTx: 46, endTy: 10, speed: 52 },
    ],
  },
  {
    id: 'arena_3',
    name: 'Cyber Astral Nexus',
    subtitle: 'Holographic Skyline & Orbital Pulse Grid',
    accentColor: '#22d3ee',
    secondaryColor: '#e879f9',
    badgeTag: 'NEON NEXUS',
    movingPlatforms: [
      { tx: 18, ty: 11, wTiles: 4, endTx: 26, endTy: 8, speed: 54 },
      { tx: 58, ty: 11, wTiles: 4, endTx: 50, endTy: 8, speed: 54 },
    ],
  },
  {
    id: 'arena_4',
    name: 'Sunken Atlantis Vault',
    subtitle: 'Bioluminescent Coral Trench & Sunlit Water Caustics',
    accentColor: '#06b6d4',
    secondaryColor: '#34d399',
    badgeTag: 'DEEP OCEAN',
    movingPlatforms: [
      { tx: 24, ty: 12, wTiles: 4, endTx: 24, endTy: 7, speed: 38 },
      { tx: 52, ty: 12, wTiles: 4, endTx: 52, endTy: 7, speed: 38 },
    ],
  },
  {
    id: 'arena_5',
    name: 'Astral Mirage Oasis',
    subtitle: 'Twin Galaxy Horizon & Hanging Oasis Aqueducts',
    accentColor: '#34d399',
    secondaryColor: '#fbbf24',
    badgeTag: 'STARLIGHT OASIS',
    movingPlatforms: [
      { tx: 33, ty: 8, wTiles: 4, endTx: 43, endTy: 8, speed: 44 },
    ],
  },
  {
    id: 'arena_6',
    name: 'Prism Cathedral Spire',
    subtitle: 'Iridescent Stained Glass & Floating Opal Shards',
    accentColor: '#c084fc',
    secondaryColor: '#f472b6',
    badgeTag: 'OPAL PRISM',
    movingPlatforms: [
      { tx: 15, ty: 10, wTiles: 3, endTx: 23, endTy: 6, speed: 48 },
      { tx: 62, ty: 10, wTiles: 3, endTx: 54, endTy: 6, speed: 48 },
    ],
  },
  {
    id: 'arena_7',
    name: 'Steampunk Sky-Zeppelin',
    subtitle: 'Amber Cloud-Sea Rigging & Rotating Brass Turbines',
    accentColor: '#f59e0b',
    secondaryColor: '#fed7aa',
    badgeTag: 'SKY FLEET',
    movingPlatforms: [
      { tx: 29, ty: 13, wTiles: 5, endTx: 46, endTy: 13, speed: 50 },
    ],
  },
  {
    id: 'arena_8',
    name: 'Eclipse Observatory',
    subtitle: 'Total Solar Corona & Spinning Brass Astrolabes',
    accentColor: '#a78bfa',
    secondaryColor: '#fbbf24',
    badgeTag: 'SOLAR ECLIPSE',
    movingPlatforms: [
      { tx: 22, ty: 11, wTiles: 4, endTx: 22, endTy: 6, speed: 44 },
      { tx: 54, ty: 11, wTiles: 4, endTx: 54, endTy: 6, speed: 44 },
    ],
  },
  {
    id: 'arena_9',
    name: 'Valhalla Storm Bridge',
    subtitle: 'Bifrost Rainbow Energy Across Thunderclouds',
    accentColor: '#60a5fa',
    secondaryColor: '#fde047',
    badgeTag: 'BIFROST STORM',
    movingPlatforms: [
      { tx: 26, ty: 8, wTiles: 4, endTx: 50, endTy: 8, speed: 58 },
    ],
  },
];

export const ARENA_WORLDS: ArenaWorldDef[] = ARENA_METADATA.map((meta, index) => ({
  id: meta.id,
  index,
  name: meta.name,
  subtitle: meta.subtitle,
  accentColor: meta.accentColor,
  secondaryColor: meta.secondaryColor,
  badgeTag: meta.badgeTag,
  challengerSpawn: { tx: 14, ty: 14 },
  opponentSpawn: { tx: 65, ty: 14 },
  levelConfig: {
    id: 100 + index,
    key: meta.id,
    name: meta.name,
    subtitle: meta.subtitle,
    theme: meta.id,
    phase: 1,
    introDialogue: [],
    outroDialogue: [],
    movingPlatforms: meta.movingPlatforms,
    grid: ARENA_GRID_TEMPLATES[index],
  },
}));

export function getArenaWorldById(id: string | undefined | null): ArenaWorldDef {
  return ARENA_WORLDS.find((w) => w.id === id) ?? ARENA_WORLDS[0];
}

export function isArenaTheme(theme: string): theme is ArenaWorldTheme {
  return theme.startsWith('arena_');
}

/**
 * Completely bespoke 2.5D parallax background renderer for the 10 Online PvP Arena Worlds.
 * None of these 10 scenes share architecture, skies, or motifs with Phase 1 or Phase 2 worlds.
 */
export function renderArenaBackground25D(
  ctx: CanvasRenderingContext2D,
  theme: ArenaWorldTheme,
  camX: number,
  camY: number,
  worldTime: number,
  pal: ThemePalette
): void {
  const W = 480;
  const H = 270;

  // Base atmospheric sky gradient
  const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
  skyGrad.addColorStop(0, pal.skyTop);
  skyGrad.addColorStop(0.55, pal.skyMid);
  skyGrad.addColorStop(1, pal.skyBottom);
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, W, H);

  // Soft horizon atmospheric glow
  const hg = ctx.createRadialGradient(W * 0.5, H * 0.72, 12, W * 0.5, H * 0.72, W * 0.65);
  hg.addColorStop(0, pal.horizonGlow);
  hg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, W, H);

  const p1 = camX * 0.12;
  const p2 = camX * 0.28;
  const p3 = camX * 0.48;
  const py1 = camY * 0.08;

  if (theme === 'arena_0') {
    // Zenith Sky Colosseum: sunlit celestial globe, floating marble cloud banks & golden aqueduct arches
    const sunX = 340 - p1 * 0.3;
    const sunY = 64 - py1 * 0.4;
    const sunGlow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 72);
    sunGlow.addColorStop(0, '#fffbeb');
    sunGlow.addColorStop(0.35, 'rgba(253, 224, 71, 0.55)');
    sunGlow.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = sunGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
    ctx.fill();

    // Rolling white/azure cloud sea
    ctx.fillStyle = 'rgba(224, 242, 254, 0.24)';
    for (let i = 0; i < 9; i++) {
      const cx = ((i * 86 - p1 + worldTime * 6) % (W + 140)) - 70;
      const cy = 195 + Math.sin(i * 1.7 + worldTime * 0.6) * 8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 52, 18, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Classical marble colosseum arches in mid-ground
    ctx.fillStyle = pal.midLayer;
    for (let i = -1; i < 8; i++) {
      const ax = i * 92 - (p2 % 92);
      ctx.fillRect(ax, 128, 16, 142);
      ctx.fillRect(ax + 68, 128, 16, 142);
      ctx.beginPath();
      ctx.arc(ax + 42, 128, 34, Math.PI, 0);
      ctx.lineWidth = 10;
      ctx.strokeStyle = pal.midLayer;
      ctx.stroke();
      ctx.fillStyle = 'rgba(253, 224, 71, 0.28)';
      ctx.fillRect(ax + 4, 122, 76, 2.2);
      ctx.fillStyle = pal.midLayer;
    }
  } else if (theme === 'arena_1') {
    // Sakura Moonfall Dojo: massive pearl moon, tiered crimson pagoda silhouettes & drifting sakura petals
    const mx = 240 - p1 * 0.25;
    const my = 72;
    const mg = ctx.createRadialGradient(mx, my, 18, mx, my, 68);
    mg.addColorStop(0, '#fff1f2');
    mg.addColorStop(0.55, '#fda4af');
    mg.addColorStop(0.75, 'rgba(244, 114, 182, 0.28)');
    mg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, 68, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe4e6';
    ctx.beginPath();
    ctx.arc(mx, my, 32, 0, Math.PI * 2);
    ctx.fill();

    // Distant torii gates & tiered pagoda roofs
    for (let i = -1; i < 6; i++) {
      const tx = i * 130 - (p2 % 130);
      ctx.fillStyle = pal.farLayer;
      ctx.fillRect(tx + 24, 140, 8, 130);
      ctx.fillRect(tx + 76, 140, 8, 130);
      ctx.fillStyle = '#be185d';
      ctx.fillRect(tx + 12, 136, 84, 7);
      ctx.fillRect(tx + 20, 152, 68, 4.5);
    }

    // Drifting cherry blossom petals
    for (let i = 0; i < 28; i++) {
      const px = (W + ((i * 53 - worldTime * (22 + (i % 5) * 4) - p3 * 0.4) % (W + 40))) % (W + 40) - 20;
      const py = ((i * 37 + worldTime * (16 + (i % 4) * 5)) % (H + 20)) - 10;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(worldTime * 2 + i);
      ctx.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#f472b6';
      ctx.beginPath();
      ctx.ellipse(0, 0, 3.2, 1.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (theme === 'arena_2') {
    // Cryo Aurora Bastion: undulating emerald-cyan aurora curtains + crystalline ice mountain ridges
    for (let band = 0; band < 3; band++) {
      const grad = ctx.createLinearGradient(0, 18 + band * 18, 0, 118 + band * 14);
      grad.addColorStop(0, 'rgba(45, 212, 191, 0)');
      grad.addColorStop(0.5, band === 1 ? 'rgba(56, 189, 248, 0.28)' : 'rgba(52, 211, 153, 0.34)');
      grad.addColorStop(1, 'rgba(45, 212, 191, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 120);
      for (let x = 0; x <= W; x += 24) {
        const wy = 46 + band * 18 + Math.sin(x * 0.02 + worldTime * (0.9 + band * 0.2) + band) * 18;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(W, 130);
      ctx.closePath();
      ctx.fill();
    }

    // Faceted glacier ice spires
    for (let i = -1; i < 10; i++) {
      const gx = i * 74 - (p2 % 74);
      const gh = 86 + (i % 3) * 28;
      ctx.fillStyle = pal.farLayer;
      ctx.beginPath();
      ctx.moveTo(gx, H);
      ctx.lineTo(gx + 34, H - gh);
      ctx.lineTo(gx + 68, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(165, 243, 252, 0.22)';
      ctx.beginPath();
      ctx.moveTo(gx + 34, H - gh);
      ctx.lineTo(gx + 50, H);
      ctx.lineTo(gx + 34, H);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'arena_3') {
    // Cyber Astral Nexus: neon perspective sky-grid, floating orbital rings & holographic skyline towers
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.16)';
    ctx.lineWidth = 0.8;
    for (let y = 148; y <= H; y += 14) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }
    for (let i = -6; i <= 14; i++) {
      const bx = i * 56 - (p2 % 56);
      ctx.beginPath();
      ctx.moveTo(W * 0.5 + (bx - W * 0.5) * 0.35, 148);
      ctx.lineTo(bx, H);
      ctx.stroke();
    }

    // Neon skyscraper silhouettes with glowing cyan/magenta data strips
    for (let i = -1; i < 10; i++) {
      const tx = i * 64 - (p1 % 64);
      const th = 72 + ((i * 29) % 74);
      ctx.fillStyle = pal.midLayer;
      ctx.fillRect(tx, 165 - th, 44, th + 105);
      ctx.fillStyle = i % 2 === 0 ? 'rgba(34, 211, 238, 0.55)' : 'rgba(232, 121, 249, 0.55)';
      ctx.fillRect(tx + 6, 170 - th, 3, th - 12);
      ctx.fillRect(tx + 14, 178 - th, 22, 2);
    }

    // Scanning neon pulse orb
    const pulseR = 32 + Math.sin(worldTime * 3.5) * 4;
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(W * 0.5, 84, pulseR, 0, Math.PI * 2);
    ctx.stroke();
  } else if (theme === 'arena_4') {
    // Sunken Atlantis Vault: undulating underwater sunlit caustic rays, coral arches & rising bubbles
    for (let r = 0; r < 6; r++) {
      const rx = 40 + r * 88 - (p1 % 88) + Math.sin(worldTime * 0.7 + r) * 14;
      const rayG = ctx.createLinearGradient(rx, 0, rx + 24, H);
      rayG.addColorStop(0, 'rgba(103, 232, 249, 0.22)');
      rayG.addColorStop(1, 'rgba(6, 182, 212, 0)');
      ctx.fillStyle = rayG;
      ctx.beginPath();
      ctx.moveTo(rx - 14, 0);
      ctx.lineTo(rx + 18, 0);
      ctx.lineTo(rx + 56, H);
      ctx.lineTo(rx - 32, H);
      ctx.closePath();
      ctx.fill();
    }

    // Swaying bioluminescent sea kelp silhouettes
    for (let k = 0; k < 14; k++) {
      const kx = k * 42 - (p2 % 42);
      const sway = Math.sin(worldTime * 1.9 + k) * 9;
      ctx.strokeStyle = k % 2 === 0 ? 'rgba(20, 184, 166, 0.45)' : 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(kx, H);
      ctx.quadraticCurveTo(kx + sway, 190, kx - sway * 0.6, 128 + (k % 3) * 18);
      ctx.stroke();
    }

    // Ascending bubbles
    for (let b = 0; b < 18; b++) {
      const bx = (b * 47 + Math.sin(worldTime * 2 + b) * 6 - p3 * 0.2 + W * 4) % W;
      const by = H - ((worldTime * (22 + (b % 4) * 6) + b * 31) % H);
      ctx.strokeStyle = 'rgba(165, 243, 252, 0.65)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bx, by, 1.8 + (b % 3), 0, Math.PI * 2);
      ctx.stroke();
    }
  } else if (theme === 'arena_5') {
    // Astral Mirage Oasis: starry indigo-emerald nebula, twin crescent moons & shimmering turquoise waterfall arches
    for (let s = 0; s < 36; s++) {
      const sx = (s * 43 + 17) % W;
      const sy = (s * 29 + 11) % 130;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(worldTime * 2.5 + s));
      ctx.fillStyle = `rgba(167, 243, 208, ${tw.toFixed(2)})`;
      ctx.fillRect(sx, sy, 1.4, 1.4);
    }

    // Glowing nebula swirl
    const ng = ctx.createRadialGradient(140, 68, 6, 140, 68, 92);
    ng.addColorStop(0, 'rgba(52, 211, 153, 0.32)');
    ng.addColorStop(0.5, 'rgba(251, 191, 36, 0.16)');
    ng.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ng;
    ctx.fillRect(40, 0, 210, 165);

    // Distant oasis cliff arches + glowing waterfall ribbons
    for (let i = -1; i < 6; i++) {
      const ax = i * 116 - (p2 % 116);
      ctx.fillStyle = pal.midLayer;
      ctx.fillRect(ax, 134, 24, 136);
      ctx.fillRect(ax + 72, 134, 24, 136);
      ctx.fillRect(ax, 128, 96, 14);
      const wfAlpha = 0.36 + 0.14 * Math.sin(worldTime * 4 + i);
      ctx.fillStyle = `rgba(45, 212, 191, ${wfAlpha.toFixed(2)})`;
      ctx.fillRect(ax + 40, 142, 12, 128);
    }
  } else if (theme === 'arena_6') {
    // Prism Cathedral Spire: massive rainbow stained-glass rose window + floating iridescent crystal shards
    const rx = W * 0.5 - p1 * 0.15;
    const ry = 104;
    for (let seg = 0; seg < 12; seg++) {
      const a0 = (seg * Math.PI * 2) / 12 + worldTime * 0.14;
      const a1 = ((seg + 1) * Math.PI * 2) / 12 + worldTime * 0.14;
      const hue = (seg * 30 + worldTime * 18) % 360;
      ctx.fillStyle = `hsla(${hue}, 82%, 68%, 0.24)`;
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.arc(rx, ry, 78, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(245, 208, 254, 0.52)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rx, ry, 78, 0, Math.PI * 2);
    ctx.arc(rx, ry, 46, 0, Math.PI * 2);
    ctx.stroke();

    // Floating prism octahedrons
    for (let i = 0; i < 8; i++) {
      const cx = i * 74 - (p2 % 74) + 28;
      const cy = 78 + Math.sin(worldTime * 1.8 + i * 1.4) * 14 + (i % 2) * 44;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(192, 132, 252, 0.45)' : 'rgba(244, 114, 182, 0.42)';
      ctx.beginPath();
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx + 9, cy);
      ctx.lineTo(cx, cy + 14);
      ctx.lineTo(cx - 9, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (theme === 'arena_7') {
    // Steampunk Sky-Zeppelin: golden sunset clouds, drifting airship hulls & rotating brass gears
    for (let g = 0; g < 4; g++) {
      const gx = g * 145 - (p1 % 145) + 40;
      const gy = 148 + (g % 2) * 32;
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(worldTime * (g % 2 === 0 ? 0.55 : -0.45));
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.34)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 34, 0, Math.PI * 2);
      ctx.stroke();
      for (let t = 0; t < 8; t++) {
        const ta = (t * Math.PI * 2) / 8;
        ctx.fillStyle = 'rgba(251, 191, 36, 0.36)';
        ctx.fillRect(Math.cos(ta) * 32 - 3, Math.sin(ta) * 32 - 3, 6, 6);
      }
      ctx.restore();
    }

    // Drifting sky-ship dirigible silhouettes
    for (let s = 0; s < 3; s++) {
      const sx = ((s * 190 - p2 * 0.6 + worldTime * 10) % (W + 160)) - 80;
      const sy = 56 + s * 28 + Math.sin(worldTime + s) * 4;
      ctx.fillStyle = pal.midLayer;
      ctx.beginPath();
      ctx.ellipse(sx, sy, 36, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(sx - 14, sy + 13, 28, 7);
    }
  } else if (theme === 'arena_8') {
    // Eclipse Observatory: total solar eclipse corona + spinning celestial brass astrolabe rings
    const ex = W * 0.5 - p1 * 0.2;
    const ey = 86;
    const eg = ctx.createRadialGradient(ex, ey, 22, ex, ey, 76);
    eg.addColorStop(0, '#09061a');
    eg.addColorStop(0.36, '#09061a');
    eg.addColorStop(0.42, 'rgba(251, 191, 36, 0.92)');
    eg.addColorStop(0.62, 'rgba(167, 139, 250, 0.36)');
    eg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = eg;
    ctx.beginPath();
    ctx.arc(ex, ey, 76, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(worldTime * 0.28);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, 0, 58, 22, 0.35, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(-worldTime * 0.52);
    ctx.strokeStyle = 'rgba(167, 139, 250, 0.45)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 48, 48, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  } else {
    // arena_9: Valhalla Storm Bridge — Bifrost prismatic sky ribbon, thunderclouds & Nordic rune pillars
    const bifrost = ctx.createLinearGradient(0, 42, W, 152);
    bifrost.addColorStop(0, 'rgba(56, 189, 248, 0.28)');
    bifrost.addColorStop(0.33, 'rgba(168, 85, 247, 0.24)');
    bifrost.addColorStop(0.66, 'rgba(251, 191, 36, 0.26)');
    bifrost.addColorStop(1, 'rgba(52, 211, 153, 0.24)');
    ctx.strokeStyle = bifrost;
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(-20, 148);
    ctx.quadraticCurveTo(W * 0.5, 22, W + 20, 118);
    ctx.stroke();

    // Thunder monoliths
    for (let m = -1; m < 7; m++) {
      const mx = m * 96 - (p2 % 96);
      ctx.fillStyle = pal.midLayer;
      ctx.beginPath();
      ctx.moveTo(mx + 10, H);
      ctx.lineTo(mx + 18, 128);
      ctx.lineTo(mx + 34, 118);
      ctx.lineTo(mx + 44, H);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(96, 165, 250, 0.48)';
      ctx.fillRect(mx + 25, 134, 3, 28);
    }

    // Periodic crisp sky lightning flash
    const flash = Math.sin(worldTime * 5.7) * Math.sin(worldTime * 13.1);
    if (flash > 0.92) {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(180, 0);
      ctx.lineTo(166, 54);
      ctx.lineTo(186, 78);
      ctx.lineTo(162, 132);
      ctx.stroke();
    }
  }

  // Drifting subtle ambient foreground motes unique to Arena palette
  ctx.save();
  for (let i = 0; i < 16; i++) {
    const mx = ((i * 61 - p3 * 0.5 + worldTime * (10 + (i % 3) * 5)) % W + W) % W;
    const my = 40 + ((i * 43 + Math.sin(worldTime * 1.4 + i) * 16) % (H - 70));
    ctx.globalAlpha = 0.35 + 0.25 * Math.sin(worldTime * 3 + i);
    ctx.fillStyle = pal.ambientParticle;
    ctx.beginPath();
    ctx.arc(mx, my, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
