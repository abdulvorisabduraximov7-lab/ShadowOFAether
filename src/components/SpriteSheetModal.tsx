import { useEffect, useRef, useState } from 'react';
import {
  THEME_PALETTES,
  getAetherBeamSprite,
  getAetherShieldSprite,
  getBossSprite,
  getCollectibleSprite,
  getCrystalBurstSprite,
  getEnemySprite,
  getHeroSprite,
  getLightBoltSprite,
  getShadowStepTrailSprite,
  getSwordSlashSprite,
} from '../game/sprites';
import type { WorldTheme } from '../game/types';

type SheetTab = 'hero' | 'demons' | 'magic' | 'world';

interface SheetRow {
  label: string;
  fps: number;
  frames: () => HTMLCanvasElement[];
  displayW?: number;
  displayH?: number;
}

function SpriteStripCanvas({
  row,
  tick,
}: {
  row: SheetRow;
  tick: number;
}) {
  const animRef = useRef<HTMLCanvasElement | null>(null);
  const stripRef = useRef<HTMLCanvasElement | null>(null);

  const frames = row.frames();
  const srcW = frames[0]?.width ?? 40;
  const srcH = frames[0]?.height ?? 40;
  const scale = srcW >= 60 ? 1 : 2;
  const cellW = Math.min(84, srcW * scale);
  const cellH = Math.min(64, Math.round((cellW * srcH) / srcW));

  useEffect(() => {
    const c = stripRef.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);

    frames.forEach((frameCanvas, idx) => {
      const x = idx * (cellW + 4);
      ctx.fillStyle = '#090e1d';
      ctx.fillRect(x, 0, cellW, cellH);
      ctx.strokeStyle = '#1e293b';
      ctx.strokeRect(x + 0.5, 0.5, cellW - 1, cellH - 1);
      ctx.drawImage(frameCanvas, x, 0, cellW, cellH);
    });
  }, [frames, cellW, cellH]);

  useEffect(() => {
    const c = animRef.current;
    if (!c || frames.length === 0) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, c.width, c.height);
    const frameIdx = Math.floor((tick * row.fps) / 10) % frames.length;
    ctx.drawImage(frames[frameIdx], 0, 0, c.width, c.height);
  }, [frames, tick, row.fps]);

  return (
    <div className="bg-slate-900/80 border border-slate-800 rounded-md p-3 flex flex-col gap-2">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-semibold text-slate-100">{row.label}</span>
        <span className="tabular-nums text-[11px] text-sky-300">
          {frames.length} {frames.length === 1 ? 'frame' : 'frames'}
        </span>
      </div>
      <div className="flex items-center gap-3 overflow-x-auto pb-1">
        <div className="shrink-0 bg-[#070b17] border border-amber-400/50 rounded p-1.5 flex flex-col items-center gap-1">
          <canvas
            ref={animRef}
            width={cellW}
            height={cellH}
            style={{ width: cellW, height: cellH }}
            className="pixelated block"
          />
          <span className="text-[10px] text-amber-300">Live</span>
        </div>
        <canvas
          ref={stripRef}
          width={Math.max(1, frames.length * (cellW + 4) - 4)}
          height={cellH}
          style={{
            width: Math.max(1, frames.length * (cellW + 4) - 4),
            height: cellH,
          }}
          className="pixelated shrink-0 block"
        />
      </div>
    </div>
  );
}

const HERO_ROWS: SheetRow[] = [
  {
    label: 'Idle',
    fps: 6,
    frames: () => Array.from({ length: 6 }, (_, i) => getHeroSprite('idle', i, 1)),
  },
  {
    label: 'Run',
    fps: 12,
    frames: () => Array.from({ length: 8 }, (_, i) => getHeroSprite('run', i, 1)),
  },
  {
    label: 'Jump (Takeoff, Peak, Fall)',
    fps: 4,
    frames: () => Array.from({ length: 3 }, (_, i) => getHeroSprite('jump', i, 1)),
  },
  {
    label: 'Double Jump',
    fps: 8,
    frames: () => Array.from({ length: 2 }, (_, i) => getHeroSprite('double_jump', i, 1)),
  },
  {
    label: 'Dash / Shadow Step',
    fps: 10,
    frames: () => Array.from({ length: 4 }, (_, i) => getHeroSprite('dash', i, 1)),
  },
  {
    label: 'Aether Crystal Sword Slash',
    fps: 12,
    frames: () => Array.from({ length: 4 }, (_, i) => getHeroSprite('sword_slash', i, 1)),
  },
  {
    label: 'Cast Light Bolt',
    fps: 8,
    frames: () => Array.from({ length: 4 }, (_, i) => getHeroSprite('cast_bolt', i, 1)),
  },
  {
    label: 'Cast Aether Shield',
    fps: 8,
    frames: () => Array.from({ length: 5 }, (_, i) => getHeroSprite('cast_shield', i, 1)),
  },
  {
    label: 'Cast Crystal Burst',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getHeroSprite('cast_burst', i, 1)),
  },
  {
    label: 'Hurt',
    fps: 6,
    frames: () => Array.from({ length: 3 }, (_, i) => getHeroSprite('hurt', i, 1)),
  },
];

const DEMON_ROWS: SheetRow[] = [
  {
    label: 'Venom Reptile Brute — Toxic Spine Stalk',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('venom_reptile_brute', i, 1, 'walk')),
  },
  {
    label: 'Crystal Behemoth — Arcane Slam',
    fps: 7,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('crystal_behemoth', i, 1, 'attack')),
  },
  {
    label: 'Bone Reaver — Skeleton Cleaver',
    fps: 9,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('bone_reaver', i, 1, 'walk')),
  },
  {
    label: 'Abyssal Tendril Horror — Void Lash',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('abyssal_tendril_horror', i, 1, 'attack')),
  },
  {
    label: 'Crimson Wing Imp — Hellish Swoop',
    fps: 10,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('crimson_wing_imp', i, 1, 'fly')),
  },
  {
    label: 'Hellfire Hound — Blaze Charge',
    fps: 10,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('hellfire_hound', i, 1, 'walk')),
  },
  {
    label: 'Rune Scythe Reaper — Spectral Cleave',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('rune_scythe_reaper', i, 1, 'attack')),
  },
  {
    label: 'Dread Horn Knight — Infernal Guard',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('dread_horn_knight', i, 1, 'walk')),
  },
  {
    label: 'Flame Whip Knight — Ember Lash',
    fps: 9,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('flame_whip_knight', i, 1, 'attack')),
  },
  {
    label: 'Obsidian Gargoyle — Dive Strike',
    fps: 9,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('obsidian_gargoyle', i, 1, 'fly')),
  },
  {
    label: 'Magma Flame Brute — Molten Smash',
    fps: 7,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('magma_flame_brute', i, 1, 'attack')),
  },
  {
    label: 'Twin Flame Warlock — Dual Pyromancy',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('twin_flame_warlock', i, 1, 'attack')),
  },
  {
    label: 'Imp Archer (Abyssal Bowyer) — Walk & Volley',
    fps: 9,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('imp_archer', i, 1, 'walk')),
  },
  {
    label: 'Soul Censer Wraith (Spectral Caster) — Float & Cast',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('soul_censer_wraith', i, 1, 'walk')),
  },
  {
    label: 'Vault Crawler (Ceiling Ambusher) — Drop & Stalk',
    fps: 8,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('vault_crawler', i, 1, 'walk')),
  },
  {
    label: 'Razor Moth (Swooping Crystal Bat) — Swoop',
    fps: 10,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('razor_moth', i, 1, 'attack')),
  },
  {
    label: 'Steel Juggernaut (Ironclad Colossus) — March',
    fps: 7,
    frames: () => Array.from({ length: 6 }, (_, i) => getEnemySprite('steel_juggernaut', i, 1, 'walk')),
  },
  {
    label: 'Rift Spitter (Portal Turret) — 3-Bolt Burst',
    fps: 7,
    frames: () => Array.from({ length: 5 }, (_, i) => getEnemySprite('rift_spitter', i, 1, 'attack')),
  },
  {
    label: 'Shadow Blade Fiend (Blink Assassin) — Blink Dash',
    fps: 9,
    frames: () => Array.from({ length: 5 }, (_, i) => getEnemySprite('shadow_blade_fiend', i, 1, 'attack')),
  },
  {
    label: 'Aether Drainer (MP Leech) — Siphon',
    fps: 9,
    frames: () => Array.from({ length: 4 }, (_, i) => getEnemySprite('aether_drainer', i, 1, 'attack')),
  },
];

const MAGIC_ROWS: SheetRow[] = [
  {
    label: 'Aether Sword Slash Wave',
    fps: 12,
    frames: () => Array.from({ length: 4 }, (_, i) => getSwordSlashSprite(i, 1)),
  },
  {
    label: 'Light Bolt (4 Travel + 3 Impact)',
    fps: 8,
    frames: () => [
      ...Array.from({ length: 4 }, (_, i) => getLightBoltSprite('travel', i)),
      ...Array.from({ length: 3 }, (_, i) => getLightBoltSprite('impact', i)),
    ],
  },
  {
    label: 'Aether Shield (3 Appear + 4 Pulse + 3 Break)',
    fps: 8,
    frames: () => [
      ...Array.from({ length: 3 }, (_, i) => getAetherShieldSprite('appear', i)),
      ...Array.from({ length: 4 }, (_, i) => getAetherShieldSprite('pulse', i)),
      ...Array.from({ length: 3 }, (_, i) => getAetherShieldSprite('break', i)),
    ],
  },
  {
    label: 'Shadow Step Trail',
    fps: 10,
    frames: () => Array.from({ length: 5 }, (_, i) => getShadowStepTrailSprite(i, 1)),
  },
  {
    label: 'Crystal Burst (4 Charge + 6 Explode + 3 Fade)',
    fps: 9,
    frames: () => [
      ...Array.from({ length: 4 }, (_, i) => getCrystalBurstSprite('charge', i)),
      ...Array.from({ length: 6 }, (_, i) => getCrystalBurstSprite('explode', i)),
      ...Array.from({ length: 3 }, (_, i) => getCrystalBurstSprite('fade', i)),
    ],
  },
  {
    label: 'Aether Beam (3 Start + 4 Loop + 3 End)',
    fps: 9,
    frames: () => [
      ...Array.from({ length: 3 }, (_, i) => getAetherBeamSprite('start', i)),
      ...Array.from({ length: 4 }, (_, i) => getAetherBeamSprite('loop', i)),
      ...Array.from({ length: 3 }, (_, i) => getAetherBeamSprite('end', i)),
    ],
  },
];

const WORLD_ROWS: SheetRow[] = [
  {
    label: '2-Phase Bosses — Chain Warden, Ruins Sentinel, Portal Keeper & Vorthak, Core Sovereign',
    fps: 4,
    frames: () => [
      getBossSprite('chain_warden', 0, -1, 1),
      getBossSprite('chain_warden', 2, -1, 2),
      getBossSprite('ruins_sentinel', 0, -1, 1),
      getBossSprite('portal_keeper', 0, -1, 1),
      getBossSprite('portal_keeper', 2, -1, 2),
      getBossSprite('vorthak_core', 0, -1, 1),
      getBossSprite('vorthak_core', 2, -1, 2),
    ],
  },
  {
    label: 'Vorthak, Core Sovereign — Phase II Corrupted Core Cycle',
    fps: 7,
    frames: () => Array.from({ length: 4 }, (_, i) => getBossSprite('vorthak_core', i, -1, 2)),
  },
  {
    label: 'Hell Overlords — Seraphiel, Malgrath Abyssblade & Drakthar Hydra',
    fps: 5,
    frames: () => [
      getBossSprite('seraphiel_fallen', 0, -1, 1),
      getBossSprite('seraphiel_fallen', 2, -1, 2),
      getBossSprite('malgrath_abyssblade', 0, -1, 1),
      getBossSprite('malgrath_abyssblade', 2, -1, 2),
      getBossSprite('drakthar_hydra', 0, -1, 1),
      getBossSprite('drakthar_hydra', 2, -1, 2),
    ],
  },
  {
    label: 'Aether Collectibles (Shard, Health Orb, Power Orb, Secret Relic)',
    fps: 4,
    frames: () => [
      getCollectibleSprite('aether_shard'),
      getCollectibleSprite('health_orb'),
      getCollectibleSprite('power_orb'),
      getCollectibleSprite('secret_relic'),
    ],
  },
];

const REALM_THEMES: Array<{ theme: WorldTheme; title: string; subtitle: string }> = [
  { theme: 'forest', title: 'Magical Forest', subtitle: 'Whispering canopy, moonlit mist, emerald moss tiles' },
  { theme: 'ruins', title: 'Ancient Ruins', subtitle: 'Sunstone pillars, golden sandstone trims, dusk glow' },
  { theme: 'caves', title: 'Dark Caves & Portals', subtitle: 'Crystal caverns, glowing obsidian fissures, violet rifts' },
  { theme: 'secret', title: 'Floating Islands', subtitle: 'Starlight sky arches, waterfalls, golden cloud horizons' },
];

export function SpriteSheetModal({ onClose }: { onClose: () => void }) {
  const [tab, setTab] = useState<SheetTab>('hero');
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = window.setInterval(() => setTick((t) => t + 1), 100);
    return () => window.clearInterval(id);
  }, []);

  const activeRows =
    tab === 'hero'
      ? HERO_ROWS
      : tab === 'demons'
      ? DEMON_ROWS
      : tab === 'magic'
      ? MAGIC_ROWS
      : WORLD_ROWS;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 flex items-center justify-center p-4">
      <div className="bg-[#121a33] border border-slate-700 rounded-lg max-w-4xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl">
        <div className="px-5 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-pixel text-sm text-amber-300">MODERN HD PIXEL ART SPRITE SHEETS</h2>
            <p className="text-xs text-slate-400 mt-1">
              Top-left form shading, bright rim lighting, selective outlines, bounce light, and dithered glows
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded cursor-pointer"
          >
            Close
          </button>
        </div>

        <div className="px-5 py-2.5 border-b border-slate-800 flex flex-wrap items-center gap-2 bg-[#0e1529]">
          {(
            [
              ['hero', 'Hero (10 Animations)'],
              ['demons', 'Demons (20 Archetypes)'],
              ['magic', 'Magic & Blade FX (6 Sets)'],
              ['world', 'Bosses & Environments'],
            ] as Array<[SheetTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`px-3 py-1.5 text-xs font-semibold rounded transition-colors cursor-pointer ${
                tab === id
                  ? 'bg-amber-400 text-slate-950'
                  : 'bg-slate-800/80 text-slate-300 hover:text-white hover:bg-slate-700'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="p-5 overflow-y-auto space-y-3">
          {activeRows.map((row) => (
            <SpriteStripCanvas key={row.label} row={row} tick={tick} />
          ))}

          {tab === 'world' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {REALM_THEMES.map((item) => {
                const p = THEME_PALETTES[item.theme];
                return (
                  <div
                    key={item.theme}
                    className="border border-slate-800 rounded-md p-3 space-y-2"
                    style={{
                      background: `linear-gradient(180deg, ${p.skyTop} 0%, ${p.skyMid} 55%, ${p.skyBottom} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white">{item.title}</span>
                      <div className="flex items-center gap-1">
                        {[p.tileTopLight, p.tileTopBase, p.tileBody, p.celestialColor].map((col) => (
                          <span
                            key={col}
                            className="w-3 h-3 rounded-xs border border-slate-950/60 inline-block"
                            style={{ backgroundColor: col }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="text-[11px] text-slate-200/90">{item.subtitle}</p>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
