import type { LogEntry } from '../models/log-entry.model';

const MAX_ENTRIES = 10_000;

export interface LogFilter {
  level?: string;
  service?: string;
  from?: string;
  to?: string;
  search?: string;
  limit?: number;
}

export interface LogStoreStats {
  total: number;
  byLevel: Record<string, number>;
  byService: Record<string, number>;
  recentErrorRate: number;
}

class LogStoreService {
  private readonly map = new Map<string, LogEntry>();

  insert(entry: LogEntry): void {
    this.map.set(entry.id, entry);
    this.trimIfNeeded();
  }

  insertBatch(entries: LogEntry[]): void {
    for (const e of entries) {
      this.map.set(e.id, e);
    }
    this.trimIfNeeded();
  }

  getAll(): LogEntry[] {
    return Array.from(this.map.values());
  }

  getFiltered(filter: LogFilter): LogEntry[] {
    const limit = filter.limit ?? 10_000;
    let rows = this.getAll();

    if (filter.level) {
      rows = rows.filter((e) => e.level === filter.level);
    }
    if (filter.service) {
      rows = rows.filter((e) => e.service === filter.service);
    }
    if (filter.from) {
      const fromMs = Date.parse(filter.from);
      if (!Number.isNaN(fromMs)) {
        rows = rows.filter((e) => Date.parse(e.timestamp) >= fromMs);
      }
    }
    if (filter.to) {
      const toMs = Date.parse(filter.to);
      if (!Number.isNaN(toMs)) {
        rows = rows.filter((e) => Date.parse(e.timestamp) <= toMs);
      }
    }
    if (filter.search?.trim()) {
      const q = filter.search.trim().toLowerCase();
      rows = rows.filter(
        (e) =>
          e.message.toLowerCase().includes(q) ||
          e.service.toLowerCase().includes(q)
      );
    }

    rows.sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));
    return rows.slice(0, limit);
  }

  getStats(): LogStoreStats {
    const entries = this.getAll();
    const byLevel: Record<string, number> = {};
    const byService: Record<string, number> = {};

    for (const e of entries) {
      byLevel[e.level] = (byLevel[e.level] ?? 0) + 1;
      byService[e.service] = (byService[e.service] ?? 0) + 1;
    }

    const sorted = [...entries].sort(
      (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
    );
    const recent = sorted.slice(0, 500);
    const errCount = recent.filter(
      (e) => e.level === 'error' || e.level === 'critical'
    ).length;
    const recentErrorRate =
      recent.length === 0 ? 0 : errCount / recent.length;

    return {
      total: entries.length,
      byLevel,
      byService,
      recentErrorRate,
    };
  }

  clear(): void {
    this.map.clear();
  }

  private trimIfNeeded(): void {
    if (this.map.size <= MAX_ENTRIES) return;
    const sorted = [...this.map.values()].sort(
      (a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp)
    );
    const drop = this.map.size - MAX_ENTRIES;
    for (let i = 0; i < drop; i++) {
      const oldest = sorted[i];
      if (oldest) this.map.delete(oldest.id);
    }
  }
}

export const logStore = new LogStoreService();
