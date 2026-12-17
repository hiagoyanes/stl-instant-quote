import { copiesPerBed, type GeometryMetrics } from '../core/geometry';
import {
  calculateQuote,
  formatCurrency,
  type QuoteBreakdown,
  type QuoteParams,
} from '../core/pricing';
import type { PricingConfig } from '../core/schemas';
import type { Messages } from '../i18n/messages';

export interface DisplayQuoteBreakdown {
  /** Direct result from calculateQuote(metrics, params, config). */
  actual: QuoteBreakdown;
  /** Clamped integer quantity (1..999). */
  capacity: number;
  quantity: number;
  /** Per-part base filament cost (excluding support delta). */
  filamentCents: number;
  /** Per-part base energy cost (excluding support delta). */
  energyCents: number;
  /** Per-part base machine depreciation (excluding support delta). */
  depreciationCents: number;
  /** Per-part incremental direct cost caused by supports (>15% overhang). */
  supportFactorCents: number;
  /** Per-part failure rate + margin remainder so the 5 lines sum to unitPriceCents exactly. */
  failureAndMarginCents: number;
  /** Exact sum of unitPriceCents * quantity before minimum order clamping. */
  rawTotalCents: number;
  /** Non-negative adjustment when minOrderPriceCents raises totalPriceCents. */
  minOrderAdjustmentCents: number;
  /** Additional mass in grams attributable to support structures. */
  supportMassGrams: number;
}

/**
 * Pure presentation helper built strictly on top of src/core/pricing.ts.
 *
 * Mathematical invariants guaranteed for every valid input:
 * 1) filamentCents + energyCents + depreciationCents + supportFactorCents + failureAndMarginCents === actual.unitPriceCents
 * 2) actual.unitPriceCents * quantity + minOrderAdjustmentCents === actual.totalPriceCents
 */
export function buildDisplayBreakdown(
  metrics: GeometryMetrics,
  params: QuoteParams,
  config: PricingConfig,
): DisplayQuoteBreakdown {
  const quantity = Math.min(999, Math.max(1, Math.round(params.quantity)));
  const actual = calculateQuote(metrics, params, config);

  const hasSupport = actual.supportVolumeCm3 > 0;
  const base = hasSupport
    ? calculateQuote({ ...metrics, overhangAreaPercent: 0 }, params, config)
    : actual;

  const filamentCents = base.filamentCostCents;
  const energyCents = base.energyCostCents;
  const depreciationCents = base.depreciationCostCents;
  const supportFactorCents = hasSupport ? Math.max(0, actual.unitCostCents - base.unitCostCents) : 0;

  const directSumCents = filamentCents + energyCents + depreciationCents + supportFactorCents;
  const failureAndMarginCents = actual.unitPriceCents - directSumCents;

  const rawTotalCents = actual.unitPriceCents * quantity;
  const minOrderAdjustmentCents = actual.minOrderApplied
    ? Math.max(0, actual.totalPriceCents - rawTotalCents)
    : 0;
  const supportMassGrams = Math.max(0, actual.massGrams - base.massGrams);

  return {
    actual,
    capacity: copiesPerBed(metrics.dimensionsMm),
    quantity,
    filamentCents,
    energyCents,
    depreciationCents,
    supportFactorCents,
    failureAndMarginCents,
    rawTotalCents,
    minOrderAdjustmentCents,
    supportMassGrams,
  };
}

export function formatDurationHours(hours: number): string {
  const totalMinutes = Math.max(1, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function buildQuoteSummaryText(args: {
  partName: string;
  metrics: GeometryMetrics;
  params: QuoteParams;
  display: DisplayQuoteBreakdown;
  messages: Messages;
}): string {
  const { partName, metrics, params, display, messages } = args;
  const t = messages.summaryTemplate;
  const { actual, quantity } = display;
  const dims = `${metrics.dimensionsMm.x.toFixed(1)} × ${metrics.dimensionsMm.y.toFixed(1)} × ${metrics.dimensionsMm.z.toFixed(1)} mm`;
  const unitFmt = formatCurrency(actual.unitPriceCents, actual.currency);
  const totalFmt = formatCurrency(actual.totalPriceCents, actual.currency);
  const lines = [
    t.header,
    `• ${t.part}: ${partName}`,
    `• ${t.dimensions}: ${dims}`,
    `• ${t.volume}: ${metrics.volumeCm3.toFixed(1)} cm³`,
    `• ${t.overhangs}: ${metrics.overhangAreaPercent.toFixed(1)}%`,
    `• ${t.settings}: ${params.material} · ${params.infillPercent}% infill · ${params.layerHeightMm.toFixed(2)} mm`,
    `• ${t.massAndTime}: ${actual.massGrams.toFixed(1)} g · ${formatDurationHours(actual.printTimeHours)}`,
    ...(quantity > 1 ? [messages.quote.batch(quantity, display.capacity)] : []),
    `• ${t.unitPrice}: ${unitFmt} ${actual.currency}`,
    `• ${t.totalPrice(quantity)}: ${totalFmt} ${actual.currency}${actual.minOrderApplied ? ` ${t.minOrderNote}` : ''}`,
    '',
    t.disclaimer,
  ];
  return lines.join('\n');
}

export function buildQuoteExportPayload(args: {
  partName: string;
  scaleFactor: number;
  metrics: GeometryMetrics;
  params: QuoteParams;
  display: DisplayQuoteBreakdown;
}): Record<string, unknown> {
  const { partName, scaleFactor, metrics, params, display } = args;
  const { actual } = display;
  return {
    schemaVersion: '1.0',
    generatedAt: new Date().toISOString(),
    partName,
    scaleFactor,
    geometry: {
      dimensionsMm: {
        x: Number(metrics.dimensionsMm.x.toFixed(2)),
        y: Number(metrics.dimensionsMm.y.toFixed(2)),
        z: Number(metrics.dimensionsMm.z.toFixed(2)),
      },
      volumeCm3: Number(metrics.volumeCm3.toFixed(2)),
      surfaceAreaCm2: Number(metrics.surfaceAreaCm2.toFixed(2)),
      overhangAreaPercent: Number(metrics.overhangAreaPercent.toFixed(2)),
      contactAreaCm2: Number(metrics.contactAreaCm2.toFixed(2)),
      slendernessRatio: Number(metrics.slendernessRatio.toFixed(2)),
      exceedsBuildPlate: metrics.exceedsBuildPlate,
      isOpenMesh: metrics.isOpenMesh,
      triangleCount: metrics.triangleCount,
    },
    parameters: {
      material: params.material,
      infillPercent: params.infillPercent,
      layerHeightMm: params.layerHeightMm,
      quantity: display.quantity,
    },
    quote: {
      currency: actual.currency,
      massGrams: Number(actual.massGrams.toFixed(2)),
      printTimeHours: Number(actual.printTimeHours.toFixed(3)),
      breakdownPerPartCents: {
        filament: display.filamentCents,
        energy: display.energyCents,
        machineDepreciation: display.depreciationCents,
        supportFactor: display.supportFactorCents,
        failureAndMargin: display.failureAndMarginCents,
        unitTotal: actual.unitPriceCents,
      },
      minOrderApplied: actual.minOrderApplied,
      minOrderAdjustmentCents: display.minOrderAdjustmentCents,
      totalPriceCents: actual.totalPriceCents,
      formattedTotal: formatCurrency(actual.totalPriceCents, actual.currency),
    },
  };
}
