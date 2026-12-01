import React, { useEffect, useRef } from 'react';
import { buildUniqueSwordMesh3D, mixRgb, type Vec3 } from '../game/swordGeometry';
import type { SwordDef } from '../game/swords';

interface Sword3DViewProps {
  sword: SwordDef;
  size?: number;
  animate?: boolean;
  interactive?: boolean;
  steady?: boolean;
  className?: string;
}

function buildSwordMesh3D(sword: SwordDef) {
  return buildUniqueSwordMesh3D(sword, 'center');
}

export const Sword3DView: React.FC<Sword3DViewProps> = ({
  sword,
  size = 110,
  animate = false,
  interactive = false,
  steady = false,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dragRotRef = useRef<{ yaw: number; pitch: number; dragging: boolean; lastX: number; lastY: number }>({
    yaw: 0.42,
    pitch: 0.18,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const pxW = Math.round(size * dpr);
    const pxH = Math.round(size * dpr);
    if (canvas.width !== pxW) canvas.width = pxW;
    if (canvas.height !== pxH) canvas.height = pxH;

    const mesh = buildSwordMesh3D(sword);
    const isDemon = sword.rarity === 'demon';
    const isDivine = sword.rarity === 'divine';
    const isImmortal = sword.rarity === 'immortal';
    const isMythic = sword.rarity === 'mythic';
    const isLegendary = sword.rarity === 'legendary';
    const isEpic = sword.rarity === 'epic';
    const isRare = sword.rarity === 'rare';
    const glowColor = sword.glowColor;
    const accColor = sword.accentColor;

    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries.some((e) => e.isIntersecting);
      },
      { threshold: 0.02 }
    );
    io.observe(canvas);

    const startOffset = (sword.designVariant * 0.55) % (Math.PI * 2);
    const renderFrame = (timeSec: number) => {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      const scale = size * 0.42;
      const bobY = animate && !steady ? Math.sin(timeSec * 2.5 + startOffset) * (size * 0.022) : 0;

      // 1. Animated Tiered 3D Aura Halo across ALL 9 rarities (Common..Mythic + Immortal/Divine/Demon)
      {
        ctx.save();
        ctx.globalCompositeOperation = isDemon ? 'source-over' : 'lighter';
        const isUncommon = sword.rarity === 'uncommon';
        const isCommon = sword.rarity === 'common';
        const pulse = animate ? 0.88 + 0.14 * Math.sin(timeSec * 3.4 + startOffset) : 1;
        const auraR =
          size *
          (isDemon || isDivine
            ? 0.56
            : isImmortal
            ? 0.52
            : isMythic || isLegendary
            ? 0.48
            : isEpic || isRare
            ? 0.43
            : isUncommon
            ? 0.38
            : 0.34) *
          pulse;
        const aura = ctx.createRadialGradient(cx, cy, auraR * 0.06, cx, cy, auraR);
        if (isDemon) {
          aura.addColorStop(0, 'rgba(4, 1, 9, 0.92)');
          aura.addColorStop(0.42, `${glowColor}8a`);
          aura.addColorStop(0.76, `${accColor}48`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (isImmortal || isDivine) {
          aura.addColorStop(0, `${sword.secondaryColor}cc`);
          aura.addColorStop(0.42, `${glowColor}88`);
          aura.addColorStop(0.78, `${accColor}44`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (isMythic || isLegendary) {
          aura.addColorStop(0, `${glowColor}aa`);
          aura.addColorStop(0.48, `${accColor}4a`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (isEpic || isRare) {
          aura.addColorStop(0, `${glowColor}7c`);
          aura.addColorStop(0.55, `${accColor}32`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (isUncommon) {
          aura.addColorStop(0, `${glowColor}5c`);
          aura.addColorStop(0.58, `${glowColor}20`);
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        } else if (isCommon) {
          aura.addColorStop(0, `${glowColor}40`);
          aura.addColorStop(0.6, 'rgba(148, 163, 184, 0.16)');
          aura.addColorStop(1, 'rgba(0,0,0,0)');
        }
        ctx.fillStyle = aura;
        ctx.beginPath();
        ctx.arc(cx, cy, auraR, 0, Math.PI * 2);
        ctx.fill();

        // Sculpted Demon Silhouette Framing: Obsidian Bat-Wings, Curved Horns & Rising Hellfire Tongues (ZERO detached sky specks, ZERO white, ZERO rings!)
        if (isDemon && size >= 24) {
          const tNow = animate ? timeSec : startOffset;
          // Sweeping Devil Bat-Wings & Horn Crest behind blade
          if (size >= 36) {
            const wingLift = animate ? Math.sin(tNow * 3.3 + startOffset) * size * 0.024 : 0;
            for (const side of [-1, 1]) {
              ctx.save();
              ctx.globalAlpha = 0.72;
              ctx.fillStyle = side === -1 ? '#120316' : '#1b0411';
              ctx.strokeStyle = side === -1 ? glowColor : '#f43f5e';
              ctx.lineWidth = Math.max(0.85, size * 0.014);
              ctx.beginPath();
              ctx.moveTo(cx + side * size * 0.07, cy + bobY + size * 0.08);
              ctx.lineTo(cx + side * size * 0.32, cy + bobY - size * 0.14 - wingLift);
              ctx.lineTo(cx + side * size * 0.44, cy + bobY - size * 0.26 - wingLift);
              ctx.lineTo(cx + side * size * 0.35, cy + bobY - size * 0.02 - wingLift * 0.5);
              ctx.lineTo(cx + side * size * 0.38, cy + bobY + size * 0.11);
              ctx.lineTo(cx + side * size * 0.22, cy + bobY + size * 0.08);
              ctx.lineTo(cx + side * size * 0.08, cy + bobY + size * 0.21);
              ctx.closePath();
              ctx.fill();
              ctx.stroke();

              // Glowing wing rib vein
              ctx.strokeStyle = '#fb923c';
              ctx.globalAlpha = 0.56;
              ctx.beginPath();
              ctx.moveTo(cx + side * size * 0.08, cy + bobY + size * 0.11);
              ctx.lineTo(cx + side * size * 0.38, cy + bobY - size * 0.21 - wingLift);
              ctx.stroke();
              ctx.restore();
            }
          }

          // Narrow vertical obsidian-crimson glow hugging the sword blade spine
          ctx.save();
          ctx.translate(cx, cy + bobY);
          ctx.scale(0.58, 1.04);
          const coreGlow = ctx.createRadialGradient(0, -size * 0.04, 0.5, 0, -size * 0.04, size * 0.38);
          coreGlow.addColorStop(0, 'rgba(6, 2, 12, 0.92)');
          coreGlow.addColorStop(0.5, `${glowColor}78`);
          coreGlow.addColorStop(0.82, `${accColor}34`);
          coreGlow.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = coreGlow;
          ctx.beginPath();
          ctx.arc(0, -size * 0.04, size * 0.38, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();

          // Roaring lower-blade magma furnace licks staying strictly within pedestal & blade width
          const tongueCount = size >= 52 ? 7 : 4;
          for (let fl = 0; fl < tongueCount; fl++) {
            const frac = fl / (tongueCount - 1) - 0.5;
            const fx = cx + frac * size * 0.38 + Math.sin(tNow * 5.2 + fl * 1.5) * size * 0.014;
            const fBaseY = cy + bobY + size * 0.33;
            const fH = size * (0.16 + 0.07 * Math.abs(Math.sin(tNow * 6.0 + fl * 1.7)));
            ctx.fillStyle = fl % 3 === 0 ? `${glowColor}99` : fl % 3 === 1 ? 'rgba(249, 115, 22, 0.72)' : 'rgba(225, 29, 72, 0.76)';
            ctx.beginPath();
            ctx.moveTo(fx - size * 0.032, fBaseY);
            ctx.quadraticCurveTo(fx - size * 0.012, fBaseY - fH * 0.58, fx + Math.sin(tNow * 6 + fl) * size * 0.02, fBaseY - fH);
            ctx.quadraticCurveTo(fx + size * 0.012, fBaseY - fH * 0.58, fx + size * 0.032, fBaseY);
            ctx.closePath();
            ctx.fill();
          }

          // Tight Dark Crackle Veins hugging the hilt & guard spine (never drifting into empty sky)
          ctx.strokeStyle = '#f43f5e';
          ctx.lineWidth = Math.max(0.95, size * 0.015);
          ctx.globalAlpha = 0.82;
          for (let c = 0; c < 3; c++) {
            const a0 = tNow * 2.1 + c * 2.09;
            const r0 = size * 0.09;
            const r1 = size * 0.22;
            ctx.beginPath();
            ctx.moveTo(cx + Math.cos(a0) * r0, cy + bobY + Math.sin(a0) * r0);
            ctx.lineTo(
              cx + Math.cos(a0 + 0.24) * ((r0 + r1) * 0.54),
              cy + bobY + Math.sin(a0 + 0.24) * ((r0 + r1) * 0.54)
            );
            ctx.lineTo(cx + Math.cos(a0 + 0.06) * r1, cy + bobY + Math.sin(a0 + 0.06) * r1);
            ctx.stroke();
          }
        } else if (isDivine && size >= 24) {
          // Divine Seraphic Pinion Plumes + Solar-Aurora Flame Wisps & Prismatic Sparkle Shards
          const tNow = animate ? timeSec : startOffset;
          if (size >= 40) {
            const wingLift = animate ? Math.sin(tNow * 3.1 + startOffset) * size * 0.025 : 0;
            for (const side of [-1, 1]) {
              ctx.save();
              ctx.globalAlpha = 0.42;
              ctx.fillStyle = side === -1 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(253, 224, 71, 0.72)';
              ctx.beginPath();
              ctx.moveTo(cx + side * size * 0.08, cy + size * 0.12);
              ctx.quadraticCurveTo(cx + side * size * 0.36, cy - size * 0.08 - wingLift, cx + side * size * 0.44, cy - size * 0.26 - wingLift);
              ctx.quadraticCurveTo(cx + side * size * 0.28, cy + size * 0.04, cx + side * size * 0.09, cy + size * 0.24);
              ctx.closePath();
              ctx.fill();
              ctx.restore();
            }
          }
          const plumeCount = size >= 52 ? 6 : 4;
          for (let p = 0; p < plumeCount; p++) {
            const side = p % 2 === 0 ? -1 : 1;
            const rank = Math.floor(p / 2);
            const fx = cx + side * size * (0.14 + rank * 0.11);
            const fy = cy + size * 0.26 - rank * size * 0.08;
            const fh = size * (0.24 + 0.1 * Math.sin(tNow * 5.2 + p * 1.6));
            ctx.fillStyle = p % 3 === 0 ? 'rgba(253, 224, 71, 0.72)' : p % 3 === 1 ? 'rgba(56, 189, 248, 0.68)' : `${accColor}6c`;
            ctx.beginPath();
            ctx.moveTo(fx - size * 0.036, fy);
            ctx.quadraticCurveTo(fx + side * size * 0.06, fy - fh * 0.5, fx + side * size * 0.03, fy - fh);
            ctx.quadraticCurveTo(fx - side * size * 0.01, fy - fh * 0.45, fx + size * 0.036, fy);
            ctx.closePath();
            ctx.fill();
          }
          const moteCount = 7;
          for (let m = 0; m < moteCount; m++) {
            const a = tNow * (1.6 + m * 0.2) + (m * Math.PI * 2) / moteCount + startOffset;
            const mr = size * (0.26 + 0.09 * Math.sin(tNow * 3.1 + m));
            const mx = cx + Math.cos(a) * mr;
            const my = cy + bobY + Math.sin(a) * mr * 0.84;
            ctx.fillStyle = m % 3 === 0 ? '#fde047' : m % 3 === 1 ? '#38bdf8' : accColor;
            ctx.globalAlpha = 0.86;
            const ms = Math.max(1.4, size * 0.032);
            ctx.beginPath();
            ctx.moveTo(mx, my - ms);
            ctx.lineTo(mx + ms * 0.72, my);
            ctx.lineTo(mx, my + ms);
            ctx.lineTo(mx - ms * 0.72, my);
            ctx.closePath();
            ctx.fill();
          }
        } else if (size >= 24 && animate) {
          // Subtle animated wisps/flames for Common..Mythic/Immortal on cards & previews
          const tNow = timeSec;
          const moteCount = isImmortal ? 6 : isMythic || isLegendary ? 5 : isEpic || isRare ? 4 : 3;
          for (let m = 0; m < moteCount; m++) {
            const a = tNow * (1.4 + m * 0.18) + (m * Math.PI * 2) / moteCount + startOffset;
            const mr = size * (0.24 + 0.08 * Math.sin(tNow * 3 + m));
            const mx = cx + Math.cos(a) * mr;
            const my = cy + bobY + Math.sin(a) * mr * 0.82;
            ctx.fillStyle = m % 2 === 0 ? glowColor : accColor;
            ctx.globalAlpha = sword.rarity === 'common' ? 0.35 : sword.rarity === 'uncommon' ? 0.5 : 0.72;
            ctx.beginPath();
            ctx.arc(mx, my, Math.max(1.1, size * (isMythic || isImmortal ? 0.028 : 0.02)), 0, Math.PI * 2);
            ctx.fill();
          }
        }
        ctx.restore();
      }

      // Compute 3D camera angles
      const yaw = interactive
        ? dragRotRef.current.yaw + (animate && !dragRotRef.current.dragging ? Math.sin(timeSec * 0.9) * 0.28 : 0)
        : animate
        ? timeSec * 1.15 + startOffset
        : 0.48 + (sword.designVariant % 4) * 0.12;
      const pitch = interactive
        ? dragRotRef.current.pitch
        : 0.22 + (animate && !steady ? Math.sin(timeSec * 1.4 + startOffset) * 0.1 : 0);
      const roll = animate && !steady ? Math.sin(timeSec * 0.8 + startOffset) * 0.1 : -0.18;

      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      const cosX = Math.cos(pitch);
      const sinX = Math.sin(pitch);
      const cosZ = Math.cos(roll);
      const sinZ = Math.sin(roll);
      const persp = 4.6;

      const projectPt = (pt: Vec3): { sx: number; sy: number; x: number; y: number; z: number } => {
        // Note: invert Y sign visually so blade tip (-1.04) renders UP
        const x1 = pt.x * cosY - pt.z * sinY;
        const z1 = pt.x * sinY + pt.z * cosY;
        const y1 = pt.y;

        const y2 = y1 * cosX - z1 * sinX;
        const z2 = y1 * sinX + z1 * cosX;
        const x2 = x1;

        const x3 = x2 * cosZ - y2 * sinZ;
        const y3 = x2 * sinZ + y2 * cosZ;
        const z3 = z2;

        const ps = persp / (persp - z3);
        return {
          x: x3,
          y: y3,
          z: z3,
          sx: cx + x3 * scale * ps,
          sy: cy + bobY + y3 * scale * ps,
        };
      };

      // Back/Front 3D Orbiting Seals (Demon gets tight guard-hugging diamond collar brackets — ZERO detached floating specks!)
      const drawOrbitRing = (frontHalf: boolean) => {
        if (isDemon) {
          if (size < 36) return;
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          const tNow = animate ? timeSec : startOffset;
          // Tight jagged Demon Horn-Fang Hex Collar around the crossguard & lower blade
          for (let bIdx = 0; bIdx < 2; bIdx++) {
            const bRad = 0.4 + bIdx * 0.09;
            const rotOff = (animate ? tNow * (bIdx === 0 ? 1.25 : -1.35) : 0.35) + bIdx * 0.78;
            const ptsCount = 6;
            const corners: Array<{ sx: number; sy: number; z: number }> = [];
            for (let c = 0; c < ptsCount; c++) {
              const ca = rotOff + (c * Math.PI * 2) / ptsCount;
              const spike = c % 2 === 0 ? 1.15 : 0.86;
              corners.push(
                projectPt({
                  x: Math.cos(ca) * bRad * spike,
                  y: (bIdx === 0 ? -0.14 : 0.06) + Math.sin(ca) * 0.11 * (bIdx === 0 ? 1 : -1),
                  z: Math.sin(ca) * bRad * spike,
                })
              );
            }
            ctx.strokeStyle = bIdx === 0 ? '#f43f5e' : glowColor;
            ctx.lineWidth = Math.max(1.05, size * 0.015);
            ctx.globalAlpha = frontHalf ? 0.88 : 0.38;
            for (let c = 0; c < ptsCount; c++) {
              const p1 = corners[c];
              const p2 = corners[(c + 1) % ptsCount];
              const segFront = (p1.z + p2.z) * 0.5 >= 0;
              if (segFront !== frontHalf) continue;
              ctx.beginPath();
              ctx.moveTo(p1.sx, p1.sy);
              ctx.lineTo(p2.sx, p2.sy);
              ctx.stroke();
            }
          }
          ctx.restore();
          return;
        }
        if (!isRare && !isEpic && !isLegendary && !isMythic && !isImmortal && !isDivine) return;
        const ringCount = isDivine ? 3 : isImmortal ? 2 : isMythic || isLegendary ? 1 : 0;
        if (ringCount === 0) return;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let rIdx = 0; rIdx < ringCount; rIdx++) {
          const rRad = 0.62 + rIdx * 0.14;
          const tilt = (rIdx === 0 ? 0.48 : rIdx === 1 ? -0.52 : 0.85) + (animate ? Math.sin(timeSec * 1.2 + rIdx) * 0.12 : 0);
          const steps = 32;
          ctx.beginPath();
          let started = false;
          for (let s = 0; s <= steps; s++) {
            const a = (s / steps) * Math.PI * 2 + (animate ? timeSec * (rIdx % 2 === 0 ? 1.85 : -2.25) : 0);
            const px = Math.cos(a) * rRad;
            const pz = Math.sin(a) * rRad;
            const py = -0.22 + Math.sin(a) * Math.sin(tilt) * rRad * 0.55;
            const p = projectPt({ x: px, y: py, z: pz });
            const isFront = p.z >= 0;
            if (isFront !== frontHalf) {
              started = false;
              continue;
            }
            if (!started) {
              ctx.moveTo(p.sx, p.sy);
              started = true;
            } else {
              ctx.lineTo(p.sx, p.sy);
            }
          }
          ctx.strokeStyle = rIdx === 0 ? glowColor : rIdx === 1 ? accColor : sword.gemColor;
          ctx.lineWidth = Math.max(1.25, size * 0.019);
          ctx.globalAlpha = frontHalf ? 0.94 : 0.44;
          ctx.stroke();
        }
        ctx.restore();
      };

      drawOrbitRing(false);

      // Project & depth-sort all 3D sword triangles
      const lightDir = { x: -0.45, y: -0.58, z: 0.68 };
      const lLen = Math.hypot(lightDir.x, lightDir.y, lightDir.z);
      const lx = lightDir.x / lLen;
      const ly = lightDir.y / lLen;
      const lz = lightDir.z / lLen;

      const sorted = mesh.map((tri) => {
        const pa = projectPt(tri.v[0]);
        const pb = projectPt(tri.v[1]);
        const pc = projectPt(tri.v[2]);

        const ux = pb.x - pa.x;
        const uy = pb.y - pa.y;
        const uz = pb.z - pa.z;
        const vx = pc.x - pa.x;
        const vy = pc.y - pa.y;
        const vz = pc.z - pa.z;

        let nx = uy * vz - uz * vy;
        let ny = uz * vx - ux * vz;
        let nz = ux * vy - uy * vx;
        const nl = Math.hypot(nx, ny, nz) || 1;
        nx /= nl;
        ny /= nl;
        nz /= nl;

        const zAvg = (pa.z + pb.z + pc.z) / 3;
        const diffuse = Number.isFinite(nx * lx + ny * ly + nz * lz)
          ? Math.max(0, Math.abs(nx * lx + ny * ly + nz * lz))
          : 0;
        // Specular metallic sheen
        const spec = Math.pow(diffuse, 4.5);

        return {
          pa,
          pb,
          pc,
          zAvg,
          diffuse,
          spec,
          color: tri.color,
          emissive: tri.emissive ?? 0.2,
        };
      });

      sorted.sort((a, b) => a.zAvg - b.zAvg);

      const demonSpec: [number, number, number] = sword.id.includes('amethyst') || sword.id.includes('obsidian') ? [147, 51, 234] : [190, 18, 60];
      for (const f of sorted) {
        const shade = Math.min(1.25, f.emissive + f.diffuse * 0.82);
        const lit = mixRgb(
          [Math.round(f.color[0] * 0.36), Math.round(f.color[1] * 0.36), Math.round(f.color[2] * 0.42)],
          f.color,
          shade
        );
        const finalCol = f.spec > 0.45
          ? mixRgb(lit, isDemon ? demonSpec : [255, 255, 255], (f.spec - 0.45) * (isDemon ? 1.1 : 1.45))
          : lit;

        ctx.fillStyle = `rgb(${finalCol[0]}, ${finalCol[1]}, ${finalCol[2]})`;
        ctx.beginPath();
        ctx.moveTo(f.pa.sx, f.pa.sy);
        ctx.lineTo(f.pb.sx, f.pb.sy);
        ctx.lineTo(f.pc.sx, f.pc.sy);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isImmortal || isDivine || isDemon
          ? `${glowColor}78`
          : 'rgba(255, 255, 255, 0.14)';
        ctx.lineWidth = Math.max(0.45, size * 0.005);
        ctx.lineJoin = 'round';
        ctx.stroke();
      }

      drawOrbitRing(true);

      // Orbiting particles for Epic..Divine (Demon stays sleek without floating sky specks!)
      if ((isEpic || isLegendary || isMythic || isImmortal || isDivine) && size >= 52) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const spCount = isDivine ? 7 : isImmortal ? 5 : isMythic ? 4 : 3;
        for (let s = 0; s < spCount; s++) {
          const ang = (animate ? timeSec * 2.2 : 0.7) + (s * Math.PI * 2) / spCount + startOffset;
          const p = projectPt({
            x: Math.cos(ang) * 0.54,
            y: -0.22 + Math.sin(ang * 1.5) * 0.38,
            z: Math.sin(ang) * 0.54,
          });
          if (p.z < -0.25) continue;
          const sr = size * (isDivine || isImmortal ? 0.044 : 0.036);
          if (isDivine) {
            // Crisp golden/azure wing crystal mote
            ctx.fillStyle = s % 2 === 0 ? '#fde047' : '#38bdf8';
            ctx.beginPath();
            ctx.moveTo(p.sx, p.sy - sr * 1.1);
            ctx.lineTo(p.sx + sr * 0.35, p.sy - sr * 0.25);
            ctx.lineTo(p.sx + sr * 1.1, p.sy);
            ctx.lineTo(p.sx + sr * 0.35, p.sy + sr * 0.25);
            ctx.lineTo(p.sx, p.sy + sr * 1.1);
            ctx.lineTo(p.sx - sr * 0.35, p.sy + sr * 0.25);
            ctx.lineTo(p.sx - sr * 1.1, p.sy);
            ctx.lineTo(p.sx - sr * 0.35, p.sy - sr * 0.25);
            ctx.closePath();
            ctx.fill();
          } else {
            ctx.fillStyle = s % 2 === 0 ? '#ffffff' : glowColor;
            ctx.beginPath();
            ctx.moveTo(p.sx, p.sy - sr);
            ctx.lineTo(p.sx + sr * 0.28, p.sy - sr * 0.28);
            ctx.lineTo(p.sx + sr, p.sy);
            ctx.lineTo(p.sx + sr * 0.28, p.sy + sr * 0.28);
            ctx.lineTo(p.sx, p.sy + sr);
            ctx.lineTo(p.sx - sr * 0.28, p.sy + sr * 0.28);
            ctx.lineTo(p.sx - sr, p.sy);
            ctx.lineTo(p.sx - sr * 0.28, p.sy - sr * 0.28);
            ctx.closePath();
            ctx.fill();
          }
        }
        ctx.restore();
      }

      ctx.restore();
    };

    // Always render initial 3D frame immediately
    renderFrame(performance.now() * 0.001);

    if (!animate && !interactive) {
      return () => io.disconnect();
    }

    let rafId = 0;
    const tick = (now: number) => {
      if (visible) {
        renderFrame(now * 0.001);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
    };
  }, [sword, size, animate, interactive, steady]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRotRef.current.dragging = true;
    dragRotRef.current.lastX = e.clientX;
    dragRotRef.current.lastY = e.clientY;
  };

  const onPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!interactive || !dragRotRef.current.dragging) return;
    const dx = e.clientX - dragRotRef.current.lastX;
    const dy = e.clientY - dragRotRef.current.lastY;
    dragRotRef.current.lastX = e.clientX;
    dragRotRef.current.lastY = e.clientY;
    dragRotRef.current.yaw += dx * 0.018;
    dragRotRef.current.pitch = Math.max(-0.9, Math.min(0.9, dragRotRef.current.pitch + dy * 0.014));
  };

  const onPointerUp = () => {
    dragRotRef.current.dragging = false;
  };

  return (
    <canvas
      ref={canvasRef}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      style={{ width: size, height: size }}
      aria-label={`${sword.name} (${sword.rarity}) 3D`}
      className={`select-none ${interactive ? 'cursor-grab active:cursor-grabbing' : ''} ${className}`}
    />
  );
};

interface SwordPedestalBaseProps {
  variant: 'demon' | 'divine';
  scale?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}

export const SwordPedestalBase: React.FC<SwordPedestalBaseProps> = ({
  variant,
  scale = 'md',
  className = '',
}) => {
  const sizeClass =
    scale === 'xs'
      ? 'w-12 h-3.5 -mt-1.5'
      : scale === 'sm'
      ? 'w-16 h-4.5 -mt-2'
      : scale === 'lg'
      ? 'w-44 h-10 -mt-3'
      : 'w-32 h-8 -mt-2.5';

  if (variant === 'demon') {
    return (
      <svg
        viewBox="0 0 180 46"
        aria-hidden="true"
        className={`pointer-events-none shrink-0 overflow-visible drop-shadow-[0_0_18px_rgba(244,63,94,0.85)] ${sizeClass} ${className}`}
      >
        {/* Horned Demon Skull-Altar Plinth + Curved Obsidian Devil Horns & Biting Fangs (ZERO white, ZERO circles) */}
        <path d="M22 36 C4 26 0 10 6 0 C11 14 20 20 34 26 Z" fill="#09020e" stroke="#f43f5e" strokeWidth="1.7" />
        <path d="M158 36 C176 26 180 10 174 0 C169 14 160 20 146 26 Z" fill="#09020e" stroke="#a855f7" strokeWidth="1.7" />
        <polygon points="22,42 36,24 144,24 158,42" fill="#07020c" stroke="#e11d48" strokeWidth="1.8" />
        <polygon points="38,24 52,13 128,13 142,24" fill="#180416" stroke="#fb923c" strokeWidth="1.5" />
        {/* Sharp Biting Altar Fangs */}
        <polygon points="48,24 54,14 60,24" fill="#fb7185" />
        <polygon points="66,24 71,16 76,24" fill="#f97316" />
        <polygon points="104,24 109,16 114,24" fill="#f97316" />
        <polygon points="120,24 126,14 132,24" fill="#a855f7" />
        {/* Magma Fissure Veins */}
        <polyline points="42,38 64,28 84,36 106,27 136,38" fill="none" stroke="#f97316" strokeWidth="1.8" />
        <polygon points="90,10 100,22 90,34 80,22" fill="#e11d48" stroke="#fde047" strokeWidth="1.5" />
        <polygon points="90,16 95,22 90,28 85,22" fill="#fde047" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 180 42"
      aria-hidden="true"
      className={`pointer-events-none shrink-0 overflow-visible drop-shadow-[0_0_16px_rgba(56,189,248,0.75)] ${sizeClass} ${className}`}
    >
      {/* Celestial Sanctuary Stepped Marble Plinth + Winged Gold Finials */}
      <path d="M12 34 L4 16 L28 24 L42 35 Z" fill="#e0f2fe" stroke="#fde047" strokeWidth="1.4" />
      <path d="M168 34 L176 16 L152 24 L138 35 Z" fill="#e0f2fe" stroke="#fde047" strokeWidth="1.4" />
      <polygon points="26,38 38,24 142,24 154,38" fill="#0f294d" stroke="#38bdf8" strokeWidth="1.8" />
      <polygon points="42,24 54,14 126,14 138,24" fill="#1e3a6d" stroke="#fde047" strokeWidth="1.6" />
      <line x1="50" y1="20" x2="130" y2="20" stroke="#67e8f9" strokeWidth="1.4" strokeOpacity="0.85" />
      <polygon points="90,11 98,21 90,31 82,21" fill="#38bdf8" stroke="#fde047" strokeWidth="1.5" />
      <polygon points="90,16 94,21 90,26 86,21" fill="#fef08a" />
    </svg>
  );
};
