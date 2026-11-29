import { afterNextRender, Directive, ElementRef, inject, Injector } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router } from '@angular/router';
import { filter } from 'rxjs';

@Directive({ selector: 'main[appRouteFocus]' })
export class RouteFocusDirective {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private previousPath: string | undefined;

  constructor() {
    inject(Router)
      .events.pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe((event) => {
        const path = event.urlAfterRedirects.split(/[?#]/)[0];
        const queryOnly = this.previousPath === path;
        this.previousPath = path;
        if (queryOnly) return;
        if (event.urlAfterRedirects.includes('#')) return;
        const activeElement = this.element.nativeElement.ownerDocument.activeElement;
        afterNextRender(
          () => {
            if (this.element.nativeElement.ownerDocument.activeElement !== activeElement) return;
            this.element.nativeElement.focus({ preventScroll: true });
          },
          { injector: this.injector },
        );
      });
  }
}
