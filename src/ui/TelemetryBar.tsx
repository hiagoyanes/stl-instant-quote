import { BUILD_PLATE_MM, type GeometryMetrics } from '../core/geometry';
import type { Messages } from '../i18n/messages';

interface TelemetryBarProps {
  metrics: GeometryMetrics | null;
  messages: Messages;
}

export function TelemetryBar({ metrics, messages }: TelemetryBarProps) {
  const dimsText = metrics
    ? `${metrics.dimensionsMm.x.toFixed(1)} × ${metrics.dimensionsMm.y.toFixed(1)} × ${metrics.dimensionsMm.z.toFixed(1)} mm`
    : '—';
  const dimsCompact = metrics
    ? `${metrics.dimensionsMm.x.toFixed(1)}×${metrics.dimensionsMm.y.toFixed(1)}×${metrics.dimensionsMm.z.toFixed(1)}`
    : '—';
  const volText = metrics ? `${metrics.volumeCm3.toFixed(1)} cm³` : '—';
  const areaText = metrics ? `${metrics.surfaceAreaCm2.toFixed(1)} cm²` : '—';
  const overhangText = metrics ? `${metrics.overhangAreaPercent.toFixed(1)}%` : '—';
  const contactText = metrics ? `${metrics.contactAreaCm2.toFixed(1)} cm²` : '—';
  const hasHighOverhang = metrics !== null && metrics.overhangAreaPercent > 15;

  return (
    <section
      aria-label="Geometry telemetry"
      className="rounded-[8px] border border-[#E2E8F0] bg-white px-4 py-3.5"
    >
      {/* Desktop 6-column telemetry strip (Dimensions spans 2 cols to avoid truncation) */}
      <dl className="hidden xl:grid xl:grid-cols-6 gap-3">
        <div className="min-w-0 lg:col-span-2">
          <dt className="text-xs text-[#475569]">{messages.telemetry.dimensions}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#0F172A] font-mono-num">
            {dimsText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-[#475569]">{messages.telemetry.volume}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#0F172A] font-mono-num">{volText}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-[#475569]">{messages.telemetry.surfaceArea}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#0F172A] font-mono-num">{areaText}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-[#475569]">{messages.telemetry.overhangs}</dt>
          <dd
            className={`mt-1 text-sm font-semibold font-mono-num ${
              hasHighOverhang ? 'text-[#C2410C]' : 'text-[#0F172A]'
            }`}
          >
            {overhangText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-[#475569]">{messages.telemetry.bedContact}</dt>
          <dd className="mt-1 text-sm font-semibold text-[#0F172A] font-mono-num">{contactText}</dd>
        </div>
      </dl>

      {/* Mobile 3x2 telemetry grid matching V2 mobile reference */}
      <dl className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-3 xl:hidden">
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.dimensionsShort}</dt>
          <dd className="mt-0.5 text-[11px] sm:text-sm font-semibold text-[#0F172A] font-mono-num">
            {dimsCompact}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.volume}</dt>
          <dd className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0F172A] font-mono-num">
            {volText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.surfaceArea}</dt>
          <dd className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0F172A] font-mono-num">
            {areaText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.overhangs}</dt>
          <dd
            className={`mt-0.5 text-xs sm:text-sm font-semibold font-mono-num ${
              hasHighOverhang ? 'text-[#C2410C]' : 'text-[#0F172A]'
            }`}
          >
            {overhangText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.bedContact}</dt>
          <dd className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0F172A] font-mono-num">
            {contactText}
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-[11px] text-[#475569]">{messages.telemetry.buildPlate}</dt>
          <dd className="mt-0.5 text-xs sm:text-sm font-semibold text-[#0F172A] font-mono-num">
            {BUILD_PLATE_MM.x} × {BUILD_PLATE_MM.y} mm
          </dd>
        </div>
      </dl>
      {metrics && <p className="mt-2 text-xs text-[#475569]">
        {messages.viewer.meshStatus(metrics.openEdges)}
        {metrics.invertedNormals && ` · ${messages.viewer.inverted}`}
      </p>}
    </section>
  );
}
