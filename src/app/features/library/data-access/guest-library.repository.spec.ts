import { TestBed } from '@angular/core/testing';
import { GuestLibraryRepository, GUEST_LIBRARY_KEY } from './guest-library.repository';
import { createGuestLibrary } from './guest-library-seed';
import { isLibrary } from '../utils/library-validation';

describe('Guest library repository', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({});
  });
  afterEach(() => vi.restoreAllMocks());
  it('initializes exactly 45 stable, normalized books and persists the initial state', () => {
    const { library, notice } = TestBed.inject(GuestLibraryRepository).load();
    expect(notice).toBe('');
    expect(library.books).toHaveLength(45);
    expect(library.entries).toHaveLength(45);
    expect(new Set(library.books.map((book) => book.id)).size).toBe(45);
    expect(isLibrary(library)).toBe(true);
    expect(JSON.parse(window.sessionStorage.getItem(GUEST_LIBRARY_KEY)!)).toEqual({
      version: 1,
      library,
    });
    expect(library).toEqual(createGuestLibrary());
    expect(library.entries.filter((e) => e.status === 'read')).toHaveLength(33);
    expect(library.entries.filter((e) => e.status === 'currently-reading')).toHaveLength(4);
    expect(library.entries.filter((e) => e.status === 'want-to-read')).toHaveLength(8);
  });
  it('preserves supplied historical dates, ratings, notes and reread counts', () => {
    const first = createGuestLibrary().entries[0];
    expect(first.finishedAt).toBe('2025-09-14');
    expect(first.readCount).toBe(2);
    expect(first.rating).toBe(5);
    expect(first.notes).toContain('Great for re-reading');
    expect(
      createGuestLibrary().entries.find((entry) => entry.id === 'entry-20')?.rating,
    ).toBeNull();
    expect(
      createGuestLibrary()
        .entries.filter((entry) => entry.status === 'currently-reading')
        .every((entry) => entry.progress !== null),
    ).toBe(true);
  });
  it('restores changed membership and removed entries across repository instances', () => {
    const repository = TestBed.inject(GuestLibraryRepository);
    const seed = createGuestLibrary();
    const library = {
      ...seed,
      entries: seed.entries.slice(1),
      collections: seed.collections.map((c) => ({
        ...c,
        entryIds: c.entryIds.filter((id) => id !== 'entry-01'),
      })),
    };
    expect(repository.save(library)).toBe('');
    expect(new GuestLibraryRepository().load()).toEqual({ library, notice: '' });
  });
  it.each([
    '',
    '{broken',
    JSON.stringify({ version: 8, library: createGuestLibrary() }),
    JSON.stringify({ version: 1, library: { entries: [] } }),
  ])('recovers from malformed or unsupported snapshots: %s', (raw) => {
    window.sessionStorage.setItem(GUEST_LIBRARY_KEY, raw);
    const result = TestBed.inject(GuestLibraryRepository).load();
    expect(result.library.entries).toHaveLength(45);
    expect(result.notice).toContain('reset');
  });
  it('rejects orphan references, duplicate identities, invalid ranges and invalid membership', () => {
    const seed = createGuestLibrary();
    const cases = [
      { ...seed, entries: [...seed.entries, seed.entries[0]] },
      { ...seed, entries: [{ ...seed.entries[0], bookId: 'missing' }] },
      { ...seed, entries: [{ ...seed.entries[0], rating: 0 }] },
      {
        ...seed,
        entries: [{ ...seed.entries[0], progress: { type: 'pages', currentPage: 999999 } }],
      },
      { ...seed, entries: [{ ...seed.entries[0], finishedAt: '2025-02-30' }] },
      { ...seed, collections: [{ ...seed.collections[0], entryIds: ['missing'] }] },
      { ...seed, collections: [{ ...seed.collections[0], entryIds: ['entry-01', 'entry-01'] }] },
      { ...seed, collections: [{ ...seed.collections[0], position: 2 }] },
    ];
    for (const snapshot of cases) expect(isLibrary(snapshot)).toBe(false);
  });
  it('accepts percentage progress for missing page counts and rejects pages without a count', () => {
    const seed = createGuestLibrary();
    const entry = seed.entries.find((e) => e.bookId === 'book-45')!;
    expect(
      isLibrary({
        ...seed,
        entries: [{ ...entry, progress: { type: 'percentage', percentage: 40 } }],
        collections: [],
      }),
    ).toBe(true);
    expect(
      isLibrary({
        ...seed,
        entries: [{ ...entry, progress: { type: 'pages', currentPage: 0 } }],
        collections: [],
      }),
    ).toBe(false);
  });
  it('stays usable when the storage getter throws', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
    const result = TestBed.inject(GuestLibraryRepository).load();
    expect(result.library.entries).toHaveLength(45);
    expect(result.notice).toContain('memory');
  });
  it('reports write failures without claiming persistence', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const repository = TestBed.inject(GuestLibraryRepository);
    expect(repository.load().notice).toContain('may be lost');
    expect(repository.save(createGuestLibrary())).toContain('memory');
  });
});
