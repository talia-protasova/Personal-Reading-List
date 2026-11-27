import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { LibraryService } from '../../services/library.service';
import { BookGridComponent } from '../../components/book-grid/book-grid.component';
import { LibraryToolbarComponent } from '../../components/library-toolbar/library-toolbar.component';
import {
  EMPTY_FILTERS,
  LibraryFilters,
  filterLibrary,
  normalizeSearch,
} from '../../utils/library-filtering';
import { LibrarySort, SortDirection, sortLibrary } from '../../utils/library-sorting';
import { LIBRARY_PATHS } from '../../library-navigation';
@Component({
  selector: 'app-library-overview',
  imports: [RouterLink, BookGridComponent, LibraryToolbarComponent],
  templateUrl: './library-overview.component.html',
  styleUrl: './library-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryOverviewComponent {
  protected readonly library = inject(LibraryService);
  protected readonly paths = LIBRARY_PATHS;
  private readonly route = inject(ActivatedRoute);
  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });
  protected readonly status = computed(() => this.params().get('status'));
  protected readonly collectionId = computed(() => this.params().get('collectionId'));
  protected readonly shelf = computed(() =>
    this.library.shelves().find((s) => s.id === this.status()),
  );
  protected readonly collection = computed(() =>
    this.library.collections().find((c) => c.id === this.collectionId()),
  );
  protected readonly overview = computed(() => !this.status() && !this.collectionId());
  protected readonly missing = computed(
    () => (!!this.status() && !this.shelf()) || (!!this.collectionId() && !this.collection()),
  );
  protected readonly heading = computed(() =>
    this.overview()
      ? 'Guest library'
      : (this.shelf()?.label ??
        this.collection()?.name ??
        (this.status() ? 'Shelf not found' : 'Collection not found')),
  );
  protected readonly source = computed(() =>
    this.library
      .items()
      .filter(
        (item) =>
          this.overview() ||
          (this.shelf() && item.entry.status === this.shelf()?.id) ||
          this.collection()?.entryIds.includes(item.entry.id),
      ),
  );
  protected readonly filters = signal<LibraryFilters>(EMPTY_FILTERS);
  protected readonly sort = signal<LibrarySort>('title');
  protected readonly direction = signal<SortDirection>('ascending');
  protected readonly filtered = computed(() => {
    const { query, ...filters } = this.filters();
    return !!normalizeSearch(query) || Object.values(filters).some(Boolean);
  });
  protected readonly results = computed(() =>
    sortLibrary(filterLibrary(this.source(), this.filters()), this.sort(), this.direction()),
  );
  protected readonly previews = computed(() =>
    [
      ...this.library.shelves().map((shelf) => ({
        id: shelf.id,
        name: shelf.label,
        path: this.paths.shelf(shelf.id),
        items: this.results().filter((item) => item.entry.status === shelf.id),
      })),
      ...this.library.collections().map((c) => ({
        id: c.id,
        name: c.name,
        path: this.paths.collection(c.id),
        items: this.results().filter((item) => c.entryIds.includes(item.entry.id)),
      })),
    ].map((preview) => ({ ...preview, visibleItems: preview.items.slice(0, 4) })),
  );
  constructor() {
    const title = inject(Title);
    effect(() => title.setTitle(`${this.heading()} — Bookshelf`));
  }
  protected reset(): void {
    this.filters.set(EMPTY_FILTERS);
    this.sort.set('title');
    this.direction.set('ascending');
  }
}
