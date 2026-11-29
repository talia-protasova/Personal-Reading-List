import { TestBed } from '@angular/core/testing';
import { BookLoaderComponent, BookLoaderVariant } from './book-loader.component';

describe('BookLoaderComponent', () => {
  it('provides default status text and a decorative, non-focusable SVG with three pages', async () => {
    const fixture = TestBed.createComponent(BookLoaderComponent);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[role="status"]')?.textContent).toContain('Loading…');
    expect(root.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('svg')?.getAttribute('focusable')).toBe('false');
    expect(root.querySelectorAll('.book-loader__page')).toHaveLength(3);
    expect(root.querySelectorAll('button, a, [tabindex]')).toHaveLength(0);
  });

  it.each<BookLoaderVariant>(['section', 'fullscreen', 'inline'])(
    'renders the %s variant and reactive label',
    async (variant) => {
      const fixture = TestBed.createComponent(BookLoaderComponent);
      fixture.componentRef.setInput('variant', variant);
      fixture.componentRef.setInput('label', 'Looking for books…');
      await fixture.whenStable();
      const loader = fixture.nativeElement.querySelector('.book-loader') as HTMLElement;
      expect(loader.classList.contains('book-loader--fullscreen')).toBe(variant === 'fullscreen');
      expect(loader.classList.contains('book-loader--inline')).toBe(variant === 'inline');
      expect(loader.textContent).toContain('Looking for books…');
      fixture.componentRef.setInput('label', 'Loading more books…');
      fixture.componentRef.setInput('announce', false);
      await fixture.whenStable();
      expect(loader.textContent).toContain('Loading more books…');
      expect(loader.hasAttribute('role')).toBe(false);
    },
  );
});
