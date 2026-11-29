/** ISBNs remain strings: leading zeros and terminal X are significant. */
export function normalizeIsbn(value: string): string | null {
  const isbn = value.replace(/[\s-]/g, '').toUpperCase();
  if (/^\d{9}[\dX]$/.test(isbn)) {
    const sum = [...isbn].reduce(
      (total, digit, index) => total + (digit === 'X' ? 10 : Number(digit)) * (10 - index),
      0,
    );
    return sum % 11 === 0 ? isbn : null;
  }
  if (/^97[89]\d{10}$/.test(isbn)) {
    const sum = [...isbn].reduce(
      (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
      0,
    );
    return sum % 10 === 0 ? isbn : null;
  }
  return null;
}

export function isbn13(value: string): string | null {
  const isbn = normalizeIsbn(value);
  if (!isbn || isbn.length === 13) return isbn;
  const stem = `978${isbn.slice(0, 9)}`;
  const sum = [...stem].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 ? 3 : 1),
    0,
  );
  return stem + ((10 - (sum % 10)) % 10);
}

export function isbn10(value: string): string | null {
  const isbn = normalizeIsbn(value);
  if (!isbn || isbn.length === 10) return isbn;
  if (!isbn.startsWith('978')) return null;
  const stem = isbn.slice(3, 12);
  const sum = [...stem].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const check = (11 - (sum % 11)) % 11;
  return stem + (check === 10 ? 'X' : check);
}
