export type LogLevel = 'debug' | 'info' | 'warn' | 'error' | 'critical';

export interface LogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  service: string;
  message: string;
  durationMs: number | null;
  statusCode: number | null;
  userId: string | null;
  metadata: Record<string, unknown>;
  tags: string[];
}

export type AnomalyType =
  | 'TIMEOUT_SPIKE'
  | 'AUTH_FAILURE_BURST'
  | 'ERROR_RATE_SPIKE'
  | 'SUSPICIOUS_PATTERN'
  | 'LATENCY_DEGRADATION';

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

export interface AnalysisResult extends AnomalyReport {
  aiInsight: string;
}

export interface LogStats {
  total: number;
  byLevel: Record<string, number>;
  byService: Record<string, number>;
  recentErrorRate: number;
}

export interface LogFilter {
  level?: string;
  service?: string;
  from?: string;
  to?: string;
  search?: string;
  limit?: number;
}
