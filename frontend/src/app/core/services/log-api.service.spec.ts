import { TestBed } from '@angular/core/testing';
import {
  HttpTestingController,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { LogApiService } from './log-api.service';
import { environment } from '../../../environments/environment';

describe('LogApiService', () => {
  let service: LogApiService;
  let httpMock: HttpTestingController;
  const base = environment.apiUrl || '';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), LogApiService],
    });
    service = TestBed.inject(LogApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('getLogs() GETs /api/logs with query params', async () => {
    const promise = firstValueFrom(
      service.getLogs({ level: 'error', limit: 50 })
    );
    const req = httpMock.expectOne(
      (r) =>
        r.url === `${base}/api/logs` &&
        r.params.get('level') === 'error' &&
        r.params.get('limit') === '50'
    );
    expect(req.request.method).toBe('GET');
    req.flush({ logs: [], count: 0 });
    await expect(promise).resolves.toEqual([]);
  });

  it('getAnalysis() GETs /api/analysis', async () => {
    const promise = firstValueFrom(service.getAnalysis());
    const req = httpMock.expectOne(`${base}/api/analysis`);
    expect(req.request.method).toBe('GET');
    req.flush({
      generatedAt: '',
      anomalies: [],
      summary: '',
      riskScore: 0,
      aiInsight: 'x',
    });
    const res = await promise;
    expect(res.aiInsight).toBe('x');
  });

  it('propagates HTTP errors to the subscriber', async () => {
    const promise = firstValueFrom(service.getLogs());
    const req = httpMock.expectOne(`${base}/api/logs`);
    req.flush('fail', { status: 500, statusText: 'Server Error' });
    await expect(promise).rejects.toMatchObject({ status: 500 });
  });
});
