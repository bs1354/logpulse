import { Component, input } from '@angular/core';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-kpi-card',
  standalone: true,
  imports: [MatCardModule, MatIconModule],
  templateUrl: './kpi-card.component.html',
  styleUrl: './kpi-card.component.scss',
})
export class KpiCardComponent {
  readonly title = input.required<string>();
  readonly value = input.required<string | number>();
  readonly subtitle = input<string>();
  readonly trend = input<string>();
  /** Material icon ligature name, e.g. "analytics" */
  readonly icon = input<string>('');
  /** Extra class on value for dynamic coloring (e.g. risk score) */
  readonly valueClass = input<string>('');
}
