import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpCircle,
  BookOpen,
  Check,
  Crown,
  Flame,
  Heart,
  Lock,
  Maximize2,
  Minimize2,
  PanelRightClose,
  PanelRightOpen,
  Sparkles,
  Sword,
  Swords,
  Trophy,
  Wind,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { audio } from '../game/audio';
import {
  renderHero25DAfterimage,
  renderHeroKael25DBody,
  renderHeroKael25DFrontGauntlet,
} from '../game/hero25d';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import type { PlayerRaceId } from '../game/races';
import type { PlayerRankId } from '../game/ranks';
import {
  BOSS_TROPHIES,
  DEMON_VITALITY_COST,
  SANCTUARY_DECORATIONS,
  SANCTUARY_ROOMS,
  SWORD_COLLECTIONS_9,
  computeSanctuaryBonuses,
  getRoomUpgradeCost,
  type SanctuaryRoomId,
  type SanctuaryRoomLevels,
  type SwordCollectionId,
} from '../game/sanctuary';
import type { HeroAnimState } from '../game/sprites';
import { renderSwordInWorldHD, renderSwordSwingTrailHD } from '../game/swordCanvas';
import { getSwordChoreography } from '../game/swordChoreography';
import { getSwordById, RARITY_META, SWORDS, type SwordDef } from '../game/swords';
import type { SwordAttackStyle } from '../game/types';
import { SpinningDiamondIcon, SwordArt } from './SwordArt';

interface SanctuaryModalProps {
  lang: LanguageCode;
  t: TranslationBundle;
  diamonds: number;
  isOwner: boolean;
  currentRankId: PlayerRankId;
  selectedRace?: PlayerRaceId | null;
  demonVitalityUnlocked: boolean;
  ownedSwords: string[];
  equippedSwordId: string;
  defeatedBosses: string[];
  sanctuaryRooms: SanctuaryRoomLevels;
  sanctuaryDecorations: string[];
  onUpgradeRoom: (roomId: SanctuaryRoomId) => void;
  onUnlockDemonVitality: () => void;
  onBuyDecoration: (decorationId: string) => void;
  onEquipSword: (swordId: string) => void;
  onOpenAchievements: () => void;
  onClose: () => void;
}

interface WingNode {
  id: SanctuaryRoomId;
  vx: number;
  vy: number;
  rx: number;
  ry: number;
}

const WING_NODES: WingNode[] = [
  { id: 'hall', vx: 0, vy: 0.08, rx: 0.24, ry: 0.18 },
  { id: 'trophy_vault', vx: 0, vy: -0.57, rx: 0.24, ry: 0.16 },
  { id: 'observatory', vx: -0.68, vy: -0.32, rx: 0.21, ry: 0.16 },
  { id: 'abyss_altar', vx: 0.68, vy: -0.32, rx: 0.21, ry: 0.16 },
  { id: 'forge', vx: -0.66, vy: 0.34, rx: 0.21, ry: 0.16 },
  { id: 'armory', vx: 0.66, vy: 0.34, rx: 0.21, ry: 0.16 },
];

// Octagonal Fortified Citadel Perimeter Polygon (clock-wise in virtual space)
const CITADEL_WALL_POLY: Array<{ vx: number; vy: number }> = [
  { vx: -0.65, vy: -0.74 },
  { vx: 0.65, vy: -0.74 },
  { vx: 0.93, vy: -0.44 },
  { vx: 0.93, vy: 0.47 },
  { vx: 0.63, vy: 0.76 },
  { vx: -0.63, vy: 0.76 },
  { vx: -0.93, vy: 0.47 },
  { vx: -0.93, vy: -0.44 },
];

// Walkable interior cleanly inset inside walls
const WALK_BOUNDS_POLY: Array<{ vx: number; vy: number }> = [
  { vx: -0.61, vy: -0.67 },
  { vx: 0.61, vy: -0.67 },
  { vx: 0.86, vy: -0.40 },
  { vx: 0.86, vy: 0.43 },
  { vx: 0.59, vy: 0.69 },
  { vx: -0.59, vy: 0.69 },
  { vx: -0.86, vy: 0.43 },
  { vx: -0.86, vy: -0.40 },
];

const WELLSPRING_POS = { vx: -0.24, vy: 0.08 };
const TRAINING_CRYSTAL_POS = { vx: 0.24, vy: 0.08 };
const HEARTH_POS = { vx: -0.26, vy: -0.27 };
const LIBRARY_POS = { vx: 0.26, vy: -0.27 };
const SOUTHERN_GATE_POS = { vx: 0, vy: 0.70 };

const WORLD_SPAN_X = 860;
const WORLD_SPAN_Y = 580;

function getWingNode(id: SanctuaryRoomId): WingNode {
  return WING_NODES.find((w) => w.id === id) ?? WING_NODES[0];
}

function isPointInPolygon(
  px: number,
  py: number,
  poly: Array<{ vx: number; vy: number }>
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].vx;
    const yi = poly[i].vy;
    const xj = poly[j].vx;
    const yj = poly[j].vy;
    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

interface FloatingDmg {
  id: number;
  vx: number;
  vy: number;
  text: string;
  crit: boolean;
  life: number;
  maxLife: number;
}

interface FloatingGlyph {
  id: number;
  vx: number;
  vy: number;
  glyph: string;
  color: string;
  life: number;
  maxLife: number;
}

interface AfterimageGhost {
  vx: number;
  vy: number;
  facing: 1 | -1;
  life: number;
  maxLife: number;
}

interface DustMote {
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  riseSpeed: number;
}

interface IndoorEmber {
  vx: number;
  vy: number;
  phase: number;
  speed: number;
  size: number;
  warm: boolean;
}

type NearInteractiveTarget =
  | { kind: 'wing'; wingId: SanctuaryRoomId }
  | { kind: 'dummy' }
  | { kind: 'wellspring' }
  | { kind: 'hearth' }
  | { kind: 'library' }
  | { kind: 'collection'; collectionId: SwordCollectionId };

export const SanctuaryModal: React.FC<SanctuaryModalProps> = ({
  lang,
  t,
  diamonds,
  isOwner,
  currentRankId,
  selectedRace = null,
  demonVitalityUnlocked,
  ownedSwords,
  equippedSwordId,
  defeatedBosses,
  sanctuaryRooms,
  sanctuaryDecorations,
  onUpgradeRoom,
  onUnlockDemonVitality,
  onBuyDecoration,
  onEquipSword,
  onOpenAchievements,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [selectedWing, setSelectedWing] = useState<SanctuaryRoomId>('hall');
  const [selectedCollectionId, setSelectedCollectionId] = useState<SwordCollectionId | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [swordSearch, setSwordSearch] = useState('');
  const [zoom, setZoom] = useState(0.8);
  const [loreNote, setLoreNote] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [hudStats, setHudStats] = useState<{
    combo: number;
    totalHits: number;
    peakHit: number;
    blessingActive: boolean;
    warmthActive: boolean;
    insightActive: boolean;
    nearLabel: string;
  }>({
    combo: 0,
    totalHits: 0,
    peakHit: 0,
    blessingActive: false,
    warmthActive: false,
    insightActive: false,
    nearLabel: '',
  });

  const isUz = lang === 'uz';
  const isRu = lang === 'ru';
  const isTr = lang === 'tr';

  const pickLoc = useCallback(
    (uz: string, en: string, ru: string, tr: string) =>
      isUz ? uz : isRu ? ru : isTr ? tr : en,
    [isUz, isRu, isTr]
  );

  const effectiveRooms = useMemo<SanctuaryRoomLevels>(() => {
    if (!isOwner) return sanctuaryRooms;
    return {
      hall: 5,
      armory: 5,
      trophy_vault: 5,
      forge: 5,
      observatory: 5,
      abyss_altar: 5,
    };
  }, [isOwner, sanctuaryRooms]);

  const bonuses = useMemo(
    () =>
      computeSanctuaryBonuses(
        effectiveRooms,
        isOwner ? SANCTUARY_DECORATIONS.length : sanctuaryDecorations.length,
        isOwner ? BOSS_TROPHIES.length : defeatedBosses.length,
        isOwner || demonVitalityUnlocked
      ),
    [effectiveRooms, isOwner, sanctuaryDecorations.length, defeatedBosses.length, demonVitalityUnlocked]
  );

  // All 9 separate Sword Collection inventories (Common .. Immortal, Divine, Demon)
  const collectionBuckets = useMemo(() => {
    const ownedSet = new Set(ownedSwords);
    return SWORD_COLLECTIONS_9.map((col) => {
      const allSwords = SWORDS.filter((s) => col.rarities.includes(s.rarity));
      const unlockedSwords = isOwner
        ? allSwords
        : allSwords.filter((s) => ownedSet.has(s.id));
      return {
        col,
        allSwords,
        unlockedSwords,
      };
    });
  }, [isOwner, ownedSwords]);

  useEffect(() => {
    if (!loreNote) return;
    const timer = window.setTimeout(() => setLoreNote(null), 5000);
    return () => window.clearTimeout(timer);
  }, [loreNote]);

  // Enter fullscreen automatically when opening Sanctuary & play Sanctuary theme
  useEffect(() => {
    let mounted = true;
    const onFsChange = () => {
      if (mounted) {
        setIsFullscreen(Boolean(document.fullscreenElement));
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);

    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore sandbox iframe denial
    }

    audio.unlock();
    audio.playMusic('secret');

    return () => {
      mounted = false;
      document.removeEventListener('fullscreenchange', onFsChange);
      try {
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      } catch {
        // Ignore
      }
      audio.playMusic('title');
    };
  }, []);

  const toggleFullscreen = useCallback(() => {
    audio.playSfx('ui');
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      } else if (document.documentElement.requestFullscreen) {
        void document.documentElement.requestFullscreen().catch(() => {});
      }
    } catch {
      // Ignore
    }
  }, []);

  // 60fps cozy walled citadel simulation state
  const simRef = useRef({
    px: 0,
    py: 0.24,
    vxVel: 0,
    vyVel: 0,
    camX: 0,
    camY: 0.02,
    zoom: 0.8,
    targetX: null as number | null,
    targetY: null as number | null,
    facing: 1 as 1 | -1,
    animTime: 0,
    stepTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashDirX: 0,
    dashDirY: 0,
    attacking: false,
    slashProg: 0,
    comboStep: 0 as 0 | 1 | 2 | 3,
    attackStyle: 'slash_sweep' as SwordAttackStyle,
    castTimer: 0,
    dummyHitTimer: 0,
    dummyHitShake: 0,
    dummyCombo: 0,
    dummyComboReset: 0,
    totalHits: 0,
    peakHit: 0,
    blessingTimer: 0,
    blessingWave: 0,
    hearthWarmthTimer: 0,
    insightTimer: 0,
    forgeHammerWave: 0,
    portalPulseWave: 0,
    keys: new Set<string>(),
    nearTarget: { kind: 'wing', wingId: 'hall' } as NearInteractiveTarget,
    highlightedCollectionId: null as SwordCollectionId | null,
    bursts: [] as DustMote[],
    afterimages: [] as AfterimageGhost[],
    floatingDmgs: [] as FloatingDmg[],
    floatingGlyphs: [] as FloatingGlyph[],
    clickRipple: null as { vx: number; vy: number; life: number } | null,
    indoorEmbers: Array.from({ length: 56 }, (_, i) => ({
      vx: (((Math.sin(i * 19.31) * 43758.5453) % 1 + 1) % 1 - 0.5) * 1.56,
      vy: (((Math.sin(i * 73.17) * 29432.1234) % 1 + 1) % 1 - 0.5) * 1.24,
      phase: i * 0.61,
      speed: 0.4 + (i % 5) * 0.16,
      size: i % 4 === 0 ? 2.1 : 1.4,
      warm: i % 3 !== 0,
    })) as IndoorEmber[],
    nextDmgId: 1,
  });

  simRef.current.zoom = zoom;

  const latestDataRef = useRef({
    effectiveRooms,
    sanctuaryDecorations,
    defeatedBosses,
    ownedSwords,
    equippedSwordId,
    isOwner,
    selectedRace,
    selectedWing,
    selectedCollectionId,
    demonVitalityUnlocked,
    bonuses,
    collectionBuckets,
  });
  latestDataRef.current = {
    effectiveRooms,
    sanctuaryDecorations,
    defeatedBosses,
    ownedSwords,
    equippedSwordId,
    isOwner,
    selectedRace,
    selectedWing,
    selectedCollectionId,
    demonVitalityUnlocked,
    bonuses,
    collectionBuckets,
  };

  const spawnRoomBurst = useCallback((vx: number, vy: number, color: string, count = 24) => {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + Math.random() * 0.25;
      const spd = 0.015 + Math.random() * 0.05;
      simRef.current.bursts.push({
        vx: vx + Math.cos(a) * spd,
        vy: vy + Math.sin(a) * spd * 0.72,
        life: 0.75 + Math.random() * 0.45,
        maxLife: 1.15,
        color,
        size: 2.0 + Math.random() * 2.2,
        riseSpeed: 24 + Math.random() * 28,
      });
    }
  }, []);

  const activateLibraryInsight = useCallback(() => {
    const sim = simRef.current;
    sim.insightTimer = 12.0;
    audio.playSfx('sanctuaryBlessing');
    spawnRoomBurst(LIBRARY_POS.vx, LIBRARY_POS.vy - 0.04, '#c084fc', 28);
    const glyphs = ['✦', '◈', '✧', '❂', '❖'];
    for (let i = 0; i < 6; i++) {
      sim.floatingGlyphs.push({
        id: sim.nextDmgId++,
        vx: LIBRARY_POS.vx + (Math.random() - 0.5) * 0.1,
        vy: LIBRARY_POS.vy - 0.05,
        glyph: glyphs[i % glyphs.length],
        color: i % 2 === 0 ? '#e879f9' : '#fde047',
        life: 1.3 + i * 0.1,
        maxLife: 1.5,
      });
    }
    const eqSword = getSwordById(latestDataRef.current.equippedSwordId) ?? SWORDS[0];
    setLoreNote(
      pickLoc(
        `Kutubxona Zakovati Faol (+30% Krit, 12s): "${eqSword.name}" (${eqSword.damageBonus} DMG) · ${latestDataRef.current.ownedSwords.length}/${SWORDS.length} qilich`,
        `Scholar's Insight Active (+30% Crit, 12s): "${eqSword.name}" (+${eqSword.damageBonus} DMG) · ${latestDataRef.current.ownedSwords.length}/${SWORDS.length} blades`,
        `Мудрость Библиотеки (+30% Крит, 12с): "${eqSword.name}" (+${eqSword.damageBonus} DMG) · ${latestDataRef.current.ownedSwords.length}/${SWORDS.length} мечей`,
        `Kütüphane Bilgeliği (+%30 Kritik, 12sn): "${eqSword.name}" (+${eqSword.damageBonus} DMG)`
      )
    );
    setHudStats((prev) => ({ ...prev, insightActive: true }));
  }, [pickLoc, spawnRoomBurst]);

  const activateWellspring = useCallback(() => {
    const sim = simRef.current;
    sim.blessingTimer = 12.0;
    sim.blessingWave = 1.0;
    audio.playSfx('sanctuaryBlessing');
    spawnRoomBurst(WELLSPRING_POS.vx, WELLSPRING_POS.vy - 0.03, '#22d3ee', 32);
    setHudStats((prev) => ({ ...prev, blessingActive: true }));
  }, [spawnRoomBurst]);

  const activateHearth = useCallback(() => {
    const sim = simRef.current;
    sim.hearthWarmthTimer = 12.0;
    audio.playSfx('shrine');
    spawnRoomBurst(HEARTH_POS.vx, HEARTH_POS.vy + 0.02, '#fb923c', 30);
    setHudStats((prev) => ({ ...prev, warmthActive: true }));
  }, [spawnRoomBurst]);

  const triggerSwordAttack = useCallback(
    (castBurst = false) => {
      const sim = simRef.current;
      if (sim.attacking || sim.castTimer > 0) return;

      const eqSword = getSwordById(latestDataRef.current.equippedSwordId) ?? SWORDS[0];
      const choreo = getSwordChoreography(eqSword);
      audio.unlock();

      if (castBurst) {
        sim.castTimer = 0.56;
        audio.playSfx('aetherBurst');
        spawnRoomBurst(sim.px, sim.py, eqSword.glowColor, 24);
      } else {
        const nextStep = ((sim.comboStep + 1) % 4) as 0 | 1 | 2 | 3;
        sim.comboStep = nextStep;
        sim.attackStyle = choreo.groundCombo[nextStep];
        sim.attacking = true;
        sim.slashProg = 0;
        audio.playSwordSwing(eqSword.rarity, eqSword.element, nextStep, eqSword.abilityKind);
      }

      const distToDummy = Math.hypot(
        (sim.px - TRAINING_CRYSTAL_POS.vx) * 1.1,
        (sim.py - TRAINING_CRYSTAL_POS.vy) * 1.4
      );
      if (distToDummy < (castBurst ? 0.34 : 0.26)) {
        const b = latestDataRef.current.bonuses;
        const baseDmg = 34 + eqSword.damageBonus;
        const critChance = (5 + b.bonusCritPct + (sim.insightTimer > 0 ? 30 : 0)) / 100;
        const isCrit = Math.random() < critChance;
        const mult =
          (1 + b.bonusDamagePct / 100) *
          (castBurst ? 1.85 : 1 + sim.comboStep * 0.14) *
          (isCrit ? 1.85 : 1);
        const dmg = Math.max(12, Math.round(baseDmg * mult));

        sim.dummyHitTimer = 0.26;
        sim.dummyHitShake = 1;
        sim.dummyCombo += 1;
        sim.dummyComboReset = 3.2;
        sim.totalHits += 1;
        sim.peakHit = Math.max(sim.peakHit, dmg);

        audio.playSfx(isCrit ? 'crit' : 'sanctuaryDummyHit');
        spawnRoomBurst(
          TRAINING_CRYSTAL_POS.vx,
          TRAINING_CRYSTAL_POS.vy - 0.04,
          isCrit ? '#fde047' : eqSword.glowColor,
          isCrit ? 22 : 14
        );
        sim.floatingDmgs.push({
          id: sim.nextDmgId++,
          vx: TRAINING_CRYSTAL_POS.vx + (Math.random() - 0.5) * 0.05,
          vy: TRAINING_CRYSTAL_POS.vy - 0.1,
          text: isCrit ? `CRIT ${dmg.toLocaleString()}!` : `${dmg.toLocaleString()}`,
          crit: isCrit,
          life: 0.95,
          maxLife: 0.95,
        });

        setHudStats((prev) => ({
          ...prev,
          combo: sim.dummyCombo,
          totalHits: sim.totalHits,
          peakHit: sim.peakHit,
        }));
      }
    },
    [spawnRoomBurst]
  );

  const triggerAstralDash = useCallback(() => {
    const sim = simRef.current;
    if (sim.dashCooldown > 0 || sim.dashTimer > 0) return;

    let dx = 0;
    let dy = 0;
    if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) dx -= 1;
    if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) dx += 1;
    if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) dy -= 1;
    if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) dy += 1;
    if (dx === 0 && dy === 0) dx = sim.facing;

    const len = Math.hypot(dx, dy) || 1;
    sim.dashDirX = dx / len;
    sim.dashDirY = dy / len;
    if (Math.abs(dx) > 0.01) sim.facing = dx > 0 ? 1 : -1;
    sim.dashTimer = 0.22;
    sim.dashCooldown = 0.48;
    sim.targetX = null;
    sim.targetY = null;
    audio.unlock();
    audio.playSfx('sanctuaryDash');
    spawnRoomBurst(sim.px, sim.py, '#fbbf24', 10);
  }, [spawnRoomBurst]);

  const triggerInteract = useCallback(() => {
    const sim = simRef.current;
    const nt = sim.nearTarget;
    audio.unlock();
    if (nt.kind === 'dummy') {
      triggerSwordAttack(false);
      return;
    }
    if (nt.kind === 'wellspring') {
      activateWellspring();
      return;
    }
    if (nt.kind === 'hearth') {
      activateHearth();
      return;
    }
    if (nt.kind === 'library') {
      activateLibraryInsight();
      return;
    }
    if (nt.kind === 'collection') {
      audio.playSfx('ui');
      setSelectedCollectionId(nt.collectionId);
      setSelectedWing('armory');
      setPanelOpen(true);
      return;
    }
    if (nt.wingId === 'trophy_vault') {
      sim.portalPulseWave = 1.0;
      spawnRoomBurst(0, -0.57, '#e879f9', 30);
    } else if (nt.wingId === 'forge') {
      sim.forgeHammerWave = 1.0;
      spawnRoomBurst(-0.66, 0.34, '#fb923c', 24);
    }
    audio.playSfx('ui');
    setSelectedCollectionId(null);
    setSelectedWing(nt.wingId);
    setPanelOpen(true);
  }, [activateHearth, activateLibraryInsight, activateWellspring, spawnRoomBurst, triggerSwordAttack]);

  // Keyboard controls inside Cozy Walled Sanctuary
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        audio.playSfx('uiClose');
        onClose();
        return;
      }
      if (
        ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'].includes(
          e.code
        )
      ) {
        e.preventDefault();
        simRef.current.keys.add(e.code);
        simRef.current.targetX = null;
        simRef.current.targetY = null;
      }
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'Space') {
        e.preventDefault();
        triggerAstralDash();
      }
      if (e.code === 'KeyJ') {
        e.preventDefault();
        triggerSwordAttack(false);
      }
      if (e.code === 'KeyK') {
        e.preventDefault();
        triggerSwordAttack(true);
      }
      if (e.code === 'KeyE' || e.code === 'Enter') {
        e.preventDefault();
        triggerInteract();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      simRef.current.keys.delete(e.code);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [onClose, triggerAstralDash, triggerInteract, triggerSwordAttack]);

  const walkToWing = useCallback((wingId: SanctuaryRoomId) => {
    const node = getWingNode(wingId);
    setSelectedCollectionId(null);
    setSelectedWing(wingId);
    setPanelOpen(true);
    audio.playSfx('ui');
    if (wingId === 'trophy_vault') {
      simRef.current.portalPulseWave = 1.0;
    } else if (wingId === 'forge') {
      simRef.current.forgeHammerWave = 1.0;
    }
    simRef.current.targetX = node.vx;
    simRef.current.targetY = Math.min(0.62, node.vy + 0.08);
    simRef.current.clickRipple = { vx: node.vx, vy: node.vy + 0.08, life: 0.7 };
  }, []);

  const walkToCollection = useCallback((colId: SwordCollectionId) => {
    const col = SWORD_COLLECTIONS_9.find((c) => c.id === colId);
    if (!col) return;
    setSelectedCollectionId(colId);
    setSelectedWing('armory');
    setPanelOpen(true);
    audio.playSfx('ui');
    const standOffset = col.vx === 0 ? 0 : col.vx < 0 ? 0.085 : -0.085;
    simRef.current.targetX = col.vx + standOffset;
    simRef.current.targetY = col.vy + 0.05;
    simRef.current.clickRipple = { vx: col.vx, vy: col.vy, life: 0.7 };
  }, []);

  // 60fps High-Craft Walled Cozy Sanctuary Citadel Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let hudSyncTimer = 0;

    const isWalkablePoint = (vx: number, vy: number): boolean => {
      if (!isPointInPolygon(vx, vy, WALK_BOUNDS_POLY)) return false;
      if (Math.hypot(vx - WELLSPRING_POS.vx, (vy - WELLSPRING_POS.vy) * 1.35) < 0.065) {
        return false;
      }
      if (Math.hypot(vx - TRAINING_CRYSTAL_POS.vx, (vy - TRAINING_CRYSTAL_POS.vy) * 1.35) < 0.06) {
        return false;
      }
      if (Math.hypot(vx - HEARTH_POS.vx, (vy - HEARTH_POS.vy) * 1.45) < 0.075) {
        return false;
      }
      if (Math.hypot(vx - LIBRARY_POS.vx, (vy - LIBRARY_POS.vy) * 1.45) < 0.075) {
        return false;
      }
      for (const col of SWORD_COLLECTIONS_9) {
        if (Math.hypot((vx - col.vx) * 0.9, (vy - col.vy) * 1.6) < 0.055) {
          return false;
        }
      }
      return true;
    };

    const drawWarmLantern = (
      x: number,
      y: number,
      tSec: number,
      scale = 1,
      hue: 'amber' | 'cyan' | 'rose' = 'amber'
    ) => {
      const flicker = 0.88 + Math.sin(tSec * 6.8 + x * 0.11 + y * 0.07) * 0.12;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);

      ctx.fillStyle = '#1d162e';
      ctx.fillRect(-3.5, -18, 7, 18);
      ctx.fillStyle = '#3c3059';
      ctx.fillRect(-2.5, -17, 2.5, 16);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(-5.5, -20, 11, 2.5);
      ctx.fillRect(-5, -2, 10, 2.5);

      const core =
        hue === 'cyan'
          ? 'rgba(165, 243, 252, 0.95)'
          : hue === 'rose'
          ? 'rgba(254, 205, 211, 0.95)'
          : 'rgba(254, 243, 199, 0.98)';
      const mid =
        hue === 'cyan'
          ? 'rgba(34, 211, 238, 0.5)'
          : hue === 'rose'
          ? 'rgba(244, 63, 94, 0.5)'
          : 'rgba(249, 115, 22, 0.58)';

      const rg = ctx.createRadialGradient(0, -25, 1, 0, -25, 26 * flicker);
      rg.addColorStop(0, core);
      rg.addColorStop(0.32, mid);
      rg.addColorStop(1, 'transparent');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(0, -25, 26 * flicker, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = hue === 'cyan' ? '#22d3ee' : hue === 'rose' ? '#fb7185' : '#fb923c';
      ctx.fillRect(-3.5, -29, 7, 7);
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(-2, -27.5, 4, 4.5);

      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(-6, -29);
      ctx.lineTo(0, -35);
      ctx.lineTo(6, -29);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawBanner = (x: number, y: number, accent: string, tSec: number, hLen = 24) => {
      const sway = Math.sin(tSec * 2.2 + x * 0.04) * 1.5;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(-6.5, -hLen - 2, 13, 2.5);
      ctx.beginPath();
      ctx.moveTo(-5.2, -hLen);
      ctx.lineTo(5.2, -hLen);
      ctx.lineTo(5.2 + sway, -5);
      ctx.lineTo(sway, 1);
      ctx.lineTo(-5.2 + sway, -5);
      ctx.closePath();
      const bg = ctx.createLinearGradient(0, -hLen, 0, 1);
      bg.addColorStop(0, '#7e22ce');
      bg.addColorStop(0.6, '#581c87');
      bg.addColorStop(1, '#3b0764');
      ctx.fillStyle = bg;
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 0.9;
      ctx.stroke();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(sway * 0.4, -hLen * 0.68);
      ctx.lineTo(sway * 0.4 + 2.4, -hLen * 0.48);
      ctx.lineTo(sway * 0.4, -hLen * 0.28);
      ctx.lineTo(sway * 0.4 - 2.4, -hLen * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    const drawPottedFern = (x: number, y: number, scale: number, glowColor: string, tSec: number) => {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(scale, scale);
      ctx.fillStyle = 'rgba(0,0,0,0.42)';
      ctx.beginPath();
      ctx.ellipse(0, 2, 9, 4, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#7c2d12';
      ctx.beginPath();
      ctx.moveTo(-6, -8);
      ctx.lineTo(6, -8);
      ctx.lineTo(4.5, 1);
      ctx.lineTo(-4.5, 1);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = '#9a3412';
      ctx.fillRect(-7, -10, 14, 2.5);

      const sway = Math.sin(tSec * 2.1 + x * 0.08) * 1.4;
      for (const a of [-0.9, -0.45, 0, 0.45, 0.9]) {
        ctx.strokeStyle = '#15803d';
        ctx.lineWidth = 2.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, -9);
        ctx.quadraticCurveTo(Math.sin(a) * 6, -15, Math.sin(a) * 10 + sway, -18 + Math.abs(a) * 3);
        ctx.stroke();
        ctx.fillStyle = glowColor;
        ctx.beginPath();
        ctx.arc(Math.sin(a) * 10 + sway, -18 + Math.abs(a) * 3, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    };

    const drawCrystalCluster = (
      x: number,
      y: number,
      h: number,
      color: string,
      tSec: number,
      hover = false
    ) => {
      const floatY = hover ? y + Math.sin(tSec * 2.4 + x * 0.03) * 3.2 : y;
      ctx.save();
      const g = ctx.createRadialGradient(x, floatY - h * 0.48, 2, x, floatY - h * 0.48, h * 1.25);
      g.addColorStop(0, `${color}cc`);
      g.addColorStop(0.5, `${color}38`);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, floatY - h * 0.48, h * 1.25, 0, Math.PI * 2);
      ctx.fill();

      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(x + side * h * 0.14, floatY - h * 0.52);
        ctx.lineTo(x + side * h * 0.34, floatY - h * 0.18);
        ctx.lineTo(x + side * h * 0.08, floatY);
        ctx.closePath();
        ctx.fillStyle = `${color}aa`;
        ctx.fill();
      }

      ctx.beginPath();
      ctx.moveTo(x, floatY - h);
      ctx.lineTo(x - h * 0.23, floatY - h * 0.32);
      ctx.lineTo(x, floatY);
      ctx.closePath();
      ctx.fillStyle = '#e0f2fe';
      ctx.fill();

      ctx.beginPath();
      ctx.moveTo(x, floatY - h);
      ctx.lineTo(x + h * 0.23, floatY - h * 0.32);
      ctx.lineTo(x, floatY);
      ctx.closePath();
      ctx.fillStyle = color;
      ctx.fill();

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, floatY - h);
      ctx.lineTo(x + h * 0.23, floatY - h * 0.32);
      ctx.lineTo(x, floatY);
      ctx.lineTo(x - h * 0.23, floatY - h * 0.32);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    const drawWatchtower = (x: number, y: number, z: number, tSec: number, front = false) => {
      ctx.save();
      ctx.translate(x, y);
      const r = 20 * z;
      const bodyH = (front ? 44 : 60) * z;
      const tg = ctx.createLinearGradient(-r, 0, r, 0);
      tg.addColorStop(0, '#1c1530');
      tg.addColorStop(0.35, '#3e3063');
      tg.addColorStop(0.7, '#292045');
      tg.addColorStop(1, '#120c21');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.roundRect(-r, -bodyH, r * 2, bodyH + 6 * z, 4 * z);
      ctx.fill();
      ctx.strokeStyle = '#6d5aa6';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.strokeStyle = 'rgba(15, 10, 30, 0.65)';
      ctx.lineWidth = 1;
      for (let row = 1; row <= 3; row++) {
        const ry = -bodyH + row * (bodyH * 0.26);
        ctx.beginPath();
        ctx.moveTo(-r + 1, ry);
        ctx.lineTo(r - 1, ry);
        ctx.stroke();
      }

      const wFlicker = 0.8 + Math.sin(tSec * 5 + x * 0.05) * 0.2;
      ctx.fillStyle = `rgba(251, 191, 36, ${0.88 * wFlicker})`;
      ctx.fillRect(-3 * z, -bodyH * 0.56, 6 * z, 11 * z);

      // Crenellated stone parapet collar
      ctx.fillStyle = '#483b72';
      ctx.fillRect(-r - 3 * z, -bodyH - 5 * z, (r + 3 * z) * 2, 7 * z);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1;
      ctx.strokeRect(-r - 3 * z, -bodyH - 5 * z, (r + 3 * z) * 2, 7 * z);

      ctx.beginPath();
      ctx.moveTo(-r - 5 * z, -bodyH - 5 * z);
      ctx.lineTo(0, -bodyH - 30 * z);
      ctx.lineTo(r + 5 * z, -bodyH - 5 * z);
      ctx.closePath();
      const rg = ctx.createLinearGradient(-r, -bodyH - 30 * z, r, -bodyH);
      rg.addColorStop(0, '#5b21b6');
      rg.addColorStop(0.5, '#312e81');
      rg.addColorStop(1, '#1e1b4b');
      ctx.fillStyle = rg;
      ctx.fill();
      ctx.strokeStyle = '#c4b5fd';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Golden beacon gem + aura at spire tip
      const bg = ctx.createRadialGradient(0, -bodyH - 31 * z, 1, 0, -bodyH - 31 * z, 11 * z);
      bg.addColorStop(0, '#fef08a');
      bg.addColorStop(0.5, 'rgba(245, 158, 11, 0.45)');
      bg.addColorStop(1, 'transparent');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(0, -bodyH - 31 * z, 11 * z, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(0, -bodyH - 31 * z, 2.8 * z, 0, Math.PI * 2);
      ctx.fill();

      drawWarmLantern(0, -bodyH * 0.02 + 8 * z, tSec + x * 0.01, 0.74 * z, 'amber');
      ctx.restore();
    };

    // 2.5D Extruded Gothic Stone Citadel Wall with outward normal thickness so ALL 4 sides + diagonals are chunky & dimensional
    const drawExtrudedWallSegment = (
      x1: number,
      y1: number,
      x2: number,
      y2: number,
      centerX: number,
      centerY: number,
      z: number,
      wallH: number,
      tSec: number,
      isGateWall = false
    ) => {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const len = Math.hypot(dx, dy) || 1;
      // Compute outward normal vector pointing away from Citadel center
      let nx = dy / len;
      let ny = -dx / len;
      const midSegX = (x1 + x2) * 0.5;
      const midSegY = (y1 + y2) * 0.5;
      if (nx * (midSegX - centerX) + ny * (midSegY - centerY) < 0) {
        nx = -nx;
        ny = -ny;
      }
      const wallThick = 22 * z;
      const ox = nx * wallThick;
      const oy = ny * wallThick;

      const drawSection = (sx: number, sy: number, ex: number, ey: number) => {
        const segLen = Math.hypot(ex - sx, ey - sy) || 1;
        ctx.save();

        // 1. Thick Outer Fortress Wall Body (extruded outward by (ox, oy) AND raised upward by -wallH)
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(ex + ox, ey + oy);
        ctx.lineTo(sx + ox, sy + oy);
        ctx.closePath();
        ctx.fillStyle = '#18122b';
        ctx.fill();

        // 2. Vertical Inner Courtyard Stone Face
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(ex, ey);
        ctx.lineTo(ex, ey - wallH);
        ctx.lineTo(sx, sy - wallH);
        ctx.closePath();
        const wg = ctx.createLinearGradient(sx, sy - wallH, ex, sy);
        wg.addColorStop(0, '#3e3166');
        wg.addColorStop(0.5, '#2b2147');
        wg.addColorStop(1, '#18122b');
        ctx.fillStyle = wg;
        ctx.fill();
        ctx.strokeStyle = '#5c4b8f';
        ctx.lineWidth = 1.4;
        ctx.stroke();

        // 3. Outer Face (visible on vertical West/East walls!)
        ctx.beginPath();
        ctx.moveTo(sx + ox, sy + oy);
        ctx.lineTo(ex + ox, ey + oy);
        ctx.lineTo(ex + ox, ey + oy - wallH);
        ctx.lineTo(sx + ox, sy + oy - wallH);
        ctx.closePath();
        ctx.fillStyle = '#1c1530';
        ctx.fill();
        ctx.strokeStyle = '#3b2e5e';
        ctx.lineWidth = 1.2;
        ctx.stroke();

        // 4. Top Stone Rampart Walkway connecting inner top to outer top
        ctx.beginPath();
        ctx.moveTo(sx, sy - wallH);
        ctx.lineTo(ex, ey - wallH);
        ctx.lineTo(ex + ox, ey + oy - wallH);
        ctx.lineTo(sx + ox, sy + oy - wallH);
        ctx.closePath();
        const topGrad = ctx.createLinearGradient(sx, sy - wallH, sx + ox, sy + oy - wallH);
        topGrad.addColorStop(0, '#5a4a8a');
        topGrad.addColorStop(1, '#3b2e5e');
        ctx.fillStyle = topGrad;
        ctx.fill();
        ctx.strokeStyle = '#8b78c2';
        ctx.lineWidth = 1.1;
        ctx.stroke();

        // 5. Raised Stone Battlement Merlons (crenellations along outer top edge)
        const merlons = Math.max(3, Math.floor(segLen / (24 * z)));
        for (let i = 0; i < merlons; i++) {
          if (i % 2 === 1) continue;
          const f0 = i / merlons;
          const f1 = Math.min(1, (i + 0.72) / merlons);
          const bx0 = sx + ox * 0.72 + (ex - sx) * f0;
          const by0 = sy + oy * 0.72 + (ey - sy) * f0 - wallH;
          const bx1 = sx + ox * 0.72 + (ex - sx) * f1;
          const by1 = sy + oy * 0.72 + (ey - sy) * f1 - wallH;
          ctx.beginPath();
          ctx.moveTo(bx0, by0);
          ctx.lineTo(bx1, by1);
          ctx.lineTo(bx1, by1 - 7 * z);
          ctx.lineTo(bx0, by0 - 7 * z);
          ctx.closePath();
          ctx.fillStyle = '#403266';
          ctx.fill();
          ctx.strokeStyle = '#a78bfa';
          ctx.lineWidth = 0.9;
          ctx.stroke();
        }

        // 6. Ashlar Stone Vertical Joints + Glowing Wall Sconce Torches along ALL walls
        const blocks = Math.max(3, Math.floor(segLen / (34 * z)));
        ctx.strokeStyle = 'rgba(11, 7, 22, 0.55)';
        ctx.lineWidth = 1;
        for (let b = 1; b < blocks; b++) {
          const f = b / blocks;
          const bx = sx + ox * 0.45 + (ex - sx) * f;
          const by = sy + oy * 0.45 + (ey - sy) * f;
          ctx.beginPath();
          ctx.moveTo(sx + (ex - sx) * f, sy + (ey - sy) * f);
          ctx.lineTo(sx + (ex - sx) * f, sy + (ey - sy) * f - wallH);
          ctx.stroke();
          if (b % 2 === 1) {
            drawWarmLantern(bx, by - wallH * 0.42, tSec + b + sx * 0.01, 0.74 * z, 'amber');
          }
        }
        ctx.restore();
      };

      if (!isGateWall) {
        drawSection(x1, y1, x2, y2);
        return;
      }

      // Grand Southern Fortified Gatehouse Opening
      const gateGapHalf = Math.min(len * 0.17, 62 * z);
      const ux = dx / len;
      const uy = dy / len;
      const leftEndX = midSegX - ux * gateGapHalf;
      const leftEndY = midSegY - uy * gateGapHalf;
      const rightStartX = midSegX + ux * gateGapHalf;
      const rightStartY = midSegY + uy * gateGapHalf;

      drawSection(x1, y1, leftEndX, leftEndY);
      drawSection(rightStartX, rightStartY, x2, y2);

      // Twin Gatehouse Bastion Pillars + Gilded Portcullis Archway
      ctx.save();
      for (const gx of [leftEndX, rightStartX]) {
        ctx.fillStyle = '#2d224f';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 1.6;
        ctx.fillRect(gx - 10 * z, midSegY - wallH - 18 * z, 20 * z, wallH + 22 * z);
        ctx.strokeRect(gx - 10 * z, midSegY - wallH - 18 * z, 20 * z, wallH + 22 * z);
        drawWarmLantern(gx, midSegY - 4 * z, tSec + gx * 0.02, 0.85 * z, 'amber');
      }
      ctx.fillStyle = '#3b2e5e';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.roundRect(
        leftEndX - 9 * z,
        midSegY - wallH - 18 * z,
        rightStartX - leftEndX + 18 * z,
        14 * z,
        4 * z
      );
      ctx.fill();
      ctx.stroke();
      // Portcullis upper iron spikes
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 1.5;
      for (let px = leftEndX + 12 * z; px < rightStartX - 8 * z; px += 9 * z) {
        ctx.beginPath();
        ctx.moveTo(px, midSegY - wallH - 4 * z);
        ctx.lineTo(px, midSegY - wallH + 8 * z);
        ctx.stroke();
      }
      ctx.restore();
    };

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const tSec = now / 1000;

      const dpr = window.devicePixelRatio || 1;
      const rect = canvas.getBoundingClientRect();
      const targetW = Math.max(320, Math.round(rect.width * dpr));
      const targetH = Math.max(240, Math.round(rect.height * dpr));
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const w = rect.width;
      const h = rect.height;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const {
        effectiveRooms: rooms,
        sanctuaryDecorations: decos,
        defeatedBosses: bosses,
        equippedSwordId: eqId,
        isOwner: ownerAcc,
        selectedWing: selWing,
        selectedCollectionId: selColId,
        demonVitalityUnlocked: hasDemonVit,
        collectionBuckets: buckets,
      } = latestDataRef.current;

      const sim = simRef.current;
      sim.animTime += dt;
      if (sim.dashCooldown > 0) sim.dashCooldown = Math.max(0, sim.dashCooldown - dt);
      if (sim.dummyHitTimer > 0) sim.dummyHitTimer = Math.max(0, sim.dummyHitTimer - dt);
      if (sim.dummyHitShake > 0) sim.dummyHitShake = Math.max(0, sim.dummyHitShake - dt * 4.5);
      if (sim.blessingWave > 0) sim.blessingWave = Math.max(0, sim.blessingWave - dt * 1.05);
      if (sim.portalPulseWave > 0) sim.portalPulseWave = Math.max(0, sim.portalPulseWave - dt * 0.9);
      if (sim.forgeHammerWave > 0) sim.forgeHammerWave = Math.max(0, sim.forgeHammerWave - dt * 1.1);
      if (sim.blessingTimer > 0) sim.blessingTimer = Math.max(0, sim.blessingTimer - dt);
      if (sim.hearthWarmthTimer > 0) sim.hearthWarmthTimer = Math.max(0, sim.hearthWarmthTimer - dt);
      if (sim.insightTimer > 0) sim.insightTimer = Math.max(0, sim.insightTimer - dt);
      if (sim.dummyComboReset > 0) {
        sim.dummyComboReset -= dt;
        if (sim.dummyComboReset <= 0) sim.dummyCombo = 0;
      }

      if (sim.attacking) {
        sim.slashProg += dt * 3.8;
        if (sim.slashProg >= 1) {
          sim.attacking = false;
          sim.slashProg = 0;
        }
      }
      if (sim.castTimer > 0) sim.castTimer = Math.max(0, sim.castTimer - dt);

      // Movement: Dash / WASD / Click-to-Walk inside walled courtyard
      let isMoving = false;
      if (sim.dashTimer > 0) {
        sim.dashTimer = Math.max(0, sim.dashTimer - dt);
        const speed = 0.88 * (sim.blessingTimer > 0 ? 1.18 : 1);
        const sx = sim.dashDirX * speed * dt;
        const sy = sim.dashDirY * speed * 0.78 * dt;
        if (isWalkablePoint(sim.px + sx, sim.py)) sim.px += sx;
        if (isWalkablePoint(sim.px, sim.py + sy)) sim.py += sy;
        isMoving = true;
        if (Math.floor(sim.animTime * 48) % 2 === 0) {
          sim.afterimages.push({
            vx: sim.px,
            vy: sim.py,
            facing: sim.facing,
            life: 0.24,
            maxLife: 0.24,
          });
        }
      } else {
        let moveDx = 0;
        let moveDy = 0;
        if (sim.keys.has('KeyA') || sim.keys.has('ArrowLeft')) moveDx -= 1;
        if (sim.keys.has('KeyD') || sim.keys.has('ArrowRight')) moveDx += 1;
        if (sim.keys.has('KeyW') || sim.keys.has('ArrowUp')) moveDy -= 1;
        if (sim.keys.has('KeyS') || sim.keys.has('ArrowDown')) moveDy += 1;

        const moveSpeed = sim.blessingTimer > 0 ? 0.43 : 0.34;
        if (moveDx !== 0 || moveDy !== 0) {
          const len = Math.hypot(moveDx, moveDy);
          const stepX = (moveDx / len) * moveSpeed * dt;
          const stepY = (moveDy / len) * (moveSpeed * 0.82) * dt;
          if (moveDx !== 0) sim.facing = moveDx > 0 ? 1 : -1;
          if (isWalkablePoint(sim.px + stepX, sim.py)) sim.px += stepX;
          if (isWalkablePoint(sim.px, sim.py + stepY)) sim.py += stepY;
          sim.vxVel = (moveDx / len) * 140;
          sim.vyVel = (moveDy / len) * 110;
          isMoving = true;
        } else if (sim.targetX !== null && sim.targetY !== null) {
          const dx = sim.targetX - sim.px;
          const dy = sim.targetY - sim.py;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.024) {
            sim.targetX = null;
            sim.targetY = null;
            sim.vxVel = 0;
            sim.vyVel = 0;
          } else {
            const stepX = (dx / dist) * (moveSpeed + 0.04) * dt;
            const stepY = (dy / dist) * (moveSpeed * 0.86) * dt;
            if (Math.abs(dx) > 0.01) sim.facing = dx > 0 ? 1 : -1;
            const movedX = isWalkablePoint(sim.px + stepX, sim.py);
            const movedY = isWalkablePoint(sim.px, sim.py + stepY);
            if (movedX) sim.px += stepX;
            if (movedY) sim.py += stepY;
            if (!movedX && !movedY) {
              sim.targetX = null;
              sim.targetY = null;
            }
            sim.vxVel = (dx / dist) * 130;
            sim.vyVel = (dy / dist) * 100;
            isMoving = true;
          }
        } else {
          sim.vxVel = 0;
          sim.vyVel = 0;
        }
      }

      if (isMoving && sim.dashTimer <= 0) {
        sim.stepTimer -= dt;
        if (sim.stepTimer <= 0) {
          sim.stepTimer = 0.27;
          audio.playSfx('sanctuaryStep');
          if (sim.bursts.length < 120) {
            sim.bursts.push({
              vx: sim.px + (Math.random() - 0.5) * 0.015,
              vy: sim.py + 0.01,
              life: 0.35,
              maxLife: 0.35,
              color: 'rgba(226, 232, 240, 0.45)',
              size: 1.8,
              riseSpeed: 8,
            });
          }
        }
      }

      // Smooth Camera Follow softly weighted toward Citadel center when zoomed out so ALL walls frame cleanly
      const centerWeight = sim.zoom <= 0.9 ? 0.52 : 0.16;
      const targetCamX = sim.px * (1 - centerWeight);
      const targetCamY = sim.py * (1 - centerWeight);
      const camLerp = Math.min(1, dt * 6.0);
      sim.camX += (targetCamX - sim.camX) * camLerp;
      sim.camY += (targetCamY - sim.camY) * camLerp;

      // Proximity detection
      let bestWing: SanctuaryRoomId = 'hall';
      let bestWingDist = Infinity;
      for (const wn of WING_NODES) {
        const d = Math.hypot(sim.px - wn.vx, sim.py - wn.vy);
        if (d < bestWingDist) {
          bestWingDist = d;
          bestWing = wn.id;
        }
      }

      let bestColId: SwordCollectionId | null = null;
      let bestColDist = Infinity;
      for (const col of SWORD_COLLECTIONS_9) {
        const d = Math.hypot(sim.px - col.vx, (sim.py - col.vy) * 1.2);
        if (d < bestColDist) {
          bestColDist = d;
          bestColId = col.id;
        }
      }
      sim.highlightedCollectionId = bestColDist < 0.145 ? bestColId : null;

      const dDummy = Math.hypot(sim.px - TRAINING_CRYSTAL_POS.vx, sim.py - TRAINING_CRYSTAL_POS.vy);
      const dWell = Math.hypot(sim.px - WELLSPRING_POS.vx, sim.py - WELLSPRING_POS.vy);
      const dHearth = Math.hypot(sim.px - HEARTH_POS.vx, sim.py - HEARTH_POS.vy);
      const dLib = Math.hypot(sim.px - LIBRARY_POS.vx, sim.py - LIBRARY_POS.vy);

      let nextNear: NearInteractiveTarget = { kind: 'wing', wingId: bestWing };
      let nextNearLabel = '';
      if (dDummy < 0.15) {
        nextNear = { kind: 'dummy' };
        nextNearLabel = pickLoc('[J] Kristalni Urish', '[J] Strike Crystal', '[J] Ударить', '[J] Vur');
      } else if (dWell < 0.145) {
        nextNear = { kind: 'wellspring' };
        nextNearLabel = pickLoc(
          '[E] Favvora Duosi (+Tezlik)',
          '[E] Wellspring Blessing',
          '[E] Благословение',
          '[E] Çeşme Kutsaması'
        );
      } else if (dHearth < 0.15) {
        nextNear = { kind: 'hearth' };
        nextNearLabel = pickLoc(
          '[E] Kamin Issiqligi',
          '[E] Rest by Hearth',
          '[E] У очага',
          '[E] Şömine Isısı'
        );
      } else if (dLib < 0.15) {
        nextNear = { kind: 'library' };
        nextNearLabel = pickLoc(
          '[E] Kutubxona Zakovati (+30% Krit)',
          "[E] Scholar's Insight (+30% Crit)",
          '[E] Мудрость Библиотеки',
          '[E] Kütüphane Bilgeliği'
        );
      } else if (bestColId && bestColDist < 0.14) {
        nextNear = { kind: 'collection', collectionId: bestColId };
        const bucket = buckets.find((b) => b.col.id === bestColId);
        const cname = bucket
          ? pickLoc(bucket.col.nameUz, bucket.col.nameEn, bucket.col.nameRu, bucket.col.nameTr)
          : '';
        nextNearLabel = bucket
          ? `[E] ${bucket.col.roman} · ${cname} (${bucket.unlockedSwords.length}/${bucket.allSwords.length})`
          : '[E] Collection';
      } else if (bestWingDist < 0.22) {
        const rd = SANCTUARY_ROOMS.find((r) => r.id === bestWing)!;
        nextNearLabel = `[E] ${pickLoc(rd.nameUz, rd.nameEn, rd.nameRu, rd.nameTr)}`;
      }
      sim.nearTarget = nextNear;

      hudSyncTimer += dt;
      if (hudSyncTimer >= 0.12) {
        hudSyncTimer = 0;
        const blessingNow = sim.blessingTimer > 0;
        const warmthNow = sim.hearthWarmthTimer > 0;
        const insightNow = sim.insightTimer > 0;
        setHudStats((prev) => {
          if (
            prev.combo === sim.dummyCombo &&
            prev.totalHits === sim.totalHits &&
            prev.peakHit === sim.peakHit &&
            prev.blessingActive === blessingNow &&
            prev.warmthActive === warmthNow &&
            prev.insightActive === insightNow &&
            prev.nearLabel === nextNearLabel
          ) {
            return prev;
          }
          return {
            combo: sim.dummyCombo,
            totalHits: sim.totalHits,
            peakHit: sim.peakHit,
            blessingActive: blessingNow,
            warmthActive: warmthNow,
            insightActive: insightNow,
            nearLabel: nextNearLabel,
          };
        });
      }

      // --- 1. PITCH-BLACK OUTER VOID ABYSS OUTSIDE THE CITADEL WALLS ---
      ctx.fillStyle = '#010103';
      ctx.fillRect(0, 0, w, h);

      const sxScale = WORLD_SPAN_X * sim.zoom;
      const syScale = WORLD_SPAN_Y * sim.zoom;
      const toScreen = (vx: number, vy: number) => ({
        x: w * 0.5 + (vx - sim.camX) * sxScale,
        y: h * 0.52 + (vy - sim.camY) * syScale,
      });

      const wallScreenPts = CITADEL_WALL_POLY.map((pt) => toScreen(pt.vx, pt.vy));
      const traceWallPolygon = () => {
        ctx.beginPath();
        wallScreenPts.forEach((pt, i) => {
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        });
        ctx.closePath();
      };

      const hallScreen = toScreen(0, 0.05);

      // Subtle deep exterior cliff shadow right underneath the citadel walls
      ctx.save();
      ctx.fillStyle = '#070511';
      traceWallPolygon();
      ctx.translate(0, 26 * sim.zoom);
      ctx.fill();
      ctx.restore();

      // --- 2. COZY WALLED SANCTUARY FLOOR (CLIPPED TO INNER CITADEL POLYGON) ---
      ctx.save();
      traceWallPolygon();
      ctx.clip();

      const floorGrad = ctx.createRadialGradient(
        hallScreen.x,
        hallScreen.y - 25 * sim.zoom,
        30 * sim.zoom,
        hallScreen.x,
        hallScreen.y,
        WORLD_SPAN_X * 0.9 * sim.zoom
      );
      floorGrad.addColorStop(0, '#362954');
      floorGrad.addColorStop(0.55, '#231b3b');
      floorGrad.addColorStop(1, '#140f24');
      ctx.fillStyle = floorGrad;
      ctx.fillRect(0, 0, w, h);

      // Cobblestone ashlar grid lines across the entire courtyard floor
      ctx.strokeStyle = 'rgba(13, 9, 24, 0.45)';
      ctx.lineWidth = 1.1;
      const stepX = 0.09;
      const stepY = 0.065;
      for (let gx = -1.0; gx <= 1.01; gx += stepX) {
        const p1 = toScreen(gx, -0.82);
        const p2 = toScreen(gx, 0.84);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
      for (let gy = -0.8; gy <= 0.82; gy += stepY) {
        const p1 = toScreen(-1.0, gy);
        const p2 = toScreen(1.0, gy);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }

      // Cozy Woven Velvet Rugs
      const drawPlushCarpet = (
        vx1: number,
        vy1: number,
        vx2: number,
        vy2: number,
        primary = '#5b1936',
        border = '#d97706'
      ) => {
        const tl = toScreen(vx1, vy1);
        const br = toScreen(vx2, vy2);
        const cw = br.x - tl.x;
        const ch = br.y - tl.y;
        ctx.save();
        ctx.fillStyle = 'rgba(0,0,0,0.35)';
        ctx.fillRect(tl.x + 2, tl.y + 3, cw, ch);
        const cg = ctx.createLinearGradient(tl.x, tl.y, br.x, br.y);
        cg.addColorStop(0, primary);
        cg.addColorStop(0.5, '#7c2148');
        cg.addColorStop(1, primary);
        ctx.fillStyle = cg;
        ctx.beginPath();
        ctx.roundRect(tl.x, tl.y, cw, ch, 4 * sim.zoom);
        ctx.fill();
        ctx.strokeStyle = border;
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(253, 224, 71, 0.45)';
        ctx.lineWidth = 1;
        ctx.strokeRect(
          tl.x + 5 * sim.zoom,
          tl.y + 5 * sim.zoom,
          Math.max(2, cw - 10 * sim.zoom),
          Math.max(2, ch - 10 * sim.zoom)
        );
        ctx.restore();
      };

      // Grand South-to-North Carpet Runner
      drawPlushCarpet(-0.07, -0.56, 0.07, 0.72, '#5c1836', '#f59e0b');
      // West-to-East Wing Cross Carpet Runner
      drawPlushCarpet(-0.62, 0.02, 0.62, 0.14, '#4c1d52', '#d97706');
      // Cozy Hearth Fireside Rug
      drawPlushCarpet(-0.37, -0.32, -0.15, -0.14, '#6b2226', '#fbbf24');
      // Cozy Library Study Rug
      drawPlushCarpet(0.15, -0.32, 0.37, -0.14, '#3b1f63', '#c084fc');

      // Wing Floor Medallions & Rune Circles
      for (const wn of WING_NODES) {
        const roomDef = SANCTUARY_ROOMS.find((r) => r.id === wn.id)!;
        const lv = rooms[wn.id] ?? 0;
        const unlocked = lv > 0;
        const wp = toScreen(wn.vx, wn.vy);
        const rx = wn.rx * sxScale;
        const ry = wn.ry * syScale;

        ctx.save();
        const dg = ctx.createRadialGradient(wp.x, wp.y, 4, wp.x, wp.y, rx * 0.9);
        dg.addColorStop(0, unlocked ? `${roomDef.accentColor}26` : 'rgba(15, 23, 42, 0.2)');
        dg.addColorStop(0.75, 'rgba(22, 16, 40, 0.6)');
        dg.addColorStop(1, 'transparent');
        ctx.fillStyle = dg;
        ctx.beginPath();
        ctx.ellipse(wp.x, wp.y, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle =
          selWing === wn.id
            ? '#67e8f9'
            : unlocked
            ? `${roomDef.accentColor}88`
            : 'rgba(100, 116, 139, 0.35)';
        ctx.lineWidth = selWing === wn.id ? 2.4 : 1.5;
        ctx.beginPath();
        ctx.ellipse(wp.x, wp.y, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
        ctx.stroke();

        if (wn.id === 'hall') {
          ctx.save();
          ctx.translate(wp.x, wp.y);
          ctx.scale(1, 0.62);
          ctx.rotate(tSec * 0.38);
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(0, 0, rx * 0.56, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([7, 5]);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, rx * 0.42, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();

          if (sim.blessingWave > 0) {
            ctx.strokeStyle = `rgba(34, 211, 238, ${sim.blessingWave})`;
            ctx.lineWidth = 3;
            const wr = (1 - sim.blessingWave) * rx * 1.4;
            ctx.beginPath();
            ctx.ellipse(wp.x, wp.y, wr, wr * 0.6, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
        ctx.restore();
      }

      // Potted Cozy Botanical Ferns
      const fernSpots = [
        { vx: -0.14, vy: -0.46, c: '#38bdf8' },
        { vx: 0.14, vy: -0.46, c: '#fbbf24' },
        { vx: -0.13, vy: 0.64, c: '#4ade80' },
        { vx: 0.13, vy: 0.64, c: '#c084fc' },
        { vx: -0.57, vy: -0.05, c: '#38bdf8' },
        { vx: 0.57, vy: -0.05, c: '#fb7185' },
      ];
      for (const fs of fernSpots) {
        const fp = toScreen(fs.vx, fs.vy);
        drawPottedFern(fp.x, fp.y, sim.zoom * 0.95, fs.c, tSec);
      }

      ctx.restore(); // end inner floor clip — pitch-black #010103 stays intact outside!

      // --- 3. BACK & SIDE CITADEL WALLS + TOP BASTION TOWERS (NOT CLIPPED — ALWAYS VISIBLE ON TOP & SIDES!) ---
      const wallH = 44 * sim.zoom;
      // North Wall (0 -> 1)
      drawExtrudedWallSegment(
        wallScreenPts[0].x,
        wallScreenPts[0].y,
        wallScreenPts[1].x,
        wallScreenPts[1].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        wallH,
        tSec
      );
      // NW (7 -> 0) & NE (1 -> 2) diagonal walls
      drawExtrudedWallSegment(
        wallScreenPts[7].x,
        wallScreenPts[7].y,
        wallScreenPts[0].x,
        wallScreenPts[0].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        wallH * 0.96,
        tSec
      );
      drawExtrudedWallSegment(
        wallScreenPts[1].x,
        wallScreenPts[1].y,
        wallScreenPts[2].x,
        wallScreenPts[2].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        wallH * 0.96,
        tSec
      );
      // West (6 -> 7) & East (2 -> 3) Side Walls (thick outward normal extrusion!)
      drawExtrudedWallSegment(
        wallScreenPts[6].x,
        wallScreenPts[6].y,
        wallScreenPts[7].x,
        wallScreenPts[7].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        wallH * 0.92,
        tSec
      );
      drawExtrudedWallSegment(
        wallScreenPts[2].x,
        wallScreenPts[2].y,
        wallScreenPts[3].x,
        wallScreenPts[3].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        wallH * 0.92,
        tSec
      );

      // Hanging Heraldic Banners along North & Side Inner Walls
      for (const bx of [-0.46, -0.22, 0.22, 0.46]) {
        const bp = toScreen(bx, -0.74);
        drawBanner(bp.x, bp.y - 6 * sim.zoom, '#fbbf24', tSec + bx * 3, 24 * sim.zoom);
      }

      // Upper 4 Corner Watchtowers (NW, NNW, NNE, NE)
      for (const ti of [0, 1, 2, 7]) {
        drawWatchtower(wallScreenPts[ti].x, wallScreenPts[ti].y, sim.zoom, tSec, false);
      }

      // --- 4. DEPTH-SORTED (Y-SORTED) INTERIOR OBJECTS, 9 SWORD COLLECTIONS & HERO KAEL ---
      const eqSword = getSwordById(eqId) ?? SWORDS[0];
      const animState: HeroAnimState =
        sim.castTimer > 0
          ? 'cast_burst'
          : sim.attacking
          ? 'sword_slash'
          : sim.dashTimer > 0
          ? 'dash'
          : isMoving
          ? 'run'
          : 'idle';

      interface DrawItem {
        vy: number;
        draw: () => void;
      }
      const drawables: DrawItem[] = [];

      // A) GRAND UPGRADED NORTHERN STAR-AETHER PORTAL (`trophy_vault`)
      const trophyNode = getWingNode('trophy_vault');
      drawables.push({
        vy: trophyNode.vy - 0.04,
        draw: () => {
          const pos = toScreen(trophyNode.vx, trophyNode.vy);
          const z = sim.zoom;
          const unlocked = (rooms.trophy_vault ?? 0) > 0;
          const archW = 92 * z;
          const archH = 74 * z;
          ctx.save();

          // Stepped gilded portal dais & glowing star-rune floor halo
          const floorHalo = ctx.createRadialGradient(pos.x, pos.y + 2 * z, 4, pos.x, pos.y + 2 * z, 72 * z);
          floorHalo.addColorStop(0, unlocked ? 'rgba(217, 70, 239, 0.55)' : 'rgba(99, 102, 241, 0.25)');
          floorHalo.addColorStop(0.55, unlocked ? 'rgba(56, 189, 248, 0.24)' : 'rgba(30, 41, 59, 0.15)');
          floorHalo.addColorStop(1, 'transparent');
          ctx.fillStyle = floorHalo;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y + 3 * z, 72 * z, 28 * z, 0, 0, Math.PI * 2);
          ctx.fill();

          if (sim.portalPulseWave > 0) {
            ctx.strokeStyle = `rgba(240, 171, 252, ${sim.portalPulseWave})`;
            ctx.lineWidth = 3;
            const pr = (1 - sim.portalPulseWave) * 95 * z;
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y + 2 * z, pr, pr * 0.4, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          drawBanner(pos.x - archW * 0.62, pos.y - 10 * z, '#fbbf24', tSec, 26 * z);
          drawBanner(pos.x + archW * 0.62, pos.y - 10 * z, '#fbbf24', tSec + 0.9, 26 * z);
          drawWarmLantern(pos.x - archW * 0.52, pos.y + 4 * z, tSec, 0.8 * z, 'cyan');
          drawWarmLantern(pos.x + archW * 0.52, pos.y + 4 * z, tSec + 0.7, 0.8 * z, 'cyan');

          // Heavy carved rune-arch stone frame
          ctx.fillStyle = unlocked ? '#241845' : '#120e22';
          ctx.strokeStyle = unlocked ? '#fbbf24' : '#475569';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y - archH * 0.45, archW * 0.44, Math.PI, 0);
          ctx.lineTo(pos.x + archW * 0.44, pos.y);
          ctx.lineTo(pos.x - archW * 0.44, pos.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          // Portal Keystone Crown Gem
          ctx.fillStyle = unlocked ? '#fde047' : '#64748b';
          ctx.beginPath();
          ctx.moveTo(pos.x, pos.y - archH * 0.96);
          ctx.lineTo(pos.x + 7 * z, pos.y - archH * 0.84);
          ctx.lineTo(pos.x, pos.y - archH * 0.74);
          ctx.lineTo(pos.x - 7 * z, pos.y - archH * 0.84);
          ctx.closePath();
          ctx.fill();

          if (unlocked) {
            // Animated cosmic nebula vortex portal surface
            const portalCenterY = pos.y - archH * 0.4;
            ctx.save();
            ctx.beginPath();
            ctx.arc(pos.x, pos.y - archH * 0.45, archW * 0.31, Math.PI, 0);
            ctx.lineTo(pos.x + archW * 0.31, pos.y - 2 * z);
            ctx.lineTo(pos.x - archW * 0.31, pos.y - 2 * z);
            ctx.closePath();
            ctx.clip();

            const pg = ctx.createRadialGradient(pos.x, portalCenterY, 2, pos.x, portalCenterY, archW * 0.45);
            pg.addColorStop(0, '#fef9c3');
            pg.addColorStop(0.28, '#e879f9');
            pg.addColorStop(0.65, '#6366f1');
            pg.addColorStop(1, '#1e1b4b');
            ctx.fillStyle = pg;
            ctx.fillRect(pos.x - archW * 0.35, pos.y - archH, archW * 0.7, archH);

            // Rotating arcane spiral rings inside portal
            ctx.save();
            ctx.translate(pos.x, portalCenterY);
            ctx.rotate(tSec * 1.4);
            ctx.strokeStyle = 'rgba(240, 171, 252, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([8 * z, 6 * z]);
            ctx.beginPath();
            ctx.arc(0, 0, archW * 0.22, 0, Math.PI * 2);
            ctx.stroke();
            ctx.rotate(-tSec * 2.6);
            ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
            ctx.beginPath();
            ctx.arc(0, 0, archW * 0.13, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
            ctx.restore();

            // Twinkling cosmic starlight specks rising out of portal
            for (let sp = 0; sp < 8; sp++) {
              const prog = (tSec * 0.55 + sp * 0.13) % 1;
              const sx = pos.x + Math.sin(tSec * 2.5 + sp * 1.7) * 18 * z;
              const sy = pos.y - 4 * z - prog * archH * 0.75;
              ctx.fillStyle = `rgba(224, 242, 254, ${1 - prog})`;
              ctx.beginPath();
              ctx.arc(sx, sy, 1.8 * z, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();

            // Orbiting Defeated Boss Trophy Crown Medallions around portal
            const shownTrophies = ownerAcc ? 12 : Math.min(12, bosses.length);
            for (let ti = 0; ti < shownTrophies; ti++) {
              const ang = (ti / Math.max(1, shownTrophies)) * Math.PI * 2 + tSec * 0.72;
              const tx = pos.x + Math.cos(ang) * 60 * z;
              const ty = pos.y + Math.sin(ang) * 18 * z - 22 * z;
              ctx.fillStyle = ti % 2 === 0 ? '#fde047' : '#67e8f9';
              ctx.beginPath();
              ctx.arc(tx, ty, 3.2 * z, 0, Math.PI * 2);
              ctx.fill();
            }
          }
          ctx.restore();
        },
      });

      // B) Cozy Crackling Stone Fireplace Hearth & Tea Table (`HEARTH_POS`)
      drawables.push({
        vy: HEARTH_POS.vy,
        draw: () => {
          const hp = toScreen(HEARTH_POS.vx, HEARTH_POS.vy);
          const z = sim.zoom;
          const flicker = 0.88 + Math.sin(tSec * 11) * 0.12;
          ctx.save();
          const hg = ctx.createRadialGradient(hp.x, hp.y + 4 * z, 4, hp.x, hp.y + 4 * z, 72 * z * flicker);
          hg.addColorStop(0, 'rgba(251, 146, 60, 0.48)');
          hg.addColorStop(0.55, 'rgba(245, 158, 11, 0.18)');
          hg.addColorStop(1, 'transparent');
          ctx.fillStyle = hg;
          ctx.beginPath();
          ctx.arc(hp.x, hp.y + 4 * z, 72 * z, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#292042';
          ctx.strokeStyle = '#64528f';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(hp.x - 24 * z, hp.y - 38 * z, 48 * z, 38 * z, 3 * z);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#78350f';
          ctx.fillRect(hp.x - 28 * z, hp.y - 26 * z, 56 * z, 5 * z);
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1;
          ctx.strokeRect(hp.x - 28 * z, hp.y - 26 * z, 56 * z, 5 * z);

          ctx.fillStyle = '#12080a';
          ctx.beginPath();
          ctx.arc(hp.x, hp.y - 8 * z, 13 * z, Math.PI, 0);
          ctx.lineTo(hp.x + 13 * z, hp.y);
          ctx.lineTo(hp.x - 13 * z, hp.y);
          ctx.closePath();
          ctx.fill();

          ctx.fillStyle = '#7c2d12';
          ctx.fillRect(hp.x - 9 * z, hp.y - 4 * z, 18 * z, 3.5 * z);
          for (let fl = 0; fl < 3; fl++) {
            const fx = hp.x + (fl - 1) * 4.5 * z + Math.sin(tSec * 9 + fl) * 1.5;
            const fh = (11 + (fl === 1 ? 4 : 0)) * z * flicker;
            ctx.fillStyle = fl === 1 ? '#fde047' : '#f97316';
            ctx.beginPath();
            ctx.moveTo(fx - 4 * z, hp.y - 2 * z);
            ctx.quadraticCurveTo(fx, hp.y - 2 * z - fh, fx + 4 * z, hp.y - 2 * z);
            ctx.fill();
          }

          for (let sp = 0; sp < 5; sp++) {
            const prog = (tSec * 0.55 + sp * 0.21) % 1;
            const sx = hp.x + Math.sin(tSec * 3.2 + sp * 2.1) * 6 * z;
            const sy = hp.y - (6 + prog * 28) * z;
            ctx.fillStyle = `rgba(253, 224, 71, ${(1 - prog) * 0.85})`;
            ctx.beginPath();
            ctx.arc(sx, sy, (1.8 - prog * 0.8) * z, 0, Math.PI * 2);
            ctx.fill();
          }

          for (const [cx, cy, cCol] of [
            [hp.x - 24 * z, hp.y + 12 * z, '#9f1239'],
            [hp.x + 12 * z, hp.y + 16 * z, '#7e22ce'],
          ] as const) {
            ctx.fillStyle = 'rgba(0,0,0,0.38)';
            ctx.beginPath();
            ctx.ellipse(cx, cy + 2 * z, 9 * z, 4.5 * z, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = cCol;
            ctx.strokeStyle = '#fbbf24';
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 8.5 * z, 4.2 * z, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          }

          ctx.fillStyle = '#78350f';
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.ellipse(hp.x + 30 * z, hp.y + 8 * z, 13 * z, 7 * z, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = '#fef3c7';
          ctx.fillRect(hp.x + 26 * z, hp.y + 1 * z, 3 * z, 6 * z);
          ctx.fillStyle = '#fbbf24';
          ctx.beginPath();
          ctx.arc(hp.x + 27.5 * z, hp.y, 2 * z, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#cbd5e1';
          ctx.fillRect(hp.x + 33 * z, hp.y + 3 * z, 4 * z, 4 * z);
          const steamPhase = (tSec * 0.9) % 1;
          ctx.strokeStyle = `rgba(248, 250, 252, ${(1 - steamPhase) * 0.55})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(hp.x + 35 * z, hp.y + 2 * z);
          ctx.quadraticCurveTo(
            hp.x + (35 + Math.sin(tSec * 4) * 2.5) * z,
            hp.y - (3 + steamPhase * 5) * z,
            hp.x + 35 * z,
            hp.y - (7 + steamPhase * 7) * z
          );
          ctx.stroke();
          ctx.restore();
        },
      });

      // C) UPGRADED ARCANE GRAND LIBRARY, ASTROLABE & FLOATING GRIMOIRE (`LIBRARY_POS`)
      drawables.push({
        vy: LIBRARY_POS.vy,
        draw: () => {
          const lp = toScreen(LIBRARY_POS.vx, LIBRARY_POS.vy);
          const z = sim.zoom;
          ctx.save();

          // Warm scholarly purple-amber glow around Library
          const lg = ctx.createRadialGradient(lp.x, lp.y, 4, lp.x, lp.y, 68 * z);
          lg.addColorStop(0, sim.insightTimer > 0 ? 'rgba(232, 121, 249, 0.45)' : 'rgba(168, 85, 247, 0.28)');
          lg.addColorStop(0.6, 'rgba(245, 158, 11, 0.1)');
          lg.addColorStop(1, 'transparent');
          ctx.fillStyle = lg;
          ctx.beginPath();
          ctx.arc(lp.x, lp.y, 68 * z, 0, Math.PI * 2);
          ctx.fill();

          // Grand Twin Carved Oak Bookcases with Crown Arch
          ctx.fillStyle = '#451a03';
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(lp.x - 32 * z, lp.y - 44 * z, 64 * z, 44 * z, 4 * z);
          ctx.fill();
          ctx.stroke();
          // Arch pediment cap
          ctx.fillStyle = '#78350f';
          ctx.beginPath();
          ctx.roundRect(lp.x - 35 * z, lp.y - 48 * z, 70 * z, 6 * z, 2 * z);
          ctx.fill();
          ctx.stroke();

          const bookColors = ['#ef4444', '#3b82f6', '#fbbf24', '#22c55e', '#a855f7', '#06b6d4', '#f43f5e'];
          for (let shelf = 0; shelf < 3; shelf++) {
            const sy = lp.y - (36 - shelf * 12) * z;
            ctx.fillStyle = '#78350f';
            ctx.fillRect(lp.x - 29 * z, sy + 8 * z, 58 * z, 2.2 * z);
            for (let b = 0; b < 11; b++) {
              // Skip one spot on middle shelf for rolled parchment scrolls
              if (shelf === 1 && b >= 8) {
                ctx.fillStyle = '#fef3c7';
                ctx.beginPath();
                ctx.arc(lp.x - 27 * z + b * 4.8 * z + 2 * z, sy + 5 * z, 2.1 * z, 0, Math.PI * 2);
                ctx.fill();
                continue;
              }
              ctx.fillStyle = bookColors[(b + shelf * 3) % bookColors.length];
              ctx.fillRect(lp.x - 27 * z + b * 4.8 * z, sy, 3.8 * z, 8 * z);
            }
          }

          // Floating Opened Luminous Spellbook Grimoire on Oak Lectern
          const bookFloat = Math.sin(tSec * 2.8) * 2.4 * z;
          // Lectern post
          ctx.fillStyle = '#78350f';
          ctx.fillRect(lp.x - 2.5 * z, lp.y - 8 * z, 5 * z, 14 * z);
          ctx.fillRect(lp.x - 9 * z, lp.y + 4 * z, 18 * z, 4 * z);
          // Open golden-lit grimoire pages
          ctx.save();
          ctx.translate(lp.x, lp.y - 14 * z + bookFloat);
          ctx.fillStyle = '#581c87';
          ctx.fillRect(-11 * z, -5 * z, 22 * z, 10 * z);
          ctx.fillStyle = '#fef9c3';
          ctx.fillRect(-9.5 * z, -4 * z, 8.5 * z, 8 * z);
          ctx.fillRect(1 * z, -4 * z, 8.5 * z, 8 * z);
          ctx.strokeStyle = '#d97706';
          ctx.lineWidth = 1;
          ctx.strokeRect(-9.5 * z, -4 * z, 19 * z, 8 * z);
          ctx.restore();

          // Warm Desk Lamp + Brass Astrolabe on right side
          ctx.fillStyle = '#15803d';
          ctx.beginPath();
          ctx.arc(lp.x + 25 * z, lp.y - 4 * z, 5 * z, Math.PI, 0);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(lp.x + 25 * z, lp.y - 2 * z, 2.2 * z, 0, Math.PI * 2);
          ctx.fill();

          // Plush Velvet Reading Armchair
          ctx.fillStyle = '#7e22ce';
          ctx.strokeStyle = '#fbbf24';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.roundRect(lp.x - 28 * z, lp.y + 6 * z, 18 * z, 11 * z, 4 * z);
          ctx.fill();
          ctx.stroke();

          ctx.restore();
        },
      });

      // D) Mana Wellspring Fountain (`WELLSPRING_POS`)
      drawables.push({
        vy: WELLSPRING_POS.vy,
        draw: () => {
          const wp = toScreen(WELLSPRING_POS.vx, WELLSPRING_POS.vy);
          const z = sim.zoom;
          ctx.save();
          ctx.fillStyle = '#1e1b4b';
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(wp.x, wp.y, 25 * z, 13.5 * z, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();

          const wg = ctx.createRadialGradient(wp.x, wp.y - 2 * z, 2, wp.x, wp.y - 2 * z, 21 * z);
          wg.addColorStop(0, '#e0f2fe');
          wg.addColorStop(0.55, '#22d3ee');
          wg.addColorStop(1, 'transparent');
          ctx.fillStyle = wg;
          ctx.beginPath();
          ctx.ellipse(wp.x, wp.y - 1 * z, 20 * z, 10 * z, 0, 0, Math.PI * 2);
          ctx.fill();

          const rip = (tSec * 0.7) % 1;
          ctx.strokeStyle = `rgba(186, 230, 253, ${1 - rip})`;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.ellipse(wp.x, wp.y - 1 * z, (4 + rip * 15) * z, (2 + rip * 7.5) * z, 0, 0, Math.PI * 2);
          ctx.stroke();

          drawCrystalCluster(wp.x, wp.y - 6 * z, 25 * z, '#22d3ee', tSec + 0.5, true);
          ctx.restore();
        },
      });

      // E) Training Resonance Crystal (`TRAINING_CRYSTAL_POS`)
      drawables.push({
        vy: TRAINING_CRYSTAL_POS.vy,
        draw: () => {
          const dp = toScreen(TRAINING_CRYSTAL_POS.vx, TRAINING_CRYSTAL_POS.vy);
          const z = sim.zoom;
          const shakeX = sim.dummyHitShake > 0 ? Math.sin(tSec * 65) * 4 * sim.dummyHitShake : 0;
          ctx.save();
          ctx.fillStyle = '#1f1738';
          ctx.strokeStyle = sim.dummyHitTimer > 0 ? '#fde047' : '#fb923c';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(dp.x, dp.y, 20 * z, 11 * z, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawCrystalCluster(
            dp.x + shakeX,
            dp.y - 5 * z,
            31 * z,
            sim.dummyHitTimer > 0 ? '#fde047' : '#f43f5e',
            tSec,
            true
          );
          ctx.restore();
        },
      });

      // F) Corner Wing Landmarks (Observatory, Abyss Altar, Forge, Armory Dais)
      const obsNode = getWingNode('observatory');
      drawables.push({
        vy: obsNode.vy,
        draw: () => {
          const pos = toScreen(obsNode.vx, obsNode.vy);
          const z = sim.zoom;
          const unlocked = (rooms.observatory ?? 0) > 0;
          ctx.save();
          const mr = 28 * z;
          ctx.strokeStyle = unlocked ? '#c084fc' : '#475569';
          ctx.lineWidth = 6 * z;
          ctx.beginPath();
          ctx.arc(pos.x, pos.y - mr * 0.9, mr, Math.PI * 0.22, Math.PI * 1.68);
          ctx.stroke();
          if (unlocked) {
            drawCrystalCluster(pos.x, pos.y - 6 * z, 32 * z, '#c084fc', tSec + 0.4, true);
            ctx.strokeStyle = ownerAcc || decos.includes('celestial_orrery') ? '#fbbf24' : '#a855f7';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y - 30 * z, 26 * z, 8 * z, tSec * 0.85, 0, Math.PI * 2);
            ctx.stroke();
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y - 30 * z, 18 * z, 6 * z, -tSec * 1.15, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.restore();
        },
      });

      const abyssNode = getWingNode('abyss_altar');
      drawables.push({
        vy: abyssNode.vy,
        draw: () => {
          const pos = toScreen(abyssNode.vx, abyssNode.vy);
          const z = sim.zoom;
          const unlocked = (rooms.abyss_altar ?? 0) > 0;
          ctx.save();
          if (unlocked) {
            const beamRGB = hasDemonVit || ownerAcc ? '244, 63, 94' : '96, 165, 250';
            const beamH = 82 * z;
            const bg = ctx.createLinearGradient(pos.x, pos.y - beamH, pos.x, pos.y);
            bg.addColorStop(0, `rgba(${beamRGB}, 0)`);
            bg.addColorStop(0.55, `rgba(${beamRGB}, 0.5)`);
            bg.addColorStop(1, `rgba(${beamRGB}, 0.9)`);
            ctx.fillStyle = bg;
            ctx.fillRect(pos.x - 11 * z, pos.y - beamH, 22 * z, beamH);
            drawCrystalCluster(
              pos.x + 22 * z,
              pos.y - 2 * z,
              24 * z,
              hasDemonVit || ownerAcc ? '#f43f5e' : '#818cf8',
              tSec,
              true
            );
          }
          drawWarmLantern(pos.x - 26 * z, pos.y + 4 * z, tSec + 0.3, 0.85 * z, 'rose');
          ctx.restore();
        },
      });

      const forgeNode = getWingNode('forge');
      drawables.push({
        vy: forgeNode.vy,
        draw: () => {
          const pos = toScreen(forgeNode.vx, forgeNode.vy);
          const z = sim.zoom;
          const unlocked = (rooms.forge ?? 0) > 0;
          ctx.save();
          if (sim.forgeHammerWave > 0) {
            ctx.strokeStyle = `rgba(251, 146, 60, ${sim.forgeHammerWave})`;
            ctx.lineWidth = 2.6;
            const fr = (1 - sim.forgeHammerWave) * 58 * z;
            ctx.beginPath();
            ctx.ellipse(pos.x, pos.y, fr, fr * 0.5, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          ctx.fillStyle = '#291e38';
          ctx.strokeStyle = unlocked ? '#fb923c' : '#475569';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(pos.x - 28 * z, pos.y - 34 * z, 28 * z, 34 * z, 5 * z);
          ctx.fill();
          ctx.stroke();
          if (unlocked) {
            ctx.fillStyle = '#ea580c';
            ctx.beginPath();
            ctx.arc(pos.x - 14 * z, pos.y - 10 * z, 8 * z, Math.PI, 0);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.arc(pos.x - 14 * z, pos.y - 10 * z, 4 * z, Math.PI, 0);
            ctx.fill();
          }
          ctx.fillStyle = ownerAcc || decos.includes('golden_anvil') ? '#fbbf24' : '#94a3b8';
          ctx.fillRect(pos.x + 8 * z, pos.y - 8 * z, 20 * z, 6.5 * z);
          ctx.fillRect(pos.x + 13 * z, pos.y - 2 * z, 10 * z, 6 * z);
          if (unlocked) {
            for (let sp = 0; sp < 4; sp++) {
              const sy = pos.y - ((tSec * 28 + sp * 11) % 34) * z;
              ctx.fillStyle = sp % 2 === 0 ? '#fde047' : '#fb923c';
              ctx.fillRect(pos.x + (14 + Math.sin(tSec * 5 + sp) * 5) * z, sy, 2.4, 2.4);
            }
          }
          ctx.restore();
        },
      });

      const armoryNode = getWingNode('armory');
      drawables.push({
        vy: armoryNode.vy,
        draw: () => {
          const pos = toScreen(armoryNode.vx, armoryNode.vy);
          const z = sim.zoom;
          const unlocked = (rooms.armory ?? 0) > 0;
          ctx.save();
          ctx.fillStyle = '#1e1b4b';
          ctx.strokeStyle = unlocked ? '#60a5fa' : '#475569';
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.ellipse(pos.x, pos.y, 24 * z, 12 * z, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          drawCrystalCluster(pos.x, pos.y - 6 * z, 30 * z, '#3b82f6', tSec, true);
          if (unlocked) {
            ctx.save();
            ctx.translate(pos.x, pos.y - 34 * z + Math.sin(tSec * 2.5) * 3 * z);
            ctx.scale(z * 0.9, z * 0.9);
            renderSwordInWorldHD(ctx, eqSword, 0, 0, -Math.PI * 0.35, tSec, false, 1);
            ctx.restore();
          }
          ctx.restore();
        },
      });

      // G) ALL 9 SEPARATE SWORD COLLECTION DECORATIONS (INCLUDING DIVINE & IMMORTAL SEPARATELY!)
      for (const bucket of buckets) {
        const { col, allSwords, unlockedSwords } = bucket;
        drawables.push({
          vy: col.vy,
          draw: () => {
            const rp = toScreen(col.vx, col.vy);
            const z = sim.zoom;
            const isHighlighted =
              sim.highlightedCollectionId === col.id || selColId === col.id;
            const ownedCount = unlockedSwords.length;
            const totalCount = allSwords.length;

            ctx.save();

            const rg = ctx.createRadialGradient(rp.x, rp.y, 2, rp.x, rp.y, 46 * z);
            rg.addColorStop(0, `${col.glowColor}${ownedCount > 0 ? '48' : '1a'}`);
            rg.addColorStop(1, 'transparent');
            ctx.fillStyle = rg;
            ctx.beginPath();
            ctx.ellipse(rp.x, rp.y, 46 * z, 24 * z, 0, 0, Math.PI * 2);
            ctx.fill();

            const rackW = 52 * z;
            const rackH = 15 * z;
            ctx.fillStyle = 'rgba(0,0,0,0.48)';
            ctx.beginPath();
            ctx.ellipse(rp.x, rp.y + 3 * z, rackW * 0.56, rackH * 0.62, 0, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#241b3d';
            ctx.strokeStyle = isHighlighted ? '#fef08a' : col.primaryColor;
            ctx.lineWidth = isHighlighted ? 2.2 : 1.4;
            ctx.beginPath();
            ctx.roundRect(rp.x - rackW * 0.5, rp.y - 6 * z, rackW, 12 * z, 4 * z);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = col.trimColor;
            ctx.fillRect(rp.x - rackW * 0.44, rp.y - 4 * z, rackW * 0.88, 4 * z);

            ctx.fillStyle = '#5c2d12';
            ctx.fillRect(rp.x - rackW * 0.44, rp.y - 38 * z, 4 * z, 34 * z);
            ctx.fillRect(rp.x + rackW * 0.44 - 4 * z, rp.y - 38 * z, 4 * z, 34 * z);
            ctx.fillStyle = '#d97706';
            ctx.fillRect(rp.x - rackW * 0.46, rp.y - 38 * z, rackW * 0.92, 2.5 * z);
            ctx.fillRect(rp.x - rackW * 0.44, rp.y - 22 * z, rackW * 0.88, 2 * z);

            for (const side of [-1, 1]) {
              const cx = rp.x + side * rackW * 0.47;
              ctx.fillStyle = '#fde047';
              ctx.beginPath();
              ctx.arc(cx, rp.y - 40 * z, 2.1 * z, 0, Math.PI * 2);
              ctx.fill();
            }

            if (ownedCount > 0) {
              const perRow = Math.ceil(ownedCount / 2);
              for (let si = 0; si < ownedCount; si++) {
                const sw = unlockedSwords[si];
                const row = ownedCount <= 5 ? 0 : si < perRow ? 0 : 1;
                const idxInRow = row === 0 ? si : si - perRow;
                const rowLen = ownedCount <= 5 ? ownedCount : row === 0 ? perRow : ownedCount - perRow;
                const frac = rowLen === 1 ? 0.5 : idxInRow / (rowLen - 1);
                const sx = rp.x - rackW * 0.34 + frac * (rackW * 0.68);
                const sy = rp.y - (row === 0 ? 30 : 14) * z;
                const isEq = sw.id === eqId;
                ctx.save();
                ctx.translate(sx, sy + (isEq ? Math.sin(tSec * 4) * 2 * z - 3 * z : 0));
                ctx.scale(z * (isEq ? 0.64 : 0.54), z * (isEq ? 0.64 : 0.54));
                renderSwordInWorldHD(ctx, sw, 0, 0, -Math.PI * 0.35, tSec + si * 0.2, false, 1);
                ctx.restore();
              }
            } else {
              ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
              ctx.lineWidth = 1.2;
              for (let slot = 0; slot < 4; slot++) {
                const sx = rp.x - rackW * 0.26 + (slot / 3) * (rackW * 0.52);
                ctx.beginPath();
                ctx.moveTo(sx, rp.y - 12 * z);
                ctx.lineTo(sx + 5 * z, rp.y - 33 * z);
                ctx.stroke();
              }
            }

            const rLabel = RARITY_META[col.rarities[0]].label;
            const badgeText = `${col.roman} · ${rLabel} ${ownedCount}/${totalCount}`;
            ctx.font = `bold ${Math.max(8.5, Math.round(9.5 * z))}px Inter, sans-serif`;
            ctx.textAlign = 'center';
            const bw = ctx.measureText(badgeText).width + 12 * z;
            ctx.fillStyle = isHighlighted ? 'rgba(15, 23, 42, 0.96)' : 'rgba(6, 7, 18, 0.88)';
            ctx.strokeStyle = isHighlighted ? '#fde047' : `${col.primaryColor}aa`;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.roundRect(rp.x - bw * 0.5, rp.y + 8 * z, bw, 15 * z, 5 * z);
            ctx.fill();
            ctx.stroke();
            ctx.fillStyle = ownedCount > 0 ? col.primaryColor : '#94a3b8';
            ctx.fillText(badgeText, rp.x, rp.y + 18.5 * z);

            ctx.restore();
          },
        });
      }

      // H) Hero Kael + Equipped Sword + Dash Afterimages + Active Sanctuary Buff Rings
      drawables.push({
        vy: sim.py,
        draw: () => {
          for (let i = sim.afterimages.length - 1; i >= 0; i--) {
            const g = sim.afterimages[i];
            g.life -= dt;
            if (g.life <= 0) {
              sim.afterimages.splice(i, 1);
              continue;
            }
            const gp = toScreen(g.vx, g.vy);
            ctx.save();
            ctx.translate(gp.x, gp.y);
            ctx.scale(1.45 * sim.zoom, 1.45 * sim.zoom);
            renderHero25DAfterimage(
              ctx,
              -9,
              -20,
              18,
              20,
              g.facing,
              g.life / g.maxLife,
              eqSword.glowColor,
              eqSword.rarity === 'demon'
            );
            ctx.restore();
          }

          const kPos = toScreen(sim.px, sim.py);
          const heroScale = 1.55 * sim.zoom;
          const choreo = getSwordChoreography(eqSword);
          ctx.save();
          ctx.fillStyle = 'rgba(0, 0, 0, 0.58)';
          ctx.beginPath();
          ctx.ellipse(kPos.x, kPos.y + 3, 14 * sim.zoom, 6.5 * sim.zoom, 0, 0, Math.PI * 2);
          ctx.fill();

          if (sim.blessingTimer > 0) {
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.8)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(kPos.x, kPos.y + 2, 20 * sim.zoom, 9 * sim.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (sim.hearthWarmthTimer > 0) {
            ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(kPos.x, kPos.y + 2, 24 * sim.zoom, 10.5 * sim.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
          if (sim.insightTimer > 0) {
            ctx.strokeStyle = 'rgba(232, 121, 249, 0.8)';
            ctx.lineWidth = 1.6;
            ctx.setLineDash([4, 3]);
            ctx.beginPath();
            ctx.ellipse(kPos.x, kPos.y + 2, 28 * sim.zoom, 12 * sim.zoom, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          ctx.translate(kPos.x, kPos.y);
          ctx.scale(heroScale, heroScale);

          const grip = renderHeroKael25DBody(ctx, {
            footX: 0,
            footY: 0,
            facing: sim.facing,
            vx: sim.vxVel,
            vy: sim.vyVel,
            squashX: 1,
            squashY: 1,
            animState,
            animTime: sim.animTime,
            worldTime: tSec,
            slashProg: sim.slashProg,
            castProg: sim.castTimer > 0 ? 1 - sim.castTimer / 0.56 : 0,
            comboStep: sim.comboStep,
            attackStyle: sim.attackStyle,
            attacking: sim.attacking,
            swordColor: eqSword.glowColor,
            accentColor: eqSword.accentColor,
            hurtTimer: 0,
            isDemonWeapon: eqSword.rarity === 'demon',
            race: latestDataRef.current.selectedRace,
          });

          if (sim.attacking) {
            renderSwordSwingTrailHD(
              ctx,
              eqSword,
              0,
              -9,
              sim.facing,
              sim.slashProg,
              sim.comboStep,
              sim.attackStyle,
              choreo
            );
          }

          renderSwordInWorldHD(
            ctx,
            eqSword,
            grip.handX,
            grip.handY,
            grip.swordAngle,
            tSec,
            sim.attacking,
            sim.facing,
            sim.attackStyle,
            sim.slashProg
          );

          renderHeroKael25DFrontGauntlet(
            ctx,
            grip,
            sim.facing,
            0,
            tSec,
            latestDataRef.current.selectedRace
          );
          ctx.restore();
        },
      });

      drawables.sort((a, b) => a.vy - b.vy);
      for (const item of drawables) {
        item.draw();
      }

      // --- 5. FRONT CITADEL WALLS, SOUTHERN GATEHOUSE & FRONT WATCHTOWERS ---
      const frontWallH = 34 * sim.zoom;
      drawExtrudedWallSegment(
        wallScreenPts[3].x,
        wallScreenPts[3].y,
        wallScreenPts[4].x,
        wallScreenPts[4].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        frontWallH,
        tSec
      );
      drawExtrudedWallSegment(
        wallScreenPts[4].x,
        wallScreenPts[4].y,
        wallScreenPts[5].x,
        wallScreenPts[5].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        frontWallH,
        tSec,
        true
      );
      drawExtrudedWallSegment(
        wallScreenPts[5].x,
        wallScreenPts[5].y,
        wallScreenPts[6].x,
        wallScreenPts[6].y,
        hallScreen.x,
        hallScreen.y,
        sim.zoom,
        frontWallH,
        tSec
      );

      for (const ti of [3, 4, 5, 6]) {
        drawWatchtower(wallScreenPts[ti].x, wallScreenPts[ti].y, sim.zoom, tSec, true);
      }

      // --- 6. COZY INDOOR EMBERS, CLICK RIPPLE, PARTICLES, GLYPHS & DAMAGE ---
      for (const em of sim.indoorEmbers) {
        const ep = toScreen(
          em.vx + Math.sin(tSec * em.speed + em.phase) * 0.015,
          em.vy - ((tSec * 0.018 * em.speed + em.phase) % 0.07)
        );
        if (!isPointInPolygon(em.vx, em.vy, CITADEL_WALL_POLY)) continue;
        const alpha = 0.3 + 0.45 * Math.abs(Math.sin(tSec * 1.8 + em.phase));
        ctx.fillStyle = em.warm
          ? `rgba(253, 224, 71, ${alpha})`
          : `rgba(103, 232, 249, ${alpha})`;
        ctx.beginPath();
        ctx.arc(ep.x, ep.y, em.size, 0, Math.PI * 2);
        ctx.fill();
      }

      if (sim.clickRipple) {
        sim.clickRipple.life -= dt;
        if (sim.clickRipple.life <= 0) {
          sim.clickRipple = null;
        } else {
          const rp = toScreen(sim.clickRipple.vx, sim.clickRipple.vy);
          const p = 1 - sim.clickRipple.life / 0.7;
          ctx.save();
          ctx.strokeStyle = `rgba(253, 224, 71, ${1 - p})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, (8 + p * 20) * sim.zoom, (4 + p * 11) * sim.zoom, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      for (let i = sim.bursts.length - 1; i >= 0; i--) {
        const b = sim.bursts[i];
        b.life -= dt;
        if (b.life <= 0) {
          sim.bursts.splice(i, 1);
          continue;
        }
        const bp = toScreen(b.vx, b.vy);
        const prog = 1 - b.life / b.maxLife;
        ctx.save();
        ctx.fillStyle = b.color;
        ctx.globalAlpha = Math.max(0, b.life / b.maxLife);
        ctx.beginPath();
        ctx.arc(bp.x, bp.y - prog * b.riseSpeed * sim.zoom, b.size * sim.zoom, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      for (let i = sim.floatingGlyphs.length - 1; i >= 0; i--) {
        const fg = sim.floatingGlyphs[i];
        fg.life -= dt;
        if (fg.life <= 0) {
          sim.floatingGlyphs.splice(i, 1);
          continue;
        }
        const gp = toScreen(fg.vx, fg.vy);
        const prog = 1 - fg.life / fg.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (fg.life / fg.maxLife) * 1.4);
        ctx.font = `bold ${Math.round(14 * sim.zoom)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillStyle = fg.color;
        ctx.fillText(fg.glyph, gp.x, gp.y - prog * 38 * sim.zoom);
        ctx.restore();
      }

      for (let i = sim.floatingDmgs.length - 1; i >= 0; i--) {
        const fd = sim.floatingDmgs[i];
        fd.life -= dt;
        if (fd.life <= 0) {
          sim.floatingDmgs.splice(i, 1);
          continue;
        }
        const fp = toScreen(fd.vx, fd.vy);
        const prog = 1 - fd.life / fd.maxLife;
        ctx.save();
        ctx.globalAlpha = Math.min(1, (fd.life / fd.maxLife) * 1.4);
        ctx.font = fd.crit
          ? `900 ${Math.round(16 * sim.zoom)}px Inter, sans-serif`
          : `800 ${Math.round(13 * sim.zoom)}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 3;
        ctx.strokeStyle = 'rgba(0, 0, 0, 0.88)';
        const drawY = fp.y - prog * 36 * sim.zoom;
        ctx.strokeText(fd.text, fp.x, drawY);
        ctx.fillStyle = fd.crit ? '#fde047' : '#67e8f9';
        ctx.fillText(fd.text, fp.x, drawY);
        ctx.restore();
      }

      // Floating contextual interaction badge above Hero Kael
      if (nextNearLabel) {
        const kPos = toScreen(sim.px, sim.py);
        ctx.save();
        ctx.font = 'bold 11px Inter, sans-serif';
        ctx.textAlign = 'center';
        const pw = ctx.measureText(nextNearLabel).width + 16;
        const pyPrompt = kPos.y - 44 * sim.zoom;
        ctx.fillStyle = 'rgba(10, 8, 22, 0.92)';
        ctx.strokeStyle =
          nextNear.kind === 'dummy'
            ? '#fb7185'
            : nextNear.kind === 'wellspring'
            ? '#22d3ee'
            : nextNear.kind === 'hearth'
            ? '#fb923c'
            : nextNear.kind === 'library'
            ? '#e879f9'
            : '#fbbf24';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(kPos.x - pw / 2, pyPrompt - 18, pw, 20, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fefce8';
        ctx.fillText(nextNearLabel, kPos.x, pyPrompt - 4.5);
        ctx.restore();
      }

      // Wing Labels
      for (const wn of WING_NODES) {
        const rd = SANCTUARY_ROOMS.find((r) => r.id === wn.id)!;
        const lv = rooms[wn.id] ?? 0;
        const unlocked = lv > 0;
        const wp = toScreen(wn.vx, wn.vy);
        const rName = pickLoc(rd.nameUz, rd.nameEn, rd.nameRu, rd.nameTr);
        const tag = unlocked ? `${rName} (Lv ${lv})` : `${rName} · ${getRoomUpgradeCost(rd, 0)}◆`;
        ctx.save();
        ctx.font = 'bold 10.5px Inter, sans-serif';
        ctx.textAlign = 'center';
        const tw = ctx.measureText(tag).width + 14;
        const labelY = wp.y + wn.ry * syScale * 0.56;
        ctx.fillStyle = selWing === wn.id && !selColId ? 'rgba(8, 51, 68, 0.92)' : 'rgba(6, 7, 18, 0.82)';
        ctx.strokeStyle =
          selWing === wn.id && !selColId
            ? '#67e8f9'
            : unlocked
            ? `${rd.accentColor}88`
            : 'rgba(100,116,139,0.4)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(wp.x - tw / 2, labelY, tw, 18, 5);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = unlocked ? '#f8fafc' : '#94a3b8';
        ctx.fillText(tag, wp.x, labelY + 12.5);
        ctx.restore();
      }

      const gateS = toScreen(SOUTHERN_GATE_POS.vx, SOUTHERN_GATE_POS.vy + 0.04);
      ctx.save();
      ctx.font = 'bold 10px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(253, 224, 71, 0.78)';
      ctx.fillText(
        pickLoc('QAL’A DARVOZASI', 'CITADEL GATE', 'ВРАТА ЦИТАДЕЛИ', 'KALE KAPISI'),
        gateS.x,
        gateS.y
      );
      ctx.restore();

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [pickLoc]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const sim = simRef.current;
    const sxScale = WORLD_SPAN_X * sim.zoom;
    const syScale = WORLD_SPAN_Y * sim.zoom;
    const vx = sim.camX + (clickX - rect.width * 0.5) / sxScale;
    const vy = sim.camY + (clickY - rect.height * 0.52) / syScale;

    // 1. Check click on any of the 9 Sword Collection Decorations
    for (const col of SWORD_COLLECTIONS_9) {
      if (Math.hypot((vx - col.vx) * 0.85, (vy - (col.vy - 0.02)) * 1.25) < 0.095) {
        walkToCollection(col.id);
        return;
      }
    }

    // 2. Interactive cozy stations (Crystal, Wellspring, Hearth, Library)
    if (Math.hypot(vx - TRAINING_CRYSTAL_POS.vx, vy - (TRAINING_CRYSTAL_POS.vy - 0.02)) < 0.09) {
      if (Math.hypot(sim.px - TRAINING_CRYSTAL_POS.vx, sim.py - TRAINING_CRYSTAL_POS.vy) < 0.24) {
        triggerSwordAttack(false);
      } else {
        sim.targetX = TRAINING_CRYSTAL_POS.vx - 0.08;
        sim.targetY = TRAINING_CRYSTAL_POS.vy + 0.02;
        sim.clickRipple = { vx: TRAINING_CRYSTAL_POS.vx, vy: TRAINING_CRYSTAL_POS.vy, life: 0.7 };
      }
      return;
    }

    if (Math.hypot(vx - WELLSPRING_POS.vx, vy - (WELLSPRING_POS.vy - 0.015)) < 0.09) {
      if (Math.hypot(sim.px - WELLSPRING_POS.vx, sim.py - WELLSPRING_POS.vy) < 0.22) {
        activateWellspring();
      } else {
        sim.targetX = WELLSPRING_POS.vx + 0.08;
        sim.targetY = WELLSPRING_POS.vy + 0.02;
        sim.clickRipple = { vx: WELLSPRING_POS.vx, vy: WELLSPRING_POS.vy, life: 0.7 };
      }
      return;
    }

    if (Math.hypot(vx - HEARTH_POS.vx, vy - (HEARTH_POS.vy - 0.02)) < 0.1) {
      if (Math.hypot(sim.px - HEARTH_POS.vx, sim.py - HEARTH_POS.vy) < 0.22) {
        activateHearth();
      } else {
        sim.targetX = HEARTH_POS.vx;
        sim.targetY = HEARTH_POS.vy + 0.1;
        sim.clickRipple = { vx: HEARTH_POS.vx, vy: HEARTH_POS.vy, life: 0.7 };
      }
      return;
    }

    if (Math.hypot(vx - LIBRARY_POS.vx, vy - (LIBRARY_POS.vy - 0.02)) < 0.1) {
      if (Math.hypot(sim.px - LIBRARY_POS.vx, sim.py - LIBRARY_POS.vy) < 0.22) {
        activateLibraryInsight();
      } else {
        sim.targetX = LIBRARY_POS.vx;
        sim.targetY = LIBRARY_POS.vy + 0.1;
        sim.clickRipple = { vx: LIBRARY_POS.vx, vy: LIBRARY_POS.vy, life: 0.7 };
      }
      return;
    }

    // 3. Click on any of the 6 Wing zones
    for (const wn of WING_NODES) {
      const dx = (vx - wn.vx) / (wn.rx * 0.9);
      const dy = (vy - wn.vy) / (wn.ry * 0.95);
      if (dx * dx + dy * dy <= 1) {
        walkToWing(wn.id);
        return;
      }
    }

    // 4. Free movement anywhere inside the Citadel Walls
    if (isPointInPolygon(vx, vy, WALK_BOUNDS_POLY)) {
      sim.targetX = vx;
      sim.targetY = vy;
      sim.clickRipple = { vx, vy, life: 0.65 };
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    setZoom((prev) => {
      const next = prev + (e.deltaY < 0 ? 0.1 : -0.1);
      return Number(Math.max(0.62, Math.min(1.85, next)).toFixed(2));
    });
  };

  const activeRoomDef = useMemo(
    () => SANCTUARY_ROOMS.find((r) => r.id === selectedWing) ?? SANCTUARY_ROOMS[0],
    [selectedWing]
  );
  const activeLv = effectiveRooms[activeRoomDef.id] ?? 0;
  const activeCost = getRoomUpgradeCost(activeRoomDef, activeLv);
  const activeIsMax = activeLv >= activeRoomDef.maxLevel;
  const canAffordRoom = isOwner || diamonds >= activeCost;

  const wingDecorations = useMemo(
    () => SANCTUARY_DECORATIONS.filter((d) => d.roomId === selectedWing),
    [selectedWing]
  );

  const activeCollectionBucket = useMemo(
    () => collectionBuckets.find((b) => b.col.id === selectedCollectionId) ?? null,
    [collectionBuckets, selectedCollectionId]
  );

  const filteredOwnedSwords = useMemo(() => {
    const q = swordSearch.trim().toLowerCase();
    return ownedSwords
      .map((id) => getSwordById(id))
      .filter((s): s is SwordDef => Boolean(s))
      .filter((s) => !q || s.name.toLowerCase().includes(q))
      .sort((a, b) => b.damageBonus - a.damageBonus);
  }, [ownedSwords, swordSearch]);

  const canUseDemonVitality = isOwner || currentRankId === 'demon' || currentRankId === 'owner';

  return (
    <div
      className="fixed inset-0 z-50 bg-[#010103] overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label={t.sanctuaryTitle}
    >
      <canvas
        ref={canvasRef}
        onClick={handleCanvasClick}
        onWheel={handleWheel}
        className="w-full h-full block cursor-pointer"
      />

      {/* Top Glass Header Strip */}
      <div className="pointer-events-none absolute top-3 inset-x-3 sm:inset-x-5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-2 rounded-xl border border-amber-400/35 bg-slate-950/85 backdrop-blur-md shadow-[0_8px_28px_rgba(0,0,0,0.65)]">
          <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-display text-sm sm:text-base font-extrabold tracking-wider uppercase text-white">
                {t.sanctuaryTitle}
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 border border-cyan-300/45 text-[10px] font-extrabold text-cyan-200 tabular-nums">
                LV {bonuses.totalRoomLevel}/30
              </span>
              {hudStats.blessingActive && (
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 border border-emerald-300/50 text-[10px] font-extrabold text-emerald-200">
                  AETHER BLESSING
                </span>
              )}
              {hudStats.warmthActive && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-300/55 text-[10px] font-extrabold text-amber-200">
                  HEARTH WARMTH
                </span>
              )}
              {hudStats.insightActive && (
                <span className="px-2 py-0.5 rounded bg-fuchsia-500/20 border border-fuchsia-300/55 text-[10px] font-extrabold text-fuchsia-200">
                  +30% CRIT INSIGHT
                </span>
              )}
            </div>
            <p className="text-[10px] text-slate-300 hidden md:block">
              {pickLoc(
                'WASD yuring · Shift uchish · J/K hujum · E stend/kamin/kutubxona/portal · 9 ta Qilich Kolleksiyasi',
                'WASD Move · Shift Dash · J/K Strike · E Interact (Library/Hearth/Portal) · 9 Sword Collections · Wheel Zoom',
                'WASD · Shift рывок · J/K удар · E (Библиотека/Очаг/Портал) · 9 Коллекций Мечей',
                'WASD · Shift Atıl · J/K Vur · E (Kütüphane/Şömine/Portal) · 9 Kılıç Koleksiyonu'
              )}
            </p>
          </div>
        </div>

        {/* Top-Right Stats, Zoom, Fullscreen, Panel & Exit */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 sm:gap-2">
          <div className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-xl border border-emerald-400/35 bg-slate-950/85 backdrop-blur-md text-[11px] font-bold tabular-nums">
            <span className="text-amber-300">+{bonuses.bonusDamagePct}% DMG</span>
            <span className="text-slate-600">·</span>
            <span className="text-purple-300">+{bonuses.bonusCritPct}% CRIT</span>
            <span className="text-slate-600">·</span>
            <span className="text-cyan-300">{bonuses.defensePct}% DEF</span>
            {(isOwner || demonVitalityUnlocked) && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-rose-300">+{bonuses.bonusHp} HP/MP</span>
              </>
            )}
          </div>

          <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-950/85 border border-cyan-400/40 backdrop-blur-md">
            <SpinningDiamondIcon size={15} />
            <span className="text-xs font-extrabold tabular-nums text-white">
              {isOwner ? '∞' : diamonds.toLocaleString()}
            </span>
          </div>

          <div className="hidden sm:inline-flex items-center rounded-xl border border-white/15 bg-slate-950/85 backdrop-blur-md overflow-hidden">
            <button
              type="button"
              onClick={() => setZoom((z) => Number(Math.max(0.62, z - 0.14).toFixed(2)))}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Zoom out"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="px-1.5 text-[10px] font-bold tabular-nums text-cyan-200">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={() => setZoom((z) => Number(Math.min(1.85, z + 0.14).toFixed(2)))}
              className="p-1.5 text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
              aria-label="Zoom in"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={toggleFullscreen}
            className="aaa-btn-forged p-2 rounded-xl border border-white/15 bg-slate-950/85 text-slate-200 hover:border-cyan-300 cursor-pointer"
            aria-label="Toggle Fullscreen"
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('ui');
              setPanelOpen((p) => !p);
            }}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-purple-400/50 bg-purple-950/75 text-xs font-bold text-purple-100 hover:border-purple-300 cursor-pointer"
          >
            {panelOpen ? <PanelRightClose className="w-3.5 h-3.5" /> : <PanelRightOpen className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">
              {pickLoc('Baza & 9 Kolleksiya', 'Manage & 9 Swords', '9 Коллекций', 'Yönet & 9 Koleksiyon')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('ui');
              onOpenAchievements();
            }}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400/50 bg-amber-950/75 text-xs font-bold text-amber-200 hover:border-amber-300 cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{t.achievementsLabel}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              audio.playSfx('uiClose');
              onClose();
            }}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-white/20 bg-slate-900/90 text-xs font-bold text-slate-100 hover:border-cyan-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
            <span>{t.close}</span>
          </button>
        </div>
      </div>

      {/* Scholar's Library Lore Toast Banner */}
      {loreNote && (
        <div className="pointer-events-none absolute top-18 inset-x-4 flex justify-center">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-fuchsia-400/60 bg-slate-950/92 backdrop-blur-md text-xs font-bold text-fuchsia-100 shadow-[0_8px_28px_rgba(192,132,252,0.35)]">
            <BookOpen className="w-4 h-4 text-fuchsia-300 shrink-0" />
            <span>{loreNote}</span>
          </div>
        </div>
      )}

      {/* Bottom-Left Compact Action Dock + Crystal Combat Stats */}
      <div className="pointer-events-none absolute left-3 sm:left-5 bottom-16 flex flex-col gap-2">
        {hudStats.totalHits > 0 && (
          <div className="pointer-events-auto rounded-xl border border-rose-400/45 bg-slate-950/88 backdrop-blur-md px-3 py-2 text-[11px] space-y-0.5 shadow-lg">
            <div className="flex items-center gap-1.5 font-extrabold text-amber-300 uppercase tracking-wider text-[10px]">
              <Swords className="w-3.5 h-3.5 text-rose-400" />
              <span>{pickLoc('Mashq Kristali', 'Training Crystal', 'Кристалл Тренировки', 'Eğitim Kristali')}</span>
            </div>
            <div className="flex items-center gap-3 text-slate-200 tabular-nums">
              <span>
                Combo: <strong className="text-cyan-300">{hudStats.combo}x</strong>
              </span>
              <span>
                Peak: <strong className="text-amber-300">{hudStats.peakHit.toLocaleString()}</strong>
              </span>
            </div>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => triggerSwordAttack(false)}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-rose-400/60 bg-rose-950/85 hover:bg-rose-900/85 text-[11px] font-extrabold text-rose-100 cursor-pointer shadow-lg"
          >
            <Swords className="w-3.5 h-3.5 text-rose-300" />
            <span>{pickLoc('Urish (J)', 'Strike (J)', 'Удар (J)', 'Vur (J)')}</span>
          </button>
          <button
            type="button"
            onClick={triggerAstralDash}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-cyan-400/60 bg-cyan-950/85 hover:bg-cyan-900/85 text-[11px] font-extrabold text-cyan-100 cursor-pointer shadow-lg"
          >
            <Wind className="w-3.5 h-3.5 text-cyan-300" />
            <span>{pickLoc('Uchish (Shift)', 'Dash (Shift)', 'Рывок (Shift)', 'Atıl (Shift)')}</span>
          </button>
          <button
            type="button"
            onClick={triggerInteract}
            className="aaa-btn-forged inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-amber-400/60 bg-amber-950/85 hover:bg-amber-900/85 text-[11px] font-extrabold text-amber-100 cursor-pointer shadow-lg"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>{pickLoc('Ochish (E)', 'Interact (E)', 'Открыть (E)', 'Aç (E)')}</span>
          </button>
        </div>
      </div>

      {/* Bottom Quick-Jump Wing Bar */}
      <div className="pointer-events-none absolute bottom-3 inset-x-3 flex justify-center">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-2xl border border-white/15 bg-slate-950/88 backdrop-blur-md max-w-full">
          {SANCTUARY_ROOMS.map((room) => {
            const lv = effectiveRooms[room.id] ?? 0;
            const active = selectedWing === room.id && !selectedCollectionId && panelOpen;
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => walkToWing(room.id)}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'border-cyan-300 bg-cyan-500/25 text-white shadow-[0_0_12px_rgba(34,211,238,0.3)]'
                    : lv > 0
                    ? 'border-white/15 bg-slate-900/80 text-slate-200 hover:border-cyan-400/50'
                    : 'border-white/8 bg-slate-950/80 text-slate-400 hover:border-white/25'
                }`}
              >
                {lv === 0 && <Lock className="w-3 h-3 text-slate-500" />}
                <span>{pickLoc(room.nameUz, room.nameEn, room.nameRu, room.nameTr)}</span>
                <span className="text-[10px] opacity-80 tabular-nums">
                  {lv > 0 ? `Lv${lv}` : `${getRoomUpgradeCost(room, 0)}◆`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Collapsible Side Drawer (All 9 Sword Collections + Wing Upgrade + Demon Vitality + Trophies + Ornaments) */}
      {panelOpen && (
        <div className="absolute right-3 sm:right-5 top-16 bottom-16 w-[calc(100vw-1.5rem)] sm:w-[375px] max-w-[400px] rounded-2xl border border-amber-400/35 bg-slate-950/92 backdrop-blur-xl shadow-[0_24px_60px_rgba(0,0,0,0.9)] p-4 flex flex-col gap-3.5 overflow-y-auto aether-scroll animate-modal-reveal">
          {/* Top 9 Sword Collections 3x3 Switcher Grid */}
          <div className="space-y-1.5 border-b border-white/10 pb-3">
            <div className="flex items-center justify-between text-[10px] font-extrabold uppercase tracking-wider text-amber-300">
              <span>{pickLoc('9 Ta Qilich Kolleksiyasi', '9 Sword Collections', '9 Коллекций Мечей', '9 Kılıç Koleksiyonu')}</span>
              {selectedCollectionId && (
                <button
                  type="button"
                  onClick={() => setSelectedCollectionId(null)}
                  className="text-cyan-300 hover:underline cursor-pointer"
                >
                  {pickLoc('Xonaga qaytish', 'Back to Wing', 'К крылу', 'Odaya Dön')}
                </button>
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {collectionBuckets.map(({ col, allSwords, unlockedSwords }) => {
                const isSel = selectedCollectionId === col.id;
                return (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => walkToCollection(col.id)}
                    className={`px-1.5 py-1.5 rounded-lg border text-center cursor-pointer transition-all ${
                      isSel
                        ? 'bg-slate-800 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.3)]'
                        : 'bg-slate-900/80 border-white/10 hover:border-white/30'
                    }`}
                  >
                    <div className="text-[10px] font-extrabold truncate" style={{ color: col.primaryColor }}>
                      {col.roman} · {RARITY_META[col.rarities[0]].label}
                    </div>
                    <div className="text-[9.5px] text-slate-300 tabular-nums">
                      {unlockedSwords.length}/{allSwords.length}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {activeCollectionBucket ? (
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className="text-[10px] font-extrabold uppercase tracking-widest"
                    style={{ color: activeCollectionBucket.col.primaryColor }}
                  >
                    COLLECTION {activeCollectionBucket.col.roman} ·{' '}
                    {activeCollectionBucket.unlockedSwords.length}/{activeCollectionBucket.allSwords.length}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-white">
                    {pickLoc(
                      activeCollectionBucket.col.nameUz,
                      activeCollectionBucket.col.nameEn,
                      activeCollectionBucket.col.nameRu,
                      activeCollectionBucket.col.nameTr
                    )}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                {activeCollectionBucket.allSwords.map((sw) => {
                  const unlocked = isOwner || ownedSwords.includes(sw.id);
                  const eq = sw.id === equippedSwordId;
                  return (
                    <button
                      key={sw.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        if (unlocked) {
                          audio.playSfx('swordEquip');
                          onEquipSword(sw.id);
                        }
                      }}
                      className={`p-2.5 rounded-xl border flex flex-col items-center gap-1.5 text-center transition-all ${
                        eq
                          ? 'border-amber-300 bg-amber-500/20 cursor-pointer'
                          : unlocked
                          ? 'border-white/15 bg-slate-900/85 hover:border-cyan-300/70 cursor-pointer'
                          : 'border-white/6 bg-slate-950/65 opacity-45 cursor-not-allowed'
                      }`}
                    >
                      <SwordArt sword={sw} size={34} animate={eq} />
                      <div className="w-full min-w-0">
                        <div
                          className="text-[11px] font-bold truncate"
                          style={{ color: unlocked ? RARITY_META[sw.rarity].color : '#94a3b8' }}
                        >
                          {sw.name}
                        </div>
                        <div className="text-[9.5px] text-slate-400">
                          {eq ? t.equippedLabel : unlocked ? `+${sw.damageBonus} DMG` : t.locked}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                <div>
                  <span
                    className="text-[10px] font-extrabold uppercase tracking-widest"
                    style={{ color: activeRoomDef.accentColor }}
                  >
                    {activeLv > 0 ? `LEVEL ${activeLv}/${activeRoomDef.maxLevel}` : t.locked}
                  </span>
                  <h3 className="font-display text-base font-extrabold text-white">
                    {pickLoc(
                      activeRoomDef.nameUz,
                      activeRoomDef.nameEn,
                      activeRoomDef.nameRu,
                      activeRoomDef.nameTr
                    )}
                  </h3>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                    {pickLoc(
                      activeRoomDef.descUz,
                      activeRoomDef.descEn,
                      activeRoomDef.descRu,
                      activeRoomDef.descTr
                    )}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="p-1.5 rounded-lg bg-slate-900 border border-white/10 text-slate-300 hover:text-white cursor-pointer"
                  aria-label={t.close}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 space-y-2">
                <div className="text-[11px] font-bold" style={{ color: activeRoomDef.accentColor }}>
                  {pickLoc(
                    activeRoomDef.bonusLabelUz,
                    activeRoomDef.bonusLabelEn,
                    activeRoomDef.bonusLabelRu,
                    activeRoomDef.bonusLabelTr
                  )}
                </div>
                <button
                  type="button"
                  disabled={activeIsMax || !canAffordRoom}
                  onClick={() => {
                    onUpgradeRoom(activeRoomDef.id);
                    const node = getWingNode(activeRoomDef.id);
                    spawnRoomBurst(node.vx, node.vy, activeRoomDef.accentColor);
                  }}
                  className={`aaa-btn-forged w-full py-2.5 px-3 rounded-xl border text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed ${
                    activeIsMax
                      ? 'border-emerald-400/50 bg-emerald-950/50 text-emerald-200'
                      : canAffordRoom
                      ? 'border-cyan-300/80 bg-gradient-to-r from-cyan-600/85 to-indigo-600/85 text-white hover:brightness-110'
                      : 'border-white/10 bg-slate-950/80 text-slate-500 opacity-75'
                  }`}
                >
                  {activeIsMax ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>{t.maxLevelLabel}</span>
                    </>
                  ) : (
                    <>
                      <ArrowUpCircle className="w-4 h-4" />
                      <span>{activeLv === 0 ? t.buildRoomBtn : t.upgradeRoomBtn}</span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-cyan-200">
                        <SpinningDiamondIcon size={13} />
                        {activeCost.toLocaleString()}
                      </span>
                    </>
                  )}
                </button>
              </div>

              {selectedWing === 'abyss_altar' && (
                <div className="rounded-xl border border-rose-500/55 bg-gradient-to-br from-rose-950/75 via-[#1c0714]/90 to-slate-950/90 p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-rose-300">
                      <Heart className="w-3.5 h-3.5 text-rose-400" />
                      {pickLoc(
                        'Demon Ruhi: +100 HP & MP',
                        'Demon Vitality: +100 HP & MP',
                        'Сила Демона: +100 HP и MP',
                        'Demon Gücü: +100 HP & MP'
                      )}
                    </span>
                    <Flame className="w-4 h-4 text-rose-400" />
                  </div>
                  <p className="text-[11px] text-rose-100/85 leading-relaxed">
                    {pickLoc(
                      'O‘yinda joningiz va manangizni normal (100) dan oshirish faqat Demon rankida ochiladi: 2,000 olmos evaziga +100 HP va +100 MP oling!',
                      'Increasing Max HP and Max MP above 100 is exclusive to Demon Rank: pay 2,000 diamonds to permanently gain +100 HP & +100 MP!',
                      'Повысить HP и MP выше 100 могут только игроки ранга Demon за 2 000 алмазов (+100 HP и +100 MP)!',
                      'HP ve MP’yi 100’ün üzerine çıkarmak yalnızca Demon rütbesine özeldir: 2.000 elmasla kalıcı +100 HP & MP!'
                    )}
                  </p>

                  {isOwner || demonVitalityUnlocked ? (
                    <div className="w-full py-2 rounded-lg border border-emerald-400/55 bg-emerald-950/55 text-emerald-200 text-xs font-extrabold inline-flex items-center justify-center gap-1.5">
                      <Check className="w-4 h-4" />
                      <span>
                        {pickLoc(
                          'Faollashtirilgan (200 HP / 200 MP)',
                          'Awakened (+100 HP / +100 MP)',
                          'Активировано (200 HP / 200 MP)',
                          'Etkinleştirildi (+100 HP / MP)'
                        )}
                      </span>
                    </div>
                  ) : !canUseDemonVitality ? (
                    <div className="w-full py-2 px-3 rounded-lg border border-rose-500/35 bg-black/50 text-rose-300 text-[11px] font-bold inline-flex items-center justify-center gap-1.5">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        {pickLoc(
                          'Avval Demon Rankiga chiqing',
                          'Requires Demon Rank',
                          'Требуется ранг Demon',
                          'Demon Rütbesi Gerekli'
                        )}
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={diamonds < DEMON_VITALITY_COST}
                      onClick={() => {
                        onUnlockDemonVitality();
                        spawnRoomBurst(
                          getWingNode('abyss_altar').vx,
                          getWingNode('abyss_altar').vy,
                          '#f43f5e'
                        );
                      }}
                      className="aaa-btn-forged w-full py-2.5 rounded-xl border border-rose-400/80 bg-gradient-to-r from-rose-600/85 to-purple-700/85 hover:brightness-110 disabled:opacity-50 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-4 h-4" />
                      <span>
                        {pickLoc(
                          '2,000 ◆ bilan +100 HP/MP Olish',
                          'Awaken +100 HP & MP',
                          'Пробудить +100 HP/MP',
                          '+100 HP & MP Aç'
                        )}
                      </span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-amber-200">
                        <SpinningDiamondIcon size={12} />
                        {DEMON_VITALITY_COST.toLocaleString()}
                      </span>
                    </button>
                  )}
                </div>
              )}

              {selectedWing === 'armory' && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-cyan-300 inline-flex items-center gap-1.5">
                      <Sword className="w-3.5 h-3.5" />
                      {t.swordsDisplayTitle} ({ownedSwords.length}/{SWORDS.length})
                    </span>
                  </div>
                  <input
                    type="text"
                    value={swordSearch}
                    onChange={(e) => setSwordSearch(e.target.value)}
                    placeholder={t.searchPlayerPlaceholder.replace('...', '')}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                  <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto aether-scroll pr-1">
                    {filteredOwnedSwords.slice(0, 36).map((sw) => {
                      const eq = sw.id === equippedSwordId;
                      return (
                        <button
                          key={sw.id}
                          type="button"
                          onClick={() => onEquipSword(sw.id)}
                          className={`p-2 rounded-xl border flex flex-col items-center gap-1 text-center cursor-pointer transition-all ${
                            eq
                              ? 'border-amber-300 bg-amber-500/20'
                              : 'border-white/10 bg-slate-900/80 hover:border-cyan-300/60'
                          }`}
                        >
                          <SwordArt sword={sw} size={30} animate={eq} />
                          <span
                            className="text-[10px] font-bold truncate max-w-full"
                            style={{ color: RARITY_META[sw.rarity].color }}
                          >
                            {sw.name}
                          </span>
                        </button>
                      );
                    })}
                    {filteredOwnedSwords.length === 0 && (
                      <p className="col-span-3 text-xs text-slate-400 py-3 text-center">
                        {t.noSwordsYet}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {selectedWing === 'trophy_vault' && (
                <div className="space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5" />
                    {t.trophiesLabel} ({isOwner ? BOSS_TROPHIES.length : defeatedBosses.length}/
                    {BOSS_TROPHIES.length})
                  </div>
                  <div className="space-y-1.5 max-h-60 overflow-y-auto aether-scroll pr-1">
                    {BOSS_TROPHIES.map((trp) => {
                      const unlocked = isOwner || defeatedBosses.includes(trp.bossKind);
                      return (
                        <div
                          key={trp.bossKind}
                          className={`px-2.5 py-2 rounded-lg border flex items-center justify-between gap-2 ${
                            unlocked
                              ? 'border-amber-400/40 bg-slate-900/90'
                              : 'border-white/8 bg-slate-950/60 opacity-55'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white truncate">{trp.name}</div>
                            <div
                              className="text-[10px]"
                              style={{ color: unlocked ? trp.accentColor : '#64748b' }}
                            >
                              {trp.realmLabel}
                            </div>
                          </div>
                          {unlocked ? (
                            <Crown className="w-4 h-4 shrink-0" style={{ color: trp.accentColor }} />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {wingDecorations.length > 0 && (
                <div className="space-y-2 border-t border-white/10 pt-3">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-purple-300 inline-flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.sanctuaryTabDecorations}
                  </div>
                  <div className="space-y-2">
                    {wingDecorations.map((dec) => {
                      const owned = isOwner || sanctuaryDecorations.includes(dec.id);
                      const lockedByAch = Boolean(dec.achievementRequired) && !owned;
                      const canBuy = isOwner || diamonds >= dec.cost;
                      return (
                        <div
                          key={dec.id}
                          className="rounded-xl border border-white/12 bg-slate-900/75 p-2.5 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-white">
                              {pickLoc(dec.nameUz, dec.nameEn, dec.nameRu, dec.nameTr)}
                            </span>
                            <span
                              className="text-[10px] font-extrabold tabular-nums"
                              style={{ color: dec.rarityColor }}
                            >
                              +{dec.prestigeScore} pts
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300 leading-snug">
                            {pickLoc(dec.descUz, dec.descEn, dec.descRu, dec.descTr)}
                          </p>
                          {owned ? (
                            <div className="text-[11px] font-bold text-emerald-300 inline-flex items-center gap-1">
                              <Check className="w-3.5 h-3.5" /> {t.decorationPlacedLabel}
                            </div>
                          ) : lockedByAch ? (
                            <button
                              type="button"
                              onClick={onOpenAchievements}
                              className="w-full py-1.5 rounded-lg border border-red-400/50 bg-red-950/40 text-red-200 text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Lock className="w-3 h-3" /> {t.unlockViaImpossibleAch}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => {
                                onBuyDecoration(dec.id);
                                const node = getWingNode(selectedWing);
                                spawnRoomBurst(node.vx, node.vy, dec.rarityColor);
                              }}
                              className="aaa-btn-forged w-full py-1.5 rounded-lg border border-amber-300/60 bg-amber-500/20 hover:bg-amber-500/30 disabled:opacity-50 text-amber-100 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                            >
                              <SpinningDiamondIcon size={12} />
                              <span className="tabular-nums">{dec.cost.toLocaleString()}</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
};
