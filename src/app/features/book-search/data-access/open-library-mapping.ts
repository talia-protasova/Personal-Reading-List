import { CatalogBook } from '../../library/models/book.model';
import { isbn10, isbn13, normalizeIsbn } from '../../../shared/utils/isbn';
import { BookSearchError, SearchPage, SearchQuery } from '../models/search.model';

export const SEARCH_PAGE_SIZE = 24;

// Work-level aggregates must not be treated as edition-specific metadata.
export const SEARCH_FIELDS = 'key,title,author_name,first_publish_year,cover_i,subject';

export const record = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

const text = (value: unknown): string | null =>
  typeof value === 'string' ? value.trim() || null : null;

const strings = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.flatMap((item) => text(item) ?? []))] : [];

const positiveInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value > 0;

const nonnegativeInteger = (value: unknown): value is number =>
  typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;

export function openLibraryId(value: unknown, type: 'work' | 'edition'): string | null {
  if (typeof value !== 'string') {
    return null;
  }

  const pattern = type === 'work' ? /^(?:\/works\/)?(OL\d+W)$/ : /^(?:\/books\/)?(OL\d+M)$/;

  return value.match(pattern)?.[1] ?? null;
}

export function normalizeQuery(query: SearchQuery): SearchQuery {
  if (!['title', 'author', 'isbn'].includes(query.mode) || typeof query.text !== 'string') {
    throw new BookSearchError('invalid-query');
  }

  const value = query.text.trim().replace(/\s+/g, ' ');
  const normalized = query.mode === 'isbn' ? isbn13(value) : value;

  if (!normalized) {
    throw new BookSearchError('invalid-query');
  }

  return {
    mode: query.mode,
    text: normalized,
  };
}

// Exact subject mapping avoids guessing genres from incidental words.
const GENRES: Readonly<Record<string, string>> = {
  fiction: 'Fiction',
  'science fiction': 'Sci-Fi',
  fantasy: 'Fantasy',
  nonfiction: 'Non-Fiction',
  'non-fiction': 'Non-Fiction',
  'self-help': 'Self-Help',
  programming: 'Technical',
};

function genres(subjects: readonly string[]): string[] {
  return [
    ...new Set(
      subjects.flatMap((subject) => {
        const key = subject.toLowerCase();

        return Object.hasOwn(GENRES, key) ? GENRES[key] : [];
      }),
    ),
  ];
}

export function coverUrl(id: number | null): string | null {
  return id === null ? null : `https://covers.openlibrary.org/b/id/${id}-M.jpg?default=false`;
}

/**
 * Runtime-validated work metadata.
 *
 * Only explicitly supported fields cross the external boundary.
 */
interface WorkDto {
  readonly workId: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly year: number | null;
  readonly subjects: readonly string[];
  readonly coverId: number | null;
}

/**
 * Validated edition metadata independent of a particular book snapshot.
 *
 * Safe to cache and share between callers with the same ISBN and Work ID.
 */
export interface EditionDto {
  readonly workId: string;
  readonly editionId: string;
  readonly title: string | null;
  readonly isbn10: string | null;
  readonly isbn13: string | null;
  readonly pageCount: number | null;
  readonly publishedDate: string | null;
  readonly publisher: string | null;
  readonly description: string | null;
  readonly coverId: number | null;
  readonly subjects: readonly string[];
}

function workDto(value: unknown): WorkDto | null {
  if (!record(value)) {
    return null;
  }

  const workId = openLibraryId(value['key'], 'work');
  const title = text(value['title']);

  if (!workId || !title) {
    return null;
  }

  const year = value['first_publish_year'];

  return {
    workId,
    title,
    authors: strings(value['author_name']),
    year:
      typeof year === 'number' && Number.isInteger(year) && year >= -9999 && year <= 9999
        ? year
        : null,
    subjects: strings(value['subject']),
    coverId: positiveInteger(value['cover_i']) ? value['cover_i'] : null,
  };
}

function normalizeWork(dto: WorkDto): CatalogBook {
  return {
    title: dto.title,
    authors: dto.authors,
    coverUrl: coverUrl(dto.coverId),
    isbn10: null,
    isbn13: null,
    pageCount: null,
    publishedDate: null,
    publisher: null,
    description: null,
    genres: genres(dto.subjects),
    source: {
      provider: 'open-library',
      workId: dto.workId,
      editionId: null,
      firstPublishYear: dto.year,
      subjects: dto.subjects,
      coverId: dto.coverId,
      url: `https://openlibrary.org/works/${dto.workId}`,
    },
  };
}

export function parseSearchPage(value: unknown, query: SearchQuery, page: number): SearchPage {
  if (!record(value) || !Array.isArray(value['docs'])) {
    throw new BookSearchError('invalid-response');
  }

  const total = value['numFound'] ?? value['num_found'];

  if (!nonnegativeInteger(total) || !nonnegativeInteger(value['start'])) {
    throw new BookSearchError('invalid-response');
  }

  const start = (page - 1) * SEARCH_PAGE_SIZE;

  if (value['start'] !== start || (total === 0 && value['docs'].length > 0)) {
    throw new BookSearchError('invalid-response');
  }

  const seen = new Set<string>();

  const results = value['docs'].flatMap((raw) => {
    const dto = workDto(raw);

    if (!dto || seen.has(dto.workId)) {
      return [];
    }

    seen.add(dto.workId);

    return [
      {
        book: normalizeWork(dto),
        matchedIsbn: query.mode === 'isbn' ? query.text : null,
      },
    ];
  });

  if (value['docs'].length > 0 && results.length === 0) {
    throw new BookSearchError('invalid-response');
  }

  return {
    results,
    page,
    total,
    totalIsExact: value['numFoundExact'] === true,
    hasMore: value['docs'].length > 0 && start + value['docs'].length < total,
    skipped: value['docs'].length - results.length,
  };
}

/**
 * Validate and normalize an edition response without using
 * caller-specific book metadata.
 *
 * The result can be cached safely.
 */
export function parseEditionData(
  value: unknown,
  workId: string,
  requestedIsbn: string,
): EditionDto {
  const normalizedIsbn = isbn13(requestedIsbn);

  if (!record(value) || !workId || !normalizedIsbn) {
    throw new BookSearchError('invalid-response');
  }

  const editionId = openLibraryId(value['key'], 'edition');

  const identifiers = [...strings(value['isbn_10']), ...strings(value['isbn_13'])]
    .map(normalizeIsbn)
    .filter((identifier): identifier is string => identifier !== null);

  const matching = identifiers.find((identifier) => isbn13(identifier) === normalizedIsbn);

  const works = Array.isArray(value['works']) ? value['works'] : [];

  const matchesWork = works.some(
    (work) => record(work) && openLibraryId(work['key'], 'work') === workId,
  );

  if (!editionId || !matching || !matchesWork) {
    throw new BookSearchError('invalid-response');
  }

  const covers = Array.isArray(value['covers']) ? value['covers'] : [];

  const coverId = covers.find(positiveInteger) ?? null;

  const description = record(value['description'])
    ? text(value['description']['value'])
    : text(value['description']);

  return {
    workId,
    editionId,
    title: text(value['title']),
    isbn10: isbn10(matching),
    isbn13: isbn13(matching),
    pageCount: positiveInteger(value['number_of_pages']) ? value['number_of_pages'] : null,
    publishedDate: text(value['publish_date']),
    publisher: strings(value['publishers'])[0] ?? null,
    description,
    coverId,
    subjects: strings(value['subjects']),
  };
}

/**
 * Combine validated edition metadata with the current caller's book.
 *
 * This operation must remain outside the shared request cache.
 */
export function applyEditionData(edition: EditionDto, book: CatalogBook): CatalogBook {
  if (book.source.workId !== edition.workId) {
    throw new BookSearchError('invalid-response');
  }

  const hasEditionSubjects = edition.subjects.length > 0;

  return {
    ...book,
    title: edition.title ?? book.title,
    isbn10: edition.isbn10,
    isbn13: edition.isbn13,
    pageCount: edition.pageCount,
    publishedDate: edition.publishedDate,
    publisher: edition.publisher,
    description: edition.description,
    coverUrl: coverUrl(edition.coverId),
    genres: hasEditionSubjects ? genres(edition.subjects) : book.genres,
    source: {
      ...book.source,
      editionId: edition.editionId,
      coverId: edition.coverId,
      subjects: hasEditionSubjects ? edition.subjects : book.source.subjects,
      url: `https://openlibrary.org/books/${edition.editionId}`,
    },
  };
}

/**
 * Parse and merge edition metadata in one operation.
 *
 * Retained for compatibility with existing consumers and tests.
 */
export function parseEdition(
  value: unknown,
  book: CatalogBook,
  requestedIsbn: string,
): CatalogBook {
  const workId = book.source.workId;

  if (!workId) {
    throw new BookSearchError('invalid-response');
  }

  const edition = parseEditionData(value, workId, requestedIsbn);

  return applyEditionData(edition, book);
}
