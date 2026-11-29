export interface BookSource {
  readonly provider: 'open-library';
  readonly workId: string | null;
  readonly editionId: string | null;
  readonly firstPublishYear: number | null;
  readonly subjects: readonly string[];
  readonly coverId: number | null;
  readonly url: string;
}
export interface Book {
  readonly id: string;
  readonly title: string;
  readonly authors: readonly string[];
  readonly coverUrl: string | null;
  readonly isbn10: string | null;
  readonly isbn13: string | null;
  readonly pageCount: number | null;
  readonly publishedDate: string | null;
  readonly publisher: string | null;
  readonly description: string | null;
  readonly genres: readonly string[];
  /** Absent on original seed snapshots. Edition fields above belong to one selected edition. */
  readonly source?: BookSource;
}
export type CatalogBook = Omit<Book, 'id'> & { readonly source: BookSource };
