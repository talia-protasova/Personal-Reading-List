import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: 'guest',
    loadComponent: () =>
      import('./layouts/app-layout/app-layout.component').then((m) => m.AppLayoutComponent),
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
    path: '',
    loadComponent: () =>
      import('./layouts/public-layout/public-layout.component').then(
        (m) => m.PublicLayoutComponent,
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('./pages/landing/landing.component').then((m) => m.LandingComponent),
        title: 'Bookshelf — Your reading life',
      },
      {
        path: '**',
        loadComponent: () =>
          import('./pages/not-found/not-found.component').then((m) => m.NotFoundComponent),
        title: 'Page not found — Bookshelf',
      },
    ],
  },
];
