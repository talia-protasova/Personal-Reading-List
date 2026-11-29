import { BookSearchError } from '../models/search.model';
import { normalizeQuery, parseEdition, parseSearchPage } from './open-library-mapping';

const query = { mode: 'title', text: 'Dune' } as const;
const work = {
  key: '/works/OL893414W',
  title: ' Dune ',
  author_name: ['Frank Herbert'],
  first_publish_year: 1965,
  cover_i: 11481354,
  subject: ['Science fiction', 'Ecology'],
};
const response = (docs: unknown[]) => ({
  numFound: docs.length,
  start: 0,
  numFoundExact: true,
  docs,
});
describe('Open Library runtime boundary', () => {
  it('maps work metadata without fabricating an edition from aggregate arrays', () => {
    const page = parseSearchPage(
      response([
        {
          ...work,
          isbn: ['9780140328721'],
          publisher: ['Random'],
          publish_date: ['2001'],
          number_of_pages_median: 412,
        },
      ]),
      query,
      1,
    );
    expect(page.results[0].book).toMatchObject({
      title: 'Dune',
      authors: ['Frank Herbert'],
      isbn13: null,
      publisher: null,
      pageCount: null,
      publishedDate: null,
      description: null,
      genres: ['Sci-Fi'],
      source: {
        workId: 'OL893414W',
        editionId: null,
        firstPublishYear: 1965,
        subjects: ['Science fiction', 'Ecology'],
      },
    });
    expect(page.results[0].book.coverUrl).toBe(
      'https://covers.openlibrary.org/b/id/11481354-M.jpg?default=false',
    );
  });
  it.each([
    null,
    [],
    {},
    { docs: null },
    { docs: [], numFound: '0', start: 0 },
    { docs: [], numFound: -1, start: 0 },
    { docs: [], numFound: 0, start: 5 },
    response([null, {}, { key: '/works/../../evil', title: 'Bad' }]),
  ])('rejects malformed upstream responses: %j', (raw) => {
    expect(() => parseSearchPage(raw, query, 1)).toThrow(BookSearchError);
  });
  it('distinguishes valid empty results and skips unusable individual documents', () => {
    expect(parseSearchPage(response([]), query, 1)).toMatchObject({
      results: [],
      total: 0,
      hasMore: false,
    });
    const page = parseSearchPage(response([null, work, { ...work, title: 5 }, work]), query, 1);
    expect(page.results).toHaveLength(1);
    expect(page.skipped).toBe(3);
  });
  it('allows sparse metadata, filters malformed arrays and ignores unknown optional fields', () => {
    const book = parseSearchPage(
      response([
        {
          key: 'OL1W',
          title: 'It',
          author_name: 5,
          subject: [null, 'Fiction', 'Fiction', 7, 'constructor', '__proto__'],
          cover_i: -1,
          first_publish_year: '1900',
          other: {},
        },
      ]),
      query,
      1,
    ).results[0].book;
    expect(book.authors).toEqual([]);
    expect(book.source.firstPublishYear).toBeNull();
    expect(book.coverUrl).toBeNull();
    expect(book.source.subjects).toEqual(['Fiction', 'constructor', '__proto__']);
    expect(book.genres).toEqual(['Fiction']);
  });
  it('preserves approximate totals and pagination independently of skipped items', () => {
    const page = parseSearchPage({ num_found: 100, start: 24, docs: [work] }, query, 2);
    expect(page).toMatchObject({ totalIsExact: false, page: 2, hasMore: true });
  });
  it('normalizes queries without excluding short titles and validates ISBN mode separately', () => {
    expect(normalizeQuery({ mode: 'title', text: '  It ' }).text).toBe('It');
    expect(normalizeQuery({ mode: 'author', text: ' Ursula   Le Guin ' }).text).toBe(
      'Ursula Le Guin',
    );
    expect(normalizeQuery({ mode: 'isbn', text: '0-14-032872-6' }).text).toBe('9780140328721');
    expect(() => normalizeQuery({ mode: 'isbn', text: 'It' })).toThrow(BookSearchError);
    expect(() => normalizeQuery({ mode: 'title', text: ' ' })).toThrow(BookSearchError);
  });
  it('maps a verified matching edition tuple and retains raw descriptions as plain text', () => {
    const book = parseSearchPage(response([work]), query, 1).results[0].book;
    const enriched = parseEdition(
      {
        key: '/books/OL1M',
        works: [{ key: '/works/OL893414W' }],
        isbn_10: ['0140328726'],
        title: 'Specific edition',
        publishers: ['Publisher A', 'Publisher B'],
        publish_date: 'June 2007',
        number_of_pages: 224,
        covers: [-1, 123],
        description: { value: '<script>alert(1)</script>' },
      },
      book,
      '9780140328721',
    );
    expect(enriched).toMatchObject({
      title: 'Specific edition',
      pageCount: 224,
      isbn10: '0140328726',
      isbn13: '9780140328721',
      publisher: 'Publisher A',
      publishedDate: 'June 2007',
      description: '<script>alert(1)</script>',
      source: { editionId: 'OL1M', workId: 'OL893414W', firstPublishYear: 1965 },
    });
    // This is stored text, never HTML; presentation uses Angular text interpolation.
  });
  it.each([
    { key: '/books/OL1M', works: [{ key: '/works/OL2W' }], isbn_13: ['9780140328721'] },
    { key: '/books/OL1M', works: [{ key: '/works/OL893414W' }], isbn_13: ['9780140328722'] },
    { key: '/works/OL1W', works: [], isbn_13: [] },
  ])('rejects an unrelated or unverified edition: %j', (edition) => {
    const book = parseSearchPage(response([work]), query, 1).results[0].book;
    expect(() => parseEdition(edition, book, '9780140328721')).toThrow(BookSearchError);
  });
});
