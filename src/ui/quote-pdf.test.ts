import { describe, expect, it } from 'vitest';
import type { GeometryMetrics } from '../core/geometry';
import { DEFAULT_PRICING_CONFIG, type QuoteParams } from '../core/pricing';
import { MESSAGES } from '../i18n/messages';
import { buildDisplayBreakdown } from './quote-breakdown';
import { buildPdfFilename, prepareQuotePdfData, sanitizePdfText } from './quote-pdf';

const SAMPLE_METRICS: GeometryMetrics = {
  dimensionsMm: { x: 80, y: 36, z: 40 },
  boundingBoxMm: { min: [0, 0, 0], max: [80, 36, 40] },
  signedVolumeCm3: 31.4,
  volumeCm3: 31.4,
  openEdges: 0, invertedNormals: false, isOpenMesh: false,
  surfaceAreaCm2: 118.2,
  overhangAreaCm2: 25.3,
  overhangAreaPercent: 21.4,
  overhangTriangleMask: new Uint8Array(0),
  contactAreaCm2: 4.0,
  slendernessRatio: 2.22,
  exceedsBuildPlate: false,
  scaleWarning: null,
  triangleCount: 240,
};

const SAMPLE_PARAMS: QuoteParams = {
  material: 'PLA',
  infillPercent: 20,
  layerHeightMm: 0.2,
  quantity: 2,
};

describe('quote PDF helper', () => {
  it('sanitizes unsupported Unicode symbols for WinAnsi while preserving PT-BR diacritics', () => {
    const raw = '⚠ Atenção: conversão pol → mm (≥ 5 mm, ≤ 1000 mm, 80 × 40 · precisão 99% — ótimo!)';
    const cleaned = sanitizePdfText(raw);

    expect(cleaned).toContain('[!]');
    expect(cleaned).toContain('Atenção');
    expect(cleaned).toContain('conversão');
    expect(cleaned).toContain('ótimo');
    expect(cleaned).toContain('->');
    expect(cleaned).toContain('>=');
    expect(cleaned).toContain('<=');
    expect(cleaned).toContain('80 x 40 | precisão');
    expect(cleaned).not.toMatch(/[\u26A0\u2192\u2265\u2264\u00D7\u00B7\u2014]/);
  });

  it('builds safe sanitized PDF filenames with ISO date', () => {
    const date = new Date(2026, 11, 6, 14, 30);
    expect(buildPdfFilename('Arco com Overhang (v2).stl', date)).toBe(
      'stl-quote-arco-com-overhang-v2-stl-2026-12-06.pdf',
    );
    expect(buildPdfFilename('Peça Técnica #01', date)).toBe(
      'stl-quote-peca-tecnica-01-2026-12-06.pdf',
    );
  });

  it('prepares complete EN and PT-BR PDF payloads with reconciled breakdown and DFM notes', () => {
    const display = buildDisplayBreakdown(SAMPLE_METRICS, SAMPLE_PARAMS, DEFAULT_PRICING_CONFIG);

    const enData = prepareQuotePdfData({
      partName: 'Overhang Arch',
      orientation: 'rotX90',
      scaleFactor: 1,
      metrics: SAMPLE_METRICS,
      params: SAMPLE_PARAMS,
      display,
      recommendation: {
        material: 'ASA',
        infillPercent: 40,
        layerHeightMm: 0.2,
        printOrientationTip: 'Print flat → reduce supports ≥ 20%.',
        dfmWarnings: ['⚠ High overhangs detected.'],
        rationale: 'Better heat resistance.',
      },
      snapshotDataUrl: null,
      messages: MESSAGES.en,
      generatedAt: new Date(2026, 11, 6, 10, 15),
    });

    expect(enData.setupCells[3]?.value).toBe('2 units | 1 bed (10/bed)');
    expect(enData.filename).toBe('stl-quote-overhang-arch-2026-12-06.pdf');
    expect(enData.totalLabel).toBe('TOTAL ESTIMATE (2 PARTS)');
    expect(enData.breakdownRows.length).toBeGreaterThanOrEqual(6);
    expect(enData.dfmSection?.orientationLine).toContain('->');
    expect(enData.dfmSection?.orientationLine).toContain('>=');
    expect(enData.dfmSection?.warnings[0]).toContain('[!]');

    const ptData = prepareQuotePdfData({
      partName: 'Arco com Overhang',
      orientation: 'original',
      scaleFactor: 25.4,
      metrics: SAMPLE_METRICS,
      params: SAMPLE_PARAMS,
      display,
      recommendation: null,
      snapshotDataUrl: null,
      messages: MESSAGES.pt,
      generatedAt: new Date(2026, 11, 6, 10, 15),
    });

    expect(ptData.title).toContain('Proposta Técnica');
    expect(ptData.telemetryRows.some((r) => r.value === 'x25.4')).toBe(true);
    expect(ptData.dfmSection).toBeNull();
  });
});
