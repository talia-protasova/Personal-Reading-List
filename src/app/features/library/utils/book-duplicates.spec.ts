import { createGuestLibrary } from '../data-access/guest-library-seed';
import { CatalogBook } from '../models/book.model';
import { LibraryBook } from '../models/library.model';
import { findDuplicate } from './book-duplicates';

const base = createGuestLibrary().books[0];
const source = {
  provider: 'open-library',
  workId: 'OL1W',
  editionId: 'OL1M',
  firstPublishYear: null,
  coverId: null,
  subjects: [],
  url: 'https://openlibrary.org/books/OL1M',
} as const;
const candidate: CatalogBook = { ...base, source };
const item: LibraryBook = {
  book: candidate as LibraryBook['book'],
  entry: createGuestLibrary().entries[0],
  author: '',
  statusLabel: '',
  progress: null,
};
describe('Book duplicate classification', () => {
  it.each([
    [{ ...candidate, isbn10: null, isbn13: null }, 'work'],
    [
      { ...candidate, source: { ...source, workId: 'OL2W' }, isbn10: null, isbn13: null },
      'edition',
    ],
    [{ ...candidate, source: { ...source, workId: 'OL2W', editionId: 'OL2M' } }, 'isbn'],
  ] as const)('confirms only strong identifier matches (%s)', (book, reason) => {
    expect(findDuplicate(book, [item])).toMatchObject({
      kind: 'confirmed',
      reason,
      entryId: item.entry.id,
    });
  });
  it('recognizes equivalent ISBN-10/13 with leading zeros', () => {
    expect(
      findDuplicate({ ...candidate, source: undefined, isbn10: '0140328726', isbn13: null }, [
        { ...item, book: { ...base, isbn10: null, isbn13: '9780140328721' } },
      ]),
    ).toMatchObject({ kind: 'confirmed', reason: 'isbn' });
  });
  it('reports matching normalized title and author as possible, never confirmed', () => {
    const book = { ...candidate, isbn10: null, isbn13: null, title: ' THE  GREAT GATSBY ' };
    expect(
      findDuplicate(book, [{ ...item, book: { ...base, isbn10: null, isbn13: null } }]),
    ).toMatchObject({ kind: 'possible' });
    expect(
      findDuplicate({ ...book, authors: ['Someone else'] }, [
        { ...item, book: { ...base, isbn10: null, isbn13: null } },
      ]),
    ).toEqual({ kind: 'none' });
    expect(
      findDuplicate({ ...book, title: 'Another work', isbn13: 'invalid' }, [
        { ...item, book: { ...base, isbn10: null, isbn13: 'invalid' } },
      ]),
    ).toEqual({ kind: 'none' });
  });
  it('prioritizes a confirmed match over an earlier possible match', () => {
    expect(
      findDuplicate(candidate, [{ ...item, book: { ...base, isbn10: null, isbn13: null } }, item])
        .kind,
    ).toBe('confirmed');
  });
});
