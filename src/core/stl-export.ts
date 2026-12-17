/** Binary STL stores one little-endian 50-byte record per triangle. */
export function encodeBinaryStl(
  positions: Float32Array,
  scaleFactor = 1,
  header = 'STL Instant Quote',
): ArrayBuffer {
  if (!positions.length || positions.length % 9 || !Number.isFinite(scaleFactor) || scaleFactor <= 0) {
    throw new RangeError('Invalid STL geometry or scale');
  }
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const value = positions[i]!;
    if (!Number.isFinite(value)) throw new RangeError('Invalid STL coordinate');
    const axis = i % 3;
    min[axis] = Math.min(min[axis]!, value);
    max[axis] = Math.max(max[axis]!, value);
  }
  const origin = [(min[0]! + max[0]!) / 2, (min[1]! + max[1]!) / 2, min[2]!];
  const count = positions.length / 9;
  const buffer = new ArrayBuffer(84 + count * 50);
  new TextEncoder().encodeInto(header, new Uint8Array(buffer, 0, 80));
  const view = new DataView(buffer);
  view.setUint32(80, count, true);
  const v = new Float32Array(9);
  for (let t = 0; t < count; t++) {
    const offset = 84 + t * 50;
    for (let i = 0; i < 9; i++) {
      const value = Math.fround((positions[t * 9 + i]! - origin[i % 3]!) * scaleFactor);
      if (!Number.isFinite(value)) throw new RangeError('STL coordinate overflow');
      v[i] = value;
      view.setFloat32(offset + 12 + i * 4, value, true);
    }
    const ax = v[3]! - v[0]!, ay = v[4]! - v[1]!, az = v[5]! - v[2]!;
    const bx = v[6]! - v[0]!, by = v[7]! - v[1]!, bz = v[8]! - v[2]!;
    const x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx;
    const length = Math.hypot(x, y, z) || 1;
    view.setFloat32(offset, x / length, true);
    view.setFloat32(offset + 4, y / length, true);
    view.setFloat32(offset + 8, z / length, true);
  }
  return buffer;
}
