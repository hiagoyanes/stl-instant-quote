import { expect, it } from 'vitest';
import {
  normalizeQuaternion,
  multiplyQuaternions,
  quaternionFromFaceNormalToDown,
  transformMeshByQuaternion,
  type Vector3,
} from './quaternion';
import {
  CANONICAL_ORIENTATIONS,
  createOrientedMesh,
  orientationQuaternion,
} from '../ui/auto-orient';

const mesh = {
  positions: new Float32Array([1, 2, 3, 1, 0, 1, 0, 0, 0]),
  normals: new Float32Array(9),
  triangleCount: 1,
  format: 'binary' as const,
};

it('aligns either pole and oblique normals with -Z without mutating the mesh', () => {
  for (const n of [
    [0, 0, 1],
    [0, 0, -1],
    [2, -3, 5],
    [1, 0, 0],
  ] as Vector3[]) {
    const q = quaternionFromFaceNormalToDown(n);
    const source = { ...mesh, normals: new Float32Array([...n, ...n, ...n]) };
    const rotated = transformMeshByQuaternion(source, q);
    expect(rotated.normals[0]).toBeCloseTo(0);
    expect(rotated.normals[1]).toBeCloseTo(0);
    expect(rotated.normals[2]).toBeCloseTo(-Math.hypot(...n));
    expect(source.positions[0]).toBe(1);
    expect(source.normals[2]).toBe(n[2]);
  }
});

it('matches the six canonical transforms and composes successive rotations', () => {
  for (const id of CANONICAL_ORIENTATIONS) {
    const actual = transformMeshByQuaternion(mesh, orientationQuaternion(id));
    createOrientedMesh(mesh, id).positions.forEach((v, i) =>
      expect(actual.positions[i]).toBeCloseTo(v),
    );
  }
  const q = normalizeQuaternion([1, 0, 0, 1]);
  expect(transformMeshByQuaternion(mesh, multiplyQuaternions(q, q)).positions[2]).toBe(-3);
  expect(() => normalizeQuaternion([0, 0, 0, 0])).toThrow();
});
