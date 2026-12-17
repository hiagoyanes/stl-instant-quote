import type { GeometryMetrics } from '../core/geometry';
import { formatCurrency, type QuoteParams } from '../core/pricing';
import type { RecommendResponse } from '../core/schemas';
import type { Messages } from '../i18n/messages';
import type { OrientationId } from './auto-orient';
import { formatDurationHours, type DisplayQuoteBreakdown } from './quote-breakdown';

export interface QuotePdfInput {
  partName: string;
  orientation: OrientationId | 'manual';
  scaleFactor: number;
  metrics: GeometryMetrics;
  params: QuoteParams;
  display: DisplayQuoteBreakdown;
  recommendation: RecommendResponse | null;
  snapshotDataUrl: string | null;
  messages: Messages;
  generatedAt?: Date;
}

/**
 * Sanitizes text for jsPDF built-in Helvetica (WinAnsi / Latin-1).
 * Preserves PT-BR diacritics (á, ã, ç, é, ó, etc.) and degree symbol (°),
 * while safely converting Unicode symbols that Helvetica cannot render cleanly.
 */
export function sanitizePdfText(raw: string): string {
  const replaced = raw
    .replace(/\u26A0\uFE0F?/g, '[!]') // ⚠ / ⚠️
    .replace(/\u2192/g, '->') // →
    .replace(/\u2190/g, '<-') // ←
    .replace(/\u2265/g, '>=') // ≥
    .replace(/\u2264/g, '<=') // ≤
    .replace(/\u00D7/g, 'x') // ×
    .replace(/\u00F7/g, '/') // ÷
    .replace(/\u00B7/g, '|') // ·
    .replace(/\u2022/g, '-') // •
    .replace(/[\u2014\u2013]/g, '-') // — / –
    .replace(/\u2026/g, '...') // …
    .replace(/[\u201C\u201D]/g, '"') // “ ”
    .replace(/[\u2018\u2019]/g, "'"); // ‘ ’

  // Strip any remaining code points outside printable Latin-1 (<= 0xFF)
  let out = '';
  for (let i = 0; i < replaced.length; i++) {
    const code = replaced.charCodeAt(i);
    if (code === 10 || code === 13 || (code >= 32 && code <= 255)) {
      out += replaced[i];
    }
  }
  return out;
}

export function buildPdfFilename(partName: string, date: Date = new Date()): string {
  const slug =
    partName
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 48) || 'part';

  const yyyy = date.getFullYear();
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  return `stl-quote-${slug}-${yyyy}-${mm}-${dd}.pdf`;
}

export interface PdfLineRow {
  label: string;
  value: string;
  accent?: boolean;
}

export interface PreparedQuotePdfData {
  filename: string;
  title: string;
  subtitle: string;
  generatedLabel: string;
  telemetryRows: PdfLineRow[];
  setupCells: PdfLineRow[];
  breakdownRows: PdfLineRow[];
  totalLabel: string;
  totalValue: string;
  minOrderBadge: string | null;
  dfmSection: {
    heading: string;
    setupLine: string;
    orientationLine: string;
    rationale: string;
    warnings: string[];
  } | null;
  disclaimer: string;
  snapshotCaption: string;
}

/**
 * Pure data preparation helper (unit-tested in Vitest without needing a DOM or canvas).
 */
export function prepareQuotePdfData(input: QuotePdfInput): PreparedQuotePdfData {
  const {
    partName,
    orientation,
    scaleFactor,
    metrics,
    params,
    display,
    recommendation,
    messages,
    generatedAt = new Date(),
  } = input;

  const { actual } = display;
  const currency = actual.currency;
  const pdf = messages.pdf;
  const q = messages.quote;

  const dateStamp = `${generatedAt.getFullYear()}-${String(generatedAt.getMonth() + 1).padStart(2, '0')}-${String(generatedAt.getDate()).padStart(2, '0')} ${String(generatedAt.getHours()).padStart(2, '0')}:${String(generatedAt.getMinutes()).padStart(2, '0')}`;

  const telemetryRows: PdfLineRow[] = [
    { label: sanitizePdfText(pdf.partName), value: sanitizePdfText(partName) },
    {
      label: sanitizePdfText(pdf.orientation),
      value: sanitizePdfText(messages.autoOrient.orientationNames[orientation]),
    },
    {
      label: sanitizePdfText(pdf.dimensions),
      value: sanitizePdfText(
        `${metrics.dimensionsMm.x.toFixed(1)} x ${metrics.dimensionsMm.y.toFixed(1)} x ${metrics.dimensionsMm.z.toFixed(1)} mm`,
      ),
    },
    { label: sanitizePdfText(pdf.volume), value: sanitizePdfText(`${metrics.volumeCm3.toFixed(1)} cm³`) },
    {
      label: sanitizePdfText(pdf.surfaceArea),
      value: sanitizePdfText(`${metrics.surfaceAreaCm2.toFixed(1)} cm²`),
    },
    {
      label: sanitizePdfText(pdf.overhangs),
      value: sanitizePdfText(`${metrics.overhangAreaPercent.toFixed(1)}%`),
      accent: metrics.overhangAreaPercent > 15,
    },
    {
      label: sanitizePdfText(pdf.bedContact),
      value: sanitizePdfText(`${metrics.contactAreaCm2.toFixed(1)} cm²`),
    },
    {
      label: sanitizePdfText(pdf.triangles),
      value: sanitizePdfText(metrics.triangleCount.toLocaleString('en-US')),
    },
  ];

  if (scaleFactor !== 1) {
    telemetryRows.splice(2, 0, {
      label: sanitizePdfText(pdf.scaleFactor),
      value: sanitizePdfText(`x${scaleFactor}`),
    });
  }

  const setupCells: PdfLineRow[] = [
    { label: sanitizePdfText(pdf.material), value: sanitizePdfText(params.material) },
    { label: sanitizePdfText(pdf.infill), value: `${params.infillPercent}%` },
    { label: sanitizePdfText(pdf.layerHeight), value: `${params.layerHeightMm.toFixed(2)} mm` },
    {
      label: sanitizePdfText(pdf.quantity),
      value: display.quantity > 1 ? sanitizePdfText(q.batch(display.quantity, display.capacity)) : '1',
    },
    { label: sanitizePdfText(pdf.mass), value: `${actual.massGrams.toFixed(1)} g` },
    { label: sanitizePdfText(pdf.estTime), value: formatDurationHours(actual.printTimeHours) },
  ];

  const breakdownRows: PdfLineRow[] = [
    { label: sanitizePdfText(q.filament), value: formatCurrency(display.filamentCents, currency) },
    { label: sanitizePdfText(q.energy), value: formatCurrency(display.energyCents, currency) },
    {
      label: sanitizePdfText(q.machineDepreciation),
      value: formatCurrency(display.depreciationCents, currency),
    },
    {
      label: sanitizePdfText(q.supportFactor),
      value: formatCurrency(display.supportFactorCents, currency),
      accent: display.supportFactorCents > 0,
    },
    {
      label: sanitizePdfText(q.failureAndMargin),
      value: formatCurrency(display.failureAndMarginCents, currency),
    },
  ];

  if (display.quantity > 1) {
    breakdownRows.push({
      label: sanitizePdfText(q.partsSubtotal(display.quantity)),
      value: formatCurrency(display.rawTotalCents, currency),
    });
  }
  if (actual.minOrderApplied && display.minOrderAdjustmentCents > 0) {
    breakdownRows.push({
      label: sanitizePdfText(q.minOrderAdjustment),
      value: `+${formatCurrency(display.minOrderAdjustmentCents, currency)}`,
      accent: true,
    });
  }

  const dfmSection = recommendation
    ? {
        heading: sanitizePdfText(pdf.dfmHeading),
        setupLine: sanitizePdfText(
          `${pdf.dfmRecommendedSetup}: ${recommendation.material} | ${recommendation.infillPercent}% | ${recommendation.layerHeightMm.toFixed(2)} mm`,
        ),
        orientationLine: sanitizePdfText(
          `${pdf.dfmOrientation}: ${recommendation.printOrientationTip}`,
        ),
        rationale: sanitizePdfText(recommendation.rationale),
        warnings: recommendation.dfmWarnings.map((w) => sanitizePdfText(`[!] ${w}`)),
      }
    : null;

  return {
    filename: buildPdfFilename(partName, generatedAt),
    title: sanitizePdfText(pdf.documentTitle),
    subtitle: sanitizePdfText(pdf.subtitle),
    generatedLabel: sanitizePdfText(`${pdf.generatedAt}: ${dateStamp}`),
    telemetryRows,
    setupCells,
    breakdownRows,
    totalLabel: sanitizePdfText(pdf.totalSummaryLabel(display.quantity)),
    totalValue: sanitizePdfText(`${formatCurrency(actual.totalPriceCents, currency)} ${currency}`),
    minOrderBadge: actual.minOrderApplied ? sanitizePdfText(q.minOrderBadge) : null,
    dfmSection,
    disclaimer: sanitizePdfText(pdf.disclaimer),
    snapshotCaption: sanitizePdfText(pdf.snapshotCaption),
  };
}

/**
 * Generates and downloads an A4 technical PDF proposal 100% client-side.
 * Uses dynamic `import('jspdf')` so 0 KB of jsPDF is shipped in the initial app bundle.
 */
export async function exportQuotePdf(input: QuotePdfInput): Promise<void> {
  const [{ jsPDF }, data] = await Promise.all([
    import('jspdf'),
    Promise.resolve(prepareQuotePdfData(input)),
  ]);

  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = 210;
  const margin = 15;
  const contentWidth = pageWidth - margin * 2; // 180 mm

  // Top brand accent strip
  doc.setFillColor(194, 65, 12); // #C2410C
  doc.rect(0, 0, pageWidth, 4, 'F');

  let y = 14;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.setTextColor(15, 23, 42); // #0F172A
  doc.text(data.title, margin, y);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105); // #475569
  doc.text(data.subtitle, margin, y + 5);
  doc.text(data.generatedLabel, pageWidth - margin, y, { align: 'right' });

  y += 9;
  doc.setDrawColor(226, 232, 240); // #E2E8F0
  doc.setLineWidth(0.3);
  doc.line(margin, y, pageWidth - margin, y);
  y += 6;

  // Top two-column block: Clean 3D Snapshot (left) + Geometry Telemetry (right)
  const leftColWidth = 84;
  const rightColX = margin + leftColWidth + 8;
  const rightColWidth = contentWidth - leftColWidth - 8;
  const snapshotHeight = 58;

  // Snapshot card
  doc.setFillColor(241, 245, 249); // #F1F5F9
  doc.setDrawColor(226, 232, 240);
  doc.roundedRect(margin, y, leftColWidth, snapshotHeight, 2, 2, 'FD');

  if (input.snapshotDataUrl && input.snapshotDataUrl.startsWith('data:image/jpeg;base64,')) {
    try {
      doc.addImage(
        input.snapshotDataUrl,
        'JPEG',
        margin + 1.5,
        y + 1.5,
        leftColWidth - 3,
        snapshotHeight - 3,
        undefined,
        'MEDIUM',
      );
    } catch {
      // If image embed fails, keep clean CAD placeholder box
    }
  }

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.2);
  doc.setTextColor(100, 116, 139);
  doc.text(data.snapshotCaption, margin, y + snapshotHeight + 4, { maxWidth: leftColWidth });

  // Right column: Geometry Telemetry
  let ty = y + 3;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(sanitizePdfText(input.messages.pdf.partDetailsHeading), rightColX, ty);
  ty += 5;

  for (const row of data.telemetryRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.2);
    doc.setTextColor(71, 85, 105);
    doc.text(row.label, rightColX, ty);

    doc.setFont('courier', 'bold');
    doc.setFontSize(8.2);
    if (row.accent) {
      doc.setTextColor(194, 65, 12);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    doc.text(row.value, rightColX + rightColWidth, ty, { align: 'right' });
    ty += 6.2;
  }

  y = Math.max(y + snapshotHeight + 11, ty + 4);

  // Section 2: Print Parameters (3x2 grid)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(sanitizePdfText(input.messages.pdf.printSetupHeading), margin, y);
  y += 4;

  const cellGap = 4;
  const cellW = (contentWidth - cellGap * 2) / 3;
  const cellH = 14;
  data.setupCells.forEach((cell, idx) => {
    const col = idx % 3;
    const rowIdx = Math.floor(idx / 3);
    const cx = margin + col * (cellW + cellGap);
    const cy = y + rowIdx * (cellH + 3);

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(cx, cy, cellW, cellH, 1.5, 1.5, 'FD');

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(cell.label, cx + 3, cy + 5);

    doc.setFont('courier', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(15, 23, 42);
    const textWidth = doc.getTextWidth(cell.value);
    if (textWidth > cellW - 6) doc.setFontSize(9.5 * (cellW - 6) / textWidth);
    doc.text(cell.value, cx + 3, cy + 11);
  });

  y += cellH * 2 + 12;

  // Section 3: Reconciled Cost Breakdown
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(sanitizePdfText(input.messages.pdf.costBreakdownHeading), margin, y);
  doc.text(sanitizePdfText(input.messages.pdf.perPartColumn), pageWidth - margin, y, {
    align: 'right',
  });
  y += 3;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, y, pageWidth - margin, y);
  y += 5.5;

  for (const row of data.breakdownRows) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    doc.text(row.label, margin, y);

    doc.setFont('courier', 'bold');
    doc.setFontSize(9);
    if (row.accent) {
      doc.setTextColor(194, 65, 12);
    } else {
      doc.setTextColor(15, 23, 42);
    }
    doc.text(row.value, pageWidth - margin, y, { align: 'right' });
    y += 6.2;
  }

  y += 2;
  // Highlighted Total Estimate box
  doc.setFillColor(255, 247, 237); // #FFF7ED
  doc.setDrawColor(254, 215, 170); // #FED7AA
  doc.roundedRect(margin, y, contentWidth, 16, 2, 2, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(15, 23, 42);
  doc.text(data.totalLabel, margin + 4, y + 7.5);
  if (data.minOrderBadge) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(194, 65, 12);
    doc.text(data.minOrderBadge, margin + 4, y + 12.5);
  }

  doc.setFont('courier', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(194, 65, 12);
  doc.text(data.totalValue, pageWidth - margin - 4, y + 10.5, { align: 'right' });
  y += 23;

  // Optional Section 4: AI DFM Notes (when present)
  if (data.dfmSection) {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(191, 219, 254); // #BFDBFE
    const linesToPrint: string[] = [
      data.dfmSection.setupLine,
      ...doc.splitTextToSize(data.dfmSection.orientationLine, contentWidth - 8),
      ...doc.splitTextToSize(data.dfmSection.rationale, contentWidth - 8),
      ...data.dfmSection.warnings.flatMap((w) => doc.splitTextToSize(w, contentWidth - 8)),
    ];
    const boxHeight = Math.min(62, 11 + linesToPrint.length * 4.5);

    if (y + boxHeight > 274) {
      doc.addPage();
      y = 18;
    }

    doc.roundedRect(margin, y, contentWidth, boxHeight, 2, 2, 'FD');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.2);
    doc.setTextColor(29, 78, 216); // #1D4ED8
    doc.text(data.dfmSection.heading, margin + 4, y + 5.5);

    let dy = y + 10.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(15, 23, 42);
    for (const line of linesToPrint) {
      if (dy > y + boxHeight - 2.5) break;
      if (line.startsWith('[!]')) {
        doc.setTextColor(180, 83, 9);
      } else {
        doc.setTextColor(15, 23, 42);
      }
      doc.text(line, margin + 4, dy);
      dy += 4.4;
    }
    y += boxHeight + 6;
  }

  // Footer disclaimer
  const footerY = 282;
  doc.setDrawColor(226, 232, 240);
  doc.line(margin, footerY - 4, pageWidth - margin, footerY - 4);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(data.disclaimer, margin, footerY, { maxWidth: contentWidth });

  doc.save(data.filename);
}
