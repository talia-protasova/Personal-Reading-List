import { ChangeDetectionStrategy, Component } from '@angular/core';
import { PREVIEW_BOOKS } from '../../../../shared/data/preview-books';
import { BookCoverComponent } from '../../../../shared/ui/book-cover/book-cover.component';

@Component({
  selector: 'app-library-overview',
  imports: [BookCoverComponent],
  templateUrl: './library-overview.component.html',
  styleUrl: './library-overview.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryOverviewComponent {
  protected readonly books = PREVIEW_BOOKS;
}
