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
}
