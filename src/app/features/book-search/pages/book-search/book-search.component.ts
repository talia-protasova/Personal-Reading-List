import { BookLoaderComponent } from '../../../../shared/ui/book-loader/book-loader.component';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { BookSearchService } from '../../services/book-search.service';
import { SearchMode } from '../../models/search.model';
import { searchErrorMessage } from '../../utils/search-error-message';
import { SearchResultComponent } from '../../components/search-result/search-result.component';

@Component({
  selector: 'app-book-search',
  imports: [SearchResultComponent, BookLoaderComponent],
  providers: [BookSearchService],
  templateUrl: './book-search.component.html',
  styleUrl: './book-search.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookSearchComponent {
  protected readonly search = inject(BookSearchService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  protected readonly mode = signal<SearchMode>('title');
  protected readonly query = signal('');
  protected readonly validation = signal<string | null>(null);
  private readonly queryInput = viewChild.required<ElementRef<HTMLInputElement>>('queryInput');
  private readonly moreButton = viewChild<ElementRef<HTMLButtonElement>>('moreButton');
  protected readonly errorMessage = searchErrorMessage;
  protected readonly resultScope = computed(() => {
    const state = this.search.state();
    return state.kind === 'idle' ? '' : `${state.query.mode}:${state.query.text}`;
  });
  protected readonly feedback = computed(() => {
    const state = this.search.state();
    if (state.kind === 'idle') return [];
    let text = '';
    if (state.kind === 'loading') text = 'Searching Open Library…';
    else if (state.kind === 'loading-more')
      text = `Loading more books. ${state.results.length} results remain available.`;
    else if (state.kind === 'ready')
      text = state.results.length
        ? `Showing ${state.results.length} of ${state.totalIsExact ? '' : 'about '}${state.total} results for “${state.query.text}”.`
        : `No books found for “${state.query.text}”. Try another title or search by author.`;
    else if (state.kind === 'pagination-error')
      text = `${state.results.length} results remain available.`;
    return [{ id: `${state.query.mode}:${state.query.text}:${state.page}:${state.kind}`, text }];
  });
  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed()).subscribe((params) => {
      const mode = params.get('mode');
      this.mode.set(mode === 'author' || mode === 'isbn' ? mode : 'title');
      this.query.set(params.get('q') ?? '');
      this.validation.set(null);
      if (params.has('q')) {
        this.runSearch(false);
      } else this.search.reset();
    });
  }
  protected changeMode(value: string): void {
    if (value === 'title' || value === 'author' || value === 'isbn') this.mode.set(value);
    this.validation.set(null);
  }
  protected changeQuery(value: string): void {
    this.query.set(value);
    this.validation.set(null);
  }
  protected submit(event: Event): void {
    event.preventDefault();
    if (!this.runSearch(true)) {
      this.queryInput().nativeElement.focus();
      return;
    }
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { mode: this.mode(), q: this.query().trim() },
    });
  }
  private runSearch(repeatCompleted: boolean): boolean {
    const valid = this.search.submit(
      { mode: this.mode(), text: this.query() },
      { repeatCompleted },
    );
    this.validation.set(
      valid
        ? null
        : this.mode() === 'isbn'
          ? 'Enter a valid ISBN-10 or ISBN-13. Spaces and hyphens are allowed.'
          : 'Enter a title or author to search.',
    );
    return valid;
  }
  protected loadMore(): void {
    this.search.loadMore();
  }
  protected retryPage(): void {
    this.moreButton()?.nativeElement.focus();
    this.search.retry();
  }
}
