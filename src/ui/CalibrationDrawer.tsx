import { useEffect, useState } from 'react';
import { Check, Download, RotateCcw, X } from 'lucide-react';
import { DEFAULT_PRICING_CONFIG } from '../core/pricing';
import {
  MATERIAL_IDS,
  PricingConfigSchema,
  type Currency,
  type MaterialId,
  type PricingConfig,
} from '../core/schemas';
import type { Messages } from '../i18n/messages';

interface CalibrationDrawerProps {
  isOpen: boolean;
  config: PricingConfig;
  onClose: () => void;
  onSave: (nextConfig: PricingConfig) => void;
  onReset: () => void;
  messages: Messages;
}

interface DraftValues {
  currency: Currency;
  effectiveWallThicknessMm: string;
  energyCostMajorPerKwh: string;
  printerPowerWatts: string;
  machineDepreciationMajorPerHour: string;
  failureRatePercent: string;
  marginFactor: string;
  minOrderPriceMajor: string;
  materials: Record<MaterialId, { costMajorPerKg: string; densityGCm3: string }>;
}

function configToDraft(config: PricingConfig): DraftValues {
  return {
    currency: config.currency,
    effectiveWallThicknessMm: String(config.effectiveWallThicknessMm),
    energyCostMajorPerKwh: (config.energyCostCentsPerKwh / 100).toFixed(2),
    printerPowerWatts: String(config.printerPowerWatts),
    machineDepreciationMajorPerHour: (config.machineDepreciationCentsPerHour / 100).toFixed(2),
    failureRatePercent: String(Math.round(config.failureRate * 1000) / 10),
    marginFactor: String(config.marginFactor),
    minOrderPriceMajor: (config.minOrderPriceCents / 100).toFixed(2),
    materials: {
      PLA: {
        costMajorPerKg: (config.materials.PLA.costCentsPerKg / 100).toFixed(2),
        densityGCm3: String(config.materials.PLA.densityGCm3),
      },
      PETG: {
        costMajorPerKg: (config.materials.PETG.costCentsPerKg / 100).toFixed(2),
        densityGCm3: String(config.materials.PETG.densityGCm3),
      },
      ABS: {
        costMajorPerKg: (config.materials.ABS.costCentsPerKg / 100).toFixed(2),
        densityGCm3: String(config.materials.ABS.densityGCm3),
      },
      ASA: {
        costMajorPerKg: (config.materials.ASA.costCentsPerKg / 100).toFixed(2),
        densityGCm3: String(config.materials.ASA.densityGCm3),
      },
      TPU: {
        costMajorPerKg: (config.materials.TPU.costCentsPerKg / 100).toFixed(2),
        densityGCm3: String(config.materials.TPU.densityGCm3),
      },
    },
  };
}

function draftToConfig(draft: DraftValues, base: PricingConfig): PricingConfig | null {
  const toCents = (val: string) => Math.round(Number(val) * 100);
  const candidate: PricingConfig = {
    ...base,
    currency: draft.currency,
    effectiveWallThicknessMm: Number(draft.effectiveWallThicknessMm),
    energyCostCentsPerKwh: toCents(draft.energyCostMajorPerKwh),
    printerPowerWatts: Number(draft.printerPowerWatts),
    machineDepreciationCentsPerHour: toCents(draft.machineDepreciationMajorPerHour),
    failureRate: Number(draft.failureRatePercent) / 100,
    marginFactor: Number(draft.marginFactor),
    minOrderPriceCents: toCents(draft.minOrderPriceMajor),
    materials: {
      PLA: {
        ...base.materials.PLA,
        costCentsPerKg: toCents(draft.materials.PLA.costMajorPerKg),
        densityGCm3: Number(draft.materials.PLA.densityGCm3),
      },
      PETG: {
        ...base.materials.PETG,
        costCentsPerKg: toCents(draft.materials.PETG.costMajorPerKg),
        densityGCm3: Number(draft.materials.PETG.densityGCm3),
      },
      ABS: {
        ...base.materials.ABS,
        costCentsPerKg: toCents(draft.materials.ABS.costMajorPerKg),
        densityGCm3: Number(draft.materials.ABS.densityGCm3),
      },
      ASA: {
        ...base.materials.ASA,
        costCentsPerKg: toCents(draft.materials.ASA.costMajorPerKg),
        densityGCm3: Number(draft.materials.ASA.densityGCm3),
      },
      TPU: {
        ...base.materials.TPU,
        costCentsPerKg: toCents(draft.materials.TPU.costMajorPerKg),
        densityGCm3: Number(draft.materials.TPU.densityGCm3),
      },
    },
  };

  const parsed = PricingConfigSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}

export function CalibrationDrawer({
  isOpen,
  config,
  onClose,
  onSave,
  onReset,
  messages,
}: CalibrationDrawerProps) {
  const [draft, setDraft] = useState<DraftValues>(() => configToDraft(config));
  const [error, setError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setDraft(configToDraft(config));
      setError(null);
      setSavedNotice(false);
    }
  }, [isOpen, config]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const currencySymbol = draft.currency === 'BRL' ? 'R$' : '$';

  const handleSave = () => {
    const validated = draftToConfig(draft, config);
    if (!validated) {
      setError(messages.calibration.validationError);
      return;
    }
    setError(null);
    onSave(validated);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2200);
  };

  const handleDownload = () => {
    const validated = draftToConfig(draft, config) ?? config;
    const blob = new Blob([`${JSON.stringify(validated, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'pricing.config.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleReset = () => {
    setDraft(configToDraft(DEFAULT_PRICING_CONFIG));
    setError(null);
    onReset();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/40"
      role="dialog"
      aria-modal="true"
      aria-labelledby="calibration-drawer-title"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-md flex-col border-l border-[#E2E8F0] bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E2E8F0] px-5 py-4">
          <div>
            <h2 id="calibration-drawer-title" className="text-base font-bold text-[#0F172A]">
              {messages.calibration.title}
            </h2>
            <p className="mt-1 text-xs text-[#475569]">{messages.calibration.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={messages.calibration.close}
            className="inline-flex h-10 w-10 items-center justify-center rounded-[6px] border border-[#E2E8F0] text-[#475569] hover:bg-[#F8FAFC] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {error && (
            <div
              role="alert"
              className="rounded-[6px] border border-[#FCA5A5] bg-[#FEF2F2] px-3 py-2 text-xs font-medium text-[#B91C1C]"
            >
              {error}
            </div>
          )}

          {/* Currency selector */}
          <div>
            <h3 className="text-xs font-semibold text-[#0F172A]">
              {messages.calibration.currencySection}
            </h3>
            <p className="mt-0.5 text-[11px] text-[#475569]">{messages.calibration.currencyNote}</p>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {(['USD', 'BRL'] as const).map((cur) => {
                const active = draft.currency === cur;
                return (
                  <button
                    key={cur}
                    type="button"
                    onClick={() => setDraft((prev) => ({ ...prev, currency: cur }))}
                    className={`min-h-[44px] rounded-[6px] border text-xs font-semibold font-mono-num cursor-pointer ${
                      active
                        ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {cur === 'USD' ? 'USD ($)' : 'BRL (R$)'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Printer, Energy & Margin */}
          <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A]">
              {messages.calibration.machineSection}
            </h3>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.energyCostPerKwh} ({currencySymbol})
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={draft.energyCostMajorPerKwh}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, energyCostMajorPerKwh: e.target.value }))
                  }
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.printerPowerWatts}
                <input
                  type="number"
                  step="10"
                  min="0"
                  value={draft.printerPowerWatts}
                  onChange={(e) => setDraft((p) => ({ ...p, printerPowerWatts: e.target.value }))}
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.machineDepreciationPerHour} ({currencySymbol})
                <input
                  type="number"
                  step="0.05"
                  min="0"
                  value={draft.machineDepreciationMajorPerHour}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, machineDepreciationMajorPerHour: e.target.value }))
                  }
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.minOrderPrice} ({currencySymbol})
                <input
                  type="number"
                  step="0.50"
                  min="0"
                  value={draft.minOrderPriceMajor}
                  onChange={(e) => setDraft((p) => ({ ...p, minOrderPriceMajor: e.target.value }))}
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.failureRatePercent}
                <input
                  type="number"
                  step="1"
                  min="0"
                  max="100"
                  value={draft.failureRatePercent}
                  onChange={(e) => setDraft((p) => ({ ...p, failureRatePercent: e.target.value }))}
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="block text-[11px] font-medium text-[#475569]">
                {messages.calibration.marginFactor}
                <input
                  type="number"
                  step="0.05"
                  min="1"
                  max="10"
                  value={draft.marginFactor}
                  onChange={(e) => setDraft((p) => ({ ...p, marginFactor: e.target.value }))}
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>

              <label className="col-span-2 block text-[11px] font-medium text-[#475569]">
                {messages.calibration.wallThicknessMm}
                <input
                  type="number"
                  step="0.1"
                  min="0.4"
                  max="10"
                  value={draft.effectiveWallThicknessMm}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, effectiveWallThicknessMm: e.target.value }))
                  }
                  className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] px-2.5 py-2 text-xs text-[#0F172A] font-mono-num"
                />
              </label>
            </div>
          </div>

          {/* Materials */}
          <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
            <h3 className="text-xs font-semibold text-[#0F172A]">
              {messages.calibration.materialsSection}
            </h3>
            <div className="space-y-2.5">
              {MATERIAL_IDS.map((mat) => (
                <div
                  key={mat}
                  className="grid grid-cols-[56px_1fr_1fr] items-end gap-2 rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] p-2.5"
                >
                  <span className="pb-2 text-xs font-bold text-[#0F172A]">{mat}</span>
                  <label className="block text-[11px] text-[#475569]">
                    {messages.calibration.costPerKg} ({currencySymbol})
                    <input
                      type="number"
                      step="1"
                      min="0"
                      value={draft.materials[mat].costMajorPerKg}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          materials: {
                            ...p.materials,
                            [mat]: { ...p.materials[mat], costMajorPerKg: e.target.value },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs text-[#0F172A] font-mono-num"
                    />
                  </label>
                  <label className="block text-[11px] text-[#475569]">
                    {messages.calibration.densityGCm3}
                    <input
                      type="number"
                      step="0.01"
                      min="0.1"
                      max="10"
                      value={draft.materials[mat].densityGCm3}
                      onChange={(e) =>
                        setDraft((p) => ({
                          ...p,
                          materials: {
                            ...p.materials,
                            [mat]: { ...p.materials[mat], densityGCm3: e.target.value },
                          },
                        }))
                      }
                      className="mt-1 w-full rounded-[6px] border border-[#E2E8F0] bg-white px-2 py-1.5 text-xs text-[#0F172A] font-mono-num"
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="space-y-2 border-t border-[#E2E8F0] bg-[#F8F9FA] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleSave}
              className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9A3412] cursor-pointer"
            >
              {savedNotice ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{messages.calibration.savedToast}</span>
                </>
              ) : (
                <span>{messages.calibration.save}</span>
              )}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              <span>{messages.calibration.resetDefaults}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex w-full min-h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
          >
            <Download className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
            <span>{messages.calibration.downloadConfig}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
