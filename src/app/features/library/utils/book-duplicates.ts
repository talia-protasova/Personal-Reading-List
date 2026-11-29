import { Book } from '../models/book.model';
import { LibraryBook } from '../models/library.model';
import { isbn13 } from '../../../shared/utils/isbn';
import { normalizeSearch } from './library-filtering';

export type DuplicateMatch =
  | {
      readonly kind: 'confirmed';
      readonly entryId: string;
      readonly reason: 'work' | 'edition' | 'isbn';
    }
  | { readonly kind: 'possible'; readonly entryId: string; readonly reason: 'title-author' }
  | { readonly kind: 'none' };

export function findDuplicate(
  candidate: Omit<Book, 'id'>,
  items: readonly LibraryBook[],
): DuplicateMatch {
  let possible: DuplicateMatch = { kind: 'none' };
  const candidateIsbns = [candidate.isbn10, candidate.isbn13].flatMap((v) =>
    v ? (isbn13(v) ?? []) : [],
  );
  for (const { book, entry } of items) {
    if (candidate.source?.workId && candidate.source.workId === book.source?.workId)
      return { kind: 'confirmed', entryId: entry.id, reason: 'work' };
    if (candidate.source?.editionId && candidate.source.editionId === book.source?.editionId)
      return { kind: 'confirmed', entryId: entry.id, reason: 'edition' };
    if ([book.isbn10, book.isbn13].some((v) => v && candidateIsbns.includes(isbn13(v) ?? '')))
      return { kind: 'confirmed', entryId: entry.id, reason: 'isbn' };
    if (
      normalizeSearch(candidate.title) === normalizeSearch(book.title) &&
      candidate.authors.some((author) =>
        book.authors.some((existing) => normalizeSearch(author) === normalizeSearch(existing)),
      )
    )
      possible = { kind: 'possible', entryId: entry.id, reason: 'title-author' };
  }
  return possible;
}
