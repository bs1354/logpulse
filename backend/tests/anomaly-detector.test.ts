import type { LogEntry } from '../src/models/log-entry.model';
import {
  analyze,
  AnomalyType,
} from '../src/services/anomaly-detector.service';

function baseEntry(overrides: Partial<LogEntry>): LogEntry {
  return {
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    level: 'info',
    service: 'test-svc',
    message: 'ok',
    durationMs: null,
    statusCode: null,
    userId: null,
    metadata: {},
    tags: [],
    ...overrides,
  };
}

describe('anomaly-detector', () => {
  it('detects TIMEOUT_SPIKE when 6 slow ops (>5s) occur in a 5-minute window', () => {
    const t0 = new Date('2026-01-15T12:00:00.000Z').getTime();
    const svc = 'payment-timeout';
    const entries: LogEntry[] = [];
    for (let i = 0; i < 6; i++) {
      entries.push(
        baseEntry({
          timestamp: new Date(t0 + i * 40 * 1000).toISOString(),
          service: svc,
          level: 'error',
          durationMs: 6000,
          message: 'SQL query timeout',
        })
      );
    }
    const report = analyze(entries);
    expect(
      report.anomalies.some((a) => a.type === AnomalyType.TIMEOUT_SPIKE)
    ).toBe(true);
  });

  it('detects AUTH_FAILURE_BURST when 11 unauthorized errors in under 10 minutes', () => {
    const t0 = new Date('2026-01-15T14:00:00.000Z').getTime();
    const entries: LogEntry[] = [];
    for (let i = 0; i < 11; i++) {
      entries.push(
        baseEntry({
          timestamp: new Date(t0 + i * 48 * 1000).toISOString(),
          service: 'auth-service',
          level: 'error',
          message: 'unauthorized',
        })
      );
    }
    const report = analyze(entries);
    expect(
      report.anomalies.some((a) => a.type === AnomalyType.AUTH_FAILURE_BURST)
    ).toBe(true);
  });

  it('detects ERROR_RATE_SPIKE when error rate exceeds 25% in a 5-minute window', () => {
    const t0 = new Date('2026-01-15T16:00:00.000Z').getTime();
    const svc = 'api-gateway';
    const entries: LogEntry[] = [];
    for (let i = 0; i < 20; i++) {
      const isErr = i < 6;
      entries.push(
        baseEntry({
          timestamp: new Date(t0 + i * 15 * 1000).toISOString(),
          service: svc,
          level: isErr ? 'error' : 'info',
          message: isErr ? 'boom' : 'ok',
        })
      );
    }
    const report = analyze(entries);
    expect(
      report.anomalies.some((a) => a.type === AnomalyType.ERROR_RATE_SPIKE)
    ).toBe(true);
  });

  it('has riskScore 0 when there are no anomalies', () => {
    const entries: LogEntry[] = [
      baseEntry({
        timestamp: '2026-01-15T10:00:00.000Z',
        level: 'info',
        message: 'healthy',
      }),
    ];
    const report = analyze(entries);
    expect(report.anomalies.length).toBe(0);
    expect(report.riskScore).toBe(0);
  });

  it('has riskScore > 50 when there are 3+ high-severity anomalies', () => {
    const entries: LogEntry[] = [];
    const t0 = new Date('2026-01-15T18:00:00.000Z').getTime();
    const addTimeoutBurst = (service: string): void => {
      for (let i = 0; i < 9; i++) {
        entries.push(
          baseEntry({
            timestamp: new Date(t0 + i * 30 * 1000).toISOString(),
            service,
            level: 'error',
            durationMs: 6000,
            message: 'slow',
          })
        );
      }
    };
    addTimeoutBurst('svc-a');
    addTimeoutBurst('svc-b');
    addTimeoutBurst('svc-c');
    const report = analyze(entries);
    const highs = report.anomalies.filter((a) => a.severity === 'high');
    expect(highs.length).toBeGreaterThanOrEqual(3);
    expect(report.riskScore).toBeGreaterThan(50);
  });
});
