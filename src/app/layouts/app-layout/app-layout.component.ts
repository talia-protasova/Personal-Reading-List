import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { LucideMenu, LucideX, LucideArrowLeft } from '@lucide/angular';
import { LogoComponent } from '../../shared/ui/logo/logo.component';
import { ThemeSwitcherComponent } from '../../shared/ui/theme-switcher/theme-switcher.component';
import { SkipLinkDirective } from '../../shared/ui/skip-link/skip-link.directive';
import { LibraryNavigationComponent } from '../../features/library/components/library-navigation/library-navigation.component';
import { LibraryFeedbackComponent } from '../../features/library/components/library-feedback/library-feedback.component';
import { RouteFocusDirective } from '../../core/routing/route-focus.directive';

@Component({
  selector: 'app-app-layout',
  host: { '(document:keydown.escape)': 'closeWithEscape()' },
  imports: [
    RouterLink,
    RouterOutlet,
    LibraryNavigationComponent,
    LibraryFeedbackComponent,
    LogoComponent,
    ThemeSwitcherComponent,
    SkipLinkDirective,
    RouteFocusDirective,
    LucideMenu,
    LucideX,
    LucideArrowLeft,
  ],
  templateUrl: './app-layout.component.html',
  styleUrl: './app-layout.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppLayoutComponent {
  protected readonly navigationOpen = signal(false);
  private readonly mainContent = viewChild.required<ElementRef<HTMLElement>>('mainContent');
  private readonly menuButton = viewChild<ElementRef<HTMLButtonElement>>('menuButton');

  constructor() {
    inject(Router)
      .events.pipe(takeUntilDestroyed())
      .subscribe((event) => {
        if (event instanceof NavigationEnd) this.navigationOpen.set(false);
      });
  }

  protected toggleNavigation(): void {
    this.navigationOpen.update((open) => !open);
  }

  protected closeNavigation(): void {
    this.navigationOpen.set(false);
    this.mainContent().nativeElement.focus();
  }

  protected closeWithEscape(): void {
    if (this.navigationOpen()) {
      this.navigationOpen.set(false);
      this.menuButton()?.nativeElement.focus();
    }
  }
}
