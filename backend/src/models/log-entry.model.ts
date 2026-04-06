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
