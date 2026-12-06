import { z } from 'zod';

export const MATERIAL_IDS = ['PLA', 'PETG', 'ABS', 'ASA', 'TPU'] as const;
export const LAYER_HEIGHTS = [0.12, 0.16, 0.2, 0.28] as const;
export const INFILL_PRESETS = [15, 20, 30, 50, 80, 100] as const;

export const MaterialIdSchema = z.enum(MATERIAL_IDS);
export type MaterialId = z.infer<typeof MaterialIdSchema>;

export const LayerHeightSchema = z.union([
  z.literal(0.12),
  z.literal(0.16),
  z.literal(0.2),
  z.literal(0.28),
]);
export type LayerHeightMm = z.infer<typeof LayerHeightSchema>;

export const CurrencySchema = z.enum(['USD', 'BRL']);
export type Currency = z.infer<typeof CurrencySchema>;

export const MaterialSpecSchema = z.object({
  id: MaterialIdSchema,
  name: z.string().min(1).max(40),
  densityGCm3: z.number().finite().positive().max(10),
  costCentsPerKg: z.number().int().nonnegative().max(10_000_000),
  tempResistanceC: z.number().finite().positive().max(400),
  difficultyNote: z.string().min(1).max(200),
});
export type MaterialSpec = z.infer<typeof MaterialSpecSchema>;

export const PricingConfigSchema = z.object({
  currency: CurrencySchema,
  effectiveWallThicknessMm: z.number().finite().positive().max(10),
  energyCostCentsPerKwh: z.number().int().nonnegative().max(100_000),
  printerPowerWatts: z.number().finite().nonnegative().max(10_000),
  machineDepreciationCentsPerHour: z.number().int().nonnegative().max(100_000),
  failureRate: z.number().finite().min(0).max(1),
  marginFactor: z.number().finite().min(1).max(10),
  minOrderPriceCents: z.number().int().nonnegative().max(10_000_000),
  layerFlowCm3PerHour: z.object({
    '0.12': z.number().finite().positive().max(500),
    '0.16': z.number().finite().positive().max(500),
    '0.2': z.number().finite().positive().max(500),
    '0.28': z.number().finite().positive().max(500),
  }),
  materials: z.object({
    PLA: MaterialSpecSchema,
    PETG: MaterialSpecSchema,
    ABS: MaterialSpecSchema,
    ASA: MaterialSpecSchema,
    TPU: MaterialSpecSchema,
  }),
});
export type PricingConfig = z.infer<typeof PricingConfigSchema>;

export const GeometryTelemetrySchema = z.object({
  dimensionsMm: z.object({
    x: z.number().finite().nonnegative().max(100_000),
    y: z.number().finite().nonnegative().max(100_000),
    z: z.number().finite().nonnegative().max(100_000),
  }),
  volumeCm3: z.number().finite().nonnegative().max(10_000_000),
  surfaceAreaCm2: z.number().finite().nonnegative().max(10_000_000),
  overhangAreaPercent: z.number().finite().min(0).max(100),
  contactAreaCm2: z.number().finite().nonnegative().max(10_000_000),
  slendernessRatio: z.number().finite().nonnegative().max(10_000),
  exceedsBuildPlate: z.boolean(),
  isOpenMesh: z.boolean(),
});
export type GeometryTelemetry = z.infer<typeof GeometryTelemetrySchema>;

export const RecommendRequestSchema = z.object({
  useCase: z.string().trim().min(1).max(280),
  locale: z.enum(['en', 'pt']),
  telemetry: GeometryTelemetrySchema,
});
export type RecommendRequest = z.infer<typeof RecommendRequestSchema>;

export const RecommendResponseSchema = z.object({
  material: MaterialIdSchema,
  infillPercent: z.number().int().min(10).max(100),
  layerHeightMm: LayerHeightSchema,
  printOrientationTip: z.string().trim().min(1).max(240),
  dfmWarnings: z.array(z.string().trim().min(1).max(180)).max(5),
  rationale: z.string().trim().min(1).max(360),
});
export type RecommendResponse = z.infer<typeof RecommendResponseSchema>;
