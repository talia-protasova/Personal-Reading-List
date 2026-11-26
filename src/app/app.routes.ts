import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./pages/landing/landing.component').then((m) => m.LandingComponent),
    title: 'Bookshelf — Your reading life',
  },
  {
    path: 'guest',
    children: [
      {
        path: '',
        loadComponent: () =>
          import('./features/library/pages/library-overview/library-overview.component').then(
            (m) => m.LibraryOverviewComponent,
          ),
        title: 'Guest library — Bookshelf',
      },
    ],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent),
    title: 'Page not found — Bookshelf',
  },
];
