import { analyzeGeometry } from '../core/geometry';
import { parseStl } from '../core/stl-parser';
import { evaluateAutoOrientations, shouldAutoRunOrientation } from './auto-orient';
import { isZipBuffer, parse3mf } from './threemf-parser';

export async function analyzeModel(buffer: ArrayBuffer, scale: number, type?: '3mf' | 'stl') {
  const is3mf = type === '3mf' || (!type && isZipBuffer(buffer));
  const plates = is3mf
    ? (await parse3mf(buffer)).plates
    : [{ id: '1', name: '', mesh: parseStl(buffer) }];
  return plates.map(({ id, name, mesh }) => {
    const metrics = analyzeGeometry(mesh, scale);
    const canRun = shouldAutoRunOrientation(buffer.byteLength, mesh.triangleCount);
    return {
      id,
      name,
      mesh,
      metrics,
      autoOrient: canRun ? evaluateAutoOrientations(mesh, scale, metrics) : null,
      autoOrientSkippedForSize: !canRun,
    };
  });
}

export type PlateAnalysis = Awaited<ReturnType<typeof analyzeModel>>[number];
