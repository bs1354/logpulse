import { DOCUMENT } from '@angular/common';
import { Component, effect, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';
import {
  RouterLink,
  RouterLinkActive,
  RouterOutlet,
} from '@angular/router';

const THEME_KEY = 'logpulse-theme';

@Component({
  selector: 'app-root',
  imports: [
    RouterOutlet,
    RouterLink,
    RouterLinkActive,
    MatSidenavModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatListModule,
  ],
  templateUrl: './app.component.html',
  styleUrl: './app.component.scss',
})
export class AppComponent {
  private readonly doc = inject(DOCUMENT);

  protected readonly darkMode = signal(
    typeof this.doc.defaultView?.localStorage !== 'undefined' &&
      this.doc.defaultView?.localStorage.getItem(THEME_KEY) === 'dark'
  );

  constructor() {
    effect(() => {
      const dark = this.darkMode();
      this.doc.documentElement.classList.toggle('dark-theme', dark);
      try {
        this.doc.defaultView?.localStorage.setItem(
          THEME_KEY,
          dark ? 'dark' : 'light'
        );
      } catch {
        /* ignore */
      }
    });
  }

  protected toggleTheme(): void {
    this.darkMode.update((v) => !v);
  }
}
