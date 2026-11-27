import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { LibraryBook } from '../../models/library.model';
import { BookCardComponent } from '../book-card/book-card.component';
@Component({
  selector: 'app-book-grid',
  imports: [BookCardComponent],
  templateUrl: './book-grid.component.html',
  styleUrl: './book-grid.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookGridComponent {
  readonly headingLevel = input<2 | 3>(3);
  readonly items = input.required<readonly LibraryBook[]>();
}
