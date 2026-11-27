import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryBook } from '../../models/library.model';
import { LIBRARY_PATHS } from '../../library-navigation';
import { BookCoverComponent } from '../../../../shared/ui/book-cover/book-cover.component';
import { ProgressComponent } from '../../../../shared/ui/progress/progress.component';
@Component({
  selector: 'app-book-card',
  imports: [RouterLink, BookCoverComponent, ProgressComponent],
  templateUrl: './book-card.component.html',
  styleUrl: './book-card.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookCardComponent {
  readonly headingLevel = input<2 | 3>(3);
  readonly item = input.required<LibraryBook>();
  protected readonly paths = LIBRARY_PATHS;
}
