/**
 * Genuine 3D-projected Brilliant-Cut Crystal Diamond Renderer.
 * Projects rotated 3D octagonal gemstone vertices (Table, Crown Girdle, Lower Pavilion, Culet)
 * with back-face refraction + front specular highlights + prismatic rim dispersion + star sparkles.
 */

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedPt {
  sx: number;
  sy: number;
  x: number;
  y: number;
  z: number;
}

interface Facet {
  idx: [number, number, number];
  kind: 'table' | 'crown' | 'pavilion' | 'lower';
}

const SIDES = 8;

// Build canonical 3D brilliant-cut unit diamond vertices (Y-up centered at 0)
const BASE_VERTS: Vec3[] = [];
// 0..7: Top octagonal table ring (radius 0.56, y = -0.68)
for (let i = 0; i < SIDES; i++) {
  const a = (i / SIDES) * Math.PI * 2;
  BASE_VERTS.push({ x: Math.cos(a) * 0.56, y: -0.68, z: Math.sin(a) * 0.56 });
}
// 8..15: Crown girdle ring (radius 1.02, y = -0.22, offset by half step for star facets)
for (let i = 0; i < SIDES; i++) {
  const a = ((i + 0.5) / SIDES) * Math.PI * 2;
  BASE_VERTS.push({ x: Math.cos(a) * 1.02, y: -0.22, z: Math.sin(a) * 1.02 });
}
// 16..23: Mid pavilion facet ring (radius 0.58, y = +0.34)
for (let i = 0; i < SIDES; i++) {
  const a = (i / SIDES) * Math.PI * 2;
  BASE_VERTS.push({ x: Math.cos(a) * 0.58, y: 0.34, z: Math.sin(a) * 0.58 });
}
// 24: Top table center (y = -0.68)
BASE_VERTS.push({ x: 0, y: -0.68, z: 0 });
// 25: Bottom culet tip (y = +1.06)
BASE_VERTS.push({ x: 0, y: 1.06, z: 0 });

const FACETS: Facet[] = [];
for (let i = 0; i < SIDES; i++) {
  const next = (i + 1) % SIDES;
  const tableCenter = 24;
  const culet = 25;
  const t0 = i;
  const t1 = next;
  const g0 = 8 + i;
  const g1 = 8 + next;
  const gPrev = 8 + ((i + SIDES - 1) % SIDES);
  const p0 = 16 + i;
  const p1 = 16 + next;

  // Table pie triangle (wound CCW looking from top -Y)
  FACETS.push({ idx: [tableCenter, t1, t0], kind: 'table' });
  // Crown alternating triangles
  FACETS.push({ idx: [t0, t1, g0], kind: 'crown' });
  FACETS.push({ idx: [t0, g0, gPrev], kind: 'crown' });
  // Upper Pavilion triangles
  FACETS.push({ idx: [gPrev, g0, p0], kind: 'pavilion' });
  FACETS.push({ idx: [g0, p1, p0], kind: 'pavilion' });
  // Lower Culet triangles
  FACETS.push({ idx: [p0, p1, culet], kind: 'lower' });
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function mixRgb(
  c1: [number, number, number],
  c2: [number, number, number],
  t: number
): [number, number, number] {
  const k = clamp(t, 0, 1);
  return [
    Math.round(c1[0] + (c2[0] - c1[0]) * k),
    Math.round(c1[1] + (c2[1] - c1[1]) * k),
    Math.round(c1[2] + (c2[2] - c1[2]) * k),
  ];
}

export interface DiamondRenderOptions {
  glow?: boolean;
  sparkles?: boolean;
  tiltSpeed?: number;
  noWhite?: boolean;
}

export function render3DDiamond(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  phase = 0,
  opts: DiamondRenderOptions = {}
): void {
  const glow = opts.glow ?? true;
  const sparkles = opts.sparkles ?? true;
  const noWhite = opts.noWhite ?? false;
  const rotY = time * 1.9 + phase;
  const rotX = 0.34 + Math.sin(time * 1.35 + phase) * 0.14;
  const rotZ = Math.sin(time * 0.9 + phase) * 0.08;

  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);

  const perspective = 4.2;

  const proj: ProjectedPt[] = BASE_VERTS.map((v) => {
    // Rotate around Y
    const x1 = v.x * cosY - v.z * sinY;
    const z1 = v.x * sinY + v.z * cosY;
    const y1 = v.y;

    // Tilt around X
    const y2 = y1 * cosX - z1 * sinX;
    const z2 = y1 * sinX + z1 * cosX;
    const x2 = x1;

    // Slight Z sway
    const x3 = x2 * cosZ - y2 * sinZ;
    const y3 = x2 * sinZ + y2 * cosZ;
    const z3 = z2;

    const pScale = perspective / (perspective - z3);
    return {
      x: x3,
      y: y3,
      z: z3,
      sx: cx + x3 * radius * pScale,
      sy: cy + y3 * radius * pScale,
    };
  });

  ctx.save();

  if (glow) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const aura = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius * 1.65);
    aura.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.7)' : 'rgba(186, 230, 253, 0.7)');
    aura.addColorStop(0.42, noWhite ? 'rgba(244, 63, 94, 0.42)' : 'rgba(56, 189, 248, 0.38)');
    aura.addColorStop(0.74, noWhite ? 'rgba(168, 85, 247, 0.18)' : 'rgba(99, 102, 241, 0.16)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 1.65, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Compute depth & normal for every facet
  const lightDir: Vec3 = { x: -0.45, y: -0.68, z: 0.58 };
  const lLen = Math.hypot(lightDir.x, lightDir.y, lightDir.z);
  const lx = lightDir.x / lLen;
  const ly = lightDir.y / lLen;
  const lz = lightDir.z / lLen;

  const backFaces: { f: Facet; pts: [ProjectedPt, ProjectedPt, ProjectedPt]; zAvg: number; nz: number; light: number }[] = [];
  const frontFaces: { f: Facet; pts: [ProjectedPt, ProjectedPt, ProjectedPt]; zAvg: number; nz: number; light: number }[] = [];

  for (const f of FACETS) {
    const a = proj[f.idx[0]];
    const b = proj[f.idx[1]];
    const c = proj[f.idx[2]];

    // 3D normal
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;

    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nLen = Math.hypot(nx, ny, nz) || 1;
    nx /= nLen;
    ny /= nLen;
    nz /= nLen;

    const cross2d = (b.sx - a.sx) * (c.sy - a.sy) - (b.sy - a.sy) * (c.sx - a.sx);
    const zAvg = (a.z + b.z + c.z) / 3;
    const dot = nx * lx + ny * ly + nz * lz;
    const item = {
      f,
      pts: [a, b, c] as [ProjectedPt, ProjectedPt, ProjectedPt],
      zAvg,
      nz,
      light: Math.abs(dot),
    };

    if (cross2d < 0) {
      frontFaces.push(item);
    } else {
      backFaces.push(item);
    }
  }

  backFaces.sort((a, b) => a.zAvg - b.zAvg);
  frontFaces.sort((a, b) => a.zAvg - b.zAvg);

  const deepSapphire: [number, number, number] = noWhite ? [127, 29, 29] : [29, 78, 216];
  const royalIndigo: [number, number, number] = noWhite ? [147, 51, 234] : [99, 102, 241];
  const azureCyan: [number, number, number] = noWhite ? [244, 63, 94] : [14, 165, 233];
  const aquaIce: [number, number, number] = noWhite ? [251, 146, 60] : [103, 232, 249];
  const prismPink: [number, number, number] = noWhite ? [192, 132, 252] : [192, 132, 252];
  const pureWhite: [number, number, number] = noWhite ? [253, 224, 71] : [255, 255, 255];

  // 1. Render deep translucent back refractions
  for (const item of backFaces) {
    const [a, b, c] = item.pts;
    const col = mixRgb(deepSapphire, royalIndigo, item.light * 0.75);
    ctx.fillStyle = `rgba(${col[0]}, ${col[1]}, ${col[2]}, 0.78)`;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = noWhite ? 'rgba(251, 146, 60, 0.28)' : 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = Math.max(0.45, radius * 0.035);
    ctx.stroke();
  }

  // 2. Render luminous front faceted faces
  for (const item of frontFaces) {
    const [a, b, c] = item.pts;
    const { f, light } = item;
    let rgb: [number, number, number];
    let alpha = 0.84;

    if (f.kind === 'table') {
      rgb = mixRgb(aquaIce, pureWhite, 0.45 + light * 0.55);
      alpha = 0.88;
    } else if (f.kind === 'crown') {
      const shimmer = Math.pow(light, 1.35);
      rgb = shimmer > 0.72
        ? mixRgb(aquaIce, pureWhite, (shimmer - 0.72) * 3.5)
        : mixRgb(azureCyan, aquaIce, shimmer);
      alpha = 0.85;
    } else if (f.kind === 'pavilion') {
      const prismMix = Math.sin(rotY * 2 + a.x * 3) * 0.5 + 0.5;
      const base = mixRgb(azureCyan, prismPink, prismMix * 0.28);
      rgb = mixRgb(base, pureWhite, Math.pow(light, 2.2) * 0.85);
      alpha = 0.82;
    } else {
      rgb = mixRgb(deepSapphire, azureCyan, light * 0.9);
      alpha = 0.88;
    }

    ctx.fillStyle = `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.closePath();
    ctx.fill();

    if (light > 0.82) {
      ctx.fillStyle = noWhite
        ? `rgba(253, 224, 71, ${(light - 0.82) * 2.8})`
        : `rgba(255, 255, 255, ${(light - 0.82) * 3.4})`;
      ctx.fill();
    }

    ctx.strokeStyle =
      f.kind === 'table' || light > 0.7
        ? noWhite ? 'rgba(253, 224, 71, 0.88)' : 'rgba(255, 255, 255, 0.92)'
        : noWhite ? 'rgba(251, 146, 60, 0.65)' : 'rgba(186, 230, 253, 0.65)';
    ctx.lineWidth = Math.max(0.5, radius * 0.045);
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 3. Orbiting 4-point star sparkles around the rotating 3D gemstone
  if (sparkles && radius >= 6) {
    ctx.globalCompositeOperation = 'lighter';
    for (let s = 0; s < 3; s++) {
      const ang = time * 2.6 + s * 2.094 + phase;
      const sx = cx + Math.cos(ang) * radius * 1.12;
      const sy = cy + Math.sin(ang * 1.3) * radius * 0.78 - radius * 0.15;
      const pulse = Math.max(0, Math.sin(time * 5.8 + s * 2.2 + phase));
      if (pulse < 0.25) continue;
      const g = radius * 0.22 * pulse;
      ctx.fillStyle = noWhite
        ? (s === 0 ? '#fde047' : s === 1 ? '#fb923c' : '#f43f5e')
        : (s === 0 ? '#ffffff' : s === 1 ? '#a5f3fc' : '#e0e7ff');
      ctx.beginPath();
      ctx.moveTo(sx, sy - g);
      ctx.lineTo(sx + g * 0.28, sy - g * 0.28);
      ctx.lineTo(sx + g, sy);
      ctx.lineTo(sx + g * 0.28, sy + g * 0.28);
      ctx.lineTo(sx, sy + g);
      ctx.lineTo(sx - g * 0.28, sy + g * 0.28);
      ctx.lineTo(sx - g, sy);
      ctx.lineTo(sx - g * 0.28, sy - g * 0.28);
      ctx.closePath();
      ctx.fill();
    }
  }

  ctx.restore();
}
