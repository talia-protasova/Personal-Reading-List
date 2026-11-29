import { isbn10, isbn13, normalizeIsbn } from './isbn';

describe('ISBN identity', () => {
  it.each([
    [' 0-14-032872-6 ', '0140328726'],
    ['0 8044 2957 x', '080442957X'],
    ['978-0-14-032872-1', '9780140328721'],
    ['9791090636071', '9791090636071'],
  ])('validates and normalizes %s', (value, expected) =>
    expect(normalizeIsbn(value)).toBe(expected),
  );
  it.each([
    '',
    '0140328727',
    '9780140328722',
    'X804429570',
    '978014032872X',
    '123',
    '9770140328722',
    'ISBN:0140328726',
    '="0140328726"',
  ])('rejects %s', (value) => expect(normalizeIsbn(value)).toBeNull());
  it('converts equivalent identifiers without inventing a 978 equivalent for 979', () => {
    expect(isbn13('0140328726')).toBe('9780140328721');
    expect(isbn10('9780140328721')).toBe('0140328726');
    expect(isbn10('9780804429573')).toBe('080442957X');
    expect(isbn10('9791090636071')).toBeNull();
    expect(isbn13('bad')).toBeNull();
  });
});
