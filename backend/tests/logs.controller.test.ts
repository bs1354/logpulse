import request from 'supertest';
import app from '../src/app';
import { logStore } from '../src/services/log-store.service';

describe('logs HTTP API', () => {
  beforeEach(() => {
    logStore.clear();
  });

  it('POST /api/logs returns 202 for valid payload', async () => {
    const res = await request(app)
      .post('/api/logs')
      .send({
        level: 'info',
        service: 'api-gateway',
        message: 'hello',
      })
      .expect(202);
    expect(res.body.accepted).toBe(true);
    expect(res.body.id).toBeDefined();
  });

  it('POST /api/logs returns 422 when level is missing', async () => {
    const res = await request(app)
      .post('/api/logs')
      .send({
        service: 'api-gateway',
        message: 'hello',
      })
      .expect(422);
    expect(Array.isArray(res.body.errors)).toBe(true);
  });

  it('POST /api/logs/batch returns 202 with count for 3 valid logs', async () => {
    const res = await request(app)
      .post('/api/logs/batch')
      .send({
        logs: [
          {
            level: 'info',
            service: 's1',
            message: 'm1',
          },
          {
            level: 'warn',
            service: 's2',
            message: 'm2',
          },
          {
            level: 'error',
            service: 's3',
            message: 'm3',
          },
        ],
      })
      .expect(202);
    expect(res.body.accepted).toBe(true);
    expect(res.body.count).toBe(3);
  });

  it('GET /api/logs returns logs and level=error filters', async () => {
    await request(app).post('/api/logs/batch').send({
      logs: [
        {
          level: 'info',
          service: 'svc',
          message: 'i',
        },
        {
          level: 'error',
          service: 'svc',
          message: 'e1',
        },
        {
          level: 'error',
          service: 'svc',
          message: 'e2',
        },
      ],
    });

    const all = await request(app).get('/api/logs').expect(200);
    expect(Array.isArray(all.body.logs)).toBe(true);
    expect(all.body.logs.length).toBe(3);

    const errorsOnly = await request(app)
      .get('/api/logs')
      .query({ level: 'error' })
      .expect(200);
    expect(errorsOnly.body.logs.every((l: { level: string }) => l.level === 'error')).toBe(
      true
    );
    expect(errorsOnly.body.logs.length).toBe(2);
  });

  it('GET /api/logs/stats returns byLevel and byService', async () => {
    await request(app).post('/api/logs').send({
      level: 'info',
      service: 'alpha',
      message: 'x',
    });
    const res = await request(app).get('/api/logs/stats').expect(200);
    expect(res.body.total).toBe(1);
    expect(res.body.byLevel).toBeDefined();
    expect(res.body.byLevel.info).toBe(1);
    expect(res.body.byService).toBeDefined();
    expect(res.body.byService.alpha).toBe(1);
  });
});
