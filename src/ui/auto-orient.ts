import { identity, type Quaternion } from '../core/quaternion';
import { analyzeGeometry, type GeometryMetrics } from '../core/geometry';
import type { ParsedStlMesh } from '../core/stl-parser';

export type OrientationId =
  | 'original'
  | 'rotX90'
  | 'rotXNeg90'
  | 'rotX180'
  | 'rotY90'
  | 'rotYNeg90';

export const CANONICAL_ORIENTATIONS: readonly OrientationId[] = [
  'original',
  'rotX90',
  'rotXNeg90',
  'rotX180',
  'rotY90',
  'rotYNeg90',
] as const;

/** Skip automatic background orientation evaluation on large meshes (run only on user click). */
export const AUTO_ORIENT_MAX_AUTO_BYTES = 5 * 1024 * 1024; // 5 MB
export const AUTO_ORIENT_MAX_AUTO_TRIANGLES = 100_000;

export function shouldAutoRunOrientation(fileBytes: number, triangleCount: number): boolean {
  return fileBytes <= AUTO_ORIENT_MAX_AUTO_BYTES && triangleCount <= AUTO_ORIENT_MAX_AUTO_TRIANGLES;
}

/**
 * Exact 3x3 orthogonal rotation matrices in SO(3) (all have determinant === +1).
 * Stored in row-major order so each entry is purely -1, 0, or +1 (zero trig drift).
 */
export const ORIENTATION_MATRICES: Record<
  OrientationId,
  readonly [number, number, number, number, number, number, number, number, number]
> = {
  // Identity: -Z on bed
  original: [1, 0, 0, 0, 1, 0, 0, 0, 1],
  // +90° around X: (x, y, z) -> (x, -z, y)  => -Y on bed
  rotX90: [1, 0, 0, 0, 0, -1, 0, 1, 0],
  // -90° around X: (x, y, z) -> (x, z, -y)  => +Y on bed
  rotXNeg90: [1, 0, 0, 0, 0, 1, 0, -1, 0],
  // 180° around X: (x, y, z) -> (x, -y, -z) => +Z on bed (flipped)
  rotX180: [1, 0, 0, 0, -1, 0, 0, 0, -1],
  // +90° around Y: (x, y, z) -> (z, y, -x)  => +X on bed
  rotY90: [0, 0, 1, 0, 1, 0, -1, 0, 0],
  // -90° around Y: (x, y, z) -> (-z, y, x)  => -X on bed
  rotYNeg90: [0, 0, -1, 0, 1, 0, 1, 0, 0],
};

/** Computes determinant of a row-major 3x3 matrix (must be +1 for right-handed rotations). */
export function computeMatrix3Determinant(
  m: readonly [number, number, number, number, number, number, number, number, number],
): number {
  return (
    m[0] * (m[4] * m[8] - m[5] * m[7]) -
    m[1] * (m[3] * m[8] - m[5] * m[6]) +
    m[2] * (m[3] * m[7] - m[4] * m[6])
  );
}

/**
 * Applies an exact right-handed SO(3) rotation from `src` into pre-allocated `dst`.
 * Reuses caller-owned scratch buffers to keep mobile memory overhead minimal.
 */
export function rotateVec3BufferInto(
  src: Float32Array,
  dst: Float32Array,
  orientation: OrientationId,
): void {
  const len = src.length;
  switch (orientation) {
    case 'original':
      dst.set(src);
      return;
    case 'rotX90':
      for (let i = 0; i < len; i += 3) {
        dst[i] = src[i]!;
        dst[i + 1] = -src[i + 2]!;
        dst[i + 2] = src[i + 1]!;
      }
      return;
    case 'rotXNeg90':
      for (let i = 0; i < len; i += 3) {
        dst[i] = src[i]!;
        dst[i + 1] = src[i + 2]!;
        dst[i + 2] = -src[i + 1]!;
      }
      return;
    case 'rotX180':
      for (let i = 0; i < len; i += 3) {
        dst[i] = src[i]!;
        dst[i + 1] = -src[i + 1]!;
        dst[i + 2] = -src[i + 2]!;
      }
      return;
    case 'rotY90':
      for (let i = 0; i < len; i += 3) {
        dst[i] = src[i + 2]!;
        dst[i + 1] = src[i + 1]!;
        dst[i + 2] = -src[i]!;
      }
      return;
    case 'rotYNeg90':
      for (let i = 0; i < len; i += 3) {
        dst[i] = -src[i + 2]!;
        dst[i + 1] = src[i + 1]!;
        dst[i + 2] = src[i]!;
      }
      return;
  }
}

/**
 * Produces a newly oriented ParsedStlMesh from the preserved original mesh without mutating it.
 */
export function createOrientedMesh(
  originalMesh: ParsedStlMesh,
  orientation: OrientationId,
): ParsedStlMesh {
  if (orientation === 'original') {
    return originalMesh;
  }
  const positions = new Float32Array(originalMesh.positions.length);
  const normals = new Float32Array(originalMesh.normals.length);
  rotateVec3BufferInto(originalMesh.positions, positions, orientation);
  rotateVec3BufferInto(originalMesh.normals, normals, orientation);
  return {
    positions,
    normals,
    triangleCount: originalMesh.triangleCount,
    format: originalMesh.format,
  };
}

/**
 * Geometry metrics for an orientation candidate without the heavy per-triangle mask.
 * Compatible with calculateQuote() when paired with a zero-length mask placeholder.
 */
export type OrientationMetricsSummary = Omit<GeometryMetrics, 'overhangTriangleMask'>;

export interface AutoOrientCandidate {
  orientation: OrientationId;
  fitsBuildPlate: boolean;
  metrics: OrientationMetricsSummary;
}

export interface AutoOrientEvaluation {
  original: AutoOrientCandidate;
  best: AutoOrientCandidate;
  candidates: AutoOrientCandidate[];
  hasImprovement: boolean;
}

function stripMask(metrics: GeometryMetrics): OrientationMetricsSummary {
  const { overhangTriangleMask: _unused, ...rest } = metrics;
  void _unused;
  return rest;
}

/**
 * Deterministic comparator for canonical orientations:
 * 1) fitsBuildPlate === true ALWAYS wins over exceedsBuildPlate
 * 2) lower overhangAreaPercent (1.0 percentage-point tolerance band)
 * 3) larger contactAreaCm2 (0.25 cm² tolerance band)
 * 4) lower slendernessRatio (more stable height-to-base ratio)
 * 5) prefer 'original' when tied to avoid pointless rotations
 */
export function compareOrientationCandidates(
  a: AutoOrientCandidate,
  b: AutoOrientCandidate,
): number {
  if (a.fitsBuildPlate !== b.fitsBuildPlate) {
    return a.fitsBuildPlate ? -1 : 1;
  }

  const overhangDiff = a.metrics.overhangAreaPercent - b.metrics.overhangAreaPercent;
  if (Math.abs(overhangDiff) > 1.0) {
    return overhangDiff < 0 ? -1 : 1;
  }

  const contactDiff = b.metrics.contactAreaCm2 - a.metrics.contactAreaCm2;
  if (Math.abs(contactDiff) > 0.25) {
    return contactDiff < 0 ? -1 : 1;
  }

  const slendernessDiff = a.metrics.slendernessRatio - b.metrics.slendernessRatio;
  if (Math.abs(slendernessDiff) > 0.05) {
    return slendernessDiff < 0 ? -1 : 1;
  }

  if (a.orientation === 'original' && b.orientation !== 'original') return -1;
  if (b.orientation === 'original' && a.orientation !== 'original') return 1;

  // Final deterministic tie-breaker by exact overhang percentage
  return overhangDiff;
}

/**
 * Evaluates all 6 canonical right-handed orthogonal orientations using a SINGLE reusable
 * scratch Float32Array buffer (6× lower peak RAM on mobile devices).
 */
export function evaluateAutoOrientations(
  originalMesh: ParsedStlMesh,
  scaleFactor = 1,
  originalMetrics?: GeometryMetrics,
): AutoOrientEvaluation {
  const scratchPositions = new Float32Array(originalMesh.positions.length);
  const scratchMesh: ParsedStlMesh = {
    positions: scratchPositions,
    normals: originalMesh.normals, // analyzeGeometry computes face normals directly from positions
    triangleCount: originalMesh.triangleCount,
    format: originalMesh.format,
  };

  const candidates: AutoOrientCandidate[] = [];

  for (const orientation of CANONICAL_ORIENTATIONS) {
    const metrics =
      orientation === 'original'
        ? originalMetrics ?? analyzeGeometry(originalMesh, scaleFactor)
        : (() => {
            rotateVec3BufferInto(originalMesh.positions, scratchPositions, orientation);
            return analyzeGeometry(scratchMesh, scaleFactor, candidates[0]!.metrics.openEdges);
          })();

    candidates.push({
      orientation,
      fitsBuildPlate: !metrics.exceedsBuildPlate,
      metrics: stripMask(metrics),
    });
  }

  const original = candidates[0]!;
  const sorted = [...candidates].sort(compareOrientationCandidates);
  const best = sorted[0]!;

  const rescuedBuildPlate = !original.fitsBuildPlate && best.fitsBuildPlate;
  const meaningfulOverhangDrop =
    best.metrics.overhangAreaPercent <= original.metrics.overhangAreaPercent - 0.5 &&
    best.fitsBuildPlate === original.fitsBuildPlate;
  const meaningfulStabilityGain =
    best.fitsBuildPlate === original.fitsBuildPlate &&
    Math.abs(best.metrics.overhangAreaPercent - original.metrics.overhangAreaPercent) <= 1.0 &&
    best.metrics.contactAreaCm2 >= original.metrics.contactAreaCm2 * 1.35 &&
    best.metrics.contactAreaCm2 - original.metrics.contactAreaCm2 >= 1.0;

  const hasImprovement =
    best.orientation !== 'original' &&
    (rescuedBuildPlate || meaningfulOverhangDrop || meaningfulStabilityGain);

  return {
    original,
    best: hasImprovement ? best : original,
    candidates,
    hasImprovement,
  };
}

/**
 * Helper to adapt OrientationMetricsSummary to GeometryMetrics for calculateQuote() / buildDisplayBreakdown()
 * without storing per-triangle masks for all 6 candidates.
 */
export function toQuoteMetrics(summary: OrientationMetricsSummary): GeometryMetrics {
  return {
    ...summary,
    overhangTriangleMask: new Uint8Array(0),
  };
}

export function orientationQuaternion(id: OrientationId): Quaternion {
  const s = Math.SQRT1_2;
  switch (id) {
    case 'original':
      return identity;
    case 'rotX90':
      return [s, 0, 0, s];
    case 'rotXNeg90':
      return [-s, 0, 0, s];
    case 'rotX180':
      return [1, 0, 0, 0];
    case 'rotY90':
      return [0, s, 0, s];
    case 'rotYNeg90':
      return [0, -s, 0, s];
  }
}
