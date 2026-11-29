import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, defer, map, of, timeout } from 'rxjs';

import { CatalogBook } from '../../library/models/book.model';

import { BookSearchError, SearchPage, SearchQuery, SearchResult } from '../models/search.model';

import {
  SEARCH_FIELDS,
  SEARCH_PAGE_SIZE,
  applyEditionData,
  normalizeQuery,
  parseEditionData,
  parseSearchPage,
} from './open-library-mapping';

import { OpenLibraryRequests } from './open-library-requests';

const BASE_URL = 'https://openlibrary.org';
const REQUEST_TIMEOUT_MS = 12_000;

@Injectable({ providedIn: 'root' })
export class OpenLibraryClient {
  private readonly http = inject(HttpClient);
  private readonly requests = inject(OpenLibraryRequests);

  search(query: SearchQuery, page = 1): Observable<SearchPage> {
    return defer(() => {
      const normalized = normalizeQuery(query);

      if (!Number.isSafeInteger(page) || page < 1) {
        throw new BookSearchError('invalid-query');
      }

      const params = new HttpParams()
        .set(normalized.mode, normalized.text)
        .set('fields', SEARCH_FIELDS)
        .set('limit', SEARCH_PAGE_SIZE)
        .set('page', page);

      const cacheKey = `search:${params.toString()}`;

      return this.requests.request(cacheKey, () =>
        this.http
          .get<unknown>(`${BASE_URL}/search.json`, {
            params,
          })
          .pipe(
            timeout(REQUEST_TIMEOUT_MS),
            map((response) => parseSearchPage(response, normalized, page)),
          ),
      );
    });
  }

  resolveForAddition(result: SearchResult): Observable<CatalogBook> {
    const { book, matchedIsbn } = result;

    if (!matchedIsbn) {
      return of(book);
    }

    return defer(() => {
      const isbn = normalizeQuery({
        mode: 'isbn',
        text: matchedIsbn,
      }).text;

      const workId = book.source.workId;

      if (!workId) {
        throw new BookSearchError('invalid-response');
      }

      // Only validated edition metadata is cached.
      const cacheKey = `edition:${isbn}:${workId}`;

      return this.requests
        .request(cacheKey, () =>
          this.http.get<unknown>(`${BASE_URL}/isbn/${isbn}.json`).pipe(
            timeout(REQUEST_TIMEOUT_MS),
            map((response) => parseEditionData(response, workId, isbn)),
          ),
        )
        .pipe(
          // Each caller receives its own merged book snapshot.
          map((edition) => applyEditionData(edition, book)),
        );
    });
  }
}
