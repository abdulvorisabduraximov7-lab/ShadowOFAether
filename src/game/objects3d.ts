/**
 * Software-Projected, Z-Sorted 3D Primitives for All Small In-World Game Objects:
 * Aether Shards, Health Orbs, Power Orbs, Secret Relics, Checkpoint Waystone Crystals,
 * Breakable Vault Crystals, 3D Pyramid Razor Spikes, Faceted 3D Projectiles,
 * 3D Flickering Torch/Brazier Flame Cores, and 3D Tumbling Crystal Particles.
 */

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface ProjectedVert {
  x: number;
  y: number;
  z: number;
  sx: number;
  sy: number;
}

interface TriDef {
  a: number;
  b: number;
  c: number;
  role: 'lit' | 'mid' | 'core' | 'rim';
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16) || 255,
      parseInt(clean[1] + clean[1], 16) || 255,
      parseInt(clean[2] + clean[2], 16) || 255,
    ];
  }
  const num = parseInt(clean.slice(0, 6), 16);
  if (Number.isNaN(num)) return [125, 211, 252];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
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

function buildBipyramid(sides: number, topY: number, botY: number, radius: number, midY = 0) {
  const verts: Vec3[] = [{ x: 0, y: topY, z: 0 }, { x: 0, y: botY, z: 0 }];
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    verts.push({ x: Math.cos(a) * radius, y: midY, z: Math.sin(a) * radius });
  }
  const tris: TriDef[] = [];
  for (let i = 0; i < sides; i++) {
    const c0 = 2 + i;
    const c1 = 2 + ((i + 1) % sides);
    tris.push({ a: 0, b: c1, c: c0, role: i % 2 === 0 ? 'lit' : 'mid' });
    tris.push({ a: c0, b: c1, c: 1, role: i % 2 === 0 ? 'mid' : 'rim' });
  }
  return { verts, tris };
}

function buildTruncatedOctaOrb() {
  // 14-vertex multi-ring geodesic crystal sphere for Health & Power Orbs
  const verts: Vec3[] = [{ x: 0, y: -1, z: 0 }, { x: 0, y: 1, z: 0 }];
  const rings: { y: number; r: number; off: number }[] = [
    { y: -0.52, r: 0.78, off: 0 },
    { y: 0.0, r: 1.0, off: Math.PI / 6 },
    { y: 0.52, r: 0.78, off: 0 },
  ];
  const n = 6;
  for (const ring of rings) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + ring.off;
      verts.push({ x: Math.cos(a) * ring.r, y: ring.y, z: Math.sin(a) * ring.r });
    }
  }
  const tris: TriDef[] = [];
  const r0 = 2;
  const r1 = 2 + n;
  const r2 = 2 + n * 2;
  for (let i = 0; i < n; i++) {
    const nx = (i + 1) % n;
    tris.push({ a: 0, b: r0 + nx, c: r0 + i, role: 'lit' });
    tris.push({ a: r0 + i, b: r0 + nx, c: r1 + i, role: 'core' });
    tris.push({ a: r0 + nx, b: r1 + nx, c: r1 + i, role: 'mid' });
    tris.push({ a: r1 + i, b: r1 + nx, c: r2 + nx, role: 'mid' });
    tris.push({ a: r1 + i, b: r2 + nx, c: r2 + i, role: 'rim' });
    tris.push({ a: r2 + i, b: r2 + nx, c: 1, role: 'rim' });
  }
  return { verts, tris };
}

const HEX_PRISM = buildBipyramid(6, -1.18, 1.18, 0.72, -0.05);
const OCTA_CORE = buildBipyramid(4, -1.0, 1.0, 0.92, 0);
const GEO_ORB = buildTruncatedOctaOrb();

function drawProjectedPolyhedron(
  ctx: CanvasRenderingContext2D,
  verts: Vec3[],
  tris: TriDef[],
  cx: number,
  cy: number,
  radius: number,
  rotY: number,
  rotX: number,
  rotZ: number,
  palette: {
    lit: [number, number, number];
    mid: [number, number, number];
    core: [number, number, number];
    rim: [number, number, number];
    edge: string;
  },
  emissive = 0.35,
  noWhite = false
): void {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const cosZ = Math.cos(rotZ);
  const sinZ = Math.sin(rotZ);
  const persp = 4.4;

  const proj: ProjectedVert[] = verts.map((v) => {
    const x1 = v.x * cosY - v.z * sinY;
    const z1 = v.x * sinY + v.z * cosY;
    const y1 = v.y;
    const y2 = y1 * cosX - z1 * sinX;
    const z2 = y1 * sinX + z1 * cosX;
    const x3 = x1 * cosZ - y2 * sinZ;
    const y3 = x1 * sinZ + y2 * cosZ;
    const ps = persp / (persp - z2);
    return {
      x: x3,
      y: y3,
      z: z2,
      sx: cx + x3 * radius * ps,
      sy: cy + y3 * radius * ps,
    };
  });

  const sorted: {
    a: ProjectedVert;
    b: ProjectedVert;
    c: ProjectedVert;
    zAvg: number;
    light: number;
    front: boolean;
    role: TriDef['role'];
  }[] = [];

  for (const t of tris) {
    const a = proj[t.a];
    const b = proj[t.b];
    const c = proj[t.c];
    const ux = b.x - a.x;
    const uy = b.y - a.y;
    const uz = b.z - a.z;
    const vx = c.x - a.x;
    const vy = c.y - a.y;
    const vz = c.z - a.z;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const dot = Math.abs(nx * -0.45 + ny * -0.65 + nz * 0.6);
    const cross2d = (b.sx - a.sx) * (c.sy - a.sy) - (b.sy - a.sy) * (c.sx - a.sx);
    sorted.push({
      a,
      b,
      c,
      zAvg: (a.z + b.z + c.z) / 3,
      light: dot,
      front: cross2d < 0,
      role: t.role,
    });
  }

  sorted.sort((m, n) => m.zAvg - n.zAvg);

  const specColor: [number, number, number] = noWhite ? [251, 146, 60] : [255, 255, 255];

  for (const item of sorted) {
    const baseCol =
      item.role === 'lit'
        ? palette.lit
        : item.role === 'core'
        ? palette.core
        : item.role === 'rim'
        ? palette.rim
        : palette.mid;
    const shade = clamp(emissive + item.light * 0.78, 0.2, 1.15);
    const shaded = mixRgb(palette.rim, baseCol, shade);
    const finalCol = item.front && item.light > 0.78
      ? mixRgb(shaded, specColor, (item.light - 0.78) * (noWhite ? 1.8 : 2.8))
      : shaded;

    ctx.fillStyle = item.front
      ? `rgb(${finalCol[0]},${finalCol[1]},${finalCol[2]})`
      : `rgba(${finalCol[0]},${finalCol[1]},${finalCol[2]},0.78)`;
    ctx.beginPath();
    ctx.moveTo(item.a.sx, item.a.sy);
    ctx.lineTo(item.b.sx, item.b.sy);
    ctx.lineTo(item.c.sx, item.c.sy);
    ctx.closePath();
    ctx.fill();

    if (item.front) {
      ctx.strokeStyle = palette.edge;
      ctx.lineWidth = Math.max(0.4, radius * 0.05);
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
}

function drawOrbiting3DRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  tiltX: number,
  tiltZ: number,
  rotY: number,
  color: string,
  lineW: number,
  noWhite = false
) {
  ctx.save();
  ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
  ctx.strokeStyle = color;
  ctx.lineWidth = lineW;
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const cosX = Math.cos(tiltX);
  const sinX = Math.sin(tiltX);
  const cosZ = Math.cos(tiltZ);
  const sinZ = Math.sin(tiltZ);
  if (noWhite) {
    // Hell/Demon mode: crisp rotating angular octagonal diamond brackets (ZERO closed circular halo rings!)
    const segs = 8;
    for (let s = 0; s < 2; s++) {
      ctx.beginPath();
      const startIdx = s * 4;
      for (let k = 0; k <= 3; k++) {
        const i = (startIdx + k) % segs;
        const a = (i / segs) * Math.PI * 2;
        const rx = Math.cos(a) * radius;
        const rz = Math.sin(a) * radius;
        const x1 = rx * cosY - rz * sinY;
        const z1 = rx * sinY + rz * cosY;
        const y2 = -z1 * sinX;
        const z2 = z1 * cosX;
        const x3 = x1 * cosZ - y2 * sinZ;
        const y3 = x1 * sinZ + y2 * cosZ;
        const ps = 4.4 / (4.4 - z2 * 0.14);
        const sx = cx + x3 * ps;
        const sy = cy + y3 * ps;
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
    return;
  }
  ctx.beginPath();
  const steps = 20;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const rx = Math.cos(a) * radius;
    const rz = Math.sin(a) * radius;
    const x1 = rx * cosY - rz * sinY;
    const z1 = rx * sinY + rz * cosY;
    const y2 = -z1 * sinX;
    const z2 = z1 * cosX;
    const x3 = x1 * cosZ - y2 * sinZ;
    const y3 = x1 * sinZ + y2 * cosZ;
    const ps = 4.4 / (4.4 - z2 * 0.14);
    const sx = cx + x3 * ps;
    const sy = cy + y3 * ps;
    if (i === 0) ctx.moveTo(sx, sy);
    else ctx.lineTo(sx, sy);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function render3DAetherShard(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  phase = 0,
  noWhite = false
): void {
  const haloR = Math.max(1.5, Number.isFinite(radius * 1.9) ? radius * 1.9 : 4);
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, 0.8, cx, cy, haloR);
    halo.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.55)' : 'rgba(125, 211, 252, 0.65)');
    halo.addColorStop(0.6, noWhite ? 'rgba(244, 63, 94, 0.24)' : 'rgba(14, 165, 233, 0.25)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProjectedPolyhedron(
    ctx,
    HEX_PRISM.verts,
    HEX_PRISM.tris,
    cx,
    cy,
    radius,
    time * 2.2 + phase,
    0.28 + Math.sin(time * 1.6 + phase) * 0.12,
    Math.sin(time * 1.1 + phase) * 0.12,
    noWhite
      ? {
          lit: [251, 191, 36],
          mid: [249, 115, 22],
          core: [253, 224, 71],
          rim: [127, 29, 29],
          edge: 'rgba(251, 146, 60, 0.72)',
        }
      : {
          lit: [186, 230, 253],
          mid: [56, 189, 248],
          core: [224, 242, 254],
          rim: [7, 89, 133],
          edge: 'rgba(224, 242, 254, 0.72)',
        },
    0.42,
    noWhite
  );

  drawOrbiting3DRing(
    ctx,
    cx,
    cy,
    radius * 1.18,
    1.15,
    Math.sin(time * 1.2 + phase) * 0.3,
    time * 2.0 + phase,
    noWhite ? 'rgba(251, 146, 60, 0.82)' : 'rgba(186, 230, 253, 0.82)',
    0.85,
    noWhite
  );
}

export function render3DHealthOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  phase = 0,
  noWhite = false
): void {
  const hOrbR = Math.max(1.5, Number.isFinite(radius * 2.0) ? radius * 2.0 : 4);
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, 0.8, cx, cy, hOrbR);
    halo.addColorStop(0, 'rgba(251, 113, 133, 0.65)');
    halo.addColorStop(0.55, 'rgba(225, 29, 72, 0.26)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, hOrbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProjectedPolyhedron(
    ctx,
    GEO_ORB.verts,
    GEO_ORB.tris,
    cx,
    cy,
    radius,
    time * 1.8 + phase,
    0.34,
    0.1,
    {
      lit: noWhite ? [251, 113, 133] : [254, 205, 211],
      mid: [244, 63, 94],
      core: noWhite ? [253, 186, 116] : [255, 255, 255],
      rim: [136, 19, 55],
      edge: noWhite ? 'rgba(253, 164, 175, 0.58)' : 'rgba(255, 228, 230, 0.58)',
    },
    0.44,
    noWhite
  );

  // Inner floating vitality diamond glint (avoid vertical + shapes)
  ctx.save();
  ctx.fillStyle = noWhite ? '#fb923c' : '#fde047';
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.44);
  ctx.lineTo(cx + radius * 0.34, cy);
  ctx.lineTo(cx, cy + radius * 0.44);
  ctx.lineTo(cx - radius * 0.34, cy);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  drawOrbiting3DRing(
    ctx,
    cx,
    cy,
    radius * 1.32,
    1.12,
    -0.38,
    time * 2.4 + phase,
    'rgba(253, 164, 175, 0.88)',
    0.9,
    noWhite
  );
}

export function render3DPowerOrb(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  phase = 0,
  noWhite = false
): void {
  const pOrbR = Math.max(1.5, Number.isFinite(radius * 2.15) ? radius * 2.15 : 4);
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, 0.8, cx, cy, pOrbR);
    halo.addColorStop(0, noWhite ? 'rgba(249, 115, 22, 0.72)' : 'rgba(254, 240, 138, 0.82)');
    halo.addColorStop(0.55, 'rgba(249, 115, 22, 0.35)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, pOrbR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProjectedPolyhedron(
    ctx,
    GEO_ORB.verts,
    GEO_ORB.tris,
    cx,
    cy,
    radius * 0.94,
    time * 2.5 + phase,
    0.42,
    0.15,
    {
      lit: noWhite ? [251, 191, 36] : [254, 249, 195],
      mid: [251, 191, 36],
      core: noWhite ? [249, 115, 22] : [255, 255, 255],
      rim: [180, 83, 9],
      edge: noWhite ? 'rgba(251, 146, 60, 0.75)' : 'rgba(254, 243, 199, 0.75)',
    },
    0.52,
    noWhite
  );

  // Twin counter-rotating 3D solar gyroscope rings
  drawOrbiting3DRing(
    ctx,
    cx,
    cy,
    radius * 1.45,
    1.1,
    0.45,
    time * 3.1 + phase,
    noWhite ? 'rgba(251, 191, 36, 0.9)' : 'rgba(254, 240, 138, 0.92)',
    0.95,
    noWhite
  );
  drawOrbiting3DRing(
    ctx,
    cx,
    cy,
    radius * 1.45,
    1.1,
    -0.55,
    -time * 2.7 + phase,
    'rgba(251, 146, 60, 0.85)',
    0.9,
    noWhite
  );
}

export function render3DSecretRelic(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  phase = 0,
  noWhite = false
): void {
  const rRelic = Math.max(2, Number.isFinite(radius * 2.5) ? radius * 2.5 : 5);
  if (Number.isFinite(cx) && Number.isFinite(cy)) {
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const halo = ctx.createRadialGradient(cx, cy, 1, cx, cy, rRelic);
    halo.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.85)' : 'rgba(255, 255, 255, 0.88)');
    halo.addColorStop(0.4, 'rgba(253, 224, 71, 0.52)');
    halo.addColorStop(0.75, noWhite ? 'rgba(244, 63, 94, 0.32)' : 'rgba(56, 189, 248, 0.28)');
    halo.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, rRelic, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Grand central imperial octahedron crystal
  drawProjectedPolyhedron(
    ctx,
    HEX_PRISM.verts,
    HEX_PRISM.tris,
    cx,
    cy,
    radius * 1.05,
    time * 1.85 + phase,
    0.32 + Math.sin(time * 1.4) * 0.14,
    Math.sin(time * 0.9) * 0.1,
    {
      lit: noWhite ? [253, 224, 71] : [255, 255, 255],
      mid: noWhite ? [249, 115, 22] : [253, 224, 71],
      core: noWhite ? [251, 191, 36] : [254, 249, 195],
      rim: [180, 83, 9],
      edge: noWhite ? 'rgba(251, 146, 60, 0.9)' : 'rgba(255, 255, 255, 0.92)',
    },
    0.58,
    noWhite
  );

  // Twin intersecting 3D gimbal rings
  drawOrbiting3DRing(ctx, cx, cy, radius * 1.48, 1.08, 0.48, time * 2.2 + phase, noWhite ? '#f43f5e' : '#67e8f9', 1.05, noWhite);
  drawOrbiting3DRing(ctx, cx, cy, radius * 1.48, 1.08, -0.48, -time * 1.9 + phase, '#fde047', 1.05, noWhite);

  // 2 Orbiting miniature 3D satellite diamond shards
  for (let s = 0; s < 2; s++) {
    const ang = time * 2.8 + s * Math.PI + phase;
    const sx = cx + Math.cos(ang) * radius * 1.38;
    const sy = cy + Math.sin(ang * 1.2) * radius * 0.52;
    drawProjectedPolyhedron(
      ctx,
      OCTA_CORE.verts,
      OCTA_CORE.tris,
      sx,
      sy,
      radius * 0.28,
      time * 4.5 + s,
      0.3,
      0,
      {
        lit: noWhite ? [251, 191, 36] : [255, 255, 255],
        mid: noWhite ? [244, 63, 94] : [103, 232, 249],
        core: noWhite ? [253, 186, 116] : [224, 242, 254],
        rim: noWhite ? [127, 29, 29] : [14, 116, 144],
        edge: noWhite ? 'rgba(251, 146, 60, 0.82)' : 'rgba(255,255,255,0.85)',
      },
      0.7,
      noWhite
    );
  }
}

export function render3DWaystoneCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  active: boolean,
  noWhite = false
): void {
  if (active && Number.isFinite(cx) && Number.isFinite(cy)) {
    const wR = Math.max(2, Number.isFinite(radius * 2.4) ? radius * 2.4 : 6);
    ctx.save();
    ctx.globalCompositeOperation = noWhite ? 'source-over' : 'lighter';
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, wR);
    grad.addColorStop(0, noWhite ? 'rgba(251, 146, 60, 0.72)' : 'rgba(125, 211, 252, 0.72)');
    grad.addColorStop(1, noWhite ? 'rgba(244, 63, 94, 0)' : 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, wR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawProjectedPolyhedron(
    ctx,
    HEX_PRISM.verts,
    HEX_PRISM.tris,
    cx,
    cy,
    radius,
    active ? time * 2.1 : 0.45,
    0.25,
    0,
    active
      ? noWhite
        ? {
            lit: [253, 186, 116],
            mid: [249, 115, 22],
            core: [253, 224, 71],
            rim: [127, 29, 29],
            edge: 'rgba(251, 146, 60, 0.85)',
          }
        : {
            lit: [224, 242, 254],
            mid: [56, 189, 248],
            core: [255, 255, 255],
            rim: [3, 105, 161],
            edge: 'rgba(255, 255, 255, 0.85)',
          }
      : {
          lit: [148, 163, 184],
          mid: [71, 85, 105],
          core: [203, 213, 225],
          rim: [30, 41, 59],
          edge: 'rgba(203, 213, 225, 0.45)',
        },
    active ? 0.52 : 0.22,
    noWhite
  );

  if (active) {
    drawOrbiting3DRing(
      ctx,
      cx,
      cy,
      radius * 1.28,
      1.12,
      Math.sin(time * 2) * 0.25,
      time * 2.5,
      noWhite ? 'rgba(251, 146, 60, 0.85)' : 'rgba(186, 230, 253, 0.85)',
      0.85,
      noWhite
    );
  }
}

export function render3DBreakableCrystal(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  colorHex: string,
  phase = 0,
  noWhite = false
): void {
  const rgb = hexToRgb(colorHex);
  const lit = mixRgb(rgb, noWhite ? [251, 146, 60] : [255, 255, 255], 0.5);
  const rim = mixRgb(rgb, [15, 23, 42], 0.45);
  drawProjectedPolyhedron(
    ctx,
    OCTA_CORE.verts,
    OCTA_CORE.tris,
    cx,
    cy,
    radius,
    time * 1.8 + phase,
    0.34,
    0,
    {
      lit,
      mid: rgb,
      core: noWhite ? [251, 191, 36] : [255, 255, 255],
      rim,
      edge: noWhite ? 'rgba(251, 146, 60, 0.72)' : 'rgba(255, 255, 255, 0.72)',
    },
    0.5,
    noWhite
  );
}

/**
 * Renders a true 3D 4-face square-base razor pyramid spike tilted subtly toward the 2.5D camera.
 */
export function render3DSpikePyramid(
  ctx: CanvasRenderingContext2D,
  centerX: number,
  baseY: number,
  halfW: number,
  height: number,
  lightHex: string,
  midHex: string,
  darkHex: string,
  noWhite = false
): void {
  const tipX = centerX + 0.85;
  const tipY = baseY - height;
  const depthX = 2.0;
  const depthY = -1.6;

  // Back-right shaded pyramid face (visible under 2.5D top-right perspective!)
  ctx.fillStyle = darkHex;
  ctx.beginPath();
  ctx.moveTo(centerX + halfW, baseY);
  ctx.lineTo(centerX + halfW + depthX, baseY + depthY);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
  ctx.fill();

  // Front-right metallic shaded face
  ctx.fillStyle = midHex;
  ctx.beginPath();
  ctx.moveTo(centerX, baseY + 0.5);
  ctx.lineTo(centerX + halfW, baseY);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
  ctx.fill();

  // Front-left sunlit razor face
  ctx.fillStyle = lightHex;
  ctx.beginPath();
  ctx.moveTo(centerX - halfW, baseY);
  ctx.lineTo(centerX, baseY + 0.5);
  ctx.lineTo(tipX, tipY);
  ctx.closePath();
  ctx.fill();

  // Crisp center spine ridge & tip glint
  ctx.strokeStyle = noWhite ? 'rgba(251, 146, 60, 0.55)' : 'rgba(255, 255, 255, 0.62)';
  ctx.lineWidth = 0.55;
  ctx.beginPath();
  ctx.moveTo(centerX, baseY + 0.3);
  ctx.lineTo(tipX, tipY);
  ctx.stroke();

  ctx.fillStyle = noWhite ? lightHex : '#ffffff';
  ctx.beginPath();
  ctx.moveTo(tipX - 0.5, tipY + 2.4);
  ctx.lineTo(tipX, tipY);
  ctx.lineTo(tipX + 0.5, tipY + 2.4);
  ctx.closePath();
  ctx.fill();
}

export function render3DFacetedProjectile(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  angle: number,
  time: number,
  primaryHex: string,
  accentHex: string,
  shape: 'shard' | 'orb',
  noWhite = false
): void {
  const prim = hexToRgb(primaryHex);
  const acc = hexToRgb(accentHex);
  const rim = noWhite ? mixRgb(prim, [5, 2, 10], 0.72) : mixRgb(prim, [15, 23, 42], 0.45);
  const palette = {
    lit: noWhite ? mixRgb(prim, acc, 0.45) : mixRgb(prim, [255, 255, 255], 0.58),
    mid: prim,
    core: acc,
    rim,
    edge: noWhite ? `rgba(${acc[0]}, ${acc[1]}, ${acc[2]}, 0.72)` : 'rgba(255, 255, 255, 0.78)',
  };

  if (shape === 'shard') {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle + Math.PI / 2);
    drawProjectedPolyhedron(
      ctx,
      HEX_PRISM.verts,
      HEX_PRISM.tris,
      0,
      0,
      radius,
      time * 9.5,
      0.22,
      0,
      palette,
      0.58,
      noWhite
    );
    ctx.restore();
  } else {
    drawProjectedPolyhedron(
      ctx,
      GEO_ORB.verts,
      GEO_ORB.tris,
      cx,
      cy,
      radius,
      time * 7.5,
      0.38,
      time * 3,
      palette,
      0.6,
      noWhite
    );
  }
}

export function render3DFlameCore(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  time: number,
  outerHex = '#f97316',
  coreHex = '#fef08a',
  noWhite = false
): void {
  const outer = hexToRgb(outerHex);
  const core = hexToRgb(coreHex);
  const sway = Math.sin(time * 12 + cx) * 0.22;
  drawProjectedPolyhedron(
    ctx,
    HEX_PRISM.verts,
    HEX_PRISM.tris,
    cx,
    cy,
    radius,
    time * 6.5,
    0.2,
    sway,
    {
      lit: core,
      mid: outer,
      core: noWhite ? core : [255, 255, 255],
      rim: mixRgb(outer, [69, 10, 10], 0.45),
      edge: 'rgba(251, 146, 60, 0.55)',
    },
    0.72,
    noWhite
  );
}

/**
 * Lightweight spinning 3D octahedral diamond shard for glowing/medium+ world particles.
 */
export function render3DCrystalParticle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
  phase: number,
  color: string,
  noWhite = false
): void {
  const spin = time * 8 + phase;
  const w = Math.max(0.45, Math.abs(Math.cos(spin)) * size * 0.62);
  const h = size * 0.85;
  const slant = Math.sin(spin * 0.7) * 0.25;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(slant);

  // Left lit facet (dark tinted ember/crimson if noWhite)
  if (noWhite) {
    const rgb = hexToRgb(color);
    const shaded = mixRgb(rgb, [10, 3, 14], 0.45);
    ctx.fillStyle = `rgb(${shaded[0]},${shaded[1]},${shaded[2]})`;
  } else {
    ctx.fillStyle = '#ffffff';
  }
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.lineTo(-w, 0);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  // Right colored facet
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -h);
  ctx.lineTo(w, 0);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}
