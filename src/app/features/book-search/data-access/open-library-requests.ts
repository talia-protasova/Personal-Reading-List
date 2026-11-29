import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  BehaviorSubject,
  NEVER,
  Observable,
  catchError,
  defer,
  finalize,
  filter,
  repeat,
  of,
  shareReplay,
  switchMap,
  take,
  tap,
  timer,
} from 'rxjs';
import { classifySearchError } from './book-search-error';

const CACHE_TTL = 300_000;
const CACHE_LIMIT = 50;

/** Feature-local metadata budget: two in flight, starts at least one second apart. */
@Injectable({ providedIn: 'root' })
export class OpenLibraryRequests {
  private readonly destroyRef = inject(DestroyRef);
  private readonly changed = new BehaviorSubject<void>(undefined);
  private active = 0;
  private nextStart = 0;
  private readonly cache = new Map<string, { readonly expires: number; readonly value: unknown }>();
  private readonly pending = new Map<string, Observable<unknown>>();

  request<T>(key: string, operation: () => Observable<T>): Observable<T> {
    return defer(() => {
      const cached = this.cache.get(key);
      if (cached && cached.expires > Date.now()) {
        this.cache.delete(key);
        this.cache.set(key, cached);
        return of(cached.value as T);
      }
      this.cache.delete(key);
      const shared = this.pending.get(key);
      if (shared) return shared as Observable<T>;
      const request = this.waitForStart().pipe(
        switchMap(() =>
          defer(operation).pipe(
            catchError((error: unknown) => {
              const failure = classifySearchError(error);
              if (failure.retryAt !== null) {
                this.nextStart = Math.max(this.nextStart, failure.retryAt);
                this.changed.next();
              }
              throw failure;
            }),
            finalize(() => {
              this.active--;
              this.changed.next();
            }),
          ),
        ),
        tap((value) => {
          for (const [key, item] of this.cache)
            if (item.expires <= Date.now()) this.cache.delete(key);
          this.cache.set(key, { value, expires: Date.now() + CACHE_TTL });
          while (this.cache.size > CACHE_LIMIT) {
            const oldest = this.cache.keys().next();
            if (!oldest.done) this.cache.delete(oldest.value);
          }
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pending.delete(key)),
        shareReplay({ bufferSize: 1, refCount: true }),
      );
      this.pending.set(key, request);
      return request;
    });
  }

  private waitForStart(): Observable<number> {
    return this.changed.pipe(
      switchMap(() =>
        this.active >= 2
          ? NEVER
          : defer(() =>
              timer(Math.min(2_147_483_647, Math.max(0, this.nextStart - Date.now()))),
            ).pipe(
              repeat(),
              filter(() => Date.now() >= this.nextStart),
            ),
      ),
      take(1),
      tap(() => {
        this.active++;
        this.nextStart = Date.now() + 1000;
        this.changed.next();
      }),
    );
  }
}
