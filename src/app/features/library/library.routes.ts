import { Routes } from '@angular/router';
const libraryPage = () =>
  import('./pages/library-overview/library-overview.component').then(
    (m) => m.LibraryOverviewComponent,
  );
export const LIBRARY_ROUTES: Routes = [
  {
    path: 'search',
    loadComponent: () =>
      import('../book-search/pages/book-search/book-search.component').then(
        (m) => m.BookSearchComponent,
      ),
    title: 'Find books: Bookshelf',
  },
  { path: '', pathMatch: 'full', loadComponent: libraryPage, title: 'Guest library: Bookshelf' },
  { path: 'shelves/:status', loadComponent: libraryPage },
  {
    path: 'collections',
    loadComponent: () =>
      import('./pages/collections/collections.component').then((m) => m.CollectionsComponent),
    title: 'Your collections: Bookshelf',
  },
  { path: 'collections/:collectionId', loadComponent: libraryPage },
  {
    path: 'books/:entryId',
    loadComponent: () =>
      import('./pages/book-detail/book-detail.component').then((m) => m.BookDetailComponent),
  },
];
