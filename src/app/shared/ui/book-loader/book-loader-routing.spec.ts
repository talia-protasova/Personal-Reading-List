import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { AppComponent } from '../../../app.component';
import { BookLoaderComponent } from './book-loader.component';

describe('Lazy route loading feedback', () => {
  it.each(['complete', 'cancel', 'error'])(
    'clears route feedback on %s and preserves mounted content while waiting',
    async (outcome) => {
      let complete!: (value: typeof BookLoaderComponent) => void;
      let fail!: (error: Error) => void;
      const component = new Promise<typeof BookLoaderComponent>((resolve, reject) => {
        complete = resolve;
        fail = reject;
      });
      TestBed.configureTestingModule({
        providers: [
          provideRouter([
            { path: '', component: BookLoaderComponent },
            { path: 'slow', loadComponent: () => component },
          ]),
        ],
      });
      const fixture = TestBed.createComponent(AppComponent);
      const router = TestBed.inject(Router);
      await router.navigateByUrl('/');
      await fixture.whenStable();
      const mounted = fixture.nativeElement.querySelector('router-outlet + app-book-loader');
      const navigation = router.navigateByUrl('/slow').catch(() => false);
      await vi.waitFor(() => {
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.route-loader')?.textContent).toContain(
          'Opening page',
        );
      });
      expect(fixture.nativeElement.contains(mounted)).toBe(true);
      if (outcome === 'error') fail(new Error('Test chunk failure'));
      else if (outcome === 'cancel') {
        await router.navigateByUrl('/');
        fixture.detectChanges();
        expect(fixture.nativeElement.querySelector('.route-loader')).toBeNull();
        complete(BookLoaderComponent);
      } else complete(BookLoaderComponent);
      await navigation;
      await fixture.whenStable();
      expect(fixture.nativeElement.querySelector('.route-loader')).toBeNull();
    },
  );
});
