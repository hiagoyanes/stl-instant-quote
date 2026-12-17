import { describe, expect, it } from 'vitest';
import { analyzeGeometry, copiesPerBed, scaleSuggestions } from './geometry';
import type { ParsedStlMesh } from './stl-parser';

function makeBoxMesh(
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  invertNormals = false,
): ParsedStlMesh {
  const tris: Array<[number, number, number][]> = [
    // Bottom (z = z0, normal -Z)
    [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    [[x0, y0, z0], [x1, y1, z0], [x1, y0, z0]],
    // Top (z = z1, normal +Z)
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1]],
    [[x0, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    // Front (y = y0, normal -Y)
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1]],
    [[x0, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    // Back (y = y1, normal +Y)
    [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1]],
    [[x0, y1, z0], [x1, y1, z1], [x1, y1, z0]],
    // Left (x = x0, normal -X)
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1]],
    [[x0, y0, z0], [x0, y1, z1], [x0, y1, z0]],
    // Right (x = x1, normal +X)
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
    [[x1, y0, z0], [x1, y1, z1], [x1, y0, z1]],
  ];

  const positions = new Float32Array(tris.length * 9);
  const normals = new Float32Array(tris.length * 9);
  for (let i = 0; i < tris.length; i++) {
    const tri = tris[i]!;
    const v0 = tri[0]!;
    const v1 = invertNormals ? tri[2]! : tri[1]!;
    const v2 = invertNormals ? tri[1]! : tri[2]!;
    const base = i * 9;
    positions[base] = v0[0];
    positions[base + 1] = v0[1];
    positions[base + 2] = v0[2];
    positions[base + 3] = v1[0];
    positions[base + 4] = v1[1];
    positions[base + 5] = v1[2];
    positions[base + 6] = v2[0];
    positions[base + 7] = v2[1];
    positions[base + 8] = v2[2];
  }

  return { positions, normals, triangleCount: tris.length, format: 'binary' };
}

describe('analyzeGeometry', () => {
  it('computes exact volume, surface area, and bed contact for a 10x10x10 mm cube', () => {
    const cube = makeBoxMesh(0, 0, 0, 10, 10, 10);
    const metrics = analyzeGeometry(cube);

    expect(metrics.dimensionsMm.x).toBeCloseTo(10, 5);
    expect(metrics.dimensionsMm.y).toBeCloseTo(10, 5);
    expect(metrics.dimensionsMm.z).toBeCloseTo(10, 5);
    expect(metrics.volumeCm3).toBeCloseTo(1.0, 5);
    expect(metrics.surfaceAreaCm2).toBeCloseTo(6.0, 5);
    expect(metrics.contactAreaCm2).toBeCloseTo(1.0, 5);
    expect(metrics.overhangAreaPercent).toBeCloseTo(0, 5);
    expect(metrics.openEdges).toBe(0);
    expect(metrics.isOpenMesh).toBe(false);
    expect(metrics.exceedsBuildPlate).toBe(false);
    expect(metrics.scaleWarning).toBe('too_small');
  });

  it('distinguishes inverted normals from open mesh while preserving positive volume via Math.abs', () => {
    const invertedCube = makeBoxMesh(0, 0, 0, 10, 10, 10, true);
    const metrics = analyzeGeometry(invertedCube);

    expect(metrics).toMatchObject({openEdges: 0, invertedNormals: true, isOpenMesh: false});
    expect(metrics.signedVolumeCm3).toBeCloseTo(-1.0, 5);
    expect(metrics.volumeCm3).toBeCloseTo(1.0, 5);
  });

  it('detects elevated downward-facing faces as overhangs (>45°)', () => {
    // Base pillar [0..10, 0..10, 0..10] + floating bridge [0..20, 0..10, 10..15]
    const base = makeBoxMesh(0, 0, 0, 10, 10, 10);
    const bridge = makeBoxMesh(0, 0, 10, 20, 10, 15);
    const combinedPositions = new Float32Array(base.positions.length + bridge.positions.length);
    combinedPositions.set(base.positions, 0);
    combinedPositions.set(bridge.positions, base.positions.length);

    const mesh: ParsedStlMesh = {
      positions: combinedPositions,
      normals: new Float32Array(combinedPositions.length),
      triangleCount: base.triangleCount + bridge.triangleCount,
      format: 'binary',
    };

    const metrics = analyzeGeometry(mesh);
    expect(metrics.overhangAreaCm2).toBeGreaterThan(0);
    expect(metrics.overhangAreaPercent).toBeGreaterThan(10);
    // Bridge bottom triangles are at indices 12 and 13
    expect(metrics.overhangTriangleMask[12]).toBe(1);
    expect(metrics.overhangTriangleMask[13]).toBe(1);
    // Base bottom triangles on z=0 are bed contact, NOT overhangs
    expect(metrics.overhangTriangleMask[0]).toBe(0);
    expect(metrics.overhangTriangleMask[1]).toBe(0);
  });

  it('detects suspicious scales and supports quick unit conversion via scaleFactor', () => {
    const tiny = makeBoxMesh(0, 0, 0, 2, 2, 2);
    expect(analyzeGeometry(tiny).scaleWarning).toBe('too_small');

    const converted = analyzeGeometry(tiny, 25.4);
    expect(converted.scaleWarning).toBeNull();
    expect(converted.dimensionsMm.x).toBeCloseTo(50.8, 4);

    const huge = makeBoxMesh(0, 0, 0, 1200, 100, 100);
    expect(analyzeGeometry(huge).scaleWarning).toBe('too_large');
  });

  it('flags parts exceeding the 220x220x250 mm build plate', () => {
    const wide = makeBoxMesh(0, 0, 0, 250, 40, 40);
    expect(analyzeGeometry(wide).exceedsBuildPlate).toBe(true);
  });
});

it('offers conversions at strict dimension thresholds', () => {
  expect(scaleSuggestions(0.99)).toEqual([1000, 25.4, 10]);
  expect(scaleSuggestions(1)).toEqual([25.4, 10]);
  expect(scaleSuggestions(5)).toEqual([10]);
  expect(scaleSuggestions(12)).toEqual([]);
  expect(scaleSuggestions(1001)).toEqual([0.001]);
});

it('counts missing face boundaries and skips large meshes', () => {
  const cube = makeBoxMesh(0,0,0,10,10,10);
  expect(analyzeGeometry({...cube, positions: cube.positions.slice(18), triangleCount: 10}))
    .toMatchObject({openEdges: 4, isOpenMesh: true});
  expect(analyzeGeometry({...cube, positions: new Float32Array(250001 * 9), triangleCount: 250001}).openEdges).toBeNull();
});

it('fits exact limits, spacing, rotated footprints and bed height', () => {
  const bed = {x: 210, y: 100, z: 80};
  expect(copiesPerBed(bed, bed)).toBe(1);
  expect(copiesPerBed({...bed, z:81}, bed)).toBe(0);
  expect(copiesPerBed({...bed, x:211}, bed)).toBe(0);
  expect(copiesPerBed({...bed, x:100}, bed)).toBe(2);
  expect(copiesPerBed({...bed, x:100}, bed, 11)).toBe(1);
  expect(copiesPerBed({x:100,y:210,z:80},bed)).toBe(1);
});
