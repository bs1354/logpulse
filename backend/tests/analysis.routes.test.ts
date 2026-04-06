import request from 'supertest';
import app from '../src/app';
import { logStore } from '../src/services/log-store.service';

describe('analysis HTTP API', () => {
  beforeEach(() => {
    logStore.clear();
  });

  it('GET /api/analysis/anomalies returns anomaly snapshot without AI', async () => {
    const res = await request(app).get('/api/analysis/anomalies').expect(200);
    expect(res.body).toHaveProperty('anomalies');
    expect(res.body).toHaveProperty('riskScore');
    expect(res.body).toHaveProperty('summary');
    expect(Array.isArray(res.body.anomalies)).toBe(true);
  });

  it('POST /api/analysis/simulate inserts logs', async () => {
    const res = await request(app).post('/api/analysis/simulate').expect(200);
    expect(typeof res.body.inserted).toBe('number');
    expect(res.body.inserted).toBeGreaterThan(0);
    expect(logStore.getAll().length).toBeGreaterThan(0);
  });

  it('GET /api/analysis returns report with aiInsight (mock when no API key)', async () => {
    const res = await request(app).get('/api/analysis').expect(200);
    expect(res.body).toHaveProperty('aiInsight');
    expect(typeof res.body.aiInsight).toBe('string');
    expect(res.body.aiInsight.length).toBeGreaterThan(0);
  });
});
