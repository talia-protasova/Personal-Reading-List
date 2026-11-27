import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { LibraryService } from '../../services/library.service';
@Component({
  selector: 'app-library-feedback',
  templateUrl: './library-feedback.component.html',
  styleUrl: './library-feedback.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryFeedbackComponent {
  protected readonly library = inject(LibraryService);
}
