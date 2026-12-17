export const MAX_STL_FILE_BYTES = 15 * 1024 * 1024; // 15 MB

export type StlParseErrorCode =
  | 'FILE_TOO_LARGE'
  | 'EMPTY_FILE'
  | 'NEGATIVE_PART'
  | 'UNSUPPORTED_EXTENSION'
  | 'INVALID_FORMAT'
  | 'ZERO_TRIANGLES'
  | 'TRUNCATED_FILE';

export class StlParseError extends Error {
  readonly code: StlParseErrorCode;

  constructor(code: StlParseErrorCode, message: string) {
    super(message);
    this.name = 'StlParseError';
    this.code = code;
  }
}

export interface ParsedStlMesh {
  /** Flat XYZ vertex positions in Z-up CAD convention (length = triangleCount * 9). */
  positions: Float32Array;
  /** Flat unit face normals repeated per vertex (length = triangleCount * 9). */
  normals: Float32Array;
  triangleCount: number;
  format: 'binary' | 'ascii';
}

function writeFaceNormal(
  normals: Float32Array,
  offset: number,
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number,
  x2: number,
  y2: number,
  z2: number,
  fallbackNx = 0,
  fallbackNy = 0,
  fallbackNz = 1,
): void {
  const ux = x1 - x0;
  const uy = y1 - y0;
  const uz = z1 - z0;
  const vx = x2 - x0;
  const vy = y2 - y0;
  const vz = z2 - z0;

  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);

  if (len > 1e-12) {
    nx /= len;
    ny /= len;
    nz /= len;
  } else {
    const fLen = Math.hypot(fallbackNx, fallbackNy, fallbackNz);
    if (fLen > 1e-12) {
      nx = fallbackNx / fLen;
      ny = fallbackNy / fLen;
      nz = fallbackNz / fLen;
    } else {
      nx = 0;
      ny = 0;
      nz = 1;
    }
  }

  normals[offset] = nx;
  normals[offset + 1] = ny;
  normals[offset + 2] = nz;
  normals[offset + 3] = nx;
  normals[offset + 4] = ny;
  normals[offset + 5] = nz;
  normals[offset + 6] = nx;
  normals[offset + 7] = ny;
  normals[offset + 8] = nz;
}

function parseBinaryStl(view: DataView, triangleCount: number): ParsedStlMesh {
  if (triangleCount === 0) {
    throw new StlParseError('ZERO_TRIANGLES', 'STL file contains 0 triangles.');
  }

  const positions = new Float32Array(triangleCount * 9);
  const normals = new Float32Array(triangleCount * 9);

  let byteOffset = 84;
  for (let i = 0; i < triangleCount; i++) {
    const fnx = view.getFloat32(byteOffset, true);
    const fny = view.getFloat32(byteOffset + 4, true);
    const fnz = view.getFloat32(byteOffset + 8, true);

    const x0 = view.getFloat32(byteOffset + 12, true);
    const y0 = view.getFloat32(byteOffset + 16, true);
    const z0 = view.getFloat32(byteOffset + 20, true);

    const x1 = view.getFloat32(byteOffset + 24, true);
    const y1 = view.getFloat32(byteOffset + 28, true);
    const z1 = view.getFloat32(byteOffset + 32, true);

    const x2 = view.getFloat32(byteOffset + 36, true);
    const y2 = view.getFloat32(byteOffset + 40, true);
    const z2 = view.getFloat32(byteOffset + 44, true);

    if (
      !Number.isFinite(x0) || !Number.isFinite(y0) || !Number.isFinite(z0) ||
      !Number.isFinite(x1) || !Number.isFinite(y1) || !Number.isFinite(z1) ||
      !Number.isFinite(x2) || !Number.isFinite(y2) || !Number.isFinite(z2)
    ) {
      throw new StlParseError('INVALID_FORMAT', 'Binary STL contains non-finite coordinates.');
    }

    const out = i * 9;
    positions[out] = x0;
    positions[out + 1] = y0;
    positions[out + 2] = z0;
    positions[out + 3] = x1;
    positions[out + 4] = y1;
    positions[out + 5] = z1;
    positions[out + 6] = x2;
    positions[out + 7] = y2;
    positions[out + 8] = z2;

    writeFaceNormal(normals, out, x0, y0, z0, x1, y1, z1, x2, y2, z2, fnx, fny, fnz);
    byteOffset += 50;
  }

  return { positions, normals, triangleCount, format: 'binary' };
}

const VERTEX_RE = /vertex\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)\s+([+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?)/gi;

function parseAsciiStl(text: string): ParsedStlMesh {
  const trimmed = text.trimStart();
  if (!/^solid(?:\s|$)/i.test(trimmed)) {
    throw new StlParseError('INVALID_FORMAT', 'File is neither a valid binary nor ASCII STL.');
  }

  const coords: number[] = [];
  VERTEX_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = VERTEX_RE.exec(text)) !== null) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    const z = Number(match[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      throw new StlParseError('INVALID_FORMAT', 'ASCII STL contains non-finite vertex values.');
    }
    coords.push(x, y, z);
  }

  if (coords.length === 0) {
    throw new StlParseError('ZERO_TRIANGLES', 'ASCII STL contains 0 triangles.');
  }

  if (coords.length % 9 !== 0) {
    throw new StlParseError('TRUNCATED_FILE', 'ASCII STL contains an incomplete triangle.');
  }

  const triangleCount = coords.length / 9;
  const positions = new Float32Array(coords);
  const normals = new Float32Array(coords.length);

  for (let i = 0; i < triangleCount; i++) {
    const out = i * 9;
    writeFaceNormal(
      normals,
      out,
      positions[out]!,
      positions[out + 1]!,
      positions[out + 2]!,
      positions[out + 3]!,
      positions[out + 4]!,
      positions[out + 5]!,
      positions[out + 6]!,
      positions[out + 7]!,
      positions[out + 8]!,
    );
  }

  return { positions, normals, triangleCount, format: 'ascii' };
}

export function parseStl(buffer: ArrayBuffer): ParsedStlMesh {
  if (buffer.byteLength === 0) {
    throw new StlParseError('EMPTY_FILE', 'STL file is empty.');
  }

  if (buffer.byteLength > MAX_STL_FILE_BYTES) {
    throw new StlParseError(
      'FILE_TOO_LARGE',
      `STL file exceeds the maximum allowed size of ${MAX_STL_FILE_BYTES / (1024 * 1024)} MB.`,
    );
  }

  // Exact binary STL size check takes precedence even if the 80-byte header starts with "solid"
  if (buffer.byteLength >= 84) {
    const view = new DataView(buffer);
    const triCount = view.getUint32(80, true);
    const expectedSize = 84 + triCount * 50;
    if (expectedSize === buffer.byteLength) {
      return parseBinaryStl(view, triCount);
    }
  }

  // Try ASCII STL
  const text = new TextDecoder('utf-8', { fatal: false }).decode(buffer);
  const trimmed = text.trimStart();
  if (/^solid(?:\s|$)/i.test(trimmed)) {
    return parseAsciiStl(text);
  }

  // Detect truncated binary STL
  if (buffer.byteLength >= 84) {
    const view = new DataView(buffer);
    const triCount = view.getUint32(80, true);
    if (triCount > 0 && triCount < 10_000_000 && 84 + triCount * 50 > buffer.byteLength) {
      throw new StlParseError('TRUNCATED_FILE', 'Binary STL file appears truncated.');
    }
  }

  throw new StlParseError('INVALID_FORMAT', 'Unsupported or corrupted STL file.');
}
