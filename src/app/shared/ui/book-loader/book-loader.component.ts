import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type BookLoaderVariant = 'fullscreen' | 'section' | 'inline';

/** Presentation only. Use announce=false when an existing live region owns feedback. */
@Component({
  selector: 'app-book-loader',
  standalone: true,
  templateUrl: './book-loader.component.html',
  styleUrl: './book-loader.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookLoaderComponent {
  readonly variant = input<BookLoaderVariant>('section');
  readonly label = input('Loading…');
  readonly announce = input(true);
}
