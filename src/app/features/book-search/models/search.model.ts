import { CatalogBook } from '../../library/models/book.model';

export type SearchMode = 'title' | 'author' | 'isbn';
export interface SearchQuery {
  readonly mode: SearchMode;
  readonly text: string;
}
export interface SearchResult {
  readonly book: CatalogBook;
  /** Only an ISBN-mode query, not any ISBN from a work's aggregated editions. */
  readonly matchedIsbn: string | null;
}
export interface SearchPage {
  readonly results: readonly SearchResult[];
  readonly page: number;
  readonly total: number;
  readonly totalIsExact: boolean;
  readonly hasMore: boolean;
  readonly skipped: number;
}
export type SearchErrorKind =
  | 'invalid-query'
  | 'network'
  | 'timeout'
  | 'rate-limit'
  | 'server'
  | 'http'
  | 'invalid-response'
  | 'unexpected';

export class BookSearchError extends Error {
  constructor(
    readonly kind: SearchErrorKind,
    readonly retryAt: number | null = null,
  ) {
    super(kind);
    this.name = 'BookSearchError';
  }
}
