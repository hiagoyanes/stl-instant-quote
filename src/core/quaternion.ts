import type { ParsedStlMesh } from './stl-parser';

export type Quaternion = readonly [number, number, number, number];
export type Vector3 = readonly [number, number, number];
export const identity: Quaternion = [0, 0, 0, 1];

export function normalizeQuaternion(q: Quaternion): Quaternion {
  const length = Math.hypot(...q);
  if (!length || !Number.isFinite(length)) throw new RangeError('Invalid quaternion');
  return [q[0] / length, q[1] / length, q[2] / length, q[3] / length];
}

export function multiplyQuaternions(
  [x, y, z, w]: Quaternion,
  [a, b, c, d]: Quaternion,
): Quaternion {
  return [
    w * a + x * d + y * c - z * b,
    w * b + y * d + z * a - x * c,
    w * c + z * d + x * b - y * a,
    w * d - x * a - y * b - z * c,
  ];
}

export function quaternionFromFaceNormalToDown([x, y, z]: Vector3): Quaternion {
  const radial = Math.hypot(x, y);
  if (!Number.isFinite(radial) || !Number.isFinite(z) || (!radial && !z))
    throw new RangeError('Invalid face normal');
  if (!radial) return z > 0 ? [1, 0, 0, 0] : identity;
  // Cross(normal, -Z) is (-y,x,0). atan2 stays stable near both poles.
  const half = Math.atan2(radial, -z) / 2;
  const s = Math.sin(half);
  return [(-y / radial) * s, (x / radial) * s, 0, Math.cos(half)];
}

export function transformMeshByQuaternion(
  mesh: ParsedStlMesh,
  rotation: Quaternion,
): ParsedStlMesh {
  const [x, y, z, w] = normalizeQuaternion(rotation);
  function rotate(input: Float32Array) {
    const out = new Float32Array(input.length);
    for (let i = 0; i < input.length; i += 3) {
      const a = input[i]!,
        b = input[i + 1]!,
        c = input[i + 2]!;
      const u = 2 * (y * c - z * b),
        v = 2 * (z * a - x * c),
        t = 2 * (x * b - y * a);
      out[i] = a + w * u + y * t - z * v;
      out[i + 1] = b + w * v + z * u - x * t;
      out[i + 2] = c + w * t + x * v - y * u;
    }
    return out;
  }
  return { ...mesh, positions: rotate(mesh.positions), normals: rotate(mesh.normals) };
}
