import type { Request, Response, NextFunction } from 'express';
import { logStore } from '../services/log-store.service';
import { analyze } from '../services/anomaly-detector.service';
import { generateInsight } from '../services/ai-analyzer.service';
import { generateMockLogs } from '../utils/mock-log-generator';

function topRecentErrors(entries: ReturnType<typeof logStore.getAll>, take: number) {
  return [...entries]
    .filter((e) => e.level === 'error' || e.level === 'critical')
    .sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp))
    .slice(0, take);
}

export async function getAnalysis(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const entries = logStore.getAll();
    const report = analyze(entries);
    const recentErrors = topRecentErrors(entries, 20);
    const aiInsight = await generateInsight(report, recentErrors);
    res.json({ ...report, aiInsight });
  } catch (e) {
    next(e);
  }
}

export async function getAnomaliesOnly(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const report = analyze(logStore.getAll());
    res.json({
      generatedAt: report.generatedAt,
      anomalies: report.anomalies,
      summary: report.summary,
      riskScore: report.riskScore,
    });
  } catch (e) {
    next(e);
  }
}

export async function postSimulate(
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const count = 50 + Math.floor(Math.random() * 151);
    const logs = generateMockLogs(count);
    logStore.insertBatch(logs);
    res.status(200).json({ inserted: logs.length });
  } catch (e) {
    next(e);
  }
}
