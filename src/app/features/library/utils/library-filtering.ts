import { LibraryBook } from '../models/library.model';
export interface LibraryFilters {
  readonly query: string;
  readonly genre: string;
  readonly author: string;
  readonly rating: string;
}
export const EMPTY_FILTERS: LibraryFilters = { query: '', genre: '', author: '', rating: '' };
export function normalizeSearch(value: string): string {
  return value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('en');
}
export function filterLibrary(
  items: readonly LibraryBook[],
  filters: LibraryFilters,
): LibraryBook[] {
  const query = normalizeSearch(filters.query);
  return items.filter(
    ({ book, entry, author }) =>
      (!query || normalizeSearch(`${book.title} ${author} ${entry.notes ?? ''}`).includes(query)) &&
      (!filters.genre || book.genres.includes(filters.genre)) &&
      (!filters.author || book.authors.includes(filters.author)) &&
      (!filters.rating ||
        (filters.rating === 'unrated'
          ? entry.rating === null
          : entry.rating === Number(filters.rating))),
  );
}
