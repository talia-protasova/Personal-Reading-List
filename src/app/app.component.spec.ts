// Preload lazy UI dependencies before timing route interactions.
import './layouts/app-layout/app-layout.component';
import './layouts/public-layout/public-layout.component';
import './pages/landing/landing.component';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';

describe('Bookshelf routing', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('opens the landing page and provides a direct guest entry', async () => {
    const harness = await RouterTestingHarness.create('/');
    expect(harness.routeNativeElement?.querySelector('main h1')?.textContent?.trim()).toBe(
      'Your reading life, beautifully organized.',
    );
    expect(harness.routeNativeElement?.querySelector('main a')?.getAttribute('href')).toBe(
      '/guest',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Bookshelf: Your reading life');
    expect(harness.routeNativeElement?.textContent).toContain('Explore 45 books');
    expect(harness.routeNativeElement?.textContent).not.toContain('six books');
    expect(harness.routeNativeElement?.textContent).not.toContain('read-only preview');
  });

  it('opens the guest route without authentication and identifies its limitations', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Guest library');
    expect(harness.routeNativeElement?.textContent).toContain('demonstration data');
    expect(TestBed.inject(Title).getTitle()).toBe('Guest library: Bookshelf');
  });

  it('offers a way home from unknown URLs', async () => {
    const harness = await RouterTestingHarness.create('/missing-page');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Page not found');
    expect(harness.routeNativeElement?.querySelector('main a')?.getAttribute('href')).toBe('/');
    expect(TestBed.inject(Title).getTitle()).toBe('Page not found: Bookshelf');
  });

  it('keeps unfinished authentication routes unavailable', async () => {
    const harness = await RouterTestingHarness.create('/sign-up');
    expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('Page not found');
  });
});
