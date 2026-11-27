import { Book } from './book.model';
import { LibraryEntry } from './library-entry.model';
import { Collection } from './collection.model';
export interface Library {
  readonly books: readonly Book[];
  readonly entries: readonly LibraryEntry[];
  readonly collections: readonly Collection[];
}
export interface LibraryBook {
  readonly book: Book;
  readonly entry: LibraryEntry;
  readonly author: string;
  readonly statusLabel: string;
  readonly progress: { readonly value: number; readonly max: number } | null;
}
