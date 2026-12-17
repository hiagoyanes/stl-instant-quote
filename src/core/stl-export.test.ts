import { expect, it } from 'vitest';
import { analyzeGeometry } from './geometry';
import { parseStl } from './stl-parser';
import { encodeBinaryStl } from './stl-export';

it('round trips a translated, scaled tetrahedron and writes its actual normal', () => {
  const a = [0,0,0], b = [2,0,0], c = [0,3,0], d = [0,0,4];
  const positions = new Float32Array([a,c,b,a,b,d,a,d,c,b,c,d].flat().map(v => v + 1e6));
  const buffer = encodeBinaryStl(positions, 10);
  expect(new DataView(buffer).getFloat32(92, true)).toBe(-1);
  const metrics = analyzeGeometry(parseStl(buffer));
  expect(metrics).toMatchObject({
    triangleCount: 4, dimensionsMm: {x:20,y:30,z:40},
    boundingBoxMm: {min:[-10,-15,0]}, volumeCm3: 4,
  });
});

it('rejects non-finite input and float overflow', () => {
  expect(() => encodeBinaryStl(new Float32Array(9).fill(NaN))).toThrow();
  expect(() => encodeBinaryStl(new Float32Array([1,0,0,0,1,0,0,0,1]), 1e50)).toThrow();
});
