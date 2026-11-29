import { TestBed } from '@angular/core/testing';
import { LibraryService } from '../../services/library.service';
import { LibraryFeedbackComponent } from './library-feedback.component';

describe('Library operation announcements', () => {
  beforeEach(() => {
    window.sessionStorage.clear();
    TestBed.configureTestingModule({ imports: [LibraryFeedbackComponent] });
  });

  it('keeps a stable polite container and inserts new text for consecutive identical results', async () => {
    const fixture = TestBed.createComponent(LibraryFeedbackComponent);
    const library = TestBed.inject(LibraryService);
    fixture.detectChanges();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    expect(status.textContent?.trim()).toBe('');
    const mutations: MutationRecord[] = [];
    const observer = new MutationObserver((records) => mutations.push(...records));
    observer.observe(status, { childList: true, subtree: true, characterData: true });
    try {
      library.createCollection('First collection');
      fixture.detectChanges();
      await Promise.resolve();
      const firstChild = status.querySelector('span');
      expect(status.textContent?.trim()).toBe('Collection created.');
      expect(mutations.length).toBeGreaterThan(0);
      mutations.length = 0;
      library.createCollection('Second collection');
      fixture.detectChanges();
      await Promise.resolve();
      expect(fixture.nativeElement.querySelector('[role="status"]')).toBe(status);
      expect(status.textContent?.trim()).toBe('Collection created.');
      expect(status.querySelector('span')).not.toBe(firstChild);
      expect(mutations.length).toBeGreaterThan(0);
      expect(status.querySelectorAll('span')).toHaveLength(1);
    } finally {
      observer.disconnect();
    }
  });

  it('updates different results once without moving focus or duplicating live regions', () => {
    const fixture = TestBed.createComponent(LibraryFeedbackComponent);
    const library = TestBed.inject(LibraryService);
    fixture.detectChanges();
    const status = fixture.nativeElement.querySelector('[role="status"]') as HTMLElement;
    status.tabIndex = -1;
    status.focus();
    library.createCollection('Book Club');
    fixture.detectChanges();
    const first = status.querySelector('span');
    const id = library.collections()[1].id;
    library.renameCollection(id, 'Weekend reading');
    fixture.detectChanges();
    expect(status.textContent?.trim()).toBe('Collection renamed.');
    expect(status.querySelector('span')).not.toBe(first);
    expect(document.activeElement).toBe(status);
    expect(fixture.nativeElement.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('does not create announcements from read-only rendering or rejected operations', () => {
    const fixture = TestBed.createComponent(LibraryFeedbackComponent);
    const library = TestBed.inject(LibraryService);
    library.createCollection('Book Club');
    fixture.detectChanges();
    const child = fixture.nativeElement.querySelector('[role="status"] span');
    const event = library.announcements()[0];
    library.items();
    library.shelves();
    expect(library.createCollection('Book Club')).not.toBeNull();
    fixture.detectChanges();
    fixture.detectChanges();
    expect(library.announcements()[0]).toBe(event);
    expect(fixture.nativeElement.querySelector('[role="status"] span')).toBe(child);
  });

  it('uses fresh transient identities for repeated status, membership and removal outcomes', () => {
    const library = TestBed.inject(LibraryService);
    const identities: number[] = [];
    const remember = () => identities.push(library.announcements()[0].id);
    library.moveEntry('entry-01', 'want-to-read');
    remember();
    library.moveEntry('entry-02', 'want-to-read');
    remember();
    expect(library.message()).toBe('Book moved to Want to Read.');
    library.setMembership('entry-01', 'favorites', false);
    remember();
    library.setMembership('entry-04', 'favorites', false);
    remember();
    expect(library.message()).toBe('Book removed from Favorites.');
    library.removeEntry('entry-01');
    remember();
    library.removeEntry('entry-02');
    remember();
    expect(library.message()).toBe('Book removed from the library.');
    expect(new Set(identities).size).toBe(identities.length);
    expect(identities).toEqual([1, 2, 3, 4, 5, 6]);
  });
});
