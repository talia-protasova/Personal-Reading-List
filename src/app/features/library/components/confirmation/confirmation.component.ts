import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  output,
  viewChild,
} from '@angular/core';
@Component({
  selector: 'app-confirmation',
  templateUrl: './confirmation.component.html',
  styleUrl: './confirmation.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmationComponent {
  readonly heading = input.required<string>();
  readonly description = input.required<string>();
  readonly confirmLabel = input.required<string>();
  readonly confirmed = output<void>();
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  open(trigger: HTMLElement): void {
    trigger.focus();
    this.dialog().nativeElement.showModal();
  }
  protected cancel(): void {
    this.dialog().nativeElement.close();
  }
  protected confirm(): void {
    this.dialog().nativeElement.close();
    this.confirmed.emit();
  }
}
