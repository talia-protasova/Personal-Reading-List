import { Library } from '../models/library.model';
import { isReadingStatus } from '../models/reading-status.model';
import { normalizeSearch } from './library-filtering';
import { READING_STATUSES } from '../models/reading-status.model';
import { BookSource } from '../models/book.model';
import { normalizeIsbn } from '../../../shared/utils/isbn';
export const COLLECTION_NAME_LIMIT = 60;
export function collectionNameError(
  name: string,
  existing: readonly { readonly id: string; readonly name: string }[],
  exceptId?: string,
): string | null {
  const normalized = normalizeSearch(name);
  if (!normalized) return 'Enter a collection name.';
  if (name.trim().length > COLLECTION_NAME_LIMIT)
    return `Use ${COLLECTION_NAME_LIMIT} characters or fewer.`;
  if (
    READING_STATUSES.some((s) => normalizeSearch(s.label) === normalized) ||
    normalized === 'all books'
  )
    return 'Choose a name different from a default shelf.';
  if (existing.some((c) => c.id !== exceptId && normalizeSearch(c.name) === normalized))
    return 'A collection with this name already exists.';
  return null;
}
const record = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && !Array.isArray(v);
const string = (v: unknown): v is string => typeof v === 'string' && v.trim().length > 0;
const nullableString = (v: unknown): boolean => v === null || string(v);
const strings = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every(string) && new Set(v).size === v.length;
const date = (v: unknown): boolean =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const optionalDate = (v: unknown): boolean => v === null || date(v);
const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
function isBookSource(value: unknown): value is BookSource {
  if (!record(value)) return false;
  const workId = value['workId'];
  const editionId = value['editionId'];
  const year = value['firstPublishYear'];
  const coverId = value['coverId'];
  return (
    value['provider'] === 'open-library' &&
    (workId === null || (typeof workId === 'string' && /^OL\d+W$/.test(workId))) &&
    (editionId === null || (typeof editionId === 'string' && /^OL\d+M$/.test(editionId))) &&
    (workId !== null || editionId !== null) &&
    (year === null || (finite(year) && Number.isInteger(year) && year >= -9999 && year <= 9999)) &&
    (coverId === null || (finite(coverId) && Number.isSafeInteger(coverId) && coverId > 0)) &&
    strings(value['subjects']) &&
    value['url'] ===
      `https://openlibrary.org/${editionId ? 'books/' + editionId : 'works/' + workId}`
  );
}
export function isLibrary(value: unknown): value is Library {
  if (
    !record(value) ||
    !Array.isArray(value['books']) ||
    !Array.isArray(value['entries']) ||
    !Array.isArray(value['collections'])
  )
    return false;
  const books = value['books'];
  const entries = value['entries'];
  const collections = value['collections'];
  const bookIds = new Set<string>();
  const entryIds = new Set<string>();
  const entryBooks = new Set<string>();
  const collectionIds = new Set<string>();
  const names = new Set<string>();
  for (const book of books) {
    if (
      !record(book) ||
      !string(book['id']) ||
      bookIds.has(book['id']) ||
      !string(book['title']) ||
      !strings(book['authors']) ||
      (!book['authors'].length && !isBookSource(book['source'])) ||
      !strings(book['genres']) ||
      !nullableString(book['coverUrl']) ||
      !nullableString(book['isbn10']) ||
      !nullableString(book['isbn13']) ||
      !nullableString(book['publishedDate']) ||
      !nullableString(book['publisher']) ||
      !nullableString(book['description']) ||
      (book['source'] !== undefined && !isBookSource(book['source'])) ||
      (isBookSource(book['source']) &&
        ((book['isbn10'] !== null &&
          (typeof book['isbn10'] !== 'string' ||
            book['isbn10'].length !== 10 ||
            normalizeIsbn(book['isbn10']) !== book['isbn10'])) ||
          (book['isbn13'] !== null &&
            (typeof book['isbn13'] !== 'string' ||
              book['isbn13'].length !== 13 ||
              normalizeIsbn(book['isbn13']) !== book['isbn13'])) ||
          (book['source'].editionId === null &&
            (book['isbn10'] !== null ||
              book['isbn13'] !== null ||
              book['pageCount'] !== null ||
              book['publisher'] !== null ||
              book['publishedDate'] !== null)))) ||
      !(
        book['pageCount'] === null ||
        (finite(book['pageCount']) && Number.isInteger(book['pageCount']) && book['pageCount'] > 0)
      )
    )
      return false;
    bookIds.add(book['id']);
  }
  for (const entry of entries) {
    if (
      !record(entry) ||
      !string(entry['id']) ||
      entryIds.has(entry['id']) ||
      !string(entry['bookId']) ||
      !bookIds.has(entry['bookId']) ||
      entryBooks.has(entry['bookId']) ||
      !isReadingStatus(entry['status']) ||
      !date(entry['addedAt']) ||
      !optionalDate(entry['startedAt']) ||
      !optionalDate(entry['finishedAt']) ||
      !optionalDate(entry['progressUpdatedAt']) ||
      !nullableString(entry['notes']) ||
      !(
        entry['rating'] === null ||
        (finite(entry['rating']) &&
          Number.isInteger(entry['rating']) &&
          entry['rating'] >= 1 &&
          entry['rating'] <= 5)
      ) ||
      !finite(entry['readCount']) ||
      !Number.isInteger(entry['readCount']) ||
      entry['readCount'] < 0
    )
      return false;
    const progress = entry['progress'];
    if (progress !== null) {
      if (!record(progress)) return false;
      if (progress['type'] === 'pages') {
        const book = books.find((b: unknown) => record(b) && b['id'] === entry['bookId']);
        if (
          !record(book) ||
          !finite(book['pageCount']) ||
          !finite(progress['currentPage']) ||
          !Number.isInteger(progress['currentPage']) ||
          progress['currentPage'] < 0 ||
          progress['currentPage'] > book['pageCount']
        )
          return false;
      } else if (
        progress['type'] !== 'percentage' ||
        !finite(progress['percentage']) ||
        progress['percentage'] < 0 ||
        progress['percentage'] > 100
      )
        return false;
    }
    entryIds.add(entry['id']);
    entryBooks.add(entry['bookId']);
  }
  for (const [index, collection] of collections.entries()) {
    if (
      !record(collection) ||
      !string(collection['id']) ||
      collectionIds.has(collection['id']) ||
      !string(collection['name']) ||
      collection['position'] !== index ||
      !strings(collection['entryIds']) ||
      !collection['entryIds'].every((id) => entryIds.has(id)) ||
      collectionNameError(collection['name'], []) ||
      names.has(normalizeSearch(collection['name']))
    )
      return false;
    collectionIds.add(collection['id']);
    names.add(normalizeSearch(collection['name']));
  }
  return true;
}
