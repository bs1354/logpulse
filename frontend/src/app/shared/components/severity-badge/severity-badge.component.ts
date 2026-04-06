import { Component, input } from '@angular/core';

@Component({
  selector: 'app-severity-badge',
  standalone: true,
  templateUrl: './severity-badge.component.html',
  styleUrl: './severity-badge.component.scss',
})
export class SeverityBadgeComponent {
  readonly level = input.required<string>();

  protected chipClass(): string {
    const l = this.level().toLowerCase();
    if (l === 'debug') return 'sev-debug';
    if (l === 'info') return 'sev-info';
    if (l === 'warn') return 'sev-warn';
    if (l === 'error') return 'sev-error';
    if (l === 'critical') return 'sev-critical';
    return 'sev-default';
  }
}
