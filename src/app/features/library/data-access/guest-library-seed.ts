import catalog from '../../../../../data/sample-books.json';
import reading from './guest-reading-seed.json';
import { Library } from '../models/library.model';
import { LibraryEntry } from '../models/library-entry.model';
import { isReadingStatus } from '../models/reading-status.model';
import { normalizeBook } from '../utils/book-normalization';

// Only these progress values are synthetic demonstration data. CSV dates are unchanged.
const DEMO_PROGRESS: Readonly<Record<string, number>> = {
  'book-10': 189,
  'book-24': 543,
  'book-34': 112,
  'book-44': 76,
};
export function createGuestLibrary(): Library {
  const books = catalog.map((book, index) =>
    normalizeBook(book, `book-${String(index + 1).padStart(2, '0')}`),
  );
  const entries: LibraryEntry[] = reading.map(({ favorite: _favorite, ...source }) => {
    void _favorite;
    if (!isReadingStatus(source.status)) throw new Error('Invalid guest seed status');
    return {
      ...source,
      status: source.status,
      progress:
        source.status === 'currently-reading'
          ? { type: 'pages', currentPage: DEMO_PROGRESS[source.bookId] ?? 0 }
          : null,
    };
  });
  return {
    books,
    entries,
    collections: [
      {
        id: 'favorites',
        name: 'Favorites',
        position: 0,
        entryIds: reading.filter((row) => row.favorite).map((row) => row.id),
      },
    ],
  };
}
