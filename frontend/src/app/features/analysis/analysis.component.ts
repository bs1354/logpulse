import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { LogApiService } from '../../core/services/log-api.service';
import type { AnalysisResult } from '../../core/models/log.model';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge.component';

@Component({
  selector: 'app-analysis',
  standalone: true,
  imports: [
    MatCardModule,
    MatButtonModule,
    MatProgressBarModule,
    SeverityBadgeComponent,
  ],
  templateUrl: './analysis.component.html',
  styleUrl: './analysis.component.scss',
})
export class AnalysisComponent {
  private readonly logApi = inject(LogApiService);

  protected readonly report = signal<AnalysisResult | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly riskBarClass = computed(() => {
    const r = this.report()?.riskScore ?? 0;
    if (r < 30) return 'bar-low';
    if (r <= 70) return 'bar-mid';
    return 'bar-high';
  });

  constructor() {
    this.refresh();
  }

  protected refresh(): void {
    this.loading.set(true);
    this.error.set(null);
    this.logApi.getAnalysis().subscribe({
      next: (r) => {
        this.report.set(r);
        this.loading.set(false);
      },
      error: (e) => {
        this.error.set(e?.message ?? 'Failed to load analysis');
        this.loading.set(false);
      },
    });
  }
}
