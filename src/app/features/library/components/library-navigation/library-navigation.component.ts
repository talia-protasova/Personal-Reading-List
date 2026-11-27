import { ChangeDetectionStrategy, Component, inject, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { LibraryService } from '../../services/library.service';
import { LIBRARY_PATHS } from '../../library-navigation';
@Component({
  selector: 'app-library-navigation',
  imports: [RouterLink, RouterLinkActive],
  templateUrl: './library-navigation.component.html',
  styleUrl: './library-navigation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryNavigationComponent {
  protected readonly library = inject(LibraryService);
  protected readonly paths = LIBRARY_PATHS;
  readonly navigate = output<void>();
}
