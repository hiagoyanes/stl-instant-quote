import type { ParsedStlMesh } from './stl-parser';

export const BUILD_PLATE_MM = { x: 220, y: 220, z: 250 } as const;
export const OVERHANG_COS_THRESHOLD = -Math.SQRT1_2; // -0.70710678 (>45° from Z-up vertical)
export const BED_CONTACT_NORMAL_THRESHOLD = -0.95;
export const BED_CONTACT_Z_TOLERANCE_MM = 0.5;
export const SUSPICIOUS_MIN_DIM_MM = 12;
export const SUSPICIOUS_MAX_DIM_MM = 1000;

export type ScaleWarning = 'too_small' | 'too_large' | null;

export interface GeometryMetrics {
  dimensionsMm: { x: number; y: number; z: number };
  boundingBoxMm: {
    min: [number, number, number];
    max: [number, number, number];
  };
  signedVolumeCm3: number;
  volumeCm3: number;
  openEdges: number | null;
  invertedNormals: boolean;
  isOpenMesh: boolean;
  surfaceAreaCm2: number;
  overhangAreaCm2: number;
  overhangAreaPercent: number;
  /** 1 if triangle is an overhang >45° (excluding bed contact), 0 otherwise. */
  overhangTriangleMask: Uint8Array;
  contactAreaCm2: number;
  slendernessRatio: number;
  exceedsBuildPlate: boolean;
  scaleWarning: ScaleWarning;
  triangleCount: number;
}

export function analyzeGeometry(
  mesh: ParsedStlMesh,
  scaleFactor = 1,
  knownEdges?: number | null,
): GeometryMetrics {
  const { positions, triangleCount } = mesh;
  const s = scaleFactor > 0 && Number.isFinite(scaleFactor) ? scaleFactor : 1;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;

  // Pass 1: bounding box (zero allocations)
  for (let i = 0; i < positions.length; i += 3) {
    const x = positions[i]! * s;
    const y = positions[i + 1]! * s;
    const z = positions[i + 2]! * s;
    if (x < minX) minX = x;
    if (y < minY) minY = y;
    if (z < minZ) minZ = z;
    if (x > maxX) maxX = x;
    if (y > maxY) maxY = y;
    if (z > maxZ) maxZ = z;
  }

  const dimX = Math.max(0, maxX - minX);
  const dimY = Math.max(0, maxY - minY);
  const dimZ = Math.max(0, maxZ - minZ);

  const bedZLimit = minZ + BED_CONTACT_Z_TOLERANCE_MM;
  const overhangTriangleMask = new Uint8Array(triangleCount);

  let signedVolumeMm3Six = 0;
  let surfaceAreaMm2 = 0;
  let overhangAreaMm2 = 0;
  let contactAreaMm2 = 0;

  // Pass 2: volume, surface area, bed contact, and overhangs (>45° in Z-up)
  for (let t = 0; t < triangleCount; t++) {
    const base = t * 9;
    const x0 = positions[base]! * s;
    const y0 = positions[base + 1]! * s;
    const z0 = positions[base + 2]! * s;

    const x1 = positions[base + 3]! * s;
    const y1 = positions[base + 4]! * s;
    const z1 = positions[base + 5]! * s;

    const x2 = positions[base + 6]! * s;
    const y2 = positions[base + 7]! * s;
    const z2 = positions[base + 8]! * s;

    // Signed tetrahedral volume * 6 = v0 · (v1 × v2)
    const c12x = y1 * z2 - z1 * y2;
    const c12y = z1 * x2 - x1 * z2;
    const c12z = x1 * y2 - y1 * x2;
    signedVolumeMm3Six += x0 * c12x + y0 * c12y + z0 * c12z;

    // Edge cross product for triangle area and normal
    const ux = x1 - x0;
    const uy = y1 - y0;
    const uz = z1 - z0;
    const vx = x2 - x0;
    const vy = y2 - y0;
    const vz = z2 - z0;

    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const crossLen = Math.hypot(nx, ny, nz);

    if (crossLen <= 1e-12) continue;

    const areaMm2 = 0.5 * crossLen;
    surfaceAreaMm2 += areaMm2;

    const unitNz = nz / crossLen;
    const isOnBed = z0 <= bedZLimit && z1 <= bedZLimit && z2 <= bedZLimit;
    const isBedContact = isOnBed && unitNz < BED_CONTACT_NORMAL_THRESHOLD;

    if (isBedContact) {
      contactAreaMm2 += areaMm2;
    } else if (!isOnBed && unitNz < OVERHANG_COS_THRESHOLD) {
      overhangAreaMm2 += areaMm2;
      overhangTriangleMask[t] = 1;
    }
  }

  const signedVolumeCm3 = signedVolumeMm3Six / 6000;
  const volumeCm3 = Math.abs(signedVolumeCm3);
  const openEdges =
    knownEdges === undefined ? countOpenEdges(positions, triangleCount, s) : knownEdges;
  const isOpenMesh = openEdges !== null ? openEdges > 0 : volumeCm3 < 1e-6;
  const surfaceAreaCm2 = surfaceAreaMm2 / 100;
  const overhangAreaCm2 = overhangAreaMm2 / 100;
  const contactAreaCm2 = contactAreaMm2 / 100;
  const overhangAreaPercent = surfaceAreaCm2 > 0 ? (overhangAreaCm2 / surfaceAreaCm2) * 100 : 0;

  const maxDim = Math.max(dimX, dimY, dimZ);
  const minDim = Math.min(dimX, dimY, dimZ);
  const slendernessRatio = maxDim / Math.max(0.1, minDim);

  const exceedsBuildPlate =
    dimX > BUILD_PLATE_MM.x || dimY > BUILD_PLATE_MM.y || dimZ > BUILD_PLATE_MM.z;

  const scaleWarning: ScaleWarning =
    maxDim < SUSPICIOUS_MIN_DIM_MM
      ? 'too_small'
      : maxDim > SUSPICIOUS_MAX_DIM_MM
        ? 'too_large'
        : null;

  return {
    dimensionsMm: { x: dimX, y: dimY, z: dimZ },
    boundingBoxMm: {
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    },
    signedVolumeCm3,
    volumeCm3,
    openEdges,
    invertedNormals: signedVolumeCm3 < 0,
    isOpenMesh,
    surfaceAreaCm2,
    overhangAreaCm2,
    overhangAreaPercent,
    overhangTriangleMask,
    contactAreaCm2,
    slendernessRatio,
    exceedsBuildPlate,
    scaleWarning,
    triangleCount,
  };
}

export function scaleSuggestions(maxDim: number) {
  const factors = [];
  if (maxDim < 1) factors.push(1000);
  if (maxDim < 5) factors.push(25.4);
  if (maxDim < SUSPICIOUS_MIN_DIM_MM) factors.push(10);
  if (maxDim > SUSPICIOUS_MAX_DIM_MM) factors.push(0.001);
  return factors;
}

export function countOpenEdges(positions: Float32Array, triangleCount: number, scale = 1) {
  if (triangleCount > 250_000) return null;
  const vertices = new Map<string, number>();
  const edges = new Map<number, number>();
  const micron = (i: number) => Math.round(positions[i]! * scale * 1000);
  function vertex(i: number) {
    const key = `${micron(i)},${micron(i + 1)},${micron(i + 2)}`;
    const id = vertices.get(key) ?? vertices.size;
    vertices.set(key, id);
    return id;
  }
  function edge(a: number, b: number) {
    // At most 3 unique vertices per triangle, safely within integer precision.
    const key = Math.min(a, b) * (triangleCount * 3) + Math.max(a, b);
    edges.set(key, (edges.get(key) ?? 0) + 1);
  }
  for (let i = 0; i < triangleCount * 9; i += 9) {
    const a = vertex(i),
      b = vertex(i + 3),
      c = vertex(i + 6);
    edge(a, b);
    edge(b, c);
    edge(c, a);
  }
  let count = 0;
  for (const uses of edges.values()) if (uses !== 2) count++;
  return count;
}

type Dimensions = GeometryMetrics['dimensionsMm'];

export function copiesPerBed(
  { x, y, z }: Dimensions,
  bed: Dimensions = BUILD_PLATE_MM,
  gapMm = 10,
) {
  if (z > bed.z || gapMm < 0 || x <= 0 || y <= 0) return 0;
  const fit = (size: number, part: number) => Math.floor((size + gapMm) / (part + gapMm));
  return Math.max(fit(bed.x, x) * fit(bed.y, y), fit(bed.x, y) * fit(bed.y, x));
}
