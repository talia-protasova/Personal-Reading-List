import { BookLoaderComponent } from '../../../../shared/ui/book-loader/book-loader.component';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookCoverComponent } from '../../../../shared/ui/book-cover/book-cover.component';
import { LibraryService } from '../../../library/services/library.service';
import { CatalogBook } from '../../../library/models/book.model';
import {
  READING_STATUSES,
  ReadingStatus,
  isReadingStatus,
} from '../../../library/models/reading-status.model';
import { LIBRARY_PATHS } from '../../../library/library-navigation';
import { OpenLibraryClient } from '../../data-access/open-library.client';
import { BookSearchError, SearchResult } from '../../models/search.model';
import { searchErrorMessage } from '../../utils/search-error-message';

@Component({
  selector: 'app-search-result',
  imports: [RouterLink, BookCoverComponent, BookLoaderComponent],
  templateUrl: './search-result.component.html',
  styleUrl: './search-result.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SearchResultComponent {
  readonly result = input.required<SearchResult>();
  private readonly library = inject(LibraryService);
  private readonly client = inject(OpenLibraryClient);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  protected readonly paths = LIBRARY_PATHS;
  protected readonly statuses = READING_STATUSES;
  protected readonly status = signal<ReadingStatus>('want-to-read');
  protected readonly pending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly confirming = signal(false);
  private readonly resolved = signal<CatalogBook | null>(null);
  protected readonly book = computed(() => this.resolved() ?? this.result().book);
  protected readonly author = computed(() => this.book().authors.join(', '));
  protected readonly duplicate = computed(() => this.library.duplicate(this.book()));
  protected readonly existing = computed(() => {
    const duplicate = this.duplicate();
    return duplicate.kind === 'none'
      ? null
      : (this.library.items().find((i) => i.entry.id === duplicate.entryId) ?? null);
  });
  private readonly addButton = viewChild<ElementRef<HTMLButtonElement>>('addButton');
  private readonly existingLink = viewChild<ElementRef<HTMLAnchorElement>>('existingLink');
  private readonly cancelButton = viewChild<ElementRef<HTMLButtonElement>>('cancelButton');
  protected changeStatus(value: string): void {
    if (isReadingStatus(value)) this.status.set(value);
  }
  protected add(): void {
    if (this.pending() || this.confirming() || this.duplicate().kind === 'confirmed') return;
    this.error.set(null);
    this.pending.set(true);
    this.client
      .resolveForAddition(this.result())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (book) => {
          this.resolved.set(book);
          this.pending.set(false);
          this.commit(false);
        },
        error: (error: unknown) => {
          this.pending.set(false);
          this.error.set(
            error instanceof BookSearchError
              ? searchErrorMessage(error)
              : 'This book couldn’t be added. Please try again.',
          );
        },
      });
  }
  private commit(allowPossible: boolean): void {
    const moveFocus = allowPossible || document.activeElement === this.addButton()?.nativeElement;
    const result = this.library.addBook(this.book(), this.status(), allowPossible);
    if (result.kind === 'possible') {
      this.confirming.set(true);
      if (moveFocus)
        afterNextRender(() => this.cancelButton()?.nativeElement.focus(), {
          injector: this.injector,
        });
    } else if (result.kind === 'invalid') {
      this.error.set('This book has incomplete or inconsistent information and couldn’t be added.');
    } else {
      this.confirming.set(false);
      if (moveFocus)
        afterNextRender(() => this.existingLink()?.nativeElement.focus({ preventScroll: true }), {
          injector: this.injector,
        });
    }
  }
  protected confirm(): void {
    if (this.confirming()) this.commit(true);
  }
  protected cancel(): void {
    this.confirming.set(false);
    afterNextRender(() => this.addButton()?.nativeElement.focus({ preventScroll: true }), {
      injector: this.injector,
    });
  }
}
