import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';

@Component({
  selector: 'app-book-cover',
  templateUrl: './book-cover.component.html',
  styleUrl: './book-cover.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BookCoverComponent {
  readonly title = input.required<string>();
  readonly author = input.required<string>();
  readonly coverUrl = input<string | null>(null);
  readonly loading = input<'eager' | 'lazy'>('lazy');
  private readonly failedUrl = signal<string | null>(null);
  protected readonly imageUrl = computed(() => {
    const url = this.coverUrl();
    return url && url !== this.failedUrl() ? url : null;
  });

  protected imageFailed(): void {
    this.failedUrl.set(this.coverUrl());
  }
}
