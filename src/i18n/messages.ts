import type { OrientationId } from '../ui/auto-orient';

export type UiLocale = 'en' | 'pt';

export interface SampleDefinition {
  id: 'overhang-arch' | 'structural-hook' | 'slender-wrench';
  path: string;
  fileName: string;
  indexLabel: string;
}

export const BUILTIN_SAMPLES: readonly SampleDefinition[] = [
  {
    id: 'overhang-arch',
    path: '/samples/overhang-arch.stl',
    fileName: 'overhang-arch.stl',
    indexLabel: '01',
  },
  {
    id: 'structural-hook',
    path: '/samples/structural-hook.stl',
    fileName: 'structural-hook.stl',
    indexLabel: '02',
  },
  {
    id: 'slender-wrench',
    path: '/samples/slender-wrench.stl',
    fileName: 'slender-wrench.stl',
    indexLabel: '03',
  },
] as const;

export interface Messages {
  appName: string;
  appDescription: string;
  samples: Record<SampleDefinition['id'], string>;
  header: {
    uploadDesktop: string;
    uploadMobile: string;
    calibrateCosts: string;
    howWeCalculate: string;
    languageToggleAria: string;
    installApp: string;
    offlineBadge: string;
    iosInstallTitle: string;
    iosInstallStep1: string;
    iosInstallStep2: string;
    iosInstallClose: string;
  };
  viewer: {
    overhangMapToggle: string;
    resetView: string;
    sampleTag: string;
    uploadedTagStl: string;
    uploadedTag3mf: string;
    subtitleSample: string;
    subtitleCustom: string;
    buildPlateLabel: string;
    buildPlateShort: string;
    mobileTouchHint: string;
    dropHintTitle: string;
    dropHintSub: string;
    loadingMesh: string;
    webglUnavailableTitle: string;
    webglUnavailableBody: string;
    overhangSurcharge: (percent: string, amount: string) => string;
    overhangSurchargeShort: (percent: string, amount: string) => string;
    overhangInfoOnly: (percent: string) => string;
    layFace: string;
    selectFace: string;
    cancelFace: string;
    faceBusy: string;
    faceError: string;
    plate: string;
    meshStatus: (edges: number | null) => string;
    inverted: string;
    exceedsBuildPlateWarning: string;
    scaleTooSmall: string;
    scaleTooLarge: string;
    conversion: (factor: number) => string;
    resetScale: string;
    scaleAppliedBadge: (factor: string) => string;
    dismissError: string;
    cadInspectionToggle: string;
    viewsLabel: string;
    viewIso: string;
    viewTop: string;
    viewFront: string;
    viewSide: string;
    dimensionsToggle: string;
    zSliceLabel: string;
    zSliceReset: string;
    autoOrientButton: string;
    autoOrientEvaluating: string;
    autoOrientAppliedBadge: string;
  };
  autoOrient: {
    cardTitle: string;
    optimalTitle: string;
    optimalBody: string;
    savingsHeadline: (fromPct: string, toPct: string, savedAmount: string | null) => string;
    plateRescueHeadline: string;
    currentLabel: string;
    optimizedLabel: string;
    overhangsMetric: string;
    supportMetric: string;
    totalMetric: string;
    applyButton: string;
    restoreButton: string;
    appliedStatus: string;
    heavyMeshHint: string;
    orientationNames: Record<OrientationId | 'manual', string>;
  };
  telemetry: {
    dimensions: string;
    dimensionsShort: string;
    volume: string;
    surfaceArea: string;
    overhangs: string;
    bedContact: string;
    buildPlate: string;
  };
  quote: {
    title: string;
    currentEstimate: string;
    mobileEstimateTag: (currency: string) => string;
    totalForParts: (qty: number) => string;
    mass: string;
    estTime: string;
    material: string;
    infill: string;
    appliedAiInfillLabel: string;
    appliedAiInfillChip: (infill: number) => string;
    layerHeight: string;
    batch: (units: number, capacity: number) => string;
    quantity: string;
    decreaseQty: string;
    increaseQty: string;
    costBreakdown: string;
    perPart: string;
    filament: string;
    energy: string;
    machineDepreciation: string;
    supportFactor: string;
    failureAndMargin: string;
    unitSubtotal: string;
    partsSubtotal: (qty: number) => string;
    minOrderAdjustment: string;
    minOrderBadge: string;
    copySummary: string;
    copySummaryShort: string;
    copiedSummary: string;
    downloadStl: string;
    exportJson: string;
    exportedJson: string;
    exportPdf: string;
    exportPdfShort: string;
    exportingPdf: string;
    exportedPdf: string;
  };
  advisor: {
    title: string;
    badge: string;
    chips: readonly { id: string; label: string; prompt: string }[];
    inputPlaceholder: string;
    inputAriaLabel: string;
    analyzeButton: string;
    analyzingButton: string;
    suggestedSetup: string;
    infillUnit: string;
    orientationLabel: string;
    applyButton: string;
    appliedFeedback: string;
    manualFallbackNote: string;
    emptyUseCaseError: string;
    errorRateLimit: string;
    errorUnavailable: string;
    errorTimeout: string;
    errorGeneric: string;
    aiDisclaimer: string;
    visualDfmToggle: string;
    visualDfmPrivacyNote: string;
    visualDfmUnavailableNote: string;
    offlineNotice: string;
    visualFallbackHint: string;
    retryTextOnlyButton: string;
  };
  pdf: {
    documentTitle: string;
    subtitle: string;
    generatedAt: string;
    partDetailsHeading: string;
    partName: string;
    orientation: string;
    scaleFactor: string;
    dimensions: string;
    volume: string;
    surfaceArea: string;
    overhangs: string;
    bedContact: string;
    triangles: string;
    printSetupHeading: string;
    material: string;
    infill: string;
    layerHeight: string;
    quantity: string;
    mass: string;
    estTime: string;
    costBreakdownHeading: string;
    itemColumn: string;
    perPartColumn: string;
    totalSummaryLabel: (qty: number) => string;
    dfmHeading: string;
    dfmRecommendedSetup: string;
    dfmOrientation: string;
    dfmWarnings: string;
    disclaimer: string;
    snapshotCaption: string;
  };
  calibration: {
    title: string;
    subtitle: string;
    close: string;
    currencySection: string;
    currencyNote: string;
    machineSection: string;
    materialsSection: string;
    wallThicknessMm: string;
    energyCostPerKwh: string;
    printerPowerWatts: string;
    machineDepreciationPerHour: string;
    failureRatePercent: string;
    marginFactor: string;
    minOrderPrice: string;
    costPerKg: string;
    densityGCm3: string;
    save: string;
    savedToast: string;
    resetDefaults: string;
    downloadConfig: string;
    validationError: string;
  };
  formulaModal: {
    title: string;
    subtitle: string;
    close: string;
    geometryHeading: string;
    geometryBody: string;
    shellInfillHeading: string;
    shellInfillFormula: string;
    supportHeading: string;
    supportFormula: string;
    timeCostHeading: string;
    timeCostFormula: string;
    disclaimerHeading: string;
    disclaimerBody: string;
  };
  errors: {
    fileNotStl: string;
    negativePart: string;
    extension: string;
    fileTooLarge: string;
    emptyFile: string;
    zeroTriangles: string;
    truncatedFile: string;
    invalidFormat: string;
    sampleLoadFailed: string;
  };
  footer: {
    disclaimer: string;
    github: string;
    mitLicense: string;
  };
  summaryTemplate: {
    header: string;
    part: string;
    dimensions: string;
    volume: string;
    overhangs: string;
    settings: string;
    massAndTime: string;
    unitPrice: string;
    totalPrice: (qty: number) => string;
    minOrderNote: string;
    disclaimer: string;
  };
}

const EN_MESSAGES: Messages = {
  appName: 'STL Instant Quote',
  appDescription: '3D print estimates in your browser',
  samples: {
    'overhang-arch': 'Overhang Arch',
    'structural-hook': 'Structural Hook',
    'slender-wrench': 'Slender Wrench',
  },
  header: {
    uploadDesktop: 'Open STL or 3MF',
    uploadMobile: 'STL / 3MF',
    calibrateCosts: 'Cost settings',
    howWeCalculate: 'How we calculate',
    languageToggleAria: 'Switch language between English and Portuguese',
    installApp: 'Install App',
    offlineBadge: 'Offline Mode',
    iosInstallTitle: 'Install on iPhone / iPad',
    iosInstallStep1: '1. Tap the Share button in Safari.',
    iosInstallStep2: '2. Select "Add to Home Screen" to use STL Instant Quote offline.',
    iosInstallClose: 'Got it',
  },
  viewer: {
    overhangMapToggle: 'Overhang Map (>45°)',
    resetView: 'Reset View',
    sampleTag: 'SAMPLE GEOMETRY',
    uploadedTagStl: 'LOCAL STL',
    uploadedTag3mf: 'LOCAL 3MF',
    subtitleSample: 'ISOMETRIC / TRIANGULATED MESH',
    subtitleCustom: 'CLIENT-SIDE / Z-UP TO Y-UP',
    buildPlateLabel: '220 × 220 mm / BUILD PLATE',
    buildPlateShort: '220 mm',
    mobileTouchHint: 'One finger to scroll · Two fingers to move the model',
    dropHintTitle: 'Drop your .STL or .3MF file to inspect',
    dropHintSub: 'Binary/ASCII STL or 3MF up to 15 MB · 100% processed in your browser',
    loadingMesh: 'Analyzing 3D geometry…',
    webglUnavailableTitle: '3D viewport unavailable',
    webglUnavailableBody:
      'WebGL is unavailable or suspended in this browser. Geometry metrics and quote calculations remain active.',
    overhangSurcharge: (percent, amount) => `${percent}% overhangs · +${amount} support surcharge`,
    overhangSurchargeShort: (percent, amount) => `${percent}% overhangs · +${amount}`,
    overhangInfoOnly: (percent) => `${percent}% overhangs · below 15% support threshold`,
    layFace: 'Lay face flat',
    selectFace: 'Select a face',
    cancelFace: 'Cancel',
    faceBusy: 'Preparing model…',
    faceError: 'Could not align the face. Try again.',
    plate: 'Plate',
    meshStatus: n => n === null ? 'Edge check skipped (>250k triangles)' : n ? `Open mesh · ${n} open edges` : 'Closed mesh',
    inverted: 'Inverted normals',
    exceedsBuildPlateWarning: 'Exceeds 220 × 220 × 250 mm build plate',
    scaleTooSmall: 'Part is smaller than 12 mm. Check units?',
    scaleTooLarge: 'Part exceeds 1000 mm. Check units?',
    conversion: (factor) => factor === 0.001 ? '÷ 1000' :
      `× ${factor} (${factor === 10 ? 'cm' : factor === 1000 ? 'm' : 'in'} → mm)`,
    resetScale: 'Reset 1×',
    scaleAppliedBadge: (factor) => `Scale ${factor}`,
    dismissError: 'Dismiss',
    cadInspectionToggle: 'CAD Inspection',
    viewsLabel: 'Views',
    viewIso: 'Iso',
    viewTop: 'Top',
    viewFront: 'Front',
    viewSide: 'Side',
    dimensionsToggle: '3D Dimensions',
    zSliceLabel: 'Z-Slice',
    zSliceReset: '100%',
    autoOrientButton: 'Auto-Orient',
    autoOrientEvaluating: 'Checking…',
    autoOrientAppliedBadge: 'Optimized',
  },
  autoOrient: {
    cardTitle: 'Auto-Orientation',
    optimalTitle: 'Current orientation is already optimal',
    optimalBody:
      'All 6 orthogonal face-down postures were checked against the 220 × 220 × 250 mm build plate.',
    savingsHeadline: (fromPct, toPct, savedAmount) =>
      savedAmount
        ? `Reduces overhangs from ${fromPct}% to ${toPct}% (saves ${savedAmount})`
        : `Reduces overhangs from ${fromPct}% to ${toPct}%`,
    plateRescueHeadline: 'Reorientation fits the 220 × 220 × 250 mm build plate',
    currentLabel: 'Original',
    optimizedLabel: 'Optimized',
    overhangsMetric: 'Overhangs >45°',
    supportMetric: 'Support factor',
    totalMetric: 'Est. Total',
    applyButton: 'Apply Best Orientation',
    restoreButton: 'Restore Original',
    appliedStatus: 'Optimized orientation active',
    heavyMeshHint:
      'Large model (>5 MB or >100k triangles): click Auto-Orient to evaluate on demand.',
    orientationNames: {
      manual: 'Selected face',
      original: 'Original (-Z on bed)',
      rotX90: 'Rotate +90° X (-Y on bed)',
      rotXNeg90: 'Rotate -90° X (+Y on bed)',
      rotX180: 'Flip 180° X (+Z on bed)',
      rotY90: 'Rotate +90° Y (+X on bed)',
      rotYNeg90: 'Rotate -90° Y (-X on bed)',
    },
  },
  telemetry: {
    dimensions: 'Dimensions',
    dimensionsShort: 'Dimensions (mm)',
    volume: 'Volume',
    surfaceArea: 'Surface Area',
    overhangs: 'Overhangs >45°',
    bedContact: 'Bed Contact',
    buildPlate: 'Build plate',
  },
  quote: {
    title: 'Print estimate',
    currentEstimate: 'CURRENT ESTIMATE',
    mobileEstimateTag: (currency) => `${currency} · ESTIMATE`,
    totalForParts: (qty) => (qty === 1 ? 'Total for 1 part' : `Total for ${qty} parts`),
    mass: 'Mass',
    estTime: 'Est. Time',
    material: 'Material',
    infill: 'Infill',
    appliedAiInfillLabel: 'APPLIED VALUE',
    appliedAiInfillChip: (infill) => `${infill}% (AI)`,
    layerHeight: 'Layer height',
    batch: (n, c) => c ? `${n} units · ${Math.ceil(n/c)} bed${n > c ? 's' : ''} (${c}/bed)` : 'Part exceeds bed size',
    quantity: 'Quantity',
    decreaseQty: 'Decrease quantity',
    increaseQty: 'Increase quantity',
    costBreakdown: 'COST BREAKDOWN',
    perPart: 'PER PART',
    filament: 'Filament',
    energy: 'Energy',
    machineDepreciation: 'Machine depreciation',
    supportFactor: 'Support factor',
    failureAndMargin: 'Failure & Margin',
    unitSubtotal: 'Unit price',
    partsSubtotal: (qty) => `Subtotal (${qty} parts)`,
    minOrderAdjustment: 'Minimum order adjustment',
    minOrderBadge: 'Min. order applied',
    copySummary: 'Copy Quote Summary',
    copySummaryShort: 'Copy Summary',
    copiedSummary: 'Summary Copied',
    downloadStl: 'Download STL',
    exportJson: 'Export JSON',
    exportedJson: 'JSON Exported',
    exportPdf: 'Export PDF',
    exportPdfShort: 'PDF',
    exportingPdf: 'Generating…',
    exportedPdf: 'PDF Ready',
  },
  advisor: {
    title: 'AI DFM Advisor',
    badge: 'Geometry-Aware',
    chips: [
      {
        id: 'car-mount',
        label: 'Car dashboard mount (sun/heat)',
        prompt: 'Car dashboard mount exposed to direct sunlight and cabin heat up to 80°C',
      },
      {
        id: 'load-bracket',
        label: 'Load-bearing bracket',
        prompt: 'Mechanical load-bearing bracket under repeated shear and tension stress',
      },
      {
        id: 'indoor-decor',
        label: 'Indoor decorative',
        prompt: 'Indoor decorative display piece with clean surface finish and low load',
      },
    ],
    inputPlaceholder: 'Describe the intended use of this part...',
    inputAriaLabel: 'Describe the intended use of this part (up to 280 characters)',
    analyzeButton: 'Analyze DFM',
    analyzingButton: 'Analyzing…',
    suggestedSetup: 'SUGGESTED SETUP',
    infillUnit: 'infill',
    orientationLabel: 'Orientation:',
    applyButton: 'Apply Recommendation',
    appliedFeedback: 'Applied to quote',
    manualFallbackNote: 'Manual calculator remains 100% available.',
    emptyUseCaseError: 'Describe how the part will be used or pick a preset chip.',
    errorRateLimit: 'Free AI advisor quota reached for now. Please try again in a minute.',
    errorUnavailable: 'AI advisor is not configured on this server yet.',
    errorTimeout: 'AI advisor timed out after 10 seconds. Please try again.',
    errorGeneric: 'Could not reach the AI DFM advisor right now.',
    aiDisclaimer: 'AI-assisted DFM guidance only — does not replace structural engineering.',
    visualDfmToggle: 'Include 3D snapshot (Visual DFM)',
    visualDfmPrivacyNote:
      'Opt-in: sends a compact JPEG (<= 512×384) to the external AI API. Off by default to protect private files.',
    visualDfmUnavailableNote: '3D snapshot unavailable without WebGL — text telemetry mode active.',
    offlineNotice:
      'Offline mode: local geometry, auto-orientation, parametric quote, and PDF export remain available. AI DFM requires internet.',
    visualFallbackHint:
      'Visual DFM uses more tokens and can time out on slow connections. Retry in fast text-only mode (< 4 KB).',
    retryTextOnlyButton: 'Retry in text-only mode',
  },
  pdf: {
    documentTitle: 'STL Instant Quote — Technical Estimate',
    subtitle: 'Client-side deterministic parametric 3D printing quote',
    generatedAt: 'Generated',
    partDetailsHeading: 'GEOMETRY TELEMETRY',
    partName: 'Part',
    orientation: 'Orientation',
    scaleFactor: 'Scale factor',
    dimensions: 'Dimensions (X x Y x Z)',
    volume: 'Volume',
    surfaceArea: 'Surface area',
    overhangs: 'Overhangs (>45°)',
    bedContact: 'Bed contact',
    triangles: 'Triangles',
    printSetupHeading: 'PRINT PARAMETERS',
    material: 'Material',
    infill: 'Infill',
    layerHeight: 'Layer height',
    quantity: 'Quantity',
    mass: 'Estimated mass',
    estTime: 'Estimated print time',
    costBreakdownHeading: 'COST BREAKDOWN',
    itemColumn: 'Cost Component',
    perPartColumn: 'Per Part',
    totalSummaryLabel: (qty) => (qty === 1 ? 'TOTAL ESTIMATE (1 PART)' : `TOTAL ESTIMATE (${qty} PARTS)`),
    dfmHeading: 'AI DFM ADVISOR NOTES',
    dfmRecommendedSetup: 'Suggested setup',
    dfmOrientation: 'Orientation tip',
    dfmWarnings: 'Warnings',
    disclaimer:
      'Parametric estimate only. Final cost, mass, and print time may vary with slicer settings, support type, and printer profile.',
    snapshotCaption: 'Clean isometric viewport capture (Z-Slice and dimension overlays disabled)',
  },
  calibration: {
    title: 'Cost settings',
    subtitle: 'Adjust local shop rates. Saved in your browser and exportable as pricing.config.json.',
    close: 'Close calibration drawer',
    currencySection: 'Display Currency',
    currencyNote: 'Manual currency switch without implicit exchange-rate conversion.',
    machineSection: 'Printer, Energy & Margin',
    materialsSection: 'Filament Materials',
    wallThicknessMm: 'Effective wall thickness (mm)',
    energyCostPerKwh: 'Energy cost / kWh',
    printerPowerWatts: 'Printer power (W)',
    machineDepreciationPerHour: 'Machine depreciation / hr',
    failureRatePercent: 'Failure rate (%)',
    marginFactor: 'Margin multiplier (×)',
    minOrderPrice: 'Minimum order total',
    costPerKg: 'Cost / kg',
    densityGCm3: 'Density (g/cm³)',
    save: 'Save Calibration',
    savedToast: 'Calibration saved locally',
    resetDefaults: 'Reset Defaults',
    downloadConfig: 'Download pricing.config.json',
    validationError: 'Check numeric values — all rates must be valid non-negative numbers.',
  },
  formulaModal: {
    title: 'How we calculate',
    subtitle: 'Deterministic parametric model in src/core/ — integer-cent math, zero AI pricing.',
    close: 'Close formula details',
    geometryHeading: '1. Geometry & Overhangs (Z-up)',
    geometryBody:
      'We use the absolute signed volume. Open edges can make this estimate unreliable. Faces with normal.z < -0.7071 (>45° from vertical) above the build plate (z > minZ + 0.5 mm) count as overhangs.',
    shellInfillHeading: '2. Shell & Infill Effective Volume',
    shellInfillFormula:
      'shell = min(volume, surfaceArea × wallThickness)\neffective = shell + max(0, volume - shell) × (infill% / 100)',
    supportHeading: '3. Deterministic Support Surcharge',
    supportFormula:
      'If overhang% > 15%: supportVol = effective × min(0.35, (overhang% - 15) × 0.008)\nBreakdown isolates support cost delta without double-counting filament, energy, or depreciation.',
    timeCostHeading: '4. Mass, Print Time & Integer-Cent Pricing',
    timeCostFormula:
      'mass = (effective + supportVol) × density\nprintHours = ((effective + supportVol) / layerFlow) × complexityFactor\nunitPrice = round(unitCost × (1 + failureRate) × marginFactor)\ntotalPrice = max(unitPrice × quantity, minOrderPrice)',
    disclaimerHeading: 'Parametric Estimate Disclaimer',
    disclaimerBody:
      'Estimates are approximate and will vary with slicer profile, seam placement, support style, and printer acceleration. AI DFM suggestions are advisory and do not replace final slicer verification or structural engineering.',
  },
  errors: {
    fileNotStl: 'Please upload a valid .STL or .3MF file.',
    negativePart: 'This project contains a negative volume. Export an STL with the cuts applied.',
    extension: 'Unsupported required 3MF extension. Export a mesh as STL.',
    fileTooLarge: 'File exceeds the 15 MB client-side limit.',
    emptyFile: 'The uploaded 3D file is empty.',
    zeroTriangles: 'This 3D model contains 0 triangles.',
    truncatedFile: 'This 3D file appears truncated or incomplete.',
    invalidFormat: 'Unsupported or corrupted .STL / .3MF file.',
    sampleLoadFailed: 'Could not load the sample STL file.',
  },
  footer: {
    disclaimer: 'Parametric estimate only. Final cost and print time may vary with slicer settings.',
    github: 'GitHub',
    mitLicense: 'MIT License',
  },
  summaryTemplate: {
    header: 'STL Instant Quote — Parametric Estimate',
    part: 'Part',
    dimensions: 'Dimensions',
    volume: 'Volume',
    overhangs: 'Overhangs (>45°)',
    settings: 'Setup',
    massAndTime: 'Est. Mass / Time',
    unitPrice: 'Unit Price',
    totalPrice: (qty) => (qty === 1 ? 'Total (1 part)' : `Total (${qty} parts)`),
    minOrderNote: '(minimum order applied)',
    disclaimer: 'Parametric estimate only — final price may vary after slicing.',
  },
};

const PT_MESSAGES: Messages = {
  appName: 'STL Instant Quote',
  appDescription: 'Orçamentos de impressão 3D no navegador',
  samples: {
    'overhang-arch': 'Arco com Overhang',
    'structural-hook': 'Gancho Estrutural',
    'slender-wrench': 'Chave Esbelta',
  },
  header: {
    uploadDesktop: 'Abrir STL ou 3MF',
    uploadMobile: 'STL / 3MF',
    calibrateCosts: 'Configurar custos',
    howWeCalculate: 'Como calculamos',
    languageToggleAria: 'Alternar idioma entre Inglês e Português',
    installApp: 'Instalar App',
    offlineBadge: 'Modo Offline',
    iosInstallTitle: 'Instalar no iPhone / iPad',
    iosInstallStep1: '1. Toque no botão Compartilhar no Safari.',
    iosInstallStep2: '2. Selecione "Adicionar à Tela de Início" para usar offline.',
    iosInstallClose: 'Entendi',
  },
  viewer: {
    overhangMapToggle: 'Mapa de Overhangs (>45°)',
    resetView: 'Resetar Câmera',
    sampleTag: 'GEOMETRIA DE EXEMPLO',
    uploadedTagStl: 'STL LOCAL',
    uploadedTag3mf: '3MF LOCAL',
    subtitleSample: 'ISOMÉTRICO / MALHA TRIANGULADA',
    subtitleCustom: 'NAVEGADOR / Z-UP PARA Y-UP',
    buildPlateLabel: '220 × 220 mm / MESA DE IMPRESSÃO',
    buildPlateShort: '220 mm',
    mobileTouchHint: 'Um dedo rola a página · Dois dedos movem o modelo',
    dropHintTitle: 'Solte seu arquivo .STL ou .3MF para inspecionar',
    dropHintSub: 'STL binário/ASCII ou 3MF até 15 MB · 100% processado no navegador',
    loadingMesh: 'Analisando geometria 3D…',
    webglUnavailableTitle: 'Visualizador 3D indisponível',
    webglUnavailableBody:
      'WebGL está indisponível ou suspenso neste navegador. As métricas geométricas e o orçamento seguem ativos.',
    overhangSurcharge: (percent, amount) => `${percent}% overhangs · +${amount} de suporte`,
    overhangSurchargeShort: (percent, amount) => `${percent}% overhangs · +${amount}`,
    overhangInfoOnly: (percent) => `${percent}% overhangs · abaixo do limite de 15% para suporte`,
    layFace: 'Assentar face na mesa',
    selectFace: 'Selecione uma face',
    cancelFace: 'Cancelar',
    faceBusy: 'Preparando modelo…',
    faceError: 'Falha ao alinhar a face. Tente novamente.',
    plate: 'Placa',
    meshStatus: n => n === null ? 'Arestas não verificadas (>250 mil triângulos)' : n ? `Malha aberta · ${n} arestas abertas` : 'Malha fechada',
    inverted: 'Normais invertidas',
    exceedsBuildPlateWarning: 'Excede a mesa de 220 × 220 × 250 mm',
    scaleTooSmall: 'Peça menor que 12 mm. Conferir escala?',
    scaleTooLarge: 'Peça maior que 1000 mm. Conferir escala?',
    conversion: (factor) => factor === 0.001 ? '÷ 1000' :
      `× ${factor} (${factor === 10 ? 'cm' : factor === 1000 ? 'm' : 'pol'} → mm)`,
    resetScale: 'Voltar 1×',
    scaleAppliedBadge: (factor) => `Escala ${factor}`,
    dismissError: 'Fechar',
    cadInspectionToggle: 'Inspeção CAD',
    viewsLabel: 'Vistas',
    viewIso: 'Iso',
    viewTop: 'Topo',
    viewFront: 'Frente',
    viewSide: 'Lateral',
    dimensionsToggle: 'Cotas 3D',
    zSliceLabel: 'Corte Z',
    zSliceReset: '100%',
    autoOrientButton: 'Auto-orientar',
    autoOrientEvaluating: 'Avaliando…',
    autoOrientAppliedBadge: 'Otimizada',
  },
  autoOrient: {
    cardTitle: 'Auto-orientação',
    optimalTitle: 'A orientação atual já é ótima',
    optimalBody:
      'Todas as 6 orientações ortogonais foram avaliadas para a mesa de 220 × 220 × 250 mm.',
    savingsHeadline: (fromPct, toPct, savedAmount) =>
      savedAmount
        ? `Reduz overhangs de ${fromPct}% para ${toPct}% (economiza ${savedAmount})`
        : `Reduz overhangs de ${fromPct}% para ${toPct}%`,
    plateRescueHeadline: 'Reorientação faz a peça caber na mesa de 220 × 220 × 250 mm',
    currentLabel: 'Original',
    optimizedLabel: 'Otimizada',
    overhangsMetric: 'Overhangs >45°',
    supportMetric: 'Fator de suporte',
    totalMetric: 'Total Est.',
    applyButton: 'Aplicar melhor orientação',
    restoreButton: 'Restaurar original',
    appliedStatus: 'Orientação otimizada ativa',
    heavyMeshHint:
      'Malha pesada (>5 MB ou >100k triângulos): clique em Auto-orientar para analisar sob demanda.',
    orientationNames: {
      manual: 'Face selecionada',
      original: 'Original (-Z na mesa)',
      rotX90: 'Girar +90° X (-Y na mesa)',
      rotXNeg90: 'Girar -90° X (+Y na mesa)',
      rotX180: 'Inverter 180° X (+Z na mesa)',
      rotY90: 'Girar +90° Y (+X na mesa)',
      rotYNeg90: 'Girar -90° Y (-X na mesa)',
    },
  },
  telemetry: {
    dimensions: 'Dimensões',
    dimensionsShort: 'Dimensões (mm)',
    volume: 'Volume',
    surfaceArea: 'Área Superficial',
    overhangs: 'Overhangs >45°',
    bedContact: 'Contato na Mesa',
    buildPlate: 'Mesa padrão',
  },
  quote: {
    title: 'Orçamento',
    currentEstimate: 'ESTIMATIVA ATUAL',
    mobileEstimateTag: (currency) => `${currency} · ESTIMATIVA`,
    totalForParts: (qty) => (qty === 1 ? 'Total para 1 peça' : `Total para ${qty} peças`),
    mass: 'Massa',
    estTime: 'Tempo Est.',
    material: 'Material',
    infill: 'Preenchimento',
    appliedAiInfillLabel: 'VALOR APLICADO',
    appliedAiInfillChip: (infill) => `${infill}% (IA)`,
    layerHeight: 'Camada',
    batch: (n, c) => c ? `${n} peças · ${Math.ceil(n/c)} mesa${n > c ? 's' : ''} (${c}/mesa)` : 'Peça maior que a mesa',
    quantity: 'Quantidade',
    decreaseQty: 'Diminuir quantidade',
    increaseQty: 'Aumentar quantidade',
    costBreakdown: 'COMPOSIÇÃO DO CUSTO',
    perPart: 'POR PEÇA',
    filament: 'Filamento',
    energy: 'Energia',
    machineDepreciation: 'Depreciação de máquina',
    supportFactor: 'Fator de suporte',
    failureAndMargin: 'Falha & Margem',
    unitSubtotal: 'Preço unitário',
    partsSubtotal: (qty) => `Subtotal (${qty} peças)`,
    minOrderAdjustment: 'Ajuste de pedido mínimo',
    minOrderBadge: 'Pedido mínimo aplicado',
    copySummary: 'Copiar Resumo do Orçamento',
    copySummaryShort: 'Copiar Resumo',
    copiedSummary: 'Resumo Copiado',
    downloadStl: 'Baixar STL',
    exportJson: 'Exportar JSON',
    exportedJson: 'JSON Exportado',
    exportPdf: 'Exportar PDF',
    exportPdfShort: 'PDF',
    exportingPdf: 'Gerando…',
    exportedPdf: 'PDF Gerado',
  },
  advisor: {
    title: 'Consultor DFM com IA',
    badge: 'Consciente da Geometria',
    chips: [
      {
        id: 'car-mount',
        label: 'Suporte no painel do carro (sol/calor)',
        prompt: 'Suporte no painel do carro exposto ao sol direto e calor interno de até 80°C',
      },
      {
        id: 'load-bracket',
        label: 'Suporte mecânico sob carga',
        prompt: 'Suporte mecânico submetido a carga constante de cisalhamento e tração',
      },
      {
        id: 'indoor-decor',
        label: 'Item decorativo interno',
        prompt: 'Peça decorativa de uso interno com foco em acabamento superficial e baixa carga',
      },
    ],
    inputPlaceholder: 'Descreva o uso pretendido para esta peça...',
    inputAriaLabel: 'Descreva o uso pretendido para esta peça (até 280 caracteres)',
    analyzeButton: 'Analisar DFM',
    analyzingButton: 'Analisando…',
    suggestedSetup: 'CONFIGURAÇÃO SUGERIDA',
    infillUnit: 'infill',
    orientationLabel: 'Orientação:',
    applyButton: 'Aplicar Recomendação',
    appliedFeedback: 'Aplicado ao orçamento',
    manualFallbackNote: 'A calculadora manual continua 100% operacional.',
    emptyUseCaseError: 'Descreva como a peça será usada ou clique em um chip acima.',
    errorRateLimit: 'Cota gratuita da IA atingida no momento. Tente novamente em um minuto.',
    errorUnavailable: 'O consultor IA ainda não está configurado neste servidor.',
    errorTimeout: 'O consultor IA excedeu o tempo limite de 10 segundos. Tente novamente.',
    errorGeneric: 'Não foi possível consultar o Consultor DFM agora.',
    aiDisclaimer: 'Orientação DFM assistida por IA — não substitui engenharia estrutural.',
    visualDfmToggle: 'Incluir captura 3D (DFM Visual)',
    visualDfmPrivacyNote:
      'Opcional: envia um JPEG leve (<= 512×384) para a API externa de IA. Desligado por padrão para proteger arquivos privados.',
    visualDfmUnavailableNote:
      'Captura 3D indisponível sem WebGL — modo somente telemetria ativo.',
    offlineNotice:
      'Modo offline: geometria local, auto-orientação, orçamento paramétrico e PDF seguem ativos. O Consultor DFM requer internet.',
    visualFallbackHint:
      'O DFM Visual consome mais tokens e pode expirar em redes lentas. Tente novamente no modo somente texto (< 4 KB).',
    retryTextOnlyButton: 'Tentar em modo somente texto',
  },
  pdf: {
    documentTitle: 'STL Instant Quote — Proposta Técnica',
    subtitle: 'Estimativa paramétrica determinística gerada no navegador',
    generatedAt: 'Gerado em',
    partDetailsHeading: 'TELEMETRIA GEOMÉTRICA',
    partName: 'Peça',
    orientation: 'Orientação',
    scaleFactor: 'Fator de escala',
    dimensions: 'Dimensões (X x Y x Z)',
    volume: 'Volume',
    surfaceArea: 'Área superficial',
    overhangs: 'Overhangs (>45°)',
    bedContact: 'Contato na mesa',
    triangles: 'Triângulos',
    printSetupHeading: 'PARÂMETROS DE IMPRESSÃO',
    material: 'Material',
    infill: 'Preenchimento',
    layerHeight: 'Altura de camada',
    quantity: 'Quantidade',
    mass: 'Massa estimada',
    estTime: 'Tempo estimado',
    costBreakdownHeading: 'COMPOSIÇÃO DO CUSTO',
    itemColumn: 'Componente de Custo',
    perPartColumn: 'Por Peça',
    totalSummaryLabel: (qty) => (qty === 1 ? 'TOTAL ESTIMADO (1 PEÇA)' : `TOTAL ESTIMADO (${qty} PEÇAS)`),
    dfmHeading: 'OBSERVAÇÕES DO CONSULTOR DFM (IA)',
    dfmRecommendedSetup: 'Configuração sugerida',
    dfmOrientation: 'Dica de orientação',
    dfmWarnings: 'Alertas',
    disclaimer:
      'Estimativa paramétrica. Custo, massa e tempo finais podem variar conforme o fatiador, tipo de suporte e perfil da impressora.',
    snapshotCaption: 'Captura isométrica limpa do viewport (Corte Z e cotas ocultos)',
  },
  calibration: {
    title: 'Configurar custos',
    subtitle: 'Ajuste suas tarifas locais. Salvo no navegador e exportável como pricing.config.json.',
    close: 'Fechar gaveta de calibração',
    currencySection: 'Moeda de Exibição',
    currencyNote: 'Troca manual de moeda sem conversão cambial implícita.',
    machineSection: 'Impressora, Energia & Margem',
    materialsSection: 'Materiais de Filamento',
    wallThicknessMm: 'Espessura efetiva de parede (mm)',
    energyCostPerKwh: 'Custo de energia / kWh',
    printerPowerWatts: 'Potência da impressora (W)',
    machineDepreciationPerHour: 'Depreciação da máquina / h',
    failureRatePercent: 'Taxa de falha (%)',
    marginFactor: 'Fator de margem (×)',
    minOrderPrice: 'Pedido mínimo total',
    costPerKg: 'Custo / kg',
    densityGCm3: 'Densidade (g/cm³)',
    save: 'Salvar Calibração',
    savedToast: 'Calibração salva localmente',
    resetDefaults: 'Restaurar Padrões',
    downloadConfig: 'Baixar pricing.config.json',
    validationError: 'Revise os valores numéricos — todas as tarifas devem ser válidas e não negativas.',
  },
  formulaModal: {
    title: 'Como calculamos',
    subtitle: 'O orçamento usa as medidas da peça e os custos que você configurou.',
    close: 'Fechar fórmulas',
    geometryHeading: '1. Geometria & Overhangs (Z-up)',
    geometryBody:
      'Usamos o valor absoluto do volume assinado. Arestas abertas podem comprometer a estimativa. Faces com normal.z < -0,7071 (>45° da vertical) acima da mesa (z > minZ + 0,5 mm) contam como overhangs.',
    shellInfillHeading: '2. Volume Efetivo de Casca & Preenchimento',
    shellInfillFormula:
      'casca = min(volume, areaSuperficial × espessuraParede)\nefetivo = casca + max(0, volume - casca) × (infill% / 100)',
    supportHeading: '3. Fator Determinístico de Suportes',
    supportFormula:
      'Se overhang% > 15%: volSuporte = efetivo × min(0,35, (overhang% - 15) × 0,008)\nO breakdown isola o custo incremental de suporte sem contagem dupla.',
    timeCostHeading: '4. Massa, Tempo & Centavos Inteiros',
    timeCostFormula:
      'massa = (efetivo + volSuporte) × densidade\nhoras = ((efetivo + volSuporte) / vazaoCamada) × fatorComplexidade\nprecoUnit = round(custoUnit × (1 + taxaFalha) × fatorMargem)\ntotal = max(precoUnit × quantidade, pedidoMinimo)',
    disclaimerHeading: 'Aviso de Estimativa Paramétrica',
    disclaimerBody:
      'Estimativa aproximada sujeita a variações conforme fatiador, costuras, tipo de suporte e acelerações da impressora. Recomendações DFM da IA são consultivas e não substituem fatiamento nem engenharia estrutural.',
  },
  errors: {
    fileNotStl: 'Envie um arquivo .STL ou .3MF válido.',
    negativePart: 'O projeto contém volume negativo. Exporte um STL com os recortes aplicados.',
    extension: 'Extensão 3MF obrigatória incompatível. Exporte a malha em STL.',
    fileTooLarge: 'O arquivo excede o limite de 15 MB no navegador.',
    emptyFile: 'O arquivo 3D enviado está vazio.',
    zeroTriangles: 'Este modelo 3D contém 0 triângulos.',
    truncatedFile: 'Este arquivo 3D parece truncado ou incompleto.',
    invalidFormat: 'Arquivo .STL / .3MF corrompido ou formato não suportado.',
    sampleLoadFailed: 'Não foi possível carregar o arquivo STL de exemplo.',
  },
  footer: {
    disclaimer: 'Estimativa paramétrica. Custo e tempo finais podem variar conforme o fatiador.',
    github: 'GitHub',
    mitLicense: 'Licença MIT',
  },
  summaryTemplate: {
    header: 'STL Instant Quote — Estimativa Paramétrica',
    part: 'Peça',
    dimensions: 'Dimensões',
    volume: 'Volume',
    overhangs: 'Overhangs (>45°)',
    settings: 'Configuração',
    massAndTime: 'Massa / Tempo Est.',
    unitPrice: 'Preço Unitário',
    totalPrice: (qty) => (qty === 1 ? 'Total (1 peça)' : `Total (${qty} peças)`),
    minOrderNote: '(pedido mínimo aplicado)',
    disclaimer: 'Estimativa paramétrica — valor final sujeito ao fatiador.',
  },
};

export const MESSAGES: Record<UiLocale, Messages> = {
  en: EN_MESSAGES,
  pt: PT_MESSAGES,
};
