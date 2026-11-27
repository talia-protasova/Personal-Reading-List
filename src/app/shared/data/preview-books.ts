import catalog from '../../../../data/sample-books.json';
// Selection order preserves the approved landing composition. Metadata has one canonical source.
const PREVIEW_TITLES = [
  'Circe',
  'Project Hail Mary',
  'Educated',
  'Piranesi',
  'The Immortal Life of Henrietta Lacks',
  'The Name of the Wind',
];
export const PREVIEW_BOOKS = PREVIEW_TITLES.flatMap((title) => {
  const book = catalog.find((item) => item.title === title);
  return book
    ? [
        {
          title: book.title,
          author: book.author,
          coverUrl: book.coverUrl?.replace('-L.jpg', '-M.jpg') ?? null,
        },
      ]
    : [];
});
