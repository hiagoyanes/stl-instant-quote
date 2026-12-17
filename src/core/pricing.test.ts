import { describe, expect, it } from 'vitest';
import type { GeometryMetrics } from './geometry';
import { DEFAULT_PRICING_CONFIG, calculateQuote, formatCurrency } from './pricing';
import {
  MATERIAL_IDS,
  PricingConfigSchema,
  RecommendRequestSchema,
  RecommendResponseSchema,
} from './schemas';

function makeMetrics(overrides: Partial<GeometryMetrics> = {}): GeometryMetrics {
  return {
    dimensionsMm: { x: 40, y: 40, z: 40 },
    boundingBoxMm: { min: [0, 0, 0], max: [40, 40, 40] },
    signedVolumeCm3: 64,
    volumeCm3: 64,
    openEdges: 0, invertedNormals: false, isOpenMesh: false,
    surfaceAreaCm2: 96,
    overhangAreaCm2: 0,
    overhangAreaPercent: 0,
    overhangTriangleMask: new Uint8Array(12),
    contactAreaCm2: 16,
    slendernessRatio: 1,
    exceedsBuildPlate: false,
    scaleWarning: null,
    triangleCount: 12,
    ...overrides,
  };
}

describe('calculateQuote', () => {
  it('validates default pricing.config.json against PricingConfigSchema', () => {
    expect(() => PricingConfigSchema.parse(DEFAULT_PRICING_CONFIG)).not.toThrow();
  });

  it('computes integer cents and applies minOrderPriceCents to total order, not per unit', () => {
    const smallPart = makeMetrics({ volumeCm3: 1, signedVolumeCm3: 1, surfaceAreaCm2: 6 });
    const single = calculateQuote(smallPart, {
      material: 'PLA',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 1,
    });
    expect(Number.isInteger(single.unitPriceCents)).toBe(true);
    expect(Number.isInteger(single.totalPriceCents)).toBe(true);
    expect(single.minOrderApplied).toBe(true);
    expect(single.totalPriceCents).toBe(DEFAULT_PRICING_CONFIG.minOrderPriceCents);

    const bulk = calculateQuote(smallPart, {
      material: 'PLA',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 50,
    });
    expect(bulk.totalPriceCents).toBe(Math.max(bulk.unitPriceCents * 50, DEFAULT_PRICING_CONFIG.minOrderPriceCents));
  });

  it('adds deterministic support volume only when overhangAreaPercent > 15%', () => {
    const noSupport = calculateQuote(makeMetrics({ overhangAreaPercent: 15 }), {
      material: 'PETG',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 1,
    });
    expect(noSupport.supportVolumeCm3).toBe(0);

    const withSupport = calculateQuote(makeMetrics({ overhangAreaPercent: 30 }), {
      material: 'PETG',
      infillPercent: 20,
      layerHeightMm: 0.2,
      quantity: 1,
    });
    expect(withSupport.supportVolumeCm3).toBeGreaterThan(0);
    expect(withSupport.massGrams).toBeGreaterThan(noSupport.massGrams);
  });

  it('supports all 5 closed-catalog materials', () => {
    const metrics = makeMetrics();
    for (const material of MATERIAL_IDS) {
      const quote = calculateQuote(metrics, {
        material,
        infillPercent: 20,
        layerHeightMm: 0.2,
        quantity: 1,
      });
      expect(quote.massGrams).toBeGreaterThan(0);
      expect(quote.totalPriceCents).toBeGreaterThan(0);
    }
  });

  it('formats USD and BRL cleanly', () => {
    expect(formatCurrency(1250, 'USD')).toBe('$12.50');
    expect(formatCurrency(1250, 'BRL')).toContain('12,50');
  });
});

describe('Recommend Zod schemas', () => {
  it('rejects useCase longer than 280 chars or non-finite telemetry', () => {
    const baseTelemetry = {
      dimensionsMm: { x: 50, y: 30, z: 20 },
      volumeCm3: 25,
      surfaceAreaCm2: 60,
      overhangAreaPercent: 10,
      contactAreaCm2: 15,
      slendernessRatio: 2.5,
      exceedsBuildPlate: false,
      isOpenMesh: false,
    };

    expect(
      RecommendRequestSchema.safeParse({
        useCase: 'a'.repeat(281),
        locale: 'en',
        telemetry: baseTelemetry,
      }).success,
    ).toBe(false);

    expect(
      RecommendRequestSchema.safeParse({
        useCase: 'Car dashboard mount',
        locale: 'en',
        telemetry: { ...baseTelemetry, volumeCm3: Number.NaN },
      }).success,
    ).toBe(false);
  });

  it('rejects unknown material in RecommendResponseSchema', () => {
    const bad = RecommendResponseSchema.safeParse({
      material: 'NYLON_CF',
      infillPercent: 40,
      layerHeightMm: 0.2,
      printOrientationTip: 'Print flat.',
      dfmWarnings: [],
      rationale: 'Strong material.',
    });
    expect(bad.success).toBe(false);
  });
});
