import type { Request, Response, NextFunction } from 'express';
import { body, validationResult } from 'express-validator';
import { randomUUID } from 'crypto';
import type { LogEntry, LogLevel } from '../models/log-entry.model';
import { logStore } from '../services/log-store.service';

function bodyToLogEntry(body: Record<string, unknown>, idOverride?: string): LogEntry {
  const metadata =
    body.metadata && typeof body.metadata === 'object' && !Array.isArray(body.metadata)
      ? (body.metadata as Record<string, unknown>)
      : {};
  const tags = Array.isArray(body.tags)
    ? body.tags.filter((t): t is string => typeof t === 'string')
    : [];
  const id =
    idOverride ??
    (typeof body.id === 'string' && body.id.trim() ? body.id.trim() : randomUUID());

  return {
    id,
    timestamp:
      typeof body.timestamp === 'string' && body.timestamp
        ? body.timestamp
        : new Date().toISOString(),
    level: body.level as LogLevel,
    service: String(body.service).trim(),
    message: String(body.message).trim(),
    durationMs:
      body.durationMs === undefined || body.durationMs === null
        ? null
        : Number(body.durationMs),
    statusCode:
      body.statusCode === undefined || body.statusCode === null
        ? null
        : Number(body.statusCode),
    userId:
      body.userId === undefined || body.userId === null
        ? null
        : String(body.userId),
    metadata,
    tags,
  };
}

export async function postLog(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const entry = bodyToLogEntry(req.body as Record<string, unknown>);
    logStore.insert(entry);
    res.status(202).json({ accepted: true, id: entry.id });
  } catch (e) {
    next(e);
  }
}

export const validateBatchBody = [
  body('logs').isArray({ min: 1, max: 100 }).withMessage('logs must be an array (1–100 items)'),
  body('logs.*.level')
    .isIn(['debug', 'info', 'warn', 'error', 'critical'])
    .withMessage('invalid level'),
  body('logs.*.service')
    .isString()
    .trim()
    .notEmpty()
    .isLength({ max: 50 }),
  body('logs.*.message')
    .isString()
    .trim()
    .notEmpty()
    .isLength({ max: 2000 }),
  (req: Request, res: Response, next: NextFunction): void => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      res.status(422).json({ errors: errors.array() });
      return;
    }
    next();
  },
];

export async function postLogBatch(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const logs = req.body.logs as Record<string, unknown>[];
    const entries: LogEntry[] = logs.map((row) => bodyToLogEntry(row));
    logStore.insertBatch(entries);
    res.status(202).json({ accepted: true, count: entries.length });
  } catch (e) {
    next(e);
  }
}

export async function getLogs(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const limitRaw = req.query.limit;
    const limit =
      limitRaw === undefined
        ? 200
        : Math.min(10_000, Math.max(1, Number(limitRaw) || 200));

    const rows = logStore.getFiltered({
      level: typeof req.query.level === 'string' ? req.query.level : undefined,
      service:
        typeof req.query.service === 'string' ? req.query.service : undefined,
      from: typeof req.query.from === 'string' ? req.query.from : undefined,
      to: typeof req.query.to === 'string' ? req.query.to : undefined,
      search:
        typeof req.query.search === 'string' ? req.query.search : undefined,
      limit,
    });
    res.json({ logs: rows, count: rows.length });
  } catch (e) {
    next(e);
  }
}

export async function getStats(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    res.json(logStore.getStats());
  } catch (e) {
    next(e);
  }
}

export async function deleteAllLogs(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    logStore.clear();
    res.status(200).json({ cleared: true });
  } catch (e) {
    next(e);
  }
}
