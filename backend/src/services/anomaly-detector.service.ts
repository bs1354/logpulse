import type { LogEntry } from '../models/log-entry.model';

export enum AnomalyType {
  TIMEOUT_SPIKE = 'TIMEOUT_SPIKE',
  AUTH_FAILURE_BURST = 'AUTH_FAILURE_BURST',
  ERROR_RATE_SPIKE = 'ERROR_RATE_SPIKE',
  SUSPICIOUS_PATTERN = 'SUSPICIOUS_PATTERN',
  LATENCY_DEGRADATION = 'LATENCY_DEGRADATION',
}

export interface Anomaly {
  type: AnomalyType;
  severity: 'low' | 'medium' | 'high' | 'critical';
  message: string;
  affectedService: string;
  count: number;
  windowMinutes: number;
}

export interface AnomalyReport {
  generatedAt: string;
  anomalies: Anomaly[];
  summary: string;
  riskScore: number;
}

function parseTs(iso: string): number {
  return Date.parse(iso);
}

function maxInSlidingWindow(
  times: number[],
  windowMs: number
): number {
  if (times.length === 0) return 0;
  let maxCount = 0;
  for (let i = 0; i < times.length; i++) {
    const start = times[i]!;
    const end = start + windowMs;
    let c = 0;
    for (let j = i; j < times.length && times[j]! <= end; j++) {
      c++;
    }
    if (c > maxCount) maxCount = c;
  }
  return maxCount;
}

function maxTimeoutsInFiveMinuteWindows(sorted: LogEntry[], windowMs: number): number {
  const times = sorted.map((e) => parseTs(e.timestamp));
  let max = 0;
  for (let i = 0; i < sorted.length; i++) {
    const start = times[i]!;
    const end = start + windowMs;
    let c = 0;
    for (let j = i; j < sorted.length && times[j]! <= end; j++) {
      const d = sorted[j]!.durationMs;
      if (d !== null && d > 5000) c++;
    }
    if (c > max) max = c;
  }
  return max;
}

function p95(values: number[]): number | null {
  if (values.length === 0) return null;
  const s = [...values].sort((a, b) => a - b);
  const idx = Math.ceil(0.95 * s.length) - 1;
  return s[Math.max(0, idx)] ?? null;
}

const severityWeight: Record<Anomaly['severity'], number> = {
  low: 8,
  medium: 18,
  high: 32,
  critical: 48,
};

function computeRiskScore(anomalies: Anomaly[]): number {
  let raw = 0;
  for (const a of anomalies) {
    raw += severityWeight[a.severity] + Math.min(20, a.count);
  }
  return Math.min(100, Math.round(raw));
}

function buildSummary(anomalies: Anomaly[]): string {
  if (anomalies.length === 0) {
    return 'No anomalies detected in the analyzed log window.';
  }
  const ordered = [...anomalies].sort((a, b) => {
    const rank: Record<Anomaly['severity'], number> = {
      critical: 4,
      high: 3,
      medium: 2,
      low: 1,
    };
    return rank[b.severity] - rank[a.severity];
  });
  const top = ordered.slice(0, 3);
  const parts = top.map(
    (a) =>
      `${a.type.replace(/_/g, ' ')} on ${a.affectedService}: ${a.message}`
  );
  return `Primary concerns: ${parts.join(' | ')}. Review affected services and correlate with deploys or dependency health.`;
}

function runAnalyze(entries: LogEntry[]): AnomalyReport {
  const generatedAt = new Date().toISOString();
  const anomalies: Anomaly[] = [];

  const byService = new Map<string, LogEntry[]>();
  for (const e of entries) {
    const list = byService.get(e.service) ?? [];
    list.push(e);
    byService.set(e.service, list);
  }

  const FIVE_MS = 5 * 60 * 1000;
  const TEN_MS = 10 * 60 * 1000;
  const FIFTEEN_MS = 15 * 60 * 1000;

  for (const [service, svcEntries] of byService) {
    const sorted = [...svcEntries].sort(
      (a, b) => parseTs(a.timestamp) - parseTs(b.timestamp)
    );
    const times = sorted.map((e) => parseTs(e.timestamp));

    const timeoutMax = maxTimeoutsInFiveMinuteWindows(sorted, FIVE_MS);
    if (timeoutMax > 5) {
      anomalies.push({
        type: AnomalyType.TIMEOUT_SPIKE,
        severity: timeoutMax > 12 ? 'critical' : timeoutMax > 8 ? 'high' : 'medium',
        message: `More than 5 slow operations (durationMs > 5000) observed within a 5-minute window.`,
        affectedService: service,
        count: timeoutMax,
        windowMinutes: 5,
      });
    }

    let worstSpike: { rate: number; err: number; total: number } | null = null;
    for (let i = 0; i < sorted.length; i++) {
      const start = times[i]!;
      const end = start + FIVE_MS;
      let total = 0;
      let err = 0;
      for (let j = i; j < sorted.length && times[j]! <= end; j++) {
        total++;
        const lv = sorted[j]!.level;
        if (lv === 'error' || lv === 'critical') err++;
      }
      if (total >= 4) {
        const rate = err / total;
        if (rate > 0.25) {
          if (!worstSpike || rate > worstSpike.rate) {
            worstSpike = { rate, err, total };
          }
        }
      }
    }
    if (worstSpike) {
      anomalies.push({
        type: AnomalyType.ERROR_RATE_SPIKE,
        severity:
          worstSpike.rate > 0.5
            ? 'critical'
            : worstSpike.rate > 0.35
              ? 'high'
              : 'medium',
        message: `Error/critical rate exceeded 25% in a 5-minute window (${(worstSpike.rate * 100).toFixed(0)}%).`,
        affectedService: service,
        count: worstSpike.err,
        windowMinutes: 5,
      });
    }

    const withDuration = sorted
      .filter((e) => e.durationMs !== null)
      .sort((a, b) => parseTs(b.timestamp) - parseTs(a.timestamp))
      .slice(0, 100);
    const durs = withDuration.map((e) => e.durationMs as number);
    const p = p95(durs);
    if (p !== null && p > 3000) {
      anomalies.push({
        type: AnomalyType.LATENCY_DEGRADATION,
        severity: p > 8000 ? 'critical' : p > 5000 ? 'high' : 'medium',
        message: `p95 latency ${Math.round(p)}ms exceeds 3000ms on the last ${durs.length} entries with duration.`,
        affectedService: service,
        count: durs.length,
        windowMinutes: 0,
      });
    }
  }

  const authSorted = [...entries]
    .filter((e) => {
      if (e.level !== 'error' && e.level !== 'critical') return false;
      const m = e.message.toLowerCase();
      return m.includes('auth') || m.includes('unauthorized');
    })
    .sort((a, b) => parseTs(a.timestamp) - parseTs(b.timestamp));
  const authTimes = authSorted.map((e) => parseTs(e.timestamp));
  const authMax = maxInSlidingWindow(authTimes, TEN_MS);
  if (authMax > 10) {
    anomalies.push({
      type: AnomalyType.AUTH_FAILURE_BURST,
      severity: authMax > 25 ? 'critical' : authMax > 18 ? 'high' : 'medium',
      message: `More than 10 auth-related failures in a 10-minute window.`,
      affectedService: 'multiple',
      count: authMax,
      windowMinutes: 10,
    });
  }

  const criticalByUser = new Map<string, LogEntry[]>();
  for (const e of entries) {
    if (e.level !== 'critical' || !e.userId) continue;
    const list = criticalByUser.get(e.userId) ?? [];
    list.push(e);
    criticalByUser.set(e.userId, list);
  }
  for (const [userId, list] of criticalByUser) {
    const timesU = list
      .map((e) => parseTs(e.timestamp))
      .sort((a, b) => a - b);
    const maxCrit = maxInSlidingWindow(timesU, FIFTEEN_MS);
    if (maxCrit > 3) {
      const svc = list[0]?.service ?? 'unknown';
      anomalies.push({
        type: AnomalyType.SUSPICIOUS_PATTERN,
        severity: maxCrit > 8 ? 'critical' : maxCrit > 5 ? 'high' : 'medium',
        message: `User ${userId} triggered more than 3 critical logs within 15 minutes.`,
        affectedService: svc,
        count: maxCrit,
        windowMinutes: 15,
      });
    }
  }

  const riskScore = computeRiskScore(anomalies);
  const summary = buildSummary(anomalies);

  return {
    generatedAt,
    anomalies,
    summary,
    riskScore,
  };
}

export class AnomalyDetectorService {
  analyze(entries: LogEntry[]): AnomalyReport {
    return runAnalyze(entries);
  }
}

export const anomalyDetectorService = new AnomalyDetectorService();

export function analyze(entries: LogEntry[]): AnomalyReport {
  return anomalyDetectorService.analyze(entries);
}
