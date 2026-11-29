import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { appendSearchPage, BookSearchService } from './book-search.service';

const dune = { mode: 'title', text: 'Dune' } as const;
const page = (start = 0, keys = [1], total = 30) => ({
  numFound: total,
  start,
  docs: keys.map((key) => ({ key: `/works/OL${key}W`, title: `Book ${key}` })),
});
describe('External search orchestration', () => {
  let service: BookSearchService;
  let http: HttpTestingController;
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), BookSearchService],
    });
    service = TestBed.inject(BookSearchService);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => {
    http.verify();
    TestBed.resetTestingModule();
    vi.useRealTimers();
  });
  const tick = (ms = 0) => vi.advanceTimersByTime(ms);
  const request = () => http.expectOne((r) => r.url.endsWith('/search.json'));
  it('starts idle and makes no request until explicit submission', () => {
    expect(service.state().kind).toBe('idle');
    tick(1000);
    http.expectNone(() => true);
    service.submit(dune);
    expect(service.state().kind).toBe('loading');
    tick();
    request().flush(page());
    expect(service.state().kind).toBe('ready');
    expect(service.results()).toHaveLength(1);
  });
  it('deduplicates normalized submissions before and during requests', () => {
    service.submit(dune);
    service.submit({ ...dune, text: ' Dune ' });
    tick();
    const only = request();
    service.submit(dune);
    http.expectNone(() => true);
    only.flush(page());
    service.submit(dune);
    tick(1000);
    http.expectNone(() => true);
  });
  it('cancels obsolete active/queued searches and never clears a newer loading state', () => {
    service.submit(dune);
    tick();
    const old = request();
    service.submit({ mode: 'title', text: 'It' });
    expect(old.cancelled).toBe(true);
    service.submit({ mode: 'author', text: 'Le Guin' });
    tick(999);
    http.expectNone(() => true);
    expect(service.state().kind).toBe('loading');
    tick(1);
    const latest = request();
    expect(latest.request.params.get('author')).toBe('Le Guin');
    latest.flush(page(0, [3]));
    expect(service.results().map((r) => r.book.source.workId)).toEqual(['OL3W']);
  });
  it('appends unique work results, prevents duplicate page starts and stops at the end', () => {
    service.submit(dune);
    tick();
    request().flush(page());
    service.loadMore();
    service.loadMore();
    expect(service.state().kind).toBe('loading-more');
    expect(service.results()).toHaveLength(1);
    tick(1000);
    const next = request();
    expect(next.request.params.get('page')).toBe('2');
    next.flush(page(24, [1, 2], 26));
    expect(service.results()).toHaveLength(2);
    service.loadMore();
    tick(1000);
    http.expectNone(() => true);
  });
  it('retains results/query on page failure and retries only the failed page', () => {
    service.submit(dune);
    tick();
    request().flush(page());
    service.loadMore();
    tick(1000);
    request().flush({}, { status: 500, statusText: 'Failure' });
    expect(service.state()).toMatchObject({ kind: 'pagination-error', page: 1, query: dune });
    expect(service.results()).toHaveLength(1);
    service.retry();
    service.retry();
    tick(1000);
    const retry = request();
    expect(retry.request.params.get('page')).toBe('2');
    retry.flush(page(24, [2], 25));
    expect(service.state().kind).toBe('ready');
    expect(service.results()).toHaveLength(2);
  });
  it('preserves recoverable query errors and distinguishes empty results from invalid input', () => {
    service.submit(dune);
    tick();
    request().error(new ProgressEvent('error'));
    expect(service.state()).toMatchObject({
      kind: 'error',
      query: dune,
      error: { kind: 'network' },
    });
    service.retry();
    tick(1000);
    request().flush(page(0, [], 0));
    expect(service.state()).toMatchObject({ kind: 'ready', results: [], total: 0 });
    service.submit({ mode: 'isbn', text: 'invalid' });
    service.retry();
    tick(1000);
    expect(service.state()).toMatchObject({ kind: 'error', error: { kind: 'invalid-query' } });
    http.expectNone(() => true);
  });
  it('cancels requests when its feature injector is destroyed', () => {
    service.submit(dune);
    tick();
    const active = request();
    TestBed.resetTestingModule();
    expect(active.cancelled).toBe(true);
  });
  it('explicitly repeats completed searches from cache and fetches again after expiry', () => {
    service.submit(dune);
    tick();
    request().flush(page());
    service.submit(dune);
    expect(service.state().kind).toBe('ready');
    http.expectNone(() => true);
    tick(300_000);
    service.submit(dune);
    expect(service.state().kind).toBe('loading');
    tick();
    request().flush(page(0, [2]));
    expect(service.results()[0].book.source.workId).toBe('OL2W');
  });
  it('deduplicates each incoming page and previous pages without collapsing absent work identifiers', () => {
    const library = TestBed.inject(BookSearchService);
    library.submit(dune);
    tick();
    request().flush(page());
    const state = library.state();
    if (state.kind === 'idle') throw new Error('Expected results');
    const original = state.results[0];
    const second = {
      ...original,
      book: { ...original.book, source: { ...original.book.source, workId: 'OL2W' } },
    };
    const unknown = {
      ...original,
      book: { ...original.book, source: { ...original.book.source, workId: null } },
    };
    const result = appendSearchPage(state, {
      results: [original, second, second, unknown, unknown],
      page: 2,
      total: 6,
      totalIsExact: false,
      skipped: 0,
      hasMore: false,
    });
    expect(result.results.map((r) => r.book.source.workId)).toEqual(['OL1W', 'OL2W', null, null]);
  });
  it('distinguishes URL restoration from an explicit repeated submission', () => {
    expect(service.submit(dune)).toBe(true);
    tick();
    request().flush(page());
    const completed = service.state();
    expect(service.submit({ ...dune, text: ' Dune ' }, { repeatCompleted: false })).toBe(true);
    expect(service.state()).toBe(completed);
    http.expectNone(() => true);
    expect(service.submit(dune)).toBe(true);
    expect(service.state().kind).toBe('ready');
    expect(service.state()).not.toBe(completed);
    http.expectNone(() => true);
    expect(service.submit({ mode: 'isbn', text: 'invalid' })).toBe(false);
    expect(service.state()).toMatchObject({ kind: 'error', error: { kind: 'invalid-query' } });
  });
  it.each(['error', 'pagination-error'] as const)(
    'retains restored %s until explicit retry',
    (kind) => {
      service.submit(dune);
      tick();
      if (kind === 'pagination-error') {
        request().flush(page());
        service.loadMore();
        tick(1000);
      }
      request().flush({}, { status: 503, statusText: 'Failure' });
      const failed = service.state();
      service.submit(dune, { repeatCompleted: false });
      tick(1000);
      expect(service.state()).toBe(failed);
      http.expectNone(() => true);
      service.retry();
      tick();
      const retried = request();
      expect(retried.request.params.get('page')).toBe(kind === 'error' ? '1' : '2');
      retried.flush(kind === 'error' ? page() : page(24, [2], 25));
      expect(service.state().kind).toBe('ready');
    },
  );
});
