import { logStore } from '../src/services/log-store.service';

describe('logStore', () => {
  beforeEach(() => {
    logStore.clear();
  });

  it('inserts, filters by level, and returns stats', () => {
    logStore.insert({
      id: 'a1',
      timestamp: new Date().toISOString(),
      level: 'error',
      service: 'svc-x',
      message: 'e',
      durationMs: null,
      statusCode: null,
      userId: null,
      metadata: {},
      tags: [],
    });
    logStore.insert({
      id: 'a2',
      timestamp: new Date().toISOString(),
      level: 'info',
      service: 'svc-x',
      message: 'i',
      durationMs: null,
      statusCode: null,
      userId: null,
      metadata: {},
      tags: [],
    });
    const errOnly = logStore.getFiltered({ level: 'error' });
    expect(errOnly.length).toBe(1);
    const stats = logStore.getStats();
    expect(stats.total).toBe(2);
    expect(stats.byLevel.error).toBe(1);
    expect(stats.byService['svc-x']).toBe(2);
  });

  it('clear removes all entries', () => {
    logStore.insert({
      id: 'c1',
      timestamp: new Date().toISOString(),
      level: 'info',
      service: 's',
      message: 'm',
      durationMs: null,
      statusCode: null,
      userId: null,
      metadata: {},
      tags: [],
    });
    logStore.clear();
    expect(logStore.getAll().length).toBe(0);
  });
});
