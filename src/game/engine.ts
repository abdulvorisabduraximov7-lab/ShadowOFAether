import { audio } from './audio';
import { renderBoss25D, renderBoss25DAfterimage } from './bosses25d';
import { render3DDiamond } from './diamond3d';
import { renderEnemy25D, renderEnemy25DAfterimage } from './enemies25d';
import {
  renderBossOverlayHD,
  renderCombatBeamsHD,
  renderEnemyOverlayHD,
  type CombatBeam,
} from './entityOverlays';
import {
  renderHero25DAfterimage,
  renderHeroKael25DBody,
  renderHeroKael25DFrontGauntlet,
} from './hero25d';
import { LEVELS } from './levels';
import { getArenaWorldById, type ArenaWorldDef } from './arenaWorlds';
import type { ArenaDuelRace, ArenaFighterState, ArenaHitRecord } from '../firebase';
import {
  render3DBreakableCrystal,
  render3DCrystalParticle,
  render3DFacetedProjectile,
  render3DFlameCore,
  render3DSpikePyramid,
  render3DWaystoneCrystal,
} from './objects3d';
import {
  renderSwordInWorldHD,
  renderSwordProjectileHD,
  renderSwordSwingTrailHD,
} from './swordCanvas';
import {
  getComboFinisherSpec,
  getSwordChoreography,
  type ComboFinisherSpec,
  type SwordChoreographyProfile,
  type SwordFinisherPose,
} from './swordChoreography';
import { prewarmLevelSprites25D } from './spriteExtrude25d';
import {
  computeRacePassiveProfile,
  getRaceDef,
  type PlayerRaceId,
  type RaceSkillKey,
  type RaceStatBonuses,
} from './races';
import type { SanctuaryBonuses } from './sanctuary';
import { getSwordById, isStrongestDemonSword, type SwordDef } from './swords';
import {
  renderArenaHazard25D,
  renderBossWave25D,
  renderMagicFx25D,
  renderShieldPulseRings25D,
} from './vfx25d';
import {
  clearParticlePoolRecycle,
  expandChromaticPalette,
  renderNiagaraParticles25D,
  spawnNiagaraBurst,
  updateNiagaraParticles,
  type VfxEmitterUserParams,
} from './vfxPipeline';
import {
  renderBoxExtrusion25D,
  renderCollectible25D,
  renderGroundShadow25D,
  renderHero25DBackPass,
  renderHero25DFrontRim,
  renderShieldDome25D,
  renderTileDepth25D,
} from './world3d';
import { renderWorldBackground25D } from './worldBg25d';
import {
  renderAnimatedPlatformShaders,
  renderWorldPostShader,
  renderWorldSkyShader,
} from './worldShaders';
import {
  HERO_FRAME_COUNTS,
  THEME_PALETTES,
  getHeroSprite,
  type HeroAnimState,
} from './sprites';
import {
  JOLT_PENETRATION_SLOP,
  JoltAABoxTree,
  JoltLinearCurve,
  JoltStrandChain,
  buildGridBoxes,
  obbOverlapsAABB,
  sharedHeroPoseBlender,
  sweptBoxOverlapsAABB,
  type JoltOBB2D,
} from './joltPhysics';
import type {
  ArenaHazard,
  ArenaWorldTheme,
  Boss,
  BossKind,
  BreakableBlock,
  Collectible,
  DialogueLine,
  Enemy,
  EnemyKind,
  FloatingBadgeKind,
  FloatingText,
  GameState,
  HudSnapshot,
  LevelConfig,
  MagicFxInstance,
  MovingPlatform,
  Particle,
  Player,
  Portal,
  Projectile,
  SpellId,
  WorldInteractable,
} from './types';

export const WORLD_W = 480;
export const WORLD_H = 270;
export const HD_SCALE = 2;
export const NATIVE_W = WORLD_W * HD_SCALE; // 960
export const NATIVE_H = WORLD_H * HD_SCALE; // 540
export const TILE = 16;

const GRAVITY = 960;
const MAX_FALL = 420;
const MOVE_ACCEL = 1400;
const MOVE_DECEL = 1650;
const MAX_RUN_SPEED = 152;
const JUMP_VEL = -332;
const DOUBLE_JUMP_VEL = -305;
const WALL_SLIDE_SPEED = 52;
const WALL_JUMP_VX = 175;
const WALL_JUMP_VY = -318;
const DASH_SPEED = 335;
const DASH_DURATION = 0.15;
const DASH_COOLDOWN = 0.42;

interface ScarfNode {
  x: number;
  y: number;
}

interface AmbientMote {
  x: number;
  y: number;
  speedX: number;
  speedY: number;
  size: number;
  phase: number;
}

export class ShadowOfAetherEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (hud: HudSnapshot) => void;

  private rafId = 0;
  private lastTime = 0;
  private frameAccumulator = 0;
  private hudSyncTimer = 0;

  private gameState: GameState = 'TITLE_MENU';
  private levelIndex = 0;
  private level!: LevelConfig;
  private grid: string[][] = [];
  private mapW = 0;
  private mapH = 0;

  private player!: Player;
  private scarfNodes: ScarfNode[] = [];
  private scarfSim: JoltStrandChain | null = null;
  private worldBVH = new JoltAABoxTree();
  private squashRecoveryCurve = new JoltLinearCurve([
    { x: 0, y: 0 },
    { x: 0.45, y: 0.62 },
    { x: 0.8, y: 0.91 },
    { x: 1, y: 1 },
  ]);
  private squashX = 1;
  private squashY = 1;
  private wasOnGround = false;

  private enemies: Enemy[] = [];
  private boss: Boss | null = null;
  private pendingTrueBoss: LevelConfig['boss'] | null = null;
  private arenaHazards: ArenaHazard[] = [];
  private projectiles: Projectile[] = [];
  private movingPlatforms: MovingPlatform[] = [];
  private breakables: Map<string, BreakableBlock> = new Map();
  private collectibles: Collectible[] = [];
  private interactables: WorldInteractable[] = [];
  private checkpoints: Array<{ tx: number; ty: number; activated: boolean }> = [];
  private portal!: Portal;
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private magicFx: MagicFxInstance[] = [];
  private combatBeams: CombatBeam[] = [];
  private ambientMotes: AmbientMote[] = [];

  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private burstRing: { x: number; y: number; radius: number; alpha: number } | null = null;

  private score = 0;
  private shardsCollected = 0;
  private totalShardsInLevel = 0;
  private relicsFound = new Set<number>();
  private levelsCleared = new Set<number>();
  private unlockedSpells = new Set<SpellId>(['astral_cleave', 'sword_wave', 'void_cataclysm']);
  private deaths = 0;
  private elapsedSeconds = 0;

  private activeDialogue: DialogueLine[] = [];
  private dialogueIndex = 0;
  private cutsceneKind: 'intro' | 'outro' = 'intro';
  private bannerText: string | null = null;
  private bannerTimer = 0;

  private keys = new Set<string>();
  private virtualKeys = new Set<string>();
  private gamepadKeys = new Set<string>();
  private prevGamepadPause = false;
  private prevGamepadAdvance = false;
  private prevJumpDown = false;
  private jumpQueued = false;
  private attackBufferTimer = 0;
  private dashBufferTimer = 0;
  private oneWayDropTimer = 0;
  private prevHDown = false;
  private prevGDown = false;
  private prevKDown = false;
  private prevShiftDown = false;
  private finisherToggle = false;
  private footstepTimer = 0;
  private camKickX = 0;
  private camKickY = 0;
  private prevShadowStepActive = false;
  private nextEntityId = 1;
  private worldTime = 0;
  private hitstopTimer = 0;
  private combatStreak = 0;
  private combatStreakTimer = 0;
  private comboBest = 0;
  private nextFinisherStreak = 10;
  private activeFinisherPose: SwordFinisherPose = 'ascend_slam';
  private parryFlashTimer = 0;
  private airPlungeActive = false;

  private menuTargetMouseX = 0;
  private menuTargetMouseY = 0;
  private menuMouseX = 0;
  private menuMouseY = 0;
  private menuFocusIndex = 0;

  private equippedSwordId = '';
  private diamondsInLevel = 0;
  private diamondsDroppedInLevel = 0;
  private secretBonusAwarded = false;
  private enemyDotTimer = 0;
  private demonSfxCooldown = 0;
  private onDiamondCollectedCallback?: (amount: number) => void;
  private onSecretWorldClearedCallback?: (bonus: number) => void;
  private onHellPortalEnteredCallback?: () => void;
  private onEnemySlainCallback?: (kind: EnemyKind) => void;
  private onBossDefeatedCallback?: (kind: BossKind) => void;
  private isOwnerMode = false;
  private phase2Unlocked = false;
  private phase2Eligible = false;
  private menuPhase: 1 | 2 = 1;
  private selectedRace: PlayerRaceId | null = null;
  private prevQDown = false;
  private prevFDown = false;
  private prevEDown = false;
  private prevRDown = false;
  private racePassiveRegenAccum = 0;
  private raceDomainTickTimer = 0;
  private angelsGraceRayTimer = 0;
  private sanctuaryBonuses: SanctuaryBonuses = {
    bonusHp: 0,
    bonusMp: 0,
    bonusDamageFlat: 2,
    bonusDamagePct: 4,
    bonusCritPct: 0.5,
    defensePct: 4,
    totalRoomLevel: 1,
    equippedArmorId: 'aether_cloak',
    hpRegenPerSec: 0.1,
    mpRegenPerSec: 0.55,
    dashCooldownMult: 0.98,
    bossDamagePct: 0,
    lifeOnKill: 0,
    diamondBonusChancePct: 0,
    activeBlessings: [],
  };
  private staticTileChunks: HTMLCanvasElement[] = [];
  private readonly staticChunkLogicalW = 512;
  private staticSpecialTiles: Array<{ tx: number; ty: number; ch: string }> = [];

  // 1v1 PvP Online Arena Mode state
  private arenaMode = false;
  private arenaMeta: {
    duelId: string;
    arenaDef: ArenaWorldDef;
    localRole: 'challenger' | 'opponent';
    localUid: string;
    localNickname: string;
    localRankId: string;
    localSwordId: string;
    rivalUid: string;
    rivalNickname: string;
    rivalRace: PlayerRaceId | null;
    rivalRankId: string;
    rivalSwordId: string;
    challengerStakeSwordId: string;
    opponentStakeSwordId: string;
  } | null = null;
  private arenaRival:
    | (ArenaFighterState & {
        animTime: number;
        burnTimer: number;
        burnDps: number;
        slowTimer: number;
        voidMarkedTimer: number;
        slashAnimTimer: number;
        afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; tint: string }>;
      })
    | null = null;
  private arenaRivalTarget: { x: number; y: number; vx: number; vy: number } | null = null;
  private arenaStartedAtMs = 0;
  private arenaFallbackElapsed = 0;
  private arenaEnded = false;
  private arenaSuddenDeath = false;
  private arenaRivalHurtCooldown = 0;
  private arenaSyncTimer = 0;
  private arenaBurnTickTimer = 0;
  private arenaSeq = 1;
  private arenaHitSeq = 1;
  private onArenaStatePublishCallback?: (
    duelId: string,
    isChallenger: boolean,
    state: ArenaFighterState
  ) => void;
  private onArenaHitEmitCallback?: (
    duelId: string,
    hit: {
      damage: number;
      knockbackX: number;
      knockbackY: number;
      fxKind: string;
      burn: boolean;
      slow: boolean;
      seq: number;
    }
  ) => void;
  private onArenaMatchEndCallback?: (result: {
    duelId: string;
    winnerUid: string;
    loserUid: string;
    endReason: 'ko' | 'timeout' | 'forfeit';
    challengerState: ArenaFighterState;
    opponentState: ArenaFighterState;
  }) => void;

  constructor(canvas: HTMLCanvasElement, onHudUpdate: (hud: HudSnapshot) => void) {
    this.canvas = canvas;
    const context =
      canvas.getContext('2d', { alpha: false, desynchronized: true }) ??
      canvas.getContext('2d');
    if (!context) throw new Error('Canvas 2D context unavailable');
    this.ctx = context;
    this.ctx.imageSmoothingEnabled = true;
    this.ctx.imageSmoothingQuality = 'medium';
    this.onHudUpdate = onHudUpdate;

    this.initAmbientMotes();
    this.loadLevel(0, false);
    this.bindInput();
    audio.playMusic('title');
    this.emitHud();
  }

  private initAmbientMotes(): void {
    this.ambientMotes = [];
    for (let i = 0; i < 36; i++) {
      this.ambientMotes.push({
        x: Math.random() * WORLD_W,
        y: Math.random() * WORLD_H,
        speedX: -6 - Math.random() * 10,
        speedY: -3 + Math.random() * 6,
        size: Math.random() < 0.3 ? 2 : 1.5,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  public startLoop(): void {
    const FIXED_DT = 1 / 60;
    this.lastTime = performance.now();
    this.frameAccumulator = 0;
    const tick = (now: number) => {
      let rawDt = Math.max(0, Math.min((now - this.lastTime) / 1000, 0.08));
      this.lastTime = now;
      // Snap slight 60Hz/120Hz rAF cadence jitter so physics ticks lock smoothly without 0/2 beat stutter
      if (Math.abs(rawDt - FIXED_DT) < 0.0018) {
        rawDt = FIXED_DT;
      } else if (Math.abs(rawDt - FIXED_DT * 0.5) < 0.0011) {
        rawDt = FIXED_DT * 0.5;
      }
      this.frameAccumulator += rawDt;
      let steps = 0;
      while (this.frameAccumulator >= FIXED_DT && steps < 4) {
        this.update(FIXED_DT);
        this.frameAccumulator -= FIXED_DT;
        steps++;
      }
      if (steps >= 4 && this.frameAccumulator > FIXED_DT) {
        this.frameAccumulator = 0;
      }
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    cancelAnimationFrame(this.rafId);
    this.unbindInput();
    clearParticlePoolRecycle(this.particles);
    audio.stopMusic();
  }

  // -------------------------------------------------------------------------
  // Public UI Actions
  // -------------------------------------------------------------------------

  public startNewAdventure(): void {
    audio.unlock();
    audio.playSfx('ui');
    this.score = 0;
    this.deaths = 0;
    this.elapsedSeconds = 0;
    this.unlockedSpells = new Set<SpellId>(['astral_cleave', 'void_cataclysm']);
    const startIdx =
      this.menuPhase === 2 && (this.phase2Unlocked || this.isOwnerMode) ? 11 : 0;
    this.startLevel(startIdx, true);
  }

  public startLevel(index: number, showCutscene = true): void {
    audio.unlock();
    let safeIdx = Math.max(0, Math.min(LEVELS.length - 1, index));
    if (LEVELS[safeIdx]?.phase === 2 && !this.isOwnerMode && !this.phase2Unlocked) {
      safeIdx = 0;
      this.loadLevel(safeIdx, true);
      this.gameState = 'PLAYING';
      this.showBanner('Unlock Phase 2: Enter the Hell Portal in Secret World!', 3.2);
      audio.playMusic(this.level.theme);
      this.emitHud();
      return;
    }
    if (LEVELS[safeIdx]?.isSecret && !this.isOwnerMode) {
      const targetPhase = LEVELS[safeIdx].phase ?? 1;
      if (targetPhase === 2) {
        const allHellMainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 2).every((l) =>
          this.levelsCleared.has(l.id)
        );
        if (!this.phase2Unlocked || !allHellMainCleared) {
          safeIdx = 11;
          this.loadLevel(safeIdx, true);
          this.gameState = 'PLAYING';
          this.showBanner('Clear all 10 Hell circles (Hell 1–10) to unlock Secret Hell!', 3.2);
          audio.playMusic(this.level.theme);
          this.emitHud();
          return;
        }
      } else {
        const allMainCleared = LEVELS.filter((l) => !l.isSecret && (l.phase ?? 1) === 1).every((l) =>
          this.levelsCleared.has(l.id)
        );
        if (!allMainCleared) {
          safeIdx = 0;
          this.loadLevel(safeIdx, true);
          this.gameState = 'PLAYING';
          this.showBanner('Clear all 10 main worlds to unlock Secret World!', 3.0);
          audio.playMusic(this.level.theme);
          this.emitHud();
          return;
        }
      }
    }
    this.loadLevel(safeIdx, true);

    this.gameState = 'PLAYING';
    this.showBanner(this.level.unlockMessage ?? this.level.name, 2.8);
    audio.playMusic(this.level.theme);
    this.emitHud();
  }

  public advanceDialogue(): void {
    if (this.gameState !== 'CUTSCENE') return;
    audio.unlock();
    audio.playSfx('ui');
    if (this.dialogueIndex + 1 < this.activeDialogue.length) {
      this.dialogueIndex++;
      this.emitHud();
      return;
    }

    if (this.cutsceneKind === 'intro') {
      this.gameState = 'PLAYING';
      if (this.level.unlockMessage) {
        this.showBanner(this.level.unlockMessage, 3.0);
      }
    } else {
      this.levelsCleared.add(this.level.id);
      if (this.level.isSecret && !this.secretBonusAwarded) {
        this.secretBonusAwarded = true;
        this.onSecretWorldClearedCallback?.((this.level.phase ?? 1) === 2 ? 1000 : 500);
      }
      if (
        this.level.isSecret ||
        this.levelIndex === 9 ||
        this.levelIndex === 20 ||
        this.levelIndex === LEVELS.length - 1
      ) {
        this.gameState = 'VICTORY';
        audio.playMusic('victory');
      } else {
        this.gameState = 'LEVEL_CLEAR';
        audio.playMusic('victory');
      }
    }
    this.emitHud();
  }

  public skipCutscene(): void {
    if (this.gameState !== 'CUTSCENE') return;
    this.dialogueIndex = Math.max(0, this.activeDialogue.length - 1);
    this.advanceDialogue();
  }

  public nextLevel(): void {
    audio.playSfx('ui');
    const isPhase2 = (this.level.phase ?? 1) === 2;
    if (isPhase2) {
      if (this.levelIndex + 1 < LEVELS.length - 1) {
        this.startLevel(this.levelIndex + 1, true);
      } else {
        this.gameState = 'VICTORY';
        audio.playMusic('victory');
        this.emitHud();
      }
      return;
    }
    if (this.levelIndex + 1 < 10) {
      this.startLevel(this.levelIndex + 1, true);
    } else {
      this.gameState = 'VICTORY';
      audio.playMusic('victory');
      this.emitHud();
    }
  }

  public retryLevel(): void {
    audio.playSfx('ui');
    this.startLevel(this.levelIndex, false);
  }

  public togglePause(): void {
    if (this.gameState === 'PLAYING') {
      this.gameState = 'PAUSED';
      this.keys.clear();
      this.virtualKeys.clear();
      this.gamepadKeys.clear();
      this.jumpQueued = false;
      this.attackBufferTimer = 0;
      this.dashBufferTimer = 0;
      this.frameAccumulator = 0;
      audio.playSfx('ui');
      this.emitHud();
    } else if (this.gameState === 'PAUSED') {
      this.gameState = 'PLAYING';
      this.lastTime = performance.now();
      this.frameAccumulator = 0;
      audio.playSfx('ui');
      this.emitHud();
    }
  }

  public setMenuFocus(index: number): void {
    this.menuFocusIndex = index;
  }

  public setEquippedSword(swordId: string): void {
    if (this.arenaMode) return;
    this.equippedSwordId = swordId || '';
    this.emitHud();
  }

  public setRewardCallbacks(
    onDiamond: (amount: number) => void,
    onSecretClear: (bonus: number) => void
  ): void {
    this.onDiamondCollectedCallback = onDiamond;
    this.onSecretWorldClearedCallback = onSecretClear;
  }

  public setOwnerMode(isOwner: boolean): void {
    this.isOwnerMode = isOwner;
  }

  public setPhase2State(unlocked: boolean, eligible: boolean): void {
    this.phase2Unlocked = unlocked;
    this.phase2Eligible = eligible;
  }

  public setMenuPhase(phase: 1 | 2): void {
    this.menuPhase = phase;
  }

  private getRaceProfile(): RaceStatBonuses {
    const p = this.player;
    const hpRatio = p && p.maxHp > 0 ? p.hp / p.maxHp : 1;
    return computeRacePassiveProfile(this.selectedRace, hpRatio, {
      angelsGraceActive: (p?.angelsGraceTimer ?? 0) > 0,
      demonicFormActive: (p?.demonicFormTimer ?? 0) > 0,
      balanceAuraActive: (p?.balanceAuraTimer ?? 0) > 0,
      shadowDomainActive: (p?.shadowDomainTimer ?? 0) > 0,
    });
  }

  public setRace(race: PlayerRaceId | null): void {
    this.selectedRace = race;
    if (this.player) {
      this.player.race = race;
      const profile = this.getRaceProfile();
      const prevMaxHp = this.player.maxHp;
      const prevMaxMp = this.player.maxMp;
      const baseHp = 100 + Math.max(0, Math.round(this.sanctuaryBonuses.bonusHp));
      const baseMp = 100 + Math.max(0, Math.round(this.sanctuaryBonuses.bonusMp));
      const nextMaxHp = Math.max(100, Math.round(baseHp * profile.maxHpMult));
      const nextMaxMp = Math.max(100, Math.round(baseMp * profile.maxMpMult));
      const hpDiff = nextMaxHp - prevMaxHp;
      const mpDiff = nextMaxMp - prevMaxMp;
      this.player.maxHp = nextMaxHp;
      this.player.maxMp = nextMaxMp;
      if (this.gameState !== 'GAME_OVER') {
        this.player.hp = Math.min(nextMaxHp, Math.max(1, this.player.hp + Math.max(0, hpDiff)));
        this.player.mp = Math.min(nextMaxMp, Math.max(0, this.player.mp + Math.max(0, mpDiff)));
      }
      this.emitHud();
    }
  }

  public triggerRaceSkill(key: RaceSkillKey): void {
    if (this.gameState !== 'PLAYING' || !this.selectedRace) return;
    this.performRaceSkill(key);
  }

  public setSanctuaryBonuses(bonuses: SanctuaryBonuses): void {
    const prevMaxHp = this.player?.maxHp ?? 100;
    const prevMaxMp = this.player?.maxMp ?? 100;
    this.sanctuaryBonuses = { ...bonuses };
    if (this.player) {
      const profile = this.getRaceProfile();
      const baseHp = 100 + Math.max(0, Math.round(bonuses.bonusHp));
      const baseMp = 100 + Math.max(0, Math.round(bonuses.bonusMp));
      const nextMaxHp = Math.max(100, Math.round(baseHp * profile.maxHpMult));
      const nextMaxMp = Math.max(100, Math.round(baseMp * profile.maxMpMult));
      const hpDiff = nextMaxHp - prevMaxHp;
      const mpDiff = nextMaxMp - prevMaxMp;
      this.player.maxHp = nextMaxHp;
      this.player.maxMp = nextMaxMp;
      if (this.gameState !== 'GAME_OVER') {
        this.player.hp = Math.min(nextMaxHp, Math.max(1, this.player.hp + Math.max(0, hpDiff)));
        this.player.mp = Math.min(nextMaxMp, Math.max(0, this.player.mp + Math.max(0, mpDiff)));
      }
      this.emitHud();
    }
  }

  private applySanctuaryOffense(amount: number): number {
    const flatRaw = Math.max(0, this.sanctuaryBonuses.bonusDamageFlat);
    const scaledFlat = amount >= 14 ? flatRaw : Math.round(flatRaw * (amount / 14));
    const pctMult = 1 + Math.max(0, this.sanctuaryBonuses.bonusDamagePct) / 100;
    return Math.max(1, Math.round((amount + scaledFlat) * pctMult));
  }

  public setOnHellPortalEntered(cb: () => void): void {
    this.onHellPortalEnteredCallback = cb;
  }

  public setBestiaryCallbacks(
    onEnemySlain: (kind: EnemyKind) => void,
    onBossDefeated: (kind: BossKind) => void
  ): void {
    this.onEnemySlainCallback = onEnemySlain;
    this.onBossDefeatedCallback = onBossDefeated;
  }

  public syncMetaProgress(levelsCleared: number[], relicsFound: number[]): void {
    this.levelsCleared = new Set(levelsCleared);
    this.relicsFound = new Set(relicsFound);
    this.emitHud();
  }

  private getEquippedSword(): SwordDef | null {
    return getSwordById(this.equippedSwordId);
  }

  public returnToTitle(): void {
    audio.playSfx('ui');
    this.arenaMode = false;
    this.arenaMeta = null;
    this.arenaRival = null;
    this.arenaRivalTarget = null;
    this.gameState = 'TITLE_MENU';
    audio.playMusic('title');
    this.emitHud();
  }

  private isEffectiveOwnerGod(): boolean {
    return this.isOwnerMode && !this.arenaMode;
  }

  private canDamageArenaTarget(targetRankId: string, attackerSwordId: string): boolean {
    if (targetRankId !== 'owner') return true;
    return isStrongestDemonSword(attackerSwordId);
  }

  public setArenaCallbacks(
    onStatePublish: (duelId: string, isChallenger: boolean, state: ArenaFighterState) => void,
    onHitEmit: (
      duelId: string,
      hit: {
        damage: number;
        knockbackX: number;
        knockbackY: number;
        fxKind: string;
        burn: boolean;
        slow: boolean;
        seq: number;
      }
    ) => void,
    onMatchEnd: (result: {
      duelId: string;
      winnerUid: string;
      loserUid: string;
      endReason: 'ko' | 'timeout' | 'forfeit';
      challengerState: ArenaFighterState;
      opponentState: ArenaFighterState;
    }) => void
  ): void {
    this.onArenaStatePublishCallback = onStatePublish;
    this.onArenaHitEmitCallback = onHitEmit;
    this.onArenaMatchEndCallback = onMatchEnd;
  }

  public startArenaDuel(config: {
    duelId: string;
    arenaId: ArenaWorldTheme;
    startedAtMs: number;
    localRole: 'challenger' | 'opponent';
    localUid: string;
    localNickname: string;
    localRankId: string;
    localRace: ArenaDuelRace;
    localSwordId: string;
    rivalUid: string;
    rivalNickname: string;
    rivalRankId: string;
    rivalRace: ArenaDuelRace;
    rivalSwordId: string;
    challengerStakeSwordId: string;
    opponentStakeSwordId: string;
  }): void {
    audio.unlock();
    const arenaDef = getArenaWorldById(config.arenaId);
    this.arenaMode = true;
    this.arenaEnded = false;
    this.arenaSuddenDeath = false;
    this.arenaStartedAtMs = config.startedAtMs > 0 ? config.startedAtMs : Date.now();
    this.arenaFallbackElapsed = 0;
    this.arenaRivalHurtCooldown = 0;
    this.arenaSyncTimer = 0;
    this.arenaBurnTickTimer = 0;
    this.arenaSeq = 1;
    this.arenaHitSeq = 1;

    this.selectedRace = config.localRace === 'none' ? null : config.localRace;
    this.equippedSwordId = config.localSwordId || '';

    const rivalRace: PlayerRaceId | null =
      config.rivalRace === 'none' ? null : config.rivalRace;
    this.arenaMeta = {
      duelId: config.duelId,
      arenaDef,
      localRole: config.localRole,
      localUid: config.localUid,
      localNickname: config.localNickname,
      localRankId: config.localRankId,
      localSwordId: config.localSwordId || '',
      rivalUid: config.rivalUid,
      rivalNickname: config.rivalNickname,
      rivalRace,
      rivalRankId: config.rivalRankId,
      rivalSwordId: config.rivalSwordId || '',
      challengerStakeSwordId: config.challengerStakeSwordId,
      opponentStakeSwordId: config.opponentStakeSwordId,
    };

    this.loadLevelConfig(arenaDef.levelConfig, false, true);

    const isChallenger = config.localRole === 'challenger';
    const localSpawn = isChallenger ? arenaDef.challengerSpawn : arenaDef.opponentSpawn;
    const rivalSpawn = isChallenger ? arenaDef.opponentSpawn : arenaDef.challengerSpawn;

    const arenaMaxHp = 400;
    const arenaMaxMp = 120;
    this.player.x = localSpawn.tx * TILE;
    this.player.y = localSpawn.ty * TILE - 2;
    this.player.checkpointX = this.player.x;
    this.player.checkpointY = this.player.y;
    this.player.facing = isChallenger ? 1 : -1;
    this.player.vx = 0;
    this.player.vy = 0;
    this.player.maxHp = arenaMaxHp;
    this.player.hp = arenaMaxHp;
    this.player.maxMp = arenaMaxMp;
    this.player.mp = arenaMaxMp;
    this.player.race = this.selectedRace;

    const rx = rivalSpawn.tx * TILE;
    const ry = rivalSpawn.ty * TILE - 2;
    this.arenaRival = {
      x: rx,
      y: ry,
      vx: 0,
      vy: 0,
      facing: isChallenger ? -1 : 1,
      hp: arenaMaxHp,
      maxHp: arenaMaxHp,
      mp: arenaMaxMp,
      maxMp: arenaMaxMp,
      slashTimer: 0,
      castTimer: 0,
      hurtTimer: 0,
      dashTimer: 0,
      shadowTimer: 0,
      shieldActive: false,
      angelsGraceTimer: 0,
      demonicFormTimer: 0,
      balanceAuraTimer: 0,
      shadowDomainTimer: 0,
      attackStyle: 0,
      seq: 0,
      animTime: 0,
      burnTimer: 0,
      burnDps: 0,
      slowTimer: 0,
      voidMarkedTimer: 0,
      slashAnimTimer: 0,
      afterimages: [],
    };
    this.arenaRivalTarget = { x: rx, y: ry, vx: 0, vy: 0 };

    this.camX = Math.max(0, Math.min(this.mapW * TILE - WORLD_W, this.player.x - WORLD_W * 0.5));
    this.camY = 0;
    this.gameState = 'PLAYING';
    this.showBanner(`1 vs 1 ARENA • ${arenaDef.name}`, 3.2);
    audio.playMusic(arenaDef.levelConfig.theme);
    this.emitHud();
  }

  private buildLocalArenaFighterState(): ArenaFighterState {
    const p = this.player;
    return {
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      vx: Math.round(p.vx),
      vy: Math.round(p.vy),
      facing: p.facing,
      hp: Math.max(0, Math.round(p.hp)),
      maxHp: Math.max(1, Math.round(p.maxHp)),
      mp: Math.max(0, Math.round(p.mp)),
      maxMp: Math.max(1, Math.round(p.maxMp)),
      slashTimer: Math.max(0, Number(p.swordSlashTimer.toFixed(2))),
      castTimer: Math.max(0, Number((p.swordCastTimer + p.castAnimTimer).toFixed(2))),
      hurtTimer: Math.max(0, Number(p.hurtAnimTimer.toFixed(2))),
      dashTimer: Math.max(0, Number(p.dashTimer.toFixed(2))),
      shadowTimer: Math.max(0, Number(p.shadowStepTimer.toFixed(2))),
      shieldActive: p.shieldTimer > 0 && p.shieldCharges > 0,
      angelsGraceTimer: Math.max(0, Number(p.angelsGraceTimer.toFixed(2))),
      demonicFormTimer: Math.max(0, Number(p.demonicFormTimer.toFixed(2))),
      balanceAuraTimer: Math.max(0, Number(p.balanceAuraTimer.toFixed(2))),
      shadowDomainTimer: Math.max(0, Number(p.shadowDomainTimer.toFixed(2))),
      attackStyle: p.comboStep ?? 0,
      seq: this.arenaSeq++,
    };
  }

  public applyRemoteArenaState(state: ArenaFighterState): void {
    if (!this.arenaMode || !this.arenaRival || !this.arenaMeta) return;
    if (state.seq > 0 && state.seq < this.arenaRival.seq) return;
    const prevSlash = this.arenaRival.slashTimer;
    this.arenaRivalTarget = { x: state.x, y: state.y, vx: state.vx, vy: state.vy };
    this.arenaRival.vx = state.vx;
    this.arenaRival.vy = state.vy;
    this.arenaRival.facing = state.facing;
    this.arenaRival.maxHp = Math.max(1, state.maxHp || this.arenaRival.maxHp);
    this.arenaRival.maxMp = Math.max(1, state.maxMp || this.arenaRival.maxMp);
    this.arenaRival.hp = Math.max(0, Math.min(this.arenaRival.maxHp, state.hp));
    this.arenaRival.mp = Math.max(0, Math.min(this.arenaRival.maxMp, state.mp));
    this.arenaRival.slashTimer = state.slashTimer;
    this.arenaRival.castTimer = state.castTimer;
    this.arenaRival.hurtTimer = Math.max(this.arenaRival.hurtTimer, state.hurtTimer);
    this.arenaRival.dashTimer = state.dashTimer;
    this.arenaRival.shadowTimer = state.shadowTimer;
    this.arenaRival.shieldActive = state.shieldActive;
    this.arenaRival.angelsGraceTimer = state.angelsGraceTimer;
    this.arenaRival.demonicFormTimer = state.demonicFormTimer;
    this.arenaRival.balanceAuraTimer = state.balanceAuraTimer;
    this.arenaRival.shadowDomainTimer = state.shadowDomainTimer;
    this.arenaRival.attackStyle = state.attackStyle;
    if (state.slashTimer > 0.08 && prevSlash <= 0.04) {
      this.arenaRival.slashAnimTimer = 0.24;
    }
    this.arenaRival.seq = state.seq;

    if (state.hp <= 0 && !this.arenaEnded) {
      this.finishArenaMatch(this.arenaMeta.localUid, this.arenaMeta.rivalUid, 'ko');
    }
  }

  public applyIncomingArenaHit(hit: ArenaHitRecord): void {
    if (!this.arenaMode || this.arenaEnded || !this.arenaMeta) return;
    const p = this.player;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    const localIsOwner = this.isOwnerMode || this.arenaMeta.localRankId === 'owner';
    if (localIsOwner && !isStrongestDemonSword(this.arenaMeta.rivalSwordId)) {
      audio.playSfx('shieldPulse');
      this.spawnMagicFx({
        kind: 'shield_break',
        x: cx,
        y: cy,
        w: 28,
        h: 28,
        facing: p.facing,
        duration: 0.22,
        frameCount: 3,
        followPlayer: true,
      });
      this.spawnBurst(cx, cy, '#fbbf24', 10, 100, true);
      this.addFloatingText(p.x, p.y - 10, 'IMMUNE!', '#fbbf24');
      this.emitHud();
      return;
    }

    if (p.shadowStepTimer > 0) {
      this.addFloatingText(p.x, p.y - 10, 'DODGED!', '#c084fc');
      return;
    }

    if (p.shieldTimer > 0 && p.shieldCharges > 0) {
      p.shieldCharges--;
      if (p.shieldCharges <= 0) {
        p.shieldTimer = 0;
        p.raceShieldKind = null;
      }
      audio.playSfx('shieldPulse');
      this.spawnMagicFx({
        kind: 'shield_break',
        x: cx,
        y: cy,
        w: 28,
        h: 28,
        facing: p.facing,
        duration: 0.22,
        frameCount: 3,
        followPlayer: true,
      });
      this.addFloatingText(p.x, p.y - 8, 'BLOCKED!', '#fbbf24');
      this.emitHud();
      return;
    }

    const raceProfile = this.getRaceProfile();
    const rawDamage = this.arenaSuddenDeath ? p.maxHp : hit.damage;
    const dmg = Math.max(1, Math.round(rawDamage * raceProfile.damageTakenMult));
    p.hp = Math.max(0, p.hp - dmg);
    p.hurtAnimTimer = 0.24;
    p.invulnTimer = Math.max(p.invulnTimer, 0.14);
    p.vx = hit.knockbackX;
    p.vy = Math.min(p.vy, hit.knockbackY || -130);
    if (hit.slow) {
      p.leechTimer = Math.max(p.leechTimer, 1.4);
    }

    audio.playSfx('hurt');
    this.triggerShake(0.16, 3.0);
    this.spawnMagicFx({
      kind: 'crimson_slash',
      x: cx,
      y: cy,
      w: 30,
      h: 26,
      facing: hit.knockbackX >= 0 ? 1 : -1,
      duration: 0.2,
      frameCount: 4,
    });
    this.spawnBurst(cx, cy, '#f43f5e', 12, 105, true);
    this.addFloatingText(p.x, p.y - 10, `-${dmg}`, '#f87171', 'damage');

    if (p.hp <= 0 || this.arenaSuddenDeath) {
      p.hp = 0;
      this.finishArenaMatch(this.arenaMeta.rivalUid, this.arenaMeta.localUid, 'ko');
    } else {
      this.publishArenaStateNow();
    }
    this.emitHud();
  }

  public forfeitArenaDuel(): void {
    if (!this.arenaMode || this.arenaEnded || !this.arenaMeta) return;
    this.finishArenaMatch(this.arenaMeta.rivalUid, this.arenaMeta.localUid, 'forfeit');
  }

  public exitArenaToMenu(): void {
    this.returnToTitle();
  }

  private getArenaRemainingSeconds(): number {
    if (!this.arenaMode) return 0;
    const wallElapsed = this.arenaStartedAtMs > 0 ? (Date.now() - this.arenaStartedAtMs) / 1000 : 0;
    const elapsed = Math.max(wallElapsed, this.arenaFallbackElapsed);
    return Math.max(0, 180 - Math.floor(elapsed));
  }

  private publishArenaStateNow(): void {
    if (!this.arenaMode || !this.arenaMeta) return;
    this.onArenaStatePublishCallback?.(
      this.arenaMeta.duelId,
      this.arenaMeta.localRole === 'challenger',
      this.buildLocalArenaFighterState()
    );
  }

  private finishArenaMatch(
    winnerUid: string,
    loserUid: string,
    endReason: 'ko' | 'timeout' | 'forfeit'
  ): void {
    if (this.arenaEnded || !this.arenaMeta) return;
    this.arenaEnded = true;
    this.gameState = 'PAUSED';
    audio.stopMusic();
    const localState = this.buildLocalArenaFighterState();
    const rivalState: ArenaFighterState = this.arenaRival
      ? {
          x: Math.round(this.arenaRival.x * 10) / 10,
          y: Math.round(this.arenaRival.y * 10) / 10,
          vx: Math.round(this.arenaRival.vx),
          vy: Math.round(this.arenaRival.vy),
          facing: this.arenaRival.facing,
          hp: Math.max(0, Math.round(this.arenaRival.hp)),
          maxHp: Math.max(1, Math.round(this.arenaRival.maxHp)),
          mp: Math.max(0, Math.round(this.arenaRival.mp)),
          maxMp: Math.max(1, Math.round(this.arenaRival.maxMp)),
          slashTimer: this.arenaRival.slashTimer,
          castTimer: this.arenaRival.castTimer,
          hurtTimer: this.arenaRival.hurtTimer,
          dashTimer: this.arenaRival.dashTimer,
          shadowTimer: this.arenaRival.shadowTimer,
          shieldActive: this.arenaRival.shieldActive,
          angelsGraceTimer: this.arenaRival.angelsGraceTimer,
          demonicFormTimer: this.arenaRival.demonicFormTimer,
          balanceAuraTimer: this.arenaRival.balanceAuraTimer,
          shadowDomainTimer: this.arenaRival.shadowDomainTimer,
          attackStyle: this.arenaRival.attackStyle,
          seq: this.arenaRival.seq,
        }
      : localState;
    const isChallenger = this.arenaMeta.localRole === 'challenger';
    this.onArenaMatchEndCallback?.({
      duelId: this.arenaMeta.duelId,
      winnerUid,
      loserUid,
      endReason,
      challengerState: isChallenger ? localState : rivalState,
      opponentState: isChallenger ? rivalState : localState,
    });
    this.emitHud();
  }

  private tryHitArenaRivalRect(
    hitX: number,
    hitY: number,
    hitW: number,
    hitH: number,
    rawDmg: number,
    isStrong: boolean,
    opts?: { burn?: boolean; burnDps?: number; slow?: boolean; knockbackScale?: number; fxKind?: string; minInterval?: number }
  ): boolean {
    if (!this.arenaMode || this.arenaEnded || !this.arenaRival || !this.arenaMeta) return false;
    const r = this.arenaRival;
    if (r.hp <= 0) return false;
    if (this.arenaRivalHurtCooldown > 0 && !(opts?.minInterval === 0)) return false;
    if (!this.rectsOverlap(hitX, hitY, hitW, hitH, r.x - 2, r.y - 2, 16, 19)) {
      return false;
    }

    const rcx = r.x + 6;
    const rcy = r.y + 7.5;
    const attackerSwordId = this.arenaMeta.localSwordId || this.equippedSwordId;
    if (!this.canDamageArenaTarget(this.arenaMeta.rivalRankId, attackerSwordId)) {
      this.arenaRivalHurtCooldown = opts?.minInterval ?? 0.22;
      audio.playSfx('shieldPulse');
      this.spawnMagicFx({
        kind: 'shield_break',
        x: rcx,
        y: rcy,
        w: 28,
        h: 28,
        facing: r.facing,
        duration: 0.22,
        frameCount: 3,
      });
      this.spawnBurst(rcx, rcy, '#fbbf24', 8, 95, true);
      this.addFloatingText(rcx - 14, r.y - 12, 'IMMUNE!', '#fbbf24');
      return false;
    }

    const pcx = this.player.x + this.player.w / 2;
    const dir = rcx >= pcx ? 1 : -1;
    const scaledDmg = this.arenaSuddenDeath
      ? r.maxHp
      : Math.max(8, Math.min(72, Math.round(rawDmg * 0.42)));

    this.arenaRivalHurtCooldown = opts?.minInterval ?? 0.18;
    r.hurtTimer = 0.22;
    r.hp = Math.max(0, r.hp - scaledDmg);
    if (opts?.burn) {
      r.burnTimer = Math.max(r.burnTimer, 3.0);
      r.burnDps = Math.max(r.burnDps, opts.burnDps ?? 12);
    }
    if (opts?.slow) {
      r.slowTimer = Math.max(r.slowTimer, 2.0);
    }

    this.combatStreak++;
    this.combatStreakTimer = 3.2;
    if (this.combatStreak > this.comboBest) this.comboBest = this.combatStreak;

    this.hitstopTimer = Math.max(this.hitstopTimer, isStrong ? 0.042 : 0.025);
    this.triggerShake(isStrong ? 0.18 : 0.1, isStrong ? 3.2 : 1.8);
    audio.playSfx(isStrong ? 'bossHurt' : 'swordSlash');
    this.spawnMagicFx({
      kind: isStrong ? 'golden_starburst' : 'sword_slash',
      x: rcx,
      y: rcy,
      w: isStrong ? 34 : 26,
      h: isStrong ? 34 : 26,
      facing: dir,
      duration: 0.22,
      frameCount: 4,
    });
    this.spawnBurst(rcx, rcy, '#f43f5e', isStrong ? 14 : 9, 130, true);
    this.addFloatingText(rcx - 6, r.y - 12, `-${scaledDmg}`, '#fde047', 'damage');

    const kbMult = opts?.knockbackScale ?? (isStrong ? 1.25 : 0.9);
    this.onArenaHitEmitCallback?.(this.arenaMeta.duelId, {
      damage: scaledDmg,
      knockbackX: Math.round(dir * 135 * kbMult),
      knockbackY: Math.round(-155 * kbMult),
      fxKind: opts?.fxKind ?? (isStrong ? 'heavy_slash' : 'slash'),
      burn: Boolean(opts?.burn),
      slow: Boolean(opts?.slow),
      seq: this.arenaHitSeq++,
    });

    if (r.hp <= 0 || this.arenaSuddenDeath) {
      r.hp = 0;
      this.finishArenaMatch(this.arenaMeta.localUid, this.arenaMeta.rivalUid, 'ko');
    }
    this.emitHud();
    return true;
  }

  private tryHitArenaRivalCircle(
    cx: number,
    cy: number,
    radius: number,
    rawDmg: number,
    isStrong: boolean,
    opts?: { burn?: boolean; burnDps?: number; slow?: boolean; knockbackScale?: number; fxKind?: string; minInterval?: number }
  ): boolean {
    if (!this.arenaMode || this.arenaEnded || !this.arenaRival) return false;
    const rcx = this.arenaRival.x + 6;
    const rcy = this.arenaRival.y + 7.5;
    if (Math.hypot(rcx - cx, rcy - cy) > radius + 8) return false;
    return this.tryHitArenaRivalRect(rcx - 8, rcy - 8, 16, 16, rawDmg, isStrong, opts);
  }

  public castSpellFromUi(spell: SpellId): void {
    if (this.gameState !== 'PLAYING') return;
    if (spell === 'astral_cleave') {
      const p = this.player;
      if (p.swordSlashCooldown > 0 || p.dashTimer > 0 || p.shadowStepTimer > 0) {
        this.attackBufferTimer = 0.14;
      } else {
        this.performHeroSkillH();
      }
    } else if (spell === 'sword_wave') {
      this.performHeroSkillG();
    } else {
      this.performHeroSkillK();
    }
  }

  public swordSlashFromUi(): void {
    if (this.gameState !== 'PLAYING') return;
    const p = this.player;
    if (p.swordSlashCooldown > 0 || p.dashTimer > 0 || p.shadowStepTimer > 0) {
      this.attackBufferTimer = 0.14;
    } else {
      this.performHeroSkillH();
    }
  }

  public swordWaveFromUi(): void {
    if (this.gameState !== 'PLAYING') return;
    this.performHeroSkillG();
  }

  public setVirtualInput(code: string, active: boolean): void {
    if (active) {
      audio.unlock();
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        this.jumpQueued = true;
      } else if (code === 'KeyH' && this.gameState === 'PLAYING') {
        this.attackBufferTimer = 0.14;
      } else if ((code === 'ShiftLeft' || code === 'ShiftRight') && this.gameState === 'PLAYING') {
        this.dashBufferTimer = 0.12;
      }
      this.virtualKeys.add(code);
    } else {
      this.virtualKeys.delete(code);
    }
  }

  public getHudSnapshot(): HudSnapshot {
    return {
      gameState: this.gameState,
      levelIndex: this.levelIndex,
      levelName: this.level.name,
      levelSubtitle: this.level.subtitle,
      theme: this.level.theme,
      isSecret: Boolean(this.level.isSecret),
      phase: this.level.phase ?? 1,
      hp: Math.max(0, Math.ceil(this.player.hp)),
      maxHp: this.player.maxHp,
      mp: Math.floor(this.player.mp),
      maxMp: this.player.maxMp,
      score: this.score,
      shardsCollected: this.shardsCollected,
      totalShardsInLevel: this.totalShardsInLevel,
      relicsFound: Array.from(this.relicsFound),
      unlockedSpells: Array.from(this.unlockedSpells),
      powerUpSeconds: Math.max(0, Math.ceil(this.player.powerUpTimer)),
      shieldActive: this.player.shieldTimer > 0 && this.player.shieldCharges > 0,
      dashReady: this.player.skillKCooldown <= 0,
      shiftDashReady: this.player.dashCooldown <= 0 && this.player.dashTimer <= 0,
      shiftDashCooldown: Math.max(0, Number(this.player.dashCooldown.toFixed(2))),
      skillGCooldown: Math.max(0, Number(this.player.skillGCooldown.toFixed(2))),
      skillKCooldown: Math.max(0, Number(this.player.skillKCooldown.toFixed(2))),
      comboStep: this.player.comboStep,
      combatStreak: this.combatStreak,
      comboBest: this.comboBest,
      finisherReady: this.isComboFinisherReady(),
      finisherName: getComboFinisherSpec(this.getEquippedSword())?.name ?? null,
      boss: this.boss
        ? {
            kind: this.boss.kind,
            name: this.boss.name,
            title: this.boss.title,
            hp: Math.max(0, Math.ceil(this.boss.hp)),
            maxHp: this.boss.maxHp,
            shieldHp: Math.max(0, Math.ceil(this.boss.shieldHp)),
            maxShieldHp: this.boss.maxShieldHp,
            shieldRegenPct:
              this.boss.shieldHp <= 0 && (this.boss.shieldRegenMax ?? 0) > 0
                ? Math.max(0, Math.min(100, Math.round((1 - this.boss.shieldRegenTimer / (this.boss.shieldRegenMax ?? 1)) * 100)))
                : 0,
            phase: this.boss.phase,
            active: this.boss.active,
            defeated: Boolean(this.boss.defeated || this.boss.dying),
            staggered: (this.boss.staggerTimer ?? 0) > 0,
            immune: (this.boss.immuneTimer ?? 0) > 0,
          }
        : null,
      dialogue: this.activeDialogue,
      dialogueIndex: this.dialogueIndex,
      bannerText: this.bannerTimer > 0 ? this.bannerText : null,
      levelsCleared: Array.from(this.levelsCleared),
      deaths: this.deaths,
      elapsedSeconds: Math.floor(this.elapsedSeconds),
      diamondsInLevel: this.diamondsInLevel,
      equippedSwordId: this.equippedSwordId,
      race: this.selectedRace,
      skillQCooldown: Math.max(0, Number(this.player.skillQCooldown.toFixed(2))),
      skillQMaxCooldown: this.player.skillQMaxCooldown,
      skillFCooldown: Math.max(0, Number(this.player.skillFCooldown.toFixed(2))),
      skillFMaxCooldown: this.player.skillFMaxCooldown,
      skillECooldown: Math.max(0, Number(this.player.skillECooldown.toFixed(2))),
      skillEMaxCooldown: this.player.skillEMaxCooldown,
      skillRCooldown: Math.max(0, Number(this.player.skillRCooldown.toFixed(2))),
      skillRMaxCooldown: this.player.skillRMaxCooldown,
      angelsGraceSeconds: Math.max(0, Number(this.player.angelsGraceTimer.toFixed(1))),
      demonicFormSeconds: Math.max(0, Number(this.player.demonicFormTimer.toFixed(1))),
      balanceAuraSeconds: Math.max(0, Number(this.player.balanceAuraTimer.toFixed(1))),
      shadowDomainSeconds: Math.max(0, Number(this.player.shadowDomainTimer.toFixed(1))),
      raceShieldKind: this.player.shieldTimer > 0 && this.player.shieldCharges > 0 ? this.player.raceShieldKind : null,
      arena:
        this.arenaMode && this.arenaMeta && this.arenaRival
          ? {
              duelId: this.arenaMeta.duelId,
              arenaId: this.arenaMeta.arenaDef.id,
              arenaName: this.arenaMeta.arenaDef.name,
              remainingSec: this.getArenaRemainingSeconds(),
              suddenDeath: this.arenaSuddenDeath,
              localRole: this.arenaMeta.localRole,
              localNickname: this.arenaMeta.localNickname,
              localRankId: this.arenaMeta.localRankId,
              rivalUid: this.arenaMeta.rivalUid,
              rivalNickname: this.arenaMeta.rivalNickname,
              rivalRace: this.arenaMeta.rivalRace,
              rivalRankId: this.arenaMeta.rivalRankId,
              rivalSwordId: this.arenaMeta.rivalSwordId,
              rivalHp: Math.max(0, Math.round(this.arenaRival.hp)),
              rivalMaxHp: this.arenaRival.maxHp,
              rivalMp: Math.max(0, Math.round(this.arenaRival.mp)),
              rivalMaxMp: this.arenaRival.maxMp,
              challengerStakeSwordId: this.arenaMeta.challengerStakeSwordId,
              opponentStakeSwordId: this.arenaMeta.opponentStakeSwordId,
            }
          : null,
    };
  }

  // -------------------------------------------------------------------------
  // Level Loader
  // -------------------------------------------------------------------------

  private loadLevel(index: number, unlockProgression: boolean): void {
    this.arenaMode = false;
    this.arenaMeta = null;
    this.arenaRival = null;
    this.arenaRivalTarget = null;
    this.levelIndex = index;
    this.loadLevelConfig(LEVELS[index], unlockProgression, false);
  }

  private loadLevelConfig(levelCfg: LevelConfig, unlockProgression: boolean, _isArena: boolean): void {
    this.level = levelCfg;

    if (unlockProgression) {
      this.unlockedSpells.add('astral_cleave');
      this.unlockedSpells.add('sword_wave');
      this.unlockedSpells.add('void_cataclysm');
      if (this.level.unlockedSpell) {
        this.unlockedSpells.add(this.level.unlockedSpell);
      }
    }

    this.grid = this.level.grid.map((row) => row.split(''));
    this.mapH = this.grid.length;
    this.mapW = this.grid[0].length;

    this.enemies = [];
    this.arenaHazards = [];
    this.projectiles = [];
    this.movingPlatforms = [];
    this.breakables.clear();
    this.collectibles = [];
    this.interactables = [];
    this.checkpoints = [];
    clearParticlePoolRecycle(this.particles);
    this.floatingTexts = [];
    this.magicFx = [];
    this.combatBeams = [];
    this.boss = null;
    this.pendingTrueBoss = null;
    this.burstRing = null;
    this.shardsCollected = 0;
    this.totalShardsInLevel = 0;
    this.diamondsInLevel = 0;
    this.diamondsDroppedInLevel = 0;
    this.secretBonusAwarded = false;
    this.jumpQueued = false;
    this.shakeTimer = 0;
    this.shakeIntensity = 0;
    this.bannerText = null;
    this.bannerTimer = 0;
    this.footstepTimer = 0;
    this.prevJumpDown = false;
    this.prevHDown = false;
    this.prevGDown = false;
    this.prevKDown = false;
    this.prevShiftDown = false;
    this.prevQDown = false;
    this.prevFDown = false;
    this.prevEDown = false;
    this.prevRDown = false;
    this.gamepadKeys.clear();
    this.frameAccumulator = 0;

    let spawnX = 2 * TILE;
    let spawnY = 10 * TILE;
    let portalTileX = this.mapW - 3;
    let portalTileY = 12;

    const charToEnemy: Record<string, EnemyKind> = {
      e: 'imp_archer',
      w: 'soul_censer_wraith',
      b: 'venom_reptile_brute',
      v: 'vault_crawler',
      a: 'steel_juggernaut',
      y: 'sun_pyromancer',
      f: 'razor_moth',
      t: 'rift_spitter',
      x: 'shadow_blade_fiend',
      l: 'aether_drainer',
      j: 'crystal_behemoth',
      q: 'blood_raven',
      z: 'starlight_wraith',
      m: 'astral_templar',
      g: 'star_devourer',
      // World 5: Twilight Ent Citadel
      '1': 'swamp_horror',
      '2': 'canopy_bat',
      '3': 'bone_reaver',
      '4': 'thorn_weaver',
      '5': 'crystal_sapling',
      '6': 'forest_warden',
      // World 6: Obsidian Alchemy Lab
      '7': 'chaos_mimic',
      '8': 'failed_homunculus',
      '9': 'plague_doctor',
      '0': 'frostfang_beast',
      c: 'spore_eye',
      d: 'rune_breaker',
      // World 7: Astral Clocktower
      D: 'automaton',
      E: 'dark_tracker',
      F: 'dual_slasher',
      G: 'bell_cursed',
      H: 'bombardier',
      I: 'phantom_rider',
      // World 8: Toxic Necropolis
      J: 'plague_rat',
      K: 'spider_queen',
      L: 'abyssal_tendril_horror',
      M: 'toxic_spitter',
      N: 'frost_wraith',
      Q: 'soul_leech',
      // World 9: Crimson Dread Armada
      S: 'thunder_fiend',
      T: 'pirate_cannoneer',
      U: 'harpy_crossbow',
      V: 'barrel_grenadier',
      W: 'iron_anchorite',
      X: 'sea_wraith',
      // World 10: Golden Sandstone Sanctum
      Y: 'gold_gorgon',
      Z: 'obsidian_golem',
      i: 'scarab_swarm',
      n: 'sand_reaver',
      p: 'crimson_butcher',
      r: 'lava_stalker',
      // Agile Platform-Jumping Hunters (Worlds 6+)
      A: 'void_vaulter',
      o: 'crimson_pouncer',
      // Phase 2: The Hell Demons
      '!': 'crimson_wing_imp',
      '@': 'hellfire_hound',
      '$': 'rune_scythe_reaper',
      '%': 'dread_horn_knight',
      '&': 'flame_whip_knight',
      '*': 'obsidian_gargoyle',
      '?': 'magma_flame_brute',
      '~': 'twin_flame_warlock',
      '+': 'grave_monarch',
      ';': 'crystal_reaper',
      ':': 'dread_leviathan',
      '<': 'ashen_knight',
      '>': 'nightmare_weaver',
      '[': 'doom_herald',
      ']': 'eclipse_beast',
    };

    for (let ty = 0; ty < this.mapH; ty++) {
      for (let tx = 0; tx < this.mapW; tx++) {
        const ch = this.grid[ty][tx];
        const px = tx * TILE;
        const py = ty * TILE;
        if (ch === 'P') {
          spawnX = px;
          spawnY = py;
          this.grid[ty][tx] = '.';
        } else if (ch === 'O') {
          portalTileX = tx;
          portalTileY = ty;
          this.grid[ty][tx] = '.';
        } else if (ch === 'C') {
          this.checkpoints.push({ tx, ty, activated: false });
          this.grid[ty][tx] = '.';
        } else if (ch === 'B') {
          this.breakables.set(`${tx},${ty}`, {
            tx,
            ty,
            x: px,
            y: py,
            hp: 1,
            broken: false,
            reward: Math.random() < 0.45 ? 'aether_shard' : undefined,
          });
        } else if (ch === 'R') {
          this.breakables.set(`${tx},${ty}`, {
            tx,
            ty,
            x: px,
            y: py,
            hp: 1,
            broken: false,
            reward: 'secret_relic',
          });
        } else if (charToEnemy[ch]) {
          this.enemies.push(this.createEnemy(charToEnemy[ch], px, py));
          this.grid[ty][tx] = '.';
        } else if (ch === 's') {
          this.collectibles.push(this.createCollectible('aether_shard', px + 2, py + 2));
          this.totalShardsInLevel++;
          this.grid[ty][tx] = '.';
        } else if (ch === 'h') {
          this.collectibles.push(this.createCollectible('health_orb', px + 2, py + 2));
          this.grid[ty][tx] = '.';
        } else if (ch === 'u') {
          this.collectibles.push(this.createCollectible('power_orb', px + 2, py + 2));
          this.grid[ty][tx] = '.';
        } else if (ch === 'k') {
          this.collectibles.push(this.createCollectible('secret_relic', px + 2, py + 2));
          this.grid[ty][tx] = '.';
        }
      }
    }

    // Build solid right bastion fortress wall flush at tx = mapW - 1 and seat huge gatehouse portal squarely on floor # (adventure only)
    for (let ty = 0; ty < this.mapH; ty++) {
      this.grid[ty][this.mapW - 1] = '#';
    }
    let portalW = 46;
    let portalH = 66;
    let portalX = (this.mapW - 1) * TILE - portalW;
    let portalY = (this.mapH - 3) * TILE - portalH;
    if (!this.arenaMode) {
      const probeTx = Math.max(1, Math.min(this.mapW - 2, portalTileX));
      let floorTy = this.mapH - 3;
      for (let ty = Math.max(1, portalTileY); ty < this.mapH; ty++) {
        if (this.grid[ty][probeTx] === '#') {
          floorTy = ty;
          break;
        }
      }
      // Ensure solid walkway floor & clear headroom directly in front of the monumental castle gate
      for (let tx = Math.max(1, this.mapW - 5); tx < this.mapW - 1; tx++) {
        for (let ty = Math.max(0, floorTy - 5); ty < floorTy; ty++) {
          this.grid[ty][tx] = '.';
        }
        for (let ty = floorTy; ty < this.mapH; ty++) {
          this.grid[ty][tx] = '#';
        }
      }
      portalX = (this.mapW - 1) * TILE - portalW;
      portalY = floorTy * TILE - portalH;
    }

    for (const mp of this.level.movingPlatforms) {
      this.movingPlatforms.push({
        id: this.nextEntityId++,
        x: mp.tx * TILE,
        y: mp.ty * TILE,
        w: mp.wTiles * TILE,
        h: 8,
        startX: mp.tx * TILE,
        startY: mp.ty * TILE,
        endX: mp.endTx * TILE,
        endY: mp.endTy * TILE,
        speed: mp.speed,
        progress: 0,
        dir: 1,
        dx: 0,
        dy: 0,
      });
    }

    const initRaceProfile = computeRacePassiveProfile(this.selectedRace, 1);
    const initMaxHp = Math.max(
      100,
      Math.round((100 + Math.max(0, Math.round(this.sanctuaryBonuses.bonusHp))) * initRaceProfile.maxHpMult)
    );
    const initMaxMp = Math.max(
      100,
      Math.round((100 + Math.max(0, Math.round(this.sanctuaryBonuses.bonusMp))) * initRaceProfile.maxMpMult)
    );

    this.player = {
      x: spawnX,
      y: spawnY,
      w: 12,
      h: 15,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      onWall: 0,
      coyoteTimer: 0,
      jumpBuffer: 0,
      jumpsLeft: 2,
      maxJumps: 2,
      dashTimer: 0,
      dashCooldown: 0,
      dashDir: 1,
      shadowStepTimer: 0,
      shieldTimer: 0,
      shieldCharges: 0,
      powerUpTimer: 0,
      invulnTimer: 0,
      castAnimTimer: 0,
      castSpellKind: 'astral_cleave',
      hurtAnimTimer: 0,
      swordSlashTimer: 0,
      swordSlashCooldown: 0,
      comboStep: 0,
      comboWindowTimer: 0,
      attackStyle: 'slash_sweep',
      attackAnimMax: 0.24,
      skillGCooldown: 0,
      gCastCount: 0,
      swordCastTimer: 0,
      skillKCooldown: 0,
      leechTimer: 0,
      animTime: 0,
      hp: initMaxHp,
      maxHp: initMaxHp,
      mp: initMaxMp,
      maxMp: initMaxMp,
      mpRegenRate: 9.5,
      checkpointX: spawnX,
      checkpointY: spawnY,
      afterimages: [],
      race: this.selectedRace,
      skillQCooldown: 0,
      skillQMaxCooldown: 2.8,
      skillFCooldown: 0,
      skillFMaxCooldown: 8.0,
      skillECooldown: 0,
      skillEMaxCooldown: 8.0,
      skillRCooldown: 0,
      skillRMaxCooldown: 22.0,
      angelsGraceTimer: 0,
      demonicFormTimer: 0,
      balanceAuraTimer: 0,
      shadowDomainTimer: 0,
      shadowDomainX: spawnX,
      shadowDomainY: spawnY,
      raceShieldKind: null,
    };
    this.racePassiveRegenAccum = 0;
    this.raceDomainTickTimer = 0;
    this.angelsGraceRayTimer = 0;

    this.scarfSim = new JoltStrandChain(spawnX, spawnY + 6, {
      nodeCount: 9,
      segmentLength: 1.85,
      gravity: 74,
      linearDamping: 5.2,
      bendStiffness: 0.28,
      maxVelocity: 290,
      subSteps: 4,
    });
    this.scarfNodes = this.scarfSim.nodes;
    sharedHeroPoseBlender.clear();
    this.squashX = 1;
    this.squashY = 1;
    this.wasOnGround = false;
    this.hitstopTimer = 0;
    this.combatStreak = 0;
    this.combatStreakTimer = 0;
    this.comboBest = 0;
    this.nextFinisherStreak = 10;
    this.parryFlashTimer = 0;
    this.attackBufferTimer = 0;
    this.dashBufferTimer = 0;
    this.oneWayDropTimer = 0;
    this.camKickX = 0;
    this.camKickY = 0;
    this.airPlungeActive = false;

    this.pendingTrueBoss = null;
    const arenaMaxX = (this.mapW - 1) * TILE - portalW - 6;
    const initialBoss = this.level.miniBoss ?? this.level.boss;
    if (initialBoss) {
      this.boss = this.createBossFromConfig(initialBoss, false, arenaMaxX);
      if (this.level.miniBoss && this.level.boss) {
        this.pendingTrueBoss = this.level.boss;
      }
    }

    this.portal = {
      x: portalX,
      y: portalY,
      w: portalW,
      h: portalH,
      sealed: false,
      sealAnim: 0,
      unlockAnimTimer: 0,
      requiresBoss: Boolean(this.level.boss || this.level.miniBoss),
    };

    if (!this.arenaMode) {
      this.populateWorldInteractables(spawnX, spawnY, portalX);
    }

    this.staticTileChunks = [];
    this.staticSpecialTiles = [];
    for (let ty = 0; ty < this.mapH; ty++) {
      for (let tx = 0; tx < this.mapW; tx++) {
        const ch = this.grid[ty][tx];
        if (ch === '=' || ch === '^' || ch === 'B' || ch === 'R') {
          this.staticSpecialTiles.push({ tx, ty, ch });
        }
      }
    }
    prewarmLevelSprites25D(
      this.enemies.map((e) => e.kind),
      initialBoss?.kind
    );
    if (this.level.miniBoss && this.level.boss) {
      prewarmLevelSprites25D([], this.level.boss.kind);
    }
    this.rebuildWorldBVH();

    this.camX = Math.max(0, this.player.x - WORLD_W * 0.35);
    this.camY = 0;
  }

  private createBossFromConfig(
    b: NonNullable<LevelConfig['boss']>,
    active = false,
    arenaMaxX?: number
  ): Boss {
    const bossShield = b.shieldHp ?? 0;
    const bossMaxHp = b.hp;
    const isTitanBoss =
      b.kind === 'vorthak_core' ||
      b.kind === 'yggdrasil' ||
      b.kind === 'chimera' ||
      b.kind === 'plague_leviathan' ||
      b.kind === 'sandstone_golem' ||
      b.kind === 'magma_colossus' ||
      b.kind === 'hellforge_titan' ||
      b.kind === 'malgrath_abyssblade' ||
      b.kind === 'drakthar_hydra' ||
      b.kind === 'abyssal_vanguard' ||
      b.kind === 'hell_emperor';
    const bw = isTitanBoss ? 34 : 28;
    const bh = isTitanBoss ? 34 : 30;
    const maxArenaX =
      arenaMaxX ?? (this.mapW - 1) * TILE - (this.portal?.w || 46) - 6;
    return {
      kind: b.kind,
      name: b.name,
      title: b.title,
      x: b.tx * TILE,
      y: b.ty * TILE - (bh - 14),
      w: bw,
      h: bh,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: bossMaxHp,
      maxHp: bossMaxHp,
      shieldHp: bossShield,
      maxShieldHp: bossShield,
      shieldRegenTimer: 0,
      phase: 1,
      phaseTriggered: false,
      state: 'idle',
      stateTimer: 0.75,
      hurtTimer: 0,
      animTime: 0,
      arenaMinX: b.arenaMinTx * TILE,
      arenaMaxX: maxArenaX,
      arenaFloorY: (b.ty + 1) * TILE,
      active,
      defeated: false,
      dying: false,
      deathTimer: 0,
      deathMaxTimer: 2.4,
      attackCycle: 0,
      pullTimer: 0,
      pullDir: 0,
      suctionTimer: 0,
      orbitTimer: 0,
      reactionCooldown: 0,
      comboChain: 0,
      immuneTimer: 0,
      afterimages: [],
    };
  }

  private populateWorldInteractables(spawnX: number, spawnY: number, portalX: number): void {
    const arenaStartTx = this.boss ? Math.floor(this.boss.arenaMinX / TILE) : this.mapW - 6;
    const spawnTx = Math.floor(spawnX / TILE);
    const spawnTy = Math.floor(spawnY / TILE);
    const portalStartTx = Math.floor(portalX / TILE) - 2;

    let lastLanternTx = -20;
    let lastBounceTx = -20;
    let shrinesPlaced = 0;
    const midTx1 = Math.floor(this.mapW * 0.36);
    const midTx2 = Math.floor(this.mapW * 0.66);

    for (let tx = 4; tx < Math.min(this.mapW - 4, portalStartTx); tx++) {
      if (Math.abs(tx - spawnTx) <= 2) continue;
      if (this.checkpoints.some((cp) => Math.abs(cp.tx - tx) <= 2)) continue;

      for (let ty = 3; ty < this.mapH - 2; ty++) {
        if (this.grid[ty][tx] !== '.' || this.grid[ty + 1][tx] !== '#') continue;
        if (this.grid[ty - 1][tx] !== '.' || this.grid[ty - 2][tx] !== '.') continue;
        if (tx === spawnTx && ty === spawnTy) continue;
        // Skip tiles adjacent to spikes
        if (this.grid[ty][tx - 1] === '^' || this.grid[ty][tx + 1] === '^') continue;

        const px = tx * TILE;
        const py = ty * TILE;
        const inBossArena = tx >= arenaStartTx;

        // 1. Ancient Rune Shrine (1-2 scenic spots mid-level)
        if (
          !inBossArena &&
          shrinesPlaced < 2 &&
          ((shrinesPlaced === 0 && tx >= midTx1) || (shrinesPlaced === 1 && tx >= midTx2)) &&
          this.grid[ty][tx + 1] === '.' &&
          this.grid[ty + 1][tx + 1] === '#'
        ) {
          this.interactables.push({
            id: this.nextEntityId++,
            kind: 'rune_shrine',
            x: px + 1,
            y: py - 4,
            w: 14,
            h: 20,
            activated: false,
            cooldown: 0,
            bounceAnim: 0,
            swayAngle: 0,
            swayVel: 0,
            variant: shrinesPlaced,
          });
          shrinesPlaced++;
          lastLanternTx = tx;
          break;
        }

        // 2. Spring Bounce Pad (helps reach high platforms/upper paths)
        const hasHigherLedgeNearby =
          (ty >= 4 && (this.grid[ty - 4][tx + 2] === '=' || this.grid[ty - 4][tx - 2] === '=' || this.grid[ty - 3][tx + 2] === '#')) ||
          (ty >= 5 && (this.grid[ty - 5][tx + 3] === '=' || this.grid[ty - 5][tx - 3] === '='));
        if (!inBossArena && hasHigherLedgeNearby && tx - lastBounceTx >= 20) {
          this.interactables.push({
            id: this.nextEntityId++,
            kind: 'bounce_pad',
            x: px + 2,
            y: py + 9,
            w: 12,
            h: 7,
            activated: false,
            cooldown: 0,
            bounceAnim: 0,
            swayAngle: 0,
            swayVel: 0,
            variant: tx % 2,
          });
          lastBounceTx = tx;
          break;
        }

        // 3. Aether Lantern (restores MP + bursts light when passed or shot)
        if (tx - lastLanternTx >= 16) {
          this.interactables.push({
            id: this.nextEntityId++,
            kind: 'lantern',
            x: px + 4,
            y: py + 1,
            w: 8,
            h: 15,
            activated: false,
            cooldown: 0,
            bounceAnim: 0,
            swayAngle: 0,
            swayVel: 0,
            variant: (tx + ty) % 3,
          });
          lastLanternTx = tx;
          break;
        }

        // 4. Swaying Flora / Crystal Clusters / Reeds
        if ((tx * 5 + ty * 3) % 6 === 0) {
          this.interactables.push({
            id: this.nextEntityId++,
            kind: 'sway_flora',
            x: px + 2,
            y: py + 5,
            w: 12,
            h: 11,
            activated: false,
            cooldown: 0,
            bounceAnim: 0,
            swayAngle: 0,
            swayVel: 0,
            variant: (tx + ty) % 3,
          });
          break;
        }
      }
    }
  }

  private createEnemy(kind: EnemyKind, x: number, y: number): Enemy {
    const stats: Record<EnemyKind, { hp: number; shield: number; vx: number; state: Enemy['animState']; spState: Enemy['specialState'] }> = {
      // World 1 (Forest - Welcoming Onboarding)
      imp_archer: { hp: 36, shield: 0, vx: 44, state: 'walk', spState: 'patrol' },
      soul_censer_wraith: { hp: 34, shield: 0, vx: 30, state: 'fly', spState: 'patrol' },
      venom_reptile_brute: { hp: 62, shield: 16, vx: 30, state: 'walk', spState: 'patrol' },
      // World 2 (Ruins - Smooth Progression)
      vault_crawler: { hp: 48, shield: 0, vx: 30, state: 'walk', spState: 'clinging' },
      steel_juggernaut: { hp: 64, shield: 28, vx: 26, state: 'walk', spState: 'patrol' },
      sun_pyromancer: { hp: 50, shield: 0, vx: 28, state: 'fly', spState: 'patrol' },
      // World 3 (Caves)
      razor_moth: { hp: 78, shield: 0, vx: 72, state: 'fly', spState: 'patrol' },
      rift_spitter: { hp: 94, shield: 0, vx: 0, state: 'idle', spState: 'patrol' },
      shadow_blade_fiend: { hp: 92, shield: 0, vx: 58, state: 'walk', spState: 'patrol' },
      portal_fragment: { hp: 42, shield: 0, vx: 46, state: 'fly', spState: 'patrol' },
      // World 4 (Stronghold)
      aether_drainer: { hp: 105, shield: 0, vx: 52, state: 'walk', spState: 'patrol' },
      crystal_behemoth: { hp: 152, shield: 68, vx: 30, state: 'walk', spState: 'patrol' },
      blood_raven: { hp: 115, shield: 0, vx: 78, state: 'fly', spState: 'patrol' },
      // World 5 (Twilight Ent Citadel)
      swamp_horror: { hp: 124, shield: 0, vx: 36, state: 'walk', spState: 'patrol' },
      canopy_bat: { hp: 74, shield: 0, vx: 68, state: 'fly', spState: 'patrol' },
      bone_reaver: { hp: 92, shield: 0, vx: 46, state: 'walk', spState: 'patrol' },
      thorn_weaver: { hp: 96, shield: 0, vx: 0, state: 'idle', spState: 'patrol' },
      crystal_sapling: { hp: 82, shield: 0, vx: 54, state: 'walk', spState: 'patrol' },
      forest_warden: { hp: 132, shield: 48, vx: 32, state: 'walk', spState: 'patrol' },
      // World 6 (Obsidian Alchemy Lab)
      chaos_mimic: { hp: 72, shield: 0, vx: 52, state: 'walk', spState: 'patrol' },
      failed_homunculus: { hp: 106, shield: 0, vx: 60, state: 'walk', spState: 'patrol' },
      plague_doctor: { hp: 98, shield: 0, vx: 28, state: 'walk', spState: 'patrol' },
      frostfang_beast: { hp: 110, shield: 0, vx: 76, state: 'walk', spState: 'patrol' },
      spore_eye: { hp: 92, shield: 0, vx: 48, state: 'fly', spState: 'patrol' },
      rune_breaker: { hp: 158, shield: 64, vx: 30, state: 'walk', spState: 'patrol' },
      // World 7 (Astral Clocktower)
      automaton: { hp: 122, shield: 0, vx: 50, state: 'walk', spState: 'patrol' },
      dark_tracker: { hp: 112, shield: 0, vx: 64, state: 'walk', spState: 'patrol' },
      dual_slasher: { hp: 118, shield: 0, vx: 78, state: 'walk', spState: 'patrol' },
      bell_cursed: { hp: 104, shield: 0, vx: 44, state: 'fly', spState: 'patrol' },
      bombardier: { hp: 114, shield: 0, vx: 22, state: 'walk', spState: 'patrol' },
      phantom_rider: { hp: 168, shield: 72, vx: 54, state: 'walk', spState: 'patrol' },
      // World 8 (Toxic Necropolis)
      plague_rat: { hp: 86, shield: 0, vx: 82, state: 'walk', spState: 'patrol' },
      spider_queen: { hp: 124, shield: 0, vx: 68, state: 'walk', spState: 'patrol' },
      abyssal_tendril_horror: { hp: 142, shield: 0, vx: 0, state: 'idle', spState: 'patrol' },
      toxic_spitter: { hp: 112, shield: 0, vx: 28, state: 'walk', spState: 'patrol' },
      frost_wraith: { hp: 174, shield: 82, vx: 32, state: 'walk', spState: 'patrol' },
      soul_leech: { hp: 118, shield: 0, vx: 36, state: 'fly', spState: 'patrol' },
      // World 9 (Crimson Dread Armada)
      thunder_fiend: { hp: 164, shield: 0, vx: 52, state: 'walk', spState: 'patrol' },
      pirate_cannoneer: { hp: 128, shield: 0, vx: 22, state: 'walk', spState: 'patrol' },
      harpy_crossbow: { hp: 116, shield: 0, vx: 64, state: 'fly', spState: 'patrol' },
      barrel_grenadier: { hp: 134, shield: 0, vx: 30, state: 'walk', spState: 'patrol' },
      iron_anchorite: { hp: 184, shield: 88, vx: 28, state: 'walk', spState: 'patrol' },
      sea_wraith: { hp: 128, shield: 0, vx: 58, state: 'fly', spState: 'patrol' },
      // World 10 (Golden Sandstone Sanctum)
      gold_gorgon: { hp: 146, shield: 0, vx: 44, state: 'walk', spState: 'patrol' },
      obsidian_golem: { hp: 196, shield: 96, vx: 30, state: 'walk', spState: 'patrol' },
      scarab_swarm: { hp: 108, shield: 0, vx: 86, state: 'fly', spState: 'patrol' },
      sand_reaver: { hp: 152, shield: 0, vx: 72, state: 'walk', spState: 'patrol' },
      crimson_butcher: { hp: 176, shield: 0, vx: 58, state: 'walk', spState: 'patrol' },
      lava_stalker: { hp: 138, shield: 0, vx: 56, state: 'walk', spState: 'patrol' },
      // Secret World 11 (Starlight Sanctum)
      starlight_wraith: { hp: 154, shield: 0, vx: 54, state: 'fly', spState: 'patrol' },
      astral_templar: { hp: 192, shield: 94, vx: 36, state: 'walk', spState: 'patrol' },
      star_devourer: { hp: 148, shield: 0, vx: 72, state: 'fly', spState: 'patrol' },
      // Agile Platform-Jumping Hunters (Worlds 6+)
      void_vaulter: { hp: 158, shield: 0, vx: 82, state: 'walk', spState: 'patrol' },
      crimson_pouncer: { hp: 174, shield: 0, vx: 88, state: 'walk', spState: 'patrol' },
      // Phase 2: The Hell Demons (High-difficulty Hell progression)
      crimson_wing_imp: { hp: 285, shield: 0, vx: 80, state: 'fly', spState: 'patrol' },
      hellfire_hound: { hp: 345, shield: 0, vx: 98, state: 'walk', spState: 'patrol' },
      rune_scythe_reaper: { hp: 318, shield: 0, vx: 68, state: 'fly', spState: 'patrol' },
      dread_horn_knight: { hp: 465, shield: 155, vx: 42, state: 'walk', spState: 'patrol' },
      flame_whip_knight: { hp: 385, shield: 0, vx: 86, state: 'walk', spState: 'patrol' },
      obsidian_gargoyle: { hp: 365, shield: 0, vx: 84, state: 'fly', spState: 'patrol' },
      magma_flame_brute: { hp: 590, shield: 245, vx: 35, state: 'walk', spState: 'patrol' },
      twin_flame_warlock: { hp: 355, shield: 0, vx: 48, state: 'fly', spState: 'patrol' },
      grave_monarch: { hp: 455, shield: 145, vx: 38, state: 'walk', spState: 'patrol' },
      crystal_reaper: { hp: 375, shield: 85, vx: 78, state: 'walk', spState: 'patrol' },
      dread_leviathan: { hp: 425, shield: 110, vx: 56, state: 'fly', spState: 'patrol' },
      ashen_knight: { hp: 495, shield: 165, vx: 44, state: 'walk', spState: 'patrol' },
      nightmare_weaver: { hp: 365, shield: 72, vx: 66, state: 'fly', spState: 'patrol' },
      doom_herald: { hp: 390, shield: 90, vx: 72, state: 'fly', spState: 'patrol' },
      eclipse_beast: { hp: 560, shield: 210, vx: 48, state: 'walk', spState: 'patrol' },
    };
    const cfg = stats[kind];
    const isSecretHell = this.level?.id === 21;
    const scaledHp = isSecretHell ? Math.round(cfg.hp * 1.65) : cfg.hp;
    const scaledShield = isSecretHell
      ? cfg.shield > 0
        ? Math.round(cfg.shield * 1.55)
        : Math.round(cfg.hp * 0.35)
      : cfg.shield;
    const scaledVx = isSecretHell ? Math.round(cfg.vx * 1.24) : cfg.vx;
    return {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      w: 14,
      h: 15,
      vx: scaledVx,
      vy: 0,
      baseX: x,
      baseY: y,
      facing: -1,
      hp: scaledHp,
      maxHp: scaledHp,
      shieldHp: scaledShield,
      maxShieldHp: scaledShield,
      hurtTimer: 0,
      animTime: Math.random() * 2,
      animState: cfg.state,
      idlePauseTimer: 0,
      attackTimer: 0,
      blockTimer: 0,
      deathTimer: 0,
      specialTimer: 0.4 + Math.random() * 0.6,
      specialState: cfg.spState,
      patrolMinX: Math.max(TILE, x - 68),
      patrolMaxX: Math.min((this.mapW - 2) * TILE, x + 68),
      shootCooldown: 1.2 + Math.random() * 0.8,
      jumpCooldown: 0.35 + Math.random() * 0.45,
      dodgeCooldown: 0.4 + Math.random() * 0.4,
      afterimages: [],
      dead: false,
    };
  }

  private createCollectible(kind: Collectible['kind'], x: number, y: number): Collectible {
    return {
      id: this.nextEntityId++,
      kind,
      x,
      y,
      w: 12,
      h: 12,
      baseY: y,
      bobTime: Math.random() * Math.PI * 2,
      collected: false,
    };
  }

  // -------------------------------------------------------------------------
  // Input Handling
  // -------------------------------------------------------------------------

  private onKeyDown = (e: KeyboardEvent) => {
    const target = e.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }

    audio.unlock();
    this.keys.add(code);

    if (
      !e.repeat &&
      this.gameState === 'PLAYING' &&
      (code === 'Space' || code === 'ArrowUp' || code === 'KeyW')
    ) {
      this.jumpQueued = true;
    }

    if (!e.repeat && this.gameState === 'PLAYING' && code === 'KeyH') {
      this.attackBufferTimer = 0.14;
    }

    if (!e.repeat && this.gameState === 'PLAYING' && (code === 'ShiftLeft' || code === 'ShiftRight')) {
      this.dashBufferTimer = 0.12;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.gameState === 'PLAYING' || this.gameState === 'PAUSED') {
        this.togglePause();
      }
    }

    if (
      this.gameState === 'CUTSCENE' &&
      (code === 'Space' || code === 'Enter' || code === 'KeyG' || code === 'KeyH' || code === 'KeyK')
    ) {
      this.advanceDialogue();
    }
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onWindowBlur = () => {
    this.keys.clear();
    this.virtualKeys.clear();
    this.gamepadKeys.clear();
    this.jumpQueued = false;
    this.attackBufferTimer = 0;
    this.dashBufferTimer = 0;
    if (this.gameState === 'PLAYING') {
      this.togglePause();
    }
  };

  private onVisibilityChange = () => {
    if (document.hidden) {
      this.onWindowBlur();
    } else {
      this.lastTime = performance.now();
      this.frameAccumulator = 0;
    }
  };

  private onFirstPointerDown = () => {
    audio.unlock();
  };

  private onMenuPointerMove = (e: PointerEvent) => {
    if (this.gameState !== 'TITLE_MENU') return;
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    this.menuTargetMouseX = Math.max(-1, Math.min(1, nx));
    this.menuTargetMouseY = Math.max(-1, Math.min(1, ny));
  };

  private bindInput(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onWindowBlur);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    window.addEventListener('pointerdown', this.onFirstPointerDown);
    window.addEventListener('pointermove', this.onMenuPointerMove);
  }

  private unbindInput(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onWindowBlur);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    window.removeEventListener('pointerdown', this.onFirstPointerDown);
    window.removeEventListener('pointermove', this.onMenuPointerMove);
  }

  private pollGamepad(): void {
    this.gamepadKeys.clear();
    if (typeof navigator === 'undefined' || typeof navigator.getGamepads !== 'function') {
      this.prevGamepadPause = false;
      this.prevGamepadAdvance = false;
      return;
    }
    const pads = navigator.getGamepads();
    let pad: Gamepad | null = null;
    for (let i = 0; i < pads.length; i++) {
      if (pads[i] && pads[i]!.connected) {
        pad = pads[i];
        break;
      }
    }
    if (!pad) {
      this.prevGamepadPause = false;
      this.prevGamepadAdvance = false;
      return;
    }

    const STICK_DEADZONE = 0.26;
    const axX = pad.axes[0] ?? 0;
    const axY = pad.axes[1] ?? 0;
    const btn = (idx: number) => Boolean(pad!.buttons[idx]?.pressed);

    if (axX < -STICK_DEADZONE || btn(14)) this.gamepadKeys.add('ArrowLeft');
    if (axX > STICK_DEADZONE || btn(15)) this.gamepadKeys.add('ArrowRight');
    if (axY > 0.45 || btn(13)) this.gamepadKeys.add('ArrowDown');
    if (axY < -0.55 || btn(12)) this.gamepadKeys.add('ArrowUp');

    if (btn(0)) this.gamepadKeys.add('Space'); // A / Cross -> Jump
    if (btn(1)) this.gamepadKeys.add('ShiftLeft'); // B / Circle -> Dash
    if (btn(2)) this.gamepadKeys.add('KeyH'); // X / Square -> Sword
    if (btn(3)) this.gamepadKeys.add('KeyG'); // Y / Triangle -> Sword Wave
    if (btn(5)) this.gamepadKeys.add('KeyK'); // RB -> Cataclysm
    if (btn(4)) this.gamepadKeys.add('KeyQ'); // LB -> Race Skill Q
    if (btn(6)) this.gamepadKeys.add('KeyF'); // LT -> Race Skill F
    if (btn(7)) this.gamepadKeys.add('KeyE'); // RT -> Race Skill E
    if (btn(11)) this.gamepadKeys.add('KeyR'); // R3 -> Race Ultimate R

    const pauseDown = btn(9);
    if (pauseDown && !this.prevGamepadPause && (this.gameState === 'PLAYING' || this.gameState === 'PAUSED')) {
      audio.unlock();
      this.togglePause();
    }
    this.prevGamepadPause = pauseDown;

    const advanceDown = btn(0) || btn(2);
    if (advanceDown && !this.prevGamepadAdvance && this.gameState === 'CUTSCENE') {
      audio.unlock();
      this.advanceDialogue();
    }
    this.prevGamepadAdvance = advanceDown;
  }

  private isDown(...codes: string[]): boolean {
    return codes.some((c) => this.keys.has(c) || this.virtualKeys.has(c) || this.gamepadKeys.has(c));
  }

  // -------------------------------------------------------------------------
  // Main Update
  // -------------------------------------------------------------------------

  private update(dt: number): void {
    this.pollGamepad();
    this.worldTime += dt;

    for (const m of this.ambientMotes) {
      m.x += m.speedX * dt;
      m.y += (m.speedY + Math.sin(this.worldTime * 2 + m.phase) * 4) * dt;
      if (m.x < -4) m.x = WORLD_W + 4;
      if (m.y < -4) m.y = WORLD_H + 4;
      if (m.y > WORLD_H + 4) m.y = -4;
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerText = null;
        this.emitHud();
      }
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
    }

    if (this.parryFlashTimer > 0) {
      this.parryFlashTimer = Math.max(0, this.parryFlashTimer - dt);
    }

    if (this.combatStreakTimer > 0) {
      this.combatStreakTimer -= dt;
      if (this.combatStreakTimer <= 0) {
        this.combatStreak = 0;
        this.nextFinisherStreak = 10;
        this.emitHud();
      }
    }

    if (this.gameState === 'TITLE_MENU') {
      const followRate = Math.min(1, dt * 4.2);
      this.menuMouseX += (this.menuTargetMouseX - this.menuMouseX) * followRate;
      this.menuMouseY += (this.menuTargetMouseY - this.menuMouseY) * followRate;
    }

    if (this.gameState !== 'PLAYING') {
      this.updateParticles(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateMagicFx(dt * 0.4);
      this.updateCombatBeams(dt * 0.4);
      this.updateParticles(dt * 0.5);
      this.updateCamera(dt);
      return;
    }

    this.elapsedSeconds += dt;
    this.updateMovingPlatforms(dt);
    this.updatePlayer(dt);
    this.updateScarf(dt);
    this.updateProjectiles(dt);
    if (!this.arenaMode) {
      this.updateEnemies(dt);
      this.updateBoss(dt);
      this.updateArenaHazards(dt);
      this.updateInteractables(dt);
      this.updateCollectibles(dt);
      this.updateCheckpoints();
      this.updatePortal(dt);
    } else {
      this.updateArenaMode(dt);
    }
    this.updateMagicFx(dt);
    this.updateCombatBeams(dt);
    this.updateParticles(dt);
    this.updateFloatingTexts(dt);
    this.updateCamera(dt);

    if (this.burstRing) {
      this.burstRing.radius += 175 * dt;
      this.burstRing.alpha -= 1.22 * dt;
      if (this.burstRing.alpha <= 0) this.burstRing = null;
    }

    this.hudSyncTimer += dt;
    if (this.hudSyncTimer >= 0.08) {
      this.hudSyncTimer = 0;
      this.emitHud();
    }
  }

  private updateArenaMode(dt: number): void {
    if (!this.arenaMode || !this.arenaMeta || !this.arenaRival) return;
    this.arenaFallbackElapsed += dt;
    if (this.arenaRivalHurtCooldown > 0) {
      this.arenaRivalHurtCooldown = Math.max(0, this.arenaRivalHurtCooldown - dt);
    }

    const r = this.arenaRival;
    r.animTime += dt;
    if (r.hurtTimer > 0) r.hurtTimer = Math.max(0, r.hurtTimer - dt);
    if (r.slashAnimTimer > 0) r.slashAnimTimer = Math.max(0, r.slashAnimTimer - dt);
    if (r.voidMarkedTimer > 0) r.voidMarkedTimer = Math.max(0, r.voidMarkedTimer - dt);
    if (r.slowTimer > 0) r.slowTimer = Math.max(0, r.slowTimer - dt);

    if (
      r.burnTimer > 0 &&
      !this.arenaEnded &&
      this.canDamageArenaTarget(
        this.arenaMeta.rivalRankId,
        this.arenaMeta.localSwordId || this.equippedSwordId
      )
    ) {
      r.burnTimer = Math.max(0, r.burnTimer - dt);
      this.arenaBurnTickTimer += dt;
      if (this.arenaBurnTickTimer >= 0.65) {
        this.arenaBurnTickTimer = 0;
        const burnHit = Math.max(4, Math.min(18, Math.round((r.burnDps || 12) * 0.45)));
        r.hp = Math.max(0, r.hp - burnHit);
        this.addFloatingText(r.x, r.y - 10, `-${burnHit} 🔥`, '#fb923c', 'damage');
        this.onArenaHitEmitCallback?.(this.arenaMeta.duelId, {
          damage: burnHit,
          knockbackX: 0,
          knockbackY: -40,
          fxKind: 'burn',
          burn: false,
          slow: false,
          seq: this.arenaHitSeq++,
        });
        if (r.hp <= 0 && !this.arenaEnded) {
          this.finishArenaMatch(this.arenaMeta.localUid, this.arenaMeta.rivalUid, 'ko');
          return;
        }
      }
    }

    if (this.arenaRivalTarget) {
      const dist = Math.hypot(this.arenaRivalTarget.x - r.x, this.arenaRivalTarget.y - r.y);
      if (dist > 84) {
        r.x = this.arenaRivalTarget.x;
        r.y = this.arenaRivalTarget.y;
      } else {
        const lerp = Math.min(1, dt * 18);
        r.x += (this.arenaRivalTarget.x - r.x) * lerp;
        r.y += (this.arenaRivalTarget.y - r.y) * lerp;
      }
    }

    for (let i = r.afterimages.length - 1; i >= 0; i--) {
      r.afterimages[i].alpha -= 4.2 * dt;
      if (r.afterimages[i].alpha <= 0) r.afterimages.splice(i, 1);
    }
    if ((r.dashTimer > 0 || r.shadowTimer > 0) && Math.random() < 0.45) {
      r.afterimages.push({
        x: r.x,
        y: r.y,
        facing: r.facing,
        alpha: 0.65,
        tint: '#f43f5e',
      });
    }

    // Check 3-minute countdown expiration -> lower HP loses; tie -> Sudden Death
    if (!this.arenaEnded && this.getArenaRemainingSeconds() <= 0) {
      const myHp = Math.round(this.player.hp);
      const oppHp = Math.round(r.hp);
      if (myHp > oppHp) {
        this.finishArenaMatch(this.arenaMeta.localUid, this.arenaMeta.rivalUid, 'timeout');
        return;
      } else if (myHp < oppHp) {
        this.finishArenaMatch(this.arenaMeta.rivalUid, this.arenaMeta.localUid, 'timeout');
        return;
      } else if (!this.arenaSuddenDeath) {
        this.arenaSuddenDeath = true;
        this.showBanner('00:00 TIE — SUDDEN DEATH! NEXT HIT WINS!', 4.0);
        audio.playSfx('aetherBurst');
      }
    }

    // Publish local fighter state smoothly (~11 Hz)
    this.arenaSyncTimer += dt;
    if (this.arenaSyncTimer >= 0.09) {
      this.arenaSyncTimer = 0;
      this.publishArenaStateNow();
    }
  }

  private spawnMagicFx(fx: Omit<MagicFxInstance, 'id' | 'elapsed'>): void {
    if (this.magicFx.length >= 96) {
      const dropIdx = this.magicFx.findIndex((item) => !item.onComplete);
      this.magicFx.splice(dropIdx >= 0 ? dropIdx : 0, 1);
    }
    this.magicFx.push({
      ...fx,
      id: this.nextEntityId++,
      elapsed: 0,
    });
  }

  private updateMagicFx(dt: number): void {
    for (let i = this.magicFx.length - 1; i >= 0; i--) {
      const fx = this.magicFx[i];
      fx.elapsed += dt;
      if (fx.followPlayer) {
        fx.x = this.player.x + this.player.w / 2;
        fx.y = this.player.y + this.player.h / 2;
      }
      if (fx.elapsed >= fx.duration) {
        const cb = fx.onComplete;
        this.magicFx.splice(i, 1);
        if (cb) cb();
      }
    }
  }

  private spawnCombatBeam(beam: Omit<CombatBeam, 'id' | 'maxLife'>): void {
    this.combatBeams.push({
      ...beam,
      id: this.nextEntityId++,
      maxLife: beam.life,
    });
  }

  private updateCombatBeams(dt: number): void {
    for (let i = this.combatBeams.length - 1; i >= 0; i--) {
      this.combatBeams[i].life -= dt;
      if (this.combatBeams[i].life <= 0) {
        this.combatBeams.splice(i, 1);
      }
    }
  }

  private updateScarf(dt: number): void {
    const p = this.player;
    const anchorX = p.x + p.w / 2 - p.facing * 2.2;
    const anchorY = p.y + 5.6;
    if (this.scarfSim) {
      const groundFloorY = this.raycastGroundY(p.x + p.w / 2, p.y + p.h - 1, 96);
      this.scarfSim.step(
        dt,
        anchorX,
        anchorY,
        p.facing,
        p.vx,
        p.vy,
        this.worldTime,
        groundFloorY
      );
      this.scarfNodes = this.scarfSim.nodes;
      return;
    }
    if (this.scarfNodes.length === 0) return;

    this.scarfNodes[0].x = anchorX;
    this.scarfNodes[0].y = anchorY;

    const windX = -p.facing * 28 - p.vx * 0.12;
    for (let i = 1; i < this.scarfNodes.length; i++) {
      const prev = this.scarfNodes[i - 1];
      const cur = this.scarfNodes[i];
      cur.x += windX * dt;
      cur.y += (Math.sin(this.worldTime * 11 + i * 1.1) * 14 + 12) * dt;

      const dx = cur.x - prev.x;
      const dy = cur.y - prev.y;
      const dist = Math.hypot(dx, dy);
      const segLen = 2.6;
      if (dist > segLen) {
        cur.x = prev.x + (dx / dist) * segLen;
        cur.y = prev.y + (dy / dist) * segLen;
      }
    }
  }

  private updateMovingPlatforms(dt: number): void {
    for (const mp of this.movingPlatforms) {
      const dist = Math.hypot(mp.endX - mp.startX, mp.endY - mp.startY);
      if (dist < 1) continue;
      const prevX = mp.x;
      const prevY = mp.y;
      mp.progress += (mp.speed / dist) * dt * mp.dir;
      if (mp.progress >= 1) {
        mp.progress = 1;
        mp.dir = -1;
      } else if (mp.progress <= 0) {
        mp.progress = 0;
        mp.dir = 1;
      }
      mp.x = mp.startX + (mp.endX - mp.startX) * mp.progress;
      mp.y = mp.startY + (mp.endY - mp.startY) * mp.progress;
      mp.dx = mp.x - prevX;
      mp.dy = mp.y - prevY;
    }
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    p.animTime += dt;

    // Recover squash & stretch smoothly via JoltLinearCurve
    const sqT = this.squashRecoveryCurve.getValue(Math.min(1, dt * 16));
    this.squashX += (1 - this.squashX) * sqT;
    this.squashY += (1 - this.squashY) * sqT;

    if (p.invulnTimer > 0) p.invulnTimer -= dt;
    if (p.hurtAnimTimer > 0) p.hurtAnimTimer -= dt;
    if (p.dashCooldown > 0) p.dashCooldown -= dt;
    if (p.castAnimTimer > 0) p.castAnimTimer -= dt;
    if (p.swordSlashTimer > 0) p.swordSlashTimer -= dt;
    if (p.swordSlashCooldown > 0) p.swordSlashCooldown -= dt;
    if (p.swordCastTimer > 0) p.swordCastTimer -= dt;
    if (p.skillGCooldown > 0) p.skillGCooldown -= dt;
    if (p.skillKCooldown > 0) p.skillKCooldown -= dt;
    if (p.skillQCooldown > 0) p.skillQCooldown = Math.max(0, p.skillQCooldown - dt);
    if (p.skillFCooldown > 0) p.skillFCooldown = Math.max(0, p.skillFCooldown - dt);
    if (p.skillECooldown > 0) p.skillECooldown = Math.max(0, p.skillECooldown - dt);
    if (p.skillRCooldown > 0) p.skillRCooldown = Math.max(0, p.skillRCooldown - dt);
    if (p.angelsGraceTimer > 0) p.angelsGraceTimer = Math.max(0, p.angelsGraceTimer - dt);
    if (p.demonicFormTimer > 0) p.demonicFormTimer = Math.max(0, p.demonicFormTimer - dt);
    if (p.balanceAuraTimer > 0) p.balanceAuraTimer = Math.max(0, p.balanceAuraTimer - dt);
    if (p.shadowDomainTimer > 0) p.shadowDomainTimer = Math.max(0, p.shadowDomainTimer - dt);
    if (this.isEffectiveOwnerGod()) {
      p.skillKCooldown = 0;
      p.skillQCooldown = 0;
      p.skillFCooldown = 0;
      p.skillECooldown = 0;
      p.skillRCooldown = 0;
    }
    if (p.comboWindowTimer > 0) {
      p.comboWindowTimer -= dt;
      if (p.comboWindowTimer <= 0) p.comboStep = 0;
    }
    if (p.leechTimer > 0) {
      p.leechTimer -= dt;
      if (!this.isEffectiveOwnerGod()) {
        p.mp = Math.max(0, p.mp - 15 * dt);
      }
      if (Math.random() < 0.35) {
        this.spawnNiagaraEmitter({
          x: p.x + p.w / 2 + (Math.random() - 0.5) * 8,
          y: p.y + p.h * 0.6,
          primaryColor: '#67e8f9',
          secondaryColor: '#a5f3fc',
          count: 1,
          speedMin: 6,
          speedMax: 16,
          upwardBias: -18,
          sizeMin: 1.7,
          sizeMax: 2.3,
          lifeMin: 0.22,
          lifeMax: 0.3,
          gravity: -6,
          drag: 2.2,
          curl: 28,
          shape: 'void_wisp',
          glow: true,
          attachPlayer: true,
        });
      }
    }
    if (p.shieldTimer > 0) {
      p.shieldTimer -= dt;
      if (p.shieldTimer <= 0 && p.shieldCharges > 0) {
        p.shieldCharges = 0;
        p.raceShieldKind = null;
        this.spawnMagicFx({
          kind: 'shield_break',
          x: p.x + p.w / 2,
          y: p.y + p.h / 2,
          w: 26,
          h: 26,
          facing: p.facing,
          duration: 0.24,
          frameCount: 3,
          followPlayer: true,
        });
      }
    } else if (p.shieldCharges <= 0 && p.raceShieldKind) {
      p.raceShieldKind = null;
    }
    if (p.powerUpTimer > 0) {
      p.powerUpTimer -= dt;
    }

    const raceProfile = this.getRaceProfile();

    const regenMultiplier = p.powerUpTimer > 0 ? 4.2 : 1;
    if (this.isEffectiveOwnerGod()) {
      p.hp = p.maxHp;
      p.mp = p.maxMp;
    } else {
      const sanctuaryMpRegen = Math.max(0, this.sanctuaryBonuses.mpRegenPerSec ?? 0);
      p.mp = Math.min(p.maxMp, p.mp + (p.mpRegenRate + sanctuaryMpRegen) * regenMultiplier * dt);
      const totalHpRegen = Math.max(0, raceProfile.hpRegenPerSec) + Math.max(0, this.sanctuaryBonuses.hpRegenPerSec ?? 0);
      if (totalHpRegen > 0 && p.hp < p.maxHp && p.hp > 0) {
        this.racePassiveRegenAccum += totalHpRegen * dt;
        if (this.racePassiveRegenAccum >= 1) {
          const healPts = Math.floor(this.racePassiveRegenAccum);
          this.racePassiveRegenAccum -= healPts;
          p.hp = Math.min(p.maxHp, p.hp + healPts);
          if (healPts >= 2 || p.angelsGraceTimer > 0 || Math.random() < 0.35) {
            this.addFloatingText(p.x + p.w / 2 - 4, p.y - 10, `+${healPts}`, '#4ade80', 'heal');
          }
        }
      }
    }

    // Active Race Ultimate Fields & Socket-Attached Niagara Aura Emitters
    const pCx = p.x + p.w / 2;
    const pCy = p.y + p.h / 2;
    const isHellAura = (this.level.phase ?? 1) === 2;
    if (this.selectedRace && this.particles.length < 220) {
      if (this.selectedRace === 'angel' && Math.random() < (p.angelsGraceTimer > 0 ? 0.65 : 0.2)) {
        const angelCols = isHellAura
          ? ['#fbbf24', '#fb923c', '#fde047', '#fed7aa']
          : ['#e0f2fe', '#fef3c7', '#fbbf24', '#fb923c'];
        const c1 = angelCols[Math.floor(Math.random() * angelCols.length)];
        this.spawnNiagaraEmitter({
          x: pCx + (Math.random() - 0.5) * 20,
          y: p.y + Math.random() * p.h,
          primaryColor: c1,
          secondaryColor: isHellAura ? '#fde047' : '#e0f2fe',
          count: 1,
          speedMin: 8,
          speedMax: 18,
          upwardBias: -24,
          sizeMin: p.angelsGraceTimer > 0 ? 1.8 : 1.4,
          sizeMax: p.angelsGraceTimer > 0 ? 2.5 : 2.0,
          lifeMin: 0.3,
          lifeMax: 0.44,
          gravity: -8,
          drag: 1.6,
          curl: 22,
          jitter: 12,
          shape: Math.random() < 0.48 ? 'feather' : 'spark',
          velocityAlign: false,
          glow: !isHellAura,
          attachPlayer: true,
        });
      } else if (this.selectedRace === 'demon') {
        const demonRate = p.demonicFormTimer > 0 ? 0.72 : 0.18 + (1 - Math.max(0, p.hp) / Math.max(1, p.maxHp)) * 0.25;
        if (Math.random() < demonRate) {
          this.spawnNiagaraEmitter({
            x: pCx + (Math.random() - 0.5) * 18,
            y: p.y + p.h - 2,
            primaryColor: Math.random() < 0.55 ? '#f43f5e' : '#f97316',
            secondaryColor: '#fde047',
            count: 1,
            speedMin: 12,
            speedMax: 26,
            upwardBias: -34,
            sizeMin: p.demonicFormTimer > 0 ? 2.0 : 1.5,
            sizeMax: p.demonicFormTimer > 0 ? 2.8 : 2.2,
            lifeMin: 0.26,
            lifeMax: 0.38,
            gravity: -16,
            drag: 1.4,
            curl: 34,
            jitter: 20,
            shape: 'ember',
            glow: false,
            attachPlayer: true,
          });
        }
      } else if (this.selectedRace === 'hybrid' && Math.random() < (p.balanceAuraTimer > 0 ? 0.54 : 0.2)) {
        const isBlue = Math.random() < 0.5;
        this.spawnNiagaraEmitter({
          x: pCx + (isBlue ? -1 : 1) * (4 + Math.random() * 8),
          y: p.y + Math.random() * p.h,
          primaryColor: isBlue ? '#38bdf8' : '#c084fc',
          secondaryColor: isBlue ? '#67e8f9' : '#e879f9',
          count: 1,
          speedMin: 10,
          speedMax: 22,
          upwardBias: -20,
          sizeMin: 1.6,
          sizeMax: 2.3,
          lifeMin: 0.28,
          lifeMax: 0.38,
          gravity: -6,
          drag: 1.8,
          curl: 26,
          jitter: 14,
          shape: Math.random() < 0.5 ? 'spark' : 'shard',
          velocityAlign: true,
          glow: !isHellAura,
          attachPlayer: true,
        });
      } else if (this.selectedRace === 'shadow' && Math.random() < (p.shadowDomainTimer > 0 ? 0.5 : 0.22)) {
        this.spawnNiagaraEmitter({
          x: pCx + (Math.random() - 0.5) * 20,
          y: p.y + p.h * (0.2 + Math.random() * 0.8),
          primaryColor: Math.random() < 0.62 ? '#9333ea' : '#e879f9',
          secondaryColor: '#c084fc',
          count: 1,
          speedMin: 8,
          speedMax: 18,
          upwardBias: -14,
          sizeMin: 1.6,
          sizeMax: 2.3,
          lifeMin: 0.3,
          lifeMax: 0.42,
          gravity: -5,
          drag: 1.5,
          curl: 30,
          jitter: 14,
          shape: 'void_wisp',
          glow: false,
          attachPlayer: true,
        });
      }
    }
    if (p.angelsGraceTimer > 0) {
      this.angelsGraceRayTimer -= dt;
      if (this.angelsGraceRayTimer <= 0) {
        this.angelsGraceRayTimer = 0.72;
        const eqSw = this.getEquippedSword();
        const rayDmg = 26 + Math.round((eqSw?.damageBonus ?? 0) * 0.42);
        let hitAny = false;
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.hypot(ecx - pCx, ecy - pCy) <= 138) {
            this.spawnMagicFx({
              kind: 'angel_holy_strike',
              x: ecx,
              y: ecy - 10,
              w: 44,
              h: 64,
              facing: ecx >= pCx ? 1 : -1,
              duration: 0.32,
              frameCount: 5,
            });
            this.damageEnemy(e, rayDmg, ecx >= pCx ? 1 : -1, true);
            hitAny = true;
            break;
          }
        }
        if (!hitAny && this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          const bx = this.boss.x + this.boss.w / 2;
          const by = this.boss.y + this.boss.h / 2;
          if (Math.hypot(bx - pCx, by - pCy) <= 155) {
            this.spawnMagicFx({
              kind: 'angel_holy_strike',
              x: bx,
              y: by - 12,
              w: 52,
              h: 70,
              facing: bx >= pCx ? 1 : -1,
              duration: 0.34,
              frameCount: 5,
            });
            this.damageBoss(rayDmg, true);
            hitAny = true;
          }
        }
        if (!hitAny && this.arenaMode && this.arenaRival && this.arenaRival.hp > 0) {
          const rx = this.arenaRival.x + 6;
          const ry = this.arenaRival.y + 7.5;
          if (Math.hypot(rx - pCx, ry - pCy) <= 155) {
            this.spawnMagicFx({
              kind: 'angel_holy_strike',
              x: rx,
              y: ry - 12,
              w: 48,
              h: 66,
              facing: rx >= pCx ? 1 : -1,
              duration: 0.32,
              frameCount: 5,
            });
            this.tryHitArenaRivalCircle(rx, ry, 28, rayDmg, true, { fxKind: 'angel_grace' });
          }
        }
      }
    }

    if (p.shadowDomainTimer > 0) {
      this.raceDomainTickTimer -= dt;
      if (this.raceDomainTickTimer <= 0) {
        this.raceDomainTickTimer = 0.45;
        const eqSw = this.getEquippedSword();
        const domainDmg = 18 + Math.round((eqSw?.damageBonus ?? 0) * 0.34);
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.hypot(ecx - p.shadowDomainX, ecy - p.shadowDomainY) <= 190) {
            e.slowTimer = Math.max(e.slowTimer ?? 0, 0.8);
            e.voidMarkedTimer = Math.max(e.voidMarkedTimer ?? 0, 0.9);
            this.spawnMagicFx({
              kind: 'shadow_strike_slash',
              x: ecx,
              y: ecy,
              w: 36,
              h: 32,
              facing: Math.random() < 0.5 ? 1 : -1,
              duration: 0.22,
              frameCount: 4,
            });
            this.damageEnemy(e, domainDmg, ecx >= p.shadowDomainX ? 1 : -1, false);
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          const bx = this.boss.x + this.boss.w / 2;
          const by = this.boss.y + this.boss.h / 2;
          if (Math.hypot(bx - p.shadowDomainX, by - p.shadowDomainY) <= 205) {
            this.boss.voidMarkedTimer = Math.max(this.boss.voidMarkedTimer ?? 0, 0.9);
            this.spawnMagicFx({
              kind: 'shadow_strike_slash',
              x: bx,
              y: by,
              w: 44,
              h: 38,
              facing: bx >= p.shadowDomainX ? 1 : -1,
              duration: 0.24,
              frameCount: 4,
            });
            this.damageBoss(domainDmg, false);
          }
        }
        if (this.arenaMode && this.arenaRival && this.arenaRival.hp > 0) {
          const rx = this.arenaRival.x + 6;
          const ry = this.arenaRival.y + 7.5;
          if (Math.hypot(rx - p.shadowDomainX, ry - p.shadowDomainY) <= 195) {
            this.spawnMagicFx({
              kind: 'shadow_strike_slash',
              x: rx,
              y: ry,
              w: 40,
              h: 34,
              facing: rx >= p.shadowDomainX ? 1 : -1,
              duration: 0.22,
              frameCount: 4,
            });
            this.tryHitArenaRivalCircle(rx, ry, 28, domainDmg, false, { slow: true, fxKind: 'shadow_domain' });
          }
        }
      }
    }

    // Shadow Dark Aura checks on Boss as well
    if (this.boss && !this.boss.defeated) {
      const bx = this.boss.x + this.boss.w / 2;
      const by = this.boss.y + this.boss.h / 2;
      if ((this.boss.voidMarkedTimer ?? 0) > 0) {
        this.boss.voidMarkedTimer = Math.max(0, (this.boss.voidMarkedTimer ?? 0) - dt);
      }
      this.boss.darkAuraExposed =
        raceProfile.darkAuraRadius > 0 &&
        Math.hypot(bx - pCx, by - pCy) <= raceProfile.darkAuraRadius + 24;
    }

    for (let i = p.afterimages.length - 1; i >= 0; i--) {
      p.afterimages[i].alpha -= 4.2 * dt;
      if (p.afterimages[i].alpha <= 0) p.afterimages.splice(i, 1);
    }

    const left = this.isDown('ArrowLeft', 'KeyA');
    const right = this.isDown('ArrowRight', 'KeyD');
    const moveDir = (right ? 1 : 0) - (left ? 1 : 0);
    if (moveDir !== 0 && p.dashTimer <= 0 && p.shadowStepTimer <= 0) {
      p.facing = moveDir as 1 | -1;
    }

    // Hero Skill H — Pure Close-Quarters Sword Combat (with crisp 140ms attack input buffering)
    if (this.attackBufferTimer > 0) {
      this.attackBufferTimer = Math.max(0, this.attackBufferTimer - dt);
    }
    const hDown = this.isDown('KeyH');
    if (hDown && !this.prevHDown) {
      this.attackBufferTimer = 0.14;
    }
    this.prevHDown = hDown;
    if (
      this.attackBufferTimer > 0 &&
      p.swordSlashCooldown <= 0 &&
      p.dashTimer <= 0 &&
      p.shadowStepTimer <= 0
    ) {
      this.attackBufferTimer = 0;
      this.performHeroSkillH();
    }

    // Hero Skill G — Dedicated Sword Wave & Elemental Skill
    const gDown = this.isDown('KeyG');
    if (gDown && !this.prevGDown) {
      this.performHeroSkillG();
    }
    this.prevGDown = gDown;

    // Hero Skill K — Void Surge & Bilateral Aether Cataclysm
    const kDown = this.isDown('KeyK');
    if (kDown && !this.prevKDown) {
      this.performHeroSkillK();
    }
    this.prevKDown = kDown;

    // Race Skills Q / F / E / R (R = Race Ultimate)
    const qDown = this.isDown('KeyQ');
    if (qDown && !this.prevQDown) {
      this.performRaceSkill('Q');
    }
    this.prevQDown = qDown;

    const fDown = this.isDown('KeyF');
    if (fDown && !this.prevFDown) {
      this.performRaceSkill('F');
    }
    this.prevFDown = fDown;

    const eDown = this.isDown('KeyE');
    if (eDown && !this.prevEDown) {
      this.performRaceSkill('E');
    }
    this.prevEDown = eDown;

    const rDown = this.isDown('KeyR');
    if (rDown && !this.prevRDown) {
      this.performRaceSkill('R');
    }
    this.prevRDown = rDown;

    if (this.oneWayDropTimer > 0) {
      this.oneWayDropTimer = Math.max(0, this.oneWayDropTimer - dt);
    }
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer = Math.max(0, this.dashBufferTimer - dt);
    }

    // Swift Dodge Dash (Left / Right Shift) with input buffering
    const shiftDown = this.isDown('ShiftLeft', 'ShiftRight');
    if (shiftDown && !this.prevShiftDown) {
      this.dashBufferTimer = 0.12;
    }
    this.prevShiftDown = shiftDown;
    if (
      this.dashBufferTimer > 0 &&
      p.dashCooldown <= 0 &&
      p.dashTimer <= 0 &&
      p.shadowStepTimer <= 0
    ) {
      this.dashBufferTimer = 0;
      this.performShiftDash(moveDir);
    }

    const jumpDown = this.isDown('Space', 'ArrowUp', 'KeyW');
    const downHeld = this.isDown('ArrowDown', 'KeyS');
    const jumpPressed = (jumpDown && !this.prevJumpDown) || this.jumpQueued;
    let droppedThroughOneWay = false;
    if (jumpPressed && p.onGround && downHeld) {
      const footTy = Math.floor((p.y + p.h + 1.5) / TILE);
      const footMinTx = Math.floor((p.x + 1) / TILE);
      const footMaxTx = Math.floor((p.x + p.w - 1) / TILE);
      let hasSolidBelow = false;
      let hasOneWayBelow = false;
      for (let tx = footMinTx; tx <= footMaxTx; tx++) {
        if (this.isSolidTile(tx, footTy)) hasSolidBelow = true;
        else if (this.isOneWayTile(tx, footTy)) hasOneWayBelow = true;
      }
      if (!hasSolidBelow && hasOneWayBelow) {
        this.oneWayDropTimer = 0.2;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.y += 2.2;
        p.vy = Math.max(p.vy, 72);
        p.jumpBuffer = 0;
        this.jumpQueued = false;
        droppedThroughOneWay = true;
        audio.playSfx('step');
      }
    }

    if (!droppedThroughOneWay) {
      if (jumpPressed) {
        p.jumpBuffer = 0.14;
        this.jumpQueued = false;
      } else if (p.jumpBuffer > 0) {
        p.jumpBuffer -= dt;
      }
    }

    if (!jumpDown && this.prevJumpDown && p.vy < -120) {
      p.vy *= 0.56;
    }
    this.prevJumpDown = jumpDown;

    if (p.onGround) {
      p.coyoteTimer = 0.11;
      p.jumpsLeft = p.maxJumps;
    } else if (p.coyoteTimer > 0) {
      p.coyoteTimer -= dt;
    }

    if (p.shadowStepTimer > 0) {
      p.shadowStepTimer -= dt;
      this.prevShadowStepActive = true;
      p.vx = p.dashDir * 420;
      p.vy = 0;
      const isDemonDash = this.selectedRace === 'demon';
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: 0.95,
        tint: isDemonDash ? '#e11d48' : '#c084fc',
      });
      if (Math.random() < 0.88) {
        const backAng = p.dashDir === 1 ? Math.PI : 0;
        this.spawnNiagaraEmitter({
          x: p.x + p.w / 2 - p.dashDir * 4,
          y: p.y + 3 + Math.random() * 10,
          primaryColor: isDemonDash ? '#f43f5e' : '#c084fc',
          secondaryColor: isDemonDash ? '#fb923c' : '#67e8f9',
          count: 1,
          speedMin: 85,
          speedMax: 160,
          angleMin: backAng - 0.22,
          angleMax: backAng + 0.22,
          upwardBias: 0,
          sizeMin: 1.8,
          sizeMax: 2.5,
          lifeMin: 0.2,
          lifeMax: 0.28,
          gravity: 0,
          drag: 3.2,
          curl: 28,
          jitter: 18,
          shape: isDemonDash ? 'ember' : 'void_wisp',
          velocityAlign: true,
          glow: !isDemonDash,
        });
      }
      this.checkShadowStepHits();
    } else {
      if (this.prevShadowStepActive) {
        this.prevShadowStepActive = false;
        if (this.selectedRace === 'demon') {
          this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 14, 120, false, { shape: 'ember', secondaryColor: '#fb923c', curl: 36 });
          this.spawnNiagaraEmitter({ x: p.x + p.w / 2, y: p.y + p.h / 2, primaryColor: '#fb923c', count: 2, speedMin: 0, speedMax: 0, upwardBias: 0, sizeMin: 4.5, sizeMax: 5.5, lifeMin: 0.24, lifeMax: 0.32, gravity: 0, shape: 'ring_pulse' });
        } else {
          this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#c084fc', 14, 115, true, { shape: 'void_wisp', secondaryColor: '#67e8f9', curl: 30 });
          this.spawnNiagaraEmitter({ x: p.x + p.w / 2, y: p.y + p.h / 2, primaryColor: '#c084fc', count: 2, speedMin: 0, speedMax: 0, upwardBias: 0, sizeMin: 4.5, sizeMax: 5.5, lifeMin: 0.24, lifeMax: 0.32, gravity: 0, shape: 'ring_pulse', glow: true });
        }
      }
      if (p.dashTimer > 0) {
        p.dashTimer -= dt;
        p.vx = p.dashDir * DASH_SPEED;
        p.vy = 0;
        const eqDashSword = this.getEquippedSword();
        const isHellDash = (this.level.phase ?? 1) === 2 || eqDashSword?.rarity === 'demon';
        p.afterimages.push({
          x: p.x,
          y: p.y,
          facing: p.facing,
          alpha: 0.85,
          tint: isHellDash ? '#fb7185' : eqDashSword?.glowColor ?? '#38bdf8',
        });
        if (Math.random() < 0.82 && this.particles.length < 220) {
          const backAng = p.dashDir === 1 ? Math.PI : 0;
          this.spawnNiagaraEmitter({
            x: p.x + p.w / 2 - p.dashDir * 5,
            y: p.y + 3 + Math.random() * 11,
            primaryColor: isHellDash ? '#fb923c' : '#67e8f9',
            secondaryColor: isHellDash ? '#f43f5e' : eqDashSword?.glowColor ?? '#38bdf8',
            count: 1,
            speedMin: 75,
            speedMax: 145,
            angleMin: backAng - 0.18,
            angleMax: backAng + 0.18,
            upwardBias: 0,
            sizeMin: 1.7,
            sizeMax: 2.3,
            lifeMin: 0.16,
            lifeMax: 0.22,
            gravity: 0,
            drag: 3.5,
            curl: 20,
            shape: 'spark',
            velocityAlign: true,
            glow: !isHellDash,
          });
        }
      } else {
        const effMaxRun = MAX_RUN_SPEED * raceProfile.speedMult;
        const effMoveAccel = MOVE_ACCEL * raceProfile.speedMult;
        const isSlashMomentum = p.swordSlashTimer > 0 && Math.abs(p.vx) > effMaxRun;
        if (isSlashMomentum) {
          // Preserve H-skill surge / iaijutsu / lunge speed instead of clamping down on frame 1!
          p.vx *= Math.pow(0.08, dt);
          if (p.onGround && Math.abs(p.vx) > 165 && Math.random() < 0.72 && this.particles.length < 200) {
            const skidSword = this.getEquippedSword();
            const skidNoGlow = skidSword?.rarity === 'demon' || (this.level.phase ?? 1) === 2;
            const backAng = p.facing === 1 ? Math.PI : 0;
            this.spawnNiagaraEmitter({
              x: p.x + p.w / 2 - p.facing * 4,
              y: p.y + p.h - 1,
              primaryColor: skidSword?.glowColor ?? (skidNoGlow ? '#fb923c' : '#fde047'),
              secondaryColor: skidNoGlow ? '#f43f5e' : '#67e8f9',
              count: 1,
              speedMin: 44,
              speedMax: 92,
              angleMin: backAng - 0.35,
              angleMax: backAng + 0.15,
              upwardBias: -24,
              sizeMin: 1.6,
              sizeMax: 2.2,
              lifeMin: 0.16,
              lifeMax: 0.22,
              gravity: 130,
              drag: 2.4,
              shape: 'spark',
              velocityAlign: true,
              glow: !skidNoGlow,
            });
          }
        } else if (moveDir !== 0) {
          p.vx += moveDir * effMoveAccel * dt;
          if (Math.abs(p.vx) > effMaxRun) {
            p.vx = moveDir * effMaxRun;
          }
        } else {
          const decel = MOVE_DECEL * dt;
          if (Math.abs(p.vx) <= decel) p.vx = 0;
          else p.vx -= Math.sign(p.vx) * decel;
        }

        // Momentary aerodynamic hang-time during aerial H-skill slashes + apex jump hang & snappy fall
        const aerialSlashHang = !p.onGround && p.swordSlashTimer > 0 && !this.airPlungeActive && p.vy > -40;
        const apexHang = !p.onGround && !aerialSlashHang && !this.airPlungeActive && jumpDown && Math.abs(p.vy) < 46;
        const gravScale = aerialSlashHang ? 0.42 : apexHang ? 0.58 : p.vy > 36 && !this.airPlungeActive ? 1.12 : 1;
        p.vy += GRAVITY * gravScale * dt;
        if (p.onWall !== 0 && !p.onGround && p.vy > WALL_SLIDE_SPEED && moveDir === p.onWall) {
          p.vy = WALL_SLIDE_SPEED;
          if (Math.random() < 0.4) {
            const wallAng = p.onWall === 1 ? Math.PI : 0;
            this.spawnNiagaraEmitter({
              x: p.onWall === 1 ? p.x + p.w : p.x,
              y: p.y + p.h * 0.6,
              primaryColor: (this.level.phase ?? 1) === 2 ? '#94a3b8' : '#e2e8f0',
              count: 1,
              speedMin: 14,
              speedMax: 24,
              angleMin: wallAng - 0.3,
              angleMax: wallAng + 0.3,
              upwardBias: -14,
              sizeMin: 1.5,
              sizeMax: 2.1,
              lifeMin: 0.2,
              lifeMax: 0.28,
              gravity: 25,
              drag: 2.0,
              shape: 'shard',
            });
          }
        } else if (aerialSlashHang && p.vy > 175) {
          p.vy = 175;
        } else if (p.vy > MAX_FALL) {
          p.vy = MAX_FALL;
        }
        if (this.airPlungeActive) {
          p.vy = Math.max(p.vy, 465);
          if (Math.random() < 0.72 && this.particles.length < 200) {
            const plungeSword = this.getEquippedSword();
            const noGlowPlunge = plungeSword?.rarity === 'demon' || (this.level.phase ?? 1) === 2;
            this.spawnNiagaraEmitter({
              x: p.x + p.w / 2 + (Math.random() - 0.5) * 8,
              y: p.y + p.h * 0.4,
              primaryColor: plungeSword?.glowColor ?? (noGlowPlunge ? '#fb923c' : '#67e8f9'),
              secondaryColor: noGlowPlunge ? '#f43f5e' : '#fde047',
              count: 1,
              speedMin: 95,
              speedMax: 150,
              angleMin: -Math.PI * 0.6,
              angleMax: -Math.PI * 0.4,
              upwardBias: -10,
              sizeMin: 1.8,
              sizeMax: 2.4,
              lifeMin: 0.14,
              lifeMax: 0.2,
              gravity: 0,
              drag: 2.4,
              shape: 'spark',
              velocityAlign: true,
              glow: !noGlowPlunge,
            });
          }
        }
      }
    }

    if (p.jumpBuffer > 0) {
      const isHellJump = (this.level.phase ?? 1) === 2;
      if (p.coyoteTimer > 0) {
        p.vy = JUMP_VEL;
        p.onGround = false;
        p.coyoteTimer = 0;
        p.jumpsLeft = p.maxJumps - 1;
        p.jumpBuffer = 0;
        this.squashX = 0.84;
        this.squashY = 1.18;
        audio.playSfx('jump');
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, isHellJump ? '#fb923c' : '#e2e8f0', 7, 60, false, { shape: 'shard', secondaryColor: isHellJump ? '#f43f5e' : '#94a3b8' });
      } else if (p.onWall !== 0) {
        p.vy = WALL_JUMP_VY;
        p.vx = -p.onWall * WALL_JUMP_VX;
        p.facing = (-p.onWall) as 1 | -1;
        p.jumpsLeft = p.maxJumps;
        p.jumpBuffer = 0;
        this.squashX = 0.85;
        this.squashY = 1.16;
        audio.playSfx('wallJump');
        this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, isHellJump ? '#fb923c' : '#7dd3fc', 8, 82, !isHellJump, { shape: 'spark' });
      } else if (p.jumpsLeft > 0) {
        p.vy = DOUBLE_JUMP_VEL;
        p.jumpsLeft--;
        p.jumpBuffer = 0;
        this.squashX = 0.84;
        this.squashY = 1.18;
        audio.playSfx('doubleJump');
        this.spawnMagicFx({
          kind: isHellJump ? 'flame_ring' : 'cyan_rune_burst',
          x: p.x + p.w / 2,
          y: p.y + p.h - 1,
          w: 24,
          h: 16,
          facing: p.facing,
          duration: 0.22,
          frameCount: 5,
        });
        this.spawnBurst(p.x + p.w / 2, p.y + p.h, isHellJump ? '#f97316' : '#38bdf8', 11, 95, !isHellJump, {
          shape: this.selectedRace === 'angel' ? 'feather' : isHellJump ? 'ember' : 'spark',
          secondaryColor: isHellJump ? '#fde047' : '#a5f3fc',
        });
        this.spawnNiagaraEmitter({
          x: p.x + p.w / 2,
          y: p.y + p.h,
          primaryColor: isHellJump ? '#fb923c' : '#67e8f9',
          count: 1,
          speedMin: 0,
          speedMax: 0,
          upwardBias: 0,
          sizeMin: 3.4,
          sizeMax: 4.0,
          lifeMin: 0.2,
          lifeMax: 0.24,
          gravity: 0,
          shape: 'ring_pulse',
          glow: !isHellJump,
        });
      }
    }

    if (p.onGround) {
      for (const mp of this.movingPlatforms) {
        if (
          p.x + p.w > mp.x &&
          p.x < mp.x + mp.w &&
          Math.abs(p.y + p.h - mp.y) <= 2.5
        ) {
          p.x += mp.dx;
          p.y += mp.dy;
          break;
        }
      }
    }

    this.wasOnGround = p.onGround;
    const speedFactor = p.leechTimer > 0 ? 0.72 : 1;
    let pullVx = 0;
    if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying && p.shadowStepTimer <= 0 && p.dashTimer <= 0) {
      if (this.boss.pullTimer > 0) {
        const pullSign = Math.sign(this.boss.x + this.boss.w / 2 - (p.x + p.w / 2));
        pullVx += pullSign * 58;
      }
      if (this.boss.suctionTimer > 0) {
        const arenaMid = (this.boss.arenaMinX + this.boss.arenaMaxX) / 2;
        const sucSign = Math.sign(arenaMid - (p.x + p.w / 2));
        pullVx += sucSign * 64;
      }
    }
    this.movePlayerX((p.vx * speedFactor + pullVx) * dt);
    this.movePlayerY(p.vy * dt);
    if (p.y < 6) {
      p.y = 6;
      if (p.vy < 0) p.vy = 0;
    }

    if (p.onGround && Math.abs(p.vx) > 25 && p.dashTimer <= 0 && p.shadowStepTimer <= 0) {
      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0) {
        this.footstepTimer = 0.19;
        audio.playSfx('step');
      }
    } else {
      this.footstepTimer = 0.04;
    }

    if (!this.wasOnGround && p.onGround) {
      if (this.airPlungeActive) {
        this.airPlungeActive = false;
        const eqSword = this.getEquippedSword();
        const isDemonSword = eqSword?.rarity === 'demon';
        const isHellWorld = (this.level.phase ?? 1) === 2;
        const cx = p.x + p.w / 2;
        const footY = p.y + p.h;
        const plungeDmg = Math.round(((p.powerUpTimer > 0 ? 42 : 30) + (eqSword?.damageBonus ?? 0) * 1.15));
        this.squashX = 1.38;
        this.squashY = 0.68;
        this.triggerShake(0.24, 3.8);
        this.triggerCamKick(0, 4.2);
        audio.playSfx('plunge');
        this.spawnMagicFx({
          kind: 'plunge_impact',
          x: cx,
          y: footY - 2,
          w: 58,
          h: 34,
          facing: p.facing,
          duration: 0.28,
          frameCount: 5,
        });
        this.spawnMagicFx({
          kind: 'ground_slash_scar',
          x: cx,
          y: footY - 1,
          w: 54,
          h: 18,
          facing: p.facing,
          duration: 0.62,
          frameCount: 4,
        });
        this.spawnMagicFx({
          kind: isDemonSword ? 'demon_shadow_eruption' : isHellWorld ? 'flame_ring' : 'golden_starburst',
          x: cx,
          y: footY - 4,
          w: 58,
          h: 36,
          facing: p.facing,
          duration: 0.28,
          frameCount: 5,
        });
        if (!isDemonSword && !isHellWorld) {
          this.spawnCombatBeam({
            kind: 'nova_ring',
            x1: cx,
            y1: footY - 2,
            x2: cx,
            y2: footY - 2,
            color: eqSword?.glowColor ?? '#38bdf8',
            accent: '#fde047',
            width: 40,
            life: 0.24,
          });
        }
        this.spawnBurst(
          cx,
          footY - 2,
          isDemonSword ? '#e11d48' : isHellWorld ? '#fb923c' : eqSword?.glowColor ?? '#38bdf8',
          14,
          145,
          !isDemonSword && !isHellWorld
        );
        this.resolveMeleeH(cx - 34, p.y - 4, 68, p.h + 10, plungeDmg, true);
      } else {
        this.squashX = 1.2;
        this.squashY = 0.82;
        audio.playSfx('land');
        this.spawnBurst(
          p.x + p.w / 2,
          p.y + p.h,
          (this.level.phase ?? 1) === 2 ? '#94a3b8' : '#cbd5e1',
          5,
          45
        );
      }
    }

    if (!this.arenaMode && this.touchesSpike(p.x + 2, p.y + 2, p.w - 4, p.h - 3)) {
      this.damagePlayer(18, p.x + p.w / 2);
      if (this.gameState === 'PLAYING' && p.hp > 0) {
        if (p.vy > -100) p.vy = -278;
        p.jumpsLeft = p.maxJumps;
      }
    }

    if (p.y > this.mapH * TILE + 24) {
      if (this.arenaMode) {
        p.x = p.checkpointX;
        p.y = p.checkpointY;
        p.vx = 0;
        p.vy = 0;
        p.jumpsLeft = p.maxJumps;
      } else {
        this.damagePlayer(25, p.x);
        if (p.hp > 0) {
          p.x = p.checkpointX;
          p.y = p.checkpointY;
          p.vx = 0;
          p.vy = 0;
          p.jumpsLeft = p.maxJumps;
        }
      }
    }
  }

  private isComboFinisherReady(): boolean {
    if (this.combatStreak < 10 || this.combatStreak < this.nextFinisherStreak) return false;
    return getComboFinisherSpec(this.getEquippedSword()) !== null;
  }

  private performHeroSkillH(): void {
    const p = this.player;
    if (p.swordSlashCooldown > 0 || p.dashTimer > 0 || p.shadowStepTimer > 0) return;

    const overdrive = p.powerUpTimer > 0;
    const sword = this.getEquippedSword();
    const choreo = getSwordChoreography(sword);

    // 10+ Streak Apex Combo Finisher — STRICTLY for swords above Mythic (immortal, divine, demon)
    const finSpec = sword && this.isComboFinisherReady() ? getComboFinisherSpec(sword) : null;
    if (sword && finSpec) {
      this.executeComboFinisher(finSpec, sword, overdrive);
      this.emitHud();
      return;
    }

    const stage = p.comboStep;
    p.comboStep = ((stage + 1) % 4) as 0 | 1 | 2 | 3;
    p.comboWindowTimer = 0.88;

    // Air Melee Strikes (Down+S -> Meteor Plunge Dive; Neutral Air -> each sword's bespoke airMove)
    if (!p.onGround) {
      if (this.isDown('ArrowDown', 'KeyS') && !this.airPlungeActive) {
        this.airPlungeActive = true;
        p.attackStyle = 'heavy_cleave';
        p.attackAnimMax = 0.34;
        p.swordSlashCooldown = (0.28 * (sword?.cooldownScale ?? 1)) / choreo.speedScale;
        p.swordSlashTimer = 0.34;
        p.vx *= 0.45;
        p.vy = 465;
        this.squashX = 0.78;
        this.squashY = 1.28;
        audio.playSfx('dash');
        audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 3, sword?.abilityKind);
        this.spawnMagicFx({
          kind: sword?.rarity === 'demon' ? 'demon_reaper_scythe' : sword?.element === 'inferno' ? 'crimson_slash' : 'sword_slash',
          x: p.x + p.w / 2,
          y: p.y + p.h / 2 + 8,
          w: 34,
          h: 36,
          facing: p.facing,
          duration: 0.26,
          frameCount: 4,
          tint: sword?.glowColor,
          accentTint: sword?.accentColor,
        });
        this.emitHud();
        return;
      }

      this.executeMeleeStyle(choreo.airMove, choreo, stage, sword, overdrive, true);
      this.emitHud();
      return;
    }

    // Ground 4-Stage Bespoke Sword Choreography (unique per sword ID across all 76 swords!)
    const style = choreo.groundCombo[stage];
    this.executeMeleeStyle(style, choreo, stage, sword, overdrive, false);
    this.emitHud();
  }

  private executeComboFinisher(
    finSpec: ComboFinisherSpec,
    sword: SwordDef,
    overdrive: boolean
  ): void {
    const p = this.player;
    const isDemonSword = sword.rarity === 'demon';
    const isHellLevel = (this.level.phase ?? 1) === 2;
    const noWhite = isDemonSword || isHellLevel;

    // Consume readiness and re-prime after +6 more streak hits (while keeping streak >= 10)
    this.nextFinisherStreak = this.combatStreak + 6;
    this.activeFinisherPose = finSpec.pose;

    p.attackStyle = 'combo_finisher';
    p.attackAnimMax = 0.48;
    p.swordSlashTimer = 0.48;
    p.swordSlashCooldown = 0.34;
    p.invulnTimer = Math.max(p.invulnTimer, 0.46);
    p.comboStep = 3;
    p.comboWindowTimer = 1.35;
    this.combatStreakTimer = Math.max(this.combatStreakTimer, 3.6);

    // Spawn 3 volumetric Hero afterimages along surge start
    for (let i = 0; i < 3; i++) {
      p.afterimages.push({
        x: p.x - p.facing * i * 7,
        y: p.y,
        facing: p.facing,
        alpha: 0.95 - i * 0.18,
        tint: finSpec.primaryColor,
      });
    }

    // Bespoke surge kinematics
    p.vx = p.facing * finSpec.dashPx;
    if (finSpec.liftVy !== 0) {
      p.vy = finSpec.liftVy;
      p.onGround = false;
    }
    this.squashX = finSpec.pose === 'blitz_barrage' ? 1.38 : 0.82;
    this.squashY = finSpec.pose === 'blitz_barrage' ? 0.72 : 1.28;

    audio.playComboFinisher(sword.rarity, sword.abilityKind);
    this.hitstopTimer = Math.max(this.hitstopTimer, 0.055);
    this.triggerShake(0.28, 4.6);
    this.triggerCamKick(p.facing * 5.0, -1.6);

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const zoneCenterX = finSpec.surround ? cx : cx + p.facing * (finSpec.rangeW * 0.38);

    // 1. Bespoke 2.5D Finisher VFX anchored on strike zone
    this.spawnMagicFx({
      kind: finSpec.fxKind,
      x: zoneCenterX,
      y: cy - 2,
      w: Math.max(116, finSpec.rangeW * 0.94),
      h: Math.max(66, finSpec.rangeH * 1.12),
      facing: p.facing,
      duration: 0.48,
      frameCount: 6,
      tint: finSpec.primaryColor,
      accentTint: finSpec.accentColor,
    });

    // 2. CombatBeam Storm tailored to each sword's beamMode (strictly noWhite core when Demon/Hell)
    const darkCore = noWhite ? '#05010a' : undefined;
    const beamCnt = Math.max(3, finSpec.pillarCount);
    const span = finSpec.rangeW * 0.92;

    if (finSpec.beamMode === 'sky_pillars') {
      for (let i = 0; i < beamCnt; i++) {
        const frac = beamCnt === 1 ? 0.5 : i / (beamCnt - 1);
        const bx = zoneCenterX - span * 0.46 + frac * span * 0.92;
        this.spawnCombatBeam({
          kind: 'sky_beam',
          x1: bx,
          y1: cy - 155,
          x2: bx,
          y2: cy + 16,
          color: i % 2 === 0 ? finSpec.primaryColor : finSpec.accentColor,
          accent: finSpec.accentColor,
          coreColor: darkCore,
          width: i === Math.floor(beamCnt / 2) ? 16 : 9,
          life: 0.44,
        });
      }
    } else if (finSpec.beamMode === 'meteor_rain') {
      for (let i = 0; i < beamCnt; i++) {
        const frac = beamCnt === 1 ? 0.5 : i / (beamCnt - 1);
        const bx = zoneCenterX - span * 0.45 + frac * span * 0.9;
        this.spawnCombatBeam({
          kind: 'meteor',
          x1: bx - p.facing * 42,
          y1: cy - 118 - (i % 2) * 16,
          x2: bx,
          y2: cy + 12,
          color: i % 2 === 0 ? finSpec.primaryColor : finSpec.accentColor,
          accent: finSpec.accentColor,
          coreColor: darkCore,
          width: 4.2,
          life: 0.38,
        });
      }
    } else if (finSpec.beamMode === 'lightning_cage') {
      for (let i = 0; i < beamCnt; i++) {
        const frac = beamCnt === 1 ? 0.5 : i / (beamCnt - 1);
        const bx = zoneCenterX - span * 0.44 + frac * span * 0.88;
        this.spawnCombatBeam({
          kind: 'lightning',
          x1: bx + (i % 2 === 0 ? -24 : 24),
          y1: cy - 108,
          x2: bx,
          y2: cy + 14,
          color: i % 2 === 0 ? finSpec.primaryColor : finSpec.accentColor,
          accent: finSpec.accentColor,
          coreColor: darkCore,
          width: 4.6,
          life: 0.36,
        });
      }
    } else if (finSpec.beamMode === 'horizontal_laser') {
      for (let row = -1; row <= 1; row++) {
        this.spawnCombatBeam({
          kind: 'lightning',
          x1: cx - p.facing * 12,
          y1: cy + row * 10,
          x2: cx + p.facing * (finSpec.rangeW * 0.96),
          y2: cy + row * 7,
          color: row === 0 ? finSpec.accentColor : finSpec.primaryColor,
          accent: finSpec.accentColor,
          coreColor: darkCore,
          width: row === 0 ? 7.2 : 4.2,
          life: 0.4,
        });
      }
    } else if (finSpec.beamMode === 'vortex_implode') {
      this.spawnCombatBeam({
        kind: 'vortex_pull',
        x1: zoneCenterX,
        y1: cy,
        x2: zoneCenterX,
        y2: cy,
        color: finSpec.primaryColor,
        accent: finSpec.accentColor,
        coreColor: darkCore,
        width: Math.max(54, finSpec.rangeW * 0.52),
        life: 0.46,
      });
      for (let k = -1; k <= 1; k += 2) {
        this.spawnCombatBeam({
          kind: 'echo_slash',
          x1: zoneCenterX + k * 24,
          y1: cy - 4,
          x2: zoneCenterX + k * 24,
          y2: cy - 4,
          color: finSpec.accentColor,
          accent: finSpec.primaryColor,
          coreColor: darkCore,
          width: 30,
          life: 0.38,
        });
      }
    } else {
      // 'echo_grid'
      for (let i = 0; i < beamCnt; i++) {
        const frac = beamCnt === 1 ? 0.5 : i / (beamCnt - 1);
        const bx = zoneCenterX - span * 0.42 + frac * span * 0.84;
        const by = cy + (i % 2 === 0 ? -9 : 7);
        this.spawnCombatBeam({
          kind: 'echo_slash',
          x1: bx,
          y1: by,
          x2: bx,
          y2: by,
          color: i % 2 === 0 ? finSpec.primaryColor : finSpec.accentColor,
          accent: finSpec.accentColor,
          coreColor: darkCore,
          width: 32,
          life: 0.38,
        });
      }
    }

    this.spawnCombatBeam({
      kind: 'nova_ring',
      x1: zoneCenterX,
      y1: cy + 8,
      x2: zoneCenterX,
      y2: cy + 8,
      color: finSpec.primaryColor,
      accent: finSpec.accentColor,
      coreColor: darkCore,
      width: Math.max(56, finSpec.rangeW * 0.55),
      life: 0.44,
    });

    this.spawnBurst(zoneCenterX, cy, finSpec.primaryColor, 20, 210, !noWhite);
    this.spawnBurst(zoneCenterX, cy - 6, finSpec.accentColor, 14, 175, !noWhite);

    // 3. Massive Finisher Damage Resolve
    const finDmg = Math.round(((overdrive ? 36 : 28) + sword.damageBonus * 1.35) * finSpec.dmgMult);
    const hitX = finSpec.surround
      ? cx - finSpec.rangeW * 0.5
      : p.facing === 1
      ? p.x - 10
      : p.x + p.w + 10 - finSpec.rangeW;
    const hitY = p.y + p.h * 0.5 - finSpec.rangeH * 0.55;
    this.resolveMeleeH(
      hitX,
      hitY,
      finSpec.rangeW,
      finSpec.rangeH,
      finDmg,
      true,
      finSpec.execStyle,
      finSpec.pullStrength
    );

    if (finSpec.healHp && finSpec.healHp > 0 && p.hp < p.maxHp) {
      p.hp = Math.min(p.maxHp, p.hp + finSpec.healHp);
      this.addFloatingText(p.x, p.y - 10, `+${finSpec.healHp} HP`, '#4ade80', 'heal');
    }
    p.mp = Math.min(p.maxMp, p.mp + 18);
    this.addFloatingText(p.x - 18, p.y - 20, `★ ${finSpec.name} ★`, finSpec.accentColor, 'power');
  }

  private executeMeleeStyle(
    style: import('./types').SwordAttackStyle,
    choreo: SwordChoreographyProfile,
    stage: 0 | 1 | 2 | 3,
    sword: SwordDef | null,
    overdrive: boolean,
    isAir: boolean
  ): void {
    const p = this.player;
    const dmgBonus = sword?.damageBonus ?? 0;
    const reachBonus = sword?.reachBonus ?? 0;
    const cdScale = (sword?.cooldownScale ?? 1) / choreo.speedScale;
    const kind = sword?.abilityKind ?? 'none';
    const hasAbility = kind !== 'none';
    const isDemonSword = sword?.rarity === 'demon';
    const isHellLevel = (this.level.phase ?? 1) === 2;
    const noWhite = isDemonSword || isHellLevel;
    const isGodTier = sword?.rarity === 'immortal' || sword?.rarity === 'divine' || isDemonSword;
    const slashTint = isDemonSword ? (sword?.glowColor ?? '#a855f7') : (sword?.glowColor ?? '#cbd5e1');
    const accentTint = isDemonSword
      ? (sword?.accentColor ?? '#f43f5e')
      : isHellLevel
      ? (sword?.accentColor === '#ffffff' ? '#fb923c' : sword?.accentColor ?? '#fb923c')
      : (sword?.accentColor ?? sword?.primaryColor ?? '#ffffff');

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const stageDmgMult = stage === 3 ? 1.35 : stage === 2 ? 1.15 : stage === 1 ? 1.05 : 0.92;
    const baseDmg = Math.round(((overdrive ? 31 : 23) + dmgBonus * (stage === 3 ? 1.32 : 1.0)) * stageDmgMult);
    const lungeScale = choreo.lungeScale;

    const animDur =
      style === 'heavy_cleave' || style === 'earthshaker_slam' || style === 'sky_drop_verdict'
        ? 0.32
        : style === 'spin_whirl' || style === 'air_spin' || style === 'acrobatic_flip'
        ? 0.29
        : style === 'belly_impale' || style === 'corkscrew_pierce' || style === 'reaper_hook'
        ? 0.28
        : style === 'fencing_flurry' || style === 'cross_x_rend'
        ? 0.25
        : style === 'horizontal_iaijutsu' || style === 'blink_ambush'
        ? 0.24
        : 0.22;

    p.attackStyle = style;
    p.attackAnimMax = animDur;
    p.swordSlashTimer = animDur;
    p.swordSlashCooldown = Math.max(0.11, (animDur - 0.04) * (overdrive ? 0.78 : 1) * cdScale);

    // Kinetic Hero Afterimage on high-velocity or stage 2/3 combo moves for ALL 76 swords
    if (
      stage >= 2 ||
      style === 'horizontal_iaijutsu' ||
      style === 'corkscrew_pierce' ||
      style === 'belly_impale' ||
      style === 'blink_ambush' ||
      style === 'acrobatic_flip' ||
      style === 'backstep_fang' ||
      style === 'spin_whirl' ||
      style === 'air_spin' ||
      style === 'upper_leap'
    ) {
      p.afterimages.push({
        x: p.x,
        y: p.y,
        facing: p.facing,
        alpha: stage === 3 ? 0.88 : 0.72,
        tint: slashTint,
      });
    }

    // Combo Stage 2 & 3 Escalation Shockwave Ring / Echo Slash across all combos
    if (stage >= 2) {
      this.spawnCombatBeam({
        kind: stage === 3 ? 'nova_ring' : 'echo_slash',
        x1: cx + p.facing * 18,
        y1: cy + (stage === 3 ? 6 : 0),
        x2: cx + p.facing * 18,
        y2: cy + (stage === 3 ? 6 : 0),
        color: slashTint,
        accent: accentTint,
        coreColor: noWhite ? '#05010a' : undefined,
        width: stage === 3 ? 32 + reachBonus * 0.45 : 22 + reachBonus * 0.35,
        life: 0.24,
      });
    }

    const execMode: 'bisect' | 'impale' | 'uppercut' | undefined =
      style === 'belly_impale' || style === 'corkscrew_pierce' || style === 'fencing_flurry' || style === 'aerial_skewer'
        ? 'impale'
        : style === 'upper_leap' || style === 'rising_backhand'
        ? 'uppercut'
        : stage === 3 || style === 'heavy_cleave' || style === 'earthshaker_slam' || style === 'sky_drop_verdict' || style === 'cross_x_rend' || style === 'horizontal_iaijutsu'
        ? 'bisect'
        : undefined;

    if (style === 'spin_whirl' || style === 'air_spin') {
      if (isAir) p.vy = Math.min(p.vy, -110);
      else p.vx += p.facing * 72 * lungeScale;
      this.squashX = 1.26;
      this.squashY = 0.8;
      audio.playSfx('spinSlash');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'spin_whirl', x: cx, y: cy, w: 58 + reachBonus, h: 38, facing: p.facing, duration: 0.27, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx, cy, isDemonSword ? '#9f1239' : accentTint, hasAbility ? 13 : 8, 145, !noWhite);
      this.resolveMeleeH(p.x - 24 - reachBonus * 0.55, p.y - 8, p.w + 48 + reachBonus * 1.1, 30, baseDmg, true, 'bisect');
    } else if (style === 'acrobatic_flip') {
      p.vy = isAir ? Math.min(p.vy, -125) : -170;
      p.vx += p.facing * 108 * lungeScale;
      p.onGround = false;
      this.squashX = 0.88;
      this.squashY = 1.2;
      audio.playSfx('jump');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_reaper_scythe' : 'sword_slash', x: cx + p.facing * 10, y: cy - 3, w: 48 + reachBonus, h: 40, facing: p.facing, duration: 0.26, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx, cy, slashTint, 11, 138, !noWhite);
      const hitW = 46 + reachBonus;
      const hitX = p.facing === 1 ? p.x - 4 : p.x + p.w + 4 - hitW;
      this.resolveMeleeH(hitX, p.y - 12, hitW, 36, baseDmg, hasAbility || isGodTier, execMode);
    } else if (style === 'horizontal_iaijutsu') {
      p.vx = p.facing * (275 * lungeScale);
      if (isAir) p.vy = Math.min(p.vy, -25);
      p.invulnTimer = Math.max(p.invulnTimer, 0.14);
      this.squashX = 1.34;
      this.squashY = 0.74;
      audio.playSfx('dash');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 3, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'iaijutsu_flash', x: cx + p.facing * 26, y: cy, w: 72 + reachBonus, h: 26, facing: p.facing, duration: 0.25, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 24, cy, isDemonSword ? '#fb923c' : slashTint, 13, 165, !noWhite);
      const hitW = 68 + reachBonus;
      const hitX = p.facing === 1 ? p.x - 2 : p.x + p.w + 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 6, hitW, 26, Math.round(baseDmg * 1.12), true, 'bisect');
    } else if (style === 'fencing_flurry') {
      p.vx += p.facing * (78 * lungeScale);
      if (isAir) p.vy = Math.min(p.vy, -45);
      this.squashX = 1.24;
      this.squashY = 0.82;
      audio.playSfx('impale');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 1, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'fencing_needles', x: cx + p.facing * 22, y: cy, w: 56 + reachBonus, h: 28, facing: p.facing, duration: 0.23, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 22, cy, accentTint, 11, 150, !noWhite);
      const hitW = 54 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 6, hitW, 26, Math.round(baseDmg * 1.08), hasAbility || stage === 3, 'impale');
    } else if (style === 'corkscrew_pierce') {
      p.vx = p.facing * (245 * lungeScale);
      if (isAir) p.vy = Math.min(p.vy, 10);
      this.squashX = 1.35;
      this.squashY = 0.76;
      audio.playSfx('impale');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 2, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'corkscrew_spiral', x: cx + p.facing * 22, y: cy, w: 62 + reachBonus, h: 26, facing: p.facing, duration: 0.26, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 20, cy, slashTint, 12, 155, !noWhite);
      const hitW = 58 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 6, hitW, 26, Math.round(baseDmg * 1.15), true, 'impale');
    } else if (style === 'belly_impale') {
      p.vx = p.facing * (235 * lungeScale);
      this.squashX = 1.32;
      this.squashY = 0.78;
      audio.playSfx('impale');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 3, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'impale_thrust', x: cx + p.facing * 20, y: cy + 1, w: 64 + reachBonus, h: 28, facing: p.facing, duration: 0.28, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 22, cy + 1, isDemonSword ? '#e11d48' : slashTint, hasAbility ? 16 : 10, 170, !noWhite);
      this.triggerShake(0.14, 2.8);
      const hitW = 60 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 6, hitW, 26, Math.round(baseDmg * 1.18), true, 'impale');
    } else if (style === 'heavy_cleave' || style === 'earthshaker_slam' || style === 'sky_drop_verdict') {
      if (style === 'earthshaker_slam') {
        p.vx += p.facing * (85 * lungeScale);
        p.vy = isAir ? 310 : -115;
        this.spawnMagicFx({ kind: 'earthshaker_quake', x: cx + p.facing * 22, y: p.y + p.h - 2, w: 62 + reachBonus, h: 30, facing: p.facing, duration: 0.35, frameCount: 4, tint: slashTint, accentTint });
      } else if (style === 'sky_drop_verdict') {
        p.vx += p.facing * (72 * lungeScale);
        p.vy = isAir ? 220 : -85;
      } else {
        p.vx += p.facing * (92 * lungeScale);
      }
      this.squashX = 1.28;
      this.squashY = 0.74;
      audio.playSfx('bisect');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 3, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'bisect_cut', x: cx + p.facing * 22, y: cy - 2, w: 60 + reachBonus, h: 42, facing: p.facing, duration: 0.28, frameCount: 4, tint: slashTint, accentTint });
      this.spawnMagicFx({ kind: 'ground_slash_scar', x: cx + p.facing * 22, y: p.y + p.h - 1, w: 52 + reachBonus * 0.5, h: 16, facing: p.facing, duration: 0.68, frameCount: 4, tint: slashTint, accentTint });
      this.triggerShake(0.16, 3.2);
      this.spawnBurst(cx + p.facing * 18, cy - 1, isDemonSword ? '#9f1239' : slashTint, hasAbility ? 17 : 11, 175, !noWhite);
      const hitW = 54 + reachBonus;
      const hitX = p.facing === 1 ? p.x - 4 : p.x + p.w + 4 - hitW;
      this.resolveMeleeH(hitX, p.y - 16, hitW, 40, Math.round(baseDmg * 1.15), true, 'bisect');
    } else if (style === 'cross_x_rend') {
      p.vx += p.facing * (98 * lungeScale);
      if (isAir) p.vy = Math.min(p.vy, -65);
      this.squashX = 1.24;
      this.squashY = 0.82;
      audio.playSfx('bisect');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'x_cross_cut', x: cx + p.facing * 18, y: cy, w: 56 + reachBonus, h: 38, facing: p.facing, duration: 0.27, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 16, cy, accentTint, 13, 152, !noWhite);
      const hitW = 48 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 1 : p.x + p.w - 1 - hitW;
      this.resolveMeleeH(hitX, p.y - 12, hitW, 34, Math.round(baseDmg * 1.1), true, 'bisect');
    } else if (style === 'reaper_hook') {
      p.vx += p.facing * (52 * lungeScale);
      this.squashX = 1.22;
      this.squashY = 0.84;
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_reaper_scythe' : 'crimson_slash', x: cx + p.facing * 20, y: cy, w: 56 + reachBonus, h: 36, facing: p.facing, duration: 0.26, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 22, cy, slashTint, 12, 138, !noWhite);
      const hitW = 56 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 8, hitW, 30, baseDmg, hasAbility || isGodTier, execMode, choreo.pullStrength ?? 78);
    } else if (style === 'blink_ambush') {
      // Short shadow/astral blink right behind nearest enemy ahead!
      const ahead = this.enemies.find(
        (e) =>
          !e.dead &&
          (e.deathTimer ?? 0) <= 0 &&
          Math.abs(e.y + e.h / 2 - cy) < 42 &&
          (p.facing === 1 ? e.x > p.x && e.x - p.x < 105 : e.x < p.x && p.x - e.x < 105)
      );
      this.spawnMagicFx({ kind: 'blink_rift', x: cx, y: cy, w: 30, h: 36, facing: p.facing, duration: 0.27, frameCount: 4, tint: slashTint, accentTint });
      if (ahead) {
        const destX = p.facing === 1 ? ahead.x + ahead.w + 4 : ahead.x - p.w - 4;
        const tx0 = Math.floor(destX / TILE);
        const tx1 = Math.floor((destX + p.w - 1) / TILE);
        const ty0 = Math.floor(p.y / TILE);
        const ty1 = Math.floor((p.y + p.h - 1) / TILE);
        let blocked = destX < 8;
        for (let ty = ty0; ty <= ty1 && !blocked; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            if (this.isSolidTile(tx, ty)) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          p.x = destX;
          p.facing = (p.facing === 1 ? -1 : 1) as 1 | -1;
        }
      } else {
        p.vx = p.facing * (215 * lungeScale);
      }
      p.invulnTimer = Math.max(p.invulnTimer, 0.16);
      this.squashX = 1.28;
      this.squashY = 0.8;
      audio.playSfx('shadowStep');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      const newCx = p.x + p.w / 2;
      this.spawnMagicFx({ kind: 'x_cross_cut', x: newCx + p.facing * 14, y: cy, w: 48 + reachBonus, h: 36, facing: p.facing, duration: 0.25, frameCount: 4, tint: slashTint, accentTint });
      const hitW = 48 + reachBonus;
      const hitX = p.facing === 1 ? p.x : p.x + p.w - hitW;
      this.resolveMeleeH(hitX, p.y - 10, hitW, 30, Math.round(baseDmg * 1.12), true, execMode);
    } else if (style === 'backstep_fang') {
      p.vx = -p.facing * (135 * lungeScale);
      p.vy = isAir ? Math.min(p.vy, -85) : -85;
      p.onGround = false;
      this.squashX = 0.88;
      this.squashY = 1.18;
      audio.playSfx('dash');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_abyss_slash' : 'sword_slash', x: cx + p.facing * 18, y: cy - 2, w: 50 + reachBonus, h: 32, facing: p.facing, duration: 0.24, frameCount: 4, tint: slashTint, accentTint });
      const hitW = 50 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 8, hitW, 28, baseDmg, hasAbility, execMode);
    } else if (style === 'upper_leap' || style === 'rising_backhand') {
      if (style === 'upper_leap') {
        p.vx += p.facing * (68 * lungeScale);
        p.vy = -195;
        p.onGround = false;
        this.squashX = 0.84;
        this.squashY = 1.24;
        audio.playSfx('jump');
        this.spawnMagicFx({ kind: 'ground_slash_scar', x: cx, y: p.y + p.h - 1, w: 34, h: 12, facing: p.facing, duration: 0.45, frameCount: 4, tint: slashTint, accentTint });
      } else {
        p.vx += p.facing * (64 * lungeScale);
        this.squashX = 1.15;
        this.squashY = 0.88;
      }
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', 1, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_reaper_scythe' : 'sword_slash', x: cx + p.facing * 16, y: cy - 5, w: 46 + reachBonus, h: 36, facing: p.facing, duration: 0.25, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 14, cy - 4, slashTint, 10, 128, !noWhite);
      const hitW = 44 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 14, hitW, 34, baseDmg, hasAbility, 'uppercut');
    } else if (style === 'polearm_sweep') {
      p.vx += p.facing * (84 * lungeScale);
      this.squashX = 1.24;
      this.squashY = 0.84;
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_abyss_slash' : 'crimson_slash', x: cx + p.facing * 22, y: cy, w: 60 + reachBonus, h: 30, facing: p.facing, duration: 0.25, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 20, cy, slashTint, 11, 134, !noWhite);
      const hitW = 58 + reachBonus;
      const hitX = p.facing === 1 ? p.x : p.x + p.w - hitW;
      this.resolveMeleeH(hitX, p.y - 6, hitW, 26, baseDmg, hasAbility || isGodTier, execMode);
    } else if (style === 'aerial_skewer') {
      p.vx = p.facing * (195 * lungeScale);
      p.vy = 165;
      this.squashX = 1.25;
      this.squashY = 0.82;
      audio.playSfx('impale');
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: 'impale_thrust', x: cx + p.facing * 16, y: cy + 6, w: 54 + reachBonus, h: 28, facing: p.facing, duration: 0.25, frameCount: 4, tint: slashTint, accentTint });
      const hitW = 50 + reachBonus;
      const hitX = p.facing === 1 ? p.x : p.x + p.w - hitW;
      this.resolveMeleeH(hitX, p.y - 4, hitW, 34, baseDmg, true, 'impale');
    } else {
      // 'slash_sweep' & 'aerial_crescent'
      p.vx += p.facing * (60 * lungeScale);
      if (isAir) p.vy = Math.min(p.vy, -85);
      this.squashX = 1.18;
      this.squashY = 0.88;
      audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', stage, sword?.abilityKind);
      this.spawnMagicFx({ kind: isDemonSword ? 'demon_abyss_slash' : sword?.element === 'inferno' ? 'crimson_slash' : 'sword_slash', x: cx + p.facing * 15, y: cy - 1, w: 44 + reachBonus, h: 34, facing: p.facing, duration: 0.23, frameCount: 4, tint: slashTint, accentTint });
      this.spawnBurst(cx + p.facing * 13, cy - 1, isDemonSword ? '#9f1239' : slashTint, hasAbility ? 11 : 7, 125, !noWhite);
      const hitW = 42 + reachBonus;
      const hitX = p.facing === 1 ? p.x + 2 : p.x + p.w - 2 - hitW;
      this.resolveMeleeH(hitX, p.y - 8, hitW, 28, baseDmg, hasAbility && (overdrive || isGodTier), execMode);
    }
  }

  private performHeroSkillG(): void {
    const p = this.player;
    if (p.skillGCooldown > 0 || p.dashTimer > 0 || p.shadowStepTimer > 0) return;

    const overdrive = p.powerUpTimer > 0;
    const sword = this.getEquippedSword();
    const dmgBonus = sword?.damageBonus ?? 0;
    const cdScale = sword?.cooldownScale ?? 1;
    const kind = sword?.abilityKind ?? 'none';
    const hasAbility = kind !== 'none';
    const isDemonSword = sword?.rarity === 'demon';
    const isHellLevel = (this.level.phase ?? 1) === 2;
    const isGodTier = sword?.rarity === 'immortal' || sword?.rarity === 'divine' || isDemonSword;
    const isApexTier = sword?.rarity === 'divine' || isDemonSword;
    const slashTint = isDemonSword ? (sword?.glowColor ?? '#a855f7') : (sword?.glowColor ?? '#cbd5e1');
    const accentTint = isDemonSword
      ? (sword?.accentColor ?? '#f43f5e')
      : isHellLevel
      ? (sword?.accentColor === '#ffffff' ? '#fb923c' : sword?.accentColor ?? '#fb923c')
      : (sword?.accentColor ?? sword?.primaryColor ?? '#ffffff');

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;

    const gStage = p.gCastCount;
    p.gCastCount = (gStage + 1) % 3;
    p.skillGCooldown = (overdrive ? 0.2 : 0.28) * cdScale;
    p.swordCastTimer = 0.22;
    if (p.swordSlashTimer <= 0) {
      p.attackStyle = 'wave_cast';
      p.attackAnimMax = 0.22;
    }

    const projSpeed =
      kind === 'demon_helllord_dominion'
        ? 410
        : kind === 'divine_azure_spear'
        ? 500
        : kind === 'demon_crimson_cataclysm' || kind === 'demon_abyssal_cleave'
        ? 395
        : kind === 'demon_violet_tempest'
        ? 380
        : kind === 'demon_obsidian_devour'
        ? 325
        : kind === 'divine_solar_edict' || kind === 'divine_heavenly_nova'
        ? 375
        : kind === 'glacier_pierce' ||
          kind === 'volt_spear' ||
          kind === 'omnipotent_beam' ||
          kind === 'absolution_judgement'
        ? 390
        : kind === 'valkyrie_blitz' ||
          kind === 'feather_volley' ||
          kind === 'starlight_rain' ||
          kind === 'divine_seraph_tempest'
        ? 355
        : kind === 'gravity_slam' ||
          kind === 'maelstrom_pull' ||
          kind === 'void_maelstrom' ||
          kind === 'genesis_supernova'
        ? 265
        : isApexTier
        ? 335
        : 300;

    const isTopDemonSword = kind === 'demon_helllord_dominion';
    const isColossalDemonWave = isTopDemonSword && gStage === 2;

    const projPierce = isColossalDemonWave || kind === 'demon_violet_tempest'
      ? 99
      : kind === 'divine_azure_spear'
      ? 9
      : isDemonSword
      ? 5
      : sword?.rarity === 'divine' ||
        kind === 'omnipotent_beam' ||
        kind === 'absolution_judgement' ||
        kind === 'glacier_pierce' ||
        kind === 'volt_spear'
      ? 6
      : isGodTier
      ? 5
      : sword?.rarity === 'mythic'
      ? 4
      : hasAbility
      ? 3
      : 2;

    const demonProjW = isColossalDemonWave ? 56 : isDemonSword ? 21 : 16;
    const demonProjH = isColossalDemonWave ? 72 : isDemonSword ? 23 : 16;
    const demonProjLife = isColossalDemonWave
      ? 0.95
      : kind === 'demon_violet_tempest'
      ? 0.84
      : isDemonSword
      ? 0.56
      : 0.62;

    const projHoming =
      kind === 'divine_ivory_sanctum'
        ? 280
        : kind === 'spectral_barrage' ||
          kind === 'soul_harvest' ||
          kind === 'starlight_rain' ||
          kind === 'seraph_choir' ||
          kind === 'divine_heavenly_nova'
        ? 240
        : kind === 'aurora_prism' ||
          kind === 'feather_volley' ||
          kind === 'divine_seraph_tempest'
        ? 175
        : 0;

    const isBoomerang = kind === 'demon_violet_tempest';
    const isChainTether = kind === 'demon_abyssal_cleave';
    const isPrismSplit = kind === 'divine_astral_bastion';
    const hoverSpinDur = kind === 'divine_seraph_tempest' ? 0.36 : 0;

    this.squashX = 1.15;
    this.squashY = 0.88;
    audio.playSfx('waveCast');
    audio.playSwordSwing(sword?.rarity ?? 'common', sword?.element ?? 'none', gStage as 0 | 1 | 2, sword?.abilityKind);

    this.spawnBurst(
      cx + p.facing * 12,
      cy,
      isDemonSword ? '#9f1239' : slashTint,
      hasAbility ? (isColossalDemonWave ? 20 : 12) : 6,
      hasAbility ? (isColossalDemonWave ? 180 : 132) : 92,
      !isDemonSword && !isHellLevel,
      {
        palette: isDemonSword
          ? ['#fde047', '#fb923c', '#f43f5e', '#e11d48', '#a855f7']
          : [slashTint, accentTint, '#fde047', '#67e8f9', '#e879f9'],
        shape: isDemonSword ? 'ember' : 'ribbon_arc',
        curl: 28,
      }
    );

    this.spawnMagicFx({
      kind: 'wave_launch',
      x: cx + p.facing * 12,
      y: cy,
      w: isColossalDemonWave ? 52 : gStage === 2 ? 34 : 26,
      h: isColossalDemonWave ? 56 : gStage === 2 ? 34 : 26,
      facing: p.facing,
      duration: gStage === 2 ? 0.24 : 0.19,
      frameCount: 4,
      tint: isDemonSword ? '#e11d48' : slashTint,
      accentTint,
    });

    if (!hasAbility) {
      // Starter/Common/Uncommon swords fire 3-stage steel/leaf crescent waves on G!
      const baseDmg = Math.round((overdrive ? 24 : 18) + dmgBonus);
      if (gStage === 0) {
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 12,
          y: cy - 8,
          w: 16,
          h: 16,
          vx: p.facing * 315,
          vy: 0,
          damage: baseDmg,
          life: 0.48,
          pierce: 2,
          homing: 0,
          tint: slashTint,
          accentTint,
          swordAbility: 'none',
          bladeShape: sword?.bladeShape,
          swordRarity: sword?.rarity,
          gStage,
          hitIds: [],
          hitBoss: false,
          dead: false,
        });
      } else if (gStage === 1) {
        for (const vy of [-16, 16]) {
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: 'crescent_wave',
            x: p.facing === 1 ? p.x + p.w - 4 : p.x - 12,
            y: cy - 8,
            w: 16,
            h: 16,
            vx: p.facing * 320,
            vy,
            damage: Math.round(baseDmg * 0.62),
            life: 0.5,
            pierce: 2,
            homing: 0,
            tint: slashTint,
            accentTint,
            swordAbility: 'none',
            bladeShape: sword?.bladeShape,
            swordRarity: sword?.rarity,
            gStage,
            hitIds: [],
            hitBoss: false,
            dead: false,
          });
        }
      } else {
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - 18,
          y: cy - 11,
          w: 22,
          h: 22,
          vx: p.facing * 345,
          vy: 0,
          damage: Math.round(baseDmg * 1.25),
          life: 0.56,
          pierce: 3,
          homing: 0,
          tint: slashTint,
          accentTint,
          swordAbility: 'none',
          bladeShape: sword?.bladeShape,
          swordRarity: sword?.rarity,
          gStage,
          hitIds: [],
          hitBoss: false,
          dead: false,
        });
      }
      this.emitHud();
      return;
    }

    if (isDemonSword && gStage === 2) {
      this.spawnMagicFx({
        kind: isColossalDemonWave ? 'demon_chain_snare' : 'demon_shadow_eruption',
        x: cx + p.facing * 10,
        y: cy,
        w: isColossalDemonWave ? 56 : 36,
        h: isColossalDemonWave ? 42 : 30,
        facing: p.facing,
        duration: 0.26,
        frameCount: 4,
      });
    } else if (!isDemonSword && gStage === 2) {
      this.spawnMagicFx({
        kind: sword?.element === 'solar' || sword?.element === 'celestial' ? 'golden_starburst' : 'cyan_rune_burst',
        x: cx + p.facing * 14,
        y: cy,
        w: 36,
        h: 36,
        facing: p.facing,
        duration: 0.22,
        frameCount: 4,
      });
    }
    if (isColossalDemonWave) this.triggerShake(0.16, 3.4);

    if (gStage === 0) {
      const s0Dmg = (overdrive ? 28 : 21) + dmgBonus;
      const pw = isDemonSword ? demonProjW : 16;
      const ph = isDemonSword ? demonProjH : 16;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        kind: 'crescent_wave',
        x: p.facing === 1 ? p.x + p.w - 4 : p.x - pw + 4,
        y: isDemonSword ? cy - ph / 2 : p.y + 1,
        w: pw,
        h: ph,
        vx: p.facing * projSpeed,
        vy: 0,
        damage: Math.round(s0Dmg * (isDemonSword ? 0.92 : isGodTier ? 0.88 : 0.76)),
        life: isBoomerang ? demonProjLife : isDemonSword ? 0.54 : kind === 'helios_disc' || kind === 'volt_spear' || isApexTier ? 0.8 : 0.5,
        pierce: isBoomerang ? 99 : isDemonSword ? 4 : projPierce,
        homing: projHoming,
        tint: slashTint,
        accentTint,
        swordAbility: kind,
        bladeShape: sword?.bladeShape,
        swordRarity: sword?.rarity,
        gStage,
        boomerang: isBoomerang,
        boomerangAge: 0,
        splitOnHit: isPrismSplit,
        hoverSpin: hoverSpinDur,
        tetherPlayer: isChainTether,
        hitIds: [],
        hitBoss: false,
        dead: false,
      });
    } else if (gStage === 1) {
      const s1Dmg = (overdrive ? 33 : 25) + dmgBonus;
      const s2Offsets =
        kind === 'blizzard_shatter' ||
        kind === 'feather_volley' ||
        kind === 'spectral_barrage' ||
        kind === 'starlight_rain' ||
        kind === 'divine_ivory_sanctum' ||
        kind === 'divine_sunburst'
          ? [-22, 22]
          : isDemonSword && !isBoomerang && !isChainTether
          ? [-24, 24]
          : [0];
      for (const vy of s2Offsets) {
        const pw = isDemonSword ? 21 : 16;
        const ph = isDemonSword ? 23 : 16;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - pw + 4,
          y: isDemonSword ? cy - ph / 2 : p.y + 1,
          w: pw,
          h: ph,
          vx: p.facing * projSpeed,
          vy,
          damage: Math.round(s1Dmg * (isDemonSword ? 0.72 : s2Offsets.length > 1 ? 0.6 : 0.82)),
          life: isBoomerang ? demonProjLife : isDemonSword ? 0.55 : 0.6,
          pierce: isBoomerang ? 99 : isDemonSword ? 4 : projPierce,
          homing: projHoming,
          tint: slashTint,
          accentTint,
          swordAbility: kind,
          bladeShape: sword?.bladeShape,
          swordRarity: sword?.rarity,
          gStage,
          boomerang: isBoomerang,
          boomerangAge: 0,
          splitOnHit: isPrismSplit,
          hoverSpin: hoverSpinDur,
          tetherPlayer: isChainTether,
          hitIds: [],
          hitBoss: false,
          dead: false,
        });
      }
    } else {
      // G Stage 2: Full signature fan / Colossal Demon Wave!
      const finDmg = (overdrive ? 44 : 32) + Math.round(dmgBonus * (isColossalDemonWave ? 1.35 : 1.25));
      const mainW = isColossalDemonWave ? demonProjW : isDemonSword ? 24 : 22;
      const mainH = isColossalDemonWave ? demonProjH : isDemonSword ? 26 : 22;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: true,
        kind: 'crescent_wave',
        x: p.facing === 1 ? p.x + p.w - 4 : p.x - mainW + 4,
        y: isDemonSword ? cy - mainH / 2 : p.y - 3,
        w: mainW,
        h: mainH,
        vx: p.facing * (projSpeed + (isColossalDemonWave ? 26 : isDemonSword ? 10 : 30)),
        vy: 0,
        damage: finDmg,
        life: isDemonSword ? demonProjLife : isGodTier || kind === 'helios_disc' ? 1.1 : 0.85,
        pierce: projPierce + 1,
        homing: projHoming,
        tint: slashTint,
        accentTint,
        swordAbility: kind,
        bladeShape: sword?.bladeShape,
        swordRarity: sword?.rarity,
        gStage,
        boomerang: isBoomerang,
        boomerangAge: 0,
        splitOnHit: isPrismSplit,
        hoverSpin: hoverSpinDur,
        tetherPlayer: isChainTether,
        hitIds: [],
        hitBoss: false,
        dead: false,
      });

      const spreadList =
        kind === 'feather_volley' ||
        kind === 'starlight_rain' ||
        kind === 'seraph_choir' ||
        kind === 'absolution_judgement' ||
        kind === 'divine_seraph_tempest' ||
        kind === 'divine_heavenly_nova' ||
        kind === 'demon_helllord_dominion'
          ? [-58, -26, 26, 58]
          : kind === 'blizzard_shatter' ||
            kind === 'spectral_barrage' ||
            kind === 'dragon_wave' ||
            kind === 'celestial_judgment' ||
            kind === 'genesis_supernova' ||
            kind === 'archon_halo' ||
            kind === 'divine_sunburst' ||
            kind === 'divine_solar_edict' ||
            kind === 'demon_crimson_cataclysm' ||
            kind === 'demon_violet_tempest'
          ? [-42, 42]
          : kind === 'eclipse_crit' ||
            kind === 'aurora_prism' ||
            kind === 'crimson_cataclysm' ||
            kind === 'void_maelstrom' ||
            kind === 'crown_detonation' ||
            kind === 'mana_overflow' ||
            kind === 'divine_ivory_sanctum' ||
            kind === 'divine_astral_bastion' ||
            kind === 'divine_azure_spear' ||
            kind === 'demon_obsidian_devour' ||
            kind === 'demon_abyssal_cleave'
          ? [-30, 30]
          : [];

      for (const vyOff of spreadList) {
        const sw = isDemonSword ? 20 : 18;
        const sh = isDemonSword ? 22 : 18;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: p.facing === 1 ? p.x + p.w - 4 : p.x - sw + 4,
          y: isDemonSword ? cy - sh / 2 : p.y - 3,
          w: sw,
          h: sh,
          vx: p.facing * projSpeed,
          vy: vyOff,
          damage: Math.round(finDmg * (spreadList.length > 2 ? 0.52 : 0.68)),
          life: isBoomerang ? demonProjLife : isDemonSword ? 0.56 : 0.78,
          pierce: isBoomerang ? 99 : isDemonSword ? 4 : projPierce,
          homing: projHoming,
          tint: accentTint,
          accentTint: isDemonSword ? (sword?.accentColor ?? '#f43f5e') : isHellLevel ? '#fb923c' : '#ffffff',
          swordAbility: kind,
          bladeShape: sword?.bladeShape,
          swordRarity: sword?.rarity,
          gStage,
          boomerang: isBoomerang,
          boomerangAge: 0,
          splitOnHit: isPrismSplit,
          hoverSpin: hoverSpinDur,
          tetherPlayer: isChainTether,
          hitIds: [],
          hitBoss: false,
          dead: false,
        });
      }
    }

    this.emitHud();
  }

  private resolveMeleeH(
    hitX: number,
    hitY: number,
    hitW: number,
    hitH: number,
    dmg: number,
    isStrong: boolean,
    execStyle?: 'bisect' | 'impale' | 'uppercut',
    pullStrength = 0
  ): void {
    const p = this.player;
    const eqSword = this.getEquippedSword();
    const isDemonHit = eqSword?.rarity === 'demon';
    const isHellLevel = (this.level.phase ?? 1) === 2;
    let landedHit = false;
    let parriedAny = false;
    const killMode = execStyle === 'impale' ? 'impale' : execStyle === 'bisect' ? 'bisect' : undefined;

    // Jolt OrientedBox (SAT) blade sweep volume for angled / diagonal / acrobatic sword arcs
    const choreo = getSwordChoreography(eqSword);
    let meleeOBB: JoltOBB2D | null = null;
    if (
      Math.abs(choreo.swingTiltRad) > 0.05 ||
      p.attackStyle === 'rising_backhand' ||
      p.attackStyle === 'upper_leap' ||
      p.attackStyle === 'cross_x_rend' ||
      p.attackStyle === 'acrobatic_flip'
    ) {
      const tiltSign = p.attackStyle === 'rising_backhand' || p.attackStyle === 'upper_leap' ? -1 : 1;
      meleeOBB = {
        cx: hitX + hitW * 0.5,
        cy: hitY + hitH * 0.5 - (tiltSign < 0 ? 3 : 0),
        halfW: hitW * 0.54,
        halfH: hitH * 0.44,
        angle: p.facing * (choreo.swingTiltRad + tiltSign * 0.24),
      };
    }

    const overlapsMelee = (tx: number, ty: number, tw: number, th: number): boolean =>
      this.rectsOverlap(hitX, hitY, hitW, hitH, tx, ty, tw, th) ||
      (meleeOBB !== null && obbOverlapsAABB(meleeOBB, tx, ty, tw, th));

    for (const e of this.enemies) {
      if (e.dead || (e.deathTimer ?? 0) > 0) continue;
      if (overlapsMelee(e.x, e.y, e.w, e.h)) {
        // Blade Clash / Perfect Parry against telegraphing, dashing, diving, or mid-swing enemies
        const isEnemyStriking =
          e.specialState === 'telegraph' ||
          e.specialState === 'dashing' ||
          e.specialState === 'diving' ||
          e.attackTimer > 0.14;
        if (!parriedAny && p.swordSlashTimer > 0.08 && isEnemyStriking && (e.staggerTimer ?? 0) <= 0) {
          parriedAny = true;
          e.staggerTimer = 0.9;
          e.specialState = 'patrol';
          e.attackTimer = 0;
          e.shootCooldown = Math.max(e.shootCooldown, 0.9);
          e.x += p.facing * 10;
          p.invulnTimer = Math.max(p.invulnTimer, 0.38);
          p.mp = Math.min(p.maxMp, p.mp + 18);
          this.parryFlashTimer = 0.22;
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.045);
          this.triggerShake(0.16, 3.0);
          this.triggerCamKick(p.facing * 3.8, -1.2);
          audio.playSfx('parry');
          this.spawnMagicFx({
            kind: 'parry_clash',
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            w: 34,
            h: 34,
            facing: p.facing,
            duration: 0.24,
            frameCount: 4,
          });
          this.spawnCombatBeam({
            kind: 'echo_slash',
            x1: e.x + e.w / 2,
            y1: e.y + e.h / 2,
            x2: e.x + e.w / 2,
            y2: e.y + e.h / 2,
            color: '#fde047',
            accent: isDemonHit || isHellLevel ? '#fb923c' : '#ffffff',
            coreColor: isDemonHit || isHellLevel ? '#fb923c' : undefined,
            width: 22,
            life: 0.24,
          });
          this.addFloatingText(p.x, p.y - 12, 'PARRY!', '#fde047');
        }

        const knockDir: 1 | -1 = e.x + e.w / 2 >= p.x + p.w / 2 ? 1 : -1;
        this.damageEnemy(e, dmg, killMode ? knockDir : p.facing, isStrong, killMode);
        if (pullStrength > 0 && (e.deathTimer ?? 0) <= 0) {
          e.vx = -knockDir * pullStrength;
        } else if (
          (e.deathTimer ?? 0) <= 0 &&
          e.kind !== 'rift_spitter' &&
          e.kind !== 'thorn_weaver' &&
          e.kind !== 'abyssal_tendril_horror'
        ) {
          e.vx = knockDir * (execStyle === 'bisect' || isStrong ? 92 : 58);
        }
        if (execStyle === 'uppercut' && (e.deathTimer ?? 0) <= 0) {
          e.vy = Math.min(e.vy, -135);
        } else if (execStyle === 'impale') {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.046);
          this.triggerCamKick(p.facing * 2.4, -0.5);
          this.spawnMagicFx({
            kind: 'impale_thrust',
            x: e.x + e.w / 2,
            y: e.y + e.h * 0.55,
            w: 34,
            h: 22,
            facing: p.facing,
            duration: 0.24,
            frameCount: 4,
          });
        } else if (execStyle === 'bisect' && (e.deathTimer ?? 0) > 0) {
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.04);
          this.triggerCamKick(p.facing * 2.8, -0.7);
          this.spawnMagicFx({
            kind: 'bisect_cut',
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            w: 36,
            h: 30,
            facing: p.facing,
            duration: 0.24,
            frameCount: 4,
          });
        }

        if (isStrong) {
          this.spawnMagicFx({
            kind: isDemonHit ? 'demon_shadow_eruption' : 'golden_starburst',
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            w: 24,
            h: 24,
            facing: p.facing,
            duration: 0.22,
            frameCount: 4,
          });
        }
        this.spawnBurst(
          e.x + e.w / 2,
          e.y + e.h / 2,
          isDemonHit ? '#9f1239' : '#f43f5e',
          9,
          145,
          !isDemonHit && !isHellLevel
        );
        this.spawnBurst(
          e.x + e.w / 2,
          e.y + e.h / 2,
          isDemonHit ? '#7e22ce' : isHellLevel ? '#fb923c' : '#fde047',
          6,
          120,
          !isDemonHit && !isHellLevel
        );
        landedHit = true;
      }
    }

    if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
      if (overlapsMelee(this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
        const b = this.boss;
        if (
          !parriedAny &&
          p.swordSlashTimer > 0.1 &&
          (b.state === 'charge' || b.state === 'slam') &&
          (b.staggerTimer ?? 0) <= 0
        ) {
          parriedAny = true;
          b.staggerTimer = 0.65;
          b.state = 'recover';
          b.stateTimer = Math.max(b.stateTimer, 0.55);
          b.vx = 0;
          p.invulnTimer = Math.max(p.invulnTimer, 0.42);
          p.mp = Math.min(p.maxMp, p.mp + 20);
          this.parryFlashTimer = 0.26;
          this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
          this.triggerShake(0.18, 3.4);
          this.triggerCamKick(p.facing * 4.5, -1.5);
          audio.playSfx('parry');
          this.spawnMagicFx({
            kind: 'parry_clash',
            x: b.x + b.w / 2,
            y: b.y + b.h / 2,
            w: 40,
            h: 40,
            facing: p.facing,
            duration: 0.26,
            frameCount: 4,
          });
          this.spawnCombatBeam({
            kind: 'echo_slash',
            x1: b.x + b.w / 2,
            y1: b.y + b.h / 2,
            x2: b.x + b.w / 2,
            y2: b.y + b.h / 2,
            color: '#fde047',
            accent: isDemonHit || isHellLevel ? '#fb923c' : '#ffffff',
            coreColor: isDemonHit || isHellLevel ? '#fb923c' : undefined,
            width: 28,
            life: 0.26,
          });
          this.addFloatingText(p.x, p.y - 12, 'CLASH PARRY!', '#fde047');
        }

        this.damageBoss(dmg, isStrong);
        this.spawnBurst(
          this.boss.x + this.boss.w / 2,
          this.boss.y + this.boss.h / 2,
          isDemonHit ? '#9f1239' : '#f43f5e',
          10,
          155,
          !isDemonHit && !isHellLevel
        );
        this.spawnBurst(
          this.boss.x + this.boss.w / 2,
          this.boss.y + this.boss.h / 2,
          isDemonHit ? '#7e22ce' : isHellLevel ? '#fb923c' : '#fde047',
          7,
          130,
          !isDemonHit && !isHellLevel
        );
        landedHit = true;
      }
    }

    for (const blk of this.breakables.values()) {
      if (!blk.broken && overlapsMelee(blk.x, blk.y, 16, 16)) {
        this.shatterBlock(blk);
        landedHit = true;
      }
    }

    for (const obj of this.interactables) {
      if (
        obj.kind === 'lantern' &&
        obj.cooldown <= 0 &&
        overlapsMelee(obj.x, obj.y, obj.w, obj.h)
      ) {
        this.igniteLantern(obj);
      }
    }

    // Deflect incoming demon orbs back as crescent energy (dark abyssal for Demon/Hell!)
    for (const pr of this.projectiles) {
      if (pr.dead || pr.fromPlayer || pr.kind === 'boss_wave') continue;
      if (overlapsMelee(pr.x, pr.y, pr.w, pr.h)) {
        pr.fromPlayer = true;
        pr.kind = 'light_bolt';
        pr.vx = p.facing * 355;
        pr.vy = (pr.vy || 0) * -0.35;
        pr.damage = 22;
        pr.pierce = 1;
        pr.life = 1.4;
        pr.tint = isDemonHit ? '#a855f7' : isHellLevel ? '#fb923c' : '#38bdf8';
        pr.swordAbility = isDemonHit ? eqSword?.abilityKind : pr.swordAbility;
        audio.playSfx('parry');
        this.parryFlashTimer = Math.max(this.parryFlashTimer, 0.16);
        this.spawnMagicFx({
          kind: 'parry_clash',
          x: pr.x + pr.w / 2,
          y: pr.y + pr.h / 2,
          w: 24,
          h: 24,
          facing: p.facing,
          duration: 0.2,
          frameCount: 4,
        });
        this.spawnMagicFx({
          kind: isDemonHit ? 'demon_chain_snare' : isHellLevel ? 'flame_ring' : 'cyan_rune_burst',
          x: pr.x + pr.w / 2,
          y: pr.y + pr.h / 2,
          w: 28,
          h: 28,
          facing: p.facing,
          duration: 0.24,
          frameCount: 5,
        });
        this.spawnBurst(
          pr.x + pr.w / 2,
          pr.y + pr.h / 2,
          isDemonHit ? '#9f1239' : isHellLevel ? '#fb923c' : '#67e8f9',
          10,
          120,
          !isDemonHit && !isHellLevel
        );
        this.addFloatingText(
          pr.x,
          pr.y - 6,
          'DEFLECT!',
          isDemonHit ? '#c084fc' : isHellLevel ? '#fb923c' : '#67e8f9'
        );
        landedHit = true;
      }
    }

    if (landedHit) {
      p.leechTimer = 0;
      const eqSword = this.getEquippedSword();
      const prevFinReady = this.isComboFinisherReady();
      p.mp = Math.min(p.maxMp, p.mp + 10 + (eqSword?.mpOnHit ?? 0));
      this.combatStreak++;
      if (this.combatStreak > this.comboBest) {
        this.comboBest = this.combatStreak;
      }
      this.combatStreakTimer = 2.8;
      if (this.combatStreak >= 5 && this.combatStreak % 5 === 0) {
        audio.playSfx('comboMilestone');
      }
      const finSpec = getComboFinisherSpec(eqSword);
      if (!prevFinReady && finSpec && this.isComboFinisherReady()) {
        this.addFloatingText(p.x - 14, p.y - 16, `FINISHER READY! [H]`, finSpec.accentColor, 'power');
      }
      if (isStrong) {
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.032);
        const impX = p.x + p.w / 2 + p.facing * 20;
        const impY = p.y + p.h / 2;
        this.spawnCombatBeam({
          kind: p.comboStep === 0 || p.comboStep === 3 ? 'nova_ring' : 'echo_slash',
          x1: impX,
          y1: impY,
          x2: impX,
          y2: impY,
          color: eqSword?.glowColor ?? '#38bdf8',
          accent: eqSword?.accentColor ?? (isDemonHit || isHellLevel ? '#fb923c' : '#fde047'),
          coreColor: isDemonHit || isHellLevel ? '#05010a' : undefined,
          width: 22,
          life: 0.2,
        });
      }
      this.triggerShake(0.08, 1.8);
      this.emitHud();
    }
  }

  private performHeroSkillK(): void {
    const p = this.player;
    if (!this.isEffectiveOwnerGod() && p.skillKCooldown > 0) return;

    const freeCast = this.isEffectiveOwnerGod() || p.powerUpTimer > 0;
    const cost = freeCast ? 0 : 32;
    if (!this.isEffectiveOwnerGod() && p.mp < cost) {
      this.addFloatingText(p.x, p.y - 8, 'Low Aether', '#f87171');
      return;
    }

    if (!this.isEffectiveOwnerGod()) {
      p.mp -= cost;
    } else {
      p.mp = p.maxMp;
    }
    p.skillKCooldown = this.isEffectiveOwnerGod() ? 0 : freeCast ? 0.85 : 1.3;
    p.castSpellKind = 'void_cataclysm';
    p.castAnimTimer = 0.54;
    p.leechTimer = 0;

    // Part 1: Invincible Astral Surge + Aether Aegis Shield + Bilateral Mirror Afterimages
    p.shadowStepTimer = 0.22;
    this.prevShadowStepActive = true;
    p.dashDir = p.facing;
    p.invulnTimer = Math.max(p.invulnTimer, 0.42);
    p.vy = 0;
    p.shieldTimer = 3.5;
    p.shieldCharges = 1;
    this.squashX = 1.26;
    this.squashY = 0.8;
    audio.playSfx('shadowStep');
    audio.playSfx('aetherBurst');
    this.triggerShake(0.32, 4.8);

    const cx = p.x + p.w / 2;
    this.spawnMagicFx({
      kind: 'dash_sonic',
      x: cx,
      y: p.y + p.h / 2,
      w: 36,
      h: 26,
      facing: p.facing,
      duration: 0.22,
      frameCount: 4,
    });
    const cy = p.y + p.h / 2;

    const isHellWorld = (this.level.phase ?? 1) === 2;
    const eqSwordKStart = this.getEquippedSword();
    const isDemonSwordK = eqSwordKStart?.rarity === 'demon';
    const noBrightK = isHellWorld || isDemonSwordK;
    for (const side of [-1, 1] as const) {
      p.afterimages.push({
        x: p.x + side * 20,
        y: p.y - 2,
        facing: side,
        alpha: 0.72,
        tint: noBrightK ? (side === -1 ? '#be123c' : '#9333ea') : (side === -1 ? '#38bdf8' : '#fde047'),
      });
    }

    this.spawnMagicFx({
      kind: 'shield_appear',
      x: cx,
      y: cy,
      w: 32,
      h: 32,
      facing: p.facing,
      duration: 0.24,
      frameCount: 3,
      followPlayer: true,
    });
    this.spawnMagicFx({
      kind: 'void_impact',
      x: cx,
      y: cy,
      w: 44,
      h: 44,
      facing: p.facing,
      duration: 0.22,
      frameCount: 4,
    });

    // Part 2: Flagship Bilateral Cataclysm (Implode -> Supernova + Symmetric Twin Wings)
    this.burstRing = { x: cx, y: cy, radius: 16, alpha: 1 };
    this.spawnBurst(cx, cy, noBrightK ? '#f43f5e' : '#67e8f9', 26, 185, !noBrightK, {
      shape: 'spark',
      curl: 44,
      palette: noBrightK
        ? ['#fde047', '#fb923c', '#f43f5e', '#e11d48', '#c084fc']
        : ['#ffffff', '#67e8f9', '#38bdf8', '#fde047', '#e879f9'],
    });
    this.spawnBurst(cx, cy, noBrightK ? '#9333ea' : '#fde047', 20, 170, !noBrightK, {
      shape: 'ribbon_arc',
      curl: 38,
      palette: noBrightK
        ? ['#c084fc', '#9333ea', '#f43f5e', '#fb923c', '#fde047']
        : ['#fde047', '#fb923c', '#e879f9', '#67e8f9', '#34d399'],
    });
    this.spawnNiagaraEmitter({
      x: cx,
      y: cy,
      primaryColor: noBrightK ? '#fb923c' : '#67e8f9',
      palette: noBrightK
        ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc']
        : ['#ffffff', '#67e8f9', '#fde047', '#e879f9'],
      count: 4,
      speedMin: 0,
      speedMax: 0,
      upwardBias: 0,
      sizeMin: 5.5,
      sizeMax: 9.0,
      lifeMin: 0.28,
      lifeMax: 0.44,
      gravity: 0,
      shape: 'ring_pulse',
      glow: !noBrightK,
    });

    this.spawnMagicFx({
      kind: isDemonSwordK ? 'demon_shadow_eruption' : 'crystal_burst_charge',
      x: cx,
      y: cy,
      w: 60,
      h: 60,
      facing: p.facing,
      duration: 0.14,
      frameCount: 4,
      followPlayer: true,
      onComplete: () => {
        const ex = this.player.x + this.player.w / 2;
        const ey = this.player.y + this.player.h / 2;
        this.triggerShake(0.34, 5.2);

        this.spawnMagicFx({
          kind: 'cataclysm_core',
          x: ex,
          y: ey,
          w: 102,
          h: 102,
          facing: p.facing,
          duration: 0.62,
          frameCount: 6,
        });

        for (const bDir of [-1, 1] as const) {
          this.spawnMagicFx({
            kind: 'cataclysm_wing_beam',
            x: ex,
            y: ey,
            w: 148,
            h: 44,
            facing: bDir,
            duration: 0.62,
            frameCount: 6,
          });
          this.spawnBurst(ex + bDir * 96, ey, bDir === -1 ? (noBrightK ? '#f43f5e' : '#67e8f9') : (noBrightK ? '#9333ea' : '#fde047'), 16, 145, !noBrightK, { shape: 'spark' });
          this.spawnBurst(ex + bDir * 138, ey, noBrightK ? '#fb923c' : '#e0f2fe', 12, 120, !noBrightK, { shape: noBrightK ? 'ember' : 'shard' });
        }
      },
    });

    const eqSwordK = this.getEquippedSword();
    const radius = 114 + (eqSwordK?.reachBonus ?? 0);
    const cataclysmDmg = (freeCast ? 24 : 18) + Math.round((eqSwordK?.damageBonus ?? 0) * 0.42);
    for (const e of this.enemies) {
      if (e.dead || (e.deathTimer ?? 0) > 0) continue;
      const ecx = e.x + e.w / 2;
      const ecy = e.y + e.h / 2;
      const inBurst = Math.hypot(ecx - cx, ecy - cy) <= radius;
      const inBilateralBeam = Math.abs(ecy - cy) <= 32 && Math.abs(ecx - cx) <= 144;
      if (inBurst || inBilateralBeam) {
        this.damageEnemy(e, cataclysmDmg, ecx < cx ? -1 : 1, false);
      }
    }
    if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
      const b = this.boss;
      const nearestX = Math.max(b.x, Math.min(cx, b.x + b.w));
      const nearestY = Math.max(b.y, Math.min(cy, b.y + b.h));
      const inNova = Math.hypot(nearestX - cx, nearestY - cy) <= radius + 18;
      const inBeam = this.rectsOverlap(cx - 144, cy - 30, 288, 60, b.x, b.y, b.w, b.h);
      if (inNova || inBeam) {
        this.damageBoss(cataclysmDmg, false);
      }
    }
    if (this.arenaMode && this.arenaRival) {
      const rcx = this.arenaRival.x + 6;
      const rcy = this.arenaRival.y + 7.5;
      const inNova = Math.hypot(rcx - cx, rcy - cy) <= radius + 14;
      const inBeam = Math.abs(rcy - cy) <= 32 && Math.abs(rcx - cx) <= 144;
      if (inNova || inBeam) {
        this.tryHitArenaRivalCircle(rcx, rcy, 24, cataclysmDmg, true, { fxKind: 'void_cataclysm' });
      }
    }
    for (const blk of this.breakables.values()) {
      if (!blk.broken && Math.hypot(blk.x + 8 - cx, blk.y + 8 - cy) <= radius) {
        this.shatterBlock(blk);
      }
    }

    this.emitHud();
  }

  private checkShadowStepHits(): void {
    const p = this.player;
    const isDemonRaceDash = this.selectedRace === 'demon';
    const swordPower = this.getEquippedSword()?.damageBonus ?? 0;
    const dashDmg = isDemonRaceDash ? 24 + Math.round(swordPower * 0.28) : 12;
    const fxKind = isDemonRaceDash ? 'demon_shadow_dash_fx' : 'void_impact';
    for (const e of this.enemies) {
      if (e.dead || (e.deathTimer ?? 0) > 0 || e.hurtTimer > 0) continue;
      if (this.rectsOverlap(p.x - 2, p.y - 2, p.w + 4, p.h + 4, e.x, e.y, e.w, e.h)) {
        if (isDemonRaceDash) {
          e.burnTimer = Math.max(e.burnTimer ?? 0, 2.8);
          e.burnDps = Math.max(e.burnDps ?? 0, 14);
        }
        this.damageEnemy(e, dashDmg, p.dashDir, false);
        this.spawnMagicFx({
          kind: fxKind,
          x: e.x + e.w / 2,
          y: e.y + e.h / 2,
          w: isDemonRaceDash ? 52 : 32,
          h: isDemonRaceDash ? 42 : 32,
          facing: p.dashDir,
          duration: isDemonRaceDash ? 0.36 : 0.24,
          frameCount: isDemonRaceDash ? 7 : 4,
        });
      }
    }
    if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying && this.boss.hurtTimer <= 0) {
      if (this.rectsOverlap(p.x, p.y, p.w, p.h, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
        this.damageBoss(dashDmg, false);
        this.spawnMagicFx({
          kind: fxKind,
          x: this.boss.x + this.boss.w / 2,
          y: this.boss.y + this.boss.h / 2,
          w: isDemonRaceDash ? 46 : 38,
          h: isDemonRaceDash ? 40 : 38,
          facing: p.dashDir,
          duration: 0.26,
          frameCount: 4,
        });
      }
    }
    if (this.arenaMode && this.arenaRival) {
      if (this.tryHitArenaRivalRect(p.x - 4, p.y - 4, p.w + 8, p.h + 8, dashDmg, isDemonRaceDash, {
        burn: isDemonRaceDash,
        burnDps: 14,
        fxKind,
      })) {
        this.spawnMagicFx({
          kind: fxKind,
          x: this.arenaRival.x + 6,
          y: this.arenaRival.y + 7.5,
          w: isDemonRaceDash ? 52 : 32,
          h: isDemonRaceDash ? 42 : 32,
          facing: p.dashDir,
          duration: isDemonRaceDash ? 0.36 : 0.24,
          frameCount: isDemonRaceDash ? 7 : 4,
        });
      }
    }
  }

  private performShiftDash(moveDir: number): void {
    const p = this.player;
    if (p.dashCooldown > 0 || p.dashTimer > 0 || p.shadowStepTimer > 0) return;

    const raceProfile = this.getRaceProfile();
    const dir = (moveDir !== 0 ? moveDir : p.facing) as 1 | -1;
    p.facing = dir;
    p.dashDir = dir;
    p.dashTimer = DASH_DURATION + (raceProfile.shadowStepBonus ? 0.065 : 0.015);
    const sanctuaryDashMult = Math.max(0.6, Math.min(1, this.sanctuaryBonuses.dashCooldownMult ?? 1));
    p.dashCooldown = this.isEffectiveOwnerGod()
      ? 0.16
      : DASH_COOLDOWN * raceProfile.dashCooldownMult * sanctuaryDashMult;
    p.vy = 0;
    p.invulnTimer = Math.max(p.invulnTimer, raceProfile.shadowStepBonus ? 0.34 : 0.22);
    this.airPlungeActive = false;
    this.squashX = 1.28;
    this.squashY = 0.78;

    audio.playSfx('dash');
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const eqSword = this.getEquippedSword();
    const isHellWorld = (this.level.phase ?? 1) === 2 || eqSword?.rarity === 'demon';

    this.spawnMagicFx({
      kind: raceProfile.shadowStepBonus ? 'shadow_step_warp' : 'dash_sonic',
      x: cx,
      y: cy,
      w: 36,
      h: 26,
      facing: dir,
      duration: 0.2,
      frameCount: 4,
      tint: raceProfile.shadowStepBonus ? '#8b5cf6' : isHellWorld ? '#fb7185' : eqSword?.glowColor ?? '#38bdf8',
    });

    this.spawnBurst(
      cx - dir * 5,
      cy,
      raceProfile.shadowStepBonus ? '#8b5cf6' : isHellWorld ? '#fb923c' : '#67e8f9',
      12,
      125,
      !isHellWorld,
      {
        shape: 'ribbon_arc',
        palette: raceProfile.shadowStepBonus
          ? ['#f5d0fe', '#c084fc', '#8b5cf6', '#67e8f9', '#e879f9']
          : isHellWorld
          ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc', '#fbbf24']
          : ['#e0f2fe', '#67e8f9', '#38bdf8', '#fde047', '#818cf8'],
        curl: 24,
      }
    );
  }

  private performRaceSkill(key: RaceSkillKey): void {
    if (!this.selectedRace) return;
    const p = this.player;
    const cdProp =
      key === 'Q'
        ? 'skillQCooldown'
        : key === 'F'
        ? 'skillFCooldown'
        : key === 'E'
        ? 'skillECooldown'
        : 'skillRCooldown';
    const maxCdProp =
      key === 'Q'
        ? 'skillQMaxCooldown'
        : key === 'F'
        ? 'skillFMaxCooldown'
        : key === 'E'
        ? 'skillEMaxCooldown'
        : 'skillRMaxCooldown';

    if (!this.isEffectiveOwnerGod() && p[cdProp] > 0) return;

    const raceDef = getRaceDef(this.selectedRace, 'en');
    const skill = raceDef.skills[key];
    const cost = this.isEffectiveOwnerGod() ? 0 : skill.mpCost;
    if (!this.isEffectiveOwnerGod() && p.mp < cost) {
      this.addFloatingText(p.x, p.y - 10, 'Low Aether', '#f87171');
      return;
    }

    if (!this.isEffectiveOwnerGod()) {
      p.mp = Math.max(0, p.mp - cost);
    } else {
      p.mp = p.maxMp;
    }

    p[maxCdProp] = skill.cooldown;
    p[cdProp] = this.isEffectiveOwnerGod() ? 0 : skill.cooldown;

    const eqSword = this.getEquippedSword();
    const swordPower = eqSword?.damageBonus ?? 0;
    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    const dir = p.facing;

    // ---------------- ANGEL SKILLS ----------------
    if (this.selectedRace === 'angel') {
      if (key === 'Q') {
        // Holy Strike: radiant forward celestial wave + spear piercing beam
        p.swordCastTimer = 0.22;
        p.castAnimTimer = 0.24;
        audio.playSfx('raceHolyStrike');
        const dmg = 34 + Math.round(swordPower * 0.45);
        this.spawnMagicFx({
          kind: 'angel_holy_strike',
          x: cx + dir * 24,
          y: cy - 2,
          w: 62,
          h: 46,
          facing: dir,
          duration: 0.34,
          frameCount: 5,
        });
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: cx + dir * 6 - 11,
          y: cy - 13,
          w: 22,
          h: 26,
          vx: dir * 295,
          vy: 0,
          damage: dmg,
          life: 0.98,
          pierce: 4,
          tint: '#f59e0b',
          accentTint: '#e0f2fe',
          swordAbility: 'race_angel_holy_spear',
          dead: false,
        });
        this.spawnBurst(cx + dir * 12, cy, '#f59e0b', 18, 138, true, {
          shape: 'spark',
          palette: ['#ffffff', '#e0f2fe', '#fef3c7', '#fbbf24', '#fb923c', '#67e8f9'],
          curl: 28,
        });
        this.spawnBurst(cx + dir * 14, cy, '#e0f2fe', 10, 122, true, {
          shape: 'feather',
          palette: ['#ffffff', '#bae6fd', '#fef3c7', '#fbbf24'],
          curl: 32,
        });
        this.triggerShake(0.1, 2.2);
      } else if (key === 'F') {
        // Divine Shield: 2-charge sacred golden barrier + purifying knockback shockwave
        p.castAnimTimer = 0.28;
        p.shieldTimer = 8.0;
        p.shieldCharges = 2;
        p.raceShieldKind = 'divine';
        p.invulnTimer = Math.max(p.invulnTimer, 0.55);
        audio.playSfx('raceShield');
        this.spawnMagicFx({
          kind: 'angel_divine_shield',
          x: cx,
          y: cy,
          w: 62,
          h: 62,
          facing: dir,
          duration: 0.46,
          frameCount: 5,
          followPlayer: true,
        });
        const blastDmg = 24 + Math.round(swordPower * 0.3);
        this.damageNearbyEnemies(cx, cy, 86, blastDmg, -1, '#fbbf24', { push: 18 });
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 98) {
            this.damageBoss(blastDmg, true);
          }
        }
        this.spawnBurst(cx, cy, '#f59e0b', 20, 138, true, {
          shape: 'shard',
          palette: ['#ffffff', '#e0f2fe', '#fef3c7', '#f59e0b', '#67e8f9', '#fb923c'],
          curl: 26,
        });
        this.spawnBurst(cx, cy, '#e0f2fe', 10, 120, true, {
          shape: 'star_glint',
          palette: ['#ffffff', '#fde047', '#bae6fd', '#fb923c'],
          attachPlayer: true,
        });
      } else if (key === 'E') {
        // Holy Heal: restores 45% Max HP immediately + clears negative leech + golden burst
        p.castAnimTimer = 0.28;
        p.leechTimer = 0;
        const healAmt = Math.max(25, Math.round(p.maxHp * 0.45));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.invulnTimer = Math.max(p.invulnTimer, 0.4);
        audio.playSfx('raceHolyHeal');
        this.spawnMagicFx({
          kind: 'angel_holy_heal',
          x: cx,
          y: cy,
          w: 64,
          h: 68,
          facing: dir,
          duration: 0.54,
          frameCount: 5,
          followPlayer: true,
        });
        this.addFloatingText(cx - 8, p.y - 20, `+${healAmt} HP`, '#4ade80', 'heal');
        this.spawnBurst(cx, cy, '#4ade80', 18, 118, true, {
          shape: 'star_glint',
          palette: ['#ffffff', '#6ee7b7', '#34d399', '#fef08a', '#bae6fd'],
          upwardBias: -42,
          gravity: -28,
          curl: 30,
          attachPlayer: true,
        });
        this.spawnBurst(cx, cy, '#fef08a', 12, 108, true, {
          shape: 'ribbon_arc',
          palette: ['#6ee7b7', '#fef3c7', '#fbbf24', '#e0f2fe'],
          upwardBias: -34,
          gravity: -18,
        });
      } else {
        // R (ULTIMATE): Angel's Grace — Seraph Ascension + sweeping celestial judgment
        p.castAnimTimer = 0.48;
        p.angelsGraceTimer = 7.0;
        this.angelsGraceRayTimer = 0.15;
        p.invulnTimer = Math.max(p.invulnTimer, 0.9);
        p.hp = Math.min(p.maxHp, p.hp + Math.round(p.maxHp * 0.25));
        audio.playSfx('raceAngelUlt');
        this.triggerShake(0.28, 4.2);
        this.spawnMagicFx({
          kind: 'angel_grace_ult',
          x: cx,
          y: cy,
          w: 118,
          h: 118,
          facing: dir,
          duration: 0.86,
          frameCount: 6,
          followPlayer: true,
        });
        const ultDmg = 56 + Math.round(swordPower * 0.65);
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.hypot(ecx - cx, ecy - cy) <= 135) {
            this.damageEnemy(e, ultDmg, ecx >= cx ? 1 : -1, true, 'bisect');
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 155) {
            this.damageBoss(ultDmg, true);
          }
        }
        if (this.arenaMode) {
          this.tryHitArenaRivalCircle(cx, cy, 145, ultDmg, true, { fxKind: 'angel_grace_ult' });
        }
        this.spawnBurst(cx, cy, '#e0f2fe', 16, 155, true, {
          shape: 'feather',
          palette: ['#ffffff', '#e0f2fe', '#bae6fd', '#fef3c7', '#fb923c'],
          curl: 36,
        });
        this.spawnBurst(cx, cy, '#fef3c7', 14, 145, true, {
          shape: 'ribbon_arc',
          palette: ['#ffffff', '#fde047', '#fbbf24', '#67e8f9', '#fb923c'],
          curl: 28,
        });
        this.spawnBurst(cx, cy, '#f59e0b', 14, 170, true, {
          shape: 'star_glint',
          palette: ['#ffffff', '#fef08a', '#fb923c', '#bae6fd', '#34d399'],
        });
        this.spawnNiagaraEmitter({
          x: cx,
          y: cy,
          primaryColor: '#fde047',
          palette: ['#ffffff', '#bae6fd', '#fde047', '#fb923c'],
          count: 4,
          speedMin: 0,
          speedMax: 0,
          upwardBias: 0,
          sizeMin: 5.5,
          sizeMax: 9.2,
          lifeMin: 0.3,
          lifeMax: 0.46,
          gravity: 0,
          shape: 'ring_pulse',
          glow: true,
        });
      }
      this.emitHud();
      return;
    }

    // ---------------- DEMON SKILLS ----------------
    if (this.selectedRace === 'demon') {
      if (key === 'Q') {
        // Demon Slash: heavy crimson claw-cleave wave + Hellfire burn
        p.swordSlashTimer = 0.24;
        p.attackAnimMax = 0.24;
        p.vx = dir * 165;
        audio.playSfx('raceDemonSlash');
        const dmg = 38 + Math.round(swordPower * 0.5);
        this.spawnMagicFx({
          kind: 'demon_slash_wave',
          x: cx + dir * 24,
          y: cy,
          w: 68,
          h: 50,
          facing: dir,
          duration: 0.32,
          frameCount: 4,
        });
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.abs(ecx - (cx + dir * 26)) <= 44 && Math.abs(ecy - cy) <= 28) {
            e.burnTimer = Math.max(e.burnTimer ?? 0, 3.2);
            e.burnDps = Math.max(e.burnDps ?? 0, 14);
            this.damageEnemy(e, dmg, dir, true, 'bisect');
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (this.rectsOverlap(cx + (dir === 1 ? 0 : -62), cy - 26, 62, 52, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
            this.damageBoss(dmg, true);
          }
        }
        if (this.arenaMode) {
          this.tryHitArenaRivalRect(cx + (dir === 1 ? 0 : -64), cy - 28, 64, 56, dmg, true, {
            burn: true,
            burnDps: 14,
            fxKind: 'demon_slash',
          });
        }
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: true,
          kind: 'crescent_wave',
          x: cx + dir * 8 - 10,
          y: cy - 12,
          w: 20,
          h: 24,
          vx: dir * 245,
          vy: 0,
          damage: Math.round(dmg * 0.62),
          life: 0.44,
          pierce: 3,
          tint: '#e11d48',
          accentTint: '#fb923c',
          swordAbility: 'demon_crimson_rend',
          dead: false,
        });
        this.spawnBurst(cx + dir * 18, cy, '#f43f5e', 18, 145, false, {
          shape: 'ember',
          palette: ['#fde047', '#fb923c', '#ef4444', '#e11d48', '#c084fc'],
          curl: 32,
        });
        this.spawnBurst(cx + dir * 18, cy, '#fb923c', 10, 125, false, {
          shape: 'ribbon_arc',
          palette: ['#fde047', '#fb923c', '#e11d48', '#9333ea'],
        });
        this.triggerShake(0.14, 2.8);
      } else if (key === 'F') {
        // Hellfire: erupts twin crimson magma pillars around Kael burning & staggering foes
        p.castAnimTimer = 0.3;
        audio.playSfx('raceHellfire');
        this.triggerShake(0.24, 3.8);
        const dmg = 46 + Math.round(swordPower * 0.55);
        for (const offset of [-34, 34]) {
          this.spawnMagicFx({
            kind: 'demon_hellfire_erupt',
            x: cx + offset,
            y: p.y + p.h - 2,
            w: 62,
            h: 86,
            facing: offset >= 0 ? 1 : -1,
            duration: 0.48,
            frameCount: 5,
          });
        }
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.abs(ecx - cx) <= 78 && Math.abs(ecy - cy) <= 58) {
            e.burnTimer = Math.max(e.burnTimer ?? 0, 4.2);
            e.burnDps = Math.max(e.burnDps ?? 0, 18);
            e.staggerTimer = Math.max(e.staggerTimer ?? 0, 0.55);
            this.damageEnemy(e, dmg, ecx >= cx ? 1 : -1, true);
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 95) {
            this.damageBoss(dmg, true);
          }
        }
        if (this.arenaMode) {
          this.tryHitArenaRivalCircle(cx, cy, 86, dmg, true, {
            burn: true,
            burnDps: 18,
            fxKind: 'demon_hellfire',
          });
        }
        this.spawnBurst(cx, cy, '#ef4444', 18, 155, false, {
          shape: 'ember',
          palette: ['#fde047', '#fb923c', '#f97316', '#ef4444', '#be123c', '#a855f7'],
          upwardBias: -48,
          curl: 36,
        });
        this.spawnBurst(cx, cy, '#fb923c', 12, 138, false, {
          shape: 'star_glint',
          palette: ['#fde047', '#fb923c', '#f43f5e', '#d946ef'],
        });
      } else if (key === 'E') {
        // Shadow Dash: invulnerable crimson flame blitz slashing & igniting foes along path
        p.dashDir = dir;
        p.shadowStepTimer = 0.26;
        this.prevShadowStepActive = true;
        p.invulnTimer = Math.max(p.invulnTimer, 0.45);
        p.vy = 0;
        this.squashX = 1.28;
        this.squashY = 0.78;
        audio.playSfx('raceDemonDash');
        this.spawnMagicFx({
          kind: 'demon_shadow_dash_fx',
          x: cx + dir * 10,
          y: cy,
          w: 92,
          h: 50,
          facing: dir,
          duration: 0.44,
          frameCount: 7,
          followPlayer: true,
        });
        this.spawnBurst(cx, cy, '#fb923c', 18, 155, false, {
          shape: 'ember',
          palette: ['#fde047', '#fb923c', '#f97316', '#e11d48', '#881337'],
          curl: 28,
        });
        this.spawnBurst(cx, cy, '#e11d48', 12, 138, false, {
          shape: 'ribbon_arc',
          palette: ['#fde047', '#fb923c', '#f43f5e', '#be123c'],
        });
      } else {
        // R (ULTIMATE): Demonic Form — Abyssal Metamorphosis + massive inferno shockwave + twin crescent fangs
        p.castAnimTimer = 0.5;
        p.demonicFormTimer = 7.5;
        p.invulnTimer = Math.max(p.invulnTimer, 0.9);
        audio.playSfx('raceDemonUlt');
        this.triggerShake(0.35, 5.2);
        this.spawnMagicFx({
          kind: 'demon_form_ult',
          x: cx,
          y: cy,
          w: 126,
          h: 126,
          facing: dir,
          duration: 0.86,
          frameCount: 6,
          followPlayer: true,
        });
        for (const offset of [-48, 48]) {
          this.spawnMagicFx({
            kind: 'demon_hellfire_erupt',
            x: cx + offset,
            y: p.y + p.h - 2,
            w: 58,
            h: 82,
            facing: offset >= 0 ? 1 : -1,
            duration: 0.56,
            frameCount: 5,
          });
        }
        this.spawnBurst(cx, cy, '#be123c', 18, 175, false, {
          shape: 'ember',
          palette: ['#fde047', '#fb923c', '#f97316', '#e11d48', '#c084fc'],
          curl: 40,
        });
        this.spawnBurst(cx, cy, '#ef4444', 14, 155, false, {
          shape: 'ribbon_arc',
          palette: ['#fde047', '#fb923c', '#ef4444', '#d946ef'],
        });
        this.spawnBurst(cx, cy, '#fb923c', 12, 140, false, {
          shape: 'star_glint',
          palette: ['#fde047', '#fb923c', '#f43f5e', '#c084fc'],
        });
        this.spawnNiagaraEmitter({
          x: cx,
          y: cy,
          primaryColor: '#f43f5e',
          palette: ['#fde047', '#fb923c', '#f43f5e', '#c084fc'],
          count: 4,
          speedMin: 0,
          speedMax: 0,
          upwardBias: 0,
          sizeMin: 6,
          sizeMax: 9.5,
          lifeMin: 0.28,
          lifeMax: 0.44,
          gravity: 0,
          shape: 'ring_pulse',
        });
        const ultDmg = 64 + Math.round(swordPower * 0.7);
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.hypot(ecx - cx, ecy - cy) <= 135) {
            e.burnTimer = Math.max(e.burnTimer ?? 0, 5.0);
            e.burnDps = Math.max(e.burnDps ?? 0, 22);
            this.damageEnemy(e, ultDmg, ecx >= cx ? 1 : -1, true, 'impale');
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 155) {
            this.damageBoss(ultDmg, true);
          }
        }
        if (this.arenaMode) {
          this.tryHitArenaRivalCircle(cx, cy, 145, ultDmg, true, {
            burn: true,
            burnDps: 20,
            fxKind: 'demon_form_ult',
          });
        }
        for (const sDir of [-1, 1] as const) {
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: 'crescent_wave',
            x: cx - 12,
            y: cy - 16,
            w: 24,
            h: 32,
            vx: sDir * 290,
            vy: 0,
            damage: Math.round(ultDmg * 0.72),
            life: 0.95,
            pierce: 5,
            tint: '#e11d48',
            accentTint: '#f97316',
            swordAbility: 'demon_crimson_rend',
            dead: false,
          });
        }
      }
      this.emitHud();
      return;
    }

    // ---------------- HYBRID SKILLS ----------------
    if (this.selectedRace === 'hybrid') {
      if (key === 'Q') {
        // Dual Strike: intersecting Electric-Blue Light & Neon-Violet Shadow waves
        p.swordCastTimer = 0.22;
        p.castAnimTimer = 0.24;
        audio.playSfx('raceDualStrike');
        const dmg = 34 + Math.round(swordPower * 0.45);
        this.spawnMagicFx({
          kind: 'hybrid_dual_strike',
          x: cx + dir * 24,
          y: cy,
          w: 68,
          h: 50,
          facing: dir,
          duration: 0.36,
          frameCount: 5,
        });
        for (const [idx, vyOff] of ([-26, 26] as const).entries()) {
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: true,
            kind: 'crescent_wave',
            x: cx + dir * 6 - 10,
            y: cy - 11,
            w: 20,
            h: 22,
            vx: dir * 280,
            vy: vyOff,
            damage: Math.round(dmg * 0.68),
            life: 0.9,
            pierce: 3,
            tint: idx === 0 ? '#38bdf8' : '#a855f7',
            accentTint: idx === 0 ? '#ffffff' : '#e879f9',
            swordAbility: idx === 0 ? 'race_hybrid_light_wave' : 'race_hybrid_shadow_wave',
            dead: false,
          });
        }
        this.spawnBurst(cx + dir * 14, cy, '#38bdf8', 14, 128, true, {
          shape: 'ribbon_arc',
          palette: ['#ffffff', '#67e8f9', '#38bdf8', '#a855f7', '#e879f9', '#fde047'],
          curl: 30,
        });
        this.spawnBurst(cx + dir * 14, cy, '#a855f7', 12, 120, true, {
          shape: 'star_glint',
          palette: ['#f5d0fe', '#e879f9', '#67e8f9', '#38bdf8'],
        });
        this.triggerShake(0.12, 2.4);
      } else if (key === 'F') {
        // Fusion Shield: 2-charge crackling Electric-Blue & Violet barrier + counter blast
        p.castAnimTimer = 0.28;
        p.shieldTimer = 8.0;
        p.shieldCharges = 2;
        p.raceShieldKind = 'fusion';
        p.invulnTimer = Math.max(p.invulnTimer, 0.5);
        audio.playSfx('raceFusionShield');
        this.spawnMagicFx({
          kind: 'hybrid_fusion_shield',
          x: cx,
          y: cy,
          w: 62,
          h: 62,
          facing: dir,
          duration: 0.46,
          frameCount: 5,
          followPlayer: true,
        });
        this.damageNearbyEnemies(cx, cy, 80, 26 + Math.round(swordPower * 0.32), -1, '#38bdf8', { push: 14 });
        this.spawnBurst(cx, cy, '#38bdf8', 16, 130, true, {
          shape: 'spark',
          palette: ['#ffffff', '#67e8f9', '#38bdf8', '#c084fc', '#e879f9'],
          curl: 28,
        });
        this.spawnBurst(cx, cy, '#a855f7', 10, 118, true, {
          shape: 'star_glint',
          palette: ['#e0f2fe', '#f0abfc', '#818cf8', '#fde047'],
          attachPlayer: true,
        });
      } else if (key === 'E') {
        // Balance Aura: restores 25% HP & 30 MP + 6.5s 5-Star-Orb Overdrive buff
        p.castAnimTimer = 0.3;
        p.balanceAuraTimer = 6.5;
        const healAmt = Math.max(18, Math.round(p.maxHp * 0.25));
        p.hp = Math.min(p.maxHp, p.hp + healAmt);
        p.mp = Math.min(p.maxMp, p.mp + 30);
        audio.playSfx('raceBalanceAura');
        this.spawnMagicFx({
          kind: 'hybrid_balance_aura',
          x: cx,
          y: cy,
          w: 68,
          h: 68,
          facing: dir,
          duration: 0.54,
          frameCount: 5,
          followPlayer: true,
        });
        this.addFloatingText(cx - 8, p.y - 20, `+${healAmt} HP`, '#38bdf8', 'heal');
        this.spawnBurst(cx, cy, '#38bdf8', 16, 116, true, {
          shape: 'star_glint',
          palette: ['#ffffff', '#67e8f9', '#38bdf8', '#e879f9', '#fde047'],
          upwardBias: -36,
          gravity: -20,
          attachPlayer: true,
        });
        this.spawnBurst(cx, cy, '#c084fc', 12, 112, true, {
          shape: 'ribbon_arc',
          palette: ['#67e8f9', '#818cf8', '#c084fc', '#f0abfc'],
          upwardBias: -28,
        });
      } else {
        // R (ULTIMATE): Fusion Blast — centered radial Electric-Blue & Neon-Violet crystalline nova + Overdrive
        p.castAnimTimer = 0.52;
        p.balanceAuraTimer = 6.5;
        p.invulnTimer = Math.max(p.invulnTimer, 0.9);
        audio.playSfx('raceFusionUlt');
        this.triggerShake(0.34, 5.0);
        this.spawnMagicFx({
          kind: 'hybrid_fusion_blast_ult',
          x: cx,
          y: cy,
          w: 210,
          h: 112,
          facing: dir,
          duration: 0.88,
          frameCount: 6,
        });
        const ultDmg = 66 + Math.round(swordPower * 0.72);
        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          const ecx = e.x + e.w / 2;
          const ecy = e.y + e.h / 2;
          if (Math.hypot(ecx - cx, ecy - cy) <= 165) {
            this.damageEnemy(e, ultDmg, ecx >= cx ? 1 : -1, true, 'bisect');
          }
        }
        if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 180) {
            this.damageBoss(ultDmg, true);
          }
        }
        if (this.arenaMode) {
          this.tryHitArenaRivalCircle(cx, cy, 165, ultDmg, true, { fxKind: 'hybrid_fusion_ult' });
        }
        this.spawnBurst(cx, cy, '#38bdf8', 16, 175, true, {
          shape: 'spark',
          palette: ['#ffffff', '#67e8f9', '#38bdf8', '#2563eb', '#e879f9', '#fde047'],
          curl: 36,
        });
        this.spawnBurst(cx, cy, '#2563eb', 12, 155, true, {
          shape: 'ribbon_arc',
          palette: ['#67e8f9', '#818cf8', '#c084fc', '#f0abfc'],
        });
        this.spawnBurst(cx, cy, '#a855f7', 12, 165, true, {
          shape: 'star_glint',
          palette: ['#ffffff', '#67e8f9', '#f0abfc', '#fde047'],
        });
        this.spawnBurst(cx, cy, '#e879f9', 10, 148, true, {
          shape: 'void_wisp',
          palette: ['#a855f7', '#e879f9', '#38bdf8', '#818cf8'],
        });
        this.spawnNiagaraEmitter({
          x: cx,
          y: cy,
          primaryColor: '#38bdf8',
          palette: ['#ffffff', '#67e8f9', '#c084fc', '#e879f9'],
          count: 4,
          speedMin: 0,
          speedMax: 0,
          upwardBias: 0,
          sizeMin: 6,
          sizeMax: 9.5,
          lifeMin: 0.3,
          lifeMax: 0.46,
          gravity: 0,
          shape: 'ring_pulse',
          glow: true,
        });
      }
      this.emitHud();
      return;
    }

    // ---------------- SHADOW SKILLS ----------------
    if (key === 'Q') {
      // Shadow Strike: guard-piercing phantom lunge crescent slash
      p.swordSlashTimer = 0.22;
      p.attackAnimMax = 0.22;
      p.vx = dir * 210;
      audio.playSfx('raceShadowStrike');
      const dmg = 36 + Math.round(swordPower * 0.48);
      this.spawnMagicFx({
        kind: 'shadow_strike_slash',
        x: cx + dir * 26,
        y: cy,
        w: 68,
        h: 48,
        facing: dir,
        duration: 0.32,
        frameCount: 4,
      });
      for (const e of this.enemies) {
        if (e.dead || (e.deathTimer ?? 0) > 0) continue;
        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        if (Math.abs(ecx - (cx + dir * 28)) <= 48 && Math.abs(ecy - cy) <= 28) {
          e.voidMarkedTimer = Math.max(e.voidMarkedTimer ?? 0, 3.0);
          this.damageEnemy(e, dmg, dir, true, 'impale');
        }
      }
      if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
        if (this.rectsOverlap(cx + (dir === 1 ? 0 : -68), cy - 26, 68, 52, this.boss.x, this.boss.y, this.boss.w, this.boss.h)) {
          this.boss.voidMarkedTimer = Math.max(this.boss.voidMarkedTimer ?? 0, 3.0);
          this.damageBoss(dmg, true);
        }
      }
      if (this.arenaMode) {
        this.tryHitArenaRivalRect(cx + (dir === 1 ? 0 : -68), cy - 28, 68, 56, dmg, true, { fxKind: 'shadow_strike' });
      }
      this.spawnBurst(cx + dir * 18, cy, '#9333ea', 16, 138, true, {
        shape: 'void_wisp',
        palette: ['#f5d0fe', '#e879f9', '#a855f7', '#6d28d9', '#67e8f9'],
        curl: 32,
      });
      this.spawnBurst(cx + dir * 18, cy, '#e879f9', 10, 118, true, {
        shape: 'ribbon_arc',
        palette: ['#f5d0fe', '#c084fc', '#67e8f9', '#f43f5e'],
      });
      this.triggerShake(0.12, 2.5);
    } else if (key === 'F') {
      // Void Touch: abyssal Black-Hole Eclipse sphere & void chains ensnare foes in range
      p.castAnimTimer = 0.28;
      audio.playSfx('raceVoidTouch');
      this.triggerShake(0.16, 2.8);
      const dmg = 32 + Math.round(swordPower * 0.4);
      this.spawnMagicFx({
        kind: 'shadow_void_touch',
        x: cx + dir * 28,
        y: cy,
        w: 60,
        h: 60,
        facing: dir,
        duration: 0.44,
        frameCount: 5,
      });
      for (const e of this.enemies) {
        if (e.dead || (e.deathTimer ?? 0) > 0) continue;
        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        if (Math.hypot(ecx - cx, ecy - cy) <= 135) {
          e.voidMarkedTimer = 5.5;
          e.slowTimer = Math.max(e.slowTimer ?? 0, 3.2);
          e.staggerTimer = Math.max(e.staggerTimer ?? 0, 0.45);
          this.spawnCombatBeam({
            kind: 'drain_tether',
            x1: cx + dir * 18,
            y1: cy,
            x2: ecx,
            y2: ecy,
            color: '#7c3aed',
            accent: '#e879f9',
            width: 3.5,
            life: 0.34,
          });
          this.spawnMagicFx({
            kind: 'shadow_void_touch',
            x: ecx,
            y: ecy,
            w: 44,
            h: 44,
            facing: ecx >= cx ? 1 : -1,
            duration: 0.42,
            frameCount: 5,
          });
          this.damageEnemy(e, dmg, ecx >= cx ? 1 : -1, true);
        }
      }
      if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
        const bx = this.boss.x + this.boss.w / 2;
        const by = this.boss.y + this.boss.h / 2;
        if (Math.hypot(bx - cx, by - cy) <= 155) {
          this.boss.voidMarkedTimer = 5.5;
          this.spawnCombatBeam({
            kind: 'drain_tether',
            x1: cx + dir * 18,
            y1: cy,
            x2: bx,
            y2: by,
            color: '#7c3aed',
            accent: '#e879f9',
            width: 4,
            life: 0.36,
          });
          this.spawnMagicFx({
            kind: 'shadow_void_touch',
            x: bx,
            y: by,
            w: 56,
            h: 56,
            facing: bx >= cx ? 1 : -1,
            duration: 0.44,
            frameCount: 5,
          });
          this.damageBoss(dmg, true);
        }
      }
      if (this.arenaMode && this.arenaRival && this.arenaRival.hp > 0) {
        const rx = this.arenaRival.x + 6;
        const ry = this.arenaRival.y + 7.5;
        if (Math.hypot(rx - cx, ry - cy) <= 145) {
          this.spawnCombatBeam({
            kind: 'drain_tether',
            x1: cx + dir * 18,
            y1: cy,
            x2: rx,
            y2: ry,
            color: '#7c3aed',
            accent: '#e879f9',
            width: 3.5,
            life: 0.34,
          });
          this.tryHitArenaRivalCircle(rx, ry, 28, dmg, true, { slow: true, fxKind: 'void_touch' });
        }
      }
      this.spawnBurst(cx + dir * 24, cy, '#7c3aed', 18, 128, true, {
        shape: 'void_wisp',
        palette: ['#f5d0fe', '#e879f9', '#a855f7', '#6d28d9', '#67e8f9'],
        curl: 42,
      });
    } else if (key === 'E') {
      // Shadow Step: instant blink teleport behind nearest threat + 3 phantom clones + purple warp beam
      audio.playSfx('raceShadowStep');
      const oldX = p.x;
      const oldY = p.y;
      const oldCx = cx;
      const oldCy = cy;
      this.spawnMagicFx({
        kind: 'shadow_step_warp',
        x: oldCx,
        y: oldCy,
        w: 48,
        h: 48,
        facing: dir,
        duration: 0.3,
        frameCount: 4,
      });

      let targetX: number | null = null;
      let targetY: number | null = null;
      let targetFacing: 1 | -1 = dir;
      let bestDist = 175;
      for (const e of this.enemies) {
        if (e.dead || (e.deathTimer ?? 0) > 0) continue;
        const d = Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy);
        if (d < bestDist) {
          bestDist = d;
          const behindX = e.x + e.w / 2 + (e.x + e.w / 2 >= cx ? 20 : -20 - p.w);
          targetX = behindX;
          targetY = e.y + e.h - p.h;
          targetFacing = (e.x + e.w / 2 >= behindX ? 1 : -1) as 1 | -1;
        }
      }
      if (targetX === null && this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
        const dBoss = Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy);
        if (dBoss < 195) {
          const behindX = this.boss.x + this.boss.w / 2 + (this.boss.x + this.boss.w / 2 >= cx ? 28 : -28 - p.w);
          targetX = behindX;
          targetY = this.boss.y + this.boss.h - p.h;
          targetFacing = (this.boss.x + this.boss.w / 2 >= behindX ? 1 : -1) as 1 | -1;
        }
      }
      if (targetX === null && this.arenaMode && this.arenaRival && this.arenaRival.hp > 0) {
        const rx = this.arenaRival.x + 6;
        const ry = this.arenaRival.y + 7.5;
        if (Math.hypot(rx - cx, ry - cy) < 195) {
          const behindX = rx + (rx >= cx ? 22 : -22 - p.w);
          targetX = behindX;
          targetY = this.arenaRival.y;
          targetFacing = (rx >= behindX ? 1 : -1) as 1 | -1;
        }
      }
      if (targetX === null || targetY === null) {
        targetX = p.x + dir * 74;
        targetY = p.y;
      }

      // Clamp to non-solid tile along step
      const clampedX = Math.max(TILE + 2, Math.min((this.mapW - 1) * TILE - p.w - 2, targetX));
      const txTest = Math.floor((clampedX + p.w / 2) / TILE);
      const tyTest = Math.floor((targetY + p.h / 2) / TILE);
      if (!this.isSolidTile(txTest, tyTest)) {
        p.x = clampedX;
        p.y = Math.max(TILE, Math.min((this.mapH - 2) * TILE - p.h, targetY));
      } else {
        for (let step = 4; step >= 1; step--) {
          const tryX = Math.max(TILE + 2, Math.min((this.mapW - 1) * TILE - p.w - 2, p.x + dir * (step * 16)));
          if (!this.isSolidTile(Math.floor((tryX + p.w / 2) / TILE), Math.floor((p.y + p.h / 2) / TILE))) {
            p.x = tryX;
            break;
          }
        }
      }

      p.facing = targetFacing;
      p.invulnTimer = Math.max(p.invulnTimer, 0.45);
      p.vy = Math.min(p.vy, -30);
      const newCx = p.x + p.w / 2;
      const newCy = p.y + p.h / 2;
      for (const [idx, t] of [0, 0.36, 0.72].entries()) {
        p.afterimages.push({
          x: oldX + (p.x - oldX) * t,
          y: oldY + (p.y - oldY) * t,
          facing: p.facing,
          alpha: 0.45 + idx * 0.24,
          tint: '#9333ea',
        });
      }
      this.spawnCombatBeam({
        kind: 'lightning',
        x1: oldCx,
        y1: oldCy,
        x2: newCx,
        y2: newCy,
        color: '#9333ea',
        accent: '#e879f9',
        coreColor: '#f5d0fe',
        width: 5.5,
        life: 0.34,
      });
      this.spawnMagicFx({
        kind: 'shadow_step_warp',
        x: newCx,
        y: newCy,
        w: 52,
        h: 52,
        facing: p.facing,
        duration: 0.32,
        frameCount: 4,
      });
      this.damageNearbyEnemies(newCx, newCy, 54, 28 + Math.round(swordPower * 0.35), -1, '#e879f9');
      this.spawnBurst(newCx, newCy, '#9333ea', 16, 138, true, {
        shape: 'void_wisp',
        palette: ['#f5d0fe', '#e879f9', '#a855f7', '#67e8f9', '#6d28d9'],
      });
      this.spawnBurst(newCx, newCy, '#e879f9', 10, 118, true, {
        shape: 'star_glint',
        palette: ['#f5d0fe', '#e879f9', '#67e8f9', '#c084fc'],
      });
    } else {
      // R (ULTIMATE): Shadow Domain — expands a colossal Eclipse Portal + 4 Monoliths + Obsidian Chains
      p.castAnimTimer = 0.5;
      p.shadowDomainTimer = 7.0;
      p.shadowDomainX = cx;
      p.shadowDomainY = cy;
      this.raceDomainTickTimer = 0.1;
      p.invulnTimer = Math.max(p.invulnTimer, 0.9);
      audio.playSfx('raceShadowDomainUlt');
      this.triggerShake(0.32, 4.8);
      this.spawnMagicFx({
        kind: 'shadow_domain_ult',
        x: cx,
        y: cy,
        w: 175,
        h: 175,
        facing: dir,
        duration: 0.9,
        frameCount: 6,
      });
      const ultDmg = 54 + Math.round(swordPower * 0.62);
      for (const e of this.enemies) {
        if (e.dead || (e.deathTimer ?? 0) > 0) continue;
        const ecx = e.x + e.w / 2;
        const ecy = e.y + e.h / 2;
        if (Math.hypot(ecx - cx, ecy - cy) <= 175) {
          e.voidMarkedTimer = Math.max(e.voidMarkedTimer ?? 0, 5.0);
          e.slowTimer = Math.max(e.slowTimer ?? 0, 3.5);
          this.damageEnemy(e, ultDmg, ecx >= cx ? 1 : -1, true, 'impale');
        }
      }
      if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
        if (Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy) <= 190) {
          this.boss.voidMarkedTimer = Math.max(this.boss.voidMarkedTimer ?? 0, 5.0);
          this.damageBoss(ultDmg, true);
        }
      }
      if (this.arenaMode) {
        this.tryHitArenaRivalCircle(cx, cy, 175, ultDmg, true, { slow: true, fxKind: 'shadow_domain_ult' });
      }
      this.spawnBurst(cx, cy, '#7c3aed', 22, 175, true, {
        shape: 'void_wisp',
        palette: ['#f5d0fe', '#e879f9', '#a855f7', '#6d28d9', '#67e8f9', '#f43f5e'],
        curl: 44,
      });
      this.spawnBurst(cx, cy, '#e879f9', 14, 155, true, {
        shape: 'ribbon_arc',
        palette: ['#f5d0fe', '#e879f9', '#67e8f9', '#c084fc'],
      });
      this.spawnBurst(cx, cy, '#c084fc', 12, 140, true, {
        shape: 'star_glint',
        palette: ['#f5d0fe', '#e879f9', '#67e8f9', '#fde047'],
      });
    }
    this.emitHud();
  }

  // -------------------------------------------------------------------------
  // Tile & Platform Collision
  // -------------------------------------------------------------------------

  private isSolidTile(tx: number, ty: number): boolean {
    if (ty < 0) return false;
    if (tx < 0 || tx >= this.mapW || ty >= this.mapH) return true;
    const ch = this.grid[ty][tx];
    if (ch === '#') return true;
    if (ch === 'B' || ch === 'R') {
      const blk = this.breakables.get(`${tx},${ty}`);
      return Boolean(blk && !blk.broken);
    }
    return false;
  }

  private isOneWayTile(tx: number, ty: number): boolean {
    if (tx < 0 || tx >= this.mapW || ty < 0 || ty >= this.mapH) return false;
    return this.grid[ty][tx] === '=';
  }

  private touchesSpike(x: number, y: number, w: number, h: number): boolean {
    const minTx = Math.floor(x / TILE);
    const maxTx = Math.floor((x + w) / TILE);
    const minTy = Math.floor(y / TILE);
    const maxTy = Math.min(this.mapH - 1, Math.floor((y + h + 6) / TILE));
    for (let ty = minTy; ty <= maxTy; ty++) {
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (tx >= 0 && tx < this.mapW && ty >= 0 && ty < this.mapH && this.grid[ty][tx] === '^') {
          const topBlocked = ty > 0 && this.isSolidTile(tx, ty - 1);
          const tipOffset = topBlocked ? 5 : -4;
          if (y + h > ty * TILE + tipOffset && x + w > tx * TILE + 2 && x < (tx + 1) * TILE - 2) {
            return true;
          }
        }
      }
    }
    return false;
  }

  private rebuildWorldBVH(): void {
    const boxes = buildGridBoxes(
      this.mapW,
      this.mapH,
      TILE,
      (tx, ty) => this.grid[ty]?.[tx] === '#',
      (tx, ty) => {
        const ch = this.grid[ty]?.[tx];
        if (ch !== 'B' && ch !== 'R') return false;
        const blk = this.breakables.get(`${tx},${ty}`);
        return Boolean(blk && !blk.broken);
      }
    );
    const worldPxW = this.mapW * TILE;
    const worldPxH = this.mapH * TILE;
    boxes.push(
      { minX: -TILE * 4, minY: -TILE * 8, maxX: 0, maxY: worldPxH + TILE * 4, kind: 'solid' },
      { minX: worldPxW, minY: -TILE * 8, maxX: worldPxW + TILE * 4, maxY: worldPxH + TILE * 4, kind: 'solid' },
      { minX: -TILE * 4, minY: worldPxH, maxX: worldPxW + TILE * 4, maxY: worldPxH + TILE * 4, kind: 'solid' }
    );
    this.worldBVH.build(boxes);
  }

  private raycastGroundY(cx: number, startY: number, maxDist = 140): number {
    const hit = this.worldBVH.rayCast(cx, startY, 0, maxDist);
    let groundY = hit.hit ? hit.y : startY + maxDist;

    const tx = Math.floor(cx / TILE);
    if (tx >= 0 && tx < this.mapW) {
      const startTy = Math.max(0, Math.floor(startY / TILE));
      const endTy = Math.min(this.mapH - 1, Math.floor(groundY / TILE));
      for (let ty = startTy; ty <= endTy; ty++) {
        if (this.isOneWayTile(tx, ty)) {
          const topY = ty * TILE;
          if (topY >= startY - 1 && topY < groundY) {
            groundY = topY;
            break;
          }
        }
      }
    }

    for (const mp of this.movingPlatforms) {
      if (cx >= mp.x && cx <= mp.x + mp.w && mp.y >= startY - 2 && mp.y < groundY) {
        groundY = mp.y;
      }
    }

    for (const hz of this.arenaHazards) {
      if (
        hz.kind === 'chain_platform' &&
        !hz.dead &&
        cx >= hz.x &&
        cx <= hz.x + hz.w &&
        hz.y >= startY - 2 &&
        hz.y < groundY
      ) {
        groundY = hz.y;
      }
    }

    return groundY;
  }

  private hasLineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
    return this.worldBVH.hasLineOfSight(ax, ay, bx, by);
  }

  private movePlayerX(dx: number): void {
    const p = this.player;
    p.onWall = 0;

    const fastMeleeLunge = p.swordSlashTimer > 0 && Math.abs(p.vx) > 155;
    const canBreak = p.dashTimer > 0 || p.shadowStepTimer > 0 || fastMeleeLunge;

    let remDx = dx;
    let hitWall = false;
    let hitSide: -1 | 1 = dx >= 0 ? 1 : -1;

    if (Math.abs(remDx) > 1e-5) {
      for (let iter = 0; iter < 4; iter++) {
        const sweep = this.worldBVH.sweepBox(p.x, p.y + 0.6, p.w, p.h - 1.2, remDx, 0);
        if (!sweep.hit || !sweep.box) {
          p.x += remDx;
          remDx = 0;
          break;
        }
        if (
          sweep.box.kind === 'breakable' &&
          canBreak &&
          sweep.box.tx !== undefined &&
          sweep.box.ty !== undefined
        ) {
          const blk = this.breakables.get(`${sweep.box.tx},${sweep.box.ty}`);
          if (blk && !blk.broken) {
            const adv = remDx * sweep.fraction;
            p.x += adv;
            remDx -= adv;
            this.shatterBlock(blk);
            continue;
          }
        }
        if (remDx >= 0) {
          p.x = Math.min(p.x + remDx, sweep.box.minX - p.w - JOLT_PENETRATION_SLOP);
          hitSide = 1;
        } else {
          p.x = Math.max(p.x + remDx, sweep.box.maxX + JOLT_PENETRATION_SLOP);
          hitSide = -1;
        }
        hitWall = true;
        break;
      }
    }

    if (hitWall) {
      p.onWall = hitSide;
      if (fastMeleeLunge && dx !== 0) {
        p.vx = -Math.sign(dx) * 62;
        this.spawnBurst(dx >= 0 ? p.x + p.w : p.x, p.y + p.h * 0.5, '#fde047', 6, 85, (this.level.phase ?? 1) !== 2);
      } else {
        p.vx = 0;
      }
    } else {
      const minTy = Math.floor((p.y + 1) / TILE);
      const maxTy = Math.floor((p.y + p.h - 1) / TILE);
      const probeTxRight = Math.floor((p.x + p.w + 3.0) / TILE);
      const probeTxLeft = Math.floor((p.x - 3.0) / TILE);
      for (let ty = minTy; ty <= maxTy; ty++) {
        if (this.isSolidTile(probeTxRight, ty)) p.onWall = 1;
        else if (this.isSolidTile(probeTxLeft, ty)) p.onWall = -1;
      }
    }
  }

  private movePlayerY(dy: number): void {
    const p = this.player;
    const prevBottom = p.y + p.h;
    p.onGround = false;

    if (dy >= 0) {
      const sweep = this.worldBVH.sweepBox(p.x + 0.8, p.y, p.w - 1.6, p.h, 0, dy);
      let targetY = p.y + dy;
      let hitStaticGround = false;
      if (sweep.hit && sweep.box) {
        const stopY = sweep.box.minY - p.h - JOLT_PENETRATION_SLOP;
        if (stopY <= targetY) {
          targetY = stopY;
          hitStaticGround = true;
        }
      }

      const minTx = Math.floor((p.x + 1) / TILE);
      const maxTx = Math.floor((p.x + p.w - 1) / TILE);
      if (this.oneWayDropTimer <= 0) {
        const startTy = Math.max(0, Math.floor((prevBottom - 3) / TILE));
        const endTy = Math.min(this.mapH - 1, Math.floor((targetY + p.h) / TILE));
        for (let ty = startTy; ty <= endTy; ty++) {
          const platTop = ty * TILE;
          if (prevBottom <= platTop + 3 && targetY + p.h >= platTop) {
            let hitOneWay = false;
            for (let tx = minTx; tx <= maxTx; tx++) {
              if (this.isOneWayTile(tx, ty)) {
                targetY = platTop - p.h - JOLT_PENETRATION_SLOP;
                hitStaticGround = true;
                hitOneWay = true;
                break;
              }
            }
            if (hitOneWay) break;
          }
        }
      }

      for (const mp of this.movingPlatforms) {
        if (
          p.x + p.w > mp.x + 1 &&
          p.x < mp.x + mp.w - 1 &&
          prevBottom <= mp.y + 4 &&
          targetY + p.h >= mp.y
        ) {
          targetY = mp.y - p.h;
          hitStaticGround = true;
        }
      }

      for (const hz of this.arenaHazards) {
        if (
          hz.kind === 'chain_platform' &&
          !hz.dead &&
          p.x + p.w > hz.x + 1 &&
          p.x < hz.x + hz.w - 1 &&
          prevBottom <= hz.y + 5 &&
          targetY + p.h >= hz.y
        ) {
          targetY = hz.y - p.h;
          hitStaticGround = true;
        }
      }

      p.y = targetY;
      if (hitStaticGround) {
        p.vy = 0;
        p.onGround = true;
      }
    } else {
      // Prevent Kael from jumping above the top boundary of the screen/map
      if (p.y + dy < 6) {
        p.y = 6;
        if (p.vy < 0) p.vy = 0;
        return;
      }
      const sweep = this.worldBVH.sweepBox(p.x + 0.8, p.y, p.w - 1.6, p.h, 0, dy);
      if (!sweep.hit || !sweep.box) {
        p.y += dy;
        return;
      }
      const contactY = sweep.box.maxY + JOLT_PENETRATION_SLOP;
      const minTx = Math.floor((p.x + 1) / TILE);
      const maxTx = Math.floor((p.x + p.w - 1) / TILE);
      const headTy = Math.floor((contactY - 0.5) / TILE);
      const blockedTxs: number[] = [];
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (this.isSolidTile(tx, headTy)) {
          blockedTxs.push(tx);
        }
      }
      if (blockedTxs.length === 1 && maxTx > minTx) {
        // 4px head-bonk corner correction when clipping only one outer tile edge
        const btx = blockedTxs[0];
        const bodyMinTy = Math.floor((contactY + 2) / TILE);
        const bodyMaxTy = Math.floor((contactY + p.h - 1) / TILE);
        const isClearAt = (candX: number): boolean => {
          const cMinTx = Math.floor((candX + 1) / TILE);
          const cMaxTx = Math.floor((candX + p.w - 1) / TILE);
          for (let ty = Math.min(headTy, bodyMinTy); ty <= bodyMaxTy; ty++) {
            for (let tx = cMinTx; tx <= cMaxTx; tx++) {
              if (this.isSolidTile(tx, ty)) return false;
            }
          }
          return true;
        };
        if (btx === minTx) {
          const overlap = (minTx + 1) * TILE - p.x;
          const nudgeX = (minTx + 1) * TILE + 0.05;
          if (overlap > 0 && overlap <= 4.0 && isClearAt(nudgeX)) {
            p.x = nudgeX;
            p.y += dy;
            return;
          }
        } else if (btx === maxTx) {
          const overlap = p.x + p.w - maxTx * TILE;
          const nudgeX = maxTx * TILE - p.w - 0.05;
          if (overlap > 0 && overlap <= 4.0 && isClearAt(nudgeX)) {
            p.x = nudgeX;
            p.y += dy;
            return;
          }
        }
      }
      p.y = Math.min(p.y, Math.max(p.y + dy, contactY));
      p.vy = 0;
    }
  }

  private shatterBlock(blk: BreakableBlock): void {
    if (blk.broken) return;
    blk.broken = true;
    this.rebuildWorldBVH();
    audio.playSfx('breakBlock');
    this.triggerShake(0.1, 1.5);
    this.spawnBurst(blk.x + 8, blk.y + 8, '#cbd5e1', 14, 125);
    this.spawnBurst(blk.x + 8, blk.y + 8, '#38bdf8', 6, 95, true);
    this.score += 50;

    if (blk.reward) {
      this.collectibles.push(this.createCollectible(blk.reward, blk.x + 2, blk.y + 2));
      if (blk.reward === 'aether_shard') this.totalShardsInLevel++;
    }
  }

  // -------------------------------------------------------------------------
  // Projectiles, Enemies, Boss
  // -------------------------------------------------------------------------

  private updateProjectiles(dt: number): void {
    const p = this.player;
    for (const proj of this.projectiles) {
      if (proj.dead) continue;
      proj.life -= dt;
      if (proj.life <= 0) {
        proj.dead = true;
        continue;
      }

      // Boomerang Scythe Physics (flies out smoothly, then slashes backward toward Kael!)
      if (proj.boomerang) {
        proj.boomerangAge = (proj.boomerangAge ?? 0) + dt;
        const pcx = p.x + p.w / 2;
        const pcy = p.y + p.h / 2;
        const curX = proj.x + proj.w / 2;
        const curY = proj.y + proj.h / 2;
        if (!proj.boomerangReversed) {
          proj.vx *= Math.max(0.55, 1 - dt * 2.1);
          proj.vy *= Math.max(0.55, 1 - dt * 2.1);
          if (proj.boomerangAge >= 0.3) {
            proj.boomerangReversed = true;
            proj.hitIds = [];
            proj.hitBoss = false;
          }
        } else {
          const dx = pcx - curX;
          const dy = pcy - curY;
          const dist = Math.hypot(dx, dy) || 1;
          if (dist < 14 && proj.boomerangAge > 0.42) {
            proj.dead = true;
            continue;
          }
          const spd = Math.min(460, 260 + (proj.boomerangAge - 0.3) * 520);
          proj.vx = (dx / dist) * spd;
          proj.vy = (dy / dist) * spd;
        }
      } else if (proj.hoverSpin && proj.hoverSpin > 0 && proj.hitIds && proj.hitIds.length > 0) {
        // Wing-Chakram lingers spinning inside struck enemy cluster
        proj.hoverSpin -= dt;
        proj.vx *= Math.max(0.75, 1 - dt * 5.5);
        proj.vy *= Math.max(0.75, 1 - dt * 5.5);
      }

      if (proj.homing && proj.homing > 0 && !proj.boomerang) {
        let tx = 0;
        let ty = 0;
        let hasTarget = false;
        if (!proj.fromPlayer) {
          tx = p.x + p.w / 2 - (proj.x + proj.w / 2);
          ty = p.y + p.h / 2 - (proj.y + proj.h / 2);
          hasTarget = true;
        } else {
          let bestDist = 260;
          const cx = proj.x + proj.w / 2;
          const cy = proj.y + proj.h / 2;
          for (const e of this.enemies) {
            if (e.dead || (e.deathTimer ?? 0) > 0) continue;
            const d = Math.hypot(e.x + e.w / 2 - cx, e.y + e.h / 2 - cy);
            if (d < bestDist) {
              bestDist = d;
              tx = e.x + e.w / 2 - cx;
              ty = e.y + e.h / 2 - cy;
              hasTarget = true;
            }
          }
          if (this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
            const dBoss = Math.hypot(this.boss.x + this.boss.w / 2 - cx, this.boss.y + this.boss.h / 2 - cy);
            if (dBoss < bestDist) {
              tx = this.boss.x + this.boss.w / 2 - cx;
              ty = this.boss.y + this.boss.h / 2 - cy;
              hasTarget = true;
            }
          }
          if (this.arenaMode && this.arenaRival && this.arenaRival.hp > 0) {
            const dRival = Math.hypot(this.arenaRival.x + 6 - cx, this.arenaRival.y + 7.5 - cy);
            if (dRival < bestDist) {
              tx = this.arenaRival.x + 6 - cx;
              ty = this.arenaRival.y + 7.5 - cy;
              hasTarget = true;
            }
          }
        }
        if (hasTarget) {
          const spd = Math.hypot(proj.vx, proj.vy) || 85;
          const desiredAngle = Math.atan2(ty, tx);
          const curAngle = Math.atan2(proj.vy, proj.vx);
          let diff = desiredAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const turnRate = proj.fromPlayer ? Math.min(7.5, Math.max(2.2, proj.homing * 0.025)) : proj.homing;
          const nextAngle = curAngle + Math.max(-turnRate * dt, Math.min(turnRate * dt, diff));
          proj.vx = Math.cos(nextAngle) * spd;
          proj.vy = Math.sin(nextAngle) * spd;
        }
      }

      if (proj.gravity) {
        proj.vy += proj.gravity * dt;
      }
      const prevX = proj.x;
      const prevY = proj.y;
      const moveDx = proj.vx * dt;
      const moveDy = proj.vy * dt;
      proj.x += moveDx;
      proj.y += moveDy;

      const isDemonProj = Boolean(proj.swordAbility?.startsWith('demon_'));
      const isHellPhaseProj = (this.level.phase ?? 1) === 2;
      const noWhiteProj = isDemonProj || isHellPhaseProj;

      if (proj.kind === 'crescent_wave') {
        if (isDemonProj && proj.swordAbility === 'demon_helllord_dominion' && proj.h >= 40) {
          // Sculpted crescent-arc magma/obsidian wake embers along upper, center & lower sweep
          const dirSign = proj.vx >= 0 ? 1 : -1;
          const midX = proj.x + proj.w * 0.5;
          const midY = proj.y + proj.h * 0.5;
          const halfH = proj.h * 0.48;
          for (const arcT of [-0.9, -0.35, 0.35, 0.9]) {
            const xCurve = midX - dirSign * (Math.abs(arcT) * 14 + 4);
            const yCurve = midY + arcT * halfH;
            this.spawnNiagaraEmitter({
              x: xCurve + (Math.random() - 0.5) * 4,
              y: yCurve + (Math.random() - 0.5) * 4,
              primaryColor: Math.random() < 0.35 ? '#09020e' : Math.random() < 0.55 ? '#e11d48' : Math.random() < 0.5 ? '#f97316' : '#a855f7',
              secondaryColor: '#fb923c',
              count: 1,
              speedMin: Math.abs(proj.vx) * 0.12,
              speedMax: Math.abs(proj.vx) * 0.2,
              angleMin: proj.vx >= 0 ? Math.PI - 0.35 : -0.35,
              angleMax: proj.vx >= 0 ? Math.PI + 0.35 : 0.35,
              upwardBias: arcT * 26,
              sizeMin: Math.abs(arcT) > 0.6 ? 2.4 : 2.0,
              sizeMax: Math.abs(arcT) > 0.6 ? 3.1 : 2.6,
              lifeMin: 0.26,
              lifeMax: 0.36,
              gravity: 0,
              drag: 2.2,
              curl: 28,
              shape: Math.random() < 0.5 ? 'ember' : 'void_wisp',
              glow: false,
            });
          }
        } else if (isDemonProj) {
          // Dense dark shadow smoke + crimson/violet embers for compact demon fangs
          for (let sp = 0; sp < 2; sp++) {
            this.spawnNiagaraEmitter({
              x: proj.x + Math.random() * proj.w,
              y: proj.y + Math.random() * proj.h,
              primaryColor: sp === 0 ? '#09020e' : (Math.random() < 0.5 ? (proj.tint ?? '#9f1239') : (proj.accentTint ?? '#7e22ce')),
              secondaryColor: proj.accentTint ?? '#fb923c',
              count: 1,
              speedMin: Math.abs(proj.vx) * 0.12,
              speedMax: Math.abs(proj.vx) * 0.22,
              angleMin: proj.vx >= 0 ? Math.PI - 0.45 : -0.45,
              angleMax: proj.vx >= 0 ? Math.PI + 0.45 : 0.45,
              upwardBias: 0,
              sizeMin: sp === 0 ? 2.8 : 2.0,
              sizeMax: sp === 0 ? 3.4 : 2.5,
              lifeMin: 0.24,
              lifeMax: 0.32,
              gravity: 0,
              drag: 2.4,
              curl: 24,
              shape: sp === 0 ? 'void_wisp' : 'ember',
              glow: false,
            });
          }
        } else {
          const wakeCount = (proj.gStage ?? 0) === 2 ? 2 : 1;
          for (let wp = 0; wp < wakeCount; wp++) {
            this.spawnNiagaraEmitter({
              x: proj.x + proj.w * (0.35 + wp * 0.25),
              y: proj.y + Math.random() * proj.h,
              primaryColor: noWhiteProj
                ? (wp % 2 === 0 ? (proj.tint ?? '#fb923c') : (proj.accentTint ?? '#f43f5e'))
                : (wp % 2 === 0 ? (proj.tint ?? '#38bdf8') : (proj.accentTint ?? '#a5f3fc')),
              secondaryColor: noWhiteProj ? '#fde047' : '#e0f2fe',
              count: 1,
              speedMin: Math.abs(proj.vx) * 0.1,
              speedMax: Math.abs(proj.vx) * 0.2,
              angleMin: proj.vx >= 0 ? Math.PI - 0.35 : -0.35,
              angleMax: proj.vx >= 0 ? Math.PI + 0.35 : 0.35,
              upwardBias: 0,
              sizeMin: wp === 0 ? 2.2 : 1.7,
              sizeMax: wp === 0 ? 2.8 : 2.2,
              lifeMin: 0.2,
              lifeMax: 0.26,
              gravity: 0,
              drag: 2.6,
              curl: 20,
              shape: 'spark',
              velocityAlign: true,
              glow: !noWhiteProj,
            });
          }
        }
      } else if (Math.random() < 0.75) {
        this.spawnNiagaraEmitter({
          x: proj.x + proj.w / 2,
          y: proj.y + proj.h / 2,
          primaryColor: proj.tint ?? (proj.fromPlayer ? '#7dd3fc' : '#fb7185'),
          secondaryColor: noWhiteProj ? '#fb923c' : '#e0f2fe',
          count: 1,
          speedMin: 8,
          speedMax: 24,
          upwardBias: 0,
          sizeMin: 1.6,
          sizeMax: 2.2,
          lifeMin: 0.18,
          lifeMax: 0.25,
          gravity: 0,
          drag: 2.8,
          curl: 18,
          shape: isDemonProj ? 'ember' : 'spark',
          velocityAlign: true,
          glow: !noWhiteProj,
        });
      }

      const coreW = Math.min(proj.w, proj.kind === 'crescent_wave' ? 6 : Math.max(4, proj.w * 0.65));
      const coreH = Math.min(proj.h, proj.kind === 'crescent_wave' ? 6 : Math.max(4, proj.h * 0.65));
      const corePrevX = prevX + (proj.w - coreW) * 0.5;
      const corePrevY = prevY + (proj.h - coreH) * 0.5;
      const envHit = this.worldBVH.sweepBox(corePrevX, corePrevY, coreW, coreH, moveDx, moveDy);
      if (envHit.hit && envHit.box) {
        const hitBox = envHit.box;
        if (hitBox.kind === 'breakable' && hitBox.tx !== undefined && hitBox.ty !== undefined) {
          const blk = this.breakables.get(`${hitBox.tx},${hitBox.ty}`);
          if (blk && !blk.broken && proj.fromPlayer) {
            this.shatterBlock(blk);
          }
          if (proj.kind === 'crescent_wave' && blk && !blk.broken && proj.pierce > 1) {
            proj.pierce--;
            continue;
          }
          if (isDemonProj && (blk || proj.boomerang)) {
            continue;
          }
        } else if (isDemonProj && proj.boomerang) {
          continue;
        }
        proj.x = prevX + moveDx * envHit.fraction;
        proj.y = prevY + moveDy * envHit.fraction;
        proj.dead = true;
        if (proj.fromPlayer) {
          this.spawnMagicFx({
            kind: isDemonProj ? 'demon_shadow_eruption' : noWhiteProj ? 'flame_ring' : 'cyan_rune_burst',
            x: proj.x + proj.w / 2,
            y: proj.y + proj.h / 2,
            w: isDemonProj ? 36 : 26,
            h: isDemonProj ? 36 : 26,
            facing: proj.vx >= 0 ? 1 : -1,
            duration: 0.24,
            frameCount: isDemonProj ? 4 : 5,
          });
        } else {
          this.spawnMagicFx({
            kind: 'void_impact',
            x: proj.x + proj.w / 2,
            y: proj.y + proj.h / 2,
            w: 22,
            h: 22,
            facing: proj.vx >= 0 ? 1 : -1,
            duration: 0.2,
            frameCount: 4,
          });
        }
        this.spawnBurst(
          proj.x + proj.w / 2,
          proj.y + proj.h / 2,
          isDemonProj ? '#9f1239' : proj.fromPlayer ? (noWhiteProj ? '#fb923c' : '#67e8f9') : '#e11d48',
          9,
          95,
          !noWhiteProj
        );
        continue;
      }

      if (proj.fromPlayer) {
        // Crescent waves deflect enemy projectiles back!
        if (proj.kind === 'crescent_wave') {
          for (const other of this.projectiles) {
            if (other.dead || other.fromPlayer) continue;
            if (sweptBoxOverlapsAABB(prevX, prevY, moveDx, moveDy, proj.w, proj.h, other.x, other.y, other.w, other.h)) {
              other.fromPlayer = true;
              other.vx = Math.sign(proj.vx || 1) * Math.max(190, Math.abs(other.vx) * 1.45);
              other.vy = -other.vy * 0.25;
              other.damage = Math.max(18, other.damage + 6);
              other.tint = isDemonProj ? '#be123c' : noWhiteProj ? '#fb923c' : '#67e8f9';
              other.swordAbility = isDemonProj ? proj.swordAbility : other.swordAbility;
              other.life = 1.6;
              this.spawnBurst(other.x + other.w / 2, other.y + other.h / 2, isDemonProj ? '#9f1239' : noWhiteProj ? '#fb923c' : '#67e8f9', 8, 90, !noWhiteProj);
            }
          }
        }

        const handleSpecialImpact = (ix: number, iy: number, struckEnemy?: Enemy) => {
          // Pearl Horizon Prism Splits into 2 angled crystal beams on first hit
          if (proj.splitOnHit) {
            proj.splitOnHit = false;
            const baseAng = Math.atan2(proj.vy, proj.vx);
            const spd = Math.max(280, Math.hypot(proj.vx, proj.vy) * 0.92);
            for (const angOff of [-0.52, 0.52]) {
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: true,
                kind: 'crystal_shard',
                x: ix - 6,
                y: iy - 6,
                w: 12,
                h: 12,
                vx: Math.cos(baseAng + angOff) * spd,
                vy: Math.sin(baseAng + angOff) * spd,
                damage: Math.round(proj.damage * 0.55),
                life: 0.42,
                pierce: 3,
                tint: '#bae6fd',
                accentTint: '#fde047',
                swordAbility: proj.swordAbility,
                hitIds: struckEnemy ? [struckEnemy.id] : [],
                hitBoss: !struckEnemy,
                dead: false,
              });
            }
          }
          // Dawnlight Wing-Chakram slows down into hovering storm spin on hit
          if (proj.hoverSpin && proj.hoverSpin > 0 && Math.abs(proj.vx) > 65) {
            proj.vx *= 0.14;
            proj.vy *= 0.14;
          }
          // Nightshade Chain-Glaive Harpoon yanks struck enemy toward Kael!
          if (proj.tetherPlayer && struckEnemy && !struckEnemy.dead) {
            const pullDir = Math.sign((p.x + p.w / 2) - (struckEnemy.x + struckEnemy.w / 2));
            const nextEx = struckEnemy.x + pullDir * 24;
            const probeTx = Math.floor((nextEx + (pullDir > 0 ? struckEnemy.w : 0)) / TILE);
            const probeTy = Math.floor((struckEnemy.y + struckEnemy.h * 0.5) / TILE);
            if (!this.isSolidTile(probeTx, probeTy)) {
              struckEnemy.x = nextEx;
            }
          }
        };

        for (const e of this.enemies) {
          if (e.dead || (e.deathTimer ?? 0) > 0) continue;
          if (isDemonProj || proj.hitIds) {
            if (proj.hitIds?.includes(e.id)) continue;
          } else if (proj.kind === 'crescent_wave' && e.hurtTimer > 0) {
            continue;
          }
          if (sweptBoxOverlapsAABB(prevX, prevY, moveDx, moveDy, proj.w, proj.h, e.x, e.y, e.w, e.h)) {
            if (!proj.hitIds) proj.hitIds = [];
            proj.hitIds.push(e.id);
            this.damageEnemy(e, proj.damage, (Math.sign(proj.vx) || p.facing) as 1 | -1, proj.kind === 'crescent_wave');
            handleSpecialImpact(e.x + e.w / 2, e.y + e.h / 2, e);
            this.spawnMagicFx({
              kind: isDemonProj
                ? (proj.swordAbility === 'demon_abyssal_cleave' || proj.swordAbility === 'demon_violet_tempest'
                    ? 'demon_reaper_scythe'
                    : 'demon_shadow_eruption')
                : noWhiteProj
                ? 'flame_ring'
                : 'cyan_rune_burst',
              x: e.x + e.w / 2,
              y: e.y + e.h / 2,
              w: isDemonProj ? 38 : 28,
              h: isDemonProj ? 38 : 28,
              facing: proj.vx >= 0 ? 1 : -1,
              duration: 0.24,
              frameCount: isDemonProj ? 4 : 5,
            });
            proj.pierce--;
            if (proj.pierce <= 0) {
              proj.dead = true;
              break;
            }
          }
        }
        if (!proj.dead && this.boss && this.boss.active && !this.boss.defeated && !this.boss.dying) {
          const canHitBoss = isDemonProj || proj.boomerang
            ? !proj.hitBoss
            : proj.kind !== 'crescent_wave' || this.boss.hurtTimer <= 0;
          if (
            canHitBoss &&
            sweptBoxOverlapsAABB(
              prevX,
              prevY,
              moveDx,
              moveDy,
              proj.w,
              proj.h,
              this.boss.x,
              this.boss.y,
              this.boss.w,
              this.boss.h
            )
          ) {
            proj.hitBoss = true;
            this.damageBoss(proj.damage, proj.kind === 'crescent_wave');
            handleSpecialImpact(proj.x + proj.w / 2, proj.y + proj.h / 2);
            this.spawnMagicFx({
              kind: isDemonProj ? 'demon_shadow_eruption' : noWhiteProj ? 'flame_ring' : 'cyan_rune_burst',
              x: proj.x + proj.w / 2,
              y: proj.y + proj.h / 2,
              w: isDemonProj ? 44 : 30,
              h: isDemonProj ? 44 : 30,
              facing: proj.vx >= 0 ? 1 : -1,
              duration: 0.24,
              frameCount: isDemonProj ? 4 : 5,
            });
            if (!isDemonProj && !proj.splitOnHit && !(proj.hoverSpin && proj.hoverSpin > 0)) {
              proj.dead = true;
            } else {
              proj.pierce--;
              if (proj.pierce <= 0) proj.dead = true;
            }
          }
        }
        if (!proj.dead && this.arenaMode && this.arenaRival && this.arenaRival.hp > 0 && !proj.hitRival) {
          if (
            this.tryHitArenaRivalRect(proj.x, proj.y, proj.w, proj.h, proj.damage, proj.kind === 'crescent_wave', {
              burn: isDemonProj,
              burnDps: 14,
              fxKind: isDemonProj ? 'demon_proj' : 'sword_wave',
              minInterval: 0,
            })
          ) {
            proj.hitRival = true;
            handleSpecialImpact(proj.x + proj.w / 2, proj.y + proj.h / 2);
            this.spawnMagicFx({
              kind: isDemonProj ? 'demon_shadow_eruption' : noWhiteProj ? 'flame_ring' : 'cyan_rune_burst',
              x: proj.x + proj.w / 2,
              y: proj.y + proj.h / 2,
              w: isDemonProj ? 40 : 28,
              h: isDemonProj ? 40 : 28,
              facing: proj.vx >= 0 ? 1 : -1,
              duration: 0.24,
              frameCount: isDemonProj ? 4 : 5,
            });
            if (!isDemonProj && !proj.splitOnHit && !(proj.hoverSpin && proj.hoverSpin > 0)) {
              proj.dead = true;
            } else {
              proj.pierce--;
              if (proj.pierce <= 0) proj.dead = true;
            }
          }
        }
          if (!proj.dead) {
            for (const obj of this.interactables) {
              if (
                obj.kind === 'lantern' &&
                obj.cooldown <= 0 &&
                sweptBoxOverlapsAABB(prevX, prevY, moveDx, moveDy, proj.w, proj.h, obj.x, obj.y, obj.w, obj.h)
              ) {
                this.igniteLantern(obj);
              }
            }
          }
        } else {
          if (sweptBoxOverlapsAABB(prevX, prevY, moveDx, moveDy, proj.w, proj.h, p.x, p.y, p.w, p.h)) {
            this.damagePlayer(proj.damage, proj.x);
            proj.dead = true;
          }
        }
      }

      this.projectiles = this.projectiles.filter((pr) => !pr.dead);
    }

    private getEnemyContactDamage(kind: EnemyKind): number {
      const secretMult = this.level?.id === 21 ? 1.4 : 1;
      const scale = (dmg: number) => Math.round(dmg * secretMult);
      switch (kind) {
        case 'imp_archer':
          return 10;
        case 'soul_censer_wraith':
          return 11;
        case 'vault_crawler':
          return 12;
        case 'sun_pyromancer':
          return 13;
        case 'venom_reptile_brute':
          return 15;
        case 'steel_juggernaut':
          return 16;
        case 'portal_fragment':
          return 16;
        case 'razor_moth':
          return 20;
        case 'rift_spitter':
        case 'aether_drainer':
          return 22;
        case 'shadow_blade_fiend':
          return 24;
        case 'blood_raven':
          return 25;
        case 'starlight_wraith':
        case 'star_devourer':
          return 26;
        case 'crystal_behemoth':
          return 28;
        case 'astral_templar':
          return 32;
        // World 5-10 demons
        case 'canopy_bat':
        case 'bone_reaver':
        case 'chaos_mimic':
        case 'plague_rat':
          return 20;
        case 'crystal_sapling':
        case 'thorn_weaver':
        case 'spore_eye':
        case 'plague_doctor':
        case 'scarab_swarm':
          return 22;
        case 'swamp_horror':
        case 'failed_homunculus':
        case 'frostfang_beast':
        case 'automaton':
        case 'dark_tracker':
        case 'bell_cursed':
        case 'bombardier':
        case 'toxic_spitter':
        case 'soul_leech':
          return 25;
        case 'forest_warden':
        case 'dual_slasher':
        case 'spider_queen':
        case 'abyssal_tendril_horror':
        case 'pirate_cannoneer':
        case 'harpy_crossbow':
        case 'barrel_grenadier':
        case 'sea_wraith':
        case 'gold_gorgon':
        case 'lava_stalker':
          return 28;
        case 'rune_breaker':
        case 'phantom_rider':
        case 'frost_wraith':
        case 'thunder_fiend':
        case 'iron_anchorite':
        case 'sand_reaver':
          return 30;
        case 'crimson_butcher':
          return 32;
        case 'obsidian_golem':
          return 34;
        case 'void_vaulter':
          return 29;
        case 'crimson_pouncer':
          return 30;
        case 'crimson_wing_imp':
          return scale(34);
        case 'rune_scythe_reaper':
        case 'obsidian_gargoyle':
          return scale(36);
        case 'hellfire_hound':
        case 'flame_whip_knight':
        case 'twin_flame_warlock':
          return scale(38);
        case 'dread_horn_knight':
          return scale(42);
        case 'magma_flame_brute':
          return scale(46);
        case 'nightmare_weaver':
          return scale(37);
        case 'crystal_reaper':
        case 'doom_herald':
          return scale(38);
        case 'grave_monarch':
          return scale(39);
        case 'dread_leviathan':
          return scale(40);
        case 'ashen_knight':
          return scale(43);
        case 'eclipse_beast':
          return scale(45);
        default:
          return 16;
      }
    }

  private playDemonSfx(
    sfx: 'demonAttack' | 'demonCast' | 'demonLeap' | 'demonGuard' | 'demonRoar',
    minInterval = 0.14
  ): void {
    if (this.demonSfxCooldown > 0) return;
    this.demonSfxCooldown = minInterval;
    audio.playSfx(sfx);
  }

  private updateEnemies(dt: number): void {
    if (this.demonSfxCooldown > 0) this.demonSfxCooldown = Math.max(0, this.demonSfxCooldown - dt);
    const p = this.player;
    const isWorldHighIQ = this.level.id >= 5 || (this.level.phase ?? 1) === 2;
    for (const e of this.enemies) {
      if (e.dead) continue;
      e.animTime += dt;

      if (e.afterimages && e.afterimages.length > 0) {
        for (let i = e.afterimages.length - 1; i >= 0; i--) {
          e.afterimages[i].alpha -= dt * 4.2;
          if (e.afterimages[i].alpha <= 0) e.afterimages.splice(i, 1);
        }
      }

      if ((e.deathTimer ?? 0) > 0) {
        e.deathTimer = (e.deathTimer ?? 0) - dt;
        e.animState = 'death';
        if ((e.deathTimer ?? 0) <= 0) {
          e.dead = true;
        }
        continue;
      }

      if (e.hurtTimer > 0) e.hurtTimer -= dt;
      if ((e.staggerTimer ?? 0) > 0) e.staggerTimer = Math.max(0, (e.staggerTimer ?? 0) - dt);
      if (e.attackTimer > 0) e.attackTimer -= dt;
      if (e.idlePauseTimer > 0) e.idlePauseTimer -= dt;
      if ((e.blockTimer ?? 0) > 0) e.blockTimer = (e.blockTimer ?? 0) - dt;
      if ((e.slowTimer ?? 0) > 0) e.slowTimer = Math.max(0, (e.slowTimer ?? 0) - dt);
      if ((e.voidMarkedTimer ?? 0) > 0) e.voidMarkedTimer = Math.max(0, (e.voidMarkedTimer ?? 0) - dt);
      if ((e.jumpCooldown ?? 0) > 0) e.jumpCooldown = Math.max(0, (e.jumpCooldown ?? 0) - dt);
      if ((e.dodgeCooldown ?? 0) > 0) e.dodgeCooldown = Math.max(0, (e.dodgeCooldown ?? 0) - dt);

      const raceProf = this.getRaceProfile();
      const eMidX = e.x + e.w / 2;
      const eMidY = e.y + e.h / 2;
      const pMidX = p.x + p.w / 2;
      const pMidY = p.y + p.h / 2;
      e.darkAuraExposed =
        raceProf.darkAuraRadius > 0 &&
        Math.hypot(eMidX - pMidX, eMidY - pMidY) <= raceProf.darkAuraRadius;
      if (p.shadowDomainTimer > 0 && Math.hypot(eMidX - p.shadowDomainX, eMidY - p.shadowDomainY) <= 190) {
        e.slowTimer = Math.max(e.slowTimer ?? 0, 0.35);
        e.darkAuraExposed = true;
      }

      // Poison / Solar / Inferno burn DoT from equipped swords
      if ((e.burnTimer ?? 0) > 0 || (e.poisonTimer ?? 0) > 0) {
        if ((e.burnTimer ?? 0) > 0) e.burnTimer = Math.max(0, (e.burnTimer ?? 0) - dt);
        if ((e.poisonTimer ?? 0) > 0) e.poisonTimer = Math.max(0, (e.poisonTimer ?? 0) - dt);
        this.enemyDotTimer += dt;
        if (this.enemyDotTimer >= 0.65) {
          this.enemyDotTimer = 0;
          const dot = Math.max(4, e.burnDps ?? 6);
          e.hp -= dot;
          const dotColor = (e.burnTimer ?? 0) > 0 ? '#fb923c' : '#4ade80';
          this.addFloatingText(e.x + e.w / 2 - 4, e.y - 6, `-${dot}`, dotColor, 'damage');
          this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, dotColor, 4, 55, true);
          if (e.hp <= 0) {
            this.damageEnemy(e, 1, 1, false);
            continue;
          }
        }
      }

      const moveScale = (e.slowTimer ?? 0) > 0 ? 0.5 : 1;
      const moveDt = dt * moveScale;
      const isSmartDemon = isWorldHighIQ || e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer';
      const isVaulter = e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer';
      const canPlatformJump =
        isVaulter ||
        e.kind === 'hellfire_hound' ||
        e.kind === 'flame_whip_knight' ||
        e.kind === 'crystal_reaper' ||
        e.kind === 'eclipse_beast' ||
        (isWorldHighIQ &&
          (e.kind === 'frostfang_beast' ||
            e.kind === 'dual_slasher' ||
            e.kind === 'dark_tracker' ||
            e.kind === 'spider_queen' ||
            e.kind === 'sand_reaver' ||
            e.kind === 'crimson_butcher' ||
            e.kind === 'lava_stalker' ||
            e.kind === 'failed_homunculus' ||
            e.kind === 'astral_templar' ||
            e.kind === 'plague_rat' ||
            e.kind === 'shadow_blade_fiend'));

      const ecx = e.x + e.w / 2;
      const ecy = e.y + e.h / 2;
      const distX = p.x + p.w / 2 - ecx;
      const distY = p.y + p.h / 2 - ecy;
      const absX = Math.abs(distX);
      const absY = Math.abs(distY);

      // Predictive aiming offset for 85+ IQ Worlds 6-11 & Phase 2 demons
      const leadT = isSmartDemon ? Math.min(0.42, Math.hypot(distX, distY) / 210) : 0;
      const aimDistX = distX + p.vx * leadT;
      const aimDistY = distY + p.vy * leadT * 0.65;

      // Threat sensing: detect incoming player Crescent Waves / Light Bolts or close melee/K-skill telegraph
      let incomingWave = false;
      if (isSmartDemon && (e.dodgeCooldown ?? 0) <= 0) {
        for (const pr of this.projectiles) {
          if (!pr.fromPlayer || pr.dead) continue;
          const dxPr = ecx - (pr.x + pr.w / 2);
          const dyPr = ecy - (pr.y + pr.h / 2);
          if (Math.abs(dxPr) < 88 && Math.abs(dyPr) < 28 && Math.sign(pr.vx) === Math.sign(dxPr)) {
            incomingWave = true;
            break;
          }
        }
      }
      const heroAttackThreat =
        isSmartDemon &&
        (e.dodgeCooldown ?? 0) <= 0 &&
        ((p.swordSlashTimer > 0 && absX < 54 && absY < 28) ||
          (p.castAnimTimer > 0 && absX < 84 && absY < 42));

      if ((e.staggerTimer ?? 0) > 0) {
        if (e.vy !== 0) {
          this.stepEnemyAirborne(e, dt, moveDt);
        }
        e.vx *= Math.pow(0.08, dt);
        e.animState = 'hurt';
      } else if (
        e.kind === 'crimson_wing_imp' ||
        e.kind === 'soul_censer_wraith' ||
        e.kind === 'portal_fragment' ||
        e.kind === 'sun_pyromancer' ||
        e.kind === 'starlight_wraith' ||
        e.kind === 'star_devourer' ||
        e.kind === 'canopy_bat' ||
        e.kind === 'spore_eye' ||
        e.kind === 'bell_cursed' ||
        e.kind === 'soul_leech' ||
        e.kind === 'harpy_crossbow' ||
        e.kind === 'sea_wraith' ||
        e.kind === 'rune_scythe_reaper' ||
        e.kind === 'obsidian_gargoyle' ||
        e.kind === 'twin_flame_warlock' ||
        e.kind === 'dread_leviathan' ||
        e.kind === 'nightmare_weaver' ||
        e.kind === 'doom_herald'
      ) {
        // 85+ IQ Flyers: weave vertically away from incoming waves & hero slashes!
        if ((incomingWave || heroAttackThreat) && (e.dodgeCooldown ?? 0) <= 0) {
          e.dodgeCooldown = 1.45;
          const dodgeUp = ecy > p.y ? -22 : 18;
          e.baseY = Math.max(TILE * 2, Math.min((this.mapH - 4) * TILE, e.baseY + dodgeUp));
          e.vx = (distX >= 0 ? -1 : 1) * Math.max(64, Math.abs(e.vx));
          if (e.afterimages) {
            e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.72, tint: '#38bdf8' });
          }
          this.spawnBurst(ecx, ecy, '#67e8f9', 6, 75, true);
        } else if (isSmartDemon && absX < 180 && absX > 42 && Math.random() < dt * 0.9) {
          // Track hero horizontally while keeping optimal firing altitude
          e.vx = Math.sign(distX) * Math.max(44, Math.abs(e.vx));
        }

        e.x += e.vx * moveDt;
        const bobAmp =
          e.kind === 'soul_censer_wraith'
            ? 14
            : e.kind === 'dread_leviathan'
            ? 13
            : e.kind === 'sun_pyromancer' || e.kind === 'soul_leech' || e.kind === 'doom_herald'
            ? 12
            : e.kind === 'star_devourer' || e.kind === 'bell_cursed' || e.kind === 'rune_scythe_reaper' || e.kind === 'nightmare_weaver'
            ? 11
            : 10;
        const bobSpeed =
          e.kind === 'soul_censer_wraith' ? 2.4 : e.kind === 'dread_leviathan' ? 2.7 : e.kind === 'starlight_wraith' || e.kind === 'sea_wraith' ? 2.9 : 3.6;
        e.y = e.baseY + Math.sin(e.animTime * bobSpeed) * bobAmp;
        if (e.x < e.patrolMinX) {
          e.x = e.patrolMinX;
          e.vx = Math.abs(e.vx);
        } else if (e.x > e.patrolMaxX) {
          e.x = e.patrolMaxX;
          e.vx = -Math.abs(e.vx);
        }
        e.facing = e.vx >= 0 ? 1 : -1;

        e.shootCooldown -= dt;
        const aggroX = e.kind === 'star_devourer' || e.kind === 'starlight_wraith' ? 245 : isSmartDemon ? 230 : 215;
        if (e.shootCooldown <= 0 && absX < aggroX && absY < 135) {
          if (isSmartDemon && !this.hasLineOfSight(ecx, ecy, p.x + p.w / 2, p.y + p.h / 2)) {
            e.shootCooldown = 0.25;
            continue;
          }
          e.shootCooldown =
            e.kind === 'portal_fragment'
              ? 1.85
              : e.kind === 'sun_pyromancer'
              ? 2.45
              : e.kind === 'star_devourer'
              ? 1.85
              : e.kind === 'starlight_wraith'
              ? 1.75
              : e.kind === 'soul_censer_wraith'
              ? 2.65
              : isSmartDemon
              ? (this.level.id === 21 ? 1.38 : 1.9)
              : 2.1;
          e.attackTimer = 0.46;
          e.facing = distX >= 0 ? 1 : -1;
          this.playDemonSfx('demonCast', 0.16);
          const aim = Math.atan2(aimDistY, aimDistX);
          const cx = ecx;
          const cy = ecy;
          const hellProjMult = this.level.id === 21 ? 1.38 : 1;

          if (e.kind === 'dread_leviathan') {
            const offsets = this.level.id === 21 ? [-0.28, -0.1, 0.1, 0.28] : [-0.2, 0, 0.2];
            for (const off of offsets) {
              const ang = aim + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'demon_orb',
                projStyle: 'void_tendril',
                x: cx - 4,
                y: cy - 4,
                w: 8,
                h: 8,
                vx: Math.cos(ang) * (this.level.id === 21 ? 198 : 174),
                vy: Math.sin(ang) * (this.level.id === 21 ? 198 : 174),
                damage: Math.round(30 * hellProjMult),
                life: 2.35,
                pierce: 1,
                tint: '#22d3ee',
                dead: false,
              });
            }
            this.spawnMagicFx({
              kind: 'cyan_rune_burst',
              x: cx,
              y: cy,
              w: 32,
              h: 32,
              facing: e.facing,
              duration: 0.26,
              frameCount: 5,
            });
          } else if (e.kind === 'nightmare_weaver') {
            const offsets = [-0.22, 0, 0.22];
            for (const off of offsets) {
              const ang = aim + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'demon_orb',
                projStyle: off === 0 ? 'void_tendril' : 'violet_fire',
                x: cx - 3,
                y: cy - 3,
                w: 7,
                h: 7,
                vx: Math.cos(ang) * (this.level.id === 21 ? 186 : 162),
                vy: Math.sin(ang) * (this.level.id === 21 ? 186 : 162),
                damage: Math.round(28 * hellProjMult),
                life: 2.5,
                pierce: 1,
                homing: off === 0 ? 1.45 : 0,
                tint: '#c084fc',
                dead: false,
              });
            }
            this.spawnMagicFx({
              kind: 'void_impact',
              x: cx,
              y: cy,
              w: 28,
              h: 28,
              facing: e.facing,
              duration: 0.24,
              frameCount: 4,
            });
          } else if (e.kind === 'sun_pyromancer' || e.kind === 'soul_leech' || e.kind === 'twin_flame_warlock') {
            const offsets = e.kind === 'twin_flame_warlock' ? (this.level.id === 21 ? [-0.34, -0.14, 0.14, 0.34] : [-0.24, 0, 0.24]) : [-0.15, 0.15];
            for (const off of offsets) {
              const ang = aim + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'demon_orb',
                projStyle: e.kind === 'twin_flame_warlock' ? 'violet_fire' : undefined,
                x: cx - 3,
                y: cy - 3,
                w: 7,
                h: 7,
                vx: Math.cos(ang) * (e.kind === 'sun_pyromancer' ? 124 : e.kind === 'twin_flame_warlock' ? (this.level.id === 21 ? 196 : 172) : 152),
                vy: Math.sin(ang) * (e.kind === 'sun_pyromancer' ? 124 : e.kind === 'twin_flame_warlock' ? (this.level.id === 21 ? 196 : 172) : 152),
                damage: Math.round((e.kind === 'sun_pyromancer' ? 13 : e.kind === 'twin_flame_warlock' ? 32 : 24) * hellProjMult),
                life: 2.2,
                pierce: 1,
                tint: e.kind === 'soul_leech' ? '#c084fc' : e.kind === 'twin_flame_warlock' ? '#c084fc' : '#fbbf24',
                dead: false,
              });
            }
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: cx,
              y: cy + 4,
              w: 28,
              h: 22,
              facing: e.facing,
              duration: 0.28,
              frameCount: 5,
            });
          } else if (e.kind === 'star_devourer' || e.kind === 'harpy_crossbow' || e.kind === 'obsidian_gargoyle' || e.kind === 'crimson_wing_imp' || e.kind === 'doom_herald') {
            const spread = e.kind === 'crimson_wing_imp' ? [-0.12, 0.12] : e.kind === 'harpy_crossbow' ? [-0.18, 0, 0.18] : [-0.26, 0, 0.26];
            for (const off of spread) {
              const ang = aim + off;
              const isObs = e.kind === 'obsidian_gargoyle' || e.kind === 'doom_herald';
              const isWingImp = e.kind === 'crimson_wing_imp';
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'crystal_shard',
                projStyle: isObs || isWingImp ? 'crimson_fang' : undefined,
                x: cx - 3,
                y: cy - 3,
                w: 7,
                h: 7,
                vx: Math.cos(ang) * (isObs ? (this.level.id === 21 ? 212 : 186) : isWingImp ? 178 : 172),
                vy: Math.sin(ang) * (isObs ? (this.level.id === 21 ? 212 : 186) : isWingImp ? 178 : 172),
                damage: Math.round((isObs ? 30 : isWingImp ? 26 : 24) * hellProjMult),
                life: 2.3,
                pierce: 1,
                tint: isObs || isWingImp ? '#f43f5e' : e.kind === 'harpy_crossbow' ? '#fb7185' : e.kind === 'star_devourer' ? (off === 0 ? '#a855f7' : '#38bdf8') : '#fde047',
                dead: false,
              });
            }
            this.spawnMagicFx({
              kind: e.kind === 'doom_herald' ? 'flame_ring' : 'golden_starburst',
              x: cx,
              y: cy,
              w: 30,
              h: 30,
              facing: e.facing,
              duration: 0.26,
              frameCount: e.kind === 'doom_herald' ? 5 : 4,
            });
          } else if (e.kind === 'starlight_wraith' || e.kind === 'bell_cursed' || e.kind === 'sea_wraith' || e.kind === 'rune_scythe_reaper') {
            const isReaper = e.kind === 'rune_scythe_reaper';
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: isReaper ? 'crescent_wave' : 'demon_orb',
              projStyle: isReaper ? 'scythe_wave' : undefined,
              spinSpeed: isReaper ? 15 : undefined,
              x: cx - 4,
              y: cy - 4,
              w: isReaper ? 10 : 7,
              h: isReaper ? 10 : 7,
              vx: Math.cos(aim) * (isReaper ? (this.level.id === 21 ? 192 : 164) : 136),
              vy: Math.sin(aim) * (isReaper ? (this.level.id === 21 ? 192 : 164) : 136),
              damage: Math.round((isReaper ? 31 : 24) * hellProjMult),
              life: 2.9,
              pierce: 1,
              homing: isReaper ? 1.15 : e.kind === 'bell_cursed' ? 1.55 : 2.15,
              tint: isReaper ? '#a855f7' : e.kind === 'sea_wraith' ? '#38bdf8' : e.kind === 'bell_cursed' ? '#a855f7' : '#fde047',
              dead: false,
            });
            this.spawnMagicFx({
              kind: 'golden_starburst',
              x: cx,
              y: cy,
              w: 28,
              h: 28,
              facing: e.facing,
              duration: 0.26,
              frameCount: 4,
            });
          } else {
            const dist = Math.max(1, Math.hypot(aimDistX, aimDistY));
            const isCenser = e.kind === 'soul_censer_wraith';
            const spd = isCenser ? 94 : isSmartDemon ? 150 : 142;
            const orbTint = isCenser ? '#38bdf8' : e.kind === 'spore_eye' ? '#a7f3d0' : '#c084fc';
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'demon_orb',
              projStyle: isCenser ? 'soul_flame' : undefined,
              x: cx - 3,
              y: cy - 3,
              w: 6,
              h: 6,
              vx: (aimDistX / dist) * spd,
              vy: (aimDistY / dist) * spd,
              damage: e.kind === 'portal_fragment' ? 16 : isCenser ? 11 : 19,
              life: isCenser ? 2.7 : 2.3,
              pierce: 1,
              homing: isCenser ? 1.25 : 0,
              tint: orbTint,
              dead: false,
            });
            this.spawnMagicFx({
              kind: 'cyan_rune_burst',
              x: cx,
              y: cy,
              w: 24,
              h: 24,
              facing: e.facing,
              duration: 0.22,
              frameCount: 5,
            });
          }
        }
        e.animState = e.hurtTimer > 0 ? 'hurt' : e.attackTimer > 0 ? 'attack' : 'fly';
      } else if (e.kind === 'razor_moth' || e.kind === 'blood_raven' || e.kind === 'scarab_swarm') {
        // Swoop-dive winged predators: predictive swoop in Worlds 6+
        const isValk = e.kind === 'blood_raven';
        const diveSpeed = isValk ? 195 : isSmartDemon ? 185 : 160;
        const basePatrolSpeed = isValk ? 76 : 64;
        e.specialTimer -= dt;
        if (e.specialState === 'patrol') {
          e.x += e.vx * moveDt;
          e.y = e.baseY + Math.sin(e.animTime * (isValk ? 5.2 : 4.5)) * 14;
          if (e.x < e.patrolMinX) {
            e.x = e.patrolMinX;
            e.vx = Math.abs(e.vx);
          } else if (e.x > e.patrolMaxX) {
            e.x = e.patrolMaxX;
            e.vx = -Math.abs(e.vx);
          }
          e.facing = e.vx >= 0 ? 1 : -1;
          if (e.specialTimer <= 0 && absX < (isValk ? 155 : 145) && distY > -14 && distY < 110) {
            e.specialState = 'diving';
            e.specialTimer = isValk ? 0.62 : 0.65;
            e.attackTimer = 0.65;
            this.playDemonSfx('demonLeap', 0.16);
            const d = Math.max(1, Math.hypot(aimDistX, aimDistY));
            e.vx = (aimDistX / d) * diveSpeed;
            e.vy = (aimDistY / d) * diveSpeed;
            e.facing = distX >= 0 ? 1 : -1;
            if (isValk || isSmartDemon) {
              this.spawnMagicFx({
                kind: 'crimson_slash',
                x: ecx,
                y: ecy,
                w: 32,
                h: 28,
                facing: e.facing,
                duration: 0.24,
                frameCount: 4,
              });
            }
          }
        } else {
          e.x += e.vx * moveDt;
          e.y += e.vy * moveDt;
          if (Math.random() < 0.85) {
            this.spawnNiagaraEmitter({
              x: ecx,
              y: ecy,
              primaryColor: isValk ? '#f43f5e' : '#67e8f9',
              secondaryColor: isValk ? '#c084fc' : '#a5f3fc',
              count: 1,
              speedMin: 4,
              speedMax: 16,
              upwardBias: 0,
              sizeMin: isValk ? 2.1 : 1.8,
              sizeMax: isValk ? 2.6 : 2.2,
              lifeMin: 0.2,
              lifeMax: 0.26,
              gravity: 0,
              drag: 2.0,
              shape: isValk ? 'void_wisp' : 'spark',
              velocityAlign: true,
              glow: !isValk,
            });
          }
          if (e.specialTimer <= 0) {
            e.specialState = 'patrol';
            e.specialTimer = isValk ? 1.5 : 1.7;
            e.vx = e.facing * basePatrolSpeed;
            e.vy = 0;
          }
        }
        if (e.specialState === 'patrol' && Math.abs(e.y - e.baseY) > 18) {
          e.y += (e.baseY - e.y) * Math.min(1, dt * 3);
        }
        e.animState = e.hurtTimer > 0 ? 'hurt' : e.attackTimer > 0 ? 'attack' : 'fly';
      } else if (e.kind === 'rift_spitter' || e.kind === 'thorn_weaver' || e.kind === 'abyssal_tendril_horror') {
        e.facing = distX >= 0 ? 1 : -1;
        e.shootCooldown -= dt;
        if (e.shootCooldown <= 0 && absX < 225 && absY < 135) {
          e.shootCooldown = e.kind === 'thorn_weaver' ? 2.4 : isSmartDemon ? 1.9 : 2.15;
          e.attackTimer = 0.52;
          this.playDemonSfx('demonCast', 0.18);
          const aim = Math.atan2(aimDistY, aimDistX);
          const projTint =
            e.kind === 'thorn_weaver' ? '#34d399' : e.kind === 'abyssal_tendril_horror' ? '#22d3ee' : '#f472b6';
          for (const offset of [-0.26, 0, 0.26]) {
            const ang = aim + offset;
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'demon_orb',
              projStyle: e.kind === 'abyssal_tendril_horror' ? 'void_tendril' : undefined,
              x: e.x + 5,
              y: e.y + 4,
              w: 6,
              h: 6,
              vx: Math.cos(ang) * (isSmartDemon ? 160 : 150),
              vy: Math.sin(ang) * (isSmartDemon ? 160 : 150),
              damage: e.kind === 'abyssal_tendril_horror' ? 25 : 22,
              life: 2.1,
              pierce: 1,
              tint: projTint,
              dead: false,
            });
          }
          this.spawnMagicFx({
            kind: 'void_impact',
            x: ecx,
            y: e.y + 6,
            w: 26,
            h: 26,
            facing: e.facing,
            duration: 0.24,
            frameCount: 4,
          });
          this.spawnBurst(ecx, e.y + 6, projTint, 8, 65, true);
        }
        e.animState = e.hurtTimer > 0 ? 'hurt' : e.attackTimer > 0 ? 'attack' : 'idle';
      } else if (e.kind === 'vault_crawler') {
        if (e.specialState === 'clinging') {
          e.x += e.vx * 0.65 * moveDt;
          if (e.x < e.patrolMinX + 16 || e.x > e.patrolMaxX - 16) e.vx = -e.vx;
          e.facing = e.vx >= 0 ? 1 : -1;
          if (absX < 42 && distY > 10 && distY < 155) {
            e.specialState = 'dropping';
            e.vy = 55;
            e.attackTimer = 0.45;
            this.spawnBurst(ecx, ecy, '#fbbf24', 8, 65);
          }
          e.animState = e.hurtTimer > 0 ? 'hurt' : 'walk';
        } else if (e.specialState === 'dropping') {
          e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);
          e.y += e.vy * dt;
          const footTy = Math.floor((e.y + e.h) / TILE);
          const midTx = Math.floor(ecx / TILE);
          if (this.isSolidTile(midTx, footTy) || this.isOneWayTile(midTx, footTy)) {
            e.y = footTy * TILE - e.h;
            e.vy = 0;
            e.specialState = 'patrol';
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: ecx,
              y: e.y + e.h - 4,
              w: 28,
              h: 20,
              facing: e.facing,
              duration: 0.26,
              frameCount: 5,
            });
            this.spawnBurst(ecx, e.y + e.h, '#fde047', 8, 70);
          }
          e.animState = e.hurtTimer > 0 ? 'hurt' : 'attack';
        } else {
          this.moveGroundEnemy(e, moveDt);
          e.animState = e.hurtTimer > 0 ? 'hurt' : e.attackTimer > 0 ? 'attack' : 'walk';
        }
      } else if (
        e.vy === 0 &&
        (e.kind === 'shadow_blade_fiend' ||
          e.kind === 'dark_tracker' ||
          e.kind === 'frostfang_beast' ||
          e.kind === 'spider_queen' ||
          e.kind === 'sand_reaver' ||
          e.kind === 'lava_stalker' ||
          e.kind === 'dual_slasher' ||
          e.kind === 'hellfire_hound' ||
          e.kind === 'flame_whip_knight' ||
          e.kind === 'crystal_reaper')
      ) {
        // 85+ IQ Smart Threat Dodge / Platform Vault over incoming Crescent Waves & K-Skill!
        if ((incomingWave || heroAttackThreat) && (e.dodgeCooldown ?? 0) <= 0) {
          e.dodgeCooldown = 1.45;
          if (!this.tryPlatformJump(e, 'evade')) {
            e.vy = -245;
            e.facing = distX >= 0 ? 1 : -1;
            e.vx = -e.facing * 95;
            if (e.afterimages) {
              e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.85, tint: '#f43f5e' });
            }
          }
        } else if (canPlatformJump && (e.jumpCooldown ?? 0) <= 0 && absX < 180 && (absY > 20 || absX > 52)) {
          this.tryPlatformJump(e, 'chase');
        }

        if (e.vy !== 0) {
          this.stepEnemyAirborne(e, dt, moveDt);
        } else {
          // Shadow Leaper / Stalker / Dual Slasher: teleports or flanks behind Kael, telegraphs, quick dash!
          e.specialTimer -= dt;
          if (e.specialState === 'patrol') {
            this.moveGroundEnemy(e, moveDt);
            if (e.specialTimer <= 0 && absX < 155 && absX > 26 && absY < 54) {
              const flankOffset = isSmartDemon ? (p.facing === 1 ? -30 : 30) : distX > 0 ? -34 : 34;
              const targetX = Math.max(
                e.patrolMinX,
                Math.min(e.patrolMaxX, p.x + flankOffset)
              );
              const targetTx = Math.floor((targetX + e.w / 2) / TILE);
              const floorTy = Math.floor((e.y + e.h + 2) / TILE);
              if (
                !this.isSolidTile(targetTx, Math.floor(e.y / TILE)) &&
                (this.isSolidTile(targetTx, floorTy) || this.isOneWayTile(targetTx, floorTy))
              ) {
                if (e.afterimages) {
                  e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.85, tint: '#c084fc' });
                }
                this.spawnBurst(ecx, ecy, '#c084fc', 10, 80, true);
                e.x = targetX;
                this.spawnMagicFx({
                  kind: 'void_impact',
                  x: e.x + e.w / 2,
                  y: ecy,
                  w: 26,
                  h: 26,
                  facing: e.facing,
                  duration: 0.22,
                  frameCount: 4,
                });
                this.spawnBurst(e.x + e.w / 2, ecy, '#f472b6', 10, 80, true);
              }
              e.facing = p.x >= e.x ? 1 : -1;
              e.specialState = 'telegraph';
              e.specialTimer = isSmartDemon ? 0.2 : 0.25;
              e.attackTimer = 0.55;
              this.playDemonSfx('demonCast', 0.15);
            }
            e.animState = e.hurtTimer > 0 ? 'hurt' : 'walk';
          } else if (e.specialState === 'telegraph') {
            if (e.specialTimer <= 0) {
              e.specialState = 'dashing';
              e.specialTimer = 0.26;
              e.attackTimer = 0.36;
              e.vx = e.facing * (isSmartDemon ? 215 : 195);
              this.playDemonSfx('demonAttack', 0.14);
              if (e.kind === 'flame_whip_knight' || e.kind === 'crystal_reaper') {
                const isCry = e.kind === 'crystal_reaper';
                this.projectiles.push({
                  id: this.nextEntityId++,
                  fromPlayer: false,
                  kind: isCry ? 'crescent_wave' : 'boss_wave',
                  projStyle: isCry ? 'scythe_wave' : 'flame_whip',
                  spinSpeed: isCry ? 15 : undefined,
                  x: ecx + e.facing * 6,
                  y: ecy - 4,
                  w: 9,
                  h: 9,
                  vx: e.facing * (this.level.id === 21 ? 210 : 184),
                  vy: 0,
                  damage: Math.round(30 * (this.level.id === 21 ? 1.38 : 1)),
                  life: isCry ? 1.15 : 0.75,
                  pierce: 1,
                  tint: isCry ? '#c084fc' : '#fb923c',
                  dead: false,
                });
              }
            }
            e.animState = 'attack';
          } else if (e.specialState === 'dashing') {
            if (e.afterimages && Math.random() < 0.75) {
              e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.65, tint: '#fb7185' });
            }
            const nextX = e.x + e.vx * moveDt;
            const frontTx = Math.floor((e.vx > 0 ? nextX + e.w : nextX) / TILE);
            const bodyTy = Math.floor((e.y + e.h * 0.5) / TILE);
            const floorTy = Math.floor((e.y + e.h + 2) / TILE);
            if (!this.isSolidTile(frontTx, bodyTy) && (this.isSolidTile(frontTx, floorTy) || this.isOneWayTile(frontTx, floorTy))) {
              e.x = nextX;
            }
            if (e.specialTimer <= 0) {
              e.specialState = 'patrol';
              e.specialTimer = isSmartDemon ? 1.45 : 1.75;
              e.vx = e.facing * 52;
            }
            e.animState = 'attack';
          }
        }
      } else {
        // Ground melee, heavy elites, ranged ground shooters, & Platform-Jumping Hunters (void_vaulter, crimson_pouncer)!
        if (e.specialTimer > 0) e.specialTimer -= dt;
        if (e.shootCooldown > 0) e.shootCooldown -= dt;

        // 85+ IQ Defensive Reaction & Platform Evade against Hero Crescent Waves / Sword Swings
        if (isSmartDemon && e.vy === 0 && (incomingWave || heroAttackThreat) && (e.dodgeCooldown ?? 0) <= 0) {
          e.dodgeCooldown = 1.5;
          const isShieldedGuard =
            e.kind === 'astral_templar' ||
            e.kind === 'phantom_rider' ||
            e.kind === 'frost_wraith' ||
            e.kind === 'rune_breaker' ||
            e.kind === 'iron_anchorite' ||
            e.kind === 'obsidian_golem' ||
            e.kind === 'dread_horn_knight' ||
            e.kind === 'magma_flame_brute' ||
            e.kind === 'grave_monarch' ||
            e.kind === 'ashen_knight' ||
            e.kind === 'eclipse_beast';
          if (isShieldedGuard) {
            e.facing = distX >= 0 ? 1 : -1;
            e.blockTimer = 0.68;
            this.playDemonSfx('demonGuard', 0.18);
            this.spawnBurst(ecx + e.facing * 4, ecy, '#fde047', 6, 70, true);
          } else if (canPlatformJump) {
            if (!this.tryPlatformJump(e, 'evade')) {
              e.vy = -255;
              e.facing = distX >= 0 ? 1 : -1;
              e.vx = e.facing * 92;
              this.playDemonSfx('demonLeap', 0.16);
              if (e.afterimages) {
                e.afterimages.push({
                  x: e.x,
                  y: e.y,
                  facing: e.facing,
                  alpha: 0.85,
                  tint: e.kind === 'crimson_pouncer' ? '#fb7185' : '#22d3ee',
                });
              }
            }
          } else if (absX < 75) {
            // Ranged ground demons backstep away when Kael closes distance
            const stepX = e.x - Math.sign(distX || 1) * 14;
            const stTx = Math.floor((stepX + e.w / 2) / TILE);
            const flTy = Math.floor((e.y + e.h + 2) / TILE);
            if (!this.isSolidTile(stTx, Math.floor(e.y / TILE)) && (this.isSolidTile(stTx, flTy) || this.isOneWayTile(stTx, flTy))) {
              if (e.afterimages) {
                e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.72, tint: '#fbbf24' });
              }
              e.x = stepX;
            }
          }
        }

        // Dedicated Platform-to-Platform Jumping AI for Void Vaulter, Crimson Pouncer, & Agile Worlds 6-11 Demons
        if (e.vy === 0 && canPlatformJump && (e.jumpCooldown ?? 0) <= 0 && absX < 215 && absY < 130) {
          const wantsJump = isVaulter
            ? absY > 14 || absX > 36
            : absY > 22 || absX > 64;
          if (wantsJump) {
            this.tryPlatformJump(e, 'chase');
          }
        }

        // Void Vaulter mid-air predictive cyber-glaive shard shot!
        if (isVaulter && e.vy !== 0 && e.kind === 'void_vaulter' && e.shootCooldown <= 0 && absX < 185) {
          e.shootCooldown = 1.65;
          e.attackTimer = 0.38;
          e.facing = distX >= 0 ? 1 : -1;
          const aim = Math.atan2(aimDistY, aimDistX);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'crystal_shard',
            x: ecx - 3,
            y: ecy - 3,
            w: 7,
            h: 7,
            vx: Math.cos(aim) * 172,
            vy: Math.sin(aim) * 172,
            damage: 24,
            life: 1.9,
            pierce: 1,
            tint: '#22d3ee',
            dead: false,
          });
          this.spawnMagicFx({
            kind: 'cyan_rune_burst',
            x: ecx,
            y: ecy,
            w: 22,
            h: 22,
            facing: e.facing,
            duration: 0.2,
            frameCount: 5,
          });
        }

        if (
          (e.kind === 'chaos_mimic' || e.kind === 'plague_rat' || e.kind === 'crystal_sapling') &&
          e.vy === 0 &&
          absX < 84 &&
          absY < 32 &&
          e.specialTimer <= 0
        ) {
          e.vy = -205;
          e.facing = distX >= 0 ? 1 : -1;
          e.vx = e.facing * 98;
          e.specialTimer = 1.45;
          e.attackTimer = 0.45;
          this.playDemonSfx('demonLeap', 0.15);
          this.spawnMagicFx({
            kind: 'flame_ring',
            x: ecx,
            y: e.y + e.h - 4,
            w: 24,
            h: 18,
            facing: e.facing,
            duration: 0.24,
            frameCount: 5,
          });
        } else if (e.kind === 'imp_archer' && absX < 215 && absY < 96 && e.shootCooldown <= 0) {
          e.shootCooldown = 2.05;
          e.attackTimer = 0.42;
          e.facing = distX >= 0 ? 1 : -1;
          this.playDemonSfx('demonCast', 0.15);
          const aim = Math.atan2(aimDistY - 12, aimDistX);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'crystal_shard',
            projStyle: 'demon_arrow',
            gravity: 68,
            x: ecx + e.facing * 4,
            y: e.y + 4,
            w: 8,
            h: 5,
            vx: Math.cos(aim) * 186,
            vy: Math.sin(aim) * 186 - 24,
            damage: 11,
            life: 2.1,
            pierce: 1,
            tint: '#e879f9',
            dead: false,
          });
          this.spawnBurst(ecx + e.facing * 6, e.y + 6, '#e879f9', 5, 65, true);
        } else if (e.kind === 'bone_reaver' && absX < 155 && absY < 56 && e.shootCooldown <= 0) {
          e.shootCooldown = 2.15;
          e.attackTimer = 0.44;
          e.facing = distX >= 0 ? 1 : -1;
          this.playDemonSfx('demonAttack', 0.15);
          const aim = Math.atan2(aimDistY - 10, aimDistX);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'crystal_shard',
            projStyle: 'bone_shard',
            gravity: 95,
            spinSpeed: 15,
            x: ecx + e.facing * 4,
            y: e.y + 4,
            w: 7,
            h: 7,
            vx: Math.cos(aim) * 168,
            vy: Math.sin(aim) * 168 - 28,
            damage: 21,
            life: 1.9,
            pierce: 1,
            tint: '#e2e8f0',
            dead: false,
          });
        } else if (
          (e.kind === 'venom_reptile_brute' || e.kind === 'swamp_horror' || e.kind === 'thunder_fiend') &&
          e.vy === 0 &&
          absX < 130 &&
          absY < 46 &&
          e.specialTimer <= 0
        ) {
          e.vy = -185;
          e.facing = distX >= 0 ? 1 : -1;
          e.vx = e.facing * 84;
          e.specialTimer = 1.85;
          e.attackTimer = 0.48;
          this.playDemonSfx('demonRoar', 0.22);
          if (e.kind === 'venom_reptile_brute') {
            const aim = Math.atan2(aimDistY, aimDistX);
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'crystal_shard',
              projStyle: 'venom_spine',
              x: ecx + e.facing * 6,
              y: e.y + 5,
              w: 7,
              h: 6,
              vx: Math.cos(aim) * 156,
              vy: Math.sin(aim) * 156,
              damage: 15,
              life: 1.8,
              pierce: 1,
              tint: '#84cc16',
              dead: false,
            });
          } else if (e.kind === 'thunder_fiend') {
            const aim = Math.atan2(aimDistY, aimDistX);
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'crystal_shard',
              x: ecx + e.facing * 6,
              y: e.y + 5,
              w: 7,
              h: 6,
              vx: Math.cos(aim) * 176,
              vy: Math.sin(aim) * 176,
              damage: 24,
              life: 1.6,
              pierce: 1,
              tint: '#38bdf8',
              dead: false,
            });
          }
        } else if (
          (e.kind === 'plague_doctor' ||
            e.kind === 'toxic_spitter' ||
            e.kind === 'bombardier' ||
            e.kind === 'pirate_cannoneer' ||
            e.kind === 'barrel_grenadier' ||
            e.kind === 'gold_gorgon') &&
          absX < 195 &&
          absY < 68 &&
          e.shootCooldown <= 0
        ) {
          e.shootCooldown = e.kind === 'pirate_cannoneer' ? 1.9 : 2.1;
          e.attackTimer = 0.46;
          e.facing = distX >= 0 ? 1 : -1;
          this.playDemonSfx('demonCast', 0.16);
          const aim = Math.atan2(aimDistY, aimDistX);
          const isBomb = e.kind === 'bombardier' || e.kind === 'barrel_grenadier';
          const tintCol =
            e.kind === 'plague_doctor' || e.kind === 'toxic_spitter'
              ? '#84cc16'
              : e.kind === 'gold_gorgon'
              ? '#fde047'
              : '#fb923c';
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: isBomb ? 'boss_wave' : 'demon_orb',
            x: e.x + (e.facing === 1 ? e.w : -4),
            y: e.y + 4,
            w: 7,
            h: 7,
            vx: Math.cos(aim) * (isBomb ? 148 : 164),
            vy: Math.sin(aim) * (isBomb ? 148 : 164) - (isBomb ? 45 : 0),
            damage: 24,
            life: 2.1,
            pierce: 1,
            tint: tintCol,
            dead: false,
          });
          this.spawnMagicFx({
            kind: e.kind === 'gold_gorgon' ? 'golden_starburst' : 'flame_ring',
            x: ecx + e.facing * 6,
            y: e.y + 6,
            w: 28,
            h: 24,
            facing: e.facing,
            duration: 0.26,
            frameCount: 4,
          });
        } else if (
          (e.kind === 'crystal_behemoth' ||
            e.kind === 'rune_breaker' ||
            e.kind === 'obsidian_golem' ||
            e.kind === 'crimson_butcher' ||
            e.kind === 'dread_horn_knight' ||
            e.kind === 'magma_flame_brute' ||
            e.kind === 'grave_monarch' ||
            e.kind === 'ashen_knight' ||
            e.kind === 'eclipse_beast') &&
          e.vy === 0 &&
          absX < 175 &&
          absY < 58 &&
          e.shootCooldown <= 0
        ) {
          e.shootCooldown = this.level.id === 21 ? 1.45 : 2.05;
          e.attackTimer = 0.48;
          e.facing = distX >= 0 ? 1 : -1;
          this.spawnMagicFx({
            kind: e.kind === 'grave_monarch' ? 'void_impact' : 'flame_ring',
            x: ecx,
            y: e.y + e.h - 4,
            w: 44,
            h: 28,
            facing: e.facing,
            duration: 0.34,
            frameCount: e.kind === 'grave_monarch' ? 4 : 5,
          });
          const isMagmaBrute = e.kind === 'magma_flame_brute' || e.kind === 'ashen_knight';
          const isCrystalBeh = e.kind === 'crystal_behemoth';
          const isDreadKnight = e.kind === 'dread_horn_knight' || e.kind === 'grave_monarch' || e.kind === 'eclipse_beast';
          if (e.kind === 'grave_monarch') {
            const aim = Math.atan2(aimDistY, aimDistX);
            for (const off of [-0.22, 0, 0.22]) {
              const ang = aim + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'demon_orb',
                projStyle: off === 0 ? 'violet_fire' : 'bone_shard',
                x: ecx + e.facing * 4,
                y: e.y + 4,
                w: 8,
                h: 8,
                vx: Math.cos(ang) * (this.level.id === 21 ? 188 : 162),
                vy: Math.sin(ang) * (this.level.id === 21 ? 188 : 162),
                damage: Math.round(29 * (this.level.id === 21 ? 1.38 : 1)),
                life: 2.1,
                pierce: 1,
                tint: off === 0 ? '#c084fc' : '#f5f0dc',
                dead: false,
              });
            }
          } else if (e.kind === 'eclipse_beast') {
            const aim = Math.atan2(aimDistY, aimDistX);
            for (const off of [-0.16, 0.16]) {
              const ang = aim + off;
              this.projectiles.push({
                id: this.nextEntityId++,
                fromPlayer: false,
                kind: 'crystal_shard',
                projStyle: 'crimson_fang',
                x: ecx + e.facing * 6,
                y: e.y + 6,
                w: 8,
                h: 8,
                vx: Math.cos(ang) * (this.level.id === 21 ? 202 : 176),
                vy: Math.sin(ang) * (this.level.id === 21 ? 202 : 176),
                damage: Math.round(31 * (this.level.id === 21 ? 1.4 : 1)),
                life: 1.9,
                pierce: 1,
                tint: '#f43f5e',
                dead: false,
              });
            }
          } else if (isMagmaBrute) {
            const aim = Math.atan2(aimDistY - 30, aimDistX);
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'demon_orb',
              projStyle: 'magma_meteor',
              gravity: 135,
              x: ecx + e.facing * 4,
              y: e.y + 2,
              w: 9,
              h: 9,
              vx: Math.cos(aim) * 165,
              vy: Math.sin(aim) * 165 - 48,
              damage: Math.round(32 * (this.level.id === 21 ? 1.4 : 1)),
              life: 2.0,
              pierce: 1,
              tint: '#f97316',
              dead: false,
            });
          }
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'boss_wave',
            projStyle: isCrystalBeh ? 'crystal_spike' : e.kind === 'ashen_knight' ? 'flame_whip' : isDreadKnight || isMagmaBrute ? 'shockwave_crest' : undefined,
            x: e.x + (e.facing === 1 ? e.w : -6),
            y: e.y + e.h - 10,
            w: 8,
            h: 8,
            vx: e.facing * (this.level.id === 21 ? 196 : 168),
            vy: 0,
            damage: Math.round(26 * (this.level.id === 21 ? 1.4 : 1)),
            life: 1.4,
            pierce: 1,
            tint: isCrystalBeh ? '#e879f9' : e.kind === 'grave_monarch' ? '#a855f7' : e.kind === 'rune_breaker' ? '#38bdf8' : e.kind === 'crimson_butcher' || e.kind === 'obsidian_golem' || e.kind === 'eclipse_beast' ? '#f43f5e' : '#fb923c',
            dead: false,
          });
        } else if (e.kind === 'astral_templar' && absX < 165 && absY < 50 && e.shootCooldown <= 0) {
          e.shootCooldown = 1.95;
          e.attackTimer = 0.46;
          e.facing = distX >= 0 ? 1 : -1;
          const aim = Math.atan2(aimDistY, aimDistX);
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'crystal_shard',
            x: ecx - 3,
            y: e.y + 4,
            w: 7,
            h: 7,
            vx: Math.cos(aim) * 172,
            vy: Math.sin(aim) * 172,
            damage: 26,
            life: 2.0,
            pierce: 1,
            tint: '#fde047',
            dead: false,
          });
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: ecx + e.facing * 6,
            y: e.y + 6,
            w: 28,
            h: 28,
            facing: e.facing,
            duration: 0.24,
            frameCount: 4,
          });
        }

        if (e.vy !== 0) {
          this.stepEnemyAirborne(e, dt, moveDt);
        } else {
          if (
            (e.kind === 'steel_juggernaut' ||
              e.kind === 'astral_templar' ||
              e.kind === 'phantom_rider' ||
              e.kind === 'frost_wraith' ||
              e.kind === 'rune_breaker' ||
              e.kind === 'iron_anchorite' ||
              e.kind === 'obsidian_golem' ||
              e.kind === 'dread_horn_knight' ||
              e.kind === 'magma_flame_brute' ||
              e.kind === 'grave_monarch' ||
              e.kind === 'ashen_knight' ||
              e.kind === 'eclipse_beast') &&
            absX < 58 &&
            absY < 24 &&
            e.attackTimer <= 0 &&
            (e.blockTimer ?? 0) <= 0 &&
            Math.random() < dt * (isSmartDemon ? 1.45 : 0.95)
          ) {
            e.blockTimer = 0.55;
            e.facing = distX >= 0 ? 1 : -1;
          }
          // Shielded Elite Wave Pulse when player approaches within mid-range
          if (
            (e.kind === 'steel_juggernaut' ||
              e.kind === 'phantom_rider' ||
              e.kind === 'frost_wraith' ||
              e.kind === 'iron_anchorite' ||
              e.kind === 'forest_warden' ||
              e.kind === 'grave_monarch' ||
              e.kind === 'ashen_knight' ||
              e.kind === 'eclipse_beast') &&
            absX < 94 &&
            absX > 28 &&
            absY < 26 &&
            e.shootCooldown <= 0
          ) {
            e.shootCooldown = 2.4;
            e.attackTimer = 0.46;
            e.facing = distX >= 0 ? 1 : -1;
            const waveCol =
              e.kind === 'forest_warden'
                ? '#34d399'
                : e.kind === 'grave_monarch'
                ? '#c084fc'
                : e.kind === 'eclipse_beast'
                ? '#f43f5e'
                : e.kind === 'phantom_rider'
                ? '#38bdf8'
                : e.kind === 'iron_anchorite' || e.kind === 'ashen_knight'
                ? '#fb923c'
                : e.kind === 'steel_juggernaut'
                ? '#93c5fd'
                : '#67e8f9';
            this.spawnCombatBeam({
              kind: 'nova_ring',
              x1: ecx,
              y1: ecy,
              x2: ecx,
              y2: ecy,
              color: waveCol,
              accent: (this.level.phase ?? 1) === 2 ? '#fb923c' : '#ffffff',
              width: 24,
              life: 0.28,
            });
            this.projectiles.push({
              id: this.nextEntityId++,
              fromPlayer: false,
              kind: 'crystal_shard',
              projStyle: e.kind === 'steel_juggernaut' ? 'shockwave_crest' : undefined,
              x: e.x + (e.facing === 1 ? e.w : -6),
              y: e.y + 4,
              w: 7,
              h: 7,
              vx: e.facing * 155,
              vy: 0,
              damage: 22,
              life: 1.1,
              pierce: 1,
              tint: waveCol,
              dead: false,
            });
          }
          // Smart Worlds 6-11 pursuit bias toward Kael when on same platform
          if (isSmartDemon && absX < 130 && absY < 26 && e.idlePauseTimer <= 0 && (e.blockTimer ?? 0) <= 0) {
            const desiredDir = distX >= 0 ? 1 : -1;
            const spd = Math.max(48, Math.abs(e.vx));
            if (Math.sign(e.vx || 1) !== desiredDir && absX > 18) {
              const probeTx = Math.floor((ecx + desiredDir * (e.w * 0.7)) / TILE);
              const flTy = Math.floor((e.y + e.h + 2) / TILE);
              if (this.isSolidTile(probeTx, flTy) || this.isOneWayTile(probeTx, flTy)) {
                e.vx = desiredDir * spd;
              }
            }
          }
          this.moveGroundEnemy(e, moveDt);
        }

        if (absX < 38 && absY < 26 && e.attackTimer <= 0 && (e.blockTimer ?? 0) <= 0) {
          e.attackTimer = 0.44;
          e.facing = distX >= 0 ? 1 : -1;
          this.playDemonSfx(
            e.kind === 'crystal_behemoth' || e.kind === 'magma_flame_brute' || e.kind === 'venom_reptile_brute'
              ? 'demonRoar'
              : 'demonAttack',
            0.16
          );
          if (
            e.kind === 'crystal_behemoth' ||
            e.kind === 'steel_juggernaut' ||
            e.kind === 'dread_horn_knight' ||
            e.kind === 'bone_reaver' ||
            e.kind === 'flame_whip_knight' ||
            e.kind === 'shadow_blade_fiend' ||
            e.kind === 'magma_flame_brute' ||
            e.kind === 'hellfire_hound' ||
            e.kind === 'astral_templar' ||
            e.kind === 'venom_reptile_brute' ||
            e.kind === 'crimson_butcher' ||
            e.kind === 'sand_reaver' ||
            e.kind === 'failed_homunculus' ||
            e.kind === 'thunder_fiend' ||
            e.kind === 'phantom_rider' ||
            e.kind === 'frost_wraith' ||
            e.kind === 'rune_breaker' ||
            e.kind === 'swamp_horror' ||
            e.kind === 'lava_stalker' ||
            e.kind === 'spider_queen' ||
            e.kind === 'chaos_mimic' ||
            e.kind === 'frostfang_beast' ||
            e.kind === 'plague_doctor' ||
            e.kind === 'obsidian_golem' ||
            e.kind === 'crimson_pouncer' ||
            e.kind === 'void_vaulter' ||
            e.kind === 'grave_monarch' ||
            e.kind === 'crystal_reaper' ||
            e.kind === 'ashen_knight' ||
            e.kind === 'eclipse_beast'
          ) {
            const fxKind =
              e.kind === 'void_vaulter' ||
              e.kind === 'steel_juggernaut' ||
              e.kind === 'thunder_fiend' ||
              e.kind === 'frost_wraith' ||
              e.kind === 'rune_breaker' ||
              e.kind === 'phantom_rider' ||
              e.kind === 'frostfang_beast'
                ? 'cyan_rune_burst'
                : e.kind === 'magma_flame_brute' ||
                  e.kind === 'flame_whip_knight' ||
                  e.kind === 'hellfire_hound' ||
                  e.kind === 'lava_stalker' ||
                  e.kind === 'obsidian_golem' ||
                  e.kind === 'ashen_knight'
                ? 'flame_ring'
                : e.kind === 'chaos_mimic' || e.kind === 'spider_queen' || e.kind === 'grave_monarch' || e.kind === 'crystal_reaper'
                ? 'void_impact'
                : 'crimson_slash';
            this.spawnMagicFx({
              kind: fxKind,
              x: ecx + e.facing * 8,
              y: ecy,
              w: 28,
              h: 24,
              facing: e.facing,
              duration: 0.22,
              frameCount: fxKind === 'cyan_rune_burst' || fxKind === 'flame_ring' ? 5 : 4,
            });
          }
        }

        const isShieldedType =
          e.kind === 'steel_juggernaut' ||
          e.kind === 'venom_reptile_brute' ||
          e.kind === 'crystal_behemoth' ||
          e.kind === 'astral_templar' ||
          e.kind === 'forest_warden' ||
          e.kind === 'rune_breaker' ||
          e.kind === 'phantom_rider' ||
          e.kind === 'frost_wraith' ||
          e.kind === 'iron_anchorite' ||
          e.kind === 'obsidian_golem' ||
          e.kind === 'dread_horn_knight' ||
          e.kind === 'magma_flame_brute' ||
          e.kind === 'grave_monarch' ||
          e.kind === 'crystal_reaper' ||
          e.kind === 'ashen_knight' ||
          e.kind === 'eclipse_beast';
        e.animState =
          e.hurtTimer > 0
            ? 'hurt'
            : (e.blockTimer ?? 0) > 0
            ? 'block'
            : e.attackTimer > 0
            ? 'attack'
            : isShieldedType && e.shieldHp > 0 && Math.abs(e.vx) < 8
            ? 'block'
            : e.idlePauseTimer > 0
            ? 'idle'
            : 'walk';
      }

      if (this.rectsOverlap(p.x, p.y, p.w, p.h, e.x, e.y, e.w, e.h)) {
        const isStomp = p.vy > 20 && p.y + p.h - p.vy * dt <= e.y + 7;
        if (isStomp) {
          p.vy = -255;
          p.jumpsLeft = 1;
          this.squashX = 0.85;
          this.squashY = 1.16;
          audio.playSfx('wardBounce');
          this.spawnBurst(p.x + p.w / 2, e.y + 2, '#67e8f9', 9, 85, true);
          this.addFloatingText(e.x, e.y - 6, 'MAGIC ONLY!', '#7dd3fc');
        } else if (p.shadowStepTimer <= 0 && (e.staggerTimer ?? 0) <= 0) {
          e.attackTimer = 0.44;
          if (e.kind === 'aether_drainer' && e.specialTimer <= 0) {
            p.leechTimer = Math.max(p.leechTimer, 1.15);
            e.specialTimer = 1.9;
            this.addFloatingText(p.x, p.y - 12, 'MP DRAIN!', '#67e8f9');
          }
          this.damagePlayer(this.getEnemyContactDamage(e.kind), ecx);
        }
      }
    }

    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  private tryPlatformJump(e: Enemy, mode: 'chase' | 'evade'): boolean {
    if (e.vy !== 0 || (e.jumpCooldown ?? 0) > 0) return false;
    const p = this.player;
    const ecx = e.x + e.w / 2;
    const eTx = Math.floor(ecx / TILE);
    const eFootTy = Math.floor((e.y + e.h + 2) / TILE);
    const predPx = p.x + p.w / 2 + p.vx * 0.28;
    const predPy = p.y + p.h / 2;

    let bestScore = Infinity;
    let bestVx = 0;
    let bestVy = 0;
    let bestTargetTx = -1;

    for (let dx = -6; dx <= 6; dx++) {
      const tx = eTx + dx;
      if (tx <= 1 || tx >= this.mapW - 3) continue;
      for (let dy = -5; dy <= 3; dy++) {
        if (Math.abs(dx) <= 1 && dy === 0) continue;
        const ty = eFootTy + dy;
        if (ty < 3 || ty >= this.mapH - 1) continue;
        if (!this.isSolidTile(tx, ty) && !this.isOneWayTile(tx, ty)) continue;
        if (this.grid[ty - 1]?.[tx] === '^') continue;
        if (this.isSolidTile(tx, ty - 1) || this.isSolidTile(tx, ty - 2)) continue;

        const targetX = tx * TILE + TILE / 2 - e.w / 2;
        const targetY = ty * TILE - e.h;
        const deltaX = targetX - e.x;
        const deltaY = targetY - e.y;
        const riseH = Math.max(18, Math.max(0, -deltaY) + 18);
        const vy0 = Math.max(-335, Math.min(-180, -Math.sqrt(2 * GRAVITY * riseH)));
        const fallDist = Math.max(6, riseH + deltaY);
        const tFlight = (-vy0 + Math.sqrt(Math.max(1, vy0 * vy0 + 2 * GRAVITY * fallDist))) / GRAVITY;
        const vx0 = deltaX / Math.max(0.16, tFlight);
        if (Math.abs(vx0) > 195) continue;

        // Ensure mid-flight arc doesn't smash inside a solid wall
        const midArcTx = Math.floor((e.x + e.w / 2 + deltaX * 0.5) / TILE);
        const midArcTy = Math.floor((Math.min(e.y, targetY) - riseH * 0.5) / TILE);
        if (this.isSolidTile(midArcTx, midArcTy)) continue;

        const landCx = targetX + e.w / 2;
        const landCy = targetY + e.h / 2;
        const distToHero = Math.hypot(landCx - predPx, (landCy - predPy) * 1.35);
        let score = 0;
        if (mode === 'chase') {
          score = distToHero + Math.abs(dy) * 3 - (dy < 0 && predPy < e.y ? 26 : 0);
        } else {
          // Evade prefers distance from hero or elevated perch change
          score = -distToHero * 0.85 - (dy !== 0 ? 38 : 0);
        }

        if (score < bestScore) {
          bestScore = score;
          bestVx = vx0;
          bestVy = vy0;
          bestTargetTx = tx;
        }
      }
    }

    if (bestTargetTx < 0) return false;
    e.vx = bestVx;
    e.vy = bestVy;
    e.facing = bestVx >= 0 ? 1 : -1;
    e.jumpCooldown = e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer' ? 0.92 : 1.5;
    e.attackTimer = 0.36;
    e.specialState = 'patrol';
    e.idlePauseTimer = 0;
    this.playDemonSfx('demonLeap', 0.16);

    // Expand patrol span around target platform so vaulters roam across platforms freely
    const targetPx = bestTargetTx * TILE;
    e.patrolMinX = Math.max(TILE, Math.min(e.patrolMinX, targetPx - 64));
    e.patrolMaxX = Math.min((this.mapW - 2) * TILE, Math.max(e.patrolMaxX, targetPx + 64));

    const tint = e.kind === 'void_vaulter' ? '#22d3ee' : e.kind === 'crimson_pouncer' ? '#fb7185' : '#a855f7';
    if (e.afterimages) {
      e.afterimages.push({ x: e.x, y: e.y, facing: e.facing, alpha: 0.9, tint });
    }
    this.spawnCombatBeam({
      kind: 'nova_ring',
      x1: ecx,
      y1: e.y + e.h - 2,
      x2: ecx,
      y2: e.y + e.h - 2,
      color: tint,
      accent: (this.level.phase ?? 1) === 2 ? '#fb923c' : '#ffffff',
      width: 18,
      life: 0.24,
    });
    this.spawnBurst(ecx, e.y + e.h, tint, 9, 95, (this.level.phase ?? 1) !== 2);
    return true;
  }

  private stepEnemyAirborne(e: Enemy, dt: number, moveDt: number): void {
    const prevBottom = e.y + e.h;
    e.vy = Math.min(MAX_FALL, e.vy + GRAVITY * dt);

    const nextX = e.x + e.vx * moveDt;
    const frontTx = Math.floor((e.vx >= 0 ? nextX + e.w : nextX) / TILE);
    const bodyTy = Math.floor((e.y + e.h * 0.5) / TILE);
    if (!this.isSolidTile(frontTx, bodyTy)) {
      e.x = nextX;
    } else {
      e.vx = -e.vx * 0.45;
    }
    e.y += e.vy * dt;

    if (e.afterimages && (e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer' || Math.abs(e.vy) > 95) && Math.random() < 0.78) {
      e.afterimages.push({
        x: e.x,
        y: e.y,
        facing: e.facing,
        alpha: 0.65,
        tint: e.kind === 'void_vaulter' ? '#22d3ee' : e.kind === 'crimson_pouncer' ? '#fb7185' : '#c084fc',
      });
    }

    const footTy = Math.floor((e.y + e.h) / TILE);
    const midTx = Math.floor((e.x + e.w / 2) / TILE);
    const hitSolidFloor = this.isSolidTile(midTx, footTy);
    const hitOneWayFloor = this.isOneWayTile(midTx, footTy) && prevBottom <= footTy * TILE + 6;
    if (e.vy > 0 && (hitSolidFloor || hitOneWayFloor)) {
      e.y = footTy * TILE - e.h;
      e.vy = 0;
      const cx = e.x + e.w / 2;
      if (e.kind === 'venom_reptile_brute' || e.kind === 'swamp_horror' || e.kind === 'thunder_fiend') {
        this.spawnMagicFx({
          kind: 'flame_ring',
          x: cx,
          y: e.y + e.h - 4,
          w: 38,
          h: 24,
          facing: e.facing,
          duration: 0.3,
          frameCount: 5,
        });
        this.triggerShake(0.1, 1.5);
        e.vx = e.facing * 32;
      } else if (e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer') {
        const ringCol = e.kind === 'void_vaulter' ? '#22d3ee' : '#fb7185';
        this.spawnCombatBeam({
          kind: 'nova_ring',
          x1: cx,
          y1: e.y + e.h - 2,
          x2: cx,
          y2: e.y + e.h - 2,
          color: ringCol,
          accent: '#fde047',
          width: 24,
          life: 0.25,
        });
        this.spawnBurst(cx, e.y + e.h, ringCol, 8, 90, true);
        e.vx = e.facing * (e.kind === 'crimson_pouncer' ? 86 : 80);
      } else {
        e.vx = e.facing * 60;
      }
    } else if (e.y > this.mapH * TILE + 40) {
      e.dead = true;
    }
  }

  private moveGroundEnemy(e: Enemy, dt: number): void {
    if (e.idlePauseTimer > 0 || (e.blockTimer ?? 0) > 0) return;
    const nextX = e.x + e.vx * dt;
    const frontX = e.vx > 0 ? nextX + e.w + 1 : nextX - 1;
    const frontTx = Math.floor(frontX / TILE);
    const bodyTy = Math.floor((e.y + e.h * 0.5) / TILE);
    const floorTy = Math.floor((e.y + e.h + 2) / TILE);

    const hitsWall = this.isSolidTile(frontTx, bodyTy);
    const hasFloor = this.isSolidTile(frontTx, floorTy) || this.isOneWayTile(frontTx, floorTy);

    if (hitsWall || !hasFloor || nextX < e.patrolMinX || nextX > e.patrolMaxX) {
      e.vx = -e.vx;
      e.idlePauseTimer = 0.36;
    } else {
      e.x = nextX;
    }
    e.facing = e.vx >= 0 ? 1 : -1;
  }

  private damageEnemy(
    e: Enemy,
    amount: number,
    knockDir: 1 | -1,
    isStrongSpell = false,
    killStyle?: 'bisect' | 'impale'
  ): void {
    if ((e.deathTimer ?? 0) > 0 || e.dead) return;
    let guardReduced = false;
    if (
      (e.kind === 'steel_juggernaut' ||
        e.kind === 'astral_templar' ||
        e.kind === 'phantom_rider' ||
        e.kind === 'frost_wraith' ||
        e.kind === 'rune_breaker' ||
        e.kind === 'iron_anchorite' ||
        e.kind === 'obsidian_golem' ||
        e.kind === 'dread_horn_knight' ||
        e.kind === 'magma_flame_brute' ||
        e.kind === 'grave_monarch' ||
        e.kind === 'ashen_knight' ||
        e.kind === 'eclipse_beast') &&
      (e.blockTimer ?? 0) > 0 &&
      knockDir !== e.facing
    ) {
      if (isStrongSpell) {
        e.blockTimer = 0;
        audio.playSfx('stagger');
        this.addFloatingText(e.x, e.y - 16, 'GUARD BROKEN!', '#fde047');
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fde047', 10, 90, true);
      } else {
        guardReduced = true;
        this.addFloatingText(e.x, e.y - 18, 'GUARDED', '#cbd5e1');
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#fde047', 6, 70, true);
        audio.playSfx('shieldPulse');
      }
    }

    const sword = this.getEquippedSword();
    const boostedAmount = this.applySanctuaryOffense(amount);
    const raceProfile = this.getRaceProfile();
    const hasAbility = !!sword && sword.abilityKind !== 'none';
    const streakCritBonus = Math.min(0.18, Math.floor(this.combatStreak / 3) * 0.06);
    const sanctuaryCritBonus = Math.max(0, this.sanctuaryBonuses.bonusCritPct) / 100;
    const isCrit = Math.random() < ((sword?.critChance ?? 0.08) + streakCritBonus + sanctuaryCritBonus + raceProfile.critBonus + (sword?.abilityKind === 'eclipse_crit' && (e.slowTimer ?? 0) > 0 ? 0.25 : 0));
    const critMult = isCrit ? (sword?.critMultiplier ?? 1.45) : 1;
    const isStaggered = (e.staggerTimer ?? 0) > 0;
    const staggerMult = isStaggered ? 1.35 : 1;
    const executeMult =
      sword && sword.abilityKind === 'royal_execute' && e.hp <= e.maxHp * 0.5
        ? 1.38
        : 1;
    const raceShieldOffMult = e.shieldHp > 0 ? raceProfile.bossShieldOffenseMult : 1;
    const raceDarkAuraMult = e.darkAuraExposed ? raceProfile.darkAuraDefShredMult : 1;
    const raceVoidMarkMult = (e.voidMarkedTimer ?? 0) > 0 ? 1.35 : 1;
    const raceOffenseTotalMult =
      raceProfile.baseOffenseMult * raceShieldOffMult * raceDarkAuraMult * raceVoidMarkMult;
    const isPhase2World = (this.level.phase ?? 1) === 2;
    // Phase 2 Hell demons: 2x immune (0.5x damage) to ALL swords up through Mythic!
    const phase2MythicImmune =
      isPhase2World &&
      (!sword ||
        sword.rarity === 'common' ||
        sword.rarity === 'uncommon' ||
        sword.rarity === 'rare' ||
        sword.rarity === 'epic' ||
        sword.rarity === 'legendary' ||
        sword.rarity === 'mythic');
    // After World 5 (Worlds 6–11), Demons gain 1.5x resistance against Common, Uncommon & Rare swords
    const lowTierResist =
      !isPhase2World &&
      this.level.id >= 5 &&
      (!sword || sword.rarity === 'common' || sword.rarity === 'uncommon' || sword.rarity === 'rare');
    const resistTag = phase2MythicImmune ? ' (2x IMMUNE)' : lowTierResist ? ' (RESIST)' : '';
    const rawDmgBase = Math.max(
      1,
      Math.round(boostedAmount * raceOffenseTotalMult * critMult * executeMult * staggerMult)
    );
    const rawDmg = phase2MythicImmune
      ? Math.max(1, Math.round(rawDmgBase * 0.5))
      : lowTierResist
      ? Math.max(1, Math.round(rawDmgBase / 1.5))
      : rawDmgBase;
    const finalDmg = guardReduced ? Math.max(1, Math.round(rawDmg * 0.55)) : rawDmg;

    // Shielded elites: Rare+ Void/Celestial/Breaker deal bonus shield damage; Common/Uncommon deal pure physical damage
    if (e.shieldHp > 0) {
      const voidMult = !hasAbility
        ? 1
        : sword.abilityKind === 'omnipotent_beam' || sword.abilityKind === 'absolution_judgement'
        ? 3.2
        : sword.abilityKind === 'rift_shatter' || sword.abilityKind === 'gravity_slam' || sword.abilityKind === 'glacier_pierce' || sword.abilityKind === 'void_maelstrom'
        ? 2.6
        : sword.element === 'void' || sword.element === 'celestial'
        ? 2.2
        : 1.25;
      const shieldDmg = Math.max(1, Math.round((isStrongSpell ? finalDmg * 1.7 : finalDmg * 1.1) * voidMult));
      e.shieldHp = Math.max(0, e.shieldHp - shieldDmg);
      e.hurtTimer = 0.16;
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword?.glowColor ?? '#38bdf8', 10, 95, !isPhase2World && sword?.rarity !== 'demon');
      this.addFloatingText(
        e.x + e.w / 2 - 4,
        e.y - 11,
        `-${shieldDmg}${isCrit ? '!' : ''}${resistTag}`,
        lowTierResist ? '#94a3b8' : '#7dd3fc',
        'damage'
      );
      if (e.shieldHp <= 0) {
        const eqShieldSword = this.getEquippedSword();
        const noCyanBreak = eqShieldSword?.rarity === 'demon' || (this.level.phase ?? 1) === 2;
        e.staggerTimer = 0.9;
        e.specialState = 'patrol';
        e.attackTimer = 0;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.042);
        this.addFloatingText(e.x, e.y - 18, 'BARRIER SHATTERED!', noCyanBreak ? '#fb923c' : '#fde047');
        this.spawnMagicFx({
          kind: eqShieldSword?.rarity === 'demon' ? 'demon_shadow_eruption' : noCyanBreak ? 'flame_ring' : 'cyan_rune_burst',
          x: e.x + e.w / 2,
          y: e.y + e.h / 2,
          w: 34,
          h: 34,
          facing: 1,
          duration: 0.28,
          frameCount: noCyanBreak ? 4 : 5,
        });
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, noCyanBreak ? '#f97316' : '#fde047', 16, 120, !noCyanBreak);
        audio.playSfx('stagger');
      } else {
        audio.playSfx('shieldPulse');
      }
      return;
    }

    e.hp -= finalDmg;
    e.hurtTimer = 0.24;
    if (e.kind !== 'rift_spitter') {
      e.x += knockDir * (sword?.abilityKind === 'ashen_quake' || sword?.abilityKind === 'gravity_slam' ? 9 : 4);
    }

    if (isCrit || isStaggered) {
      const noWhiteImpact = isPhase2World || sword?.rarity === 'demon';
      if (isCrit) audio.playSfx('crit');
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.024);
      const kickSign = e.x + e.w / 2 >= this.player.x + this.player.w / 2 ? 1 : -1;
      this.triggerCamKick(kickSign * 1.4, -0.7);
      this.spawnCombatBeam({
        kind: 'echo_slash',
        x1: e.x + e.w / 2,
        y1: e.y + e.h / 2,
        x2: e.x + e.w / 2,
        y2: e.y + e.h / 2,
        color: isStaggered ? '#fde047' : sword?.glowColor ?? '#fb923c',
        accent: noWhiteImpact ? '#fb923c' : '#ffffff',
        coreColor: noWhiteImpact ? '#fde047' : undefined,
        width: 14,
        life: 0.18,
      });
    }

    // 1.0-second animated combat damage number directly above hit demon
    const dmgColor = lowTierResist ? '#cbd5e1' : isCrit || isStaggered ? '#fde047' : sword ? sword.primaryColor : isPhase2World ? '#fb923c' : '#ffffff';
    this.addFloatingText(
      e.x + e.w / 2 - 4 + (Math.random() - 0.5) * 6,
      e.y - 10,
      `-${finalDmg}${isCrit ? '!' : ''}${isStaggered ? ' STAGGER' : ''}${resistTag}`,
      dmgColor,
      'damage'
    );

    // Race Life Steal (Demon / Demonic Form / Shadow Domain)
    if (raceProfile.lifeStealRatio > 0 && this.player.hp < this.player.maxHp) {
      const lifeStealHeal = Math.max(1, Math.round(finalDmg * raceProfile.lifeStealRatio));
      const beforeHp = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + lifeStealHeal);
      const gained = Math.round(this.player.hp - beforeHp);
      if (gained >= 1) {
        this.addFloatingText(
          this.player.x + this.player.w / 2 - 4,
          this.player.y - 16,
          `+${gained} HP`,
          '#f43f5e',
          'heal'
        );
      }
    }

    // Strictly apply special abilities ONLY for Rare+ swords (Common/Uncommon have abilityKind === 'none')
    if (sword && hasAbility) {
      if (sword.healOnHit > 0 && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + sword.healOnHit);
        this.addFloatingText(
          this.player.x + this.player.w / 2 - 4,
          this.player.y - 12,
          `+${sword.healOnHit} HP`,
          '#4ade80',
          'heal'
        );
      }
      if (sword.mpOnHit > 0) {
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + sword.mpOnHit);
      }
      if (sword.element === 'frost') {
        e.slowTimer = sword.abilityKind === 'blizzard_shatter' ? 3.5 : 2.8;
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword.glowColor, 7, 85, true);
      } else if (sword.element === 'poison') {
        e.poisonTimer = 3.2;
        e.burnDps = Math.max(6, Math.round(sword.damageBonus * 0.28));
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword.glowColor, 7, 85, true);
      } else if (sword.element === 'solar' || sword.element === 'inferno') {
        e.burnTimer = sword.abilityKind === 'emperor_ignition' || sword.abilityKind === 'nether_burn' ? 5.0 : 3.4;
        e.burnDps = Math.max(9, Math.round(sword.damageBonus * (sword.abilityKind === 'emperor_ignition' ? 0.5 : 0.36)));
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword.glowColor, 9, 100, true);
      } else if (sword.element === 'celestial') {
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword.glowColor, 10, 120, true);
        this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, sword.accentColor, 6, 100, true);
      }

      this.applySwordHitAbilityFx(e.x + e.w / 2, e.y + e.h / 2, finalDmg, sword, e.id);
    }

    const isDemonSword = sword?.rarity === 'demon';
    const isHellWorld = (this.level.phase ?? 1) === 2;
    this.spawnBurst(
      e.x + e.w / 2,
      e.y + e.h / 2,
      isDemonSword ? '#9f1239' : (sword?.glowColor ?? '#f43f5e'),
      8,
      95,
      !isDemonSword && !isHellWorld
    );
    this.spawnMagicFx({
      kind: isDemonSword
        ? 'demon_shadow_eruption'
        : sword?.element === 'solar' || sword?.element === 'celestial'
        ? 'golden_starburst'
        : 'void_impact',
      x: e.x + e.w / 2,
      y: e.y + e.h / 2,
      w: e.hp <= 0 ? 36 : 26,
      h: e.hp <= 0 ? 36 : 26,
      facing: knockDir,
      duration: 0.24,
      frameCount: 4,
    });

    if (e.hp <= 0) {
      e.hp = 0;
      e.deathTimer = 0.36;
      e.animTime = 0;
      e.animState = 'death';
      e.deathMode = killStyle ?? 'default';
      e.impaleDir = knockDir;
      e.deathCutAngle = knockDir * (0.28 + Math.random() * 0.2);
      if (killStyle === 'impale') {
        this.addFloatingText(e.x, e.y - 12, 'IMPALE!', '#f43f5e');
      } else if (killStyle === 'bisect') {
        this.addFloatingText(e.x, e.y - 12, 'CLEAVE!', '#fde047');
      }
      this.onEnemySlainCallback?.(e.kind);
      audio.playSfx('enemyDefeat');
      const isTitan =
        e.kind === 'crystal_behemoth' ||
        e.kind === 'astral_templar' ||
        e.kind === 'rune_breaker' ||
        e.kind === 'phantom_rider' ||
        e.kind === 'obsidian_golem' ||
        e.kind === 'crimson_butcher' ||
        e.kind === 'dread_horn_knight' ||
        e.kind === 'magma_flame_brute';
      const isBrute =
        e.kind === 'venom_reptile_brute' ||
        e.kind === 'steel_juggernaut' ||
        e.kind === 'forest_warden' ||
        e.kind === 'swamp_horror' ||
        e.kind === 'frost_wraith' ||
        e.kind === 'iron_anchorite' ||
        e.kind === 'thunder_fiend' ||
        e.kind === 'void_vaulter' ||
        e.kind === 'crimson_pouncer';
      const pts = isTitan ? 350 : e.kind === 'void_vaulter' || e.kind === 'crimson_pouncer' ? 280 : isBrute ? 260 : 150;
      this.score += pts;
      this.spawnBurst(e.x + e.w / 2, e.y + e.h / 2, '#c084fc', 16, 125, true);

      const killHealTotal = (sword?.healOnKill ?? 0) + Math.max(0, this.sanctuaryBonuses.lifeOnKill ?? 0);
      if (killHealTotal > 0 && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + killHealTotal);
        this.addFloatingText(
          this.player.x + this.player.w / 2 - 4,
          this.player.y - 16,
          `+${killHealTotal} HP`,
          '#4ade80',
          'heal'
        );
      }

      if (e.kind !== 'portal_fragment' && (isTitan || isBrute || Math.random() < 0.45)) {
        this.collectibles.push(this.createCollectible('aether_shard', e.x + 2, e.y + 2));
        this.totalShardsInLevel++;
      }

      // Drop 1 Diamond per defeated demon (keep 10-15 slots for boss so world max <= 25)
      const maxEnemyDrops = this.boss ? 14 : 25;
      if (e.kind !== 'portal_fragment' && this.diamondsDroppedInLevel < maxEnemyDrops) {
        this.diamondsDroppedInLevel++;
        const dCol = this.createCollectible('diamond', e.x + e.w / 2 - 6, e.y + 1);
        dCol.dropped = true;
        dCol.vx = knockDir * (22 + Math.random() * 18);
        dCol.vy = -125 - Math.random() * 30;
        this.collectibles.push(dCol);
      }
    } else {
      audio.playSfx('enemyHit');
    }
  }

  private updateBoss(dt: number): void {
    const b = this.boss;
    if (!b || b.defeated) return;
    const p = this.player;

    // Dramatic multi-stage boss death disintegration (Secret Bosses get bespoke 3.8s epic action finisher!)
    if (b.dying) {
      const isHellPhase = (this.level.phase ?? 1) === 2;
      const isSecretBoss = b.kind === 'malakor' || b.kind === 'hell_emperor';
      const maxDur = b.deathMaxTimer ?? (isSecretBoss ? 3.8 : 2.4);
      const prevTimer = b.deathTimer ?? maxDur;
      const nextTimer = Math.max(0, prevTimer - dt);
      b.deathTimer = nextTimer;
      const prevProg = Math.max(0, Math.min(1, 1 - prevTimer / maxDur));
      const prog = Math.max(0, Math.min(1, 1 - nextTimer / maxDur));
      b.animTime += dt * (isSecretBoss ? 3.1 : 2.2);
      b.vx = 0;
      b.vy = 0;

      const bcx = b.x + b.w / 2;
      const bcy = b.y + b.h / 2;

      if (isSecretBoss) {
        // Multi-beat Secret Boss Action Finisher (Beat 1: Armor Fracture -> Beat 2: Arena Eruption/Cross-Cleaves -> Beat 3: Final Implosion)
        if (Math.random() < 0.88) {
          const bx = b.x + (Math.random() - 0.15) * b.w * 1.3;
          const by = b.y + (Math.random() - 0.15) * b.h * 1.3;
          if (b.kind === 'hell_emperor') {
            this.spawnBurst(bx, by, Math.random() < 0.45 ? '#f97316' : Math.random() < 0.7 ? '#e11d48' : '#9333ea', 8, 145, false);
          } else {
            this.spawnBurst(bx, by, Math.random() < 0.5 ? '#fde047' : Math.random() < 0.8 ? '#38bdf8' : '#ffffff', 8, 145, true);
          }
        }

        // Timed Beat Strikes during Secret Boss Finisher
        const beatSteps = [0.16, 0.34, 0.52, 0.68, 0.84, 0.93];
        for (let bi = 0; bi < beatSteps.length; bi++) {
          const th = beatSteps[bi];
          if (prevProg < th && prog >= th) {
            const sideDir: 1 | -1 = bi % 2 === 0 ? 1 : -1;
            const spreadX = (bi - 2.5) * 28;
            if (b.kind === 'hell_emperor') {
              // Azrathor: Snapping chains + diagonal abyss cleaves + floor obsidian spike eruptions!
              this.spawnMagicFx({
                kind: bi % 2 === 0 ? 'demon_abyss_slash' : 'demon_reaper_scythe',
                x: bcx + sideDir * 10,
                y: bcy - 6,
                w: 74 + bi * 6,
                h: 64 + bi * 5,
                facing: sideDir,
                duration: 0.38,
                frameCount: 5,
              });
              this.spawnMagicFx({
                kind: 'demon_shadow_eruption',
                x: Math.max(b.arenaMinX + 18, Math.min(b.arenaMaxX - 18, bcx + spreadX)),
                y: b.arenaFloorY - 4,
                w: 58,
                h: 58,
                facing: sideDir,
                duration: 0.42,
                frameCount: 5,
              });
              if (bi >= 2) {
                this.spawnMagicFx({
                  kind: 'demon_chain_snare',
                  x: bcx,
                  y: bcy,
                  w: 68,
                  h: 56,
                  facing: sideDir,
                  duration: 0.36,
                  frameCount: 4,
                });
              }
              this.spawnBurst(bcx, bcy, bi % 2 === 0 ? '#e11d48' : '#f97316', 18, 195, false);
              this.triggerShake(0.22, 4.6 + bi * 0.5);
              audio.playSfx('bossHellCrumble');
            } else {
              // Malakor: Converging Astral Wing Beams + Golden Starburst + Crystal Fracture Shatters!
              this.spawnMagicFx({
                kind: bi % 2 === 0 ? 'golden_starburst' : 'crystal_burst_explode',
                x: bcx + spreadX * 0.45,
                y: bcy - (bi % 2) * 14,
                w: 62 + bi * 6,
                h: 62 + bi * 6,
                facing: sideDir,
                duration: 0.4,
                frameCount: 5,
              });
              if (bi === 2 || bi === 4) {
                this.spawnMagicFx({
                  kind: 'cataclysm_wing_beam',
                  x: bcx,
                  y: bcy - 6,
                  w: 135,
                  h: 34,
                  facing: -1,
                  duration: 0.45,
                  frameCount: 6,
                });
                this.spawnMagicFx({
                  kind: 'cataclysm_wing_beam',
                  x: bcx,
                  y: bcy - 6,
                  w: 135,
                  h: 34,
                  facing: 1,
                  duration: 0.45,
                  frameCount: 6,
                });
                audio.playSfx('aetherBurst');
              } else {
                audio.playSfx('bossCrumble');
              }
              this.spawnBurst(bcx, bcy, bi % 2 === 0 ? '#fde047' : '#38bdf8', 18, 190, true);
              this.triggerShake(0.2, 4.2 + bi * 0.5);
            }
          }
        }
      } else if (Math.random() < 0.72) {
        const bx = b.x + Math.random() * b.w;
        const by = b.y + Math.random() * b.h;
        if (isHellPhase) {
          this.spawnBurst(bx, by, Math.random() < 0.5 ? '#f97316' : '#be123c', 6, 110, false);
          if (Math.random() < 0.34) {
            this.spawnMagicFx({
              kind: Math.random() < 0.5 ? 'demon_shadow_eruption' : 'flame_ring',
              x: bx,
              y: by,
              w: 38,
              h: 38,
              facing: 1,
              duration: 0.28,
              frameCount: 4,
            });
            if (Math.random() < 0.45 && b.deathTimer < 1.65) {
              this.spawnMagicFx({
                kind: 'demon_chain_snare',
                x: b.x + b.w / 2,
                y: b.arenaFloorY - 6,
                w: 44,
                h: 36,
                facing: 1,
                duration: 0.32,
                frameCount: 4,
              });
            }
            this.triggerShake(0.14, 3.6);
            audio.playSfx('bossHellCrumble');
          }
        } else {
          this.spawnBurst(bx, by, Math.random() < 0.5 ? '#fde047' : '#f43f5e', 6, 110, true);
          if (Math.random() < 0.32) {
            this.spawnMagicFx({
              kind: Math.random() < 0.5 ? 'crystal_burst_explode' : 'golden_starburst',
              x: bx,
              y: by,
              w: 36,
              h: 36,
              facing: 1,
              duration: 0.28,
              frameCount: 4,
            });
            this.triggerShake(0.12, 3.2);
            audio.playSfx('bossHurt');
          }
        }
      }

      if (b.deathTimer <= 0) {
        b.dying = false;
        b.defeated = true;
        this.onBossDefeatedCallback?.(b.kind);
        audio.playSfx(isHellPhase ? 'bossHellDefeat' : 'bossDefeat');
        if (this.pendingTrueBoss) {
          const nextTrueBoss = this.pendingTrueBoss;
          this.pendingTrueBoss = null;
          this.triggerShake(0.75, 8.2);
          this.score += 2200;
          const cx = b.x + b.w / 2;
          const cy = b.y + b.h / 2;
          this.spawnMagicFx({
            kind: 'demon_shadow_eruption',
            x: cx,
            y: cy,
            w: 96,
            h: 96,
            facing: 1,
            duration: 0.56,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'demon_abyss_slash',
            x: cx,
            y: cy,
            w: 88,
            h: 72,
            facing: b.facing,
            duration: 0.42,
            frameCount: 5,
          });
          this.spawnBurst(cx, cy, '#c084fc', 42, 200, false);
          this.spawnBurst(cx, cy, '#9333ea', 36, 175, false);
          this.spawnBurst(cx, cy, '#f43f5e', 26, 150, false);
          this.addFloatingText(b.x - 10, b.y - 10, 'MALZAR SLAIN!', '#c084fc', 'boss');

          // Reward diamonds + a mid-fight health orb before the true Emperor descends
          const bonusDrops = 7;
          for (let d = 0; d < bonusDrops; d++) {
            this.diamondsDroppedInLevel++;
            const dCol = this.createCollectible('diamond', cx - 6, cy - 6);
            dCol.dropped = true;
            dCol.vx = (d - (bonusDrops - 1) / 2) * 16 + (Math.random() - 0.5) * 10;
            dCol.vy = -142 - Math.random() * 48;
            this.collectibles.push(dCol);
          }
          const healCol = this.createCollectible('health_orb', cx - 5, cy - 8);
          healCol.dropped = true;
          healCol.vx = 0;
          healCol.vy = -155;
          this.collectibles.push(healCol);

          // Clear stale hazards & enemy shots, then summon Hell Emperor Azrathor
          this.arenaHazards = [];
          this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);

          const nextBoss = this.createBossFromConfig(nextTrueBoss, true, b.arenaMaxX);
          nextBoss.y = nextTrueBoss.ty * TILE - 94;
          nextBoss.immuneTimer = 0.85;
          nextBoss.state = 'idle';
          nextBoss.stateTimer = 0.85;
          this.boss = nextBoss;
          {
            const nCx = nextBoss.x + nextBoss.w / 2;
            const nCy = nextBoss.y + nextBoss.h / 2;
            this.spawnMagicFx({
              kind: 'demon_shadow_eruption',
              x: nCx,
              y: this.boss.arenaFloorY - 8,
              w: 108,
              h: 108,
              facing: -1,
              duration: 0.62,
              frameCount: 6,
            });
            this.spawnMagicFx({
              kind: 'demon_chain_snare',
              x: nCx,
              y: nCy,
              w: 98,
              h: 80,
              facing: -1,
              duration: 0.52,
              frameCount: 5,
            });
            this.spawnBurst(nCx, nCy, '#f43f5e', 44, 210, false);
            this.spawnBurst(nCx, nCy, '#f97316', 36, 185, false);
          }
          audio.playSfx('bossPhase2');
          audio.playSfx('bossRoar');
          audio.playMusic('boss_p2');
          this.showBanner(`Malzar Slain! ${nextTrueBoss.name} Descends!`, 3.6);
          this.emitHud();
          return;
        }
        audio.playSfx('portalSeal');
        this.triggerShake(isSecretBoss ? 0.95 : 0.6, isSecretBoss ? 9.5 : 7.0);
        this.score += b.kind === 'hell_emperor' ? 6000 : b.kind === 'malakor' ? 4500 : isHellPhase ? 2500 : 1500;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        if (b.kind === 'hell_emperor') {
          // Azrathor Secret Boss Grand Obliteration (ZERO pure white, ZERO light rays!)
          for (const ox of [-48, 0, 48]) {
            this.spawnMagicFx({
              kind: 'demon_shadow_eruption',
              x: Math.max(b.arenaMinX + 16, Math.min(b.arenaMaxX - 16, cx + ox)),
              y: b.arenaFloorY - 6,
              w: ox === 0 ? 112 : 82,
              h: ox === 0 ? 112 : 82,
              facing: ox < 0 ? -1 : 1,
              duration: 0.65,
              frameCount: 6,
            });
          }
          this.spawnMagicFx({
            kind: 'demon_abyss_slash',
            x: cx,
            y: cy,
            w: 118,
            h: 96,
            facing: 1,
            duration: 0.52,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'demon_abyss_slash',
            x: cx,
            y: cy,
            w: 118,
            h: 96,
            facing: -1,
            duration: 0.52,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'demon_reaper_scythe',
            x: cx,
            y: cy - 8,
            w: 108,
            h: 108,
            facing: 1,
            duration: 0.58,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'demon_chain_snare',
            x: cx,
            y: cy,
            w: 112,
            h: 88,
            facing: 1,
            duration: 0.55,
            frameCount: 5,
          });
          this.spawnBurst(cx, cy, '#f97316', 58, 250, false);
          this.spawnBurst(cx, cy, '#e11d48', 52, 225, false);
          this.spawnBurst(cx, cy, '#9333ea', 42, 195, false);
          this.spawnBurst(cx, cy, '#fde047', 28, 170, false);
          this.addFloatingText(b.x - 10, b.y - 10, 'AZRATHOR VANQUISHED!', '#fb923c', 'boss');
        } else if (b.kind === 'malakor') {
          // Malakor Secret Boss Grand Celestial Supernova Finale!
          this.spawnMagicFx({
            kind: 'cataclysm_core',
            x: cx,
            y: cy,
            w: 112,
            h: 112,
            facing: 1,
            duration: 0.72,
            frameCount: 8,
          });
          this.spawnMagicFx({
            kind: 'cataclysm_wing_beam',
            x: cx,
            y: cy,
            w: 175,
            h: 44,
            facing: -1,
            duration: 0.62,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'cataclysm_wing_beam',
            x: cx,
            y: cy,
            w: 175,
            h: 44,
            facing: 1,
            duration: 0.62,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'crystal_burst_explode',
            x: cx,
            y: cy,
            w: 98,
            h: 98,
            facing: 1,
            duration: 0.58,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: cx,
            y: cy,
            w: 92,
            h: 92,
            facing: 1,
            duration: 0.54,
            frameCount: 5,
          });
          this.spawnBurst(cx, cy, '#fde047', 60, 245, true);
          this.spawnBurst(cx, cy, '#38bdf8', 52, 215, true);
          this.spawnBurst(cx, cy, '#ffffff', 34, 185, true);
          this.addFloatingText(b.x - 10, b.y - 10, 'EMPEROR MALAKOR ASCENDED!', '#fde047', 'boss');
        } else if (isHellPhase) {
          this.spawnMagicFx({
            kind: 'demon_shadow_eruption',
            x: cx,
            y: cy,
            w: 88,
            h: 88,
            facing: 1,
            duration: 0.52,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'flame_ring',
            x: cx,
            y: b.arenaFloorY - 8,
            w: 92,
            h: 48,
            facing: 1,
            duration: 0.46,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'demon_abyss_slash',
            x: cx,
            y: cy,
            w: 76,
            h: 64,
            facing: 1,
            duration: 0.38,
            frameCount: 4,
          });
          this.spawnBurst(cx, cy, '#f97316', 44, 210, false);
          this.spawnBurst(cx, cy, '#f43f5e', 38, 180, false);
          this.spawnBurst(cx, cy, '#9333ea', 28, 155, false);
          this.addFloatingText(b.x, b.y - 6, 'HELL SOVEREIGN CONSUMED!', '#fb923c', 'boss');
        } else {
          this.spawnMagicFx({
            kind: 'crystal_burst_explode',
            x: cx,
            y: cy,
            w: 76,
            h: 76,
            facing: 1,
            duration: 0.48,
            frameCount: 6,
          });
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: cx,
            y: cy,
            w: 66,
            h: 66,
            facing: 1,
            duration: 0.42,
            frameCount: 4,
          });
          this.spawnBurst(cx, cy, '#fde047', 46, 210, true);
          this.spawnBurst(cx, cy, '#38bdf8', 38, 175, true);
          this.addFloatingText(b.x, b.y - 6, 'GUARDIAN SHATTERED!', '#fde047', 'boss');
        }

        // Boss Diamond drops: Secret Bosses rain extra victory diamonds!
        const worldCap = isSecretBoss ? 40 : this.level.id >= 5 ? 30 : 25;
        const remainingRoom = Math.max(0, worldCap - this.diamondsDroppedInLevel);
        const rawDrop = isSecretBoss
          ? 18 + Math.floor(Math.random() * 5)
          : this.level.id <= 1
          ? 6 + Math.floor(Math.random() * 3)
          : this.level.id <= 4
          ? 7 + Math.floor(Math.random() * 4)
          : 12 + Math.floor(Math.random() * 5);
        const bossDropCount = Math.min(remainingRoom, rawDrop);
        for (let d = 0; d < bossDropCount; d++) {
          this.diamondsDroppedInLevel++;
          const dCol = this.createCollectible('diamond', cx - 6, cy - 6);
          dCol.dropped = true;
          const spread = (d - (bossDropCount - 1) / 2) * (isSecretBoss ? 14 : 16) + (Math.random() - 0.5) * 10;
          dCol.vx = spread;
          dCol.vy = (isSecretBoss ? -162 : -138) - Math.random() * 62;
          this.collectibles.push(dCol);
        }

        // Awaken gatehouse portal with dramatic 1.85s chain-shatter animation!
        this.portal.unlockAnimTimer = 1.85;
        const pcx = this.portal.x + this.portal.w / 2;
        const pcy = this.portal.y + this.portal.h / 2;
        this.spawnMagicFx({
          kind: isHellPhase ? 'demon_shadow_eruption' : 'cyan_rune_burst',
          x: pcx,
          y: pcy,
          w: 58,
          h: 58,
          facing: 1,
          duration: 0.45,
          frameCount: 5,
        });
        this.spawnBurst(pcx, pcy, isHellPhase ? '#f97316' : '#e879f9', 30, 150, !isHellPhase);
        this.spawnBurst(pcx, pcy, isHellPhase ? '#be123c' : '#cbd5e1', 18, 130, !isHellPhase);
        this.showBanner(
          isHellPhase
            ? 'Hell Sovereign Consumed! Claim Diamonds & Enter Hellgate!'
            : 'Guardian Defeated! Collect Diamonds & Enter Portal!',
          3.6
        );
        audio.playMusic(this.level.theme);
        this.emitHud();
      }
      return;
    }

    if (!b.active) {
      if (p.x >= b.arenaMinX + 24) {
        b.active = true;
        audio.playSfx('bossStart');
        audio.playSfx('bossRoar');
        audio.playMusic('boss');
        this.showBanner(`${b.name} — ${b.title}!`, 2.6);
        this.emitHud();
      }
      return;
    }

    b.animTime += dt;
    if (b.hurtTimer > 0) b.hurtTimer -= dt;
    if ((b.staggerTimer ?? 0) > 0) b.staggerTimer = Math.max(0, (b.staggerTimer ?? 0) - dt);
    if ((b.immuneTimer ?? 0) > 0) b.immuneTimer = Math.max(0, (b.immuneTimer ?? 0) - dt);
    if ((b.reactionCooldown ?? 0) > 0) b.reactionCooldown = Math.max(0, (b.reactionCooldown ?? 0) - dt);
    if (b.pullTimer > 0) b.pullTimer -= dt;
    if (b.suctionTimer > 0) b.suctionTimer -= dt;

    for (let i = b.afterimages.length - 1; i >= 0; i--) {
      b.afterimages[i].alpha -= dt * 3.4;
      if (b.afterimages[i].alpha <= 0) b.afterimages.splice(i, 1);
    }

    if (b.hp <= b.maxHp * 0.5 && !b.phaseTriggered) {
      this.activateBossPhase2(b);
    }

    if (b.maxShieldHp > 0 && b.shieldHp <= 0) {
      b.shieldRegenTimer -= dt;
      if (b.shieldRegenTimer <= 0) {
        b.shieldHp = b.maxShieldHp;
        audio.playSfx('shieldPulse');
        const col =
          b.kind === 'malakor'
            ? '#fde047'
            : b.kind === 'sandstone_golem'
            ? '#fbbf24'
            : b.kind === 'chimera'
            ? '#e879f9'
            : b.kind === 'plague_leviathan'
            ? '#a3e635'
            : b.kind === 'dread_captain' || b.kind === 'brimstone_warden' || b.kind === 'magma_colossus' || b.kind === 'hellforge_titan' || b.kind === 'drakthar_hydra'
            ? '#fb923c'
            : b.kind === 'crimson_archfiend' || b.kind === 'hell_emperor'
            ? '#f43f5e'
            : b.kind === 'void_serpent_lord' || b.kind === 'seraphiel_fallen' || b.kind === 'malgrath_abyssblade'
            ? '#a855f7'
            : '#38bdf8';
        const shieldMsg =
          b.kind === 'malakor'
            ? 'ASTRAL AEGIS REFORMED!'
            : (this.level.phase ?? 1) === 2
            ? 'HELLFIRE BARRIER REFORMED!'
            : b.kind === 'sandstone_golem'
            ? 'SANDSTONE WARD REFORMED!'
            : b.kind === 'chimera'
            ? 'ALCHEMY BARRIER REFORMED!'
            : b.kind === 'plague_leviathan'
            ? 'ABYSSAL CARAPACE REFORMED!'
            : b.kind === 'dread_captain'
            ? 'IRON DREAD SHIELD REFORMED!'
            : 'CRYSTAL SHIELD REFORMED!';
        this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, col, 24, 140, true);
        this.addFloatingText(b.x - 10, b.y - 10, shieldMsg, col);
        this.emitHud();
      }
    }

    if ((b.kind === 'vorthak_core' && b.phase === 2) || b.kind === 'malakor' || b.kind === 'hell_emperor' || b.kind === 'drakthar_hydra') {
      b.orbitTimer -= dt;
      if (b.orbitTimer <= 0) {
        const isMalakor = b.kind === 'malakor';
        const isSecretEmperor = b.kind === 'hell_emperor';
        b.orbitTimer = isMalakor ? (b.phase === 2 ? 1.65 : 2.2) : isSecretEmperor ? (b.phase === 2 ? 0.95 : 1.2) : 1.65;
        const cx = b.x + b.w / 2;
        const cy = b.y + b.h / 2;
        const dx = p.x + p.w / 2 - cx;
        const dy = p.y + p.h / 2 - cy;
        const ang = Math.atan2(dy, dx);
        const shotCount = isSecretEmperor ? (b.phase === 2 ? 3 : 2) : isMalakor && b.phase === 2 ? 2 : 1;
        for (let s = 0; s < shotCount; s++) {
          const offset = shotCount === 3 ? (s - 1) * 0.2 : shotCount === 2 ? (s === 0 ? -0.18 : 0.18) : 0;
          this.projectiles.push({
            id: this.nextEntityId++,
            fromPlayer: false,
            kind: 'crystal_shard',
            x: cx + Math.cos(this.worldTime * 4 + s) * 20 - 3,
            y: cy + Math.sin(this.worldTime * 4 + s) * 18 - 3,
            w: 7,
            h: 7,
            vx: Math.cos(ang + offset) * (isMalakor ? 165 : isSecretEmperor ? 215 : 170),
            vy: Math.sin(ang + offset) * (isMalakor ? 165 : isSecretEmperor ? 215 : 170),
            damage: isMalakor ? 20 : isSecretEmperor ? 36 : 26,
            life: 2.3,
            pierce: 1,
            tint: isMalakor ? '#fde047' : isSecretEmperor ? '#f43f5e' : b.kind === 'drakthar_hydra' ? '#fb923c' : '#67e8f9',
            dead: false,
          });
        }
      }
    }

    const speedMult =
      b.kind === 'chain_warden' || b.kind === 'ruins_sentinel'
        ? b.phase === 2
          ? 1.24
          : 0.9
        : b.kind === 'abyssal_vanguard'
        ? b.phase === 2
          ? 1.62
          : 1.26
        : b.kind === 'hell_emperor'
        ? b.phase === 2
          ? 1.85
          : 1.4
        : b.phase === 2
        ? 1.52
        : 1;

    if ((b.phase === 2 || b.kind === 'malakor' || b.kind === 'abyssal_vanguard') && Math.random() < 0.5) {
      const bossAuraCol =
        b.kind === 'malakor'
          ? '#fde047'
          : b.kind === 'abyssal_vanguard'
          ? '#c084fc'
          : b.kind === 'portal_keeper' || b.kind === 'chimera'
          ? '#c084fc'
          : b.kind === 'yggdrasil'
          ? '#a855f7'
          : b.kind === 'vorthak_core' || b.kind === 'timekeeper'
          ? '#67e8f9'
          : b.kind === 'plague_leviathan'
          ? '#84cc16'
          : '#fbbf24';
      this.spawnNiagaraEmitter({
        x: b.x + 4 + Math.random() * (b.w - 8),
        y: b.y + b.h - 4,
        primaryColor: bossAuraCol,
        secondaryColor: b.kind === 'malakor' ? '#fb923c' : b.kind === 'abyssal_vanguard' ? '#9333ea' : '#e879f9',
        count: 1,
        speedMin: 10,
        speedMax: 24,
        upwardBias: -30,
        sizeMin: 1.8,
        sizeMax: 2.5,
        lifeMin: 0.28,
        lifeMax: 0.4,
        gravity: -20,
        drag: 1.5,
        curl: 28,
        jitter: 14,
        shape: (this.level.phase ?? 1) === 2 ? 'ember' : b.kind === 'malakor' ? 'feather' : 'spark',
        glow: (this.level.phase ?? 1) !== 2,
      });
    }

    const isBossStaggered = (b.staggerTimer ?? 0) > 0;
    b.stateTimer -= isBossStaggered ? dt * 0.25 : dt;
    const playerCenter = p.x + p.w / 2;
    const bossCenter = b.x + b.w / 2;
    const floorY = b.arenaFloorY;

    // 90 IQ (Worlds 6-10 Bosses) & 100 IQ (Malakor Secret Boss): Read incoming hero waves & K-skill!
    if (
      !isBossStaggered &&
      this.level.id >= 5 &&
      (b.reactionCooldown ?? 0) <= 0 &&
      (b.state === 'idle' || b.state === 'recover' || b.state === 'cast')
    ) {
      const incomingHeroShot = this.projectiles.some(
        (pr) =>
          pr.fromPlayer &&
          !pr.dead &&
          Math.abs(pr.x - bossCenter) < 118 &&
          Math.abs(pr.y - (b.y + b.h / 2)) < 44 &&
          Math.sign(pr.vx) === Math.sign(bossCenter - pr.x)
      );
      const heroMeleeBlitz =
        (p.castAnimTimer > 0 && p.castSpellKind === 'void_cataclysm' && Math.abs(playerCenter - bossCenter) < 120) ||
        (p.swordSlashTimer > 0 && Math.abs(playerCenter - bossCenter) < 62);
      if (incomingHeroShot || heroMeleeBlitz) {
        const midX = (b.arenaMinX + b.arenaMaxX) / 2;
        if (b.kind === 'malakor') {
          // Malakor: Astral Phase-Shift & Counter Judgement Spears (balanced recovery window)
          b.reactionCooldown = 3.3;
          b.afterimages.push(
            { x: b.x, y: b.y, facing: b.facing, alpha: 0.9 },
            { x: b.x - b.facing * 12, y: b.y - 4, facing: b.facing, alpha: 0.6 }
          );
          this.spawnMagicFx({
            kind: 'cyan_rune_burst',
            x: bossCenter,
            y: b.y + b.h / 2,
            w: 44,
            h: 44,
            facing: b.facing,
            duration: 0.24,
            frameCount: 5,
          });
          b.x = playerCenter < midX ? Math.min(b.arenaMaxX - b.w - 18, midX + 68) : Math.max(b.arenaMinX + 18, midX - 96);
          b.y = floorY - 78;
          b.facing = playerCenter >= b.x + b.w / 2 ? 1 : -1;
          this.addFloatingText(b.x - 14, b.y - 12, 'ASTRAL PHASE SHIFT!', '#67e8f9');
          const nCx = b.x + b.w / 2;
          const nCy = b.y + b.h / 2;
          const predX = playerCenter + p.vx * 0.22;
          const predY = p.y + p.h / 2;
          const baseAng = Math.atan2(predY - nCy, predX - nCx);
          for (const off of [-0.15, 0.15]) {
            const ang = baseAng + off;
            this.arenaHazards.push({
              id: this.nextEntityId++,
              kind: 'judgement_spear',
              x: nCx - 6,
              y: nCy - 6,
              w: 14,
              h: 12,
              vx: Math.cos(ang) * 285,
              vy: Math.sin(ang) * 285,
              damage: b.phase === 2 ? 28 : 22,
              timer: 1.55,
              maxTimer: 1.55,
              telegraph: 0.52,
              dir: b.facing,
              tint: '#fde047',
              dead: false,
            });
          }
          b.state = 'cast';
          b.stateTimer = 0.44;
          audio.playSfx('bossBlink');
        } else if (b.kind === 'timekeeper') {
          // 90 IQ Timekeeper: Chrono-Blink behind hero + predictive shards
          b.reactionCooldown = 2.65;
          b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.85 });
          b.x = Math.max(b.arenaMinX + 22, Math.min(b.arenaMaxX - b.w - 22, p.x + (p.facing === 1 ? -54 : 54)));
          b.y = floorY - 62;
          b.facing = playerCenter >= b.x + b.w / 2 ? 1 : -1;
          this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#67e8f9', 14, 110, true);
          this.addFloatingText(b.x - 8, b.y - 10, 'CHRONO EVADE!', '#67e8f9');
          audio.playSfx('bossBlink');
          this.fireBossVolley(b, 2);
          b.state = 'recover';
          b.stateTimer = 0.32;
        } else {
          // 90 IQ Worlds 6, 8, 9, 10 Bosses: Tactical Counter-Leap or Sovereign Aegis
          b.reactionCooldown = 2.85;
          b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.8 });
          if (b.kind === 'sandstone_golem') {
            b.immuneTimer = Math.max(b.immuneTimer ?? 0, 0.48);
            this.addFloatingText(b.x - 10, b.y - 12, 'SOLAR AEGIS!', '#fde047');
            this.spawnBurst(bossCenter, b.y + b.h / 2, '#fde047', 12, 105, true);
            audio.playSfx('shieldPulse');
          } else {
            b.state = 'leap';
            b.stateTimer = 0.72;
            b.vx = (playerCenter >= bossCenter ? -1 : 1) * 145;
            b.vy = -295;
            this.addFloatingText(b.x - 8, b.y - 10, 'TACTICAL EVADE!', '#f472b6');
            audio.playSfx('bossCharge');
            this.fireBossVolley(b, 2);
          }
        }
      }
    }

    if (isBossStaggered) {
      b.vx *= Math.pow(0.05, dt);
    } else if (b.state === 'idle') {
      b.facing = playerCenter >= bossCenter ? 1 : -1;
      b.vx =
        b.kind === 'portal_keeper' || b.kind === 'yggdrasil'
          ? 0
          : b.kind === 'malakor' || b.kind === 'timekeeper'
          ? b.facing * 64 * speedMult
          : b.facing * (b.kind === 'chain_warden' ? 38 : 48) * speedMult;

      if (b.stateTimer <= 0) {
        b.attackCycle++;
        if (b.kind === 'chain_warden') {
          this.stepChainWardenAI(b, floorY);
        } else if (b.kind === 'portal_keeper') {
          this.stepPortalKeeperAI(b, floorY);
        } else if (b.kind === 'vorthak_core') {
          this.stepVorthakCoreAI(b, floorY);
        } else if (b.kind === 'yggdrasil') {
          this.stepYggdrasilAI(b, floorY);
        } else if (b.kind === 'chimera') {
          this.stepChimeraAI(b, floorY);
        } else if (b.kind === 'timekeeper') {
          this.stepTimekeeperAI(b, floorY);
        } else if (b.kind === 'plague_leviathan') {
          this.stepPlagueLeviathanAI(b, floorY);
        } else if (b.kind === 'dread_captain') {
          this.stepDreadCaptainAI(b, floorY);
        } else if (b.kind === 'sandstone_golem') {
          this.stepSandstoneGolemAI(b, floorY);
        } else if (b.kind === 'malakor') {
          this.stepMalakorAI(b, floorY);
        } else if (b.kind === 'abyssal_vanguard') {
          this.stepAbyssalVanguardAI(b, floorY);
        } else if ((this.level.phase ?? 1) === 2) {
          this.stepHellBossAI(b, floorY);
        } else {
          // Ruins Sentinel (World 2 - Fair & readable for early players)
          const roll = Math.random();
          if (b.phase === 1) {
            if (roll < 0.42) {
              b.state = 'charge';
              b.stateTimer = 0.72;
              b.vx = b.facing * 142;
              audio.playSfx('bossCharge');
            } else if (roll < 0.74) {
              b.state = 'leap';
              b.stateTimer = 1.1;
              b.vx = b.facing * 96;
              b.vy = -290;
              audio.playSfx('bossCharge');
            } else {
              b.state = 'cast';
              b.stateTimer = 0.85;
              b.vx = 0;
              this.fireBossVolley(b, 2);
            }
          } else {
            if (roll < 0.28) {
              b.state = 'charge';
              b.stateTimer = 0.65;
              b.vx = b.facing * 168 * speedMult;
              audio.playSfx('bossCharge');
            } else if (roll < 0.58) {
              b.state = 'slam';
              b.stateTimer = 1.2;
              b.vx = b.facing * 105 * speedMult;
              b.vy = -325;
              audio.playSfx('bossRoar');
            } else {
              b.state = 'barrage';
              b.stateTimer = 0.78;
              b.vx = 0;
              b.vy = -70;
              audio.playSfx('bossCast');
            }
          }
        }
      }
    } else if (b.state === 'charge') {
      if (b.phase === 2 && Math.random() < 0.65) {
        b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.72 });
      }
      if (b.stateTimer <= 0) {
        b.state = 'recover';
        b.stateTimer = b.phase === 2 ? 0.24 : 0.38;
        b.vx = 0;
      }
    } else if (b.state === 'leap' || b.state === 'slam') {
      if (b.phase === 2 && Math.random() < 0.45) {
        b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.6 });
      }
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = b.phase === 2 ? 0.32 : 0.56;
      }
    } else if (b.state === 'barrage') {
      b.vx = 0;
      b.vy *= 0.85;
      if (b.stateTimer <= 0) {
        b.facing = playerCenter >= bossCenter ? 1 : -1;
        this.fireBossVolley(b, b.phase === 2 ? 5 : 3);
        b.state = 'recover';
        b.stateTimer = 0.28;
      }
    } else if (b.state === 'cast' || b.state === 'teleport' || b.state === 'special' || b.state === 'recover') {
      b.vx = 0;
      if (b.stateTimer <= 0) {
        b.state = 'idle';
        b.stateTimer = b.phase === 2 ? 0.28 : 0.54;
      }
    }

    if (b.state !== 'barrage' && b.kind !== 'portal_keeper' && b.kind !== 'malakor' && b.kind !== 'hell_emperor') {
      b.vy += GRAVITY * dt;
      if (b.vy > MAX_FALL) b.vy = MAX_FALL;
    } else if (b.kind === 'portal_keeper') {
      b.vy = Math.sin(b.animTime * 2.5) * 14;
    } else if (b.kind === 'malakor' || b.kind === 'hell_emperor') {
      // Malakor & Hell Emperor glide swiftly at sovereign height, dipping smoothly in rush
      const targetHoverY = b.state === 'charge' ? floorY - 38 : floorY - 66 + Math.sin(b.animTime * 3.2) * 12;
      b.vy = (targetHoverY - b.y) * 4.5;
    }

    b.x += b.vx * dt;
    if (b.x < b.arenaMinX + 8) {
      b.x = b.arenaMinX + 8;
      b.vx = Math.abs(b.vx);
    } else if (b.x + b.w > b.arenaMaxX - 8) {
      b.x = b.arenaMaxX - b.w - 8;
      b.vx = -Math.abs(b.vx);
    }

    const prevBottom = b.y + b.h;
    b.y += b.vy * dt;
    if (b.kind !== 'portal_keeper' && b.kind !== 'malakor' && b.kind !== 'hell_emperor') {
      const footTy = Math.floor((b.y + b.h) / TILE);
      const minTx = Math.floor((b.x + 2) / TILE);
      const maxTx = Math.floor((b.x + b.w - 2) / TILE);
      for (let tx = minTx; tx <= maxTx; tx++) {
        if (this.isSolidTile(tx, footTy) && prevBottom <= footTy * TILE + 6 && b.vy >= 0) {
          if (b.state === 'slam' && b.vy > 130) {
            audio.playSfx('bossSlam');
            this.triggerShake(0.32, 4.5);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: bossCenter,
              y: footTy * TILE - 12,
              w: 72,
              h: 48,
              facing: b.facing,
              duration: 0.44,
              frameCount: 5,
            });
            this.spawnMagicFx({
              kind: 'golden_starburst',
              x: bossCenter,
              y: b.y + b.h / 2,
              w: 44,
              h: 44,
              facing: b.facing,
              duration: 0.28,
              frameCount: 4,
            });
            this.spawnBurst(bossCenter, b.y + b.h, '#fde047', 18, 130, true);
            this.spawnBurst(bossCenter, b.y + b.h, '#f43f5e', 16, 120, true);
            if (b.kind === 'vorthak_core') {
              this.spawnCrystalSpikeLanes(b);
            } else {
              const waveDmg = b.kind === 'chain_warden' || b.kind === 'ruins_sentinel' ? (b.phase === 2 ? 22 : 15) : b.phase === 2 ? 36 : 24;
              this.spawnBossGroundWaves(bossCenter, footTy * TILE - 8, waveDmg);
            }
            b.state = 'recover';
            b.stateTimer = 0.34;
            b.vx = 0;
          } else if (b.state === 'leap' && b.vy > 140) {
            audio.playSfx('bossSlam');
            this.triggerShake(0.16, 2.5);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: bossCenter,
              y: footTy * TILE - 10,
              w: 48,
              h: 34,
              facing: b.facing,
              duration: 0.34,
              frameCount: 5,
            });
            this.spawnBurst(bossCenter, b.y + b.h, '#f43f5e', 12, 100, true);
          }
          b.y = footTy * TILE - b.h;
          b.vy = 0;
          break;
        }
      }
    }

    // Stomping a boss bounces Kael off safely AND deals an aerial strike!
    if (this.rectsOverlap(p.x, p.y, p.w, p.h, b.x + 2, b.y + 2, b.w - 4, b.h - 2)) {
      const isStomp = p.vy > 20 && p.y + p.h - p.vy * dt <= b.y + 9;
      if (isStomp) {
        p.vy = -260;
        p.jumpsLeft = 1;
        audio.playSfx('wardBounce');
        this.spawnBurst(p.x + p.w / 2, b.y, '#38bdf8', 10, 90, true);
        if (b.hurtTimer <= 0) {
          const eqSw = this.getEquippedSword();
          const stompDmg = 12 + Math.round((eqSw?.damageBonus ?? 0) * 0.25);
          this.damageBoss(stompDmg, false);
        }
      } else if (p.shadowStepTimer <= 0 && (b.staggerTimer ?? 0) <= 0) {
        const baseTouch =
          b.kind === 'chain_warden'
            ? 14
            : b.kind === 'ruins_sentinel'
            ? 17
            : b.kind === 'portal_keeper'
            ? 30
            : b.kind === 'malakor'
            ? 28
            : b.kind === 'abyssal_vanguard'
            ? 48
            : b.kind === 'hell_emperor'
            ? 56
            : (this.level.phase ?? 1) === 2
            ? 44
            : 34;
        const p2Bonus =
          b.kind === 'chain_warden' || b.kind === 'ruins_sentinel'
            ? 4
            : b.kind === 'malakor'
            ? 6
            : b.kind === 'abyssal_vanguard'
            ? 14
            : b.kind === 'hell_emperor'
            ? 16
            : (this.level.phase ?? 1) === 2
            ? 12
            : 8;
        const touchDmg = b.phase === 2 ? baseTouch + p2Bonus : baseTouch;
        this.damagePlayer(touchDmg, bossCenter);
      }
    }
  }

  private stepChainWardenAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    // Periodically hang a temporary standable chain platform so players have vertical options
    if (b.attackCycle % 3 === 1) {
      const platX = midX - 50 + ((b.attackCycle % 2) * 65);
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'chain_platform',
        x: platX,
        y: floorY - 54,
        w: 40,
        h: 7,
        vx: 0,
        vy: 0,
        damage: 0,
        timer: 6.5,
        maxTimer: 6.5,
        telegraph: 0,
        dir: 1,
        tint: '#94a3b8',
        dead: false,
      });
    }

    const cycle = b.attackCycle % (b.phase === 1 ? 3 : 4);
    if (cycle === 0) {
      // Swing horizontal giant chains across the arena (World 1 gentle pace)
      const count = b.phase === 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const sweepDir = i % 2 === 0 ? 1 : -1;
        const startX = sweepDir === 1 ? b.arenaMinX + 6 : b.arenaMaxX - 58;
        const rowY = i === 0 ? floorY - 14 : floorY - 38;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'chain_sweep',
          x: startX,
          y: rowY,
          w: 52,
          h: 9,
          vx: sweepDir * (b.phase === 2 ? 155 : 115),
          vy: 0,
          damage: b.phase === 2 ? 20 : 14,
          timer: 2.3,
          maxTimer: 2.3,
          telegraph: 0.52,
          dir: sweepDir as 1 | -1,
          tint: b.phase === 2 ? '#fb923c' : '#cbd5e1',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = 0.92;
      audio.playSfx('bossRoar');
    } else if (cycle === 1) {
      // Throw falling cages that create floor hazard zones
      const pTargetX = Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 36, this.player.x));
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'falling_cage',
        x: pTargetX - 8,
        y: floorY - 155,
        w: 22,
        h: 20,
        vx: 0,
        vy: 138,
        damage: b.phase === 2 ? 20 : 14,
        timer: 3.0,
        maxTimer: 3.0,
        telegraph: 0.5,
        dir: 1,
        tint: '#f97316',
        dead: false,
      });
      b.state = 'special';
      b.stateTimer = 0.8;
      audio.playSfx('bossCast');
    } else if (cycle === 2 && b.phase === 2) {
      // Phase 2: Chain pull + ground slam shockwave
      b.pullTimer = 0.95;
      this.addFloatingText(b.x, b.y - 10, 'CHAIN PULL!', '#fb923c');
      b.state = 'slam';
      b.stateTimer = 1.1;
      b.vx = b.facing * 98;
      b.vy = -295;
      audio.playSfx('bossRoar');
    } else {
      // Short-range claw swipe rush
      b.state = 'charge';
      b.stateTimer = b.phase === 2 ? 0.55 : 0.65;
      b.vx = b.facing * (b.phase === 2 ? 148 : 118);
      audio.playSfx('bossCharge');
    }
  }

  private stepPortalKeeperAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const spots = [
      { x: b.arenaMinX + 46, y: floorY - 46 },
      { x: midX - 14, y: floorY - 76 },
      { x: b.arenaMaxX - 64, y: floorY - 46 },
    ];
    const cycle = b.attackCycle % (b.phase === 1 ? 4 : 5);

    if (cycle === 0) {
      // Slow homing orbs from rear portal (faster spread in P2)
      const count = b.phase === 2 ? 4 : 2;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const aim = Math.atan2(this.player.y - cy, this.player.x - cx);
      for (let i = 0; i < count; i++) {
        const ang = aim + (i - (count - 1) / 2) * (b.phase === 2 ? 0.28 : 0.35);
        const spd = b.phase === 2 ? 128 : 88;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          kind: 'demon_orb',
          x: cx - 4,
          y: cy - 4,
          w: 8,
          h: 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          damage: b.phase === 2 ? 28 : 18,
          life: 3.1,
          pierce: 1,
          homing: b.phase === 2 ? 1.15 : 1.75,
          tint: '#c084fc',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = 0.78;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      // Teleport between set arena perches (leaves recovery window!)
      const nextSpot = spots[b.attackCycle % spots.length];
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#c084fc', 16, 110, true);
      b.x = nextSpot.x;
      b.y = nextSpot.y;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#e879f9', 16, 110, true);
      b.state = 'recover';
      b.stateTimer = b.phase === 2 ? 0.75 : 1.05;
      audio.playSfx('bossBlink');
    } else if (cycle === 2) {
      // Create ground portal rifts
      for (let r = 0; r < (b.phase === 2 ? 2 : 1); r++) {
        const rx = Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 44, this.player.x + (r === 0 ? -12 : 48)));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'portal_rift',
          x: rx,
          y: floorY - 7,
          w: 32,
          h: 8,
          vx: 0,
          vy: 0,
          damage: b.phase === 2 ? 26 : 16,
          timer: 3.6,
          maxTimer: 3.6,
          telegraph: 0.6,
          dir: 1,
          tint: '#a855f7',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = 0.65;
      audio.playSfx('bossCast');
    } else if (cycle === 3) {
      // Phase 1 straight beam or Phase 2 side-portal horizontal beams
      const beamY = b.phase === 2 ? floorY - (b.attackCycle % 2 === 0 ? 18 : 56) : b.y + 12;
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'side_beam',
        x: b.arenaMinX + 8,
        y: beamY,
        w: b.arenaMaxX - b.arenaMinX - 16,
        h: 11,
        vx: 0,
        vy: 0,
        damage: b.phase === 2 ? 36 : 24,
        timer: 1.25,
        maxTimer: 1.25,
        telegraph: 0.72,
        dir: 1,
        tint: '#f472b6',
        dead: false,
      });
      b.state = 'special';
      b.stateTimer = 0.9;
      audio.playSfx('bossLaser');
    } else {
      // Phase 2 vortex suction toward arena center
      b.suctionTimer = 1.65;
      this.addFloatingText(midX - 24, floorY - 64, 'PORTAL VORTEX!', '#e879f9');
      b.state = 'special';
      b.stateTimer = 0.95;
      audio.playSfx('bossRoar');
    }
  }

  private stepVorthakCoreAI(b: Boss, floorY: number): void {
    const cycle = b.attackCycle % (b.phase === 1 ? 3 : 4);
    if (cycle === 0) {
      // Crystal shard spread patterns
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const count = b.phase === 2 ? 5 : 3;
      const aim = Math.atan2(this.player.y - cy, this.player.x - cx);
      for (let i = 0; i < count; i++) {
        const ang = aim + (i - (count - 1) / 2) * 0.25;
        const spd = b.phase === 2 ? 190 : 150;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          kind: 'crystal_shard',
          x: cx - 3,
          y: cy - 3,
          w: 7,
          h: 7,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          damage: b.phase === 2 ? 26 : 18,
          life: 2.3,
          pierce: 1,
          tint: '#38bdf8',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = b.phase === 2 ? 0.55 : 0.78;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      // Heavy slam that shakes arena & creates rising crystal spike lanes
      b.state = 'slam';
      b.stateTimer = 1.05;
      b.vx = b.facing * (b.phase === 2 ? 135 : 90);
      b.vy = -310;
      audio.playSfx('bossRoar');
    } else if (cycle === 2 && b.phase === 2) {
      // Phase 2: Twin Crystal explosions + 4 falling crystal debris spikes from ceiling!
      for (let i = 0; i < 4; i++) {
        const dx = b.arenaMinX + 34 + i * 74 + Math.random() * 28;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'falling_debris',
          x: dx,
          y: 26,
          w: 16,
          h: 18,
          vx: 0,
          vy: 215,
          damage: 34,
          timer: 1.55,
          maxTimer: 1.55,
          telegraph: 0.28,
          dir: 1,
          tint: '#f43f5e',
          dead: false,
        });
      }
      for (const offset of [-14, 52]) {
        const ex = Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 54, this.player.x + offset));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'crystal_explosion',
          x: ex,
          y: floorY - 40,
          w: 42,
          h: 42,
          vx: 0,
          vy: 0,
          damage: 42,
          timer: 0.98,
          maxTimer: 0.98,
          telegraph: 0.62,
          dir: 1,
          tint: '#f43f5e',
          dead: false,
        });
      }
      b.state = 'special';
      b.stateTimer = 0.62;
      audio.playSfx('bossCast');
    } else {
      // Fast armored dash across arena
      b.state = 'charge';
      b.stateTimer = b.phase === 2 ? 0.48 : 0.62;
      b.vx = b.facing * (b.phase === 2 ? 275 : 175);
      audio.playSfx('bossCharge');
    }
  }

  private stepMalakorAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const isOverdrive = b.hp <= b.maxHp * 0.28;
    const cycle = b.attackCycle % (b.phase === 1 ? 5 : 6);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const predX = Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 36, this.player.x + this.player.vx * 0.36));
    const predY = this.player.y + this.player.h / 2 + this.player.vy * 0.2;

    if (cycle === 0) {
      // Ability 1: Celestial Star-Rain — readable meteors
      const count = b.phase === 2 ? (isOverdrive ? 7 : 6) : 4;
      const span = b.arenaMaxX - b.arenaMinX - 30;
      for (let i = 0; i < count; i++) {
        const mx =
          i === 0
            ? predX + 34
            : b.arenaMinX + 24 + (span * i) / Math.max(1, count - 1) + (Math.random() - 0.5) * 14;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'astral_meteor',
          x: mx,
          y: 18,
          w: 16,
          h: 16,
          vx: -60,
          vy: b.phase === 2 ? 215 : 178,
          damage: b.phase === 2 ? 28 : 22,
          timer: 1.75,
          maxTimer: 1.75,
          telegraph: 0.44 + i * 0.05,
          dir: -1,
          tint: i % 2 === 0 ? '#fde047' : '#38bdf8',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 14, b.y - 12, 'CELESTIAL STAR-RAIN!', '#fde047');
      this.spawnMagicFx({
        kind: 'golden_starburst',
        x: cx,
        y: cy,
        w: 64,
        h: 64,
        facing: b.facing,
        duration: 0.34,
        frameCount: 4,
      });
      b.state = 'cast';
      b.stateTimer = b.phase === 2 ? (isOverdrive ? 0.52 : 0.62) : 0.78;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      // Ability 2: Sovereign Cross-Beams — horizontal floor + upper sweep & predictive orbital columns
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'starlight_laser',
        x: b.arenaMinX + 8,
        y: floorY - (b.phase === 2 ? 19 : 26),
        w: b.arenaMaxX - b.arenaMinX - 16,
        h: 12,
        vx: 0,
        vy: 0,
        damage: b.phase === 2 ? 30 : 22,
        timer: 1.35,
        maxTimer: 1.35,
        telegraph: 0.74,
        dir: 1,
        tint: '#38bdf8',
        dead: false,
      });
      const vCols =
        b.phase === 2
          ? [predX - 4, predX + 52, midX]
          : [predX - 4, midX - 64];
      for (const vx of vCols) {
        const clampedX = Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 36, vx));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'starlight_laser',
          x: clampedX,
          y: 22,
          w: 14,
          h: floorY - 22,
          vx: 0,
          vy: 0,
          damage: b.phase === 2 ? 28 : 22,
          timer: 1.35,
          maxTimer: 1.35,
          telegraph: 0.74,
          dir: 1,
          tint: '#fde047',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 10, b.y - 12, 'SOVEREIGN CROSS-BEAMS!', '#67e8f9');
      b.state = 'special';
      b.stateTimer = b.phase === 2 ? 0.72 : 0.88;
      audio.playSfx('bossLaser');
    } else if (cycle === 2) {
      // Ability 3: Supernova Singularity — gravity pull + arena detonation
      b.suctionTimer = 1.35;
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'celestial_nova',
        x: midX - 30,
        y: floorY - 64,
        w: 60,
        h: 60,
        vx: 0,
        vy: 0,
        damage: b.phase === 2 ? 32 : 24,
        timer: 1.3,
        maxTimer: 1.3,
        telegraph: 0.88,
        dir: 1,
        tint: '#67e8f9',
        dead: false,
      });
      if (b.phase === 2) {
        for (const edgeX of [b.arenaMinX + 24, b.arenaMaxX - 40]) {
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'starlight_laser',
            x: edgeX,
            y: 22,
            w: 14,
            h: floorY - 22,
            vx: 0,
            vy: 0,
            damage: 26,
            timer: 1.3,
            maxTimer: 1.3,
            telegraph: 0.88,
            dir: 1,
            tint: '#fde047',
            dead: false,
          });
        }
      }
      this.addFloatingText(midX - 36, floorY - 78, 'SUPERNOVA SINGULARITY!', '#fde047');
      b.state = 'special';
      b.stateTimer = 0.82;
      audio.playSfx('bossRoar');
    } else if (cycle === 3) {
      // Ability 4: Astral Blink & Starburst Fan
      b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.88 });
      const targetSpotX =
        this.player.x < midX
          ? Math.min(b.arenaMaxX - 48, midX + 78)
          : Math.max(b.arenaMinX + 26, midX - 78);
      this.spawnMagicFx({
        kind: 'cyan_rune_burst',
        x: cx,
        y: cy,
        w: 50,
        h: 50,
        facing: b.facing,
        duration: 0.28,
        frameCount: 5,
      });
      b.x = targetSpotX;
      b.y = floorY - 72;
      b.facing = this.player.x >= b.x ? 1 : -1;
      const newCx = b.x + b.w / 2;
      const newCy = b.y + b.h / 2;
      const count = b.phase === 2 ? (isOverdrive ? 7 : 5) : 4;
      const aim = Math.atan2(predY - newCy, predX + this.player.w / 2 - newCx);
      for (let i = 0; i < count; i++) {
        const ang = aim + (i - (count - 1) / 2) * 0.24;
        const isHoming = i === 0 || i === count - 1;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          kind: isHoming ? 'demon_orb' : 'crystal_shard',
          x: newCx - 4,
          y: newCy - 4,
          w: 8,
          h: 8,
          vx: Math.cos(ang) * (isHoming ? 128 : 185),
          vy: Math.sin(ang) * (isHoming ? 128 : 185),
          damage: b.phase === 2 ? 26 : 20,
          life: 2.6,
          pierce: 1,
          homing: isHoming ? 1.35 : 0,
          tint: i % 2 === 0 ? '#fde047' : '#38bdf8',
          dead: false,
        });
      }
      this.spawnMagicFx({
        kind: 'golden_starburst',
        x: newCx,
        y: newCy,
        w: 58,
        h: 58,
        facing: b.facing,
        duration: 0.3,
        frameCount: 4,
      });
      b.state = 'cast';
      b.stateTimer = b.phase === 2 ? 0.54 : 0.72;
      audio.playSfx('bossBlink');
    } else if (cycle === 4) {
      // Ability 5: Imperial Judgement Spears with clear Telegraph
      const spearCount = b.phase === 2 ? (isOverdrive ? 5 : 4) : 3;
      const arcSpan = b.arenaMaxX - b.arenaMinX - 60;
      for (let i = 0; i < spearCount; i++) {
        const sx = b.arenaMinX + 30 + (arcSpan * i) / Math.max(1, spearCount - 1);
        const sy = floorY - 122 - (i % 2) * 18;
        const leadTargetX = predX + (i - (spearCount - 1) / 2) * 20;
        const ang = Math.atan2(predY - sy, leadTargetX - sx);
        const spd = b.phase === 2 ? 300 : 255;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'judgement_spear',
          x: sx,
          y: sy,
          w: 14,
          h: 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          damage: b.phase === 2 ? 30 : 24,
          timer: 1.65,
          maxTimer: 1.65,
          telegraph: 0.6 + i * 0.06,
          dir: leadTargetX >= sx ? 1 : -1,
          tint: i % 2 === 0 ? '#fde047' : '#67e8f9',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 16, b.y - 12, 'JUDGEMENT SPEARS!', '#fde047');
      b.state = 'special';
      b.stateTimer = b.phase === 2 ? 0.58 : 0.72;
      audio.playSfx('bossCast');
    } else {
      // Ability 6 (Phase 2 / Overdrive): Comet Ascension Blitz
      b.state = 'charge';
      b.stateTimer = isOverdrive ? 0.52 : 0.58;
      b.vx = b.facing * (isOverdrive ? 285 : 260);
      audio.playSfx('bossCharge');
      this.spawnMagicFx({
        kind: 'golden_starburst',
        x: cx + b.facing * 16,
        y: cy,
        w: 58,
        h: 48,
        facing: b.facing,
        duration: 0.28,
        frameCount: 4,
      });
      this.fireBossVolley(b, isOverdrive ? 4 : 3);
    }
  }

  private stepYggdrasilAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const cycle = b.attackCycle % (b.phase === 1 ? 3 : 4);
    b.x = midX - b.w / 2;
    if (cycle === 0) {
      // Giant Elder Ent Bark Fists slamming down on the arena floor (Image 3!)
      const targets = b.phase === 2 ? [this.player.x - 10, midX - 88, midX + 56] : [this.player.x - 10];
      for (const fx of targets) {
        const clampedX = Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 54, fx));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'ent_fist',
          x: clampedX,
          y: floorY - 120,
          w: 32,
          h: 34,
          vx: 0,
          vy: b.phase === 2 ? 255 : 210,
          damage: b.phase === 2 ? 32 : 24,
          timer: 1.55,
          maxTimer: 1.55,
          telegraph: 0.48,
          dir: 1,
          tint: '#92400e',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 8, b.y - 10, 'ELDER FIST SLAM!', '#fbbf24');
      b.state = 'cast';
      b.stateTimer = 0.9;
      audio.playSfx('bossRoar');
    } else if (cycle === 1) {
      // Purple Root Flames erupting along the ground under Kael (Image 3!)
      const count = b.phase === 2 ? 4 : 3;
      const span = b.arenaMaxX - b.arenaMinX - 48;
      for (let i = 0; i < count; i++) {
        const px = b.arenaMinX + 24 + (span * (i + 0.5)) / count - 12;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'purple_flame',
          x: px,
          y: floorY - 32,
          w: 24,
          h: 32,
          vx: 0,
          vy: 0,
          damage: b.phase === 2 ? 30 : 22,
          timer: 1.45,
          maxTimer: 1.45,
          telegraph: 0.55,
          dir: 1,
          tint: '#d946ef',
          dead: false,
        });
      }
      b.state = 'special';
      b.stateTimer = 0.85;
      audio.playSfx('bossCast');
    } else {
      // Crystal & Briar Spore Volley
      this.fireBossVolley(b, b.phase === 2 ? 5 : 3);
      b.state = 'cast';
      b.stateTimer = 0.72;
    }
  }

  private stepChimeraAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const cycle = b.attackCycle % (b.phase === 1 ? 3 : 4);
    const predPx = Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 54, this.player.x + this.player.vx * 0.36));
    if (cycle === 0) {
      // 90 IQ: Towering Violet Alchemy Flame Pillars leading hero's path + flanking escape lanes
      const count = b.phase === 2 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const px =
          i === 0
            ? predPx - 8
            : i === 1
            ? Math.max(b.arenaMinX + 24, predPx - 68)
            : i === 2
            ? Math.min(b.arenaMaxX - 50, predPx + 54)
            : midX - 14;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'violet_pillar',
          x: px,
          y: 20,
          w: 26,
          h: floorY - 20,
          vx: 0,
          vy: 0,
          damage: b.phase === 2 ? 38 : 28,
          timer: 1.45,
          maxTimer: 1.45,
          telegraph: b.phase === 2 ? 0.48 : 0.55,
          dir: 1,
          tint: '#c026d3',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 10, b.y - 10, 'VIOLET LAB FLAME!', '#e879f9');
      b.state = 'special';
      b.stateTimer = b.phase === 2 ? 0.72 : 0.85;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      b.state = 'charge';
      b.stateTimer = b.phase === 2 ? 0.46 : 0.56;
      b.vx = b.facing * (b.phase === 2 ? 275 : 195);
      audio.playSfx('bossCharge');
      this.fireBossVolley(b, b.phase === 2 ? 4 : 2);
    } else {
      b.state = 'slam';
      b.stateTimer = 0.9;
      b.vx = b.facing * (Math.abs(this.player.x - b.x) > 70 ? 155 : 115);
      b.vy = -320;
      audio.playSfx('bossRoar');
    }
  }

  private stepTimekeeperAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const cycle = b.attackCycle % (b.phase === 1 ? 3 : 4);
    if (cycle === 0) {
      // Sweeping Astral Clock Saws across arena floor & predicted jump height
      const dir = b.attackCycle % 2 === 0 ? 1 : -1;
      for (let i = 0; i < (b.phase === 2 ? 3 : 2); i++) {
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'clock_saw',
          x: dir === 1 ? b.arenaMinX + 8 : b.arenaMaxX - 28,
          y: i === 0 ? floorY - 22 : i === 1 ? floorY - 54 : floorY - 82,
          w: 22,
          h: 22,
          vx: dir * (b.phase === 2 ? 235 : 175),
          vy: 0,
          damage: b.phase === 2 ? 36 : 26,
          timer: 2.35,
          maxTimer: 2.35,
          telegraph: 0.28,
          dir: dir as 1 | -1,
          tint: '#fde047',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = 0.62;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      // 90 IQ Chrono Blink flanking Kael + 6-Shard Predictive Spread
      b.afterimages.push({ x: b.x, y: b.y, facing: b.facing, alpha: 0.85 });
      b.x = this.player.x < midX ? midX + 68 : midX - 92;
      b.y = floorY - 64;
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#67e8f9', 16, 120, true);
      audio.playSfx('bossBlink');
      this.fireBossVolley(b, b.phase === 2 ? 6 : 4);
      b.state = 'recover';
      b.stateTimer = 0.42;
    } else {
      b.state = 'charge';
      b.stateTimer = 0.44;
      b.vx = b.facing * (b.phase === 2 ? 285 : 230);
      audio.playSfx('bossCharge');
    }
  }

  private stepPlagueLeviathanAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const cycle = b.attackCycle % 3;
    const predPx = Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 44, this.player.x + this.player.vx * 0.34));
    if (cycle === 0) {
      // 90 IQ: Abyssal Tentacle Spikes targeting predicted hero landing + sweeping cage
      const count = b.phase === 2 ? 6 : 4;
      const span = b.arenaMaxX - b.arenaMinX - 48;
      for (let i = 0; i < count; i++) {
        const tx = i === 0 ? predPx - 8 : b.arenaMinX + 24 + (span * (i + 0.5)) / count - 10;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'tentacle_spike',
          x: tx,
          y: floorY - 36,
          w: 20,
          h: 36,
          vx: 0,
          vy: 0,
          damage: b.phase === 2 ? 38 : 28,
          timer: 1.55,
          maxTimer: 1.55,
          telegraph: b.phase === 2 ? 0.44 : 0.52,
          dir: 1,
          tint: '#38bdf8',
          dead: false,
        });
      }
      b.state = 'special';
      b.stateTimer = 0.72;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      b.state = 'slam';
      b.stateTimer = 0.9;
      b.vx = b.facing * (b.phase === 2 ? 160 : 132);
      b.vy = -320;
      audio.playSfx('bossRoar');
    } else {
      b.suctionTimer = b.phase === 2 ? 1.35 : 0.9;
      this.addFloatingText(midX - 18, floorY - 58, 'ABYSSAL PULL!', '#84cc16');
      this.fireBossVolley(b, b.phase === 2 ? 5 : 4);
      b.state = 'cast';
      b.stateTimer = 0.6;
    }
  }

  private stepDreadCaptainAI(b: Boss, floorY: number): void {
    const cycle = b.attackCycle % 3;
    const predPx = Math.max(b.arenaMinX + 26, Math.min(b.arenaMaxX - 42, this.player.x + this.player.vx * 0.38));
    if (cycle === 0) {
      // 90 IQ: Orbital Cannon Bombardment targeting hero trajectory + zone coverage
      const count = b.phase === 2 ? 6 : 4;
      for (let i = 0; i < count; i++) {
        const bx =
          i === 0
            ? predPx
            : b.arenaMinX + 26 + i * ((b.arenaMaxX - b.arenaMinX - 60) / Math.max(1, count - 1));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'cannon_bomb',
          x: bx,
          y: 20,
          w: 16,
          h: 16,
          vx: 0,
          vy: b.phase === 2 ? 265 : 215,
          damage: b.phase === 2 ? 38 : 28,
          timer: 1.65,
          maxTimer: 1.65,
          telegraph: 0.28 + i * 0.06,
          dir: 1,
          tint: '#fb923c',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = 0.68;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      b.state = 'charge';
      b.stateTimer = 0.48;
      b.vx = b.facing * (b.phase === 2 ? 295 : 220);
      audio.playSfx('bossCharge');
    } else {
      this.fireBossVolley(b, b.phase === 2 ? 6 : 4);
      b.state = 'barrage';
      b.stateTimer = 0.52;
      void floorY;
    }
  }

  private stepSandstoneGolemAI(b: Boss, floorY: number): void {
    const cycle = b.attackCycle % 3;
    if (cycle === 0) {
      // 90 IQ: Sweeping Solar Gorgon Beam locking Kael's current elevation!
      const beamY = Math.max(floorY - 66, Math.min(floorY - 22, this.player.y + this.player.h * 0.4));
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'gorgon_beam',
        x: b.arenaMinX + 8,
        y: beamY,
        w: b.arenaMaxX - b.arenaMinX - 16,
        h: 14,
        vx: 0,
        vy: 0,
        damage: b.phase === 2 ? 44 : 34,
        timer: 1.4,
        maxTimer: 1.4,
        telegraph: b.phase === 2 ? 0.5 : 0.58,
        dir: 1,
        tint: '#fde047',
        dead: false,
      });
      b.state = 'special';
      b.stateTimer = 0.76;
      audio.playSfx('bossLaser');
    } else if (cycle === 1) {
      b.state = 'slam';
      b.stateTimer = 0.92;
      b.vx = b.facing * (b.phase === 2 ? 150 : 126);
      b.vy = -335;
      audio.playSfx('bossRoar');
    } else {
      this.fireBossVolley(b, b.phase === 2 ? 6 : 4);
      b.state = 'cast';
      b.stateTimer = 0.58;
    }
  }

  private stepHellBossAI(b: Boss, floorY: number): void {
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const predPx = Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 44, this.player.x + this.player.vx * 0.38));
    const predPy = this.player.y + this.player.h * 0.5;
    const cycle = b.attackCycle % (b.phase === 2 ? 6 : 5);
    const isEmperor = b.kind === 'hell_emperor' || b.kind === 'drakthar_hydra';
    const isSecretEmperor = b.kind === 'hell_emperor';
    const isHeavy = b.kind === 'magma_colossus' || b.kind === 'hellforge_titan' || b.kind === 'malgrath_abyssblade';
    const dmgScale = isSecretEmperor ? (b.phase === 2 ? 74 : 58) : b.phase === 2 ? 56 : 44;

    if (cycle === 0) {
      // Signature Boss Ability 1: Boomerang Scythes / Lava Geysers / Hellfire Meteors
      if (b.kind === 'ash_reaper' || b.kind === 'seraphiel_fallen') {
        const dir = predPx >= b.x ? 1 : -1;
        const count = b.phase === 2 ? 2 : 1;
        for (let i = 0; i < count; i++) {
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'scythe_boomerang',
            x: b.x + b.w / 2,
            y: floorY - 26 - i * 28,
            w: 22,
            h: 22,
            vx: dir * (b.phase === 2 ? 275 : 225),
            vy: 0,
            damage: dmgScale + 6,
            timer: 2.2,
            maxTimer: 2.2,
            telegraph: 0.2,
            dir: dir as 1 | -1,
            tint: b.kind === 'seraphiel_fallen' ? '#a855f7' : '#f43f5e',
            dead: false,
          });
        }
        this.addFloatingText(b.x - 6, b.y - 10, b.kind === 'seraphiel_fallen' ? 'FALLEN JUDGEMENT!' : 'REAPER BOOMERANG!', b.kind === 'seraphiel_fallen' ? '#e879f9' : '#f43f5e');
        b.state = 'cast';
        b.stateTimer = 0.52;
        audio.playSfx('bossCast');
      } else if (b.kind === 'brimstone_warden' || b.kind === 'magma_colossus' || b.kind === 'drakthar_hydra') {
        const geysers = b.phase === 2 ? 5 : 3;
        const span = b.arenaMaxX - b.arenaMinX - 54;
        for (let i = 0; i < geysers; i++) {
          const gx = i === 0 ? predPx - 11 : b.arenaMinX + 26 + (span * i) / Math.max(1, geysers - 1);
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'lava_geyser',
            x: gx,
            y: floorY - 96,
            w: 24,
            h: 96,
            vx: 0,
            vy: 0,
            damage: dmgScale + 8,
            timer: 1.45,
            maxTimer: 1.45,
            telegraph: 0.5 + (i % 2) * 0.08,
            dir: 1,
            tint: '#f97316',
            dead: false,
          });
        }
        this.addFloatingText(b.x - 10, b.y - 10, 'LAVA GEYSERS!', '#fb923c');
        b.state = 'special';
        b.stateTimer = 0.58;
        audio.playSfx('bossRoar');
      } else if (b.kind === 'chain_sovereign') {
        const dir = b.attackCycle % 2 === 0 ? 1 : -1;
        for (let i = 0; i < (b.phase === 2 ? 3 : 2); i++) {
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'clock_saw',
            x: dir === 1 ? b.arenaMinX + 8 : b.arenaMaxX - 28,
            y: floorY - 22 - i * 32,
            w: 22,
            h: 22,
            vx: dir * (b.phase === 2 ? 270 : 215),
            vy: 0,
            damage: dmgScale,
            timer: 2.3,
            maxTimer: 2.3,
            telegraph: 0.22,
            dir: dir as 1 | -1,
            tint: '#fb7185',
            dead: false,
          });
        }
        b.state = 'cast';
        b.stateTimer = 0.52;
        audio.playSfx('bossCast');
      } else {
        const meteors = isSecretEmperor ? (b.phase === 2 ? 10 : 7) : b.phase === 2 ? (isEmperor ? 8 : 6) : 4;
        for (let i = 0; i < meteors; i++) {
          const sx = i === 0 ? predPx : b.arenaMinX + 24 + ((b.arenaMaxX - b.arenaMinX - 54) * i) / Math.max(1, meteors - 1);
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'astral_meteor',
            x: sx - 8,
            y: 18,
            w: 16,
            h: 16,
            vx: (i % 2 === 0 ? 1 : -1) * (isSecretEmperor ? 44 : 32),
            vy: isSecretEmperor ? (b.phase === 2 ? 335 : 275) : b.phase === 2 ? 295 : 240,
            damage: dmgScale,
            timer: 1.65,
            maxTimer: 1.65,
            telegraph: (isSecretEmperor ? 0.16 : 0.24) + i * 0.03,
            dir: 1,
            tint: b.kind === 'void_serpent_lord' ? '#a855f7' : isSecretEmperor ? '#f43f5e' : '#f97316',
            dead: false,
          });
        }
        if (isSecretEmperor) {
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'lava_geyser',
            x: predPx - 12,
            y: floorY - 102,
            w: 24,
            h: 102,
            vx: 0,
            vy: 0,
            damage: dmgScale + 6,
            timer: 1.4,
            maxTimer: 1.4,
            telegraph: 0.34,
            dir: 1,
            tint: '#f43f5e',
            dead: false,
          });
        }
        this.addFloatingText(b.x - 10, b.y - 10, isSecretEmperor ? 'SUPREME CATACLYSM!' : 'HELLFIRE METEORS!', '#fb923c');
        b.state = 'special';
        b.stateTimer = isSecretEmperor ? 0.38 : 0.58;
        audio.playSfx('bossCast');
      }
    } else if (cycle === 1) {
      // Infernal Beam / Snare Chains / Crimson Pillars
      if (b.kind === 'chain_sovereign' || b.kind === 'crimson_archfiend') {
        const dir = predPx >= b.x ? 1 : -1;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'inferno_chain_snare',
          x: dir === 1 ? b.arenaMinX + 6 : b.arenaMaxX - 36,
          y: floorY - 26,
          w: 30,
          h: 22,
          vx: dir * (b.phase === 2 ? 290 : 230),
          vy: 0,
          damage: dmgScale,
          timer: 2.1,
          maxTimer: 2.1,
          telegraph: 0.28,
          dir: dir as 1 | -1,
          tint: '#f43f5e',
          dead: false,
        });
        this.addFloatingText(b.x - 8, b.y - 10, 'INFERNO CHAINS!', '#f43f5e');
        b.state = 'cast';
        b.stateTimer = 0.5;
        audio.playSfx('bossCast');
      } else if (isEmperor || b.kind === 'void_serpent_lord' || b.kind === 'malgrath_abyssblade') {
        const beamY = Math.max(floorY - 72, Math.min(floorY - 20, predPy));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'gorgon_beam',
          x: b.arenaMinX + 8,
          y: beamY,
          w: b.arenaMaxX - b.arenaMinX - 16,
          h: 16,
          vx: 0,
          vy: 0,
          damage: dmgScale + 8,
          timer: 1.35,
          maxTimer: 1.35,
          telegraph: isSecretEmperor ? 0.28 : b.phase === 2 ? 0.4 : 0.5,
          dir: 1,
          tint: isEmperor ? '#f43f5e' : '#a855f7',
          dead: false,
        });
        if (isSecretEmperor) {
          const dir = predPx >= b.x ? 1 : -1;
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'inferno_chain_snare',
            x: dir === 1 ? b.arenaMinX + 6 : b.arenaMaxX - 36,
            y: floorY - 26,
            w: 30,
            h: 22,
            vx: dir * 315,
            vy: 0,
            damage: dmgScale,
            timer: 2.0,
            maxTimer: 2.0,
            telegraph: 0.2,
            dir: dir as 1 | -1,
            tint: '#f97316',
            dead: false,
          });
        }
        b.state = 'cast';
        b.stateTimer = isSecretEmperor ? 0.42 : 0.62;
        audio.playSfx('bossLaser');
      } else {
        const count = b.phase === 2 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const px =
            i === 0
              ? predPx - 10
              : Math.max(b.arenaMinX + 24, Math.min(b.arenaMaxX - 50, midX + (i - 2) * 58));
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'violet_pillar',
            x: px,
            y: 22,
            w: 24,
            h: floorY - 22,
            vx: 0,
            vy: 0,
            damage: dmgScale,
            timer: 1.35,
            maxTimer: 1.35,
            telegraph: 0.44,
            dir: 1,
            tint: '#f97316',
            dead: false,
          });
        }
        b.state = 'special';
        b.stateTimer = 0.62;
        audio.playSfx('bossCast');
      }
    } else if (cycle === 2) {
      // Heavy Magma Boulder Toss + Slam / Relentless Charge Volley
      if (isHeavy) {
        b.state = 'slam';
        b.stateTimer = 0.82;
        b.vx = b.facing * (b.phase === 2 ? 195 : 150);
        b.vy = -355;
        audio.playSfx('bossRoar');
        const rocks = b.phase === 2 ? 3 : 2;
        for (let r = 0; r < rocks; r++) {
          const rDir = r % 2 === 0 ? -1 : 1;
          this.arenaHazards.push({
            id: this.nextEntityId++,
            kind: 'magma_boulder',
            x: b.x + b.w / 2,
            y: b.y - 8,
            w: 18,
            h: 18,
            vx: rDir * (90 + r * 45),
            vy: -240 - r * 35,
            damage: dmgScale + 6,
            timer: 2.0,
            maxTimer: 2.0,
            telegraph: 0.16,
            dir: rDir as 1 | -1,
            tint: '#f97316',
            dead: false,
          });
        }
      } else {
        b.state = 'charge';
        b.stateTimer = isSecretEmperor ? 0.36 : 0.44;
        b.vx = b.facing * (isSecretEmperor ? (b.phase === 2 ? 395 : 310) : b.phase === 2 ? 345 : 265);
        audio.playSfx('bossCharge');
        this.fireBossVolley(b, isSecretEmperor ? (b.phase === 2 ? 9 : 7) : b.phase === 2 ? 7 : 5);
      }
    } else if (cycle === 3) {
      // Abyssal Shockring Floor Sweep + Suction Barrage
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'abyss_shockring',
        x: b.x + b.w / 2 - 22,
        y: floorY - 18,
        w: 44,
        h: 18,
        vx: 0,
        vy: 0,
        damage: dmgScale + 6,
        timer: 1.5,
        maxTimer: 1.5,
        telegraph: isSecretEmperor ? 0.25 : 0.36,
        dir: 1,
        tint: isEmperor ? '#f43f5e' : '#a855f7',
        dead: false,
      });
      b.suctionTimer = isSecretEmperor ? 1.55 : b.phase === 2 ? 1.25 : 0.85;
      this.fireBossVolley(b, isSecretEmperor ? (b.phase === 2 ? 10 : 7) : b.phase === 2 ? 8 : 5);
      b.state = 'barrage';
      b.stateTimer = isSecretEmperor ? 0.4 : 0.54;
    } else if (cycle === 4) {
      // Sovereign Judgement Spears (homing fan)
      const spears = isSecretEmperor ? (b.phase === 2 ? 9 : 7) : isEmperor ? 7 : 5;
      const span = b.arenaMaxX - b.arenaMinX - 52;
      for (let i = 0; i < spears; i++) {
        const sx = b.arenaMinX + 26 + (span * i) / Math.max(1, spears - 1);
        const sy = floorY - 122 - (i % 2) * 18;
        const ang = Math.atan2(predPy - sy, predPx - sx);
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'judgement_spear',
          x: sx,
          y: sy,
          w: 14,
          h: 14,
          vx: Math.cos(ang) * (isSecretEmperor ? 430 : 370),
          vy: Math.sin(ang) * (isSecretEmperor ? 430 : 370),
          damage: dmgScale + 8,
          timer: 1.6,
          maxTimer: 1.6,
          telegraph: (isSecretEmperor ? 0.24 : 0.38) + i * 0.03,
          dir: predPx >= sx ? 1 : -1,
          tint: '#f43f5e',
          dead: false,
        });
      }
      b.state = 'cast';
      b.stateTimer = isSecretEmperor ? 0.38 : 0.52;
      audio.playSfx('bossCast');
    } else {
      // Phase 2 Enrage Cycle 5: Twin Magma Boulders + Expanding Abyss Shockring (+ Reaper Boomerang on Azrathor)
      this.addFloatingText(b.x - 14, b.y - 12, isSecretEmperor ? 'ABYSSAL APOCALYPSE!' : 'INFERNAL OVERDRIVE!', '#fb923c');
      audio.playSfx('bossRoar');
      for (const sDir of [-1, 1] as const) {
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'magma_boulder',
          x: b.x + b.w / 2,
          y: b.y - 10,
          w: 20,
          h: 20,
          vx: sDir * (isSecretEmperor ? 165 : 140),
          vy: -265,
          damage: dmgScale + 10,
          timer: 2.1,
          maxTimer: 2.1,
          telegraph: 0.14,
          dir: sDir,
          tint: '#f43f5e',
          dead: false,
        });
      }
      if (isSecretEmperor) {
        const dir = predPx >= b.x ? 1 : -1;
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'scythe_boomerang',
          x: b.x + b.w / 2,
          y: floorY - 28,
          w: 22,
          h: 22,
          vx: dir * 320,
          vy: 0,
          damage: dmgScale + 8,
          timer: 2.2,
          maxTimer: 2.2,
          telegraph: 0.16,
          dir: dir as 1 | -1,
          tint: '#f43f5e',
          dead: false,
        });
      }
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'abyss_shockring',
        x: midX - 24,
        y: floorY - 20,
        w: 48,
        h: 20,
        vx: 0,
        vy: 0,
        damage: dmgScale + 10,
        timer: 1.6,
        maxTimer: 1.6,
        telegraph: isSecretEmperor ? 0.24 : 0.32,
        dir: 1,
        tint: '#f43f5e',
        dead: false,
      });
      b.state = 'special';
      b.stateTimer = isSecretEmperor ? 0.42 : 0.62;
    }
  }

  private stepAbyssalVanguardAI(b: Boss, floorY: number): void {
    const p = this.player;
    const midX = (b.arenaMinX + b.arenaMaxX) / 2;
    const predPx = Math.max(b.arenaMinX + 26, Math.min(b.arenaMaxX - 26, p.x + p.w / 2 + p.vx * 0.25));
    const predPy = p.y + p.h / 2;
    b.facing = predPx >= b.x + b.w / 2 ? 1 : -1;
    const mod = b.phase === 2 ? 5 : 4;
    const cycle = b.attackCycle % mod;
    const dmgScale = b.phase === 2 ? 42 : 32;

    if (cycle === 0) {
      // Violet Aether Flame Pillars erupting beneath Kael & flanking lanes
      const count = b.phase === 2 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const px =
          i === 0
            ? predPx - 12
            : Math.max(b.arenaMinX + 20, Math.min(b.arenaMaxX - 46, midX + (i - Math.floor(count / 2)) * 54));
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'violet_pillar',
          x: px,
          y: 22,
          w: 24,
          h: floorY - 22,
          vx: 0,
          vy: 0,
          damage: dmgScale,
          timer: 1.35,
          maxTimer: 1.35,
          telegraph: 0.4,
          dir: 1,
          tint: '#a855f7',
          dead: false,
        });
      }
      this.addFloatingText(b.x - 10, b.y - 10, 'VIOLET HELLFLAME!', '#c084fc');
      b.state = 'cast';
      b.stateTimer = 0.56;
      audio.playSfx('bossCast');
    } else if (cycle === 1) {
      // Dread Claw Rush + Violet Fan Volley
      b.state = 'charge';
      b.stateTimer = b.phase === 2 ? 0.44 : 0.52;
      b.vx = b.facing * (b.phase === 2 ? 325 : 255);
      audio.playSfx('bossCharge');
      this.fireBossVolley(b, b.phase === 2 ? 7 : 5);
    } else if (cycle === 2) {
      // Abyssal Leap Slam + Falling Violet Meteors
      b.state = 'slam';
      b.stateTimer = 0.92;
      b.vx = b.facing * (b.phase === 2 ? 185 : 145);
      b.vy = -345;
      audio.playSfx('bossRoar');
      const meteorCount = b.phase === 2 ? 5 : 3;
      const span = b.arenaMaxX - b.arenaMinX - 48;
      for (let i = 0; i < meteorCount; i++) {
        const sx =
          i === 0
            ? predPx
            : b.arenaMinX + 24 + (span * i) / Math.max(1, meteorCount - 1);
        this.arenaHazards.push({
          id: this.nextEntityId++,
          kind: 'astral_meteor',
          x: sx - 8,
          y: 18,
          w: 16,
          h: 16,
          vx: (i % 2 === 0 ? 1 : -1) * 34,
          vy: b.phase === 2 ? 305 : 250,
          damage: dmgScale,
          timer: 1.65,
          maxTimer: 1.65,
          telegraph: 0.24 + i * 0.04,
          dir: 1,
          tint: '#c084fc',
          dead: false,
        });
      }
    } else if (cycle === 3) {
      // Void Claw Vortex + Abyss Shockring + Homing Violet Crystal Shards
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'abyss_shockring',
        x: b.x + b.w / 2 - 22,
        y: floorY - 18,
        w: 44,
        h: 18,
        vx: 0,
        vy: 0,
        damage: dmgScale + 6,
        timer: 1.5,
        maxTimer: 1.5,
        telegraph: 0.34,
        dir: 1,
        tint: '#a855f7',
        dead: false,
      });
      b.suctionTimer = b.phase === 2 ? 1.3 : 0.95;
      const cx = b.x + b.w / 2;
      const cy = b.y + b.h / 2;
      const baseAng = Math.atan2(predPy - cy, predPx - cx);
      const shardCount = b.phase === 2 ? 6 : 4;
      for (let s = 0; s < shardCount; s++) {
        const offset = (s - (shardCount - 1) / 2) * 0.22;
        const ang = baseAng + offset;
        this.projectiles.push({
          id: this.nextEntityId++,
          fromPlayer: false,
          kind: 'crystal_shard',
          x: cx - 4,
          y: cy - 4,
          w: 8,
          h: 8,
          vx: Math.cos(ang) * (b.phase === 2 ? 210 : 180),
          vy: Math.sin(ang) * (b.phase === 2 ? 210 : 180),
          damage: dmgScale - 4,
          life: 2.35,
          pierce: 1,
          tint: '#c084fc',
          dead: false,
        });
      }
      b.state = 'barrage';
      b.stateTimer = 0.52;
      audio.playSfx('bossCast');
    } else {
      // Phase 2 Enrage: Abyssal Claw Chains + Twin Violet Shockring
      this.addFloatingText(b.x - 14, b.y - 12, 'DREADLORD OVERDRIVE!', '#c084fc');
      audio.playSfx('bossRoar');
      const dir = predPx >= b.x ? 1 : -1;
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'inferno_chain_snare',
        x: dir === 1 ? b.arenaMinX + 6 : b.arenaMaxX - 36,
        y: floorY - 26,
        w: 30,
        h: 22,
        vx: dir * 305,
        vy: 0,
        damage: dmgScale,
        timer: 2.0,
        maxTimer: 2.0,
        telegraph: 0.22,
        dir: dir as 1 | -1,
        tint: '#a855f7',
        dead: false,
      });
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'abyss_shockring',
        x: midX - 24,
        y: floorY - 20,
        w: 48,
        h: 20,
        vx: 0,
        vy: 0,
        damage: dmgScale + 8,
        timer: 1.55,
        maxTimer: 1.55,
        telegraph: 0.3,
        dir: 1,
        tint: '#c084fc',
        dead: false,
      });
      b.state = 'special';
      b.stateTimer = 0.54;
    }
  }

  private spawnCrystalSpikeLanes(b: Boss): void {
    const floorY = b.arenaFloorY;
    const count = b.phase === 2 ? 5 : 3;
    const span = b.arenaMaxX - b.arenaMinX - 48;
    for (let i = 0; i < count; i++) {
      const sx = b.arenaMinX + 28 + (span * (i + 0.5)) / count - 10;
      this.arenaHazards.push({
        id: this.nextEntityId++,
        kind: 'crystal_spike',
        x: sx,
        y: floorY - 30,
        w: 20,
        h: 30,
        vx: 0,
        vy: 0,
        damage: b.phase === 2 ? 34 : 24,
        timer: 1.45,
        maxTimer: 1.45,
        telegraph: 0.55,
        dir: 1,
        tint: '#67e8f9',
        dead: false,
      });
    }
  }

  private updateArenaHazards(dt: number): void {
    const p = this.player;
    const floorY = this.boss?.arenaFloorY ?? (this.mapH - 3) * TILE;
    for (const hz of this.arenaHazards) {
      if (hz.dead) continue;
      hz.timer -= dt;
      if (hz.telegraph > 0) {
        hz.telegraph -= dt;
      }

      if (hz.kind === 'chain_sweep' || hz.kind === 'clock_saw' || hz.kind === 'inferno_chain_snare') {
        hz.x += hz.vx * dt;
        hz.y += hz.vy * dt;
      } else if (hz.kind === 'scythe_boomerang') {
        if (hz.telegraph <= 0) {
          const halfT = hz.maxTimer * 0.5;
          const speedMult = hz.timer > halfT ? 1 : -1.12;
          hz.x += hz.vx * speedMult * dt;
          if (Math.random() < 0.6) {
            this.spawnBurst(hz.x + hz.w / 2, hz.y + hz.h / 2, '#9f1239', 1, 35, false);
          }
        }
      } else if (hz.kind === 'magma_boulder') {
        if (hz.telegraph <= 0) {
          hz.vy += 420 * dt;
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;
          if (hz.y + hz.h >= floorY) {
            hz.dead = true;
            audio.playSfx('bossSlam');
            this.triggerShake(0.18, 3.0);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: hz.x + hz.w / 2,
              y: floorY - 8,
              w: 48,
              h: 32,
              facing: 1,
              duration: 0.36,
              frameCount: 5,
            });
            this.spawnBurst(hz.x + hz.w / 2, floorY, '#f97316', 14, 115, false);
          }
        }
      } else if (hz.kind === 'abyss_shockring') {
        if (hz.telegraph <= 0) {
          const minX = (this.boss?.arenaMinX ?? 0) + 8;
          const maxX = (this.boss?.arenaMaxX ?? this.mapW * TILE) - 8;
          const expand = 140 * dt;
          hz.x = Math.max(minX, hz.x - expand);
          hz.w = Math.min(maxX - hz.x, hz.w + expand * 2);
        }
      } else if (hz.kind === 'lava_geyser') {
        if (hz.telegraph <= 0 && Math.random() < 0.45) {
          this.spawnBurst(hz.x + hz.w / 2, floorY - 12, '#fb923c', 2, 75, false);
        }
      } else if (hz.kind === 'ent_fist' || hz.kind === 'cannon_bomb') {
        if (hz.telegraph <= 0) {
          hz.y += hz.vy * dt;
          if (hz.y + hz.h >= floorY) {
            hz.y = floorY - hz.h;
            hz.dead = true;
            audio.playSfx('bossSlam');
            this.triggerShake(0.18, 2.8);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: hz.x + hz.w / 2,
              y: floorY - 8,
              w: 44,
              h: 28,
              facing: 1,
              duration: 0.34,
              frameCount: 5,
            });
            this.spawnBurst(hz.x + hz.w / 2, floorY, hz.tint, 14, 110, (this.level.phase ?? 1) !== 2);
          }
        }
      } else if (hz.kind === 'falling_cage') {
        if (hz.telegraph <= 0) {
          hz.y += hz.vy * dt;
          if (hz.y + hz.h >= floorY) {
            hz.dead = true;
            audio.playSfx('bossSlam');
            this.triggerShake(0.15, 2.2);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: hz.x + hz.w / 2,
              y: floorY - 10,
              w: 46,
              h: 32,
              facing: 1,
              duration: 0.38,
              frameCount: 5,
            });
            this.spawnBurst(hz.x + hz.w / 2, floorY, '#fb923c', 12, 95, (this.level.phase ?? 1) !== 2);
            this.arenaHazards.push({
              id: this.nextEntityId++,
              kind: 'cage_zone',
              x: hz.x - 6,
              y: floorY - 12,
              w: 34,
              h: 12,
              vx: 0,
              vy: 0,
              damage: hz.damage,
              timer: 2.8,
              maxTimer: 2.8,
              telegraph: 0,
              dir: 1,
              tint: '#f97316',
              dead: false,
            });
          }
        }
      } else if (hz.kind === 'falling_debris') {
        if (hz.telegraph <= 0) {
          hz.y += hz.vy * dt;
          if (hz.y + hz.h >= floorY) {
            hz.dead = true;
            this.spawnBurst(hz.x + hz.w / 2, floorY, '#f43f5e', 10, 90, (this.level.phase ?? 1) !== 2);
          }
        }
      } else if (hz.kind === 'astral_meteor') {
        if (hz.telegraph <= 0) {
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;
          if (hz.y + hz.h >= floorY) {
            const isHell = (this.level.phase ?? 1) === 2;
            hz.dead = true;
            audio.playSfx('bossSlam');
            this.triggerShake(0.14, 2.2);
            this.spawnMagicFx({
              kind: 'flame_ring',
              x: hz.x + hz.w / 2,
              y: floorY - 8,
              w: 42,
              h: 28,
              facing: 1,
              duration: 0.32,
              frameCount: 5,
            });
            this.spawnMagicFx({
              kind: isHell ? 'demon_shadow_eruption' : 'golden_starburst',
              x: hz.x + hz.w / 2,
              y: floorY - 12,
              w: 38,
              h: 38,
              facing: 1,
              duration: 0.28,
              frameCount: 4,
            });
            this.spawnBurst(hz.x + hz.w / 2, floorY, hz.tint, 14, 115, !isHell);
          }
        }
      } else if (hz.kind === 'celestial_nova') {
        if (hz.telegraph <= 0 && hz.timer > 0.35 && Math.random() < 0.35) {
          this.spawnMagicFx({
            kind: 'crystal_burst_explode',
            x: hz.x + hz.w / 2,
            y: hz.y + hz.h / 2,
            w: 66,
            h: 66,
            facing: 1,
            duration: 0.35,
            frameCount: 6,
          });
        }
      } else if (hz.kind === 'judgement_spear') {
        if (hz.telegraph <= 0) {
          const isHell = (this.level.phase ?? 1) === 2;
          hz.x += hz.vx * dt;
          hz.y += hz.vy * dt;
          if (Math.random() < 0.8) {
            this.spawnNiagaraEmitter({
              x: hz.x + hz.w / 2,
              y: hz.y + hz.h / 2,
              primaryColor: hz.tint || (isHell ? '#f97316' : '#fde047'),
              secondaryColor: isHell ? '#fb923c' : '#fef3c7',
              count: 1,
              speedMin: 4,
              speedMax: 14,
              upwardBias: 0,
              sizeMin: 1.9,
              sizeMax: 2.5,
              lifeMin: 0.18,
              lifeMax: 0.24,
              gravity: 0,
              drag: 2.4,
              shape: 'spark',
              velocityAlign: true,
              glow: !isHell,
            });
          }
          if (
            hz.y + hz.h >= floorY ||
            hz.x < (this.boss?.arenaMinX ?? 0) - 24 ||
            hz.x > (this.boss?.arenaMaxX ?? this.mapW * TILE) + 24
          ) {
            hz.dead = true;
            this.triggerShake(0.12, 2.2);
            this.spawnMagicFx({
              kind: isHell ? 'demon_shadow_eruption' : 'golden_starburst',
              x: hz.x + hz.w / 2,
              y: Math.min(floorY - 6, hz.y + hz.h / 2),
              w: 36,
              h: 36,
              facing: 1,
              duration: 0.26,
              frameCount: 4,
            });
            this.spawnBurst(hz.x + hz.w / 2, Math.min(floorY, hz.y + hz.h), hz.tint || (isHell ? '#f97316' : '#fde047'), 10, 110, !isHell);
          }
        }
      }

      if (hz.timer <= 0) {
        hz.dead = true;
        continue;
      }

      if (hz.kind === 'chain_platform' || hz.damage <= 0) continue;

      const isExplosionTrigger =
        (hz.kind === 'crystal_explosion' || hz.kind === 'celestial_nova') &&
        hz.telegraph <= 0 &&
        hz.timer > 0.08;
      const isActiveHazard =
        hz.kind === 'crystal_explosion' || hz.kind === 'celestial_nova'
          ? isExplosionTrigger
          : hz.telegraph <= 0;

      if (isActiveHazard && this.rectsOverlap(p.x + 1, p.y + 1, p.w - 2, p.h - 2, hz.x, hz.y, hz.w, hz.h)) {
        if (hz.kind === 'inferno_chain_snare') {
          p.leechTimer = Math.max(p.leechTimer, 1.35);
        }
        this.damagePlayer(hz.damage, hz.x + hz.w / 2);
      }
    }
    this.arenaHazards = this.arenaHazards.filter((h) => !h.dead);
  }

  private activateBossPhase2(b: Boss): void {
    b.phase = 2;
    b.phaseTriggered = true;
    b.hurtTimer = 0.35;
    if (this.level.id >= 5) {
      b.immuneTimer = b.kind === 'malakor' ? 0.65 : 0.85;
      b.comboChain = 0;
    }
    b.state = 'recover';
    b.stateTimer = 0.45;
    b.vx = 0;
    audio.playSfx('bossPhase2');
    audio.playMusic('boss_p2');
    this.triggerShake(0.45, 5);
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    this.spawnMagicFx({
      kind: 'flame_ring',
      x: cx,
      y: b.arenaFloorY - 12,
      w: 68,
      h: 46,
      facing: b.facing,
      duration: 0.48,
      frameCount: 5,
    });
    this.spawnMagicFx({
      kind: 'crimson_slash',
      x: cx + b.facing * 14,
      y: cy,
      w: 44,
      h: 38,
      facing: b.facing,
      duration: 0.28,
      frameCount: 4,
    });
    this.spawnMagicFx({
      kind: 'crystal_burst_explode',
      x: cx,
      y: cy,
      w: 58,
      h: 58,
      facing: b.facing,
      duration: 0.35,
      frameCount: 6,
    });
    const isHellWorldP2 = (this.level.phase ?? 1) === 2;
    this.spawnBurst(cx, cy, '#f43f5e', 24, 155, !isHellWorldP2);
    this.spawnBurst(cx, cy, isHellWorldP2 ? '#fb923c' : '#fde047', 20, 140, !isHellWorldP2);
    this.addFloatingText(b.x, b.y - 10, 'PHASE II!', '#fde047');
    this.showBanner(`${b.name} — Phase II Awakened!`, 2.8);

    if (b.kind === 'chain_warden') {
      const im = this.createEnemy('imp_archer', Math.min(b.arenaMaxX - 36, cx + 64), b.arenaFloorY - 20);
      im.patrolMinX = b.arenaMinX + 16;
      im.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(im);
    } else if (b.kind === 'ruins_sentinel') {
      const s1 = this.createEnemy('sun_pyromancer', b.arenaMinX + 48, b.arenaFloorY - 76);
      s1.patrolMinX = b.arenaMinX + 20;
      s1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(s1);
    } else if (b.kind === 'portal_keeper') {
      const f1 = this.createEnemy('portal_fragment', b.arenaMinX + 44, b.arenaFloorY - 82);
      const f2 = this.createEnemy('portal_fragment', b.arenaMaxX - 58, b.arenaFloorY - 82);
      f1.patrolMinX = b.arenaMinX + 20;
      f1.patrolMaxX = b.arenaMaxX - 24;
      f2.patrolMinX = b.arenaMinX + 20;
      f2.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(f1, f2);
    } else if (b.kind === 'vorthak_core') {
      const d1 = this.createEnemy('aether_drainer', Math.max(b.arenaMinX + 24, cx - 80), b.arenaFloorY - 20);
      const d2 = this.createEnemy('aether_drainer', Math.min(b.arenaMaxX - 36, cx + 80), b.arenaFloorY - 20);
      d1.patrolMinX = b.arenaMinX + 18;
      d1.patrolMaxX = b.arenaMaxX - 24;
      d2.patrolMinX = b.arenaMinX + 18;
      d2.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(d1, d2);
    } else if (b.kind === 'yggdrasil') {
      const w1 = this.createEnemy('canopy_bat', b.arenaMinX + 44, b.arenaFloorY - 78);
      w1.patrolMinX = b.arenaMinX + 20;
      w1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(w1);
    } else if (b.kind === 'chimera') {
      const s1 = this.createEnemy('spore_eye', b.arenaMinX + 48, b.arenaFloorY - 78);
      s1.patrolMinX = b.arenaMinX + 20;
      s1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(s1);
    } else if (b.kind === 'timekeeper') {
      const c1 = this.createEnemy('bell_cursed', b.arenaMinX + 48, b.arenaFloorY - 78);
      c1.patrolMinX = b.arenaMinX + 20;
      c1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(c1);
    } else if (b.kind === 'plague_leviathan') {
      const n1 = this.createEnemy('soul_leech', b.arenaMinX + 48, b.arenaFloorY - 78);
      n1.patrolMinX = b.arenaMinX + 20;
      n1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(n1);
    } else if (b.kind === 'dread_captain') {
      const h1 = this.createEnemy('sea_wraith', b.arenaMinX + 48, b.arenaFloorY - 78);
      h1.patrolMinX = b.arenaMinX + 20;
      h1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(h1);
    } else if (b.kind === 'sandstone_golem') {
      b.shieldHp = b.maxShieldHp;
      const g1 = this.createEnemy('scarab_swarm', b.arenaMinX + 48, b.arenaFloorY - 78);
      g1.patrolMinX = b.arenaMinX + 20;
      g1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(g1);
    } else if (b.kind === 'malakor') {
      b.shieldHp = b.maxShieldHp;
      const p1 = this.createEnemy('star_devourer', Math.min(b.arenaMaxX - 42, cx + 64), b.arenaFloorY - 80);
      p1.patrolMinX = b.arenaMinX + 18;
      p1.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(p1);
    } else if ((this.level.phase ?? 1) === 2) {
      b.shieldHp = b.maxShieldHp;
      const isSecretEmperor = b.kind === 'hell_emperor';
      const isMiniBoss = b.kind === 'abyssal_vanguard';
      const h1 = this.createEnemy(
        isSecretEmperor ? 'dread_horn_knight' : isMiniBoss ? 'shadow_blade_fiend' : 'crimson_wing_imp',
        Math.max(b.arenaMinX + 28, cx - 62),
        b.arenaFloorY - 22
      );
      const h2 = this.createEnemy(
        b.kind === 'hell_emperor' || b.kind === 'malgrath_abyssblade' || b.kind === 'drakthar_hydra' ? 'magma_flame_brute' : 'twin_flame_warlock',
        Math.min(b.arenaMaxX - 42, cx + 62),
        b.kind === 'hell_emperor' || b.kind === 'malgrath_abyssblade' || b.kind === 'drakthar_hydra' ? b.arenaFloorY - 22 : b.arenaFloorY - 80
      );
      h1.patrolMinX = b.arenaMinX + 18;
      h1.patrolMaxX = b.arenaMaxX - 24;
      h2.patrolMinX = b.arenaMinX + 18;
      h2.patrolMaxX = b.arenaMaxX - 24;
      this.enemies.push(h1, h2);
      if (isSecretEmperor) {
        const arenaMidX = (b.arenaMinX + b.arenaMaxX) / 2;
        const h3 = this.createEnemy('twin_flame_warlock', Math.min(b.arenaMaxX - 44, arenaMidX), b.arenaFloorY - 84);
        h3.patrolMinX = b.arenaMinX + 18;
        h3.patrolMaxX = b.arenaMaxX - 24;
        this.enemies.push(h3);
      }
    }
    this.emitHud();
  }

  private spawnBossGroundWaves(cx: number, groundY: number, dmg = 24): void {
    for (const dir of [-1, 1] as const) {
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: false,
        kind: 'boss_wave',
        x: cx - 4 + dir * 10,
        y: groundY,
        w: 8,
        h: 8,
        vx: dir * 195,
        vy: 0,
        damage: dmg,
        life: 1.65,
        pierce: 1,
        dead: false,
      });
    }
  }

  private fireBossVolley(b: Boss, count: number): void {
    const cx = b.x + b.w / 2;
    const cy = b.y + b.h / 2;
    const isSmartBoss = this.level.id >= 5;
    const leadT = isSmartBoss ? (b.kind === 'malakor' ? 0.34 : 0.28) : 0;
    const dx = this.player.x + this.player.w / 2 + this.player.vx * leadT - cx;
    const dy = this.player.y + this.player.h / 2 + this.player.vy * leadT * 0.65 - cy;
    const aimAngle = Math.atan2(dy, dx);
    const baseAngle = b.phase === 2 || isSmartBoss ? aimAngle : b.facing === 1 ? 0 : Math.PI;
    const spread = b.phase === 2 ? 0.2 : isSmartBoss ? 0.22 : 0.25;
    const isEarlyBoss = b.kind === 'chain_warden' || b.kind === 'ruins_sentinel';
    const spd = isEarlyBoss
      ? b.phase === 2
        ? 155
        : 132
      : isSmartBoss
      ? b.phase === 2
        ? 212
        : 182
      : b.phase === 2
      ? 195
      : 165;
    const dmg = isEarlyBoss ? (b.phase === 2 ? 20 : 14) : b.phase === 2 ? 34 : 24;

    for (let i = 0; i < count; i++) {
      const angleOffset = (i - (count - 1) / 2) * spread;
      const angle = baseAngle + angleOffset;
      this.projectiles.push({
        id: this.nextEntityId++,
        fromPlayer: false,
        kind: 'boss_wave',
        x: cx - 4,
        y: cy - 4,
        w: 8,
        h: 8,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd + (b.phase === 2 || isSmartBoss ? 0 : -15),
        damage: dmg,
        life: 2.5,
        pierce: 1,
        dead: false,
      });
    }
    this.spawnMagicFx({
      kind: 'crimson_slash',
      x: cx + b.facing * 16,
      y: cy,
      w: 44,
      h: 38,
      facing: b.facing,
      duration: 0.26,
      frameCount: 4,
    });
    this.spawnMagicFx({
      kind: 'void_impact',
      x: cx,
      y: cy,
      w: 38,
      h: 38,
      facing: b.facing,
      duration: 0.24,
      frameCount: 4,
    });
    this.spawnBurst(cx, cy, b.phase === 2 ? '#fbbf24' : '#c084fc', 14, 105, true);
    audio.playSfx('bossCast');
  }

  private damageBoss(amount: number, isChargedSpell = false): void {
    const b = this.boss;
    if (!b || b.defeated || b.dying) return;

    // Activate boss & reveal HP bar immediately if struck from range before stepping into arena
    if (!b.active) {
      b.active = true;
      audio.playSfx('bossStart');
      audio.playSfx('bossRoar');
      audio.playMusic('boss');
      this.showBanner(`${b.name} — ${b.title}!`, 2.6);
      this.emitHud();
    }

    // Sovereign Ward Adaptive Immunity for Worlds 6-11 & Secret Boss
    if ((b.immuneTimer ?? 0) > 0) {
      audio.playSfx('shieldPulse');
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#67e8f9', 8, 95, true);
      this.addFloatingText(b.x + b.w / 2 - 12, b.y - 12, 'IMMUNE!', '#67e8f9');
      return;
    }

    const sword = this.getEquippedSword();
    const boostedAmount = this.applySanctuaryOffense(amount);
    const raceProfile = this.getRaceProfile();
    const hasAbility = !!sword && sword.abilityKind !== 'none';
    const streakCritBonus = Math.min(0.18, Math.floor(this.combatStreak / 3) * 0.06);
    const sanctuaryCritBonus = Math.max(0, this.sanctuaryBonuses.bonusCritPct) / 100;
    const isCrit = Math.random() < ((sword?.critChance ?? 0.08) + streakCritBonus + sanctuaryCritBonus + raceProfile.critBonus);
    const critMult = isCrit ? (sword?.critMultiplier ?? 1.45) : 1;
    const isBossStaggered = (b.staggerTimer ?? 0) > 0;
    const staggerMult = isBossStaggered ? 1.3 : 1;
    const executeMult =
      sword && sword.abilityKind === 'royal_execute' && b.hp <= b.maxHp * 0.5
        ? 1.28
        : 1;
    const elemMult =
      sword && hasAbility && (sword.element === 'solar' || sword.element === 'inferno' || sword.element === 'celestial')
        ? 1.12
        : sword && hasAbility && (sword.element === 'void' || sword.element === 'poison')
        ? 1.07
        : 1;
    const raceDarkAuraMult = b.darkAuraExposed ? raceProfile.darkAuraDefShredMult : 1;
    const raceVoidMarkMult = (b.voidMarkedTimer ?? 0) > 0 ? 1.35 : 1;
    const raceOffenseTotalMult =
      raceProfile.baseOffenseMult * raceProfile.bossShieldOffenseMult * raceDarkAuraMult * raceVoidMarkMult;

    // Phase 2 Hell Bosses: 2x immune (0.5x dmg) to ALL swords up through Mythic; Divine/Demon bypass & deal heavy strikes
    const isPhase2World = (this.level.phase ?? 1) === 2;
    const isSecretEmperor = b.kind === 'hell_emperor';
    const isMiniBoss = b.kind === 'abyssal_vanguard';
    const isHighBoss = this.level.id >= 5 || isPhase2World;
    let tierArmorMult = 1;
    let resistTag = '';
    if (isPhase2World) {
      if (
        !sword ||
        sword.rarity === 'common' ||
        sword.rarity === 'uncommon' ||
        sword.rarity === 'rare' ||
        sword.rarity === 'epic' ||
        sword.rarity === 'legendary' ||
        sword.rarity === 'mythic'
      ) {
        tierArmorMult = isSecretEmperor ? 0.36 : isMiniBoss ? 0.42 : 0.5;
        resistTag = isSecretEmperor ? ' (SECRET WARD)' : isMiniBoss ? ' (DREAD WARD)' : ' (2x IMMUNE)';
      } else if (sword.rarity === 'immortal') {
        tierArmorMult = isSecretEmperor ? 0.56 : isMiniBoss ? 0.64 : 0.72;
        resistTag = ' (HELL WARD)';
      } else {
        // Divine & Demon ranks slice through Hell Boss defenses (Azrathor still carries supreme armor)
        tierArmorMult = isSecretEmperor
          ? sword.rarity === 'demon'
            ? 0.92
            : 0.82
          : isMiniBoss
          ? sword.rarity === 'demon'
            ? 1.0
            : 0.9
          : sword.rarity === 'demon'
          ? 1.0
          : 0.92;
      }
      if (b.phase === 2) {
        tierArmorMult *= isSecretEmperor ? 0.82 : isMiniBoss ? 0.86 : 0.9;
      }
    } else if (isHighBoss) {
      if (!sword || sword.rarity === 'common' || sword.rarity === 'uncommon' || sword.rarity === 'rare') {
        tierArmorMult = b.kind === 'malakor' ? 0.48 : 0.34;
        resistTag = ' (ARMORED)';
      } else if (sword.rarity === 'epic' || sword.rarity === 'legendary') {
        tierArmorMult = b.kind === 'malakor' ? 0.65 : 0.48;
        resistTag = ' (WARD)';
      } else if (sword.rarity === 'mythic') {
        tierArmorMult = b.kind === 'malakor' ? 0.74 : 0.6;
        resistTag = ' (WARD)';
      } else {
        // Immortal / Divine / Demon swords deal heavy damage to Secret Boss
        tierArmorMult = b.kind === 'malakor' ? 0.88 : 0.78;
      }
      if (b.phase === 2) {
        tierArmorMult *= b.kind === 'malakor' ? 0.92 : 0.88;
      }
    }

    const bossSlayerMult = 1 + Math.max(0, this.sanctuaryBonuses.bossDamagePct ?? 0) / 100;
    const baseDmg = Math.max(
      1,
      Math.round(boostedAmount * raceOffenseTotalMult * critMult * elemMult * executeMult * staggerMult * bossSlayerMult)
    );
    const maxSingleHitCap = isPhase2World
      ? Math.max(90, Math.round(b.maxHp * (isSecretEmperor ? 0.042 : 0.085)))
      : isHighBoss
      ? Math.max(45, Math.round(b.maxHp * (b.kind === 'malakor' ? 0.055 : 0.042)))
      : Infinity;
    const finalDmg = Math.min(maxSingleHitCap, Math.max(1, Math.round(baseDmg * tierArmorMult)));

    if (isHighBoss && !isBossStaggered) {
      b.comboChain = (b.comboChain ?? 0) + 1;
      const adaptiveThreshold = b.kind === 'malakor' ? 7 : isSecretEmperor ? 4 : 5;
      if (b.comboChain >= adaptiveThreshold) {
        b.comboChain = 0;
        b.immuneTimer = b.kind === 'malakor' ? 0.42 : isSecretEmperor ? 0.6 : 0.52;
        this.spawnCombatBeam({
          kind: 'nova_ring',
          x1: b.x + b.w / 2,
          y1: b.y + b.h / 2,
          x2: b.x + b.w / 2,
          y2: b.y + b.h / 2,
          color: isPhase2World ? '#f43f5e' : '#67e8f9',
          accent: '#fde047',
          coreColor: isPhase2World || sword?.rarity === 'demon' ? '#fb923c' : undefined,
          width: 44,
          life: 0.32,
        });
        this.addFloatingText(b.x + b.w / 2 - 18, b.y - 22, 'ADAPTIVE IMMUNITY!', isPhase2World ? '#fb923c' : '#67e8f9');
      }
    }

    if (b.maxShieldHp > 0 && b.shieldHp > 0) {
      const voidMult = !hasAbility
        ? 1
        : sword.abilityKind === 'omnipotent_beam' || sword.abilityKind === 'absolution_judgement'
        ? 2.1
        : sword.abilityKind === 'rift_shatter' || sword.abilityKind === 'gravity_slam' || sword.element === 'void' || sword.element === 'celestial'
        ? 1.75
        : 1.2;
      const shieldDmg = Math.max(1, Math.round((isChargedSpell ? finalDmg * 1.55 : finalDmg * 1.0) * voidMult));
      b.shieldHp = Math.max(0, b.shieldHp - shieldDmg);
      b.hurtTimer = 0.1;
      const shieldCol =
        b.kind === 'malakor'
          ? '#fde047'
          : b.kind === 'sandstone_golem'
          ? '#fbbf24'
          : b.kind === 'chimera'
          ? '#e879f9'
          : b.kind === 'plague_leviathan'
          ? '#a3e635'
          : b.kind === 'dread_captain'
          ? '#fb923c'
          : isPhase2World
          ? '#f43f5e'
          : '#38bdf8';
      this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, sword?.glowColor ?? shieldCol, 12, 110, !isPhase2World && sword?.rarity !== 'demon');
      this.addFloatingText(
        b.x + b.w / 2 - 4,
        b.y - 12,
        `-${shieldDmg}${isCrit ? '!' : ''}${resistTag}`,
        tierArmorMult < 0.5 ? '#94a3b8' : shieldCol,
        'damage'
      );
      if (b.shieldHp <= 0) {
        b.staggerTimer = 0.78;
        b.state = 'recover';
        b.stateTimer = Math.max(b.stateTimer, 0.7);
        b.vx = 0;
        this.hitstopTimer = Math.max(this.hitstopTimer, 0.048);
        b.shieldRegenTimer =
          b.kind === 'malakor'
            ? b.phase === 2
              ? 5.5
              : 7.0
            : isSecretEmperor
            ? b.phase === 2
              ? 2.6
              : 3.8
            : b.phase === 2
            ? 3.8
            : 5.5;
        b.shieldRegenMax = b.shieldRegenTimer;
        this.triggerShake(0.24, 3.5);
        this.spawnMagicFx({
          kind: b.kind === 'malakor' || b.kind === 'sandstone_golem' ? 'golden_starburst' : isPhase2World ? 'demon_shadow_eruption' : 'cyan_rune_burst',
          x: b.x + b.w / 2,
          y: b.y + b.h / 2,
          w: 54,
          h: 54,
          facing: 1,
          duration: 0.34,
          frameCount: b.kind === 'malakor' || b.kind === 'sandstone_golem' ? 4 : 5,
        });
        this.spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#fde047', 24, 150, !isPhase2World);
        this.addFloatingText(b.x, b.y - 20, b.kind === 'malakor' ? 'ASTRAL AEGIS BROKEN!' : 'SHIELD SHATTERED!', '#fde047');
        audio.playSfx('stagger');
      } else {
        audio.playSfx('shieldPulse');
      }
      this.emitHud();
      return;
    }

    b.hp -= finalDmg;
    b.hurtTimer = 0.14;
    if (isCrit || isBossStaggered) {
      const noWhiteImpact = isPhase2World || sword?.rarity === 'demon';
      if (isCrit) audio.playSfx('crit');
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.025);
      const bossKickSign = b.x + b.w / 2 >= this.player.x + this.player.w / 2 ? 1 : -1;
      this.triggerCamKick(bossKickSign * 2.1, -1.0);
      this.triggerShake(0.11, 1.8);
      this.spawnCombatBeam({
        kind: 'echo_slash',
        x1: b.x + b.w / 2,
        y1: b.y + b.h / 2,
        x2: b.x + b.w / 2,
        y2: b.y + b.h / 2,
        color: isBossStaggered ? '#fde047' : sword?.glowColor ?? '#fb923c',
        accent: noWhiteImpact ? '#fb923c' : '#ffffff',
        coreColor: noWhiteImpact ? '#fde047' : undefined,
        width: 18,
        life: 0.2,
      });
    }
    this.addFloatingText(
      b.x + b.w / 2 - 4 + (Math.random() - 0.5) * 10,
      b.y - 10,
      `-${finalDmg}${isCrit ? '!' : ''}${isBossStaggered ? ' STAGGER' : ''}${resistTag}`,
      tierArmorMult < 0.5 ? '#cbd5e1' : isCrit || isBossStaggered ? '#fde047' : sword?.primaryColor === '#ffffff' && isPhase2World ? '#fb923c' : sword?.primaryColor ?? (isPhase2World ? '#fb923c' : '#ffffff'),
      'damage'
    );
    if (raceProfile.lifeStealRatio > 0 && this.player.hp < this.player.maxHp) {
      const lifeStealHeal = Math.max(1, Math.round(finalDmg * raceProfile.lifeStealRatio));
      const beforeHp = this.player.hp;
      this.player.hp = Math.min(this.player.maxHp, this.player.hp + lifeStealHeal);
      const gained = Math.round(this.player.hp - beforeHp);
      if (gained >= 1) {
        this.addFloatingText(
          this.player.x + this.player.w / 2 - 4,
          this.player.y - 16,
          `+${gained} HP`,
          '#f43f5e',
          'heal'
        );
      }
    }
    if (sword && hasAbility) {
      if (sword.healOnHit > 0 && this.player.hp < this.player.maxHp) {
        this.player.hp = Math.min(this.player.maxHp, this.player.hp + sword.healOnHit);
        this.addFloatingText(
          this.player.x + this.player.w / 2 - 4,
          this.player.y - 12,
          `+${sword.healOnHit} HP`,
          '#4ade80',
          'heal'
        );
      }
      if (sword.mpOnHit > 0) {
        this.player.mp = Math.min(this.player.maxMp, this.player.mp + sword.mpOnHit);
      }
      this.applySwordHitAbilityFx(b.x + b.w / 2, b.y + b.h / 2, finalDmg, sword, -1);
    }

    const isDemonSword = sword?.rarity === 'demon';
    const isHellPhase = (this.level.phase ?? 1) === 2;
    this.spawnBurst(
      b.x + b.w / 2,
      b.y + b.h / 2,
      isDemonSword ? '#9f1239' : sword?.glowColor ?? (isHellPhase ? '#fb923c' : '#fde047'),
      10,
      105,
      !isDemonSword && !isHellPhase
    );
    this.spawnMagicFx({
      kind: isDemonSword
        ? 'demon_shadow_eruption'
        : sword?.element === 'solar' || sword?.element === 'celestial'
        ? 'golden_starburst'
        : 'void_impact',
      x: b.x + b.w / 2,
      y: b.y + b.h / 2,
      w: 28,
      h: 28,
      facing: b.facing,
      duration: 0.22,
      frameCount: 4,
    });

    if (b.hp > 0 && b.hp <= b.maxHp * 0.5 && !b.phaseTriggered) {
      this.activateBossPhase2(b);
      return;
    }

    if (b.hp <= 0) {
      b.hp = 0;
      b.dying = true;
      const isSecretBoss = b.kind === 'malakor' || b.kind === 'hell_emperor';
      b.deathMaxTimer = isSecretBoss ? 3.8 : 2.4;
      b.deathTimer = b.deathMaxTimer;
      b.pullTimer = 0;
      b.suctionTimer = 0;
      b.vx = 0;
      b.vy = 0;
      this.arenaHazards = [];
      this.projectiles = this.projectiles.filter((pr) => pr.fromPlayer);
      if (isSecretBoss) {
        const bcx = b.x + b.w / 2;
        const bcy = b.y + b.h / 2;
        if (b.kind === 'hell_emperor') {
          this.spawnMagicFx({
            kind: 'demon_abyss_slash',
            x: bcx,
            y: bcy,
            w: 96,
            h: 84,
            facing: 1,
            duration: 0.45,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'demon_shadow_eruption',
            x: bcx,
            y: b.arenaFloorY - 4,
            w: 78,
            h: 72,
            facing: 1,
            duration: 0.48,
            frameCount: 5,
          });
          this.spawnBurst(bcx, bcy, '#e11d48', 28, 210, false);
          this.spawnBurst(bcx, bcy, '#f97316', 24, 185, false);
          audio.playSfx('bossHellCrumble');
          this.triggerShake(0.7, 7.2);
          this.showBanner(`${b.name} — THRONE SHATTERING!`, 3.4);
        } else {
          this.spawnMagicFx({
            kind: 'cataclysm_core',
            x: bcx,
            y: bcy,
            w: 84,
            h: 84,
            facing: 1,
            duration: 0.55,
            frameCount: 6,
          });
          this.spawnBurst(bcx, bcy, '#fde047', 28, 210, true);
          this.spawnBurst(bcx, bcy, '#38bdf8', 24, 185, true);
          audio.playSfx('aetherBurst');
          this.triggerShake(0.65, 6.8);
          this.showBanner(`${b.name} — ASTRAL SEAL FRACTURING!`, 3.4);
        }
      } else {
        audio.playSfx(isHellPhase ? 'bossHellCrumble' : 'bossCrumble');
        this.triggerShake(0.45, 5.5);
        this.showBanner(`${b.name} is crumbling...`, 2.2);
      }
      this.emitHud();
    } else {
      audio.playSfx('bossHurt');
    }
  }

  private damageNearbyEnemies(
    tx: number,
    ty: number,
    radius: number,
    dmg: number,
    ignoreEnemyId: number,
    color: string,
    opts?: { slow?: number; burn?: number; burnDps?: number; pull?: number; push?: number }
  ): void {
    for (const other of this.enemies) {
      if (other.dead || (other.deathTimer ?? 0) > 0 || other.id === ignoreEnemyId) continue;
      const ox = other.x + other.w / 2;
      const oy = other.y + other.h / 2;
      if (Math.hypot(ox - tx, oy - ty) <= radius) {
        if (dmg > 0) {
          other.hp -= dmg;
          other.hurtTimer = 0.18;
          this.addFloatingText(ox - 4, other.y - 9, `-${dmg}`, color, 'damage');
        }
        if (opts?.slow) other.slowTimer = Math.max(other.slowTimer ?? 0, opts.slow);
        if (opts?.burn) {
          other.burnTimer = Math.max(other.burnTimer ?? 0, opts.burn);
          other.burnDps = Math.max(other.burnDps ?? 0, opts.burnDps ?? 10);
        }
        if (opts?.pull) other.x += (tx - ox) * opts.pull;
        if (opts?.push) other.x += (ox >= tx ? 1 : -1) * opts.push;
        if (other.hp <= 0) {
          other.hp = 0;
          other.deathTimer = 0.34;
          other.animTime = 0;
          other.animState = 'death';
          this.onEnemySlainCallback?.(other.kind);
        }
      }
    }
    if (this.arenaMode && dmg > 0) {
      this.tryHitArenaRivalCircle(tx, ty, radius, dmg, false, {
        burn: Boolean(opts?.burn),
        burnDps: opts?.burnDps ?? 10,
        slow: Boolean(opts?.slow),
        fxKind: 'ability_aoe',
      });
    }
  }

  private chainArcHit(
    startX: number,
    startY: number,
    baseDmg: number,
    ignoreEnemyId: number,
    maxHops: number,
    range: number,
    color: string,
    width: number,
    ratio: number,
    accentColor = '#ffffff'
  ): void {
    const hitIds = new Set<number>([ignoreEnemyId]);
    let ox = startX;
    let oy = startY;
    for (let h = 0; h < maxHops; h++) {
      let best: Enemy | null = null;
      let bestDist = range;
      for (const other of this.enemies) {
        if (other.dead || (other.deathTimer ?? 0) > 0 || hitIds.has(other.id)) continue;
        const dist = Math.hypot(other.x + other.w / 2 - ox, other.y + other.h / 2 - oy);
        if (dist < bestDist) {
          bestDist = dist;
          best = other;
        }
      }
      if (!best) break;
      hitIds.add(best.id);
      const arcDmg = Math.max(4, Math.round(baseDmg * ratio));
      best.hp -= arcDmg;
      best.hurtTimer = 0.2;
      best.slowTimer = 1.8;
      const bx = best.x + best.w / 2;
      const by = best.y + best.h / 2;
      this.spawnCombatBeam({
        kind: 'lightning',
        x1: ox,
        y1: oy,
        x2: bx,
        y2: by,
        color,
        accent: accentColor,
        coreColor: accentColor === '#ffffff' ? undefined : '#09020e',
        width,
        life: 0.22,
      });
      this.addFloatingText(bx - 4, best.y - 9, `-${arcDmg}`, color, 'damage');
      if (best.hp <= 0) {
        best.hp = 0;
        best.deathTimer = 0.34;
        best.animTime = 0;
        best.animState = 'death';
        this.onEnemySlainCallback?.(best.kind);
      }
      ox = bx;
      oy = by;
    }
  }

  private applySwordHitAbilityFx(
    tx: number,
    ty: number,
    baseDmg: number,
    sword: SwordDef,
    ignoreEnemyId: number
  ): void {
    const kind = sword.abilityKind;
    if (kind === 'none') return;

    const p = this.player;
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;
    const color = sword.glowColor;
    const accent = sword.accentColor;
    const core = sword.primaryColor;

    switch (kind) {
      // --- RARE ---
      case 'frost_nova':
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#ffffff', width: 28, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 56, Math.round(baseDmg * 0.28), ignoreEnemyId, color, { slow: 3.2 });
        break;
      case 'glacier_pierce':
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 14, life: 0.22 });
        this.damageNearbyEnemies(tx, ty, 42, Math.round(baseDmg * 0.22), ignoreEnemyId, color, { slow: 2.6 });
        break;
      case 'chain_lightning':
        this.chainArcHit(tx, ty, baseDmg, ignoreEnemyId, 2, 130, color, 2.3, 0.45);
        break;
      case 'ice_ward':
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color, accent, width: 2.0, life: 0.24 });
        if (Math.random() < 0.35 && p.shieldCharges < 1) {
          p.shieldCharges = 1;
          p.shieldTimer = 2.0;
          this.addFloatingText(px - 10, py - 14, 'MUZ QALQON', color);
        }
        break;
      case 'storm_surge':
        this.spawnCombatBeam({ kind: 'lightning', x1: tx + (Math.random() - 0.5) * 14, y1: ty - 70, x2: tx, y2: ty, color, accent: '#ffffff', width: 2.8, life: 0.24 });
        this.damageNearbyEnemies(tx, ty, 52, Math.round(baseDmg * 0.3), ignoreEnemyId, color, { slow: 1.6 });
        break;
      case 'tidal_vortex':
        this.spawnCombatBeam({ kind: 'vortex_pull', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 28, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 62, 0, ignoreEnemyId, color, { slow: 2.4, pull: 0.3 });
        p.mp = Math.min(p.maxMp, p.mp + 2);
        break;
      case 'blizzard_shatter':
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#ffffff', width: 32, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 60, Math.round(baseDmg * 0.32), ignoreEnemyId, color, { slow: 3.6 });
        break;
      case 'volt_spear':
        this.chainArcHit(tx, ty, baseDmg, ignoreEnemyId, 2, 145, color, 2.8, 0.48);
        this.spawnCombatBeam({ kind: 'lightning', x1: px, y1: py, x2: tx + (tx >= px ? 26 : -26), y2: ty, color, accent: '#ffffff', width: 2.6, life: 0.2 });
        break;
      case 'aurora_prism':
        this.spawnCombatBeam({ kind: 'lightning', x1: px, y1: py, x2: tx, y2: ty, color, accent, width: 2.5, life: 0.22 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: accent, accent: color, width: 24, life: 0.24 });
        p.mp = Math.min(p.maxMp, p.mp + 3);
        break;
      case 'maelstrom_pull':
        this.spawnCombatBeam({ kind: 'vortex_pull', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 34, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 70, Math.round(baseDmg * 0.24), ignoreEnemyId, color, { slow: 2.8, pull: 0.34 });
        break;

      // --- EPIC ---
      case 'rift_shatter':
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 15, life: 0.24 });
        this.damageNearbyEnemies(tx, ty, 50, Math.round(baseDmg * 0.32), ignoreEnemyId, color);
        break;
      case 'soul_harvest':
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color, accent, width: 2.4, life: 0.26 });
        if (p.hp < p.maxHp && Math.random() < 0.4) p.hp = Math.min(p.maxHp, p.hp + 2);
        break;
      case 'eclipse_crit':
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#ffffff', width: 13, life: 0.22 });
        this.damageNearbyEnemies(tx, ty, 44, Math.round(baseDmg * 0.34), ignoreEnemyId, color);
        break;
      case 'mana_overflow':
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 0.55);
        p.mp = Math.min(p.maxMp, p.mp + 4);
        this.spawnCombatBeam({ kind: 'nova_ring', x1: px, y1: py, x2: px, y2: py, color, accent: '#ffffff', width: 20, life: 0.22 });
        break;
      case 'phantom_strike':
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 14, life: 0.26 });
        this.damageNearbyEnemies(tx, ty, 48, Math.round(baseDmg * 0.35), ignoreEnemyId, color);
        break;
      case 'abyss_nova':
        this.spawnMagicFx({ kind: 'void_impact', x: tx, y: ty, w: 40, h: 40, facing: 1, duration: 0.26, frameCount: 4 });
        this.damageNearbyEnemies(tx, ty, 58, Math.round(baseDmg * 0.34), ignoreEnemyId, color);
        break;
      case 'nether_burn':
        this.spawnMagicFx({ kind: 'flame_ring', x: tx, y: ty, w: 38, h: 38, facing: 1, duration: 0.26, frameCount: 4 });
        this.damageNearbyEnemies(tx, ty, 54, Math.round(baseDmg * 0.28), ignoreEnemyId, color, { burn: 4.5, burnDps: Math.max(8, Math.round(sword.damageBonus * 0.38)) });
        break;
      case 'time_dilation':
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 0.55);
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#ffffff', width: 32, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 66, 0, ignoreEnemyId, color, { slow: 4.2 });
        break;
      case 'gravity_slam':
        this.triggerShake(0.11, 2.2);
        this.spawnCombatBeam({ kind: 'vortex_pull', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 32, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 64, Math.round(baseDmg * 0.35), ignoreEnemyId, color, { pull: 0.28 });
        break;
      case 'spectral_barrage':
        for (let s = 0; s < 3; s++) {
          const sx = tx + (s - 1) * 14;
          this.spawnCombatBeam({ kind: 'meteor', x1: sx - 28, y1: ty - 65, x2: sx, y2: ty + 4, color, accent, width: 2.5, life: 0.24 });
        }
        this.damageNearbyEnemies(tx, ty, 56, Math.round(baseDmg * 0.32), ignoreEnemyId, color);
        break;

      // --- LEGENDARY ---
      case 'solar_flare':
        this.spawnMagicFx({ kind: 'flame_ring', x: tx, y: ty, w: 44, h: 44, facing: 1, duration: 0.28, frameCount: 4 });
        this.damageNearbyEnemies(tx, ty, 60, Math.round(baseDmg * 0.36), ignoreEnemyId, color, { burn: 3.6, burnDps: Math.max(10, Math.round(sword.damageBonus * 0.35)) });
        break;
      case 'aureole_burst':
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#ffffff', width: 32, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 62, Math.round(baseDmg * 0.38), ignoreEnemyId, color);
        break;
      case 'royal_execute':
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 105, x2: tx, y2: ty + 8, color, accent, width: 8.5, life: 0.26 });
        break;
      case 'valkyrie_blitz':
        this.chainArcHit(tx, ty, baseDmg, ignoreEnemyId, 1, 130, color, 2.8, 0.52);
        this.spawnCombatBeam({ kind: 'lightning', x1: tx, y1: ty - 65, x2: tx, y2: ty, color, accent: '#ffffff', width: 2.8, life: 0.22 });
        break;
      case 'seraph_sanctuary':
        if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 3);
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color, accent, width: 2.4, life: 0.26 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: px, y1: py, x2: px, y2: py, color: '#fde047', accent: '#ffffff', width: 24, life: 0.26 });
        break;
      case 'phoenix_rebirth':
        if (p.hp < p.maxHp && Math.random() < 0.45) p.hp = Math.min(p.maxHp, p.hp + 3);
        this.spawnMagicFx({ kind: 'flame_ring', x: tx, y: ty, w: 44, h: 44, facing: 1, duration: 0.28, frameCount: 4 });
        this.damageNearbyEnemies(tx, ty, 58, Math.round(baseDmg * 0.35), ignoreEnemyId, color, { burn: 4.0, burnDps: 14 });
        break;
      case 'solaris_pillar':
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 115, x2: tx, y2: ty + 10, color, accent, width: 10, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 58, Math.round(baseDmg * 0.36), ignoreEnemyId, color, { burn: 3.4, burnDps: 14 });
        break;
      case 'helios_disc':
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 30, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 58, Math.round(baseDmg * 0.36), ignoreEnemyId, color);
        break;
      case 'feather_volley':
        for (let s = 0; s < 4; s++) {
          const sx = tx + (s - 1.5) * 14;
          this.spawnCombatBeam({ kind: 'meteor', x1: sx - 30, y1: ty - 70, x2: sx, y2: ty + 4, color, accent, width: 2.4, life: 0.24 });
        }
        this.damageNearbyEnemies(tx, ty, 60, Math.round(baseDmg * 0.34), ignoreEnemyId, color);
        break;
      case 'crown_detonation':
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 110, x2: tx, y2: ty + 10, color, accent: '#ffffff', width: 11.5, life: 0.3 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 32, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 66, Math.round(baseDmg * 0.4), ignoreEnemyId, color);
        break;

      // --- MYTHIC ---
      case 'hellfire_detonate':
        this.spawnMagicFx({ kind: 'flame_ring', x: tx, y: ty, w: 48, h: 48, facing: 1, duration: 0.3, frameCount: 4 });
        this.triggerShake(0.1, 2.2);
        this.damageNearbyEnemies(tx, ty, 68, Math.round(baseDmg * 0.42), ignoreEnemyId, color, { burn: 4.5, burnDps: 20 });
        break;
      case 'bloodmoon_feast':
        if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 3);
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color: '#f43f5e', accent: '#fde047', width: 3.0, life: 0.28 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: '#f43f5e', accent, width: 30, life: 0.26 });
        this.damageNearbyEnemies(tx, ty, 58, Math.round(baseDmg * 0.32), ignoreEnemyId, '#f43f5e');
        break;
      case 'dragon_wave':
        this.spawnMagicFx({ kind: 'crimson_slash', x: tx, y: ty, w: 46, h: 36, facing: p.facing, duration: 0.24, frameCount: 4 });
        this.damageNearbyEnemies(tx, ty, 64, Math.round(baseDmg * 0.4), ignoreEnemyId, color, { push: 8, burn: 4.0, burnDps: 18 });
        break;
      case 'emperor_ignition':
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 120, x2: tx, y2: ty + 10, color, accent: '#fde047', width: 10.5, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 64, Math.round(baseDmg * 0.42), ignoreEnemyId, color, { burn: 5.0, burnDps: 24 });
        break;
      case 'crimson_cataclysm':
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color: '#f43f5e', accent: '#fde047', width: 20, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 68, Math.round(baseDmg * 0.42), ignoreEnemyId, '#f43f5e');
        break;
      case 'ashen_quake':
        this.triggerShake(0.16, 3.0);
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: '#fef08a', width: 36, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 72, Math.round(baseDmg * 0.4), ignoreEnemyId, color, { push: 12, slow: 2.0 });
        break;
      case 'void_maelstrom':
        this.triggerShake(0.14, 2.5);
        this.spawnCombatBeam({ kind: 'vortex_pull', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 38, life: 0.32 });
        this.damageNearbyEnemies(tx, ty, 78, Math.round(baseDmg * 0.42), ignoreEnemyId, color, { pull: 0.34, slow: 3.0 });
        break;

      // --- IMMORTAL (EACH SWORD HAS ITS OWN LUMINOUS WHITE & GOLD-HARMONIZED SIGNATURE) ---
      case 'celestial_judgment':
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 145, x2: tx, y2: ty + 10, color: core, accent, width: 12, life: 0.34 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 34, life: 0.32 });
        this.damageNearbyEnemies(tx, ty, 68, Math.round(baseDmg * 0.44), ignoreEnemyId, color);
        break;
      case 'starlight_rain':
        for (let s = 0; s < 5; s++) {
          const sx = tx + (s - 2) * 14;
          this.spawnCombatBeam({ kind: 'meteor', x1: sx - 38, y1: ty - 85, x2: sx, y2: ty + 4, color: s % 2 === 0 ? color : core, accent, width: 3.0, life: 0.28 });
        }
        this.damageNearbyEnemies(tx, ty, 72, Math.round(baseDmg * 0.42), ignoreEnemyId, color);
        break;
      case 'omnipotent_beam':
        this.spawnCombatBeam({ kind: 'lightning', x1: px, y1: py, x2: tx + (tx >= px ? 56 : -56), y2: ty, color, accent: core, width: 4.0, life: 0.26 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: accent, accent: core, width: 30, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 66, Math.round(baseDmg * 0.42), ignoreEnemyId, color);
        break;
      case 'archon_halo':
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 0.65);
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 135, x2: tx, y2: ty + 10, color, accent, width: 12, life: 0.34 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: px, y1: py, x2: px, y2: py, color: accent, accent: color, width: 28, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 68, Math.round(baseDmg * 0.44), ignoreEnemyId, color);
        break;
      case 'genesis_supernova':
        this.triggerShake(0.16, 3.2);
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 160, x2: tx, y2: ty + 10, color: core, accent: color, width: 17, life: 0.38 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent, width: 46, life: 0.36 });
        this.damageNearbyEnemies(tx, ty, 82, Math.round(baseDmg * 0.5), ignoreEnemyId, color, { pull: 0.26, slow: 2.4 });
        break;
      case 'seraph_choir':
        for (const ox of [-24, 0, 24]) {
          this.spawnCombatBeam({ kind: 'sky_beam', x1: tx + ox, y1: ty - 125, x2: tx + ox, y2: ty + 8, color: ox === 0 ? core : color, accent, width: ox === 0 ? 10 : 6, life: 0.3 });
        }
        this.damageNearbyEnemies(tx, ty, 74, Math.round(baseDmg * 0.46), ignoreEnemyId, color);
        break;
      case 'absolution_judgement':
        this.triggerShake(0.18, 3.6);
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 0.8);
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 170, x2: tx, y2: ty + 10, color: core, accent, width: 18, life: 0.38 });
        for (const ox of [-26, 26]) {
          this.spawnCombatBeam({ kind: 'sky_beam', x1: tx + ox, y1: ty - 125, x2: tx + ox, y2: ty + 8, color, accent, width: 7, life: 0.3 });
        }
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color, accent: core, width: 48, life: 0.38 });
        this.damageNearbyEnemies(tx, ty, 84, Math.round(baseDmg * 0.54), ignoreEnemyId, color, { pull: 0.25 });
        break;

      // --- DIVINE (7 ULTRA-DISTINCT RADIANT CELESTIAL ARCHETYPES) ---
      case 'divine_sunburst':
        this.triggerShake(0.18, 3.6);
        this.spawnMagicFx({ kind: 'divine_sun_nova', x: tx, y: ty, w: 76, h: 76, facing: p.facing, duration: 0.36, frameCount: 5 });
        for (const ox of [-16, 16]) {
          this.spawnCombatBeam({ kind: 'sky_beam', x1: tx + ox, y1: ty - 175, x2: tx + ox, y2: ty + 10, color: ox < 0 ? '#fef08a' : '#f59e0b', accent: '#fde047', width: ox < 0 ? 18 : 11, life: 0.38 });
        }
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: '#fde047', accent: '#ffffff', width: 46, life: 0.32 });
        this.damageNearbyEnemies(tx, ty, 92, Math.round(baseDmg * 0.6), ignoreEnemyId, '#fde047', { burn: 5.2, burnDps: 38 });
        break;
      case 'divine_ivory_sanctum':
        if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 9);
        this.spawnMagicFx({ kind: 'divine_feather_halo', x: px, y: py, w: 72, h: 72, facing: p.facing, duration: 0.38, frameCount: 5 });
        this.spawnMagicFx({ kind: 'divine_feather_halo', x: tx, y: ty, w: 62, h: 62, facing: p.facing, duration: 0.34, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color: '#f8fafc', accent: '#fde047', width: 4.2, life: 0.3 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: px, y1: py, x2: px, y2: py, color: '#e0f2fe', accent: '#fde047', width: 34, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 88, Math.round(baseDmg * 0.56), ignoreEnemyId, '#f8fafc');
        break;
      case 'divine_azure_spear':
        this.chainArcHit(tx, ty, baseDmg, ignoreEnemyId, 5, 220, '#38bdf8', 4.2, 0.68);
        this.spawnCombatBeam({ kind: 'lightning', x1: px, y1: py, x2: tx + (tx >= px ? 92 : -92), y2: ty - 11, color: '#38bdf8', accent: '#bae6fd', width: 4.8, life: 0.3 });
        this.spawnCombatBeam({ kind: 'lightning', x1: px, y1: py, x2: tx + (tx >= px ? 92 : -92), y2: ty + 11, color: '#0ea5e9', accent: '#7dd3fc', width: 3.6, life: 0.28 });
        this.spawnCombatBeam({ kind: 'lightning', x1: tx, y1: ty - 95, x2: tx, y2: ty + 6, color: '#7dd3fc', accent: '#ffffff', width: 3.8, life: 0.28 });
        this.damageNearbyEnemies(tx, ty, 80, Math.round(baseDmg * 0.5), ignoreEnemyId, '#38bdf8');
        break;
      case 'divine_seraph_tempest':
        this.spawnMagicFx({ kind: 'divine_feather_halo', x: tx, y: ty, w: 76, h: 76, facing: p.facing, duration: 0.36, frameCount: 5 });
        for (let s = 0; s < 6; s++) {
          const sx = tx + (s - 2.5) * 14;
          this.spawnCombatBeam({ kind: 'meteor', x1: sx - 38, y1: ty - 102, x2: sx, y2: ty + 4, color: s % 2 === 0 ? '#fde047' : '#f8fafc', accent: '#38bdf8', width: 3.8, life: 0.32 });
        }
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: '#fbbf24', accent: '#38bdf8', width: 40, life: 0.3 });
        this.damageNearbyEnemies(tx, ty, 94, Math.round(baseDmg * 0.58), ignoreEnemyId, '#fef08a');
        break;
      case 'divine_astral_bastion':
        if (p.shieldCharges < 1 && Math.random() < 0.65) {
          p.shieldCharges = 1;
          p.shieldTimer = 3.0;
          this.addFloatingText(px - 10, py - 14, 'DIVINE AEGIS', '#7dd3fc');
        }
        this.spawnMagicFx({ kind: 'divine_prism_dome', x: tx, y: ty, w: 76, h: 76, facing: 1, duration: 0.4, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: '#67e8f9', accent: '#fde047', width: 42, life: 0.32 });
        this.damageNearbyEnemies(tx, ty, 90, Math.round(baseDmg * 0.56), ignoreEnemyId, '#67e8f9', { slow: 4.2 });
        break;
      case 'divine_solar_edict':
        this.triggerShake(0.2, 3.8);
        this.spawnMagicFx({ kind: 'divine_sun_nova', x: tx, y: ty, w: 80, h: 80, facing: p.facing, duration: 0.38, frameCount: 5 });
        for (const ox of [-44, -22, 0, 22, 44]) {
          this.spawnCombatBeam({ kind: 'sky_beam', x1: tx + ox, y1: ty - (ox === 0 ? 180 : 148), x2: tx + ox, y2: ty + 10, color: ox === 0 ? '#fde047' : Math.abs(ox) === 22 ? '#38bdf8' : '#f59e0b', accent: '#fef08a', width: ox === 0 ? 17 : 8.5, life: ox === 0 ? 0.38 : 0.32 });
        }
        this.damageNearbyEnemies(tx, ty, 98, Math.round(baseDmg * 0.62), ignoreEnemyId, '#fde047', { burn: 5.2, burnDps: 38 });
        break;
      case 'divine_heavenly_nova':
        this.triggerShake(0.22, 4.4);
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 1.35);
        if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 3);
        this.spawnMagicFx({ kind: 'divine_sun_nova', x: tx, y: ty, w: 86, h: 86, facing: p.facing, duration: 0.4, frameCount: 5 });
        this.spawnMagicFx({ kind: 'divine_prism_dome', x: tx, y: ty, w: 82, h: 82, facing: 1, duration: 0.4, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 195, x2: tx, y2: ty + 10, color: '#fef08a', accent: '#38bdf8', width: 22, life: 0.44 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty, x2: tx, y2: ty, color: '#38bdf8', accent: '#fde047', width: 52, life: 0.36 });
        this.damageNearbyEnemies(tx, ty, 104, Math.round(baseDmg * 0.68), ignoreEnemyId, '#fde047', { pull: 0.42 });
        break;

      // --- DEMON (5 APEX DARK ABYSSAL / OBSIDIAN / CRIMSON SOVEREIGN SWORDS — ZERO WHITE/CIRCULAR RINGS/CROSSES!) ---
      case 'demon_violet_tempest':
        this.triggerShake(0.2, 3.8);
        this.spawnMagicFx({ kind: 'demon_reaper_scythe', x: tx, y: ty, w: 72, h: 60, facing: p.facing, duration: 0.3, frameCount: 4 });
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color: '#7e22ce', accent: '#be123c', coreColor: '#09020e', width: 32, life: 0.34 });
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx + p.facing * 12, y1: ty, x2: tx + p.facing * 12, y2: ty, color: '#a855f7', accent: '#9f1239', coreColor: '#06010b', width: 22, life: 0.28 });
        this.chainArcHit(tx, ty, baseDmg, ignoreEnemyId, 5, 215, '#7e22ce', 4.2, 0.68, '#be123c');
        this.damageNearbyEnemies(tx, ty, 96, Math.round(baseDmg * 0.62), ignoreEnemyId, '#a855f7');
        break;
      case 'demon_obsidian_devour':
        this.triggerShake(0.21, 4.0);
        this.spawnMagicFx({ kind: 'demon_blackhole_vortex', x: tx, y: ty, w: 84, h: 84, facing: 1, duration: 0.4, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'vortex_pull', x1: tx, y1: ty, x2: tx, y2: ty, color: '#581c87', accent: '#9f1239', coreColor: '#05010a', width: 60, life: 0.4 });
        this.damageNearbyEnemies(tx, ty, 106, Math.round(baseDmg * 0.66), ignoreEnemyId, '#9333ea', { pull: 0.66, slow: 4.2 });
        break;
      case 'demon_crimson_cataclysm':
        this.triggerShake(0.22, 4.2);
        this.spawnMagicFx({ kind: 'demon_magma_spikes', x: tx, y: ty + 14, w: 88, h: 60, facing: 1, duration: 0.4, frameCount: 5 });
        this.spawnMagicFx({ kind: 'demon_magma_spikes', x: tx + p.facing * 26, y: ty + 12, w: 68, h: 48, facing: p.facing, duration: 0.34, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty + 10, x2: tx, y2: ty + 10, color: '#dc2626', accent: '#f97316', coreColor: '#1f030d', width: 58, life: 0.36 });
        this.spawnCombatBeam({ kind: 'sky_beam', x1: tx, y1: ty - 54, x2: tx, y2: ty + 12, color: '#dc2626', accent: '#f97316', coreColor: '#1f030d', width: 20, life: 0.34 });
        this.damageNearbyEnemies(tx, ty, 102, Math.round(baseDmg * 0.68), ignoreEnemyId, '#e11d48', { burn: 6.2, burnDps: 48 });
        break;
      case 'demon_abyssal_cleave':
        this.triggerShake(0.22, 4.2);
        if (p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + 10);
        this.spawnMagicFx({ kind: 'demon_chain_snare', x: tx, y: ty, w: 78, h: 60, facing: p.facing, duration: 0.36, frameCount: 4 });
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty - 4, x2: px, y2: py, color: '#9f1239', accent: '#7e22ce', coreColor: '#09020e', width: 4.6, life: 0.32 });
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty + 4, x2: px, y2: py, color: '#7e22ce', accent: '#be123c', coreColor: '#06010a', width: 3.4, life: 0.3 });
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color: '#6b21a8', accent: '#be123c', coreColor: '#12031c', width: 34, life: 0.36 });
        this.damageNearbyEnemies(tx, ty, 102, Math.round(baseDmg * 0.68), ignoreEnemyId, '#be123c', { pull: 0.38 });
        break;
      case 'demon_helllord_dominion':
        this.triggerShake(0.26, 5.0);
        p.skillKCooldown = Math.max(0, p.skillKCooldown - 1.2);
        this.spawnMagicFx({ kind: 'demon_chain_snare', x: tx, y: ty, w: 82, h: 64, facing: 1, duration: 0.38, frameCount: 4 });
        this.spawnMagicFx({ kind: 'demon_blackhole_vortex', x: tx, y: ty, w: 74, h: 74, facing: 1, duration: 0.34, frameCount: 5 });
        this.spawnMagicFx({ kind: 'demon_magma_spikes', x: tx, y: ty + 14, w: 84, h: 56, facing: 1, duration: 0.38, frameCount: 5 });
        this.spawnCombatBeam({ kind: 'echo_slash', x1: tx, y1: ty, x2: tx, y2: ty, color: '#881337', accent: '#a855f7', coreColor: '#09020e', width: 38, life: 0.38 });
        this.spawnCombatBeam({ kind: 'drain_tether', x1: tx, y1: ty, x2: px, y2: py, color: '#9f1239', accent: '#7e22ce', coreColor: '#09020e', width: 4.5, life: 0.34 });
        this.spawnCombatBeam({ kind: 'nova_ring', x1: tx, y1: ty + 8, x2: tx, y2: ty + 8, color: '#7e22ce', accent: '#9f1239', coreColor: '#09020e', width: 68, life: 0.42 });
        this.damageNearbyEnemies(tx, ty, 112, Math.round(baseDmg * 0.74), ignoreEnemyId, '#e11d48', { burn: 6.0, burnDps: 46, pull: 0.38 });
        break;
    }
  }

  private damagePlayer(amount: number, sourceX: number): void {
    const p = this.player;
    if (this.isEffectiveOwnerGod()) {
      p.hp = p.maxHp;
      p.mp = p.maxMp;
      return;
    }
    if (p.invulnTimer > 0 || p.shadowStepTimer > 0) return;

    if (p.shieldTimer > 0 && p.shieldCharges > 0) {
      const blockedWithKind = p.raceShieldKind;
      p.shieldCharges--;
      if (p.shieldCharges <= 0) {
        p.shieldTimer = 0;
        p.raceShieldKind = null;
      }
      p.invulnTimer = 0.85;
      p.jumpsLeft = Math.max(p.jumpsLeft, 1);
      audio.playSfx('shieldPulse');
      if (blockedWithKind === 'fusion') {
        const px = p.x + p.w / 2;
        const py = p.y + p.h / 2;
        this.damageNearbyEnemies(px, py, 74, 34, -1, '#e879f9', { push: 16 });
        this.spawnCombatBeam({
          kind: 'nova_ring',
          x1: px,
          y1: py,
          x2: px,
          y2: py,
          color: '#e879f9',
          accent: '#fde047',
          width: 48,
          life: 0.3,
        });
        this.spawnBurst(px, py, '#e879f9', 16, 130, true);
      }
      this.spawnMagicFx({
        kind: blockedWithKind === 'divine' ? 'angel_divine_shield' : 'shield_break',
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        w: 28,
        h: 28,
        facing: p.facing,
        duration: 0.24,
        frameCount: 3,
        followPlayer: true,
      });
      this.spawnMagicFx({
        kind: 'golden_starburst',
        x: p.x + p.w / 2,
        y: p.y + p.h / 2,
        w: 36,
        h: 36,
        facing: p.facing,
        duration: 0.26,
        frameCount: 4,
        followPlayer: true,
      });
      this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#fbbf24', 18, 125, true);
      this.addFloatingText(
        p.x,
        p.y - 8,
        blockedWithKind === 'fusion' ? 'COUNTER BLOCK!' : p.shieldCharges > 0 ? 'DIVINE GUARD!' : 'BLOCKED!',
        blockedWithKind === 'fusion' ? '#e879f9' : '#fbbf24'
      );
      this.emitHud();
      return;
    }

    const raceProfile = this.getRaceProfile();
    const defenseFactor =
      (1 - Math.min(75, Math.max(0, this.sanctuaryBonuses.defensePct)) / 100) *
      raceProfile.damageTakenMult;
    const mitigatedAmount = Math.max(1, Math.round(amount * defenseFactor));
    p.hp -= mitigatedAmount;
    p.invulnTimer = 1.05;
    p.hurtAnimTimer = 0.3;
    p.jumpsLeft = Math.max(p.jumpsLeft, 1);
    if (Math.abs(p.x + p.w / 2 - sourceX) >= 0.5) {
      p.vx = p.x + p.w / 2 < sourceX ? -135 : 135;
    }
    p.vy = -170;
    audio.playSfx('hurt');
    this.triggerShake(0.18, 3);
    this.spawnMagicFx({
      kind: 'crimson_slash',
      x: p.x + p.w / 2,
      y: p.y + p.h / 2,
      w: 28,
      h: 24,
      facing: sourceX < p.x + p.w / 2 ? 1 : -1,
      duration: 0.2,
      frameCount: 4,
    });
    this.spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#ef4444', 14, 100, true);
    this.addFloatingText(p.x, p.y - 8, `-${mitigatedAmount}`, '#f87171', 'damage');

    if (p.hp <= 0) {
      p.hp = 0;
      this.deaths++;
      this.gameState = 'GAME_OVER';
      audio.stopMusic();
    }
    this.emitHud();
  }

  // -------------------------------------------------------------------------
  // Collectibles, Checkpoints, Portal
  // -------------------------------------------------------------------------

  private updateCollectibles(dt: number): void {
    const p = this.player;
    const pxCenter = p.x + p.w / 2;
    const pyCenter = p.y + p.h / 2;
    const minPlayX = TILE + 2;
    const maxPlayX = Math.max(minPlayX, (this.mapW - 1) * TILE - 14);
    const maxPlayY = Math.max(TILE + 4, (this.mapH - 2) * TILE - 12);

    for (const c of this.collectibles) {
      if (c.collected) continue;
      c.bobTime += dt * 3.5;

      if (c.dropped) {
        c.vy = Math.min(340, (c.vy ?? 0) + 460 * dt);
        const nextX = Math.max(minPlayX, Math.min(maxPlayX, c.x + (c.vx ?? 0) * dt));
        const midTy = Math.floor((c.baseY + c.h * 0.5) / TILE);
        const probeTx = Math.floor((nextX + (c.vx ?? 0 >= 0 ? c.w - 1 : 1)) / TILE);
        if (!this.isSolidTile(probeTx, midTy)) {
          c.x = nextX;
        } else {
          c.vx = -(c.vx ?? 0) * 0.45;
        }

        const nextY = c.baseY + (c.vy ?? 0) * dt;
        const centerTx = Math.floor((c.x + c.w / 2) / TILE);
        const footTy = Math.floor((nextY + c.h) / TILE);
        const curFootTy = Math.floor((c.baseY + c.h - 0.5) / TILE);

        if (
          (c.vy ?? 0) > 0 &&
          (this.isSolidTile(centerTx, footTy) || (footTy > curFootTy && this.isOneWayTile(centerTx, footTy)))
        ) {
          c.baseY = footTy * TILE - c.h;
          if (Math.abs(c.vy ?? 0) > 78) {
            c.vy = -(c.vy ?? 0) * 0.34;
            c.vx = (c.vx ?? 0) * 0.65;
          } else {
            c.vy = 0;
            c.vx = 0;
            c.dropped = false;
            // Avoid stopping directly inside spike hazards ('^')
            const restTy = Math.floor((c.baseY + c.h * 0.5) / TILE);
            if (
              restTy >= 0 &&
              restTy < this.mapH &&
              (this.grid[restTy]?.[centerTx] === '^' || this.grid[restTy - 1]?.[centerTx] === '^')
            ) {
              for (const dir of [-1, 1, -2, 2]) {
                const altTx = centerTx + dir;
                if (
                  altTx >= 1 &&
                  altTx < this.mapW - 1 &&
                  !this.isSolidTile(altTx, restTy) &&
                  this.grid[restTy]?.[altTx] !== '^'
                ) {
                  c.x = altTx * TILE + 2;
                  break;
                }
              }
            }
          }
        } else {
          c.baseY = Math.max(TILE + 2, Math.min(maxPlayY, nextY));
        }
        c.vx = (c.vx ?? 0) * Math.exp(-3.2 * dt);
      }

      // Smooth magnetic pull for nearby diamonds ONLY when clear of solid tiles
      if (c.kind === 'diamond') {
        const dx = pxCenter - (c.x + c.w / 2);
        const dy = pyCenter - (c.y + c.h / 2);
        const dist = Math.hypot(dx, dy);
        if (dist < 38 && dist > 1) {
          const stepX = c.x + (dx / dist) * 140 * dt;
          const stepY = c.baseY + (dy / dist) * 140 * dt;
          const checkTx = Math.floor((stepX + c.w / 2) / TILE);
          const checkTy = Math.floor((stepY + c.h / 2) / TILE);
          if (!this.isSolidTile(checkTx, checkTy)) {
            c.x = Math.max(minPlayX, Math.min(maxPlayX, stepX));
            c.baseY = Math.max(TILE + 2, Math.min(maxPlayY, stepY));
          }
        }
      }

      c.y = c.baseY + (c.dropped ? 0 : Math.sin(c.bobTime) * 2.2);

      if (this.rectsOverlap(p.x - 3, p.y - 3, p.w + 6, p.h + 6, c.x, c.y, c.w, c.h)) {
        c.collected = true;
        if (c.kind === 'diamond') {
          const bonusChance = Math.max(0, this.sanctuaryBonuses.diamondBonusChancePct ?? 0) / 100;
          const gainAmount = bonusChance > 0 && Math.random() < bonusChance ? 2 : 1;
          this.diamondsInLevel += gainAmount;
          this.score += 120 * gainAmount;
          audio.playSfx('diamond');
          this.spawnMagicFx({
            kind: 'cyan_rune_burst',
            x: c.x + 6,
            y: c.y + 6,
            w: 30,
            h: 30,
            facing: 1,
            duration: 0.28,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: c.x + 6,
            y: c.y + 6,
            w: 22,
            h: 22,
            facing: 1,
            duration: 0.24,
            frameCount: 4,
          });
          const isHellPick = (this.level.phase ?? 1) === 2;
          this.spawnBurst(c.x + 6, c.y + 6, isHellPick ? '#fb923c' : '#a5f3fc', 14, 115, !isHellPick);
          this.spawnBurst(c.x + 6, c.y + 6, isHellPick ? '#f43f5e' : '#6366f1', 8, 95, !isHellPick);
          this.spawnBurst(c.x + 6, c.y + 6, isHellPick ? '#fde047' : '#ffffff', 8, 85, !isHellPick);
          this.addFloatingText(
            c.x - 2,
            c.y - 7,
            gainAmount > 1 ? `+${gainAmount} ◆ BONUS!` : '+1 ◆',
            gainAmount > 1 ? '#fde047' : '#a5f3fc',
            'diamond'
          );
          this.onDiamondCollectedCallback?.(gainAmount);
        } else if (c.kind === 'aether_shard') {
          this.shardsCollected++;
          this.score += 100;
          p.mp = Math.min(p.maxMp, p.mp + 14);
          audio.playSfx('shard');
          this.spawnMagicFx({
            kind: 'cyan_rune_burst',
            x: c.x + 6,
            y: c.y + 6,
            w: 22,
            h: 22,
            facing: 1,
            duration: 0.22,
            frameCount: 5,
          });
          this.spawnBurst(c.x + 6, c.y + 6, '#38bdf8', 10, 80, true);
          this.addFloatingText(c.x, c.y - 5, '+100 SHARD', '#38bdf8', 'shard');
        } else if (c.kind === 'health_orb') {
          p.hp = Math.min(p.maxHp, p.hp + 30);
          this.score += 150;
          audio.playSfx('health');
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: c.x + 6,
            y: c.y + 6,
            w: 24,
            h: 24,
            facing: 1,
            duration: 0.24,
            frameCount: 4,
          });
          this.spawnBurst(c.x + 6, c.y + 6, '#4ade80', 14, 95, true);
          this.addFloatingText(c.x, c.y - 6, '+30 HP', '#4ade80', 'heal');
        } else if (c.kind === 'power_orb') {
          p.powerUpTimer = 10;
          p.mp = p.maxMp;
          this.score += 250;
          audio.playSfx('powerup');
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: c.x + 6,
            y: c.y + 6,
            w: 36,
            h: 36,
            facing: 1,
            duration: 0.3,
            frameCount: 4,
          });
          this.spawnBurst(c.x + 6, c.y + 6, '#fbbf24', 18, 120, true);
          this.addFloatingText(c.x, c.y - 8, 'AETHER OVERDRIVE!', '#fde047', 'power');
          this.showBanner('Power-Up: 10s Free Rapid Spells!', 2.4);
        } else if (c.kind === 'secret_relic') {
          this.relicsFound.add(this.level.id);
          this.score += 1000;
          p.hp = p.maxHp;
          p.mp = p.maxMp;
          audio.playSfx('relic');
          this.spawnMagicFx({
            kind: 'cyan_rune_burst',
            x: c.x + 6,
            y: c.y + 6,
            w: 40,
            h: 40,
            facing: 1,
            duration: 0.34,
            frameCount: 5,
          });
          this.spawnMagicFx({
            kind: 'golden_starburst',
            x: c.x + 6,
            y: c.y + 6,
            w: 44,
            h: 44,
            facing: 1,
            duration: 0.36,
            frameCount: 4,
          });
          this.spawnBurst(c.x + 6, c.y + 6, '#fde047', 26, 145, true);
          this.addFloatingText(c.x, c.y - 10, 'RELIC +1000', '#fde047', 'relic');
          this.showBanner('Secret Relic Found! Starlight Sanctum Unlocked!', 3.2);
        }
        this.emitHud();
      }
    }
  }

  private igniteLantern(obj: WorldInteractable): void {
    obj.activated = true;
    obj.cooldown = 8;
    const p = this.player;
    p.mp = Math.min(p.maxMp, p.mp + 6);
    this.score += 25;
    audio.playSfx('lantern');
    this.spawnMagicFx({
      kind: 'golden_starburst',
      x: obj.x + obj.w / 2,
      y: obj.y + 4,
      w: 24,
      h: 24,
      facing: 1,
      duration: 0.24,
      frameCount: 4,
    });
    this.spawnBurst(obj.x + obj.w / 2, obj.y + 4, '#fde047', 10, 75, true);
    this.addFloatingText(obj.x - 4, obj.y - 4, '+6 MP', '#7dd3fc', 'mana');
  }

  private updateInteractables(dt: number): void {
    const p = this.player;
    for (const obj of this.interactables) {
      if (obj.cooldown > 0) obj.cooldown -= dt;
      if (obj.bounceAnim > 0) obj.bounceAnim = Math.max(0, obj.bounceAnim - dt * 3.8);

      if (obj.kind === 'sway_flora') {
        // Spring-damped foliage swaying
        obj.swayVel += -38 * obj.swayAngle * dt;
        obj.swayVel *= Math.exp(-4.5 * dt);
        obj.swayAngle += obj.swayVel * dt;
        if (Math.abs(p.vx) > 20 && this.rectsOverlap(p.x, p.y, p.w, p.h, obj.x, obj.y, obj.w, obj.h)) {
          obj.swayVel = Math.sign(p.vx) * 6.5;
        }
        continue;
      }

      if (!this.rectsOverlap(p.x, p.y, p.w, p.h, obj.x, obj.y, obj.w, obj.h)) continue;

      if (obj.kind === 'lantern' && obj.cooldown <= 0) {
        this.igniteLantern(obj);
      } else if (obj.kind === 'bounce_pad' && obj.cooldown <= 0 && p.vy >= -40) {
        obj.cooldown = 0.24;
        obj.bounceAnim = 1;
        p.vy = -405;
        p.onGround = false;
        p.jumpsLeft = 1;
        this.squashX = 0.8;
        this.squashY = 1.25;
        audio.playSfx('bouncePad');
        this.spawnBurst(obj.x + obj.w / 2, obj.y, '#4ade80', 12, 95, true);
      } else if (obj.kind === 'rune_shrine' && !obj.activated) {
        obj.activated = true;
        p.hp = Math.min(p.maxHp, p.hp + 15);
        p.mp = Math.min(p.maxMp, p.mp + 20);
        this.score += 100;
        audio.playSfx('shrine');
        this.spawnMagicFx({
          kind: 'cyan_rune_burst',
          x: obj.x + obj.w / 2,
          y: obj.y + 6,
          w: 36,
          h: 36,
          facing: 1,
          duration: 0.3,
          frameCount: 5,
        });
        this.spawnMagicFx({
          kind: 'golden_starburst',
          x: obj.x + obj.w / 2,
          y: obj.y + 6,
          w: 30,
          h: 30,
          facing: 1,
          duration: 0.28,
          frameCount: 4,
        });
        this.spawnBurst(obj.x + obj.w / 2, obj.y + 6, '#38bdf8', 18, 110, true);
        this.spawnBurst(obj.x + obj.w / 2, obj.y + 6, '#fde047', 12, 90, true);
        this.addFloatingText(obj.x - 10, obj.y - 6, 'ANCIENT BLESSING!', '#fde047', 'power');
        this.emitHud();
      }
    }
  }

  private updateCheckpoints(): void {
    const p = this.player;
    for (const cp of this.checkpoints) {
      if (cp.activated) continue;
      const cx = cp.tx * TILE;
      const cy = cp.ty * TILE;
      if (this.rectsOverlap(p.x, p.y, p.w, p.h, cx - 4, cy - 8, 24, 24)) {
        cp.activated = true;
        p.checkpointX = cx;
        p.checkpointY = cy - 2;
        p.hp = Math.min(p.maxHp, p.hp + 20);
        audio.playSfx('checkpoint');
        this.spawnMagicFx({
          kind: 'cyan_rune_burst',
          x: cx + 8,
          y: cy + 4,
          w: 34,
          h: 34,
          facing: 1,
          duration: 0.3,
          frameCount: 5,
        });
        this.spawnBurst(cx + 8, cy + 4, '#38bdf8', 16, 100, true);
        this.addFloatingText(cx, cy - 8, 'CHECKPOINT', '#7dd3fc');
      }
    }
  }

  private updatePortal(dt: number): void {
    const portal = this.portal;
    const p = this.player;
    const bossReady = !portal.requiresBoss || Boolean(this.boss?.defeated);
    if ((portal.unlockAnimTimer ?? 0) > 0) {
      portal.unlockAnimTimer = Math.max(0, (portal.unlockAnimTimer ?? 0) - dt);
    }

    if (portal.sealed) {
      portal.sealAnim += dt;
      if (portal.sealAnim >= 0.85) {
        if (this.level.isSecret && (this.level.phase ?? 1) === 1 && (this.phase2Eligible || this.isOwnerMode)) {
          this.levelsCleared.add(this.level.id);
          if (!this.secretBonusAwarded) {
            this.secretBonusAwarded = true;
            this.onSecretWorldClearedCallback?.(500);
          }
          this.gameState = 'PAUSED';
          audio.playMusic('boss_p2');
          this.onHellPortalEnteredCallback?.();
        } else {
          this.levelsCleared.add(this.level.id);
          if (this.level.isSecret && !this.secretBonusAwarded) {
            this.secretBonusAwarded = true;
            this.onSecretWorldClearedCallback?.((this.level.phase ?? 1) === 2 ? 1000 : 500);
          }
          this.gameState =
            this.level.isSecret ||
            this.levelIndex === 9 ||
            this.levelIndex === 20 ||
            this.levelIndex === LEVELS.length - 1
              ? 'VICTORY'
              : 'LEVEL_CLEAR';
          audio.playMusic('victory');
        }
        this.emitHud();
      }
      return;
    }

    if (this.rectsOverlap(p.x, p.y, p.w, p.h, portal.x, portal.y, portal.w, portal.h)) {
      if (!bossReady) {
        if (this.bannerTimer <= 0) {
          this.showBanner('Defeat the Portal Guardian first!', 1.8);
        }
        return;
      }
      portal.sealed = true;
      portal.sealAnim = 0;
      this.score += 500;
      audio.playSfx('portalEnter');
      audio.playSfx('portalSeal');
      const pxCenter = portal.x + portal.w / 2;
      const pyCenter = portal.y - 26;
      this.spawnMagicFx({
        kind: 'aether_beam_start',
        x: pxCenter,
        y: pyCenter,
        w: 110,
        h: 24,
        facing: 1,
        vertical: true,
        duration: 0.14,
        frameCount: 3,
        onComplete: () => {
          this.spawnMagicFx({
            kind: 'aether_beam_loop',
            x: pxCenter,
            y: pyCenter,
            w: 110,
            h: 24,
            facing: 1,
            vertical: true,
            duration: 0.42,
            frameCount: 4,
            onComplete: () => {
              this.spawnMagicFx({
                kind: 'aether_beam_end',
                x: pxCenter,
                y: pyCenter,
                w: 110,
                h: 24,
                facing: 1,
                vertical: true,
                duration: 0.18,
                frameCount: 3,
              });
            },
          });
        },
      });
      this.spawnMagicFx({
        kind: 'cyan_rune_burst',
        x: portal.x + portal.w / 2,
        y: portal.y + portal.h / 2,
        w: 68,
        h: 68,
        facing: 1,
        duration: 0.42,
        frameCount: 5,
      });
      this.spawnMagicFx({
        kind: 'golden_starburst',
        x: portal.x + portal.w / 2,
        y: portal.y + portal.h / 2,
        w: 64,
        h: 64,
        facing: 1,
        duration: 0.38,
        frameCount: 4,
      });
      this.spawnBurst(portal.x + portal.w / 2, portal.y + portal.h / 2, '#fde047', 34, 165, true);
      this.spawnBurst(portal.x + portal.w / 2, portal.y + portal.h / 2, '#38bdf8', 28, 145, true);
      this.addFloatingText(portal.x - 10, portal.y - 10, 'GATEHOUSE SEALED!', '#fde047');
    }
  }

  // -------------------------------------------------------------------------
  // Particles, Floating Texts, Camera
  // -------------------------------------------------------------------------

  private updateParticles(dt: number): void {
    updateNiagaraParticles(
      this.particles,
      dt,
      this.worldTime,
      this.camX,
      this.camY,
      WORLD_W,
      WORLD_H,
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2
    );
  }

  private spawnNiagaraEmitter(params: VfxEmitterUserParams): void {
    const isHell = (this.level.phase ?? 1) === 2;
    spawnNiagaraBurst(
      this.particles,
      params,
      this.player.x + this.player.w / 2,
      this.player.y + this.player.h / 2,
      isHell
    );
  }

  private updateFloatingTexts(dt: number): void {
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.life -= dt;
      ft.y += ft.vy * dt;
      ft.vy *= Math.exp(-2.2 * dt);
      if (ft.life <= 0) this.floatingTexts.splice(i, 1);
    }
  }

  private updateCamera(dt: number): void {
    const p = this.player;
    const speedLead = Math.max(-24, Math.min(24, p.vx * 0.13));
    const lookAhead = p.facing * 36 + speedLead;
    const targetX = p.x + p.w / 2 + lookAhead - WORLD_W / 2;
    const maxCamX = Math.max(0, this.mapW * TILE - WORLD_W);
    const clampedTargetX = Math.max(0, Math.min(maxCamX, targetX));
    this.camX += (clampedTargetX - this.camX) * Math.min(1, dt * 8.2);

    const fallLead = p.vy > 195 ? Math.min(26, (p.vy - 195) * 0.08) : p.vy < -240 ? -6 : 0;
    const targetY = p.y + p.h / 2 + fallLead - WORLD_H * 0.54;
    const maxCamY = Math.max(0, this.mapH * TILE - WORLD_H);
    const clampedTargetY = Math.max(0, Math.min(maxCamY, targetY));
    this.camY += (clampedTargetY - this.camY) * Math.min(1, dt * 7.4);

    if (this.camKickX !== 0 || this.camKickY !== 0) {
      const kickDecay = Math.exp(-15 * dt);
      this.camKickX *= kickDecay;
      this.camKickY *= kickDecay;
      if (Math.abs(this.camKickX) < 0.03) this.camKickX = 0;
      if (Math.abs(this.camKickY) < 0.03) this.camKickY = 0;
    }
  }

  private spawnBurst(
    x: number,
    y: number,
    color: string,
    count: number,
    speed: number,
    glow = false,
    opts?: Partial<VfxEmitterUserParams>
  ): void {
    const isHell = (this.level.phase ?? 1) === 2;
    const pal =
      opts?.palette && opts.palette.length > 0
        ? opts.palette
        : expandChromaticPalette(color, opts?.secondaryColor, isHell);
    const pCx = this.player.x + this.player.w / 2;
    const pCy = this.player.y + this.player.h / 2;

    spawnNiagaraBurst(
      this.particles,
      {
        x,
        y,
        primaryColor: color,
        secondaryColor: opts?.secondaryColor ?? pal[1] ?? color,
        palette: pal,
        count,
        speedMin: speed * 0.36,
        speedMax: speed * 1.15,
        upwardBias: opts?.upwardBias ?? -20,
        sizeMin: opts?.sizeMin ?? 1.65,
        sizeMax: opts?.sizeMax ?? 2.95,
        lifeMin: opts?.lifeMin ?? 0.25,
        lifeMax: opts?.lifeMax ?? 0.56,
        gravity: opts?.gravity ?? 150,
        drag: opts?.drag ?? 2.05,
        curl: opts?.curl ?? (glow ? 28 : 14),
        jitter: opts?.jitter ?? (glow ? 18 : 8),
        rampInFrac: opts?.rampInFrac ?? 0.08,
        rampOutFrac: opts?.rampOutFrac ?? 0.5,
        shape: opts?.shape ?? (isHell ? 'ember' : glow ? 'spark' : 'shard'),
        velocityAlign: opts?.velocityAlign ?? glow,
        glow,
        attachPlayer: opts?.attachPlayer,
      },
      pCx,
      pCy,
      isHell
    );

    // Niagara Spawn-By-Trigger Sub-Emitter: adds luminous star glints & ribbon wakes on significant bursts
    if (
      count >= 8 &&
      opts?.shape !== 'star_glint' &&
      opts?.shape !== 'ring_pulse'
    ) {
      const glintCount = Math.min(5, Math.max(2, Math.ceil(count * 0.28)));
      spawnNiagaraBurst(
        this.particles,
        {
          x,
          y,
          primaryColor: pal[0] ?? color,
          palette: pal,
          count: glintCount,
          speedMin: speed * 0.18,
          speedMax: speed * 0.65,
          upwardBias: (opts?.upwardBias ?? -20) - 10,
          sizeMin: 1.8,
          sizeMax: 3.1,
          lifeMin: 0.22,
          lifeMax: 0.42,
          gravity: (opts?.gravity ?? 150) * 0.45,
          drag: 2.6,
          curl: 22,
          shape: 'star_glint',
          glow: !isHell,
          attachPlayer: opts?.attachPlayer,
        },
        pCx,
        pCy,
        isHell
      );
      if (count >= 14 && opts?.shape !== 'ribbon_arc') {
        spawnNiagaraBurst(
          this.particles,
          {
            x,
            y,
            primaryColor: pal[1] ?? color,
            palette: pal,
            count: Math.min(4, Math.ceil(count * 0.16)),
            speedMin: speed * 0.65,
            speedMax: speed * 1.15,
            upwardBias: opts?.upwardBias ?? -16,
            sizeMin: 1.7,
            sizeMax: 2.5,
            lifeMin: 0.2,
            lifeMax: 0.36,
            gravity: 70,
            drag: 1.9,
            curl: 34,
            shape: 'ribbon_arc',
            velocityAlign: true,
            glow: !isHell,
          },
          pCx,
          pCy,
          isHell
        );
      }
    }
  }

  private addFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
    badge: FloatingBadgeKind = 'info'
  ): void {
    const isMajor = badge === 'relic' || badge === 'boss' || badge === 'power';
    const isCombatOrPickup =
      badge === 'damage' || badge === 'heal' || badge === 'diamond' || badge === 'shard' || badge === 'mana';
    const life = isMajor ? 1.55 : isCombatOrPickup ? 1.0 : 0.95;
    const vy = isMajor ? -28 : badge === 'damage' ? -30 : -26;
    this.floatingTexts.push({ x, y, vy, text, color, life, maxLife: life, badge });
  }

  private showBanner(text: string, duration: number): void {
    this.bannerText = text;
    this.bannerTimer = duration;
    this.emitHud();
  }

  private triggerShake(duration: number, intensity: number): void {
    this.shakeTimer = Math.max(this.shakeTimer, duration);
    this.shakeIntensity = Math.max(this.shakeIntensity, intensity);
  }

  private triggerCamKick(dx: number, dy: number): void {
    this.camKickX = Math.max(-7.5, Math.min(7.5, this.camKickX + dx));
    this.camKickY = Math.max(-6, Math.min(6, this.camKickY + dy));
  }

  private rectsOverlap(
    ax: number,
    ay: number,
    aw: number,
    ah: number,
    bx: number,
    by: number,
    bw: number,
    bh: number
  ): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private emitHud(): void {
    this.onHudUpdate(this.getHudSnapshot());
  }

  // -------------------------------------------------------------------------
  // Modern HD Pixel Art Rendering (960x540 Canvas, Scale = 2)
  // -------------------------------------------------------------------------

  private render(): void {
    const ctx = this.ctx;
    const isMenu = this.gameState === 'TITLE_MENU';
    const targetW = WORLD_W * 3; // 1440 crisp 16:9 HD buffer optimized for locked 120 FPS
    const targetH = WORLD_H * 3; // 810
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    if (isMenu) {
      this.renderMainMenuVista(ctx);
      return;
    }

    const RENDER_SCALE = 3; // 3x world scale -> 1440x810 silky smooth 120 FPS HD
    const pal = THEME_PALETTES[this.level.theme];

    // 1. Multi-stop atmospheric sky gradient + luminous horizon mist
    const skyGrad = ctx.createLinearGradient(0, 0, 0, targetH);
    skyGrad.addColorStop(0, pal.skyTop);
    skyGrad.addColorStop(0.5, pal.skyMid);
    skyGrad.addColorStop(1, pal.skyBottom);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, targetW, targetH);

    // Distinct signature atmospheric sky blooms per world
    if (this.level.theme === 'forest') {
      const emeraldBloom = ctx.createRadialGradient(targetW * 0.48, targetH * 0.56, 40, targetW * 0.48, targetH * 0.52, targetW * 0.65);
      emeraldBloom.addColorStop(0, 'rgba(110, 231, 183, 0.34)');
      emeraldBloom.addColorStop(0.5, 'rgba(16, 185, 129, 0.16)');
      emeraldBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = emeraldBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'ruins') {
      const solarBloom = ctx.createRadialGradient(targetW * 0.54, targetH * 0.46, 50, targetW * 0.54, targetH * 0.48, targetW * 0.68);
      solarBloom.addColorStop(0, 'rgba(253, 224, 71, 0.44)');
      solarBloom.addColorStop(0.45, 'rgba(245, 158, 11, 0.24)');
      solarBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = solarBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'caves') {
      const crystalBloom = ctx.createRadialGradient(targetW * 0.5, targetH * 0.52, 40, targetW * 0.5, targetH * 0.52, targetW * 0.64);
      crystalBloom.addColorStop(0, 'rgba(168, 85, 247, 0.28)');
      crystalBloom.addColorStop(0.5, 'rgba(56, 189, 248, 0.16)');
      crystalBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = crystalBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'stronghold') {
      const flash = Math.sin(this.worldTime * 3.1) * Math.sin(this.worldTime * 11.7) > 0.92 ? 0.24 : 0;
      const crimsonWash = ctx.createRadialGradient(targetW * 0.55, targetH * 0.44, 30, targetW * 0.55, targetH * 0.46, targetW * 0.65);
      crimsonWash.addColorStop(0, `rgba(244, 63, 94, ${0.4 + flash})`);
      crimsonWash.addColorStop(0.5, 'rgba(136, 19, 55, 0.26)');
      crimsonWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = crimsonWash;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'yggdrasil') {
      const canopyBloom = ctx.createRadialGradient(targetW * 0.5, targetH * 0.48, 40, targetW * 0.5, targetH * 0.5, targetW * 0.68);
      canopyBloom.addColorStop(0, 'rgba(192, 132, 252, 0.34)');
      canopyBloom.addColorStop(0.45, 'rgba(16, 185, 129, 0.2)');
      canopyBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = canopyBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'alchemy_lab') {
      const vatBloom = ctx.createRadialGradient(targetW * 0.52, targetH * 0.48, 35, targetW * 0.52, targetH * 0.48, targetW * 0.66);
      vatBloom.addColorStop(0, 'rgba(217, 70, 239, 0.34)');
      vatBloom.addColorStop(0.48, 'rgba(99, 102, 241, 0.22)');
      vatBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = vatBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'clocktower') {
      const brassBloom = ctx.createRadialGradient(targetW * 0.52, targetH * 0.42, 40, targetW * 0.52, targetH * 0.46, targetW * 0.68);
      brassBloom.addColorStop(0, 'rgba(251, 191, 36, 0.36)');
      brassBloom.addColorStop(0.5, 'rgba(217, 119, 6, 0.2)');
      brassBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = brassBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'necropolis') {
      const plagueBloom = ctx.createRadialGradient(targetW * 0.48, targetH * 0.54, 40, targetW * 0.48, targetH * 0.52, targetW * 0.65);
      plagueBloom.addColorStop(0, 'rgba(163, 230, 53, 0.3)');
      plagueBloom.addColorStop(0.48, 'rgba(16, 185, 129, 0.18)');
      plagueBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = plagueBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'armada') {
      const stormFlash = Math.sin(this.worldTime * 2.3) * Math.sin(this.worldTime * 13.1) > 0.93 ? 0.25 : 0;
      const stormBloom = ctx.createRadialGradient(targetW * 0.55, targetH * 0.42, 40, targetW * 0.55, targetH * 0.44, targetW * 0.68);
      stormBloom.addColorStop(0, `rgba(56, 189, 248, ${0.32 + stormFlash})`);
      stormBloom.addColorStop(0.5, 'rgba(30, 58, 138, 0.24)');
      stormBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = stormBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme === 'sanctum') {
      const mirageBloom = ctx.createRadialGradient(targetW * 0.5, targetH * 0.42, 50, targetW * 0.5, targetH * 0.46, targetW * 0.7);
      mirageBloom.addColorStop(0, 'rgba(253, 224, 71, 0.42)');
      mirageBloom.addColorStop(0.45, 'rgba(234, 88, 12, 0.24)');
      mirageBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mirageBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else if (this.level.theme.startsWith('hell_')) {
      const th = this.level.theme;
      const hellFlash = Math.sin(this.worldTime * 3.7) * Math.sin(this.worldTime * 14.3) > 0.9 ? 0.22 : 0;
      const hellBloom = ctx.createRadialGradient(targetW * 0.52, targetH * 0.48, 36, targetW * 0.52, targetH * 0.5, targetW * 0.72);
      if (th === 'hell_void') {
        hellBloom.addColorStop(0, `rgba(192, 132, 252, ${0.34 + hellFlash * 0.6})`);
        hellBloom.addColorStop(0.48, 'rgba(88, 28, 135, 0.28)');
      } else if (th === 'hell_nightmare') {
        hellBloom.addColorStop(0, `rgba(232, 121, 249, ${0.34 + hellFlash * 0.6})`);
        hellBloom.addColorStop(0.48, 'rgba(131, 24, 67, 0.28)');
      } else if (th === 'hell_obsidian') {
        hellBloom.addColorStop(0, `rgba(45, 212, 191, ${0.28 + hellFlash * 0.5})`);
        hellBloom.addColorStop(0.5, 'rgba(159, 18, 57, 0.26)');
      } else if (th === 'hell_ash') {
        hellBloom.addColorStop(0, `rgba(251, 146, 60, ${0.28 + hellFlash * 0.5})`);
        hellBloom.addColorStop(0.5, 'rgba(127, 29, 29, 0.24)');
      } else if (th === 'hell_crimson') {
        hellBloom.addColorStop(0, `rgba(244, 63, 94, ${0.42 + hellFlash})`);
        hellBloom.addColorStop(0.48, 'rgba(136, 19, 55, 0.3)');
      } else if (th === 'hell_forge' || th === 'hell_chains') {
        hellBloom.addColorStop(0, `rgba(245, 158, 11, ${0.36 + hellFlash})`);
        hellBloom.addColorStop(0.48, 'rgba(154, 52, 18, 0.28)');
      } else if (th === 'hell_throne') {
        hellBloom.addColorStop(0, `rgba(251, 191, 36, ${0.36 + hellFlash})`);
        hellBloom.addColorStop(0.45, 'rgba(190, 18, 60, 0.34)');
      } else if (th === 'hell_inferno' || th === 'hell_magma') {
        hellBloom.addColorStop(0, `rgba(253, 224, 71, ${0.36 + hellFlash})`);
        hellBloom.addColorStop(0.45, 'rgba(234, 88, 12, 0.32)');
      } else {
        hellBloom.addColorStop(0, `rgba(250, 204, 21, ${0.34 + hellFlash})`);
        hellBloom.addColorStop(0.46, 'rgba(220, 38, 38, 0.28)');
      }
      hellBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = hellBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    } else {
      const astralBloom = ctx.createRadialGradient(targetW * 0.5, targetH * 0.36, 40, targetW * 0.5, targetH * 0.4, targetW * 0.72);
      astralBloom.addColorStop(0, 'rgba(125, 211, 252, 0.34)');
      astralBloom.addColorStop(0.5, 'rgba(253, 224, 71, 0.14)');
      astralBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = astralBloom;
      ctx.fillRect(0, 0, targetW, targetH);
    }

    // Phase-synchronized sky atmospheric scattering, aurora / abyssal shear ribbons & flashes
    renderWorldSkyShader(
      ctx,
      this.level.theme,
      this.level.phase ?? 1,
      pal,
      targetW,
      targetH,
      this.worldTime,
      this.camX
    );

    // 2. Parallax background in Full HD 4x logical scale
    ctx.save();
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    this.renderParallaxBackground(ctx, pal);
    ctx.restore();

    const sx =
      this.shakeTimer > 0
        ? Math.round((Math.random() - 0.5) * this.shakeIntensity * 2 * RENDER_SCALE)
        : 0;
    const sy =
      this.shakeTimer > 0
        ? Math.round((Math.random() - 0.5) * this.shakeIntensity * 2 * RENDER_SCALE)
        : 0;

    ctx.save();
    ctx.translate(
      Math.round((-this.camX + this.camKickX) * RENDER_SCALE) + sx,
      Math.round((-this.camY + this.camKickY) * RENDER_SCALE) + sy
    );
    ctx.scale(RENDER_SCALE, RENDER_SCALE);

    this.renderDeadCellsPropsHD(ctx, pal);
    this.renderTilesHD(ctx, pal);
    this.renderMovingPlatformsHD(ctx, pal);
    this.renderArenaHazardsHD(ctx);
    if (!this.arenaMode) {
      this.renderInteractablesHD(ctx, pal);
      this.renderCheckpointsHD(ctx);
      this.renderPortalHD(ctx);
      this.renderCollectiblesHD(ctx);
      this.renderEnemiesHD(ctx);
      this.renderBossHD(ctx);
    }
    if (this.player.shadowDomainTimer > 0) {
      const dx = this.player.shadowDomainX;
      const dy = this.player.shadowDomainY;
      const radius = 190;
      const domAlpha = Math.min(1, this.player.shadowDomainTimer * 1.4);
      ctx.save();
      ctx.globalAlpha = domAlpha;

      // Abyssal sanctuary ambient haze
      const domGrad = ctx.createRadialGradient(dx, dy, 10, dx, dy, radius);
      domGrad.addColorStop(0, 'rgba(3, 1, 10, 0.64)');
      domGrad.addColorStop(0.55, 'rgba(76, 29, 149, 0.38)');
      domGrad.addColorStop(0.88, 'rgba(147, 51, 234, 0.2)');
      domGrad.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = domGrad;
      ctx.beginPath();
      ctx.arc(dx, dy, radius, 0, Math.PI * 2);
      ctx.fill();

      // Colossal Purple Eclipse Portal Sphere rising behind domain center
      const portalCy = dy - 38;
      const portalR = 56;
      const portalGlow = ctx.createRadialGradient(dx, portalCy, portalR * 0.25, dx, portalCy, portalR * 1.4);
      portalGlow.addColorStop(0, 'rgba(5, 2, 16, 0.85)');
      portalGlow.addColorStop(0.62, 'rgba(109, 40, 217, 0.56)');
      portalGlow.addColorStop(0.84, 'rgba(232, 121, 249, 0.34)');
      portalGlow.addColorStop(1, 'rgba(147, 51, 234, 0)');
      ctx.fillStyle = portalGlow;
      ctx.beginPath();
      ctx.arc(dx, portalCy, portalR * 1.4, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = 'rgba(232, 121, 249, 0.78)';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.arc(dx, portalCy, portalR, 0, Math.PI * 2);
      ctx.stroke();

      // Swirling inner vortex spiral arcs inside Eclipse Portal sphere
      for (let sp = 0; sp < 3; sp++) {
        const sa = this.worldTime * 2.4 + (sp * Math.PI * 2) / 3;
        ctx.strokeStyle = sp % 2 === 0 ? 'rgba(240, 171, 252, 0.62)' : 'rgba(139, 92, 246, 0.72)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(dx, portalCy, portalR * (0.42 + sp * 0.12), sa, sa + Math.PI * 0.8);
        ctx.stroke();
      }

      // 4 Shadow Monolith pillars flanking portal perimeter with glowing amethyst runes
      for (const mxOff of [-125, -72, 72, 125]) {
        const mx = dx + mxOff;
        const mh = Math.abs(mxOff) < 100 ? 78 : 62;
        const mw = Math.abs(mxOff) < 100 ? 11 : 9;
        ctx.fillStyle = 'rgba(12, 4, 24, 0.9)';
        ctx.beginPath();
        ctx.moveTo(mx - mw, dy + 16);
        ctx.lineTo(mx - mw * 0.72, dy + 16 - mh);
        ctx.lineTo(mx + mw * 0.15, dy + 16 - mh - 10);
        ctx.lineTo(mx + mw, dy + 16);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
        ctx.lineWidth = 1.25;
        ctx.stroke();

        // Etched vertical void rune spine
        ctx.strokeStyle = Math.abs(mxOff) < 100 ? 'rgba(240, 171, 252, 0.85)' : 'rgba(192, 132, 252, 0.75)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(mx, dy + 10);
        ctx.lineTo(mx, dy + 16 - mh * 0.72);
        ctx.stroke();
      }

      // Draped heavy obsidian chains on left and right sides
      for (const side of [-1, 1] as const) {
        const cx0 = dx + side * 48;
        const cx1 = dx + side * 142;
        const cyTop = dy - 56;
        const cyLow = dy + 4;
        ctx.strokeStyle = '#1e1038';
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(cx0, cyTop);
        ctx.quadraticCurveTo(dx + side * 96, dy - 6, cx1, cyLow);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(216, 180, 254, 0.82)';
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(cx0, cyTop);
        ctx.quadraticCurveTo(dx + side * 96, dy - 6, cx1, cyLow);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Double glowing purple floor rune circles
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.88)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 14, radius * 0.96, 30, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(232, 121, 249, 0.66)';
      ctx.setLineDash([8, 5]);
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.ellipse(dx, dy + 14, radius * 0.78, 22, 0, this.worldTime * 0.85, this.worldTime * 0.85 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Orbiting arcane sigil nodes along floor perimeter (pure purple/magenta)
      for (let i = 0; i < 6; i++) {
        const na = -this.worldTime * 1.05 + (i * Math.PI) / 3;
        const nx = dx + Math.cos(na) * (radius * 0.92);
        const ny = dy + 14 + Math.sin(na) * 26;
        ctx.fillStyle = i % 2 === 0 ? '#e879f9' : '#a855f7';
        ctx.beginPath();
        ctx.moveTo(nx, ny - 4);
        ctx.lineTo(nx + 4, ny);
        ctx.lineTo(nx, ny + 4);
        ctx.lineTo(nx - 4, ny);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    if (this.arenaMode) {
      this.renderArenaRivalHD(ctx);
    }
    this.renderPlayerHD(ctx);
    this.renderProjectilesHD(ctx);
    this.renderMagicFxHD(ctx);
    renderCombatBeamsHD(ctx, this.combatBeams, this.worldTime);
    this.renderParticlesHD(ctx);
    this.renderFloatingTextsHD(ctx);

    if (this.burstRing) {
      const isHellRing = (this.level.phase ?? 1) === 2;
      const ringAlpha = Math.max(0, Math.min(1, this.burstRing.alpha));
      const ringSpectrum = isHellRing
        ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc']
        : ['#ffffff', '#67e8f9', '#fde047', '#e879f9'];
      ctx.save();
      ctx.globalCompositeOperation = isHellRing ? 'source-over' : 'lighter';
      ctx.globalAlpha = ringAlpha;
      for (let i = 0; i < 8; i++) {
        const ang = (Math.PI * 2 * i) / 8 + this.worldTime * 2.5;
        const rCol = ringSpectrum[i % ringSpectrum.length];
        ctx.strokeStyle = rCol;
        ctx.lineWidth = 2.1;
        ctx.beginPath();
        ctx.moveTo(
          this.burstRing.x + Math.cos(ang) * (this.burstRing.radius * 0.25),
          this.burstRing.y + Math.sin(ang) * (this.burstRing.radius * 0.25)
        );
        const tipX = this.burstRing.x + Math.cos(ang) * (this.burstRing.radius * 1.18);
        const tipY = this.burstRing.y + Math.sin(ang) * (this.burstRing.radius * 1.18);
        ctx.lineTo(tipX, tipY);
        ctx.stroke();

        // Crisp 4-point diamond flare at each radial ray tip
        ctx.fillStyle = ringSpectrum[(i + 1) % ringSpectrum.length];
        const ds = 2.4 * ringAlpha;
        ctx.beginPath();
        ctx.moveTo(tipX, tipY - ds);
        ctx.lineTo(tipX + ds, tipY);
        ctx.lineTo(tipX, tipY + ds);
        ctx.lineTo(tipX - ds, tipY);
        ctx.closePath();
        ctx.fill();
      }
      if (isHellRing) {
        // Angular octagonal shockwave in Phase 2 Hell (zero circular halo rings / zero #ffffff)
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 3.0;
        ctx.beginPath();
        for (let k = 0; k < 8; k++) {
          const ka = (k * Math.PI) / 4 + this.worldTime * 1.6;
          const kr = this.burstRing.radius * (k % 2 === 0 ? 1.06 : 0.88);
          const kx = this.burstRing.x + Math.cos(ka) * kr;
          const ky = this.burstRing.y + Math.sin(ka) * kr * 0.82;
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = '#c084fc';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const ka = (k * Math.PI) / 2 - this.worldTime * 2.4;
          const kx = this.burstRing.x + Math.cos(ka) * (this.burstRing.radius * 0.78);
          const ky = this.burstRing.y + Math.sin(ka) * (this.burstRing.radius * 0.64);
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        for (let k = 0; k < 4; k++) {
          const ka = Math.PI / 4 + (k * Math.PI) / 2 + this.worldTime * 2.0;
          const kx = this.burstRing.x + Math.cos(ka) * (this.burstRing.radius * 0.52);
          const ky = this.burstRing.y + Math.sin(ka) * (this.burstRing.radius * 0.44);
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(this.burstRing.x, this.burstRing.y, this.burstRing.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 1.9;
        ctx.beginPath();
        ctx.arc(this.burstRing.x, this.burstRing.y, this.burstRing.radius * 0.78, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(this.burstRing.x, this.burstRing.y, this.burstRing.radius * 0.56, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.restore();

    // Foreground depth framing silhouettes near viewport edges
    ctx.save();
    ctx.scale(RENDER_SCALE, RENDER_SCALE);
    this.renderForegroundHD(ctx, pal);
    ctx.restore();

    // Full-resolution Phase-Matched Post-Processing Shader Pass (god-rays, mist/heat-haze, action rim glow, vignette)
    const playerScreenX = (this.player.x + this.player.w * 0.5 - this.camX) * RENDER_SCALE;
    const playerScreenY = (this.player.y + this.player.h * 0.5 - this.camY) * RENDER_SCALE;
    const combatPulse = Math.max(
      this.player.swordSlashTimer > 0 ? 1 : 0,
      this.player.castAnimTimer > 0 ? 0.9 : 0,
      this.player.dashTimer > 0 ? 0.75 : 0,
      this.burstRing?.alpha ?? 0
    );
    renderWorldPostShader(
      ctx,
      this.level.theme,
      this.level.phase ?? 1,
      targetW,
      targetH,
      this.worldTime,
      this.camX,
      playerScreenX,
      playerScreenY,
      combatPulse
    );

    // Shadow Race Passive: Void Sense directional edge radar chevrons for off-screen threats
    if (this.getRaceProfile().voidSenseActive) {
      const threats: { x: number; y: number; isBoss: boolean }[] = [];
      for (const e of this.enemies) {
        if (!e.dead && e.animState !== 'death') {
          threats.push({ x: e.x + e.w / 2, y: e.y + e.h / 2, isBoss: false });
        }
      }
      if (this.boss && !this.boss.defeated && !this.boss.dying) {
        threats.push({ x: this.boss.x + this.boss.w / 2, y: this.boss.y + this.boss.h / 2, isBoss: true });
      }
      ctx.save();
      for (const th of threats) {
        const sx = (th.x - this.camX) * RENDER_SCALE;
        const sy = (th.y - this.camY) * RENDER_SCALE;
        if (sx >= 14 && sx <= targetW - 14 && sy >= 14 && sy <= targetH - 14) continue;
        const clampedX = Math.max(18, Math.min(targetW - 18, sx));
        const clampedY = Math.max(24, Math.min(targetH - 24, sy));
        const ang = Math.atan2(sy - playerScreenY, sx - playerScreenX);
        const pulse = 0.65 + 0.35 * Math.sin(this.worldTime * 8);
        ctx.save();
        ctx.translate(clampedX, clampedY);
        ctx.rotate(ang);
        ctx.globalAlpha = pulse;
        ctx.fillStyle = th.isBoss ? '#f43f5e' : '#c084fc';
        ctx.strokeStyle = '#67e8f9';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-5, -5.5);
        ctx.lineTo(-2.5, 0);
        ctx.lineTo(-5, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  private renderMainMenuVista(ctx: CanvasRenderingContext2D): void {
    if (this.menuPhase === 2) {
      this.renderHellMainMenuVista(ctx);
      return;
    }
    const W = NATIVE_W; // 960 design space (rendered at 1920x1080 Full HD)
    const H = NATIVE_H; // 540 design space
    const HORIZON_Y = 432;
    const t = this.worldTime;
    const px = this.menuMouseX;
    const py = this.menuMouseY;
    const focusGlow = this.menuFocusIndex === 1 ? 1.15 : this.menuFocusIndex === 2 ? 0.9 : 1.0;

    ctx.save();
    ctx.scale(1.5, 1.5);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    // 1. Epic Vibrant Twilight-to-Sunburst Sky Gradient
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 6);
    sky.addColorStop(0, '#190829');
    sky.addColorStop(0.18, '#4a1444');
    sky.addColorStop(0.42, '#b92b4f');
    sky.addColorStop(0.66, '#f26b38');
    sky.addColorStop(0.86, '#fbb03b');
    sky.addColorStop(1, '#fef08a');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 8);

    // Flowing Living Aether Aurora Ribbons across the Upper Sky
    ctx.save();
    ctx.translate(-px * 4, -py * 2.5);
    ctx.globalCompositeOperation = 'lighter';
    for (let rib = 0; rib < 3; rib++) {
      const aGrad = ctx.createLinearGradient(0, 26 + rib * 24, W * 0.72, 128 + rib * 26);
      if (rib === 0) {
        aGrad.addColorStop(0, 'rgba(34, 211, 238, 0.22)');
        aGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.14)');
        aGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
      } else if (rib === 1) {
        aGrad.addColorStop(0, 'rgba(168, 85, 247, 0.16)');
        aGrad.addColorStop(0.55, 'rgba(244, 114, 182, 0.14)');
        aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        aGrad.addColorStop(0, 'rgba(103, 232, 249, 0.12)');
        aGrad.addColorStop(0.5, 'rgba(253, 224, 71, 0.08)');
        aGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }
      ctx.fillStyle = aGrad;
      ctx.beginPath();
      ctx.moveTo(-20, 42 + rib * 22);
      for (let x = -20; x <= W * 0.85; x += 40) {
        const wy =
          38 +
          rib * 24 +
          Math.sin(x * 0.011 + t * (0.75 + rib * 0.2) + rib * 1.4) * 18 +
          Math.cos(x * 0.02 - t * 0.5) * 7;
        ctx.lineTo(x, wy);
      }
      for (let x = W * 0.85; x >= -20; x -= 40) {
        const wy =
          74 +
          rib * 28 +
          Math.sin(x * 0.011 + t * (0.75 + rib * 0.2) + rib * 1.4 + 0.6) * 20;
        ctx.lineTo(x, wy);
      }
      ctx.closePath();
      ctx.fill();
    }

    // Distant Shooting Stars / Falling Aether Meteors streaking across twilight
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const cycle = (t * (0.28 + sIdx * 0.09) + sIdx * 0.37) % 1;
      if (cycle < 0.22) {
        const prog = cycle / 0.22;
        const startX = 160 + sIdx * 240;
        const startY = 18 + sIdx * 22;
        const mx = startX + prog * 175;
        const my = startY + prog * 76;
        const tailLen = 46 * Math.sin(prog * Math.PI);
        const sGrad = ctx.createLinearGradient(mx - tailLen, my - tailLen * 0.43, mx, my);
        sGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        sGrad.addColorStop(0.6, 'rgba(103, 232, 249, 0.55)');
        sGrad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
        ctx.strokeStyle = sGrad;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(mx - tailLen, my - tailLen * 0.43);
        ctx.lineTo(mx, my);
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(mx, my, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Crisp smooth twinkling twilight stars
    ctx.save();
    ctx.translate(-px * 5, -py * 3);
    for (let i = 0; i < 46; i++) {
      const sx = (i * 113 + 37) % W;
      const sy = (i * 41 + 13) % 175;
      const tw = 0.35 + 0.65 * Math.sin(t * 2.4 + i * 1.4);
      const r = i % 5 === 0 ? 1.65 : 0.95;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(165, 243, 252, ${tw * 0.88})`
          : `rgba(254, 249, 195, ${tw * 0.82})`;
      ctx.beginPath();
      ctx.arc(sx, sy, r, 0, Math.PI * 2);
      ctx.fill();
      if (i % 7 === 0) {
        const starHalo = ctx.createRadialGradient(sx, sy, 0.4, sx, sy, 4.6);
        starHalo.addColorStop(0, `rgba(224, 242, 254, ${tw * 0.72})`);
        starHalo.addColorStop(1, 'rgba(224, 242, 254, 0)');
        ctx.fillStyle = starHalo;
        ctx.beginPath();
        ctx.arc(sx, sy, 4.6, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();

    // Radiant golden solar bloom & Monumental Rotating Arcane Seal behind the Citadel
    const sunX = 584 - px * 6;
    const sunY = 406 - py * 3;
    const sunBloom = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 510);
    sunBloom.addColorStop(0, 'rgba(255, 255, 244, 0.98)');
    sunBloom.addColorStop(0.16, 'rgba(254, 240, 138, 0.82)');
    sunBloom.addColorStop(0.42, 'rgba(251, 146, 60, 0.44)');
    sunBloom.addColorStop(0.72, 'rgba(244, 63, 94, 0.18)');
    sunBloom.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sunBloom;
    ctx.fillRect(0, 0, W, HORIZON_Y + 8);

    // Towering Arcane Celestial Aether Mandala Rings rising behind Citadel
    const sealX = 588 - px * 8;
    const sealY = 230 - py * 4;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sealX, sealY);
    const sealHalo = ctx.createRadialGradient(0, 0, 20, 0, 0, 185);
    sealHalo.addColorStop(0, `rgba(56, 189, 248, ${0.18 * focusGlow})`);
    sealHalo.addColorStop(0.5, `rgba(253, 224, 71, ${0.09 * focusGlow})`);
    sealHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = sealHalo;
    ctx.beginPath();
    ctx.arc(0, 0, 185, 0, Math.PI * 2);
    ctx.fill();

    // Outer rotating runic ring
    ctx.save();
    ctx.rotate(t * 0.12);
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.26 * focusGlow})`;
    ctx.lineWidth = 1.4;
    ctx.setLineDash([14, 8]);
    ctx.beginPath();
    ctx.arc(0, 0, 152, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    for (let g = 0; g < 12; g++) {
      const ang = (Math.PI * 2 * g) / 12;
      const gx = Math.cos(ang) * 152;
      const gy = Math.sin(ang) * 152;
      ctx.fillStyle = g % 2 === 0 ? 'rgba(165, 243, 252, 0.45)' : 'rgba(254, 240, 138, 0.42)';
      ctx.save();
      ctx.translate(gx, gy);
      ctx.rotate(ang);
      ctx.fillRect(-3, -3, 6, 6);
      ctx.restore();
    }
    ctx.restore();

    // Inner counter-rotating golden ring & octagram
    ctx.save();
    ctx.rotate(-t * 0.18);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 114, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.2)';
    ctx.strokeRect(-78, -78, 156, 156);
    ctx.rotate(Math.PI / 4);
    ctx.strokeRect(-78, -78, 156, 156);
    ctx.restore();
    ctx.restore();

    // Distant Layered Atmospheric Mountain Ridges across Sunset Horizon (gives genuine multi-mile depth)
    ctx.save();
    ctx.translate(-px * 7, -py * 3.5);
    const farMtnGrad = ctx.createLinearGradient(0, 260, 0, HORIZON_Y);
    farMtnGrad.addColorStop(0, 'rgba(98, 28, 66, 0.56)');
    farMtnGrad.addColorStop(0.65, 'rgba(138, 42, 72, 0.42)');
    farMtnGrad.addColorStop(1, 'rgba(251, 146, 60, 0.16)');
    ctx.fillStyle = farMtnGrad;
    ctx.beginPath();
    ctx.moveTo(-60, HORIZON_Y);
    ctx.lineTo(-40, 342);
    ctx.lineTo(75, 306);
    ctx.lineTo(175, 348);
    ctx.lineTo(285, 294);
    ctx.lineTo(395, 336);
    ctx.lineTo(485, 312);
    ctx.lineTo(595, 355);
    ctx.lineTo(725, 292);
    ctx.lineTo(860, 338);
    ctx.lineTo(W + 60, 310);
    ctx.lineTo(W + 60, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // Soft dusk mist veil separating mountain peaks from midground sanctuary
    const mtnMist = ctx.createLinearGradient(0, 345, 0, HORIZON_Y);
    mtnMist.addColorStop(0, 'rgba(253, 186, 116, 0)');
    mtnMist.addColorStop(1, 'rgba(254, 215, 170, 0.28)');
    ctx.fillStyle = mtnMist;
    ctx.fillRect(-60, 345, W + 120, HORIZON_Y - 345);
    ctx.restore();

    // Begin mid-sky cloud parallax group
    ctx.save();
    ctx.translate(-px * 10, -py * 5);

    // 2. Silky Sculpted Multi-Tier Sunset Clouds (smooth Bezier domes + soft gradients)
    const drawSmoothCloud = (cx: number, cy: number, scale: number, tint: 'far' | 'mid') => {
      const s = scale;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(s, s);

      const puffs = [
        { x: -34, y: 12, r: 24 },
        { x: -6, y: -4, r: 34 },
        { x: 34, y: -14, r: 42 },
        { x: 76, y: 0, r: 32 },
        { x: 108, y: 14, r: 22 },
      ];

      // Main sculpted silhouette path
      ctx.beginPath();
      ctx.moveTo(-58, 34);
      for (const pf of puffs) {
        ctx.arc(pf.x, pf.y, pf.r, Math.PI * 0.92, Math.PI * 2.08, false);
      }
      ctx.lineTo(132, 34);
      ctx.quadraticCurveTo(36, 40, -58, 34);
      ctx.closePath();

      const cGrad = ctx.createLinearGradient(0, -56, 0, 40);
      if (tint === 'far') {
        cGrad.addColorStop(0, '#fef08a');
        cGrad.addColorStop(0.24, '#fbbf24');
        cGrad.addColorStop(0.58, '#e25c47');
        cGrad.addColorStop(1, '#9d2c52');
      } else {
        cGrad.addColorStop(0, '#fef9c3');
        cGrad.addColorStop(0.22, '#fdba38');
        cGrad.addColorStop(0.58, '#f0713f');
        cGrad.addColorStop(1, '#be394c');
      }
      ctx.fillStyle = cGrad;
      ctx.fill();

      // Sunlit golden rim highlight along upper cloud billows
      ctx.strokeStyle = tint === 'far' ? 'rgba(254, 249, 195, 0.72)' : 'rgba(255, 253, 232, 0.8)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(34, -14, 41, Math.PI * 1.15, Math.PI * 1.88, false);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-6, -4, 33, Math.PI * 1.15, Math.PI * 1.72, false);
      ctx.stroke();

      // Warm underbelly ambient bounce
      ctx.fillStyle = tint === 'far' ? 'rgba(254, 215, 170, 0.22)' : 'rgba(254, 240, 138, 0.28)';
      ctx.beginPath();
      ctx.ellipse(38, 29, 76, 5.5, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    };

    const farCloudDefs = [
      { bx: 40, y: 246, s: 1.08 },
      { bx: 245, y: 190, s: 1.26 },
      { bx: 480, y: 132, s: 1.32 },
      { bx: 740, y: 184, s: 1.14 },
      { bx: 990, y: 234, s: 1.02 },
    ];
    ctx.save();
    ctx.globalAlpha = 0.68;
    for (const fc of farCloudDefs) {
      const cx = (((fc.bx - t * 4.5) % 1200) + 1200) % 1200 - 150;
      drawSmoothCloud(cx, fc.y, fc.s, 'far');
    }
    ctx.globalAlpha = 0.54;
    const midCloudDefs = [
      { bx: 120, y: 316, s: 0.88 },
      { bx: 392, y: 262, s: 0.92 },
      { bx: 842, y: 254, s: 0.96 },
    ];
    for (const mc of midCloudDefs) {
      const cx = (((mc.bx - t * 8.4) % 1160) + 1160) % 1160 - 120;
      drawSmoothCloud(cx, mc.y, mc.s, 'mid');
    }
    ctx.restore();

    // 3. Soft Laterally-Feathered Volumetric Sunset & Aether God Rays (zero hard polygon lines!)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const rayConfigs = [
      { cx: 340, ang: 0.34, halfW: 68, len: 520, tint: 'gold', phase: 0.0 },
      { cx: 475, ang: 0.29, halfW: 54, len: 500, tint: 'aether', phase: 1.3 },
      { cx: 612, ang: 0.24, halfW: 86, len: 510, tint: 'gold', phase: 2.5 },
      { cx: 748, ang: 0.19, halfW: 64, len: 490, tint: 'aether', phase: 3.7 },
      { cx: 876, ang: 0.15, halfW: 78, len: 480, tint: 'gold', phase: 4.9 },
    ];
    for (let i = 0; i < rayConfigs.length; i++) {
      const rc = rayConfigs[i];
      const sway = Math.sin(t * 0.42 + rc.phase) * 0.028;
      const shimmer = 0.72 + 0.28 * Math.sin(t * 0.85 + rc.phase * 1.4);
      ctx.save();
      ctx.translate(rc.cx + Math.sin(t * 0.32 + i) * 10, -30);
      ctx.rotate(rc.ang + sway);

      // Transverse bell-curve gradient across X so edges dissolve seamlessly into atmospheric haze
      const latGrad = ctx.createLinearGradient(-rc.halfW * 1.45, 0, rc.halfW * 1.45, 0);
      if (rc.tint === 'aether') {
        latGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        latGrad.addColorStop(0.26, `rgba(103, 232, 249, ${0.035 * shimmer * focusGlow})`);
        latGrad.addColorStop(0.5, `rgba(224, 242, 254, ${0.095 * shimmer * focusGlow})`);
        latGrad.addColorStop(0.74, `rgba(168, 85, 247, ${0.03 * shimmer * focusGlow})`);
        latGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      } else {
        latGrad.addColorStop(0, 'rgba(251, 146, 60, 0)');
        latGrad.addColorStop(0.24, `rgba(251, 146, 60, ${0.045 * shimmer * focusGlow})`);
        latGrad.addColorStop(0.5, `rgba(254, 249, 195, ${0.125 * shimmer * focusGlow})`);
        latGrad.addColorStop(0.76, `rgba(251, 191, 36, ${0.045 * shimmer * focusGlow})`);
        latGrad.addColorStop(1, 'rgba(251, 146, 60, 0)');
      }
      ctx.fillStyle = latGrad;
      ctx.beginPath();
      ctx.moveTo(-rc.halfW * 0.72, 0);
      ctx.lineTo(rc.halfW * 0.72, 0);
      ctx.lineTo(rc.halfW * 1.5, rc.len);
      ctx.lineTo(-rc.halfW * 1.5, rc.len);
      ctx.closePath();
      ctx.fill();

      // Soft warm bloom at the upper shaft base to melt horizon transition
      const shaftFade = ctx.createRadialGradient(0, rc.len * 0.42, 4, 0, rc.len * 0.42, rc.halfW * 1.8);
      shaftFade.addColorStop(0, rc.tint === 'aether' ? `rgba(103, 232, 249, ${0.045 * shimmer})` : `rgba(254, 240, 138, ${0.06 * shimmer})`);
      shaftFade.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = shaftFade;
      ctx.beginPath();
      ctx.arc(0, rc.len * 0.42, rc.halfW * 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating sunlit dust motes & golden embers drifting gently inside the light shafts
    for (let m = 0; m < 26; m++) {
      const cycle = ((t * (0.08 + (m % 4) * 0.025) + m * 0.17) % 1);
      const mx = 420 + ((m * 97) % 520) + Math.sin(t * 0.9 + m * 1.8) * 14;
      const my = 340 - cycle * 310;
      const mAlpha = Math.sin(cycle * Math.PI) * (0.45 + 0.35 * Math.sin(t * 3 + m));
      ctx.fillStyle = m % 3 === 0 ? `rgba(165, 243, 252, ${mAlpha})` : `rgba(254, 249, 195, ${mAlpha})`;
      ctx.beginPath();
      ctx.arc(mx, my, m % 5 === 0 ? 1.8 : 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // 4. Floating Sky Sanctuary Island (Smooth Faceted Crag, Arched Temple, Crystal Spire & Waterfall)
    const islY = 138 + Math.sin(t * 1.45) * 5.5;
    const islX = 358;

    // Faceted rock under-crag
    const cragGrad = ctx.createLinearGradient(islX, islY, islX + 110, islY + 60);
    cragGrad.addColorStop(0, '#3a1637');
    cragGrad.addColorStop(0.55, '#59234b');
    cragGrad.addColorStop(1, '#7a3351');
    ctx.fillStyle = cragGrad;
    ctx.beginPath();
    ctx.moveTo(islX - 2, islY + 6);
    ctx.lineTo(islX + 112, islY + 6);
    ctx.lineTo(islX + 94, islY + 32);
    ctx.lineTo(islX + 70, islY + 46);
    ctx.lineTo(islX + 54, islY + 60);
    ctx.lineTo(islX + 34, islY + 42);
    ctx.lineTo(islX + 14, islY + 26);
    ctx.closePath();
    ctx.fill();

    // Lit right cliff facet
    ctx.fillStyle = '#8b3b55';
    ctx.beginPath();
    ctx.moveTo(islX + 56, islY + 8);
    ctx.lineTo(islX + 110, islY + 8);
    ctx.lineTo(islX + 92, islY + 32);
    ctx.lineTo(islX + 54, islY + 58);
    ctx.lineTo(islX + 60, islY + 28);
    ctx.closePath();
    ctx.fill();

    // Curved sunlit grass/stone cap on floating island
    ctx.fillStyle = '#5c263e';
    ctx.beginPath();
    ctx.roundRect(islX - 4, islY + 1, 118, 9, 4);
    ctx.fill();
    const islRim = ctx.createLinearGradient(islX, islY, islX + 110, islY);
    islRim.addColorStop(0, '#fb923c');
    islRim.addColorStop(0.5, '#fde047');
    islRim.addColorStop(1, '#fef9c3');
    ctx.fillStyle = islRim;
    ctx.beginPath();
    ctx.roundRect(islX - 2, islY, 114, 3.5, 2);
    ctx.fill();

    // Ruined stone archway atop floating island
    ctx.fillStyle = '#3b1838';
    ctx.fillRect(islX + 22, islY - 26, 9, 27);
    ctx.fillRect(islX + 49, islY - 30, 9, 31);
    ctx.beginPath();
    ctx.moveTo(islX + 19, islY - 26);
    ctx.lineTo(islX + 61, islY - 26);
    ctx.lineTo(islX + 58, islY - 36);
    ctx.lineTo(islX + 22, islY - 36);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(islX + 55, islY - 35, 3, 35);

    // Faceted Glowing Cyan Aether Crystal Spire
    const crystGrad = ctx.createLinearGradient(islX + 74, islY - 34, islX + 90, islY);
    crystGrad.addColorStop(0, '#e0f2fe');
    crystGrad.addColorStop(0.45, '#22d3ee');
    crystGrad.addColorStop(1, '#0e7490');
    ctx.fillStyle = crystGrad;
    ctx.beginPath();
    ctx.moveTo(islX + 82, islY - 36);
    ctx.lineTo(islX + 91, islY - 16);
    ctx.lineTo(islX + 88, islY + 1);
    ctx.lineTo(islX + 75, islY + 1);
    ctx.lineTo(islX + 73, islY - 14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.moveTo(islX + 82, islY - 35);
    ctx.lineTo(islX + 85, islY - 14);
    ctx.lineTo(islX + 80, islY - 10);
    ctx.closePath();
    ctx.fill();

    // Silky cascading Aether waterfall & mist off island lip
    const wfGrad = ctx.createLinearGradient(islX + 14, islY + 4, islX + 14, islY + 72);
    wfGrad.addColorStop(0, 'rgba(224, 242, 254, 0.92)');
    wfGrad.addColorStop(0.45, 'rgba(56, 189, 248, 0.72)');
    wfGrad.addColorStop(1, 'rgba(103, 232, 249, 0)');
    ctx.fillStyle = wfGrad;
    ctx.beginPath();
    ctx.moveTo(islX + 12, islY + 4);
    ctx.quadraticCurveTo(islX + 19, islY + 6, islX + 17, islY + 70 + Math.sin(t * 5) * 4);
    ctx.lineTo(islX + 12, islY + 68 + Math.cos(t * 4) * 3);
    ctx.closePath();
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    // Feathered Vertical Harmonic Aether Pillar beam rising from sanctuary crystal (zero hard edge!)
    const beamX = islX + 82;
    const pillarW = 20 + Math.sin(t * 2.8) * 3.5;
    const pillarGrad = ctx.createLinearGradient(beamX - pillarW * 1.4, 0, beamX + pillarW * 1.4, 0);
    pillarGrad.addColorStop(0, 'rgba(34, 211, 238, 0)');
    pillarGrad.addColorStop(0.3, 'rgba(56, 189, 248, 0.14)');
    pillarGrad.addColorStop(0.5, 'rgba(224, 242, 254, 0.34)');
    pillarGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.14)');
    pillarGrad.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = pillarGrad;
    ctx.beginPath();
    ctx.moveTo(beamX - pillarW * 0.7, islY - 16);
    ctx.lineTo(beamX + pillarW * 0.7, islY - 16);
    ctx.lineTo(beamX + pillarW * 1.5, 0);
    ctx.lineTo(beamX - pillarW * 1.5, 0);
    ctx.closePath();
    ctx.fill();

    const islGlow = ctx.createRadialGradient(islX + 82, islY - 18, 2, islX + 82, islY - 18, 48);
    islGlow.addColorStop(0, 'rgba(34, 211, 238, 0.78)');
    islGlow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = islGlow;
    ctx.beginPath();
    ctx.arc(islX + 82, islY - 18, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Orbiting miniature levitating crystal rock shards around the Sky Sanctuary
    const shardSpecs = [
      { ox: -28, oy: 18, spd: 2.1, w: 14, h: 16 },
      { ox: 128, oy: -4, spd: 1.7, w: 12, h: 18 },
      { ox: 46, oy: 74, spd: 2.5, w: 10, h: 12 },
    ];
    for (let s = 0; s < shardSpecs.length; s++) {
      const sh = shardSpecs[s];
      const sx = islX + sh.ox;
      const sy = islY + sh.oy + Math.sin(t * sh.spd + s * 2.1) * 6;
      ctx.fillStyle = '#481b3b';
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + sh.w, sy + 2);
      ctx.lineTo(sx + sh.w * 0.6, sy + sh.h);
      ctx.lineTo(sx + sh.w * 0.15, sy + sh.h * 0.65);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#67e8f9';
      ctx.beginPath();
      ctx.arc(sx + sh.w * 0.5, sy + sh.h * 0.38, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Close mid-sky cloud/island parallax group and open citadel parallax group
    ctx.restore();
    ctx.save();
    ctx.translate(-px * 15, -py * 7);

    // 5. Monumental 2.5D Citadel Spires Complex (4 Sculpted Gothic Spires, Roofs, Astrolabes & Soft Sunwash)
    const drawGothicOpening = (ox: number, oy: number, ow: number, oh: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy + oh);
      ctx.lineTo(ox, oy + ow * 0.6);
      ctx.quadraticCurveTo(ox + ow * 0.5, oy - ow * 0.25, ox + ow, oy + ow * 0.6);
      ctx.lineTo(ox + ow, oy + oh);
      ctx.closePath();
      ctx.fill();
    };

    // Soft distant citadel curtain wall & arched sky-bridges uniting the 4 spires
    const wallGrad = ctx.createLinearGradient(604, 130, W + 80, 310);
    wallGrad.addColorStop(0, '#6b2a4a');
    wallGrad.addColorStop(0.55, '#4e1d38');
    wallGrad.addColorStop(1, '#311124');
    ctx.fillStyle = wallGrad;
    ctx.beginPath();
    ctx.moveTo(604, 300);
    ctx.lineTo(604, 198);
    ctx.lineTo(985, 165);
    ctx.lineTo(W + 80, 175);
    ctx.lineTo(W + 80, 305);
    ctx.closePath();
    ctx.fill();

    // Sculpted arched flying-buttress sky-bridges spanning gaps between the 4 spires
    const drawSkyBridge = (bx: number, by: number, bw: number) => {
      ctx.fillStyle = '#471a34';
      ctx.fillRect(bx, by, bw, 11);
      ctx.fillStyle = 'rgba(253, 224, 71, 0.26)';
      ctx.fillRect(bx, by, bw, 2.2);
      ctx.fillStyle = '#260d1c';
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + 11);
      ctx.quadraticCurveTo(bx + bw * 0.5, by + 1, bx + bw - 2, by + 11);
      ctx.lineTo(bx + bw - 2, by + 22);
      ctx.lineTo(bx + 2, by + 22);
      ctx.closePath();
      ctx.fill();
    };
    drawSkyBridge(652, 168, 22);
    drawSkyBridge(724, 128, 24);
    drawSkyBridge(806, 112, 24);
    drawSkyBridge(886, 146, 22);

    // Helper: Render a 2.5D tapered Gothic Spire with curved sunlit wrap, pointed roof, lancets & finial crystal
    const drawCitadelSpire = (
      cx: number,
      topY: number,
      botY: number,
      topW: number,
      botW: number,
      roofH: number,
      sunBias: number,
      accentCyan: boolean,
      bannerDir: 1 | -1,
      idx: number
    ) => {
      const hl = topW * 0.5;
      const bl = botW * 0.5;

      // Subtle atmospheric soft sunwash aura behind sunlit left shoulder (eliminates harsh vertical line!)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const spireWash = ctx.createRadialGradient(cx - hl * 0.7, topY + roofH * 0.6, 4, cx - hl * 0.4, topY + (botY - topY) * 0.35, botW * 1.45);
      spireWash.addColorStop(0, `rgba(254, 240, 138, ${0.15 * sunBias * focusGlow})`);
      spireWash.addColorStop(0.5, `rgba(251, 146, 60, ${0.07 * sunBias * focusGlow})`);
      spireWash.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = spireWash;
      ctx.beginPath();
      ctx.ellipse(cx - hl * 0.3, topY + (botY - topY) * 0.35, botW * 1.3, (botY - topY) * 0.55, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Main 2.5D cylindrical/chamfered stone shaft gradient (warm sunlit orange-amber left -> plum -> deep violet right)
      const shaftGrad = ctx.createLinearGradient(cx - bl, 0, cx + bl, 0);
      shaftGrad.addColorStop(0, `rgba(254, 215, 170, ${0.55 + 0.3 * sunBias})`);
      shaftGrad.addColorStop(0.16, '#c2574d');
      shaftGrad.addColorStop(0.44, '#6e2c4b');
      shaftGrad.addColorStop(0.78, '#461a33');
      shaftGrad.addColorStop(1, '#260d1c');
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.moveTo(cx - hl, topY);
      ctx.lineTo(cx + hl, topY);
      ctx.lineTo(cx + bl, botY);
      ctx.lineTo(cx - bl, botY);
      ctx.closePath();
      ctx.fill();

      // Central 2.5D ridge crease & subtle masonry courses
      ctx.strokeStyle = 'rgba(254, 240, 138, 0.16)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - hl * 0.18, topY + 6);
      ctx.lineTo(cx - bl * 0.16, botY - 8);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(28, 10, 22, 0.32)';
      ctx.lineWidth = 0.65;
      ctx.beginPath();
      for (let yy = topY + 18; yy < botY - 10; yy += 13) {
        const frac = (yy - topY) / (botY - topY);
        const hw = hl + (bl - hl) * frac;
        ctx.moveTo(cx - hw + 3, yy);
        ctx.lineTo(cx + hw - 3, yy);
      }
      ctx.stroke();

      // Corbelled stone parapet gallery & glowing belt trim
      const paraW = topW + 10;
      ctx.fillStyle = '#331226';
      ctx.beginPath();
      ctx.roundRect(cx - paraW * 0.5, topY - 4, paraW, 9, 2.5);
      ctx.fill();
      const trimGrad = ctx.createLinearGradient(cx - paraW * 0.5, 0, cx + paraW * 0.5, 0);
      trimGrad.addColorStop(0, '#fef08a');
      trimGrad.addColorStop(0.35, '#fb923c');
      trimGrad.addColorStop(1, '#4a1b34');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(cx - paraW * 0.5 + 1, topY - 4, paraW - 2, 2.2);

      // Crenellated miniature corner turrets flanking parapet
      for (const side of [-1, 1]) {
        const tx = cx + side * (paraW * 0.5 - 3.5);
        ctx.fillStyle = side === -1 ? '#9d3e49' : '#2e1022';
        ctx.fillRect(tx - 3, topY - 12, 6, 9);
        ctx.beginPath();
        ctx.moveTo(tx - 4, topY - 12);
        ctx.lineTo(tx, topY - 21);
        ctx.lineTo(tx + 4, topY - 12);
        ctx.closePath();
        ctx.fill();
      }

      // Steep sculpted Gothic Conical Roof with sunlit edge & architectural ribs
      const roofGrad = ctx.createLinearGradient(cx - paraW * 0.55, topY - roofH, cx + paraW * 0.55, topY);
      roofGrad.addColorStop(0, '#fde68a');
      roofGrad.addColorStop(0.22, '#c84b44');
      roofGrad.addColorStop(0.55, '#591f3d');
      roofGrad.addColorStop(1, '#220b18');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(cx - paraW * 0.54, topY - 3);
      ctx.quadraticCurveTo(cx - paraW * 0.22, topY - roofH * 0.45, cx, topY - roofH);
      ctx.quadraticCurveTo(cx + paraW * 0.22, topY - roofH * 0.45, cx + paraW * 0.54, topY - 3);
      ctx.closePath();
      ctx.fill();

      // Glowing spire needle & floating Aether diamond finial (no cross!)
      const tipY = topY - roofH;
      ctx.fillStyle = accentCyan ? '#67e8f9' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(cx, tipY - 15);
      ctx.lineTo(cx + 3.2, tipY - 7);
      ctx.lineTo(cx, tipY);
      ctx.lineTo(cx - 3.2, tipY - 7);
      ctx.closePath();
      ctx.fill();

      // Pulsing Aether halo around spire diamond + gentle rotating runic ring on tall central spires
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const finPulse = 0.65 + 0.35 * Math.sin(t * 2.8 + idx * 1.4);
      const finHalo = ctx.createRadialGradient(cx, tipY - 7, 1, cx, tipY - 7, 18);
      finHalo.addColorStop(0, accentCyan ? `rgba(103, 232, 249, ${0.72 * finPulse})` : `rgba(254, 240, 138, ${0.72 * finPulse})`);
      finHalo.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = finHalo;
      ctx.beginPath();
      ctx.arc(cx, tipY - 7, 18, 0, Math.PI * 2);
      ctx.fill();

      if (idx === 1 || idx === 2) {
        ctx.translate(cx, tipY - 7);
        ctx.rotate(t * (idx === 1 ? 0.55 : -0.65));
        ctx.strokeStyle = accentCyan ? `rgba(165, 243, 252, ${0.38 * finPulse})` : `rgba(253, 224, 71, ${0.42 * finPulse})`;
        ctx.lineWidth = 1.1;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.ellipse(0, 0, 13, 5.5, 0.25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.restore();

      // Fluttering royal silk pennant from spire crown
      const wave = Math.sin(t * 5.0 + idx * 1.4) * 3.8;
      const bGrad = ctx.createLinearGradient(cx, tipY - 9, cx + bannerDir * 24, tipY - 2);
      bGrad.addColorStop(0, '#fbbf24');
      bGrad.addColorStop(0.55, '#f43f5e');
      bGrad.addColorStop(1, '#9f1239');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(cx, tipY - 10);
      ctx.quadraticCurveTo(cx + bannerDir * 12, tipY - 12 + wave * 0.5, cx + bannerDir * 24, tipY - 8 + wave);
      ctx.lineTo(cx + bannerDir * 19, tipY - 4 + wave * 0.7);
      ctx.quadraticCurveTo(cx + bannerDir * 9, tipY - 6 + wave * 0.3, cx, tipY - 3);
      ctx.closePath();
      ctx.fill();

      // Upper glowing belfry arch + lower stained-glass lancet windows
      const wGlow = 0.66 + 0.34 * Math.sin(t * 3.8 + idx * 1.7);
      ctx.fillStyle = '#180812';
      drawGothicOpening(cx - 5.5, topY + 12, 11, 20);
      ctx.fillStyle = accentCyan ? `rgba(103, 232, 249, ${wGlow})` : `rgba(254, 240, 138, ${wGlow})`;
      drawGothicOpening(cx - 4, topY + 14, 8, 17);

      ctx.fillStyle = '#180812';
      drawGothicOpening(cx - 3.5, topY + 46, 7, 15);
      ctx.fillStyle = !accentCyan ? `rgba(103, 232, 249, ${wGlow * 0.9})` : `rgba(254, 240, 138, ${wGlow * 0.9})`;
      drawGothicOpening(cx - 2.3, topY + 47.5, 4.6, 12.5);
    };

    // Draw the 4 monumental top-right Citadel Spires in depth order (peaks fit majestically below sky top!)
    drawCitadelSpire(628, 146, 290, 44, 54, 46, 0.95, false, 1, 0);
    drawCitadelSpire(698, 92, 265, 50, 62, 56, 1.0, true, 1, 1);
    drawCitadelSpire(780, 74, 245, 54, 66, 62, 0.92, false, -1, 2);
    drawCitadelSpire(862, 110, 265, 48, 60, 52, 0.8, true, 1, 3);

    // Mid-depth rich plum citadel keep & smooth sloped cliff face anchoring the 4 spires
    const keepGrad = ctx.createLinearGradient(584, 155, W + 80, 404);
    keepGrad.addColorStop(0, '#5a2645');
    keepGrad.addColorStop(1, '#311124');
    ctx.fillStyle = keepGrad;
    ctx.beginPath();
    ctx.moveTo(584, 348);
    ctx.lineTo(616, 268);
    ctx.lineTo(662, 224);
    ctx.lineTo(706, 168);
    ctx.lineTo(776, 172);
    ctx.lineTo(838, 136);
    ctx.lineTo(920, 154);
    ctx.lineTo(W + 80, 180);
    ctx.lineTo(W + 80, 404);
    ctx.closePath();
    ctx.fill();

    // Soft sunlit cliff/terrace rim glow + drifting translucent golden mist veil wrapping lower towers
    const terraceRim = ctx.createLinearGradient(618, 220, 840, 140);
    terraceRim.addColorStop(0, 'rgba(251, 146, 60, 0.65)');
    terraceRim.addColorStop(0.55, 'rgba(253, 224, 71, 0.85)');
    terraceRim.addColorStop(1, 'rgba(254, 249, 195, 0.5)');
    ctx.fillStyle = terraceRim;
    ctx.beginPath();
    ctx.roundRect(834, 134, 42, 3, 1.5);
    ctx.roundRect(704, 167, 34, 3, 1.5);
    ctx.fill();

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const spireMist = ctx.createLinearGradient(580, 150, 960, 235);
    spireMist.addColorStop(0, 'rgba(254, 215, 170, 0.09)');
    spireMist.addColorStop(0.5, 'rgba(253, 186, 116, 0.06)');
    spireMist.addColorStop(1, 'rgba(103, 232, 249, 0.05)');
    ctx.fillStyle = spireMist;
    const mistSway = Math.sin(t * 0.45) * 18;
    ctx.beginPath();
    ctx.ellipse(760 + mistSway, 186, 175, 22, -0.06, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Swinging chained glowing Aether lantern beneath sky-bridge
    const bridgeCageSway = Math.sin(t * 2.1) * 4;
    ctx.strokeStyle = '#361527';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(736, 138);
    ctx.quadraticCurveTo(736 + bridgeCageSway * 0.4, 156, 736 + bridgeCageSway, 174);
    ctx.stroke();
    ctx.fillStyle = '#26111b';
    ctx.beginPath();
    ctx.roundRect(730 + bridgeCageSway, 174, 12, 16, 3);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(736 + bridgeCageSway, 182, 4.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(736 + bridgeCageSway, 182, 1.9, 0, Math.PI * 2);
    ctx.fill();

    // Warm pulsing gothic keep windows
    const towerWindows = [
      { x: 642, y: 248, cyan: false },
      { x: 688, y: 204, cyan: true },
      { x: 750, y: 196, cyan: false },
      { x: 812, y: 184, cyan: false },
      { x: 874, y: 196, cyan: true },
      { x: 924, y: 182, cyan: false },
    ];
    for (let i = 0; i < towerWindows.length; i++) {
      const tw = towerWindows[i];
      const glow = 0.62 + 0.38 * Math.sin(t * 4.4 + i * 1.9);
      ctx.fillStyle = tw.cyan
        ? `rgba(103, 232, 249, ${glow})`
        : `rgba(254, 240, 138, ${glow})`;
      drawGothicOpening(tw.x - 2, tw.y - 2, 4.5, 9);
    }

    // 6. Right Timber Harbor Village, Gabled Roofs & Docks (x = 815..W+80)
    ctx.fillStyle = '#6c2438';
    ctx.fillRect(820, 346, 220, 86);
    ctx.beginPath();
    ctx.moveTo(836, 350);
    ctx.lineTo(836, 312);
    ctx.lineTo(855, 290);
    ctx.lineTo(874, 312);
    ctx.lineTo(874, 350);
    ctx.moveTo(876, 350);
    ctx.lineTo(876, 300);
    ctx.lineTo(899, 274);
    ctx.lineTo(924, 300);
    ctx.lineTo(924, 350);
    ctx.moveTo(926, 366);
    ctx.lineTo(926, 322);
    ctx.lineTo(944, 304);
    ctx.lineTo(1040, 322);
    ctx.lineTo(1040, 366);
    ctx.closePath();
    ctx.fill();

    // Harbor golden roof trims & warm windows
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(836, 312);
    ctx.lineTo(855, 290);
    ctx.moveTo(876, 300);
    ctx.lineTo(899, 274);
    ctx.stroke();

    ctx.fillStyle = '#4e1928';
    ctx.fillRect(822, 394, 218, 4.5);
    for (let px = 816; px < W + 70; px += 18) {
      ctx.fillStyle = '#3b131e';
      ctx.fillRect(px, 394, 4, 38);
    }
    ctx.fillStyle = '#fef08a';
    drawGothicOpening(851, 325, 4.5, 6);
    drawGothicOpening(893, 319, 5.5, 7);

    // 7. Smooth Graceful Soaring Seabirds
    ctx.strokeStyle = '#3b152c';
    ctx.lineWidth = 1.6;
    ctx.lineCap = 'round';
    for (let i = 0; i < 8; i++) {
      const speed = 20 + (i % 3) * 7;
      const bx = (((i * 155 + t * speed) % (W + 80)) - 40);
      const by = 84 + (i % 4) * 32 + Math.sin(t * 2.2 + i * 1.5) * 7;
      const flap = Math.sin(t * 7.5 + i * 2.0) * 4.2;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by - flap * 0.7);
      ctx.quadraticCurveTo(bx - 4, by - 3 - flap * 0.5, bx, by);
      ctx.quadraticCurveTo(bx + 4, by - 3 - flap * 0.5, bx + 9, by - flap * 0.7);
      ctx.stroke();
    }

    // 8. Rocky Coastal Peninsula & Smooth Sea Arch Cavern
    const rockGrad = ctx.createLinearGradient(280, 280, 820, HORIZON_Y);
    rockGrad.addColorStop(0, '#22101f');
    rockGrad.addColorStop(0.55, '#31152a');
    rockGrad.addColorStop(1, '#481d33');
    ctx.fillStyle = rockGrad;
    ctx.beginPath();
    ctx.moveTo(276, HORIZON_Y);
    ctx.lineTo(318, 398);
    ctx.lineTo(374, 354);
    ctx.lineTo(446, 312);
    ctx.lineTo(484, 302);
    ctx.lineTo(568, 296);
    ctx.lineTo(682, 334);
    ctx.lineTo(784, 280);
    ctx.lineTo(798, 290);
    ctx.lineTo(732, 354);
    ctx.lineTo(862, HORIZON_Y);
    ctx.lineTo(652, HORIZON_Y);
    ctx.quadraticCurveTo(646, 388, 622, 368);
    ctx.quadraticCurveTo(584, 344, 548, 366);
    ctx.quadraticCurveTo(516, 386, 508, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // Diagonal smooth faceted rock highlights & sunlit ridge glow
    ctx.fillStyle = '#4a2038';
    ctx.beginPath();
    ctx.moveTo(354, 396);
    ctx.lineTo(426, 344);
    ctx.lineTo(512, 318);
    ctx.lineTo(558, 336);
    ctx.lineTo(486, 362);
    ctx.closePath();
    ctx.fill();

    const ridgeRim = ctx.createLinearGradient(560, 280, 790, 340);
    ridgeRim.addColorStop(0, '#b44332');
    ridgeRim.addColorStop(0.55, '#fb923c');
    ridgeRim.addColorStop(1, '#fef08a');
    ctx.fillStyle = ridgeRim;
    ctx.beginPath();
    ctx.moveTo(560, 296);
    ctx.lineTo(682, 334);
    ctx.lineTo(784, 280);
    ctx.lineTo(794, 287);
    ctx.lineTo(690, 348);
    ctx.lineTo(560, 310);
    ctx.closePath();
    ctx.fill();

    // Inner glowing rim inside the sea arch
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(526, 390);
    ctx.quadraticCurveTo(578, 344, 626, 376);
    ctx.stroke();

    // Tall Tapered Watchtower with Smooth Stone Shaft & Sunlit Shingled Roof
    const twX = 492;
    const twW = 56;
    const twTopY = 186;
    const twBotY = 308;

    const twGrad = ctx.createLinearGradient(twX, 0, twX + twW, 0);
    twGrad.addColorStop(0, '#210f1e');
    twGrad.addColorStop(0.58, '#36182c');
    twGrad.addColorStop(0.84, '#8b3a46');
    twGrad.addColorStop(0.95, '#fb923c');
    twGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = twGrad;
    ctx.beginPath();
    ctx.moveTo(twX + 2, twTopY);
    ctx.lineTo(twX + twW - 2, twTopY);
    ctx.lineTo(twX + twW + 2, twBotY);
    ctx.lineTo(twX - 2, twBotY);
    ctx.closePath();
    ctx.fill();

    // Watchtower parapet & stone belt moldings
    ctx.fillStyle = '#180a14';
    ctx.beginPath();
    ctx.roundRect(twX - 5, twTopY, twW + 10, 7, 2);
    ctx.roundRect(twX - 2, 230, twW + 4, 4.5, 1.5);
    ctx.roundRect(twX - 2, 272, twW + 4, 4.5, 1.5);
    ctx.fill();

    // Belfry arches & pulsing lighthouse beacon window
    for (let ar = 0; ar < 3; ar++) {
      const ax = twX + 10 + ar * 15;
      ctx.fillStyle = '#120810';
      drawGothicOpening(ax, twTopY + 12, 8, 14);
      if (ar === 2) {
        const tPulse = 0.78 + 0.22 * Math.sin(t * 3.6);
        ctx.fillStyle = `rgba(254, 252, 232, ${tPulse})`;
        drawGothicOpening(ax + 1, twTopY + 13, 6, 12);
      }
    }
    ctx.fillStyle = '#fef08a';
    drawGothicOpening(twX + 41, 242, 5, 12);
    drawGothicOpening(twX + 42, 284, 4, 10);

    // Smooth conical watchtower roof with warm sunlit bevel
    const roofGrad = ctx.createLinearGradient(twX - 4, 138, twX + twW + 4, twTopY);
    roofGrad.addColorStop(0, '#241120');
    roofGrad.addColorStop(0.55, '#4c1e34');
    roofGrad.addColorStop(0.84, '#fb923c');
    roofGrad.addColorStop(1, '#fef08a');
    ctx.fillStyle = roofGrad;
    ctx.beginPath();
    ctx.moveTo(twX - 5, twTopY);
    ctx.lineTo(twX + twW / 2, 136);
    ctx.lineTo(twX + twW + 5, twTopY);
    ctx.closePath();
    ctx.fill();
    // Sleek pointed golden-cyan Aether crystal finial spire (no cross)
    const finialX = twX + twW / 2;
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(finialX, 121);
    ctx.lineTo(finialX + 3.2, 130);
    ctx.lineTo(finialX, 137);
    ctx.lineTo(finialX - 3.2, 130);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#67e8f9';
    ctx.beginPath();
    ctx.arc(finialX, 130, 1.4, 0, Math.PI * 2);
    ctx.fill();

    // Radiant watchtower beacon cone & sea arch glow
    const towerPulse = 0.72 + 0.28 * Math.sin(t * 3.6);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bGlow = ctx.createRadialGradient(twX + 44, twTopY + 18, 2, twX + 44, twTopY + 18, 44);
    bGlow.addColorStop(0, `rgba(254, 249, 195, ${0.56 * towerPulse})`);
    bGlow.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = bGlow;
    ctx.beginPath();
    ctx.arc(twX + 44, twTopY + 18, 44, 0, Math.PI * 2);
    ctx.fill();

    const beamSweep = Math.sin(t * 0.7) * 26;
    const beamGrad = ctx.createLinearGradient(twX + 44, twTopY + 18, twX + 280, twTopY + 75 + beamSweep);
    beamGrad.addColorStop(0, `rgba(254, 249, 195, ${0.22 * towerPulse})`);
    beamGrad.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beamGrad;
    ctx.beginPath();
    ctx.moveTo(twX + 44, twTopY + 16);
    ctx.lineTo(twX + 280, twTopY + 52 + beamSweep);
    ctx.lineTo(twX + 280, twTopY + 104 + beamSweep);
    ctx.lineTo(twX + 44, twTopY + 22);
    ctx.closePath();
    ctx.fill();

    const archGlow = ctx.createRadialGradient(578, 410, 10, 578, 406, 114);
    archGlow.addColorStop(0, 'rgba(255, 255, 242, 0.94)');
    archGlow.addColorStop(0.42, 'rgba(253, 224, 71, 0.56)');
    archGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = archGlow;
    ctx.beginPath();
    ctx.arc(578, 406, 114, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 9. Left Cliff Spur + Smooth Cyan Brazier + Hero Kael with Flowing Bezier Cape
    ctx.fillStyle = '#261222';
    ctx.beginPath();
    ctx.moveTo(288, HORIZON_Y);
    ctx.lineTo(306, 404);
    ctx.lineTo(374, 402);
    ctx.lineTo(386, HORIZON_Y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.roundRect(306, 401.5, 68, 3, 1.5);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.roundRect(348, 401.5, 26, 2, 1);
    ctx.fill();

    // Brazier & smooth animated tear-drop flame
    ctx.fillStyle = '#3d1c2e';
    ctx.fillRect(362, 390, 6, 12);
    ctx.fillStyle = '#582842';
    ctx.beginPath();
    ctx.roundRect(359, 387.5, 12, 3.5, 1.5);
    ctx.fill();
    const flameTipY = 376 + Math.sin(t * 9) * 2.5;
    const flameSway = Math.sin(t * 7) * 2.2;
    ctx.fillStyle = '#22d3ee';
    ctx.beginPath();
    ctx.moveTo(361, 388);
    ctx.quadraticCurveTo(360, 381, 365 + flameSway, flameTipY);
    ctx.quadraticCurveTo(370, 381, 369, 388);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(363, 388);
    ctx.quadraticCurveTo(363.5, 383, 365 + flameSway * 0.6, flameTipY + 4);
    ctx.quadraticCurveTo(366.5, 383, 367, 388);
    ctx.closePath();
    ctx.fill();

    // Brazier ground & hero rim bounce illumination
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const brazierAura = ctx.createRadialGradient(365, 383, 2, 365, 383, 46);
    brazierAura.addColorStop(0, 'rgba(34, 211, 238, 0.42)');
    brazierAura.addColorStop(0.45, 'rgba(56, 189, 248, 0.16)');
    brazierAura.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = brazierAura;
    ctx.beginPath();
    ctx.arc(365, 383, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const heroX = 326;
    const heroY = 366;
    const heroFrame = Math.floor(t * 5) % HERO_FRAME_COUNTS.idle;

    // Ground contact shadow + subtle cyan/gold Aether foot aura beneath Kael
    ctx.fillStyle = 'rgba(8, 5, 16, 0.65)';
    ctx.beginPath();
    ctx.ellipse(heroX + 12, 401.5, 14, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Smooth flowing Bezier cape behind Kael
    const capeGrad = ctx.createLinearGradient(heroX + 8, heroY + 12, heroX - 36, heroY + 28);
    capeGrad.addColorStop(0, '#0284c7');
    capeGrad.addColorStop(0.6, '#22d3ee');
    capeGrad.addColorStop(1, '#a5f3fc');
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(heroX + 8, heroY + 12);
    ctx.bezierCurveTo(
      heroX - 10,
      heroY + 10 + Math.sin(t * 5.2) * 3,
      heroX - 24,
      heroY + 22 + Math.cos(t * 5.8) * 3.5,
      heroX - 38,
      heroY + 20 + Math.sin(t * 6.4) * 4
    );
    ctx.quadraticCurveTo(heroX - 20, heroY + 28, heroX + 6, heroY + 22);
    ctx.closePath();
    ctx.fill();

    const heroSpr = getHeroSprite('idle', heroFrame, 1);
    ctx.drawImage(heroSpr, heroX - 8, heroY, 40, 36);

    // Spiraling Cyan & Golden Brazier Embers rising into the twilight sky
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let eIdx = 0; eIdx < 12; eIdx++) {
      const cycle = ((t * 0.72 + eIdx * 0.19) % 1);
      const ex = 365 + Math.sin(cycle * 9 + eIdx * 1.3) * (3 + cycle * 9);
      const ey = 384 - cycle * 64;
      const alpha = (1 - cycle) * 0.85;
      ctx.fillStyle = eIdx % 3 === 0 ? `rgba(254, 240, 138, ${alpha})` : `rgba(34, 211, 238, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ex, ey, 1.3 + (1 - cycle) * 1.1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Animated drifting harbor mist ribbons behind ocean reflections
    ctx.save();
    const mistDrift = Math.sin(t * 0.35) * 28;
    const mistGrad = ctx.createLinearGradient(0, HORIZON_Y - 22, 0, HORIZON_Y + 10);
    mistGrad.addColorStop(0, 'rgba(254, 215, 170, 0)');
    mistGrad.addColorStop(0.45, 'rgba(254, 215, 170, 0.24)');
    mistGrad.addColorStop(1, 'rgba(254, 215, 170, 0)');
    ctx.fillStyle = mistGrad;
    ctx.fillRect(-100 + mistDrift, HORIZON_Y - 22, W + 200, 32);
    ctx.restore();

    // Close citadel parallax & open foreground grass/water parallax
    ctx.restore();
    ctx.save();
    ctx.translate(-px * 22, -py * 9);

    // 10. Smooth Gaff-Rigged Sailing Ship Gliding Across Harbor
    const shipX = 684 + Math.sin(t * 0.32) * 24;
    const shipY = 424 + Math.sin(t * 1.85) * 2.2;
    const tilt = Math.sin(t * 1.65) * 0.032;
    ctx.save();
    ctx.translate(shipX, shipY);
    ctx.rotate(tilt);

    ctx.fillStyle = '#381220';
    ctx.beginPath();
    ctx.moveTo(-44, -8);
    ctx.quadraticCurveTo(-36, 6, -24, 8);
    ctx.lineTo(28, 8);
    ctx.quadraticCurveTo(40, 2, 48, -14);
    ctx.quadraticCurveTo(36, -5, 28, -4);
    ctx.lineTo(-32, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-30, -3);
    ctx.lineTo(32, -3);
    ctx.stroke();

    // Rigging stays & mast
    ctx.strokeStyle = '#3d1522';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(36, -6);
    ctx.lineTo(58, -18);
    ctx.moveTo(0, -68);
    ctx.lineTo(56, -18);
    ctx.moveTo(0, -68);
    ctx.lineTo(-32, -6);
    ctx.moveTo(0, -48);
    ctx.lineTo(-22, -6);
    ctx.stroke();

    ctx.strokeStyle = '#30101b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -68);
    ctx.lineTo(0, -4);
    ctx.moveTo(-22, -48);
    ctx.lineTo(22, -48);
    ctx.stroke();

    const billow = Math.sin(t * 2.4) * 3.0;
    // Fluttering royal pennant & upper topsail so mast silhouette never resembles a bare cross
    ctx.fillStyle = '#f59e0b';
    ctx.beginPath();
    ctx.moveTo(1, -69);
    ctx.quadraticCurveTo(12 + billow * 0.5, -67, 20 + billow, -64);
    ctx.lineTo(1, -61);
    ctx.closePath();
    ctx.fill();

    const topSailGrad = ctx.createLinearGradient(-16, -64, 18, -48);
    topSailGrad.addColorStop(0, '#fb923c');
    topSailGrad.addColorStop(1, '#c2410c');
    ctx.fillStyle = topSailGrad;
    ctx.beginPath();
    ctx.moveTo(0, -64);
    ctx.quadraticCurveTo(14 + billow * 0.6, -56, 20, -49);
    ctx.lineTo(-18, -49);
    ctx.closePath();
    ctx.fill();

    const mainSailGrad = ctx.createLinearGradient(0, -48, 28, -10);
    mainSailGrad.addColorStop(0, '#c2410c');
    mainSailGrad.addColorStop(0.5, '#9f2839');
    mainSailGrad.addColorStop(1, '#6d1d31');
    ctx.fillStyle = mainSailGrad;
    ctx.beginPath();
    ctx.moveTo(2, -48);
    ctx.quadraticCurveTo(28 + billow, -30, 28, -14);
    ctx.lineTo(2, -10);
    ctx.closePath();
    ctx.fill();

    const jibGrad = ctx.createLinearGradient(-26, -46, 0, -10);
    jibGrad.addColorStop(0, '#fb923c');
    jibGrad.addColorStop(1, '#ea580c');
    ctx.fillStyle = jibGrad;
    ctx.beginPath();
    ctx.moveTo(-1, -46);
    ctx.quadraticCurveTo(-24 + billow * 0.6, -28, -26, -12);
    ctx.lineTo(-1, -10);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(2, -60);
    ctx.lineTo(2, -12);
    ctx.stroke();

    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(-36, -10, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 11. Vibrant Sunlit Ocean with Accurate Inverted Reflections & Perspective Wave Shimmer
    ctx.save();
    ctx.beginPath();
    ctx.rect(-80, HORIZON_Y, W + 160, 96);
    ctx.clip();

    const seaGrad = ctx.createLinearGradient(0, HORIZON_Y, 0, 520);
    seaGrad.addColorStop(0, '#9d2b24');
    seaGrad.addColorStop(0.28, '#d94814');
    seaGrad.addColorStop(0.7, '#9c2d1e');
    seaGrad.addColorStop(1, '#3b122a');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(-80, HORIZON_Y, W + 160, 96);

    // Horizon warm sun-path wash aligned under the Sea Arch (x ≈ 578) & right harbor sunlight
    const archSunX = 578 + px * 7;
    const archWaterWash = ctx.createRadialGradient(archSunX, HORIZON_Y + 4, 8, archSunX, HORIZON_Y + 38, 175);
    archWaterWash.addColorStop(0, 'rgba(255, 253, 224, 0.85)');
    archWaterWash.addColorStop(0.32, 'rgba(253, 224, 71, 0.52)');
    archWaterWash.addColorStop(0.75, 'rgba(251, 146, 60, 0.22)');
    archWaterWash.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = archWaterWash;
    ctx.fillRect(-80, HORIZON_Y, W + 160, 92);

    // Subtle cool twilight sky mirror on far left water
    const leftWaterSheen = ctx.createLinearGradient(-80, HORIZON_Y, 310, HORIZON_Y);
    leftWaterSheen.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    leftWaterSheen.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = leftWaterSheen;
    ctx.fillRect(-80, HORIZON_Y, 390, 86);

    // Inverted Reflections of Citadel, Peninsula Arch, Watchtower, Left Cliff & Harbor Village
    // Offset horizontally by +px*7, +py*2 to track exact shoreline alignment during parallax!
    ctx.save();
    ctx.translate(px * 7, py * 2);

    // A) Left Cliff Spur & Hero Kael Silhouette Shadow (x = 288..386)
    ctx.fillStyle = 'rgba(28, 10, 24, 0.48)';
    ctx.beginPath();
    ctx.moveTo(288, HORIZON_Y);
    ctx.lineTo(306, HORIZON_Y + 18);
    ctx.lineTo(374, HORIZON_Y + 20);
    ctx.lineTo(386, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // B) Shimmering Cyan Brazier Reflection Column at x = 365
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let bRow = 0; bRow < 9; bRow++) {
      const ry = HORIZON_Y + 6 + bRow * 4.2;
      const wave = Math.sin(t * 4.2 + bRow * 0.9) * (2.5 + bRow * 0.45);
      const bAlpha = (1 - bRow / 9) * 0.42;
      ctx.fillStyle = `rgba(34, 211, 238, ${bAlpha})`;
      ctx.beginPath();
      ctx.roundRect(357 + wave, ry, 16 - bRow * 0.8, 2.2, 1);
      ctx.fill();
    }
    ctx.restore();

    // C) Rocky Peninsula Inverted Mirror Shadow (left flank 276..508 & right flank 652..862 — keeps Sea Arch OPEN!)
    ctx.fillStyle = 'rgba(32, 10, 26, 0.54)';
    ctx.beginPath();
    // Left flank inverted profile
    ctx.moveTo(276, HORIZON_Y);
    ctx.lineTo(322, HORIZON_Y + 22);
    ctx.lineTo(394, HORIZON_Y + 46);
    ctx.lineTo(484, HORIZON_Y + 66);
    ctx.lineTo(508, HORIZON_Y);
    ctx.closePath();
    // Right flank inverted profile
    ctx.moveTo(652, HORIZON_Y);
    ctx.lineTo(688, HORIZON_Y + 42);
    ctx.lineTo(784, HORIZON_Y + 74);
    ctx.lineTo(862, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // D) Watchtower Tapered Inverted Reflection (cx = 520, spanning x = 492..548)
    ctx.fillStyle = 'rgba(28, 9, 24, 0.56)';
    ctx.beginPath();
    ctx.moveTo(492, HORIZON_Y);
    ctx.lineTo(496, HORIZON_Y + 68);
    ctx.lineTo(520, HORIZON_Y + 90);
    ctx.lineTo(544, HORIZON_Y + 68);
    ctx.lineTo(548, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    // Watchtower warm lighthouse lantern mirror streaks
    for (let wRow = 0; wRow < 6; wRow++) {
      const wy = HORIZON_Y + 42 + wRow * 5.2;
      const wWave = Math.sin(t * 3.8 + wRow) * 2.5;
      ctx.fillStyle = `rgba(254, 240, 138, ${0.42 - wRow * 0.05})`;
      ctx.beginPath();
      ctx.roundRect(530 + wWave, wy, 10, 2.0, 1);
      ctx.fill();
    }

    // E) Right Harbor Village Inverted Roofs & Warm Window Glints (x = 820..1040)
    ctx.fillStyle = 'rgba(42, 12, 26, 0.48)';
    ctx.beginPath();
    ctx.moveTo(820, HORIZON_Y);
    ctx.lineTo(840, HORIZON_Y + 34);
    ctx.lineTo(855, HORIZON_Y + 48);
    ctx.lineTo(874, HORIZON_Y + 34);
    ctx.lineTo(899, HORIZON_Y + 56);
    ctx.lineTo(924, HORIZON_Y + 36);
    ctx.lineTo(1040, HORIZON_Y + 34);
    ctx.lineTo(1040, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(254, 240, 138, 0.36)';
    ctx.fillRect(851 + Math.sin(t * 3) * 1.5, HORIZON_Y + 26, 5, 2.2);
    ctx.fillRect(893 - Math.sin(t * 3.4) * 1.5, HORIZON_Y + 30, 6, 2.4);

    // Harbor mooring lantern cyan water shimmer (x ≈ 873)
    ctx.fillStyle = 'rgba(56, 189, 248, 0.32)';
    for (let m = 0; m < 4; m++) {
      ctx.fillRect(869 + Math.sin(t * 4 + m) * 2.2, HORIZON_Y + 52 + m * 5, 8 - m, 1.8);
    }

    ctx.restore(); // end shoreline-locked offset

    // F) Sailing Ship Inverted Hull + Sails Reflection (tracks live shipX, shipY!)
    const shipRefX = shipX;
    const shipBaseY = shipY + 4;
    ctx.fillStyle = 'rgba(34, 8, 22, 0.62)';
    ctx.beginPath();
    ctx.ellipse(shipRefX + 2, shipBaseY + 3, 38, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Rippled warm sail reflection strips beneath hull
    for (let sRow = 0; sRow < 8; sRow++) {
      const sy = shipBaseY + 7 + sRow * 4.5;
      const sway = Math.sin(t * 3.4 + sRow * 0.85) * (2.5 + sRow * 0.55);
      const sw = Math.max(8, 38 - sRow * 3.8);
      ctx.fillStyle = sRow < 4 ? 'rgba(159, 40, 57, 0.42)' : 'rgba(234, 88, 12, 0.32)';
      ctx.beginPath();
      ctx.roundRect(shipRefX - sw * 0.4 + sway, sy, sw, 2.4, 1.2);
      ctx.fill();
    }
    // Ship bow lantern reflection glint
    ctx.fillStyle = 'rgba(254, 240, 138, 0.72)';
    ctx.fillRect(shipRefX - 38 + Math.sin(t * 5) * 1.5, shipBaseY + 8, 5, 2);

    // G) Sunlit Sea-Arch Reflection Column & Natural Perspective Ocean Wave Ripples
    for (let ry = HORIZON_Y + 3; ry < 514; ry += 4.2) {
      const depth = (ry - HORIZON_Y) / 82; // 0 at horizon -> 1 near foreground shore
      const waveShift = Math.sin(t * 2.4 + ry * 0.28) * (4 + depth * 11);
      const alpha = 0.24 + 0.34 * Math.sin(t * 3.1 + ry * 0.4);
      const colW = 34 + depth * 92;

      // Blinding sunlit path cascading strictly down from the Sea Arch (archSunX)
      ctx.fillStyle = `rgba(255, 253, 232, ${Math.max(0.14, alpha * (1 - depth * 0.25))})`;
      ctx.beginPath();
      ctx.roundRect(archSunX - colW * 0.5 + waveShift, ry, colW, 1.6 + depth * 1.2, 1);
      ctx.fill();

      // Secondary warm sunset ripples across mid-left & harbor waters
      ctx.fillStyle = `rgba(253, 224, 71, ${0.26 * (1 - depth * 0.3)})`;
      ctx.beginPath();
      ctx.roundRect(140 + waveShift * 0.65, ry + 1, 32 + depth * 40, 1.2, 0.6);
      ctx.roundRect(740 - waveShift * 0.55, ry + 2, 42 + depth * 46, 1.2, 0.6);
      ctx.fill();

      if (Math.floor(ry) % 8 === 0) {
        ctx.fillStyle = 'rgba(103, 232, 249, 0.22)';
        ctx.beginPath();
        ctx.roundRect(22 + waveShift * 0.5, ry + 1, 38 + depth * 28, 1.1, 0.55);
        ctx.fill();
      }
    }

    // Crisp V-shaped wake ripples trailing behind the sailing ship
    for (let i = 0; i < 6; i++) {
      const wx = shipX - 38 - i * 16 - ((t * 18 + i * 7) % 24);
      ctx.fillStyle = 'rgba(255, 253, 232, 0.72)';
      ctx.beginPath();
      ctx.roundRect(wx, HORIZON_Y + 1 + (i % 3), 9, 1.2, 0.6);
      ctx.fill();
    }
    ctx.restore(); // end ocean clip

    // 12. SILKY-SMOOTH FOREGROUND MEADOW GRASS, WILDFLOWERS, REEDS & MOSSY BANK
    const groundY = (x: number): number => {
      const clampedX = Math.max(0, Math.min(W, x));
      const edgeLift = Math.pow(Math.abs(clampedX - W * 0.5) / (W * 0.5), 1.8) * 14;
      const mound = Math.sin(x * 0.017) * 3.5 + Math.cos(x * 0.043) * 2.0;
      return 512 - edgeLift + mound;
    };

    // Continuous smooth earthen bank & emerald moss lip (-80..W+80)
    ctx.fillStyle = '#09050e';
    ctx.beginPath();
    ctx.moveTo(-80, H + 40);
    for (let gx = -80; gx <= W + 80; gx += 8) {
      ctx.lineTo(gx, groundY(gx));
    }
    ctx.lineTo(W + 80, H + 40);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#1f3b35';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let gx = -80; gx <= W + 80; gx += 8) {
      if (gx === -80) ctx.moveTo(gx, groundY(gx) + 1);
      else ctx.lineTo(gx, groundY(gx) + 1);
    }
    ctx.stroke();

    // Smooth shoreline rock & glowing harbor mooring lantern
    ctx.fillStyle = '#1b1626';
    ctx.beginPath();
    ctx.ellipse(83, groundY(83), 10, 5.5, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#47364c';
    ctx.beginPath();
    ctx.ellipse(81, groundY(83) - 3, 5, 1.8, -0.2, 0, Math.PI * 2);
    ctx.fill();

    const postY = groundY(864);
    ctx.fillStyle = '#241422';
    ctx.beginPath();
    ctx.roundRect(864, postY - 19, 5.5, 22, 1.5);
    ctx.roundRect(861, postY - 20, 13, 3.5, 1.5);
    ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(873, postY - 10, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(873, postY - 10, 2, 0, Math.PI * 2);
    ctx.fill();

    // Helper: draw a razor-sharp continuous curved grass blade using quadratic Bezier taper
    const drawSmoothBlade = (
      rx: number,
      ry: number,
      height: number,
      lean: number,
      baseW: number,
      color: string | CanvasGradient
    ) => {
      const tipX = rx + lean;
      const tipY = ry - height;
      const ctrlX = rx + lean * 0.36;
      const ctrlY = ry - height * 0.56;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(rx - baseW * 0.5, ry);
      ctx.quadraticCurveTo(ctrlX - baseW * 0.22, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + baseW * 0.28, ctrlY, rx + baseW * 0.5, ry);
      ctx.closePath();
      ctx.fill();
    };

    // Layer A: Back Sunlit Emerald-to-Gold Curved Grass Blades (2 hoisted gradients instead of 170!)
    const bladeGradCyan = ctx.createLinearGradient(0, 514, 0, 480);
    bladeGradCyan.addColorStop(0, '#163b32');
    bladeGradCyan.addColorStop(0.65, '#276752');
    bladeGradCyan.addColorStop(1, '#6ee7b7');
    const bladeGradGold = ctx.createLinearGradient(0, 514, 0, 480);
    bladeGradGold.addColorStop(0, '#163b32');
    bladeGradGold.addColorStop(0.65, '#276752');
    bladeGradGold.addColorStop(1, '#fde047');
    for (let gx = -75; gx < W + 75; gx += 6.5) {
      const gy = groundY(gx) + 2;
      const h = 17 + (Math.abs(gx * 19) % 18);
      const naturalLean = (Math.abs(gx * 13) % 7) - 3;
      const wind = Math.sin(t * 2.4 - gx * 0.02 + Math.sin(t * 0.9 + gx * 0.008)) * 5.2;
      drawSmoothBlade(gx, gy, h, naturalLean + wind, 2.6, gx > 320 ? bladeGradGold : bladeGradCyan);
    }

    // Layer B: Mid Dense Deep-Teal / Pine Grass Tufts (batched into 2 single GPU fill calls!)
    ctx.fillStyle = '#122b29';
    ctx.beginPath();
    for (let gx = -75; gx < W + 75; gx += 4.8) {
      if ((Math.floor(Math.abs(gx)) * 3) % 11 === 0) continue;
      const gy = groundY(gx) + 3;
      const h = 14 + (Math.abs(gx * 23) % 20);
      const spread = (Math.abs(gx * 11) % 9) - 4;
      const wind = Math.sin(t * 2.7 - gx * 0.024 + 0.7) * 6.0;
      const lean = spread + wind;
      const tipX = gx + lean;
      const tipY = gy - h;
      const ctrlX = gx + lean * 0.36;
      const ctrlY = gy - h * 0.56;
      ctx.moveTo(gx - 1.2, gy);
      ctx.quadraticCurveTo(ctrlX - 0.5, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + 0.65, ctrlY, gx + 1.2, gy);
      ctx.closePath();
    }
    ctx.fill();

    ctx.fillStyle = '#276752';
    ctx.beginPath();
    for (let gx = -75; gx < W + 75; gx += 4.8) {
      if ((Math.floor(Math.abs(gx)) * 3) % 11 !== 0) continue;
      const gy = groundY(gx) + 3;
      const h = 14 + (Math.abs(gx * 23) % 20);
      const spread = (Math.abs(gx * 11) % 9) - 4;
      const wind = Math.sin(t * 2.7 - gx * 0.024 + 0.7) * 6.0;
      const lean = spread + wind;
      const tipX = gx + lean;
      const tipY = gy - h;
      const ctrlX = gx + lean * 0.36;
      const ctrlY = gy - h * 0.56;
      ctx.moveTo(gx - 1.2, gy);
      ctx.quadraticCurveTo(ctrlX - 0.5, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + 0.65, ctrlY, gx + 1.2, gy);
      ctx.closePath();
    }
    ctx.fill();

    // Low spreading curved fern fronds
    for (let gx = -56; gx < W + 64; gx += 46) {
      const gy = groundY(gx) + 2;
      const windShift = Math.sin(t * 2.3 - gx * 0.02) * 2.4;
      drawSmoothBlade(gx - 2, gy, 11, -8 + windShift, 2.6, '#2d6a4f');
      drawSmoothBlade(gx + 2, gy, 12, 8 + windShift, 2.6, '#387d5c');
    }

    // Layer C: Smooth Multi-Petal Wildflowers & Feathery Golden Reeds
    for (let gx = -64; gx < W + 64; gx += 26) {
      const gy = groundY(gx) + 2;
      const stemH = 20 + (Math.abs(gx * 7) % 14);
      const wind = Math.sin(t * 2.5 - gx * 0.021) * 5.8;
      const tipX = gx + wind;
      const tipY = gy - stemH;
      drawSmoothBlade(gx, gy, stemH, wind, 1.9, '#163830');

      if (((gx % 52) + 52) % 52 === 14) {
        const fType = Math.abs(Math.floor((gx - 14) / 52)) % 3;
        const fCol = fType === 0 ? '#fb7185' : fType === 1 ? '#fbbf24' : '#38bdf8';
        const fCenter = fType === 2 ? '#e0f2fe' : '#fef08a';
        ctx.fillStyle = fCol;
        for (let pIdx = 0; pIdx < 5; pIdx++) {
          const ang = (pIdx * Math.PI * 2) / 5 + Math.sin(t * 1.5 + gx) * 0.08;
          ctx.beginPath();
          ctx.ellipse(
            tipX + Math.cos(ang) * 2.2,
            tipY + Math.sin(ang) * 2.2,
            1.6,
            1.1,
            ang,
            0,
            Math.PI * 2
          );
          ctx.fill();
        }
        ctx.fillStyle = fCenter;
        ctx.beginPath();
        ctx.arc(tipX, tipY, 1.25, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Tapered feathery coastal reed plume (solid gold-amber, zero gradient churn)
        const plumeAngle = Math.atan2(wind, stemH) * 0.65;
        ctx.fillStyle = '#f59e0b';
        ctx.beginPath();
        ctx.ellipse(tipX, tipY - 4, 1.8, 5.5, plumeAngle, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.ellipse(tipX, tipY - 6, 1.1, 2.8, plumeAngle, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Layer D: Silky Deep Foreground Silhouette Grass (batched into 1 single GPU fill call!)
    ctx.fillStyle = '#08040c';
    ctx.beginPath();
    for (let gx = -75; gx < W + 75; gx += 5.5) {
      const gy = groundY(gx) + 5;
      const edgeScale = gx < 220 || gx > 720 ? 1.38 : 0.88;
      const h = (12 + (Math.abs(gx * 29) % 19)) * edgeScale;
      const spread = (Math.abs(gx * 17) % 7) - 3;
      const wind = Math.sin(t * 2.9 - gx * 0.028) * 6.5;
      const lean = spread + wind;
      const tipX = gx + lean;
      const tipY = gy - h;
      const ctrlX = gx + lean * 0.36;
      const ctrlY = gy - h * 0.56;
      ctx.moveTo(gx - 1.35, gy);
      ctx.quadraticCurveTo(ctrlX - 0.6, ctrlY, tipX, tipY);
      ctx.quadraticCurveTo(ctrlX + 0.75, ctrlY, gx + 1.35, gy);
      ctx.closePath();
    }
    ctx.fill();

    // Glowing cyan & golden meadow fireflies bobbing smoothly above the tall grass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 18; i++) {
      const fx = ((i * 57 + 22 + Math.sin(t * 0.9 + i * 2.1) * 18) % W + W) % W;
      const fy = groundY(fx) - 10 - (i % 4) * 7 + Math.sin(t * 2.4 + i * 1.7) * 5;
      const pulse = 0.35 + 0.65 * Math.sin(t * 4.1 + i * 2.5);
      const isCyan = i % 3 !== 0;
      ctx.fillStyle = isCyan ? `rgba(103, 232, 249, ${pulse * 0.24})` : `rgba(254, 240, 138, ${pulse * 0.24})`;
      ctx.beginPath();
      ctx.arc(fx, fy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isCyan ? '#e0f2fe' : '#fef9c3';
      ctx.beginPath();
      ctx.arc(fx, fy, 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // 13. Smooth Bokeh Sunset Embers & Aether Sparkles Across Sky
    for (const m of this.ambientMotes) {
      const alpha = 0.28 + 0.5 * Math.sin(t * 2.9 + m.phase);
      ctx.globalAlpha = Math.max(0.1, alpha);
      ctx.fillStyle =
        m.phase > 4.6
          ? '#67e8f9'
          : m.phase > 3.2
          ? '#fef08a'
          : m.phase > 1.8
          ? '#fb7185'
          : '#fdba74';
      ctx.beginPath();
      ctx.arc(m.x * HD_SCALE, m.y * HD_SCALE, Math.max(1.1, m.size * 0.65), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore(); // Close foreground parallax group

    // 14. Cinematic Radial Vignette & Left Scrim for Crisp Menu Readability
    const leftScrim = ctx.createLinearGradient(0, 0, W * 0.48, 0);
    leftScrim.addColorStop(0, 'rgba(8, 5, 18, 0.64)');
    leftScrim.addColorStop(0.65, 'rgba(8, 5, 18, 0.24)');
    leftScrim.addColorStop(1, 'rgba(8, 5, 18, 0)');
    ctx.fillStyle = leftScrim;
    ctx.fillRect(0, 0, W * 0.5, H);

    const vignette = ctx.createRadialGradient(W * 0.54, H * 0.48, W * 0.26, W * 0.5, H * 0.5, W * 0.72);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(5, 4, 14, 0.46)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
  }

  private renderHellMainMenuVista(ctx: CanvasRenderingContext2D): void {
    const W = NATIVE_W; // 960 design space (scaled 1.5x -> 1440x810 HD)
    const H = NATIVE_H; // 540 design space
    const HORIZON_Y = 432;
    const t = this.worldTime;
    const px = this.menuMouseX;
    const py = this.menuMouseY;
    const focusGlow = this.menuFocusIndex === 1 ? 1.16 : this.menuFocusIndex === 2 ? 0.92 : 1.0;

    ctx.save();
    ctx.scale(1.5, 1.5);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    // 1. Deep Atmospheric Volcanic Twilight Sky (ZERO pure white, rich crimson-ember horizon)
    const sky = ctx.createLinearGradient(0, 0, 0, HORIZON_Y + 8);
    sky.addColorStop(0, '#050108');
    sky.addColorStop(0.2, '#18030e');
    sky.addColorStop(0.45, '#47091b');
    sky.addColorStop(0.74, '#921619');
    sky.addColorStop(0.92, '#cf4511');
    sky.addColorStop(1, '#f59e0b');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, HORIZON_Y + 10);

    // Subtle Ash-Storm Auroral Ribbons & Distant Crimson-Violet Sky Lightning
    ctx.save();
    ctx.translate(-px * 4, -py * 2.5);
    ctx.globalCompositeOperation = 'lighter';
    for (let rib = 0; rib < 3; rib++) {
      const rGrad = ctx.createLinearGradient(0, 24 + rib * 28, W * 0.85, 118 + rib * 28);
      rGrad.addColorStop(0, rib === 1 ? 'rgba(147, 51, 234, 0.2)' : 'rgba(225, 29, 72, 0.22)');
      rGrad.addColorStop(0.55, 'rgba(234, 88, 12, 0.14)');
      rGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = rGrad;
      ctx.beginPath();
      ctx.moveTo(-20, 40 + rib * 24);
      for (let x = -20; x <= W * 0.9; x += 40) {
        const wy = 36 + rib * 24 + Math.sin(x * 0.012 + t * (0.78 + rib * 0.18) + rib * 1.3) * 16;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(W * 0.9, 106 + rib * 24);
      ctx.lineTo(-20, 106 + rib * 24);
      ctx.closePath();
      ctx.fill();
    }

    // Intermittent forked crimson storm lightning far across upper sky
    const boltPhase = Math.sin(t * 2.7) * Math.sin(t * 9.1);
    if (boltPhase > 0.72) {
      const lx = 260 + ((Math.floor(t * 2) * 193) % 440);
      const bAlpha = Math.min(0.85, (boltPhase - 0.72) * 3.0);
      ctx.strokeStyle = `rgba(251, 113, 133, ${bAlpha})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(lx, 6);
      ctx.lineTo(lx - 14, 42);
      ctx.lineTo(lx + 9, 78);
      ctx.lineTo(lx - 11, 116);
      ctx.moveTo(lx + 9, 78);
      ctx.lineTo(lx + 24, 102);
      ctx.stroke();
    }
    ctx.restore();

    // 2. Monumental Volcanic Eclipse Sun & Rotating Obsidian Runic Crown (behind mountains & citadel!)
    const sunX = 592 - px * 6.5;
    const sunY = 236 - py * 3.5;
    ctx.save();
    const eHalo = ctx.createRadialGradient(sunX, sunY, 32, sunX, sunY, 320);
    eHalo.addColorStop(0, 'rgba(253, 224, 71, 0.84)');
    eHalo.addColorStop(0.22, 'rgba(249, 115, 22, 0.62)');
    eHalo.addColorStop(0.52, 'rgba(190, 18, 60, 0.28)');
    eHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = eHalo;
    ctx.fillRect(0, 0, W, HORIZON_Y + 8);

    // Dark basalt eclipse disc with burning magma corona rim
    ctx.fillStyle = '#120309';
    ctx.beginPath();
    ctx.arc(sunX, sunY, 64, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 65, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 63.5, 0, Math.PI * 2);
    ctx.stroke();

    // Floating angular obsidian runic crown spikes + shards orbiting the Eclipse (ZERO pure white, ZERO thin rings)
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(sunX, sunY);
    for (let s = 0; s < 12; s++) {
      const ang = t * 0.16 + (s * Math.PI * 2) / 12;
      const rad = 84 + Math.sin(t * 1.4 + s) * 4.5;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang + Math.PI * 0.5);
      ctx.fillStyle = s % 2 === 0 ? `rgba(251, 146, 60, ${0.52 * focusGlow})` : `rgba(244, 63, 94, ${0.46 * focusGlow})`;
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(4.2, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-4.2, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();

    // 3. Sculpted Backlit Volcanic Storm Clouds + Soaring Obsidian Hell Wyverns
    ctx.save();
    ctx.translate(-px * 8, -py * 4);
    const drawHellCloud = (cx: number, cy: number, scale: number, layer: 'far' | 'mid') => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);
      const puffs = [
        { x: -38, y: 12, r: 24 },
        { x: -8, y: -5, r: 34 },
        { x: 34, y: -15, r: 42 },
        { x: 78, y: -2, r: 32 },
        { x: 112, y: 14, r: 22 },
      ];
      ctx.beginPath();
      ctx.moveTo(-62, 34);
      for (const pf of puffs) {
        ctx.arc(pf.x, pf.y, pf.r, Math.PI * 0.92, Math.PI * 2.08, false);
      }
      ctx.lineTo(136, 34);
      ctx.quadraticCurveTo(36, 40, -62, 34);
      ctx.closePath();

      const cGrad = ctx.createLinearGradient(0, -56, 0, 38);
      if (layer === 'far') {
        cGrad.addColorStop(0, '#14040a');
        cGrad.addColorStop(0.55, '#3b0918');
        cGrad.addColorStop(0.86, '#9a1b1b');
        cGrad.addColorStop(1, '#ea580c');
      } else {
        cGrad.addColorStop(0, '#1c050e');
        cGrad.addColorStop(0.5, '#4c0d1f');
        cGrad.addColorStop(0.84, '#b91c1c');
        cGrad.addColorStop(1, '#f97316');
      }
      ctx.fillStyle = cGrad;
      ctx.fill();

      // Warm underlit molten ember rim along lower cloud belly
      ctx.strokeStyle = layer === 'far' ? 'rgba(251, 146, 60, 0.45)' : 'rgba(253, 224, 71, 0.52)';
      ctx.lineWidth = 2.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-36, 33);
      ctx.quadraticCurveTo(36, 38, 108, 33);
      ctx.stroke();
      ctx.restore();
    };

    ctx.save();
    ctx.globalAlpha = 0.72;
    for (const fc of [
      { bx: 30, y: 185, s: 1.15 },
      { bx: 270, y: 122, s: 1.28 },
      { bx: 530, y: 95, s: 1.22 },
      { bx: 790, y: 144, s: 1.12 },
    ]) {
      const cx = (((fc.bx - t * 4.2) % 1200) + 1200) % 1200 - 150;
      drawHellCloud(cx, fc.y, fc.s, 'far');
    }
    ctx.globalAlpha = 0.6;
    for (const mc of [
      { bx: 110, y: 254, s: 0.9 },
      { bx: 440, y: 206, s: 0.88 },
      { bx: 860, y: 212, s: 0.94 },
    ]) {
      const cx = (((mc.bx - t * 7.5) % 1160) + 1160) % 1160 - 120;
      drawHellCloud(cx, mc.y, mc.s, 'mid');
    }

    // 6 Articulated Flying Winged Horned Demons patrolling the crimson eclipse skies
    ctx.globalAlpha = 0.96;
    for (let wv = 0; wv < 6; wv++) {
      const dir = wv % 2 === 0 ? -1 : 1;
      const wxRaw = (420 + wv * 155 + dir * t * (20 + wv * 3.2)) % 1180;
      const wx = ((wxRaw + 1180) % 1180) - 110;
      const wy = 92 + (wv % 4) * 34 + Math.sin(t * 2.1 + wv * 1.45) * 9;
      const flap = Math.sin(t * 6.4 + wv * 1.65);
      const wingLift = flap * 10.5;
      const wScale = 0.78 + (wv % 3) * 0.22;
      ctx.save();
      ctx.translate(wx, wy);
      ctx.scale(dir * wScale, wScale);

      // Barbed demon whip tail trailing behind
      ctx.strokeStyle = '#18030a';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.moveTo(-4, 2);
      ctx.quadraticCurveTo(-12, 4 + Math.sin(t * 7 + wv) * 4, -20, 1 - Math.sin(t * 7 + wv) * 3);
      ctx.stroke();
      ctx.fillStyle = '#e11d48';
      ctx.beginPath();
      ctx.moveTo(-24, 1 - Math.sin(t * 7 + wv) * 3);
      ctx.lineTo(-18, -2 - Math.sin(t * 7 + wv) * 3);
      ctx.lineTo(-18, 4 - Math.sin(t * 7 + wv) * 3);
      ctx.closePath();
      ctx.fill();

      // Far & Near Veined Webbed Bat-Demon Wings
      for (const side of [-1, 1] as const) {
        const yOff = side === -1 ? -1 : 1;
        const wSpan = side === 1 ? 26 : 21;
        ctx.fillStyle = side === 1 ? '#120208' : '#24050f';
        ctx.beginPath();
        ctx.moveTo(2, yOff);
        ctx.quadraticCurveTo(side * -5, -14 + wingLift, side * -wSpan, -7 + wingLift * 1.3);
        ctx.quadraticCurveTo(side * (-wSpan * 0.72), 2 + wingLift * 0.65, side * (-wSpan * 0.56), 5 + wingLift * 0.3);
        ctx.quadraticCurveTo(side * (-wSpan * 0.36), 1 + wingLift * 0.2, side * (-wSpan * 0.22), 7);
        ctx.closePath();
        ctx.fill();

        // Glowing crimson-orange wing membrane bone edge
        ctx.strokeStyle = side === 1 ? 'rgba(249, 115, 22, 0.7)' : 'rgba(225, 29, 72, 0.52)';
        ctx.lineWidth = 1.05;
        ctx.beginPath();
        ctx.moveTo(2, yOff);
        ctx.quadraticCurveTo(side * -5, -14 + wingLift, side * -wSpan, -7 + wingLift * 1.3);
        ctx.stroke();
      }

      // Muscled Demon Torso, Head & Twin Curved Devil Horns
      ctx.fillStyle = '#0c0206';
      ctx.beginPath();
      ctx.ellipse(1, 1, 6.2, 3.8, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(6.8, -1.2, 3.2, 0, Math.PI * 2);
      ctx.fill();

      // Swept Twin Devil Horns
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.moveTo(6.2, -3.4);
      ctx.quadraticCurveTo(4.0, -9.2, 0.8, -8.5);
      ctx.moveTo(7.8, -3.0);
      ctx.quadraticCurveTo(9.8, -8.8, 6.6, -10.2);
      ctx.stroke();

      // Glowing magma slit eye & chest rune
      ctx.fillStyle = wv % 2 === 0 ? '#fde047' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(8.2, -1.6, 1.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.arc(1.5, 1.2, 1.15, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
    ctx.restore();

    // 4. Three Layered 2.5D Volcanic Mountain Chains with Atmospheric Ember Mist Separation
    const drawMountainLayer = (
      shiftX: number,
      shiftY: number,
      peaks: Array<[number, number]>,
      baseFill: string,
      litFill: string,
      ridgeXOffsets: number[],
      smokePeaks: number[] = []
    ) => {
      ctx.save();
      ctx.translate(shiftX, shiftY);
      ctx.fillStyle = baseFill;
      ctx.beginPath();
      ctx.moveTo(-100, HORIZON_Y + 24);
      for (const [mx, my] of peaks) {
        ctx.lineTo(mx, my);
      }
      ctx.lineTo(W + 100, HORIZON_Y + 24);
      ctx.closePath();
      ctx.fill();

      for (let i = 0; i < ridgeXOffsets.length; i++) {
        const idx = ridgeXOffsets[i];
        const pMid = peaks[idx];
        const pLeft = peaks[idx - 1];
        if (!pMid || !pLeft) continue;
        ctx.fillStyle = litFill;
        ctx.beginPath();
        ctx.moveTo(pLeft[0], pLeft[1]);
        ctx.lineTo(pMid[0], pMid[1]);
        ctx.lineTo(pMid[0] + 20, HORIZON_Y + 20);
        ctx.lineTo(pLeft[0] + 10, HORIZON_Y + 20);
        ctx.closePath();
        ctx.fill();

        // Pulsing volcanic magma fissure running cleanly down the peak ridge
        ctx.strokeStyle = `rgba(249, 115, 22, ${0.42 + 0.28 * Math.sin(t * 2.8 + i)})`;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(pMid[0] - 2, pMid[1] + 12);
        ctx.lineTo(pMid[0] - 11, pMid[1] + 54);
        ctx.lineTo(pMid[0] - 4, pMid[1] + 92);
        ctx.stroke();
      }

      for (const spIdx of smokePeaks) {
        const sp = peaks[spIdx];
        if (!sp) continue;
        for (let k = 0; k < 4; k++) {
          const pCycle = (t * 0.2 + k * 0.25 + spIdx * 0.17) % 1;
          const sx = sp[0] - pCycle * 30 + Math.sin(t * 1.4 + k) * 5;
          const sy = sp[1] - pCycle * 52;
          ctx.fillStyle = `rgba(24, 5, 12, ${(1 - pCycle) * 0.48})`;
          ctx.beginPath();
          ctx.arc(sx, sy, 8 + pCycle * 18, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    };

    // Far jagged volcanoes
    drawMountainLayer(
      -px * 6,
      -py * 3,
      [
        [-30, 326],
        [52, 274],
        [128, 344],
        [224, 224],
        [330, 330],
        [446, 246],
        [558, 342],
        [682, 206],
        [794, 314],
        [910, 238],
        [1020, 326],
      ],
      '#15040b',
      'rgba(127, 29, 29, 0.24)',
      [3, 7],
      [3, 7]
    );

    // Erupting Left Caldera Magma Fountain & Cinder Spray + Floating Chained Obsidian Obelisks
    ctx.save();
    ctx.translate(-px * 7.2, -py * 3.5);
    const eruptCycle = (t * 0.35) % 1;
    const calX = 224;
    const calY = 224;
    const calGlow = ctx.createRadialGradient(calX, calY - 6, 3, calX, calY - 10, 74);
    calGlow.addColorStop(0, `rgba(253, 224, 71, ${0.42 + Math.sin(t * 4) * 0.12})`);
    calGlow.addColorStop(0.42, 'rgba(249, 115, 22, 0.32)');
    calGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = calGlow;
    ctx.beginPath();
    ctx.arc(calX, calY - 10, 74, 0, Math.PI * 2);
    ctx.fill();
    for (let cinder = 0; cinder < 12; cinder++) {
      const cf = (eruptCycle + cinder * 0.083) % 1;
      const spreadX = (cinder % 2 === 0 ? 1 : -1) * (6 + (cinder % 5) * 9) * cf;
      const arcY = calY - 58 * Math.sin(cf * Math.PI) + cf * 22;
      ctx.fillStyle = cinder % 3 === 0 ? `rgba(253, 224, 71, ${(1 - cf) * 0.9})` : `rgba(249, 115, 22, ${(1 - cf) * 0.85})`;
      ctx.beginPath();
      ctx.arc(calX + spreadX, arcY, 1.5 + (1 - cf) * 1.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Two Hovering Chained Obsidian Monoliths in left-mid sky
    for (const ob of [
      { x: 148, y: 172, w: 18, h: 52, ph: 0 },
      { x: 202, y: 146, w: 14, h: 42, ph: 1.7 },
    ]) {
      const bob = Math.sin(t * 1.6 + ob.ph) * 5.5;
      const oy = ob.y + bob;
      ctx.strokeStyle = '#1f050e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(ob.x, oy + ob.h * 0.45);
      ctx.quadraticCurveTo(ob.x + 10, oy + ob.h + 36, ob.x + 4, 345);
      ctx.stroke();

      ctx.fillStyle = '#16030a';
      ctx.beginPath();
      ctx.moveTo(ob.x, oy - ob.h * 0.55);
      ctx.lineTo(ob.x + ob.w * 0.55, oy - ob.h * 0.2);
      ctx.lineTo(ob.x + ob.w * 0.4, oy + ob.h * 0.45);
      ctx.lineTo(ob.x, oy + ob.h * 0.62);
      ctx.lineTo(ob.x - ob.w * 0.4, oy + ob.h * 0.45);
      ctx.lineTo(ob.x - ob.w * 0.55, oy - ob.h * 0.2);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      ctx.fillStyle = `rgba(244, 63, 94, ${0.55 + 0.35 * Math.sin(t * 3.4 + ob.ph)})`;
      ctx.fillRect(ob.x - 1.5, oy - ob.h * 0.16, 3, ob.h * 0.36);
    }
    ctx.restore();

    // Subtle volcanic dusk mist separating far and mid peaks
    const farMist = ctx.createLinearGradient(0, 318, 0, HORIZON_Y);
    farMist.addColorStop(0, 'rgba(234, 88, 12, 0)');
    farMist.addColorStop(1, 'rgba(234, 88, 12, 0.22)');
    ctx.fillStyle = farMist;
    ctx.fillRect(-60, 318, W + 120, HORIZON_Y - 318);

    // Mid volcanic ridge chain
    drawMountainLayer(
      -px * 9.5,
      -py * 4.5,
      [
        [-30, 342],
        [96, 260],
        [182, 342],
        [286, 254],
        [398, 346],
        [520, 276],
        [638, 344],
        [756, 242],
        [875, 328],
        [980, 272],
      ],
      '#240712',
      'rgba(153, 27, 27, 0.34)',
      [1, 3, 5, 7, 9]
    );

    // Near volcanic foothills (resting firmly down into HORIZON_Y)
    drawMountainLayer(
      -px * 12,
      -py * 5.2,
      [
        [-30, 374],
        [74, 312],
        [162, 376],
        [248, 322],
        [346, 384],
        [458, 328],
        [574, 382],
        [692, 318],
        [818, 374],
        [960, 316],
      ],
      '#18040b',
      'rgba(194, 65, 12, 0.28)',
      [1, 3, 7, 9]
    );

    // 5. Monumental Grounded 2.5D Obsidian Hell Citadel Complex (ZERO floating towers!)
    // Proper depth ordering: Back curtain walls & bridges -> 5 deeply grounded spires -> Front Fortress Keep & Cliff Bastion wrapping bases down into magma sea!
    ctx.save();
    ctx.translate(-px * 14, -py * 6);

    const drawHellGothicWindow = (ox: number, oy: number, ow: number, oh: number) => {
      ctx.beginPath();
      ctx.moveTo(ox, oy + oh);
      ctx.lineTo(ox, oy + ow * 0.65);
      ctx.quadraticCurveTo(ox + ow * 0.5, oy - ow * 0.3, ox + ow, oy + ow * 0.65);
      ctx.lineTo(ox + ow, oy + oh);
      ctx.closePath();
      ctx.fill();
    };

    // 5a. Back Citadel Curtain Wall & Arched Flying-Buttress Bridges extending all the way down to magma line
    const backWallGrad = ctx.createLinearGradient(530, 210, W + 80, HORIZON_Y + 20);
    backWallGrad.addColorStop(0, '#3d0a1a');
    backWallGrad.addColorStop(0.55, '#260611');
    backWallGrad.addColorStop(1, '#120309');
    ctx.fillStyle = backWallGrad;
    ctx.beginPath();
    ctx.moveTo(528, HORIZON_Y + 20);
    ctx.lineTo(540, 260);
    ctx.lineTo(626, 224);
    ctx.lineTo(712, 188);
    ctx.lineTo(806, 174);
    ctx.lineTo(908, 200);
    ctx.lineTo(W + 80, 224);
    ctx.lineTo(W + 80, HORIZON_Y + 20);
    ctx.closePath();
    ctx.fill();

    // Sculpted arched viaduct sky-bridges linking spire shoulders cleanly
    const drawHellBridge = (bx: number, by: number, bw: number) => {
      ctx.fillStyle = '#2d0614';
      ctx.fillRect(bx, by, bw, 11);
      ctx.fillStyle = 'rgba(249, 115, 22, 0.38)';
      ctx.fillRect(bx, by, bw, 2.2);
      ctx.fillStyle = '#120308';
      ctx.beginPath();
      ctx.moveTo(bx + 2, by + 11);
      ctx.quadraticCurveTo(bx + bw * 0.5, by + 1, bx + bw - 2, by + 11);
      ctx.lineTo(bx + bw - 2, by + 24);
      ctx.lineTo(bx + 2, by + 24);
      ctx.closePath();
      ctx.fill();
    };
    drawHellBridge(572, 238, 36);
    drawHellBridge(658, 182, 34);
    drawHellBridge(742, 148, 38);
    drawHellBridge(836, 168, 34);

    // 5b. Sculpted 2.5D Gothic Hell Spires — every spire's botY reaches solidly down to HORIZON_Y + 20 (452)!
    const drawHellSpire = (
      cx: number,
      topY: number,
      botY: number,
      topW: number,
      botW: number,
      roofH: number,
      sunBias: number,
      accentViolet: boolean,
      bannerDir: 1 | -1,
      idx: number
    ) => {
      const hl = topW * 0.5;
      const bl = botW * 0.5;

      // Soft warm volcanic aura behind sunlit west edge
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const wash = ctx.createRadialGradient(cx - hl * 0.5, topY + roofH * 0.7, 4, cx - hl * 0.3, topY + (botY - topY) * 0.3, botW * 1.4);
      wash.addColorStop(0, `rgba(249, 115, 22, ${0.15 * sunBias * focusGlow})`);
      wash.addColorStop(0.5, `rgba(225, 29, 72, ${0.07 * sunBias * focusGlow})`);
      wash.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wash;
      ctx.beginPath();
      ctx.ellipse(cx - hl * 0.3, topY + (botY - topY) * 0.3, botW * 1.2, (botY - topY) * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // 2.5D Right chamfered shadow flank
      ctx.fillStyle = '#090206';
      ctx.beginPath();
      ctx.moveTo(cx + hl, topY);
      ctx.lineTo(cx + hl + 9, topY + 6);
      ctx.lineTo(cx + bl + 12, botY);
      ctx.lineTo(cx + bl, botY);
      ctx.closePath();
      ctx.fill();

      // Main 2.5D beveled obsidian-crimson tower shaft
      const shaftGrad = ctx.createLinearGradient(cx - bl, 0, cx + bl, 0);
      shaftGrad.addColorStop(0, `rgba(251, 146, 60, ${0.52 + 0.25 * sunBias})`);
      shaftGrad.addColorStop(0.16, '#9f1239');
      shaftGrad.addColorStop(0.45, '#4c0519');
      shaftGrad.addColorStop(0.8, '#26040f');
      shaftGrad.addColorStop(1, '#110207');
      ctx.fillStyle = shaftGrad;
      ctx.beginPath();
      ctx.moveTo(cx - hl, topY);
      ctx.lineTo(cx + hl, topY);
      ctx.lineTo(cx + bl, botY);
      ctx.lineTo(cx - bl, botY);
      ctx.closePath();
      ctx.fill();

      // Central chamfer edge & subtle masonry courses
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - hl * 0.16, topY + 6);
      ctx.lineTo(cx - bl * 0.16, botY - 8);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(12, 2, 7, 0.42)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      for (let yy = topY + 20; yy < botY - 12; yy += 15) {
        const frac = (yy - topY) / Math.max(1, botY - topY);
        const hw = hl + (bl - hl) * frac;
        ctx.moveTo(cx - hw + 3, yy);
        ctx.lineTo(cx + hw - 3, yy);
      }
      ctx.stroke();

      // Corbelled horned parapet collar & glowing magma trim
      const paraW = topW + 12;
      ctx.fillStyle = '#2a0510';
      ctx.beginPath();
      ctx.roundRect(cx - paraW * 0.5, topY - 4, paraW, 9, 2);
      ctx.fill();
      const trimGrad = ctx.createLinearGradient(cx - paraW * 0.5, 0, cx + paraW * 0.5, 0);
      trimGrad.addColorStop(0, '#fde047');
      trimGrad.addColorStop(0.4, '#ea580c');
      trimGrad.addColorStop(1, '#3b0714');
      ctx.fillStyle = trimGrad;
      ctx.fillRect(cx - paraW * 0.5 + 1, topY - 4, paraW - 2, 2.2);

      // Twin spiked corner horn-turrets flanking parapet (ZERO crosses!)
      for (const side of [-1, 1]) {
        const tx = cx + side * (paraW * 0.5 - 3.5);
        ctx.fillStyle = side === -1 ? '#9f1239' : '#24050e';
        ctx.fillRect(tx - 3, topY - 12, 6, 9);
        ctx.beginPath();
        ctx.moveTo(tx - 4.5, topY - 12);
        ctx.lineTo(tx + side * 2, topY - 23);
        ctx.lineTo(tx + 4.5, topY - 12);
        ctx.closePath();
        ctx.fill();
      }

      // Curved gothic conical spire roof with sunlit ember ridge
      const roofGrad = ctx.createLinearGradient(cx - paraW * 0.55, topY - roofH, cx + paraW * 0.55, topY);
      roofGrad.addColorStop(0, '#fb923c');
      roofGrad.addColorStop(0.24, '#9f1239');
      roofGrad.addColorStop(0.58, '#3b0714');
      roofGrad.addColorStop(1, '#120308');
      ctx.fillStyle = roofGrad;
      ctx.beginPath();
      ctx.moveTo(cx - paraW * 0.54, topY - 3);
      ctx.quadraticCurveTo(cx - paraW * 0.2, topY - roofH * 0.48, cx, topY - roofH);
      ctx.quadraticCurveTo(cx + paraW * 0.2, topY - roofH * 0.48, cx + paraW * 0.54, topY - 3);
      ctx.closePath();
      ctx.fill();

      // Glowing obsidian-ember diamond finial at apex (ZERO crosses!)
      const tipY = topY - roofH;
      ctx.fillStyle = accentViolet ? '#c084fc' : '#fb923c';
      ctx.beginPath();
      ctx.moveTo(cx, tipY - 16);
      ctx.lineTo(cx + 3.6, tipY - 7);
      ctx.lineTo(cx, tipY + 1);
      ctx.lineTo(cx - 3.6, tipY - 7);
      ctx.closePath();
      ctx.fill();

      // Soft pulsing glow around diamond finial
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const finPulse = 0.65 + 0.35 * Math.sin(t * 2.9 + idx * 1.4);
      const finHalo = ctx.createRadialGradient(cx, tipY - 7, 1, cx, tipY - 7, 19);
      finHalo.addColorStop(0, accentViolet ? `rgba(192, 132, 252, ${0.68 * finPulse})` : `rgba(251, 146, 60, ${0.72 * finPulse})`);
      finHalo.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = finHalo;
      ctx.beginPath();
      ctx.arc(cx, tipY - 7, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Fluttering crimson-gold demonic war banner from spire neck
      const wave = Math.sin(t * 5.2 + idx * 1.3) * 4.0;
      const bGrad = ctx.createLinearGradient(cx, tipY - 8, cx + bannerDir * 25, tipY - 1);
      bGrad.addColorStop(0, '#fb923c');
      bGrad.addColorStop(0.55, '#e11d48');
      bGrad.addColorStop(1, '#4c0519');
      ctx.fillStyle = bGrad;
      ctx.beginPath();
      ctx.moveTo(cx, tipY - 9);
      ctx.quadraticCurveTo(cx + bannerDir * 12, tipY - 11 + wave * 0.5, cx + bannerDir * 25, tipY - 7 + wave);
      ctx.lineTo(cx + bannerDir * 19, tipY - 3 + wave * 0.7);
      ctx.quadraticCurveTo(cx + bannerDir * 9, tipY - 5 + wave * 0.3, cx, tipY - 2);
      ctx.closePath();
      ctx.fill();

      // Upper belfry & lower gothic lancet windows glowing with magma gold / abyssal violet
      const wGlow = 0.68 + 0.32 * Math.sin(t * 3.9 + idx * 1.6);
      ctx.fillStyle = '#0c0206';
      drawHellGothicWindow(cx - 5.5, topY + 12, 11, 20);
      ctx.fillStyle = accentViolet ? `rgba(192, 132, 252, ${wGlow})` : `rgba(251, 146, 60, ${wGlow})`;
      drawHellGothicWindow(cx - 4, topY + 14, 8, 17);

      ctx.fillStyle = '#0c0206';
      drawHellGothicWindow(cx - 3.5, topY + 46, 7, 15);
      ctx.fillStyle = !accentViolet ? `rgba(253, 224, 71, ${wGlow * 0.9})` : `rgba(244, 63, 94, ${wGlow * 0.9})`;
      drawHellGothicWindow(cx - 2.3, topY + 47.5, 4.6, 12.5);
    };

    // Draw the 5 Spires — ALL rooted down to HORIZON_Y + 20 (452) behind the front Obsidian Keep!
    drawHellSpire(558, 198, HORIZON_Y + 20, 34, 48, 42, 0.9, false, 1, 0);
    drawHellSpire(634, 142, HORIZON_Y + 20, 44, 60, 52, 0.98, true, 1, 1);
    drawHellSpire(718, 92, HORIZON_Y + 20, 52, 70, 62, 1.0, false, -1, 2);
    drawHellSpire(804, 72, HORIZON_Y + 20, 56, 74, 68, 0.92, true, 1, 3);
    drawHellSpire(892, 118, HORIZON_Y + 20, 46, 62, 54, 0.82, false, -1, 4);

    // 5c. Foreground Stepped Obsidian Citadel Keep & Volcanic Cliff Bastion WRAPPING IN FRONT of tower bases!
    // Guarantees zero hovering/cut-off tower bottoms under any parallax!
    const bastionGrad = ctx.createLinearGradient(492, 275, 995, HORIZON_Y + 20);
    bastionGrad.addColorStop(0, '#4c081a');
    bastionGrad.addColorStop(0.45, '#290510');
    bastionGrad.addColorStop(1, '#0e0206');
    ctx.fillStyle = bastionGrad;
    ctx.beginPath();
    ctx.moveTo(494, HORIZON_Y + 22);
    ctx.lineTo(524, 348);
    ctx.lineTo(568, 336);
    ctx.lineTo(618, 308);
    ctx.lineTo(676, 286);
    ctx.lineTo(754, 278);
    ctx.lineTo(834, 274);
    ctx.lineTo(920, 294);
    ctx.lineTo(995, 316);
    ctx.lineTo(1040, HORIZON_Y + 22);
    ctx.closePath();
    ctx.fill();

    // Sunlit molten rim bevels along stepped citadel terraces & ramparts
    const rimGrad = ctx.createLinearGradient(524, 348, 840, 274);
    rimGrad.addColorStop(0, 'rgba(234, 88, 12, 0.72)');
    rimGrad.addColorStop(0.6, 'rgba(251, 146, 60, 0.85)');
    rimGrad.addColorStop(1, 'rgba(253, 224, 71, 0.55)');
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(524, 348);
    ctx.lineTo(568, 336);
    ctx.lineTo(618, 308);
    ctx.lineTo(676, 286);
    ctx.lineTo(754, 278);
    ctx.lineTo(834, 274);
    ctx.lineTo(920, 294);
    ctx.stroke();

    // Glowing keep windows & arched magma sluice gate embedded solidly into the cliff bastion
    for (let i = 0; i < 6; i++) {
      const kw = [
        { x: 556, y: 362, violet: false },
        { x: 632, y: 326, violet: true },
        { x: 696, y: 304, violet: false },
        { x: 774, y: 298, violet: false },
        { x: 846, y: 302, violet: true },
        { x: 906, y: 320, violet: false },
      ][i];
      const glow = 0.65 + 0.35 * Math.sin(t * 4.1 + i * 1.7);
      ctx.fillStyle = kw.violet ? `rgba(192, 132, 252, ${glow})` : `rgba(251, 146, 60, ${glow})`;
      drawHellGothicWindow(kw.x, kw.y, 5, 11);
    }

    // Ultra-Detailed Volcanic Foundry Lava Waterfalls:
    // Sculpted horned basalt gargoyle sluices, wall bounce illumination, multi-strata molten rivers,
    // tumbling crust slabs, billowing volcanic heat steam, concentric plunge shock ripples & ballistic magma splashes!
    for (const sp of [
      { x: 598, top: 342, w: 12, ph: 0 },
      { x: 742, top: 304, w: 15.5, ph: 1.4 },
      { x: 874, top: 310, w: 12, ph: 2.8 },
    ]) {
      const dropH = HORIZON_Y + 9 - sp.top;

      // 1. Warm reflected furnace glow cast onto adjacent obsidian citadel masonry
      const wallGlow = ctx.createRadialGradient(sp.x, sp.top + dropH * 0.48, 3, sp.x, sp.top + dropH * 0.5, sp.w * 4.2);
      wallGlow.addColorStop(0, 'rgba(249, 115, 22, 0.38)');
      wallGlow.addColorStop(0.5, 'rgba(220, 38, 38, 0.2)');
      wallGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = wallGlow;
      ctx.beginPath();
      ctx.ellipse(sp.x, sp.top + dropH * 0.52, sp.w * 4.2, dropH * 0.85, 0, 0, Math.PI * 2);
      ctx.fill();

      // 2. Sculpted Carved Horned Obsidian Sluice Mouth & Furnace Portcullis
      ctx.fillStyle = '#15030a';
      ctx.beginPath();
      ctx.moveTo(sp.x - sp.w * 1.15, sp.top + 4);
      ctx.lineTo(sp.x - sp.w * 0.96, sp.top - 12);
      ctx.lineTo(sp.x - sp.w * 0.4, sp.top - 18);
      ctx.lineTo(sp.x, sp.top - 22);
      ctx.lineTo(sp.x + sp.w * 0.4, sp.top - 18);
      ctx.lineTo(sp.x + sp.w * 0.96, sp.top - 12);
      ctx.lineTo(sp.x + sp.w * 1.15, sp.top + 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#fb923c';
      ctx.lineWidth = 1.1;
      ctx.stroke();

      // Flanking sculpted demonic basalt fangs/horns at sluice sill
      for (const side of [-1, 1] as const) {
        ctx.fillStyle = '#0c0206';
        ctx.beginPath();
        ctx.moveTo(sp.x + side * sp.w * 0.58, sp.top + 2);
        ctx.quadraticCurveTo(sp.x + side * sp.w * 1.35, sp.top - 4, sp.x + side * sp.w * 1.18, sp.top - 14);
        ctx.quadraticCurveTo(sp.x + side * sp.w * 0.88, sp.top - 4, sp.x + side * sp.w * 0.48, sp.top - 4);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 0.9;
        ctx.stroke();
      }

      // Recessed inner furnace throat & blazing magma sill overflow lip
      ctx.fillStyle = '#070104';
      drawHellGothicWindow(sp.x - sp.w * 0.72, sp.top - 13, sp.w * 1.44, 17);
      const throat = ctx.createRadialGradient(sp.x, sp.top, 1, sp.x, sp.top + 3, sp.w * 1.65);
      throat.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
      throat.addColorStop(0.42, 'rgba(249, 115, 22, 0.54)');
      throat.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = throat;
      ctx.beginPath();
      ctx.arc(sp.x, sp.top + 2, sp.w * 1.65, 0, Math.PI * 2);
      ctx.fill();

      // Iron furnace grate bars inside sluice mouth
      ctx.fillStyle = '#120308';
      for (let gb = -2; gb <= 2; gb++) {
        ctx.fillRect(sp.x + gb * (sp.w * 0.25) - 0.7, sp.top - 11, 1.4, 9);
      }

      // 3. Multi-Strata Roaring Molten Cascade Curtain (Dark Cooling Flanks -> Scarlet -> Blaze Orange -> Gold Spine)
      const swayTop = Math.sin(t * 4.4 + sp.ph) * 1.1;
      const swayMid = Math.sin(t * 3.6 + sp.ph + 0.8) * 2.4;
      const swayBot = Math.cos(t * 3.1 + sp.ph) * 1.8;

      const buildFallPath = (wTopScale: number, wMidScale: number, wBotScale: number) => {
        ctx.beginPath();
        ctx.moveTo(sp.x - sp.w * wTopScale + swayTop, sp.top);
        ctx.bezierCurveTo(
          sp.x - sp.w * wMidScale + swayMid,
          sp.top + dropH * 0.34,
          sp.x - sp.w * (wBotScale * 0.88) + swayBot,
          sp.top + dropH * 0.72,
          sp.x - sp.w * wBotScale,
          HORIZON_Y + 8
        );
        ctx.lineTo(sp.x + sp.w * wBotScale, HORIZON_Y + 8);
        ctx.bezierCurveTo(
          sp.x + sp.w * (wBotScale * 0.88) + swayBot,
          sp.top + dropH * 0.72,
          sp.x + sp.w * wMidScale + swayMid,
          sp.top + dropH * 0.34,
          sp.x + sp.w * wTopScale + swayTop,
          sp.top
        );
        ctx.closePath();
      };

      // Outer cooling magma crust rim
      buildFallPath(0.56, 0.76, 1.16);
      ctx.fillStyle = '#450a0a';
      ctx.fill();

      // Main crimson-scarlet -> orange molten body
      const sg = ctx.createLinearGradient(sp.x, sp.top, sp.x, HORIZON_Y + 8);
      sg.addColorStop(0, '#fef08a');
      sg.addColorStop(0.18, '#fb923c');
      sg.addColorStop(0.5, '#ea580c');
      sg.addColorStop(0.82, '#dc2626');
      sg.addColorStop(1, '#fbbf24');
      buildFallPath(0.46, 0.64, 1.0);
      ctx.fillStyle = sg;
      ctx.fill();

      // Incandescent golden-amber inner core torrent
      const coreGrad = ctx.createLinearGradient(sp.x, sp.top, sp.x, HORIZON_Y + 8);
      coreGrad.addColorStop(0, '#fef08a');
      coreGrad.addColorStop(0.35, 'rgba(253, 224, 71, 0.85)');
      coreGrad.addColorStop(0.75, 'rgba(251, 146, 60, 0.78)');
      coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0.92)');
      buildFallPath(0.24, 0.34, 0.56);
      ctx.fillStyle = coreGrad;
      ctx.fill();

      // 4. Clipped Internal Turbulent Current Filaments, Boiling Shelf Waves & Angular Basalt Crust Slabs
      ctx.save();
      buildFallPath(0.48, 0.68, 1.04);
      ctx.clip();

      for (let v = 0; v < 7; v++) {
        const flowPhase = (t * (1.35 + (v % 3) * 0.24) + v * 0.19 + sp.ph) % 1;
        const vy = sp.top + flowPhase * dropH;
        const laneNorm = (v / 6) - 0.5;
        const vSpread = laneNorm * sp.w * (0.7 + flowPhase * 0.85);
        const vLen = 12 + (v % 3) * 6.5;
        ctx.strokeStyle =
          v % 3 === 0
            ? 'rgba(254, 240, 138, 0.95)'
            : v % 3 === 1
            ? 'rgba(251, 146, 60, 0.88)'
            : 'rgba(185, 28, 28, 0.72)';
        ctx.lineWidth = v % 3 === 0 ? 1.9 : 2.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sp.x + vSpread, vy - vLen * 0.5);
        ctx.quadraticCurveTo(
          sp.x + vSpread + Math.sin(t * 8.5 + v * 1.7) * 1.8,
          vy,
          sp.x + vSpread * 1.14,
          vy + vLen * 0.55
        );
        ctx.stroke();

        // Boiling horizontal magma foam shelves tumbling down mid-cascade
        if (v < 4) {
          const shelfP = (t * (1.05 + v * 0.14) + v * 0.25 + sp.ph) % 1;
          const sy = sp.top + shelfP * dropH;
          const sw = sp.w * (0.38 + shelfP * 0.52);
          ctx.strokeStyle = 'rgba(254, 240, 138, 0.55)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(sp.x - sw, sy);
          ctx.quadraticCurveTo(sp.x, sy + 2.6, sp.x + sw, sy);
          ctx.stroke();
        }

        // Fractured dark volcanic basalt crust chunks tumbling inside the stream
        const slagP = (flowPhase + 0.42 + v * 0.11) % 1;
        const slagY = sp.top + slagP * dropH;
        const slagX = sp.x + (v % 2 === 0 ? -1 : 1) * sp.w * (0.34 + (v % 3) * 0.14) * (0.65 + slagP * 0.55);
        const sR = 1.8 + (v % 2) * 0.9;
        ctx.save();
        ctx.translate(slagX, slagY);
        ctx.rotate(t * 4.5 + v * 1.2);
        ctx.fillStyle = '#1f0409';
        ctx.beginPath();
        ctx.moveTo(-sR, -sR * 0.6);
        ctx.lineTo(sR * 0.8, -sR);
        ctx.lineTo(sR, sR * 0.7);
        ctx.lineTo(-sR * 0.6, sR);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#f97316';
        ctx.lineWidth = 0.7;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();

      // 5. Detached Molten Droplet Streaks peeling off outer waterfall flanks mid-drop
      for (let f = 0; f < 4; f++) {
        const fp = (t * (1.4 + f * 0.2) + f * 0.26 + sp.ph) % 1;
        const side = f % 2 === 0 ? -1 : 1;
        const fx = sp.x + side * sp.w * (0.72 + fp * 0.55) + Math.sin(t * 6 + f) * 1.5;
        const fy = sp.top + fp * dropH;
        ctx.strokeStyle = f % 2 === 0 ? '#fde047' : '#f97316';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(fx, fy - 3.5);
        ctx.lineTo(fx + side * 0.8, fy + 2.5);
        ctx.stroke();
      }

      // 6. Rising Sulfuric Volcanic Steam & Shimmering Heat Plumes at Sluice Lip & Plunge Base
      for (let st = 0; st < 3; st++) {
        const stP = (t * (0.55 + st * 0.12) + st * 0.33 + sp.ph) % 1;
        const stX = sp.x + Math.sin(t * 2.4 + st * 2) * (sp.w * 0.7) + (st - 1) * sp.w * 0.45;
        const stY = HORIZON_Y + 2 - stP * 26;
        const stR = sp.w * (0.65 + stP * 0.9);
        const stGrad = ctx.createRadialGradient(stX, stY, 1, stX, stY, stR);
        stGrad.addColorStop(0, `rgba(251, 146, 60, ${0.24 * (1 - stP)})`);
        stGrad.addColorStop(0.6, `rgba(159, 18, 57, ${0.14 * (1 - stP)})`);
        stGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = stGrad;
        ctx.beginPath();
        ctx.arc(stX, stY, stR, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Violent Boiling Plunge Crater Glow & Concentric Outward Lava Lake Ripples
      const mistR = sp.w * 3.1;
      const mistGrad = ctx.createRadialGradient(sp.x, HORIZON_Y + 5, 2, sp.x, HORIZON_Y + 3, mistR);
      mistGrad.addColorStop(0, 'rgba(254, 240, 138, 0.88)');
      mistGrad.addColorStop(0.42, 'rgba(249, 115, 22, 0.5)');
      mistGrad.addColorStop(0.75, 'rgba(220, 38, 38, 0.24)');
      mistGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = mistGrad;
      ctx.beginPath();
      ctx.ellipse(sp.x, HORIZON_Y + 4, mistR, mistR * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();

      for (let rp = 0; rp < 2; rp++) {
        const rpP = (t * 0.85 + rp * 0.5 + sp.ph * 0.3) % 1;
        const rpRx = sp.w * (0.9 + rpP * 2.4);
        const rpRy = sp.w * (0.28 + rpP * 0.72);
        ctx.strokeStyle = rp === 0 ? `rgba(254, 240, 138, ${(1 - rpP) * 0.78})` : `rgba(249, 115, 22, ${(1 - rpP) * 0.68})`;
        ctx.lineWidth = 1.8 * (1 - rpP * 0.45);
        ctx.beginPath();
        ctx.ellipse(sp.x, HORIZON_Y + 5, rpRx, rpRy, 0, 0, Math.PI);
        ctx.stroke();
      }

      // 8. 10 Animated Ballistic Magma Droplets & Ember Trails Arcing Out of Plunge Splash
      for (let d = 0; d < 10; d++) {
        const dc = (t * (1.35 + (d % 4) * 0.2) + d * 0.17 + sp.ph) % 1;
        const arcDir = d % 2 === 0 ? 1 : -1;
        const reach = 5 + d * 2.6;
        const dx = sp.x + arcDir * reach * dc;
        const peak = 10 + (d % 4) * 5.2;
        const dy = HORIZON_Y + 6 - Math.sin(dc * Math.PI) * peak;
        const prevDc = Math.max(0, dc - 0.08);
        const pxOld = sp.x + arcDir * reach * prevDc;
        const pyOld = HORIZON_Y + 6 - Math.sin(prevDc * Math.PI) * peak;

        ctx.strokeStyle = d % 3 === 0 ? 'rgba(254, 240, 138, 0.75)' : 'rgba(249, 115, 22, 0.72)';
        ctx.lineWidth = 1.2 * (1 - dc * 0.35);
        ctx.beginPath();
        ctx.moveTo(pxOld, pyOld);
        ctx.lineTo(dx, dy);
        ctx.stroke();

        ctx.fillStyle = d % 2 === 0 ? '#fde047' : '#fb923c';
        ctx.beginPath();
        ctx.arc(dx, dy, 1.55 * (1 - dc * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Swinging chained infernal brazier suspended beneath sky-bridge
    const brSway = Math.sin(t * 2.1) * 3.8;
    ctx.strokeStyle = '#1b040c';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(674, 192);
    ctx.quadraticCurveTo(674 + brSway * 0.4, 210, 674 + brSway, 226);
    ctx.stroke();
    ctx.fillStyle = '#15030a';
    ctx.beginPath();
    ctx.roundRect(669 + brSway, 226, 10, 14, 2.5);
    ctx.fill();
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.arc(674 + brSway, 233, 3.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(674 + brSway, 233, 1.7, 0, Math.PI * 2);
    ctx.fill();

    // Rampart Flame Beacons along citadel battlements + chained obsidian gate monoliths on left shoreline
    for (const brX of [536, 616, 756, 840]) {
      const brY = brX === 536 ? 344 : brX === 616 ? 308 : brX === 756 ? 276 : 272;
      ctx.fillStyle = '#1b040c';
      ctx.fillRect(brX - 3, brY - 7, 6, 7);
      const flH = 8 + Math.sin(t * 9.8 + brX) * 2.4;
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(brX - 3.5, brY - 7);
      ctx.quadraticCurveTo(brX, brY - 7 - flH, brX + 3.5, brY - 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(brX, brY - 9.5, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Distant Monumental Sunken Hell-Gate Arch & Chained Obsidian Monolith flanking mid-horizon (x = 418..486)
    ctx.fillStyle = '#18040b';
    ctx.beginPath();
    ctx.moveTo(418, HORIZON_Y + 18);
    ctx.lineTo(426, 336);
    ctx.lineTo(438, 314);
    ctx.lineTo(450, 338);
    ctx.lineTo(450, HORIZON_Y + 18);
    ctx.closePath();
    ctx.moveTo(468, HORIZON_Y + 18);
    ctx.lineTo(472, 344);
    ctx.lineTo(484, 322);
    ctx.lineTo(494, 346);
    ctx.lineTo(496, HORIZON_Y + 18);
    ctx.closePath();
    ctx.fill();
    // Carved glowing crimson runes on the monolith pillars + sagging iron chain connecting to citadel wall
    ctx.fillStyle = `rgba(244, 63, 94, ${0.55 + 0.35 * Math.sin(t * 3.1)})`;
    ctx.fillRect(435, 352, 2.5, 22);
    ctx.fillRect(481, 358, 2.5, 20);
    ctx.strokeStyle = '#24050e';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(444, 348);
    ctx.quadraticCurveTo(460, 366 + Math.sin(t * 1.9) * 1.6, 476, 352);
    ctx.moveTo(488, 350);
    ctx.quadraticCurveTo(508, 370, 526, 356);
    ctx.stroke();

    // 5d. Grounded Right Obsidian Infernal Forge Wharf (x = 845..1040, firmly resting at HORIZON_Y)
    ctx.fillStyle = '#2d0614';
    ctx.fillRect(855, 368, 185, 76);
    ctx.beginPath();
    ctx.moveTo(862, 370);
    ctx.lineTo(862, 344);
    ctx.lineTo(884, 322);
    ctx.lineTo(906, 344);
    ctx.lineTo(906, 370);
    ctx.moveTo(912, 372);
    ctx.lineTo(912, 336);
    ctx.lineTo(938, 312);
    ctx.lineTo(964, 336);
    ctx.lineTo(964, 372);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a040c';
    ctx.fillRect(852, 404, 190, 5);
    for (let pxPost = 856; pxPost < W + 70; pxPost += 20) {
      ctx.fillRect(pxPost, 404, 4.5, 36);
    }
    ctx.fillStyle = '#fb923c';
    drawHellGothicWindow(880, 348, 5, 7);
    drawHellGothicWindow(934, 342, 6, 8);

    // 5e. Hero Kael's Grounded Volcanic Cliff Overlook (x = 272..394, anchored smoothly into magma shoreline)
    const cliffGrad = ctx.createLinearGradient(272, 398, 394, HORIZON_Y + 18);
    cliffGrad.addColorStop(0, '#2a0714');
    cliffGrad.addColorStop(0.5, '#17040b');
    cliffGrad.addColorStop(1, '#090205');
    ctx.fillStyle = cliffGrad;
    ctx.beginPath();
    ctx.moveTo(270, HORIZON_Y + 16);
    ctx.lineTo(294, 402);
    ctx.lineTo(378, 400);
    ctx.lineTo(398, HORIZON_Y + 16);
    ctx.closePath();
    ctx.fill();

    // Glowing obsidian cliff rim & carved magma rune strip
    const cliffRim = ctx.createLinearGradient(294, 400, 378, 400);
    cliffRim.addColorStop(0, '#9f1239');
    cliffRim.addColorStop(0.55, '#f97316');
    cliffRim.addColorStop(1, '#fde047');
    ctx.fillStyle = cliffRim;
    ctx.beginPath();
    ctx.roundRect(294, 399.5, 84, 3, 1.5);
    ctx.fill();

    // Sculpted Infernal Iron Brazier & Flickering Tear-Drop Magma Flame
    ctx.fillStyle = '#240611';
    ctx.fillRect(362, 388, 7, 12);
    ctx.fillStyle = '#4c0b1e';
    ctx.beginPath();
    ctx.roundRect(359, 385.5, 13, 3.5, 1.5);
    ctx.fill();
    const flameTipY = 372 + Math.sin(t * 9.5) * 2.6;
    const flameSway = Math.sin(t * 7.2) * 2.1;
    ctx.fillStyle = '#f97316';
    ctx.beginPath();
    ctx.moveTo(361, 386);
    ctx.quadraticCurveTo(360, 379, 365.5 + flameSway, flameTipY);
    ctx.quadraticCurveTo(371, 379, 370, 386);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(363, 386);
    ctx.quadraticCurveTo(363.5, 381, 365.5 + flameSway * 0.6, flameTipY + 4);
    ctx.quadraticCurveTo(367.5, 381, 368, 386);
    ctx.closePath();
    ctx.fill();

    // Warm flickering fire bounce lighting Kael
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const bAura = ctx.createRadialGradient(365.5, 381, 2, 365.5, 381, 46);
    bAura.addColorStop(0, 'rgba(249, 115, 22, 0.44)');
    bAura.addColorStop(0.45, 'rgba(225, 29, 72, 0.18)');
    bAura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bAura;
    ctx.beginPath();
    ctx.arc(365.5, 381, 46, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Hero Kael Sprite + Flowing Crimson-Obsidian Bezier Cape
    const heroX = 324;
    const heroY = 365;
    const heroFrame = Math.floor(t * 5) % HERO_FRAME_COUNTS.idle;
    ctx.fillStyle = 'rgba(8, 2, 10, 0.7)';
    ctx.beginPath();
    ctx.ellipse(heroX + 12, 400, 14, 2.8, 0, 0, Math.PI * 2);
    ctx.fill();

    const capeGrad = ctx.createLinearGradient(heroX + 8, heroY + 12, heroX - 36, heroY + 28);
    capeGrad.addColorStop(0, '#4c0519');
    capeGrad.addColorStop(0.6, '#be123c');
    capeGrad.addColorStop(1, '#f97316');
    ctx.fillStyle = capeGrad;
    ctx.beginPath();
    ctx.moveTo(heroX + 8, heroY + 12);
    ctx.bezierCurveTo(
      heroX - 10,
      heroY + 10 + Math.sin(t * 5.2) * 3,
      heroX - 24,
      heroY + 22 + Math.cos(t * 5.8) * 3.5,
      heroX - 38,
      heroY + 20 + Math.sin(t * 6.4) * 4
    );
    ctx.quadraticCurveTo(heroX - 20, heroY + 28, heroX + 6, heroY + 22);
    ctx.closePath();
    ctx.fill();

    const heroSpr = getHeroSprite('idle', heroFrame, 1);
    ctx.drawImage(heroSpr, heroX - 8, heroY, 40, 36);
    ctx.restore();

    // 6. Molten Magma Sea with True Inverted Reflections, Ironclad War Barge & Organic Basalt Crust Ripples
    ctx.save();
    ctx.translate(-px * 20, -py * 8);

    // Distant Ironclad Demon War Barge gliding across the magma channel
    const bargeX = 682 + Math.sin(t * 0.28) * 22;
    const bargeY = HORIZON_Y - 5 + Math.sin(t * 1.75) * 1.8;
    ctx.save();
    ctx.translate(bargeX, bargeY);
    ctx.rotate(Math.sin(t * 1.55) * 0.025);
    ctx.fillStyle = '#140309';
    ctx.beginPath();
    ctx.moveTo(-40, -6);
    ctx.quadraticCurveTo(-30, 7, -18, 8);
    ctx.lineTo(24, 8);
    ctx.quadraticCurveTo(36, 3, 44, -12);
    ctx.lineTo(26, -4);
    ctx.lineTo(-28, -4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#24050f';
    ctx.fillRect(-2, -52, 3, 48);
    ctx.beginPath();
    ctx.moveTo(1, -48);
    ctx.quadraticCurveTo(24, -30, 22, -12);
    ctx.lineTo(1, -10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(-32, -8, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Clipped Organic Fractured Molten Magma Ocean Plane (HORIZON_Y..540)
    ctx.save();
    ctx.beginPath();
    ctx.rect(-80, HORIZON_Y, W + 160, H - HORIZON_Y + 24);
    ctx.clip();

    const lavaSea = ctx.createLinearGradient(0, HORIZON_Y, 0, 526);
    lavaSea.addColorStop(0, '#590b12');
    lavaSea.addColorStop(0.22, '#991b1b');
    lavaSea.addColorStop(0.55, '#c2410c');
    lavaSea.addColorStop(0.82, '#7c2d12');
    lavaSea.addColorStop(1, '#140308');
    ctx.fillStyle = lavaSea;
    ctx.fillRect(-80, HORIZON_Y, W + 160, H - HORIZON_Y + 24);

    // Warm Incandescent Eclipse Glow Column across the Magma Ocean
    const sunWashX = 592 + px * 6;
    const seaSunWash = ctx.createRadialGradient(sunWashX, HORIZON_Y + 12, 8, sunWashX, HORIZON_Y + 44, 210);
    seaSunWash.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
    seaSunWash.addColorStop(0.32, 'rgba(249, 115, 22, 0.48)');
    seaSunWash.addColorStop(0.7, 'rgba(190, 18, 60, 0.22)');
    seaSunWash.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = seaSunWash;
    ctx.fillRect(-80, HORIZON_Y, W + 160, 108);

    // Inverted Reflections of Citadel Bastion, Spires, & Kael's Cliff
    ctx.save();
    ctx.translate(px * 6, py * 2);
    ctx.fillStyle = 'rgba(20, 3, 9, 0.54)';
    ctx.beginPath();
    ctx.moveTo(510, HORIZON_Y);
    ctx.lineTo(548, HORIZON_Y + 64);
    ctx.lineTo(634, HORIZON_Y + 78);
    ctx.lineTo(718, HORIZON_Y + 92);
    ctx.lineTo(804, HORIZON_Y + 96);
    ctx.lineTo(892, HORIZON_Y + 76);
    ctx.lineTo(960, HORIZON_Y + 46);
    ctx.lineTo(990, HORIZON_Y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(18, 3, 9, 0.5)';
    ctx.beginPath();
    ctx.moveTo(272, HORIZON_Y);
    ctx.lineTo(296, HORIZON_Y + 20);
    ctx.lineTo(376, HORIZON_Y + 20);
    ctx.lineTo(396, HORIZON_Y);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Organic Wavy Flowing Magma Currents winding smoothly across the sea (NO straight stripe blinds!)
    ctx.save();
    for (let c = 0; c < 6; c++) {
      const baseY = HORIZON_Y + 8 + c * 13;
      const depth = (baseY - HORIZON_Y) / 86;
      const flowShift = Math.sin(t * (1.1 + c * 0.14) + c * 1.7) * (18 + depth * 22);
      const waveAmp = 2.6 + depth * 4.5;
      ctx.beginPath();
      for (let rx = -80; rx <= W + 80; rx += 24) {
        const wy =
          baseY +
          Math.sin((rx + flowShift) * (0.019 - depth * 0.006) + t * 1.6 + c) * waveAmp +
          Math.cos((rx - flowShift * 0.6) * 0.037 - t * 1.2) * (waveAmp * 0.45);
        if (rx === -80) ctx.moveTo(rx, wy);
        else ctx.lineTo(rx, wy);
      }
      for (let rx = W + 80; rx >= -80; rx -= 24) {
        const wy =
          baseY +
          3.2 +
          depth * 5.2 +
          Math.sin((rx + flowShift) * (0.019 - depth * 0.006) + t * 1.6 + c + 0.5) * waveAmp;
        ctx.lineTo(rx, wy);
      }
      ctx.closePath();
      const currGrad = ctx.createLinearGradient(0, baseY - waveAmp, W, baseY + waveAmp);
      currGrad.addColorStop(0, 'rgba(220, 38, 38, 0.34)');
      currGrad.addColorStop(0.45, 'rgba(249, 115, 22, 0.52)');
      currGrad.addColorStop(0.62, 'rgba(253, 224, 71, 0.64)');
      currGrad.addColorStop(1, 'rgba(234, 88, 12, 0.38)');
      ctx.fillStyle = currGrad;
      ctx.fill();
    }

    // Incandescent Waterfall & Eclipse Magma River Reflections shimmering down toward foreground
    for (const rSrc of [
      { x: 598, w: 18, col: 'rgba(251, 146, 60, 0.48)' },
      { x: sunWashX, w: 68, col: 'rgba(253, 224, 71, 0.54)' },
      { x: 742, w: 26, col: 'rgba(251, 146, 60, 0.5)' },
      { x: 874, w: 20, col: 'rgba(249, 115, 22, 0.42)' },
    ]) {
      ctx.beginPath();
      for (let seg = 0; seg < 10; seg++) {
        const ry = HORIZON_Y + 4 + seg * 7.8;
        const depth = seg / 9;
        const sway = Math.sin(t * 2.8 + seg * 0.9 + rSrc.x * 0.05) * (4 + depth * 12);
        const rw = rSrc.w * (0.5 + depth * 0.85) + Math.sin(t * 3.5 + seg) * 4;
        ctx.moveTo(rSrc.x - rw * 0.5 + sway, ry);
        ctx.quadraticCurveTo(rSrc.x + sway, ry + 2.2, rSrc.x + rw * 0.5 + sway, ry);
        ctx.quadraticCurveTo(rSrc.x + sway, ry - 1.6, rSrc.x - rw * 0.5 + sway, ry);
      }
      ctx.fillStyle = rSrc.col;
      ctx.fill();
    }
    ctx.restore();

    // Floating Angular Faceted Cooled Basalt / Obsidian Crust Islands with Glowing Molten Seam Edges!
    const crustPlates = [
      { bx: 82, py: HORIZON_Y + 18, w: 48, h: 9.5, spd: 5.5 },
      { bx: 248, py: HORIZON_Y + 42, w: 64, h: 12.5, spd: 7.2 },
      { bx: 410, py: HORIZON_Y + 24, w: 54, h: 10, spd: 6.1 },
      { bx: 540, py: HORIZON_Y + 56, w: 72, h: 13.5, spd: 8.4 },
      { bx: 695, py: HORIZON_Y + 34, w: 58, h: 10.5, spd: 6.8 },
      { bx: 842, py: HORIZON_Y + 60, w: 74, h: 14, spd: 8.8 },
      { bx: 945, py: HORIZON_Y + 22, w: 44, h: 8.5, spd: 5.2 },
    ];
    for (let i = 0; i < crustPlates.length; i++) {
      const cp = crustPlates[i];
      const cxP = ((cp.bx + t * cp.spd) % (W + 180)) - 90;
      const cyP = cp.py + Math.sin(t * 1.8 + i * 1.4) * 1.6;
      const hw = cp.w * 0.5;
      const hh = cp.h * 0.5;
      // Bright molten glow seam where hot magma wells up underneath the basalt slab
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.72)' : 'rgba(249, 115, 22, 0.76)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cxP - hw, cyP + hh * 0.15);
      ctx.lineTo(cxP - hw * 0.58, cyP - hh * 0.78);
      ctx.lineTo(cxP + hw * 0.12, cyP - hh * 0.92);
      ctx.lineTo(cxP + hw * 0.86, cyP - hh * 0.35);
      ctx.lineTo(cxP + hw, cyP + hh * 0.42);
      ctx.lineTo(cxP + hw * 0.3, cyP + hh * 0.92);
      ctx.lineTo(cxP - hw * 0.64, cyP + hh * 0.8);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#18040a';
      ctx.fill();
      // Subtle top rock ridge highlight
      ctx.strokeStyle = 'rgba(127, 29, 29, 0.48)';
      ctx.lineWidth = 1.0;
      ctx.beginPath();
      ctx.moveTo(cxP - hw * 0.48, cyP - hh * 0.1);
      ctx.lineTo(cxP + hw * 0.35, cyP - hh * 0.2);
      ctx.stroke();
    }

    // Animated Swelling & Popping Volcanic Magma Bubbles/Blisters
    for (let b = 0; b < 14; b++) {
      const bProg = (t * (0.45 + (b % 4) * 0.12) + b * 0.21) % 1;
      const bx = ((b * 79 + 42) % (W - 60)) + 30;
      const by = HORIZON_Y + 12 + ((b * 29) % 62);
      const bRad = Math.max(1.2, (2.2 + (b % 3) * 1.4) * Math.sin(bProg * Math.PI));
      ctx.fillStyle = b % 2 === 0 ? `rgba(253, 224, 71, ${(1 - bProg) * 0.85})` : `rgba(249, 115, 22, ${(1 - bProg) * 0.82})`;
      ctx.beginPath();
      ctx.ellipse(bx, by, bRad * 1.45, bRad * 0.78, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Grounded Jagged Basalt Sea-Stack Formations breaking the magma horizon with glowing volcanic fissures
    for (const rock of [
      { rx: 472, ry: HORIZON_Y + 34, w: 38, h: 32 },
      { rx: 816, ry: HORIZON_Y + 46, w: 46, h: 36 },
      { rx: 148, ry: HORIZON_Y + 48, w: 42, h: 28 },
    ]) {
      ctx.fillStyle = '#140308';
      ctx.beginPath();
      ctx.moveTo(rock.rx - rock.w * 0.55, rock.ry);
      ctx.lineTo(rock.rx - rock.w * 0.25, rock.ry - rock.h * 0.85);
      ctx.lineTo(rock.rx + rock.w * 0.05, rock.ry - rock.h);
      ctx.lineTo(rock.rx + rock.w * 0.35, rock.ry - rock.h * 0.62);
      ctx.lineTo(rock.rx + rock.w * 0.55, rock.ry);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.62)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(rock.rx - rock.w * 0.1, rock.ry - rock.h * 0.65);
      ctx.lineTo(rock.rx + rock.w * 0.04, rock.ry - rock.h * 0.28);
      ctx.lineTo(rock.rx - rock.w * 0.06, rock.ry);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(253, 224, 71, 0.75)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(rock.rx - rock.w * 0.55, rock.ry);
      ctx.quadraticCurveTo(rock.rx, rock.ry + 3.5, rock.rx + rock.w * 0.55, rock.ry);
      ctx.stroke();
    }
    ctx.restore(); // end ocean clip

    // 7. Continuous Sculpted Obsidian Foreground Shoreline Bank, Charred Reeds & Ember Swarms
    const groundY = (x: number): number => {
      const clampedX = Math.max(0, Math.min(W, x));
      const edgeLift = Math.pow(Math.abs(clampedX - W * 0.5) / (W * 0.5), 1.8) * 14;
      const mound = Math.sin(x * 0.017) * 3.5 + Math.cos(x * 0.043) * 2.0;
      return 513 - edgeLift + mound;
    };

    ctx.fillStyle = '#070206';
    ctx.beginPath();
    ctx.moveTo(-80, H + 40);
    for (let gx = -80; gx <= W + 80; gx += 8) {
      ctx.lineTo(gx, groundY(gx));
    }
    ctx.lineTo(W + 80, H + 40);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = '#58111c';
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    for (let gx = -80; gx <= W + 80; gx += 8) {
      if (gx === -80) ctx.moveTo(gx, groundY(gx) + 1);
      else ctx.lineTo(gx, groundY(gx) + 1);
    }
    ctx.stroke();

    // Batched charred obsidian-crimson grass blades swaying in rising volcanic updrafts
    ctx.fillStyle = '#18050d';
    ctx.beginPath();
    for (let gx = -75; gx < W + 75; gx += 5.2) {
      const gy = groundY(gx) + 3;
      const edgeScale = gx < 220 || gx > 720 ? 1.38 : 0.9;
      const h = (13 + (Math.abs(gx * 23) % 19)) * edgeScale;
      const spread = (Math.abs(gx * 13) % 7) - 3;
      const wind = Math.sin(t * 3.1 - gx * 0.025) * 6.2;
      const lean = spread + wind;
      const tipX = gx + lean;
      const tipY = gy - h;
      ctx.moveTo(gx - 1.3, gy);
      ctx.quadraticCurveTo(gx + lean * 0.36 - 0.5, gy - h * 0.56, tipX, tipY);
      ctx.quadraticCurveTo(gx + lean * 0.36 + 0.65, gy - h * 0.56, gx + 1.3, gy);
      ctx.closePath();
    }
    ctx.fill();

    // Rising Hell Embers & Glowing Sparks Across Whole Screen
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 42; i++) {
      const cycle = (t * (0.14 + (i % 5) * 0.04) + i * 0.13) % 1;
      const ex = ((i * 73 + Math.sin(t * 1.4 + i) * 24) % W + W) % W;
      const ey = H - cycle * (H + 20);
      const alpha = Math.sin(cycle * Math.PI) * 0.82;
      ctx.fillStyle =
        i % 3 === 0
          ? `rgba(253, 224, 71, ${alpha})`
          : i % 3 === 1
          ? `rgba(249, 115, 22, ${alpha})`
          : `rgba(244, 63, 94, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ex, ey, i % 4 === 0 ? 2.1 : 1.35, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    ctx.restore(); // Close foreground parallax

    // 8. Left UI Readability Scrim & Cinematic Vignette
    const leftScrim = ctx.createLinearGradient(0, 0, W * 0.48, 0);
    leftScrim.addColorStop(0, 'rgba(8, 2, 10, 0.72)');
    leftScrim.addColorStop(0.65, 'rgba(8, 2, 10, 0.28)');
    leftScrim.addColorStop(1, 'rgba(8, 2, 10, 0)');
    ctx.fillStyle = leftScrim;
    ctx.fillRect(0, 0, W * 0.5, H);

    const vignette = ctx.createRadialGradient(W * 0.54, H * 0.48, W * 0.26, W * 0.5, H * 0.5, W * 0.72);
    vignette.addColorStop(0, 'rgba(0, 0, 0, 0)');
    vignette.addColorStop(1, 'rgba(5, 1, 7, 0.48)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, W, H);

    ctx.restore();
  }

  private renderParallaxBackground(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const t = this.worldTime;
    renderWorldBackground25D(
      ctx,
      this.level.theme,
      pal,
      this.camX,
      this.camY,
      t,
      WORLD_W,
      WORLD_H
    );

    // 8. Volumetric 2.5D Ambient Fireflies / Embers / Starlight Motes (Multi-Hue Chromatic Shimmer)
    const isHell = (this.level.phase ?? 1) === 2;
    const motePalette = isHell
      ? ['#fde047', '#fb923c', '#f43f5e', '#c084fc']
      : [pal.ambientParticle, '#67e8f9', '#fde047', '#e879f9', '#34d399'];
    ctx.save();
    if (!isHell) ctx.globalCompositeOperation = 'lighter';
    for (let mi = 0; mi < this.ambientMotes.length; mi++) {
      const m = this.ambientMotes[mi];
      const alpha = 0.38 + 0.5 * Math.sin(t * 3.1 + m.phase);
      ctx.globalAlpha = Math.max(0.14, alpha);
      const r = Math.max(0.95, m.size * 0.62);
      const outerCol = motePalette[mi % motePalette.length];
      const innerCol = isHell ? '#fde047' : motePalette[(mi + 2) % motePalette.length];

      ctx.fillStyle = outerCol;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - r * 2.1);
      ctx.lineTo(m.x + r * 0.42, m.y - r * 0.42);
      ctx.lineTo(m.x + r * 1.9, m.y);
      ctx.lineTo(m.x + r * 0.42, m.y + r * 0.42);
      ctx.lineTo(m.x, m.y + r * 2.1);
      ctx.lineTo(m.x - r * 0.42, m.y + r * 0.42);
      ctx.lineTo(m.x - r * 1.9, m.y);
      ctx.lineTo(m.x - r * 0.42, m.y - r * 0.42);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = innerCol;
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - r * 0.85);
      ctx.lineTo(m.x + r * 0.72, m.y);
      ctx.lineTo(m.x, m.y + r * 0.85);
      ctx.lineTo(m.x - r * 0.72, m.y);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private renderDeadCellsPropsHD(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const startTx = Math.max(1, Math.floor(this.camX / TILE) - 1);
    const endTx = Math.min(this.mapW - 2, Math.ceil((this.camX + WORLD_W) / TILE) + 1);
    const t = this.worldTime;
    const theme = this.level.theme;
    const isHell = (this.level.phase ?? 1) === 2;

    const propDark = pal.tileBodyDark;
    const propBody = pal.tileBody;
    const propLight = pal.tileBodyLight;
    const propRim = pal.tileTrim;
    const isOrganicVine = theme === 'forest' || theme === 'yggdrasil';
    const flameOuter =
      theme === 'caves'
        ? '#38bdf8'
        : theme === 'alchemy_lab'
        ? '#e879f9'
        : theme === 'necropolis'
        ? '#84cc16'
        : theme === 'yggdrasil' || theme === 'forest'
        ? '#34d399'
        : theme === 'armada'
        ? '#38bdf8'
        : theme === 'sanctum'
        ? '#2dd4bf'
        : theme === 'secret'
        ? '#fde047'
        : theme === 'hell_void' || theme === 'hell_nightmare'
        ? '#c084fc'
        : theme === 'hell_obsidian'
        ? '#2dd4bf'
        : theme === 'hell_crimson' || theme === 'hell_throne'
        ? '#f43f5e'
        : '#f97316';
    const flameInner = isHell
      ? theme === 'hell_void' || theme === 'hell_nightmare'
        ? '#f0abfc'
        : theme === 'hell_obsidian'
        ? '#5eead4'
        : theme === 'hell_crimson'
        ? '#fb7185'
        : '#fde047'
      : theme === 'caves' || theme === 'armada'
      ? '#e0f2fe'
      : theme === 'necropolis' || theme === 'forest'
      ? '#ecfccb'
      : '#fef08a';
    const glowRgba =
      theme === 'caves' || theme === 'armada'
        ? 'rgba(56, 189, 248, 0.5)'
        : theme === 'alchemy_lab'
        ? 'rgba(232, 121, 249, 0.5)'
        : theme === 'necropolis'
        ? 'rgba(132, 204, 22, 0.48)'
        : theme === 'forest' || theme === 'yggdrasil'
        ? 'rgba(52, 211, 153, 0.48)'
        : theme === 'sanctum'
        ? 'rgba(45, 212, 191, 0.5)'
        : theme === 'secret'
        ? 'rgba(253, 224, 71, 0.54)'
        : theme === 'hell_void' || theme === 'hell_nightmare'
        ? 'rgba(192, 132, 252, 0.52)'
        : theme === 'hell_obsidian'
        ? 'rgba(45, 212, 191, 0.5)'
        : theme === 'hell_crimson' || theme === 'stronghold' || theme === 'hell_throne'
        ? 'rgba(244, 63, 94, 0.5)'
        : 'rgba(251, 146, 60, 0.54)';

    for (let tx = startTx; tx <= endTx; tx++) {
      // 1. Biome-Adapted Hanging Chains / Forest Vines, Lantern Cages & Rune Pendulums
      if (tx % 7 === 3) {
        for (let ty = 1; ty < this.mapH - 4; ty++) {
          if (
            this.grid[ty][tx] === '#' &&
            this.grid[ty + 1][tx] === '.' &&
            this.grid[ty + 2][tx] === '.' &&
            this.grid[ty + 3][tx] === '.'
          ) {
            const x = tx * TILE + 8;
            const topY = (ty + 1) * TILE;
            const isLongChain = (theme === 'stronghold' || theme === 'hell_chains') && tx % 2 === 0;
            const chainLen = isLongChain ? 44 + ((tx * 5) % 24) : 22 + ((tx * 7) % 16);
            const sway = isLongChain ? 0 : Math.sin(t * 2.1 + tx * 0.7) * 1.8;

            if (isOrganicVine) {
              // Lush swaying mossy forest vine with side leaves & glowing blossom bud
              ctx.strokeStyle = pal.tileTopDark;
              ctx.lineWidth = 1.8;
              ctx.beginPath();
              ctx.moveTo(x, topY);
              ctx.quadraticCurveTo(x + sway * 0.5, topY + chainLen * 0.55, x + sway, topY + chainLen);
              ctx.stroke();
              ctx.strokeStyle = pal.tileTopBase;
              ctx.lineWidth = 0.9;
              ctx.stroke();
              for (let vy = 5; vy < chainLen - 3; vy += 7) {
                const vx = x + (vy / chainLen) * sway;
                const dir = vy % 14 < 7 ? 1 : -1;
                ctx.fillStyle = pal.tileTopLight;
                ctx.beginPath();
                ctx.ellipse(vx + dir * 2.2, topY + vy, 2.0, 0.95, dir * 0.45, 0, Math.PI * 2);
                ctx.fill();
              }
              if (tx % 2 === 1) {
                const cx = x + sway;
                const cy = topY + chainLen;
                ctx.fillStyle = flameOuter;
                ctx.beginPath();
                ctx.arc(cx, cy + 2, 2.4, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = flameInner;
                ctx.beginPath();
                ctx.arc(cx, cy + 1.6, 1.1, 0, Math.PI * 2);
                ctx.fill();
                ctx.save();
                ctx.globalCompositeOperation = 'lighter';
                const g = ctx.createRadialGradient(cx, cy + 2, 1, cx, cy + 2, 16);
                g.addColorStop(0, glowRgba);
                g.addColorStop(1, 'rgba(0,0,0,0)');
                ctx.fillStyle = g;
                ctx.beginPath();
                ctx.arc(cx, cy + 2, 16, 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
              break;
            }

            // Anchor ring bolted into ceiling architrave (gold/brass in clocktower/ruins/sanctum/secret)
            const metalHi =
              theme === 'clocktower' || theme === 'ruins' || theme === 'sanctum' || theme === 'secret'
                ? '#fbbf24'
                : isHell
                ? '#64748b'
                : '#cbd5e1';
            ctx.fillStyle = propDark;
            ctx.fillRect(x - 3, topY - 1, 6, 3);
            ctx.fillStyle = metalHi;
            ctx.fillRect(x - 2, topY - 0.5, 4, 1.5);

            // Smooth interlocking elliptical chain links
            for (let py = 0; py < chainLen; py += 4.5) {
              const ox = (py / chainLen) * sway;
              const isEdge = Math.floor(py / 4.5) % 2 === 0;
              ctx.strokeStyle = propDark;
              ctx.lineWidth = 2;
              ctx.beginPath();
              if (isEdge) {
                ctx.ellipse(x + ox, topY + py + 2, 1.35, 2.2, 0, 0, Math.PI * 2);
              } else {
                ctx.moveTo(x + ox, topY + py);
                ctx.lineTo(x + ox, topY + py + 4);
              }
              ctx.stroke();

              ctx.strokeStyle = isEdge ? metalHi : propLight;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              if (isEdge) {
                ctx.ellipse(x + ox, topY + py + 2, 1.35, 2.2, 0, 0, Math.PI * 2);
              } else {
                ctx.moveTo(x + ox, topY + py + 0.5);
                ctx.lineTo(x + ox, topY + py + 3.5);
              }
              ctx.stroke();
            }

            if (!isLongChain && tx % 2 === 1) {
              const cx = x + sway;
              const cy = topY + chainLen;
              const isPendulum = (tx + ty) % 3 === 0;
              if (isPendulum) {
                // Beveled faceted Rune Pendulum matching biome glow
                ctx.fillStyle = propDark;
                ctx.beginPath();
                ctx.moveTo(cx, cy - 1);
                ctx.lineTo(cx + 7, cy + 6.5);
                ctx.lineTo(cx, cy + 14.5);
                ctx.lineTo(cx - 7, cy + 6.5);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = propBody;
                ctx.beginPath();
                ctx.moveTo(cx, cy + 0.5);
                ctx.lineTo(cx + 5.5, cy + 6.5);
                ctx.lineTo(cx, cy + 13);
                ctx.lineTo(cx - 5.5, cy + 6.5);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = propLight;
                ctx.beginPath();
                ctx.moveTo(cx, cy + 0.5);
                ctx.lineTo(cx - 5.5, cy + 6.5);
                ctx.lineTo(cx, cy + 6.5);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = flameOuter;
                ctx.beginPath();
                ctx.arc(cx, cy + 6.5, 2.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = flameInner;
                ctx.beginPath();
                ctx.arc(cx, cy + 6.5, 1, 0, Math.PI * 2);
                ctx.fill();
              } else {
                // Ornate Peaked Lantern Cage
                ctx.fillStyle = propDark;
                ctx.beginPath();
                ctx.moveTo(cx - 5.5, cy + 2);
                ctx.lineTo(cx, cy - 2);
                ctx.lineTo(cx + 5.5, cy + 2);
                ctx.lineTo(cx + 4.5, cy + 11.5);
                ctx.lineTo(cx - 4.5, cy + 11.5);
                ctx.closePath();
                ctx.fill();
                ctx.strokeStyle = metalHi;
                ctx.lineWidth = 0.9;
                ctx.strokeRect(cx - 4, cy + 2, 8, 8.5);
                ctx.beginPath();
                ctx.moveTo(cx - 1.5, cy + 2);
                ctx.lineTo(cx - 1.5, cy + 10.5);
                ctx.moveTo(cx + 1.5, cy + 2);
                ctx.lineTo(cx + 1.5, cy + 10.5);
                ctx.stroke();
                ctx.fillStyle = flameOuter;
                ctx.beginPath();
                ctx.arc(cx, cy + 6.2, 2.2, 0, Math.PI * 2);
                ctx.fill();
                ctx.fillStyle = flameInner;
                ctx.beginPath();
                ctx.arc(cx, cy + 6, 1, 0, Math.PI * 2);
                ctx.fill();
              }
              ctx.save();
              ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
              const g = ctx.createRadialGradient(cx, cy + 6, 1, cx, cy + 6, 18);
              g.addColorStop(0, glowRgba);
              g.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = g;
              ctx.beginPath();
              ctx.arc(cx, cy + 6, 18, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
            }
            break;
          }
        }
      }

      // 2. Monumental Surface Courtyard Structures: Biome-Tinted Archways, Crypt Alcoves, Crystals, Obelisks & Braziers
      if (tx % 5 === 2) {
        for (let ty = 3; ty < this.mapH - 1; ty++) {
          if (
            this.grid[ty][tx] === '.' &&
            this.grid[ty - 1][tx] === '.' &&
            this.grid[ty + 1][tx] === '#' &&
            tx + 1 < this.mapW &&
            this.grid[ty + 1][tx + 1] === '#' &&
            this.grid[ty][tx + 1] === '.'
          ) {
            const fx = tx * TILE;
            const fy = (ty + 1) * TILE;
            const variant = tx % 5;
            if (variant === 0) {
              // Weathered Biome Memorial Arch Pillar & Rubble
              ctx.fillStyle = propBody;
              ctx.fillRect(fx + 3, fy - 24, 6, 24);
              ctx.fillRect(fx + 18, fy - 18, 6, 18);
              ctx.fillStyle = propLight;
              ctx.fillRect(fx + 4, fy - 23, 2, 22);
              ctx.fillRect(fx + 19, fy - 17, 2, 16);
              // Broken arch lintel atop left column
              ctx.fillStyle = propLight;
              ctx.beginPath();
              ctx.moveTo(fx + 1, fy - 24);
              ctx.lineTo(fx + 16, fy - 24);
              ctx.lineTo(fx + 13, fy - 29);
              ctx.lineTo(fx + 2, fy - 29);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = pal.tileTopBase;
              ctx.fillRect(fx + 2, fy - 29, 10, 1.8);
              // Smooth biome rubble mound
              ctx.fillStyle = propDark;
              ctx.beginPath();
              ctx.moveTo(fx + 1, fy);
              ctx.quadraticCurveTo(fx + 10, fy - 11, fx + 25, fy);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = propBody;
              ctx.beginPath();
              ctx.roundRect(fx + 7, fy - 8, 8, 8, 2);
              ctx.roundRect(fx + 16, fy - 5, 6, 5, 1.5);
              ctx.fill();
              ctx.fillStyle = propLight;
              ctx.fillRect(fx + 8, fy - 8, 6, 1.4);
            } else if (variant === 1) {
              // Recessed Arched Alcove with Gate & Flickering Biome Vigil Flame
              const alcGrad = ctx.createLinearGradient(fx, fy - 26, fx, fy);
              alcGrad.addColorStop(0, propLight);
              alcGrad.addColorStop(1, propDark);
              ctx.fillStyle = alcGrad;
              ctx.beginPath();
              ctx.moveTo(fx + 1, fy);
              ctx.lineTo(fx + 1, fy - 18);
              ctx.quadraticCurveTo(fx + 12, fy - 31, fx + 23, fy - 18);
              ctx.lineTo(fx + 23, fy);
              ctx.closePath();
              ctx.fill();
              ctx.strokeStyle = propRim;
              ctx.lineWidth = 1.05;
              ctx.stroke();

              // Recessed dark chamber & iron bars
              ctx.fillStyle = propDark;
              ctx.beginPath();
              ctx.moveTo(fx + 5, fy);
              ctx.lineTo(fx + 5, fy - 15);
              ctx.quadraticCurveTo(fx + 12, fy - 24, fx + 19, fy - 15);
              ctx.lineTo(fx + 19, fy);
              ctx.closePath();
              ctx.fill();

              // Warm flickering vigil flame inside alcove
              ctx.save();
              ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
              const cGlow = ctx.createRadialGradient(fx + 12, fy - 5, 0.5, fx + 12, fy - 5, 9);
              cGlow.addColorStop(0, glowRgba);
              cGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = cGlow;
              ctx.beginPath();
              ctx.arc(fx + 12, fy - 5, 9, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
              ctx.fillStyle = flameInner;
              ctx.beginPath();
              ctx.arc(fx + 12, fy - 4.5 + Math.sin(t * 9 + fx) * 0.4, 1.3, 0, Math.PI * 2);
              ctx.fill();

              // Wrought-iron gate bars
              ctx.strokeStyle = propLight;
              ctx.lineWidth = 1;
              for (let bx = 7.5; bx <= 16.5; bx += 3) {
                ctx.beginPath();
                ctx.moveTo(fx + bx, fy - 17);
                ctx.lineTo(fx + bx, fy);
                ctx.stroke();
              }
              ctx.fillStyle = propRim;
              ctx.beginPath();
              ctx.roundRect(fx + 24, fy - 4, 6, 4, 1);
              ctx.fill();
            } else if (variant === 2) {
              // Multi-Faceted Glowing Biome Crystal Geode Cluster
              ctx.fillStyle = propDark;
              ctx.beginPath();
              ctx.roundRect(fx + 2, fy - 4, 17, 4, 1.5);
              ctx.fill();
              ctx.save();
              ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
              const cg = ctx.createRadialGradient(fx + 10, fy - 10, 1, fx + 10, fy - 10, 20);
              cg.addColorStop(0, glowRgba);
              cg.addColorStop(1, 'rgba(0,0,0,0)');
              ctx.fillStyle = cg;
              ctx.beginPath();
              ctx.arc(fx + 10, fy - 10, 20, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();

              const cDark = pal.spikeDark;
              const cMid = pal.spikeMid;
              const cHi = pal.spikeLight;
              const drawCrystal = (cx: number, h: number, w: number, tilt: number) => {
                ctx.fillStyle = cDark;
                ctx.beginPath();
                ctx.moveTo(cx - w, fy - 2);
                ctx.lineTo(cx - w * 0.7 + tilt * 0.4, fy - h * 0.65);
                ctx.lineTo(cx + tilt, fy - h);
                ctx.lineTo(cx + w * 0.8 + tilt * 0.4, fy - h * 0.6);
                ctx.lineTo(cx + w, fy - 2);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = cMid;
                ctx.beginPath();
                ctx.moveTo(cx - w * 0.7, fy - 2);
                ctx.lineTo(cx + tilt, fy - h);
                ctx.lineTo(cx + w * 0.3, fy - 2);
                ctx.closePath();
                ctx.fill();
                ctx.fillStyle = cHi;
                ctx.beginPath();
                ctx.moveTo(cx - w * 0.25, fy - 3);
                ctx.lineTo(cx + tilt, fy - h + 1);
                ctx.lineTo(cx + 0.4, fy - h * 0.45);
                ctx.closePath();
                ctx.fill();
              };
              drawCrystal(fx + 5.5, 13, 2.5, -1.5);
              drawCrystal(fx + 10.5, 19, 3.2, 0.3);
              drawCrystal(fx + 15.5, 11, 2.3, 1.8);
            } else if (variant === 3) {
              // Stepped Carved Waystone Obelisk (or Horned Abyssal Monolith in Hell; zero crosses!)
              ctx.fillStyle = propDark;
              ctx.beginPath();
              ctx.roundRect(fx + 1, fy - 5, 22, 5, 1);
              ctx.fill();
              ctx.fillStyle = propBody;
              ctx.beginPath();
              ctx.moveTo(fx + 5, fy - 5);
              ctx.lineTo(fx + 7, fy - 23);
              ctx.lineTo(fx + 12, fy - 27);
              ctx.lineTo(fx + 17, fy - 23);
              ctx.lineTo(fx + 19, fy - 5);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = propLight;
              ctx.beginPath();
              ctx.moveTo(fx + 5, fy - 5);
              ctx.lineTo(fx + 7, fy - 23);
              ctx.lineTo(fx + 12, fy - 27);
              ctx.lineTo(fx + 12, fy - 5);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = pal.tileTopBase;
              ctx.fillRect(fx + 1, fy - 6, 22, 1.8);
              // Glowing etched diamond sigil on obelisk (no cross lines)
              ctx.fillStyle = propRim;
              ctx.beginPath();
              ctx.moveTo(fx + 12, fy - 21);
              ctx.lineTo(fx + 15, fy - 16.5);
              ctx.lineTo(fx + 12, fy - 12);
              ctx.lineTo(fx + 9, fy - 16.5);
              ctx.closePath();
              ctx.fill();
            } else {
              // Ornate Courtyard Brazier Tripod with Animated Biome Flame
              ctx.fillStyle = propDark;
              ctx.beginPath();
              ctx.moveTo(fx + 5, fy);
              ctx.lineTo(fx + 7, fy - 10);
              ctx.lineTo(fx + 15, fy - 10);
              ctx.lineTo(fx + 17, fy);
              ctx.lineTo(fx + 15, fy);
              ctx.lineTo(fx + 13.5, fy - 8);
              ctx.lineTo(fx + 8.5, fy - 8);
              ctx.lineTo(fx + 7, fy);
              ctx.closePath();
              ctx.fill();
              ctx.fillStyle = propLight;
              ctx.beginPath();
              ctx.roundRect(fx + 4.5, fy - 13, 13, 4, 1.5);
              ctx.fill();
              const fFlicker = Math.sin(t * 10 + fx) * 1.2;
              ctx.save();
              ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
              const fg = ctx.createRadialGradient(fx + 11, fy - 15, 1, fx + 11, fy - 15, 15);
              fg.addColorStop(0, glowRgba);
              fg.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = fg;
              ctx.beginPath();
              ctx.arc(fx + 11, fy - 15, 15, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();
              render3DFlameCore(ctx, fx + 11, fy - 15.8 + fFlicker * 0.25, 3.2, t + fx * 0.1, flameOuter, flameInner, isHell);
            }
            break;
          }
        }
      }

      // 3. Classical Undercroft Fluted Columns with Biome-Matched Capitals & Ceiling Corbels
      if (tx % 9 === 5) {
        for (let ty = 6; ty < this.mapH - 1; ty++) {
          if (this.grid[ty][tx] === '.' && this.grid[ty + 1][tx] === '#' && this.grid[ty - 4][tx] === '.') {
            const px = tx * TILE + 2.5;
            const floorY = (ty + 1) * TILE;
            let ceilingY = floorY - 56;
            let hasCeiling = false;
            for (let cty = ty - 1; cty >= Math.max(0, ty - 7); cty--) {
              if (this.grid[cty][tx] === '#') {
                ceilingY = (cty + 1) * TILE;
                hasCeiling = true;
                break;
              }
            }
            const colH = Math.max(34, floorY - ceilingY);
            const colGrad = ctx.createLinearGradient(px, 0, px + 11, 0);
            colGrad.addColorStop(0, propLight);
            colGrad.addColorStop(0.35, propBody);
            colGrad.addColorStop(1, propDark);
            ctx.fillStyle = colGrad;
            ctx.fillRect(px, floorY - colH, 11, colH);

            // Recessed vertical flutes
            ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
            ctx.fillRect(px + 2.5, floorY - colH + 4, 1.2, colH - 8);
            ctx.fillRect(px + 5.5, floorY - colH + 4, 1.2, colH - 8);
            ctx.fillRect(px + 8.5, floorY - colH + 4, 1.2, colH - 8);

            // Stepped plinth base & ornate flared capital
            ctx.fillStyle = propLight;
            ctx.beginPath();
            ctx.roundRect(px - 2.5, floorY - 4, 16, 4, 1);
            ctx.roundRect(px - 2.5, floorY - colH, 16, 4, 1);
            ctx.fill();
            ctx.fillStyle = propRim;
            ctx.fillRect(px - 2.5, floorY - colH, 16, 1.1);
            ctx.fillRect(px - 2.5, floorY - 4, 16, 0.9);

            // Curved stone spandrel arch braces if anchored under a terrace
            if (hasCeiling) {
              ctx.fillStyle = propBody;
              ctx.beginPath();
              ctx.moveTo(px - 2, floorY - colH);
              ctx.lineTo(px - 9, floorY - colH);
              ctx.quadraticCurveTo(px - 2, floorY - colH + 2, px - 1, floorY - colH + 9);
              ctx.closePath();
              ctx.fill();
              ctx.beginPath();
              ctx.moveTo(px + 13, floorY - colH);
              ctx.lineTo(px + 20, floorY - colH);
              ctx.quadraticCurveTo(px + 13, floorY - colH + 2, px + 12, floorY - colH + 9);
              ctx.closePath();
              ctx.fill();
            }

            // Pulsing diamond rune etched onto column center
            ctx.save();
            ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 3.5 + tx);
            ctx.fillStyle = propRim;
            ctx.beginPath();
            ctx.moveTo(px + 5.5, floorY - colH * 0.55 - 3);
            ctx.lineTo(px + 8, floorY - colH * 0.55);
            ctx.lineTo(px + 5.5, floorY - colH * 0.55 + 3);
            ctx.lineTo(px + 3, floorY - colH * 0.55);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            break;
          }
        }
      }

      // 4. Mounted Wall Sconce Torches on Tall Exterior Stone Walls
      if (tx % 8 === 1) {
        for (let ty = 3; ty < this.mapH - 3; ty++) {
          if (
            this.grid[ty][tx] === '#' &&
            this.grid[ty - 1][tx] === '#' &&
            this.grid[ty + 1][tx] === '#'
          ) {
            const side =
              this.grid[ty][tx - 1] === '.'
                ? -1
                : this.grid[ty][tx + 1] === '.'
                ? 1
                : 0;
            if (side !== 0) {
              const wx = side === -1 ? tx * TILE : (tx + 1) * TILE;
              const wy = ty * TILE + 8;
              ctx.strokeStyle = propLight;
              ctx.lineWidth = 1.6;
              ctx.beginPath();
              ctx.moveTo(wx, wy + 2);
              ctx.lineTo(wx + side * 4.5, wy);
              ctx.lineTo(wx + side * 5, wy - 5);
              ctx.stroke();

              const fx = wx + side * 5;
              const fy = wy - 6;
              ctx.save();
              ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
              const tg = ctx.createRadialGradient(fx, fy - 2, 0.5, fx, fy - 2, 16);
              tg.addColorStop(0, glowRgba);
              tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
              ctx.fillStyle = tg;
              ctx.beginPath();
              ctx.arc(fx, fy - 2, 16, 0, Math.PI * 2);
              ctx.fill();
              ctx.restore();

              render3DFlameCore(
                ctx,
                fx,
                fy - 1.5,
                2.5,
                t + tx * 0.2,
                flameOuter,
                flameInner,
                isHell
              );
              break;
            }
          }
        }
      }
    }
  }

  private renderInteractablesHD(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const t = this.worldTime;
    const theme = this.level.theme;
    const isHell = (this.level.phase ?? 1) === 2;
    for (const obj of this.interactables) {
      if (obj.x + obj.w < this.camX - 24 || obj.x > this.camX + WORLD_W + 24) continue;

      if (obj.kind === 'sway_flora') {
        const bx = obj.x + obj.w / 2;
        const by = obj.y + obj.h;
        const sway = obj.swayAngle + Math.sin(t * 2.2 + obj.x * 0.1) * 0.08;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(sway);
        if (theme === 'caves') {
          ctx.fillStyle = '#7e22ce';
          ctx.beginPath();
          ctx.moveTo(-3.5, 0);
          ctx.quadraticCurveTo(-4, -5, -1.5, -8.5);
          ctx.quadraticCurveTo(-0.5, -4, -1, 0);
          ctx.fill();
          ctx.fillStyle = '#e879f9';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(1, -6, 3.2, -9.5);
          ctx.quadraticCurveTo(3.5, -4, 2, 0);
          ctx.fill();
        } else if (theme === 'stronghold') {
          ctx.fillStyle = '#881337';
          ctx.beginPath();
          ctx.moveTo(-2.5, 0);
          ctx.quadraticCurveTo(-3, -5, -1, -8);
          ctx.quadraticCurveTo(-0.5, -3, 0, 0);
          ctx.moveTo(0.5, 0);
          ctx.quadraticCurveTo(2, -5.5, 3, -9);
          ctx.quadraticCurveTo(2.5, -3, 2, 0);
          ctx.fill();
          ctx.fillStyle = '#fb923c';
          ctx.beginPath();
          ctx.arc(-1, -8, 1.1, 0, Math.PI * 2);
          ctx.arc(3, -9, 1.1, 0, Math.PI * 2);
          ctx.fill();
        } else {
          // Smooth curved grass blades + glowing blossom
          ctx.fillStyle = pal.tileTopDark;
          ctx.beginPath();
          ctx.moveTo(-3.5, 0);
          ctx.quadraticCurveTo(-4.5, -4, -2.5, -7);
          ctx.quadraticCurveTo(-2, -3, -1.5, 0);
          ctx.moveTo(1.5, 0);
          ctx.quadraticCurveTo(4, -3.5, 4.5, -6);
          ctx.quadraticCurveTo(3, -2.5, 2.5, 0);
          ctx.fill();
          ctx.fillStyle = pal.tileTopLight;
          ctx.beginPath();
          ctx.moveTo(-1, 0);
          ctx.quadraticCurveTo(0, -6, 1.8, -9.5);
          ctx.quadraticCurveTo(1.2, -4, 0.8, 0);
          ctx.fill();
          if (obj.variant === 0) {
            ctx.fillStyle = theme === 'secret' ? '#fde047' : '#7dd3fc';
            ctx.beginPath();
            ctx.arc(1.8, -9.8, 1.35, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      } else if (obj.kind === 'lantern') {
        const cx = obj.x + obj.w / 2;
        const bottomY = obj.y + obj.h;
        const lit = obj.cooldown > 0;
        // Curved iron shepherd's-crook post
        ctx.strokeStyle = '#1e293b';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cx, bottomY);
        ctx.lineTo(cx, bottomY - 14);
        ctx.quadraticCurveTo(cx + 3, bottomY - 18, cx + 4.5, bottomY - 14);
        ctx.stroke();
        ctx.fillStyle = '#475569';
        ctx.beginPath();
        ctx.roundRect(cx - 3.5, bottomY - 2, 7, 2, 1);
        ctx.fill();

        // Hexagonal filigree lantern housing hanging from crook
        const lx = cx + 4.5;
        const ly = bottomY - 11;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.moveTo(lx - 3.2, ly - 2.5);
        ctx.lineTo(lx, ly - 5);
        ctx.lineTo(lx + 3.2, ly - 2.5);
        ctx.lineTo(lx + 2.6, ly + 3.5);
        ctx.lineTo(lx - 2.6, ly + 3.5);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#64748b';
        ctx.lineWidth = 0.8;
        ctx.stroke();

        // Radiant flame halo
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const rad = lit ? 18 : 11;
        const glow = ctx.createRadialGradient(lx, ly + 0.5, 1, lx, ly + 0.5, rad);
        glow.addColorStop(0, lit ? 'rgba(125, 211, 252, 0.8)' : 'rgba(251, 191, 36, 0.58)');
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(lx, ly + 0.5, rad, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // 3D flickering flame core inside lantern housing
        render3DFlameCore(
          ctx,
          lx,
          ly + 0.3,
          2.2,
          t + obj.x * 0.1,
          lit ? (isHell ? '#f97316' : '#38bdf8') : '#fbbf24',
          isHell ? '#fde047' : '#ffffff',
          isHell
        );
      } else if (obj.kind === 'bounce_pad') {
        const lift = obj.bounceAnim * 3.5;
        const by = obj.y + obj.h;
        const cx = obj.x + obj.w / 2;
        renderBoxExtrusion25D(ctx, obj.x + 1, by - 3.5, obj.w - 2, 3.5, theme, 3.0, -2.4);
        // Carved stone & brass socket
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.roundRect(obj.x + 1, by - 3.5, obj.w - 2, 3.5, 1);
        ctx.fill();
        // Glowing emerald energy coil
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(obj.x + 3.5, by - 3);
        ctx.lineTo(cx, by - 4.5 - lift * 0.5);
        ctx.lineTo(obj.x + obj.w - 3.5, by - 3);
        ctx.stroke();
        // Smooth domed 2.5D wind-rune spring cap
        renderBoxExtrusion25D(ctx, obj.x, by - 7 - lift, obj.w, 4, 'yggdrasil', 2.8, -2.2);
        const capGrad = ctx.createLinearGradient(0, by - 7.5 - lift, 0, by - 3 - lift);
        capGrad.addColorStop(0, '#86efac');
        capGrad.addColorStop(1, '#15803d');
        ctx.fillStyle = capGrad;
        ctx.beginPath();
        ctx.roundRect(obj.x, by - 7 - lift, obj.w, 4, [3, 3, 1, 1]);
        ctx.fill();
        // Glowing upward chevron
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(cx - 2.5, by - 4.5 - lift);
        ctx.lineTo(cx, by - 6.3 - lift);
        ctx.lineTo(cx + 2.5, by - 4.5 - lift);
        ctx.stroke();
      } else if (obj.kind === 'rune_shrine') {
        const cx = obj.x + obj.w / 2;
        const by = obj.y + obj.h;
        // 2.5D extruded granite altar pedestal & tapered obelisk spire
        renderBoxExtrusion25D(ctx, obj.x - 2, by - 4, obj.w + 4, 4, theme, 4.0, -3.2);
        renderBoxExtrusion25D(ctx, obj.x + 2, by - 21, obj.w - 4, 17, theme, 3.6, -2.8);
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(obj.x - 2, by - 4, obj.w + 4, 4, 1);
        ctx.fill();
        ctx.fillStyle = '#334155';
        ctx.beginPath();
        ctx.moveTo(obj.x + 1, by - 4);
        ctx.lineTo(obj.x + 3, by - 20);
        ctx.lineTo(cx, by - 24);
        ctx.lineTo(obj.x + obj.w - 3, by - 20);
        ctx.lineTo(obj.x + obj.w - 1, by - 4);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#64748b';
        ctx.beginPath();
        ctx.moveTo(obj.x + 1, by - 4);
        ctx.lineTo(obj.x + 3, by - 20);
        ctx.lineTo(cx, by - 24);
        ctx.lineTo(cx, by - 4);
        ctx.closePath();
        ctx.fill();

        const glowCol = obj.activated ? '#4ade80' : '#38bdf8';
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const grad = ctx.createRadialGradient(cx, by - 13, 1, cx, by - 13, obj.activated ? 12 : 18);
        grad.addColorStop(0, obj.activated ? 'rgba(74, 222, 128, 0.5)' : 'rgba(56, 189, 248, 0.78)');
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, by - 13, obj.activated ? 12 : 18, 0, Math.PI * 2);
        ctx.fill();
        // Orbiting halo ring around apex
        ctx.strokeStyle = glowCol;
        ctx.lineWidth = 0.9;
        ctx.beginPath();
        ctx.ellipse(cx, by - 21 + Math.sin(t * 3) * 0.8, 6.5, 2.2, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // True 3D rotating rune crystal embedded on obelisk center
        render3DBreakableCrystal(ctx, cx, by - 13.5, 3.4, t, glowCol, obj.x * 0.2, isHell);
      }
    }
  }

  private renderForegroundHD(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const isHell = (this.level.phase ?? 1) === 2 || this.level.theme.startsWith('hell_');
    const t = this.worldTime;

    // Subtle non-obstructive foreground depth motes along peripheral height bands
    ctx.save();
    for (let i = 0; i < 8; i++) {
      const fx = ((i * 71 + t * (12 + (i % 3) * 5)) % (WORLD_W + 24)) - 12;
      const bandTop = i % 2 === 0;
      const fy = (bandTop ? 14 + (i % 4) * 9 : WORLD_H - 12 - (i % 4) * 8) + Math.sin(t * 2.1 + i) * 3.5;
      ctx.globalAlpha = 0.26 + Math.sin(t * 3 + i) * 0.1;
      ctx.fillStyle = i % 3 === 0 ? pal.tileTrim : isHell ? '#fb923c' : '#67e8f9';
      if (isHell) {
        ctx.fillRect(fx - 0.8, fy - 0.8, 1.6, 1.6);
      } else {
        ctx.beginPath();
        ctx.arc(fx, fy, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Critical low-HP pulsing crimson edge heartbeat vignette during gameplay
    const hpRatio = this.player.maxHp > 0 ? this.player.hp / this.player.maxHp : 1;
    if (this.gameState === 'PLAYING' && this.player.hp > 0 && hpRatio <= 0.28) {
      const pulse = 0.55 + 0.45 * Math.sin(t * 7.2);
      const edgeAlpha = (0.14 + (0.28 - hpRatio) * 0.65) * pulse;
      const vig = ctx.createRadialGradient(
        WORLD_W * 0.5,
        WORLD_H * 0.5,
        WORLD_W * 0.34,
        WORLD_W * 0.5,
        WORLD_H * 0.5,
        WORLD_W * 0.64
      );
      vig.addColorStop(0, 'rgba(159, 18, 57, 0)');
      vig.addColorStop(1, `rgba(190, 18, 60, ${edgeAlpha.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);
    }

    // Kinetic peripheral speedlines during high-velocity Dash, Shadow Step, or Combo Finisher surges
    const p = this.player;
    const isSurging =
      this.gameState === 'PLAYING' &&
      (p.dashTimer > 0 ||
        p.shadowStepTimer > 0 ||
        (p.attackStyle === 'combo_finisher' && p.swordSlashTimer > 0.14));
    if (isSurging) {
      const surgeIntensity =
        p.attackStyle === 'combo_finisher' && p.swordSlashTimer > 0.14
          ? 0.42
          : p.shadowStepTimer > 0
          ? 0.36
          : 0.28;
      const streakCol = isHell
        ? '#fb923c'
        : this.selectedRace === 'shadow'
        ? '#c084fc'
        : p.attackStyle === 'combo_finisher'
        ? '#fde047'
        : '#67e8f9';
      ctx.save();
      ctx.strokeStyle = streakCol;
      for (let i = 0; i < 8; i++) {
        const fromRight = i % 2 === 1;
        const yPos = 18 + ((i * 31 + Math.floor(t * 280)) % (WORLD_H - 36));
        const len = 18 + ((i * 11) % 16);
        const startX = fromRight ? WORLD_W : 0;
        const endX = fromRight ? WORLD_W - len : len;
        ctx.globalAlpha = surgeIntensity * (0.55 + 0.45 * Math.sin(t * 42 + i));
        ctx.lineWidth = i % 3 === 0 ? 1.3 : 0.85;
        ctx.beginPath();
        ctx.moveTo(startX, yPos);
        ctx.lineTo(endX, yPos);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Crisp Blade-Clash / Parry peripheral diamond bracket flash (zero #ffffff / zero circles in Hell!)
    if (this.gameState === 'PLAYING' && this.parryFlashTimer > 0) {
      const pAlpha = Math.min(1, this.parryFlashTimer / 0.24);
      const pCol = isHell ? '#fb923c' : '#fde047';
      const pAcc = isHell ? '#f43f5e' : '#67e8f9';
      ctx.save();
      ctx.globalAlpha = pAlpha * 0.45;
      ctx.strokeStyle = pCol;
      ctx.lineWidth = 1.6;
      const inset = 6 + (1 - pAlpha) * 6;
      const arm = 14;
      // 4 crisp corner framing brackets
      ctx.beginPath();
      ctx.moveTo(inset, inset + arm);
      ctx.lineTo(inset, inset);
      ctx.lineTo(inset + arm, inset);
      ctx.moveTo(WORLD_W - inset - arm, inset);
      ctx.lineTo(WORLD_W - inset, inset);
      ctx.lineTo(WORLD_W - inset, inset + arm);
      ctx.moveTo(inset, WORLD_H - inset - arm);
      ctx.lineTo(inset, WORLD_H - inset);
      ctx.lineTo(inset + arm, WORLD_H - inset);
      ctx.moveTo(WORLD_W - inset - arm, WORLD_H - inset);
      ctx.lineTo(WORLD_W - inset, WORLD_H - inset);
      ctx.lineTo(WORLD_W - inset, WORLD_H - inset - arm);
      ctx.stroke();

      ctx.globalAlpha = pAlpha * 0.22;
      ctx.fillStyle = pAcc;
      ctx.fillRect(0, 0, WORLD_W, 2);
      ctx.fillRect(0, WORLD_H - 2, WORLD_W, 2);
      ctx.restore();
    }
    ctx.restore();
  }

  private buildStaticTileChunks(
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const theme = this.level.theme;
    const isHell = theme.startsWith('hell_');
    const chunkW = this.staticChunkLogicalW;
    const totalW = this.mapW * TILE;
    const totalH = Math.max(WORLD_H + 32, (this.mapH + 3) * TILE);
    const chunkCount = Math.max(1, Math.ceil(totalW / chunkW));
    const CHUNK_SCALE = 3;

    this.staticTileChunks = [];

    const drawAshlarTileTo = (
      c: CanvasRenderingContext2D,
      tx: number,
      ty: number,
      x: number,
      y: number,
      w: number,
      h: number
    ) => {
      const hash = ((tx * 73 + ty * 37) >>> 0) % 6;
      c.fillStyle = pal.tileBody;
      c.fillRect(x - 0.08, y - 0.08, w + 0.16, h + 0.16);

      if (hash === 0 || hash === 3) {
        c.fillStyle = (this.level.phase ?? 1) === 2 ? 'rgba(251, 146, 60, 0.04)' : 'rgba(255, 255, 255, 0.03)';
        c.fillRect(x + 0.5, y + 0.5, 7, 7);
      } else if (hash === 2 || hash === 5) {
        c.fillStyle = 'rgba(0, 0, 0, 0.14)';
        c.fillRect(x + 8.5, y + 8.5, 7, Math.max(1, h - 9));
      }

      c.fillStyle = pal.tileBodyDark;
      c.fillRect(x, y + 7.5, w, 1);
      c.fillRect(x + (ty % 2) * 8, y, 1, 8);
      c.fillRect(x + (((ty + 1) % 2) * 8 + 4) % TILE, y + 8, 1, Math.max(8, h - 8));

      c.fillStyle = pal.tileBodyLight;
      c.fillRect(x + (ty % 2) * 8 + 1.5, y + 1.2, 5, 1.1);
      c.fillRect(x + (((ty + 1) % 2) * 8 + 5.5) % (TILE - 4), y + 9, 5, 1.1);

      if (hash === 4) {
        c.strokeStyle = pal.tileBodyDark;
        c.lineWidth = 0.7;
        c.beginPath();
        c.moveTo(x + 3, y + 3);
        c.lineTo(x + 5.5, y + 5.5);
        c.lineTo(x + 7, y + 5);
        c.stroke();
      }

      // Biome-specific architectural masonry detailing (zero pure white in Hell)
      if (theme === 'clocktower' || theme === 'armada' || theme === 'hell_chains' || theme === 'hell_forge') {
        c.fillStyle = pal.tileBodyDark;
        c.fillRect(x + 1.4, y + 1.4, 1.1, 1.1);
        c.fillRect(x + w - 2.5, y + 1.4, 1.1, 1.1);
        c.fillStyle = theme === 'clocktower' || theme === 'hell_forge' ? pal.tileTrim : pal.tileBodyLight;
        c.fillRect(x + 1.4, y + 1.4, 0.6, 0.6);
      } else if (theme === 'ruins' || theme === 'sanctum') {
        c.fillStyle = pal.tileTopDark;
        c.fillRect(x + 1.5, y + 13.4, w - 3, 0.75);
      } else if (theme === 'alchemy_lab') {
        c.strokeStyle = 'rgba(232, 121, 249, 0.22)';
        c.lineWidth = 0.65;
        c.strokeRect(x + 2.5, y + 2.5, 4.5, 4.5);
      } else if (theme === 'secret') {
        c.fillStyle = 'rgba(253, 224, 71, 0.24)';
        c.fillRect(x + 1, y + 13.5, w - 2, 0.75);
      }

      if ((tx * 11 + ty * 7) % 5 === 0) {
        if (isHell) {
          const hellVein =
            theme === 'hell_void' || theme === 'hell_nightmare'
              ? '#c084fc'
              : theme === 'hell_obsidian'
              ? '#2dd4bf'
              : theme === 'hell_crimson' || theme === 'hell_throne'
              ? '#f43f5e'
              : '#fb923c';
          c.strokeStyle = hellVein;
          c.lineWidth = 0.85;
          c.beginPath();
          c.moveTo(x + 3.2, y + 11.5);
          c.lineTo(x + 6.8, y + 9.2);
          c.lineTo(x + 11.4, y + 12.6);
          c.stroke();
          c.fillStyle = pal.tileTrim;
          c.fillRect(x + 6.1, y + 8.7, 1.5, 1.5);
        } else if (theme === 'caves') {
          c.fillStyle = '#c084fc';
          c.beginPath();
          c.arc(x + 6, y + 12, 1.4, 0, Math.PI * 2);
          c.fill();
          c.fillStyle = '#e0f2fe';
          c.beginPath();
          c.arc(x + 5.7, y + 11.7, 0.6, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'stronghold') {
          c.fillStyle = '#fb7185';
          c.fillRect(x + 3, y + 12, 4.5, 1);
        } else if (theme === 'ruins' || theme === 'secret' || theme === 'sanctum') {
          c.fillStyle = theme === 'sanctum' ? '#2dd4bf' : '#fbbf24';
          c.beginPath();
          c.arc(x + 12, y + 4.5, 1.1, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'yggdrasil' || theme === 'forest') {
          c.fillStyle = theme === 'yggdrasil' ? '#4ade80' : '#34d399';
          c.beginPath();
          c.arc(x + 4.5, y + 11, 1.2, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'alchemy_lab') {
          c.fillStyle = '#e879f9';
          c.beginPath();
          c.arc(x + 11, y + 12, 1.2, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'clocktower') {
          c.fillStyle = '#fbbf24';
          c.beginPath();
          c.arc(x + 4, y + 4, 1.1, 0, Math.PI * 2);
          c.arc(x + 12, y + 12, 1.1, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'necropolis') {
          c.fillStyle = '#a3e635';
          c.beginPath();
          c.arc(x + 7, y + 12.5, 1.2, 0, Math.PI * 2);
          c.fill();
        } else if (theme === 'armada') {
          c.fillStyle = '#38bdf8';
          c.beginPath();
          c.arc(x + 10, y + 11, 1.1, 0, Math.PI * 2);
          c.fill();
        }
      }
    };

    for (let ci = 0; ci < chunkCount; ci++) {
      const originX = ci * chunkW;
      const chunkCanvas = document.createElement('canvas');
      chunkCanvas.width = (chunkW + 16) * CHUNK_SCALE;
      chunkCanvas.height = totalH * CHUNK_SCALE;
      const c = chunkCanvas.getContext('2d');
      if (!c) {
        this.staticTileChunks.push(chunkCanvas);
        continue;
      }
      c.scale(CHUNK_SCALE, CHUNK_SCALE);
      c.translate(-originX, 0);

      const minTx = Math.max(0, Math.floor((originX - TILE) / TILE));
      const maxTx = Math.min(this.mapW - 1, Math.ceil((originX + chunkW + 16) / TILE));

      // Pass 1: 2.5D Extrusion Depth Planes for solid '#' tiles
      for (let ty = 0; ty < this.mapH; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (this.grid[ty][tx] !== '#') continue;
          const topOpen = ty > 0 && this.grid[ty - 1][tx] !== '#';
          const botOpen = ty < this.mapH - 1 && this.grid[ty + 1][tx] !== '#';
          const leftOpen = tx > 0 && this.grid[ty][tx - 1] !== '#';
          const rightOpen = tx < this.mapW - 1 && this.grid[ty][tx + 1] !== '#';
          if (topOpen || rightOpen || botOpen) {
            renderTileDepth25D(
              c,
              tx * TILE,
              ty * TILE,
              TILE,
              TILE,
              theme,
              { topOpen, botOpen, leftOpen, rightOpen },
              false
            );
          }
        }
      }

      // Pass 2: Solid tile ashlar faces, quoins, cornices, caps & foliage
      for (let ty = 0; ty < this.mapH; ty++) {
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (this.grid[ty][tx] !== '#') continue;
          const x = tx * TILE;
          const y = ty * TILE;
          const topOpen = ty > 0 && this.grid[ty - 1][tx] !== '#';
          const botOpen = ty < this.mapH - 1 && this.grid[ty + 1][tx] !== '#';
          const leftOpen = tx > 0 && this.grid[ty][tx - 1] !== '#';
          const rightOpen = tx < this.mapW - 1 && this.grid[ty][tx + 1] !== '#';

          drawAshlarTileTo(c, tx, ty, x, y, TILE, TILE);

          if (leftOpen) {
            c.fillStyle = pal.tileBodyDark;
            c.fillRect(x, y, 2.2, TILE);
            const quoinW = ty % 2 === 0 ? 4.5 : 3;
            c.fillStyle = pal.tileBodyLight;
            c.beginPath();
            c.roundRect(x + 0.3, y + 1, quoinW, 6.5, 0.8);
            c.roundRect(x + 0.3, y + 8.5, quoinW === 4.5 ? 3 : 4.5, 6.5, 0.8);
            c.fill();
            c.fillStyle = isHell ? pal.tileTrim : pal.tileTopLight;
            c.fillRect(x + 0.6, y + 1.3, 1.15, 5.2);
            c.fillRect(x + 0.6, y + 8.9, 1.15, 5.2);
          }
          if (rightOpen) {
            c.fillStyle = pal.tileBodyDark;
            c.fillRect(x + TILE - 2.2, y, 2.2, TILE);
            const quoinW = ty % 2 === 1 ? 4.5 : 3;
            c.fillStyle = pal.tileBody;
            c.beginPath();
            c.roundRect(x + TILE - quoinW - 0.3, y + 1, quoinW, 6.5, 0.8);
            c.roundRect(x + TILE - (quoinW === 4.5 ? 3 : 4.5) - 0.3, y + 8.5, quoinW === 4.5 ? 3 : 4.5, 6.5, 0.8);
            c.fill();
            c.fillStyle = pal.tileBodyDark;
            c.fillRect(x + TILE - 1.5, y + 1.4, 0.9, 5.4);
          }
          if (botOpen) {
            c.fillStyle = pal.tileBodyDark;
            c.fillRect(x, y + TILE - 4.5, TILE, 4.5);
            c.fillStyle = pal.tileBody;
            c.fillRect(x, y + TILE - 3.5, TILE, 2.2);
            c.fillStyle = isHell ? pal.tileTrim : pal.tileBodyLight;
            c.fillRect(x, y + TILE - 2.4, TILE, 1.2);
            c.fillStyle = pal.tileBodyDark;
            c.beginPath();
            c.roundRect(x + 2.5, y + TILE - 1.2, 2.8, 2.5, 0.6);
            c.roundRect(x + 10.7, y + TILE - 1.2, 2.8, 2.5, 0.6);
            c.fill();

            if ((tx * 7 + ty) % 3 === 0) {
              if (isHell) {
                // Jagged obsidian volcanic stalactite tooth + glowing magma fissure
                c.fillStyle = pal.tileBodyDark;
                c.beginPath();
                c.moveTo(x + 4.5, y + TILE - 0.2);
                c.lineTo(x + 7.8, y + TILE + 6.4);
                c.lineTo(x + 11.2, y + TILE - 0.2);
                c.closePath();
                c.fill();
                c.strokeStyle = pal.tileTrim;
                c.lineWidth = 0.75;
                c.beginPath();
                c.moveTo(x + 7.2, y + TILE + 0.5);
                c.lineTo(x + 7.8, y + TILE + 5.2);
                c.stroke();
              } else if (theme === 'caves') {
                c.fillStyle = '#38bdf8';
                c.beginPath();
                c.moveTo(x + 6, y + TILE);
                c.lineTo(x + 7.5, y + TILE + 6);
                c.lineTo(x + 9, y + TILE);
                c.closePath();
                c.fill();
              } else if (theme !== 'stronghold') {
                c.strokeStyle = pal.tileTopDark;
                c.lineWidth = 1.1;
                c.beginPath();
                c.moveTo(x + 6, y + TILE);
                c.quadraticCurveTo(x + 7, y + TILE + 4, x + 6.5, y + TILE + 7);
                c.stroke();
              }
            }
          }
          if (topOpen) {
            c.fillStyle = pal.tileBodyDark;
            c.fillRect(x, y + 4, TILE, 2.2);
            const capGrad = c.createLinearGradient(x, y, x, y + 4.5);
            capGrad.addColorStop(0, pal.tileTopLight);
            capGrad.addColorStop(0.45, pal.tileTopBase);
            capGrad.addColorStop(1, pal.tileTopDark);
            c.fillStyle = capGrad;
            c.fillRect(x - 0.06, y, TILE + 0.12, 4.4);

            c.fillStyle = pal.tileTopDark;
            c.fillRect(x + 7.5, y, 0.9, 4.2);
            c.fillRect(x + 15.1, y, 0.9, 4.2);
            c.fillStyle = isHell ? 'rgba(251, 146, 60, 0.22)' : 'rgba(255, 255, 255, 0.28)';
            c.fillRect(x + 0.6, y + 0.3, 6.4, 0.8);
            c.fillRect(x + 8.6, y + 0.3, 6, 0.8);

            // Biome-specific carved slab cap inlays (cornice dentils / brass rivets / hex trim)
            if (theme === 'ruins' || theme === 'sanctum') {
              c.fillStyle = pal.tileTrim;
              c.fillRect(x + 3.2, y + 2.4, 2.2, 1.1);
              c.fillRect(x + 10.6, y + 2.4, 2.2, 1.1);
            } else if (theme === 'clocktower' || theme === 'armada') {
              c.fillStyle = pal.tileTopLight;
              c.fillRect(x + 3.2, y + 1.6, 1.2, 1.2);
              c.fillRect(x + 11.4, y + 1.6, 1.2, 1.2);
            } else if (theme === 'secret' || theme === 'alchemy_lab') {
              c.fillStyle = pal.tileTrim;
              c.fillRect(x + 2, y + 2.8, 12, 0.7);
            }

            if ((tx * 13 + ty * 5) % 3 !== 1 && theme !== 'stronghold' && theme !== 'clocktower' && theme !== 'armada') {
              const gx = x + 3 + (tx % 3) * 4;
              c.fillStyle = theme === 'caves' ? '#a855f7' : isHell ? pal.tileTrim : pal.tileTopDark;
              c.beginPath();
              if (isHell) {
                // Sharp volcanic cinder / obsidian spur on Hell ledges (no soft grass blades)
                c.moveTo(gx - 1.5, y + 0.4);
                c.lineTo(gx - 0.5, y - 3.6);
                c.lineTo(gx + 0.6, y + 0.4);
                c.moveTo(gx + 1.2, y + 0.4);
                c.lineTo(gx + 2.1, y - 2.6);
                c.lineTo(gx + 3.0, y + 0.4);
              } else {
                c.moveTo(gx - 2, y + 0.5);
                c.quadraticCurveTo(gx - 2.5, y - 3, gx - 1, y - 4.2);
                c.quadraticCurveTo(gx - 0.5, y - 1.5, gx, y + 0.5);
                c.moveTo(gx + 0.5, y + 0.5);
                c.quadraticCurveTo(gx + 2, y - 3.2, gx + 3, y - 3.8);
                c.quadraticCurveTo(gx + 2, y - 1, gx + 1.8, y + 0.5);
              }
              c.fill();
              if (tx % 4 === 0) {
                c.fillStyle = isHell
                  ? theme === 'hell_void' || theme === 'hell_nightmare'
                    ? '#c084fc'
                    : theme === 'hell_obsidian'
                    ? '#2dd4bf'
                    : theme === 'hell_crimson' || theme === 'hell_throne'
                    ? '#f43f5e'
                    : '#fb923c'
                  : theme === 'caves'
                  ? '#e879f9'
                  : theme === 'alchemy_lab'
                  ? '#f0abfc'
                  : theme === 'secret'
                  ? '#fde047'
                  : '#bae6fd';
                c.beginPath();
                c.arc(gx - 0.6, y - 4.1, 0.85, 0, Math.PI * 2);
                c.fill();
              }
            }
          }
        }
      }

      // Bedrock strip below mapH * TILE
      if (this.mapH > 0) {
        const bedTy = this.mapH;
        const bedY = bedTy * TILE;
        const bedH = Math.max(TILE, totalH - bedY);
        for (let tx = minTx; tx <= maxTx; tx++) {
          if (this.grid[this.mapH - 1][tx] !== '#') continue;
          drawAshlarTileTo(c, tx, bedTy, tx * TILE, bedY, TILE, bedH);
        }
      }

      this.staticTileChunks.push(chunkCanvas);
    }
  }

  private renderTilesHD(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    if (this.staticTileChunks.length === 0) {
      this.buildStaticTileChunks(pal);
    }

    const theme = this.level.theme;
    const isHell = (this.level.phase ?? 1) === 2;
    const t = this.worldTime;
    const chunkW = this.staticChunkLogicalW;
    const totalH = Math.max(WORLD_H + 32, (this.mapH + 3) * TILE);

    // Blit cached static '#' terrain chunks intersecting viewport (1-2 drawImage calls total!)
    const firstChunk = Math.max(0, Math.floor((this.camX - 16) / chunkW));
    const lastChunk = Math.min(
      this.staticTileChunks.length - 1,
      Math.floor((this.camX + WORLD_W + 16) / chunkW)
    );
    for (let ci = firstChunk; ci <= lastChunk; ci++) {
      const chCanvas = this.staticTileChunks[ci];
      if (chCanvas) {
        ctx.drawImage(chCanvas, ci * chunkW, 0, chunkW + 16, totalH);
      }
    }

    const minX = this.camX - TILE * 2;
    const maxX = this.camX + WORLD_W + TILE * 2;

    // PASS 1: 2.5D Depth for special tiles ('=', 'B', 'R')
    for (const st of this.staticSpecialTiles) {
      const x = st.tx * TILE;
      if (x < minX || x > maxX) continue;
      const y = st.ty * TILE;
      if (st.ch === '=') {
        const leftPlat = st.tx > 0 && this.grid[st.ty][st.tx - 1] === '=';
        const rightPlat = st.tx < this.mapW - 1 && this.grid[st.ty][st.tx + 1] === '=';
        renderTileDepth25D(
          ctx,
          x - (leftPlat ? 0.1 : 0),
          y + 0.5,
          TILE + (leftPlat || rightPlat ? 0.2 : 0),
          5.2,
          theme,
          { topOpen: true, botOpen: true, leftOpen: !leftPlat, rightOpen: !rightPlat },
          true
        );
      } else if (st.ch === 'B' || st.ch === 'R') {
        const blk = this.breakables.get(`${st.tx},${st.ty}`);
        if (blk && !blk.broken) {
          renderBoxExtrusion25D(ctx, x + 0.5, y + 0.5, TILE - 1, TILE - 1, theme, 4.0, -3.2);
        }
      }
    }

    // PASS 2: Foreground special tiles ('=', '^', 'B', 'R')
    for (const st of this.staticSpecialTiles) {
      const x = st.tx * TILE;
      if (x < minX || x > maxX) continue;
      const y = st.ty * TILE;
      const tx = st.tx;
      const ty = st.ty;
      const ch = st.ch;

      if (ch === '=') {
        const leftPlat = tx > 0 && this.grid[ty][tx - 1] === '=';
        const rightPlat = tx < this.mapW - 1 && this.grid[ty][tx + 1] === '=';

        if (ty > 0 && this.grid[ty - 1][tx] === '.' && (!leftPlat || !rightPlat || tx % 3 === 1)) {
          const chainX = !leftPlat ? x + 4 : !rightPlat ? x + TILE - 4 : x + 8;
          ctx.strokeStyle = isHell ? '#1a040c' : '#0f172a';
          ctx.lineWidth = 1.9;
          ctx.beginPath();
          ctx.moveTo(chainX, y - 34);
          ctx.lineTo(chainX, y);
          ctx.stroke();
          ctx.strokeStyle = isHell ? pal.tileTrim : '#94a3b8';
          ctx.lineWidth = 0.85;
          for (let cy = 3; cy <= 32; cy += 4.5) {
            ctx.beginPath();
            ctx.ellipse(chainX, y - cy, 1.1, 1.7, 0, 0, Math.PI * 2);
            ctx.stroke();
          }
        }

        ctx.fillStyle = pal.platformShadow;
        ctx.beginPath();
        ctx.roundRect(x - (leftPlat ? 0.1 : 0), y + 4.5, TILE + (leftPlat || rightPlat ? 0.2 : 0), 4, 1);
        ctx.fill();

        ctx.fillStyle = pal.platformBody;
        ctx.fillRect(x - (leftPlat ? 0.1 : 0), y + 0.5, TILE + (leftPlat || rightPlat ? 0.2 : 0), 5.2);
        ctx.fillStyle = pal.platformTop;
        ctx.fillRect(x - (leftPlat ? 0.1 : 0), y + 0.5, TILE + (leftPlat || rightPlat ? 0.2 : 0), 2.1);

        ctx.fillStyle = pal.tileTopLight;
        ctx.fillRect(x + (leftPlat ? 0 : 1), y, TILE - (leftPlat ? 0 : 1) - (rightPlat ? 0 : 1), 1.1);

        ctx.fillStyle = pal.tileTrim;
        ctx.fillRect(x + 5, y + 3.2, 6, 1.1);
        if (!leftPlat) {
          ctx.fillStyle = pal.tileBodyDark;
          ctx.beginPath();
          ctx.roundRect(x + 1.5, y + 0.5, 2.8, 7.2, 0.8);
          ctx.fill();
          ctx.fillStyle = isHell ? pal.tileTrim : pal.tileTopLight;
          ctx.fillRect(x + 2.3, y + 1.5, 1.2, 4.5);
        }
        if (!rightPlat) {
          ctx.fillStyle = pal.tileBodyDark;
          ctx.beginPath();
          ctx.roundRect(x + TILE - 4.3, y + 0.5, 2.8, 7.2, 0.8);
          ctx.fill();
          ctx.fillStyle = isHell ? pal.tileTrim : pal.tileTopLight;
          ctx.fillRect(x + TILE - 3.5, y + 1.5, 1.2, 4.5);
        }
      } else if (ch === '^') {
        const topBlocked = ty > 0 && this.isSolidTile(tx, ty - 1);
        renderBoxExtrusion25D(ctx, x, y + TILE - 4, TILE, 4, theme, 3.2, -2.5);
        ctx.fillStyle = '#451a03';
        ctx.beginPath();
        ctx.roundRect(x, y + TILE - 4, TILE, 4, 1);
        ctx.fill();
        ctx.fillStyle = '#b45309';
        ctx.fillRect(x + 1, y + TILE - 3.2, TILE - 2, 2.2);
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(x + 3, y + TILE - 2.1, 0.8, 0, Math.PI * 2);
        ctx.arc(x + TILE - 3, y + TILE - 2.1, 0.8, 0, Math.PI * 2);
        ctx.fill();

        const spearHeights = topBlocked ? [11, 13.5, 11] : [18.5, 22.5, 19.5];
        const baseY = y + TILE - 3;
        for (let s = 0; s < 3; s++) {
          const centerX = x + 3 + s * 5;
          render3DSpikePyramid(
            ctx,
            centerX,
            baseY,
            2.45,
            spearHeights[s],
            pal.spikeLight,
            pal.spikeMid,
            pal.spikeDark,
            isHell
          );
        }
      } else if (ch === 'B' || ch === 'R') {
        const blk = this.breakables.get(`${tx},${ty}`);
        if (blk && !blk.broken) {
          const isUlt = ch === 'R';
          const glowCol = isUlt ? '#fbbf24' : isHell ? '#f97316' : '#38bdf8';
          ctx.fillStyle = '#0c1021';
          ctx.beginPath();
          ctx.roundRect(x + 0.3, y + 0.3, TILE - 0.6, TILE - 0.6, 2);
          ctx.fill();
          ctx.fillStyle = '#2a3654';
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, TILE - 2, TILE - 2, 1.5);
          ctx.fill();
          ctx.fillStyle = '#4a5b7d';
          ctx.fillRect(x + 1.5, y + 1.5, TILE - 3, 1.6);
          ctx.fillRect(x + 1.5, y + 1.5, 1.6, TILE - 3);
          ctx.fillStyle = '#131a2e';
          ctx.beginPath();
          ctx.roundRect(x + 3.2, y + 3.2, TILE - 6.4, TILE - 6.4, 1);
          ctx.fill();
          ctx.fillStyle = isUlt ? '#f59e0b' : '#94a3b8';
          ctx.beginPath();
          ctx.arc(x + 2.4, y + 2.4, 0.7, 0, Math.PI * 2);
          ctx.arc(x + TILE - 2.4, y + 2.4, 0.7, 0, Math.PI * 2);
          ctx.arc(x + 2.4, y + TILE - 2.4, 0.7, 0, Math.PI * 2);
          ctx.arc(x + TILE - 2.4, y + TILE - 2.4, 0.7, 0, Math.PI * 2);
          ctx.fill();

          ctx.save();
          ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
          ctx.fillStyle = isUlt ? 'rgba(251, 191, 36, 0.24)' : isHell ? 'rgba(249, 115, 22, 0.24)' : 'rgba(56, 189, 248, 0.24)';
          ctx.beginPath();
          ctx.arc(x + 8, y + 8, 8.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          render3DBreakableCrystal(ctx, x + 8, y + 8, 4.4, t, glowCol, tx + ty, isHell);
        }
      }
    }

    // Real-time traveling specular, rune glint & molten lava crack shader pass across '#' & '=' platforms
    renderAnimatedPlatformShaders(
      ctx,
      this.grid,
      this.mapW,
      this.mapH,
      TILE,
      this.camX,
      WORLD_W,
      theme,
      this.level.phase ?? 1,
      t
    );
  }

  private renderMovingPlatformsHD(
    ctx: CanvasRenderingContext2D,
    pal: (typeof THEME_PALETTES)[keyof typeof THEME_PALETTES]
  ): void {
    const isHell = (this.level.phase ?? 1) === 2 || this.level.theme.startsWith('hell_');
    const t = this.worldTime;
    const pulse = 0.55 + 0.45 * Math.sin(t * 4.2);

    for (const mp of this.movingPlatforms) {
      const mx = mp.x;
      const my = mp.y;
      const midX = mx + mp.w / 2;

      // Overhead interlocking forged chain links supporting elevator slab
      ctx.strokeStyle = isHell ? '#1a040c' : '#0f172a';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      ctx.moveTo(midX, 0);
      ctx.lineTo(midX, my);
      ctx.stroke();
      ctx.strokeStyle = isHell ? pal.tileTrim : '#94a3b8';
      ctx.lineWidth = 0.9;
      for (let cy = 4; cy < my; cy += 5) {
        ctx.beginPath();
        ctx.ellipse(midX, cy, 1.25, 2, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // 2.5D+ Axonometric Extrusion behind moving elevator slab
      renderTileDepth25D(
        ctx,
        mx,
        my,
        mp.w,
        6,
        this.level.theme,
        { topOpen: true, botOpen: true, leftOpen: true, rightOpen: true },
        true
      );

      // Phase-matched underside thruster energy underglow
      ctx.save();
      if (!isHell) ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.35 + pulse * 0.32;
      ctx.fillStyle = pal.tileTrim;
      ctx.fillRect(mx + 4, my + 5.8, mp.w - 8, 2.2);
      ctx.restore();

      // Carved stone / demon-iron bridge body & arched underside shadow
      ctx.fillStyle = pal.platformShadow;
      ctx.beginPath();
      ctx.roundRect(mx, my + 4.5, mp.w, 4.2, 1.2);
      ctx.fill();

      const bodyGrad = ctx.createLinearGradient(mx, my, mx, my + 6);
      bodyGrad.addColorStop(0, pal.platformTop);
      bodyGrad.addColorStop(0.5, pal.platformBody);
      bodyGrad.addColorStop(1, pal.platformShadow);
      ctx.fillStyle = bodyGrad;
      ctx.beginPath();
      ctx.roundRect(mx, my, mp.w, 6, [1.5, 1.5, 1, 1]);
      ctx.fill();

      ctx.fillStyle = isHell ? pal.tileTrim : pal.tileTopLight;
      ctx.fillRect(mx + 1.5, my, mp.w - 3, 1.15);

      if (isHell) {
        // Spiky horned demon-iron corner brackets + pulsing molten/void core bar
        ctx.fillStyle = '#1a040c';
        ctx.beginPath();
        ctx.moveTo(mx + 1.5, my + 7.5);
        ctx.lineTo(mx + 2, my - 2.2);
        ctx.lineTo(mx + 5.2, my + 1);
        ctx.lineTo(mx + 5.2, my + 7.5);
        ctx.closePath();
        ctx.moveTo(mx + mp.w - 1.5, my + 7.5);
        ctx.lineTo(mx + mp.w - 2, my - 2.2);
        ctx.lineTo(mx + mp.w - 5.2, my + 1);
        ctx.lineTo(mx + mp.w - 5.2, my + 7.5);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = pal.tileTrim;
        ctx.fillRect(mx + 3.1, my + 2.5, 1.2, 2.2);
        ctx.fillRect(mx + mp.w - 4.3, my + 2.5, 1.2, 2.2);
      } else {
        // Corner forged iron shackles with golden rivets
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.roundRect(mx + 2.5, my + 0.5, 3, 7.8, 0.8);
        ctx.roundRect(mx + mp.w - 5.5, my + 0.5, 3, 7.8, 0.8);
        ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(mx + 4, my + 4, 0.8, 0, Math.PI * 2);
        ctx.arc(mx + mp.w - 4, my + 4, 0.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Animated phase-matched propulsion rune bar
      ctx.save();
      ctx.globalAlpha = 0.72 + pulse * 0.28;
      ctx.fillStyle = pal.tileTrim;
      ctx.beginPath();
      ctx.roundRect(midX - 6.5, my + 3.3, 13, 1.8, 0.8);
      ctx.fill();
      ctx.fillStyle = pal.tileTopLight;
      ctx.fillRect(midX - 3.5, my + 3.7, 7, 0.85);
      ctx.restore();
    }
  }

  private renderCheckpointsHD(ctx: CanvasRenderingContext2D): void {
    const t = this.worldTime;
    for (const cp of this.checkpoints) {
      const cx = cp.tx * TILE + 8;
      const cy = cp.ty * TILE + 6;
      // 2.5D Extruded carved stone altar pedestal with twin corner mini-pillars
      renderBoxExtrusion25D(ctx, cx - 7, cy + 7.5, 14, 3, this.level.theme, 3.6, -2.8);
      renderBoxExtrusion25D(ctx, cx - 5.5, cy + 4, 11, 4, this.level.theme, 3.2, -2.5);
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(cx - 7, cy + 7.5, 14, 3, 1);
      ctx.fill();
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.roundRect(cx - 5.5, cy + 4, 11, 4, 1);
      ctx.fill();
      ctx.fillStyle = '#64748b';
      ctx.fillRect(cx - 5, cy + 4, 10, 1.2);
      ctx.fillStyle = '#475569';
      ctx.fillRect(cx - 6.5, cy + 2.5, 2, 5);
      ctx.fillRect(cx + 4.5, cy + 2.5, 2, 5);

      const active = cp.activated;
      const bob = active ? Math.sin(t * 4.8) * 1.8 : 0;
      renderGroundShadow25D(ctx, cx, cy + 7.6, 5.2, 1.4, active ? 0.5 : 0.32);
      // Genuine 3D Rotating Faceted Waystone Crystal
      render3DWaystoneCrystal(ctx, cx, cy - 3 + bob, 5.5, t, active, (this.level.phase ?? 1) === 2);
    }
  }

  private renderPortalHD(ctx: CanvasRenderingContext2D): void {
    const pt = this.portal;
    const bossReady = !pt.requiresBoss || Boolean(this.boss?.defeated);
    const cx = pt.x + pt.w / 2;
    const cy = pt.y + pt.h / 2 + 4;
    const t = this.worldTime;
    const isHellPhase = (this.level.phase ?? 1) === 2;

    // 2.5D Axonometric Gatehouse Depth Volume
    renderBoxExtrusion25D(ctx, pt.x - 12, pt.y - 16, pt.w + 14, pt.h + 16, this.level.theme, 6.2, -4.8);

    // Monumental Castle Gatehouse anchored flush against right bastion wall & floor
    ctx.fillStyle = '#090d1a';
    ctx.fillRect(pt.x - 12, pt.y - 18, pt.w + 14, pt.h + 20);

    // Castle Gatehouse Ashlar Masonry Towers & Crenellated Battlements
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(pt.x - 10, pt.y - 14, pt.w + 10, pt.h + 14);
    ctx.fillStyle = '#334155';
    ctx.fillRect(pt.x - 8, pt.y - 12, 9, pt.h + 12);
    ctx.fillRect(pt.x + pt.w - 3, pt.y - 12, 7, pt.h + 12);
    ctx.fillRect(pt.x - 12, pt.y - 16, pt.w + 14, 14);
    // 2.5D Extruded Battlement merlons
    for (let bx = pt.x - 12; bx < pt.x + pt.w; bx += 10) {
      renderBoxExtrusion25D(ctx, bx, pt.y - 23, 6, 7, this.level.theme, 3.6, -2.8);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx, pt.y - 23, 6, 7);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(bx, pt.y - 23, 6, 2);
    }

    // Heavy stepped stone floor threshold sitting on floor #
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(pt.x - 14, pt.y + pt.h - 4, pt.w + 16, 6);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(pt.x - 12, pt.y + pt.h - 3, pt.w + 12, 2.5);

    // Royal heraldic banners & twin 3D flaming wall sconces flanking gatehouse
    for (const side of [-1, 1] as const) {
      const sx = side === -1 ? pt.x - 6 : pt.x + pt.w - 1;
      ctx.fillStyle = '#7f1d1d';
      ctx.fillRect(sx - 2, pt.y + 8, 5, 16);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(sx - 2, pt.y + 8, 5, 1.5);
      render3DFlameCore(ctx, sx, pt.y + 2.5, 3.1, t + side, '#f97316', isHellPhase ? '#fb923c' : '#fef08a', isHellPhase);
    }

    // Glowing 3D Rotating Keystone Crystal atop archway
    const isHellGate = this.level.isSecret && (this.level.phase ?? 1) === 1 && (this.phase2Eligible || this.isOwnerMode);
    const keyCol = pt.sealed ? '#fde047' : !bossReady ? '#e11d48' : isHellGate || isHellPhase ? '#f97316' : '#c084fc';
    render3DBreakableCrystal(ctx, cx, pt.y - 4, 4.8, t, keyCol, 0.4, isHellPhase);

    // Huge arched castle doorway opening (34w x 56h inside 46x66 gatehouse)
    const drawInnerArch = () => {
      ctx.beginPath();
      ctx.moveTo(pt.x + 5, pt.y + pt.h);
      ctx.lineTo(pt.x + 5, pt.y + 18);
      ctx.quadraticCurveTo(cx, pt.y + 1, pt.x + pt.w - 5, pt.y + 18);
      ctx.lineTo(pt.x + pt.w - 5, pt.y + pt.h);
      ctx.closePath();
    };

    if (pt.sealed) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = isHellGate ? '#fb923c' : '#fef08a';
      drawInnerArch();
      ctx.fill();
      const beamGrad = ctx.createLinearGradient(cx - 12, 0, cx + 12, 0);
      beamGrad.addColorStop(0, isHellGate ? 'rgba(244, 63, 94, 0)' : 'rgba(56, 189, 248, 0)');
      beamGrad.addColorStop(0.5, isHellGate ? 'rgba(254, 240, 138, 0.96)' : 'rgba(224, 242, 254, 0.95)');
      beamGrad.addColorStop(1, isHellGate ? 'rgba(244, 63, 94, 0)' : 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = beamGrad;
      ctx.fillRect(cx - 12, pt.y - 95, 24, 165);
      ctx.fillStyle = isHellPhase ? '#fde047' : '#ffffff';
      ctx.fillRect(cx - 3, pt.y - 95, 6, 165);
      ctx.restore();
    } else if (!bossReady) {
      ctx.fillStyle = '#171436';
      drawInnerArch();
      ctx.fill();
      // Heavy iron portcullis grill & crisscross seal chains
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1.6;
      for (let gx = pt.x + 10; gx <= pt.x + pt.w - 10; gx += 6.5) {
        ctx.beginPath();
        ctx.moveTo(gx, pt.y + 12);
        ctx.lineTo(gx, pt.y + pt.h - 2);
        ctx.stroke();
      }
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(pt.x + 5, pt.y + 16);
      ctx.lineTo(pt.x + pt.w - 5, pt.y + pt.h - 4);
      ctx.moveTo(pt.x + pt.w - 5, pt.y + 16);
      ctx.lineTo(pt.x + 5, pt.y + pt.h - 4);
      ctx.stroke();
      ctx.fillStyle = '#be123c';
      ctx.beginPath();
      ctx.arc(cx, cy, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.8, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const unlockDur = 1.85;
      const unlockRatio =
        pt.unlockAnimTimer && pt.unlockAnimTimer > 0
          ? 1 - Math.max(0, Math.min(1, pt.unlockAnimTimer / unlockDur))
          : 1;
      const scale = 0.15 + 0.85 * Math.sin(unlockRatio * Math.PI * 0.5);

      ctx.fillStyle = isHellGate ? '#3b0712' : '#2e0654';
      drawInnerArch();
      ctx.fill();

      // Retracting iron portcullis & shattering chains during portal opening animation!
      if (unlockRatio < 0.92) {
        const liftY = unlockRatio * (pt.h - 14);
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - unlockRatio);
        ctx.strokeStyle = isHellPhase ? '#94a3b8' : '#e2e8f0';
        ctx.lineWidth = 1.8;
        for (let gx = pt.x + 10; gx <= pt.x + pt.w - 10; gx += 6.5) {
          ctx.beginPath();
          ctx.moveTo(gx, pt.y + 12);
          ctx.lineTo(gx, Math.max(pt.y + 12, pt.y + pt.h - 2 - liftY));
          ctx.stroke();
        }
        // Expanding white-violet or crimson shockwave ring as seal snaps open
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = isHellGate ? '#fb923c' : '#f0abfc';
        ctx.lineWidth = 2.4 * (1 - unlockRatio);
        ctx.beginPath();
        ctx.arc(cx, cy, 8 + unlockRatio * 46, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const glow = ctx.createRadialGradient(cx, cy, 3, cx, cy, 42 * scale);
      glow.addColorStop(0, isHellGate ? 'rgba(251, 146, 60, 0.96)' : 'rgba(232, 121, 249, 0.92)');
      glow.addColorStop(0.5, isHellGate ? 'rgba(225, 29, 72, 0.58)' : 'rgba(147, 51, 234, 0.45)');
      glow.addColorStop(1, 'rgba(88, 28, 135, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(cx, cy, 42 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Glowing carved arch rune pips lining the stone gate perimeter
      ctx.save();
      ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
      for (let rp = 0; rp < 5; rp++) {
        const ra = Math.PI + (rp / 4) * Math.PI;
        const rpx = cx + Math.cos(ra) * (pt.w * 0.44);
        const rpy = pt.y + 16 + Math.sin(ra) * 14;
        const flicker = 0.55 + 0.45 * Math.sin(t * 4.5 + rp * 1.3);
        ctx.globalAlpha = flicker * scale;
        ctx.fillStyle = isHellGate || isHellPhase ? '#fb923c' : '#e879f9';
        ctx.beginPath();
        ctx.moveTo(rpx, rpy - 1.8);
        ctx.lineTo(rpx + 1.4, rpy);
        ctx.lineTo(rpx, rpy + 1.8);
        ctx.lineTo(rpx - 1.4, rpy);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      const pulse = Math.sin(t * 7) * 1.8;
      ctx.fillStyle = isHellGate ? '#dc2626' : '#9333ea';
      ctx.beginPath();
      if (isHellPhase || isHellGate) {
        for (let k = 0; k < 6; k++) {
          const ka = (k * Math.PI) / 3 + t * 0.8;
          const kx = cx + Math.cos(ka) * (13.5 + pulse * 0.4) * scale;
          const ky = cy + Math.sin(ka) * (21.5 + pulse * 0.5) * scale;
          if (k === 0) ctx.moveTo(kx, ky);
          else ctx.lineTo(kx, ky);
        }
        ctx.closePath();
      } else {
        ctx.ellipse(cx, cy, (13 + pulse * 0.4) * scale, (21 + pulse * 0.5) * scale, 0, 0, Math.PI * 2);
      }
      ctx.fill();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * (3.5 + (1 - unlockRatio) * 8));
      ctx.scale(scale, scale);
      ctx.strokeStyle = isHellGate ? '#fde047' : '#e9d5ff';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 16, 0, 0.3, Math.PI * 1.25);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 16, 0, Math.PI + 0.3, Math.PI * 2.25);
      ctx.stroke();
      ctx.restore();

      // Inner counter-rotating vortex core + rising ambient portal embers
      ctx.fillStyle = isHellGate ? '#fb923c' : '#d8b4fe';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 7.5 * scale, 12.5 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isHellGate || isHellPhase ? '#f97316' : '#ffffff';
      ctx.beginPath();
      ctx.ellipse(cx, cy, 3.6 * scale, 6.8 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      // Orbiting 3D rune diamond crystals framing the active dimensional gate
      for (let i = 0; i < 4; i++) {
        const ang = t * 2.4 + (i * Math.PI * 2) / 4;
        const rx = cx + Math.cos(ang) * 14.5 * scale;
        const ry = cy + Math.sin(ang) * 20.5 * scale;
        render3DCrystalParticle(ctx, rx, ry, 2.3 * scale, t, i * 1.3, isHellGate || isHellPhase ? '#fb923c' : '#e879f9', isHellPhase);
      }
    }
  }

  private renderCollectiblesHD(ctx: CanvasRenderingContext2D): void {
    const t = this.worldTime;
    const isHell = (this.level.phase ?? 1) === 2;
    for (const c of this.collectibles) {
      if (c.collected) continue;
      const cx = c.x + c.w / 2;
      const cy = c.y + c.h / 2;
      const groundY = c.baseY + c.h + 1.2;
      // Single unified true-3D Z-sorted mesh + grounded 2.5D shadow (zero double-render or 2D overlay)
      renderCollectible25D(ctx, c.kind, cx, cy, groundY, t, c.id, isHell);
    }
  }

  private renderArenaHazardsHD(ctx: CanvasRenderingContext2D): void {
    const isHell = (this.level.phase ?? 1) === 2;
    for (const hz of this.arenaHazards) {
      if (hz.dead) continue;
      renderArenaHazard25D(ctx, hz, this.worldTime, isHell);
    }
  }

  private renderEnemiesHD(ctx: CanvasRenderingContext2D): void {
    const viewMinX = this.camX - 64;
    const viewMaxX = this.camX + WORLD_W + 64;
    const viewMinY = this.camY - 64;
    const viewMaxY = this.camY + WORLD_H + 64;

    for (const e of this.enemies) {
      if (e.dead) continue;
      if (e.x + e.w < viewMinX || e.x > viewMaxX || e.y + e.h < viewMinY || e.y > viewMaxY) {
        continue;
      }
      const cx = e.x + e.w / 2;
      const cy = e.y + e.h / 2;

      if (e.animState !== 'death') {
        if (e.kind === 'rift_spitter') {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = 'rgba(168, 85, 247, 0.55)';
          ctx.beginPath();
          ctx.ellipse(cx, e.y + e.h, 9, 3, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        const isHellPhase = (this.level.phase ?? 1) === 2;
        ctx.save();
        ctx.globalCompositeOperation = isHellPhase ? 'source-over' : 'lighter';
        const auraColor =
          e.kind === 'crystal_behemoth' || e.kind === 'bombardier' || e.kind === 'barrel_grenadier' || e.kind === 'lava_stalker' || e.kind === 'obsidian_golem' || e.kind === 'hellfire_hound' || e.kind === 'magma_flame_brute' || e.kind === 'flame_whip_knight' || e.kind === 'ashen_knight'
            ? 'rgba(249, 115, 22, 0.24)'
            : e.kind === 'venom_reptile_brute' || e.kind === 'swamp_horror' || e.kind === 'thorn_weaver' || e.kind === 'forest_warden'
            ? 'rgba(52, 211, 153, 0.2)'
            : e.kind === 'sun_pyromancer' || e.kind === 'astral_templar' || e.kind === 'starlight_wraith' || e.kind === 'gold_gorgon' || e.kind === 'scarab_swarm' || e.kind === 'sand_reaver' || e.kind === 'automaton'
            ? 'rgba(251, 191, 36, 0.22)'
            : e.kind === 'soul_censer_wraith' || e.kind === 'razor_moth' || e.kind === 'steel_juggernaut' || e.kind === 'frost_wraith' || e.kind === 'thunder_fiend' || e.kind === 'phantom_rider' || e.kind === 'rune_breaker' || e.kind === 'frostfang_beast' || e.kind === 'pirate_cannoneer' || e.kind === 'harpy_crossbow' || e.kind === 'sea_wraith' || e.kind === 'iron_anchorite' || e.kind === 'abyssal_tendril_horror' || e.kind === 'void_vaulter' || e.kind === 'dread_leviathan'
            ? 'rgba(56, 189, 248, 0.24)'
            : e.kind === 'aether_drainer' || e.kind === 'plague_rat' || e.kind === 'plague_doctor' || e.kind === 'toxic_spitter' || e.kind === 'spore_eye'
            ? 'rgba(163, 230, 53, 0.2)'
            : e.kind === 'crimson_wing_imp' || e.kind === 'blood_raven' || e.kind === 'crimson_butcher' || e.kind === 'dual_slasher' || e.kind === 'dark_tracker' || e.kind === 'crimson_pouncer' || e.kind === 'obsidian_gargoyle' || e.kind === 'dread_horn_knight' || e.kind === 'doom_herald' || e.kind === 'eclipse_beast'
            ? 'rgba(244, 63, 94, 0.26)'
            : 'rgba(168, 85, 247, 0.24)';
        ctx.fillStyle = auraColor;
        ctx.beginPath();
        if (isHellPhase) {
          ctx.moveTo(cx, cy - 13);
          ctx.lineTo(cx + 12.5, cy);
          ctx.lineTo(cx, cy + 13);
          ctx.lineTo(cx - 12.5, cy);
          ctx.closePath();
        } else {
          ctx.arc(cx, cy, 12.5, 0, Math.PI * 2);
        }
        ctx.fill();
        ctx.restore();
      }

      if (e.afterimages && e.afterimages.length > 0) {
        for (const img of e.afterimages) {
          renderEnemy25DAfterimage(ctx, e, img, this.worldTime, (this.level.phase ?? 1) === 2);
        }
      }

      ctx.save();
      if (e.animState !== 'death') {
        const eGroundY = this.raycastGroundY(cx, e.y + e.h - 1, 96);
        const eAlt = Math.max(0, eGroundY - (e.y + e.h));
        const eShadowScale = 1 / (1 + eAlt * 0.018);
        renderGroundShadow25D(
          ctx,
          cx,
          eGroundY + 0.4,
          Math.max(5, e.w * 0.56 * eShadowScale),
          1.8 * eShadowScale,
          Math.max(0.16, 0.52 * eShadowScale)
        );
      }
      if (e.kind === 'shadow_blade_fiend' && e.specialState === 'telegraph' && Math.floor(this.worldTime * 24) % 2 === 0) {
        ctx.globalAlpha = 0.45;
      } else if (e.hurtTimer > 0 && Math.floor(this.worldTime * 32) % 2 === 0) {
        ctx.globalAlpha = 0.78;
      }
      renderEnemy25D(ctx, e, this.worldTime, (this.level.phase ?? 1) === 2);
      ctx.restore();
      renderEnemyOverlayHD(ctx, e, this.worldTime, (this.level.phase ?? 1) === 2);

      if (e.animState !== 'death') {
        if ((e.slowTimer ?? 0) > 0) {
          ctx.fillStyle = 'rgba(103, 232, 249, 0.75)';
          ctx.beginPath();
          ctx.arc(cx - 5, e.y + 3, 1.3, 0, Math.PI * 2);
          ctx.arc(cx + 5, e.y + 8, 1.1, 0, Math.PI * 2);
          ctx.fill();
        }
        if ((e.burnTimer ?? 0) > 0) {
          ctx.fillStyle = 'rgba(251, 146, 60, 0.85)';
          ctx.beginPath();
          ctx.arc(cx + Math.sin(this.worldTime * 14) * 4, e.y + 1, 1.4, 0, Math.PI * 2);
          ctx.fill();
        } else if ((e.poisonTimer ?? 0) > 0) {
          ctx.fillStyle = 'rgba(74, 222, 128, 0.85)';
          ctx.beginPath();
          ctx.arc(cx + Math.cos(this.worldTime * 11) * 4, e.y + 2, 1.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Sleek Obsidian-Crimson Health & Shield Bar above living demons (zero gradient churn)
      const isHellBar = (this.level.phase ?? 1) === 2;
      if (e.hp > 0 && e.animState !== 'death') {
        const barW = Math.max(18, Math.min(26, e.w + 4));
        const barH = 3.0;
        const bx = cx - barW / 2;
        const by = e.y - 7.0;
        const ratio = Math.max(0, Math.min(1, e.hp / Math.max(1, e.maxHp)));
        const fillW = barW * ratio;
        const isHurt = e.hurtTimer > 0;
        const isCritical = ratio <= 0.28;

        ctx.save();

        if (isHurt || isCritical) {
          ctx.globalCompositeOperation = isHellBar ? 'source-over' : 'lighter';
          const pulseAlpha = isHurt ? 0.52 : 0.22 + 0.14 * Math.sin(this.worldTime * 10 + e.id);
          ctx.fillStyle = isHurt
            ? `rgba(251, 146, 60, ${pulseAlpha})`
            : `rgba(244, 63, 94, ${pulseAlpha})`;
          ctx.fillRect(bx - 1.5, by - 1.2, barW + 3, barH + 2.4);
          ctx.globalCompositeOperation = 'source-over';
        }

        ctx.fillStyle = 'rgba(7, 10, 22, 0.92)';
        ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);

        ctx.fillStyle = 'rgba(15, 23, 42, 0.95)';
        ctx.fillRect(bx, by, barW, barH);

        if (fillW > 0.2) {
          ctx.fillStyle = isHurt
            ? '#fde047'
            : ratio > 0.52
            ? '#f43f5e'
            : ratio > 0.28
            ? '#f97316'
            : '#ef4444';
          ctx.fillRect(bx, by, fillW, barH);

          ctx.fillStyle = isHellBar ? 'rgba(251, 146, 60, 0.36)' : 'rgba(255, 255, 255, 0.36)';
          ctx.fillRect(bx + 0.3, by + 0.25, Math.max(0, fillW - 0.6), 0.9);

          if (ratio < 0.99) {
            ctx.fillStyle = isHellBar ? '#fb7185' : '#fff1f2';
            ctx.fillRect(bx + fillW - 0.6, by + 0.2, 0.7, barH - 0.4);
          }
        }

        ctx.strokeStyle = isHurt
          ? 'rgba(253, 224, 71, 0.9)'
          : e.maxShieldHp > 0 && e.shieldHp > 0
          ? 'rgba(103, 232, 249, 0.65)'
          : 'rgba(148, 163, 184, 0.55)';
        ctx.lineWidth = 0.55;
        ctx.strokeRect(bx - 0.8, by - 0.8, barW + 1.6, barH + 1.6);

        if (e.maxShieldHp > 0 && e.shieldHp > 0) {
          const sRatio = Math.max(0, Math.min(1, e.shieldHp / e.maxShieldHp));
          const sy = by - 2.4;
          const sw = barW * sRatio;
          ctx.fillStyle = 'rgba(6, 14, 30, 0.9)';
          ctx.fillRect(bx - 0.5, sy - 0.4, barW + 1, 2.0);
          ctx.fillStyle = isHellBar ? '#fb923c' : '#38bdf8';
          ctx.fillRect(bx, sy, sw, 1.25);
        }

        ctx.restore();
      }

      if (e.shieldHp > 0 && e.animState !== 'death') {
        const sc =
          e.kind === 'dread_leviathan'
            ? '#22d3ee'
            : e.kind === 'grave_monarch' || e.kind === 'crystal_reaper' || e.kind === 'nightmare_weaver'
            ? '#c084fc'
            : e.kind === 'doom_herald' || e.kind === 'eclipse_beast'
            ? '#f43f5e'
            : e.kind === 'astral_templar' || e.kind === 'gold_gorgon'
            ? '#fde047'
            : e.kind === 'crystal_behemoth' || e.kind === 'iron_anchorite' || e.kind === 'obsidian_golem' || isHellBar
            ? '#fb923c'
            : e.kind === 'venom_reptile_brute' || e.kind === 'forest_warden'
            ? '#34d399'
            : '#67e8f9';
        renderShieldDome25D(ctx, cx, cy, 11.5, this.worldTime, sc, isHellBar ? '#f43f5e' : '#ffffff', isHellBar);
      }

      // Crisp Enemy Parry-Window / Telegraph Strike Glint & Stagger Feedback
      if (e.animState !== 'death') {
        const isParryableStrike =
          (e.staggerTimer ?? 0) <= 0 &&
          (e.specialState === 'telegraph' ||
            e.specialState === 'dashing' ||
            e.specialState === 'diving' ||
            e.attackTimer > 0.14);
        if (isParryableStrike) {
          const ty = e.y - 11.5;
          const glintPulse = 0.72 + 0.28 * Math.sin(this.worldTime * 28 + e.id);
          ctx.save();
          ctx.translate(cx, ty);
          ctx.globalAlpha = glintPulse;
          // 4-point sharp diamond spark (matches parryable melee clash window!)
          ctx.fillStyle = isHellBar ? '#fb923c' : '#fde047';
          ctx.beginPath();
          ctx.moveTo(0, -4.4);
          ctx.lineTo(1.2, -1.1);
          ctx.lineTo(4.4, 0);
          ctx.lineTo(1.2, 1.1);
          ctx.lineTo(0, 4.4);
          ctx.lineTo(-1.2, 1.1);
          ctx.lineTo(-4.4, 0);
          ctx.lineTo(-1.2, -1.1);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = isHellBar ? '#f43f5e' : '#fef08a';
          ctx.fillRect(-0.7, -0.7, 1.4, 1.4);
          ctx.restore();
        } else if ((e.staggerTimer ?? 0) > 0) {
          ctx.save();
          ctx.fillStyle = '#fbbf24';
          for (let s = 0; s < 2; s++) {
            const ang = this.worldTime * 8.5 + s * Math.PI;
            const sx = cx + Math.cos(ang) * 6.5;
            const sy = e.y - 10.5 + Math.sin(ang) * 1.8;
            ctx.beginPath();
            ctx.moveTo(sx, sy - 1.6);
            ctx.lineTo(sx + 1.6, sy);
            ctx.lineTo(sx, sy + 1.6);
            ctx.lineTo(sx - 1.6, sy);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      if (e.animState !== 'death') {
        if (this.getRaceProfile().voidSenseActive) {
          ctx.save();
          ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
          ctx.lineWidth = 0.85;
          const ry = e.y - 11.5;
          ctx.beginPath();
          ctx.moveTo(cx, ry - 2.6);
          ctx.lineTo(cx + 2.6, ry);
          ctx.lineTo(cx, ry + 2.6);
          ctx.lineTo(cx - 2.6, ry);
          ctx.closePath();
          ctx.stroke();
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(cx, ry, 0.8, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
        if ((e.voidMarkedTimer ?? 0) > 0) {
          const pulse = 13.5 + Math.sin(this.worldTime * 10) * 1.4;
          ctx.save();
          ctx.strokeStyle = '#c084fc';
          ctx.lineWidth = 1.3;
          ctx.beginPath();
          ctx.arc(cx, cy, pulse, 0, Math.PI * 2);
          ctx.stroke();
          // Void Sense Eye Sigil overhead
          const ey = e.y - 8;
          ctx.fillStyle = '#070214';
          ctx.beginPath();
          ctx.ellipse(cx, ey, 5.2, 2.5, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#e879f9';
          ctx.lineWidth = 1.0;
          ctx.stroke();
          ctx.fillStyle = '#67e8f9';
          ctx.beginPath();
          ctx.arc(cx, ey, 1.3, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (e.darkAuraExposed) {
          ctx.save();
          ctx.strokeStyle = 'rgba(168, 85, 247, 0.72)';
          ctx.lineWidth = 1.1;
          ctx.setLineDash([3.5, 2.5]);
          ctx.beginPath();
          ctx.ellipse(cx, e.y + e.h, 12, 3.6, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.restore();
        }
      }
    }
  }

  private renderBossHD(ctx: CanvasRenderingContext2D): void {
    const b = this.boss;
    if (!b || b.defeated) return;
    const isHell = (this.level.phase ?? 1) === 2;
    const isTitan =
      b.kind === 'vorthak_core' ||
      b.kind === 'yggdrasil' ||
      b.kind === 'chimera' ||
      b.kind === 'plague_leviathan' ||
      b.kind === 'sandstone_golem' ||
      b.kind === 'magma_colossus' ||
      b.kind === 'hellforge_titan' ||
      b.kind === 'malgrath_abyssblade' ||
      b.kind === 'drakthar_hydra' ||
      b.kind === 'abyssal_vanguard' ||
      b.kind === 'hell_emperor';
    const shakeX = b.dying ? (Math.random() - 0.5) * 4.5 : 0;
    const shakeY = b.dying ? (Math.random() - 0.5) * 4.5 : 0;
    const cx = b.x + b.w / 2 + shakeX;
    const cy = b.y + b.h / 2 + shakeY;
    const arenaMidX = (b.arenaMinX + b.arenaMaxX) / 2;
    const playerCx = this.player.x + this.player.w / 2;
    const playerCy = this.player.y + this.player.h / 2;

    // 1. Portal Keeper / Emperor Malakor Celestial Mandate Halo
    if (b.kind === 'portal_keeper' || b.kind === 'malakor') {
      const isMalakor = b.kind === 'malakor';
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const pRadius = isMalakor ? (b.phase === 2 ? 48 : 36) : b.phase === 2 ? 44 : 30;
      const pGrad = ctx.createRadialGradient(cx, cy, 3, cx, cy, pRadius);
      pGrad.addColorStop(0, isMalakor ? '#fef9c3' : '#fdf4ff');
      pGrad.addColorStop(
        0.35,
        isMalakor
          ? 'rgba(253, 224, 71, 0.72)'
          : b.phase === 2
          ? 'rgba(232, 121, 249, 0.72)'
          : 'rgba(168, 85, 247, 0.55)'
      );
      pGrad.addColorStop(0.75, isMalakor ? 'rgba(56, 189, 248, 0.35)' : 'rgba(91, 33, 182, 0.3)');
      pGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = pGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, pRadius, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = isMalakor ? '#fde047' : b.phase === 2 ? '#e879f9' : '#c084fc';
      ctx.lineWidth = isMalakor ? 2 : 1.5;
      for (let r = 0; r < 2; r++) {
        ctx.beginPath();
        ctx.arc(
          cx,
          cy,
          pRadius * (0.58 + r * 0.26),
          this.worldTime * (r === 0 ? 3.5 : -2.6),
          this.worldTime * (r === 0 ? 3.5 : -2.6) + Math.PI * 1.4
        );
        ctx.stroke();
      }

      if (b.suctionTimer > 0) {
        const vx = arenaMidX;
        const vy = b.arenaFloorY - (isMalakor ? 50 : 38);
        ctx.strokeStyle = isMalakor ? '#fde047' : '#e879f9';
        ctx.lineWidth = 2;
        for (let k = 0; k < 3; k++) {
          const rad = ((this.worldTime * 38 + k * 14) % 44) + 6;
          ctx.globalAlpha = 1 - rad / 50;
          ctx.beginPath();
          ctx.arc(vx, vy, 50 - rad, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (b.kind === 'yggdrasil') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const yGrad = ctx.createRadialGradient(cx, cy - 10, 4, cx, cy - 10, 42);
      yGrad.addColorStop(0, 'rgba(52, 211, 153, 0.34)');
      yGrad.addColorStop(0.55, 'rgba(16, 185, 129, 0.16)');
      yGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = yGrad;
      ctx.beginPath();
      ctx.arc(cx, cy - 10, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (b.kind === 'timekeeper') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.worldTime * 1.4);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (b.kind === 'chimera') {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const cGrad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 34);
      cGrad.addColorStop(0, 'rgba(217, 70, 239, 0.5)');
      cGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Chain Warden Hanging Chains + Phase 2 Pull Tether
    if (b.kind === 'chain_warden') {
      ctx.save();
      ctx.strokeStyle = b.phase === 2 ? 'rgba(251, 146, 60, 0.6)' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(b.x + 5, b.y + 4);
      ctx.lineTo(b.x - 10, 0);
      ctx.moveTo(b.x + b.w - 5, b.y + 4);
      ctx.lineTo(b.x + b.w + 10, 0);
      ctx.stroke();

      if (b.pullTimer > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(playerCx, playerCy);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Volumetric 2.5D Boss Dash/Slam Afterimages
    for (const img of b.afterimages) {
      renderBoss25DAfterimage(ctx, b, img, this.worldTime);
    }

    // 2.5D Grounded Boss Cast Shadow
    renderGroundShadow25D(ctx, cx, b.arenaFloorY + 0.5, Math.max(12, b.w * 0.62));

    // Genuine Volumetric 2.5D Extruded Boss Rig + Articulated Boss Overlays
    if (!b.dying) {
      renderBossOverlayHD(ctx, b, this.worldTime, playerCx, playerCy, isHell);
    }
    renderBoss25D(ctx, b, this.worldTime, playerCx, playerCy, isHell);

    // Crisp Boss Clash-Parry Telegraph Spark when charging or slamming
    if (!b.dying && (b.staggerTimer ?? 0) <= 0 && (b.state === 'charge' || b.state === 'slam')) {
      const gx = cx + b.facing * (b.w * 0.42);
      const gy = b.y + 5;
      const gPulse = 0.78 + 0.22 * Math.sin(this.worldTime * 30);
      ctx.save();
      ctx.translate(gx, gy);
      ctx.globalAlpha = gPulse;
      ctx.fillStyle = isHell ? '#fb923c' : '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -6.5);
      ctx.lineTo(1.7, -1.6);
      ctx.lineTo(6.5, 0);
      ctx.lineTo(1.7, 1.6);
      ctx.lineTo(0, 6.5);
      ctx.lineTo(-1.7, 1.6);
      ctx.lineTo(-6.5, 0);
      ctx.lineTo(-1.7, -1.6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = isHell ? '#f43f5e' : '#fef08a';
      ctx.fillRect(-1, -1, 2, 2);
      ctx.restore();
    }

    // 3. Universal 2.5D Boss Shield Barrier & Sovereign Ward Adaptive Immunity Dome
    if (!b.dying && ((b.maxShieldHp > 0 && b.shieldHp > 0) || (b.immuneTimer ?? 0) > 0)) {
      const shieldHex =
        (b.immuneTimer ?? 0) > 0
          ? '#fb923c'
          : b.kind === 'malakor' || b.kind === 'sandstone_golem'
          ? '#fde047'
          : b.kind === 'chimera'
          ? '#e879f9'
          : b.kind === 'plague_leviathan'
          ? '#a3e635'
          : b.kind === 'abyssal_vanguard'
          ? '#c084fc'
          : b.kind === 'dread_captain' || isHell
          ? '#fb923c'
          : '#67e8f9';
      const rimHex = (b.immuneTimer ?? 0) > 0 ? '#fde047' : b.kind === 'abyssal_vanguard' ? '#9333ea' : isHell ? '#f43f5e' : '#ffffff';
      renderShieldDome25D(ctx, cx, cy, isTitan ? 25 : 22, this.worldTime, shieldHex, rimHex, isHell);
    }

    // 4. Secret Boss Action Finisher Arena Overlay (Azrathor / Malakor)
    if (b.dying && (b.kind === 'hell_emperor' || b.kind === 'malakor')) {
      const dMax = Math.max(0.1, Number.isFinite(b.deathMaxTimer) ? (b.deathMaxTimer ?? 3.8) : 3.8);
      const dLeft = Number.isFinite(b.deathTimer) ? (b.deathTimer ?? 0) : 0;
      const dProg = Math.max(0, Math.min(1, 1 - dLeft / dMax));
      ctx.save();
      if (b.kind === 'hell_emperor') {
        // Hell Emperor Azrathor: Arena Floor Magma Fissure Chasm + Diagonal Soul Chains + Dark Abyss Spire (ZERO white, ZERO light rays!)
        const chasmW = 28 + dProg * 95;
        const fGrad = ctx.createLinearGradient(cx - chasmW, b.arenaFloorY - 2, cx + chasmW, b.arenaFloorY + 6);
        fGrad.addColorStop(0, 'rgba(225, 29, 72, 0)');
        fGrad.addColorStop(0.3, '#e11d48');
        fGrad.addColorStop(0.5, '#f97316');
        fGrad.addColorStop(0.7, '#e11d48');
        fGrad.addColorStop(1, 'rgba(225, 29, 72, 0)');
        ctx.fillStyle = fGrad;
        ctx.fillRect(cx - chasmW, b.arenaFloorY - 2, chasmW * 2, 5.5);

        // Dark crimson-violet shadow flame column swirling upward into abyss rift
        const spireW = 14 + Math.sin(dProg * Math.PI) * 32;
        if (Number.isFinite(cx) && Number.isFinite(spireW) && spireW > 1) {
          const sGrad = ctx.createLinearGradient(cx - spireW, 0, cx + spireW, 0);
          sGrad.addColorStop(0, 'rgba(6, 1, 12, 0)');
          sGrad.addColorStop(0.35, 'rgba(136, 19, 55, 0.55)');
          sGrad.addColorStop(0.5, 'rgba(6, 1, 12, 0.85)');
          sGrad.addColorStop(0.65, 'rgba(147, 51, 234, 0.45)');
          sGrad.addColorStop(1, 'rgba(6, 1, 12, 0)');
          ctx.fillStyle = sGrad;
          ctx.fillRect(cx - spireW, b.arenaFloorY - 190, spireW * 2, 190);
        }

        // Tension chains anchoring from arena corners snapping toward Emperor's chest
        ctx.strokeStyle = dProg > 0.65 ? '#fb923c' : '#be123c';
        ctx.setLineDash([5, 3]);
        ctx.lineWidth = 2.0;
        const anchors = [
          [cx - 125, b.arenaFloorY - 125],
          [cx + 125, b.arenaFloorY - 125],
          [cx - 105, b.arenaFloorY - 4],
          [cx + 105, b.arenaFloorY - 4],
        ];
        for (const [ax, ay] of anchors) {
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(cx, cy - 8);
          ctx.stroke();
        }
        ctx.setLineDash([]);
      } else {
        // Emperor Malakor: Converging Astral Sky Pillars & X-Cleave Golden Starburst Beams!
        ctx.globalCompositeOperation = 'lighter';
        const colDist = Math.max(0, (1 - dProg) * 85);
        for (const side of [-1, 1]) {
          const sx = cx + side * colDist;
          const colW = 10 + dProg * 18;
          const cGrad = ctx.createLinearGradient(sx - colW, 0, sx + colW, 0);
          cGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
          cGrad.addColorStop(0.5, side === -1 ? 'rgba(56, 189, 248, 0.55)' : 'rgba(253, 224, 71, 0.55)');
          cGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          ctx.fillStyle = cGrad;
          ctx.fillRect(sx - colW, b.arenaFloorY - 220, colW * 2, 220);
        }

        if (dProg > 0.45) {
          const slashAlpha = Math.sin(((dProg - 0.45) / 0.55) * Math.PI);
          ctx.globalAlpha = Math.max(0, slashAlpha * 0.85);
          for (const ang of [-0.62, 0.62]) {
            ctx.save();
            ctx.translate(cx, cy - 8);
            ctx.rotate(ang);
            const len = 70 + dProg * 95;
            const sg = ctx.createLinearGradient(-len, 0, len, 0);
            sg.addColorStop(0, 'rgba(255,255,255,0)');
            sg.addColorStop(0.5, '#fde047');
            sg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = sg;
            ctx.fillRect(-len, -2.5, len * 2, 5);
            ctx.restore();
          }
        }
      }
      ctx.restore();
    }
  }

  private renderArenaRivalHD(ctx: CanvasRenderingContext2D): void {
    if (!this.arenaRival || !this.arenaMeta) return;
    const r = this.arenaRival;
    const rivalRace = this.arenaMeta.rivalRace;
    const eqSword = getSwordById(this.arenaMeta.rivalSwordId);
    const isDemonSword = eqSword?.rarity === 'demon';
    const flareCol = eqSword?.glowColor ?? '#fb7185';
    const accentCol = eqSword?.accentColor ?? '#fde047';

    for (const img of r.afterimages) {
      renderHero25DAfterimage(ctx, img.x, img.y, 12, 15, img.facing, img.alpha, img.tint, isDemonSword, rivalRace);
    }

    const footX = r.x + 6;
    const footY = r.y + 15;
    const scarfFake = Array.from({ length: 4 }, (_, i) => ({
      x: footX - r.facing * (i * 2.5 + 2),
      y: r.y + 5 + Math.sin(this.worldTime * 8 + i) * 1.2,
    }));
    const rivalGroundY = this.raycastGroundY(footX, footY - 1, 120);
    renderHero25DBackPass(
      ctx,
      footX,
      footY,
      r.facing,
      r.vx,
      r.vy,
      this.worldTime,
      scarfFake,
      flareCol,
      accentCol,
      isDemonSword,
      rivalRace,
      rivalGroundY
    );

    const attacking = r.slashTimer > 0 || r.castTimer > 0 || r.slashAnimTimer > 0;
    const swingProg = r.slashAnimTimer > 0 ? Math.max(0, Math.min(1, 1 - r.slashAnimTimer / 0.24)) : attacking ? 0.5 : 0;
    let rivalAnimState: HeroAnimState = 'idle';
    if (r.hurtTimer > 0) rivalAnimState = 'hurt';
    else if (r.slashTimer > 0 || r.slashAnimTimer > 0) rivalAnimState = 'sword_slash';
    else if (r.castTimer > 0) rivalAnimState = 'cast_burst';
    else if (r.dashTimer > 0 || r.shadowTimer > 0) rivalAnimState = 'dash';
    else if (Math.abs(r.vy) > 15) rivalAnimState = 'jump';
    else if (Math.abs(r.vx) > 15) rivalAnimState = 'run';

    const grip = renderHeroKael25DBody(ctx, {
      footX,
      footY,
      facing: r.facing,
      vx: r.vx,
      vy: r.vy,
      squashX: 1,
      squashY: 1,
      animState: rivalAnimState,
      animTime: r.animTime,
      worldTime: this.worldTime,
      slashProg: swingProg,
      castProg: r.castTimer > 0 ? 0.5 : 0,
      comboStep: (r.attackStyle % 3) as 0 | 1 | 2 | 3,
      attackStyle: attacking ? 'slash_sweep' : undefined,
      finisherPose: 'ascend_slam',
      attacking,
      swordColor: flareCol,
      accentColor: accentCol,
      hurtTimer: r.hurtTimer,
      isPlunging: false,
      parryFlash: 0,
      isDemonWeapon: isDemonSword,
      isHellPhase: false,
      race: rivalRace,
      angelsGraceActive: r.angelsGraceTimer > 0,
      demonicFormActive: r.demonicFormTimer > 0,
      hybridOverdriveActive: r.balanceAuraTimer > 0,
      shadowDomainActive: r.shadowDomainTimer > 0,
      rageRatio: rivalRace === 'demon' && r.maxHp > 0 ? Math.max(0, Math.min(1, 1 - r.hp / r.maxHp)) : 0,
      poseKey: 'rival',
    });

    renderHero25DFrontRim(ctx, footX, footY, r.facing, 1, 1, accentCol, isDemonSword, rivalRace);

    if (eqSword) {
      if (attacking) {
        renderSwordSwingTrailHD(
          ctx,
          eqSword,
          footX,
          r.y + 7.5,
          r.facing,
          swingProg,
          0,
          'slash_sweep',
          getSwordChoreography(eqSword)
        );
      }
      renderSwordInWorldHD(
        ctx,
        eqSword,
        grip.handX,
        grip.handY,
        grip.swordAngle,
        this.worldTime,
        attacking,
        r.facing,
        attacking ? 'slash_sweep' : undefined,
        swingProg
      );
    }

    renderHeroKael25DFrontGauntlet(ctx, grip, r.facing, r.hurtTimer, this.worldTime, rivalRace);

    // Floating crisp PvP rival nameplate + HP bar above opponent head
    const barW = 28;
    const barX = footX - barW / 2;
    const barY = r.y - 10;
    const hpRatio = Math.max(0, Math.min(1, r.hp / Math.max(1, r.maxHp)));
    ctx.save();
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.beginPath();
    ctx.roundRect(barX - 1, barY - 1, barW + 2, 5, 1.5);
    ctx.fill();
    ctx.fillStyle = hpRatio > 0.35 ? '#f43f5e' : '#ef4444';
    ctx.fillRect(barX, barY, barW * hpRatio, 3);
    ctx.font = 'bold 5.5px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.fillText(this.arenaMeta.rivalNickname.slice(0, 14), footX, barY - 2.5);
    ctx.restore();
  }

  private renderPlayerHD(ctx: CanvasRenderingContext2D): void {
    const p = this.player;

    const eqSword = this.getEquippedSword();
    const isDemonSword = eqSword?.rarity === 'demon';
    const isHell = (this.level.phase ?? 1) === 2;
    const noWhiteHero = isDemonSword || isHell;

    // 2.5D Volumetric Dash / Shadow Step Afterimage Trail
    for (const img of p.afterimages) {
      renderHero25DAfterimage(ctx, img.x, img.y, p.w, p.h, img.facing, img.alpha, img.tint, noWhiteHero, this.selectedRace);
    }

    if (p.invulnTimer > 0 && p.hurtAnimTimer <= 0 && Math.floor(this.worldTime * 22) % 2 === 0) {
      return;
    }

    let animState: HeroAnimState = 'idle';
    if (p.hurtAnimTimer > 0) {
      animState = 'hurt';
    } else if (this.airPlungeActive) {
      animState = 'plunge';
    } else if (p.swordSlashTimer > 0 || p.swordCastTimer > 0) {
      animState = 'sword_slash';
    } else if (p.castAnimTimer > 0) {
      animState = p.castSpellKind === 'void_cataclysm' ? 'cast_burst' : 'sword_slash';
    } else if (p.dashTimer > 0 || p.shadowStepTimer > 0) {
      animState = 'dash';
    } else if (!p.onGround && p.onWall !== 0) {
      animState = 'wall';
    } else if (!p.onGround) {
      animState = p.vy < 0 && p.jumpsLeft === 0 ? 'double_jump' : 'jump';
    } else if (Math.abs(p.vx) > 15) {
      animState = 'run';
    }

    const flareCol = eqSword?.glowColor ?? (isHell ? '#fb923c' : '#22d3ee');
    const accentCol = isDemonSword
      ? (eqSword?.accentColor ?? '#f43f5e')
      : isHell
      ? (eqSword?.accentColor === '#ffffff' ? '#fb923c' : eqSword?.accentColor ?? '#fb923c')
      : (eqSword?.accentColor ?? '#ffffff');

    // Volumetric 2.5D Hero Kael Back-Depth Pass: grounded dual shadow, billowing 2.5D mantle & sculpted scarf
    const footX = p.x + p.w / 2;
    const footY = p.y + p.h;
    const rageRatio = this.selectedRace === 'demon' && p.maxHp > 0 ? Math.max(0, Math.min(1, 1 - p.hp / p.maxHp)) : 0;
    const groundShadowY = this.raycastGroundY(footX, footY - 1, 120);
    renderHero25DBackPass(
      ctx,
      footX,
      footY,
      p.facing,
      p.vx,
      p.vy,
      this.worldTime,
      this.scarfNodes,
      flareCol,
      accentCol,
      noWhiteHero,
      this.selectedRace,
      groundShadowY
    );

    const attacking = p.swordSlashTimer > 0 || p.swordCastTimer > 0 || p.castAnimTimer > 0;
    const activeAtkStyle = p.swordSlashTimer > 0 ? p.attackStyle : p.swordCastTimer > 0 ? 'wave_cast' : undefined;
    const swingProg =
      p.swordSlashTimer > 0
        ? Math.max(0, Math.min(1, 1 - p.swordSlashTimer / Math.max(0.12, p.attackAnimMax)))
        : p.swordCastTimer > 0
        ? Math.max(0, Math.min(1, 1 - p.swordCastTimer / 0.22))
        : 0;
    const castProg =
      p.castAnimTimer > 0 && p.castSpellKind === 'void_cataclysm'
        ? Math.max(0, Math.min(1, 1 - p.castAnimTimer / 0.54))
        : 0;

    // 1. Articulated Volumetric 2.5D Hero Kael Body (returns exact hand grip world coords & sword angle!)
    const grip = renderHeroKael25DBody(ctx, {
      footX,
      footY,
      facing: p.facing,
      vx: p.vx,
      vy: p.vy,
      squashX: this.squashX,
      squashY: this.squashY,
      animState,
      animTime: p.animTime,
      worldTime: this.worldTime,
      slashProg: swingProg,
      castProg,
      comboStep: p.comboStep,
      attackStyle: activeAtkStyle,
      finisherPose: this.activeFinisherPose,
      attacking,
      swordColor: flareCol,
      accentColor: accentCol,
      hurtTimer: p.hurtAnimTimer,
      isPlunging: this.airPlungeActive,
      parryFlash: this.parryFlashTimer,
      isDemonWeapon: isDemonSword,
      isHellPhase: isHell,
      race: this.selectedRace,
      angelsGraceActive: p.angelsGraceTimer > 0,
      demonicFormActive: p.demonicFormTimer > 0,
      hybridOverdriveActive: p.balanceAuraTimer > 0,
      shadowDomainActive: p.shadowDomainTimer > 0,
      rageRatio,
      poseKey: 'hero',
    });

    renderHero25DFrontRim(ctx, footX, footY, p.facing, this.squashX, this.squashY, accentCol, noWhiteHero, this.selectedRace);

    // 2. Render Equipped Sword in True 3D attached directly into Kael's articulated grip hand!
    if (eqSword) {
      if (p.swordSlashTimer > 0 || p.swordCastTimer > 0) {
        renderSwordSwingTrailHD(
          ctx,
          eqSword,
          p.x + p.w / 2,
          p.y + p.h / 2,
          p.facing,
          swingProg,
          p.comboStep,
          activeAtkStyle,
          getSwordChoreography(eqSword)
        );
      }

      renderSwordInWorldHD(
        ctx,
        eqSword,
        grip.handX,
        grip.handY,
        grip.swordAngle,
        this.worldTime,
        attacking,
        p.facing,
        activeAtkStyle,
        swingProg
      );
    }

    // 3. Front Gauntlet + Forearm overlay locking the 3D sword hilt firmly inside Kael's fist
    renderHeroKael25DFrontGauntlet(ctx, grip, p.facing, p.hurtAnimTimer, this.worldTime, this.selectedRace);

    // Grounded abyssal fissure diamond seal under Kael's boots for Demon swords, or orbiting miniature crystals for Epic..Divine
    if (eqSword && eqSword.rarity === 'demon') {
      const fx = p.x + p.w / 2;
      const fy = p.y + p.h - 0.5;
      const pulse = 1 + Math.sin(this.worldTime * 5.2) * 0.08;
      ctx.save();
      ctx.strokeStyle = flareCol;
      ctx.lineWidth = 1.15;
      ctx.globalAlpha = 0.72;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 3.2 * pulse);
      ctx.lineTo(fx + 10.5 * pulse, fy);
      ctx.lineTo(fx, fy + 3.2 * pulse);
      ctx.lineTo(fx - 10.5 * pulse, fy);
      ctx.closePath();
      ctx.stroke();
      ctx.strokeStyle = accentCol;
      ctx.lineWidth = 0.85;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.moveTo(fx, fy - 2.0 * pulse);
      ctx.lineTo(fx + 6.5 * pulse, fy);
      ctx.lineTo(fx, fy + 2.0 * pulse);
      ctx.lineTo(fx - 6.5 * pulse, fy);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    } else if (
      eqSword &&
      (eqSword.rarity === 'epic' ||
        eqSword.rarity === 'legendary' ||
        eqSword.rarity === 'mythic' ||
        eqSword.rarity === 'immortal' ||
        eqSword.rarity === 'divine')
    ) {
      const count =
        eqSword.rarity === 'divine'
          ? 5
          : eqSword.rarity === 'immortal'
          ? 4
          : eqSword.rarity === 'mythic'
          ? 3
          : 2;
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      for (let i = 0; i < count; i++) {
        const ang = this.worldTime * 3.8 + (i * Math.PI * 2) / count;
        const rx = cx + Math.cos(ang) * 11.5;
        const ry = cy + Math.sin(ang) * 7.2;
        render3DCrystalParticle(ctx, rx, ry, 2.2, this.worldTime, i * 1.4, i % 2 === 0 ? flareCol : accentCol, isHell);
      }
    }

    if (this.isComboFinisherReady()) {
      const fCx = p.x + p.w / 2;
      const fCy = p.y + p.h * 0.52;
      const pulse = 1 + Math.sin(this.worldTime * 8.5) * 0.12;
      ctx.save();
      ctx.globalCompositeOperation = noWhiteHero ? 'source-over' : 'lighter';
      ctx.translate(fCx, fCy);
      ctx.rotate(this.worldTime * 1.6);
      ctx.strokeStyle = noWhiteHero ? '#fb7185' : flareCol;
      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.72 + Math.sin(this.worldTime * 9.0) * 0.22;
      const r = 15.5 * pulse;
      ctx.beginPath();
      ctx.moveTo(0, -r);
      ctx.lineTo(r * 0.78, 0);
      ctx.lineTo(0, r);
      ctx.lineTo(-r * 0.78, 0);
      ctx.closePath();
      ctx.stroke();

      ctx.rotate(-this.worldTime * 3.1);
      ctx.strokeStyle = noWhiteHero ? '#fb923c' : accentCol;
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = 0.55;
      const r2 = 11.5 * pulse;
      ctx.beginPath();
      ctx.moveTo(0, -r2);
      ctx.lineTo(r2 * 0.85, 0);
      ctx.lineTo(0, r2);
      ctx.lineTo(-r2 * 0.85, 0);
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    if (
      this.isDown('KeyH') ||
      this.isDown('KeyG') ||
      this.isDown('KeyK') ||
      p.swordSlashTimer > 0 ||
      p.swordCastTimer > 0 ||
      p.castAnimTimer > 0 ||
      p.dashTimer > 0 ||
      p.shadowStepTimer > 0
    ) {
      ctx.save();
      if (isDemonSword) {
        ctx.globalCompositeOperation = 'source-over';
        const swordGlow = ctx.createRadialGradient(grip.handX, grip.handY, 0.5, grip.handX, grip.handY, 13);
        swordGlow.addColorStop(0, 'rgba(9, 2, 14, 0.85)');
        swordGlow.addColorStop(0.55, 'rgba(159, 18, 57, 0.52)');
        swordGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = swordGlow;
      } else {
        ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
        const swordGlow = ctx.createRadialGradient(grip.handX, grip.handY, 0.5, grip.handX, grip.handY, 13);
        swordGlow.addColorStop(0, isHell ? 'rgba(251, 146, 60, 0.85)' : 'rgba(255, 255, 255, 0.92)');
        swordGlow.addColorStop(0.4, `${flareCol}aa`);
        swordGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = swordGlow;
      }
      ctx.beginPath();
      ctx.arc(grip.handX, grip.handY, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.powerUpTimer > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createRadialGradient(
        p.x + p.w / 2,
        p.y + p.h / 2,
        2,
        p.x + p.w / 2,
        p.y + p.h / 2,
        14
      );
      grad.addColorStop(0, 'rgba(251, 191, 36, 0.35)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x + p.w / 2, p.y + p.h / 2, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (p.leechTimer > 0) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.strokeStyle = isHell ? 'rgba(244, 63, 94, 0.78)' : 'rgba(52, 211, 153, 0.78)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, 9 + Math.sin(this.worldTime * 22) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isHell ? '#f43f5e' : '#34d399';
      ctx.fillRect(cx - 2, p.y - 4, 4, 2);
      ctx.restore();
    }

    // Active Race Aura & Ultimate Overlays
    const raceProfile = this.getRaceProfile();
    if (raceProfile.darkAuraRadius > 0) {
      const rx = p.x + p.w / 2;
      ctx.save();
      ctx.strokeStyle = 'rgba(147, 51, 234, 0.56)';
      ctx.lineWidth = 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.ellipse(rx, p.y + p.h - 1, raceProfile.darkAuraRadius * 0.48, 8.5, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(232, 121, 249, 0.45)';
      ctx.lineDashOffset = -this.worldTime * 18;
      ctx.beginPath();
      ctx.ellipse(rx, p.y + p.h - 1, raceProfile.darkAuraRadius * 0.36, 6, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }
    if (p.angelsGraceTimer > 0) {
      const rx = p.x + p.w / 2;
      const ry = p.y + p.h / 2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const colGrad = ctx.createLinearGradient(rx - 24, 0, rx + 24, 0);
      colGrad.addColorStop(0, 'rgba(217, 119, 6, 0)');
      colGrad.addColorStop(0.24, 'rgba(251, 146, 60, 0.28)');
      colGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.48)');
      colGrad.addColorStop(0.76, 'rgba(186, 230, 253, 0.3)');
      colGrad.addColorStop(1, 'rgba(217, 119, 6, 0)');
      ctx.fillStyle = colGrad;
      ctx.fillRect(rx - 24, p.y - 62, 48, p.h + 62);

      // Radiant Pearl-Sky-Gold Seraph Sun-Halo + 4-point Sun Star overhead (ZERO cross symbols)
      const haloY = p.y - 16 + Math.sin(this.worldTime * 4) * 1.4;
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.92)';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.ellipse(rx, haloY, 11.2, 3.8, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = 1.05;
      ctx.beginPath();
      ctx.ellipse(rx, haloY, 8.2, 2.7, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(rx, haloY - 7);
      ctx.lineTo(rx + 2, haloY - 2);
      ctx.lineTo(rx + 7, haloY);
      ctx.lineTo(rx + 2, haloY + 2);
      ctx.lineTo(rx, haloY + 7);
      ctx.lineTo(rx - 2, haloY + 2);
      ctx.lineTo(rx - 7, haloY);
      ctx.lineTo(rx - 2, haloY - 2);
      ctx.closePath();
      ctx.fill();

      // Orbiting Pearl, Sky-Ice, Champagne & Warm Amber celestial crystals
      for (let i = 0; i < 4; i++) {
        const a = this.worldTime * 4.4 + (i * Math.PI) / 2;
        const cCol = i === 0 ? '#ffffff' : i === 1 ? '#bae6fd' : i === 2 ? '#fef3c7' : '#f59e0b';
        render3DCrystalParticle(ctx, rx + Math.cos(a) * 18.0, ry + Math.sin(a) * 7.8, 2.5, this.worldTime, i, cCol, false);
      }
      ctx.restore();
    }
    if (p.demonicFormTimer > 0) {
      const rx = p.x + p.w / 2;
      const ry = p.y + p.h / 2;
      const pulseR = 18.5 + Math.sin(this.worldTime * 15) * 1.9;
      ctx.save();
      // Fiery 8-point demonic octagram seal + molten ember nodes
      ctx.translate(rx, ry);
      ctx.rotate(this.worldTime * 2.2);
      ctx.strokeStyle = 'rgba(225, 29, 72, 0.9)';
      ctx.lineWidth = 1.65;
      for (let sq = 0; sq < 2; sq++) {
        ctx.save();
        if (sq === 1) ctx.rotate(Math.PI / 4);
        ctx.strokeRect(-pulseR * 0.7, -pulseR * 0.7, pulseR * 1.4, pulseR * 1.4);
        ctx.restore();
      }
      ctx.beginPath();
      ctx.arc(0, 0, pulseR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.82)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.arc(0, 0, pulseR * 0.8, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.fillStyle = i % 2 === 0 ? '#fbbf24' : '#fb923c';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * pulseR, Math.sin(a) * pulseR, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    if (p.balanceAuraTimer > 0) {
      const rx = p.x + p.w / 2;
      const ry = p.y + p.h / 2;
      ctx.save();
      // Dual-polarity rotating Frost-Cyan + Neon-Orchid orbital ring
      ctx.translate(rx, ry);
      ctx.rotate(this.worldTime * 4.2);
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 1.75;
      ctx.beginPath();
      ctx.arc(0, 0, 17.5, 0, Math.PI);
      ctx.stroke();
      ctx.strokeStyle = '#e879f9';
      ctx.beginPath();
      ctx.arc(0, 0, 17.5, Math.PI, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.6)';
      ctx.lineWidth = 0.95;
      ctx.beginPath();
      ctx.arc(0, 0, 12.8, 0, Math.PI * 2);
      ctx.stroke();
      render3DCrystalParticle(ctx, 17.5, 0, 2.4, this.worldTime, 0, '#67e8f9', false);
      render3DCrystalParticle(ctx, -17.5, 0, 2.4, this.worldTime, 2, '#f0abfc', false);
      ctx.restore();

      // 5 glowing Balance Crown Star-Orbs arched overhead with dual aura halos
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const bowG = ctx.createLinearGradient(rx - 24, ry - 4, rx + 24, ry - 4);
      bowG.addColorStop(0, 'rgba(56, 189, 248, 0.56)');
      bowG.addColorStop(0.5, 'rgba(240, 249, 255, 0.52)');
      bowG.addColorStop(1, 'rgba(232, 121, 249, 0.56)');
      ctx.strokeStyle = bowG;
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.arc(rx, ry - 4, 24, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      for (let oi = 0; oi < 5; oi++) {
        const ang = Math.PI * 1.12 + (oi / 4) * (Math.PI * 0.76);
        const bob = Math.sin(this.worldTime * 5 + oi * 0.9) * 1.6;
        const ox = rx + Math.cos(ang) * 24;
        const oy = ry - 4 + Math.sin(ang) * 24 + bob;
        const haloCol = oi === 0 ? 'rgba(37, 99, 235, 0.48)' : oi === 1 ? 'rgba(56, 189, 248, 0.48)' : oi === 2 ? 'rgba(240, 249, 255, 0.52)' : oi === 3 ? 'rgba(168, 85, 247, 0.48)' : 'rgba(232, 121, 249, 0.48)';
        ctx.fillStyle = haloCol;
        ctx.beginPath();
        ctx.arc(ox, oy, 4.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = oi === 0 ? '#2563eb' : oi === 1 ? '#67e8f9' : oi === 2 ? '#ffffff' : oi === 3 ? '#c084fc' : '#e879f9';
        ctx.beginPath();
        ctx.arc(ox, oy, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.82)';
        ctx.lineWidth = 0.95;
        ctx.beginPath();
        ctx.moveTo(ox - 4.4, oy);
        ctx.lineTo(ox + 4.4, oy);
        ctx.moveTo(ox, oy - 4.4);
        ctx.lineTo(ox, oy + 4.4);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shield Pulse 2.5D energy sphere + rotating geodesic 2.5D barrier rings
    if (p.shieldTimer > 0 && p.shieldCharges > 0) {
      const cx = p.x + p.w / 2;
      const cy = p.y + p.h / 2;
      const shieldVar =
        p.raceShieldKind === 'divine' ? 'divine' : p.raceShieldKind === 'fusion' ? 'fusion' : 'aether';
      const sPrim =
        shieldVar === 'divine' ? '#fbbf24' : shieldVar === 'fusion' ? '#38bdf8' : isHell ? '#fb923c' : '#67e8f9';
      const sAcc =
        shieldVar === 'divine' ? '#e0f2fe' : shieldVar === 'fusion' ? '#e879f9' : '#fef08a';
      renderShieldDome25D(ctx, cx, cy, 13.5, this.worldTime, sPrim, sAcc, isHell, shieldVar);
      renderShieldPulseRings25D(ctx, cx, cy, 13.5, this.worldTime);
    }
  }

  private renderProjectilesHD(ctx: CanvasRenderingContext2D): void {
    const isHell = (this.level.phase ?? 1) === 2;
    const pcx = this.player.x + this.player.w / 2;
    const pcy = this.player.y + this.player.h / 2;
    for (const pr of this.projectiles) {
      if (pr.dead) continue;
      const cx = pr.x + pr.w / 2;
      const cy = pr.y + pr.h / 2;
      const isDemonProj = Boolean(pr.swordAbility?.startsWith('demon_'));
      const noWhite = isHell || isDemonProj;

      // Live forged dark-iron chain tether connecting Kael to Nightshade Chain-Harpoon projectiles
      if (pr.tetherPlayer && pr.fromPlayer) {
        ctx.save();
        ctx.strokeStyle = '#14031c';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(pcx, pcy);
        ctx.quadraticCurveTo((pcx + cx) * 0.5, (pcy + cy) * 0.5 + 5, cx, cy);
        ctx.stroke();
        ctx.strokeStyle = '#9f1239';
        ctx.setLineDash([4.5, 3]);
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      const isColossalDemonWave = isDemonProj && pr.h >= 40;
      if (!isColossalDemonWave) {
        ctx.save();
        ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
        const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 12);
        if (isDemonProj) {
          glow.addColorStop(0, 'rgba(9, 2, 14, 0.92)');
          glow.addColorStop(0.5, 'rgba(159, 18, 57, 0.56)');
          glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        } else if (pr.fromPlayer) {
          const pTint = pr.tint ?? '#38bdf8';
          glow.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.85)' : 'rgba(255, 255, 255, 0.9)');
          glow.addColorStop(0.45, `${pTint}99`);
          glow.addColorStop(1, `${pTint}00`);
        } else if (pr.kind === 'crystal_shard') {
          glow.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.82)' : 'rgba(224, 242, 254, 0.85)');
          glow.addColorStop(0.5, 'rgba(56, 189, 248, 0.45)');
          glow.addColorStop(1, 'rgba(56, 189, 248, 0)');
        } else if (pr.tint === '#c084fc') {
          glow.addColorStop(0, 'rgba(245, 208, 254, 0.85)');
          glow.addColorStop(0.5, 'rgba(168, 85, 247, 0.48)');
          glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
        } else {
          glow.addColorStop(0, 'rgba(253, 224, 71, 0.78)');
          glow.addColorStop(0.5, 'rgba(225, 29, 72, 0.38)');
          glow.addColorStop(1, 'rgba(225, 29, 72, 0)');
        }
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(cx, cy, 12, 0, Math.PI * 2);
        ctx.fill();

        if (pr.fromPlayer) {
          const dir = pr.vx >= 0 ? 1 : -1;
          const tailLen = Math.min(24, Math.max(13, Math.hypot(pr.vx, pr.vy) * 0.065));
          const tailGrad = ctx.createLinearGradient(cx, cy, cx - dir * tailLen, cy);
          tailGrad.addColorStop(0, isDemonProj ? '#e11d48' : pr.tint ?? '#67e8f9');
          tailGrad.addColorStop(0.55, isDemonProj ? 'rgba(159, 18, 57, 0.55)' : `${pr.tint ?? '#38bdf8'}66`);
          tailGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
          ctx.fillStyle = tailGrad;
          ctx.beginPath();
          ctx.moveTo(cx + dir * 2, cy - 2.3);
          ctx.lineTo(cx - dir * tailLen, cy);
          ctx.lineTo(cx + dir * 2, cy + 2.3);
          ctx.closePath();
          ctx.fill();

          const jitterY = Math.sin(this.worldTime * 48 + pr.id * 3.1) * 0.9;
          ctx.strokeStyle = isDemonProj ? '#fb923c' : noWhite ? '#fde047' : '#e0f2fe';
          ctx.lineWidth = 1.05;
          ctx.beginPath();
          ctx.moveTo(cx + dir * 1.5, cy);
          ctx.lineTo(cx - dir * (tailLen * 0.48), cy + jitterY);
          ctx.lineTo(cx - dir * (tailLen * 0.8), cy);
          ctx.stroke();
        }
        ctx.restore();
      }

      if (pr.projStyle) {
        const ang = Math.atan2(pr.vy, pr.vx);
        const col = pr.tint ?? '#e879f9';
        ctx.save();
        ctx.translate(cx, cy);
        if (pr.spinSpeed) {
          ctx.rotate(this.worldTime * pr.spinSpeed);
        } else {
          ctx.rotate(ang);
        }
        switch (pr.projStyle) {
          case 'demon_arrow': {
            const streak = Math.sin(this.worldTime * 36 + pr.id) * 1.4;
            // Trailing energy feather streak
            const tGrad = ctx.createLinearGradient(5, 0, -14, 0);
            tGrad.addColorStop(0, col);
            tGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
            ctx.fillStyle = tGrad;
            ctx.beginPath();
            ctx.moveTo(4, -2.1);
            ctx.lineTo(-14, streak * 0.4);
            ctx.lineTo(4, 2.1);
            ctx.closePath();
            ctx.fill();
            // Barbed fletching tail
            ctx.fillStyle = '#1e0b36';
            ctx.beginPath();
            ctx.moveTo(-4, 0);
            ctx.lineTo(-9, -3.4);
            ctx.lineTo(-6.5, 0);
            ctx.lineTo(-9, 3.4);
            ctx.closePath();
            ctx.fill();
            // Tapered shaft
            ctx.fillStyle = '#0f0518';
            ctx.beginPath();
            ctx.moveTo(6, -1.6);
            ctx.lineTo(-7, -0.9);
            ctx.lineTo(-7, 0.9);
            ctx.lineTo(6, 1.6);
            ctx.closePath();
            ctx.fill();
            // Razor arrowhead + inner luminous spine
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(10, 0);
            ctx.lineTo(1.5, -3.8);
            ctx.lineTo(3.4, 0);
            ctx.lineTo(1.5, 3.8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(7.5, 0);
            ctx.lineTo(-5.5, -0.7);
            ctx.lineTo(-5.5, 0.7);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'soul_flame': {
            const p = 1 + Math.sin(this.worldTime * 18 + pr.id) * 0.16;
            const wag = Math.sin(this.worldTime * 26 + pr.id) * 2.2;
            ctx.fillStyle = 'rgba(14, 165, 233, 0.34)';
            ctx.beginPath();
            ctx.moveTo(8 * p, 0);
            ctx.quadraticCurveTo(0, -6.5 * p, -12 * p, wag * 0.4);
            ctx.quadraticCurveTo(0, 6.5 * p, 8 * p, 0);
            ctx.fill();
            ctx.fillStyle = '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(7 * p, 0);
            ctx.quadraticCurveTo(0, -4.6 * p, -9.5 * p, -wag * 0.25);
            ctx.quadraticCurveTo(0, 4.6 * p, 7 * p, 0);
            ctx.fill();
            ctx.fillStyle = noWhite ? '#bae6fd' : '#e0f2fe';
            ctx.beginPath();
            ctx.moveTo(4.2 * p, 0);
            ctx.lineTo(0.8, -2.0 * p);
            ctx.lineTo(-3.2, 0);
            ctx.lineTo(0.8, 2.0 * p);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'scythe_wave': {
            // Tapered crescent reaping wave (thick spine tapering to sharp cusps)
            ctx.fillStyle = '#1e0b36';
            ctx.beginPath();
            ctx.moveTo(9.5, 0);
            ctx.quadraticCurveTo(3, -10.5, -5.5, -9.5);
            ctx.quadraticCurveTo(2.5, -4, 3.2, 0);
            ctx.quadraticCurveTo(2.5, 4, -5.5, 9.5);
            ctx.quadraticCurveTo(3, 10.5, 9.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = col;
            ctx.beginPath();
            ctx.moveTo(8.5, 0);
            ctx.quadraticCurveTo(2.5, -9.2, -4.2, -8.5);
            ctx.quadraticCurveTo(3.2, -3.5, 4.2, 0);
            ctx.quadraticCurveTo(3.2, 3.5, -4.2, 8.5);
            ctx.quadraticCurveTo(2.5, 9.2, 8.5, 0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = noWhite ? '#f5d0fe' : '#fae8ff';
            ctx.beginPath();
            ctx.moveTo(7.4, 0);
            ctx.quadraticCurveTo(3.5, -5.8, -1.2, -5.8);
            ctx.quadraticCurveTo(4.0, -2.0, 5.0, 0);
            ctx.quadraticCurveTo(4.0, 2.0, -1.2, 5.8);
            ctx.quadraticCurveTo(3.5, 5.8, 7.4, 0);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'flame_whip': {
            const w1 = Math.sin(this.worldTime * 32 + pr.id) * 3.2;
            const w2 = Math.cos(this.worldTime * 28 + pr.id) * 2.8;
            ctx.fillStyle = '#7c2d12';
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.quadraticCurveTo(2, -4.5 + w2 * 0.3, -11, w1 * 0.7);
            ctx.quadraticCurveTo(2, 4.5 + w2 * 0.3, 9, 0);
            ctx.fill();
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.moveTo(8, 0);
            ctx.quadraticCurveTo(2, -3.1 + w2 * 0.2, -9, w1 * 0.5);
            ctx.quadraticCurveTo(2, 3.1 + w2 * 0.2, 8, 0);
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(8.5, 0);
            ctx.lineTo(4.5, -2.0);
            ctx.lineTo(1.5, 0);
            ctx.lineTo(4.5, 2.0);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'venom_spine': {
            ctx.fillStyle = '#062c15';
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-2, -4.0);
            ctx.lineTo(-4.5, -2.2);
            ctx.lineTo(-8, -3.5);
            ctx.lineTo(-5.5, 0);
            ctx.lineTo(-8, 3.5);
            ctx.lineTo(-4.5, 2.2);
            ctx.lineTo(-2, 4.0);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#84cc16';
            ctx.beginPath();
            ctx.moveTo(7.8, 0);
            ctx.lineTo(-1.8, -2.6);
            ctx.lineTo(-5.5, 0);
            ctx.lineTo(-1.8, 2.6);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#d9f99d';
            ctx.beginPath();
            ctx.moveTo(5.8, 0);
            ctx.lineTo(-2.5, -0.9);
            ctx.lineTo(-2.5, 0.9);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'crimson_fang': {
            ctx.fillStyle = '#24040c';
            ctx.beginPath();
            ctx.moveTo(9, 0);
            ctx.lineTo(-1.5, -3.8);
            ctx.lineTo(-6.5, -2.5);
            ctx.lineTo(-3.5, 0);
            ctx.lineTo(-6.5, 2.5);
            ctx.lineTo(-1.5, 3.8);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#f43f5e';
            ctx.beginPath();
            ctx.moveTo(7.8, 0);
            ctx.lineTo(-1.5, -2.5);
            ctx.lineTo(-4.2, 0);
            ctx.lineTo(-1.5, 2.5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fda4af';
            ctx.beginPath();
            ctx.moveTo(6.2, 0);
            ctx.lineTo(0, -1.0);
            ctx.lineTo(-2.0, 0);
            ctx.lineTo(0, 1.0);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'void_tendril': {
            const wriggle = Math.sin(this.worldTime * 24 + pr.id) * 2.8;
            ctx.lineCap = 'round';
            ctx.strokeStyle = '#082f49';
            ctx.lineWidth = 4.6;
            ctx.beginPath();
            ctx.moveTo(-9, -wriggle);
            ctx.quadraticCurveTo(-1, wriggle * 1.15, 8, 0);
            ctx.stroke();
            ctx.strokeStyle = '#22d3ee';
            ctx.lineWidth = 2.2;
            ctx.stroke();
            ctx.fillStyle = '#a5f3fc';
            ctx.beginPath();
            ctx.moveTo(9.5, 0);
            ctx.lineTo(5, -2.2);
            ctx.lineTo(6, 0);
            ctx.lineTo(5, 2.2);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'magma_meteor': {
            // Roaring tapered flame tail behind jagged volcanic boulder
            const tailJ = Math.sin(this.worldTime * 28 + pr.id) * 2.2;
            ctx.fillStyle = 'rgba(249, 115, 22, 0.55)';
            ctx.beginPath();
            ctx.moveTo(1, -4.8);
            ctx.lineTo(-13, tailJ);
            ctx.lineTo(1, 4.8);
            ctx.closePath();
            ctx.fill();
            // Jagged obsidian boulder hull
            ctx.fillStyle = '#2b0903';
            ctx.beginPath();
            ctx.moveTo(6.0, -1.2);
            ctx.lineTo(3.2, -5.2);
            ctx.lineTo(-2.5, -4.6);
            ctx.lineTo(-5.8, -1.0);
            ctx.lineTo(-4.4, 4.2);
            ctx.lineTo(1.8, 5.2);
            ctx.lineTo(5.6, 2.2);
            ctx.closePath();
            ctx.fill();
            // Molten magma fissures
            ctx.fillStyle = '#f97316';
            ctx.beginPath();
            ctx.moveTo(4.4, -0.8);
            ctx.lineTo(1.8, -3.4);
            ctx.lineTo(-3.2, -2.0);
            ctx.lineTo(-2.6, 2.4);
            ctx.lineTo(2.4, 3.2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#fde047';
            ctx.beginPath();
            ctx.moveTo(2.8, -0.6);
            ctx.lineTo(0.8, -2.0);
            ctx.lineTo(-1.2, 0.4);
            ctx.lineTo(1.4, 1.8);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'violet_fire': {
            // Spinning 4-tongue violet vortex star
            ctx.save();
            ctx.rotate(this.worldTime * 9 + pr.id);
            ctx.fillStyle = 'rgba(168, 85, 247, 0.45)';
            ctx.beginPath();
            for (let k = 0; k < 8; k++) {
              const a = (k * Math.PI) / 4;
              const rr = k % 2 === 0 ? 7.8 : 3.2;
              if (k === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
              else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#c084fc';
            ctx.beginPath();
            ctx.arc(0, 0, 3.6, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#f5d0fe';
            ctx.beginPath();
            ctx.moveTo(0, -2.4);
            ctx.lineTo(2.2, 0);
            ctx.lineTo(0, 2.4);
            ctx.lineTo(-2.2, 0);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
            break;
          }
          case 'bone_shard': {
            // Carved beveled bone rib shard with dark outline
            ctx.fillStyle = '#1e293b';
            ctx.beginPath();
            ctx.moveTo(7.5, 0);
            ctx.lineTo(1.5, -3.2);
            ctx.lineTo(-6.5, -2.2);
            ctx.lineTo(-4.5, 0);
            ctx.lineTo(-6.5, 2.2);
            ctx.lineTo(1.5, 3.2);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = noWhite ? '#cbd5e1' : '#e2e8f0';
            ctx.beginPath();
            ctx.moveTo(6.2, 0);
            ctx.lineTo(1.2, -2.1);
            ctx.lineTo(-5.0, -1.2);
            ctx.lineTo(-3.2, 0);
            ctx.lineTo(-5.0, 1.2);
            ctx.lineTo(1.2, 2.1);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#94a3b8';
            ctx.beginPath();
            ctx.moveTo(6.2, 0);
            ctx.lineTo(-3.2, 0);
            ctx.lineTo(-5.0, 1.2);
            ctx.lineTo(1.2, 2.1);
            ctx.closePath();
            ctx.fill();
            break;
          }
          case 'crystal_spike':
          case 'shockwave_crest':
          default: {
            ctx.restore();
            renderBossWave25D(ctx, pr, this.worldTime, noWhite);
            continue;
          }
        }
        ctx.restore();
      } else if (pr.kind === 'crescent_wave') {
        if (!renderSwordProjectileHD(ctx, pr, this.worldTime)) {
          renderBossWave25D(ctx, pr, this.worldTime, noWhite);
        }
      } else if (pr.kind === 'crystal_shard') {
        render3DFacetedProjectile(
          ctx,
          cx,
          cy,
          5.2,
          Math.atan2(pr.vy, pr.vx),
          this.worldTime,
          pr.tint ?? (isDemonProj ? '#a855f7' : '#38bdf8'),
          isDemonProj ? '#4c0519' : noWhite ? '#fb923c' : '#ffffff',
          'shard',
          noWhite
        );
      } else if (pr.kind === 'boss_wave' && Math.abs(pr.vy) < 12) {
        renderBossWave25D(ctx, pr, this.worldTime, noWhite);
      } else {
        render3DFacetedProjectile(
          ctx,
          cx,
          cy,
          pr.fromPlayer ? 4.4 : 4.2,
          Math.atan2(pr.vy, pr.vx),
          this.worldTime,
          pr.tint ?? (isDemonProj ? '#9f1239' : pr.fromPlayer ? '#38bdf8' : '#fb7185'),
          isDemonProj ? '#3b0764' : pr.fromPlayer ? (noWhite ? '#fb923c' : '#e0f2fe') : '#fde047',
          pr.fromPlayer ? 'shard' : 'orb',
          noWhite
        );
      }
    }
  }

  private renderMagicFxHD(ctx: CanvasRenderingContext2D): void {
    const isHell = (this.level.phase ?? 1) === 2;
    for (const fx of this.magicFx) {
      renderMagicFx25D(ctx, fx, this.worldTime, isHell || fx.kind.startsWith('demon_'));
    }
  }

  private renderParticlesHD(ctx: CanvasRenderingContext2D): void {
    renderNiagaraParticles25D(
      ctx,
      this.particles,
      this.worldTime,
      this.camX,
      this.camY,
      WORLD_W,
      WORLD_H,
      (this.level.phase ?? 1) === 2
    );
  }

  private renderFloatingTextsHD(ctx: CanvasRenderingContext2D): void {
    const t = this.worldTime;
    const isHell = (this.level.phase ?? 1) === 2;
    ctx.save();
    for (const ft of this.floatingTexts) {
      const maxL = Math.max(0.1, ft.maxLife || 0.95);
      const age = maxL - ft.life;
      const alpha = Math.max(0, Math.min(1, ft.life * 2.4));

      // Elastic spring-pop scale curve on spawn (0.4 -> 1.24 -> 1.0)
      let scale = 1;
      if (age < 0.14) {
        scale = 0.4 + (age / 0.14) * 0.84;
      } else if (age < 0.26) {
        scale = 1.24 - ((age - 0.14) / 0.12) * 0.24;
      }

      const cx = ft.x + 6;
      const cy = ft.y;
      const badge = ft.badge ?? 'info';
      const isBadge =
        badge === 'heal' ||
        badge === 'relic' ||
        badge === 'shard' ||
        badge === 'power' ||
        badge === 'mana' ||
        badge === 'diamond' ||
        badge === 'boss';

      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy);
      ctx.scale(scale, scale);

      if (isBadge) {
        ctx.font = 'bold 6.2px "Silkscreen", monospace';
        const tw = ctx.measureText(ft.text).width;
        const iconPad = 9;
        const padX = 4.5;
        const bw = tw + iconPad + padX * 2;
        const bh = 11.5;

        // Soft glowing aura halo behind badge
        ctx.save();
        ctx.globalCompositeOperation = isHell ? 'source-over' : 'lighter';
        const aura = ctx.createRadialGradient(0, -1, 1, 0, -1, bw * 0.72);
        aura.addColorStop(0, `${ft.color}66`);
        aura.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(0, -1, bw * 0.72, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        // Dark obsidian beveled badge backing + metallic rim
        ctx.fillStyle = 'rgba(7, 10, 22, 0.92)';
        ctx.beginPath();
        ctx.roundRect(-bw / 2, -bh / 2 - 1.5, bw, bh, 3.2);
        ctx.fill();
        ctx.strokeStyle = ft.color;
        ctx.lineWidth = 0.9;
        ctx.stroke();

        // Crisp theme icon on left side of badge
        const ix = -bw / 2 + 5.8;
        const iy = -1.5;
        ctx.fillStyle = ft.color;
        if (badge === 'heal') {
          // Mini crisp emerald/rose heart icon
          ctx.beginPath();
          ctx.arc(ix - 1.3, iy - 0.8, 1.4, 0, Math.PI * 2);
          ctx.arc(ix + 1.3, iy - 0.8, 1.4, 0, Math.PI * 2);
          ctx.moveTo(ix - 2.6, iy - 0.3);
          ctx.lineTo(ix, iy + 2.5);
          ctx.lineTo(ix + 2.6, iy - 0.3);
          ctx.fill();
        } else if (badge === 'relic' || badge === 'power' || badge === 'boss') {
          // 4-point glowing star crest
          ctx.beginPath();
          ctx.moveTo(ix, iy - 3.2);
          ctx.lineTo(ix + 1.1, iy - 1.0);
          ctx.lineTo(ix + 3.2, iy);
          ctx.lineTo(ix + 1.1, iy + 1.0);
          ctx.lineTo(ix, iy + 3.2);
          ctx.lineTo(ix - 1.1, iy + 1.0);
          ctx.lineTo(ix - 3.2, iy);
          ctx.lineTo(ix - 1.1, iy - 1.0);
          ctx.closePath();
          ctx.fill();
          ctx.fillStyle = isHell ? '#fb923c' : '#ffffff';
          ctx.fillRect(ix - 0.5, iy - 0.5, 1, 1);
        } else if (badge === 'diamond') {
          render3DDiamond(ctx, ix, iy, 3.6, t, 0, { glow: false, sparkles: false, noWhite: isHell });
        } else {
          // Faceted crystal diamond for shard/mana
          ctx.beginPath();
          ctx.moveTo(ix, iy - 2.8);
          ctx.lineTo(ix + 2.4, iy);
          ctx.lineTo(ix, iy + 2.8);
          ctx.lineTo(ix - 2.4, iy);
          ctx.closePath();
          ctx.fill();
        }

        // Floating micro-sparkles around major pickups
        if (badge === 'relic' || badge === 'heal' || badge === 'power' || badge === 'boss' || badge === 'diamond') {
          for (let s = 0; s < 3; s++) {
            const ang = t * 5 + s * 2.1;
            const sx = Math.cos(ang) * (bw * 0.48);
            const sy = -1.5 + Math.sin(ang * 1.4) * 5.2;
            ctx.fillStyle = s === 0 ? (isHell ? '#fb923c' : '#ffffff') : ft.color;
            ctx.fillRect(sx - 0.6, sy - 0.6, 1.2, 1.2);
          }
        }

        // High-contrast text centered in remaining space
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#050711';
        ctx.fillText(ft.text, -bw / 2 + iconPad + 2.6, -0.7);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, -bw / 2 + iconPad + 2.2, -1.2);
      } else if (badge === 'damage') {
        const isCritHit = ft.text.includes('!') || ft.text.includes('CRIT');
        const dmgScale = isCritHit ? 1.18 : 1.0;
        ctx.save();
        ctx.scale(dmgScale, dmgScale);
        ctx.font = isCritHit ? 'bold 7.9px "Silkscreen", monospace' : 'bold 7.4px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = 'rgba(2, 4, 12, 0.78)';
        ctx.fillText(ft.text, 0.65, 0.95);
        ctx.lineWidth = isCritHit ? 1.9 : 1.6;
        ctx.strokeStyle = isCritHit ? '#2e0b05' : 'rgba(5, 7, 17, 0.96)';
        ctx.strokeText(ft.text, 0, 0);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
        if (isCritHit && !isHell) {
          ctx.globalAlpha = Math.max(0, Math.min(0.45, alpha * 0.45));
          ctx.fillStyle = '#fef08a';
          ctx.fillText(ft.text, 0, -0.35);
        }
        ctx.restore();
      } else {
        ctx.font = 'bold 6.5px "Silkscreen", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#090d1a';
        ctx.fillText(ft.text, 0.5, 0.8);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, 0, 0);
      }
      ctx.restore();
    }
    ctx.restore();
  }
}
