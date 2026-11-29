import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { classifySearchError } from './book-search-error';
import { BookSearchError } from '../models/search.model';

describe('Search error classification', () => {
  it('distinguishes unexpected internal failures from network and malformed upstream data', () => {
    expect(classifySearchError(new Error('internal')).kind).toBe('unexpected');
    expect(classifySearchError(new HttpErrorResponse({ status: 0 })).kind).toBe('network');
    expect(classifySearchError(new HttpErrorResponse({ status: 200 })).kind).toBe(
      'invalid-response',
    );
    const invalid = new BookSearchError('invalid-response');
    expect(classifySearchError(invalid)).toBe(invalid);
  });
  it('handles malformed and past Retry-After values without weakening the request budget', () => {
    for (const value of ['invalid', '0', 'Wed, 01 Jan 2020 00:00:00 GMT', '9'.repeat(400)]) {
      const now = Date.UTC(2026, 10, 27);
      const error = classifySearchError(
        new HttpErrorResponse({ status: 429, headers: new HttpHeaders({ 'Retry-After': value }) }),
        now,
      );
      expect(error.retryAt).toBe(now + 1000);
    }
  });
});
