import type { PlayerRaceId } from './races';

export type GameState =
  | 'TITLE_MENU'
  | 'CUTSCENE'
  | 'PLAYING'
  | 'PAUSED'
  | 'LEVEL_CLEAR'
  | 'GAME_OVER'
  | 'VICTORY';

export type WorldTheme =
  | 'forest'
  | 'ruins'
  | 'caves'
  | 'stronghold'
  | 'yggdrasil'
  | 'alchemy_lab'
  | 'clocktower'
  | 'necropolis'
  | 'armada'
  | 'sanctum'
  | 'secret'
  // Phase 2: The Hell (11 Worlds)
  | 'hell_brimstone'
  | 'hell_ash'
  | 'hell_crimson'
  | 'hell_void'
  | 'hell_magma'
  | 'hell_chains'
  | 'hell_forge'
  | 'hell_nightmare'
  | 'hell_obsidian'
  | 'hell_inferno'
  | 'hell_throne'
  | ArenaWorldTheme;

export type ArenaWorldTheme =
  | 'arena_0'
  | 'arena_1'
  | 'arena_2'
  | 'arena_3'
  | 'arena_4'
  | 'arena_5'
  | 'arena_6'
  | 'arena_7'
  | 'arena_8'
  | 'arena_9';

export type SwordAttackStyle =
  | 'slash_sweep'
  | 'rising_backhand'
  | 'horizontal_iaijutsu'
  | 'upper_leap'
  | 'acrobatic_flip'
  | 'backstep_fang'
  | 'fencing_flurry'
  | 'corkscrew_pierce'
  | 'belly_impale'
  | 'heavy_cleave'
  | 'earthshaker_slam'
  | 'cross_x_rend'
  | 'reaper_hook'
  | 'polearm_sweep'
  | 'blink_ambush'
  | 'sky_drop_verdict'
  | 'spin_whirl'
  | 'air_spin'
  | 'aerial_skewer'
  | 'aerial_crescent'
  | 'combo_finisher'
  | 'wave_cast';

export type SpellId = 'astral_cleave' | 'sword_wave' | 'void_cataclysm';

export type EnemyKind =
  // 31 High-Detail Asset Demons (Phase 1 & Phase 2 Hell)
  | 'imp_archer'
  | 'soul_censer_wraith'
  | 'venom_reptile_brute'
  | 'steel_juggernaut'
  | 'shadow_blade_fiend'
  | 'crystal_behemoth'
  | 'bone_reaver'
  | 'abyssal_tendril_horror'
  | 'vault_crawler'
  | 'sun_pyromancer'
  | 'razor_moth'
  | 'rift_spitter'
  | 'aether_drainer'
  | 'blood_raven'
  | 'starlight_wraith'
  | 'astral_templar'
  | 'star_devourer'
  | 'portal_fragment'
  // World 5: Twilight Ent Citadel
  | 'swamp_horror'
  | 'canopy_bat'
  | 'thorn_weaver'
  | 'crystal_sapling'
  | 'forest_warden'
  // World 6: Obsidian Alchemy Lab
  | 'chaos_mimic'
  | 'failed_homunculus'
  | 'plague_doctor'
  | 'frostfang_beast'
  | 'spore_eye'
  | 'rune_breaker'
  // World 7: Astral Clocktower
  | 'automaton'
  | 'dark_tracker'
  | 'dual_slasher'
  | 'bell_cursed'
  | 'bombardier'
  | 'phantom_rider'
  // World 8: Toxic Necropolis
  | 'plague_rat'
  | 'spider_queen'
  | 'toxic_spitter'
  | 'frost_wraith'
  | 'soul_leech'
  // World 9: Crimson Dread Armada
  | 'thunder_fiend'
  | 'pirate_cannoneer'
  | 'harpy_crossbow'
  | 'barrel_grenadier'
  | 'iron_anchorite'
  | 'sea_wraith'
  // World 10: Golden Sandstone Sanctum
  | 'gold_gorgon'
  | 'obsidian_golem'
  | 'scarab_swarm'
  | 'sand_reaver'
  | 'crimson_butcher'
  | 'lava_stalker'
  // Agile Platform-Jumping Hunters (Worlds 6+)
  | 'void_vaulter'
  | 'crimson_pouncer'
  // Phase 2: The Hell Demons
  | 'crimson_wing_imp'
  | 'hellfire_hound'
  | 'rune_scythe_reaper'
  | 'dread_horn_knight'
  | 'flame_whip_knight'
  | 'obsidian_gargoyle'
  | 'magma_flame_brute'
  | 'twin_flame_warlock'
  | 'grave_monarch'
  | 'crystal_reaper'
  | 'dread_leviathan'
  | 'ashen_knight'
  | 'nightmare_weaver'
  | 'doom_herald'
  | 'eclipse_beast';

export type BossKind =
  | 'bramble_fiend'
  | 'chain_warden'
  | 'ruins_sentinel'
  | 'abyssal_weaver'
  | 'portal_keeper'
  | 'vorthak_core'
  | 'yggdrasil'
  | 'chimera'
  | 'timekeeper'
  | 'plague_leviathan'
  | 'dread_captain'
  | 'sandstone_golem'
  | 'malakor'
  // Phase 2: The Hell Bosses (11 Worlds)
  | 'brimstone_warden'
  | 'ash_reaper'
  | 'crimson_archfiend'
  | 'void_serpent_lord'
  | 'magma_colossus'
  | 'chain_sovereign'
  | 'hellforge_titan'
  | 'seraphiel_fallen'
  | 'malgrath_abyssblade'
  | 'drakthar_hydra'
  | 'abyssal_vanguard'
  | 'hell_emperor';

export type CollectibleKind =
  | 'aether_shard'
  | 'health_orb'
  | 'power_orb'
  | 'secret_relic'
  | 'diamond';

export interface DialogueLine {
  speaker: 'Kael' | 'Lumina' | 'Demon' | 'Malakor' | 'Azrathor';
  portrait: 'hero' | 'spirit' | 'boss';
  text: string;
}

export interface Player {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  onGround: boolean;
  onWall: -1 | 0 | 1;
  coyoteTimer: number;
  jumpBuffer: number;
  jumpsLeft: number;
  maxJumps: number;
  dashTimer: number;
  dashCooldown: number;
  dashDir: 1 | -1;
  shadowStepTimer: number;
  shieldTimer: number;
  shieldCharges: number;
  powerUpTimer: number;
  invulnTimer: number;
  castAnimTimer: number;
  castSpellKind: SpellId;
  swordSlashTimer: number;
  swordSlashCooldown: number;
  comboStep: 0 | 1 | 2 | 3;
  comboWindowTimer: number;
  attackStyle: SwordAttackStyle;
  attackAnimMax: number;
  skillGCooldown: number;
  gCastCount: number;
  swordCastTimer: number;
  skillKCooldown: number;
  hurtAnimTimer: number;
  leechTimer: number;
  animTime: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  mpRegenRate: number;
  checkpointX: number;
  checkpointY: number;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; tint: string }>;
  race: PlayerRaceId | null;
  skillQCooldown: number;
  skillQMaxCooldown: number;
  skillFCooldown: number;
  skillFMaxCooldown: number;
  skillECooldown: number;
  skillEMaxCooldown: number;
  skillRCooldown: number;
  skillRMaxCooldown: number;
  angelsGraceTimer: number;
  demonicFormTimer: number;
  balanceAuraTimer: number;
  shadowDomainTimer: number;
  shadowDomainX: number;
  shadowDomainY: number;
  raceShieldKind: 'aether' | 'divine' | 'fusion' | null;
}

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  baseX: number;
  baseY: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  hurtTimer: number;
  animTime: number;
  animState: 'idle' | 'walk' | 'fly' | 'attack' | 'block' | 'hurt' | 'death';
  idlePauseTimer: number;
  attackTimer: number;
  blockTimer?: number;
  deathTimer?: number;
  deathMode?: 'default' | 'bisect' | 'impale';
  deathCutAngle?: number;
  impaleDir?: 1 | -1;
  specialTimer: number;
  specialState: 'patrol' | 'clinging' | 'dropping' | 'diving' | 'telegraph' | 'dashing' | 'latched';
  patrolMinX: number;
  patrolMaxX: number;
  shootCooldown: number;
  dead: boolean;
  burnTimer?: number;
  burnDps?: number;
  slowTimer?: number;
  poisonTimer?: number;
  jumpCooldown?: number;
  dodgeCooldown?: number;
  staggerTimer?: number;
  voidMarkedTimer?: number;
  darkAuraExposed?: boolean;
  afterimages?: Array<{ x: number; y: number; facing: 1 | -1; alpha: number; tint: string }>;
}

export type MagicFxKind =
  | 'sword_slash'
  | 'crimson_slash'
  | 'flame_ring'
  | 'cyan_rune_burst'
  | 'void_impact'
  | 'golden_starburst'
  | 'light_bolt_impact'
  | 'shield_appear'
  | 'shield_break'
  | 'shadow_step_trail'
  | 'crystal_burst_charge'
  | 'crystal_burst_explode'
  | 'crystal_burst_fade'
  | 'aether_beam_start'
  | 'aether_beam_loop'
  | 'aether_beam_end'
  | 'cataclysm_core'
  | 'cataclysm_wing_beam'
  | 'demon_abyss_slash'
  | 'demon_reaper_scythe'
  | 'demon_shadow_eruption'
  | 'demon_chain_snare'
  | 'divine_sun_nova'
  | 'divine_feather_halo'
  | 'divine_prism_dome'
  | 'demon_blackhole_vortex'
  | 'demon_magma_spikes'
  | 'parry_clash'
  | 'plunge_impact'
  | 'dash_sonic'
  | 'spin_whirl'
  | 'impale_thrust'
  | 'bisect_cut'
  | 'ground_slash_scar'
  | 'iaijutsu_flash'
  | 'x_cross_cut'
  | 'corkscrew_spiral'
  | 'earthshaker_quake'
  | 'blink_rift'
  | 'fencing_needles'
  | 'finisher_nova_beam'
  | 'finisher_meteor_barrage'
  | 'finisher_void_collapse'
  | 'finisher_prism_cataclysm'
  | 'finisher_helllord_cataclysm'
  | 'wave_launch'
  | 'angel_holy_strike'
  | 'angel_divine_shield'
  | 'angel_holy_heal'
  | 'angel_grace_ult'
  | 'demon_slash_wave'
  | 'demon_hellfire_erupt'
  | 'demon_shadow_dash_fx'
  | 'demon_form_ult'
  | 'hybrid_dual_strike'
  | 'hybrid_fusion_shield'
  | 'hybrid_balance_aura'
  | 'hybrid_fusion_blast_ult'
  | 'shadow_strike_slash'
  | 'shadow_void_touch'
  | 'shadow_step_warp'
  | 'shadow_domain_ult';

export type VfxParticleShape =
  | 'spark'
  | 'shard'
  | 'ember'
  | 'feather'
  | 'void_wisp'
  | 'ring_pulse'
  | 'star_glint'
  | 'ribbon_arc';

export interface MagicFxInstance {
  id: number;
  kind: MagicFxKind;
  x: number;
  y: number;
  w: number;
  h: number;
  facing: 1 | -1;
  vertical?: boolean;
  elapsed: number;
  duration: number;
  frameCount: number;
  tint?: string;
  accentTint?: string;
  followPlayer?: boolean;
  rampInFrac?: number;
  userScale?: number;
  onComplete?: () => void;
}

export interface Boss {
  kind: BossKind;
  name: string;
  title: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  hp: number;
  maxHp: number;
  shieldHp: number;
  maxShieldHp: number;
  shieldRegenTimer: number;
  shieldRegenMax?: number;
  phase: 1 | 2;
  phaseTriggered: boolean;
  state: 'idle' | 'charge' | 'leap' | 'cast' | 'slam' | 'barrage' | 'teleport' | 'special' | 'recover';
  stateTimer: number;
  hurtTimer: number;
  animTime: number;
  arenaMinX: number;
  arenaMaxX: number;
  arenaFloorY: number;
  active: boolean;
  defeated: boolean;
  dying?: boolean;
  deathTimer?: number;
  deathMaxTimer?: number;
  attackCycle: number;
  pullTimer: number;
  pullDir: -1 | 0 | 1;
  suctionTimer: number;
  orbitTimer: number;
  reactionCooldown?: number;
  comboChain?: number;
  immuneTimer?: number;
  staggerTimer?: number;
  voidMarkedTimer?: number;
  darkAuraExposed?: boolean;
  afterimages: Array<{ x: number; y: number; facing: 1 | -1; alpha: number }>;
}

export interface ArenaHazard {
  id: number;
  kind:
    | 'chain_sweep'
    | 'chain_platform'
    | 'falling_cage'
    | 'cage_zone'
    | 'portal_rift'
    | 'side_beam'
    | 'crystal_spike'
    | 'crystal_explosion'
    | 'falling_debris'
    | 'astral_meteor'
    | 'starlight_laser'
    | 'celestial_nova'
    | 'ent_fist'
    | 'purple_flame'
    | 'violet_pillar'
    | 'clock_saw'
    | 'tentacle_spike'
    | 'cannon_bomb'
    | 'gorgon_beam'
    | 'judgement_spear'
    | 'lava_geyser'
    | 'scythe_boomerang'
    | 'inferno_chain_snare'
    | 'magma_boulder'
    | 'abyss_shockring';
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  damage: number;
  timer: number;
  maxTimer: number;
  telegraph: number;
  dir: 1 | -1;
  tint: string;
  dead: boolean;
}

export type InteractableKind = 'lantern' | 'bounce_pad' | 'rune_shrine' | 'sway_flora';

export interface WorldInteractable {
  id: number;
  kind: InteractableKind;
  x: number;
  y: number;
  w: number;
  h: number;
  activated: boolean;
  cooldown: number;
  bounceAnim: number;
  swayAngle: number;
  swayVel: number;
  variant: number;
}

export type EnemyProjStyle =
  | 'demon_arrow'
  | 'soul_flame'
  | 'scythe_wave'
  | 'flame_whip'
  | 'venom_spine'
  | 'crystal_spike'
  | 'violet_fire'
  | 'crimson_fang'
  | 'void_tendril'
  | 'magma_meteor'
  | 'shockwave_crest'
  | 'bone_shard';

export interface Projectile {
  id: number;
  fromPlayer: boolean;
  kind: 'light_bolt' | 'demon_orb' | 'boss_wave' | 'crystal_shard' | 'crescent_wave';
  projStyle?: EnemyProjStyle;
  gravity?: number;
  spinSpeed?: number;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  pierce: number;
  homing?: number;
  tint?: string;
  accentTint?: string;
  swordAbility?: string;
  bladeShape?: 'straight' | 'leaf' | 'frost' | 'void' | 'winged_sun' | 'serrated_flame' | 'celestial_halo' | 'divine_aureole' | 'demon_fang';
  swordRarity?: string;
  gStage?: number;
  bladeSpin?: number;
  boomerang?: boolean;
  boomerangAge?: number;
  boomerangReversed?: boolean;
  splitOnHit?: boolean;
  hoverSpin?: number;
  tetherPlayer?: boolean;
  hitIds?: number[];
  hitBoss?: boolean;
  hitRival?: boolean;
  dead: boolean;
}

export interface MovingPlatform {
  id: number;
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  progress: number;
  dir: 1 | -1;
  dx: number;
  dy: number;
}

export interface BreakableBlock {
  tx: number;
  ty: number;
  x: number;
  y: number;
  hp: number;
  broken: boolean;
  reward?: CollectibleKind;
}

export interface Collectible {
  id: number;
  kind: CollectibleKind;
  x: number;
  y: number;
  w: number;
  h: number;
  baseY: number;
  bobTime: number;
  collected: boolean;
  vx?: number;
  vy?: number;
  dropped?: boolean;
  life?: number;
}

export interface Portal {
  x: number;
  y: number;
  w: number;
  h: number;
  sealed: boolean;
  sealAnim: number;
  unlockAnimTimer: number;
  requiresBoss: boolean;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  secondaryColor?: string;
  tertiaryColor?: string;
  life: number;
  maxLife: number;
  gravity: number;
  glow?: boolean;
  shape?: VfxParticleShape;
  drag?: number;
  curl?: number;
  jitter?: number;
  rampInFrac?: number;
  rampOutFrac?: number;
  velocityAlign?: boolean;
  attachPlayer?: boolean;
  relX?: number;
  relY?: number;
  seed?: number;
}

export type FloatingBadgeKind =
  | 'heal'
  | 'relic'
  | 'shard'
  | 'power'
  | 'mana'
  | 'boss'
  | 'damage'
  | 'diamond'
  | 'info';

export interface FloatingText {
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  badge?: FloatingBadgeKind;
}

export interface LevelConfig {
  id: number;
  key: string;
  name: string;
  subtitle: string;
  theme: WorldTheme;
  phase?: 1 | 2;
  isSecret?: boolean;
  unlockedSpell?: SpellId;
  unlockMessage?: string;
  introDialogue: DialogueLine[];
  outroDialogue: DialogueLine[];
  boss?: {
    kind: BossKind;
    name: string;
    title: string;
    tx: number;
    ty: number;
    hp: number;
    shieldHp?: number;
    arenaMinTx: number;
  };
  miniBoss?: {
    kind: BossKind;
    name: string;
    title: string;
    tx: number;
    ty: number;
    hp: number;
    shieldHp?: number;
    arenaMinTx: number;
  };
  grid: string[];
  movingPlatforms: Array<{
    tx: number;
    ty: number;
    wTiles: number;
    endTx: number;
    endTy: number;
    speed: number;
  }>;
}

export interface HudSnapshot {
  gameState: GameState;
  levelIndex: number;
  levelName: string;
  levelSubtitle: string;
  theme: WorldTheme;
  phase: 1 | 2;
  isSecret: boolean;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  score: number;
  shardsCollected: number;
  totalShardsInLevel: number;
  relicsFound: number[];
  unlockedSpells: SpellId[];
  powerUpSeconds: number;
  shieldActive: boolean;
  dashReady: boolean;
  shiftDashReady: boolean;
  shiftDashCooldown: number;
  skillGCooldown: number;
  skillKCooldown: number;
  comboStep: 0 | 1 | 2 | 3;
  combatStreak: number;
  comboBest: number;
  finisherReady: boolean;
  finisherName: string | null;
  boss: {
    kind: BossKind;
    name: string;
    title: string;
    hp: number;
    maxHp: number;
    shieldHp: number;
    maxShieldHp: number;
    shieldRegenPct: number;
    phase: 1 | 2;
    active: boolean;
    defeated: boolean;
    staggered: boolean;
    immune: boolean;
  } | null;
  dialogue: DialogueLine[];
  dialogueIndex: number;
  bannerText: string | null;
  levelsCleared: number[];
  deaths: number;
  elapsedSeconds: number;
  diamondsInLevel: number;
  equippedSwordId: string;
  race: PlayerRaceId | null;
  skillQCooldown: number;
  skillQMaxCooldown: number;
  skillFCooldown: number;
  skillFMaxCooldown: number;
  skillECooldown: number;
  skillEMaxCooldown: number;
  skillRCooldown: number;
  skillRMaxCooldown: number;
  angelsGraceSeconds: number;
  demonicFormSeconds: number;
  balanceAuraSeconds: number;
  shadowDomainSeconds: number;
  raceShieldKind: 'aether' | 'divine' | 'fusion' | null;
  arena?: {
    duelId: string;
    arenaId: ArenaWorldTheme;
    arenaName: string;
    remainingSec: number;
    suddenDeath: boolean;
    localRole: 'challenger' | 'opponent';
    localNickname: string;
    localRankId: string;
    rivalUid: string;
    rivalNickname: string;
    rivalRace: PlayerRaceId | null;
    rivalRankId: string;
    rivalSwordId: string;
    rivalHp: number;
    rivalMaxHp: number;
    rivalMp: number;
    rivalMaxMp: number;
    challengerStakeSwordId: string;
    opponentStakeSwordId: string;
  } | null;
}
