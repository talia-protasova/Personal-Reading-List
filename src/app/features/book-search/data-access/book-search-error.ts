import { HttpErrorResponse } from '@angular/common/http';
import { TimeoutError } from 'rxjs';
import { BookSearchError } from '../models/search.model';

export function classifySearchError(error: unknown, now = Date.now()): BookSearchError {
  if (error instanceof BookSearchError) return error;
  if (error instanceof TimeoutError) return new BookSearchError('timeout');
  if (!(error instanceof HttpErrorResponse)) return new BookSearchError('unexpected');
  if (error.status === 429) {
    const header = error.headers.get('Retry-After')?.trim();
    const seconds = header && /^\d+(?:\.\d+)?$/.test(header) ? Number(header) : NaN;
    const date = header ? Date.parse(header) : NaN;
    const retryAt = Number.isFinite(seconds) ? now + seconds * 1000 : date;
    return new BookSearchError(
      'rate-limit',
      Math.max(now + 1000, Number.isFinite(retryAt) ? retryAt : 0),
    );
  }
  if (error.status === 0) return new BookSearchError('network');
  if (error.status >= 500) return new BookSearchError('server');
  if (error.status >= 200 && error.status < 300) return new BookSearchError('invalid-response');
  return new BookSearchError('http');
}
