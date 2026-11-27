import { DOCUMENT } from '@angular/common';
import { computed, DestroyRef, inject, Injectable, signal } from '@angular/core';
import { ResolvedTheme, ThemePreference } from './theme.model';

const STORAGE_KEY = 'bookshelf.theme';

function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'system' || value === 'light' || value === 'dark';
}

@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly window = this.document.defaultView;
  private readonly selectedPreference = signal<ThemePreference>(this.readPreference());
  private readonly systemDark = signal(false);

  readonly preference = this.selectedPreference.asReadonly();
  readonly resolvedTheme = computed<ResolvedTheme>(() => {
    const preference = this.preference();
    return preference === 'system' ? (this.systemDark() ? 'dark' : 'light') : preference;
  });

  constructor() {
    const media = this.window?.matchMedia?.('(prefers-color-scheme: dark)');
    this.systemDark.set(media?.matches ?? false);
    this.applyTheme();

    if (media) {
      const onChange = (event: MediaQueryListEvent) => {
        this.systemDark.set(event.matches);
        this.applyTheme();
      };
      media.addEventListener('change', onChange);
      inject(DestroyRef).onDestroy(() => media.removeEventListener('change', onChange));
    }
  }

  setPreference(preference: ThemePreference): void {
    if (!isThemePreference(preference)) return;

    this.selectedPreference.set(preference);
    this.applyTheme();
    try {
      this.window?.localStorage.setItem(STORAGE_KEY, preference);
    } catch {
      // Theme switching remains available when browser storage is blocked.
    }
  }

  private readPreference(): ThemePreference {
    try {
      const value = this.window?.localStorage.getItem(STORAGE_KEY);
      return isThemePreference(value) ? value : 'system';
    } catch {
      return 'system';
    }
  }

  private applyTheme(): void {
    this.document.documentElement.setAttribute('data-theme', this.resolvedTheme());
  }
}
