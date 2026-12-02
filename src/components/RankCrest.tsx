import React, { useId } from 'react';
import { PLAYER_RANKS, type PlayerRankId } from '../game/ranks';

interface RankCrestProps {
  rankId: PlayerRankId;
  size?: number;
  animate?: boolean;
  className?: string;
}

export const RankCrest: React.FC<RankCrestProps> = ({
  rankId,
  size = 56,
  animate = false,
  className = '',
}) => {
  const uid = useId().replace(/:/g, '');
  const meta = PLAYER_RANKS[rankId] ?? PLAYER_RANKS.starter;

  const isDemon = rankId === 'demon';
  const isDivine = rankId === 'divine';
  const isOwner = rankId === 'owner';
  const isLegendary = rankId === 'legendary';
  const isHero = rankId === 'hero';
  const isAdvanced = rankId === 'advanced';
  const isCommon = rankId === 'common';
  const isNovice = rankId === 'novice';
  const highTier = isHero || isLegendary || isDivine || isDemon || isOwner;

  const outerRimLight = isOwner
    ? '#fef08a'
    : isDivine
    ? '#fffbeb'
    : isDemon
    ? '#fca5a5'
    : isLegendary
    ? '#fde68a'
    : isHero
    ? '#fbcfe8'
    : isAdvanced
    ? '#e9d5ff'
    : isCommon
    ? '#bfdbfe'
    : isNovice
    ? '#bbf7d0'
    : '#f1f5f9';

  const shieldCoreDark = isOwner
    ? '#16072b'
    : isDemon
    ? '#28040a'
    : isDivine
    ? '#3a2706'
    : isLegendary
    ? '#381e04'
    : isHero
    ? '#390822'
    : isAdvanced
    ? '#210a3b'
    : isCommon
    ? '#0b1e49'
    : isNovice
    ? '#052915'
    : '#1a2436';

  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-label={`${meta.name} Rank`}
    >
      {/* Ambient Animated Backglow */}
      {animate && (
        <div
          aria-hidden="true"
          className="absolute inset-0 rounded-full blur-md opacity-70 animate-crest-pulse pointer-events-none"
          style={{
            background: `radial-gradient(circle, ${meta.glowColor}99 0%, ${meta.secondaryColor}44 45%, transparent 74%)`,
          }}
        />
      )}

      {/* Counter-rotating Celestial / Abyssal Outer Magic Ring on high tiers */}
      {animate && highTier && (
        <svg
          aria-hidden="true"
          viewBox="0 0 96 96"
          width={size}
          height={size}
          className="absolute inset-0 pointer-events-none animate-rune-ring-spin opacity-65"
        >
          <circle
            cx="48"
            cy="48"
            r="43"
            fill="none"
            stroke={meta.primaryColor}
            strokeWidth="1"
            strokeDasharray="3 5"
          />
          <circle cx="48" cy="5" r="1.8" fill={outerRimLight} />
          <circle cx="91" cy="48" r="1.6" fill={meta.primaryColor} />
          <circle cx="48" cy="91" r="1.8" fill={outerRimLight} />
          <circle cx="5" cy="48" r="1.6" fill={meta.primaryColor} />
        </svg>
      )}

      {animate && (isDivine || isDemon || isOwner) && (
        <svg
          aria-hidden="true"
          viewBox="0 0 96 96"
          width={size}
          height={size}
          className="absolute inset-0 pointer-events-none animate-rune-ring-reverse opacity-45"
        >
          <polygon
            points="48,7 77,19 89,48 77,77 48,89 19,77 7,48 19,19"
            fill="none"
            stroke={isDemon ? '#f97316' : outerRimLight}
            strokeWidth="0.9"
            strokeDasharray="5 4"
          />
        </svg>
      )}

      <svg
        viewBox="0 0 96 96"
        width={size}
        height={size}
        className="relative overflow-visible"
        style={{
          filter: `drop-shadow(0 0 ${Math.max(4, Math.round(size * 0.16))}px ${meta.glowColor}bb)`,
        }}
      >
        <defs>
          <linearGradient id={`rim-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.9" />
            <stop offset="22%" stopColor={outerRimLight} />
            <stop offset="58%" stopColor={meta.primaryColor} />
            <stop offset="100%" stopColor={meta.secondaryColor} />
          </linearGradient>
          <linearGradient id={`core-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={meta.secondaryColor} />
            <stop offset="55%" stopColor={shieldCoreDark} />
            <stop offset="100%" stopColor="#03050a" />
          </linearGradient>
          <linearGradient id={`emblem-${uid}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="32%" stopColor={outerRimLight} />
            <stop offset="100%" stopColor={meta.primaryColor} />
          </linearGradient>
          <linearGradient id={`sheen-${uid}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0.34" />
            <stop offset="48%" stopColor="#ffffff" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Divine / Owner Radiant Sunburst Halo behind shield */}
        {(isDivine || isOwner) && (
          <g>
            <ellipse
              cx="48"
              cy="13"
              rx="20"
              ry="5"
              fill="none"
              stroke={isOwner ? '#fde047' : '#fef08a'}
              strokeWidth="2.5"
              opacity="0.96"
            />
            <ellipse
              cx="48"
              cy="13"
              rx="14"
              ry="3"
              fill="none"
              stroke="#ffffff"
              strokeWidth="1"
              opacity="0.7"
            />
          </g>
        )}

        {/* Demon Rising Hellfire Plumes */}
        {isDemon && (
          <g className={animate ? 'animate-flame-lick' : undefined}>
            <path
              d="M23 32 C16 20, 20 8, 28 14 C25 22, 28 28, 32 32 Z"
              fill="#f97316"
              opacity="0.78"
            />
            <path
              d="M73 32 C80 20, 76 8, 68 14 C71 22, 68 28, 64 32 Z"
              fill="#f97316"
              opacity="0.78"
            />
            <path
              d="M48 8 C42 18, 43 24, 48 26 C53 24, 54 18, 48 8 Z"
              fill="#ef4444"
              opacity="0.88"
            />
          </g>
        )}

        {/* Feathered Side Wings (Hero, Legendary, Divine, Owner) */}
        {(isHero || isLegendary || isDivine || isOwner) && (
          <g
            fill={`url(#emblem-${uid})`}
            stroke={meta.secondaryColor}
            strokeWidth="1.2"
            strokeLinejoin="round"
          >
            {/* Left Multi-Feathered Wing */}
            <path d="M25 36 C10 26, 4 13, 9 9 C14 16, 21 21, 29 24 C17 26, 8 23, 7 29 C13 31, 19 32, 26 35 C15 37, 9 38, 11 43 C16 43, 21 41, 26 42 C18 45, 14 47, 16 51 C20 50, 24 48, 27 48 Z" />
            {/* Right Multi-Feathered Wing */}
            <path d="M71 36 C86 26, 92 13, 87 9 C82 16, 75 21, 67 24 C79 26, 88 23, 89 29 C83 31, 77 32, 70 35 C81 37, 87 38, 85 43 C80 43, 75 41, 70 42 C78 45, 82 47, 80 51 C76 50, 72 48, 69 48 Z" />
          </g>
        )}

        {/* Demon Curved Obsidian-Crimson Horns & Side Claws */}
        {isDemon && (
          <g fill={`url(#rim-${uid})`} stroke="#450a0a" strokeWidth="1.4" strokeLinejoin="round">
            <path d="M27 28 C14 21, 10 8, 18 4 C19 12, 24 17, 34 20 Z" />
            <path d="M69 28 C82 21, 86 8, 78 4 C77 12, 72 17, 62 20 Z" />
            <path d="M20 40 L8 36 L17 48 Z" />
            <path d="M76 40 L88 36 L79 48 Z" />
          </g>
        )}

        {/* Owner Triple-Gemmed Sovereign Crown */}
        {isOwner && (
          <g>
            <path
              d="M30 26 L33 13 L41 20 L48 8 L55 20 L63 13 L66 26 Z"
              fill={`url(#emblem-${uid})`}
              stroke="#6d28d9"
              strokeWidth="1.3"
              strokeLinejoin="round"
            />
            <circle cx="48" cy="8.5" r="2.7" fill="#38bdf8" stroke="#ffffff" strokeWidth="0.7" />
            <circle cx="33" cy="13.5" r="2.1" fill="#f43f5e" stroke="#ffffff" strokeWidth="0.6" />
            <circle cx="63" cy="13.5" r="2.1" fill="#34d399" stroke="#ffffff" strokeWidth="0.6" />
          </g>
        )}

        {/* Ornate Outer Shield Silhouette */}
        <path
          d={
            isAdvanced || isCommon || isLegendary || isDivine || isOwner || isDemon
              ? 'M48 16 L58 22 L72 20 L74 45 C74 62, 62 74, 48 83 C34 74, 22 62, 22 45 L24 20 L38 22 Z'
              : 'M48 18 L70 25 L71 47 C71 63, 61 73, 48 82 C35 73, 25 63, 25 47 L26 25 Z'
          }
          fill={`url(#rim-${uid})`}
          stroke="#05070e"
          strokeWidth="2"
          strokeLinejoin="round"
        />

        {/* Inner Engraved Basin */}
        <path
          d="M48 22 L66 28 L66 46 C66 59, 57 69, 48 76 C39 69, 30 59, 30 46 L30 28 Z"
          fill={`url(#core-${uid})`}
          stroke={outerRimLight}
          strokeOpacity="0.55"
          strokeWidth="1.15"
        />

        {/* Subtle Inner Filigree Frame */}
        <path
          d="M48 26 L61 31 L61 46 C61 56, 54 64, 48 70 C42 64, 35 56, 35 46 L35 31 Z"
          fill="none"
          stroke={meta.primaryColor}
          strokeOpacity="0.32"
          strokeWidth="0.85"
        />

        {/* Corner Rivets for Forged Feel */}
        <circle cx="29" cy="25" r="1.4" fill={outerRimLight} opacity="0.8" />
        <circle cx="67" cy="25" r="1.4" fill={outerRimLight} opacity="0.8" />

        {/* Rank-Specific Centerpiece */}
        {rankId === 'starter' && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M48 33 L52 44 L63 48 L52 52 L48 63 L44 52 L33 48 L44 44 Z" />
            <circle cx="48" cy="48" r="3" fill="#475569" />
          </g>
        )}

        {isNovice && (
          <g>
            <path d="M48 32 L60 47 L48 63 L36 47 Z" fill={`url(#emblem-${uid})`} />
            <path d="M48 38 L54 47 L48 56 L42 47 Z" fill="#14532d" opacity="0.75" />
            <circle cx="48" cy="47" r="2.6" fill="#4ade80" />
          </g>
        )}

        {isCommon && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M48 30 L52 43 L65 47 L52 51 L48 64 L44 51 L31 47 L44 43 Z" />
            <path d="M38 37 L46 45 L44 47 L36 39 Z" opacity="0.88" />
            <path d="M58 37 L50 45 L52 47 L60 39 Z" opacity="0.88" />
            <path d="M38 57 L46 49 L44 47 L36 55 Z" opacity="0.88" />
            <path d="M58 57 L50 49 L52 47 L60 55 Z" opacity="0.88" />
            <circle cx="48" cy="47" r="2.8" fill="#1d4ed8" />
          </g>
        )}

        {isAdvanced && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M35 56 L35 38 L42 45 L48 31 L54 45 L61 38 L61 56 Z" />
            <rect x="37" y="58.5" width="22" height="3.4" rx="1.2" />
            <circle cx="48" cy="49" r="2.8" fill="#6b21a8" />
          </g>
        )}

        {isHero && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M48 30 L53 41 L65 39 L56 50 L48 63 L40 50 L31 39 L43 41 Z" />
            <circle cx="48" cy="47" r="4" fill="#be185d" stroke="#fbcfe8" strokeWidth="1" />
          </g>
        )}

        {isLegendary && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M34 56 L33 37 L41 45 L48 30 L55 45 L63 37 L62 56 Z" />
            <circle cx="48" cy="49" r="3.4" fill="#b45309" stroke="#fef08a" strokeWidth="1" />
            <path d="M39 60 L57 60 L54 64 L42 64 Z" />
          </g>
        )}

        {isDivine && (
          <g fill={`url(#emblem-${uid})`}>
            <path d="M48 29 L54 40 L63 38 L55 49 L48 65 L41 49 L33 38 L42 40 Z" />
            <circle cx="48" cy="45" r="3.5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1" />
            <path d="M37 45 L60 45" stroke="#fef08a" strokeWidth="0.9" opacity="0.6" />
          </g>
        )}

        {isDemon && (
          <g>
            {/* Crimson Demon Skull + Glowing Eyes */}
            <path
              d="M37 38 C37 30, 59 30, 59 38 L61 48 L55 55 L53 62 L43 62 L41 55 L35 48 Z"
              fill={`url(#emblem-${uid})`}
              stroke="#450a0a"
              strokeWidth="1.2"
            />
            <polygon
              points="40,44 46,46.5 41.5,49"
              fill={animate ? '#fde047' : '#ef4444'}
              stroke="#450a0a"
              strokeWidth="0.6"
            />
            <polygon
              points="56,44 50,46.5 54.5,49"
              fill={animate ? '#fde047' : '#ef4444'}
              stroke="#450a0a"
              strokeWidth="0.6"
            />
            <polygon points="47,51 49,51 48,55" fill="#450a0a" />
            <path
              d="M44 58 L44 62 M48 57 L48 62 M52 58 L52 62"
              stroke="#450a0a"
              strokeWidth="1.3"
            />
          </g>
        )}

        {isOwner && (
          <g>
            {/* Sovereign Cosmic Star + Twin Swords */}
            <path d="M37 60 L58 36 L60 38 L39 62 Z" fill="#fef08a" opacity="0.88" />
            <path d="M59 60 L38 36 L36 38 L57 62 Z" fill="#fef08a" opacity="0.88" />
            <path
              d="M48 28 L53 41 L66 46 L53 51 L48 64 L43 51 L30 46 L43 41 Z"
              fill={`url(#emblem-${uid})`}
            />
            <circle cx="48" cy="46" r="4.5" fill="#6d28d9" stroke="#fef08a" strokeWidth="1.4" />
            <circle cx="48" cy="46" r="1.8" fill="#38bdf8" />
          </g>
        )}

        {/* Specular Diagonal Bevel Sheen Overlay */}
        <path
          d="M48 22 L66 28 L66 43 C54 46, 40 53, 30 49 L30 28 Z"
          fill={`url(#sheen-${uid})`}
        />

        {/* Twinkling Accent Sparks on High Ranks */}
        {animate && highTier && (
          <g>
            <circle cx="19" cy="24" r="1.7" fill="#ffffff" className="animate-star-twinkle" />
            <circle cx="77" cy="24" r="1.7" fill={outerRimLight} className="animate-star-twinkle" />
            <circle cx="48" cy="87" r="1.5" fill={meta.primaryColor} className="animate-star-twinkle" />
          </g>
        )}

        {/* Bottom Accent Diamond Clasp */}
        <polygon
          points="48,77 53,83 48,89 43,83"
          fill={outerRimLight}
          stroke="#05070e"
          strokeWidth="1.4"
        />
      </svg>
    </div>
  );
};
