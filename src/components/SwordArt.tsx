import React, { useEffect, useRef } from 'react';
import { render3DDiamond } from '../game/diamond3d';
import { type SwordDef } from '../game/swords';
import { Sword3DView } from './Sword3DView';

interface SwordArtProps {
  sword: SwordDef;
  size?: number;
  animate?: boolean;
  interactive?: boolean;
  steady?: boolean;
  className?: string;
}

export const SwordArt: React.FC<SwordArtProps> = ({
  sword,
  size = 84,
  animate = true,
  interactive = false,
  steady = false,
  className = '',
}) => {
  return (
    <Sword3DView
      sword={sword}
      size={size}
      animate={animate}
      interactive={interactive}
      steady={steady}
      className={className}
    />
  );
};

interface SpinningDiamondIconProps {
  size?: number;
  className?: string;
}

/**
 * Genuine 3D Projected Brilliant-Cut Crystal Diamond Icon.
 * Used across Main Menu, HUD, Armory, Gacha, Modals & Rewards so every diamond
 * in the entire game renders as a live spinning 3D gem.
 */
export const SpinningDiamondIcon: React.FC<SpinningDiamondIconProps> = ({
  size = 18,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<number>(Math.random() * Math.PI * 2);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    const pad = Math.max(4, Math.round(size * 0.28));
    const cssSize = size + pad * 2;
    canvas.width = Math.round(cssSize * dpr);
    canvas.height = Math.round(cssSize * dpr);

    let rafId = 0;
    let isVisible = true;
    const start = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - start) * 0.001;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cssSize, cssSize);
      render3DDiamond(
        ctx,
        cssSize / 2,
        cssSize / 2,
        Math.max(4.5, size * 0.43),
        t,
        phaseRef.current,
        {
          glow: true,
          sparkles: size >= 15,
        }
      );
    };

    const tick = (now: number) => {
      if (!isVisible) {
        rafId = 0;
        return;
      }
      drawFrame(now);
      rafId = requestAnimationFrame(tick);
    };

    const obs =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries[0]?.isIntersecting ?? true;
              isVisible = visible;
              if (visible && !rafId) {
                rafId = requestAnimationFrame(tick);
              }
            },
            { threshold: 0.01 }
          )
        : null;

    if (obs) obs.observe(canvas);
    drawFrame(performance.now());
    rafId = requestAnimationFrame(tick);

    return () => {
      if (obs) obs.disconnect();
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [size]);

  const pad = Math.max(4, Math.round(size * 0.28));

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <canvas
        ref={canvasRef}
        className="pointer-events-none block"
        style={{
          width: size + pad * 2,
          height: size + pad * 2,
          margin: -pad,
        }}
      />
    </span>
  );
};
