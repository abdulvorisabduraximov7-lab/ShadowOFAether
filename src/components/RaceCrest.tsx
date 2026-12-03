import React, { useId, useState } from 'react';
import angelPortrait from '../assets/images/race_angel_portrait_1796320584054.jpg';
import demonPortrait from '../assets/images/race_demon_portrait_1796320583906.jpg';
import hybridPortrait from '../assets/images/race_hybrid_portrait_1796320585398.jpg';
import shadowPortrait from '../assets/images/race_shadow_portrait_1796320586136.jpg';
import type { PlayerRaceId, RacePassiveDef } from '../game/races';

export const RACE_PORTRAIT_SRC: Record<PlayerRaceId, string> = {
  angel: angelPortrait,
  demon: demonPortrait,
  hybrid: hybridPortrait,
  shadow: shadowPortrait,
};

export const RACE_THEME_TOKENS: Record<
  PlayerRaceId,
  {
    frameStroke: string;
    frameHighlight: string;
    frameShadow: string;
    glowRgba: string;
    bgRadial: string;
  }
> = {
  angel: {
    frameStroke: '#f59e0b',
    frameHighlight: '#fef3c7',
    frameShadow: '#78350f',
    glowRgba: 'rgba(251, 191, 36, 0.55)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(254, 240, 138, 0.32), rgba(24, 16, 6, 0.96) 72%)',
  },
  demon: {
    frameStroke: '#e11d48',
    frameHighlight: '#fda4af',
    frameShadow: '#4c0519',
    glowRgba: 'rgba(244, 63, 94, 0.58)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(225, 29, 72, 0.34), rgba(16, 4, 8, 0.96) 72%)',
  },
  hybrid: {
    frameStroke: '#c084fc',
    frameHighlight: '#fef08a',
    frameShadow: '#3b0764',
    glowRgba: 'rgba(192, 132, 252, 0.56)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(168, 85, 247, 0.32), rgba(12, 6, 24, 0.96) 72%)',
  },
  shadow: {
    frameStroke: '#8b5cf6',
    frameHighlight: '#c4b5fd',
    frameShadow: '#1e1038',
    glowRgba: 'rgba(139, 92, 246, 0.6)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(109, 40, 217, 0.34), rgba(6, 3, 14, 0.98) 72%)',
  },
};

export const RaceCrownEmblem: React.FC<{
  raceId: PlayerRaceId;
  className?: string;
}> = ({ raceId, className = 'w-28 h-11' }) => {
  const uid = useId().replace(/:/g, '');
  if (raceId === 'angel') {
    return (
      <svg
        viewBox="0 0 160 64"
        className={`${className} drop-shadow-[0_0_14px_rgba(251,191,36,0.78)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`ag_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="45%" stopColor="#fde047" />
            <stop offset="100%" stopColor="#b45309" />
          </linearGradient>
        </defs>
        {/* Seraph Winged Crown */}
        <path
          d="M80 4 L86 24 L106 14 L96 32 L134 15 L122 33 L146 25 L118 46 L80 54 L42 46 L14 25 L38 33 L26 15 L64 32 L54 14 L74 24 Z"
          fill={`url(#ag_${uid})`}
          stroke="#fef08a"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Radiant Cathedral Cross & Gem */}
        <path d="M80 9 L84 26 L94 26 L94 31 L84 31 L84 48 L76 48 L76 31 L66 31 L66 26 L76 26 Z" fill="#fffbeb" stroke="#d97706" strokeWidth="1.1" />
        <polygon points="80,22 85,28.5 80,35 75,28.5" fill="#38bdf8" stroke="#fef9c3" strokeWidth="0.9" />
      </svg>
    );
  }
  if (raceId === 'demon') {
    return (
      <svg
        viewBox="0 0 160 64"
        className={`${className} drop-shadow-[0_0_15px_rgba(244,63,94,0.82)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`dm_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb7185" />
            <stop offset="48%" stopColor="#e11d48" />
            <stop offset="100%" stopColor="#3f0614" />
          </linearGradient>
        </defs>
        {/* Jagged Horned Demon Crown */}
        <path
          d="M24 8 C30 22, 42 29, 56 32 L64 14 L73 27 L80 9 L87 27 L96 14 L104 32 C118 29, 130 22, 136 8 C132 28, 118 45, 80 54 C42 45, 28 28, 24 8 Z"
          fill={`url(#dm_${uid})`}
          stroke="#fb923c"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Demonic Skull Crest */}
        <path d="M68 29 L80 21 L92 29 L89 45 L80 50 L71 45 Z" fill="#1c0409" stroke="#f43f5e" strokeWidth="1.3" />
        <polygon points="73,34 78,36 74,39" fill="#fb923c" />
        <polygon points="87,34 82,36 86,39" fill="#fb923c" />
        <polygon points="80,24 83,31 80,36 77,31" fill="#fde047" />
      </svg>
    );
  }
  if (raceId === 'hybrid') {
    return (
      <svg
        viewBox="0 0 160 64"
        className={`${className} drop-shadow-[0_0_15px_rgba(192,132,252,0.78)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`hy_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="50%" stopColor="#e879f9" />
            <stop offset="100%" stopColor="#6d28d9" />
          </linearGradient>
        </defs>
        {/* Asymmetric Light & Shadow Crown Wings */}
        <path
          d="M22 20 L48 31 L36 13 L64 29 L80 14 L96 29 L124 13 L112 31 L138 20 L116 46 L80 53 L44 46 Z"
          fill="#160b2b"
          stroke={`url(#hy_${uid})`}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        {/* Central Yin-Yang Medallion */}
        <circle cx="80" cy="31" r="17" fill="#090514" stroke="#e879f9" strokeWidth="2" />
        <path d="M80 14 A17 17 0 0 1 80 48 A8.5 8.5 0 0 1 80 31 A8.5 8.5 0 0 0 80 14 Z" fill="#fef3c7" />
        <circle cx="80" cy="22.5" r="2.7" fill="#1e1038" />
        <circle cx="80" cy="39.5" r="2.7" fill="#fde047" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 160 64"
      className={`${className} drop-shadow-[0_0_15px_rgba(139,92,246,0.85)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sh_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ddd6fe" />
          <stop offset="45%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#1e1038" />
        </linearGradient>
      </defs>
      {/* Spiked Obsidian-Amethyst 4-Point Eclipse Crown */}
      <path
        d="M80 4 L91 22 L130 16 L104 34 L124 47 L89 43 L80 56 L71 43 L36 47 L56 34 L30 16 L69 22 Z"
        fill={`url(#sh_${uid})`}
        stroke="#c084fc"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="80" cy="30" r="8.5" fill="#05020d" stroke="#67e8f9" strokeWidth="1.2" />
      <polygon points="80,20 83.5,30 80,40 76.5,30" fill="#a855f7" />
    </svg>
  );
};

export const RacePassiveEmblem: React.FC<{
  icon: RacePassiveDef['icon'];
  color: string;
  size?: number;
}> = ({ icon, color, size = 20 }) => {
  const s = { width: size, height: size };
  switch (icon) {
    case 'cross':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 2 L14 8 L20 8 L20 12 L14 12 L14 22 L10 22 L10 12 L4 12 L4 8 L10 8 Z" fill={color} stroke="#fffbeb" strokeWidth="1" />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 21 C6 16.5 2.5 12.5 2.5 8.2 C2.5 5.2 4.8 3 7.6 3 C9.4 3 11 4 12 5.5 C13 4 14.6 3 16.4 3 C19.2 3 21.5 5.2 21.5 8.2 C21.5 12.5 18 16.5 12 21 Z" fill={color} stroke="#fef9c3" strokeWidth="1.1" />
        </svg>
      );
    case 'wing':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M2 5 L10 11 L12 7 L14 11 L22 5 C20 12 16 16 12 19 C8 16 4 12 2 5 Z" fill={color} stroke="#fffbeb" strokeWidth="1" />
        </svg>
      );
    case 'flame':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 2 C15 6.5 19 9.5 19 14.2 C19 18.4 15.8 21.5 12 21.5 C8.2 21.5 5 18.4 5 14.2 C5 11.4 6.6 9.1 8.4 7.3 C8.2 9.4 9.2 10.6 10.5 10.8 C9.8 7.6 10.8 4.4 12 2 Z" fill={color} stroke="#fb923c" strokeWidth="1.1" />
        </svg>
      );
    case 'skull':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 3 C7 3 4 6.5 4 10.8 C4 13.6 5.6 15.8 7.5 16.9 L8 20.5 L16 20.5 L16.5 16.9 C18.4 15.8 20 13.6 20 10.8 C20 6.5 17 3 12 3 Z" fill={color} stroke="#4c0519" strokeWidth="1" />
          <circle cx="9" cy="11" r="1.8" fill="#120206" />
          <circle cx="15" cy="11" r="1.8" fill="#120206" />
          <path d="M12 13.5 L10.8 15.5 L13.2 15.5 Z" fill="#120206" />
        </svg>
      );
    case 'rage':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 4 C16.5 4 20 7.5 20 12 C20 15.8 17 18.5 13.5 18.5 C10.8 18.5 9 16.6 9 14.2 C9 12.2 10.5 10.8 12.3 10.8 C13.7 10.8 14.8 11.9 14.8 13.2" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
          <circle cx="12" cy="13" r="1.8" fill="#fb923c" />
        </svg>
      );
    case 'yinyang':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <circle cx="12" cy="12" r="9.5" fill="#1e1038" stroke={color} strokeWidth="1.4" />
          <path d="M12 2.5 A9.5 9.5 0 0 1 12 21.5 A4.75 4.75 0 0 1 12 12 A4.75 4.75 0 0 0 12 2.5 Z" fill="#fef3c7" />
          <circle cx="12" cy="7.2" r="1.5" fill="#1e1038" />
          <circle cx="12" cy="16.8" r="1.5" fill="#fde047" />
        </svg>
      );
    case 'adapt':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <polygon points="12,2 14.6,9.4 22,12 14.6,14.6 12,22 9.4,14.6 2,12 9.4,9.4" fill={color} stroke="#ffffff" strokeWidth="0.9" />
        </svg>
      );
    case 'infinity':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M6.8 16 C4.4 16 2.8 14.2 2.8 12 C2.8 9.8 4.4 8 6.8 8 C9.8 8 14.2 16 17.2 16 C19.6 16 21.2 14.2 21.2 12 C21.2 9.8 19.6 8 17.2 8 C14.2 8 9.8 16 6.8 16 Z" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
        </svg>
      );
    case 'vortex':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 3 C17 3 20 6.8 20 11.5 C20 16 16.5 19.5 12 19.5 C8.2 19.5 5.5 16.8 5.5 13.4 C5.5 10.6 7.8 8.6 10.6 8.6 C12.8 8.6 14.4 10.2 14.4 12.2 C14.4 13.7 13.2 14.8 11.8 14.8" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'eye':
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M2 12 C5.2 6.8 8.6 5 12 5 C15.4 5 18.8 6.8 22 12 C18.8 17.2 15.4 19 12 19 C8.6 19 5.2 17.2 2 12 Z" fill="#130826" stroke={color} strokeWidth="1.6" />
          <circle cx="12" cy="12" r="3.4" fill={color} />
          <circle cx="12" cy="12" r="1.4" fill="#67e8f9" />
        </svg>
      );
    case 'aura':
    default:
      return (
        <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
          <path d="M12 2.5 C16.5 7 18.8 10.4 18.8 14.2 C18.8 18.2 15.8 21.2 12 21.2 C8.2 21.2 5.2 18.2 5.2 14.2 C5.2 10.4 7.5 7 12 2.5 Z" fill={color} stroke="#c084fc" strokeWidth="1.1" />
          <path d="M12 9 C14 11.5 14.8 13.4 14.8 15 C14.8 16.7 13.5 18 12 18 C10.5 18 9.2 16.7 9.2 15 C9.2 13.4 10 11.5 12 9 Z" fill="#67e8f9" />
        </svg>
      );
  }
};

export const RacePortraitArtwork: React.FC<{
  raceId: PlayerRaceId;
  selected?: boolean;
  className?: string;
  compact?: boolean;
}> = ({ raceId, selected = false, className = '', compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);
  const tokens = RACE_THEME_TOKENS[raceId];
  const src = RACE_PORTRAIT_SRC[raceId];

  return (
    <div
      className={`relative overflow-hidden select-none ${className}`}
      style={{ background: tokens.bgRadial }}
    >
      {!imgFailed ? (
        <img
          src={src}
          alt={`${raceId} race portrait`}
          onError={() => setImgFailed(true)}
          className={`w-full h-full object-cover object-top transition-transform duration-500 ${
            selected ? 'scale-[1.04]' : 'group-hover:scale-[1.03]'
          }`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <RaceCrownEmblem raceId={raceId} className={compact ? 'w-12 h-6' : 'w-28 h-12'} />
        </div>
      )}

      {/* Subtle Bottom & Edge Gothic Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: compact
            ? 'linear-gradient(180deg, rgba(6,4,14,0.08) 0%, rgba(6,4,14,0.52) 100%)'
            : 'linear-gradient(180deg, rgba(5,3,12,0.12) 0%, rgba(5,3,12,0) 35%, rgba(5,3,12,0.58) 100%)',
        }}
      />

      {/* Animated Inner Specular Aura Rim */}
      {selected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-pulse"
          style={{
            boxShadow: `inset 0 0 24px ${tokens.glowRgba}`,
          }}
        />
      )}

      {/* Corner Gothic Metallic Filigree Brackets */}
      {!compact && (
        <svg
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 w-full h-full"
          aria-hidden="true"
        >
          <path
            d="M2 14 L2 2 L14 2 M86 2 L98 2 L98 14 M2 86 L2 98 L14 98 M86 98 L98 98 L98 86"
            fill="none"
            stroke={tokens.frameHighlight}
            strokeWidth="1.6"
            strokeOpacity="0.85"
          />
          <polygon points="5,5 8,5 5,8" fill={tokens.frameStroke} />
          <polygon points="95,5 92,5 95,8" fill={tokens.frameStroke} />
          <polygon points="5,95 8,95 5,92" fill={tokens.frameStroke} />
          <polygon points="95,95 92,95 95,92" fill={tokens.frameStroke} />
        </svg>
      )}
    </div>
  );
};
