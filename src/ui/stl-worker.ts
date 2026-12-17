import { StlParseError, type ParsedStlMesh, type StlParseErrorCode } from '../core/stl-parser';
import { evaluateAutoOrientations, type AutoOrientEvaluation } from './auto-orient';
import { analyzeModel, type PlateAnalysis } from './analyze-model';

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
      plates: PlateAnalysis[];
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
    const plates = await analyzeModel(buffer, scaleFactor, fileType);
    workerScope.postMessage(
      { type: 'parse', id, ok: true, plates },
      plates.flatMap(({ mesh, metrics }) => [
        mesh.positions.buffer,
        mesh.normals.buffer,
        metrics.overhangTriangleMask.buffer,
      ]),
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
