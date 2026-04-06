import { Directive, Input } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient } from '@angular/common/http';
import { BaseChartDirective } from 'ng2-charts';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { DashboardComponent } from './dashboard.component';
import { LogApiService } from '../../core/services/log-api.service';
import type { AnomalyReport, LogStats } from '../../core/models/log.model';

/** Avoid Chart.js canvas in jsdom (Vitest). */
@Directive({
  selector: 'canvas[baseChart]',
  standalone: true,
})
class MockBaseChartDirective {
  @Input() data?: unknown;
  @Input() options?: unknown;
  @Input() type?: string;
}

/**
 * Vitest spy object (equivalent intent to jasmine.createSpyObj('LogApiService', [...])).
 */
function createLogApiMock() {
  const stats: LogStats = {
    total: 1,
    byLevel: { info: 1 },
    byService: { svc: 1 },
    recentErrorRate: 0,
  };
  const snap: AnomalyReport = {
    generatedAt: new Date().toISOString(),
    anomalies: [],
    summary: 'ok',
    riskScore: 0,
  };
  return {
    getStats: vi.fn().mockReturnValue(of(stats)),
    getAnomalySnapshot: vi.fn().mockReturnValue(of(snap)),
    getLogs: vi.fn().mockReturnValue(of([])),
    simulateLogs: vi.fn().mockReturnValue(of({ count: 2 })),
    getAnalysis: vi.fn(),
    getAnomalies: vi.fn(),
    ingestLog: vi.fn(),
    ingestBatch: vi.fn(),
    clearLogs: vi.fn(),
  };
}

describe('DashboardComponent', () => {
  let fixture: ComponentFixture<DashboardComponent>;
  let component: DashboardComponent;
  let logApi: ReturnType<typeof createLogApiMock>;

  beforeEach(async () => {
    logApi = createLogApiMock();
    await TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        { provide: LogApiService, useValue: logApi },
        provideRouter([]),
        provideHttpClient(),
        provideAnimations(),
      ],
    })
      .overrideComponent(DashboardComponent, {
        remove: { imports: [BaseChartDirective] },
        add: { imports: [MockBaseChartDirective] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(DashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders 4 KPI cards', () => {
    const cards = fixture.nativeElement.querySelectorAll('app-kpi-card');
    expect(cards.length).toBe(4);
  });

  it('calls simulateLogs on the service when Simulate Logs is clicked', () => {
    const buttons = Array.from(
      fixture.nativeElement.querySelectorAll('button')
    ) as HTMLButtonElement[];
    const btn = buttons.find((el) => el.textContent?.includes('Simulate logs'));
    expect(btn).toBeTruthy();
    btn!.click();
    expect(logApi.simulateLogs).toHaveBeenCalled();
  });

  it('unsubscribes refresh subscription on destroy', () => {
    const sub = (
      component as unknown as { refreshSubscription: { unsubscribe: () => void } }
    ).refreshSubscription;
    const spy = vi.spyOn(sub, 'unsubscribe');
    fixture.destroy();
    expect(spy).toHaveBeenCalled();
  });
});
