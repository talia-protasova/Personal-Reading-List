import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { LibraryFilters } from '../../utils/library-filtering';
import { LibrarySort, SORT_OPTIONS, SortDirection } from '../../utils/library-sorting';
@Component({
  selector: 'app-library-toolbar',
  templateUrl: './library-toolbar.component.html',
  styleUrl: './library-toolbar.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryToolbarComponent {
  readonly filters = input.required<LibraryFilters>();
  readonly genres = input.required<readonly string[]>();
  readonly authors = input.required<readonly string[]>();
  readonly ratings = input.required<readonly (number | null)[]>();
  readonly sort = input.required<LibrarySort>();
  readonly direction = input.required<SortDirection>();
  readonly filtersChange = output<LibraryFilters>();
  readonly sortChange = output<LibrarySort>();
  readonly directionChange = output<SortDirection>();
  readonly resetRequested = output<void>();
  protected readonly activeFilterCount = computed(() => {
    const { genre, author, rating } = this.filters();
    return [genre, author, rating].filter(Boolean).length;
  });
  protected readonly sorts = SORT_OPTIONS;
  protected changeFilter(key: keyof LibraryFilters, value: string): void {
    this.filtersChange.emit({ ...this.filters(), [key]: value });
  }
  protected changeSort(value: string): void {
    const option = SORT_OPTIONS.find((sort) => sort.id === value);
    if (option) this.sortChange.emit(option.id);
  }
  protected changeDirection(value: string): void {
    if (value === 'ascending' || value === 'descending') this.directionChange.emit(value);
  }
}
