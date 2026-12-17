import { describe, expect, it } from 'vitest';
import { analyzeGeometry } from '../core/geometry';
import { MAX_STL_FILE_BYTES, StlParseError } from '../core/stl-parser';
import { parse3mf } from './threemf-parser';

async function deflateRaw(input: Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate-raw');
  const writer = stream.writable.getWriter();
  const reader = stream.readable.getReader();

  const copy = new Uint8Array(input.byteLength);
  copy.set(input);
  const writeDone = (async () => {
    await writer.write(copy);
    await writer.close();
  })();

  const chunks: Uint8Array[] = [];
  let total = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    if (value) {
      chunks.push(value);
      total += value.byteLength;
    }
  }
  await writeDone;

  const out = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    out.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return out;
}

async function buildZipArchive(
  files: Array<{ name: string; content: string; deflate?: boolean }>,
): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const cdParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const uncompressed = encoder.encode(file.content);
    const useDeflate = Boolean(file.deflate);
    const data = useDeflate ? await deflateRaw(uncompressed) : uncompressed;
    const method = useDeflate ? 8 : 0;

    // Local file header (30 bytes + name + data)
    const localHeader = new Uint8Array(30 + nameBytes.length + data.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0, true);
    lv.setUint16(8, method, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, uncompressed.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);
    localHeader.set(data, 30 + nameBytes.length);
    localParts.push(localHeader);

    // Central directory header (46 bytes + name)
    const cdHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(10, method, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, uncompressed.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, localOffset, true);
    cdHeader.set(nameBytes, 46);
    cdParts.push(cdHeader);

    localOffset += localHeader.length;
  }

  const cdSize = cdParts.reduce((sum, p) => sum + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true);
  ev.setUint32(16, localOffset, true);

  const totalSize = localOffset + cdSize + eocd.length;
  const archive = new Uint8Array(totalSize);
  let pos = 0;
  for (const part of localParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  for (const part of cdParts) {
    archive.set(part, pos);
    pos += part.length;
  }
  archive.set(eocd, pos);
  return archive.buffer;
}

function makeCubeMeshXml(size: number): string {
  const s = size;
  return `
    <mesh>
      <vertices>
        <vertex x="0" y="0" z="0" />
        <vertex x="${s}" y="0" z="0" />
        <vertex x="${s}" y="${s}" z="0" />
        <vertex x="0" y="${s}" z="0" />
        <vertex x="0" y="0" z="${s}" />
        <vertex x="${s}" y="0" z="${s}" />
        <vertex x="${s}" y="${s}" z="${s}" />
        <vertex x="0" y="${s}" z="${s}" />
      </vertices>
      <triangles>
        <triangle v1="0" v2="2" v3="1" />
        <triangle v1="0" v2="3" v3="2" />
        <triangle v1="4" v2="5" v3="6" />
        <triangle v1="4" v2="6" v3="7" />
        <triangle v1="0" v2="1" v3="5" />
        <triangle v1="0" v2="5" v3="4" />
        <triangle v1="2" v2="3" v3="7" />
        <triangle v1="2" v2="7" v3="6" />
        <triangle v1="1" v2="2" v3="6" />
        <triangle v1="1" v2="6" v3="5" />
        <triangle v1="3" v2="0" v3="4" />
        <triangle v1="3" v2="4" v3="7" />
      </triangles>
    </mesh>`;
}

const STANDARD_RELS = `<?xml version="1.0" encoding="UTF-8"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel" />
</Relationships>`;

describe('parse3mf', () => {
  it('parses a stored 10x10x10 mm 3MF cube with exact 1.00 cm³ volume', async () => {
    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
      <model unit="millimeter" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">
        <resources>
          <object id="1" type="model">${makeCubeMeshXml(10)}</object>
        </resources>
        <build>
          <item objectid="1" />
        </build>
      </model>`;

    const zip = await buildZipArchive([
      { name: '_rels/.rels', content: STANDARD_RELS },
      { name: '3D/3dmodel.model', content: modelXml, deflate: false },
    ]);

    const mesh = await parse3mf(zip);
    expect(mesh.triangleCount).toBe(12);
    const metrics = analyzeGeometry(mesh);
    expect(metrics.volumeCm3).toBeCloseTo(1.0, 4);
    expect(metrics.surfaceAreaCm2).toBeCloseTo(6.0, 4);
    expect(metrics.dimensionsMm.x).toBeCloseTo(10, 4);
    expect(metrics.dimensionsMm.y).toBeCloseTo(10, 4);
    expect(metrics.dimensionsMm.z).toBeCloseTo(10, 4);
    expect(metrics.isOpenMesh).toBe(false);
  });

  it('decompresses DEFLATE-encoded 3MF models accurately', async () => {
    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
      <model unit="millimeter">
        <resources>
          <object id="1" type="model">${makeCubeMeshXml(10)}</object>
        </resources>
        <build><item objectid="1" /></build>
      </model>`;

    const zip = await buildZipArchive([
      { name: '_rels/.rels', content: STANDARD_RELS, deflate: true },
      { name: '3D/3dmodel.model', content: modelXml, deflate: true },
    ]);

    const mesh = await parse3mf(zip);
    const metrics = analyzeGeometry(mesh);
    expect(mesh.triangleCount).toBe(12);
    expect(metrics.volumeCm3).toBeCloseTo(1.0, 4);
  });

  it('converts non-millimeter units (inch -> mm) automatically', async () => {
    const modelXml = `<?xml version="1.0" encoding="UTF-8"?>
      <model unit="inch">
        <resources>
          <object id="1" type="model">${makeCubeMeshXml(1)}</object>
        </resources>
        <build><item objectid="1" /></build>
      </model>`;

    const zip = await buildZipArchive([
      { name: '3D/3dmodel.model', content: modelXml, deflate: true },
    ]);

    const mesh = await parse3mf(zip);
    const metrics = analyzeGeometry(mesh);
    expect(metrics.dimensionsMm.x).toBeCloseTo(25.4, 3);
    expect(metrics.dimensionsMm.y).toBeCloseTo(25.4, 3);
    expect(metrics.dimensionsMm.z).toBeCloseTo(25.4, 3);
    expect(metrics.volumeCm3).toBeCloseTo(2.54 ** 3, 2);
  });

  it('composes component and build item 3x4 affine transforms and Production Extension paths', async () => {
    const externalObjectXml = `<?xml version="1.0" encoding="UTF-8"?>
      <model unit="millimeter">
        <resources>
          <object id="7" type="model">${makeCubeMeshXml(10)}</object>
        </resources>
      </model>`;

    // Root model references /3D/Objects/part_7.model with 2x scale in <build><item>
    const rootModelXml = `<?xml version="1.0" encoding="UTF-8"?>
      <model unit="millimeter" xmlns:p="http://schemas.microsoft.com/3dmanufacturing/production/2015/06">
        <resources>
          <object id="2" type="model">
            <components>
              <component p:path="/3D/Objects/part_7.model" objectid="7" transform="1 0 0 0 1 0 0 0 1 5 0 0" />
            </components>
          </object>
        </resources>
        <build>
          <item objectid="2" transform="2 0 0 0 2 0 0 0 2 0 0 0" />
        </build>
      </model>`;

    const zip = await buildZipArchive([
      { name: '_rels/.rels', content: STANDARD_RELS, deflate: true },
      { name: '3D/3dmodel.model', content: rootModelXml, deflate: true },
      { name: '3D/Objects/part_7.model', content: externalObjectXml, deflate: true },
    ]);

    const mesh = await parse3mf(zip);
    const metrics = analyzeGeometry(mesh);
    expect(metrics.dimensionsMm.x).toBeCloseTo(20, 3);
    expect(metrics.dimensionsMm.y).toBeCloseTo(20, 3);
    expect(metrics.dimensionsMm.z).toBeCloseTo(20, 3);
    expect(metrics.volumeCm3).toBeCloseTo(8.0, 3);
  });

  it('rejects empty, non-ZIP, zero-triangle, and oversized archives with StlParseError codes', async () => {
    await expect(parse3mf(new ArrayBuffer(0))).rejects.toMatchObject({
      name: 'StlParseError',
      code: 'EMPTY_FILE',
    });

    const garbage = new TextEncoder().encode('not a zip file').buffer;
    await expect(parse3mf(garbage)).rejects.toMatchObject({
      name: 'StlParseError',
      code: 'INVALID_FORMAT',
    });

    const emptyModelZip = await buildZipArchive([
      {
        name: '3D/3dmodel.model',
        content: `<model unit="millimeter"><resources><object id="1"><mesh><vertices /><triangles /></mesh></object></resources><build><item objectid="1" /></build></model>`,
      },
    ]);
    await expect(parse3mf(emptyModelZip)).rejects.toMatchObject({
      name: 'StlParseError',
      code: 'ZERO_TRIANGLES',
    });

    const tooLarge = new ArrayBuffer(MAX_STL_FILE_BYTES + 1);
    await expect(parse3mf(tooLarge)).rejects.toBeInstanceOf(StlParseError);
    await expect(parse3mf(tooLarge)).rejects.toMatchObject({ code: 'FILE_TOO_LARGE' });
  });
});

const project = `<model><resources>
<object id="1">${makeCubeMeshXml(10)}</object>
<object id="2">${makeCubeMeshXml(20)}</object>
<object id="3"><components><component objectid="1"/><component objectid="2"/></components></object>
</resources><build><item objectid="3"/><item objectid="2"/>
<item objectid="1" printable="0"/><item objectid="1" printable="false"/></build></model>`;

function archive(content: string, config?: string) {
  return buildZipArchive([
    { name: '3D/3dmodel.model', content },
    ...(config ? [{ name: 'Metadata/model_settings.config', content: config }] : []),
  ]);
}

it('selects printable Bambu/Orca instances by plate and excludes modifiers', async () => {
  const plate = (id: number, object: number) => `<plate>
    <metadata key="plater_id" value="${id}"/><metadata key="plater_name" value="Test"/>
    <model_instance><metadata key="object_id" value="${object}"/>
    <metadata key="instance_id" value="0"/></model_instance></plate>`;
  const config = `<config><object id="3"><part id="2" subtype="modifier_part"/></object>
    ${plate(1, 3)}${plate(2, 2)}</config>`;
  const { plates } = await parse3mf(await archive(project, config));
  expect(plates.map((p) => [p.id, p.name, analyzeGeometry(p.mesh).volumeCm3])).toEqual([
    ['1', 'Test', 1],
    ['2', 'Test', 8],
  ]);
  expect((await parse3mf(await archive(project))).triangleCount).toBe(36);
  await expect(
    parse3mf(await archive(project, config.replace('modifier_part', 'negative_part'))),
  ).rejects.toThrow(/cuts applied/);
});

it('rejects unsafe XML, unsupported extensions, and component cycles', async () => {
  for (const [xml, reason] of [
    ['<!DOCTYPE model>' + project, /DOCTYPE/],
    [
      project.replace('<model>', '<model xmlns:u="urn:unknown" requiredextensions="u">'),
      /extension/,
    ],
    ['<a>'.repeat(65) + '</a>'.repeat(65), /depth/],
    [project.replace('<component objectid="1"', '<component objectid="3"'), /cycle/],
  ] as const)
    await expect(parse3mf(await archive(xml))).rejects.toThrow(reason);
});

it('rejects traversal, duplicate paths, excessive ratios and inconsistent sizes', async () => {
  for (const name of ['../a.model', './a.model', '/a.model', 'a\\b.model', 'a\0.model']) {
    await expect(parse3mf(await buildZipArchive([{ name, content: project }]))).rejects.toThrow(
      /path/,
    );
  }
  const entry = { name: 'a.model', content: project };
  await expect(parse3mf(await buildZipArchive([entry, entry]))).rejects.toThrow(/Duplicate/);
  await expect(
    parse3mf(await buildZipArchive([{ ...entry, content: ' '.repeat(50000), deflate: true }])),
  ).rejects.toThrow(/ratio/);
  const zip = await buildZipArchive([{ ...entry, deflate: true }]);
  const view = new DataView(zip);
  const cd = view.getUint32(zip.byteLength - 6, true);
  view.setUint32(cd + 24, project.length + 1, true);
  await expect(parse3mf(zip)).rejects.toThrow(/size/);
});
