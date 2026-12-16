import type { SwordElement, SwordRarity } from './swords';
import type { WorldTheme } from './types';

export type SoundEffect =
  | 'jump'
  | 'doubleJump'
  | 'wallJump'
  | 'land'
  | 'step'
  | 'dash'
  | 'swordSlash'
  | 'spinSlash'
  | 'impale'
  | 'bisect'
  | 'waveCast'
  | 'lightBolt'
  | 'shieldPulse'
  | 'shadowStep'
  | 'aetherBurst'
  | 'parry'
  | 'crit'
  | 'stagger'
  | 'plunge'
  | 'portalEnter'
  | 'comboMilestone'
  | 'stomp'
  | 'wardBounce'
  | 'enemyHit'
  | 'enemyDefeat'
  | 'demonAttack'
  | 'demonCast'
  | 'demonLeap'
  | 'demonGuard'
  | 'demonRoar'
  | 'shard'
  | 'health'
  | 'powerup'
  | 'relic'
  | 'hurt'
  | 'breakBlock'
  | 'portalSeal'
  | 'bossStart'
  | 'bossCharge'
  | 'bossSlam'
  | 'bossCast'
  | 'bossBlink'
  | 'bossLaser'
  | 'bossHurt'
  | 'bossCrumble'
  | 'bossHellCrumble'
  | 'bossRoar'
  | 'bossPhase2'
  | 'bossDefeat'
  | 'bossHellDefeat'
  | 'checkpoint'
  | 'lantern'
  | 'shrine'
  | 'bouncePad'
  | 'diamond'
  | 'swordEquip'
  | 'gachaSpin'
  | 'gachaReveal'
  | 'sanctuaryUpgrade'
  | 'sanctuaryStep'
  | 'sanctuaryDummyHit'
  | 'sanctuaryBlessing'
  | 'sanctuaryDash'
  | 'achievementUnlock'
  | 'rankUp'
  | 'ui'
  | 'uiHover'
  | 'uiClose'
  | 'raceHolyStrike'
  | 'raceHolyHeal'
  | 'raceShield'
  | 'raceAngelUlt'
  | 'raceDemonSlash'
  | 'raceHellfire'
  | 'raceDemonDash'
  | 'raceDemonUlt'
  | 'raceDualStrike'
  | 'raceFusionShield'
  | 'raceBalanceAura'
  | 'raceFusionUlt'
  | 'raceShadowStrike'
  | 'raceVoidTouch'
  | 'raceShadowStep'
  | 'raceShadowDomainUlt';

export type MusicTrack = WorldTheme | 'title' | 'boss' | 'boss_p2' | 'victory';

interface MusicStep {
  lead: number;
  arp: number;
  bass: number;
  kick?: boolean;
  snare?: boolean;
  hat?: boolean;
}

const NOTE: Record<string, number> = {
  R: 0,
  G2: 98.0,
  A2: 110.0,
  B2: 123.47,
  C3: 130.81,
  D3: 146.83,
  Eb3: 155.56,
  E3: 164.81,
  F3: 174.61,
  Fs3: 185.0,
  G3: 196.0,
  Ab3: 207.65,
  A3: 220.0,
  Bb3: 233.08,
  B3: 246.94,
  C4: 261.63,
  Cs4: 277.18,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  Fs4: 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  Cs5: 554.37,
  D5: 587.33,
  Eb5: 622.25,
  E5: 659.25,
  F5: 698.46,
  Fs5: 739.99,
  G5: 783.99,
  Ab5: 830.61,
  A5: 880.0,
  B5: 987.77,
  C6: 1046.5,
};

const TRACKS: Record<
  MusicTrack,
  { tempoMs: number; leadWave: OscillatorType; steps: MusicStep[] }
> = {
  title: {
    tempoMs: 285,
    leadWave: 'sine',
    steps: [
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.A2 },
      { lead: NOTE.R, arp: NOTE.C4, bass: NOTE.R },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.R },
      { lead: NOTE.R, arp: NOTE.B3, bass: NOTE.E3 },
      { lead: NOTE.A4, arp: NOTE.A3, bass: NOTE.F3 },
      { lead: NOTE.R, arp: NOTE.C4, bass: NOTE.R },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.R },
      { lead: NOTE.E4, arp: NOTE.C4, bass: NOTE.C3 },
      { lead: NOTE.D4, arp: NOTE.G3, bass: NOTE.G2 },
      { lead: NOTE.R, arp: NOTE.B3, bass: NOTE.R },
      { lead: NOTE.E4, arp: NOTE.D4, bass: NOTE.R },
      { lead: NOTE.G4, arp: NOTE.B3, bass: NOTE.D3 },
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.A2 },
      { lead: NOTE.R, arp: NOTE.C4, bass: NOTE.R },
      { lead: NOTE.B3, arp: NOTE.E4, bass: NOTE.E3 },
      { lead: NOTE.R, arp: NOTE.R, bass: NOTE.R },
      { lead: NOTE.C5, arp: NOTE.F3, bass: NOTE.F3 },
      { lead: NOTE.R, arp: NOTE.A3, bass: NOTE.R },
      { lead: NOTE.B4, arp: NOTE.C4, bass: NOTE.R },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.C3 },
      { lead: NOTE.G4, arp: NOTE.G3, bass: NOTE.G2 },
      { lead: NOTE.R, arp: NOTE.B3, bass: NOTE.R },
      { lead: NOTE.E4, arp: NOTE.D4, bass: NOTE.D3 },
      { lead: NOTE.R, arp: NOTE.B3, bass: NOTE.R },
      { lead: NOTE.F4, arp: NOTE.D3, bass: NOTE.D3 },
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.R },
      { lead: NOTE.D4, arp: NOTE.C4, bass: NOTE.E3 },
      { lead: NOTE.R, arp: NOTE.B3, bass: NOTE.R },
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.A2 },
      { lead: NOTE.R, arp: NOTE.E4, bass: NOTE.R },
      { lead: NOTE.R, arp: NOTE.C4, bass: NOTE.R },
      { lead: NOTE.R, arp: NOTE.R, bass: NOTE.R },
    ],
  },
  forest: {
    tempoMs: 155,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.G4, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.R, hat: true },
      { lead: NOTE.D5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
      { lead: NOTE.G5, arp: NOTE.B4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.A3, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.C4, bass: NOTE.R, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.A4, arp: NOTE.G4, bass: NOTE.D3, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.F3, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.A3, bass: NOTE.R, hat: true },
      { lead: NOTE.A4, arp: NOTE.C4, bass: NOTE.F3, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.D4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.R, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.R, arp: NOTE.G4, bass: NOTE.G3, snare: true, hat: true },
    ],
  },
  ruins: {
    tempoMs: 162,
    leadWave: 'square',
    steps: [
      { lead: NOTE.D4, arp: NOTE.D4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.F4, bass: NOTE.R, hat: true },
      { lead: NOTE.F4, arp: NOTE.A4, bass: NOTE.D3, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.A3, snare: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.Bb3, bass: NOTE.Bb3, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.D4, bass: NOTE.R, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.F4, bass: NOTE.G3, hat: true },
      { lead: NOTE.A4, arp: NOTE.D4, bass: NOTE.A3, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.F4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.R, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.A4, arp: NOTE.F4, bass: NOTE.F3, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.D4, bass: NOTE.D3, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.A3, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A3, snare: true, hat: true },
    ],
  },
  caves: {
    tempoMs: 168,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.C5, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.R, hat: true },
      { lead: NOTE.Eb4, arp: NOTE.G4, bass: NOTE.Eb3, hat: true },
      { lead: NOTE.G4, arp: NOTE.C5, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.Ab3, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.C4, bass: NOTE.R, hat: true },
      { lead: NOTE.F4, arp: NOTE.Eb4, bass: NOTE.F3, hat: true },
      { lead: NOTE.D4, arp: NOTE.G4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.Eb4, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.R, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
      { lead: NOTE.D5, arp: NOTE.C5, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.Ab3, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.Bb3, bass: NOTE.Bb3, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.B4, arp: NOTE.D4, bass: NOTE.G3, snare: true, hat: true },
    ],
  },
  stronghold: {
    tempoMs: 138,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.B4, bass: NOTE.R, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.B4, bass: NOTE.B3, snare: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.B3, snare: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.G4, bass: NOTE.E3, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, snare: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.Fs4, bass: NOTE.B3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A3, hat: true },
      { lead: NOTE.G4, arp: NOTE.B4, bass: NOTE.B3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Eb4, bass: NOTE.B3, snare: true, hat: true },
    ],
  },
  yggdrasil: {
    tempoMs: 152,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.C4, bass: NOTE.R, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.E3, snare: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G3, bass: NOTE.G2, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.B3, bass: NOTE.R, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G3, hat: true },
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.D3, snare: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.F3, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.C4, bass: NOTE.R, hat: true },
      { lead: NOTE.G4, arp: NOTE.F4, bass: NOTE.D3, hat: true },
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  alchemy_lab: {
    tempoMs: 146,
    leadWave: 'square',
    steps: [
      { lead: NOTE.Cs4, arp: NOTE.Fs3, bass: NOTE.Fs3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.A3, bass: NOTE.R, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Cs4, bass: NOTE.Fs3, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.Cs4, snare: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.B3, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.D4, bass: NOTE.R, hat: true },
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, hat: true },
      { lead: NOTE.Cs4, arp: NOTE.Ab3, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  clocktower: {
    tempoMs: 132,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.D5, arp: NOTE.D4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.F4, bass: NOTE.D3, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.G4, bass: NOTE.Bb3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A3, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.D4, bass: NOTE.F3, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.A3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A3, snare: true, hat: true },
    ],
  },
  necropolis: {
    tempoMs: 158,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.Eb4, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.R, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.C4, bass: NOTE.C3, hat: true },
      { lead: NOTE.G4, arp: NOTE.B3, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.F4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.R, hat: true },
      { lead: NOTE.D4, arp: NOTE.B3, bass: NOTE.G3, hat: true },
      { lead: NOTE.C4, arp: NOTE.G3, bass: NOTE.G3, snare: true, hat: true },
    ],
  },
  armada: {
    tempoMs: 136,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.B3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.Fs4, bass: NOTE.D3, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.D4, bass: NOTE.B2, hat: true },
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.B2, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.Fs4, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  sanctum: {
    tempoMs: 144,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.D5, arp: NOTE.D4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.A4, bass: NOTE.R, hat: true },
      { lead: NOTE.Fs5, arp: NOTE.D5, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.A3, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.F4, bass: NOTE.Bb3, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.A3, snare: true, hat: true },
    ],
  },
  secret: {
    tempoMs: 148,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.E5, arp: NOTE.A4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.A3, hat: true },
      { lead: NOTE.D5, arp: NOTE.G4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.E4, bass: NOTE.G3, hat: true },
      { lead: NOTE.E5, arp: NOTE.A4, bass: NOTE.F3, hat: true },
      { lead: NOTE.D5, arp: NOTE.G4, bass: NOTE.C3, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.F4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.E5, arp: NOTE.A4, bass: NOTE.A3, hat: true },
      { lead: NOTE.A5, arp: NOTE.E5, bass: NOTE.E3, snare: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.C5, bass: NOTE.C3, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.C5, arp: NOTE.E4, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  hell_brimstone: {
    tempoMs: 130,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.B3, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.B2, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.Ab4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.B2, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.F4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.B3, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  hell_ash: {
    tempoMs: 142,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.D4, arp: NOTE.A3, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Eb4, arp: NOTE.D4, bass: NOTE.R, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.A3, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.A2, snare: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.G4, bass: NOTE.Bb3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.Fs4, bass: NOTE.A3, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.D4, bass: NOTE.D3, snare: true, hat: true },
    ],
  },
  hell_crimson: {
    tempoMs: 124,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.C4, arp: NOTE.G3, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.Db4 || NOTE.Cs4, arp: NOTE.C4, bass: NOTE.C3, hat: true },
      { lead: NOTE.E4, arp: NOTE.G3, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.G2, snare: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.E4, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.C4, bass: NOTE.G3, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.Cs4, arp: NOTE.G3, bass: NOTE.G2, snare: true, hat: true },
    ],
  },
  hell_void: {
    tempoMs: 134,
    leadWave: 'square',
    steps: [
      { lead: NOTE.Eb4, arp: NOTE.Bb3, bass: NOTE.Eb3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Eb4, bass: NOTE.R, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.Fs4, bass: NOTE.Eb3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.Eb4, bass: NOTE.Bb2, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.Ab4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.Fs4, bass: NOTE.Bb2, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.Eb4, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Bb3, bass: NOTE.Bb2, snare: true, hat: true },
    ],
  },
  hell_magma: {
    tempoMs: 128,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.A3, arp: NOTE.E4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.Bb3, arp: NOTE.A4, bass: NOTE.A2, hat: true },
      { lead: NOTE.Cs4, arp: NOTE.E4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs5, bass: NOTE.E3, snare: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.D4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.E3, hat: true },
      { lead: NOTE.D4, arp: NOTE.Bb3, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Cs4, arp: NOTE.A3, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  hell_chains: {
    tempoMs: 126,
    leadWave: 'square',
    steps: [
      { lead: NOTE.B3, arp: NOTE.Fs4, bass: NOTE.B2, kick: true, hat: true },
      { lead: NOTE.C4, arp: NOTE.B4, bass: NOTE.B2, hat: true },
      { lead: NOTE.Eb4, arp: NOTE.Fs4, bass: NOTE.B2, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Eb4, bass: NOTE.Fs3, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.C4, bass: NOTE.Fs3, hat: true },
      { lead: NOTE.Eb4, arp: NOTE.B3, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.C4, arp: NOTE.Fs4, bass: NOTE.B2, snare: true, hat: true },
    ],
  },
  hell_forge: {
    tempoMs: 118,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.A4, arp: NOTE.B4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.E4, bass: NOTE.B2, snare: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.B2, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, hat: true },
      { lead: NOTE.G4, arp: NOTE.B3, bass: NOTE.G2, kick: true, snare: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.E4, bass: NOTE.B2, hat: true },
    ],
  },
  hell_nightmare: {
    tempoMs: 132,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.C5, arp: NOTE.Eb4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.R, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.Eb4, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.C4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.G3, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.F4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.G3, snare: true, hat: true },
    ],
  },
  hell_obsidian: {
    tempoMs: 120,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.Cs4, arp: NOTE.Ab3, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.C3, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Ab4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Cs4, bass: NOTE.G2, snare: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.E4, bass: NOTE.Ab3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.Cs4, bass: NOTE.G3, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Ab3, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.Cs4, bass: NOTE.C3, snare: true, hat: true },
    ],
  },
  hell_inferno: {
    tempoMs: 112,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.D5, bass: NOTE.D3, hat: true },
      { lead: NOTE.Fs5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.A2, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.G4, bass: NOTE.Bb3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.Fs4, bass: NOTE.A3, hat: true },
      { lead: NOTE.G4, arp: NOTE.Eb4, bass: NOTE.G3, kick: true, snare: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.D4, bass: NOTE.D3, hat: true },
    ],
  },
  hell_throne: {
    tempoMs: 108,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.F5, arp: NOTE.E5, bass: NOTE.E3, hat: true },
      { lead: NOTE.Ab5, arp: NOTE.B4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.E5, bass: NOTE.B2, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.Ab4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.F4, bass: NOTE.B2, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.E4, bass: NOTE.A2, kick: true, snare: true, hat: true },
      { lead: NOTE.F4, arp: NOTE.B3, bass: NOTE.E3, hat: true },
    ],
  },
  boss: {
    tempoMs: 120,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.A4, arp: NOTE.A4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.E3, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.F4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E4, arp: NOTE.C4, bass: NOTE.E3, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.E3, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.F4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.E4, bass: NOTE.A3, hat: true },
      { lead: NOTE.B4, arp: NOTE.D4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.G4, bass: NOTE.E3, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.B4, arp: NOTE.E4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.Ab4, arp: NOTE.E4, bass: NOTE.E3, snare: true, hat: true },
    ],
  },
  boss_p2: {
    tempoMs: 105,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.A4, arp: NOTE.E5, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.A2, hat: true },
      { lead: NOTE.E5, arp: NOTE.C5, bass: NOTE.A3, kick: true, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.E3, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.E5, arp: NOTE.Ab4, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.Ab5, arp: NOTE.E5, bass: NOTE.E3, hat: true },
    ],
  },
  victory: {
    tempoMs: 150,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.C5, arp: NOTE.C4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.G4, bass: NOTE.G3, hat: true },
      { lead: NOTE.G5, arp: NOTE.C5, bass: NOTE.C3, hat: true },
      { lead: NOTE.C6, arp: NOTE.E5, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.F5, arp: NOTE.A4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, snare: true, hat: true },
      { lead: NOTE.A5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.F5, arp: NOTE.A4, bass: NOTE.D3, hat: true },
      { lead: NOTE.E5, arp: NOTE.G4, bass: NOTE.C3, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.C5, bass: NOTE.G3, hat: true },
      { lead: NOTE.C5, arp: NOTE.E4, bass: NOTE.C3, hat: true },
      { lead: NOTE.R, arp: NOTE.G4, bass: NOTE.C3, snare: true, hat: true },
    ],
  },
  arena_0: {
    tempoMs: 122,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.A2, hat: true },
      { lead: NOTE.E5, arp: NOTE.C5, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.B4, bass: NOTE.G3, hat: true },
      { lead: NOTE.C5, arp: NOTE.A4, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.E3, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
    ],
  },
  arena_1: {
    tempoMs: 128,
    leadWave: 'square',
    steps: [
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.E3, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.C3, kick: true, snare: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, hat: true },
      { lead: NOTE.Fs5, arp: NOTE.D5, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.B2, hat: true },
    ],
  },
  arena_2: {
    tempoMs: 118,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.D3, hat: true },
      { lead: NOTE.A5, arp: NOTE.E5, bass: NOTE.A3, kick: true, snare: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.A2, hat: true },
    ],
  },
  arena_3: {
    tempoMs: 132,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.Bb4, bass: NOTE.C3, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, kick: true, snare: true, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.Bb4, bass: NOTE.Eb3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, kick: true, snare: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G2, hat: true },
    ],
  },
  arena_4: {
    tempoMs: 115,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.E3, hat: true },
      { lead: NOTE.B4, arp: NOTE.Fs4, bass: NOTE.B2, kick: true, snare: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G2, kick: true, hat: true },
      { lead: NOTE.Fs4, arp: NOTE.Cs4, bass: NOTE.Fs3, hat: true },
      { lead: NOTE.E4, arp: NOTE.B3, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.B4, arp: NOTE.G4, bass: NOTE.B2, hat: true },
    ],
  },
  arena_5: {
    tempoMs: 125,
    leadWave: 'square',
    steps: [
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.F3, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.F4, bass: NOTE.Bb3, kick: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, hat: true },
      { lead: NOTE.G4, arp: NOTE.D4, bass: NOTE.G2, kick: true, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
    ],
  },
  arena_6: {
    tempoMs: 112,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.A2, kick: true, hat: true },
      { lead: NOTE.Bb4, arp: NOTE.F4, bass: NOTE.A2, hat: true },
      { lead: NOTE.Cs5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, snare: true, hat: true },
      { lead: NOTE.Cs5, arp: NOTE.A4, bass: NOTE.A2, hat: true },
    ],
  },
  arena_7: {
    tempoMs: 130,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, kick: true, hat: true },
      { lead: NOTE.Eb5, arp: NOTE.Bb4, bass: NOTE.D3, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, kick: true, snare: true, hat: true },
      { lead: NOTE.Fs5, arp: NOTE.Cs5, bass: NOTE.D3, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.Bb3, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.A2, kick: true, snare: true, hat: true },
      { lead: NOTE.A4, arp: NOTE.E4, bass: NOTE.D3, hat: true },
    ],
  },
  arena_8: {
    tempoMs: 120,
    leadWave: 'triangle',
    steps: [
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.C3, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G3, kick: true, snare: true, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, hat: true },
      { lead: NOTE.F5, arp: NOTE.C5, bass: NOTE.F3, kick: true, hat: true },
      { lead: NOTE.D5, arp: NOTE.A4, bass: NOTE.D3, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.G3, kick: true, snare: true, hat: true },
      { lead: NOTE.C5, arp: NOTE.G4, bass: NOTE.C3, hat: true },
    ],
  },
  arena_9: {
    tempoMs: 110,
    leadWave: 'sawtooth',
    steps: [
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, kick: true, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.E3, hat: true },
      { lead: NOTE.B5, arp: NOTE.E5, bass: NOTE.B2, kick: true, snare: true, hat: true },
      { lead: NOTE.A5, arp: NOTE.E5, bass: NOTE.A2, hat: true },
      { lead: NOTE.G5, arp: NOTE.D5, bass: NOTE.G2, kick: true, hat: true },
      { lead: NOTE.Fs5, arp: NOTE.D5, bass: NOTE.D3, hat: true },
      { lead: NOTE.E5, arp: NOTE.B4, bass: NOTE.E3, kick: true, snare: true, hat: true },
      { lead: NOTE.Ab5, arp: NOTE.E5, bass: NOTE.B2, hat: true },
    ],
  },
};

class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private musicFilter: BiquadFilterNode | null = null;
  private fxEchoSend: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ambientOsc: OscillatorNode | null = null;
  private ambientOsc2: OscillatorNode | null = null;
  private ambientNoise: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;

  private muted = false;
  private musicEnabled = true;
  private currentTrack: MusicTrack | null = null;
  private stepIndex = 0;
  private timerId: number | null = null;
  private activeSfxVoices = 0;
  private readonly maxSfxVoices = 34;
  private sfxLastPlayedMs = new Map<SoundEffect, number>();

  public unlock(): boolean {
    if (typeof window === 'undefined') return false;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 16;
        comp.ratio.value = 4.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.16;

        const master = this.ctx.createGain();
        master.gain.value = this.muted ? 0 : 0.9;
        master.connect(comp);
        comp.connect(this.ctx.destination);
        this.masterGain = master;

        // Warm analog music bus (eliminates harsh raw oscillator buzz)
        const mFilter = this.ctx.createBiquadFilter();
        mFilter.type = 'lowpass';
        mFilter.frequency.value = 2650;
        mFilter.Q.value = 0.7;
        const mBus = this.ctx.createGain();
        mBus.gain.value = 0.92;
        mBus.connect(mFilter);
        mFilter.connect(master);
        this.musicBus = mBus;
        this.musicFilter = mFilter;

        // Shared spatial canyon/cathedral echo bus for rich depth
        const echoIn = this.ctx.createGain();
        echoIn.gain.value = 0.36;
        const d1 = this.ctx.createDelay(1.0);
        d1.delayTime.value = 0.175;
        const d2 = this.ctx.createDelay(1.0);
        d2.delayTime.value = 0.295;
        const fb = this.ctx.createGain();
        fb.gain.value = 0.24;
        const echoLp = this.ctx.createBiquadFilter();
        echoLp.type = 'lowpass';
        echoLp.frequency.value = 1850;
        const echoOut = this.ctx.createGain();
        echoOut.gain.value = 0.42;

        echoIn.connect(d1);
        d1.connect(echoLp);
        echoLp.connect(d2);
        d2.connect(fb);
        fb.connect(d1);
        echoLp.connect(echoOut);
        d2.connect(echoOut);
        echoOut.connect(master);
        this.fxEchoSend = echoIn;

        this.noiseBuffer = this.buildNoiseBuffer(this.ctx);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.muted && this.currentTrack && !this.ambientGain) {
      this.startAmbientBed(this.currentTrack);
    }
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  public isRunning(): boolean {
    return Boolean(this.ctx && this.ctx.state === 'running');
  }

  private buildNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = ctx.sampleRate * 1.5;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.9, this.ctx.currentTime, 0.03);
    }
    if (muted) {
      this.stopMusicTimer();
      this.stopAmbientBed();
    } else if (this.currentTrack && this.musicEnabled) {
      this.startMusicTimer();
      this.startAmbientBed(this.currentTrack);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public playMusic(track: MusicTrack): void {
    if (this.currentTrack === track && this.timerId !== null) return;
    this.currentTrack = track;
    this.stepIndex = 0;
    this.stopMusicTimer();
    this.startAmbientBed(track);
    if (!this.muted && this.musicEnabled) {
      this.startMusicTimer();
    }
  }

  public stopMusic(): void {
    this.currentTrack = null;
    this.stopMusicTimer();
    this.stopAmbientBed();
  }

  private stopMusicTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  private stopAmbientBed(): void {
    try {
      this.ambientOsc?.stop();
      this.ambientOsc2?.stop();
      this.ambientNoise?.stop();
    } catch {
      // Ignore already-stopped nodes
    }
    this.ambientOsc = null;
    this.ambientOsc2 = null;
    this.ambientNoise = null;
    this.ambientGain = null;
    this.ambientFilter = null;
  }

  private startAmbientBed(track: MusicTrack): void {
    if (this.muted || !this.ctx || !this.masterGain || !this.noiseBuffer) return;
    if (this.ctx.state !== 'running') return;
    this.stopAmbientBed();

    const now = this.ctx.currentTime;
    const ambGain = this.ctx.createGain();
    ambGain.gain.setValueAtTime(0.0001, now);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    const isHell = track.startsWith('hell_');
    const droneFreq =
      isHell
        ? 55.0
        : track === 'caves' || track === 'necropolis'
        ? 65.41
        : track === 'stronghold' || track === 'boss' || track === 'boss_p2' || track === 'clocktower'
        ? 73.42
        : track === 'ruins' || track === 'sanctum'
        ? 82.41
        : track === 'alchemy_lab' || track === 'armada'
        ? 92.5
        : track === 'title'
        ? 110.0
        : track === 'secret'
        ? 110.0
        : 98.0;
    filter.frequency.value =
      isHell
        ? 310
        : track === 'forest' || track === 'yggdrasil'
        ? 540
        : track === 'caves' || track === 'necropolis'
        ? 280
        : track === 'stronghold' || track === 'boss' || track === 'boss_p2' || track === 'alchemy_lab'
        ? 360
        : 440;
    filter.Q.value = isHell || track === 'caves' || track === 'alchemy_lab' ? 2.1 : 1.05;

    const noise = this.ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    noise.loop = true;

    const noiseLevel = this.ctx.createGain();
    noiseLevel.gain.value = isHell ? 0.032 : track === 'title' ? 0.016 : 0.024;

    // Warm dual-detuned pad drone (root + soft fifth shimmer)
    const droneOsc = this.ctx.createOscillator();
    droneOsc.type = 'sine';
    droneOsc.frequency.value = droneFreq;
    const droneLevel = this.ctx.createGain();
    droneLevel.gain.value = isHell ? 0.034 : 0.025;

    const droneOsc2 = this.ctx.createOscillator();
    droneOsc2.type = 'triangle';
    droneOsc2.frequency.value = droneFreq * 1.498;
    const droneLp = this.ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = isHell ? 240 : 420;
    const droneLevel2 = this.ctx.createGain();
    droneLevel2.gain.value = isHell ? 0.018 : 0.012;

    noise.connect(filter);
    filter.connect(noiseLevel);
    noiseLevel.connect(ambGain);

    droneOsc.connect(droneLevel);
    droneLevel.connect(ambGain);

    droneOsc2.connect(droneLp);
    droneLp.connect(droneLevel2);
    droneLevel2.connect(ambGain);

    ambGain.connect(this.masterGain);
    if (this.fxEchoSend) {
      ambGain.connect(this.fxEchoSend);
    }
    ambGain.gain.linearRampToValueAtTime(0.92, now + 0.75);

    noise.start(now);
    droneOsc.start(now);
    droneOsc2.start(now);

    this.ambientNoise = noise;
    this.ambientOsc = droneOsc;
    this.ambientOsc2 = droneOsc2;
    this.ambientGain = ambGain;
    this.ambientFilter = filter;
  }

  private startMusicTimer(): void {
    if (!this.currentTrack) return;
    const track = TRACKS[this.currentTrack] ?? TRACKS.forest;
    if (this.musicFilter && this.ctx) {
      const isHell = this.currentTrack.startsWith('hell_') || this.currentTrack === 'boss_p2';
      this.musicFilter.frequency.setTargetAtTime(
        this.currentTrack === 'title' ? 2200 : isHell ? 2450 : 2850,
        this.ctx.currentTime,
        0.15
      );
    }
    this.timerId = window.setInterval(() => {
      if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
      if (!this.ambientGain) {
        this.startAmbientBed(this.currentTrack!);
      } else if (this.ambientFilter) {
        const sweep = 360 + Math.sin(this.stepIndex * 0.25) * 140;
        this.ambientFilter.frequency.setTargetAtTime(sweep, this.ctx.currentTime, 0.15);
      }

      const step = track.steps[this.stepIndex % track.steps.length];
      const beat = this.stepIndex;
      this.stepIndex++;
      const isTitle = this.currentTrack === 'title';
      const isBoss = this.currentTrack === 'boss' || this.currentTrack === 'boss_p2';
      const isHell = this.currentTrack!.startsWith('hell_');
      const dur = (track.tempoMs * (isTitle ? 1.55 : 0.9)) / 1000;

      // Warm sustained harmonic string/pad chord on downbeats
      if ((beat & 3) === 0 && step.bass > 0) {
        const padFreq = step.bass * 2;
        this.playMusicVoice(padFreq, dur * 3.4, 'sine', isTitle ? 0.024 : 0.016, 0.25);
        this.playMusicVoice(padFreq * 1.498, dur * 3.2, 'triangle', isTitle ? 0.012 : 0.01, 0.25);
      }

      if (step.lead > 0) {
        const effectiveWave: OscillatorType =
          track.leadWave === 'square' ? 'triangle' : track.leadWave;
        // Main expressive voice with gentle harmonic shimmer + canyon echo
        this.playMusicVoice(
          step.lead,
          dur * 1.06,
          effectiveWave,
          isTitle ? 0.025 : isBoss ? 0.032 : 0.028,
          isTitle ? 0.42 : 0.28
        );
        // Subtle detuned fifth/octave shimmer on accented beats
        if ((beat & 3) === 0) {
          this.playMusicVoice(step.lead * 2, dur * 0.8, 'sine', isTitle ? 0.008 : 0.01, 0.36);
        }
      }

      if (step.arp > 0) {
        // Pluck crystal harp / lute arp routed to echo bus
        this.playMusicVoice(
          step.arp,
          dur * (isTitle ? 1.15 : 0.65),
          'sine',
          isTitle ? 0.02 : 0.021,
          0.32
        );
      }

      if (step.bass > 0) {
        // Punchy warm sub + octave bass
        this.playMusicVoice(
          step.bass,
          dur * (isTitle ? 1.65 : 1.15),
          'triangle',
          isTitle ? 0.03 : isBoss || isHell ? 0.048 : 0.04,
          0.06
        );
        this.playMusicVoice(
          step.bass * 0.5,
          dur * 1.1,
          'sine',
          isTitle ? 0.02 : 0.026,
          0
        );
      }

      if (step.kick) {
        // Sub-weighted punch kick with crisp beater transient
        this.playTone(isBoss || isHell ? 140 : 128, 0.11, 'sine', isBoss || isHell ? 0.068 : 0.056, 36);
        this.playNoise(0.018, 950, 'lowpass', 0.016);
      }
      if (step.snare) {
        // Warm woody snare body + brushed snap
        this.playTone(185, 0.065, 'triangle', 0.026, 95);
        this.playNoise(0.078, 1650, 'bandpass', isBoss ? 0.028 : 0.022, 900, 0, 0.14);
      }
      if (step.hat) {
        // Silky soft closed shaker/hat instead of harsh raw static
        this.playNoise(0.024, 5200, 'bandpass', (beat & 1) === 0 ? 0.011 : 0.007);
      }

      // Subtle atmospheric world foley accents inside biome loops
      if ((beat & 15) === 7) {
        if (this.currentTrack === 'clocktower') {
          this.playTone(1320, 0.045, 'triangle', 0.014, 1280, 0, 0.35);
        } else if (isHell) {
          this.playNoise(0.18, 320, 'bandpass', 0.018, 140, 0, 0.25);
        } else if (this.currentTrack === 'caves' || this.currentTrack === 'necropolis') {
          this.playTone(1174.66, 0.14, 'sine', 0.012, 1170, 0, 0.55);
        }
      }
    }, track.tempoMs);
  }

  private playMusicVoice(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    echoSend = 0.2
  ): void {
    if (this.muted || !this.ctx || !this.musicBus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);

    osc.connect(gain);
    gain.connect(this.musicBus);
    if (echoSend > 0 && this.fxEchoSend) {
      const sendG = this.ctx.createGain();
      sendG.gain.value = echoSend;
      gain.connect(sendG);
      sendG.connect(this.fxEchoSend);
    }
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private jitter(spread = 0.06): number {
    return 1 + (Math.random() * 2 - 1) * spread;
  }

  private duckMusic(level = 0.48, holdSec = 0.2): void {
    if (!this.ctx || !this.musicBus || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    try {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(Math.max(0.2, this.musicBus.gain.value), now);
      this.musicBus.gain.linearRampToValueAtTime(level, now + 0.018);
      this.musicBus.gain.setTargetAtTime(0.92, now + holdSec, 0.14);
    } catch {
      // Ignore Web Audio param scheduling errors on edge transitions
    }
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    endFreq?: number,
    delaySec = 0,
    echoSend = 0
  ): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    if (this.activeSfxVoices >= this.maxSfxVoices) return;
    const now = this.ctx.currentTime + delaySec;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.005);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);
    osc.connect(gain);
    gain.connect(this.masterGain);
    if (echoSend > 0 && this.fxEchoSend) {
      const sendG = this.ctx.createGain();
      sendG.gain.value = echoSend;
      gain.connect(sendG);
      sendG.connect(this.fxEchoSend);
    }
    this.activeSfxVoices++;
    osc.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    };
    osc.start(now);
    osc.stop(now + duration + 0.015);
  }

  private playNoise(
    duration: number,
    cutoffHz: number,
    filterType: BiquadFilterType,
    volume: number,
    endCutoffHz?: number,
    delaySec = 0,
    echoSend = 0
  ): void {
    if (
      this.muted ||
      !this.ctx ||
      !this.masterGain ||
      !this.noiseBuffer ||
      this.ctx.state !== 'running'
    ) {
      return;
    }
    if (this.activeSfxVoices >= this.maxSfxVoices) return;
    const now = this.ctx.currentTime + delaySec;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoffHz, now);
    if (endCutoffHz !== undefined) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(60, endCutoffHz), now + duration);
    }

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0004, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    if (echoSend > 0 && this.fxEchoSend) {
      const sendG = this.ctx.createGain();
      sendG.gain.value = echoSend;
      gain.connect(sendG);
      sendG.connect(this.fxEchoSend);
    }
    this.activeSfxVoices++;
    src.onended = () => {
      this.activeSfxVoices = Math.max(0, this.activeSfxVoices - 1);
    };
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public playSfx(sfx: SoundEffect): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const minIntervalMs =
      sfx === 'step'
        ? 90
        : sfx === 'enemyHit'
        ? 36
        : sfx === 'crit'
        ? 42
        : sfx === 'shard'
        ? 32
        : sfx === 'diamond'
        ? 38
        : sfx === 'bossHurt'
        ? 48
        : sfx === 'breakBlock'
        ? 52
        : sfx === 'lightBolt'
        ? 42
        : sfx === 'wardBounce'
        ? 65
        : 0;
    if (minIntervalMs > 0) {
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const prevMs = this.sfxLastPlayedMs.get(sfx) ?? 0;
      if (nowMs - prevMs < minIntervalMs) return;
      this.sfxLastPlayedMs.set(sfx, nowMs);
    }

    switch (sfx) {
      case 'step': {
        const j = this.jitter(0.08);
        this.playNoise(0.032, 620 * j, 'bandpass', 0.02, 280 * j);
        this.playTone(125 * j, 0.03, 'triangle', 0.016, 78 * j);
        break;
      }
      case 'land': {
        const j = this.jitter(0.07);
        this.playNoise(0.068, 420 * j, 'lowpass', 0.048, 130 * j);
        this.playTone(135 * j, 0.075, 'sine', 0.062, 54 * j);
        break;
      }
      case 'jump': {
        const j = this.jitter(0.055);
        this.playTone(255 * j, 0.11, 'triangle', 0.068, 560 * j);
        this.playTone(430 * j, 0.09, 'sine', 0.038, 780 * j, 0.015, 0.15);
        this.playNoise(0.05, 1300 * j, 'bandpass', 0.022, 650 * j);
        break;
      }
      case 'doubleJump': {
        const j = this.jitter(0.055);
        this.playTone(420 * j, 0.11, 'triangle', 0.068, 860 * j);
        this.playTone(660 * j, 0.13, 'sine', 0.05, 1120 * j, 0.03, 0.25);
        this.playNoise(0.06, 2200 * j, 'bandpass', 0.022, 1100 * j);
        break;
      }
      case 'wallJump': {
        const j = this.jitter(0.055);
        this.playNoise(0.045, 920 * j, 'bandpass', 0.036);
        this.playTone(300 * j, 0.1, 'triangle', 0.055, 670 * j);
        break;
      }
      case 'dash': {
        const j = this.jitter(0.06);
        this.playNoise(0.15, 3000 * j, 'bandpass', 0.075, 480 * j, 0, 0.22);
        this.playTone(520 * j, 0.11, 'sawtooth', 0.044, 155 * j);
        this.playTone(185 * j, 0.1, 'sine', 0.048, 78 * j);
        break;
      }
      case 'swordSlash': {
        const j = this.jitter(0.065);
        this.playNoise(0.14, 3800 * j, 'bandpass', 0.088, 620 * j, 0, 0.2);
        this.playTone(540 * j, 0.09, 'sawtooth', 0.048, 155 * j);
        this.playTone(1240 * j, 0.12, 'sine', 0.054, 780 * j, 0.01, 0.28);
        this.playTone(1860 * j, 0.1, 'sine', 0.03, 1280 * j, 0.02);
        break;
      }
      case 'spinSlash':
        this.playNoise(0.24, 3400, 'bandpass', 0.092, 860, 0, 0.28);
        this.playNoise(0.16, 4600, 'bandpass', 0.06, 1250, 0.07, 0.24);
        this.playTone(392, 0.15, 'triangle', 0.064, 784);
        this.playTone(587.33, 0.19, 'sine', 0.05, 293.66, 0.05, 0.28);
        this.playTone(1396.91, 0.15, 'sine', 0.034, 880, 0.08);
        break;
      case 'impale':
        // Visceral piercing whoosh + deep chest punch + gleaming steel ring
        this.playNoise(0.12, 4800, 'bandpass', 0.085, 1600, 0, 0.24);
        this.playTone(145, 0.2, 'sine', 0.125, 38);
        this.playTone(255, 0.14, 'sawtooth', 0.062, 68);
        this.playTone(1480, 0.24, 'triangle', 0.06, 987.77, 0.015, 0.32);
        break;
      case 'bisect':
        // Heavy execution cleave snap + seismic bass divide
        this.playNoise(0.2, 2900, 'bandpass', 0.095, 380, 0, 0.26);
        this.playTone(96, 0.26, 'sine', 0.135, 32);
        this.playTone(215, 0.17, 'sawtooth', 0.068, 62);
        this.playTone(1108.73, 0.22, 'triangle', 0.054, 554.37, 0.018, 0.3);
        break;
      case 'waveCast':
        this.playNoise(0.11, 3600, 'bandpass', 0.062, 1050, 0, 0.28);
        this.playTone(523.25, 0.14, 'triangle', 0.06, 1046.5, 0, 0.25);
        this.playTone(783.99, 0.16, 'sine', 0.044, 1567.98, 0.02, 0.3);
        break;
      case 'lightBolt':
        this.playTone(880, 0.09, 'triangle', 0.062, 390, 0, 0.2);
        this.playTone(1320, 0.09, 'sine', 0.045, 720, 0.012, 0.25);
        this.playNoise(0.055, 2900, 'bandpass', 0.022, 920);
        break;
      case 'shieldPulse':
        this.playTone(330, 0.24, 'triangle', 0.068, 660, 0, 0.28);
        this.playTone(495, 0.24, 'sine', 0.052, 990, 0.025, 0.32);
        this.playTone(660, 0.28, 'sine', 0.048, 1320, 0.06, 0.35);
        break;
      case 'shadowStep':
        this.playNoise(0.17, 1900, 'bandpass', 0.065, 3800, 0, 0.3);
        this.playTone(640, 0.12, 'sawtooth', 0.046, 210);
        this.playTone(784, 0.16, 'sine', 0.048, 1174.66, 0.05, 0.32);
        break;
      case 'aetherBurst':
        this.duckMusic(0.42, 0.3);
        this.playTone(120, 0.45, 'sine', 0.12, 38);
        this.playTone(185, 0.34, 'sawtooth', 0.068, 60);
        this.playNoise(0.36, 2400, 'bandpass', 0.075, 360, 0, 0.35);
        [440, 554.37, 659.25, 880, 1108.73].forEach((n, idx) => {
          this.playTone(n, 0.32, 'triangle', 0.052, n * 1.12, idx * 0.032, 0.32);
          this.playTone(n * 2, 0.26, 'sine', 0.026, undefined, idx * 0.032 + 0.04, 0.35);
        });
        break;
      case 'parry':
        this.duckMusic(0.44, 0.22);
        this.playTone(1320, 0.2, 'triangle', 0.088, 1760, 0, 0.38);
        this.playTone(1980, 0.26, 'sine', 0.072, 1480, 0.01, 0.42);
        this.playTone(2640, 0.24, 'sine', 0.044, undefined, 0.018, 0.4);
        this.playTone(145, 0.13, 'sine', 0.085, 52);
        this.playNoise(0.09, 4400, 'bandpass', 0.055, 1800);
        break;
      case 'crit': {
        const j = this.jitter(0.045);
        this.playNoise(0.08, 4200 * j, 'bandpass', 0.052, 1600 * j);
        this.playTone(987.77 * j, 0.1, 'triangle', 0.068, 1480 * j, 0, 0.28);
        this.playTone(1975.53 * j, 0.15, 'sine', 0.048, 1318.5 * j, 0.018, 0.32);
        break;
      }
      case 'stagger':
        this.duckMusic(0.44, 0.24);
        this.playTone(92, 0.3, 'sine', 0.125, 34);
        this.playTone(185, 0.22, 'sawtooth', 0.072, 65);
        this.playNoise(0.24, 2600, 'bandpass', 0.085, 280, 0, 0.28);
        this.playTone(622.25, 0.18, 'triangle', 0.052, 311.13, 0.04, 0.3);
        break;
      case 'plunge':
        this.duckMusic(0.46, 0.22);
        this.playTone(110, 0.34, 'sine', 0.135, 32);
        this.playTone(165, 0.25, 'sawtooth', 0.072, 50);
        this.playNoise(0.24, 1500, 'lowpass', 0.095, 130, 0, 0.25);
        this.playTone(392, 0.14, 'triangle', 0.048, 196, 0.02, 0.22);
        break;
      case 'portalEnter':
        this.playNoise(0.3, 2400, 'bandpass', 0.05, 4800, 0, 0.42);
        [392, 523.25, 659.25, 783.99, 1046.5, 1567.98].forEach((n, idx) => {
          this.playTone(n, 0.32, 'sine', 0.048, n * 1.12, idx * 0.042, 0.42);
        });
        break;
      case 'comboMilestone':
        this.playTone(783.99, 0.12, 'triangle', 0.054, undefined, 0, 0.3);
        this.playTone(1174.66, 0.2, 'sine', 0.058, undefined, 0.045, 0.35);
        this.playTone(1567.98, 0.24, 'sine', 0.038, undefined, 0.09, 0.4);
        break;
      case 'wardBounce':
        this.playTone(540, 0.09, 'triangle', 0.06, 810, 0, 0.2);
        this.playTone(810, 0.13, 'sine', 0.048, 1215, 0.025, 0.24);
        break;
      case 'stomp':
        this.playTone(300, 0.09, 'triangle', 0.065, 145);
        this.playNoise(0.055, 850, 'lowpass', 0.035);
        break;
      case 'enemyHit': {
        // Crisp flesh/armor impact crunch + blade bite with micro-variation
        const j = this.jitter(0.075);
        this.playNoise(0.09, 1850 * j, 'bandpass', 0.064, 340 * j);
        this.playTone(235 * j, 0.1, 'sawtooth', 0.054, 78 * j);
        this.playTone(108 * j, 0.095, 'sine', 0.07, 46 * j);
        break;
      }
      case 'enemyDefeat':
        // Dark demon spirit dissolve + crisp Soul-Shard pop
        this.playTone(145, 0.24, 'sawtooth', 0.065, 42);
        this.playNoise(0.19, 2350, 'bandpass', 0.07, 420, 0, 0.28);
        this.playTone(440, 0.1, 'triangle', 0.058, 260);
        this.playTone(659.25, 0.18, 'sine', 0.056, 987.77, 0.045, 0.32);
        this.playTone(987.77, 0.2, 'sine', 0.034, 1318.51, 0.085, 0.36);
        break;
      case 'demonAttack':
        // Snarling demon melee swipe / talon lash
        this.playNoise(0.11, 2400, 'bandpass', 0.055, 520, 0, 0.18);
        this.playTone(165, 0.14, 'sawtooth', 0.048, 72);
        this.playTone(92, 0.12, 'sine', 0.055, 48);
        break;
      case 'demonCast':
        // Menacing arcane/infernal orb release + dark whoosh
        this.playNoise(0.14, 1650, 'bandpass', 0.052, 3400, 0, 0.28);
        this.playTone(293.66, 0.15, 'triangle', 0.05, 146.83, 0, 0.25);
        this.playTone(440, 0.13, 'sine', 0.035, 659.25, 0.02, 0.28);
        break;
      case 'demonLeap':
        // Predator ambush pounce / vault spring
        this.playNoise(0.12, 1300, 'bandpass', 0.048, 2600, 0, 0.2);
        this.playTone(140, 0.13, 'triangle', 0.055, 320);
        break;
      case 'demonGuard':
        // Heavy demon shield brace / iron clang
        this.playTone(420, 0.12, 'triangle', 0.062, 260, 0, 0.22);
        this.playTone(840, 0.16, 'sine', 0.042, 790, 0.01, 0.28);
        this.playNoise(0.06, 2600, 'bandpass', 0.04);
        break;
      case 'demonRoar':
        // Guttural beast vocalization when stalking or diving
        this.playCinematicFormantVoice({
          startFreq: 145,
          endFreq: 82,
          dur: 0.26,
          f1Start: 480,
          f1End: 260,
          f2Start: 1080,
          f2End: 620,
          gain: 0.065,
          wave: 'sawtooth',
          vibratoHz: 22,
          vibratoDepth: 9,
          echoDelay: 0.12,
        });
        break;
      case 'shard':
        this.playTone(740, 0.1, 'sine', 0.06, 987.77, 0, 0.28);
        this.playTone(1174.66, 0.18, 'triangle', 0.05, undefined, 0.04, 0.34);
        this.playTone(1567.98, 0.22, 'sine', 0.032, undefined, 0.085, 0.38);
        break;
      case 'health':
        this.playTone(523.25, 0.16, 'sine', 0.065, undefined, 0, 0.25);
        this.playTone(659.25, 0.18, 'triangle', 0.06, undefined, 0.055, 0.28);
        this.playTone(783.99, 0.22, 'sine', 0.064, undefined, 0.11, 0.32);
        this.playTone(1046.5, 0.3, 'sine', 0.048, undefined, 0.165, 0.36);
        break;
      case 'powerup':
        [440, 554.37, 659.25, 880, 1046.5, 1318.51].forEach((n, idx) => {
          this.playTone(n, 0.18, 'triangle', 0.056, undefined, idx * 0.048, 0.3);
          this.playTone(n * 1.5, 0.2, 'sine', 0.025, undefined, idx * 0.048 + 0.03, 0.34);
        });
        break;
      case 'relic':
        this.playTone(261.63, 0.48, 'sine', 0.065, undefined, 0, 0.35);
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, idx) => {
          this.playTone(n, 0.28, 'triangle', 0.062, undefined, idx * 0.06, 0.38);
          this.playTone(n, 0.32, 'sine', 0.032, undefined, idx * 0.06 + 0.09, 0.42);
        });
        break;
      case 'hurt':
        this.playNoise(0.15, 950, 'lowpass', 0.08, 200);
        this.playTone(180, 0.19, 'sawtooth', 0.082, 62);
        this.playTone(92, 0.16, 'sine', 0.075, 42);
        break;
      case 'breakBlock':
        this.playNoise(0.15, 1150, 'lowpass', 0.072, 160);
        this.playTone(145, 0.12, 'triangle', 0.065, 52);
        break;
      case 'checkpoint':
        this.playTone(587.33, 0.16, 'triangle', 0.054, undefined, 0, 0.32);
        this.playTone(880, 0.24, 'sine', 0.058, undefined, 0.075, 0.38);
        this.playTone(1174.66, 0.26, 'sine', 0.036, undefined, 0.14, 0.42);
        break;
      case 'lantern':
        this.playTone(659.25, 0.12, 'sine', 0.05, undefined, 0, 0.28);
        this.playTone(987.77, 0.18, 'triangle', 0.045, undefined, 0.05, 0.32);
        break;
      case 'shrine':
        [392, 587.33, 783.99, 987.77, 1174.66].forEach((n, idx) => {
          this.playTone(n, 0.24, 'sine', 0.052, undefined, idx * 0.055, 0.38);
        });
        break;
      case 'bouncePad':
        this.playTone(220, 0.17, 'triangle', 0.072, 700, 0, 0.2);
        this.playNoise(0.07, 1600, 'bandpass', 0.025);
        break;
      case 'portalSeal':
        [392, 493.88, 587.33, 783.99, 987.77, 1174.66].forEach((n, idx) => {
          this.playTone(n, 0.26, 'triangle', 0.06, undefined, idx * 0.065, 0.38);
          this.playTone(n * 0.5, 0.3, 'sine', 0.038, undefined, idx * 0.065);
        });
        break;
      case 'bossStart':
        // Massive cathedral war-horn + sub boom + trembling dark brass sting
        this.playTone(65.41, 0.85, 'sine', 0.14, 32.7);
        this.playTone(98.0, 0.72, 'sawtooth', 0.085, 82.41, 0.02, 0.35);
        this.playTone(146.83, 0.65, 'triangle', 0.072, 130.81, 0.08, 0.35);
        this.playTone(293.66, 0.55, 'sine', 0.058, 261.63, 0.16, 0.4);
        this.playNoise(0.62, 740, 'bandpass', 0.092, 150, 0, 0.3);
        break;
      case 'bossCharge':
        // Armored rush horn + thunderous gust
        this.playNoise(0.28, 1900, 'bandpass', 0.09, 440, 0, 0.28);
        this.playTone(110, 0.32, 'sawtooth', 0.082, 55, 0, 0.25);
        this.playTone(73.42, 0.28, 'sine', 0.1, 36.7);
        break;
      case 'bossSlam':
        // Earth-shattering seismic impact + stone rumble
        this.playTone(78, 0.46, 'sine', 0.15, 26);
        this.playTone(130.81, 0.34, 'sawtooth', 0.088, 42, 0, 0.22);
        this.playNoise(0.42, 1350, 'lowpass', 0.115, 110, 0, 0.32);
        this.playNoise(0.22, 2900, 'bandpass', 0.055, 580, 0.04, 0.25);
        break;
      case 'bossCast':
        // Ominous spell surge + resonant dark choir swell
        this.playNoise(0.26, 2200, 'bandpass', 0.072, 4200, 0, 0.38);
        this.playTone(220, 0.28, 'sawtooth', 0.058, 440, 0, 0.36);
        this.playTone(329.63, 0.32, 'triangle', 0.052, 659.25, 0.04, 0.4);
        break;
      case 'bossBlink':
        // Instant dimensional rift snap + phase chime
        this.playNoise(0.15, 4200, 'bandpass', 0.075, 1200, 0, 0.35);
        this.playTone(740, 0.16, 'triangle', 0.06, 293.66, 0, 0.32);
        this.playTone(1480, 0.2, 'sine', 0.042, 880, 0.025, 0.38);
        break;
      case 'bossLaser':
        // Piercing solar/infernal beam ignition
        this.playTone(185, 0.44, 'sawtooth', 0.075, 460, 0, 0.32);
        this.playTone(92.5, 0.48, 'sine', 0.1, 55);
        this.playNoise(0.45, 2800, 'bandpass', 0.085, 920, 0.03, 0.36);
        break;
      case 'bossHurt': {
        // Heavy armored boss impact thud (heavier than standard enemyHit)
        const j = this.jitter(0.06);
        this.playTone(118 * j, 0.14, 'sine', 0.09, 44 * j);
        this.playTone(220 * j, 0.11, 'sawtooth', 0.056, 86 * j);
        this.playNoise(0.11, 1600 * j, 'bandpass', 0.068, 360 * j);
        break;
      }
      case 'bossCrumble':
        this.playTone(96, 0.65, 'sine', 0.13, 34);
        this.playTone(146.83, 0.52, 'sawtooth', 0.078, 52);
        this.playNoise(0.7, 980, 'lowpass', 0.095, 130, 0, 0.34);
        break;
      case 'bossHellCrumble':
        this.playTone(68, 0.9, 'sine', 0.15, 26);
        this.playTone(110, 0.76, 'sawtooth', 0.1, 34);
        this.playNoise(0.84, 720, 'lowpass', 0.115, 100, 0, 0.36);
        this.playNoise(0.36, 3400, 'bandpass', 0.065, 1100, 0.12, 0.32);
        break;
      case 'bossRoar':
        this.playNoise(0.44, 620, 'lowpass', 0.095, 120, 0, 0.32);
        this.playTone(130, 0.46, 'sawtooth', 0.088, 48, 0, 0.28);
        this.playTone(65, 0.5, 'sine', 0.11, 34);
        this.playCinematicFormantVoice({
          startFreq: 108,
          endFreq: 56,
          dur: 0.58,
          f1Start: 420,
          f1End: 210,
          f2Start: 940,
          f2End: 480,
          gain: 0.11,
          wave: 'sawtooth',
          vibratoHz: 20,
          vibratoDepth: 10,
          echoDelay: 0.18,
        });
        break;
      case 'bossPhase2':
        this.duckMusic(0.38, 0.45);
        this.playNoise(0.5, 1080, 'bandpass', 0.095, 180, 0, 0.35);
        this.playTone(98, 0.54, 'sawtooth', 0.095, 220, 0, 0.32);
        this.playTone(220, 0.42, 'triangle', 0.07, 440, 0.12, 0.36);
        this.playTone(329.63, 0.4, 'sine', 0.058, 659.25, 0.18, 0.4);
        this.playCinematicFormantVoice({
          startFreq: 96,
          endFreq: 138,
          dur: 0.65,
          f1Start: 380,
          f1End: 620,
          f2Start: 880,
          f2End: 1320,
          gain: 0.12,
          wave: 'sawtooth',
          vibratoHz: 22,
          vibratoDepth: 12,
          delaySec: 0.08,
        });
        break;
      case 'bossDefeat':
        this.playTone(92, 0.58, 'sine', 0.135, 32);
        this.playNoise(0.52, 2200, 'lowpass', 0.095, 180, 0, 0.38);
        [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, idx) => {
          this.playTone(n, 0.42, 'triangle', 0.068, undefined, idx * 0.065, 0.42);
          this.playTone(n, 0.5, 'sine', 0.04, undefined, idx * 0.065 + 0.12, 0.45);
        });
        break;
      case 'bossHellDefeat':
        this.playTone(55, 1.0, 'sine', 0.16, 22);
        this.playTone(87.31, 0.85, 'sawtooth', 0.105, 30);
        this.playNoise(0.78, 1400, 'lowpass', 0.115, 130, 0, 0.4);
        [146.83, 174.61, 220.0, 293.66, 349.23, 440.0].forEach((n, idx) => {
          this.playTone(n, 0.52, 'sawtooth', 0.056, undefined, idx * 0.07, 0.38);
          this.playTone(n * 0.5, 0.6, 'triangle', 0.055, undefined, idx * 0.07 + 0.08, 0.32);
        });
        break;
      case 'diamond':
        this.playTone(987.77, 0.09, 'sine', 0.072, 1318.51, 0, 0.32);
        this.playTone(1567.98, 0.16, 'triangle', 0.055, undefined, 0.035, 0.36);
        this.playTone(2093.0, 0.22, 'sine', 0.038, undefined, 0.075, 0.42);
        break;
      case 'swordEquip':
        // Tactile forged-steel blade draw: crisp metallic shimmer + hilt lock thud
        this.playNoise(0.1, 3800, 'bandpass', 0.055, 1600, 0, 0.25);
        this.playTone(185, 0.065, 'sine', 0.06, 78);
        this.playTone(659.25, 0.11, 'triangle', 0.058, 987.77, 0.01, 0.28);
        this.playTone(1318.51, 0.2, 'sine', 0.052, 1975.53, 0.038, 0.38);
        break;
      case 'gachaSpin':
        [330, 392, 493.88, 587.33, 783.99, 987.77].forEach((n, idx) => {
          this.playTone(n, 0.12, 'triangle', 0.048, n * 1.06, idx * 0.085, 0.28);
          this.playTone(n * 1.5, 0.1, 'sine', 0.022, undefined, idx * 0.085 + 0.02, 0.32);
        });
        break;
      case 'gachaReveal':
        this.playTone(130.81, 0.48, 'sine', 0.095, 65.4);
        this.playNoise(0.28, 3200, 'bandpass', 0.048, 900, 0, 0.32);
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, idx) => {
          this.playTone(n, 0.38, 'triangle', 0.068, undefined, idx * 0.055, 0.38);
          this.playTone(n * 2, 0.32, 'sine', 0.032, undefined, idx * 0.055 + 0.05, 0.42);
        });
        break;
      case 'sanctuaryUpgrade':
        // Resonant forge anvil hammer + celestial crystal chime
        this.playNoise(0.16, 4200, 'bandpass', 0.065, 980, 0, 0.28);
        this.playTone(110, 0.36, 'sine', 0.11, 55);
        [392.0, 523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
          this.playTone(n, 0.32, 'triangle', 0.058, undefined, 0.04 + idx * 0.048, 0.36);
          this.playTone(n * 1.5, 0.26, 'sine', 0.028, undefined, 0.06 + idx * 0.048, 0.4);
        });
        break;
      case 'sanctuaryStep':
        // Soft carved-stone footstep tap with subtle sanctuary echo
        this.playNoise(0.028, 760, 'bandpass', 0.016, 320, 0, 0.14);
        this.playTone(112, 0.032, 'triangle', 0.015, 72, 0, 0.12);
        break;
      case 'sanctuaryDummyHit':
        // Crystalline resonance strike + shimmering cathedral harmonic
        this.playNoise(0.095, 3400, 'bandpass', 0.06, 980, 0, 0.28);
        this.playTone(138, 0.12, 'sine', 0.085, 58);
        this.playTone(659.25, 0.18, 'triangle', 0.055, 987.77, 0.01, 0.34);
        this.playTone(1318.51, 0.26, 'sine', 0.04, 1567.98, 0.03, 0.42);
        break;
      case 'sanctuaryBlessing':
        // Luminous Aether wellspring harp arpeggio shimmer
        this.playNoise(0.22, 2600, 'bandpass', 0.038, 5200, 0, 0.38);
        [440.0, 554.37, 659.25, 880.0, 1108.73, 1318.51, 1760.0].forEach((n, idx) => {
          this.playTone(n, 0.38, 'sine', 0.046, undefined, idx * 0.045, 0.44);
          this.playTone(n * 0.5, 0.34, 'triangle', 0.024, undefined, idx * 0.045 + 0.02, 0.34);
        });
        break;
      case 'sanctuaryDash':
        // Swift astral wind glide through crystal halls
        this.playNoise(0.16, 3400, 'bandpass', 0.065, 640, 0, 0.3);
        this.playTone(587.33, 0.12, 'triangle', 0.045, 293.66, 0, 0.26);
        this.playTone(880.0, 0.14, 'sine', 0.03, 1318.51, 0.02, 0.32);
        break;
      case 'achievementUnlock':
        // Golden triumphant herald chime
        this.playTone(146.83, 0.42, 'sine', 0.09, 73.42);
        this.playNoise(0.22, 4600, 'highpass', 0.04, 1400, 0.02, 0.3);
        [587.33, 739.99, 880.0, 1174.66, 1760.0].forEach((n, idx) => {
          this.playTone(n, 0.44, 'triangle', 0.064, undefined, idx * 0.055, 0.42);
          this.playTone(n * 1.5, 0.38, 'sine', 0.032, undefined, idx * 0.055 + 0.035, 0.44);
        });
        break;
      case 'rankUp':
        // Grand obsidian crown ascension fanfare
        this.playTone(98.0, 0.72, 'sine', 0.125, 49.0);
        this.playNoise(0.36, 3800, 'bandpass', 0.055, 860, 0.02, 0.36);
        [392.0, 493.88, 587.33, 783.99, 987.77, 1174.66, 1567.98].forEach((n, idx) => {
          this.playTone(n, 0.52, 'triangle', 0.072, undefined, idx * 0.06, 0.44);
          this.playTone(n * 2, 0.44, 'sine', 0.036, undefined, idx * 0.06 + 0.04, 0.46);
        });
        break;
      case 'ui':
        // Satisfying obsidian crystal confirm: soft weighted tap + shimmering bell harmonic
        this.playTone(170, 0.04, 'sine', 0.048, 82);
        this.playTone(740, 0.08, 'triangle', 0.046, 1108.73, 0, 0.24);
        this.playTone(1479.98, 0.12, 'sine', 0.026, undefined, 0.018, 0.3);
        break;
      case 'uiHover':
        // Silky glass micro-tick (subtle, clean, never piercing)
        this.playNoise(0.016, 2800, 'bandpass', 0.014, 1600);
        this.playTone(987.77, 0.038, 'sine', 0.022, 1174.66, 0, 0.14);
        break;
      case 'uiClose':
        // Crisp descending obsidian seal
        this.playTone(140, 0.05, 'sine', 0.042, 65);
        this.playTone(587.33, 0.085, 'triangle', 0.042, 369.99, 0, 0.2);
        break;
      case 'raceHolyStrike':
        // Radiant golden-white blade arc + celestial bell harmonic
        this.playNoise(0.16, 3800, 'bandpass', 0.068, 1450, 0, 0.28);
        this.playTone(587.33, 0.19, 'triangle', 0.078, 1174.66, 0, 0.34);
        this.playTone(1318.51, 0.28, 'sine', 0.048, 1760.0, 0.025, 0.42);
        this.playTone(2349.32, 0.32, 'sine', 0.026, undefined, 0.04, 0.46);
        break;
      case 'raceHolyHeal':
        // Warm celestial harp & radiant golden choir swell
        this.playTone(261.63, 0.42, 'sine', 0.055, 523.25, 0, 0.42);
        [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, idx) => {
          this.playTone(n, 0.38, 'sine', 0.05, undefined, idx * 0.04, 0.44);
        });
        break;
      case 'raceShield':
        // Divine golden sanctuary dome activation + crystalline shimmer
        this.playTone(220, 0.18, 'sine', 0.085, 440, 0, 0.32);
        this.playTone(523.25, 0.28, 'triangle', 0.058, 783.99, 0.02, 0.38);
        this.playTone(1046.5, 0.36, 'sine', 0.036, 1567.98, 0.04, 0.42);
        break;
      case 'raceAngelUlt':
        // Seraphic ascension boom + radiant choir cascade
        this.playNoise(0.32, 2600, 'bandpass', 0.072, 900, 0, 0.44);
        this.playTone(146.83, 0.72, 'sine', 0.11, 73.42);
        [440, 587.33, 880, 1174.66, 1760, 2349.32].forEach((n, idx) => {
          this.playTone(n, 0.58, 'triangle', 0.068, undefined, idx * 0.045, 0.46);
          this.playTone(n * 1.5, 0.48, 'sine', 0.034, undefined, idx * 0.045 + 0.035, 0.48);
        });
        break;
      case 'raceDemonSlash':
        // Heavy crimson claw cleave + gritty abyssal snarl
        this.playNoise(0.18, 1550, 'bandpass', 0.09, 390, 0, 0.34);
        this.playTone(110.0, 0.22, 'sawtooth', 0.088, 55.0, 0, 0.32);
        this.playTone(246.94, 0.16, 'sawtooth', 0.055, 110.0, 0.02, 0.3);
        break;
      case 'raceHellfire':
        // Twin volcanic magma pillar eruption + roaring flame crackle
        this.playNoise(0.38, 960, 'lowpass', 0.11, 220, 0, 0.42);
        this.playTone(87.31, 0.42, 'sawtooth', 0.10, 43.65, 0, 0.4);
        this.playTone(174.61, 0.32, 'triangle', 0.065, 87.31, 0.035, 0.36);
        this.playNoise(0.24, 2400, 'bandpass', 0.052, 850, 0.06, 0.36);
        break;
      case 'raceDemonDash':
        // Blistering scarlet blitz rush + ferocious slash streak
        this.playNoise(0.22, 2200, 'bandpass', 0.088, 620, 0, 0.34);
        this.playTone(196.0, 0.18, 'sawtooth', 0.075, 92.5, 0, 0.3);
        this.playTone(392.0, 0.14, 'triangle', 0.052, 196.0, 0.025, 0.28);
        break;
      case 'raceDemonUlt':
        // Abyssal metamorphosis roar + obsidian shockwave
        this.playNoise(0.46, 1300, 'bandpass', 0.115, 290, 0, 0.48);
        this.playTone(65.41, 0.78, 'sawtooth', 0.115, 32.7);
        [130.81, 196.0, 261.63, 392.0].forEach((n, idx) => {
          this.playTone(n, 0.52, 'sawtooth', 0.062, n * 0.72, idx * 0.048, 0.44);
        });
        break;
      case 'raceDualStrike':
        // Electric blue plasma snap + violet void harmonic
        this.playNoise(0.16, 3200, 'bandpass', 0.07, 1100, 0, 0.3);
        this.playTone(440.0, 0.18, 'triangle', 0.068, 880.0, 0, 0.34);
        this.playTone(220.0, 0.2, 'sawtooth', 0.052, 110.0, 0.02, 0.32);
        this.playTone(1318.51, 0.16, 'sine', 0.036, 987.77, 0.03, 0.3);
        break;
      case 'raceFusionShield':
        // Crackling blue-violet lightning dome + balanced plasma hum
        this.playNoise(0.14, 4200, 'bandpass', 0.052, 1800, 0, 0.28);
        this.playTone(246.94, 0.22, 'triangle', 0.072, 493.88, 0, 0.34);
        this.playTone(659.25, 0.28, 'sine', 0.052, 987.77, 0.025, 0.38);
        this.playTone(1479.98, 0.22, 'sine', 0.028, 1174.66, 0.04, 0.34);
        break;
      case 'raceBalanceAura':
        // Twin blue-violet harmonic overdrive orbs converging
        [329.63, 440.0, 554.37, 659.25, 880.0].forEach((n, idx) => {
          this.playTone(n, 0.32, 'triangle', 0.048, undefined, idx * 0.04, 0.4);
          this.playTone(n * 1.5, 0.26, 'sine', 0.026, undefined, idx * 0.04 + 0.02, 0.38);
        });
        break;
      case 'raceFusionUlt':
        // Colossal electric-blue + neon-violet crystalline burst
        this.playNoise(0.42, 3400, 'bandpass', 0.092, 740, 0, 0.46);
        this.playTone(110.0, 0.72, 'sine', 0.115, 55.0);
        [329.63, 493.88, 659.25, 987.77, 1318.51, 1975.53].forEach((n, idx) => {
          this.playTone(n, 0.54, 'triangle', 0.062, undefined, idx * 0.042, 0.48);
        });
        break;
      case 'raceShadowStrike':
        // Razor-sharp obsidian slash + hollow dark whisper
        this.playNoise(0.14, 4400, 'highpass', 0.072, 1650, 0, 0.24);
        this.playTone(293.66, 0.16, 'triangle', 0.065, 116.54, 0, 0.26);
        this.playTone(92.5, 0.18, 'sine', 0.055, 58.27, 0.02, 0.28);
        break;
      case 'raceVoidTouch':
        // Deep abyssal eclipse pull + metallic shadow chain clink
        this.playTone(138.59, 0.32, 'sine', 0.088, 69.3, 0, 0.36);
        this.playTone(466.16, 0.26, 'triangle', 0.052, 233.08, 0.03, 0.34);
        this.playNoise(0.16, 3600, 'bandpass', 0.045, 2200, 0.04, 0.26);
        this.playTone(932.33, 0.14, 'sine', 0.025, 622.25, 0.06, 0.24);
        break;
      case 'raceShadowStep':
        // Instant dark blink warp + ghostly phase shift
        this.playNoise(0.12, 3400, 'bandpass', 0.062, 1100, 0, 0.24);
        this.playTone(587.33, 0.14, 'sine', 0.056, 196.0, 0, 0.26);
        this.playTone(146.83, 0.18, 'triangle', 0.06, 73.42, 0.02, 0.28);
        break;
      case 'raceShadowDomainUlt':
        // Eclipse portal opening + forged chain rattle + void resonance
        this.playNoise(0.42, 1900, 'bandpass', 0.088, 440, 0, 0.48);
        this.playTone(73.42, 0.82, 'sine', 0.125, 36.71);
        [146.83, 220.0, 293.66, 440.0, 659.25].forEach((n, idx) => {
          this.playTone(n, 0.58, 'sine', 0.055, n * 0.52, idx * 0.048, 0.46);
        });
        this.playNoise(0.22, 3800, 'bandpass', 0.048, 2400, 0.08, 0.32);
        break;
    }
  }

  public playGachaTick(progress: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const pitch = 660 + Math.min(1, Math.max(0, progress)) * 540;
    this.playTone(pitch, 0.042, 'triangle', 0.048, pitch * 0.74, 0, 0.18);
    this.playNoise(0.016, 3200, 'bandpass', 0.02);
  }

  public playGachaSpin(rarity: SwordRarity): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const baseNotes =
      rarity === 'demon'
        ? [110.0, 164.81, 220.0, 329.63, 440.0, 659.25, 880.0]
        : rarity === 'divine'
        ? [293.66, 440.0, 587.33, 880.0, 1174.66, 1479.98, 1760.0]
        : rarity === 'immortal'
        ? [261.63, 392.0, 523.25, 659.25, 783.99, 1046.5, 1318.51]
        : rarity === 'mythic'
        ? [196.0, 293.66, 392.0, 587.33, 783.99, 987.77]
        : rarity === 'legendary'
        ? [293.66, 440.0, 587.33, 739.99, 880.0, 1174.66]
        : [330, 392, 493.88, 587.33, 783.99];
    this.playTone(rarity === 'demon' ? 65.41 : 110, 0.38, rarity === 'demon' ? 'sawtooth' : 'sine', 0.065, rarity === 'demon' ? 130.81 : 220);
    baseNotes.forEach((n, idx) => {
      this.playTone(n, 0.16, rarity === 'demon' ? 'sawtooth' : 'triangle', 0.048, n * 1.06, idx * 0.062, 0.3);
    });
  }

  public playGachaReveal(rarity: SwordRarity): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    if (rarity === 'common') {
      this.playTone(440, 0.16, 'triangle', 0.06, undefined, 0, 0.25);
      this.playTone(587.33, 0.24, 'sine', 0.055, undefined, 0.08, 0.3);
      return;
    }
    if (rarity === 'uncommon') {
      [392, 493.88, 587.33, 783.99].forEach((n, i) => {
        this.playTone(n, 0.22, 'triangle', 0.058, undefined, i * 0.055, 0.3);
      });
      return;
    }
    if (rarity === 'rare') {
      this.playNoise(0.18, 2800, 'bandpass', 0.035, 900, 0, 0.25);
      [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, i) => {
        this.playTone(n, 0.28, 'sine', 0.062, undefined, i * 0.055, 0.35);
      });
      return;
    }
    if (rarity === 'epic') {
      this.playTone(130.81, 0.42, 'sine', 0.095, 65.4);
      this.playNoise(0.24, 2400, 'bandpass', 0.045, 700, 0, 0.3);
      [392, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((n, i) => {
        this.playTone(n, 0.34, 'triangle', 0.062, undefined, i * 0.055, 0.38);
      });
      return;
    }
    if (rarity === 'legendary') {
      this.playTone(98.0, 0.55, 'sine', 0.115, 49.0);
      this.playNoise(0.32, 3400, 'bandpass', 0.05, 800, 0, 0.34);
      [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98].forEach((n, i) => {
        this.playTone(n, 0.4, 'triangle', 0.072, undefined, i * 0.055, 0.38);
        this.playTone(n * 1.5, 0.36, 'sine', 0.034, undefined, i * 0.055 + 0.05, 0.42);
      });
      return;
    }
    if (rarity === 'mythic') {
      this.playTone(73.42, 0.68, 'sawtooth', 0.095, 36.7);
      this.playTone(110, 0.6, 'sine', 0.125, 55);
      this.playNoise(0.45, 1900, 'lowpass', 0.085, 220, 0, 0.36);
      [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, i) => {
        this.playTone(n, 0.44, 'triangle', 0.075, undefined, 0.08 + i * 0.052, 0.4);
        this.playTone(n * 2, 0.4, 'sine', 0.036, undefined, 0.12 + i * 0.052, 0.44);
      });
      return;
    }
    if (rarity === 'divine') {
      this.playTone(73.42, 0.9, 'sine', 0.135, 36.7);
      this.playNoise(0.55, 4200, 'bandpass', 0.06, 700, 0, 0.38);
      [293.66, 440, 587.33, 739.99, 880, 1174.66, 1479.98, 1760, 2349.32].forEach((n, i) => {
        this.playTone(n, 0.65, 'triangle', 0.078, undefined, i * 0.052, 0.42);
        this.playTone(n * 1.5, 0.58, 'sine', 0.044, undefined, i * 0.052 + 0.04, 0.44);
        this.playTone(n * 2, 0.5, 'sine', 0.028, undefined, i * 0.052 + 0.09, 0.45);
      });
      return;
    }
    if (rarity === 'demon') {
      this.playTone(43.65, 1.25, 'sine', 0.17, 26.0);
      this.playTone(73.42, 1.05, 'sawtooth', 0.115, 36.7);
      this.playNoise(0.75, 1500, 'bandpass', 0.095, 220, 0, 0.38);
      this.playNoise(0.24, 3400, 'bandpass', 0.055, 1400, 0.1, 0.32);
      [110.0, 116.54, 164.81, 220.0, 233.08, 329.63, 440.0].forEach((n, i) => {
        this.playTone(n, 0.6, 'sawtooth', 0.06, undefined, 0.06 + i * 0.058, 0.36);
        this.playTone(n * 0.5, 0.65, 'triangle', 0.052, undefined, 0.1 + i * 0.058, 0.3);
      });
      return;
    }
    this.playTone(65.41, 0.85, 'sine', 0.13, 32.7);
    this.playNoise(0.46, 3800, 'bandpass', 0.055, 650, 0, 0.36);
    [261.63, 392, 523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093].forEach((n, i) => {
      this.playTone(n, 0.56, 'triangle', 0.075, undefined, i * 0.055, 0.42);
      this.playTone(n * 1.5, 0.5, 'sine', 0.04, undefined, i * 0.055 + 0.06, 0.44);
      this.playTone(n * 2, 0.46, 'sine', 0.025, undefined, i * 0.055 + 0.12, 0.46);
    });
  }

  public playSwordSwing(rarity: SwordRarity, element: SwordElement, comboStep: 0 | 1 | 2 | 3, ability?: string): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;

    const pitchScale = (1 + Math.min(3, comboStep) * 0.12) * this.jitter(0.05);
    const highSlash = rarity === 'demon' || rarity === 'divine' || rarity === 'immortal' || comboStep === 3;
    // Crisp aerodynamic whoosh + steel razor edge + subtle echo tail
    this.playNoise(
      comboStep === 3 ? 0.18 : 0.13,
      (rarity === 'demon' ? 1850 : 2750) * pitchScale,
      'bandpass',
      highSlash ? 0.098 : 0.068,
      620 * pitchScale,
      0,
      0.24
    );
    this.playNoise(
      0.07,
      (rarity === 'demon' ? 3200 : 4400) * pitchScale,
      'bandpass',
      comboStep >= 2 ? 0.052 : 0.032,
      1800,
      0.01,
      0.2
    );
    // Crisp hilt/wrist snap transient on every H slash
    this.playTone(145 * pitchScale, 0.08, 'sine', comboStep === 3 ? 0.095 : 0.062, 52);

    if (element === 'demon' || rarity === 'demon') {
      if (ability === 'demon_violet_tempest') {
        this.playNoise(0.16, 3000 * pitchScale, 'bandpass', 0.092, 620, 0, 0.28);
        this.playTone(65.41 * pitchScale, 0.25, 'sawtooth', 0.078, 32.7, 0, 0.2);
        this.playTone(698.46 * pitchScale, 0.21, 'sine', 0.048, 220 * pitchScale, 0.015, 0.32);
      } else if (ability === 'demon_obsidian_devour') {
        this.playTone(130.81 * pitchScale, 0.26, 'sine', 0.095, 34.0);
        this.playTone(98.0 * pitchScale, 0.24, 'sawtooth', 0.065, 49.0, 0.02, 0.26);
      } else if (ability === 'demon_abyssal_cleave') {
        this.playNoise(0.12, 3600 * pitchScale, 'bandpass', 0.068, 1700, 0, 0.28);
        this.playTone(82.41 * pitchScale, 0.23, 'sawtooth', 0.076, 41.2, 0, 0.22);
      } else if (ability === 'demon_helllord_dominion') {
        this.playTone(55.0 * pitchScale, 0.3, 'sine', 0.11, 28.0);
        this.playTone(110.0 * pitchScale, 0.24, 'sawtooth', 0.078, 55.0, 0, 0.26);
        this.playTone(164.81 * pitchScale, 0.22, 'sawtooth', 0.052, 82.41, 0.025, 0.3);
      } else {
        this.playTone(73.42 * pitchScale, 0.22, 'sawtooth', 0.076, 36.7, 0, 0.24);
        this.playTone(220 * pitchScale, 0.18, 'sawtooth', 0.05, 440 * pitchScale, 0.01, 0.26);
        this.playTone(587.33 * pitchScale, 0.2, 'sine', 0.04, 196 * pitchScale, 0.022, 0.3);
      }
    } else if (element === 'divine' || rarity === 'divine') {
      const baseDiv = ability === 'divine_heavenly_nova' ? 659.25 : ability === 'divine_azure_spear' ? 739.99 : 587.33;
      this.playTone(baseDiv * pitchScale, 0.19, 'triangle', 0.066, baseDiv * 2 * pitchScale, 0, 0.34);
      this.playTone(baseDiv * 2 * pitchScale, 0.25, 'sine', 0.05, baseDiv * 3 * pitchScale, 0.015, 0.38);
      this.playTone(baseDiv * 3 * pitchScale, 0.22, 'sine', 0.036, undefined, 0.03, 0.4);
    } else if (element === 'celestial' || rarity === 'immortal') {
      this.playTone(659.25 * pitchScale, 0.16, 'triangle', 0.058, 1318.5 * pitchScale, 0, 0.32);
      this.playTone(1567.98 * pitchScale, 0.22, 'sine', 0.038, 2093 * pitchScale, 0.02, 0.36);
    } else if (element === 'inferno' || rarity === 'mythic') {
      this.playTone(130.81 * pitchScale, 0.18, 'sawtooth', 0.054, 65.4, 0, 0.24);
      this.playTone(392 * pitchScale, 0.16, 'triangle', 0.044, 587.33 * pitchScale, 0.015, 0.28);
    } else if (element === 'solar' || rarity === 'legendary') {
      this.playTone(440 * pitchScale, 0.16, 'triangle', 0.052, 880 * pitchScale, 0, 0.28);
      this.playTone(1046.5 * pitchScale, 0.18, 'sine', 0.034, undefined, 0.025, 0.32);
    } else if (element === 'void' || rarity === 'epic') {
      this.playTone(220 * pitchScale, 0.16, 'sawtooth', 0.038, 110, 0, 0.26);
      this.playTone(587.33 * pitchScale, 0.16, 'sine', 0.042, 392, 0, 0.3);
    } else if (element === 'frost' || rarity === 'rare') {
      this.playTone(880 * pitchScale, 0.14, 'sine', 0.046, 1760 * pitchScale, 0, 0.32);
    } else if (element === 'poison' || rarity === 'uncommon') {
      this.playTone(349.23 * pitchScale, 0.12, 'triangle', 0.044, 523.25, 0, 0.22);
    } else {
      this.playTone(293.66 * pitchScale, 0.1, 'triangle', 0.04, 196, 0, 0.18);
    }

    if (comboStep === 3 && rarity !== 'common') {
      const finBase = rarity === 'demon' ? 146.83 : rarity === 'divine' ? 880 : 659.25;
      this.playTone(finBase, 0.24, 'sine', 0.044, finBase * 1.5, 0.035, 0.34);
    }
  }

  public playComboFinisher(rarity: SwordRarity, ability?: string): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.duckMusic(0.4, 0.32);

    if (rarity === 'demon') {
      this.playTone(48.99, 0.78, 'sine', 0.18, 24.5);
      this.playTone(98.0, 0.6, 'sawtooth', 0.115, 36.7, 0, 0.34);
      this.playNoise(0.48, 2200, 'bandpass', 0.125, 340, 0, 0.36);
      this.playNoise(0.3, 4200, 'bandpass', 0.085, 1400, 0.05, 0.32);
      const root = ability === 'demon_obsidian_devour' ? 110 : ability === 'demon_helllord_dominion' ? 82.41 : 92.5;
      [root, root * 1.06, root * 1.5, root * 2, root * 3].forEach((freq, idx) => {
        this.playTone(freq, 0.48, idx % 2 === 0 ? 'sawtooth' : 'triangle', 0.068, freq * 0.88, 0.02 + idx * 0.032, 0.38);
      });
      return;
    }

    if (rarity === 'divine') {
      this.playTone(65.41, 0.72, 'sine', 0.155, 32.7);
      this.playNoise(0.44, 4200, 'bandpass', 0.095, 760, 0, 0.38);
      const base = ability === 'divine_azure_spear' ? 587.33 : 523.25;
      [base, base * 1.25, base * 1.5, base * 2, base * 2.5, base * 3].forEach((freq, idx) => {
        this.playTone(freq, 0.52, 'triangle', 0.072, freq * 1.01, idx * 0.028, 0.42);
        this.playTone(freq * 1.5, 0.46, 'sine', 0.038, undefined, 0.03 + idx * 0.028, 0.45);
      });
      return;
    }

    this.playTone(73.42, 0.65, 'sine', 0.145, 36.7);
    this.playNoise(0.38, 3800, 'bandpass', 0.092, 680, 0, 0.36);
    [392.0, 493.88, 587.33, 783.99, 1174.66, 1567.98].forEach((freq, idx) => {
      this.playTone(freq, 0.48, 'triangle', 0.066, freq * 1.12, idx * 0.028, 0.4);
      this.playTone(freq * 2, 0.4, 'sine', 0.034, undefined, 0.025 + idx * 0.028, 0.42);
    });
  }

  public playOwnerGiftFanfare(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playTone(130.81, 0.65, 'sine', 0.1, 65.4);
    this.playNoise(0.32, 3800, 'highpass', 0.048, 700);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98, 2093.0].forEach((n, idx) => {
      this.playTone(n, 0.42, 'triangle', 0.068, undefined, idx * 0.055);
      this.playTone(n * 1.5, 0.36, 'sine', 0.034, undefined, idx * 0.055 + 0.05);
    });
  }

  private playCinematicFormantVoice(opts: {
    startFreq: number;
    endFreq: number;
    dur: number;
    f1Start: number;
    f1End: number;
    f2Start: number;
    f2End: number;
    gain: number;
    wave?: OscillatorType;
    vibratoHz?: number;
    vibratoDepth?: number;
    echoDelay?: number;
    delaySec?: number;
  }): void {
    if (this.muted || !this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const t0 = this.ctx.currentTime + (opts.delaySec ?? 0);
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = opts.wave ?? 'sawtooth';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(opts.startFreq, t0);
    osc1.frequency.exponentialRampToValueAtTime(Math.max(25, opts.endFreq), t0 + opts.dur);
    osc2.frequency.setValueAtTime(opts.startFreq * 1.012, t0);
    osc2.frequency.exponentialRampToValueAtTime(Math.max(25, opts.endFreq * 1.012), t0 + opts.dur);

    if (opts.vibratoHz && opts.vibratoDepth) {
      const lfo = this.ctx.createOscillator();
      const lfoG = this.ctx.createGain();
      lfo.frequency.value = opts.vibratoHz;
      lfoG.gain.value = opts.vibratoDepth;
      lfo.connect(lfoG);
      lfoG.connect(osc1.frequency);
      lfoG.connect(osc2.frequency);
      lfo.start(t0);
      lfo.stop(t0 + opts.dur + 0.05);
    }

    const f1 = this.ctx.createBiquadFilter();
    f1.type = 'bandpass';
    f1.Q.value = 4.2;
    f1.frequency.setValueAtTime(opts.f1Start, t0);
    f1.frequency.exponentialRampToValueAtTime(Math.max(80, opts.f1End), t0 + opts.dur);

    const f2 = this.ctx.createBiquadFilter();
    f2.type = 'bandpass';
    f2.Q.value = 5.4;
    f2.frequency.setValueAtTime(opts.f2Start, t0);
    f2.frequency.exponentialRampToValueAtTime(Math.max(120, opts.f2End), t0 + opts.dur);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(opts.gain, t0 + Math.min(0.06, opts.dur * 0.22));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + opts.dur);

    osc1.connect(f1);
    osc2.connect(f2);
    f1.connect(env);
    f2.connect(env);
    env.connect(this.masterGain);

    // Spatial canyon echo tail for epic trailer scale
    const dlyTime = opts.echoDelay ?? 0.19;
    const delay = this.ctx.createDelay(1.0);
    delay.delayTime.value = dlyTime;
    const wet = this.ctx.createGain();
    wet.gain.value = 0.34;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1800;
    env.connect(delay);
    delay.connect(lp);
    lp.connect(wet);
    wet.connect(this.masterGain);

    osc1.start(t0);
    osc2.start(t0);
    osc1.stop(t0 + opts.dur + 0.06);
    osc2.stop(t0 + opts.dur + 0.06);
  }

  public playIntroVillageWind(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Soft twilight wind + gentle medieval lute melody + peaceful village shimmer
    this.playNoise(2.8, 460, 'bandpass', 0.026, 280);
    [220, 261.63, 329.63, 392.0, 523.25].forEach((n, idx) => {
      this.playTone(n, 0.72, 'sine', 0.028, undefined, idx * 0.22);
      this.playTone(n * 0.5, 0.85, 'triangle', 0.018, undefined, idx * 0.22);
    });
  }

  public playIntroHellTremor(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Ominous heartbeat quake before Hell cracks open
    this.playTone(55, 0.55, 'sine', 0.12, 32);
    this.playTone(55, 0.65, 'sine', 0.14, 28, 0.42);
    this.playNoise(1.05, 380, 'lowpass', 0.075, 95);
  }

  public playIntroHellErupt(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Cataclysmic Hell chasm shatter + roaring volcanic fire + terrifying Demon Lord roar!
    this.playTone(68, 1.45, 'sine', 0.16, 26);
    this.playTone(98, 1.15, 'sawtooth', 0.1, 41);
    this.playNoise(1.35, 1650, 'lowpass', 0.13, 190);
    this.playNoise(0.95, 3600, 'bandpass', 0.075, 480, 0.14);
    this.playCinematicFormantVoice({
      startFreq: 92,
      endFreq: 52,
      dur: 1.05,
      f1Start: 420,
      f1End: 210,
      f2Start: 960,
      f2End: 520,
      gain: 0.16,
      wave: 'sawtooth',
      vibratoHz: 24,
      vibratoDepth: 11,
      delaySec: 0.22,
    });
  }

  public playIntroVillagerScream(variant = 0): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const base = variant === 0 ? 315 : variant === 1 ? 245 : 390;
    this.playCinematicFormantVoice({
      startFreq: base,
      endFreq: base * 0.72,
      dur: 0.46,
      f1Start: 780,
      f1End: 540,
      f2Start: 1620,
      f2End: 1120,
      gain: 0.085,
      wave: 'sawtooth',
      vibratoHz: 11,
      vibratoDepth: 14,
      echoDelay: 0.14,
    });
    this.playNoise(0.24, 2100, 'bandpass', 0.032, 1200);
  }

  public playIntroDemonStrike(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playNoise(0.22, 2800, 'bandpass', 0.09, 420);
    this.playTone(233.08, 0.24, 'sawtooth', 0.08, 72);
    this.playCinematicFormantVoice({
      startFreq: 138,
      endFreq: 76,
      dur: 0.36,
      f1Start: 510,
      f1End: 240,
      f2Start: 1120,
      f2End: 620,
      gain: 0.1,
      wave: 'sawtooth',
      vibratoHz: 22,
      vibratoDepth: 8,
    });
  }

  public playIntroHeroDrop(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Celestial sky lightning crack + Hero Kael battle shout + Aether resonance
    this.playNoise(0.38, 4800, 'highpass', 0.085, 680);
    this.playTone(98, 0.65, 'sine', 0.14, 38);
    this.playCinematicFormantVoice({
      startFreq: 215,
      endFreq: 285,
      dur: 0.42,
      f1Start: 620,
      f1End: 820,
      f2Start: 1340,
      f2End: 1760,
      gain: 0.095,
      wave: 'sawtooth',
      vibratoHz: 7,
      vibratoDepth: 6,
      delaySec: 0.08,
    });
    [523.25, 783.99, 1046.5, 1567.98].forEach((n, idx) => {
      this.playTone(n, 0.38, 'triangle', 0.062, undefined, idx * 0.04);
      this.playTone(n * 1.5, 0.32, 'sine', 0.032, undefined, idx * 0.04 + 0.02);
    });
  }

  public playIntroParryClash(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Heavy steel-on-steel blade parry clang + ringing metallic harmonics + shockwave thump
    this.playNoise(0.24, 5200, 'highpass', 0.11, 1400);
    this.playTone(138.59, 0.38, 'sine', 0.14, 48);
    this.playTone(1480, 0.52, 'triangle', 0.09, 1465);
    this.playTone(2217.46, 0.48, 'sine', 0.075, 2205);
    this.playTone(3135.96, 0.42, 'sine', 0.045, 3110, 0.01);
  }

  public playIntroHeroSlay(step: number): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    const scale = 1 + (step % 4) * 0.14;
    this.playNoise(0.22, 3200 * scale, 'bandpass', 0.09, 540);
    this.playTone(440 * scale, 0.14, 'sawtooth', 0.06, 160);
    this.playTone(880 * scale, 0.25, 'sine', 0.06, 1318.5 * scale, 0.025);
    this.playTone(196, 0.18, 'triangle', 0.065, 68, 0.03);
  }

  public playIntroHeroImpale(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Dash whoosh -> Visceral stomach blade stab -> Hero thrust yell + Demon agony shriek!
    this.playNoise(0.2, 3800, 'bandpass', 0.095, 760);
    this.playTone(130.81, 0.45, 'sine', 0.15, 42, 0.06);
    this.playTone(587.33, 0.3, 'sawtooth', 0.075, 195, 0.06);
    this.playCinematicFormantVoice({
      startFreq: 240,
      endFreq: 195,
      dur: 0.32,
      f1Start: 680,
      f1End: 520,
      f2Start: 1450,
      f2End: 1120,
      gain: 0.09,
      wave: 'sawtooth',
      delaySec: 0.05,
    });
    // Demon 1 gurgling stomach-impale roar
    this.playCinematicFormantVoice({
      startFreq: 165,
      endFreq: 58,
      dur: 0.92,
      f1Start: 580,
      f1End: 190,
      f2Start: 1220,
      f2End: 480,
      gain: 0.15,
      wave: 'sawtooth',
      vibratoHz: 28,
      vibratoDepth: 15,
      delaySec: 0.12,
    });
    [880, 1174.66, 1760].forEach((n, idx) => {
      this.playTone(n, 0.42, 'triangle', 0.052, undefined, 0.14 + idx * 0.045);
    });
  }

  public playIntroDemonCharge(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // 3 synchronized Demon war-cries + thunderous charge stomps
    [0, 0.14, 0.28].forEach((d, idx) => {
      this.playCinematicFormantVoice({
        startFreq: 112 - idx * 14,
        endFreq: 68 - idx * 8,
        dur: 0.72,
        f1Start: 460,
        f1End: 240,
        f2Start: 1050,
        f2End: 580,
        gain: 0.12,
        wave: 'sawtooth',
        vibratoHz: 21,
        vibratoDepth: 11,
        delaySec: d,
      });
    });
    this.playNoise(0.6, 850, 'lowpass', 0.09, 160);
  }

  public playIntroSkillK(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Stage 1: Hero Kael rises & yells while Aether singularity charges
    this.playTone(220, 0.56, 'sine', 0.085, 880);
    this.playCinematicFormantVoice({
      startFreq: 245,
      endFreq: 340,
      dur: 0.52,
      f1Start: 710,
      f1End: 880,
      f2Start: 1480,
      f2End: 1890,
      gain: 0.11,
      wave: 'sawtooth',
      vibratoHz: 8,
      vibratoDepth: 7,
      echoDelay: 0.24,
    });
    // Stage 2 (0.55s): Blinding Supernova Detonation + Wing Beams + Triple Judgment Lightning
    this.playNoise(0.85, 4800, 'bandpass', 0.12, 460, 0.54);
    this.playTone(98, 1.05, 'sine', 0.16, 32, 0.54);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, idx) => {
      this.playTone(n, 0.78, 'triangle', 0.068, undefined, 0.54 + idx * 0.035);
      this.playTone(n * 1.5, 0.68, 'sine', 0.035, undefined, 0.57 + idx * 0.035);
    });
  }

  public playIntroPortalOpen(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Abyssal fissure tear + menacing deep demon laugh/whisper echoing up from Hell
    this.playTone(62, 1.85, 'sine', 0.14, 34);
    this.playTone(92, 1.65, 'sawtooth', 0.075, 138, 0.08);
    this.playNoise(1.6, 860, 'bandpass', 0.095, 2100);
    [0.18, 0.44, 0.7].forEach((d, idx) => {
      this.playCinematicFormantVoice({
        startFreq: 86 - idx * 8,
        endFreq: 56 - idx * 6,
        dur: 0.24,
        f1Start: 410,
        f1End: 240,
        f2Start: 920,
        f2End: 520,
        gain: 0.11,
        wave: 'sawtooth',
        vibratoHz: 26,
        vibratoDepth: 12,
        delaySec: d,
      });
    });
  }

  public playIntroHandGrab(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    // Brutal ankle clamp + Kael shocked cry + sword scraping violently on stone!
    this.playNoise(0.24, 2400, 'bandpass', 0.11, 320);
    this.playTone(146.83, 0.45, 'sawtooth', 0.1, 44);
    this.playCinematicFormantVoice({
      startFreq: 310,
      endFreq: 180,
      dur: 0.48,
      f1Start: 760,
      f1End: 500,
      f2Start: 1580,
      f2End: 1020,
      gain: 0.1,
      wave: 'sawtooth',
      vibratoHz: 10,
      vibratoDepth: 10,
      delaySec: 0.06,
    });
    this.playNoise(0.95, 3400, 'highpass', 0.065, 920, 0.18);
  }

  public playIntroPortalImplode(): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    this.playNoise(0.55, 3800, 'lowpass', 0.11, 88);
    this.playTone(740, 0.48, 'sine', 0.1, 32);
    this.playTone(130.81, 0.65, 'triangle', 0.1, 29.14);
  }

  public playIntroTitleWord(word: 'shadow' | 'of' | 'aether'): void {
    if (this.muted) return;
    this.unlock();
    if (!this.ctx || this.ctx.state !== 'running') return;
    if (word === 'shadow') {
      this.playTone(65.41, 0.9, 'sine', 0.15, 30.87);
      this.playTone(110, 0.56, 'sawtooth', 0.08, 52);
      this.playNoise(0.45, 1500, 'lowpass', 0.095, 220);
    } else if (word === 'of') {
      this.playTone(392, 0.55, 'triangle', 0.07);
      this.playTone(783.99, 0.68, 'sine', 0.06, undefined, 0.03);
    } else {
      this.playTone(130.81, 1.05, 'sine', 0.1, 65.41);
      this.playNoise(0.55, 4200, 'highpass', 0.045, 1100);
      [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((n, idx) => {
        this.playTone(n, 0.98, 'triangle', 0.064, undefined, idx * 0.045);
        this.playTone(n * 1.5, 0.85, 'sine', 0.034, undefined, idx * 0.045 + 0.05);
      });
    }
  }
}

export const audio = new ChiptuneAudio();
