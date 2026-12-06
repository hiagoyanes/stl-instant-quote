import { Check, Compass, RotateCcw, X } from 'lucide-react';
import { formatCurrency, type QuoteParams } from '../core/pricing';
import type { PricingConfig } from '../core/schemas';
import type { Messages } from '../i18n/messages';
import {
  toQuoteMetrics,
  type AutoOrientEvaluation,
  type OrientationId,
} from './auto-orient';
import { buildDisplayBreakdown } from './quote-breakdown';

interface AutoOrientCardProps {
  evaluation: AutoOrientEvaluation | null;
  activeOrientation: OrientationId;
  skippedForSize: boolean;
  quoteParams: QuoteParams;
  pricingConfig: PricingConfig;
  onApplyBest: (orientation: OrientationId) => void;
  onRestoreOriginal: () => void;
  onRunNow: () => void;
  onDismiss: () => void;
  messages: Messages;
}

export function AutoOrientCard({
  evaluation,
  activeOrientation,
  skippedForSize,
  quoteParams,
  pricingConfig,
  onApplyBest,
  onRestoreOriginal,
  onRunNow,
  onDismiss,
  messages,
}: AutoOrientCardProps) {
  const ao = messages.autoOrient;
  const currency = pricingConfig.currency;

  if (!evaluation && skippedForSize) {
    return (
      <section
        aria-label={ao.cardTitle}
        className="rounded-[8px] border border-[#E2E8F0] bg-white p-3.5 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
            <p className="text-[#475569]">{ao.heavyMeshHint}</p>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={messages.viewer.dismissError}
            className="rounded p-1 text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
        <button
          type="button"
          onClick={onRunNow}
          className="mt-2.5 inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-[6px] border border-[#EA580C] bg-[#FFF7ED] px-3 py-1.5 text-xs font-semibold text-[#C2410C] hover:bg-[#FFEDD5] cursor-pointer"
        >
          <Compass className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{messages.viewer.autoOrientButton}</span>
        </button>
      </section>
    );
  }

  if (!evaluation) return null;

  if (!evaluation.hasImprovement) {
    return (
      <section
        aria-label={ao.cardTitle}
        className="rounded-[8px] border border-[#BBF7D0] bg-[#F0FDF4] p-3.5 text-xs"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-start gap-2">
            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#15803D]">{ao.optimalTitle}</p>
              <p className="mt-0.5 text-[11px] text-[#166534]">{ao.optimalBody}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onDismiss}
            aria-label={messages.viewer.dismissError}
            className="rounded p-1 text-[#15803D] hover:bg-[#DCFCE7] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </section>
    );
  }

  const origQuote = buildDisplayBreakdown(
    toQuoteMetrics(evaluation.original.metrics),
    quoteParams,
    pricingConfig,
  );
  const bestQuote = buildDisplayBreakdown(
    toQuoteMetrics(evaluation.best.metrics),
    quoteParams,
    pricingConfig,
  );

  const savedTotalCents = Math.max(
    0,
    origQuote.actual.totalPriceCents - bestQuote.actual.totalPriceCents,
  );
  const savedAmountStr = savedTotalCents > 0 ? formatCurrency(savedTotalCents, currency) : null;
  const plateRescued = !evaluation.original.fitsBuildPlate && evaluation.best.fitsBuildPlate;
  const isApplied = activeOrientation === evaluation.best.orientation;

  const headline = plateRescued
    ? ao.plateRescueHeadline
    : ao.savingsHeadline(
        evaluation.original.metrics.overhangAreaPercent.toFixed(1),
        evaluation.best.metrics.overhangAreaPercent.toFixed(1),
        savedAmountStr,
      );

  return (
    <section
      aria-label={ao.cardTitle}
      className={`rounded-[8px] border p-3.5 text-xs ${
        isApplied ? 'border-[#86EFAC] bg-[#F0FDF4]/80' : 'border-[#FED7AA] bg-[#FFF7ED]/70'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-2 min-w-0">
          <Compass
            className={`mt-0.5 h-4 w-4 shrink-0 ${isApplied ? 'text-[#15803D]' : 'text-[#C2410C]'}`}
            aria-hidden="true"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-bold text-[#0F172A]">{ao.cardTitle}</span>
              <span className="text-[11px] font-medium text-[#475569] font-mono-num">
                · {ao.orientationNames[evaluation.best.orientation]}
              </span>
            </div>
            <p className={`mt-0.5 font-semibold ${isApplied ? 'text-[#15803D]' : 'text-[#C2410C]'}`}>
              {headline}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDismiss}
          aria-label={messages.viewer.dismissError}
          className="rounded p-1 text-[#475569] hover:bg-white/70 cursor-pointer"
        >
          <X className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>

      {/* Compact before/after comparison grid */}
      <div className="mt-2.5 grid grid-cols-3 gap-2 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-2 font-mono-num">
        <div>
          <div className="text-[10px] text-[#475569]">{ao.overhangsMetric}</div>
          <div className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            <span className="text-[#64748B] line-through">
              {evaluation.original.metrics.overhangAreaPercent.toFixed(1)}%
            </span>{' '}
            <span className="text-[#15803D]">
              {evaluation.best.metrics.overhangAreaPercent.toFixed(1)}%
            </span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#475569]">{ao.supportMetric}</div>
          <div className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            <span className="text-[#64748B] line-through">
              {formatCurrency(origQuote.supportFactorCents, currency)}
            </span>{' '}
            <span className="text-[#15803D]">
              {formatCurrency(bestQuote.supportFactorCents, currency)}
            </span>
          </div>
        </div>
        <div>
          <div className="text-[10px] text-[#475569]">{ao.totalMetric}</div>
          <div className="mt-0.5 text-xs font-semibold text-[#0F172A]">
            <span className="text-[#64748B] line-through">
              {formatCurrency(origQuote.actual.totalPriceCents, currency)}
            </span>{' '}
            <span className="text-[#C2410C]">
              {formatCurrency(bestQuote.actual.totalPriceCents, currency)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        {!isApplied ? (
          <button
            type="button"
            onClick={() => onApplyBest(evaluation.best.orientation)}
            className="inline-flex min-h-[40px] lg:min-h-[34px] items-center gap-1.5 rounded-[6px] bg-[#C2410C] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#9A3412] cursor-pointer"
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{ao.applyButton}</span>
          </button>
        ) : (
          <>
            <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#15803D]">
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              {ao.appliedStatus}
            </span>
            <button
              type="button"
              onClick={onRestoreOriginal}
              className="inline-flex min-h-[40px] lg:min-h-[32px] items-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A] hover:bg-[#F8FAFC] cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 text-[#475569]" aria-hidden="true" />
              <span>{ao.restoreButton}</span>
            </button>
          </>
        )}
      </div>
    </section>
  );
}
