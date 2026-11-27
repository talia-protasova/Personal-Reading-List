import { Injectable } from '@angular/core';
import { Library } from '../models/library.model';
import { isLibrary } from '../utils/library-validation';
import { createGuestLibrary } from './guest-library-seed';
export const GUEST_LIBRARY_KEY = 'bookshelf.guest-library';
const STORAGE_NOTICE =
  'Session storage is unavailable. Changes stay in memory and may be lost when you refresh.';
@Injectable({ providedIn: 'root' })
export class GuestLibraryRepository {
  load(): { readonly library: Library; readonly notice: string } {
    let notice = '';
    try {
      const raw = window.sessionStorage.getItem(GUEST_LIBRARY_KEY);
      if (raw !== null) {
        const snapshot: unknown = JSON.parse(raw);
        if (
          typeof snapshot === 'object' &&
          snapshot !== null &&
          'version' in snapshot &&
          snapshot.version === 1 &&
          'library' in snapshot &&
          isLibrary(snapshot.library)
        )
          return { library: snapshot.library, notice };
        notice =
          'The stored guest session could not be restored. The sample library has been reset.';
      }
    } catch (error: unknown) {
      notice =
        error instanceof SyntaxError
          ? 'The stored guest session could not be restored. The sample library has been reset.'
          : STORAGE_NOTICE;
    }
    const library = createGuestLibrary();
    return { library, notice: this.save(library) || notice };
  }
  save(library: Library): string {
    try {
      window.sessionStorage.setItem(GUEST_LIBRARY_KEY, JSON.stringify({ version: 1, library }));
      return '';
    } catch {
      return STORAGE_NOTICE;
    }
  }
}
