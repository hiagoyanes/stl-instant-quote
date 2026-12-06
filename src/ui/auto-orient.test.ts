import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeGeometry } from '../core/geometry';
import { parseStl, type ParsedStlMesh } from '../core/stl-parser';
import {
  AUTO_ORIENT_MAX_AUTO_BYTES,
  AUTO_ORIENT_MAX_AUTO_TRIANGLES,
  CANONICAL_ORIENTATIONS,
  computeMatrix3Determinant,
  createOrientedMesh,
  evaluateAutoOrientations,
  ORIENTATION_MATRICES,
  shouldAutoRunOrientation,
} from './auto-orient';

/** Creates a closed right-handed axis-aligned box mesh (12 triangles, positive signed volume). */
function createBoxMesh(dx: number, dy: number, dz: number): ParsedStlMesh {
  const x0 = 0;
  const y0 = 0;
  const z0 = 0;
  const x1 = dx;
  const y1 = dy;
  const z1 = dz;

  // 12 outward-facing triangles (counter-clockwise when viewed from outside)
  const tris: number[][][] = [
    // Bottom (-Z)
    [
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    [
      [x0, y0, z0],
      [x1, y1, z0],
      [x1, y0, z0],
    ],
    // Top (+Z)
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
    ],
    [
      [x0, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    // Front (-Y)
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
    ],
    [
      [x0, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    // Back (+Y)
    [
      [x0, y1, z0],
      [x0, y1, z1],
      [x1, y1, z1],
    ],
    [
      [x0, y1, z0],
      [x1, y1, z1],
      [x1, y1, z0],
    ],
    // Left (-X)
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
    ],
    [
      [x0, y0, z0],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    // Right (+X)
    [
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ],
    [
      [x1, y0, z0],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
  ];

  const positions = new Float32Array(tris.length * 9);
  const normals = new Float32Array(tris.length * 9);
  let p = 0;
  for (const [a, b, c] of tris) {
    positions[p++] = a![0]!;
    positions[p++] = a![1]!;
    positions[p++] = a![2]!;
    positions[p++] = b![0]!;
    positions[p++] = b![1]!;
    positions[p++] = b![2]!;
    positions[p++] = c![0]!;
    positions[p++] = c![1]!;
    positions[p++] = c![2]!;
  }
  return {
    positions,
    normals,
    triangleCount: tris.length,
    format: 'binary',
  };
}

/**
 * Creates a tall L-shaped part (180 × 40 × 240 mm) that fits the 220 × 220 × 250 mm build plate
 * ONLY upright (Z = 240 mm). Lying it flat places 240 mm on X or Y (> 220 mm), exceeding the plate!
 */
function createTallLBracketExceedingPlateWhenFlat(): ParsedStlMesh {
  // Base pillar: 40 × 40 × 240 mm, plus top arm sticking out to X = 180 mm at Z = 200..240 mm
  const pillar = createBoxMesh(40, 40, 240);
  const topArm = createBoxMesh(140, 40, 40);
  // Shift topArm to x: 40..180, y: 0..40, z: 200..240
  for (let i = 0; i < topArm.positions.length; i += 3) {
    topArm.positions[i]! += 40;
    topArm.positions[i + 2]! += 200;
  }

  const totalLen = pillar.positions.length + topArm.positions.length;
  const positions = new Float32Array(totalLen);
  positions.set(pillar.positions, 0);
  positions.set(topArm.positions, pillar.positions.length);

  return {
    positions,
    normals: new Float32Array(totalLen),
    triangleCount: pillar.triangleCount + topArm.triangleCount,
    format: 'binary',
  };
}

describe('auto-orient engine', () => {
  it('enforces exact right-handed SO(3) rotations (determinant === +1) and positive signed volume', () => {
    const box = createBoxMesh(50, 30, 20);
    const originalMetrics = analyzeGeometry(box, 1);
    expect(originalMetrics.signedVolumeCm3).toBeCloseTo(30, 5);

    for (const orientation of CANONICAL_ORIENTATIONS) {
      expect(computeMatrix3Determinant(ORIENTATION_MATRICES[orientation])).toBe(1);

      const rotated = createOrientedMesh(box, orientation);
      expect(rotated.triangleCount).toBe(box.triangleCount);

      const metrics = analyzeGeometry(rotated, 1);
      // Explicitly verify POSITIVE signed volume (never reflected/inverted)
      expect(metrics.signedVolumeCm3).toBeGreaterThan(0);
      expect(metrics.signedVolumeCm3).toBeCloseTo(originalMetrics.signedVolumeCm3, 4);
      expect(metrics.isOpenMesh).toBe(false);
    }
  });

  it('finds a lower-overhang orientation for overhang-arch.stl and restores original cleanly', () => {
    const stlPath = resolve(process.cwd(), 'public/samples/overhang-arch.stl');
    const fileBuf = readFileSync(stlPath);
    const ab = fileBuf.buffer.slice(fileBuf.byteOffset, fileBuf.byteOffset + fileBuf.byteLength);
    const originalMesh = parseStl(ab);
    const originalMetrics = analyzeGeometry(originalMesh, 1);

    const evaluation = evaluateAutoOrientations(originalMesh, 1);
    expect(evaluation.hasImprovement).toBe(true);
    expect(evaluation.best.orientation).not.toBe('original');
    expect(evaluation.best.fitsBuildPlate).toBe(true);
    expect(evaluation.best.metrics.overhangAreaPercent).toBeLessThan(
      originalMetrics.overhangAreaPercent,
    );
    expect(evaluation.best.metrics.overhangAreaPercent).toBeLessThan(15);

    // Apply best orientation and verify positive signed volume & triangle count preservation
    const orientedMesh = createOrientedMesh(originalMesh, evaluation.best.orientation);
    const orientedMetrics = analyzeGeometry(orientedMesh, 1);
    expect(orientedMetrics.triangleCount).toBe(originalMetrics.triangleCount);
    expect(orientedMetrics.signedVolumeCm3).toBeGreaterThan(0);
    expect(orientedMetrics.signedVolumeCm3).toBeCloseTo(originalMetrics.signedVolumeCm3, 3);

    // Restoring original returns exact baseline metrics
    const restored = createOrientedMesh(originalMesh, 'original');
    expect(restored).toBe(originalMesh);
    const restoredMetrics = analyzeGeometry(restored, 1);
    expect(restoredMetrics.overhangAreaPercent).toBeCloseTo(originalMetrics.overhangAreaPercent, 6);
  });

  it('strictly prioritizes fitsBuildPlate === true over lower overhangs', () => {
    const tallPart = createTallLBracketExceedingPlateWhenFlat();
    const evaluation = evaluateAutoOrientations(tallPart, 1);

    // Confirm there IS a lying orientation with lower overhangs that exceeds the 220mm XY plate
    const flatExceeding = evaluation.candidates.find(
      (c) =>
        !c.fitsBuildPlate &&
        c.metrics.overhangAreaPercent < evaluation.original.metrics.overhangAreaPercent,
    );
    expect(flatExceeding).toBeDefined();

    // The selected best orientation MUST still fit the 220×220×250 mm build plate
    expect(evaluation.best.fitsBuildPlate).toBe(true);
    expect(evaluation.best.metrics.exceedsBuildPlate).toBe(false);
  });

  it('gates automatic orientation pre-analysis for heavy meshes (>5 MB or >100k triangles)', () => {
    expect(shouldAutoRunOrientation(1024 * 500, 12_000)).toBe(true);
    expect(shouldAutoRunOrientation(AUTO_ORIENT_MAX_AUTO_BYTES, AUTO_ORIENT_MAX_AUTO_TRIANGLES)).toBe(
      true,
    );
    expect(shouldAutoRunOrientation(AUTO_ORIENT_MAX_AUTO_BYTES + 1, 10_000)).toBe(false);
    expect(shouldAutoRunOrientation(1024 * 100, AUTO_ORIENT_MAX_AUTO_TRIANGLES + 1)).toBe(false);
  });
});
