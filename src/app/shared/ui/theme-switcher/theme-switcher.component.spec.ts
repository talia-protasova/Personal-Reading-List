import { ChangeDetectionStrategy, Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from '../../../core/theme/theme.service';
import { ThemeSwitcherComponent } from './theme-switcher.component';

@Component({
  selector: 'app-theme-test',
  imports: [ThemeSwitcherComponent],
  template: '<app-theme-switcher /><app-theme-switcher />',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
class ThemeTestComponent {}

describe('ThemeSwitcherComponent', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({ imports: [ThemeTestComponent] });
  });

  afterEach(() => {
    window.localStorage.removeItem('bookshelf.theme');
    document.documentElement.removeAttribute('data-theme');
  });

  it('provides three named native options, selected state and wrapping labels without duplicate IDs', async () => {
    const fixture = TestBed.createComponent(ThemeTestComponent);
    await fixture.whenStable();
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(selects).toHaveLength(2);
    for (const select of selects) {
      expect(select.labels?.[0]?.textContent).toContain('Theme');
      expect(Array.from(select.options, (option) => option.text)).toEqual([
        'System',
        'Light',
        'Dark',
      ]);
      expect(select.selectedOptions[0].value).toBe('system');
      expect(select.id).toBe('');
    }
  });

  it('keeps both instances synchronized with user changes and service updates', async () => {
    const fixture = TestBed.createComponent(ThemeTestComponent);
    await fixture.whenStable();
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    selects[0].value = 'dark';
    selects[0].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    const service = TestBed.inject(ThemeService);
    expect(service.preference()).toBe('dark');
    expect(selects[1].value).toBe('dark');
    expect(window.localStorage.getItem('bookshelf.theme')).toBe('dark');
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    service.setPreference('light');
    await fixture.whenStable();
    expect(Array.from(selects, (select) => select.value)).toEqual(['light', 'light']);
  });

  it('initially shows the saved preference rather than the resolved system color', async () => {
    window.localStorage.setItem('bookshelf.theme', 'dark');
    const fixture = TestBed.createComponent(ThemeTestComponent);
    await fixture.whenStable();
    const selects = fixture.nativeElement.querySelectorAll(
      'select',
    ) as NodeListOf<HTMLSelectElement>;
    expect(Array.from(selects, (select) => select.value)).toEqual(['dark', 'dark']);
  });
});
