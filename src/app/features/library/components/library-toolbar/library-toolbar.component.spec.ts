import { TestBed } from '@angular/core/testing';
import { EMPTY_FILTERS } from '../../utils/library-filtering';
import { LibraryToolbarComponent } from './library-toolbar.component';

describe('Applied filter context', () => {
  function setup() {
    TestBed.configureTestingModule({ imports: [LibraryToolbarComponent] });
    const fixture = TestBed.createComponent(LibraryToolbarComponent);
    fixture.componentRef.setInput('filters', EMPTY_FILTERS);
    fixture.componentRef.setInput('genres', ['Fiction']);
    fixture.componentRef.setInput('authors', ['Jane Austen']);
    fixture.componentRef.setInput('ratings', [5, null]);
    fixture.componentRef.setInput('sort', 'title');
    fixture.componentRef.setInput('direction', 'ascending');
    fixture.detectChanges();
    return fixture;
  }

  it('keeps applied-filter context in the collapsed native disclosure', () => {
    const fixture = setup();
    const details = fixture.nativeElement.querySelector('details') as HTMLDetailsElement;
    const summary = details.querySelector('summary')!;
    expect(summary.textContent).not.toContain('active');
    summary.focus();
    fixture.componentRef.setInput('filters', { ...EMPTY_FILTERS, genre: 'Fiction' });
    fixture.detectChanges();
    expect(summary.textContent).toContain('1 filter active');
    expect(details.open).toBe(false);
    expect(document.activeElement).toBe(summary);
    expect(details.querySelector('summary')).toBe(summary);
  });

  it('counts each concealed category once, independently of the visible search and sorting', () => {
    const fixture = setup();
    fixture.componentRef.setInput('filters', {
      query: 'pride',
      genre: 'Fiction',
      author: 'Jane Austen',
      rating: '5',
    });
    fixture.componentRef.setInput('sort', 'rating');
    fixture.componentRef.setInput('direction', 'descending');
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('summary').textContent).toContain(
      '3 filters active',
    );
    fixture.componentRef.setInput('filters', { ...EMPTY_FILTERS, query: 'pride' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('summary').textContent).not.toContain('active');
  });

  it('preserves the existing reset action and clears the summary when parent filters reset', () => {
    const fixture = setup();
    const reset = vi.fn();
    fixture.componentInstance.resetRequested.subscribe(reset);
    fixture.componentRef.setInput('filters', { ...EMPTY_FILTERS, rating: 'unrated' });
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    expect(reset).toHaveBeenCalledOnce();
    fixture.componentRef.setInput('filters', EMPTY_FILTERS);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('summary').textContent).not.toContain('active');
  });
});
