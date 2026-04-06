import { randomUUID } from 'crypto';
import type { LogEntry, LogLevel } from '../models/log-entry.model';

const SERVICES = [
  'api-gateway',
  'auth-service',
  'payment-service',
  'notification-service',
] as const;

const LEVELS: LogLevel[] = ['debug', 'info', 'warn', 'error', 'critical'];

// Build a pool of 10 stable UUIDs for repeat userId appearance (esp. for auth bursts)
const USER_IDS = Array.from({ length: 10 }, () => randomUUID());

function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

function minutesAgo(m: number): string {
  return new Date(Date.now() - m * 60 * 1000).toISOString();
}

function secondsAgo(s: number): string {
  return new Date(Date.now() - s * 1000).toISOString();
}

// Serilog/Winston-style message pools
const LOG_MESSAGES = {
  info: [
    // Serilog-style information messages
    'HTTP {RequestMethod} {RequestPath} responded {StatusCode} in {Elapsed:0.000} ms',
    'User {UserId} requested account summary',
    'Order {OrderId} processed successfully',
    'Email notification sent to user {UserId}',
    'Background job completed: jobId={JobId}',
    'Payment received for invoice {InvoiceId}',
    'GET /api/{Resource} by {UserId} -- 200 OK',
    'Service {ServiceName} healthy (status check passed)',
  ],
  debug: [
    // Winston/Serilog debugging messages
    'Winston: verbose — redis GET session:{SessionId}',
    'Serilog: Bound SQL param "{Name}" = {Value}',
    'Winston: Cache lookup customer:{UserId} - hit={CacheHit}',
    'Serilog: Enqueued background job {JobId}',
    'Winston: constructing payload for endpoint: {Endpoint}',
    'Serilog: Entry to handler {Handler} for {RequestId}',
    'Winston: Query for {QueryType} with params {Params}',
    'Serilog: begin timing request {RequestId}',
  ],
  warn: [
    'Serilog: Request throttled for IP {IpAddress}',
    'API rate limit nearing threshold for user {UserId}',
    'Winston: response slow ({Elapsed}ms) for downstream {Service}',
    'Cache warming missed for "inventory"',
    'JWT about to expire for user {UserId}',
    'API-Gateway returning 429 (Too Many Requests) to client {ClientId}',
    'Slow upstream: auth-service p99 elevated',
  ],
  error: [
    'Serilog: Unauthorized - invalid bearer token (user {UserId})',
    'Winston: Failed to authenticate user: {Reason}',
    'JWT validation failed for {UserId}; error: {Error}',
    'Unhandled application exception — see details in Application Insights',
    'DB query failed with error {DbError}',
    'Stripe API returned error: {StripeError}',
    'SQL query timeout after {Elapsed}ms (user {UserId})',
    'Auth middleware rejected request: unauthorized',
  ],
  critical: [
    'Unhandled exception in request pipeline — process may be unstable',
    'Serilog: Fatal error in request pipeline: {Exception}',
    'Circuit breaker OPEN for downstream {Service}',
    'Payment processing failed irrecoverably for {UserId}',
    'Service crash detected at {Timestamp}, restarting...',
  ]
};

/**
 * Generates mock logs containing:
 *  - ~15% chance of a burst of 8+ auth failures in 3-min window (auth-service)
 *  - ~10% chance of 6+ payment-service timeouts (durationMs 5500-12000)
 *  - ~60% of logs are normal info from all 4 services
 *  - userIds are small pool of 10 stable UUIDs for clustering
 *  - Message strings imitate real Serilog/Winston logs
 */
export function generateMockLogs(count: number): LogEntry[] {
  const out: LogEntry[] = [];
  let seq = 0;

  const push = (partial: Omit<LogEntry, 'id' | 'metadata' | 'tags'> & {
    metadata?: Record<string, unknown>;
    tags?: string[];
  }): void => {
    out.push({
      id: randomUUID(),
      metadata: partial.metadata ?? {},
      tags: partial.tags ?? ['mock', 'simulation'],
      ...partial,
    });
    seq++;
  };

  // 1. Determine whether to inject auth burst and/or payment timeout cluster
  const wantAuthBurst = Math.random() < 0.15;
  const wantPaymentTimeout = Math.random() < 0.10;

  // Build clusters at (pseudo)random start positions with enough spacing
  const burstLen = 8 + Math.floor(Math.random() * 5); // 8-12
  const timeoutLen = 6 + Math.floor(Math.random() * 4); // 6-9

  // For timing, auth burst occupies a 3min window (12 logs, 15s apart)
  const burstStart = wantAuthBurst ? Math.floor(Math.random() * (count - burstLen - 5)) : -1;
  // For timeouts, ~5 min window (logs 40s apart)
  const timeoutStart = wantPaymentTimeout ? Math.floor(Math.random() * (count - timeoutLen - 5)) : -1;

  for (let i = 0; i < count; i++) {
    // Auth burst cluster
    if (
      wantAuthBurst &&
      i >= burstStart &&
      i < burstStart + burstLen
    ) {
      push({
        timestamp: secondsAgo((burstLen - (i - burstStart)) * 15), // 15s spacings, all in ~3 min
        level: pick(['error', 'critical']),
        service: 'auth-service',
        message: pick([
          `Serilog: Unauthorized - invalid bearer token (user {UserId})`,
          `Winston: Failed to authenticate user: invalid credentials`,
          `JWT validation failed for {UserId}; error: signature mismatch`,
          `Auth middleware rejected request: unauthorized`,
          `Serilog: Unauthorized access for user {UserId} — refresh token expired`,
        ]),
        durationMs: 30 + Math.floor(Math.random() * 100),
        statusCode: pick([401, 403]),
        userId: pick(USER_IDS),
        metadata: {
          ipAddress: `192.168.1.${1 + Math.floor(Math.random() * 50)}`,
          userAgent: 'Mozilla/5.0'
        }
      });
      continue;
    }

    // Payment-service timeout cluster
    if (
      wantPaymentTimeout &&
      i >= timeoutStart &&
      i < timeoutStart + timeoutLen
    ) {
      const ms = 5500 + Math.floor(Math.random() * 6500); // 5500-12000ms
      push({
        timestamp: secondsAgo((timeoutLen - (i - timeoutStart)) * 40), // 40s spacing
        level: pick(['error', 'critical']),
        service: 'payment-service',
        message: pick([
          `Serilog: SQL query timeout after ${ms}ms (user {UserId})`,
          `Winston: Payment gateway connection refused — upstream timeout`,
          `Stripe API call exceeded deadline (${ms}ms)`,
          `Serilog: DB timeout for transaction {TransactionId}`,
        ]),
        durationMs: ms,
        statusCode: 504,
        userId: Math.random() < 0.8 ? pick(USER_IDS) : null,
        metadata: { correlationId: randomUUID() }
      });
      continue;
    }

    // 60% of remaining logs as "normal" INFO from any service
    if (Math.random() < 0.6) {
      const svc = pick(SERVICES);
      push({
        timestamp: minutesAgo(Math.random() * 120),
        level: 'info',
        service: svc,
        message: pick(LOG_MESSAGES.info)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{OrderId}', `ORD-${Math.floor(Math.random() * 10000)}`)
          .replace('{InvoiceId}', `INV-${Math.floor(Math.random() * 10000)}`)
          .replace('{JobId}', `job_${Math.floor(Math.random() * 10000)}`)
          .replace('{Resource}', pick(['users', 'orders', 'notifications', 'payments']))
          .replace('{ServiceName}', svc)
          .replace('{RequestMethod}', pick(['GET', 'POST', 'PUT', 'DELETE']))
          .replace('{RequestPath}', `/api/${pick(['orders', 'users', 'auth', 'products'])}/${Math.floor(Math.random()*1000)}`)
          .replace('{StatusCode}', pick([200, 201, 204, 302, 404]).toString())
          .replace('{Elapsed:0.000}', (20 + Math.floor(Math.random() * 200)).toFixed(3)),
        durationMs: 20 + Math.floor(Math.random() * 200),
        statusCode: pick([200, 201, 204]),
        userId: pick(USER_IDS),
      });
      continue;
    }

    // The rest: healthy mix of debug, warn, error, and occasional critical
    const service = pick(SERVICES);
    const roll = Math.random();

    if (roll < 0.12) {
      // DEBUG
      push({
        timestamp: minutesAgo(Math.random() * 120),
        level: 'debug',
        service,
        message: pick(LOG_MESSAGES.debug)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{SessionId}', randomUUID().slice(0, 8))
          .replace('{Name}', pick(['customerId', 'email', 'amount', 'orderId']))
          .replace('{Value}', String(Math.floor(Math.random() * 10000)))
          .replace('{CacheHit}', pick(['true', 'false']))
          .replace('{JobId}', `job_${Math.floor(Math.random() * 10000)}`)
          .replace('{Endpoint}', pick(['/v1/payments', '/v1/orders', '/v1/notifications']))
          .replace('{Handler}', pick(['OrdersController', 'AuthController', 'CheckoutHandler']))
          .replace('{RequestId}', randomUUID().slice(0, 12))
          .replace('{QueryType}', pick(['SELECT', 'UPDATE', 'DELETE']))
          .replace('{Params}', JSON.stringify({ param: Math.random().toFixed(2) })),
        durationMs: 3 + Math.floor(Math.random() * 40),
        statusCode: null,
        userId: Math.random() < 0.5 ? pick(USER_IDS) : null,
      });
    } else if (roll < 0.18) {
      // WARN
      push({
        timestamp: minutesAgo(Math.random() * 120),
        level: 'warn',
        service,
        message: pick(LOG_MESSAGES.warn)
          .replace('{IpAddress}', `10.0.0.${Math.floor(Math.random() * 255)}`)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{Service}', pick(SERVICES))
          .replace('{Elapsed}', (500 + Math.floor(Math.random() * 900)).toString())
          .replace('{ClientId}', `cl_${Math.floor(Math.random() * 2000)}`),
        durationMs: 400 + Math.floor(Math.random() * 700),
        statusCode: pick([429, 400, 401]),
        userId: Math.random() < 0.7 ? pick(USER_IDS) : null,
      });
    } else if (roll < 0.28) {
      // ERROR
      push({
        timestamp: minutesAgo(Math.random() * 120),
        level: 'error',
        service,
        message: pick(LOG_MESSAGES.error)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{Reason}', pick(['expired token', 'locked account', 'brute force']))
          .replace('{Error}', pick(['signature mismatch', 'format error', 'token revoked']))
          .replace('{DbError}', pick(['timeout', 'deadlock', 'permission denied']))
          .replace('{StripeError}', pick(['card_declined', 'api_error', 'rate_limit']))
          .replace('{Elapsed}', (5000 + Math.floor(Math.random() * 9000)).toString()),
        durationMs: 50 + Math.floor(Math.random() * 3000),
        statusCode: pick([401, 403, 404, 500, 502, 504]),
        userId: Math.random() < 0.6 ? pick(USER_IDS) : null,
        metadata: Math.random() < 0.25 ? { correlationId: randomUUID() } : undefined,
      });
    } else if (roll < 0.31) {
      // CRITICAL
      push({
        timestamp: minutesAgo(Math.random() * 90),
        level: 'critical',
        service,
        message: pick(LOG_MESSAGES.critical)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{Exception}', pick([
            'System.NullReferenceException (Object reference not set...)',
            'TimeoutException (waited 12s...)',
            'AggregateException (at SRE.Core)',
          ]))
          .replace('{Service}', pick(SERVICES))
          .replace('{Timestamp}', new Date().toISOString()),
        durationMs: null,
        statusCode: 500,
        userId: pick(USER_IDS),
      });
    } else {
      // Fallback to INFO pool again (ensuring 60% target even if clusters dilute)
      const svc = pick(SERVICES);
      push({
        timestamp: minutesAgo(Math.random() * 120),
        level: 'info',
        service: svc,
        message: pick(LOG_MESSAGES.info)
          .replace('{UserId}', pick(USER_IDS))
          .replace('{OrderId}', `ORD-${Math.floor(Math.random() * 10000)}`)
          .replace('{InvoiceId}', `INV-${Math.floor(Math.random() * 10000)}`)
          .replace('{JobId}', `job_${Math.floor(Math.random() * 10000)}`)
          .replace('{Resource}', pick(['users', 'orders', 'notifications', 'payments']))
          .replace('{ServiceName}', svc)
          .replace('{RequestMethod}', pick(['GET', 'POST', 'PUT', 'DELETE']))
          .replace('{RequestPath}', `/api/${pick(['orders', 'users', 'auth', 'products'])}/${Math.floor(Math.random()*1000)}`)
          .replace('{StatusCode}', pick([200, 201, 204, 302, 404]).toString())
          .replace('{Elapsed:0.000}', (20 + Math.floor(Math.random() * 200)).toFixed(3)),
        durationMs: 20 + Math.floor(Math.random() * 200),
        statusCode: pick([200, 201, 204]),
        userId: pick(USER_IDS),
      });
    }
  }

  // To ensure time ordering: earliest first for downstream use case
  out.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  return out;
}
