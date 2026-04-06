import OpenAI from 'openai';
import type { LogEntry } from '../models/log-entry.model';
import type { AnomalyReport } from './anomaly-detector.service';
import { AnomalyType } from './anomaly-detector.service';

const SYSTEM_PROMPT = `You are a senior SRE analyzing production log anomalies. Be concise and actionable.
Respond with: (1) likely root causes, (2) immediate checks, (3) longer-term hardening. Use bullet points where helpful.`;

function formatErrorsForPrompt(entries: LogEntry[]): string {
  return entries
    .map(
      (e) =>
        `[${e.timestamp}] ${e.service} ${e.level}: ${e.message}` +
        (e.durationMs != null ? ` (${e.durationMs}ms)` : '')
    )
    .join('\n');
}

function mockInsight(report: AnomalyReport): string {
  const types = [...new Set(report.anomalies.map((a) => a.type))];
  const services = [
    ...new Set(report.anomalies.map((a) => a.affectedService)),
  ].filter((s) => s !== 'multiple');
  const typeLabels = types.map((t) =>
    t === AnomalyType.TIMEOUT_SPIKE
      ? 'timeout spikes'
      : t === AnomalyType.AUTH_FAILURE_BURST
        ? 'authentication failure bursts'
        : t === AnomalyType.ERROR_RATE_SPIKE
          ? 'elevated error rates'
          : t === AnomalyType.SUSPICIOUS_PATTERN
            ? 'suspicious user-critical patterns'
            : 'latency degradation (high p95)'
  );

  const svcText =
    services.length > 0 ? services.join(', ') : 'core platform services';

  return [
    `SRE assessment (offline mode — no LLM key): ${report.anomalies.length} anomaly signal(s) detected with risk score ${report.riskScore}/100.`,
    `Patterns observed: ${typeLabels.join('; ')}. Hot spots: ${svcText}.`,
    `Recommended actions: verify recent deploys and feature flags; inspect dependency dashboards (DB, cache, payment providers); for auth bursts, check token expiry, JWKS rotation, and brute-force/WAF logs; for timeouts, review connection pools and upstream SLAs.`,
    `Correlate the timeline in your APM/traces with ${report.generatedAt} and escalate if error budget burn continues.`,
  ].join(' ');
}

export async function generateInsight(
  report: AnomalyReport,
  recentErrors: LogEntry[]
): Promise<string> {
  const key = process.env.OPENAI_API_KEY;
  if (!key?.trim()) {
    return mockInsight(report);
  }

  const userContent = [
    'Anomaly summary:',
    report.summary,
    '',
    'Risk score:',
    String(report.riskScore),
    '',
    'Top recent error/critical logs:',
    formatErrorsForPrompt(recentErrors),
  ].join('\n');

  try {
    const client = new OpenAI({ apiKey: key });
    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: userContent },
      ],
      temperature: 0.3,
      max_tokens: 900,
    });
    const text = completion.choices[0]?.message?.content?.trim();
    return text && text.length > 0 ? text : mockInsight(report);
  } catch {
    return mockInsight(report);
  }
}
