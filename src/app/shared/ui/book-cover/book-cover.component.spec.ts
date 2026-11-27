import { TestBed } from '@angular/core/testing';
import { BookCoverComponent } from './book-cover.component';

async function createCover(url: string | null = null) {
  const fixture = TestBed.createComponent(BookCoverComponent);
  fixture.componentRef.setInput('title', 'Piranesi');
  fixture.componentRef.setInput('author', 'Susanna Clarke');
  fixture.componentRef.setInput('coverUrl', url);
  await fixture.whenStable();
  return fixture;
}

describe('BookCoverComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [BookCoverComponent] }));

  it('renders a supplied URL with title/author alt text and reserved dimensions', async () => {
    const fixture = await createCover('https://example.com/cover.jpg');
    const image = fixture.nativeElement.querySelector('img') as HTMLImageElement;
    expect(image.getAttribute('src')).toBe('https://example.com/cover.jpg');
    expect(image.alt).toBe('Cover of Piranesi by Susanna Clarke');
    expect(image.width).toBe(240);
    expect(image.height).toBe(360);
    expect(image.getAttribute('loading')).toBe('lazy');
    fixture.componentRef.setInput('loading', 'eager');
    await fixture.whenStable();
    expect(image.getAttribute('loading')).toBe('eager');
  });

  it.each([null, ''])('renders actual title and author for a missing URL (%s)', async (url) => {
    const fixture = await createCover(url);
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Piranesi');
    expect(fixture.nativeElement.textContent).toContain('Susanna Clarke');
  });

  it('replaces a failed image with a readable fallback and recovers for a new URL', async () => {
    const fixture = await createCover('https://example.com/broken.jpg');
    fixture.nativeElement.querySelector('img').dispatchEvent(new Event('error'));
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Piranesi');
    expect(fixture.nativeElement.textContent).toContain('Susanna Clarke');
    fixture.componentRef.setInput('coverUrl', 'https://example.com/replacement.jpg');
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img').getAttribute('src')).toBe(
      'https://example.com/replacement.jpg',
    );
    fixture.componentRef.setInput('coverUrl', null);
    await fixture.whenStable();
    expect(fixture.nativeElement.querySelector('img')).toBeNull();
  });
});
