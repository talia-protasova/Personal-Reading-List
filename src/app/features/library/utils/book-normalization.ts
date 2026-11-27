import { Book } from '../models/book.model';
export interface SampleBook {
  readonly title: string;
  readonly author: string;
  readonly coverUrl: string | null;
  readonly isbn10: string | null;
  readonly isbn13: string | null;
  readonly pageCount: number | null;
  readonly publishedDate: string;
  readonly publisher: string;
  readonly description: string | null;
  readonly genres: readonly string[];
}
export function normalizeIsbn(value: string | null): string | null {
  return value?.replace(/[="\s-]/g, '') || null;
}
export function normalizeBook(source: SampleBook, id: string): Book {
  return {
    id,
    title: source.title.trim(),
    authors: source.author
      .split(',')
      .map((author) => author.trim())
      .filter(Boolean),
    coverUrl: source.coverUrl?.replace('-L.jpg', '-M.jpg') ?? null,
    isbn10: normalizeIsbn(source.isbn10),
    isbn13: normalizeIsbn(source.isbn13),
    pageCount: source.pageCount && source.pageCount > 0 ? source.pageCount : null,
    publishedDate: source.publishedDate || null,
    publisher: source.publisher || null,
    description: source.description || null,
    genres: [...new Set(source.genres)],
  };
}
