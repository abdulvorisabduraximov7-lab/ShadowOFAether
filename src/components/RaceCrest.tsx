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
    frameStroke: '#d97706',
    frameHighlight: '#e0f2fe',
    frameShadow: '#78350f',
    glowRgba: 'rgba(245, 158, 11, 0.56)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(224, 242, 254, 0.24), rgba(251, 191, 36, 0.22) 38%, rgba(20, 14, 7, 0.97) 75%)',
  },
  demon: {
    frameStroke: '#e11d48',
    frameHighlight: '#fb923c',
    frameShadow: '#4c0519',
    glowRgba: 'rgba(225, 29, 72, 0.6)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(249, 115, 22, 0.22), rgba(190, 18, 60, 0.3) 40%, rgba(14, 3, 7, 0.97) 75%)',
  },
  hybrid: {
    frameStroke: '#9333ea',
    frameHighlight: '#67e8f9',
    frameShadow: '#1e1b4b',
    glowRgba: 'rgba(147, 51, 234, 0.58)',
    bgRadial: 'radial-gradient(circle at 38% 36%, rgba(56, 189, 248, 0.26), rgba(168, 85, 247, 0.28) 46%, rgba(9, 8, 24, 0.98) 78%)',
  },
  shadow: {
    frameStroke: '#7c3aed',
    frameHighlight: '#e879f9',
    frameShadow: '#1e1038',
    glowRgba: 'rgba(124, 58, 237, 0.62)',
    bgRadial: 'radial-gradient(circle at 50% 38%, rgba(168, 85, 247, 0.28), rgba(76, 29, 149, 0.34) 44%, rgba(5, 2, 13, 0.98) 76%)',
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
        className={`${className} drop-shadow-[0_0_16px_rgba(245,158,11,0.82)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`ag_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#e0f2fe" />
            <stop offset="56%" stopColor="#fef3c7" />
            <stop offset="82%" stopColor="#f59e0b" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
        </defs>
        {/* Layered Pearl-Silver & Champagne-Bronze Seraph Wing Crown */}
        <path
          d="M80 3 L87 22 L109 11 L98 30 L138 12 L124 31 L150 23 L121 46 L80 56 L39 46 L10 23 L36 31 L22 12 L62 30 L51 11 L73 22 Z"
          fill={`url(#ag_${uid})`}
          stroke="#cbd5e1"
          strokeWidth="1.4"
          strokeLinejoin="round"
        />
        <path
          d="M34 31 L55 37 L68 48 L92 48 L105 37 L126 31"
          fill="none"
          stroke="#ffffff"
          strokeWidth="1.15"
          strokeOpacity="0.82"
        />
        {/* Radiant Celestial Sun-Diamond Spire */}
        <polygon
          points="80,6 85.5,24 98,28 85.5,32 80,52 74.5,32 62,28 74.5,24"
          fill="#fffbeb"
          stroke="#b45309"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
        <polygon points="80,20 86.5,28 80,36 73.5,28" fill="#fb923c" stroke="#e0f2fe" strokeWidth="0.95" />
      </svg>
    );
  }
  if (raceId === 'demon') {
    return (
      <svg
        viewBox="0 0 160 64"
        className={`${className} drop-shadow-[0_0_16px_rgba(244,63,94,0.88)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`dm_${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#fb923c" />
            <stop offset="32%" stopColor="#ef4444" />
            <stop offset="68%" stopColor="#9f1239" />
            <stop offset="100%" stopColor="#26020a" />
          </linearGradient>
        </defs>
        {/* Jagged Horned Demon Crown */}
        <path
          d="M20 6 C28 21, 41 28, 56 32 L64 12 L73 26 L80 7 L87 26 L96 12 L104 32 C119 28, 132 21, 140 6 C135 28, 120 46, 80 56 C40 46, 25 28, 20 6 Z"
          fill={`url(#dm_${uid})`}
          stroke="#fb923c"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        {/* Demonic Skull Crest */}
        <path d="M67 28 L80 19 L93 28 L90 46 L80 52 L70 46 Z" fill="#180207" stroke="#f43f5e" strokeWidth="1.35" />
        <polygon points="72.5,33.5 78.5,36 74,39.5" fill="#fb923c" />
        <polygon points="87.5,33.5 81.5,36 86,39.5" fill="#fb923c" />
        <polygon points="80,23 83.5,30 80,36 76.5,30" fill="#fde047" />
      </svg>
    );
  }
  if (raceId === 'hybrid') {
    return (
      <svg
        viewBox="0 0 160 64"
        className={`${className} drop-shadow-[0_0_16px_rgba(96,165,250,0.84)]`}
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`hy_${uid}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="28%" stopColor="#2563eb" />
            <stop offset="52%" stopColor="#818cf8" />
            <stop offset="76%" stopColor="#9333ea" />
            <stop offset="100%" stopColor="#e879f9" />
          </linearGradient>
        </defs>
        {/* Asymmetric Cobalt-Cyan (Left) & Amethyst-Orchid (Right) Crown Wings */}
        <path
          d="M18 18 L48 30 L34 11 L64 28 L80 13 L96 28 L126 11 C124 22, 118 28, 112 31 L142 18 C132 34, 120 43, 80 55 C40 43, 28 34, 18 18 Z"
          fill="#0b0820"
          stroke={`url(#hy_${uid})`}
          strokeWidth="1.85"
          strokeLinejoin="round"
        />
        {/* Central Blue-Violet Fusion Yin-Yang Medallion */}
        <circle cx="80" cy="31" r="17.5" fill="#090514" stroke="#c084fc" strokeWidth="2.1" />
        <path d="M80 13.5 A17.5 17.5 0 0 1 80 48.5 A8.75 8.75 0 0 1 80 31 A8.75 8.75 0 0 0 80 13.5 Z" fill="#38bdf8" />
        <circle cx="80" cy="22.2" r="2.8" fill="#1e1038" />
        <circle cx="80" cy="39.8" r="2.8" fill="#67e8f9" />
      </svg>
    );
  }
  return (
    <svg
      viewBox="0 0 160 64"
      className={`${className} drop-shadow-[0_0_16px_rgba(139,92,246,0.9)]`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`sh_${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#f5d0fe" />
          <stop offset="32%" stopColor="#a855f7" />
          <stop offset="68%" stopColor="#4c1d95" />
          <stop offset="100%" stopColor="#090314" />
        </linearGradient>
      </defs>
      {/* Spiked Obsidian-Amethyst 4-Point Eclipse Crown */}
      <path
        d="M80 3 L92 21 L134 14 L106 34 L126 48 L90 43 L80 58 L70 43 L34 48 L54 34 L26 14 L68 21 Z"
        fill={`url(#sh_${uid})`}
        stroke="#e879f9"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <circle cx="80" cy="30" r="9.2" fill="#04010a" stroke="#a5f3fc" strokeWidth="1.35" />
      <polygon points="80,19 84,30 80,41 76,30" fill="#c084fc" />
    </svg>
  );
};

export const RaceSkillGlyph: React.FC<{
  raceId: PlayerRaceId;
  skillKey: 'Q' | 'F' | 'E' | 'R';
  color: string;
  size?: number;
}> = ({ raceId, skillKey, color, size = 14 }) => {
  const s = { width: size, height: size };
  if (skillKey === 'R') {
    return (
      <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
        <polygon
          points="12,2 14.8,8.8 22,12 14.8,15.2 12,22 9.2,15.2 2,12 9.2,8.8"
          fill={color}
          stroke="#fffbeb"
          strokeWidth="1.1"
        />
        <circle cx="12" cy="12" r="2.8" fill="#ffffff" />
      </svg>
    );
  }
  if (skillKey === 'Q') {
    return (
      <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
        <path
          d={
            raceId === 'hybrid'
              ? 'M5 18 L18 5 M8 19 L19 8 M4 14 L10 20'
              : 'M4 19 L19 4 M14 4 L20 4 L20 10 M5 14 L10 19'
          }
          fill="none"
          stroke={color}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (skillKey === 'F') {
    return (
      <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
        {raceId === 'angel' || raceId === 'hybrid' ? (
          <path
            d="M12 3 L19 6.5 V12.5 C19 17 15.8 20.2 12 21.5 C8.2 20.2 5 17 5 12.5 V6.5 Z"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : raceId === 'demon' ? (
          <path
            d="M12 2.5 C15.5 7 18.5 10.2 18.5 14.5 C18.5 18.4 15.6 21.5 12 21.5 C8.4 21.5 5.5 18.4 5.5 14.5 C5.5 11.4 7.5 8.5 9.5 6.8 L10.5 10.5 Z"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M5 12 H19 M9 7 L5 12 L9 17 M15 7 L19 12 L15 17"
            fill="none"
            stroke={color}
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    );
  }
  // E skill
  return (
    <svg viewBox="0 0 24 24" style={s} aria-hidden="true">
      {raceId === 'angel' ? (
        <g fill="none" stroke={color} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.5 C15 8, 17.5 11.2, 17.5 14.8 C17.5 18, 15 20.5, 12 20.5 C9 20.5, 6.5 18, 6.5 14.8 C6.5 11.2, 9 8, 12 3.5 Z" />
          <circle cx="12" cy="14.5" r="2.2" fill={color} stroke="none" />
        </g>
      ) : raceId === 'hybrid' ? (
        <g fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round">
          <path d="M4.5 17 C6.5 8.5, 17.5 8.5, 19.5 17" />
          <circle cx="6.2" cy="12" r="1.5" fill={color} />
          <circle cx="12" cy="7.5" r="1.8" fill={color} />
          <circle cx="17.8" cy="12" r="1.5" fill={color} />
        </g>
      ) : (
        <path
          d="M4 15 L11 8 L14 11 L20 5 M15 5 H20 V10"
          fill="none"
          stroke={color}
          strokeWidth="2.1"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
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
          <path d="M12 2.5 L20 7.5 L18 16.5 L12 21.5 L6 16.5 L4 7.5 Z" fill={color} stroke="#fffbeb" strokeWidth="1.2" strokeLinejoin="round" />
          <polygon points="12,6.5 15.5,12 12,17.5 8.5,12" fill="#fffbeb" />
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
          <path d="M12 2.5 A9.5 9.5 0 0 1 12 21.5 A4.75 4.75 0 0 1 12 12 A4.75 4.75 0 0 0 12 2.5 Z" fill="#38bdf8" />
          <circle cx="12" cy="7.2" r="1.5" fill="#1e1038" />
          <circle cx="12" cy="16.8" r="1.5" fill="#7dd3fc" />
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

  const atmosphereOverlay =
    raceId === 'angel'
      ? 'linear-gradient(155deg, rgba(254,249,195,0.22) 0%, rgba(253,224,71,0.08) 38%, rgba(12,8,4,0.48) 100%)'
      : raceId === 'demon'
      ? 'radial-gradient(circle at 26% 24%, rgba(244,63,94,0.34) 0%, rgba(159,18,57,0.12) 34%, rgba(18,2,6,0.56) 100%)'
      : raceId === 'hybrid'
      ? 'linear-gradient(90deg, rgba(56,189,248,0.24) 0%, rgba(192,132,252,0.12) 50%, rgba(124,58,237,0.30) 100%)'
      : 'radial-gradient(circle at 80% 22%, rgba(168,85,247,0.32) 0%, rgba(124,58,237,0.14) 36%, rgba(4,2,12,0.62) 100%)';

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
            selected ? 'scale-[1.05]' : 'group-hover:scale-[1.03]'
          }`}
        />
      ) : (
        <div className="w-full h-full flex items-center justify-center">
          <RaceCrownEmblem raceId={raceId} className={compact ? 'w-12 h-6' : 'w-28 h-12'} />
        </div>
      )}

      {/* Race-Specific Atmospheric Lighting Layer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 mix-blend-screen opacity-80"
        style={{ background: atmosphereOverlay }}
      />

      {/* Subtle Bottom & Edge Gothic Vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background: compact
            ? 'linear-gradient(180deg, rgba(6,4,14,0.06) 0%, rgba(6,4,14,0.5) 100%)'
            : 'linear-gradient(180deg, rgba(5,3,12,0.12) 0%, rgba(5,3,12,0) 35%, rgba(5,3,12,0.62) 100%)',
        }}
      />

      {/* Subtle Bottom Glowing Pedestal Mist Matching Card Art */}
      {!compact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-10"
          style={{
            background: `linear-gradient(0deg, ${tokens.glowRgba.replace('0.5', '0.32')} 0%, rgba(0,0,0,0) 100%)`,
          }}
        />
      )}

      {/* Animated Inner Specular Aura Rim */}
      {selected && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 animate-aura-breath"
          style={{
            boxShadow: `inset 0 0 26px ${tokens.glowRgba}`,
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
            d="M2 15 L2 2 L15 2 M85 2 L98 2 L98 15 M2 85 L2 98 L15 98 M85 98 L98 98 L98 85"
            fill="none"
            stroke={tokens.frameHighlight}
            strokeWidth="1.7"
            strokeOpacity="0.9"
          />
          <polygon points="5,5 8.5,5 5,8.5" fill={tokens.frameStroke} />
          <polygon points="95,5 91.5,5 95,8.5" fill={tokens.frameStroke} />
          <polygon points="5,95 8.5,95 5,91.5" fill={tokens.frameStroke} />
          <polygon points="95,95 91.5,95 95,91.5" fill={tokens.frameStroke} />
        </svg>
      )}
    </div>
  );
};
