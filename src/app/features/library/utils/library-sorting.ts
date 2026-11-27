import { LibraryBook } from '../models/library.model';
export const SORT_OPTIONS = [
  { id: 'title', label: 'Title' },
  { id: 'author', label: 'Author' },
  { id: 'addedAt', label: 'Date added' },
  { id: 'finishedAt', label: 'Date finished' },
  { id: 'rating', label: 'Rating' },
] as const;
export type LibrarySort = (typeof SORT_OPTIONS)[number]['id'];
export type SortDirection = 'ascending' | 'descending';
const collator = new Intl.Collator('en', { sensitivity: 'base', numeric: true });
export function sortLibrary(
  items: readonly LibraryBook[],
  sort: LibrarySort,
  direction: SortDirection,
): LibraryBook[] {
  const value = (item: LibraryBook): string | number | null => {
    switch (sort) {
      case 'title':
        return item.book.title;
      case 'author':
        return item.author;
      default:
        return item.entry[sort];
    }
  };
  return [...items].sort((a, b) => {
    const left = value(a);
    const right = value(b);
    if (left === null && right !== null) return 1;
    if (right === null && left !== null) return -1;
    const comparison =
      left === null || right === null
        ? 0
        : typeof left === 'number' && typeof right === 'number'
          ? left - right
          : collator.compare(String(left), String(right));
    return (
      comparison * (direction === 'ascending' ? 1 : -1) ||
      collator.compare(a.book.title, b.book.title) ||
      a.entry.id.localeCompare(b.entry.id)
    );
  });
}
