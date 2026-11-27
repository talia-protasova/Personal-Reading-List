import { TestBed } from '@angular/core/testing';
import { LibraryService } from '../services/library.service';
import { EMPTY_FILTERS, filterLibrary } from './library-filtering';
import { SORT_OPTIONS, sortLibrary } from './library-sorting';
import { normalizeIsbn } from './book-normalization';

describe('Library sorting and filtering', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({});
  });
  it('normalizes Goodreads ISBN wrapping without requiring an ISBN', () => {
    expect(normalizeIsbn('="978-0123456789"')).toBe('9780123456789');
    expect(normalizeIsbn(null)).toBeNull();
  });
  it('matches case, repeated whitespace, punctuation, multiple authors and notes', () => {
    const items = TestBed.inject(LibraryService).items();
    expect(filterLibrary(items, { ...EMPTY_FILTERS, query: '  HENRIETTA   LACKS  ' })).toHaveLength(
      1,
    );
    expect(filterLibrary(items, { ...EMPTY_FILTERS, query: 'Andrew Hunt' })).toHaveLength(1);
    expect(filterLibrary(items, { ...EMPTY_FILTERS, query: "Don't Make Me Think" })).toHaveLength(
      1,
    );
    expect(filterLibrary(items, { ...EMPTY_FILTERS, query: 'great for re-reading' })).toHaveLength(
      1,
    );
    expect(filterLibrary(items, { ...EMPTY_FILTERS, query: '   ' })).toHaveLength(45);
  });
  it('combines genre, author, rating and query with AND behavior', () => {
    const items = TestBed.inject(LibraryService).items();
    const result = filterLibrary(items, {
      query: 'gatsby',
      author: 'F. Scott Fitzgerald',
      genre: 'Fiction',
      rating: '5',
    });
    expect(result.map((i) => i.book.title)).toEqual(['The Great Gatsby']);
    expect(
      filterLibrary(items, {
        query: 'gatsby',
        author: 'F. Scott Fitzgerald',
        genre: 'Fiction',
        rating: '1',
      }),
    ).toEqual([]);
    expect(
      filterLibrary(items, { ...EMPTY_FILTERS, rating: 'unrated' }).every(
        (i) => i.entry.rating === null,
      ),
    ).toBe(true);
  });
  it.each(SORT_OPTIONS.map((option) => option.id))(
    'sorts %s in both directions without mutating input',
    (sort) => {
      const items = TestBed.inject(LibraryService).items();
      const before = items.map((i) => i.entry.id);
      const asc = sortLibrary(items, sort, 'ascending');
      const desc = sortLibrary(items, sort, 'descending');
      const value = (item: (typeof items)[number]) =>
        sort === 'title' ? item.book.title : sort === 'author' ? item.author : item.entry[sort];
      const present = asc.filter((i) => value(i) !== null);
      for (let n = 1; n < present.length; n++) {
        const a = value(present[n - 1]);
        const b = value(present[n]);
        const comparison =
          typeof a === 'number' && typeof b === 'number'
            ? a - b
            : new Intl.Collator('en', { sensitivity: 'base', numeric: true }).compare(
                String(a),
                String(b),
              );
        expect(comparison).toBeLessThanOrEqual(0);
      }
      for (const sorted of [asc, desc]) {
        const firstMissing = sorted.findIndex((i) => value(i) === null);
        if (firstMissing >= 0)
          expect(sorted.slice(firstMissing).every((i) => value(i) === null)).toBe(true);
      }
      expect(items.map((i) => i.entry.id)).toEqual(before);
      expect(sortLibrary([...items].reverse(), sort, 'ascending')).toEqual(asc);
    },
  );
});
