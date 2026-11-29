import '../../layouts/app-layout/app-layout.component';
import './pages/library-overview/library-overview.component';
import './pages/book-detail/book-detail.component';
import './pages/collections/collections.component';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { LibraryService } from './services/library.service';

describe('Functional guest library routes', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });
  it('prioritizes currently reading and derives real sidebar counts', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    expect(root.querySelector('main section h2')?.textContent).toBe('Currently Reading');
    expect(root.querySelector('a[href="/guest/shelves/currently-reading"] span')?.textContent).toBe(
      '4',
    );
    TestBed.inject(LibraryService).moveEntry('entry-20', 'currently-reading');
    harness.detectChanges();
    expect(root.querySelector('a[href="/guest/shelves/currently-reading"] span')?.textContent).toBe(
      '5',
    );
    expect(root.querySelector('a[href="/guest/shelves/want-to-read"] span')?.textContent).toBe('7');
  });
  it('renders all books on a status shelf with current navigation and progress', async () => {
    const harness = await RouterTestingHarness.create('/guest/shelves/currently-reading');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    expect(root.querySelectorAll('app-book-card')).toHaveLength(4);
    expect(root.querySelectorAll('progress')).toHaveLength(4);
    expect(root.querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(
      '/guest/shelves/currently-reading',
    );
    expect(TestBed.inject(Title).getTitle()).toBe('Currently Reading: Bookshelf');
    await harness.navigateByUrl('/guest/shelves/read');
    expect(root.querySelectorAll('app-book-card')).toHaveLength(33);
  });
  it.each([
    ['/guest/shelves/invalid', 'Shelf not found'],
    ['/guest/collections/deleted', 'Collection not found'],
    ['/guest/books/missing', 'Book not found'],
  ])('handles direct invalid route %s', async (url, heading) => {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    expect(harness.routeNativeElement?.querySelector('main h1')?.textContent).toBe(heading);
    expect(harness.routeNativeElement?.querySelector('main a[href="/guest"]')).not.toBeNull();
  });
  it('searches notes and combines filters through native controls, then resets', async () => {
    const harness = await RouterTestingHarness.create('/guest');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const search = root.querySelector('input[type="search"]') as HTMLInputElement;
    search.value = 'great for re-reading';
    search.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(root.querySelectorAll('app-book-card')).toHaveLength(1);
    expect(root.querySelector('app-book-card')?.textContent).toContain('The Great Gatsby');
    const rating = Array.from(root.querySelectorAll('select')).find((select) =>
      select.parentElement?.textContent?.trim().startsWith('Rating'),
    )!;
    rating.value = '3';
    rating.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(root.textContent).toContain('No matching books');
    const reset = Array.from(root.querySelectorAll('button')).find((button) =>
      button.textContent?.includes('Clear search and filters'),
    )!;
    reset.click();
    harness.detectChanges();
    expect(search.value).toBe('');
    search.value = '   ';
    search.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(root.querySelector('main section h2')?.textContent).toBe('Currently Reading');
    expect(root.textContent).not.toContain('No matching books');
  });
  it('creates, validates and renames a collection through its form and updates navigation', async () => {
    const harness = await RouterTestingHarness.create('/guest/collections');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const input = root.querySelector('main input') as HTMLInputElement;
    const form = root.querySelector('form')!;
    input.value = '  ';
    input.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    harness.detectChanges();
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(root.textContent).toContain('Enter a collection name.');
    input.value = 'Book Club';
    input.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    harness.detectChanges();
    expect(input.getAttribute('aria-invalid')).toBeNull();
    const library = TestBed.inject(LibraryService);
    const id = library.collections()[1].id;
    expect(root.querySelector(`nav a[href="/guest/collections/${id}"]`)).not.toBeNull();
    (root.querySelector('button[aria-label="Rename Book Club"]') as HTMLButtonElement).click();
    harness.detectChanges();
    input.value = 'Weekend';
    input.dispatchEvent(new Event('input'));
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    harness.detectChanges();
    expect(library.collections()[1].id).toBe(id);
    expect(library.collections()[1].name).toBe('Weekend');
    await harness.navigateByUrl(`/guest/collections/${id}`);
    expect(root.textContent).toContain('This collection is waiting for its first book');
  });
  it('changes status and membership on book detail without exposing future editing controls', async () => {
    const harness = await RouterTestingHarness.create('/guest/books/entry-01');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const select = root.querySelector('main select') as HTMLSelectElement;
    expect(select.value).toBe('read');
    expect(root.textContent).toContain('Sep 14, 2025');
    select.value = 'currently-reading';
    select.dispatchEvent(new Event('change'));
    harness.detectChanges();
    const checkbox = root.querySelector('main input[type="checkbox"]') as HTMLInputElement;
    checkbox.checked = false;
    checkbox.dispatchEvent(new Event('change'));
    harness.detectChanges();
    const library = TestBed.inject(LibraryService);
    expect(library.items()[0].entry.status).toBe('currently-reading');
    expect(library.collections()[0].entryIds).not.toContain('entry-01');
    expect(root.textContent).toContain('Sep 14, 2025');
    expect(root.querySelector('textarea')).toBeNull();
    expect(root.querySelector('dialog')?.getAttribute('aria-labelledby')).toBe(
      'confirmation-heading',
    );
    expect(root.querySelector('dialog')?.textContent).toContain('every collection');
  });
  it('distinguishes empty shelves from an empty library', async () => {
    const harness = await RouterTestingHarness.create('/guest/shelves/currently-reading');
    const library = TestBed.inject(LibraryService);
    for (const item of library.items().filter((item) => item.entry.status === 'currently-reading'))
      library.moveEntry(item.entry.id, 'read');
    harness.detectChanges();
    expect(harness.routeNativeElement?.textContent).toContain('No books on this shelf yet');
    for (const item of library.items()) library.removeEntry(item.entry.id);
    await harness.navigateByUrl('/guest');
    expect(harness.routeNativeElement?.textContent).toContain('Your library is empty');
  });
  it('keeps destructive book removal behind confirmation and returns to the overview', async () => {
    const harness = await RouterTestingHarness.create('/guest/books/entry-01');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const dialog = root.querySelector('dialog')!;
    // Native focus containment is verified in Chrome. jsdom needs only its platform methods supplied.
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    const remove = Array.from(root.querySelectorAll<HTMLButtonElement>('main button')).find(
      (button) => button.textContent?.trim() === 'Remove from library',
    )!;
    remove.click();
    expect(dialog.showModal).toHaveBeenCalledOnce();
    expect(TestBed.inject(LibraryService).total()).toBe(45);
    (dialog.querySelector('button') as HTMLButtonElement).click();
    expect(TestBed.inject(LibraryService).total()).toBe(45);
    remove.click();
    const confirm = Array.from(dialog.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Remove book',
    )!;
    confirm.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(LibraryService).total()).toBe(44);
    expect(root.querySelector('main h1')?.textContent).toBe('Guest library');
    expect(TestBed.inject(LibraryService).collections()[0].entryIds).not.toContain('entry-01');
  });

  it('confirms collection deletion without removing its books', async () => {
    const harness = await RouterTestingHarness.create('/guest/collections');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const dialog = root.querySelector('dialog')!;
    dialog.showModal = vi.fn();
    dialog.close = vi.fn();
    (root.querySelector('button[aria-label="Delete Favorites"]') as HTMLButtonElement).click();
    expect(TestBed.inject(LibraryService).collections()).toHaveLength(1);
    const confirm = Array.from(dialog.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Delete collection',
    )!;
    confirm.click();
    harness.detectChanges();
    expect(TestBed.inject(LibraryService).collections()).toHaveLength(0);
    expect(TestBed.inject(LibraryService).total()).toBe(45);
    expect(document.activeElement).toBe(root.querySelector('main h1'));
  });
  it('keeps collapsed filter context through no results, resets and existing shelf reuse', async () => {
    const harness = await RouterTestingHarness.create('/guest/shelves/read');
    await harness.fixture.whenStable();
    const root = harness.routeNativeElement!;
    const genre = root.querySelector(
      'label:has(option[value="Fiction"]) select',
    ) as HTMLSelectElement;
    genre.value = 'Fiction';
    genre.dispatchEvent(new Event('change'));
    harness.detectChanges();
    expect(root.querySelector('summary')?.textContent).toContain('1 filter active');
    await harness.navigateByUrl('/guest/shelves/want-to-read');
    expect(root.querySelector('summary')?.textContent).toContain('1 filter active');
    const query = root.querySelector('input[type="search"]') as HTMLInputElement;
    query.value = 'no matching book for this query';
    query.dispatchEvent(new Event('input'));
    harness.detectChanges();
    expect(root.textContent).toContain('No matching books');
    expect(root.querySelector('summary')?.textContent).toContain('1 filter active');
    const reset = Array.from(root.querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === 'Clear search and filters',
    )!;
    reset.click();
    harness.detectChanges();
    expect(root.querySelector('summary')?.textContent).not.toContain('active');
    expect(query.value).toBe('');
    await harness.navigateByUrl('/guest');
    expect(root.querySelector('summary')?.textContent).not.toContain('active');
  });
});
