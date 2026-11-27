import { DOCUMENT } from '@angular/common';
import { Directive, inject } from '@angular/core';

@Directive({
  selector: 'a[appSkipLink]',
  host: { '(click)': 'skip($event)' },
})
export class SkipLinkDirective {
  private readonly document = inject(DOCUMENT);

  protected skip(event: MouseEvent): void {
    const main = this.document.getElementById('main-content');
    if (main) {
      event.preventDefault();
      main.focus();
      main.scrollIntoView?.({ block: 'start' });
    }
  }
}
