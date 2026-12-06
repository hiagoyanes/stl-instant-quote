import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT_DIR = resolve(__dirname, '../public/samples');

/**
 * Append 12 outward-facing triangles (Z-up) for an axis-aligned box.
 */
function addBox(triangles, x0, y0, z0, x1, y1, z1) {
  const faces = [
    // Bottom (-Z)
    [[x0, y0, z0], [x0, y1, z0], [x1, y1, z0]],
    [[x0, y0, z0], [x1, y1, z0], [x1, y0, z0]],
    // Top (+Z)
    [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1]],
    [[x0, y0, z1], [x1, y1, z1], [x0, y1, z1]],
    // Front (-Y)
    [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1]],
    [[x0, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    // Back (+Y)
    [[x0, y1, z0], [x0, y1, z1], [x1, y1, z1]],
    [[x0, y1, z0], [x1, y1, z1], [x1, y1, z0]],
    // Left (-X)
    [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1]],
    [[x0, y0, z0], [x0, y1, z1], [x0, y1, z0]],
    // Right (+X)
    [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
    [[x1, y0, z0], [x1, y1, z1], [x1, y0, z1]],
  ];
  for (const tri of faces) {
    triangles.push(tri);
  }
}

function encodeBinaryStl(triangles, headerLabel) {
  const buffer = new ArrayBuffer(84 + triangles.length * 50);
  const bytes = new Uint8Array(buffer);
  const header = `STL Instant Quote CC0 Sample: ${headerLabel}`;
  for (let i = 0; i < Math.min(header.length, 80); i++) {
    bytes[i] = header.charCodeAt(i);
  }

  const view = new DataView(buffer);
  view.setUint32(80, triangles.length, true);

  let offset = 84;
  for (const [v0, v1, v2] of triangles) {
    const ux = v1[0] - v0[0];
    const uy = v1[1] - v0[1];
    const uz = v1[2] - v0[2];
    const vx = v2[0] - v0[0];
    const vy = v2[1] - v0[1];
    const vz = v2[2] - v0[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);

    view.setFloat32(offset + 12, v0[0], true);
    view.setFloat32(offset + 16, v0[1], true);
    view.setFloat32(offset + 20, v0[2], true);

    view.setFloat32(offset + 24, v1[0], true);
    view.setFloat32(offset + 28, v1[1], true);
    view.setFloat32(offset + 32, v1[2], true);

    view.setFloat32(offset + 36, v2[0], true);
    view.setFloat32(offset + 40, v2[1], true);
    view.setFloat32(offset + 44, v2[2], true);

    view.setUint16(offset + 48, 0, true);
    offset += 50;
  }

  return Buffer.from(buffer);
}

function buildOverhangArch() {
  const tris = [];
  // Two slender columns seated on Z=0
  addBox(tris, 0, 0, 0, 10, 20, 26);
  addBox(tris, 50, 0, 0, 60, 20, 26);
  // Wide elevated overhang canopy creating >15% downward-facing overhang area
  addBox(tris, -10, -8, 26, 70, 28, 34);
  // Top ridge detail
  addBox(tris, 15, 2, 34, 45, 18, 40);
  return tris;
}

function buildStructuralHook() {
  const tris = [];
  // Thick mounting base flange seated on Z=0
  addBox(tris, 0, 0, 0, 72, 28, 8);
  // Vertical load-bearing wall
  addBox(tris, 0, 0, 8, 12, 28, 60);
  // Reinforcing rib
  addBox(tris, 12, 10, 8, 36, 18, 26);
  // Upper hook lip
  addBox(tris, 12, 0, 50, 28, 28, 60);
  return tris;
}

function buildSlenderWrench() {
  const tris = [];
  // Long thin beam (175 x 14 x 6 mm -> high slenderness ratio)
  addBox(tris, 0, 3, 0, 175, 17, 6);
  // Left wrench head
  addBox(tris, 0, 0, 0, 22, 20, 6);
  // Right wrench head
  addBox(tris, 153, 0, 0, 175, 20, 6);
  return tris;
}

mkdirSync(OUT_DIR, { recursive: true });

const samples = [
  { file: 'overhang-arch.stl', label: 'Overhang Arch Benchmark', tris: buildOverhangArch() },
  { file: 'structural-hook.stl', label: 'Structural L-Bracket Hook', tris: buildStructuralHook() },
  { file: 'slender-wrench.stl', label: 'Slender Wrench Bar', tris: buildSlenderWrench() },
];

for (const s of samples) {
  const buf = encodeBinaryStl(s.tris, s.label);
  writeFileSync(resolve(OUT_DIR, s.file), buf);
  console.log(`Generated ${s.file}: ${s.tris.length} triangles (${buf.byteLength} bytes)`);
}
