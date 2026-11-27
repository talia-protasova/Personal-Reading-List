"""Generate reading information only; canonical bibliography stays in data/sample-books.json.

Run from any directory with Python 3. CSV is parsed with the standard library, including
quoted commas, embedded quotes and Goodreads ISBN wrapping. No runtime CSV import is shipped.
"""
import csv
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
books = json.loads((ROOT / 'data/sample-books.json').read_text())
with (ROOT / 'data/sample-books.csv').open(newline='') as source:
    rows = list(csv.DictReader(source))
assert len(books) == len(rows) == 45
entries = []
for index, (book, row) in enumerate(zip(books, rows), start=1):
    assert book['title'] == row['Title'], 'Review stable seed identifiers before changing catalog order'
    assert int(row['Book Id']) == index
    status = row['Exclusive Shelf'].strip()
    assert status in ('to-read', 'currently-reading', 'read')
    def calendar_date(value):
        return value.replace('/', '-') or None
    notes = '\n\n'.join(value.strip() for value in (row['My Review'], row['Private Notes']) if value.strip()) or None
    entries.append({
        'id': f'entry-{index:02}', 'bookId': f'book-{index:02}',
        'status': 'want-to-read' if status == 'to-read' else status,
        'progress': None, 'rating': int(row['My Rating']) or None, 'notes': notes,
        'addedAt': calendar_date(row['Date Added']), 'startedAt': None,
        'finishedAt': calendar_date(row['Date Read']), 'progressUpdatedAt': None,
        'readCount': int(row['Read Count']),
        'favorite': 'favorites' in [shelf.strip() for shelf in row['Bookshelves'].split(',')],
    })
(ROOT / 'src/app/features/library/data-access/guest-reading-seed.json').write_text(json.dumps(entries, indent=2) + '\n')
