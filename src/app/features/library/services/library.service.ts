import { Injectable, computed, inject, signal } from '@angular/core';
import { GuestLibraryRepository } from '../data-access/guest-library.repository';
import { Library, LibraryBook } from '../models/library.model';
import {
  ReadingStatus,
  READING_STATUSES,
  isReadingStatus,
  statusLabel,
} from '../models/reading-status.model';
import { collectionNameError, isLibrary } from '../utils/library-validation';
import { CatalogBook } from '../models/book.model';
import { DuplicateMatch, findDuplicate } from '../utils/book-duplicates';
export type AddBookResult =
  | { readonly kind: 'added'; readonly entryId: string }
  | { readonly kind: 'confirmed' | 'possible'; readonly duplicate: DuplicateMatch }
  | { readonly kind: 'invalid' };
@Injectable({ providedIn: 'root' })
export class LibraryService {
  private readonly repository = inject(GuestLibraryRepository);
  private readonly state = signal<Library>({ books: [], entries: [], collections: [] });
  private readonly noticeState = signal('');
  private readonly messageState = signal<{ readonly id: number; readonly text: string } | null>(
    null,
  );
  readonly notice = this.noticeState.asReadonly();
  readonly message = computed(() => this.messageState()?.text ?? '');
  // One transient event per successful mutation; never persisted with library data.
  readonly announcements = computed(() => {
    const message = this.messageState();
    return message ? [message] : [];
  });
  readonly collections = computed(() => this.state().collections);
  readonly items = computed<readonly LibraryBook[]>(() => {
    const books = new Map(this.state().books.map((book) => [book.id, book]));
    return this.state().entries.flatMap((entry) => {
      const book = books.get(entry.bookId);
      if (!book) return [];
      const progress = entry.progress;
      return [
        {
          book,
          entry,
          author: book.authors.join(', '),
          statusLabel: statusLabel(entry.status),
          progress:
            progress?.type === 'pages' && book.pageCount
              ? { value: progress.currentPage, max: book.pageCount }
              : progress?.type === 'percentage'
                ? { value: progress.percentage, max: 100 }
                : null,
        },
      ];
    });
  });
  readonly total = computed(() => this.items().length);
  readonly shelves = computed(() =>
    READING_STATUSES.map((status) => ({
      ...status,
      count: this.items().filter((item) => item.entry.status === status.id).length,
    })),
  );
  readonly genres = computed(() =>
    [...new Set(this.items().flatMap((item) => item.book.genres))].sort(),
  );
  readonly authors = computed(() =>
    [...new Set(this.items().flatMap((item) => item.book.authors))].sort(),
  );
  readonly ratings = computed(() =>
    [...new Set(this.items().map((item) => item.entry.rating))].sort(
      (a, b) => (b ?? -1) - (a ?? -1),
    ),
  );
  constructor() {
    const result = this.repository.load();
    this.state.set(result.library);
    this.noticeState.set(result.notice);
  }
  private update(library: Library, message: string): void {
    this.state.set(library);
    this.noticeState.set(this.repository.save(library));
    this.messageState.update((previous) => ({ id: (previous?.id ?? 0) + 1, text: message }));
  }
  duplicate(book: CatalogBook): DuplicateMatch {
    return findDuplicate(book, this.items());
  }
  addBook(
    book: CatalogBook,
    status: ReadingStatus = 'want-to-read',
    allowPossibleDuplicate = false,
  ): AddBookResult {
    if (
      !isReadingStatus(status) ||
      !book.source ||
      !isLibrary({ books: [{ ...book, id: 'candidate' }], entries: [], collections: [] })
    )
      return { kind: 'invalid' };
    const duplicate = this.duplicate(book);
    if (
      duplicate.kind === 'confirmed' ||
      (duplicate.kind === 'possible' && !allowPossibleDuplicate)
    )
      return { kind: duplicate.kind, duplicate };
    const bookId = crypto.randomUUID();
    const entryId = crypto.randomUUID();
    // Addition assigns a status, not a historical reading event or completion date.
    const entry = {
      id: entryId,
      bookId,
      status,
      progress: null,
      rating: null,
      notes: null,
      addedAt: new Date().toLocaleDateString('en-CA'),
      startedAt: null,
      finishedAt: null,
      progressUpdatedAt: null,
      readCount: 0,
    };
    this.update(
      {
        ...this.state(),
        books: [...this.state().books, structuredClone({ ...book, id: bookId })],
        entries: [...this.state().entries, entry],
      },
      `Book added to ${statusLabel(status)}.`,
    );
    return { kind: 'added', entryId };
  }
  moveEntry(id: string, status: ReadingStatus): void {
    const current = this.state().entries.find((entry) => entry.id === id);
    if (!current || current.status === status) return;
    const today = new Date().toLocaleDateString('en-CA');
    const entries = this.state().entries.map((entry) =>
      entry.id !== id
        ? entry
        : {
            ...entry,
            status,
            startedAt:
              status === 'currently-reading' ? (entry.startedAt ?? today) : entry.startedAt,
            finishedAt: status === 'read' ? (entry.finishedAt ?? today) : entry.finishedAt,
            readCount: status === 'read' ? Math.max(1, entry.readCount) : entry.readCount,
          },
    );
    this.update({ ...this.state(), entries }, `Book moved to ${statusLabel(status)}.`);
  }
  createCollection(name: string): string | null {
    const error = collectionNameError(name, this.collections());
    if (error) return error;
    this.update(
      {
        ...this.state(),
        collections: [
          ...this.collections(),
          {
            id: crypto.randomUUID(),
            name: name.trim(),
            position: this.collections().length,
            entryIds: [],
          },
        ],
      },
      'Collection created.',
    );
    return null;
  }
  renameCollection(id: string, name: string): string | null {
    if (!this.collections().some((c) => c.id === id)) return 'This collection no longer exists.';
    const error = collectionNameError(name, this.collections(), id);
    if (error) return error;
    this.update(
      {
        ...this.state(),
        collections: this.collections().map((c) => (c.id === id ? { ...c, name: name.trim() } : c)),
      },
      'Collection renamed.',
    );
    return null;
  }
  deleteCollection(id: string): void {
    if (!this.collections().some((c) => c.id === id)) return;
    this.update(
      {
        ...this.state(),
        collections: this.collections()
          .filter((c) => c.id !== id)
          .map((c, position) => ({ ...c, position })),
      },
      'Collection deleted. Its books remain in the library.',
    );
  }
  reorderCollection(id: string, direction: -1 | 1): void {
    const collections = [...this.collections()];
    const index = collections.findIndex((c) => c.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= collections.length) return;
    [collections[index], collections[target]] = [collections[target], collections[index]];
    this.update(
      { ...this.state(), collections: collections.map((c, position) => ({ ...c, position })) },
      'Collection order updated.',
    );
  }
  setMembership(entryId: string, collectionId: string, included: boolean): void {
    const collection = this.collections().find((c) => c.id === collectionId);
    if (
      !this.state().entries.some((entry) => entry.id === entryId) ||
      !collection ||
      collection.entryIds.includes(entryId) === included
    )
      return;
    this.update(
      {
        ...this.state(),
        collections: this.collections().map((c) =>
          c.id !== collectionId
            ? c
            : {
                ...c,
                entryIds: included
                  ? [...c.entryIds, entryId]
                  : c.entryIds.filter((id) => id !== entryId),
              },
        ),
      },
      `Book ${included ? 'added to' : 'removed from'} ${collection.name}.`,
    );
  }
  removeEntry(id: string): void {
    if (!this.state().entries.some((entry) => entry.id === id)) return;
    this.update(
      {
        ...this.state(),
        entries: this.state().entries.filter((entry) => entry.id !== id),
        collections: this.collections().map((c) => ({
          ...c,
          entryIds: c.entryIds.filter((entryId) => entryId !== id),
        })),
      },
      'Book removed from the library.',
    );
  }
}
