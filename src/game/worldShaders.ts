import type { ThemePalette } from './sprites';
import type { WorldTheme } from './types';

export interface PhaseShaderProfile {
  primaryGlow: string;
  secondaryGlow: string;
  accentRim: string;
  specHighlight: string;
  mistTop: string;
  mistBottom: string;
  vignetteEdge: string;
  godRayColorA: string;
  godRayColorB: string;
  platformPulseA: string;
  platformPulseB: string;
  heatHazeColor: string;
  isHell: boolean;
  shaderStyle: 'canopy' | 'solar' | 'crystal' | 'blood_storm' | 'alchemy' | 'chrono' | 'plague' | 'ocean_storm' | 'celestial' | 'hell_magma' | 'hell_void' | 'hell_crimson' | 'hell_forge' | 'hell_obsidian';
}

export function getPhaseShaderProfile(theme: WorldTheme, phase: 1 | 2): PhaseShaderProfile {
  const isHell = phase === 2 || theme.startsWith('hell_');
  if (isHell) {
    switch (theme) {
      case 'hell_void':
      case 'hell_nightmare':
        return {
          primaryGlow: '#c084fc',
          secondaryGlow: '#e879f9',
          accentRim: '#f43f5e',
          specHighlight: '#f0abfc',
          mistTop: 'rgba(139, 92, 246, 0)',
          mistBottom: 'rgba(107, 33, 168, 0.32)',
          vignetteEdge: 'rgba(6, 1, 14, 0.54)',
          godRayColorA: 'rgba(192, 132, 252, 0.11)',
          godRayColorB: 'rgba(244, 63, 94, 0.08)',
          platformPulseA: 'rgba(216, 180, 254, 0.65)',
          platformPulseB: 'rgba(244, 63, 94, 0.5)',
          heatHazeColor: 'rgba(168, 85, 247, 0.16)',
          isHell: true,
          shaderStyle: 'hell_void',
        };
      case 'hell_crimson':
      case 'hell_throne':
        return {
          primaryGlow: '#f43f5e',
          secondaryGlow: '#fbbf24',
          accentRim: '#e11d48',
          specHighlight: '#fde047',
          mistTop: 'rgba(190, 18, 60, 0)',
          mistBottom: 'rgba(159, 18, 57, 0.34)',
          vignetteEdge: 'rgba(9, 1, 5, 0.54)',
          godRayColorA: 'rgba(244, 63, 94, 0.12)',
          godRayColorB: 'rgba(251, 191, 36, 0.09)',
          platformPulseA: 'rgba(253, 224, 71, 0.62)',
          platformPulseB: 'rgba(244, 63, 94, 0.65)',
          heatHazeColor: 'rgba(225, 29, 72, 0.18)',
          isHell: true,
          shaderStyle: 'hell_crimson',
        };
      case 'hell_obsidian':
        return {
          primaryGlow: '#2dd4bf',
          secondaryGlow: '#f43f5e',
          accentRim: '#5eead4',
          specHighlight: '#5eead4',
          mistTop: 'rgba(20, 184, 166, 0)',
          mistBottom: 'rgba(19, 78, 74, 0.34)',
          vignetteEdge: 'rgba(2, 6, 10, 0.56)',
          godRayColorA: 'rgba(45, 212, 191, 0.1)',
          godRayColorB: 'rgba(244, 63, 94, 0.09)',
          platformPulseA: 'rgba(94, 234, 212, 0.68)',
          platformPulseB: 'rgba(244, 63, 94, 0.58)',
          heatHazeColor: 'rgba(45, 212, 191, 0.14)',
          isHell: true,
          shaderStyle: 'hell_obsidian',
        };
      case 'hell_chains':
      case 'hell_forge':
        return {
          primaryGlow: '#f59e0b',
          secondaryGlow: '#ea580c',
          accentRim: '#fde047',
          specHighlight: '#fbbf24',
          mistTop: 'rgba(217, 119, 6, 0)',
          mistBottom: 'rgba(124, 45, 18, 0.36)',
          vignetteEdge: 'rgba(8, 5, 3, 0.54)',
          godRayColorA: 'rgba(251, 191, 36, 0.11)',
          godRayColorB: 'rgba(234, 88, 12, 0.09)',
          platformPulseA: 'rgba(253, 224, 71, 0.65)',
          platformPulseB: 'rgba(249, 115, 22, 0.6)',
          heatHazeColor: 'rgba(245, 158, 11, 0.16)',
          isHell: true,
          shaderStyle: 'hell_forge',
        };
      default:
        // hell_brimstone, hell_ash, hell_magma, hell_inferno
        return {
          primaryGlow: '#f97316',
          secondaryGlow: '#fde047',
          accentRim: '#dc2626',
          specHighlight: '#fde047',
          mistTop: 'rgba(234, 88, 12, 0)',
          mistBottom: 'rgba(153, 27, 27, 0.36)',
          vignetteEdge: 'rgba(10, 2, 2, 0.54)',
          godRayColorA: 'rgba(251, 146, 60, 0.12)',
          godRayColorB: 'rgba(253, 224, 71, 0.09)',
          platformPulseA: 'rgba(253, 224, 71, 0.7)',
          platformPulseB: 'rgba(249, 115, 22, 0.64)',
          heatHazeColor: 'rgba(249, 115, 22, 0.18)',
          isHell: true,
          shaderStyle: 'hell_magma',
        };
    }
  }

  switch (theme) {
    case 'forest':
    case 'yggdrasil':
      return {
        primaryGlow: '#34d399',
        secondaryGlow: theme === 'yggdrasil' ? '#c084fc' : '#bef264',
        accentRim: '#6ee7b7',
        specHighlight: '#ecfdf5',
        mistTop: 'rgba(16, 185, 129, 0)',
        mistBottom: theme === 'yggdrasil' ? 'rgba(88, 28, 135, 0.22)' : 'rgba(6, 78, 59, 0.26)',
        vignetteEdge: 'rgba(4, 15, 16, 0.34)',
        godRayColorA: 'rgba(167, 243, 208, 0.12)',
        godRayColorB: theme === 'yggdrasil' ? 'rgba(192, 132, 252, 0.09)' : 'rgba(190, 242, 100, 0.08)',
        platformPulseA: 'rgba(110, 231, 183, 0.6)',
        platformPulseB: theme === 'yggdrasil' ? 'rgba(216, 180, 254, 0.5)' : 'rgba(190, 242, 100, 0.48)',
        heatHazeColor: 'rgba(52, 211, 153, 0.1)',
        isHell: false,
        shaderStyle: 'canopy',
      };
    case 'ruins':
    case 'sanctum':
      return {
        primaryGlow: '#fbbf24',
        secondaryGlow: theme === 'sanctum' ? '#2dd4bf' : '#fb923c',
        accentRim: '#fef08a',
        specHighlight: '#fefce8',
        mistTop: 'rgba(245, 158, 11, 0)',
        mistBottom: 'rgba(120, 53, 15, 0.28)',
        vignetteEdge: 'rgba(18, 8, 6, 0.34)',
        godRayColorA: 'rgba(254, 240, 138, 0.14)',
        godRayColorB: theme === 'sanctum' ? 'rgba(45, 212, 191, 0.09)' : 'rgba(251, 146, 60, 0.1)',
        platformPulseA: 'rgba(254, 240, 138, 0.68)',
        platformPulseB: theme === 'sanctum' ? 'rgba(45, 212, 191, 0.56)' : 'rgba(245, 158, 11, 0.5)',
        heatHazeColor: 'rgba(251, 191, 36, 0.13)',
        isHell: false,
        shaderStyle: 'solar',
      };
    case 'caves':
      return {
        primaryGlow: '#38bdf8',
        secondaryGlow: '#c084fc',
        accentRim: '#bae6fd',
        specHighlight: '#e0f2fe',
        mistTop: 'rgba(56, 189, 248, 0)',
        mistBottom: 'rgba(49, 46, 129, 0.28)',
        vignetteEdge: 'rgba(5, 6, 18, 0.42)',
        godRayColorA: 'rgba(125, 211, 252, 0.12)',
        godRayColorB: 'rgba(192, 132, 252, 0.1)',
        platformPulseA: 'rgba(125, 211, 252, 0.68)',
        platformPulseB: 'rgba(192, 132, 252, 0.58)',
        heatHazeColor: 'rgba(56, 189, 248, 0.1)',
        isHell: false,
        shaderStyle: 'crystal',
      };
    case 'stronghold':
      return {
        primaryGlow: '#f43f5e',
        secondaryGlow: '#fb923c',
        accentRim: '#fda4af',
        specHighlight: '#ffe4e6',
        mistTop: 'rgba(244, 63, 94, 0)',
        mistBottom: 'rgba(76, 5, 25, 0.32)',
        vignetteEdge: 'rgba(12, 3, 8, 0.46)',
        godRayColorA: 'rgba(251, 113, 133, 0.12)',
        godRayColorB: 'rgba(251, 146, 60, 0.08)',
        platformPulseA: 'rgba(253, 164, 175, 0.65)',
        platformPulseB: 'rgba(244, 63, 94, 0.55)',
        heatHazeColor: 'rgba(244, 63, 94, 0.12)',
        isHell: false,
        shaderStyle: 'blood_storm',
      };
    case 'alchemy_lab':
      return {
        primaryGlow: '#e879f9',
        secondaryGlow: '#818cf8',
        accentRim: '#f5d0fe',
        specHighlight: '#fae8ff',
        mistTop: 'rgba(217, 70, 239, 0)',
        mistBottom: 'rgba(49, 46, 129, 0.3)',
        vignetteEdge: 'rgba(6, 7, 22, 0.42)',
        godRayColorA: 'rgba(232, 121, 249, 0.12)',
        godRayColorB: 'rgba(129, 140, 248, 0.1)',
        platformPulseA: 'rgba(240, 171, 252, 0.68)',
        platformPulseB: 'rgba(129, 140, 248, 0.55)',
        heatHazeColor: 'rgba(217, 70, 239, 0.11)',
        isHell: false,
        shaderStyle: 'alchemy',
      };
    case 'clocktower':
      return {
        primaryGlow: '#fbbf24',
        secondaryGlow: '#7dd3fc',
        accentRim: '#fef08a',
        specHighlight: '#fef9c3',
        mistTop: 'rgba(251, 191, 36, 0)',
        mistBottom: 'rgba(87, 69, 42, 0.28)',
        vignetteEdge: 'rgba(7, 10, 22, 0.4)',
        godRayColorA: 'rgba(253, 224, 71, 0.12)',
        godRayColorB: 'rgba(125, 211, 252, 0.08)',
        platformPulseA: 'rgba(254, 240, 138, 0.68)',
        platformPulseB: 'rgba(217, 119, 6, 0.55)',
        heatHazeColor: 'rgba(251, 191, 36, 0.1)',
        isHell: false,
        shaderStyle: 'chrono',
      };
    case 'necropolis':
      return {
        primaryGlow: '#84cc16',
        secondaryGlow: '#22c55e',
        accentRim: '#d9f99d',
        specHighlight: '#ecfccb',
        mistTop: 'rgba(74, 222, 128, 0)',
        mistBottom: 'rgba(20, 83, 45, 0.32)',
        vignetteEdge: 'rgba(3, 12, 8, 0.45)',
        godRayColorA: 'rgba(190, 242, 100, 0.11)',
        godRayColorB: 'rgba(34, 197, 94, 0.09)',
        platformPulseA: 'rgba(217, 249, 157, 0.64)',
        platformPulseB: 'rgba(34, 197, 94, 0.55)',
        heatHazeColor: 'rgba(132, 204, 22, 0.12)',
        isHell: false,
        shaderStyle: 'plague',
      };
    case 'armada':
      return {
        primaryGlow: '#38bdf8',
        secondaryGlow: '#fb7185',
        accentRim: '#bae6fd',
        specHighlight: '#e0f2fe',
        mistTop: 'rgba(56, 189, 248, 0)',
        mistBottom: 'rgba(15, 35, 77, 0.32)',
        vignetteEdge: 'rgba(5, 10, 22, 0.44)',
        godRayColorA: 'rgba(125, 211, 252, 0.12)',
        godRayColorB: 'rgba(244, 63, 94, 0.08)',
        platformPulseA: 'rgba(186, 230, 253, 0.64)',
        platformPulseB: 'rgba(251, 146, 60, 0.52)',
        heatHazeColor: 'rgba(56, 189, 248, 0.11)',
        isHell: false,
        shaderStyle: 'ocean_storm',
      };
    case 'arena_0':
    case 'arena_7':
    case 'arena_9':
      return {
        primaryGlow: theme === 'arena_7' ? '#f59e0b' : '#38bdf8',
        secondaryGlow: '#fde047',
        accentRim: '#fef08a',
        specHighlight: '#fefce8',
        mistTop: 'rgba(56, 189, 248, 0)',
        mistBottom: 'rgba(14, 116, 144, 0.22)',
        vignetteEdge: 'rgba(6, 12, 28, 0.3)',
        godRayColorA: 'rgba(254, 240, 138, 0.14)',
        godRayColorB: 'rgba(125, 211, 252, 0.12)',
        platformPulseA: 'rgba(254, 240, 138, 0.72)',
        platformPulseB: 'rgba(56, 189, 248, 0.65)',
        heatHazeColor: 'rgba(125, 211, 252, 0.1)',
        isHell: false,
        shaderStyle: 'celestial',
      };
    case 'arena_1':
    case 'arena_6':
    case 'arena_8':
      return {
        primaryGlow: theme === 'arena_1' ? '#f472b6' : '#c084fc',
        secondaryGlow: '#fbbf24',
        accentRim: '#f5d0fe',
        specHighlight: '#fdf4ff',
        mistTop: 'rgba(192, 132, 252, 0)',
        mistBottom: 'rgba(88, 28, 135, 0.24)',
        vignetteEdge: 'rgba(12, 6, 24, 0.34)',
        godRayColorA: 'rgba(244, 114, 182, 0.12)',
        godRayColorB: 'rgba(192, 132, 252, 0.11)',
        platformPulseA: 'rgba(244, 114, 182, 0.68)',
        platformPulseB: 'rgba(192, 132, 252, 0.6)',
        heatHazeColor: 'rgba(232, 121, 249, 0.11)',
        isHell: false,
        shaderStyle: 'alchemy',
      };
    case 'arena_2':
    case 'arena_3':
    case 'arena_4':
    case 'arena_5':
      return {
        primaryGlow: '#2dd4bf',
        secondaryGlow: theme === 'arena_5' ? '#fbbf24' : '#38bdf8',
        accentRim: '#99f6e4',
        specHighlight: '#ecfeff',
        mistTop: 'rgba(45, 212, 191, 0)',
        mistBottom: 'rgba(15, 118, 110, 0.24)',
        vignetteEdge: 'rgba(4, 14, 22, 0.32)',
        godRayColorA: 'rgba(45, 212, 191, 0.12)',
        godRayColorB: 'rgba(56, 189, 248, 0.1)',
        platformPulseA: 'rgba(94, 234, 212, 0.7)',
        platformPulseB: 'rgba(56, 189, 248, 0.62)',
        heatHazeColor: 'rgba(45, 212, 191, 0.1)',
        isHell: false,
        shaderStyle: 'crystal',
      };
    default:
      // secret
      return {
        primaryGlow: '#7dd3fc',
        secondaryGlow: '#fde047',
        accentRim: '#fef08a',
        specHighlight: '#ffffff',
        mistTop: 'rgba(125, 211, 252, 0)',
        mistBottom: 'rgba(30, 58, 138, 0.28)',
        vignetteEdge: 'rgba(3, 7, 24, 0.34)',
        godRayColorA: 'rgba(186, 230, 253, 0.14)',
        godRayColorB: 'rgba(254, 240, 138, 0.12)',
        platformPulseA: 'rgba(254, 240, 138, 0.72)',
        platformPulseB: 'rgba(125, 211, 252, 0.68)',
        heatHazeColor: 'rgba(125, 211, 252, 0.12)',
        isHell: false,
        shaderStyle: 'celestial',
      };
  }
}

/**
 * Sky Atmospheric Shader Pass (called at full canvas resolution right after base sky gradient).
 * Renders phase-synchronized volumetric horizon gradients, animated atmospheric bands,
 * and biome-matched upper sky scattering (ZERO #ffffff in Phase 2 Hell).
 */
export function renderWorldSkyShader(
  ctx: CanvasRenderingContext2D,
  theme: WorldTheme,
  phase: 1 | 2,
  pal: ThemePalette,
  targetW: number,
  targetH: number,
  t: number,
  camX: number
): void {
  const sp = getPhaseShaderProfile(theme, phase);
  ctx.save();

  // 1. Dynamic horizon energy wash breathing with time
  const pulse = 0.86 + 0.14 * Math.sin(t * 1.45);
  const horizonBand = ctx.createLinearGradient(0, targetH * 0.4, 0, targetH);
  horizonBand.addColorStop(0, 'rgba(0,0,0,0)');
  horizonBand.addColorStop(0.52, sp.heatHazeColor);
  horizonBand.addColorStop(1, pal.horizonGlow);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = horizonBand;
  ctx.fillRect(0, targetH * 0.4, targetW, targetH * 0.6);

  // 2. Phase-matched undulating atmospheric sky bands (aurora / nebula / solar haze / sulfur currents)
  if (!sp.isHell) {
    ctx.globalCompositeOperation = 'lighter';
    for (let b = 0; b < 3; b++) {
      const yBase = targetH * (0.14 + b * 0.11);
      ctx.strokeStyle = b % 2 === 0 ? sp.godRayColorA : sp.godRayColorB;
      ctx.lineWidth = targetH * (0.048 - b * 0.008);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let x = 0; x <= targetW; x += 64) {
        const wave = Math.sin(x * 0.0042 + camX * 0.004 + t * (0.65 + b * 0.22) + b * 1.7) * (targetH * 0.032);
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Biome-specific high-sky shimmer accents
    if (sp.shaderStyle === 'celestial' || sp.shaderStyle === 'alchemy' || sp.shaderStyle === 'crystal') {
      const neb = ctx.createRadialGradient(
        targetW * 0.72,
        targetH * 0.24,
        12,
        targetW * 0.72,
        targetH * 0.24,
        targetW * 0.42
      );
      neb.addColorStop(0, sp.godRayColorB);
      neb.addColorStop(0.6, sp.godRayColorA);
      neb.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = neb;
      ctx.fillRect(0, 0, targetW, targetH * 0.68);
    } else if (sp.shaderStyle === 'solar') {
      const solarFlare = ctx.createRadialGradient(
        targetW * 0.76,
        targetH * 0.26,
        10,
        targetW * 0.76,
        targetH * 0.26,
        targetW * 0.36
      );
      solarFlare.addColorStop(0, 'rgba(254, 240, 138, 0.16)');
      solarFlare.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = solarFlare;
      ctx.fillRect(0, 0, targetW, targetH * 0.65);
    }
  } else {
    // Phase 2 Hell: turbulent rising thermal & abyssal shear ribbons (NO pure white, NO circular halos)
    for (let b = 0; b < 3; b++) {
      const yBase = targetH * (0.18 + b * 0.14);
      ctx.strokeStyle = b === 1 ? sp.godRayColorB : sp.godRayColorA;
      ctx.lineWidth = targetH * 0.04;
      ctx.beginPath();
      for (let x = 0; x <= targetW; x += 56) {
        const wave =
          Math.sin(x * 0.0055 - camX * 0.005 + t * (0.95 + b * 0.3) + b * 2.1) * (targetH * 0.028) +
          Math.cos(x * 0.011 + t * 1.4) * 8;
        if (x === 0) ctx.moveTo(x, yBase + wave);
        else ctx.lineTo(x, yBase + wave);
      }
      ctx.stroke();
    }

    // Volcanic abyssal lightning / rift flashes on upper horizon
    if (
      (sp.shaderStyle === 'hell_void' || sp.shaderStyle === 'hell_crimson' || sp.shaderStyle === 'hell_magma') &&
      Math.sin(t * 2.9) * Math.sin(t * 10.7) > 0.88
    ) {
      const flashGrad = ctx.createLinearGradient(0, 0, targetW, targetH * 0.65);
      flashGrad.addColorStop(0, sp.heatHazeColor);
      flashGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = flashGrad;
      ctx.fillRect(0, 0, targetW, targetH * 0.65);
    }
  }

  // 3. Upper-Sky Atmospheric Starlight / Volcanic Ash Shimmer Motes (ZERO #ffffff in Hell)
  ctx.globalCompositeOperation = sp.isHell ? 'source-over' : 'lighter';
  const starCount = sp.isHell ? 14 : 18;
  for (let s = 0; s < starCount; s++) {
    const sx = ((s * 241 - camX * (0.06 + (s % 3) * 0.02)) % targetW + targetW) % targetW;
    const sy = ((s * 97 + (sp.isHell ? -t * 16 : 0)) % (targetH * 0.44) + targetH * 0.44) % (targetH * 0.44);
    const tw = 0.28 + 0.55 * (0.5 + 0.5 * Math.sin(t * (1.8 + (s % 4) * 0.5) + s * 1.9));
    ctx.globalAlpha = tw;
    ctx.fillStyle = s % 3 === 0 ? sp.specHighlight : s % 2 === 0 ? sp.primaryGlow : sp.secondaryGlow;
    const sz = sp.isHell ? 1.8 : 1.5 + (s % 2) * 0.8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - sz);
    ctx.lineTo(sx + sz * 0.72, sy);
    ctx.lineTo(sx, sy + sz);
    ctx.lineTo(sx - sz * 0.72, sy);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Real-Time Animated Platform Shader Pass (logical 480x270 camera coordinates).
 * Draws traveling specular/aether edge sweeps, glowing rune veins, molten platform cracks,
 * and dynamic platform underside reflections across visible tiles without altering cached static chunks.
 */
export function renderAnimatedPlatformShaders(
  ctx: CanvasRenderingContext2D,
  grid: readonly (string | readonly string[])[],
  mapW: number,
  mapH: number,
  tileSize: number,
  camX: number,
  worldW: number,
  theme: WorldTheme,
  phase: 1 | 2,
  t: number
): void {
  const sp = getPhaseShaderProfile(theme, phase);
  const minTx = Math.max(0, Math.floor((camX - tileSize) / tileSize));
  const maxTx = Math.min(mapW - 1, Math.ceil((camX + worldW + tileSize) / tileSize));

  ctx.save();
  ctx.globalCompositeOperation = sp.isHell ? 'source-over' : 'lighter';

  for (let ty = 0; ty < mapH; ty++) {
    const row = grid[ty];
    if (!row) continue;
    const prevRow = ty > 0 ? grid[ty - 1] : null;
    const nextRow = ty < mapH - 1 ? grid[ty + 1] : null;

    for (let tx = minTx; tx <= maxTx; tx++) {
      const ch = row[tx];
      if (ch !== '#' && ch !== '=') continue;
      const x = tx * tileSize;
      const y = ty * tileSize;
      const topOpen = !prevRow || (prevRow[tx] !== '#' && prevRow[tx] !== '=');
      const botOpen = !nextRow || nextRow[tx] !== '#';

      // Traveling diagonal shader wave along world X/Y coordinates
      const sweep = Math.sin(tx * 0.42 + ty * 0.25 - t * (sp.isHell ? 2.6 : 1.9));
      const pulse = 0.5 + 0.5 * sweep;

      if (ch === '#') {
        if (topOpen && pulse > 0.48) {
          const intensity = (pulse - 0.48) * 1.92;
          // Traveling bevel glint on top coping lip
          ctx.globalAlpha = intensity * (sp.isHell ? 0.54 : 0.48);
          ctx.fillStyle = sp.platformPulseA;
          ctx.fillRect(x + 0.5, y + 0.2, tileSize - 1, 1.15);

          // Biome-tailored micro-detail glint on periodic exposed slabs
          if ((tx + ty) % 3 === 0) {
            ctx.globalAlpha = intensity * 0.74;
            ctx.fillStyle = sp.platformPulseB;
            if (sp.shaderStyle === 'chrono') {
              // Dual brass gear rivet ticks
              ctx.fillRect(x + 3.5, y + 2.0, 2, 1.2);
              ctx.fillRect(x + 10.5, y + 2.0, 2, 1.2);
            } else if (sp.shaderStyle === 'alchemy' || sp.shaderStyle === 'crystal') {
              // Arcane hex / crystal node shimmer
              ctx.fillRect(x + 6, y + 1.8, 4, 1.1);
              ctx.fillRect(x + 7.4, y + 1.0, 1.2, 2.7);
            } else if (sp.shaderStyle === 'celestial') {
              // Starlight diamond glint
              ctx.fillRect(x + 4, y + 1.8, 8, 0.9);
            } else {
              ctx.fillRect(x + 5, y + 2.1, 6, 0.9);
            }
          }
        }

        // Phase 2 Hell: breathing molten lava cracks & fissure embers; Phase 1 caves/alchemy/secret: subtle crystal/rune veins
        if (sp.isHell && (botOpen || (tx * 7 + ty * 13) % 5 === 0)) {
          const lavaBreath = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 2.8 + tx * 0.7 + ty * 1.1));
          if (botOpen) {
            // Molten magma bounce glow hugging ceiling undersides
            ctx.globalAlpha = lavaBreath * 0.36;
            ctx.fillStyle = sp.primaryGlow;
            ctx.fillRect(x + 1, y + tileSize - 1.6, tileSize - 2, 1.4);
          }
          if ((tx * 7 + ty * 13) % 5 === 0) {
            ctx.globalAlpha = lavaBreath * 0.6;
            ctx.strokeStyle = sp.secondaryGlow;
            ctx.lineWidth = 0.85;
            ctx.beginPath();
            ctx.moveTo(x + 3.5, y + 4);
            ctx.lineTo(x + 7.5, y + 8.5);
            ctx.lineTo(x + 11.5, y + 12.5);
            ctx.stroke();
          }
        } else if (!sp.isHell && (sp.shaderStyle === 'crystal' || sp.shaderStyle === 'alchemy' || sp.shaderStyle === 'plague') && (tx * 5 + ty * 11) % 6 === 0) {
          const runeBreath = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.4 + tx * 0.9 + ty));
          ctx.globalAlpha = runeBreath * 0.42;
          ctx.fillStyle = sp.secondaryGlow;
          ctx.fillRect(x + 6.5, y + 6.5, 3, 2.2);
        }
      } else if (ch === '=') {
        // One-way bridge platform animated shader rim + underside propulsion energy aura
        const bridgeGlow = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(tx * 0.55 - t * 3.1));
        ctx.globalAlpha = bridgeGlow * (sp.isHell ? 0.65 : 0.58);
        ctx.fillStyle = sp.platformPulseA;
        ctx.fillRect(x + 1, y + 0.2, tileSize - 2, 1.0);

        // Glowing underside energy strip beneath suspended platforms
        ctx.globalAlpha = bridgeGlow * 0.4;
        ctx.fillStyle = sp.platformPulseB;
        ctx.fillRect(x + 2.5, y + 5.6, tileSize - 5, 1.4);
      }
    }
  }

  ctx.restore();
}

/**
 * Full-Screen Phase-Matched Post-Processing Shader Pass (rendered at full 1440x810 resolution).
 * Adds volumetric diagonal god-rays, phase-coherent ground mist / molten heat-haze waves,
 * subtle player Aether / Hellfire focal rim illumination, and cinematic framing vignette.
 * Strictly ZERO #ffffff in Phase 2 Hell!
 */
export function renderWorldPostShader(
  ctx: CanvasRenderingContext2D,
  theme: WorldTheme,
  phase: 1 | 2,
  targetW: number,
  targetH: number,
  t: number,
  camX: number,
  playerScreenX: number,
  playerScreenY: number,
  combatPulse: number
): void {
  const sp = getPhaseShaderProfile(theme, phase);
  ctx.save();

  // 1. Foreground Diagonal Volumetric God-Ray / Heat-Shear Shafts with inner filament core
  if (!sp.isHell) {
    ctx.globalCompositeOperation = 'lighter';
  }
  const beamPeriod = targetW * 0.28;
  const beamShift = -((camX * 0.35) % beamPeriod);
  let idx = 0;
  for (let bx = beamShift - beamPeriod; bx < targetW + beamPeriod; bx += beamPeriod) {
    const breath = 0.72 + 0.28 * Math.sin(t * 1.15 + idx * 1.3);
    ctx.globalAlpha = breath * (sp.isHell ? 0.55 : 0.78);
    ctx.fillStyle = idx % 2 === 0 ? sp.godRayColorA : sp.godRayColorB;
    ctx.beginPath();
    ctx.moveTo(bx + targetW * 0.04, 0);
    ctx.lineTo(bx + targetW * 0.14, 0);
    ctx.lineTo(bx + targetW * 0.05, targetH);
    ctx.lineTo(bx - targetW * 0.06, targetH);
    ctx.closePath();
    ctx.fill();

    // Inner bright ray core filament
    ctx.globalAlpha = breath * (sp.isHell ? 0.28 : 0.42);
    ctx.fillStyle = idx % 2 === 0 ? sp.godRayColorB : sp.godRayColorA;
    ctx.beginPath();
    ctx.moveTo(bx + targetW * 0.075, 0);
    ctx.lineTo(bx + targetW * 0.105, 0);
    ctx.lineTo(bx + targetW * 0.015, targetH);
    ctx.lineTo(bx - targetW * 0.02, targetH);
    ctx.closePath();
    ctx.fill();
    idx++;
  }

  // 2. Ground-Plane Atmospheric Mist (Phase 1) or Rising Volcanic Heat-Haze Shimmer (Phase 2)
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const mistTopY = targetH * 0.74;
  const mistGrad = ctx.createLinearGradient(0, mistTopY, 0, targetH);
  mistGrad.addColorStop(0, sp.mistTop);
  mistGrad.addColorStop(1, sp.mistBottom);
  ctx.fillStyle = mistGrad;
  ctx.fillRect(0, mistTopY, targetW, targetH - mistTopY);

  // Undulating heat-shimmer / biome vapor wave ribbons across bottom foreground
  for (let w = 0; w < 2; w++) {
    ctx.globalAlpha = sp.isHell ? 0.36 : 0.24;
    ctx.fillStyle = sp.heatHazeColor;
    ctx.beginPath();
    ctx.moveTo(0, targetH);
    for (let x = 0; x <= targetW; x += 48) {
      const y =
        targetH * (0.88 + w * 0.045) +
        Math.sin(x * 0.008 + camX * 0.015 + t * (sp.isHell ? 2.8 : 1.5) + w * 2.1) * (targetH * 0.022);
      ctx.lineTo(x, y);
    }
    ctx.lineTo(targetW, targetH);
    ctx.closePath();
    ctx.fill();
  }

  // 3. Subtle Dynamic Action Rim-Glow Around Kael (scales up gently on slashes / spells)
  if (Number.isFinite(playerScreenX) && Number.isFinite(playerScreenY)) {
    const auraRadius = targetH * (0.24 + Math.min(0.14, combatPulse * 0.12));
    const aura = ctx.createRadialGradient(
      playerScreenX,
      playerScreenY,
      8,
      playerScreenX,
      playerScreenY,
      auraRadius
    );
    aura.addColorStop(0, sp.isHell ? 'rgba(249, 115, 22, 0.12)' : 'rgba(125, 211, 252, 0.11)');
    aura.addColorStop(0.55, sp.heatHazeColor);
    aura.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = sp.isHell ? 'source-over' : 'lighter';
    ctx.globalAlpha = 0.72 + Math.min(0.28, combatPulse * 0.25);
    ctx.fillStyle = aura;
    ctx.fillRect(
      playerScreenX - auraRadius,
      playerScreenY - auraRadius,
      auraRadius * 2,
      auraRadius * 2
    );
  }

  // 4. Phase-Matched Foreground Floating Diamond Dust / Thermal Ember Motes
  ctx.globalCompositeOperation = sp.isHell ? 'source-over' : 'lighter';
  const moteCount = sp.isHell ? 22 : 16;
  for (let m = 0; m < moteCount; m++) {
    const prog = (t * (sp.isHell ? 0.16 : 0.09) + m * 0.17) % 1;
    const mx = ((m * 173 - camX * 1.45 + Math.sin(t * 1.3 + m) * 28) % targetW + targetW) % targetW;
    const my = sp.isHell ? targetH - prog * (targetH * 0.72) : targetH * 0.22 + prog * (targetH * 0.68);
    const alpha = Math.sin(prog * Math.PI) * (sp.isHell ? 0.62 : 0.46);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = m % 2 === 0 ? sp.primaryGlow : sp.secondaryGlow;
    const sz = sp.isHell ? 2.4 + (m % 3) * 0.9 : 1.9 + (m % 2) * 1.0;
    ctx.beginPath();
    ctx.moveTo(mx, my - sz);
    ctx.lineTo(mx + sz * 0.78, my);
    ctx.lineTo(mx, my + sz);
    ctx.lineTo(mx - sz * 0.78, my);
    ctx.closePath();
    ctx.fill();
  }

  // 5. Phase-Matched Cinematic Edge Vignette (deep volcanic frame in Phase 2, soft depth frame in Phase 1)
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  const vig = ctx.createRadialGradient(
    targetW * 0.5,
    targetH * 0.48,
    targetW * (sp.isHell ? 0.28 : 0.34),
    targetW * 0.5,
    targetH * 0.5,
    targetW * 0.72
  );
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, sp.vignetteEdge);
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, targetW, targetH);

  ctx.restore();
}
