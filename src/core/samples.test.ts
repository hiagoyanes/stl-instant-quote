import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeGeometry } from './geometry';
import { parseStl } from './stl-parser';

function loadSample(filename: string) {
  const fullPath = resolve(process.cwd(), 'public/samples', filename);
  const raw = readFileSync(fullPath);
  const arrayBuffer = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
  return { byteLength: raw.byteLength, mesh: parseStl(arrayBuffer) };
}

describe('CC0 sample STL meshes', () => {
  it('validates all 3 generated samples are < 60 KB, and match their target profiles', () => {
    const arch = loadSample('overhang-arch.stl');
    const hook = loadSample('structural-hook.stl');
    const wrench = loadSample('slender-wrench.stl');

    for (const s of [arch, hook, wrench]) {
      expect(s.byteLength).toBeLessThan(60 * 1024);
      const metrics = analyzeGeometry(s.mesh);
      expect(metrics.openEdges).toBe(s === hook ? 2 : 0);
      expect(metrics.isOpenMesh).toBe(s === hook);
      expect(metrics.volumeCm3).toBeGreaterThan(0);
    }

    const archMetrics = analyzeGeometry(arch.mesh);
    expect(archMetrics.overhangAreaPercent).toBeGreaterThan(15);

    const wrenchMetrics = analyzeGeometry(wrench.mesh);
    expect(wrenchMetrics.slendernessRatio).toBeGreaterThan(15);
  });
});
