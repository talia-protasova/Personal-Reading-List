import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { LogoComponent } from '../../shared/ui/logo/logo.component';
import { ThemeSwitcherComponent } from '../../shared/ui/theme-switcher/theme-switcher.component';
import { SkipLinkDirective } from '../../shared/ui/skip-link/skip-link.directive';
import { RouteFocusDirective } from '../../core/routing/route-focus.directive';

@Component({
  selector: 'app-public-layout',
  imports: [
    RouterLink,
    RouterOutlet,
    LogoComponent,
    ThemeSwitcherComponent,
    SkipLinkDirective,
    RouteFocusDirective,
  ],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PublicLayoutComponent {}
