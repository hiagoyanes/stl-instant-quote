import { MAX_STL_FILE_BYTES, StlParseError, type ParsedStlMesh } from '../core/stl-parser';

export const MAX_3MF_UNCOMPRESSED_BYTES = 64 * 1024 * 1024; // 64 MB ZIP-bomb guard
const MAX_COMPONENT_DEPTH = 16;

interface ZipEntryMeta {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

interface RawMeshData {
  vertices: number[]; // flat x, y, z
  triangles: number[]; // flat v1, v2, v3
}

interface ComponentRef {
  objectId: string;
  path: string | null;
  transform: Mat3x4;
}

interface ObjectDef {
  id: string;
  mesh?: RawMeshData;
  components: ComponentRef[];
}

interface BuildItem {
  objectId: string;
  path: string | null;
  transform: Mat3x4;
}

interface ModelDocument {
  unitScaleMm: number;
  objects: Map<string, ObjectDef>;
  buildItems: BuildItem[];
}

/**
 * 3MF 3x4 row-vector affine matrix:
 * x' = x*m[0] + y*m[3] + z*m[6] + m[9]
 * y' = x*m[1] + y*m[4] + z*m[7] + m[10]
 * z' = x*m[2] + y*m[5] + z*m[8] + m[11]
 */
type Mat3x4 = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
  number,
];

const IDENTITY_MATRIX: Mat3x4 = [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0];

const UNIT_TO_MM: Record<string, number> = {
  millimeter: 1,
  millimeters: 1,
  micron: 0.001,
  microns: 0.001,
  centimeter: 10,
  centimeters: 10,
  inch: 25.4,
  inches: 25.4,
  foot: 304.8,
  feet: 304.8,
  meter: 1000,
  meters: 1000,
};

export function isZipBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 4) return false;
  const bytes = new Uint8Array(buffer, 0, 4);
  return bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04;
}

function normalizeZipPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\/+/, '');
}

function multiplyRowAffine(local: Mat3x4, parent: Mat3x4): Mat3x4 {
  // v' = (v * local) * parent
  const a00 = local[0], a01 = local[1], a02 = local[2];
  const a10 = local[3], a11 = local[4], a12 = local[5];
  const a20 = local[6], a21 = local[7], a22 = local[8];
  const a30 = local[9], a31 = local[10], a32 = local[11];

  const b00 = parent[0], b01 = parent[1], b02 = parent[2];
  const b10 = parent[3], b11 = parent[4], b12 = parent[5];
  const b20 = parent[6], b21 = parent[7], b22 = parent[8];
  const b30 = parent[9], b31 = parent[10], b32 = parent[11];

  return [
    a00 * b00 + a01 * b10 + a02 * b20,
    a00 * b01 + a01 * b11 + a02 * b21,
    a00 * b02 + a01 * b12 + a02 * b22,

    a10 * b00 + a11 * b10 + a12 * b20,
    a10 * b01 + a11 * b11 + a12 * b21,
    a10 * b02 + a11 * b12 + a12 * b22,

    a20 * b00 + a21 * b10 + a22 * b20,
    a20 * b01 + a21 * b11 + a22 * b21,
    a20 * b02 + a21 * b12 + a22 * b22,

    a30 * b00 + a31 * b10 + a32 * b20 + b30,
    a30 * b01 + a31 * b11 + a32 * b21 + b31,
    a30 * b02 + a31 * b12 + a32 * b22 + b32,
  ];
}

function parseTransformAttr(raw: string | undefined): Mat3x4 {
  if (!raw) return IDENTITY_MATRIX;
  const parts = raw.trim().split(/\s+/).map(Number);
  if (parts.length !== 12 || parts.some((n) => !Number.isFinite(n))) {
    return IDENTITY_MATRIX;
  }
  return [
    parts[0]!, parts[1]!, parts[2]!,
    parts[3]!, parts[4]!, parts[5]!,
    parts[6]!, parts[7]!, parts[8]!,
    parts[9]!, parts[10]!, parts[11]!,
  ];
}

function parseZipCentralDirectory(buffer: ArrayBuffer): Map<string, ZipEntryMeta> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const len = buffer.byteLength;

  if (len < 22) {
    throw new StlParseError('TRUNCATED_FILE', '3MF archive is truncated.');
  }

  // Locate End of Central Directory (EOCD) signature 0x06054b50 from the tail
  const minOffset = Math.max(0, len - 65_557);
  let eocdOffset = -1;
  for (let i = len - 22; i >= minOffset; i--) {
    if (
      bytes[i] === 0x50 &&
      bytes[i + 1] === 0x4b &&
      bytes[i + 2] === 0x05 &&
      bytes[i + 3] === 0x06
    ) {
      eocdOffset = i;
      break;
    }
  }

  if (eocdOffset === -1) {
    throw new StlParseError('INVALID_FORMAT', 'Invalid 3MF ZIP archive (missing EOCD).');
  }

  const entryCount = view.getUint16(eocdOffset + 10, true);
  const cdSize = view.getUint32(eocdOffset + 12, true);
  const cdOffset = view.getUint32(eocdOffset + 16, true);

  if (cdOffset + cdSize > len) {
    throw new StlParseError('TRUNCATED_FILE', '3MF ZIP central directory is truncated.');
  }

  const decoder = new TextDecoder('utf-8', { fatal: false });
  const entries = new Map<string, ZipEntryMeta>();
  let cursor = cdOffset;

  for (let i = 0; i < entryCount; i++) {
    if (cursor + 46 > len) {
      throw new StlParseError('TRUNCATED_FILE', '3MF ZIP central directory entry is truncated.');
    }
    const sig = view.getUint32(cursor, true);
    if (sig !== 0x02014b50) {
      throw new StlParseError('INVALID_FORMAT', 'Invalid 3MF ZIP central directory entry.');
    }

    const compressionMethod = view.getUint16(cursor + 10, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const fileNameLen = view.getUint16(cursor + 28, true);
    const extraLen = view.getUint16(cursor + 30, true);
    const commentLen = view.getUint16(cursor + 32, true);
    const localHeaderOffset = view.getUint32(cursor + 42, true);

    const nameStart = cursor + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > len) {
      throw new StlParseError('TRUNCATED_FILE', '3MF ZIP entry filename is truncated.');
    }

    const rawName = decoder.decode(bytes.subarray(nameStart, nameEnd));
    const normalizedName = normalizeZipPath(rawName);
    entries.set(normalizedName.toLowerCase(), {
      fileName: normalizedName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    cursor = nameEnd + extraLen + commentLen;
  }

  return entries;
}

async function decompressRawDeflate(
  compressed: Uint8Array,
  remainingBudgetBytes: number,
): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new StlParseError(
      'INVALID_FORMAT',
      'Browser does not support DecompressionStream for compressed 3MF archives.',
    );
  }

  const stream = new DecompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  const writePromise = (async () => {
    const copy = new Uint8Array(compressed.byteLength);
    copy.set(compressed);
    await writer.write(copy);
    await writer.close();
  })();

  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (!value) continue;
      totalBytes += value.byteLength;
      if (totalBytes > remainingBudgetBytes) {
        await reader.cancel();
        throw new StlParseError(
          'FILE_TOO_LARGE',
          '3MF archive exceeds maximum safe uncompressed XML size.',
        );
      }
      chunks.push(value);
    }
    await writePromise;
  } catch (error) {
    if (error instanceof StlParseError) throw error;
    throw new StlParseError('INVALID_FORMAT', 'Failed to decompress 3MF entry.');
  }

  const out = new Uint8Array(totalBytes);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function extractEntryText(
  buffer: ArrayBuffer,
  entry: ZipEntryMeta,
  budget: { remainingBytes: number },
): Promise<string> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const offset = entry.localHeaderOffset;

  if (offset + 30 > buffer.byteLength) {
    throw new StlParseError('TRUNCATED_FILE', '3MF local file header is truncated.');
  }
  if (view.getUint32(offset, true) !== 0x04034b50) {
    throw new StlParseError('INVALID_FORMAT', 'Invalid 3MF local file header.');
  }

  const nameLen = view.getUint16(offset + 26, true);
  const extraLen = view.getUint16(offset + 28, true);
  const dataStart = offset + 30 + nameLen + extraLen;
  const dataEnd = dataStart + entry.compressedSize;

  if (dataEnd > buffer.byteLength) {
    throw new StlParseError('TRUNCATED_FILE', '3MF entry data is truncated.');
  }

  if (entry.uncompressedSize > budget.remainingBytes) {
    throw new StlParseError(
      'FILE_TOO_LARGE',
      '3MF archive exceeds maximum safe uncompressed XML size.',
    );
  }

  const rawSlice = bytes.subarray(dataStart, dataEnd);
  let uncompressed: Uint8Array;

  if (entry.compressionMethod === 0) {
    uncompressed = rawSlice;
  } else if (entry.compressionMethod === 8) {
    uncompressed = await decompressRawDeflate(rawSlice, budget.remainingBytes);
  } else {
    throw new StlParseError(
      'INVALID_FORMAT',
      `Unsupported 3MF compression method (${entry.compressionMethod}).`,
    );
  }

  budget.remainingBytes -= uncompressed.byteLength;
  if (budget.remainingBytes < 0) {
    throw new StlParseError(
      'FILE_TOO_LARGE',
      '3MF archive exceeds maximum safe uncompressed XML size.',
    );
  }

  return new TextDecoder('utf-8', { fatal: false }).decode(uncompressed);
}

const ATTR_RE = /([a-zA-Z0-9_:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

function readAttributes(attrSegment: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  ATTR_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = ATTR_RE.exec(attrSegment)) !== null) {
    const key = match[1]!;
    const value = match[2] ?? match[3] ?? '';
    attrs[key.toLowerCase()] = value;
  }
  return attrs;
}

function getLocalTagName(rawTag: string): string {
  const colonIdx = rawTag.indexOf(':');
  return (colonIdx >= 0 ? rawTag.slice(colonIdx + 1) : rawTag).toLowerCase();
}

function getAttrByLocalName(attrs: Record<string, string>, localName: string): string | undefined {
  if (attrs[localName] !== undefined) return attrs[localName];
  const suffix = `:${localName}`;
  for (const [k, v] of Object.entries(attrs)) {
    if (k.endsWith(suffix)) return v;
  }
  return undefined;
}

function findPrimaryModelPathFromRels(relsXml: string): string | null {
  const tagRe = /<([a-zA-Z0-9_:-]+)\b([^>]*)\/?>/g;
  let match: RegExpExecArray | null;
  while ((match = tagRe.exec(relsXml)) !== null) {
    const tag = getLocalTagName(match[1]!);
    if (tag !== 'relationship') continue;
    const attrs = readAttributes(match[2] ?? '');
    const type = attrs.type ?? '';
    const target = attrs.target;
    if (target && type.toLowerCase().includes('/3dmodel')) {
      return normalizeZipPath(target);
    }
  }
  return null;
}

function parseModelXml(xml: string): ModelDocument {
  let unitScaleMm = 1;
  const objects = new Map<string, ObjectDef>();
  const buildItems: BuildItem[] = [];

  let currentObject: ObjectDef | null = null;
  let currentMesh: RawMeshData | null = null;
  let insideBuild = false;

  const tagRe = /<(\/?)([a-zA-Z0-9_:-]+)([^>]*)>/g;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(xml)) !== null) {
    const isClosing = match[1] === '/';
    const tagName = getLocalTagName(match[2]!);
    const attrSegment = match[3] ?? '';
    const isSelfClosing = attrSegment.trimEnd().endsWith('/');

    if (isClosing) {
      if (tagName === 'mesh') {
        currentMesh = null;
      } else if (tagName === 'object') {
        currentObject = null;
        currentMesh = null;
      } else if (tagName === 'build') {
        insideBuild = false;
      }
      continue;
    }

    if (tagName === 'model') {
      const attrs = readAttributes(attrSegment);
      const unitKey = (attrs.unit ?? 'millimeter').trim().toLowerCase();
      unitScaleMm = UNIT_TO_MM[unitKey] ?? 1;
      continue;
    }

    if (tagName === 'object') {
      const attrs = readAttributes(attrSegment);
      const id = attrs.id;
      if (id) {
        const obj: ObjectDef = { id, components: [] };
        objects.set(id, obj);
        if (!isSelfClosing) {
          currentObject = obj;
        }
      }
      continue;
    }

    if (tagName === 'mesh' && currentObject) {
      const meshData: RawMeshData = { vertices: [], triangles: [] };
      currentObject.mesh = meshData;
      if (!isSelfClosing) {
        currentMesh = meshData;
      }
      continue;
    }

    if (tagName === 'vertex' && currentMesh) {
      const attrs = readAttributes(attrSegment);
      const x = Number(attrs.x);
      const y = Number(attrs.y);
      const z = Number(attrs.z);
      if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
        throw new StlParseError('INVALID_FORMAT', '3MF model contains non-finite vertex coordinates.');
      }
      currentMesh.vertices.push(x, y, z);
      continue;
    }

    if (tagName === 'triangle' && currentMesh) {
      const attrs = readAttributes(attrSegment);
      const v1 = Number.parseInt(attrs.v1 ?? '', 10);
      const v2 = Number.parseInt(attrs.v2 ?? '', 10);
      const v3 = Number.parseInt(attrs.v3 ?? '', 10);
      if (!Number.isInteger(v1) || !Number.isInteger(v2) || !Number.isInteger(v3)) {
        throw new StlParseError('INVALID_FORMAT', '3MF model contains invalid triangle indices.');
      }
      currentMesh.triangles.push(v1, v2, v3);
      continue;
    }

    if (tagName === 'component' && currentObject) {
      const attrs = readAttributes(attrSegment);
      const objectId = attrs.objectid;
      if (objectId) {
        const rawPath = getAttrByLocalName(attrs, 'path');
        currentObject.components.push({
          objectId,
          path: rawPath ? normalizeZipPath(rawPath) : null,
          transform: parseTransformAttr(attrs.transform),
        });
      }
      continue;
    }

    if (tagName === 'build') {
      if (!isSelfClosing) {
        insideBuild = true;
      }
      continue;
    }

    if (tagName === 'item' && insideBuild) {
      const attrs = readAttributes(attrSegment);
      const objectId = attrs.objectid;
      if (objectId) {
        const rawPath = getAttrByLocalName(attrs, 'path');
        buildItems.push({
          objectId,
          path: rawPath ? normalizeZipPath(rawPath) : null,
          transform: parseTransformAttr(attrs.transform),
        });
      }
    }
  }

  return { unitScaleMm, objects, buildItems };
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
    nx = 0;
    ny = 0;
    nz = 1;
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

/**
 * Pure TypeScript 3MF parser (Core 1.2 + Production Extension external object paths).
 * Outputs flat Z-up millimeter Float32Array buffers compatible with ParsedStlMesh & analyzeGeometry().
 */
export async function parse3mf(buffer: ArrayBuffer): Promise<ParsedStlMesh> {
  if (buffer.byteLength === 0) {
    throw new StlParseError('EMPTY_FILE', '3MF file is empty.');
  }
  if (buffer.byteLength > MAX_STL_FILE_BYTES) {
    throw new StlParseError(
      'FILE_TOO_LARGE',
      `3MF file exceeds the maximum allowed size of ${MAX_STL_FILE_BYTES / (1024 * 1024)} MB.`,
    );
  }
  if (!isZipBuffer(buffer)) {
    throw new StlParseError('INVALID_FORMAT', 'File is not a valid 3MF ZIP archive.');
  }

  const entries = parseZipCentralDirectory(buffer);
  const budget = { remainingBytes: MAX_3MF_UNCOMPRESSED_BYTES };

  // Resolve primary model path via _rels/.rels or standard 3D/3dmodel.model fallback
  let primaryPath: string | null = null;
  const relsEntry = entries.get('_rels/.rels');
  if (relsEntry) {
    const relsXml = await extractEntryText(buffer, relsEntry, budget);
    primaryPath = findPrimaryModelPathFromRels(relsXml);
  }

  if (!primaryPath || !entries.has(primaryPath.toLowerCase())) {
    if (entries.has('3d/3dmodel.model')) {
      primaryPath = '3D/3dmodel.model';
    } else {
      for (const entry of entries.values()) {
        if (entry.fileName.toLowerCase().endsWith('.model')) {
          primaryPath = entry.fileName;
          break;
        }
      }
    }
  }

  if (!primaryPath) {
    throw new StlParseError('INVALID_FORMAT', '3MF archive contains no .model geometry file.');
  }

  const modelCache = new Map<string, ModelDocument>();

  const loadModel = async (path: string): Promise<ModelDocument | null> => {
    const key = normalizeZipPath(path).toLowerCase();
    const cached = modelCache.get(key);
    if (cached) return cached;
    const entry = entries.get(key);
    if (!entry) return null;
    const xml = await extractEntryText(buffer, entry, budget);
    const doc = parseModelXml(xml);
    modelCache.set(key, doc);
    return doc;
  };

  const rootDoc = await loadModel(primaryPath);
  if (!rootDoc) {
    throw new StlParseError('INVALID_FORMAT', 'Unable to read primary 3MF .model file.');
  }

  // Collect transformed mesh instances into flat coordinate list
  interface EmittedInstance {
    mesh: RawMeshData;
    transform: Mat3x4;
    unitScaleMm: number;
  }

  const instances: EmittedInstance[] = [];

  const collectObject = async (
    docPath: string,
    objectId: string,
    worldTransform: Mat3x4,
    depth: number,
  ): Promise<void> => {
    if (depth > MAX_COMPONENT_DEPTH) return;
    const doc = await loadModel(docPath);
    if (!doc) return;
    const obj = doc.objects.get(objectId);
    if (!obj) return;

    if (obj.mesh && obj.mesh.triangles.length > 0) {
      instances.push({
        mesh: obj.mesh,
        transform: worldTransform,
        unitScaleMm: doc.unitScaleMm,
      });
    }

    for (const comp of obj.components) {
      const targetPath = comp.path ?? docPath;
      const combined = multiplyRowAffine(comp.transform, worldTransform);
      await collectObject(targetPath, comp.objectId, combined, depth + 1);
    }
  };

  if (rootDoc.buildItems.length > 0) {
    for (const item of rootDoc.buildItems) {
      const targetPath = item.path ?? primaryPath;
      await collectObject(targetPath, item.objectId, item.transform, 0);
    }
  } else {
    for (const obj of rootDoc.objects.values()) {
      await collectObject(primaryPath, obj.id, IDENTITY_MATRIX, 0);
    }
  }

  let totalTriangles = 0;
  for (const inst of instances) {
    totalTriangles += Math.floor(inst.mesh.triangles.length / 3);
  }

  if (totalTriangles === 0) {
    throw new StlParseError('ZERO_TRIANGLES', '3MF model contains 0 triangles.');
  }

  const positions = new Float32Array(totalTriangles * 9);
  const normals = new Float32Array(totalTriangles * 9);
  let triOut = 0;

  for (const inst of instances) {
    const { vertices, triangles } = inst.mesh;
    const vertexCount = Math.floor(vertices.length / 3);
    const m = inst.transform;
    const s = inst.unitScaleMm;

    // Detect negative determinant (mirrored transform) to preserve outward triangle winding
    const det =
      m[0] * (m[4] * m[8] - m[5] * m[7]) -
      m[1] * (m[3] * m[8] - m[5] * m[6]) +
      m[2] * (m[3] * m[7] - m[4] * m[6]);
    const flipWinding = det < 0;

    for (let i = 0; i + 2 < triangles.length; i += 3) {
      const i0 = triangles[i]!;
      const i1 = flipWinding ? triangles[i + 2]! : triangles[i + 1]!;
      const i2 = flipWinding ? triangles[i + 1]! : triangles[i + 2]!;

      if (
        i0 < 0 || i0 >= vertexCount ||
        i1 < 0 || i1 >= vertexCount ||
        i2 < 0 || i2 >= vertexCount
      ) {
        continue;
      }

      const v0x = vertices[i0 * 3]!;
      const v0y = vertices[i0 * 3 + 1]!;
      const v0z = vertices[i0 * 3 + 2]!;

      const v1x = vertices[i1 * 3]!;
      const v1y = vertices[i1 * 3 + 1]!;
      const v1z = vertices[i1 * 3 + 2]!;

      const v2x = vertices[i2 * 3]!;
      const v2y = vertices[i2 * 3 + 1]!;
      const v2z = vertices[i2 * 3 + 2]!;

      const x0 = (v0x * m[0] + v0y * m[3] + v0z * m[6] + m[9]) * s;
      const y0 = (v0x * m[1] + v0y * m[4] + v0z * m[7] + m[10]) * s;
      const z0 = (v0x * m[2] + v0y * m[5] + v0z * m[8] + m[11]) * s;

      const x1 = (v1x * m[0] + v1y * m[3] + v1z * m[6] + m[9]) * s;
      const y1 = (v1x * m[1] + v1y * m[4] + v1z * m[7] + m[10]) * s;
      const z1 = (v1x * m[2] + v1y * m[5] + v1z * m[8] + m[11]) * s;

      const x2 = (v2x * m[0] + v2y * m[3] + v2z * m[6] + m[9]) * s;
      const y2 = (v2x * m[1] + v2y * m[4] + v2z * m[7] + m[10]) * s;
      const z2 = (v2x * m[2] + v2y * m[5] + v2z * m[8] + m[11]) * s;

      const out = triOut * 9;
      positions[out] = x0;
      positions[out + 1] = y0;
      positions[out + 2] = z0;
      positions[out + 3] = x1;
      positions[out + 4] = y1;
      positions[out + 5] = z1;
      positions[out + 6] = x2;
      positions[out + 7] = y2;
      positions[out + 8] = z2;

      writeFaceNormal(normals, out, x0, y0, z0, x1, y1, z1, x2, y2, z2);
      triOut++;
    }
  }

  if (triOut === 0) {
    throw new StlParseError('ZERO_TRIANGLES', '3MF model contains 0 valid triangles.');
  }

  return {
    positions: triOut === totalTriangles ? positions : positions.subarray(0, triOut * 9),
    normals: triOut === totalTriangles ? normals : normals.subarray(0, triOut * 9),
    triangleCount: triOut,
    format: 'binary',
  };
}
