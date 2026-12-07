import { useCallback, useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { ArrowUpRight, Check, Copy, FileText, Loader2, Settings, Upload } from 'lucide-react';
import { analyzeGeometry, type GeometryMetrics } from './core/geometry';
import { DEFAULT_PRICING_CONFIG, type QuoteParams } from './core/pricing';
import type { LayerHeightMm, MaterialId, PricingConfig, RecommendResponse } from './core/schemas';
import {
  MAX_STL_FILE_BYTES,
  StlParseError,
  type ParsedStlMesh,
  type StlParseErrorCode,
} from './core/stl-parser';
import {
  BUILTIN_SAMPLES,
  MESSAGES,
  type SampleDefinition,
  type UiLocale,
} from './i18n/messages';
import {
  createOrientedMesh,
  type AutoOrientEvaluation,
  type OrientationId,
} from './ui/auto-orient';
import { AutoOrientCard } from './ui/AutoOrientCard';
import { CalibrationDrawer } from './ui/CalibrationDrawer';
import { DfmAdvisor } from './ui/DfmAdvisor';
import { FormulaModal } from './ui/FormulaModal';
import { OfflineIndicator, PwaInstallButton, useOnlineStatus } from './ui/PwaControls';
import {
  buildDisplayBreakdown,
  buildQuoteExportPayload,
  buildQuoteSummaryText,
} from './ui/quote-breakdown';
import { exportQuotePdf } from './ui/quote-pdf';
import { QuotePanel } from './ui/QuotePanel';
import { StlViewer, type StlViewerHandle } from './ui/StlViewer';
import { parseAndAnalyzeStl, runAutoOrientInWorker } from './ui/stl-worker-client';
import {
  clearStoredPricingConfig,
  loadStoredLocale,
  loadStoredPricingConfig,
  saveStoredLocale,
  saveStoredPricingConfig,
} from './ui/storage';
import { TelemetryBar } from './ui/TelemetryBar';

const DEFAULT_QUOTE_PARAMS: QuoteParams = {
  material: 'PLA',
  infillPercent: 20,
  layerHeightMm: 0.2,
  quantity: 1,
};

function BrandLogoMark() {
  return (
    <svg viewBox="0 0 28 28" className="h-6 w-6 shrink-0" aria-hidden="true">
      {/* Layered isometric FDM cube mark (graphite + filament orange) */}
      <polygon points="14,2.5 24.5,8.5 14,14.5 3.5,8.5" fill="#EA580C" />
      <polygon points="3.5,8.5 14,14.5 14,25.5 3.5,19.5" fill="#1E293B" />
      <polygon points="24.5,8.5 14,14.5 14,25.5 24.5,19.5" fill="#0F172A" />
      <line x1="3.5" y1="12.2" x2="14" y2="18.2" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.6" />
      <line x1="3.5" y1="15.8" x2="14" y2="21.8" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.6" />
      <line x1="24.5" y1="12.2" x2="14" y2="18.2" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.4" />
      <line x1="24.5" y1="15.8" x2="14" y2="21.8" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.4" />
    </svg>
  );
}

export function App() {
  const isOnline = useOnlineStatus();
  const isOffline = !isOnline;

  const [locale, setLocale] = useState<UiLocale>(() => loadStoredLocale());
  const [pricingConfig, setPricingConfig] = useState<PricingConfig>(() => loadStoredPricingConfig());
  const [quoteParams, setQuoteParams] = useState<QuoteParams>(DEFAULT_QUOTE_PARAMS);

  const [activeSampleId, setActiveSampleId] = useState<SampleDefinition['id'] | null>(
    'overhang-arch',
  );
  const [customFileName, setCustomFileName] = useState<string | null>(null);
  const [customFileType, setCustomFileType] = useState<'stl' | '3mf'>('stl');

  // Preserve original unrotated mesh so rotations never accumulate floating-point error
  const [originalMesh, setOriginalMesh] = useState<ParsedStlMesh | null>(null);
  const [mesh, setMesh] = useState<ParsedStlMesh | null>(null);
  const [metrics, setMetrics] = useState<GeometryMetrics | null>(null);
  const [scaleFactor, setScaleFactor] = useState<number>(1);
  const [partVersion, setPartVersion] = useState<number>(0);

  // Auto-orientation state
  const [activeOrientation, setActiveOrientation] = useState<OrientationId>('original');
  const [autoOrientEval, setAutoOrientEval] = useState<AutoOrientEvaluation | null>(null);
  const [autoOrientSkipped, setAutoOrientSkipped] = useState<boolean>(false);
  const [isEvaluatingOrient, setIsEvaluatingOrient] = useState<boolean>(false);
  const [showAutoOrientCard, setShowAutoOrientCard] = useState<boolean>(false);

  // Overhang Map (>45°) starts ON by default per confirmed V2 UX
  const [showOverhangs, setShowOverhangs] = useState<boolean>(true);
  const [webglAvailable, setWebglAvailable] = useState<boolean>(true);
  const [isLoadingMesh, setIsLoadingMesh] = useState<boolean>(true);
  const [meshError, setMeshError] = useState<string | null>(null);

  const [latestRecommendation, setLatestRecommendation] = useState<RecommendResponse | null>(null);

  const [isCalibrationOpen, setIsCalibrationOpen] = useState<boolean>(false);
  const [isFormulaOpen, setIsFormulaOpen] = useState<boolean>(false);
  const [copyStatus, setCopyStatus] = useState<'idle' | 'copied'>('idle');
  const [exportStatus, setExportStatus] = useState<'idle' | 'exported'>('idle');
  const [pdfStatus, setPdfStatus] = useState<'idle' | 'generating' | 'exported'>('idle');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewerRef = useRef<StlViewerHandle | null>(null);
  const loadTokenRef = useRef<number>(0);

  const messages = MESSAGES[locale];

  const mapParseError = useCallback(
    (error: unknown): string => {
      if (error instanceof StlParseError) {
        const codeMap: Record<StlParseErrorCode, string> = {
          FILE_TOO_LARGE: messages.errors.fileTooLarge,
          EMPTY_FILE: messages.errors.emptyFile,
          ZERO_TRIANGLES: messages.errors.zeroTriangles,
          TRUNCATED_FILE: messages.errors.truncatedFile,
          INVALID_FORMAT: messages.errors.invalidFormat,
        };
        return codeMap[error.code];
      }
      return messages.errors.invalidFormat;
    },
    [messages],
  );

  const loadSample = useCallback(
    async (sample: SampleDefinition) => {
      const token = ++loadTokenRef.current;
      setIsLoadingMesh(true);
      setMeshError(null);
      try {
        const response = await fetch(sample.path);
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}`);
        }
        const buffer = await response.arrayBuffer();
        const result = await parseAndAnalyzeStl(buffer, 1);
        if (token !== loadTokenRef.current) return;

        setOriginalMesh(result.mesh);
        setMesh(result.mesh);
        setMetrics(result.metrics);
        setScaleFactor(1);
        setActiveOrientation('original');
        setAutoOrientEval(result.autoOrient);
        setAutoOrientSkipped(result.autoOrientSkippedForSize);
        setShowAutoOrientCard(Boolean(result.autoOrient?.hasImprovement));
        setActiveSampleId(sample.id);
        setCustomFileName(null);
        setPartVersion((v) => v + 1);
      } catch {
        if (token !== loadTokenRef.current) return;
        setMeshError(messages.errors.sampleLoadFailed);
      } finally {
        if (token === loadTokenRef.current) {
          setIsLoadingMesh(false);
        }
      }
    },
    [messages.errors.sampleLoadFailed],
  );

  // Zero-friction first load: automatically load overhang-arch.stl
  useEffect(() => {
    void loadSample(BUILTIN_SAMPLES[0]!);
    // Only run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleUploadFile = useCallback(
    async (file: File) => {
      const lowerName = file.name.toLowerCase();
      const fileType: 'stl' | '3mf' | null = lowerName.endsWith('.stl')
        ? 'stl'
        : lowerName.endsWith('.3mf')
          ? '3mf'
          : null;

      if (!fileType) {
        setMeshError(messages.errors.fileNotStl);
        return;
      }
      if (file.size === 0) {
        setMeshError(messages.errors.emptyFile);
        return;
      }
      if (file.size > MAX_STL_FILE_BYTES) {
        setMeshError(messages.errors.fileTooLarge);
        return;
      }

      const token = ++loadTokenRef.current;
      setIsLoadingMesh(true);
      setMeshError(null);

      try {
        const buffer = await file.arrayBuffer();
        const result = await parseAndAnalyzeStl(buffer, 1, fileType);
        if (token !== loadTokenRef.current) return;

        setOriginalMesh(result.mesh);
        setMesh(result.mesh);
        setMetrics(result.metrics);
        setScaleFactor(1);
        setActiveOrientation('original');
        setAutoOrientEval(result.autoOrient);
        setAutoOrientSkipped(result.autoOrientSkippedForSize);
        setShowAutoOrientCard(Boolean(result.autoOrient?.hasImprovement));
        setActiveSampleId(null);
        setCustomFileName(file.name);
        setCustomFileType(fileType);
        setPartVersion((v) => v + 1);
      } catch (error) {
        if (token !== loadTokenRef.current) return;
        setMeshError(mapParseError(error));
      } finally {
        if (token === loadTokenRef.current) {
          setIsLoadingMesh(false);
        }
      }
    },
    [
      mapParseError,
      messages.errors.emptyFile,
      messages.errors.fileNotStl,
      messages.errors.fileTooLarge,
    ],
  );

  const handleFileInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      void handleUploadFile(file);
    }
    event.target.value = '';
  };

  const handleApplyScaleFactor = useCallback(
    (nextScale: number) => {
      if (!mesh || !originalMesh) return;
      const recalculated = analyzeGeometry(mesh, nextScale);
      setScaleFactor(nextScale);
      setMetrics(recalculated);
      setPartVersion((v) => v + 1);

      // Refresh auto-orientation evaluation against the new scale when already computed
      if (autoOrientEval) {
        const token = loadTokenRef.current;
        void runAutoOrientInWorker(originalMesh, nextScale).then((nextEval) => {
          if (token !== loadTokenRef.current) return;
          setAutoOrientEval(nextEval);
        });
      }
    },
    [autoOrientEval, mesh, originalMesh],
  );

  const handleRequestAutoOrient = useCallback(async () => {
    if (!originalMesh) return;
    if (autoOrientEval) {
      setShowAutoOrientCard(true);
      return;
    }

    const token = loadTokenRef.current;
    setIsEvaluatingOrient(true);
    try {
      const evaluation = await runAutoOrientInWorker(originalMesh, scaleFactor);
      if (token !== loadTokenRef.current) return;
      setAutoOrientEval(evaluation);
      setAutoOrientSkipped(false);
      setShowAutoOrientCard(true);
    } finally {
      if (token === loadTokenRef.current) {
        setIsEvaluatingOrient(false);
      }
    }
  }, [autoOrientEval, originalMesh, scaleFactor]);

  const handleApplyBestOrientation = useCallback(
    (orientation: OrientationId) => {
      if (!originalMesh) return;
      const orientedMesh = createOrientedMesh(originalMesh, orientation);
      const recalculated = analyzeGeometry(orientedMesh, scaleFactor);
      setMesh(orientedMesh);
      setMetrics(recalculated);
      setActiveOrientation(orientation);
      setPartVersion((v) => v + 1);
    },
    [originalMesh, scaleFactor],
  );

  const handleRestoreOriginalOrientation = useCallback(() => {
    if (!originalMesh) return;
    const recalculated = analyzeGeometry(originalMesh, scaleFactor);
    setMesh(originalMesh);
    setMetrics(recalculated);
    setActiveOrientation('original');
    setPartVersion((v) => v + 1);
  }, [originalMesh, scaleFactor]);

  const handleToggleLocale = () => {
    const next: UiLocale = locale === 'en' ? 'pt' : 'en';
    setLocale(next);
    saveStoredLocale(next);
  };

  const handleSaveCalibration = (nextConfig: PricingConfig) => {
    setPricingConfig(nextConfig);
    saveStoredPricingConfig(nextConfig);
  };

  const handleResetCalibration = () => {
    setPricingConfig(DEFAULT_PRICING_CONFIG);
    clearStoredPricingConfig();
  };

  const handleApplyRecommendation = useCallback(
    (rec: { material: MaterialId; infillPercent: number; layerHeightMm: LayerHeightMm }) => {
      setQuoteParams((prev) => ({
        ...prev,
        material: rec.material,
        infillPercent: rec.infillPercent,
        layerHeightMm: rec.layerHeightMm,
      }));
    },
    [],
  );

  const handleCaptureVisualDfmSnapshot = useCallback(() => {
    return (
      viewerRef.current?.captureCleanSnapshot({
        maxWidth: 512,
        maxHeight: 384,
        quality: 0.72,
        cleanIso: false,
      }) ?? null
    );
  }, []);

  const displayBreakdown = useMemo(() => {
    if (!metrics) return null;
    return buildDisplayBreakdown(metrics, quoteParams, pricingConfig);
  }, [metrics, quoteParams, pricingConfig]);

  const activeSample = activeSampleId
    ? BUILTIN_SAMPLES.find((s) => s.id === activeSampleId) ?? null
    : null;

  const partTitle = activeSample
    ? messages.samples[activeSample.id]
    : customFileName
      ? customFileName.replace(/\.(stl|3mf)$/i, '')
      : messages.samples['overhang-arch'];

  const handleCopySummary = useCallback(async () => {
    if (!metrics || !displayBreakdown) return;
    const summary = buildQuoteSummaryText({
      partName: partTitle,
      metrics,
      params: quoteParams,
      display: displayBreakdown,
      messages,
    });
    try {
      await navigator.clipboard.writeText(summary);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summary;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopyStatus('copied');
    window.setTimeout(() => setCopyStatus('idle'), 2000);
  }, [displayBreakdown, messages, metrics, partTitle, quoteParams]);

  const handleExportJson = useCallback(() => {
    if (!metrics || !displayBreakdown) return;
    const payload = buildQuoteExportPayload({
      partName: partTitle,
      scaleFactor,
      metrics,
      params: quoteParams,
      display: displayBreakdown,
    });
    const blob = new Blob([`${JSON.stringify(payload, null, 2)}\n`], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const slug =
      partTitle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'quote';
    link.download = `${slug}-quote.json`;
    link.click();
    URL.revokeObjectURL(url);
    setExportStatus('exported');
    window.setTimeout(() => setExportStatus('idle'), 2000);
  }, [displayBreakdown, metrics, partTitle, quoteParams, scaleFactor]);

  const handleExportPdf = useCallback(async () => {
    if (!metrics || !displayBreakdown || pdfStatus === 'generating') return;
    setPdfStatus('generating');
    try {
      const snapshotDataUrl =
        viewerRef.current?.captureCleanSnapshot({
          maxWidth: 840,
          maxHeight: 580,
          quality: 0.86,
          cleanIso: true,
        }) ?? null;

      await exportQuotePdf({
        partName: partTitle,
        orientation: activeOrientation,
        scaleFactor,
        metrics,
        params: quoteParams,
        display: displayBreakdown,
        recommendation: latestRecommendation,
        snapshotDataUrl,
        messages,
      });
      setPdfStatus('exported');
      window.setTimeout(() => setPdfStatus('idle'), 2000);
    } catch {
      setPdfStatus('idle');
    }
  }, [
    activeOrientation,
    displayBreakdown,
    latestRecommendation,
    messages,
    metrics,
    partTitle,
    pdfStatus,
    quoteParams,
    scaleFactor,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FA] text-[#0F172A]">
      {/* Hidden STL / 3MF file input */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".stl,.3mf,model/stl,model/3mf,application/sla"
        onChange={handleFileInputChange}
        className="sr-only"
        aria-label={messages.header.uploadDesktop}
      />

      {/* Top workspace header */}
      <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-2 sm:gap-3 px-3 sm:px-5 lg:px-6 h-14 sm:h-16">
          {/* Brand + static offline badge when disconnected */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <BrandLogoMark />
            <div className="min-w-0">
              <h1 className="text-xs font-bold leading-tight tracking-tight text-(--text) min-[360px]:truncate sm:text-base">
                {messages.appName}
              </h1>
              <p className="hidden text-xs leading-tight text-(--text-muted) sm:block lg:hidden xl:block">
                {messages.appDescription}
              </p>
            </div>
            <OfflineIndicator isOffline={isOffline} messages={messages} />
          </div>

          {/* Desktop center sample switcher + Upload */}
          <div className="hidden lg:flex items-center gap-2">
            <div
              role="group"
              aria-label="Sample 3D models"
              className="flex items-center gap-1 rounded-[8px] border border-[#E2E8F0] bg-[#F8F9FA] p-1"
            >
              {BUILTIN_SAMPLES.map((sample) => {
                const active = activeSampleId === sample.id;
                return (
                  <button
                    key={sample.id}
                    type="button"
                    onClick={() => void loadSample(sample)}
                    aria-pressed={active}
                    className={`rounded-[6px] px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'border border-[#FED7AA] bg-[#FFF7ED] font-semibold text-[#C2410C]'
                        : 'border border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {messages.samples[sample.id]}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="workspace-upload inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-3 text-xs font-semibold transition-colors"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.header.uploadDesktop}</span>
            </button>
          </div>

          {/* Right utility controls */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {/* In-app PWA install prompt button (hidden if already installed / unsupported) */}
            <PwaInstallButton messages={messages} />

            {/* Mobile upload button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="workspace-upload inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-md px-2.5 text-xs font-semibold transition-colors sm:px-3 lg:hidden"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{messages.header.uploadMobile}</span>
            </button>

            {/* EN / PT-BR toggle */}
            <button
              type="button"
              onClick={handleToggleLocale}
              aria-label={messages.header.languageToggleAria}
              className="inline-flex min-h-[44px] lg:min-h-[36px] items-center rounded-[6px] px-2 text-xs font-semibold text-[#475569] transition-colors hover:bg-[#F8FAFC] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="hidden sm:inline">
                <span className={locale === 'en' ? 'text-[#0F172A]' : 'text-[#64748B]'}>EN</span>
                <span className="mx-1 text-[#CBD5E1]">/</span>
                <span className={locale === 'pt' ? 'text-[#0F172A]' : 'text-[#64748B]'}>PT-BR</span>
              </span>
              <span className="sm:hidden">
                <span className={locale === 'en' ? 'text-[#0F172A]' : 'text-[#64748B]'}>EN</span>
                <span className="text-[#CBD5E1]">/</span>
                <span className={locale === 'pt' ? 'text-[#0F172A]' : 'text-[#64748B]'}>PT</span>
              </span>
            </button>

            {/* Calibrate Costs */}
            <button
              type="button"
              onClick={() => setIsCalibrationOpen(true)}
              aria-label={messages.header.calibrateCosts}
              className="inline-flex h-[44px] w-[44px] lg:h-[36px] lg:w-auto items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white lg:px-3 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F8FAFC] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Settings className="h-4 w-4 lg:h-3.5 lg:w-3.5 text-[#475569]" aria-hidden="true" />
              <span className="hidden lg:inline">{messages.header.calibrateCosts}</span>
            </button>

            {/* How we calculate (Desktop) */}
            <button
              type="button"
              onClick={() => setIsFormulaOpen(true)}
              className="hidden xl:inline-flex h-[36px] items-center gap-1 rounded-[6px] px-2 text-xs font-medium text-[#475569] transition-colors hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>{messages.header.howWeCalculate}</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile horizontal sample switcher */}
      <div className="lg:hidden border-b border-[#E2E8F0] bg-[#F8F9FA] px-3 py-2.5">
        <div
          role="group"
          aria-label="Sample 3D models"
          className="flex items-center gap-2 overflow-x-auto pb-0.5"
        >
          {BUILTIN_SAMPLES.map((sample) => {
            const active = activeSampleId === sample.id;
            return (
              <button
                key={sample.id}
                type="button"
                onClick={() => void loadSample(sample)}
                aria-pressed={active}
                className={`min-h-[44px] rounded-[6px] border px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'border-[#EA580C] bg-[#FFF7ED] text-[#C2410C]'
                    : 'border-[#E2E8F0] bg-white text-[#0F172A]'
                }`}
              >
                {messages.samples[sample.id]}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main split workspace */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-3 sm:px-5 lg:px-6 py-4">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)] gap-4 lg:gap-5 items-start">
          {/* Left column (~58%): 3D Viewport + CAD Inspection Bar + Telemetry */}
          <div className="flex flex-col gap-3 min-w-0">
            <StlViewer
              ref={viewerRef}
              mesh={mesh}
              metrics={metrics}
              scaleFactor={scaleFactor}
              partTitle={partTitle}
              sourceIndexLabel={activeSample?.indexLabel ?? '00'}
              isCustomUpload={customFileName !== null}
              customFileType={customFileType}
              showOverhangs={showOverhangs}
              onToggleOverhangs={() => setShowOverhangs((prev) => !prev)}
              supportFactorCents={displayBreakdown?.supportFactorCents ?? 0}
              currency={pricingConfig.currency}
              isLoading={isLoadingMesh}
              errorMessage={meshError}
              onDismissError={() => setMeshError(null)}
              onDropFile={(file) => void handleUploadFile(file)}
              onApplyScaleFactor={handleApplyScaleFactor}
              activeOrientation={activeOrientation}
              hasAutoOrientSavings={Boolean(autoOrientEval?.hasImprovement)}
              isEvaluatingOrient={isEvaluatingOrient}
              onRequestAutoOrient={() => void handleRequestAutoOrient()}
              onWebglAvailabilityChange={setWebglAvailable}
              messages={messages}
            />
            <TelemetryBar metrics={metrics} messages={messages} />
          </div>

          {/* Right column (~42%): Auto-Orientation Card (outside canvas) + Quote + AI DFM Advisor */}
          <div className="flex flex-col gap-4 min-w-0">
            {showAutoOrientCard && (
              <AutoOrientCard
                evaluation={autoOrientEval}
                activeOrientation={activeOrientation}
                skippedForSize={autoOrientSkipped}
                quoteParams={quoteParams}
                pricingConfig={pricingConfig}
                onApplyBest={handleApplyBestOrientation}
                onRestoreOriginal={handleRestoreOriginalOrientation}
                onRunNow={() => void handleRequestAutoOrient()}
                onDismiss={() => setShowAutoOrientCard(false)}
                messages={messages}
              />
            )}

            <QuotePanel
              params={quoteParams}
              display={displayBreakdown}
              onChangeParams={setQuoteParams}
              onCopySummary={() => void handleCopySummary()}
              onExportJson={handleExportJson}
              onExportPdf={() => void handleExportPdf()}
              copyStatus={copyStatus}
              exportStatus={exportStatus}
              pdfStatus={pdfStatus}
              messages={messages}
            />

            <DfmAdvisor
              metrics={metrics}
              locale={locale}
              partKey={`${activeSampleId ?? customFileName ?? 'none'}-${partVersion}`}
              isCustomUpload={customFileName !== null}
              isOffline={isOffline}
              webglAvailable={webglAvailable}
              onCaptureSnapshot={handleCaptureVisualDfmSnapshot}
              onApplyRecommendation={handleApplyRecommendation}
              onRecommendationChange={setLatestRecommendation}
              messages={messages}
            />
          </div>
        </div>
      </main>

      {/* Minimal technical footer (extra mobile bottom padding for sticky bar) */}
      <footer className="mt-auto border-t border-[#E2E8F0] bg-[#F8F9FA] pb-20 lg:pb-0">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-3 sm:px-5 lg:px-6 py-3.5 text-xs text-[#475569]">
          <p>{messages.footer.disclaimer}</p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={() => setIsFormulaOpen(true)}
              className="inline-flex xl:hidden items-center gap-1 font-medium text-[#0F172A] hover:underline cursor-pointer"
            >
              <span>{messages.header.howWeCalculate}</span>
              <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
            </button>
            <a
              href="https://github.com/hiagoyanes/stl-instant-quote"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0F172A] hover:underline"
            >
              <span>{messages.footer.github}</span>
              <ArrowUpRight className="h-3 w-3 text-[#475569]" aria-hidden="true" />
            </a>
            <a
              href="https://opensource.org/licenses/MIT"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-[#0F172A] hover:underline"
            >
              <span>{messages.footer.mitLicense}</span>
              <ArrowUpRight className="h-3 w-3 text-[#475569]" aria-hidden="true" />
            </a>
          </div>
        </div>
      </footer>

      {/* Mobile sticky bottom bar: strictly 2 buttons (Copy Summary + PDF) for >=44x44px at 320px */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-30 border-t border-[#E2E8F0] bg-white px-3 py-2.5 shadow-sm">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopySummary()}
            disabled={!displayBreakdown}
            className="inline-flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-[6px] bg-[#C2410C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#9A3412] disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {copyStatus === 'copied' ? (
              <>
                <Check className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.quote.copiedSummary}</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{messages.quote.copySummaryShort}</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => void handleExportPdf()}
            disabled={!displayBreakdown || pdfStatus === 'generating'}
            className="inline-flex min-h-[44px] min-w-[84px] items-center justify-center gap-1.5 rounded-[6px] border border-[#E2E8F0] bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition-colors hover:bg-[#F8FAFC] disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {pdfStatus === 'generating' ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#C2410C]" aria-hidden="true" />
            ) : pdfStatus === 'exported' ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                <span>{messages.quote.exportedPdf}</span>
              </>
            ) : (
              <>
                <FileText className="h-3.5 w-3.5 text-[#C2410C]" aria-hidden="true" />
                <span>{messages.quote.exportPdfShort}</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Drawers & Modals */}
      <CalibrationDrawer
        isOpen={isCalibrationOpen}
        config={pricingConfig}
        onClose={() => setIsCalibrationOpen(false)}
        onSave={handleSaveCalibration}
        onReset={handleResetCalibration}
        messages={messages}
      />

      <FormulaModal
        isOpen={isFormulaOpen}
        onClose={() => setIsFormulaOpen(false)}
        messages={messages}
      />
    </div>
  );
}
