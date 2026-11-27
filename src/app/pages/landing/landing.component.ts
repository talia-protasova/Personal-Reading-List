import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { LucideArrowUpRight } from '@lucide/angular';
import { PREVIEW_BOOKS } from '../../shared/data/preview-books';
import { BookCoverComponent } from '../../shared/ui/book-cover/book-cover.component';
import { ProgressComponent } from '../../shared/ui/progress/progress.component';

@Component({
  selector: 'app-landing',
  imports: [RouterLink, LucideArrowUpRight, BookCoverComponent, ProgressComponent],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LandingComponent {
  protected readonly heroBooks = PREVIEW_BOOKS.slice(0, 3);
  protected readonly showcaseBooks = PREVIEW_BOOKS.slice(3);
}
