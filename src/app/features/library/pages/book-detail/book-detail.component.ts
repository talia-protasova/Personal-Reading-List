import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, effect, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { LibraryService } from '../../services/library.service';
import { LIBRARY_PATHS } from '../../library-navigation';
import { READING_STATUSES, isReadingStatus } from '../../models/reading-status.model';
import { BookCoverComponent } from '../../../../shared/ui/book-cover/book-cover.component';
import { ProgressComponent } from '../../../../shared/ui/progress/progress.component';
import { ConfirmationComponent } from '../../components/confirmation/confirmation.component';
@Component({
  selector: 'app-book-detail',
  imports: [RouterLink, DatePipe, BookCoverComponent, ProgressComponent, ConfirmationComponent],
  templateUrl: './book-detail.component.html',
  styleUrl: './book-detail.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookDetailComponent {
  protected readonly library = inject(LibraryService);
  protected readonly paths = LIBRARY_PATHS;
  protected readonly statuses = READING_STATUSES;
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly item = computed(() =>
    this.library.items().find((item) => item.entry.id === this.params().get('entryId')),
  );
  protected readonly memberships = computed(() =>
    this.library.collections().map((collection) => ({
      ...collection,
      included: collection.entryIds.includes(this.item()?.entry.id ?? ''),
    })),
  );
  protected readonly facts = computed(() => {
    const item = this.item();
    if (!item) return [];
    return [
      {
        label: 'Pages',
        value: item.book.pageCount ? String(item.book.pageCount) : 'Page count unavailable',
      },
      { label: 'First published', value: item.book.source?.firstPublishYear?.toString() ?? null },
      {
        label: item.book.source ? 'Edition published' : 'Published',
        value: item.book.publishedDate,
      },
      { label: 'Publisher', value: item.book.publisher },
      { label: 'ISBN-10', value: item.book.isbn10 },
      { label: 'ISBN-13', value: item.book.isbn13 },
      { label: 'Genres', value: item.book.genres.join(', ') || null },
    ].filter((fact) => fact.value !== null);
  });
  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.item()?.book.title ?? 'Book not found'}: Bookshelf`));
  }
  protected changeStatus(value: string): void {
    const item = this.item();
    if (item && isReadingStatus(value)) this.library.moveEntry(item.entry.id, value);
  }
  protected remove(): void {
    const item = this.item();
    if (!item) return;
    this.library.removeEntry(item.entry.id);
    void this.router.navigateByUrl(this.paths.overview);
  }
}
