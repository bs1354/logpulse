import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import type {
  AnalysisResult,
  Anomaly,
  AnomalyReport,
  LogEntry,
  LogFilter,
  LogStats,
} from '../models/log.model';

@Injectable({ providedIn: 'root' })
export class LogApiService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl || '';

  getLogs(filters?: LogFilter): Observable<LogEntry[]> {
    let params = new HttpParams();
    if (filters?.level) params = params.set('level', filters.level);
    if (filters?.service) params = params.set('service', filters.service);
    if (filters?.from) params = params.set('from', filters.from);
    if (filters?.to) params = params.set('to', filters.to);
    if (filters?.search) params = params.set('search', filters.search);
    if (filters?.limit != null) params = params.set('limit', String(filters.limit));
    return this.http
      .get<{ logs: LogEntry[]; count: number }>(`${this.base}/api/logs`, {
        params,
      })
      .pipe(map((r) => r.logs));
  }

  getStats(): Observable<LogStats> {
    return this.http.get<LogStats>(`${this.base}/api/logs/stats`);
  }

  ingestLog(entry: Partial<LogEntry>): Observable<unknown> {
    return this.http.post(`${this.base}/api/logs`, entry);
  }

  ingestBatch(entries: Partial<LogEntry>[]): Observable<unknown> {
    return this.http.post(`${this.base}/api/logs/batch`, { logs: entries });
  }

  getAnalysis(): Observable<AnalysisResult> {
    return this.http.get<AnalysisResult>(`${this.base}/api/analysis`);
  }

  getAnomalies(): Observable<Anomaly[]> {
    return this.getAnomalySnapshot().pipe(map((r) => r.anomalies));
  }

  /** Same payload as GET /api/analysis/anomalies (no LLM). */
  getAnomalySnapshot(): Observable<AnomalyReport> {
    return this.http.get<AnomalyReport>(`${this.base}/api/analysis/anomalies`);
  }

  simulateLogs(): Observable<{ count: number }> {
    return this.http
      .post<{ inserted: number }>(`${this.base}/api/analysis/simulate`, {})
      .pipe(map((r) => ({ count: r.inserted })));
  }

  clearLogs(): Observable<unknown> {
    return this.http.delete(`${this.base}/api/logs`);
  }
}
