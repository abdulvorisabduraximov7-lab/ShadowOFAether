import { useCallback, useEffect, useRef, useState } from 'react';
import { SkipForward, Volume2, VolumeX } from 'lucide-react';
import { audio } from '../game/audio';
import { renderBoss25D } from '../game/bosses25d';
import { renderEnemy25D } from '../game/enemies25d';
import { renderBossOverlayHD, renderEnemyOverlayHD } from '../game/entityOverlays';
import {
  renderHero25DAfterimage,
  renderHeroKael25DBody,
  renderHeroKael25DFrontGauntlet,
} from '../game/hero25d';
import type { LanguageCode, TranslationBundle } from '../game/i18n';
import { render3DCrystalParticle, render3DFlameCore } from '../game/objects3d';
import { THEME_PALETTES } from '../game/sprites';
import type { HeroAnimState } from '../game/sprites';
import { renderSwordInWorldHD, renderSwordProjectileHD, renderSwordSwingTrailHD } from '../game/swordCanvas';
import { getSwordById } from '../game/swords';
import type { Boss, Enemy, EnemyKind, MagicFxInstance, Projectile } from '../game/types';
import { renderMagicFx25D } from '../game/vfx25d';
import { renderTileDepth25D } from '../game/world3d';
import { renderWorldBackground25D } from '../game/worldBg25d';

interface Phase2IntroCinematicProps {
  onComplete: () => void;
  equippedSwordId?: string;
  lang?: LanguageCode;
  t?: TranslationBundle;
}

const W = 480;
const H = 270;
const SCALE = 3;
const FLOOR_Y = 216;
const TOTAL_DURATION = 37.5;

interface P2Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

interface P2RiftWave {
  x: number;
  y: number;
  maxRx: number;
  life: number;
  maxLife: number;
  color: string;
  accent: string;
  lineWidth: number;
}

interface P2SlashArc {
  x: number;
  y: number;
  startAng: number;
  endAng: number;
  radius: number;
  thickness: number;
  life: number;
  maxLife: number;
  color: string;
  coreColor: string;
}

interface KaelGhost {
  x: number;
  y: number;
  facing: 1 | -1;
  life: number;
}

interface Intro2BannerCopy {
  skip: string;
  audioOn: string;
  audioOff: string;
  hellTitle: string;
  hellSub: string;
  bossTitle: string;
  bossSub: string;
  enterTitle: string;
  enterSub: string;
}

function getPhase2IntroCopy(lang: LanguageCode | undefined, t?: TranslationBundle): Intro2BannerCopy {
  if (lang === 'uz') {
    return {
      skip: 'O‘tkazish',
      audioOn: t?.audioOn ?? 'Ovoz Yoqiq',
      audioOff: t?.audioMuted ?? 'Ovoz O‘chiq',
      hellTitle: 'II FAZA · THE HELL · OLOVLI KRATER',
      hellSub: 'Arch-Demon Kaelni Jahannamning 1-dunyosiga uloqtirdi — Helllord Sovereign uyg‘ondi!',
      bossTitle: 'BRIMSTONE WARDEN · KRATER HUKMDORI',
      bossSub: 'Qizigan bazalt hukmdori bilan hal qiluvchi shiddatli jang!',
      enterTitle: 'JAHANNAM DARVOZASI OCHILDI',
      enterSub: '2-Faza dunyolari va qudratli iblis qilichlari seni kutmoqda!',
    };
  }
  if (lang === 'ru') {
    return {
      skip: 'Пропустить',
      audioOn: t?.audioOn ?? 'Звук Вкл',
      audioOff: t?.audioMuted ?? 'Звук Выкл',
      hellTitle: 'ФАЗА II · THE HELL · СЕРНАЯ КАЛЬДЕРА',
      hellSub: 'Архидемон швырнул Каэля в первый мир Ада — пробудился Helllord Sovereign!',
      bossTitle: 'СТРАЖ СЕРЫ · ПОВЕЛИТЕЛЬ КАЛЬДЕРЫ',
      bossSub: 'Ожесточённая решающая дуэль с владыкой расплавленного базальта!',
      enterTitle: 'ВРАТА АДА ПРОБУДИЛИСЬ',
      enterSub: 'Миры второй фазы и демонические клинки открыты!',
    };
  }
  if (lang === 'tr') {
    return {
      skip: 'Atla',
      audioOn: t?.audioOn ?? 'Ses Açık',
      audioOff: t?.audioMuted ?? 'Ses Kapalı',
      hellTitle: 'AŞAMA II · THE HELL · KÜKÜRT KRATERİ',
      hellSub: 'Baş Şeytan Kael’i Cehennem’in ilk diyarına fırlattı — Helllord Sovereign uyandı!',
      bossTitle: 'BRIMSTONE WARDEN · KRATER HÜKÜMDARI',
      bossSub: 'Erimiş bazalt lorduna karşı amansız hesaplaşma!',
      enterTitle: 'CEHENNEM KAPISI UYANDI',
      enterSub: '2. Aşama diyarları ve kadim iblis kılıçları açıldı!',
    };
  }
  return {
    skip: 'Skip',
    audioOn: t?.audioOn ?? 'Audio On',
    audioOff: t?.audioMuted ?? 'Audio Muted',
    hellTitle: 'PHASE II · THE HELL · BRIMSTONE CALDERA',
    hellSub: 'The Arch-Demon hurled Kael into Hell’s First Circle — Helllord Sovereign awakens!',
    bossTitle: 'BRIMSTONE WARDEN · CALDERA SOVEREIGN',
    bossSub: 'An all-out aerial & magma clash against the Lord of Molten Basalt!',
    enterTitle: 'HELL GATE AWAKENED',
    enterSub: 'Phase 2 Realms and supreme Demon blades now stand open!',
  };
}

function clamp01(v: number): number {
  if (!Number.isFinite(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * clamp01(t);
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function safeRadialGradient(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  r0: number,
  x1: number,
  y1: number,
  r1: number
): CanvasGradient {
  const sx0 = Number.isFinite(x0) ? x0 : 0;
  const sy0 = Number.isFinite(y0) ? y0 : 0;
  const sr0 = Number.isFinite(r0) ? Math.max(0.01, r0) : 0.01;
  const sx1 = Number.isFinite(x1) ? x1 : sx0;
  const sy1 = Number.isFinite(y1) ? y1 : sy0;
  const sr1 = Number.isFinite(r1) ? Math.max(sr0 + 0.5, r1) : sr0 + 1;
  return ctx.createRadialGradient(sx0, sy0, sr0, sx1, sy1, sr1);
}

function makeHellEnemy(id: number, kind: EnemyKind, x: number, facing: 1 | -1, isFlyer = false): Enemy {
  const w = kind === 'magma_flame_brute' || kind === 'dread_horn_knight' ? 16 : 14;
  const h = kind === 'magma_flame_brute' || kind === 'dread_horn_knight' ? 22 : 18;
  const y = isFlyer ? FLOOR_Y - 46 : FLOOR_Y - h;
  return {
    id,
    kind,
    x,
    y,
    w,
    h,
    vx: 0,
    vy: 0,
    baseX: x,
    baseY: y,
    facing,
    hp: 100,
    maxHp: 100,
    shieldHp: 0,
    maxShieldHp: 0,
    hurtTimer: 0,
    animTime: 0,
    animState: isFlyer ? 'fly' : 'idle',
    idlePauseTimer: 0,
    attackTimer: 0,
    deathTimer: 0.36,
    specialTimer: 0,
    specialState: 'patrol',
    patrolMinX: x - 40,
    patrolMaxX: x + 40,
    shootCooldown: 99,
    dead: false,
  };
}

function drawJaggedBolt(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: string,
  width: number,
  seed: number,
  segs = 8
): void {
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.max(1, Math.hypot(dx, dy));
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segs; i++) {
    const f = i / segs;
    const jit = Math.sin(seed * 19.7 + i * 11.3) * 9.5;
    ctx.lineTo(x1 + dx * f + nx * jit, y1 + dy * f + ny * jit);
  }
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.restore();
}

function drawArrivalRiftWithArchDemon(
  ctx: CanvasRenderingContext2D,
  portalX: number,
  portalY: number,
  rx: number,
  ry: number,
  demonVisible: boolean,
  emergeY: number,
  hurlProg: number,
  roaring: boolean,
  t: number
): void {
  if (!Number.isFinite(rx) || !Number.isFinite(ry) || rx <= 2 || ry <= 2) return;
  ctx.save();

  // Jagged obsidian-crimson Hell tear glow (angular polygon fracture instead of smooth closed circle)
  const auraGrad = safeRadialGradient(ctx, portalX, portalY, rx * 0.25, portalX, portalY, rx * 1.9);
  auraGrad.addColorStop(0, 'rgba(244, 63, 94, 0.56)');
  auraGrad.addColorStop(0.5, 'rgba(147, 51, 234, 0.34)');
  auraGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.moveTo(portalX - rx * 1.85, portalY);
  ctx.lineTo(portalX - rx * 0.85, portalY - ry * 1.5);
  ctx.lineTo(portalX, portalY - ry * 1.85);
  ctx.lineTo(portalX + rx * 0.95, portalY - ry * 1.45);
  ctx.lineTo(portalX + rx * 1.85, portalY);
  ctx.lineTo(portalX + rx * 0.9, portalY + ry * 1.55);
  ctx.lineTo(portalX, portalY + ry * 1.78);
  ctx.lineTo(portalX - rx * 0.95, portalY + ry * 1.45);
  ctx.closePath();
  ctx.fill();

  // Deep pitch-black jagged rift interior
  ctx.fillStyle = '#06010c';
  ctx.beginPath();
  const pts = 12;
  for (let i = 0; i < pts; i++) {
    const a = (i / pts) * Math.PI * 2;
    const jag = 0.86 + ((i % 2 === 0 ? 1 : -1) * 0.14 + Math.sin(t * 9 + i) * 0.05);
    const px = portalX + Math.cos(a) * rx * jag;
    const py = portalY + Math.sin(a) * ry * jag;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();

  // Broken swirling violet & crimson crescent arcs inside rift (open arcs, never closed rings)
  ctx.strokeStyle = '#9333ea';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.ellipse(portalX, portalY, rx * 0.82, ry * 0.82, t * 1.2, 0.25, Math.PI * 1.35);
  ctx.stroke();
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(portalX, portalY, rx * 0.62, ry * 0.62, -t * 1.6, Math.PI * 0.6, Math.PI * 1.7);
  ctx.stroke();

  if (demonVisible) {
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(portalX, portalY + 4, rx * 1.15, ry * 1.08, 0, 0, Math.PI);
    ctx.lineTo(portalX - rx * 2.5, portalY - 140);
    ctx.lineTo(portalX + rx * 2.5, portalY - 140);
    ctx.closePath();
    ctx.clip();

    const lx = portalX + 6;
    const ly = portalY + 6 + emergeY;
    const breath = Math.sin(t * 7.5) * 1.4;

    const wingBeat = Math.sin(t * 9.5) * 4;
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = '#090112';
      ctx.strokeStyle = side === -1 ? '#f43f5e' : '#a855f7';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(lx + side * 12, ly - 32 + breath);
      ctx.quadraticCurveTo(lx + side * 42, ly - 76 + wingBeat, lx + side * 56, ly - 48 + wingBeat * 0.6);
      ctx.lineTo(lx + side * 40, ly - 24);
      ctx.lineTo(lx + side * 15, ly + 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    const torsoGrad = ctx.createLinearGradient(lx - 22, ly - 42, lx + 22, ly + 18);
    torsoGrad.addColorStop(0, '#4a0626');
    torsoGrad.addColorStop(0.55, '#19031c');
    torsoGrad.addColorStop(1, '#040008');
    ctx.fillStyle = torsoGrad;
    ctx.beginPath();
    ctx.moveTo(lx - 23, ly - 42 + breath);
    ctx.lineTo(lx + 23, ly - 42 + breath);
    ctx.lineTo(lx + 17, ly + 24);
    ctx.lineTo(lx - 17, ly + 24);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    const cg = safeRadialGradient(ctx, lx, ly - 25 + breath, 1, lx, ly - 25 + breath, 14);
    cg.addColorStop(0, '#fde047');
    cg.addColorStop(0.45, 'rgba(249, 115, 22, 0.85)');
    cg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cg;
    ctx.fillRect(lx - 14, ly - 39 + breath, 28, 28);

    for (const side of [-1, 1] as const) {
      const px = lx + side * 21;
      const py = ly - 38 + breath;
      ctx.fillStyle = '#14031b';
      ctx.beginPath();
      ctx.arc(px, py, 9.5, Math.PI * 0.72, Math.PI * 2.28);
      ctx.fill();
      ctx.strokeStyle = side === -1 ? '#f43f5e' : '#c084fc';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.fillStyle = '#07010d';
      ctx.beginPath();
      ctx.moveTo(px - 3, py - 4);
      ctx.lineTo(px + side * 11, py - 20);
      ctx.lineTo(px + 4, py - 3);
      ctx.closePath();
      ctx.fill();
    }

    const hx = lx;
    const hy = ly - 50 + breath;
    ctx.fillStyle = '#22041b';
    ctx.beginPath();
    ctx.arc(hx, hy, 10.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#07010a';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    for (const hSide of [-1, 1] as const) {
      ctx.fillStyle = '#09010e';
      ctx.beginPath();
      ctx.moveTo(hx + hSide * 4, hy - 6);
      ctx.quadraticCurveTo(hx + hSide * 24, hy - 22, hx + hSide * 14, hy - 36);
      ctx.quadraticCurveTo(hx + hSide * 10, hy - 20, hx + hSide * 8, hy - 4);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 0.9;
      ctx.stroke();
    }

    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.moveTo(hx - 7, hy - 3);
    ctx.lineTo(hx - 1.5, hy - 0.5);
    ctx.lineTo(hx - 5.5, hy + 1);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx + 7, hy - 3);
    ctx.lineTo(hx + 1.5, hy - 0.5);
    ctx.lineTo(hx + 5.5, hy + 1);
    ctx.closePath();
    ctx.fill();

    if (roaring) {
      ctx.fillStyle = '#4c0519';
      ctx.beginPath();
      ctx.ellipse(hx, hy + 5.2, 5, 3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fb923c';
      for (let fIdx = -2; fIdx <= 2; fIdx++) {
        ctx.fillRect(hx + fIdx * 1.8 - 0.4, hy + 2.6, 0.85, 1.8);
        ctx.fillRect(hx + fIdx * 1.8 - 0.4, hy + 6.4, 0.8, 1.4);
      }
    }

    const armReachX = lx + lerp(16, 48, hurlProg);
    const armReachY = ly - 24 + lerp(-4, 24, hurlProg);
    ctx.strokeStyle = '#120319';
    ctx.lineWidth = 9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lx + 18, ly - 35 + breath);
    ctx.lineTo(armReachX, armReachY);
    ctx.stroke();
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.fillStyle = '#09010e';
    for (let c = -1; c <= 1; c++) {
      ctx.beginPath();
      ctx.moveTo(armReachX, armReachY + c * 2);
      ctx.lineTo(armReachX + 9, armReachY + c * 4 + 3);
      ctx.lineTo(armReachX + 2, armReachY + c * 2 + 2);
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  // Jagged front crimson lip around the Hell rift
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const jag = 0.86 + ((i % 2 === 0 ? 1 : -1) * 0.14 + Math.sin(t * 9 + i) * 0.05);
    const px = portalX + Math.cos(a) * rx * jag;
    const py = portalY + Math.sin(a) * ry * jag;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.stroke();

  if (Math.sin(t * 24) > 0.35) {
    drawJaggedBolt(ctx, portalX - rx * 0.8, portalY, portalX + rx * 0.75, portalY + ry * 0.4, '#c084fc', 1.3, Math.floor(t * 28), 6);
  }
  ctx.restore();
}

function drawExitHellPortal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number,
  t: number
): void {
  if (!Number.isFinite(scale) || scale <= 0.02) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  const halo = safeRadialGradient(ctx, 0, 0, 3, 0, 0, 30);
  halo.addColorStop(0, 'rgba(251, 146, 60, 0.72)');
  halo.addColorStop(0.55, 'rgba(225, 29, 72, 0.42)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-30, -30, 60, 60);

  // Carved Obsidian Volcanic Gate Pillars & Jagged Crown Arch
  ctx.fillStyle = '#1f0b12';
  ctx.strokeStyle = '#fb923c';
  ctx.lineWidth = 1.2;
  ctx.fillRect(-16, -22, 4.5, 42);
  ctx.strokeRect(-16, -22, 4.5, 42);
  ctx.fillRect(11.5, -22, 4.5, 42);
  ctx.strokeRect(11.5, -22, 4.5, 42);

  // Jagged Crown Archway
  ctx.fillStyle = '#14050b';
  ctx.beginPath();
  ctx.moveTo(-18, -22);
  ctx.lineTo(-8, -32);
  ctx.lineTo(0, -37);
  ctx.lineTo(8, -32);
  ctx.lineTo(18, -22);
  ctx.lineTo(11, -20);
  ctx.lineTo(-11, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Rotating diamond magma runic frame (zero closed circles!)
  ctx.save();
  ctx.rotate(t * 2.2);
  ctx.strokeStyle = '#fde047';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -18);
  ctx.lineTo(13, 0);
  ctx.lineTo(0, 18);
  ctx.lineTo(-13, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();

  // Inner volcanic magma tear diamond core
  ctx.fillStyle = '#be123c';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(9.5, -2);
  ctx.lineTo(8.5, 16);
  ctx.lineTo(-8.5, 16);
  ctx.lineTo(-9.5, -2);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fb923c';
  ctx.beginPath();
  ctx.moveTo(0, -11);
  ctx.lineTo(6, -1);
  ctx.lineTo(5, 12);
  ctx.lineTo(-5, 12);
  ctx.lineTo(-6, -1);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#fde047';
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.lineTo(2.8, 0);
  ctx.lineTo(2.2, 8);
  ctx.lineTo(-2.2, 8);
  ctx.lineTo(-2.8, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawAngularDemonWard(ctx: CanvasRenderingContext2D, cx: number, cy: number, t: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#f43f5e';
  ctx.lineWidth = 1.6;
  const pulse = 1 + Math.sin(t * 18) * 0.08;
  ctx.scale(pulse, pulse);
  ctx.beginPath();
  ctx.moveTo(-12, -10);
  ctx.lineTo(0, -18);
  ctx.lineTo(12, -10);
  ctx.lineTo(14, 4);
  ctx.lineTo(0, 14);
  ctx.lineTo(-14, 4);
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.72)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(-8, -7);
  ctx.lineTo(0, -13);
  ctx.lineTo(8, -7);
  ctx.lineTo(9.5, 3);
  ctx.lineTo(0, 10);
  ctx.lineTo(-9.5, 3);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function Phase2IntroCinematic({ onComplete, lang, t: translations }: Phase2IntroCinematicProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const doneRef = useRef(false);
  const [muted, setMuted] = useState(() => audio.isMuted());
  const [soundReady, setSoundReady] = useState(true);
  const [fadeOutOpacity, setFadeOutOpacity] = useState(0);
  const [bannerStage, setBannerStage] = useState<'none' | 'hell' | 'boss' | 'enter'>('none');

  const copy = getPhase2IntroCopy(lang, translations);

  const finishIntro = useCallback(() => {
    if (doneRef.current) return;
    doneRef.current = true;
    setFadeOutOpacity(1);
    window.setTimeout(() => {
      onComplete();
    }, 150);
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    try {
      audio.unlock();
      audio.playSfx('ui');
    } catch {
      // ignore audio lock error
    }
    finishIntro();
  }, [finishIntro]);

  const handleToggleAudio = useCallback(() => {
    try {
      audio.unlock();
      const nextMuted = audio.toggleMute();
      setMuted(nextMuted);
      setSoundReady(true);
      if (!nextMuted) {
        audio.playMusic('boss_p2');
      }
    } catch {
      // ignore audio errors
    }
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        handleSkip();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleSkip]);

  useEffect(() => {
    try {
      audio.unlock();
      audio.playMusic('boss_p2');
      setMuted(audio.isMuted());
    } catch {
      // ignore audio errors
    }
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const pal = THEME_PALETTES.hell_brimstone;
    // Always equip Demon #1 sword (Helllord Sovereign) in Intro 2
    const sword = getSwordById('demon_helllord_dominion') ?? getSwordById('demon_abyss_reaper')!;

    // Expanded Hell Demon Horde (8 monsters across all 3 combo stages)
    const horde: Array<
      Enemy & { emergeAt: number; killAt: number; spawnX: number; isFlyer: boolean }
    > = [
      { ...makeHellEnemy(1, 'crimson_wing_imp', 208, -1, true), emergeAt: 5.5, killAt: 7.45, spawnX: 208, isFlyer: true },
      { ...makeHellEnemy(2, 'hellfire_hound', 238, -1, false), emergeAt: 5.65, killAt: 7.75, spawnX: 238, isFlyer: false },
      { ...makeHellEnemy(3, 'rune_scythe_reaper', 274, -1, true), emergeAt: 5.85, killAt: 9.25, spawnX: 274, isFlyer: true },
      { ...makeHellEnemy(4, 'obsidian_gargoyle', 308, -1, true), emergeAt: 6.0, killAt: 9.55, spawnX: 308, isFlyer: true },
      { ...makeHellEnemy(5, 'twin_flame_warlock', 332, -1, false), emergeAt: 6.15, killAt: 9.85, spawnX: 332, isFlyer: false },
      { ...makeHellEnemy(6, 'flame_whip_knight', 352, -1, false), emergeAt: 6.3, killAt: 13.05, spawnX: 352, isFlyer: false },
      { ...makeHellEnemy(7, 'dread_horn_knight', 386, -1, false), emergeAt: 6.45, killAt: 13.28, spawnX: 386, isFlyer: false },
      { ...makeHellEnemy(8, 'magma_flame_brute', 420, -1, false), emergeAt: 6.6, killAt: 13.52, spawnX: 420, isFlyer: false },
    ];

    // Phase 2 World 1 Boss: Brimstone Warden
    const boss: Boss = {
      kind: 'brimstone_warden',
      name: 'Brimstone Warden',
      title: 'Lord of the Boiling Caldera',
      x: 342,
      y: -90,
      w: 32,
      h: 46,
      vx: 0,
      vy: 0,
      facing: -1,
      hp: 4800,
      maxHp: 4800,
      shieldHp: 0,
      maxShieldHp: 0,
      shieldRegenTimer: 0,
      phase: 1,
      phaseTriggered: false,
      state: 'idle',
      stateTimer: 0,
      hurtTimer: 0,
      animTime: 0,
      arenaMinX: 150,
      arenaMaxX: 432,
      arenaFloorY: FLOOR_Y,
      active: true,
      defeated: false,
      dying: false,
      deathTimer: 2.2,
      deathMaxTimer: 2.2,
      attackCycle: 0,
      pullTimer: 0,
      pullDir: 0,
      suctionTimer: 0,
      orbitTimer: 0,
      afterimages: [],
    };

    const particles: P2Particle[] = [];
    const riftWaves: P2RiftWave[] = [];
    const slashes: P2SlashArc[] = [];
    const ghosts: KaelGhost[] = [];
    const activeWaves: Projectile[] = [];
    const triggered = new Set<string>();

    let shakeMag = 0;
    let flashAmber = 0;
    let flashCrimson = 0;
    let lastTime = performance.now();
    const startTime = lastTime;
    let rafId = 0;

    const safeSfx = (fn: () => void) => {
      try {
        fn();
      } catch {
        // ignore audio errors
      }
    };

    const once = (key: string, fn: () => void) => {
      if (triggered.has(key)) return;
      triggered.add(key);
      fn();
    };

    const emitParticles = (
      x: number,
      y: number,
      count: number,
      color: string,
      speed = 110,
      gravity = 210,
      size = 2.4
    ) => {
      const cap = Math.max(0, 140 - particles.length);
      const n = Math.min(count, cap);
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = speed * (0.4 + Math.random() * 0.8);
        particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 28,
          gravity,
          life: 0.38 + Math.random() * 0.42,
          maxLife: 0.8,
          size: size * (0.7 + Math.random() * 0.65),
          color,
        });
      }
    };

    const emitRiftWave = (x: number, y: number, maxRx: number, color: string, accent = '#a855f7', lineWidth = 2.6, life = 0.44) => {
      if (riftWaves.length >= 24) riftWaves.shift();
      riftWaves.push({ x, y, maxRx, life, maxLife: life, color, accent, lineWidth });
    };

    const emitSlash = (
      x: number,
      y: number,
      startAng: number,
      endAng: number,
      radius: number,
      color: string,
      coreColor: string,
      thickness = 4.6
    ) => {
      slashes.push({ x, y, startAng, endAng, radius, thickness, life: 0.25, maxLife: 0.25, color, coreColor });
    };

    const launchDemonCompactSkill = (id: number, x: number, y: number, facing: 1 | -1, vy = 0, tint = '#e11d48', accent = '#f97316') => {
      activeWaves.push({
        id,
        fromPlayer: true,
        kind: 'crescent_wave',
        x,
        y,
        w: 21,
        h: 23,
        vx: facing * 340,
        vy,
        damage: 180,
        life: 0.56,
        pierce: 4,
        tint,
        accentTint: accent,
        swordAbility: 'demon_helllord_dominion',
        dead: false,
      });
    };

    const launchDemonColossalWave = (id: number, x: number, y: number, facing: 1 | -1) => {
      activeWaves.push({
        id,
        fromPlayer: true,
        kind: 'crescent_wave',
        x,
        y,
        w: 52,
        h: 68,
        vx: facing * 335,
        vy: 0,
        damage: 999,
        life: 0.92,
        pierce: 99,
        tint: '#be123c',
        accentTint: '#a855f7',
        swordAbility: 'demon_helllord_dominion',
        dead: false,
      });
    };

    const renderFrame = (now: number) => {
      if (doneRef.current) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      const t = Math.max(0, (now - startTime) / 1000);

      if (t >= TOTAL_DURATION) {
        finishIntro();
        return;
      }

      // Banner stages
      if (t >= 0.45 && t < 5.6) {
        setBannerStage((prev) => (prev !== 'hell' ? 'hell' : prev));
      } else if (t >= 16.0 && t < 31.8) {
        setBannerStage((prev) => (prev !== 'boss' ? 'boss' : prev));
      } else if (t >= 32.6 && t < 36.8) {
        setBannerStage((prev) => (prev !== 'enter' ? 'enter' : prev));
      } else {
        setBannerStage((prev) => (prev !== 'none' ? 'none' : prev));
      }

      // Ambient volcanic caldera embers (obsidian-orange / crimson)
      if (particles.length < 110 && Math.random() < 0.62) {
        particles.push({
          x: Math.random() * W,
          y: FLOOR_Y + Math.random() * 24,
          vx: (Math.random() - 0.5) * 18,
          vy: -26 - Math.random() * 34,
          gravity: -12,
          life: 0.9 + Math.random() * 0.7,
          maxLife: 1.6,
          size: 1.4 + Math.random() * 1.5,
          color: Math.random() < 0.55 ? '#fb923c' : '#e11d48',
        });
      }

      let heroX = 94;
      let heroY = 92;
      let heroFacing: 1 | -1 = 1;
      let heroState: HeroAnimState = 'fall';
      let heroSwing = false;
      let heroCombo: 0 | 1 | 2 = 0;
      let heroSlashProg = 0;
      let heroWard = false;
      let heroShadowStep = false;
      let bossHurtDelta = dt;

      if (boss.hurtTimer > 0) {
        boss.hurtTimer = Math.max(0, boss.hurtTimer - bossHurtDelta);
      }

      // =========================================================================
      // ACT 1: ARCH-DEMON HURLS KAEL & KAEL SUMMONS HELLLORD SOVEREIGN (0 - 5.8s)
      // =========================================================================
      if (t < 5.8) {
        once('act1_portal', () => {
          safeSfx(() => audio.playSfx('portalSeal'));
          shakeMag = 4.8;
          emitRiftWave(94, 92, 68, '#f43f5e', '#a855f7', 3.0, 0.55);
        });

        if (t < 2.05) {
          heroX = 110 + Math.sin(t * 14) * 2.5;
          heroY = 86 + Math.cos(t * 11) * 2;
          heroFacing = 1;
          heroState = 'hurt';
        } else if (t < 2.85) {
          const hp = (t - 2.05) / 0.8;
          once('act1_hurl', () => {
            safeSfx(() => {
              audio.playSfx('bossHellCrumble');
              audio.playSfx('swordSlash');
            });
            emitParticles(124, 86, 22, '#e11d48', 140, 160, 2.5);
            emitParticles(124, 86, 14, '#a855f7', 115, 120, 2.2);
            shakeMag = 5.8;
          });
          heroX = lerp(114, 122, hp);
          heroY = lerp(84, FLOOR_Y, hp * hp);
          heroFacing = 1;
          heroState = 'fall';
        } else if (t < 4.1) {
          once('act1_land', () => {
            safeSfx(() => {
              audio.playSfx('jump');
              audio.playSfx('enemyHit');
            });
            shakeMag = 7.0;
            flashAmber = 0.45;
            emitRiftWave(122, FLOOR_Y, 48, '#fb923c', '#e11d48', 3.0, 0.46);
            emitParticles(122, FLOOR_Y - 2, 26, '#fb923c', 155, 250, 2.6);
            emitParticles(122, FLOOR_Y - 2, 16, '#9f1239', 120, 230, 2.4);
          });
          heroX = 122;
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroState = t < 3.65 ? 'hurt' : 'idle';
        } else {
          once('act1_awakening', () => {
            safeSfx(() => audio.playSfx('aetherBurst'));
            flashCrimson = 0.36;
            shakeMag = 4.6;
            emitRiftWave(122, FLOOR_Y - 12, 42, '#e11d48', '#a855f7', 2.8, 0.44);
            emitParticles(122, FLOOR_Y - 14, 24, '#e11d48', 130, 120, 2.3);
            emitParticles(122, FLOOR_Y - 14, 16, '#a855f7', 115, 110, 2.1);
          });
          heroX = 122;
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroState = 'idle';
        }
      }

      // =========================================================================
      // ACT 2: HELL HORDE SLAUGHTER — 1ST & 2ND COMPACT SKILLS -> 3RD COLOSSAL WAVE (5.8s - 16.0s)
      // =========================================================================
      else if (t < 16.0) {
        if (t < 6.85) {
          once('act2_emerge', () => {
            safeSfx(() => audio.playSfx('bossHellCrumble'));
            shakeMag = 4.4;
            for (const e of horde) {
              emitRiftWave(e.spawnX + e.w / 2, FLOOR_Y, 22, '#e11d48', '#fb923c', 2.0, 0.4);
              emitParticles(e.spawnX + e.w / 2, FLOOR_Y - 4, 8, '#fb923c', 95, 190, 2.1);
            }
          });
          heroX = 122;
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroState = 'idle';
        } else if (t < 8.15) {
          // HIT 1: Shadow-Step Slash + Compact Demon Skill #1 slicing crimson_wing_imp & hellfire_hound!
          const sp = (t - 6.85) / 1.3;
          once('act2_hit1_swing', () => {
            safeSfx(() => {
              audio.playSfx('shadowStep');
              audio.playSwordSwing('demon', 'demon', 0);
            });
            launchDemonCompactSkill(901, 168, FLOOR_Y - 26, 1, -22, '#e11d48', '#fb923c');
          });
          heroX = lerp(122, 236, easeOutCubic(Math.min(1, sp * 1.25)));
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroShadowStep = sp < 0.35;
          heroState = 'sword_slash';
          heroSwing = true;
          heroCombo = 0;
          heroSlashProg = (sp * 1.8) % 1;
          if (ghosts.length < 18 && Math.random() < 0.65 && sp < 0.72) {
            ghosts.push({ x: heroX, y: heroY, facing: 1, life: 0.22 });
          }
          if (t >= 7.42) {
            once('act2_kill1', () => {
              safeSfx(() => audio.playSfx('enemyDefeat'));
              shakeMag = 4.8;
              flashAmber = 0.28;
              emitSlash(214, FLOOR_Y - 26, -1.3, 1.3, 28, '#fb923c', '#e11d48', 5.2);
              emitRiftWave(214, FLOOR_Y - 16, 30, '#e11d48', '#fb923c', 2.3, 0.36);
              emitParticles(214, FLOOR_Y - 22, 20, '#f97316', 145, 180, 2.4);
            });
          }
          if (t >= 7.72) {
            once('act2_kill2', () => {
              safeSfx(() => audio.playSfx('enemyDefeat'));
              shakeMag = 5.0;
              emitSlash(242, FLOOR_Y - 14, -1.1, 1.2, 30, '#e11d48', '#fb923c', 5.0);
              emitParticles(242, FLOOR_Y - 12, 22, '#f43f5e', 150, 200, 2.4);
            });
          }
        } else if (t < 10.35) {
          // HIT 2: Aerial Vault + Twin Compact Demon Skill #2 slicing rune_scythe_reaper, obsidian_gargoyle & twin_flame_warlock!
          const ap = (t - 8.15) / 2.2;
          once('act2_hit2_jump', () => {
            safeSfx(() => {
              audio.playSfx('doubleJump');
              audio.playSwordSwing('demon', 'demon', 1);
            });
            emitRiftWave(236, FLOOR_Y, 26, '#a855f7', '#e11d48', 2.2, 0.34);
          });
          if (ap >= 0.28) {
            once('act2_hit2_proj', () => {
              safeSfx(() => audio.playSwordSwing('demon', 'demon', 1));
              launchDemonCompactSkill(902, heroX + 14, heroY - 18, 1, 24, '#be123c', '#a855f7');
            });
          }
          heroX = lerp(236, 336, ap);
          heroY = FLOOR_Y - Math.sin(ap * Math.PI) * 76;
          heroFacing = 1;
          heroState = 'sword_slash';
          heroSwing = ap > 0.2 && ap < 0.88;
          heroCombo = 1;
          heroSlashProg = clamp01((ap - 0.2) / 0.62);
          if (ghosts.length < 18 && Math.random() < 0.6) {
            ghosts.push({ x: heroX, y: heroY, facing: 1, life: 0.22 });
          }
          if (t >= 9.22) {
            once('act2_kill3', () => {
              safeSfx(() => audio.playSfx('enemyDefeat'));
              shakeMag = 5.2;
              emitSlash(282, FLOOR_Y - 46, -1.6, 1.1, 32, '#f97316', '#e11d48', 5.2);
              emitParticles(282, FLOOR_Y - 46, 20, '#fb923c', 155, 160, 2.4);
            });
          }
          if (t >= 9.52) {
            once('act2_kill4', () => {
              safeSfx(() => audio.playSfx('enemyDefeat'));
              shakeMag = 5.4;
              flashCrimson = 0.3;
              emitSlash(314, FLOOR_Y - 44, -1.2, 1.4, 34, '#e11d48', '#a855f7', 5.4);
              emitParticles(314, FLOOR_Y - 44, 22, '#f43f5e', 165, 160, 2.4);
            });
          }
          if (t >= 9.82) {
            once('act2_kill5', () => {
              safeSfx(() => audio.playSfx('enemyDefeat'));
              shakeMag = 5.2;
              emitSlash(336, FLOOR_Y - 14, -1.4, 1.1, 30, '#fb923c', '#fde047', 5.0);
              emitParticles(336, FLOOR_Y - 12, 22, '#fb923c', 150, 175, 2.4);
            });
          }
        } else {
          // HIT 3 FINISHER: Steps back, coils dark abyssal fire, and unleashes COLOSSAL ~3m WAVE obliterating remaining 3 brutes!
          if (t < 11.25) {
            const rp = (t - 10.35) / 0.9;
            heroX = lerp(336, 228, easeInOutQuad(rp));
            heroY = FLOOR_Y;
            heroFacing = -1;
            heroState = 'run';
          } else if (t < 12.1) {
            // Dramatic charge anticipation before 3rd-hit wave
            heroX = 228;
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'cast';
            if (particles.length < 115 && Math.random() < 0.75) {
              emitParticles(238, FLOOR_Y - 16, 2, Math.random() < 0.5 ? '#e11d48' : '#a855f7', 55, -20, 2.0);
            }
          } else if (t < 14.3) {
            heroX = 228;
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'sword_slash';
            heroSwing = t < 12.75;
            heroCombo = 2;
            heroSlashProg = clamp01((t - 12.1) / 0.55);
            once('act2_colossal_wave', () => {
              safeSfx(() => {
                audio.playSfx('aetherBurst');
                audio.playSwordSwing('demon', 'demon', 2);
              });
              shakeMag = 7.4;
              flashCrimson = 0.45;
              emitRiftWave(244, FLOOR_Y - 18, 52, '#e11d48', '#a855f7', 3.2, 0.48);
              launchDemonColossalWave(903, 246, FLOOR_Y - 40, 1);
            });
            if (t >= 13.02) {
              once('act2_kill6', () => {
                safeSfx(() => audio.playSfx('enemyDefeat'));
                emitParticles(358, FLOOR_Y - 16, 20, '#fb923c', 165, 185, 2.5);
              });
            }
            if (t >= 13.25) {
              once('act2_kill7', () => {
                safeSfx(() => audio.playSfx('enemyDefeat'));
                shakeMag = 6.2;
                emitParticles(392, FLOOR_Y - 16, 24, '#e11d48', 175, 185, 2.6);
              });
            }
            if (t >= 13.48) {
              once('act2_kill8', () => {
                safeSfx(() => audio.playSfx('enemyDefeat'));
                shakeMag = 7.6;
                flashAmber = 0.48;
                emitRiftWave(426, FLOOR_Y - 14, 48, '#fb923c', '#e11d48', 3.0, 0.46);
                emitParticles(426, FLOOR_Y - 16, 28, '#f43f5e', 195, 180, 2.7);
              });
            }
          } else {
            heroX = 228;
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'idle';
          }
        }
      }

      // =========================================================================
      // ACT 3: EXTENDED 5-BEAT BOSS DUEL vs. BRIMSTONE WARDEN (16.0s - 32.5s)
      // =========================================================================
      else if (t < 32.5) {
        if (t < 17.8) {
          // Beat 1: Brimstone Warden plunges from orbit in volcanic fury!
          const bp = clamp01((t - 16.0) / 0.95);
          boss.y = lerp(-80, FLOOR_Y - boss.h, bp * bp);
          boss.x = 346;
          boss.facing = -1;
          boss.state = bp < 1 ? 'leap' : 'slam';
          if (bp >= 1) {
            once('act3_boss_land', () => {
              safeSfx(() => audio.playSfx('bossHellCrumble'));
              shakeMag = 8.4;
              flashCrimson = 0.42;
              emitRiftWave(362, FLOOR_Y, 72, '#fb923c', '#e11d48', 3.4, 0.52);
              emitParticles(362, FLOOR_Y - 4, 34, '#f97316', 185, 220, 2.8);
            });
          }
          heroX = lerp(228, 174, clamp01((t - 16.2) / 0.75));
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroState = t < 16.95 ? 'run' : 'idle';
        } else if (t < 21.3) {
          // Beat 2: Boss fires molten barrage -> Kael raises angular Demon Ward, Shadow-Steps & lands Combo 1 & 2!
          const b2 = (t - 17.8) / 3.5;
          boss.state = b2 < 0.42 ? 'barrage' : 'charge';
          boss.x = lerp(346, 298, easeInOutQuad(clamp01((b2 - 0.28) / 0.55)));
          boss.y = FLOOR_Y - boss.h;
          boss.facing = -1;

          if (b2 < 0.44) {
            heroX = lerp(174, 246, b2 / 0.44);
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroShadowStep = b2 > 0.14 && b2 < 0.42;
            heroWard = b2 <= 0.32;
            heroState = 'dash';
            if (ghosts.length < 18 && Math.random() < 0.65) {
              ghosts.push({ x: heroX, y: heroY, facing: 1, life: 0.22 });
            }
            once('act3_barrage', () => {
              safeSfx(() => {
                audio.playSfx('shadowStep');
                audio.playSfx('bossRoar');
              });
              activeWaves.push({
                id: 904,
                fromPlayer: false,
                kind: 'boss_wave',
                x: 325,
                y: FLOOR_Y - 26,
                w: 19,
                h: 24,
                vx: -215,
                vy: 0,
                damage: 30,
                life: 0.45,
                pierce: 1,
                tint: '#f97316',
                dead: false,
              });
            });
          } else if (b2 < 0.72) {
            once('act3_clash_hit1', () => {
              safeSfx(() => {
                audio.playSfx('shieldPulse');
                audio.playSwordSwing('demon', 'demon', 0);
                audio.playSfx('enemyHit');
              });
              boss.hurtTimer = 0.26;
              shakeMag = 6.2;
              flashAmber = 0.36;
              emitSlash(282, FLOOR_Y - 24, -1.5, 1.4, 34, '#e11d48', '#fb923c', 5.4);
              launchDemonCompactSkill(905, 256, FLOOR_Y - 24, 1, 0, '#e11d48', '#fb923c');
            });
            heroX = lerp(246, 266, clamp01((b2 - 0.44) / 0.25));
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'sword_slash';
            heroSwing = true;
            heroCombo = 0;
            heroSlashProg = clamp01((b2 - 0.44) / 0.26);
          } else {
            once('act3_clash_hit2', () => {
              safeSfx(() => {
                audio.playSwordSwing('demon', 'demon', 1);
                audio.playSfx('enemyHit');
              });
              boss.hurtTimer = 0.28;
              shakeMag = 6.8;
              flashCrimson = 0.38;
              emitSlash(290, FLOOR_Y - 22, 1.4, -1.6, 36, '#a855f7', '#e11d48', 5.6);
              emitParticles(296, FLOOR_Y - 22, 24, '#fb923c', 165, 170, 2.5);
              launchDemonCompactSkill(906, 272, FLOOR_Y - 22, 1, 0, '#be123c', '#a855f7');
            });
            heroX = lerp(266, 276, clamp01((b2 - 0.72) / 0.25));
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'sword_slash';
            heroSwing = true;
            heroCombo = 1;
            heroSlashProg = clamp01((b2 - 0.72) / 0.26);
          }
        } else if (t < 24.8) {
          // Beat 3: Boss Phase 2 Enraged Leap + Mid-Air Clash!
          const b3 = (t - 21.3) / 3.5;
          boss.phase = 2;
          boss.state = b3 < 0.46 ? 'leap' : 'slam';
          const bossArc = Math.sin(clamp01(b3 / 0.88) * Math.PI);
          boss.x = lerp(298, 338, b3);
          boss.y = FLOOR_Y - boss.h - bossArc * 74;
          boss.facing = -1;

          const heroArc = Math.sin(clamp01((b3 - 0.1) / 0.75) * Math.PI);
          heroX = lerp(276, 304, clamp01((b3 - 0.08) / 0.72));
          heroY = FLOOR_Y - heroArc * 74;
          heroFacing = 1;
          heroState = b3 > 0.22 && b3 < 0.86 ? 'sword_slash' : 'jump';
          heroSwing = b3 > 0.28 && b3 < 0.84;
          heroCombo = 1;
          heroSlashProg = clamp01((b3 - 0.28) / 0.5);
          if (ghosts.length < 18 && Math.random() < 0.6) {
            ghosts.push({ x: heroX, y: heroY, facing: 1, life: 0.22 });
          }

          once('act3_phase2_roar', () => {
            safeSfx(() => audio.playSfx('bossPhase2'));
            emitRiftWave(312, FLOOR_Y - 18, 56, '#f43f5e', '#a855f7', 3.2, 0.48);
          });
          if (b3 >= 0.44) {
            once('act3_air_clash', () => {
              safeSfx(() => {
                audio.playSfx('aetherBurst');
                audio.playSwordSwing('demon', 'demon', 1);
                audio.playSfx('enemyHit');
              });
              boss.hurtTimer = 0.34;
              shakeMag = 8.4;
              flashAmber = 0.52;
              emitSlash(316, FLOOR_Y - 76, -1.9, 1.5, 44, '#e11d48', '#fb923c', 6.2);
              emitRiftWave(322, FLOOR_Y - 74, 58, '#fb923c', '#a855f7', 3.2, 0.46);
              emitParticles(322, FLOOR_Y - 74, 32, '#f43f5e', 195, 140, 2.6);
            });
          }
        } else if (t < 28.4) {
          // Beat 4: Kael lands back, dashes clear, and unleashes 3rd-Hit Colossal Wave staggering the Boss!
          const b4 = (t - 24.8) / 3.6;
          boss.phase = 2;
          boss.state = b4 < 0.45 ? 'barrage' : 'idle';
          boss.x = lerp(338, 356, clamp01((b4 - 0.45) / 0.35));
          boss.y = FLOOR_Y - boss.h;
          boss.facing = -1;

          if (b4 < 0.34) {
            heroX = lerp(304, 206, easeOutCubic(b4 / 0.34));
            heroY = FLOOR_Y;
            heroFacing = -1;
            heroShadowStep = true;
            heroState = 'dash';
            if (ghosts.length < 18 && Math.random() < 0.65) {
              ghosts.push({ x: heroX, y: heroY, facing: -1, life: 0.22 });
            }
          } else if (b4 < 0.52) {
            heroX = 206;
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = 'cast';
          } else {
            heroX = 206;
            heroY = FLOOR_Y;
            heroFacing = 1;
            heroState = b4 < 0.78 ? 'sword_slash' : 'idle';
            heroSwing = b4 < 0.74;
            heroCombo = 2;
            heroSlashProg = clamp01((b4 - 0.52) / 0.22);
            once('act3_boss_colossal_wave', () => {
              safeSfx(() => {
                audio.playSfx('aetherBurst');
                audio.playSwordSwing('demon', 'demon', 2);
              });
              shakeMag = 7.8;
              flashCrimson = 0.46;
              emitRiftWave(222, FLOOR_Y - 22, 54, '#e11d48', '#a855f7', 3.4, 0.5);
              launchDemonColossalWave(907, 224, FLOOR_Y - 40, 1);
            });
            if (b4 >= 0.68) {
              once('act3_boss_stagger', () => {
                safeSfx(() => audio.playSfx('enemyHit'));
                boss.hurtTimer = 0.42;
                shakeMag = 8.8;
                flashAmber = 0.45;
                emitParticles(350, FLOOR_Y - 26, 30, '#e11d48', 180, 160, 2.6);
              });
            }
          }
        } else {
          // Beat 5: Hellfire Cataclysm Finisher -> Brimstone Warden Disintegration (28.4s - 32.5s)
          const b5 = (t - 28.4) / 4.1;
          heroX = lerp(206, 232, clamp01(b5 * 1.2));
          heroY = FLOOR_Y;
          heroFacing = 1;
          heroState = b5 < 0.35 ? 'cast' : 'idle';
          boss.x = 342;
          boss.y = FLOOR_Y - boss.h;
          boss.dying = true;
          const maxDeath = boss.deathMaxTimer ?? 2.4;
          boss.deathTimer = Math.max(0, Math.min(maxDeath, maxDeath - (t - 28.9)));
          boss.defeated = t >= 31.35;

          once('act3_finisher', () => {
            safeSfx(() => {
              audio.playSfx('aetherBurst');
              audio.playSfx('bossHellCrumble');
            });
            shakeMag = 9.0;
            flashCrimson = 0.52;
          });
          if (b5 > 0.12 && b5 < 0.72 && particles.length < 120 && Math.random() < 0.68) {
            emitParticles(
              boss.x + Math.random() * boss.w,
              boss.y + Math.random() * boss.h,
              2,
              Math.random() < 0.5 ? '#fb923c' : '#e11d48',
              125,
              150,
              2.5
            );
          }
          if (t >= 31.32) {
            once('act3_boss_defeat', () => {
              safeSfx(() => {
                audio.playSfx('bossHellDefeat');
                audio.playSfx('portalSeal');
              });
              shakeMag = 9.5;
              flashAmber = 0.62;
              emitRiftWave(358, FLOOR_Y - 14, 82, '#fb923c', '#e11d48', 3.6, 0.58);
              emitParticles(358, FLOOR_Y - 22, 36, '#f97316', 210, 165, 2.8);
              emitParticles(358, FLOOR_Y - 22, 22, '#fde047', 175, 140, 2.4);
            });
          }
        }
      }

      // =========================================================================
      // ACT 4: HELL GATE AWAKENS & KAEL STEPS INTO PHASE 2 (32.5s - 37.5s)
      // =========================================================================
      else {
        boss.defeated = true;
        boss.dying = false;
        const p4 = (t - 32.5) / 5.0;
        once('act4_portal_open', () => {
          safeSfx(() => {
            audio.playOwnerGiftFanfare();
            audio.playSfx('portalSeal');
          });
          emitRiftWave(404, FLOOR_Y - 22, 58, '#fb923c', '#e11d48', 3.0, 0.52);
        });
        heroX = lerp(232, 404, easeInOutQuad(clamp01(p4 / 0.72)));
        heroY = FLOOR_Y;
        heroFacing = 1;
        heroState = p4 < 0.52 ? 'run' : p4 < 0.72 ? 'dash' : 'idle';
        heroShadowStep = p4 >= 0.52 && p4 < 0.72;
        if (ghosts.length < 16 && p4 >= 0.52 && p4 < 0.72 && Math.random() < 0.65) {
          ghosts.push({ x: heroX, y: heroY, facing: 1, life: 0.22 });
        }
        if (p4 >= 0.72) {
          once('act4_portal_enter', () => {
            safeSfx(() => audio.playSfx('portalSeal'));
            flashAmber = 0.55;
            emitRiftWave(404, FLOOR_Y - 22, 64, '#fb923c', '#fde047', 3.2, 0.48);
            emitParticles(404, FLOOR_Y - 22, 32, '#fde047', 165, 120, 2.5);
          });
        }
      }

      // Update transient VFX
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        p.vy += p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }
      for (let i = riftWaves.length - 1; i >= 0; i--) {
        riftWaves[i].life -= dt;
        if (riftWaves[i].life <= 0) riftWaves.splice(i, 1);
      }
      for (let i = slashes.length - 1; i >= 0; i--) {
        slashes[i].life -= dt;
        if (slashes[i].life <= 0) slashes.splice(i, 1);
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        ghosts[i].life -= dt;
        if (ghosts[i].life <= 0) ghosts.splice(i, 1);
      }
      for (let i = activeWaves.length - 1; i >= 0; i--) {
        const pr = activeWaves[i];
        pr.life -= dt;
        pr.x += pr.vx * dt;
        pr.y += pr.vy * dt;
        if (pr.life <= 0 || pr.x > W + 70 || pr.x < -70) {
          activeWaves.splice(i, 1);
        }
      }

      shakeMag = Math.max(0, shakeMag - dt * 14);
      flashAmber = Math.max(0, flashAmber - dt * 2.2);
      flashCrimson = Math.max(0, flashCrimson - dt * 2.1);

      // =========================================================================
      // RENDER PIPELINE (3x HD -> 1440x810 Smooth 60FPS)
      // =========================================================================
      ctx.save();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);

      const sx = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag * 1.4 : 0;
      const sy = shakeMag > 0.1 ? (Math.random() - 0.5) * shakeMag * 1.1 : 0;
      const isZoomMoment = (t >= 12.0 && t <= 13.6) || (t >= 28.4 && t <= 30.0);
      const zoom = isZoomMoment ? 1.07 : 1.0;
      ctx.translate(W / 2 + sx, H / 2 + sy);
      ctx.scale(zoom, zoom);
      ctx.translate(-W / 2, -H / 2);

      // 1. Sky + Real Phase 2 Brimstone Background (ZERO white buildings!)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, H);
      skyGrad.addColorStop(0, pal.skyTop);
      skyGrad.addColorStop(0.55, pal.skyMid);
      skyGrad.addColorStop(1, pal.skyBottom);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(-30, -30, W + 60, H + 60);

      const camParallaxX = Math.max(0, (heroX - 160) * 0.2 + t * 14);
      renderWorldBackground25D(ctx, 'hell_brimstone', pal, camParallaxX, 0, t, W, H);

      // 2. Volcanic Basalt Arena Floor + Glowing Magma Fissures
      for (let tx = -16; tx < W + 16; tx += 16) {
        renderTileDepth25D(
          ctx,
          tx,
          FLOOR_Y,
          16,
          16,
          'hell_brimstone',
          { topOpen: true, botOpen: false, leftOpen: false, rightOpen: false },
          true
        );
        ctx.fillStyle = pal.tileBodyDark;
        ctx.fillRect(tx, FLOOR_Y, 16, H - FLOOR_Y + 20);
        ctx.fillStyle = pal.tileBody;
        ctx.fillRect(tx + 1, FLOOR_Y + 2, 14, 10);
        ctx.fillStyle = pal.tileTopBase;
        ctx.fillRect(tx, FLOOR_Y, 16, 3.2);
        ctx.fillStyle = '#fb923c';
        ctx.fillRect(tx + 2, FLOOR_Y, 12, 1.1);
        if (Math.abs(tx) % 48 === 0) {
          ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(tx + 4, FLOOR_Y + 4);
          ctx.lineTo(tx + 9, FLOOR_Y + 13);
          ctx.lineTo(tx + 6, FLOOR_Y + 24);
          ctx.stroke();
        }
      }

      // Volcanic caldera braziers framing arena
      for (const bx of [54, 168, 442]) {
        ctx.fillStyle = '#1f0b12';
        ctx.fillRect(bx - 5, FLOOR_Y - 18, 10, 18);
        ctx.fillStyle = '#7c2d12';
        ctx.fillRect(bx - 7, FLOOR_Y - 20, 14, 4);
        render3DFlameCore(ctx, bx, FLOOR_Y - 24, 5.2, t + bx * 0.1, '#ea580c', '#fde047', true);
      }

      // 3. Act 1 Giant Arch-Demon + Closing Hell Arrival Rift
      if (t < 5.5) {
        const openRatio = t < 0.65 ? easeOutCubic(t / 0.65) : t > 4.6 ? 1 - clamp01((t - 4.6) / 0.9) : 1;
        const emergeY = t < 0.75 ? lerp(32, 0, t / 0.75) : t > 4.0 ? lerp(0, 44, (t - 4.0) / 0.95) : 0;
        const hurlProg = clamp01((t - 1.85) / 0.5);
        drawArrivalRiftWithArchDemon(
          ctx,
          96,
          94,
          44 * openRatio,
          28 * openRatio,
          t >= 0.25 && t <= 4.75,
          emergeY,
          hurlProg,
          t >= 2.25 && t <= 4.3,
          t
        );
      }

      // 4. Act 4 Exit Hell Gate (behind Boss & Hero)
      if (t >= 32.5) {
        const pScale = clamp01((t - 32.5) / 0.7);
        const exitCollapse = t >= 36.2 ? Math.max(0, 1 - (t - 36.2) / 0.8) : 1;
        drawExitHellPortal(ctx, 404, FLOOR_Y - 22, pScale * exitCollapse, t);
      }

      // 5. Phase 2 Hell Demon Horde
      for (const e of horde) {
        if (t < e.emergeAt) continue;
        if (t >= e.killAt + 0.38) continue;

        const emP = clamp01((t - e.emergeAt) / 0.35);
        const isDying = t >= e.killAt;
        e.animState = isDying ? 'death' : e.isFlyer ? 'fly' : 'attack';
        e.deathTimer = isDying ? Math.max(0, 0.36 - (t - e.killAt)) : 0.36;
        e.hurtTimer = isDying ? 0.15 : 0;
        e.animTime = t * 1.4;
        if (!isDying) {
          const approach = clamp01((t - (e.emergeAt + 0.4)) / 3.4);
          e.x = e.spawnX - approach * 15 + Math.sin(t * 4 + e.id) * 2.2;
        }

        ctx.save();
        ctx.globalAlpha = emP;
        renderEnemy25D(ctx, e, t, true);
        renderEnemyOverlayHD(ctx, e, t, true);
        ctx.restore();
      }

      // 6. Brimstone Warden Boss
      if (t >= 16.0 && !boss.defeated) {
        boss.animTime = t;
        renderBoss25D(ctx, boss, t, heroX, heroY - 12, true);
        renderBossOverlayHD(ctx, boss, t, heroX, heroY - 12, true);
        if (t >= 22.8 && t <= 23.4) {
          drawJaggedBolt(ctx, heroX + 12, heroY - 20, boss.x + 8, boss.y + 18, '#fb923c', 1.6, Math.floor(t * 30), 7);
        }
      }

      // 7. Hero Kael Afterimages, Body & Demon Sword (Helllord Sovereign)
      for (const g of ghosts) {
        renderHero25DAfterimage(ctx, g.x - 7, g.y - 24, 14, 24, g.facing, g.life / 0.22);
      }

      const heroVisible = t < 36.15;
      if (heroVisible) {
        const isDashing = heroShadowStep || heroState === 'dash';
        const heroVx = heroState === 'run' ? heroFacing * 130 : isDashing ? heroFacing * 240 : 0;
        const heroVy = heroY < FLOOR_Y - 1 ? -90 : 0;
        if (heroWard) {
          drawAngularDemonWard(ctx, heroX, heroY - 12, t);
        }
        const grip = renderHeroKael25DBody(ctx, {
          footX: heroX,
          footY: heroY,
          facing: heroFacing,
          vx: heroVx,
          vy: heroVy,
          squashX: 1,
          squashY: 1,
          animState: heroState,
          animTime: t,
          worldTime: t,
          slashProg: heroSlashProg,
          castProg: heroState === 'cast' ? clamp01((t - 28.4) / 0.65) : 0,
          comboStep: heroCombo,
          attacking: heroSwing,
          swordColor: sword.glowColor,
          accentColor: '#f43f5e',
          hurtTimer: t >= 2.85 && t < 3.65 ? 0.2 : 0,
        });

        renderSwordInWorldHD(
          ctx,
          sword,
          grip.handX,
          grip.handY,
          grip.swordAngle,
          t,
          heroSwing,
          heroFacing
        );
        renderHeroKael25DFrontGauntlet(ctx, grip, heroFacing, 0, t);

        if (heroSwing) {
          renderSwordSwingTrailHD(ctx, sword, heroX, heroY - 13, heroFacing, heroSlashProg, heroCombo);
        }
      }

      // 8. Act 3 Finisher Hellfire Cataclysm (ZERO white!)
      if (t >= 28.4 && t < 29.85) {
        const bp = t - 28.4;
        const cFx: MagicFxInstance = {
          id: 501,
          kind: 'cataclysm_core',
          x: heroX + 18,
          y: FLOOR_Y - 14,
          w: 118,
          h: 118,
          facing: 1,
          elapsed: bp,
          duration: 1.45,
          frameCount: 6,
        };
        renderMagicFx25D(ctx, cFx, t, true);
        const wFx: MagicFxInstance = {
          id: 502,
          kind: 'cataclysm_wing_beam',
          x: heroX + 14,
          y: FLOOR_Y - 14,
          w: 175,
          h: 54,
          facing: 1,
          elapsed: bp,
          duration: 1.45,
          frameCount: 6,
        };
        renderMagicFx25D(ctx, wFx, t, true);
      }

      // 9. Compact Demon Skills & Colossal ~3m Dark Rift Waves + Boss Projectiles
      for (const pr of activeWaves) {
        renderSwordProjectileHD(ctx, pr, t);
      }

      // 10. Jagged Angular Rift Shockwaves (zero circular rings!), Slash Arcs & Volcanic Shards
      for (const rw of riftWaves) {
        const p = clamp01(1 - rw.life / rw.maxLife);
        const rx = 5 + rw.maxRx * p;
        const ry = rx * 0.34;
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = rw.color;
        ctx.lineWidth = rw.lineWidth * (1 - p * 0.55);
        ctx.beginPath();
        ctx.moveTo(rw.x - rx, rw.y);
        ctx.lineTo(rw.x - rx * 0.52, rw.y - ry * 0.95);
        ctx.lineTo(rw.x, rw.y - ry * 1.12);
        ctx.lineTo(rw.x + rx * 0.52, rw.y - ry * 0.95);
        ctx.lineTo(rw.x + rx, rw.y);
        ctx.lineTo(rw.x + rx * 0.48, rw.y + ry * 0.9);
        ctx.lineTo(rw.x, rw.y + ry * 1.05);
        ctx.lineTo(rw.x - rx * 0.48, rw.y + ry * 0.9);
        ctx.closePath();
        ctx.stroke();

        ctx.strokeStyle = rw.accent;
        ctx.lineWidth = rw.lineWidth * 0.45;
        ctx.stroke();
        ctx.restore();
      }

      for (const sl of slashes) {
        const p = clamp01(1 - sl.life / sl.maxLife);
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.strokeStyle = sl.color;
        ctx.lineWidth = sl.thickness;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.arc(sl.x, sl.y, sl.radius * (0.85 + p * 0.25), sl.startAng, sl.endAng);
        ctx.stroke();
        ctx.strokeStyle = sl.coreColor;
        ctx.lineWidth = sl.thickness * 0.45;
        ctx.stroke();
        ctx.restore();
      }

      for (const pt of particles) {
        const alpha = clamp01(pt.life / 0.45);
        ctx.save();
        ctx.globalAlpha = alpha;
        render3DCrystalParticle(ctx, pt.x, pt.y, pt.size, t * 2.5, pt.vx, pt.color, true);
        ctx.restore();
      }

      if (flashAmber > 0.01) {
        ctx.fillStyle = `rgba(251, 146, 60, ${flashAmber * 0.34})`;
        ctx.fillRect(-40, -40, W + 80, H + 80);
      }
      if (flashCrimson > 0.01) {
        ctx.fillStyle = `rgba(225, 29, 72, ${flashCrimson * 0.38})`;
        ctx.fillRect(-40, -40, W + 80, H + 80);
      }

      ctx.restore();

      // Letterbox cinema bars & smooth end fade
      ctx.save();
      ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
      ctx.fillStyle = '#040107';
      ctx.fillRect(0, 0, W, 13);
      ctx.fillRect(0, H - 13, W, 13);
      if (t >= TOTAL_DURATION - 0.75) {
        const dp = clamp01((t - (TOTAL_DURATION - 0.75)) / 0.75);
        ctx.fillStyle = `rgba(4, 1, 7, ${dp})`;
        ctx.fillRect(0, 0, W, H);
      }
      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [finishIntro]);

  return (
    <div
      className="fixed inset-0 z-50 bg-[#040107] overflow-hidden select-none"
      style={{
        opacity: 1 - fadeOutOpacity,
        transition: 'opacity 150ms linear',
      }}
    >
      <canvas
        ref={canvasRef}
        width={W * SCALE}
        height={H * SCALE}
        className="fixed inset-0 w-full h-full object-cover block"
      />

      <button
        type="button"
        onClick={handleToggleAudio}
        aria-label={muted ? copy.audioOff : copy.audioOn}
        className="fixed top-3 left-3 sm:top-4 sm:left-4 z-30 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-orange-400/30 bg-slate-950/75 backdrop-blur-sm text-[11px] font-medium text-orange-100 hover:border-orange-400/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {muted || !soundReady ? (
          <VolumeX className="w-3.5 h-3.5 text-amber-300" />
        ) : (
          <Volume2 className="w-3.5 h-3.5 text-orange-300" />
        )}
        <span className="hidden sm:inline">{muted ? copy.audioOff : copy.audioOn}</span>
      </button>

      <button
        type="button"
        data-intro-skip="true"
        onClick={handleSkip}
        aria-label={copy.skip}
        className="fixed top-3 right-3 sm:top-4 sm:right-4 z-30 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg border border-rose-400/35 bg-slate-950/75 backdrop-blur-sm text-[11px] font-semibold tracking-wider uppercase text-orange-100 hover:border-amber-300/70 transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        <span>{copy.skip}</span>
        <SkipForward className="w-3.5 h-3.5 text-amber-300" />
      </button>

      {bannerStage !== 'none' && (
        <div className="pointer-events-none fixed inset-x-0 bottom-7 sm:bottom-9 z-20 flex flex-col items-center px-4 text-center animate-modal-reveal">
          <div className="px-5 py-2 rounded-xl border border-orange-500/40 bg-[#0d0208]/85 backdrop-blur-sm shadow-[0_0_28px_rgba(225,29,72,0.45)] max-w-xl">
            <div className="font-display text-xs sm:text-sm font-extrabold tracking-[0.22em] uppercase text-amber-300">
              {bannerStage === 'hell'
                ? copy.hellTitle
                : bannerStage === 'boss'
                ? copy.bossTitle
                : copy.enterTitle}
            </div>
            <div className="text-[11px] text-orange-200/85 mt-0.5">
              {bannerStage === 'hell'
                ? copy.hellSub
                : bannerStage === 'boss'
                ? copy.bossSub
                : copy.enterSub}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
