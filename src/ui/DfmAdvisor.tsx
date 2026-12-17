import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { AlertTriangle, Camera, Check, Loader2, ScanLine, WifiOff } from 'lucide-react';
import type { GeometryMetrics } from '../core/geometry';
import {
  RecommendRequestSchema,
  RecommendResponseSchema,
  type LayerHeightMm,
  type MaterialId,
  type RecommendResponse,
} from '../core/schemas';
import type { Messages, UiLocale } from '../i18n/messages';

interface DfmAdvisorProps {
  metrics: GeometryMetrics | null;
  locale: UiLocale;
  partKey: string;
  isCustomUpload: boolean;
  isOffline: boolean;
  webglAvailable: boolean;
  onCaptureSnapshot: () => string | null;
  onApplyRecommendation: (rec: {
    material: MaterialId;
    infillPercent: number;
    layerHeightMm: LayerHeightMm;
  }) => void;
  onRecommendationChange?: (rec: RecommendResponse | null) => void;
  messages: Messages;
}

const MAX_USE_CASE_CHARS = 280;
const JPEG_DATA_URL_PREFIX = 'data:image/jpeg;base64,';

interface AdvisorErrorState {
  code: string;
  message: string;
  usedVisualMode: boolean;
  lastPrompt: string;
}

export function DfmAdvisor({
  metrics,
  locale,
  partKey,
  isCustomUpload,
  isOffline,
  webglAvailable,
  onCaptureSnapshot,
  onApplyRecommendation,
  onRecommendationChange,
  messages,
}: DfmAdvisorProps) {
  const [useCase, setUseCase] = useState('');
  // Opt-in strictly OFF by default to protect private / NDA user files
  const [includeVisualSnapshot, setIncludeVisualSnapshot] = useState(false);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [recommendation, setRecommendation] = useState<RecommendResponse | null>(null);
  const [errorState, setErrorState] = useState<AdvisorErrorState | null>(null);
  const [applied, setApplied] = useState(false);

  // Reset stale recommendation whenever the user switches or uploads a different model.
  // Always turn Visual DFM back OFF when a custom user file is loaded to protect NDA geometry.
  useEffect(() => {
    setRecommendation(null);
    setErrorState(null);
    setStatus('idle');
    setApplied(false);
    onRecommendationChange?.(null);
    if (isCustomUpload) {
      setIncludeVisualSnapshot(false);
    }
  }, [partKey, isCustomUpload, onRecommendationChange]);

  const mapErrorCode = useCallback(
    (code: string | undefined, httpStatus?: number): string => {
      if (httpStatus === 429 || code === 'RATE_LIMITED') return messages.advisor.errorRateLimit;
      if (httpStatus === 503 || code === 'AI_NOT_CONFIGURED') return messages.advisor.errorUnavailable;
      if (httpStatus === 504 || code === 'UPSTREAM_TIMEOUT') return messages.advisor.errorTimeout;
      return messages.advisor.errorGeneric;
    },
    [messages],
  );

  const runAnalysis = useCallback(
    async (promptText: string, forceTextOnly = false) => {
      if (isOffline) return;

      const trimmed = promptText.trim().slice(0, MAX_USE_CASE_CHARS);
      if (!trimmed) {
        setErrorState({
          code: 'EMPTY',
          message: messages.advisor.emptyUseCaseError,
          usedVisualMode: false,
          lastPrompt: '',
        });
        setStatus('error');
        return;
      }
      if (!metrics) return;

      const basePayload = {
        useCase: trimmed,
        locale,
        telemetry: {
          dimensionsMm: {
            x: metrics.dimensionsMm.x,
            y: metrics.dimensionsMm.y,
            z: metrics.dimensionsMm.z,
          },
          volumeCm3: metrics.volumeCm3,
          surfaceAreaCm2: metrics.surfaceAreaCm2,
          overhangAreaPercent: metrics.overhangAreaPercent,
          contactAreaCm2: metrics.contactAreaCm2,
          slendernessRatio: metrics.slendernessRatio,
          exceedsBuildPlate: metrics.exceedsBuildPlate,
          isOpenMesh: metrics.isOpenMesh,
        },
      };

      const check = RecommendRequestSchema.safeParse(basePayload);
      if (!check.success) {
        setErrorState({
          code: 'INVALID',
          message: messages.advisor.errorGeneric,
          usedVisualMode: false,
          lastPrompt: trimmed,
        });
        setStatus('error');
        return;
      }

      let snapshotPayload: { mimeType: 'image/jpeg'; dataBase64: string } | undefined;
      const shouldAttachVisual = !forceTextOnly && includeVisualSnapshot && webglAvailable;
      if (shouldAttachVisual) {
        const dataUrl = onCaptureSnapshot();
        if (dataUrl && dataUrl.startsWith(JPEG_DATA_URL_PREFIX)) {
          const base64 = dataUrl.slice(JPEG_DATA_URL_PREFIX.length);
          if (base64.length >= 16 && base64.length <= 136_000) {
            snapshotPayload = {
              mimeType: 'image/jpeg',
              dataBase64: base64,
            };
          }
        }
      }

      const requestBody = snapshotPayload
        ? { ...check.data, snapshot: snapshotPayload }
        : check.data;
      const usedVisualMode = Boolean(snapshotPayload);

      setStatus('loading');
      setErrorState(null);
      setApplied(false);

      try {
        const response = await fetch('/api/recommend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
        });

        let body: unknown = null;
        try {
          body = await response.json();
        } catch {
          body = null;
        }

        if (!response.ok) {
          const errCode =
            body && typeof body === 'object' && 'error' in body
              ? String((body as { error?: { code?: string } }).error?.code ?? '')
              : undefined;
          setErrorState({
            code: errCode || `HTTP_${response.status}`,
            message: mapErrorCode(errCode, response.status),
            usedVisualMode,
            lastPrompt: trimmed,
          });
          setStatus('error');
          return;
        }

        const dataField =
          body && typeof body === 'object' && 'data' in body
            ? (body as { data: unknown }).data
            : null;
        const parsed = RecommendResponseSchema.safeParse(dataField);
        if (!parsed.success) {
          setErrorState({
            code: 'SCHEMA',
            message: messages.advisor.errorGeneric,
            usedVisualMode,
            lastPrompt: trimmed,
          });
          setStatus('error');
          return;
        }

        setRecommendation(parsed.data);
        onRecommendationChange?.(parsed.data);
        setStatus('success');
      } catch {
        setErrorState({
          code: 'NETWORK',
          message: messages.advisor.errorGeneric,
          usedVisualMode,
          lastPrompt: trimmed,
        });
        setStatus('error');
      }
    },
    [
      includeVisualSnapshot,
      isOffline,
      locale,
      mapErrorCode,
      messages,
      metrics,
      onCaptureSnapshot,
      onRecommendationChange,
      webglAvailable,
    ],
  );

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void runAnalysis(useCase);
  };

  const handleChipClick = (promptText: string) => {
    setUseCase(promptText.slice(0, MAX_USE_CASE_CHARS));
    void runAnalysis(promptText);
  };

  const handleRetryTextOnly = () => {
    const prompt = errorState?.lastPrompt || useCase;
    setIncludeVisualSnapshot(false);
    void runAnalysis(prompt, true);
  };

  const handleApply = () => {
    if (!recommendation) return;
    onApplyRecommendation({
      material: recommendation.material,
      infillPercent: recommendation.infillPercent,
      layerHeightMm: recommendation.layerHeightMm,
    });
    setApplied(true);
  };

  return (
    <section
      aria-label={messages.advisor.title}
      className="rounded-[8px] border border-[#E2E8F0] bg-white p-4 sm:p-5"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center gap-2">
        <span
          className="inline-flex h-6 w-6 items-center justify-center rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] text-[#2563EB]"
          aria-hidden="true"
        >
          <ScanLine className="h-3.5 w-3.5" />
        </span>
        <h2 className="text-base font-bold tracking-tight text-[#0F172A]">
          {messages.advisor.title}
        </h2>
        <span className="rounded-[6px] border border-[#BFDBFE] bg-[#EFF6FF] px-2 py-0.5 text-[11px] font-semibold text-[#1D4ED8] whitespace-nowrap">
          {messages.advisor.badge}
        </span>
      </div>

      {/* Offline state banner */}
      {isOffline && (
        <div
          role="status"
          className="mt-3 flex items-start gap-2 rounded-[6px] border border-[#CBD5E1] bg-[#F8FAFC] p-3 text-xs text-[#475569]"
        >
          <WifiOff className="mt-0.5 h-4 w-4 shrink-0 text-[#475569]" aria-hidden="true" />
          <span>{messages.advisor.offlineNotice}</span>
        </div>
      )}

      {/* 3 Quick-use chips */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {messages.advisor.chips.map((chip) => (
          <button
            key={chip.id}
            type="button"
            disabled={status === 'loading' || !metrics || isOffline}
            onClick={() => handleChipClick(chip.prompt)}
            className="min-h-[40px] lg:min-h-[32px] rounded-[6px] border border-[#E2E8F0] bg-white px-2.5 py-1 text-left text-xs font-medium text-[#0F172A] transition-colors hover:border-[#93C5FD] hover:bg-[#EFF6FF]/60 disabled:opacity-50 cursor-pointer"
          >
            {chip.label}
          </button>
        ))}
      </div>

      {/* Use-case input + Analyze button */}
      <form onSubmit={handleSubmit} className="mt-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <input
            type="text"
            value={useCase}
            maxLength={MAX_USE_CASE_CHARS}
            disabled={isOffline}
            onChange={(e) => setUseCase(e.target.value)}
            placeholder={messages.advisor.inputPlaceholder}
            aria-label={messages.advisor.inputAriaLabel}
            className="h-[44px] lg:h-[38px] w-full rounded-[6px] border border-[#E2E8F0] bg-white pl-3 pr-20 text-xs text-[#0F172A] placeholder:text-[#64748B] disabled:bg-[#F8FAFC]"
          />
          <span
            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-[#475569] font-mono-num"
            aria-hidden="true"
          >
            {useCase.length} / {MAX_USE_CASE_CHARS}
          </span>
        </div>

        <button
          type="submit"
          disabled={status === 'loading' || !metrics || isOffline}
          className="inline-flex min-h-[44px] lg:min-h-[38px] items-center justify-center gap-1.5 rounded-[6px] bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
        >
          {status === 'loading' ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              <span>{messages.advisor.analyzingButton}</span>
            </>
          ) : (
            <span>{messages.advisor.analyzeButton}</span>
          )}
        </button>
      </form>

      {/* Strict opt-in Visual DFM toggle with explicit privacy disclaimer */}
      <div className="mt-2.5 rounded-[6px] border border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2">
        <label
          className={`flex items-start gap-2.5 text-xs ${
            !webglAvailable || isOffline ? 'opacity-60 cursor-not-allowed' : 'cursor-pointer'
          }`}
        >
          <input
            type="checkbox"
            checked={includeVisualSnapshot && webglAvailable}
            disabled={!webglAvailable || isOffline || status === 'loading'}
            onChange={(e) => setIncludeVisualSnapshot(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 rounded border-[#CBD5E1] accent-[#2563EB]"
          />
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0F172A]">
              <Camera className="h-3.5 w-3.5 text-[#2563EB]" aria-hidden="true" />
              <span>{messages.advisor.visualDfmToggle}</span>
            </span>
            <p className="mt-0.5 text-[11px] leading-snug text-[#475569]">
              {webglAvailable
                ? messages.advisor.visualDfmPrivacyNote
                : messages.advisor.visualDfmUnavailableNote}
            </p>
          </div>
        </label>
      </div>

      {/* Loading skeleton */}
      {status === 'loading' && (
        <div
          role="status"
          aria-live="polite"
          className="mt-3 rounded-[6px] border border-[#BFDBFE] bg-[#F8FAFC] p-3.5 space-y-2"
        >
          <div className="h-3.5 w-44 rounded bg-[#E2E8F0]" />
          <div className="h-3 w-full rounded bg-[#E2E8F0]" />
          <div className="h-3 w-3/4 rounded bg-[#E2E8F0]" />
        </div>
      )}

      {/* Graceful degradation error box with fast text-only retry when visual mode failed */}
      {status === 'error' && errorState && (
        <div
          role="alert"
          className="mt-3 rounded-[6px] border border-[#F59E0B]/50 bg-[#FFFBEB] p-3 text-xs text-[#92400E]"
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B45309]" aria-hidden="true" />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{errorState.message}</p>
              <p className="mt-0.5 text-[11px] text-[#78350F]">
                {errorState.usedVisualMode
                  ? messages.advisor.visualFallbackHint
                  : messages.advisor.manualFallbackNote}
              </p>
              {errorState.usedVisualMode && !isOffline && (
                <button
                  type="button"
                  onClick={handleRetryTextOnly}
                  className="mt-2 inline-flex min-h-[36px] items-center rounded-[6px] border border-[#B45309]/40 bg-white px-2.5 py-1 text-xs font-semibold text-[#92400E] hover:bg-[#FEF3C7] cursor-pointer"
                >
                  {messages.advisor.retryTextOnlyButton}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Structured recommendation card */}
      {status === 'success' && recommendation && (
        <div className="mt-3 rounded-[6px] border border-[#BFDBFE] bg-[#F8FAFC] p-3.5">
          <div className="flex flex-wrap items-baseline gap-2">
            <span className="text-[11px] font-semibold tracking-wider text-[#2563EB] font-mono-num">
              {messages.advisor.suggestedSetup}
            </span>
            <span className="text-xs font-bold text-[#0F172A] font-mono-num">
              {recommendation.material} · {recommendation.infillPercent}% {messages.advisor.infillUnit}{' '}
              · {recommendation.layerHeightMm.toFixed(2)} mm
            </span>
          </div>

          <p className="mt-2 text-xs leading-relaxed text-[#0F172A]">
            <span className="font-semibold">{messages.advisor.orientationLabel} </span>
            {recommendation.printOrientationTip}
          </p>

          <p className="mt-1 text-xs leading-relaxed text-[#475569]">{recommendation.rationale}</p>

          {recommendation.dfmWarnings.length > 0 && (
            <ul className="mt-2 space-y-1">
              {recommendation.dfmWarnings.map((warning, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-1.5 text-xs font-medium text-[#B45309]"
                >
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{warning}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={handleApply}
              className={`inline-flex min-h-[44px] lg:min-h-[34px] items-center gap-1.5 rounded-[6px] border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                applied
                  ? 'border-[#86EFAC] bg-[#F0FDF4] text-[#15803D]'
                  : 'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8] hover:bg-[#DBEAFE]'
              }`}
            >
              {applied ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{messages.advisor.appliedFeedback}</span>
                </>
              ) : (
                <span>{messages.advisor.applyButton}</span>
              )}
            </button>

            <span className="text-[11px] text-[#475569]">{messages.advisor.aiDisclaimer}</span>
          </div>
        </div>
      )}
    </section>
  );
}
