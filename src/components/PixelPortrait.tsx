import { useEffect, useRef } from 'react';
import { getBossSprite, getCollectibleSprite, getHeroSprite } from '../game/sprites';

interface PixelPortraitProps {
  kind: 'hero' | 'spirit' | 'boss';
  size?: number;
}

export function PixelPortrait({ kind, size = 56 }: PixelPortraitProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle atmospheric backdrop inside portrait frame
    const bg = ctx.createRadialGradient(32, 24, 4, 32, 32, 36);
    if (kind === 'boss') {
      bg.addColorStop(0, 'rgba(168, 85, 247, 0.35)');
      bg.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
    } else if (kind === 'spirit') {
      bg.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
      bg.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
    } else {
      bg.addColorStop(0, 'rgba(37, 99, 235, 0.35)');
      bg.addColorStop(1, 'rgba(15, 23, 42, 0.95)');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (kind === 'hero') {
      const spr = getHeroSprite('idle', 0, 1);
      ctx.drawImage(spr, 2, 2, 60, 60);
    } else if (kind === 'boss') {
      const spr = getBossSprite('malakor', 0, -1);
      ctx.drawImage(spr, 0, 0, 64, 64);
    } else {
      const crystal = getCollectibleSprite('aether_shard');
      ctx.drawImage(crystal, 8, 8, 48, 48);
    }
  }, [kind]);

  return (
    <canvas
      ref={canvasRef}
      width={64}
      height={64}
      style={{ width: size, height: size }}
      className="pixelated shrink-0 rounded-md bg-slate-950 border-2 border-slate-700/90 shadow-inner"
    />
  );
}
