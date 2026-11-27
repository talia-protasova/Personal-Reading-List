import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

@Component({
  selector: 'app-progress',
  templateUrl: './progress.component.html',
  styleUrl: './progress.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ProgressComponent {
  readonly label = input.required<string>();
  readonly value = input(0);
  readonly max = input(100);
  protected readonly maximum = computed(() =>
    Number.isFinite(this.max()) && this.max() > 0 ? this.max() : 100,
  );
  protected readonly current = computed(() =>
    Number.isFinite(this.value()) ? Math.min(this.maximum(), Math.max(0, this.value())) : 0,
  );
  protected readonly percentage = computed(() =>
    Math.round((this.current() / this.maximum()) * 100),
  );
}
