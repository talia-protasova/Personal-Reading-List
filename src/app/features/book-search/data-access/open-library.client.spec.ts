import { HttpHeaders, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BookSearchError, SearchPage } from '../models/search.model';
import { SEARCH_FIELDS, parseSearchPage } from './open-library-mapping';
import { OpenLibraryClient } from './open-library.client';

const query = { mode: 'title', text: 'Dune' } as const;
const payload = {
  numFound: 1,
  start: 0,
  numFoundExact: true,
  docs: [{ key: '/works/OL1W', title: 'Dune' }],
};
describe('Open Library HTTP client', () => {
  let client: OpenLibraryClient;
  let http: HttpTestingController;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T12:00:00Z'));
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    client = TestBed.inject(OpenLibraryClient);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });
  const tick = (ms = 0) => vi.advanceTimersByTime(ms);
  const searchRequest = () =>
    http.expectOne((r) => r.url === 'https://openlibrary.org/search.json');

  it.each(['title', 'author', 'isbn'] as const)(
    'constructs documented %s parameters with a bounded field list',
    (mode) => {
      client.search({ mode, text: mode === 'isbn' ? '0-14-032872-6' : ' It ' }, 2).subscribe();
      tick();
      const request = searchRequest();
      expect(request.request.method).toBe('GET');
      expect(request.request.params.get(mode)).toBe(mode === 'isbn' ? '9780140328721' : 'It');
      expect(request.request.params.get('limit')).toBe('24');
      expect(request.request.params.get('page')).toBe('2');
      expect(request.request.params.get('fields')).toBe(SEARCH_FIELDS);
      expect(request.request.headers.has('User-Agent')).toBe(false);
      request.flush({ ...payload, start: 24, numFound: 50 });
    },
  );
  it('does not issue HTTP for invalid input or page indices', () => {
    for (const [text, page] of [
      ['', 1],
      ['Dune', 0],
      ['Dune', 1.5],
    ] as const) {
      const errors: BookSearchError[] = [];
      client.search({ mode: 'title', text }, page).subscribe({ error: (e) => errors.push(e) });
      expect(errors[0].kind).toBe('invalid-query');
    }
    tick();
    http.expectNone(() => true);
  });
  it('shares in-flight requests, reuses successful cache entries and expires them after five minutes', () => {
    const results: SearchPage[] = [];
    client.search(query).subscribe((r) => results.push(r));
    client.search(query).subscribe((r) => results.push(r));
    tick();
    searchRequest().flush(payload);
    client.search(query).subscribe((r) => results.push(r));
    expect(results).toHaveLength(3);
    http.expectNone(() => true);
    tick(300_000);
    client.search(query).subscribe();
    tick();
    searchRequest().flush(payload);
  });
  it('limits the successful response cache to 50 entries and keys by query and page', () => {
    for (let i = 0; i < 51; i++) {
      client.search({ mode: 'title', text: `Book ${i}` }).subscribe();
      tick(1000);
      searchRequest().flush(payload);
    }
    client.search({ mode: 'title', text: 'Book 50' }).subscribe();
    http.expectNone(() => true);
    client.search({ mode: 'title', text: 'Book 0' }).subscribe();
    tick(1000);
    searchRequest().flush(payload);
    client.search({ mode: 'title', text: 'Book 50' }, 2).subscribe();
    tick(1000);
    searchRequest().flush({ ...payload, start: 24, numFound: 30 });
  });
  it('cancels active and queued obsolete requests while preserving other subscribers', () => {
    const first = client.search(query).subscribe();
    const shared = client.search(query).subscribe();
    tick();
    const request = searchRequest();
    first.unsubscribe();
    expect(request.cancelled).toBe(false);
    shared.unsubscribe();
    expect(request.cancelled).toBe(true);
    const queued = client.search({ mode: 'author', text: 'Herbert' }).subscribe();
    tick(300);
    queued.unsubscribe();
    tick(1000);
    http.expectNone(() => true);
    client.search(query).subscribe();
    tick();
    searchRequest().flush(payload);
  });
  it('starts metadata requests at least one second apart even after cancellation', () => {
    const sub = client.search(query).subscribe();
    tick();
    const first = searchRequest();
    sub.unsubscribe();
    expect(first.cancelled).toBe(true);
    client.search({ mode: 'title', text: 'It' }).subscribe();
    tick(999);
    http.expectNone(() => true);
    tick(1);
    searchRequest().flush(payload);
  });
  it.each([
    ['5', 5000],
    ['Fri, 27 Nov 2026 12:00:04 GMT', 4000],
  ] as const)('honors Retry-After %s without automatic retries', (header, wait) => {
    const errors: BookSearchError[] = [];
    client.search(query).subscribe({ error: (e) => errors.push(e) });
    tick();
    searchRequest().flush(
      {},
      {
        status: 429,
        statusText: 'Too Many Requests',
        headers: new HttpHeaders({ 'Retry-After': header }),
      },
    );
    expect(errors[0].kind).toBe('rate-limit');
    expect(errors[0].retryAt).toBe(Date.now() + wait);
    tick(50);
    http.expectNone(() => true);
    client.search(query).subscribe();
    tick(wait - 51);
    http.expectNone(() => true);
    tick(1);
    searchRequest().flush(payload);
  });
  it.each([
    [500, 'server'],
    [404, 'http'],
    [429, 'rate-limit'],
  ] as const)(
    'classifies HTTP %s and allows explicit retry without caching the error',
    (status, kind) => {
      let error: BookSearchError | undefined;
      client.search(query).subscribe({ error: (e) => (error = e) });
      tick();
      searchRequest().flush({}, { status, statusText: 'Failure' });
      expect(error?.kind).toBe(kind);
      tick(1000);
      http.expectNone(() => true);
      client.search(query).subscribe();
      tick();
      searchRequest().flush(payload);
    },
  );
  it('distinguishes network failures, request timeouts and malformed successful payloads', () => {
    const errors: BookSearchError[] = [];
    const subscribe = () => client.search(query).subscribe({ error: (e) => errors.push(e) });
    subscribe();
    tick();
    searchRequest().error(new ProgressEvent('error'));
    tick(1000);
    subscribe();
    tick();
    const timed = searchRequest();
    tick(12_000);
    expect(timed.cancelled).toBe(true);
    subscribe();
    tick();
    searchRequest().flush({ docs: null });
    expect(errors.map((e) => e.kind)).toEqual(['network', 'timeout', 'invalid-response']);
    tick(1000);
    subscribe();
    tick();
    searchRequest().flush(payload);
  });
  it('does not fan out for ordinary results and verifies selected ISBN editions through the same rate gate', () => {
    const result = parseSearchPage(payload, query, 1).results[0];
    let resolved: unknown;
    client.resolveForAddition(result).subscribe((r) => (resolved = r));
    expect(resolved).toBe(result.book);
    http.expectNone(() => true);
    client.search({ mode: 'isbn', text: '0140328726' }).subscribe();
    tick();
    searchRequest().flush(payload);
    client
      .resolveForAddition({ ...result, matchedIsbn: '0140328726' })
      .subscribe((r) => (resolved = r));
    tick(999);
    http.expectNone(() => true);
    tick(1);
    http.expectOne('https://openlibrary.org/isbn/9780140328721.json').flush({
      key: '/books/OL2M',
      works: [{ key: '/works/OL1W' }],
      isbn_13: ['9780140328721'],
      number_of_pages: 100,
    });
    expect(resolved).toMatchObject({ pageCount: 100, source: { editionId: 'OL2M' } });
  });
  it('allows a new interactive request after one second while an earlier edition request is still pending, with at most two active', () => {
    const result = parseSearchPage(payload, query, 1).results[0];
    const editionSubscription = client
      .resolveForAddition({ ...result, matchedIsbn: '0140328726' })
      .subscribe();
    tick();
    const edition = http.expectOne('https://openlibrary.org/isbn/9780140328721.json');
    client.search(query).subscribe();
    tick(999);
    http.expectNone(() => true);
    tick(1);
    const search = searchRequest();
    expect(edition.cancelled).toBe(false);
    client.search({ mode: 'title', text: 'Third' }).subscribe();
    tick(1000);
    http.expectNone(() => true);
    search.flush(payload);
    tick();
    searchRequest().flush(payload);
    editionSubscription.unsubscribe();
    expect(edition.cancelled).toBe(true);
  });
  it('normalizes a successful search once across concurrent subscribers and cache hits', () => {
    const title = vi.fn(() => 'Dune');
    const doc = {
      key: '/works/OL1W',
      get title() {
        return title();
      },
    };
    client.search(query).subscribe();
    client.search(query).subscribe();
    tick();
    searchRequest().flush({ ...payload, docs: [doc] });
    client.search(query).subscribe();
    expect(title).toHaveBeenCalledTimes(1);
  });
  it('does not reuse an edition validated against another selected work', () => {
    const result = parseSearchPage(payload, query, 1).results[0];
    client.resolveForAddition({ ...result, matchedIsbn: '0140328726' }).subscribe();
    tick();
    const edition = {
      key: '/books/OL2M',
      works: [{ key: '/works/OL1W' }],
      isbn_13: ['9780140328721'],
    };
    http.expectOne('https://openlibrary.org/isbn/9780140328721.json').flush(edition);
    let error: BookSearchError | undefined;
    client
      .resolveForAddition({
        ...result,
        book: { ...result.book, source: { ...result.book.source, workId: 'OL9W' } },
        matchedIsbn: '0140328726',
      })
      .subscribe({ error: (e) => (error = e) });
    tick(1000);
    http.expectOne('https://openlibrary.org/isbn/9780140328721.json').flush(edition);
    expect(error?.kind).toBe('invalid-response');
  });
  it('preserves each caller book snapshot when reusing cached edition metadata', () => {
    const first = parseSearchPage(payload, query, 1).results[0];

    const second = {
      ...first,
      book: {
        ...first.book,
        title: 'Updated work title',
        authors: ['Updated author'],
        genres: ['Fantasy'],
        source: {
          ...first.book.source,
          firstPublishYear: 1900,
          subjects: ['Fantasy'],
        },
      },
      matchedIsbn: '0140328726',
    };

    let firstResolved: unknown;
    let secondResolved: unknown;

    client
      .resolveForAddition({
        ...first,
        matchedIsbn: '0140328726',
      })
      .subscribe((value) => (firstResolved = value));

    tick();

    http.expectOne('https://openlibrary.org/isbn/9780140328721.json').flush({
      key: '/books/OL2M',
      works: [{ key: '/works/OL1W' }],
      isbn_13: ['9780140328721'],
      number_of_pages: 100,
    });

    client.resolveForAddition(second).subscribe((value) => (secondResolved = value));

    http.expectNone(() => true);

    expect(firstResolved).toMatchObject({
      title: first.book.title,
      authors: first.book.authors,
      pageCount: 100,
      source: {
        editionId: 'OL2M',
        firstPublishYear: first.book.source.firstPublishYear,
      },
    });

    expect(secondResolved).toMatchObject({
      title: second.book.title,
      authors: second.book.authors,
      genres: second.book.genres,
      pageCount: 100,
      source: {
        editionId: 'OL2M',
        firstPublishYear: 1900,
        subjects: ['Fantasy'],
      },
    });

    expect(secondResolved).not.toBe(firstResolved);
  });
  it('shares an in-flight edition request without sharing caller-specific book metadata', () => {
    const result = parseSearchPage(payload, query, 1).results[0];

    const first = {
      ...result,
      book: {
        ...result.book,
        title: 'First work snapshot',
        authors: ['First author'],
        source: {
          ...result.book.source,
          firstPublishYear: 1800,
        },
      },
      matchedIsbn: '0140328726',
    };

    const second = {
      ...result,
      book: {
        ...result.book,
        title: 'Second work snapshot',
        authors: ['Second author'],
        source: {
          ...result.book.source,
          firstPublishYear: 1900,
        },
      },
      matchedIsbn: '0140328726',
    };

    let firstResolved: unknown;
    let secondResolved: unknown;

    client.resolveForAddition(first).subscribe((value) => (firstResolved = value));

    client.resolveForAddition(second).subscribe((value) => (secondResolved = value));

    tick();

    http.expectOne('https://openlibrary.org/isbn/9780140328721.json').flush({
      key: '/books/OL2M',
      works: [{ key: '/works/OL1W' }],
      isbn_13: ['9780140328721'],
      number_of_pages: 120,
    });

    expect(firstResolved).toMatchObject({
      title: 'First work snapshot',
      authors: ['First author'],
      pageCount: 120,
      source: {
        editionId: 'OL2M',
        firstPublishYear: 1800,
      },
    });

    expect(secondResolved).toMatchObject({
      title: 'Second work snapshot',
      authors: ['Second author'],
      pageCount: 120,
      source: {
        editionId: 'OL2M',
        firstPublishYear: 1900,
      },
    });

    expect(secondResolved).not.toBe(firstResolved);

    http.expectNone(() => true);
  });
});
