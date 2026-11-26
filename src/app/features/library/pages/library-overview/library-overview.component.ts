import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink } from '@angular/router';

@Component({
  selector: 'app-library-overview',
  imports: [RouterLink],
  templateUrl: './library-overview.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LibraryOverviewComponent {}
