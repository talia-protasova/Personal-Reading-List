import { TestBed } from '@angular/core/testing';
import { LibraryService } from './library.service';
import { GuestLibraryRepository } from '../data-access/guest-library.repository';
import { isLibrary } from '../utils/library-validation';

describe('Library state', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({});
  });
  afterEach(() => vi.restoreAllMocks());
  it('derives counts, author options and missing metadata from one normalized library', () => {
    const library = TestBed.inject(LibraryService);
    expect(library.total()).toBe(45);
    expect(library.shelves().map((s) => s.count)).toEqual([4, 8, 33]);
    expect(library.items().find((i) => i.book.id === 'book-38')?.book.authors).toEqual([
      'David Thomas',
      'Andrew Hunt',
    ]);
    expect(library.items().filter((i) => i.book.coverUrl === null)).toHaveLength(5);
    expect(library.items().filter((i) => i.book.pageCount === null)).toHaveLength(2);
    expect(library.items().find((i) => i.book.id === 'book-45')?.book.isbn13).toBeNull();
    expect(library.items().find((i) => i.book.id === 'book-43')?.book.description).toBeNull();
  });
  it('moves statuses without losing progress, notes, ratings, memberships or historical completion', () => {
    const library = TestBed.inject(LibraryService);
    const original = library.items()[0].entry;
    const favorites = library.collections()[0].entryIds;
    library.moveEntry(original.id, 'currently-reading');
    library.moveEntry(original.id, 'want-to-read');
    library.moveEntry(original.id, 'read');
    const entry = library.items()[0].entry;
    expect(entry.notes).toBe(original.notes);
    expect(entry.rating).toBe(original.rating);
    expect(entry.finishedAt).toBe(original.finishedAt);
    expect(entry.readCount).toBe(original.readCount);
    expect(library.collections()[0].entryIds).toEqual(favorites);
    const progressEntry = library
      .items()
      .find((i) => i.entry.status === 'currently-reading')!.entry;
    library.moveEntry(progressEntry.id, 'read');
    expect(library.items().find((i) => i.entry.id === progressEntry.id)?.entry.progress).toEqual(
      progressEntry.progress,
    );
  });
  it('records a first completion date and derives updated counts', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-27T12:00:00Z'));
    try {
      const library = TestBed.inject(LibraryService);
      library.moveEntry('entry-20', 'read');
      expect(library.items().find((i) => i.entry.id === 'entry-20')?.entry.finishedAt).toBe(
        '2026-11-27',
      );
      expect(library.shelves().map((s) => s.count)).toEqual([4, 7, 34]);
    } finally {
      vi.useRealTimers();
    }
  });
  it.each(['', '   ', 'Read', ' currently   reading ', 'Favorites', 'fAvOrItEs', 'x'.repeat(61)])(
    'rejects invalid or duplicate collection names: %s',
    (name) => {
      expect(TestBed.inject(LibraryService).createCollection(name)).not.toBeNull();
    },
  );
  it('creates and renames collections with stable IDs, position and memberships', () => {
    const library = TestBed.inject(LibraryService);
    expect(library.createCollection('  Book Club  ')).toBeNull();
    const collection = library.collections()[1];
    expect(collection.name).toBe('Book Club');
    library.setMembership('entry-01', collection.id, true);
    expect(library.renameCollection(collection.id, 'Weekend reads')).toBeNull();
    expect(library.collections()[1]).toEqual({
      ...collection,
      name: 'Weekend reads',
      entryIds: ['entry-01'],
    });
    expect(library.renameCollection(collection.id, 'Favorites')).not.toBeNull();
  });
  it('reorders collections deterministically and ignores out-of-range movement', () => {
    const library = TestBed.inject(LibraryService);
    library.createCollection('Programming');
    const id = library.collections()[1].id;
    library.reorderCollection(id, -1);
    expect(library.collections().map((c) => c.name)).toEqual(['Programming', 'Favorites']);
    expect(library.collections().map((c) => c.position)).toEqual([0, 1]);
    library.reorderCollection(id, -1);
    expect(library.collections()[0].id).toBe(id);
    library.reorderCollection(id, 1);
    expect(library.collections()[1].id).toBe(id);
  });
  it('allows independent multiple memberships and prevents duplicate or orphan membership', () => {
    const library = TestBed.inject(LibraryService);
    library.createCollection('Book Club');
    const id = library.collections()[1].id;
    library.setMembership('entry-01', id, true);
    library.setMembership('entry-01', id, true);
    library.setMembership('missing', id, true);
    expect(library.collections()[1].entryIds).toEqual(['entry-01']);
    library.setMembership('entry-01', id, false);
    expect(library.collections()[1].entryIds).toEqual([]);
    expect(library.total()).toBe(45);
    expect(library.collections()[0].entryIds).toContain('entry-01');
    expect(library.items()[0].entry.status).toBe('read');
  });
  it('deletes collections without changing books and removes books from all collections', () => {
    const library = TestBed.inject(LibraryService);
    library.createCollection('Book Club');
    const id = library.collections()[1].id;
    library.setMembership('entry-01', id, true);
    library.deleteCollection(id);
    expect(library.total()).toBe(45);
    expect(library.items()[0].entry.status).toBe('read');
    library.removeEntry('entry-01');
    expect(library.total()).toBe(44);
    expect(library.collections()[0].entryIds).not.toContain('entry-01');
    expect(TestBed.inject(GuestLibraryRepository).load().library.entries).toHaveLength(44);
    expect(isLibrary(TestBed.inject(GuestLibraryRepository).load().library)).toBe(true);
  });
  it('persists only mutations and exposes an in-memory persistence warning', () => {
    const repository = TestBed.inject(GuestLibraryRepository);
    const save = vi.spyOn(repository, 'save');
    const library = TestBed.inject(LibraryService);
    save.mockClear();
    library.items();
    library.genres();
    library.shelves();
    expect(save).not.toHaveBeenCalled();
    save.mockReturnValue('Changes stay in memory.');
    library.createCollection('Weekend');
    expect(save).toHaveBeenCalledTimes(1);
    expect(library.notice()).toContain('memory');
    expect(library.collections()).toHaveLength(2);
  });
});
