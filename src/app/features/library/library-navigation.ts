export const LIBRARY_PATHS = {
  search: '/guest/search',
  overview: '/guest',
  collections: '/guest/collections',
  shelf: (status: string): string => `/guest/shelves/${encodeURIComponent(status)}`,
  collection: (id: string): string => `/guest/collections/${encodeURIComponent(id)}`,
  book: (id: string): string => `/guest/books/${encodeURIComponent(id)}`,
} as const;
