import defaultConfigJson from './pricing.config.json';
import type { GeometryMetrics } from './geometry';
import {
  PricingConfigSchema,
  type Currency,
  type LayerHeightMm,
  type MaterialId,
  type PricingConfig,
} from './schemas';

export const DEFAULT_PRICING_CONFIG: PricingConfig = PricingConfigSchema.parse(defaultConfigJson);

export interface QuoteParams {
  material: MaterialId;
  infillPercent: number;
  layerHeightMm: LayerHeightMm;
  quantity: number;
}

export interface QuoteBreakdown {
  currency: Currency;
  shellVolumeCm3: number;
  innerVolumeCm3: number;
  effectiveVolumeCm3: number;
  supportVolumeCm3: number;
  massGrams: number;
  printTimeHours: number;
  filamentCostCents: number;
  energyCostCents: number;
  depreciationCostCents: number;
  unitCostCents: number;
  unitPriceCents: number;
  totalPriceCents: number;
  minOrderApplied: boolean;
}

function getLayerFlowKey(layerHeightMm: LayerHeightMm): keyof PricingConfig['layerFlowCm3PerHour'] {
  switch (layerHeightMm) {
    case 0.12:
      return '0.12';
    case 0.16:
      return '0.16';
    case 0.2:
      return '0.2';
    case 0.28:
      return '0.28';
  }
}

export function calculateQuote(
  metrics: GeometryMetrics,
  params: QuoteParams,
  config: PricingConfig = DEFAULT_PRICING_CONFIG,
): QuoteBreakdown {
  const infill = Math.min(100, Math.max(10, Math.round(params.infillPercent)));
  const quantity = Math.min(999, Math.max(1, Math.round(params.quantity)));
  const material = config.materials[params.material];

  // RN-03: shell + infill effective volume
  const effectiveWallThicknessCm = config.effectiveWallThicknessMm / 10;
  const shellVolumeCm3 = Math.min(
    metrics.volumeCm3,
    metrics.surfaceAreaCm2 * effectiveWallThicknessCm,
  );
  const innerVolumeCm3 = Math.max(0, metrics.volumeCm3 - shellVolumeCm3);
  const effectiveVolumeCm3 = shellVolumeCm3 + innerVolumeCm3 * (infill / 100);

  // Deterministic support surcharge when overhang > 15%
  const supportVolumeCm3 =
    metrics.overhangAreaPercent > 15
      ? effectiveVolumeCm3 * Math.min(0.35, (metrics.overhangAreaPercent - 15) * 0.008)
      : 0;

  const totalPrintedVolumeCm3 = effectiveVolumeCm3 + supportVolumeCm3;
  const massGrams = totalPrintedVolumeCm3 * material.densityGCm3;

  // Volumetric flow + surface complexity factor (1.0 .. 1.35)
  const flowCm3PerHour = config.layerFlowCm3PerHour[getLayerFlowKey(params.layerHeightMm)];
  const surfaceToVolume =
    metrics.volumeCm3 > 1e-6 ? metrics.surfaceAreaCm2 / metrics.volumeCm3 : 1;
  const surfaceComplexityFactor = Math.min(1.35, Math.max(1.0, 0.9 + surfaceToVolume * 0.05));
  const printTimeHours = (totalPrintedVolumeCm3 / flowCm3PerHour) * surfaceComplexityFactor;

  // Integer-cent arithmetic (D3.03)
  const filamentCostCents = Math.round((massGrams / 1000) * material.costCentsPerKg);
  const energyKwh = (config.printerPowerWatts / 1000) * printTimeHours;
  const energyCostCents = Math.round(energyKwh * config.energyCostCentsPerKwh);
  const depreciationCostCents = Math.round(printTimeHours * config.machineDepreciationCentsPerHour);

  const unitCostCents = filamentCostCents + energyCostCents + depreciationCostCents;
  const unitPriceCents = Math.round(unitCostCents * (1 + config.failureRate) * config.marginFactor);

  const rawTotalCents = unitPriceCents * quantity;
  const minOrderApplied = rawTotalCents < config.minOrderPriceCents;
  const totalPriceCents = Math.max(rawTotalCents, config.minOrderPriceCents);

  return {
    currency: config.currency,
    shellVolumeCm3,
    innerVolumeCm3,
    effectiveVolumeCm3,
    supportVolumeCm3,
    massGrams,
    printTimeHours,
    filamentCostCents,
    energyCostCents,
    depreciationCostCents,
    unitCostCents,
    unitPriceCents,
    totalPriceCents,
    minOrderApplied,
  };
}

export function formatCurrency(cents: number, currency: Currency): string {
  const locale = currency === 'BRL' ? 'pt-BR' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}
