import { describe, expect, it } from 'vitest';
import { MAX_STL_FILE_BYTES, StlParseError, parseStl } from './stl-parser';

function buildBinaryStl(triangles: Array<[number, number, number][]>, headerText = 'test-binary'): ArrayBuffer {
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < Math.min(headerText.length, 80); i++) {
    bytes[i] = headerText.charCodeAt(i);
  }
  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);
  let offset = 84;
  for (const tri of triangles) {
    // normal left as 0,0,0 to verify parser computes geometric normal
    view.setFloat32(offset, 0, true);
    view.setFloat32(offset + 4, 0, true);
    view.setFloat32(offset + 8, 0, true);
    for (let v = 0; v < 3; v++) {
      const vertex = tri[v]!;
      view.setFloat32(offset + 12 + v * 12, vertex[0], true);
      view.setFloat32(offset + 16 + v * 12, vertex[1], true);
      view.setFloat32(offset + 20 + v * 12, vertex[2], true);
    }
    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }
  return buffer;
}

describe('parseStl', () => {
  it('parses a valid binary STL and computes unit normals', () => {
    const buf = buildBinaryStl([
      [
        [0, 0, 0],
        [10, 0, 0],
        [0, 10, 0],
      ],
    ]);
    const mesh = parseStl(buf);
    expect(mesh.format).toBe('binary');
    expect(mesh.triangleCount).toBe(1);
    expect(mesh.positions.length).toBe(9);
    expect(mesh.normals[0]).toBeCloseTo(0);
    expect(mesh.normals[1]).toBeCloseTo(0);
    expect(mesh.normals[2]).toBeCloseTo(1);
  });

  it('parses binary STL even when header starts with "solid"', () => {
    const buf = buildBinaryStl(
      [
        [
          [0, 0, 0],
          [1, 0, 0],
          [0, 1, 0],
        ],
      ],
      'solid misleading-binary-header',
    );
    const mesh = parseStl(buf);
    expect(mesh.format).toBe('binary');
    expect(mesh.triangleCount).toBe(1);
  });

  it('parses a valid ASCII STL', () => {
    const ascii = `solid unit_tri
  facet normal 0 0 1
    outer loop
      vertex 0 0 0
      vertex 10 0 0
      vertex 0 10 0
    endloop
  endfacet
endsolid unit_tri`;
    const buf = new TextEncoder().encode(ascii).buffer;
    const mesh = parseStl(buf);
    expect(mesh.format).toBe('ascii');
    expect(mesh.triangleCount).toBe(1);
    expect(mesh.positions[3]).toBeCloseTo(10);
    expect(mesh.normals[2]).toBeCloseTo(1);
  });

  it('rejects empty buffers', () => {
    expect(() => parseStl(new ArrayBuffer(0))).toThrowError(StlParseError);
    try {
      parseStl(new ArrayBuffer(0));
    } catch (err) {
      expect((err as StlParseError).code).toBe('EMPTY_FILE');
    }
  });

  it('rejects files larger than 15 MB', () => {
    const fakeLarge = { byteLength: MAX_STL_FILE_BYTES + 1 } as ArrayBuffer;
    try {
      parseStl(fakeLarge);
      expect.unreachable();
    } catch (err) {
      expect(err).toBeInstanceOf(StlParseError);
      expect((err as StlParseError).code).toBe('FILE_TOO_LARGE');
    }
  });

  it('rejects binary STL with 0 triangles', () => {
    const buf = buildBinaryStl([]);
    try {
      parseStl(buf);
      expect.unreachable();
    } catch (err) {
      expect((err as StlParseError).code).toBe('ZERO_TRIANGLES');
    }
  });

  it('rejects truncated binary STL', () => {
    const buf = new ArrayBuffer(100);
    new DataView(buf).setUint32(80, 10, true);
    try {
      parseStl(buf);
      expect.unreachable();
    } catch (err) {
      expect((err as StlParseError).code).toBe('TRUNCATED_FILE');
    }
  });

  it('rejects random non-STL data', () => {
    const buf = new TextEncoder().encode('<html>not an stl file</html>').buffer;
    try {
      parseStl(buf);
      expect.unreachable();
    } catch (err) {
      expect((err as StlParseError).code).toBe('INVALID_FORMAT');
    }
  });
});
