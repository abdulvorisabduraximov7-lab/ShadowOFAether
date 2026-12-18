/**
 * Jolt Physics & Skeletal/Hair Simulation Module (TypeScript adaptation of Jolt Physics)
 *
 * Implements core algorithms adapted from the Jolt Physics Engine architecture:
 * 1. PhysicsSettings & Symplectic Euler + Baumgarte/Slop constants
 * 2. AABBTreeBuilder + TriangleSplitterBinning (SAH binned BVH spatial acceleration)
 * 3. RayAABox + LinearCast swept continuous collision detection (CCD)
 * 4. OrientedBox (SAT) + ClosestPoint swept segment collision tests
 * 5. LinearCurve + SkeletalAnimation / SkeletonPose smooth angle & joint blending
 * 6. HairIntegrate / HairUpdateVelocity XPBD multi-substep strand/cape solver
 */

// ---------------------------------------------------------------------------
// PhysicsSettings constants (adapted from Jolt PhysicsSettings.h)
// ---------------------------------------------------------------------------
export const JOLT_PENETRATION_SLOP = 0.02;
export const JOLT_BAUMGARTE = 0.25;
export const JOLT_COLLISION_TOLERANCE = 1e-4;
export const JOLT_SPECULATIVE_CONTACT_DIST = 0.02;

export interface JoltAABB {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  kind?: 'solid' | 'breakable';
  tx?: number;
  ty?: number;
}

export interface JoltRayHit {
  hit: boolean;
  fraction: number; // 0..1 along ray segment
  x: number;
  y: number;
  normalX: number;
  normalY: number;
  box: JoltAABB | null;
}

export interface JoltSweepHit {
  hit: boolean;
  fraction: number; // 0..1 time of impact
  normalX: number;
  normalY: number;
  box: JoltAABB | null;
}

export interface JoltOBB2D {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
  angle: number; // radians
}

// ---------------------------------------------------------------------------
// Math, LinearCurve & Quaternion/Angle SLERP (Math.h, LinearCurve.cpp, SkeletalAnimation.cpp)
// ---------------------------------------------------------------------------

export function joltClamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

export function joltLerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Shortest-arc angular interpolation (2D analog of Quat::SLERP in SkeletalAnimation.cpp) */
export function joltSlerpAngle(a: number, b: number, t: number): number {
  let diff = b - a;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

export interface JoltCurvePoint {
  x: number;
  y: number;
}

/** Piecewise-linear curve matching Jolt::LinearCurve::GetValue */
export class JoltLinearCurve {
  private points: JoltCurvePoint[];

  constructor(points: JoltCurvePoint[] = []) {
    this.points = [...points].sort((a, b) => a.x - b.x);
  }

  public addPoint(x: number, y: number): void {
    this.points.push({ x, y });
    this.points.sort((a, b) => a.x - b.x);
  }

  public getValue(x: number): number {
    const n = this.points.length;
    if (n === 0) return 0;
    if (x <= this.points[0].x) return this.points[0].y;
    if (x >= this.points[n - 1].x) return this.points[n - 1].y;

    let lo = 0;
    let hi = n - 1;
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1;
      if (this.points[mid].x <= x) lo = mid;
      else hi = mid;
    }
    const p0 = this.points[lo];
    const p1 = this.points[hi];
    const span = p1.x - p0.x;
    if (span <= 1e-6) return p0.y;
    const t = (x - p0.x) / span;
    return p0.y + (p1.y - p0.y) * t;
  }
}

// ---------------------------------------------------------------------------
// ClosestPoint & OrientedBox (ClosestPoint.h, OrientedBox.h, GJKClosestPoint.h)
// ---------------------------------------------------------------------------

export function closestPointOnSegment2D(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  px: number,
  py: number
): { x: number; y: number; t: number; distSq: number } {
  const abx = bx - ax;
  const aby = by - ay;
  const lenSq = abx * abx + aby * aby;
  if (lenSq <= 1e-8) {
    const dx = px - ax;
    const dy = py - ay;
    return { x: ax, y: ay, t: 0, distSq: dx * dx + dy * dy };
  }
  const t = joltClamp(((px - ax) * abx + (py - ay) * aby) / lenSq, 0, 1);
  const cx = ax + abx * t;
  const cy = ay + aby * t;
  const dx = px - cx;
  const dy = py - cy;
  return { x: cx, y: cy, t, distSq: dx * dx + dy * dy };
}

/**
 * Branchless Slab Ray-vs-AABB intersection (adapted directly from Jolt RayAABox.h)
 * Tests ray segment P(t) = origin + t * delta for t in [0, 1].
 */
export function rayVsAABoxSlab(
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  minX: number,
  minY: number,
  maxX: number,
  maxY: number
): { hit: boolean; tMin: number; tMax: number; normalX: number; normalY: number } {
  let tNear = 0;
  let tFar = 1;
  let normalX = 0;
  let normalY = 0;

  if (Math.abs(dx) < 1e-8) {
    if (ox < minX || ox > maxX) {
      return { hit: false, tMin: 1, tMax: 0, normalX: 0, normalY: 0 };
    }
  } else {
    const invX = 1 / dx;
    let tx1 = (minX - ox) * invX;
    let tx2 = (maxX - ox) * invX;
    let nx = -1;
    if (tx1 > tx2) {
      const tmp = tx1;
      tx1 = tx2;
      tx2 = tmp;
      nx = 1;
    }
    if (tx1 > tNear) {
      tNear = tx1;
      normalX = nx;
      normalY = 0;
    }
    if (tx2 < tFar) tFar = tx2;
    if (tNear > tFar) {
      return { hit: false, tMin: 1, tMax: 0, normalX: 0, normalY: 0 };
    }
  }

  if (Math.abs(dy) < 1e-8) {
    if (oy < minY || oy > maxY) {
      return { hit: false, tMin: 1, tMax: 0, normalX: 0, normalY: 0 };
    }
  } else {
    const invY = 1 / dy;
    let ty1 = (minY - oy) * invY;
    let ty2 = (maxY - oy) * invY;
    let ny = -1;
    if (ty1 > ty2) {
      const tmp = ty1;
      ty1 = ty2;
      ty2 = tmp;
      ny = 1;
    }
    if (ty1 > tNear) {
      tNear = ty1;
      normalX = 0;
      normalY = ny;
    }
    if (ty2 < tFar) tFar = ty2;
    if (tNear > tFar) {
      return { hit: false, tMin: 1, tMax: 0, normalX: 0, normalY: 0 };
    }
  }

  return { hit: true, tMin: tNear, tMax: tFar, normalX, normalY };
}

/**
 * Swept AABB-vs-AABB LinearCast test (adapted from Jolt LinearCast + Minkowski difference).
 * Sweeps box (x, y, w, h) along (dx, dy) against static box, returning exact TOI in [0, 1].
 */
export function sweepBoxVsAABox(
  x: number,
  y: number,
  w: number,
  h: number,
  dx: number,
  dy: number,
  box: JoltAABB
): { hit: boolean; fraction: number; normalX: number; normalY: number } {
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const cx = x + halfW;
  const cy = y + halfH;
  const slab = rayVsAABoxSlab(
    cx,
    cy,
    dx,
    dy,
    box.minX - halfW,
    box.minY - halfH,
    box.maxX + halfW,
    box.maxY + halfH
  );
  if (!slab.hit) {
    return { hit: false, fraction: 1, normalX: 0, normalY: 0 };
  }
  return {
    hit: true,
    fraction: slab.tMin,
    normalX: slab.normalX,
    normalY: slab.normalY,
  };
}

/**
 * Swept moving box against target AABB (used for fast projectile CCD vs enemies/boss/player).
 */
export function sweptBoxOverlapsAABB(
  prevX: number,
  prevY: number,
  dx: number,
  dy: number,
  w: number,
  h: number,
  tx: number,
  ty: number,
  tw: number,
  th: number
): boolean {
  // Fast broadphase rejection
  const minX = dx >= 0 ? prevX : prevX + dx;
  const maxX = (dx >= 0 ? prevX + dx : prevX) + w;
  const minY = dy >= 0 ? prevY : prevY + dy;
  const maxY = (dy >= 0 ? prevY + dy : prevY) + h;
  if (maxX <= tx || minX >= tx + tw || maxY <= ty || minY >= ty + th) {
    return false;
  }
  if (Math.abs(dx) < 2 && Math.abs(dy) < 2) {
    return true;
  }
  const res = sweepBoxVsAABox(prevX, prevY, w, h, dx, dy, {
    minX: tx,
    minY: ty,
    maxX: tx + tw,
    maxY: ty + th,
  });
  return res.hit;
}

/**
 * Separating Axis Theorem (SAT) overlap between a rotated OrientedBox2D and an AABB
 * (adapted from Jolt OrientedBox.h / ConvexSupport.h).
 */
export function obbOverlapsAABB(
  obb: JoltOBB2D,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const rHalfW = rw * 0.5;
  const rHalfH = rh * 0.5;
  const rCx = rx + rHalfW;
  const rCy = ry + rHalfH;
  const tx = obb.cx - rCx;
  const ty = obb.cy - rCy;

  const cos = Math.cos(obb.angle);
  const sin = Math.sin(obb.angle);
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);

  // 1. Test AABB X and Y axes
  const obbProjX = obb.halfW * absCos + obb.halfH * absSin;
  if (Math.abs(tx) > rHalfW + obbProjX) return false;

  const obbProjY = obb.halfW * absSin + obb.halfH * absCos;
  if (Math.abs(ty) > rHalfH + obbProjY) return false;

  // 2. Test OBB local X axis (cos, sin)
  const distAlongU = Math.abs(tx * cos + ty * sin);
  const rProjU = rHalfW * absCos + rHalfH * absSin;
  if (distAlongU > obb.halfW + rProjU) return false;

  // 3. Test OBB local Y axis (-sin, cos)
  const distAlongV = Math.abs(-tx * sin + ty * cos);
  const rProjV = rHalfW * absSin + rHalfH * absCos;
  if (distAlongV > obb.halfH + rProjV) return false;

  return true;
}

// ---------------------------------------------------------------------------
// SAH Binned BVH Tree (AABBTreeBuilder.cpp + TriangleSplitterBinning.cpp)
// ---------------------------------------------------------------------------

interface BVHNode {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  left: BVHNode | null;
  right: BVHNode | null;
  boxes: JoltAABB[] | null;
}

function boxPerimeter(minX: number, minY: number, maxX: number, maxY: number): number {
  return 2 * (Math.max(0, maxX - minX) + Math.max(0, maxY - minY));
}

export class JoltAABoxTree {
  private root: BVHNode | null = null;
  private allBoxes: JoltAABB[] = [];
  private readonly numBins = 8; // From TriangleSplitterBinning.cpp (8-bin SAH)
  private readonly leafThreshold = 4;

  public build(boxes: JoltAABB[]): void {
    this.allBoxes = boxes;
    if (boxes.length === 0) {
      this.root = null;
      return;
    }
    const indices = new Array<number>(boxes.length);
    for (let i = 0; i < boxes.length; i++) indices[i] = i;
    this.root = this.buildRecursive(indices, 0, indices.length);
  }

  public get boxCount(): number {
    return this.allBoxes.length;
  }

  private buildRecursive(indices: number[], start: number, end: number): BVHNode {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    let centMinX = Infinity;
    let centMinY = Infinity;
    let centMaxX = -Infinity;
    let centMaxY = -Infinity;

    for (let i = start; i < end; i++) {
      const b = this.allBoxes[indices[i]];
      if (b.minX < minX) minX = b.minX;
      if (b.minY < minY) minY = b.minY;
      if (b.maxX > maxX) maxX = b.maxX;
      if (b.maxY > maxY) maxY = b.maxY;
      const cx = (b.minX + b.maxX) * 0.5;
      const cy = (b.minY + b.maxY) * 0.5;
      if (cx < centMinX) centMinX = cx;
      if (cy < centMinY) centMinY = cy;
      if (cx > centMaxX) centMaxX = cx;
      if (cy > centMaxY) centMaxY = cy;
    }

    const count = end - start;
    if (count <= this.leafThreshold) {
      const leafBoxes: JoltAABB[] = [];
      for (let i = start; i < end; i++) leafBoxes.push(this.allBoxes[indices[i]]);
      return { minX, minY, maxX, maxY, left: null, right: null, boxes: leafBoxes };
    }

    // SAH Binned Splitting (TriangleSplitterBinning::Split) across X and Y axes
    let bestCost = Infinity;
    let bestAxis: 0 | 1 = 0;
    let bestSplitCoord = 0;

    const bins = this.numBins;
    const binMinX = new Float64Array(bins);
    const binMinY = new Float64Array(bins);
    const binMaxX = new Float64Array(bins);
    const binMaxY = new Float64Array(bins);
    const binCount = new Int32Array(bins);

    for (let axis: 0 | 1 = 0; axis <= 1; axis = (axis + 1) as 0 | 1) {
      const cMin = axis === 0 ? centMinX : centMinY;
      const cMax = axis === 0 ? centMaxX : centMaxY;
      const span = cMax - cMin;
      if (span < 1e-4) continue;

      for (let b = 0; b < bins; b++) {
        binMinX[b] = Infinity;
        binMinY[b] = Infinity;
        binMaxX[b] = -Infinity;
        binMaxY[b] = -Infinity;
        binCount[b] = 0;
      }

      const scale = bins / span;
      for (let i = start; i < end; i++) {
        const box = this.allBoxes[indices[i]];
        const c = axis === 0 ? (box.minX + box.maxX) * 0.5 : (box.minY + box.maxY) * 0.5;
        let bIdx = Math.floor((c - cMin) * scale);
        if (bIdx < 0) bIdx = 0;
        else if (bIdx >= bins) bIdx = bins - 1;
        binCount[bIdx]++;
        if (box.minX < binMinX[bIdx]) binMinX[bIdx] = box.minX;
        if (box.minY < binMinY[bIdx]) binMinY[bIdx] = box.minY;
        if (box.maxX > binMaxX[bIdx]) binMaxX[bIdx] = box.maxX;
        if (box.maxY > binMaxY[bIdx]) binMaxY[bIdx] = box.maxY;
      }

      // Sweep left-to-right & right-to-left to evaluate SAH costs at bin boundaries
      for (let split = 1; split < bins; split++) {
        let lMinX = Infinity,
          lMinY = Infinity,
          lMaxX = -Infinity,
          lMaxY = -Infinity,
          lCount = 0;
        for (let b = 0; b < split; b++) {
          if (binCount[b] === 0) continue;
          lCount += binCount[b];
          if (binMinX[b] < lMinX) lMinX = binMinX[b];
          if (binMinY[b] < lMinY) lMinY = binMinY[b];
          if (binMaxX[b] > lMaxX) lMaxX = binMaxX[b];
          if (binMaxY[b] > lMaxY) lMaxY = binMaxY[b];
        }
        let rMinX = Infinity,
          rMinY = Infinity,
          rMaxX = -Infinity,
          rMaxY = -Infinity,
          rCount = 0;
        for (let b = split; b < bins; b++) {
          if (binCount[b] === 0) continue;
          rCount += binCount[b];
          if (binMinX[b] < rMinX) rMinX = binMinX[b];
          if (binMinY[b] < rMinY) rMinY = binMinY[b];
          if (binMaxX[b] > rMaxX) rMaxX = binMaxX[b];
          if (binMaxY[b] > rMaxY) rMaxY = binMaxY[b];
        }
        if (lCount === 0 || rCount === 0) continue;
        const cost =
          boxPerimeter(lMinX, lMinY, lMaxX, lMaxY) * lCount +
          boxPerimeter(rMinX, rMinY, rMaxX, rMaxY) * rCount;
        if (cost < bestCost) {
          bestCost = cost;
          bestAxis = axis;
          bestSplitCoord = cMin + (split * span) / bins;
        }
      }
      if (axis === 1) break;
    }

    let mid = start;
    if (bestCost < Infinity) {
      let lo = start;
      let hi = end - 1;
      while (lo <= hi) {
        const box = this.allBoxes[indices[lo]];
        const c = bestAxis === 0 ? (box.minX + box.maxX) * 0.5 : (box.minY + box.maxY) * 0.5;
        if (c < bestSplitCoord) {
          lo++;
        } else {
          const tmp = indices[lo];
          indices[lo] = indices[hi];
          indices[hi] = tmp;
          hi--;
        }
      }
      mid = lo;
    }

    // Fallback median partition if degenerate centroids
    if (mid <= start || mid >= end) {
      mid = (start + end) >> 1;
    }

    const left = this.buildRecursive(indices, start, mid);
    const right = this.buildRecursive(indices, mid, end);
    return { minX, minY, maxX, maxY, left, right, boxes: null };
  }

  /** Broadphase AABB overlap query against the BVH */
  public queryBox(minX: number, minY: number, maxX: number, maxY: number, out: JoltAABB[] = []): JoltAABB[] {
    if (!this.root) return out;
    const stack: BVHNode[] = [this.root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node.maxX <= minX || node.minX >= maxX || node.maxY <= minY || node.minY >= maxY) {
        continue;
      }
      if (node.boxes) {
        for (let i = 0; i < node.boxes.length; i++) {
          const b = node.boxes[i];
          if (b.maxX > minX && b.minX < maxX && b.maxY > minY && b.minY < maxY) {
            out.push(b);
          }
        }
      } else {
        if (node.left) stack.push(node.left);
        if (node.right) stack.push(node.right);
      }
    }
    return out;
  }

  /** Raycast segment (ox, oy) -> (ox + dx, oy + dy) against static BVH */
  public rayCast(ox: number, oy: number, dx: number, dy: number): JoltRayHit {
    const result: JoltRayHit = {
      hit: false,
      fraction: 1,
      x: ox + dx,
      y: oy + dy,
      normalX: 0,
      normalY: 0,
      box: null,
    };
    if (!this.root) return result;

    const stack: Array<{ node: BVHNode; tMin: number }> = [];
    const rootHit = rayVsAABoxSlab(
      ox,
      oy,
      dx,
      dy,
      this.root.minX,
      this.root.minY,
      this.root.maxX,
      this.root.maxY
    );
    if (!rootHit.hit) return result;
    stack.push({ node: this.root, tMin: rootHit.tMin });

    while (stack.length > 0) {
      const item = stack.pop()!;
      if (item.tMin >= result.fraction) continue;
      const node = item.node;

      if (node.boxes) {
        for (let i = 0; i < node.boxes.length; i++) {
          const b = node.boxes[i];
          const hit = rayVsAABoxSlab(ox, oy, dx, dy, b.minX, b.minY, b.maxX, b.maxY);
          if (hit.hit && hit.tMin < result.fraction) {
            result.hit = true;
            result.fraction = hit.tMin;
            result.x = ox + dx * hit.tMin;
            result.y = oy + dy * hit.tMin;
            result.normalX = hit.normalX;
            result.normalY = hit.normalY;
            result.box = b;
          }
        }
      } else {
        let hL: ReturnType<typeof rayVsAABoxSlab> | null = null;
        let hR: ReturnType<typeof rayVsAABoxSlab> | null = null;
        if (node.left) {
          const r = rayVsAABoxSlab(
            ox,
            oy,
            dx,
            dy,
            node.left.minX,
            node.left.minY,
            node.left.maxX,
            node.left.maxY
          );
          if (r.hit && r.tMin < result.fraction) hL = r;
        }
        if (node.right) {
          const r = rayVsAABoxSlab(
            ox,
            oy,
            dx,
            dy,
            node.right.minX,
            node.right.minY,
            node.right.maxX,
            node.right.maxY
          );
          if (r.hit && r.tMin < result.fraction) hR = r;
        }
        // Push farther child first so closer child pops first (best-first pruning)
        if (hL && hR) {
          if (hL.tMin < hR.tMin) {
            stack.push({ node: node.right!, tMin: hR.tMin });
            stack.push({ node: node.left!, tMin: hL.tMin });
          } else {
            stack.push({ node: node.left!, tMin: hL.tMin });
            stack.push({ node: node.right!, tMin: hR.tMin });
          }
        } else if (hL) {
          stack.push({ node: node.left!, tMin: hL.tMin });
        } else if (hR) {
          stack.push({ node: node.right!, tMin: hR.tMin });
        }
      }
    }

    return result;
  }

  /** Fast line-of-sight query using BVH raycast */
  public hasLineOfSight(ax: number, ay: number, bx: number, by: number): boolean {
    const hit = this.rayCast(ax, ay, bx - ax, by - ay);
    return !hit.hit || hit.fraction >= 0.98;
  }

  /**
   * Swept AABB LinearCast along (dx, dy) against static BVH boxes.
   * Expands BVH bounding boxes cleanly by moving box half-extents.
   */
  public sweepBox(x: number, y: number, w: number, h: number, dx: number, dy: number): JoltSweepHit {
    const result: JoltSweepHit = {
      hit: false,
      fraction: 1,
      normalX: 0,
      normalY: 0,
      box: null,
    };
    if (!this.root) return result;

    const halfW = w * 0.5;
    const halfH = h * 0.5;
    const cx = x + halfW;
    const cy = y + halfH;

    const stack: Array<{ node: BVHNode; tMin: number }> = [];
    const rootHit = rayVsAABoxSlab(
      cx,
      cy,
      dx,
      dy,
      this.root.minX - halfW,
      this.root.minY - halfH,
      this.root.maxX + halfW,
      this.root.maxY + halfH
    );
    if (!rootHit.hit) return result;
    stack.push({ node: this.root, tMin: rootHit.tMin });

    while (stack.length > 0) {
      const item = stack.pop()!;
      if (item.tMin >= result.fraction) continue;
      const node = item.node;

      if (node.boxes) {
        for (let i = 0; i < node.boxes.length; i++) {
          const b = node.boxes[i];
          const hit = rayVsAABoxSlab(
            cx,
            cy,
            dx,
            dy,
            b.minX - halfW,
            b.minY - halfH,
            b.maxX + halfW,
            b.maxY + halfH
          );
          if (hit.hit && hit.tMin < result.fraction) {
            result.hit = true;
            result.fraction = hit.tMin;
            result.normalX = hit.normalX;
            result.normalY = hit.normalY;
            result.box = b;
          }
        }
      } else {
        if (node.left) {
          const r = rayVsAABoxSlab(
            cx,
            cy,
            dx,
            dy,
            node.left.minX - halfW,
            node.left.minY - halfH,
            node.left.maxX + halfW,
            node.left.maxY + halfH
          );
          if (r.hit && r.tMin < result.fraction) stack.push({ node: node.left, tMin: r.tMin });
        }
        if (node.right) {
          const r = rayVsAABoxSlab(
            cx,
            cy,
            dx,
            dy,
            node.right.minX - halfW,
            node.right.minY - halfH,
            node.right.maxX + halfW,
            node.right.maxY + halfH
          );
          if (r.hit && r.tMin < result.fraction) stack.push({ node: node.right, tMin: r.tMin });
        }
      }
    }

    return result;
  }
}

/**
 * Helper to merge contiguous grid cells into clean horizontal AABB spans
 * for compact, shallow BVH trees (mirroring Jolt TriangleSplitter + AABBTreeBuilder).
 */
export function buildGridBoxes(
  mapW: number,
  mapH: number,
  tileSize: number,
  isSolid: (tx: number, ty: number) => boolean,
  isBreakable: (tx: number, ty: number) => boolean
): JoltAABB[] {
  const boxes: JoltAABB[] = [];
  for (let ty = 0; ty < mapH; ty++) {
    let runStart = -1;
    for (let tx = 0; tx <= mapW; tx++) {
      const solid = tx < mapW && isSolid(tx, ty);
      const breakable = tx < mapW && isBreakable(tx, ty);
      if (breakable) {
        if (runStart !== -1) {
          boxes.push({
            minX: runStart * tileSize,
            minY: ty * tileSize,
            maxX: tx * tileSize,
            maxY: (ty + 1) * tileSize,
            kind: 'solid',
          });
          runStart = -1;
        }
        boxes.push({
          minX: tx * tileSize,
          minY: ty * tileSize,
          maxX: (tx + 1) * tileSize,
          maxY: (ty + 1) * tileSize,
          kind: 'breakable',
          tx,
          ty,
        });
      } else if (solid) {
        if (runStart === -1) runStart = tx;
      } else if (runStart !== -1) {
        boxes.push({
          minX: runStart * tileSize,
          minY: ty * tileSize,
          maxX: tx * tileSize,
          maxY: (ty + 1) * tileSize,
          kind: 'solid',
        });
        runStart = -1;
      }
    }
  }
  return boxes;
}

// ---------------------------------------------------------------------------
// XPBD Hair / Cape / Scarf Strand Solver (HairIntegrate + HairUpdateVelocity)
// ---------------------------------------------------------------------------

export interface JoltStrandNode {
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
}

export interface JoltStrandConfig {
  nodeCount: number;
  segmentLength: number;
  gravity: number;
  linearDamping: number;
  bendStiffness: number;
  maxVelocity: number;
  subSteps: number;
}

/**
 * Multi-substep XPBD strand physics adapted directly from Jolt's HairIntegrate / HairUpdateVelocity:
 * - Symplectic integration + exponential linear damping (exp(-linearDamping * subDt))
 * - Multi-iteration XPBD distance constraints + 2nd-order angular bend stiffness
 * - Body capsule & floor collision pushout with Coulomb surface friction
 * - Teleport / blink velocity clamping so sudden dashes never stretch or pop the cape
 */
export class JoltStrandChain {
  public readonly nodes: JoltStrandNode[] = [];
  private cfg: JoltStrandConfig;

  constructor(startX: number, startY: number, cfg: Partial<JoltStrandConfig> = {}) {
    this.cfg = {
      nodeCount: cfg.nodeCount ?? 9,
      segmentLength: cfg.segmentLength ?? 1.85,
      gravity: cfg.gravity ?? 72,
      linearDamping: cfg.linearDamping ?? 5.4,
      bendStiffness: cfg.bendStiffness ?? 0.28,
      maxVelocity: cfg.maxVelocity ?? 280,
      subSteps: cfg.subSteps ?? 4,
    };
    this.reset(startX, startY);
  }

  public reset(anchorX: number, anchorY: number, dir = -1): void {
    this.nodes.length = 0;
    for (let i = 0; i < this.cfg.nodeCount; i++) {
      const x = anchorX + dir * i * this.cfg.segmentLength * 0.85;
      const y = anchorY + i * 0.35;
      this.nodes.push({ x, y, prevX: x, prevY: y, vx: 0, vy: 0 });
    }
  }

  public step(
    dt: number,
    anchorX: number,
    anchorY: number,
    facing: 1 | -1,
    bodyVx: number,
    bodyVy: number,
    worldTime: number,
    floorY?: number | null
  ): void {
    if (this.nodes.length === 0 || dt <= 0) return;

    // Teleport safety guard (if hero blinked > 44px in one step, re-anchor smoothly)
    const rootDx = anchorX - this.nodes[0].x;
    const rootDy = anchorY - this.nodes[0].y;
    if (rootDx * rootDx + rootDy * rootDy > 44 * 44) {
      for (let i = 0; i < this.nodes.length; i++) {
        this.nodes[i].x += rootDx * 0.82;
        this.nodes[i].y += rootDy * 0.82;
        this.nodes[i].prevX = this.nodes[i].x;
        this.nodes[i].prevY = this.nodes[i].y;
        this.nodes[i].vx *= 0.2;
        this.nodes[i].vy *= 0.2;
      }
    }

    const subSteps = this.cfg.subSteps;
    const subDt = dt / subSteps;
    const damp = Math.exp(-this.cfg.linearDamping * subDt);
    const segLen = this.cfg.segmentLength;
    const maxV = this.cfg.maxVelocity;

    // Directional wind + aerodynamic slipstream trail from Hero Kael's motion
    const windBaseX = -facing * 42 - bodyVx * 0.22;
    const speedMag = Math.hypot(bodyVx, bodyVy);
    const flutterAmp = 24 + Math.min(48, speedMag * 0.16);

    for (let s = 0; s < subSteps; s++) {
      // Pin root node cleanly to collar/shoulder anchor
      this.nodes[0].x = anchorX;
      this.nodes[0].y = anchorY;
      this.nodes[0].prevX = anchorX;
      this.nodes[0].prevY = anchorY;
      this.nodes[0].vx = bodyVx;
      this.nodes[0].vy = bodyVy;

      // 1. HairIntegrate: Exponential velocity damping + wind/gravity + Symplectic Euler predict
      for (let i = 1; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        n.prevX = n.x;
        n.prevY = n.y;

        const frac = i / (this.nodes.length - 1);
        const wave = Math.sin(worldTime * 12.5 - i * 0.95) * flutterAmp * frac;
        const gustX = windBaseX * (0.55 + frac * 0.75) + Math.cos(worldTime * 8.5 - i * 0.7) * 14 * frac;
        const accY = this.cfg.gravity * (0.65 + frac * 0.5) + wave - bodyVy * 0.12;

        n.vx = (n.vx + gustX * subDt) * damp;
        n.vy = (n.vy + accY * subDt) * damp;

        // Bend resistance pulling gently away from body back toward trailing tail
        if (i >= 2 && this.cfg.bendStiffness > 0) {
          const p2 = this.nodes[i - 2];
          const p1 = this.nodes[i - 1];
          const targetX = p1.x + (p1.x - p2.x);
          const targetY = p1.y + (p1.y - p2.y);
          n.vx += (targetX - n.x) * this.cfg.bendStiffness * 18 * subDt;
          n.vy += (targetY - n.y) * this.cfg.bendStiffness * 18 * subDt;
        }

        n.x += n.vx * subDt;
        n.y += n.vy * subDt;
      }

      // 2. XPBD Distance Constraints + Floor Collision Plane Pushout (with Coulomb friction)
      for (let iter = 0; iter < 2; iter++) {
        for (let i = 1; i < this.nodes.length; i++) {
          const prev = this.nodes[i - 1];
          const cur = this.nodes[i];
          const dx = cur.x - prev.x;
          const dy = cur.y - prev.y;
          const dist = Math.hypot(dx, dy) || 1e-5;
          const diff = (dist - segLen) / dist;

          if (i === 1) {
            cur.x -= dx * diff;
            cur.y -= dy * diff;
          } else {
            // Mass-weighted XPBD split (0.35 parent, 0.65 child for smooth trailing inertia)
            prev.x += dx * diff * 0.25;
            prev.y += dy * diff * 0.25;
            cur.x -= dx * diff * 0.75;
            cur.y -= dy * diff * 0.75;
          }

          // Floor contact plane pushout & surface friction (HairIntegrate.hlsl)
          if (floorY !== null && floorY !== undefined && cur.y > floorY - 0.6) {
            cur.y = floorY - 0.6;
            const slideDx = cur.x - cur.prevX;
            cur.prevX = cur.x - slideDx * 0.68; // Coulomb friction attenuation
          }
        }
      }

      // 3. HairUpdateVelocity: Compute velocity from delta position & clamp extremes
      const invSubDt = 1 / Math.max(1e-5, subDt);
      for (let i = 1; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        let vx = (n.x - n.prevX) * invSubDt;
        let vy = (n.y - n.prevY) * invSubDt;
        const vMag = Math.hypot(vx, vy);
        if (vMag > maxV) {
          const scale = maxV / vMag;
          vx *= scale;
          vy *= scale;
        }
        n.vx = vx;
        n.vy = vy;
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Skeletal Pose & Joint Interpolation (SkeletalAnimation.cpp + SkeletonPose.h)
// ---------------------------------------------------------------------------

export interface JoltSmoothedPose {
  forwardLean: number;
  bobY: number;
  backArmAng: number;
  frontArmPitch: number;
  swordAngle: number;
  extendReach: number;
}

export class JoltPoseBlender {
  private poses = new Map<string, JoltSmoothedPose>();

  public blend(
    key: string,
    target: JoltSmoothedPose,
    dt: number,
    blendRate = 24,
    snapImmediately = false
  ): JoltSmoothedPose {
    const existing = this.poses.get(key);
    if (!existing || snapImmediately || dt <= 0) {
      const copy = { ...target };
      this.poses.set(key, copy);
      return copy;
    }
    const alpha = 1 - Math.exp(-blendRate * dt);
    existing.forwardLean = joltLerp(existing.forwardLean, target.forwardLean, alpha);
    existing.bobY = joltLerp(existing.bobY, target.bobY, alpha);
    existing.backArmAng = joltSlerpAngle(existing.backArmAng, target.backArmAng, alpha);
    existing.frontArmPitch = joltSlerpAngle(existing.frontArmPitch, target.frontArmPitch, alpha);
    existing.swordAngle = joltSlerpAngle(existing.swordAngle, target.swordAngle, alpha);
    existing.extendReach = joltLerp(existing.extendReach, target.extendReach, alpha);
    return existing;
  }

  public clear(): void {
    this.poses.clear();
  }
}

export const sharedHeroPoseBlender = new JoltPoseBlender();
