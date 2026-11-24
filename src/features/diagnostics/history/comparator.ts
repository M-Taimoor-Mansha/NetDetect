/**
 * NetDetect Historical Diagnostic Comparison Engine
 * Phase 2 Stage 2.5
 *
 * Compares two diagnostic runs:
 * - Only compares metrics genuinely present in both records.
 * - Flags missing or incomparable metrics explicitly.
 * - Respects measurement units and desired directionality.
 * - Never claims improvement or degradation on incomparable data.
 */

import type {
  ComparisonMetricDirection,
  HistoricalComparisonResult,
  HistoricalDiagnosticRecord,
  MetricDifference,
} from './types.ts';

function formatElapsed(baselineIso: string, currentIso: string): string {
  const d1 = new Date(baselineIso).getTime();
  const d2 = new Date(currentIso).getTime();
  const diffSec = Math.abs(Math.round((d2 - d1) / 1000));

  if (diffSec < 60) return `${diffSec} seconds`;
  const diffMin = Math.round(diffSec / 60);
  if (diffMin < 60) return `${diffMin} minute${diffMin === 1 ? '' : 's'}`;
  const diffHours = Math.round(diffMin / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? '' : 's'}`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? '' : 's'}`;
}

function evaluateMetricDifference(
  key: string,
  label: string,
  unit: string,
  baselineVal: number | null,
  currentVal: number | null,
  higherIsBetter: boolean,
  noiseThreshold: number,
  fractionDigits = 1
): MetricDifference {
  if (baselineVal === null || currentVal === null) {
    return {
      key,
      label,
      baselineValue: baselineVal,
      currentValue: currentVal,
      formattedBaseline: baselineVal !== null ? `${baselineVal.toFixed(fractionDigits)} ${unit}` : 'Unavailable',
      formattedCurrent: currentVal !== null ? `${currentVal.toFixed(fractionDigits)} ${unit}` : 'Unavailable',
      unit,
      numericDelta: null,
      percentChange: null,
      direction: 'incomparable',
      isDesirable: false,
      explanation: `Metric is not present in both test runs (${baselineVal === null ? 'earlier run' : 'later run'} lacked measurement).`,
    };
  }

  const numericDelta = currentVal - baselineVal;
  const absDelta = Math.abs(numericDelta);

  let percentChange: number | null = null;
  if (baselineVal !== 0) {
    percentChange = (numericDelta / baselineVal) * 100;
  }

  let direction: ComparisonMetricDirection = 'unchanged';
  let isDesirable = false;

  if (absDelta > noiseThreshold) {
    if (numericDelta > 0) {
      direction = higherIsBetter ? 'improved' : 'degraded';
      isDesirable = higherIsBetter;
    } else {
      direction = higherIsBetter ? 'degraded' : 'improved';
      isDesirable = !higherIsBetter;
    }
  }

  let explanation = 'Within statistical measurement variance.';
  if (direction === 'improved') {
    explanation = `${label} improved by ${absDelta.toFixed(fractionDigits)} ${unit}${percentChange !== null ? ` (${Math.abs(percentChange).toFixed(1)}%)` : ''}.`;
  } else if (direction === 'degraded') {
    explanation = `${label} degraded by ${absDelta.toFixed(fractionDigits)} ${unit}${percentChange !== null ? ` (${Math.abs(percentChange).toFixed(1)}%)` : ''}.`;
  }

  return {
    key,
    label,
    baselineValue: baselineVal,
    currentValue: currentVal,
    formattedBaseline: `${baselineVal.toFixed(fractionDigits)} ${unit}`,
    formattedCurrent: `${currentVal.toFixed(fractionDigits)} ${unit}`,
    unit,
    numericDelta,
    percentChange,
    direction,
    isDesirable,
    explanation,
  };
}

/**
 * Compares two historical diagnostic records.
 *
 * Baseline is typically the earlier run; current is the later run.
 */
export function compareDiagnosticRecords(
  baseline: HistoricalDiagnosticRecord,
  current: HistoricalDiagnosticRecord
): HistoricalComparisonResult {
  const elapsedBetween = formatElapsed(baseline.timestamp, current.timestamp);

  const metrics: MetricDifference[] = [
    // 1. Download Speed (higher is better, threshold: 1.0 Mbps)
    evaluateMetricDifference(
      'downloadMbps',
      'Download Speed',
      'Mbps',
      baseline.metrics.downloadMbps,
      current.metrics.downloadMbps,
      true,
      1.0,
      1
    ),
    // 2. Upload Speed (higher is better, threshold: 0.5 Mbps)
    evaluateMetricDifference(
      'uploadMbps',
      'Upload Speed',
      'Mbps',
      baseline.metrics.uploadMbps,
      current.metrics.uploadMbps,
      true,
      0.5,
      1
    ),
    // 3. HTTP RTT (lower is better, threshold: 3.0 ms)
    evaluateMetricDifference(
      'httpRttMs',
      'HTTP Origin Latency',
      'ms',
      baseline.metrics.httpRttMs,
      current.metrics.httpRttMs,
      false,
      3.0,
      0
    ),
    // 4. WebRTC RTT (lower is better, threshold: 2.0 ms)
    evaluateMetricDifference(
      'webrtcRttMs',
      'WebRTC DataChannel RTT',
      'ms',
      baseline.metrics.webrtcRttMs,
      current.metrics.webrtcRttMs,
      false,
      2.0,
      1
    ),
    // 5. Downlink Jitter (lower is better, threshold: 0.5 ms)
    evaluateMetricDifference(
      'downlinkJitterMs',
      'Downlink Jitter',
      'ms',
      baseline.metrics.downlinkJitterMs,
      current.metrics.downlinkJitterMs,
      false,
      0.5,
      2
    ),
    // 6. Downlink Packet Loss (lower is better, threshold: 0.2%)
    evaluateMetricDifference(
      'downlinkLossPercent',
      'Downlink Packet Loss',
      '%',
      baseline.metrics.downlinkLossPercent,
      current.metrics.downlinkLossPercent,
      false,
      0.2,
      1
    ),
    // 7. Gaming Readiness Score (higher is better, threshold: 3 points)
    evaluateMetricDifference(
      'gamingScore',
      'Gaming Readiness Score',
      'pts',
      baseline.readiness.gamingScore,
      current.readiness.gamingScore,
      true,
      3.0,
      0
    ),
    // 8. Video Conferencing Score (higher is better, threshold: 3 points)
    evaluateMetricDifference(
      'videoScore',
      'Video Conferencing Score',
      'pts',
      baseline.readiness.videoScore,
      current.readiness.videoScore,
      true,
      3.0,
      0
    ),
  ];

  // Derive high-level summary
  let improvedCount = 0;
  let degradedCount = 0;

  for (const m of metrics) {
    if (m.direction === 'improved') improvedCount++;
    if (m.direction === 'degraded') degradedCount++;
  }

  let summary = 'Network performance remained broadly consistent between the two test runs.';
  if (improvedCount > degradedCount + 1) {
    summary = `Network performance showed notable improvement across ${improvedCount} evaluated metrics compared to the earlier test.`;
  } else if (degradedCount > improvedCount + 1) {
    summary = `Network performance showed degradation across ${degradedCount} evaluated metrics compared to the earlier test.`;
  }

  return {
    baselineRecord: baseline,
    currentRecord: current,
    elapsedBetween,
    metrics,
    summary,
  };
}

