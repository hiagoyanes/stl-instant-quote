import { Check, Copy, Download, FileText, Loader2, Minus, Plus } from 'lucide-react';
import { formatCurrency, type QuoteParams } from '../core/pricing';
import {
  INFILL_PRESETS,
  LAYER_HEIGHTS,
  MATERIAL_IDS,
  type LayerHeightMm,
  type MaterialId,
} from '../core/schemas';
import type { Messages } from '../i18n/messages';
import { formatDurationHours, type DisplayQuoteBreakdown } from './quote-breakdown';

interface QuotePanelProps {
  params: QuoteParams;
  display: DisplayQuoteBreakdown | null;
  onChangeParams: (next: QuoteParams) => void;
  onCopySummary: () => void;
  onExportJson: () => void;
  onExportPdf: () => void;
  copyStatus: 'idle' | 'copied';
  exportStatus: 'idle' | 'exported';
  pdfStatus: 'idle' | 'generating' | 'exported';
  messages: Messages;
}

const PRESET_SET = new Set<number>(INFILL_PRESETS);

export function QuotePanel({
  params,
  display,
  onChangeParams,
  onCopySummary,
  onExportJson,
  onExportPdf,
  copyStatus,
  exportStatus,
  pdfStatus,
  messages,
}: QuotePanelProps) {
  const isCustomAiInfill = !PRESET_SET.has(params.infillPercent);
  const currency = display?.actual.currency ?? 'USD';

  const setMaterial = (material: MaterialId) => {
    onChangeParams({ ...params, material });
  };

  const setInfill = (infillPercent: number) => {
    onChangeParams({ ...params, infillPercent });
  };

  const setLayerHeight = (layerHeightMm: LayerHeightMm) => {
    onChangeParams({ ...params, layerHeightMm });
  };

  const setQuantity = (nextQty: number) => {
    const clamped = Math.min(999, Math.max(1, Math.round(nextQty)));
    onChangeParams({ ...params, quantity: clamped });
  };

  const totalFormatted = display
    ? formatCurrency(display.actual.totalPriceCents, currency)
    : '—';
  const massText = display ? `${display.actual.massGrams.toFixed(1)} g` : '—';
  const timeText = display ? formatDurationHours(display.actual.printTimeHours) : '—';

  return (
    <section
      aria-label={messages.quote.title}
      className="rounded-[8px] border border-[#E2E8F0] bg-white p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-base font-bold tracking-tight text-[#0F172A]">{messages.quote.title}</h2>
        <span className="hidden lg:inline text-[11px] font-medium tracking-wider text-[#475569] font-mono-num">
          {messages.quote.currentEstimate}
        </span>
        <span className="lg:hidden text-[11px] font-medium tracking-wider text-[#475569] font-mono-num">
          {messages.quote.mobileEstimateTag(currency)}
        </span>
      </div>

      {/* Hero active quote summary box */}
      <div className="mt-3 rounded-[6px] border border-[#FED7AA] bg-[#FFF7ED]/75 px-3.5 py-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium text-[#475569]">
                {messages.quote.totalForParts(params.quantity)}
              </span>
              {display?.actual.minOrderApplied && (
                <span className="text-[11px] font-semibold text-[#C2410C]">
                  · {messages.quote.minOrderBadge}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-2xl sm:text-[28px] font-bold leading-none tracking-tight text-[#C2410C] font-mono-num">
                {totalFormatted}
              </span>
              <span className="hidden sm:inline text-base font-semibold text-[#C2410C] font-mono-num">
                {currency}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-5">
            <div>
              <div className="text-[11px] text-[#475569]">{messages.quote.mass}</div>
              <div className="mt-0.5 text-sm font-semibold text-[#0F172A] font-mono-num">
                {massText}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-[#475569]">{messages.quote.estTime}</div>
              <div className="mt-0.5 text-sm font-semibold text-[#0F172A] font-mono-num">
                {timeText}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="mt-4 space-y-3.5">
        {/* Material */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <span className="sm:w-20 shrink-0 text-xs font-medium text-[#475569]">
            {messages.quote.material}
          </span>
          <div
            role="radiogroup"
            aria-label={messages.quote.material}
            className="grid flex-1 grid-cols-3 sm:grid-cols-5 gap-1.5"
          >
            {MATERIAL_IDS.map((mat) => {
              const active = params.material === mat;
              return (
                <button
                  key={mat}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setMaterial(mat)}
                  className={`min-h-[44px] sm:min-h-[34px] rounded-[6px] border px-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                      : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                  }`}
                >
                  {mat}
                </button>
              );
            })}
          </div>
        </div>

        {/* Infill */}
        <div className="flex flex-col sm:flex-row sm:items-start gap-2">
          <span className="sm:w-20 sm:pt-2 shrink-0 text-xs font-medium text-[#475569]">
            {messages.quote.infill}
          </span>
          <div className="flex-1 space-y-2">
            <div
              role="radiogroup"
              aria-label={messages.quote.infill}
              className="grid grid-cols-3 sm:grid-cols-6 gap-1.5"
            >
              {INFILL_PRESETS.map((preset) => {
                const active = params.infillPercent === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => setInfill(preset)}
                    className={`min-h-[44px] sm:min-h-[34px] rounded-[6px] border px-1.5 text-xs font-medium transition-colors font-mono-num whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#EA580C] bg-[#FFF7ED] font-semibold text-[#C2410C]'
                        : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                    }`}
                  >
                    {preset}%
                  </button>
                );
              })}
            </div>

            {isCustomAiInfill && (
              <div className="flex items-center gap-2 pt-0.5">
                <span className="text-[11px] font-medium tracking-wider text-[#475569] font-mono-num">
                  {messages.quote.appliedAiInfillLabel}
                </span>
                <span className="inline-flex items-center rounded-[6px] border border-[#93C5FD] bg-[#EFF6FF] px-2.5 py-1 text-xs font-semibold text-[#1D4ED8] font-mono-num">
                  {messages.quote.appliedAiInfillChip(params.infillPercent)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Layer Height + Quantity */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="sm:w-20 shrink-0 text-xs font-medium text-[#475569]">
              {messages.quote.layerHeight}
            </span>
            <div className="flex items-center gap-1.5">
              <div
                role="radiogroup"
                aria-label={messages.quote.layerHeight}
                className="grid flex-1 grid-cols-4 gap-1.5 sm:flex"
              >
                {LAYER_HEIGHTS.map((lh) => {
                  const active = params.layerHeightMm === lh;
                  return (
                    <button
                      key={lh}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => setLayerHeight(lh)}
                      className={`min-h-[44px] sm:min-h-[34px] rounded-[6px] border px-2 text-xs font-medium transition-colors font-mono-num whitespace-nowrap cursor-pointer ${
                        active
                          ? 'border-[#EA580C] bg-[#FFF7ED] font-semibold text-[#C2410C]'
                          : 'border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC]'
                      }`}
                    >
                      {lh.toFixed(2)}
                    </button>
                  );
                })}
              </div>
              <span className="text-[11px] text-[#475569] font-mono-num">mm</span>
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2">
            <label htmlFor="quote-quantity-input" className="text-xs font-medium text-[#475569]">
              {messages.quote.quantity}
            </label>
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label={messages.quote.decreaseQty}
                onClick={() => setQuantity(params.quantity - 1)}
                disabled={params.quantity <= 1}
                className="inline-flex h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              >
                <Minus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
              <input
                id="quote-quantity-input"
                type="number"
                min={1}
                max={999}
                value={params.quantity}
                onChange={(e) => {
                  const parsed = Number.parseInt(e.target.value, 10);
                  if (Number.isFinite(parsed)) {
                    setQuantity(parsed);
                  }
                }}
                className="h-[44px] w-14 sm:h-[34px] sm:w-12 rounded-[6px] border border-[#E2E8F0] bg-white text-center text-xs font-semibold text-[#0F172A] font-mono-num"
              />
              <button
                type="button"
                aria-label={messages.quote.increaseQty}
                onClick={() => setQuantity(params.quantity + 1)}
                disabled={params.quantity >= 999}
                className="inline-flex h-[44px] w-[44px] sm:h-[34px] sm:w-[34px] items-center justify-center rounded-[6px] border border-[#E2E8F0] bg-white text-[#0F172A] hover:bg-[#F8FAFC] disabled:opacity-40 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Cost breakdown table */}
      <div className="mt-4 border-t border-[#E2E8F0] pt-3.5">
        <div className="flex items-center justify-between text-[11px] font-semibold tracking-wider text-[#475569] font-mono-num">
          <span>{messages.quote.costBreakdown}</span>
          <span>{messages.quote.perPart}</span>
        </div>

        <dl className="mt-2.5 space-y-1.5 text-xs">
          <div className="flex items-center justify-between text-[#475569]">
            <dt>{messages.quote.filament}</dt>
            <dd className="font-medium text-[#0F172A] font-mono-num">
              {display ? formatCurrency(display.filamentCents, currency) : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between text-[#475569]">
            <dt>{messages.quote.energy}</dt>
            <dd className="font-medium text-[#0F172A] font-mono-num">
              {display ? formatCurrency(display.energyCents, currency) : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between text-[#475569]">
            <dt>{messages.quote.machineDepreciation}</dt>
            <dd className="font-medium text-[#0F172A] font-mono-num">
              {display ? formatCurrency(display.depreciationCents, currency) : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between text-[#475569]">
            <dt>{messages.quote.supportFactor}</dt>
            <dd
              className={`font-medium font-mono-num ${
                display && display.supportFactorCents > 0 ? 'text-[#C2410C]' : 'text-[#0F172A]'
              }`}
            >
              {display ? formatCurrency(display.supportFactorCents, currency) : '—'}
            </dd>
          </div>
          <div className="flex items-center justify-between text-[#475569]">
            <dt>{messages.quote.failureAndMargin}</dt>
            <dd className="font-medium text-[#0F172A] font-mono-num">
              {display ? formatCurrency(display.failureAndMarginCents, currency) : '—'}
            </dd>
          </div>

          {display && (display.quantity > 1 || display.actual.minOrderApplied) && (
            <div className="mt-2 space-y-1.5 border-t border-dashed border-[#E2E8F0] pt-2">
              {display.quantity > 1 && (
                <div className="flex items-center justify-between text-[#475569]">
                  <dt>{messages.quote.partsSubtotal(display.quantity)}</dt>
                  <dd className="font-medium text-[#0F172A] font-mono-num">
                    {formatCurrency(display.rawTotalCents, currency)}
                  </dd>
                </div>
              )}
              {display.actual.minOrderApplied && display.minOrderAdjustmentCents > 0 && (
                <div className="flex items-center justify-between text-[#B45309]">
                  <dt>{messages.quote.minOrderAdjustment}</dt>
                  <dd className="font-semibold font-mono-num">
                    +{formatCurrency(display.minOrderAdjustmentCents, currency)}
                  </dd>
                </div>
              )}
            </div>
          )}
        </dl>
      </div>

      {/* Mobile secondary JSON export (keeps sticky bottom bar to 2 clean >=44px buttons: Copy + PDF) */}
      <div className="mt-3.5 lg:hidden">
        <button
          type="button"
          onClick={onExportJson}
          disabled={!display}
          className="inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 cursor-pointer"
        >
          {exportStatus === 'exported' ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
              <span>{messages.quote.exportedJson}</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              <span>{messages.quote.exportJson}</span>
            </>
          )}
        </button>
      </div>

      {/* Desktop action buttons (Copy Summary + Export PDF + Export JSON) */}
      <div className="mt-4 hidden lg:flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onCopySummary}
          disabled={!display}
          className="inline-flex flex-1 min-w-[168px] min-h-[40px] items-center justify-center gap-2 rounded-[6px] bg-[#C2410C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-50 whitespace-nowrap cursor-pointer"
        >
          {copyStatus === 'copied' ? (
            <>
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.quote.copiedSummary}</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.quote.copySummary}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onExportPdf}
          disabled={!display || pdfStatus === 'generating'}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {pdfStatus === 'generating' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2410C]" aria-hidden="true" />
              <span>{messages.quote.exportingPdf}</span>
            </>
          ) : pdfStatus === 'exported' ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
              <span>{messages.quote.exportedPdf}</span>
            </>
          ) : (
            <>
              <FileText className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
              <span>{messages.quote.exportPdf}</span>
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onExportJson}
          disabled={!display}
          className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {exportStatus === 'exported' ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
              <span>{messages.quote.exportedJson}</span>
            </>
          ) : (
            <>
              <Download className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              <span>{messages.quote.exportJson}</span>
            </>
          )}
        </button>
      </div>
    </section>
  );
}
