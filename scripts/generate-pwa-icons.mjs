import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';

// Precompute CRC32 lookup table for PNG chunk checksums
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const typeBytes = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBytes, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([len, typeBytes, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // filter: None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const compressed = deflateSync(raw, { level: 9 });

  return Buffer.concat([
    sig,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function pointInPolygon(px, py, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

function renderIcon(size, safeScale) {
  // Normalized brand isometric cube coordinates centered around (0.5, 0.5)
  const mapPt = (nx, ny) => [0.5 + (nx - 0.5) * safeScale, 0.5 + (ny - 0.5) * safeScale];

  const topFace = [
    mapPt(0.5, 0.1),
    mapPt(0.86, 0.305),
    mapPt(0.5, 0.51),
    mapPt(0.14, 0.305),
  ];
  const leftFace = [
    mapPt(0.14, 0.305),
    mapPt(0.5, 0.51),
    mapPt(0.5, 0.9),
    mapPt(0.14, 0.695),
  ];
  const rightFace = [
    mapPt(0.86, 0.305),
    mapPt(0.5, 0.51),
    mapPt(0.5, 0.9),
    mapPt(0.86, 0.695),
  ];

  // Subtle FDM layer grooves on left & right faces
  const grooves = [
    [mapPt(0.14, 0.44), mapPt(0.5, 0.645)],
    [mapPt(0.14, 0.57), mapPt(0.5, 0.775)],
    [mapPt(0.86, 0.44), mapPt(0.5, 0.645)],
    [mapPt(0.86, 0.57), mapPt(0.5, 0.775)],
  ];

  const bg = [248, 249, 250]; // #F8F9FA
  const orange = [234, 88, 12]; // #EA580C
  const slateLeft = [30, 41, 59]; // #1E293B
  const slateRight = [15, 23, 42]; // #0F172A
  const grooveCol = [226, 232, 240]; // #E2E8F0

  const rgba = Buffer.alloc(size * size * 4);
  const samples = 4; // 4x4 supersampling for crisp anti-aliased edges
  const grooveHalfWidth = 0.011 * safeScale;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let rAcc = 0;
      let gAcc = 0;
      let bAcc = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const u = (x + (sx + 0.5) / samples) / size;
          const v = (y + (sy + 0.5) / samples) / size;

          let col = bg;
          if (pointInPolygon(u, v, topFace)) {
            col = orange;
          } else if (pointInPolygon(u, v, leftFace)) {
            col = slateLeft;
            if (
              distToSegment(u, v, grooves[0][0][0], grooves[0][0][1], grooves[0][1][0], grooves[0][1][1]) < grooveHalfWidth ||
              distToSegment(u, v, grooves[1][0][0], grooves[1][0][1], grooves[1][1][0], grooves[1][1][1]) < grooveHalfWidth
            ) {
              col = [
                Math.round(slateLeft[0] * 0.55 + grooveCol[0] * 0.45),
                Math.round(slateLeft[1] * 0.55 + grooveCol[1] * 0.45),
                Math.round(slateLeft[2] * 0.55 + grooveCol[2] * 0.45),
              ];
            }
          } else if (pointInPolygon(u, v, rightFace)) {
            col = slateRight;
            if (
              distToSegment(u, v, grooves[2][0][0], grooves[2][0][1], grooves[2][1][0], grooves[2][1][1]) < grooveHalfWidth ||
              distToSegment(u, v, grooves[3][0][0], grooves[3][0][1], grooves[3][1][0], grooves[3][1][1]) < grooveHalfWidth
            ) {
              col = [
                Math.round(slateRight[0] * 0.7 + grooveCol[0] * 0.3),
                Math.round(slateRight[1] * 0.7 + grooveCol[1] * 0.3),
                Math.round(slateRight[2] * 0.7 + grooveCol[2] * 0.3),
              ];
            }
          }

          rAcc += col[0];
          gAcc += col[1];
          bAcc += col[2];
        }
      }

      const idx = (y * size + x) * 4;
      const div = samples * samples;
      rgba[idx] = Math.round(rAcc / div);
      rgba[idx + 1] = Math.round(gAcc / div);
      rgba[idx + 2] = Math.round(bAcc / div);
      rgba[idx + 3] = 255;
    }
  }

  return encodePng(size, size, rgba);
}

const publicDir = resolve(process.cwd(), 'public');
const targets = [
  { name: 'pwa-192x192.png', size: 192, safeScale: 0.84 },
  { name: 'pwa-512x512.png', size: 512, safeScale: 0.84 },
  // Maskable icon keeps >= 15% safe-zone padding around the brand mark
  { name: 'pwa-maskable-512x512.png', size: 512, safeScale: 0.66 },
  { name: 'apple-touch-icon.png', size: 180, safeScale: 0.82 },
];

for (const target of targets) {
  const png = renderIcon(target.size, target.safeScale);
  writeFileSync(resolve(publicDir, target.name), png);
  console.log(`Generated public/${target.name} (${target.size}x${target.size}, ${png.length} bytes)`);
}
