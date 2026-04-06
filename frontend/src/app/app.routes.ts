import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
  {
    path: 'dashboard',
    loadComponent: () =>
      import('./features/dashboard/dashboard.component').then(
        (m) => m.DashboardComponent
      ),
  },
  {
    path: 'logs',
    loadComponent: () =>
      import('./features/log-viewer/log-viewer.component').then(
        (m) => m.LogViewerComponent
      ),
  },
  {
    path: 'analysis',
    loadComponent: () =>
      import('./features/analysis/analysis.component').then(
        (m) => m.AnalysisComponent
      ),
  },
  { path: '**', redirectTo: 'dashboard' },
];
