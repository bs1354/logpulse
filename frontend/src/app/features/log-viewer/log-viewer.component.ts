import { JsonPipe } from '@angular/common';
import {
  AfterViewInit,
  Component,
  inject,
  OnInit,
  signal,
  viewChild,
} from '@angular/core';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatNativeDateModule } from '@angular/material/core';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginator, MatPaginatorModule } from '@angular/material/paginator';
import { MatSelectModule } from '@angular/material/select';
import { MatTableDataSource, MatTableModule } from '@angular/material/table';
import { debounceTime, merge, startWith, switchMap, tap } from 'rxjs';
import { LogApiService } from '../../core/services/log-api.service';
import type { LogEntry } from '../../core/models/log.model';
import { SeverityBadgeComponent } from '../../shared/components/severity-badge/severity-badge.component';

const LEVEL_OPTIONS = ['debug', 'info', 'warn', 'error', 'critical'] as const;

@Component({
  selector: 'app-log-viewer',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatDatepickerModule,
    MatNativeDateModule,
    MatTableModule,
    MatPaginatorModule,
    MatButtonModule,
    MatIconModule,
    JsonPipe,
    SeverityBadgeComponent,
  ],
  templateUrl: './log-viewer.component.html',
  styleUrl: './log-viewer.component.scss',
})
export class LogViewerComponent implements OnInit, AfterViewInit {
  private readonly fb = inject(FormBuilder);
  private readonly logApi = inject(LogApiService);

  protected readonly paginator = viewChild(MatPaginator);

  protected readonly displayedColumns = [
    'timestamp',
    'level',
    'service',
    'message',
    'durationMs',
    'actions',
  ] as const;
  protected readonly dataSource = new MatTableDataSource<LogEntry>([]);
  protected readonly levelOptions = [...LEVEL_OPTIONS];
  protected readonly expandedId = signal<string | null>(null);
  protected readonly loading = signal(false);
  protected readonly serviceOptions = signal<string[]>([]);

  protected readonly filterForm = this.fb.group({
    levels: [[] as string[]],
    service: [''],
    search: [''],
    range: this.fb.group({
      start: [null as Date | null],
      end: [null as Date | null],
    }),
  });

  ngOnInit(): void {
    this.logApi.getStats().subscribe((s) => {
      this.serviceOptions.set(Object.keys(s.byService).sort());
    });
  }

  ngAfterViewInit(): void {
    const paginator = this.paginator();
    if (paginator) {
      paginator.pageSize = 50;
      this.dataSource.paginator = paginator;
    }

    merge(
      this.filterForm.valueChanges,
      this.filterForm.get('range')!.valueChanges
    )
      .pipe(
        startWith(null),
        debounceTime(300),
        tap(() => this.loading.set(true)),
        switchMap(() => {
          const v = this.filterForm.getRawValue();
          return this.logApi.getLogs({
            service: v.service || undefined,
            from: v.range?.start?.toISOString(),
            to: v.range?.end?.toISOString(),
            search: v.search || undefined,
            limit: 8000,
          });
        }),
        tap(() => this.loading.set(false))
      )
      .subscribe((logs) => {
        const levels = this.filterForm.getRawValue().levels ?? [];
        const filtered =
          levels.length === 0
            ? logs
            : logs.filter((l) => levels.includes(l.level));
        this.dataSource.data = filtered;
        this.paginator()?.firstPage();
      });
  }

  protected truncate(msg: string): string {
    if (msg.length <= 80) return msg;
    return msg.slice(0, 80) + '…';
  }

  protected toggleExpand(row: LogEntry): void {
    this.expandedId.update((id) => (id === row.id ? null : row.id));
  }
}
