import { analyzeGeometry, type GeometryMetrics } from '../core/geometry';
import {
  parseStl,
  StlParseError,
  type ParsedStlMesh,
  type StlParseErrorCode,
} from '../core/stl-parser';
import {
  evaluateAutoOrientations,
  shouldAutoRunOrientation,
  type AutoOrientEvaluation,
} from './auto-orient';
import { isZipBuffer, parse3mf } from './threemf-parser';

export type ModelFileType = 'stl' | '3mf';

export type StlWorkerRequest =
  | {
      type: 'parse';
      id: number;
      buffer: ArrayBuffer;
      scaleFactor: number;
      fileType?: ModelFileType;
    }
  | {
      type: 'autoOrient';
      id: number;
      positions: Float32Array;
      normals: Float32Array;
      triangleCount: number;
      format: ParsedStlMesh['format'];
      scaleFactor: number;
    };

export type StlWorkerResponse =
  | {
      type: 'parse';
      id: number;
      ok: true;
      mesh: ParsedStlMesh;
      metrics: GeometryMetrics;
      autoOrient: AutoOrientEvaluation | null;
      autoOrientSkippedForSize: boolean;
    }
  | {
      type: 'autoOrient';
      id: number;
      ok: true;
      autoOrient: AutoOrientEvaluation;
    }
  | {
      type: 'error';
      id: number;
      ok: false;
      errorCode: StlParseErrorCode | 'UNKNOWN_ERROR';
      errorMessage: string;
    };

interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<StlWorkerRequest>) => void | Promise<void>) | null;
  postMessage: (message: StlWorkerResponse, transfer?: Transferable[]) => void;
}

const workerScope = self as unknown as WorkerScopeLike;

workerScope.onmessage = async (event: MessageEvent<StlWorkerRequest>) => {
  const req = event.data;
  try {
    if (req.type === 'autoOrient') {
      const mesh: ParsedStlMesh = {
        positions: req.positions,
        normals: req.normals,
        triangleCount: req.triangleCount,
        format: req.format,
      };
      const autoOrient = evaluateAutoOrientations(mesh, req.scaleFactor);
      workerScope.postMessage({ type: 'autoOrient', id: req.id, ok: true, autoOrient });
      return;
    }

    const { id, buffer, scaleFactor, fileType } = req;
    const fileBytes = buffer.byteLength;
    const is3mf = fileType === '3mf' || (fileType === undefined && isZipBuffer(buffer));
    const mesh = is3mf ? await parse3mf(buffer) : parseStl(buffer);
    const metrics = analyzeGeometry(mesh, scaleFactor);

    const canAutoOrient = shouldAutoRunOrientation(fileBytes, mesh.triangleCount);
    const autoOrient = canAutoOrient ? evaluateAutoOrientations(mesh, scaleFactor) : null;

    const transferables: Transferable[] = [
      mesh.positions.buffer,
      mesh.normals.buffer,
      metrics.overhangTriangleMask.buffer,
    ];
    workerScope.postMessage(
      {
        type: 'parse',
        id,
        ok: true,
        mesh,
        metrics,
        autoOrient,
        autoOrientSkippedForSize: !canAutoOrient,
      },
      transferables,
    );
  } catch (error) {
    if (error instanceof StlParseError) {
      workerScope.postMessage({
        type: 'error',
        id: req.id,
        ok: false,
        errorCode: error.code,
        errorMessage: error.message,
      });
      return;
    }
    workerScope.postMessage({
      type: 'error',
      id: req.id,
      ok: false,
      errorCode: 'UNKNOWN_ERROR',
      errorMessage: error instanceof Error ? error.message : 'Failed to parse 3D model file.',
    });
  }
};
