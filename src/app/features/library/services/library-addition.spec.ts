import { TestBed } from '@angular/core/testing';
import { CatalogBook } from '../models/book.model';
import { GuestLibraryRepository, GUEST_LIBRARY_KEY } from '../data-access/guest-library.repository';
import { createGuestLibrary } from '../data-access/guest-library-seed';
import { isLibrary } from '../utils/library-validation';
import { LibraryService } from './library.service';
import { sortLibrary } from '../utils/library-sorting';
import { filterLibrary, EMPTY_FILTERS } from '../utils/library-filtering';

const book: CatalogBook = {
  title: 'A new external book',
  authors: [],
  coverUrl: null,
  isbn10: null,
  isbn13: null,
  pageCount: null,
  publisher: null,
  publishedDate: null,
  description: null,
  genres: ['Fiction'],
  source: {
    provider: 'open-library',
    workId: 'OL900W',
    editionId: null,
    firstPublishYear: 1920,
    subjects: ['Fiction'],
    coverId: null,
    url: 'https://openlibrary.org/works/OL900W',
  },
};
describe('External books at the library mutation boundary', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({});
  });
  afterEach(() => vi.restoreAllMocks());
  it.each(['want-to-read', 'currently-reading', 'read'] as const)(
    'adds %s with stable IDs, no invented reading history and self-contained saved metadata',
    (status) => {
      const library = TestBed.inject(LibraryService);
      const originals = library.items().map((i) => i.entry);
      const result = library.addBook(book, status);
      expect(result.kind).toBe('added');
      expect(library.total()).toBe(46);
      const added = library.items()[45];
      expect(added.book).toMatchObject(book);
      expect(added.entry).toMatchObject({
        status,
        progress: null,
        rating: null,
        notes: null,
        startedAt: null,
        finishedAt: null,
        readCount: 0,
      });
      expect(added.entry.id).not.toBe(added.book.id);
      expect(added.book.id).not.toBe('OL900W');
      expect(
        library
          .items()
          .slice(0, 45)
          .map((i) => i.entry),
      ).toEqual(originals);
      const snapshot = TestBed.inject(GuestLibraryRepository).load().library;
      expect(isLibrary(snapshot)).toBe(true);
      expect(snapshot.books[45]).toEqual(added.book);
      const restored = TestBed.runInInjectionContext(() => new LibraryService());
      expect(restored.items()[45]).toEqual(added);
    },
  );
  it('prevents rapid repeated additions and does not mutate or persist rejected duplicates', () => {
    const library = TestBed.inject(LibraryService);
    library.addBook(book);
    const repository = TestBed.inject(GuestLibraryRepository);
    const save = vi.spyOn(repository, 'save');
    const message = library.announcements()[0];
    expect(library.addBook(book)).toMatchObject({
      kind: 'confirmed',
      duplicate: { reason: 'work' },
    });
    expect(library.addBook(book, 'read', true).kind).toBe('confirmed');
    expect(library.total()).toBe(46);
    expect(save).not.toHaveBeenCalled();
    expect(library.announcements()[0]).toBe(message);
  });
  it('requires explicit confirmation for possible matches without fuzzy merging', () => {
    const library = TestBed.inject(LibraryService);
    const similar = { ...book, title: 'The Great Gatsby', authors: ['F. Scott Fitzgerald'] };
    expect(library.addBook(similar).kind).toBe('possible');
    expect(library.total()).toBe(45);
    expect(library.addBook(similar, 'want-to-read', true).kind).toBe('added');
    expect(library.total()).toBe(46);
  });
  it('uses ordinary search, status, memberships and removal for external entries', () => {
    const library = TestBed.inject(LibraryService);
    library.addBook(book);
    const entry = library.items()[45].entry;
    expect(
      filterLibrary(library.items(), { ...EMPTY_FILTERS, query: 'external', genre: 'Fiction' }),
    ).toHaveLength(1);
    library.setMembership(entry.id, 'favorites', true);
    library.moveEntry(entry.id, 'currently-reading');
    expect(library.collections()[0].entryIds).toContain(entry.id);
    library.removeEntry(entry.id);
    expect(library.total()).toBe(45);
    expect(library.collections()[0].entryIds).not.toContain(entry.id);
    expect(library.addBook(book).kind).toBe('added');
  });
  it('restores an actual legacy version-1 snapshot without reseeding removed entries or changing user information', () => {
    const seed = createGuestLibrary();
    const legacy = {
      ...seed,
      entries: seed.entries
        .slice(1)
        .map((e, index) =>
          index === 0 ? { ...e, notes: 'My preserved note', rating: 2, status: 'want-to-read' } : e,
        ),
      collections: seed.collections.map((c) => ({
        ...c,
        name: 'Personal favorites',
        entryIds: c.entryIds.filter((id) => id !== 'entry-01'),
      })),
    };
    window.sessionStorage.setItem(
      GUEST_LIBRARY_KEY,
      JSON.stringify({ version: 1, library: legacy }),
    );
    const save = vi.spyOn(Storage.prototype, 'setItem');
    const library = TestBed.inject(LibraryService);
    expect(library.total()).toBe(44);
    expect(save).not.toHaveBeenCalled();
    expect(library.addBook(book).kind).toBe('added');
    const restored = TestBed.inject(GuestLibraryRepository).load().library;
    expect(restored.entries.slice(0, 44)).toEqual(legacy.entries);
    expect(restored.collections).toEqual(legacy.collections);
    expect(restored.entries.some((e) => e.id === 'entry-01')).toBe(false);
  });
  it('rejects malformed source identities and preserves in-memory additions when storage fails', () => {
    const library = TestBed.inject(LibraryService);
    expect(library.addBook({ ...book, source: { ...book.source, workId: '../evil' } }).kind).toBe(
      'invalid',
    );
    expect(
      library.addBook({ ...book, source: { ...book.source, url: 'javascript:alert(1)' } }).kind,
    ).toBe('invalid');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(library.addBook(book).kind).toBe('added');
    expect(library.notice()).toContain('memory');
  });
  it('sorts and filters restored external books through the existing library pipeline', () => {
    const library = TestBed.inject(LibraryService);
    const second = {
      ...book,
      title: 'Zebra external book',
      authors: ['External Author'],
      source: { ...book.source, workId: 'OL901W', url: 'https://openlibrary.org/works/OL901W' },
    };
    library.addBook(second);
    library.addBook({ ...book, authors: ['External Author'] });
    const restored = TestBed.runInInjectionContext(() => new LibraryService());
    const matches = filterLibrary(restored.items(), {
      ...EMPTY_FILTERS,
      query: 'external',
      author: 'External Author',
      genre: 'Fiction',
      rating: 'unrated',
    });
    expect(matches).toHaveLength(2);
    expect(sortLibrary(matches, 'title', 'ascending').map((i) => i.book.title)).toEqual([
      'A new external book',
      'Zebra external book',
    ]);
    expect(sortLibrary(matches, 'title', 'descending').map((i) => i.book.title)).toEqual([
      'Zebra external book',
      'A new external book',
    ]);
    expect(restored.total()).toBe(47);
  });
  it('preserves removal after refresh without reseeding or losing other personal data', () => {
    const library = TestBed.inject(LibraryService);
    library.addBook(book);
    const added = library.items()[45];
    library.setMembership(added.entry.id, 'favorites', true);
    const originals = library.items().slice(0, 45);
    library.removeEntry(added.entry.id);
    const restored = TestBed.runInInjectionContext(() => new LibraryService());
    expect(restored.items()).toEqual(originals);
    expect(restored.collections()[0].entryIds).not.toContain(added.entry.id);
    expect(restored.items().some((item) => item.book.source?.workId === book.source.workId)).toBe(
      false,
    );
  });
});
