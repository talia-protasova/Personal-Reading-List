// Keep lazy dependency initialization outside individual interaction tests.
import './app-layout.component';
import '../public-layout/public-layout.component';
import '../../pages/landing/landing.component';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { ThemeService } from '../../core/theme/theme.service';

describe('Application layout integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  afterEach(() => {
    window.localStorage.removeItem('bookshelf.theme');
    document.documentElement.removeAttribute('data-theme');
  });

  it('exposes current navigation and opens/closes one disclosure tree', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const button = root.querySelector('button[aria-controls]') as HTMLButtonElement;
    const navigation = root.querySelector('#app-navigation') as HTMLElement;
    expect(root.querySelectorAll('#app-navigation')).toHaveLength(1);
    expect(root.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe('/guest');
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    harness.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    expect(navigation.classList.contains('app-layout__sidebar--open')).toBe(true);
    button.click();
    harness.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    button.click();
    harness.detectChanges();
    (navigation.querySelector('a') as HTMLAnchorElement).click();
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(root.querySelector('main'));
  });

  it('closes with Escape and returns focus to its trigger', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const button = root.querySelector('button[aria-controls]') as HTMLButtonElement;
    button.click();
    harness.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    // Expose the mobile-only trigger in jsdom's desktop-sized CSS environment.
    button.style.display = 'inline-flex';
    button.focus();
    expect(document.activeElement).toBe(button);
    root
      .querySelector('#app-navigation')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    harness.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(button);
  });

  it('moves focus through the skip link without changing the route', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const skip = root.querySelector('a[appSkipLink]') as HTMLAnchorElement;
    skip.click();
    expect(document.activeElement).toBe(root.querySelector('main'));
    expect(TestBed.inject(Router).url).toBe('/guest');
    expect(root.querySelectorAll('main')).toHaveLength(1);
  });

  it('retains theme preference across public/app layouts and return navigation', async () => {
    const harness = await RouterTestingHarness.create('/');
    const select = harness.routeNativeElement!.querySelector('select') as HTMLSelectElement;
    select.value = 'dark';
    select.dispatchEvent(new Event('change'));
    await harness.fixture.whenStable();
    await harness.navigateByUrl('/guest');
    expect((harness.routeNativeElement!.querySelector('select') as HTMLSelectElement).value).toBe(
      'dark',
    );
    expect(TestBed.inject(ThemeService).preference()).toBe('dark');
    await harness.navigateByUrl('/');
    expect((harness.routeNativeElement!.querySelector('select') as HTMLSelectElement).value).toBe(
      'dark',
    );
  });

  it('renders six real preview books including the missing cover and long title', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    const main = harness.routeNativeElement!.querySelector('main')!;
    expect(main.querySelectorAll('app-book-cover')).toHaveLength(6);
    expect(main.textContent).toContain('The Immortal Life of Henrietta Lacks');
    expect(main.querySelector('app-book-cover .book-cover__title')?.textContent).toBe('Piranesi');
    expect(main.textContent).toContain('read-only');
    expect(main.querySelector('input')).toBeNull();
  });
});
