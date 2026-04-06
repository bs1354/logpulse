import { Component, computed, inject, OnDestroy, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog, MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { BaseChartDirective } from 'ng2-charts';
import { ChartConfiguration, ChartData } from 'chart.js';
import {
  catchError,
  forkJoin,
  interval,
  of,
  startWith,
  Subscription,
  switchMap,
  tap,
} from 'rxjs';
import { LogApiService } from '../../core/services/log-api.service';
import type {
  Anomaly,
  AnomalyReport,
  LogEntry,
  LogStats,
} from '../../core/models/log.model';
import { KpiCardComponent } from '../../shared/components/kpi-card/kpi-card.component';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge.component';
import {
  AiInsightDialogComponent,
  type AiInsightDialogData,
} from './ai-insight-dialog.component';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    BaseChartDirective,
    KpiCardComponent,
    SeverityBadgeComponent,
  ],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.scss',
})
export class DashboardComponent implements OnDestroy {
  private readonly logApi = inject(LogApiService);
  private readonly dialog = inject(MatDialog);
  private readonly refreshSubscription: Subscription;

  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly stats = signal<LogStats | null>(null);
  protected readonly anomalySnap = signal<AnomalyReport | null>(null);
  protected readonly recentAnomalies = signal<Anomaly[]>([]);

  protected readonly riskClass = computed(() => {
    const r = this.anomalySnap()?.riskScore ?? 0;
    if (r < 30) return 'risk-low';
    if (r <= 70) return 'risk-mid';
    return 'risk-high';
  });

  // Chart.js color palette (MD color system, dark-mode-aware legend)
  private static readonly chartColors = {
    debug: '#9E9E9E',
    info: '#2196F3',
    warn: '#FF9800',
    error: '#F44336',
    critical: '#B71C1C',
    infoAlpha: 'rgba(33,150,243,0.18)',       // soft blue for fill
    warnAlpha: 'rgba(255,152,0,0.17)',        // soft orange
    errorAlpha: 'rgba(244,67,54,0.17)',       // soft red
  };

  // Utility for legend text color respecting prefers-color-scheme
  private static getLegendFontColor(): string {
    // Chart.js v4 expects legend/labels.color as a string or context fn.
    // We'll return a color based on prefers-color-scheme.
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return '#e0e0e0';
    }
    return '#212121';
  }

  protected lineChartData: ChartData<'line'> = { labels: [], datasets: [] };
  protected lineChartOptions: ChartConfiguration<'line'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: {
      legend: {
        position: 'top',
        labels: {
          color: DashboardComponent.getLegendFontColor()
        },
      },
    },
    scales: {
      x: { 
        title: { display: true, text: 'Time (last 30 min)' },
        ticks: { color: DashboardComponent.getLegendFontColor() }
      },
      y: { 
        beginAtZero: true, 
        ticks: { precision: 0, color: DashboardComponent.getLegendFontColor() }
      },
    },
  };

  protected doughnutChartData: ChartData<'doughnut'> = { labels: [], datasets: [] };
  protected doughnutChartOptions: ChartConfiguration<'doughnut'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: {
      legend: {
        position: 'right',
        labels: {
          color: DashboardComponent.getLegendFontColor()
        },
      },
    },
  };

  protected barChartData: ChartData<'bar'> = { labels: [], datasets: [] };
  protected barChartOptions: ChartConfiguration<'bar'>['options'] = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 400 },
    plugins: {
      legend: {
        display: false,
        labels: {
          color: DashboardComponent.getLegendFontColor()
        },
      },
    },
    scales: {
      x: { 
        title: { display: true, text: 'Service' },
        ticks: { color: DashboardComponent.getLegendFontColor() }
      },
      y: { 
        beginAtZero: true, 
        ticks: { precision: 0, color: DashboardComponent.getLegendFontColor() }
      },
    },
  };

  constructor() {
    this.refreshSubscription = interval(5000)
      .pipe(
        startWith(0),
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(() => {
          const now = new Date();
          const from = new Date(now.getTime() - 30 * 60 * 1000);
          return forkJoin({
            stats: this.logApi.getStats(),
            snap: this.logApi.getAnomalySnapshot(),
            logs: this.logApi.getLogs({
              from: from.toISOString(),
              to: now.toISOString(),
              limit: 10000,
            }),
          }).pipe(
            catchError((e) => {
              this.error.set(e?.message ?? 'Failed to load dashboard');
              this.loading.set(false);
              return of(null);
            })
          );
        })
      )
      .subscribe((res) => {
        if (!res) return;
        this.stats.set(res.stats);
        this.anomalySnap.set(res.snap);
        this.recentAnomalies.set(res.snap.anomalies.slice(0, 8));
        this.buildCharts(res.logs);
        this.loading.set(false);
      });
  }

  ngOnDestroy(): void {
    this.refreshSubscription.unsubscribe();
  }

  private buildCharts(logs: LogEntry[]): void {
    const now = Date.now();
    const start = now - 30 * 60 * 1000;
    const bucketCount = 30;
    const labels: string[] = [];
    const err = new Array(bucketCount).fill(0);
    const warn = new Array(bucketCount).fill(0);
    const info = new Array(bucketCount).fill(0);
    for (let i = 0; i < bucketCount; i++) {
      const t = new Date(start + i * 60 * 1000);
      labels.push(
        t.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })
      );
    }
    for (const log of logs) {
      const t = Date.parse(log.timestamp);
      if (Number.isNaN(t) || t < start || t > now) continue;
      const idx = Math.min(bucketCount - 1, Math.floor((t - start) / 60000));
      if (log.level === 'error' || log.level === 'critical') err[idx]++;
      else if (log.level === 'warn') warn[idx]++;
      else if (log.level === 'info') info[idx]++;
    }
    // -- Line chart datasets, per-prompt options: tension 0.4, fill/alpha, point radius 3
    this.lineChartData = {
      labels,
      datasets: [
        {
          label: 'Error + critical',
          data: err,
          borderColor: DashboardComponent.chartColors.error,
          backgroundColor: DashboardComponent.chartColors.errorAlpha,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: DashboardComponent.chartColors.error,
          pointBorderColor: DashboardComponent.chartColors.error,
        },
        {
          label: 'Warn',
          data: warn,
          borderColor: DashboardComponent.chartColors.warn,
          backgroundColor: DashboardComponent.chartColors.warnAlpha,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: DashboardComponent.chartColors.warn,
          pointBorderColor: DashboardComponent.chartColors.warn,
        },
        {
          label: 'Info',
          data: info,
          borderColor: DashboardComponent.chartColors.info,
          backgroundColor: DashboardComponent.chartColors.infoAlpha,
          tension: 0.4,
          fill: true,
          pointRadius: 3,
          pointBackgroundColor: DashboardComponent.chartColors.info,
          pointBorderColor: DashboardComponent.chartColors.info,
        },
      ],
    };

    const levels = ['debug', 'info', 'warn', 'error', 'critical'] as const;
    // MD colors: debug=#9E9E9E, info=#2196F3, warn=#FF9800, error=#F44336, critical=#B71C1C
    const doughnutColors = [
      DashboardComponent.chartColors.debug,
      DashboardComponent.chartColors.info,
      DashboardComponent.chartColors.warn,
      DashboardComponent.chartColors.error,
      DashboardComponent.chartColors.critical,
    ];
    const levelCounts = levels.map((l) => logs.filter((e) => e.level === l).length);
    this.doughnutChartData = {
      labels: [...levels],
      datasets: [
        {
          data: levelCounts,
          backgroundColor: doughnutColors,
        },
      ],
    };

    const bySvc = new Map<string, number>();
    for (const log of logs) {
      bySvc.set(log.service, (bySvc.get(log.service) ?? 0) + 1);
    }
    const svcLabels = [...bySvc.keys()].sort();
    this.barChartData = {
      labels: svcLabels,
      datasets: [
        {
          label: 'Logs',
          data: svcLabels.map((s) => bySvc.get(s) ?? 0),
          backgroundColor: DashboardComponent.chartColors.info,
        },
      ],
    };
  }

  protected simulate(): void {
    this.logApi.simulateLogs().subscribe({
      next: () => {
        /* interval refresh picks up */
      },
      error: (e) => this.error.set(e?.message ?? 'Simulate failed'),
    });
  }

  protected runAiAnalysis(): void {
    this.logApi.getAnalysis().subscribe({
      next: (r) => {
        const data: AiInsightDialogData = { insight: r.aiInsight };
        this.dialog.open(AiInsightDialogComponent, {
          width: 'min(92vw, 760px)',
          data,
        });
      },
      error: (e) => this.error.set(e?.message ?? 'AI analysis failed'),
    });
  }
}
