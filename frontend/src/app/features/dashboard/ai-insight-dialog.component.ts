import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatButtonModule } from '@angular/material/button';

export interface AiInsightDialogData {
  insight: string;
}

@Component({
  selector: 'app-ai-insight-dialog',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>AI analysis</h2>
    <mat-dialog-content class="content">
      <pre>{{ data.insight }}</pre>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close type="button">Close</button>
    </mat-dialog-actions>
  `,
  styles: `
    .content {
      max-width: min(90vw, 720px);
      max-height: 60vh;
      overflow: auto;
    }
    pre {
      margin: 0;
      white-space: pre-wrap;
      word-break: break-word;
      font-family: ui-monospace, Consolas, monospace;
      font-size: 13px;
      line-height: 1.45;
    }
  `,
})
export class AiInsightDialogComponent {
  readonly data = inject<AiInsightDialogData>(MAT_DIALOG_DATA);
}
