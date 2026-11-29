import { Injectable, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  EMPTY,
  Observable,
  Subject,
  catchError,
  exhaustMap,
  startWith,
  switchMap,
  tap,
} from 'rxjs';

import { OpenLibraryClient } from '../data-access/open-library.client';
import { classifySearchError } from '../data-access/book-search-error';
import { normalizeQuery } from '../data-access/open-library-mapping';
import { BookSearchError, SearchPage, SearchQuery, SearchResult } from '../models/search.model';

interface SearchData {
  readonly query: SearchQuery;
  readonly results: readonly SearchResult[];
  readonly page: number;
  readonly total: number;
  readonly totalIsExact: boolean;
  readonly hasMore: boolean;
  readonly skipped: number;
}

interface SearchRequest {
  readonly query: SearchQuery | null;
  readonly error?: BookSearchError;
}

interface SearchOptions {
  readonly repeatCompleted?: boolean;
}

export type SearchState =
  | { readonly kind: 'idle' }
  | (SearchData & {
      readonly kind: 'loading' | 'ready' | 'loading-more';
    })
  | (SearchData & {
      readonly kind: 'error' | 'pagination-error';
      readonly error: BookSearchError;
    });

const EMPTY_RESULTS: readonly SearchResult[] = [];

/**
 * Page-scoped search state and request orchestration.
 *
 * Destruction cancels active search and pagination requests.
 */
@Injectable()
export class BookSearchService {
  private readonly client = inject(OpenLibraryClient);

  private readonly stateValue = signal<SearchState>({
    kind: 'idle',
  });

  private readonly searches = new Subject<SearchRequest>();
  private readonly pages = new Subject<void>();

  readonly state = this.stateValue.asReadonly();

  readonly results = computed(() => {
    const state = this.state();

    return state.kind === 'idle' ? EMPTY_RESULTS : state.results;
  });

  constructor() {
    this.searches
      .pipe(
        switchMap(({ query, error }) => this.startSession(query, error)),
        takeUntilDestroyed(),
      )
      .subscribe();
  }

  /**
   * URL restoration can retain an existing search session,
   * while explicit submissions may repeat completed searches.
   */
  submit(query: SearchQuery, options: SearchOptions = {}): boolean {
    let normalized: SearchQuery;

    try {
      normalized = normalizeQuery(query);
    } catch {
      this.searches.next({
        query,
        error: new BookSearchError('invalid-query'),
      });

      return false;
    }

    if (shouldReuseSearch(this.state(), normalized, options)) {
      return true;
    }

    this.searches.next({ query: normalized });

    return true;
  }

  reset(): void {
    this.searches.next({ query: null });
  }

  loadMore(): void {
    const state = this.state();

    if (state.kind === 'ready' && state.hasMore) {
      this.pages.next();
    }
  }

  retry(): void {
    const state = this.state();

    if (state.kind === 'pagination-error') {
      this.pages.next();
      return;
    }

    if (state.kind === 'error' && state.error.kind !== 'invalid-query') {
      this.submit(state.query);
    }
  }

  private startSession(query: SearchQuery | null, error?: BookSearchError): Observable<SearchPage> {
    if (query === null) {
      this.stateValue.set({ kind: 'idle' });

      return EMPTY;
    }

    const data = createInitialSearchData(query);

    if (error) {
      this.stateValue.set({
        ...data,
        kind: 'error',
        error,
      });

      return EMPTY;
    }

    this.stateValue.set({
      ...data,
      kind: 'loading',
    });

    return this.pages.pipe(
      startWith(undefined),
      exhaustMap(() => this.loadPage()),
    );
  }

  private loadPage(): Observable<SearchPage> {
    const current = this.state();

    if (current.kind === 'idle') {
      return EMPTY;
    }

    const data = getSearchData(current);

    if (current.kind !== 'loading') {
      this.stateValue.set({
        ...data,
        kind: data.page === 0 ? 'loading' : 'loading-more',
      });
    }

    return this.client.search(data.query, data.page + 1).pipe(
      tap((page) => {
        this.stateValue.set({
          ...appendSearchPage(data, page),
          kind: 'ready',
        });
      }),
      catchError((error: unknown) => {
        this.stateValue.set({
          ...data,
          kind: data.page === 0 ? 'error' : 'pagination-error',
          error: classifySearchError(error),
        });

        return EMPTY;
      }),
    );
  }
}

function createInitialSearchData(query: SearchQuery): SearchData {
  return {
    query,
    results: EMPTY_RESULTS,
    page: 0,
    total: 0,
    totalIsExact: false,
    hasMore: false,
    skipped: 0,
  };
}

function getSearchData(state: Exclude<SearchState, { kind: 'idle' }>): SearchData {
  const { query, results, page, total, totalIsExact, hasMore, skipped } = state;

  return {
    query,
    results,
    page,
    total,
    totalIsExact,
    hasMore,
    skipped,
  };
}

function shouldReuseSearch(
  state: SearchState,
  query: SearchQuery,
  options: SearchOptions,
): boolean {
  if (state.kind === 'idle') {
    return false;
  }

  const isSameQuery = state.query.mode === query.mode && state.query.text === query.text;

  if (!isSameQuery) {
    return false;
  }

  const isLoading = state.kind === 'loading' || state.kind === 'loading-more';

  return isLoading || options.repeatCompleted === false;
}

/**
 * Known work IDs deduplicate results within and across pages.
 *
 * Missing work IDs are not evidence that books are identical.
 */
export function appendSearchPage(data: SearchData, page: SearchPage): SearchData {
  const seen = new Set<string>();

  for (const result of data.results) {
    const id = result.book.source.workId;

    if (id) {
      seen.add(id);
    }
  }

  const added = page.results.filter((result) => {
    const id = result.book.source.workId;

    if (!id) {
      return true;
    }

    if (seen.has(id)) {
      return false;
    }

    seen.add(id);

    return true;
  });

  return {
    ...page,
    query: data.query,
    results: [...data.results, ...added],
    skipped: data.skipped + page.skipped,
  };
}
