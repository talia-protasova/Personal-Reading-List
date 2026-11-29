import './pages/book-search/book-search.component';
import '../../layouts/app-layout/app-layout.component';
import '../library/pages/book-detail/book-detail.component';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Observable, Subscriber, Subject, of } from 'rxjs';
import { routes } from '../../app.routes';
import { OpenLibraryClient } from './data-access/open-library.client';
import { BookSearchError, SearchPage, SearchQuery, SearchResult } from './models/search.model';
import { parseSearchPage } from './data-access/open-library-mapping';
import { LibraryService } from '../library/services/library.service';

const payload = (titles = ['A new book', 'Another book'], start = 0, total = titles.length) => ({
  numFound: total,
  numFoundExact: false,
  start,
  docs: titles.map((title, i) => ({
    key: `/works/OL${start + i + 800}W`,
    title,
    author_name: ['Test Author'],
    first_publish_year: 2000,
  })),
});
describe('Find books UI integration', () => {
  let harness: RouterTestingHarness;
  let calls: { query: SearchQuery; page: number; subscriber: Subscriber<SearchPage> }[];
  let resolve: ReturnType<typeof vi.fn>;
  const root = () => harness.routeNativeElement!;
  const input = () => root().querySelector('app-book-search input') as HTMLInputElement;
  const rows = () => Array.from(root().querySelectorAll('app-search-result'));
  const button = (element: Element, text: string) =>
    Array.from(element.querySelectorAll('button')).find((b) => b.textContent?.trim() === text)!;
  const settle = async () => {
    harness.detectChanges();
    await harness.fixture.whenStable();
  };
  async function submit(text = 'Dune') {
    input().value = text;
    input().dispatchEvent(new Event('input'));
    root()
      .querySelector('app-book-search form')!
      .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    await settle();
  }
  async function flush(titles?: string[], start = 0, total?: number) {
    const call = calls.at(-1)!;
    call.subscriber.next(parseSearchPage(payload(titles, start, total), call.query, call.page));
    call.subscriber.complete();
    await settle();
  }
  beforeEach(async () => {
    window.sessionStorage.clear();
    calls = [];
    resolve = vi.fn((result: SearchResult) => of(result.book));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        {
          provide: OpenLibraryClient,
          useValue: {
            search: (query: SearchQuery, page: number) =>
              new Observable<SearchPage>((subscriber) => {
                calls.push({ query, page, subscriber });
              }),
            resolveForAddition: resolve,
          },
        },
      ],
    });
    harness = await RouterTestingHarness.create('/guest/search');
    await settle();
  });
  it('renders a lazy direct route, native form, title and active navigation without an idle request', () => {
    expect(root().querySelector('main h1')?.textContent).toBe('Find books');
    expect(TestBed.inject(Title).getTitle()).toBe('Find books: Bookshelf');
    expect(root().querySelector('a[aria-current="page"]')?.getAttribute('href')).toBe(
      '/guest/search',
    );
    expect(input().labels?.[0].textContent).toContain('Book title');
    expect(calls).toHaveLength(0);
    expect(root().querySelector('app-book-loader')).toBeNull();
  });
  it('preserves input on mode change and rejects invalid ISBN without requests', async () => {
    input().value = 'short';
    input().dispatchEvent(new Event('input'));
    const mode = root().querySelector('app-book-search select') as HTMLSelectElement;
    mode.value = 'isbn';
    mode.dispatchEvent(new Event('change'));
    await settle();
    expect(input().value).toBe('short');
    await submit('bad isbn');
    expect(calls).toHaveLength(0);
    expect(input().getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(input());
    expect(root().textContent).toContain('valid ISBN-10 or ISBN-13');
  });
  it('submits short titles exactly once, retains focus and stores only submitted URL state', async () => {
    input().focus();
    await submit('It');
    expect(calls).toHaveLength(1);
    expect(root().querySelector('app-book-loader')?.textContent).toContain('Looking for books');
    expect(root().querySelectorAll('app-book-search [role="status"]')).toHaveLength(1);
    expect(root().querySelector('.book-search__results')?.getAttribute('aria-busy')).toBe('true');
    expect(calls[0].query).toEqual({ mode: 'title', text: 'It' });
    expect(TestBed.inject(Router).url).toContain('q=It');
    expect(document.activeElement).toBe(input());
    expect(root().querySelector('app-book-search [role="status"]')?.textContent).toContain(
      'Searching',
    );
    await flush();
    expect(rows()).toHaveLength(2);
    expect(document.activeElement).toBe(input());
    expect(root().textContent).toContain('of about 2 results');
    await submit(' It ');
    expect(calls).toHaveLength(2);
    await flush();
  });
  it('cancels obsolete searches and ignores late values', async () => {
    await submit('Old');
    const old = calls[0].subscriber;
    await submit('New');
    expect(old.closed).toBe(true);
    old.next(parseSearchPage(payload(['Stale']), { mode: 'title', text: 'Old' }, 1));
    await settle();
    expect(rows()).toHaveLength(0);
    await flush(['Current']);
    expect(rows()[0].textContent).toContain('Current');
    expect(root().querySelector('app-book-loader')).toBeNull();
  });
  it('distinguishes empty results from errors and preserves mode/query for retry', async () => {
    await submit('Empty');
    await flush([]);
    expect(root().textContent).toContain('No books found');
    await submit('Failure');
    calls.at(-1)!.subscriber.error(new BookSearchError('network'));
    await settle();
    expect(root().textContent).toContain('Couldn’t connect');
    expect(root().querySelector('app-book-loader')).toBeNull();
    expect(input().value).toBe('Failure');
    button(root(), 'Try search again').click();
    await settle();
    expect(document.activeElement).toBe(input());
    expect(calls).toHaveLength(3);
    await flush();
    expect(rows()).toHaveLength(2);
  });
  it('retains and deduplicates results through loading more, failure and retry without losing focus', async () => {
    await submit();
    await flush(undefined, 0, 30);
    const more = button(root(), 'Load more');
    more.focus();
    more.click();
    more.click();
    await settle();
    expect(calls).toHaveLength(2);
    expect(rows()).toHaveLength(2);
    expect(root().querySelector('app-book-loader .book-loader--inline')?.textContent).toContain(
      'Loading more books',
    );
    expect(document.activeElement).toBe(more);
    calls.at(-1)!.subscriber.error(new BookSearchError('server'));
    await settle();
    button(root(), 'Try loading more again').click();
    await settle();
    expect(calls.at(-1)!.page).toBe(2);
    await flush(['More'], 24, 25);
    expect(rows()).toHaveLength(3);
    expect(root().textContent).toContain('All results loaded');
    expect(document.activeElement).toBe(more);
  });
  it('adds selected statuses, updates counters/session and repeated shared announcement children', async () => {
    await submit();
    await flush();
    const status = rows()[0].querySelector('select')!;
    status.value = 'read';
    status.dispatchEvent(new Event('change'));
    const add = button(rows()[0], 'Add book');
    add.focus();
    add.click();
    add.click();
    await settle();
    expect(TestBed.inject(LibraryService).total()).toBe(46);
    expect(rows()[0].textContent).toContain('In your library · Read');
    expect(document.activeElement?.textContent).toBe('View your book');
    expect(root().querySelector('a[href="/guest"] span')?.textContent).toBe('46');
    const statusNode = root().querySelector('.library-feedback__status')!;
    const first = statusNode.firstElementChild;
    const secondStatus = rows()[1].querySelector('select')!;
    secondStatus.value = 'read';
    secondStatus.dispatchEvent(new Event('change'));
    button(rows()[1], 'Add book').click();
    await settle();
    expect(statusNode.textContent?.trim()).toBe('Book added to Read.');
    expect(statusNode.firstElementChild).not.toBe(first);
    const saved = JSON.parse(sessionStorage.getItem('bookshelf.guest-library')!);
    expect(saved.library.entries).toHaveLength(47);
    expect(saved.library.entries[45].finishedAt).toBeNull();
  });
  it('compares possible duplicates explicitly, cancels and restores focus, then adds anyway', async () => {
    await submit('Gatsby');
    const call = calls.at(-1)!;
    call.subscriber.next(
      parseSearchPage(
        {
          numFound: 1,
          start: 0,
          docs: [
            {
              key: '/works/OL1W',
              title: 'The Great Gatsby',
              author_name: ['F. Scott Fitzgerald'],
              first_publish_year: 1925,
            },
          ],
        },
        call.query,
        1,
      ),
    );
    call.subscriber.complete();
    await settle();
    const add = button(rows()[0], 'Add book');
    add.focus();
    add.click();
    await settle();
    expect(document.activeElement?.textContent?.trim()).toBe('Cancel');
    expect(root().textContent).toContain('In your library:');
    expect(root().textContent).toContain('ISBN');
    button(rows()[0], 'Cancel').click();
    await settle();
    expect(document.activeElement).toBe(add);
    expect(TestBed.inject(LibraryService).total()).toBe(45);
    add.click();
    await settle();
    button(rows()[0], 'Add anyway').click();
    await settle();
    expect(TestBed.inject(LibraryService).total()).toBe(46);
    expect(rows()[0].querySelector('select')).toBeNull();
    expect(document.activeElement?.textContent).toBe('View your book');
  });
  it('keeps edition enrichment local, blocks repeated adds and displays recoverable inline errors', async () => {
    await submit();
    await flush();
    const pending = new Subject<SearchResult['book']>();
    resolve.mockReturnValue(pending);
    const add = button(rows()[0], 'Add book');
    add.click();
    add.click();
    await settle();
    expect(resolve).toHaveBeenCalledTimes(1);
    expect(rows()[0].textContent).toContain('Finding the matching edition');
    expect(rows()[0].querySelector('app-book-loader .book-loader--inline')).not.toBeNull();
    expect(rows()[1].querySelector('app-book-loader')).toBeNull();
    expect(rows()[0].querySelector('.search-result__actions')?.getAttribute('aria-busy')).toBe(
      'true',
    );
    expect(button(rows()[1], 'Add book').getAttribute('aria-disabled')).toBe('false');
    pending.error(new BookSearchError('timeout'));
    await settle();
    expect(rows()[0].textContent).toContain('taking longer');
    expect(rows()[0].querySelector('app-book-loader')).toBeNull();
    expect(TestBed.inject(LibraryService).total()).toBe(45);
  });
  it('restores submitted URL searches and resets/cancels on a return to idle', async () => {
    await harness.navigateByUrl('/guest/search?mode=author&q=Le%20Guin');
    await settle();
    expect(calls[0].query).toEqual({ mode: 'author', text: 'Le Guin' });
    const active = calls[0].subscriber;
    await harness.navigateByUrl('/guest/search');
    await settle();
    expect(active.closed).toBe(true);
    expect(input().value).toBe('');
    expect(rows()).toHaveLength(0);
  });
  it('uses saved metadata in details, escapes descriptions and exposes source/edition context', async () => {
    await submit();
    await flush();
    const result = parseSearchPage(payload(['Saved book']), { mode: 'title', text: 'Saved' }, 1)
      .results[0];
    resolve.mockReturnValue(of({ ...result.book, description: '<script>evil()</script>' }));
    button(rows()[0], 'Add book').click();
    await settle();
    const link = rows()[0].querySelector('a[href^="/guest/books/"]') as HTMLAnchorElement;
    await harness.navigateByUrl(link.getAttribute('href')!);
    await settle();
    expect(root().textContent).toContain('<script>evil()</script>');
    expect(root().querySelector('main script')).toBeNull();
    expect(root().querySelector('main a[href^="https://openlibrary.org/works/"]')).not.toBeNull();
    expect(root().textContent).toContain('First published');
  });
});
