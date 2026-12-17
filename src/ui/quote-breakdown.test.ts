import { describe, expect, it } from 'vitest';
import type { GeometryMetrics } from '../core/geometry';
import { DEFAULT_PRICING_CONFIG, type QuoteParams } from '../core/pricing';
import { LAYER_HEIGHTS, MATERIAL_IDS, type PricingConfig } from '../core/schemas';
import { buildDisplayBreakdown, formatDurationHours } from './quote-breakdown';

function makeMetrics(overrides: Partial<GeometryMetrics> = {}): GeometryMetrics {
  return {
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
    triangleCount: 0,
    ...overrides,
  };
}

function assertReconcilesExactly(
  metrics: GeometryMetrics,
  params: QuoteParams,
  config: PricingConfig = DEFAULT_PRICING_CONFIG,
) {
  const display = buildDisplayBreakdown(metrics, params, config);
  const unitLineSum =
    display.filamentCents +
    display.energyCents +
    display.depreciationCents +
    display.supportFactorCents +
    display.failureAndMarginCents;

  expect(unitLineSum).toBe(display.actual.unitPriceCents);
  expect(display.actual.unitPriceCents * display.quantity + display.minOrderAdjustmentCents).toBe(
    display.actual.totalPriceCents,
  );
  expect(display.supportFactorCents).toBeGreaterThanOrEqual(0);
  expect(display.minOrderAdjustmentCents).toBeGreaterThanOrEqual(0);
  return display;
}

describe('buildDisplayBreakdown invariants', () => {
  it('reconciles to the exact cent with zero overhang (supportFactor = 0)', () => {
    const display = assertReconcilesExactly(makeMetrics({ overhangAreaPercent: 0 }), {
      material: 'PLA',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 1,
    });
    expect(display.supportFactorCents).toBe(0);
  });

  it('isolates positive supportFactor without double-counting when overhang > 15%', () => {
    const display = assertReconcilesExactly(
      makeMetrics({ volumeCm3: 90, surfaceAreaCm2: 220, overhangAreaPercent: 28 }),
      {
        material: 'PETG',
        infillPercent: 30,
        layerHeightMm: 0.2,
        quantity: 1,
      },
    );
    expect(display.supportFactorCents).toBeGreaterThan(0);
    expect(display.actual.minOrderApplied).toBe(false);
    expect(display.minOrderAdjustmentCents).toBe(0);
  });

  it('preserves positive supportFactor and reconciles total when minOrder is active with 30% overhang', () => {
    const smallPart = makeMetrics({
      dimensionsMm: { x: 25, y: 20, z: 18 },
      volumeCm3: 4.5,
      surfaceAreaCm2: 24,
      overhangAreaPercent: 30,
    });

    const display = assertReconcilesExactly(smallPart, {
      material: 'PLA',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 1,
    });

    expect(display.actual.minOrderApplied).toBe(true);
    expect(display.actual.totalPriceCents).toBe(DEFAULT_PRICING_CONFIG.minOrderPriceCents);
    expect(display.supportFactorCents).toBeGreaterThan(0);
    expect(display.minOrderAdjustmentCents).toBeGreaterThan(0);
  });

  it('reconciles exact unit and order totals for quantity > 1 (with and without minOrder)', () => {
    const smallPart = makeMetrics({ volumeCm3: 3, surfaceAreaCm2: 18, overhangAreaPercent: 25 });
    const qty2 = assertReconcilesExactly(smallPart, {
      material: 'PLA',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 2,
    });
    expect(qty2.quantity).toBe(2);

    const largePart = makeMetrics({ volumeCm3: 75, surfaceAreaCm2: 190, overhangAreaPercent: 35 });
    const qty7 = assertReconcilesExactly(largePart, {
      material: 'ASA',
      infillPercent: 40,
      layerHeightMm: 0.16,
      quantity: 7,
    });
    expect(qty7.actual.minOrderApplied).toBe(false);
    expect(qty7.actual.totalPriceCents).toBe(qty7.actual.unitPriceCents * 7);
    expect(qty7.minOrderAdjustmentCents).toBe(0);
  });

  it('holds across every material, layer height, and BRL currency calibration', () => {
    const brlConfig: PricingConfig = {
      ...DEFAULT_PRICING_CONFIG,
      currency: 'BRL',
      minOrderPriceCents: 1500,
    };
    const metrics = makeMetrics({ volumeCm3: 45, surfaceAreaCm2: 150, overhangAreaPercent: 24 });

    for (const material of MATERIAL_IDS) {
      for (const layerHeightMm of LAYER_HEIGHTS) {
        assertReconcilesExactly(
          metrics,
          { material, infillPercent: 25, layerHeightMm, quantity: 3 },
          brlConfig,
        );
      }
    }
  });

  it('formats print duration cleanly', () => {
    expect(formatDurationHours(0.5)).toBe('30m');
    expect(formatDurationHours(2)).toBe('2h');
    expect(formatDurationHours(2.3)).toBe('2h 18m');
  });
});
