import { ReadingStatus } from './reading-status.model';
export type ReadingProgress =
  | { readonly type: 'pages'; readonly currentPage: number }
  | { readonly type: 'percentage'; readonly percentage: number };
export interface LibraryEntry {
  readonly id: string;
  readonly bookId: string;
  readonly status: ReadingStatus;
  readonly progress: ReadingProgress | null;
  readonly rating: number | null;
  readonly notes: string | null;
  readonly addedAt: string;
  readonly startedAt: string | null;
  readonly finishedAt: string | null;
  readonly progressUpdatedAt: string | null;
  readonly readCount: number;
}
