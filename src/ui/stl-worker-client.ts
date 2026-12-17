import { StlParseError, type ParsedStlMesh, type StlParseErrorCode } from '../core/stl-parser';
import { evaluateAutoOrientations, type AutoOrientEvaluation } from './auto-orient';
import type { ModelFileType, StlWorkerRequest, StlWorkerResponse } from './stl-worker';
import type { PlateAnalysis } from './analyze-model';

export type StlAnalysisResult = PlateAnalysis & { plates: PlateAnalysis[] };

interface PendingJob {
  resolve: (value: unknown) => void;
  reject: (reason: unknown) => void;
}

let sharedWorker: Worker | null = null;
let nextRequestId = 1;
const pendingJobs = new Map<number, PendingJob>();

function getWorker(): Worker | null {
  if (typeof Worker === 'undefined') return null;
  if (sharedWorker) return sharedWorker;

  try {
    const worker = new Worker(new URL('./stl-worker.ts', import.meta.url), {
      type: 'module',
    });

    worker.onmessage = (event: MessageEvent<StlWorkerResponse>) => {
      const response = event.data;
      const job = pendingJobs.get(response.id);
      if (!job) return;
      pendingJobs.delete(response.id);

      if (response.ok) {
        if (response.type === 'parse') {
          job.resolve({ ...response.plates[0]!, plates: response.plates });
        } else {
          job.resolve(response.autoOrient);
        }
      } else if (response.errorCode !== 'UNKNOWN_ERROR') {
        job.reject(
          new StlParseError(response.errorCode as StlParseErrorCode, response.errorMessage),
        );
      } else {
        job.reject(new Error(response.errorMessage));
      }
    };

    worker.onerror = (event: ErrorEvent) => {
      const err = new Error(event.message || '3D model worker failed.');
      for (const job of pendingJobs.values()) {
        job.reject(err);
      }
      pendingJobs.clear();
      worker.terminate();
      sharedWorker = null;
    };

    sharedWorker = worker;
    return worker;
  } catch {
    return null;
  }
}

/**
 * Parses and analyzes an STL or 3MF ArrayBuffer inside a Web Worker using Transferable ownership.
 * Runs auto-orientation pre-evaluation automatically for models <= 5 MB and <= 100k triangles.
 */
export async function parseAndAnalyzeStl(
  buffer: ArrayBuffer,
  scaleFactor = 1,
  fileType?: ModelFileType,
): Promise<StlAnalysisResult> {
  const worker = getWorker();
  if (!worker) {
    const { analyzeModel } = await import('./analyze-model');
    const plates = await analyzeModel(buffer, scaleFactor, fileType);
    return { ...plates[0]!, plates };
  }

  return new Promise<StlAnalysisResult>((resolve, reject) => {
    const id = nextRequestId++;
    pendingJobs.set(id, {
      resolve: (value) => resolve(value as StlAnalysisResult),
      reject,
    });
    const message: StlWorkerRequest = { type: 'parse', id, buffer, scaleFactor, fileType };
    worker.postMessage(message, [buffer]);
  });
}

/**
 * Runs on-demand auto-orientation in the Web Worker (used when scale changes or on heavy models > 5 MB).
 * Clones buffers via structured clone so the caller keeps ownership of `originalMesh`.
 */
export async function runAutoOrientInWorker(
  originalMesh: ParsedStlMesh,
  scaleFactor = 1,
): Promise<AutoOrientEvaluation> {
  const worker = getWorker();
  if (!worker) {
    return evaluateAutoOrientations(originalMesh, scaleFactor);
  }

  return new Promise<AutoOrientEvaluation>((resolve, reject) => {
    const id = nextRequestId++;
    pendingJobs.set(id, {
      resolve: (value) => resolve(value as AutoOrientEvaluation),
      reject,
    });
    const message: StlWorkerRequest = {
      type: 'autoOrient',
      id,
      positions: originalMesh.positions,
      normals: originalMesh.normals,
      triangleCount: originalMesh.triangleCount,
      format: originalMesh.format,
      scaleFactor,
    };
    worker.postMessage(message);
  });
}
