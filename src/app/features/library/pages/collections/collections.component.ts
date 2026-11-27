import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { LibraryService } from '../../services/library.service';
import { LIBRARY_PATHS } from '../../library-navigation';
import { COLLECTION_NAME_LIMIT } from '../../utils/library-validation';
import { ConfirmationComponent } from '../../components/confirmation/confirmation.component';
@Component({
  selector: 'app-collections',
  imports: [RouterLink, ConfirmationComponent],
  templateUrl: './collections.component.html',
  styleUrl: './collections.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CollectionsComponent {
  protected readonly library = inject(LibraryService);
  protected readonly paths = LIBRARY_PATHS;
  protected readonly limit = COLLECTION_NAME_LIMIT;
  protected readonly name = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly editingId = signal<string | null>(null);
  protected readonly deletingId = signal<string | null>(null);
  private readonly nameInput = viewChild.required<ElementRef<HTMLInputElement>>('nameInput');
  protected readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');
  protected submit(event: Event): void {
    event.preventDefault();
    const id = this.editingId();
    const error = id
      ? this.library.renameCollection(id, this.name())
      : this.library.createCollection(this.name());
    this.error.set(error);
    if (error) {
      this.nameInput().nativeElement.focus();
      return;
    }
    this.name.set('');
    this.editingId.set(null);
    this.nameInput().nativeElement.focus();
  }
  protected edit(id: string, name: string): void {
    this.editingId.set(id);
    this.name.set(name);
    this.error.set(null);
    this.nameInput().nativeElement.focus();
  }
  protected cancelEdit(): void {
    this.editingId.set(null);
    this.name.set('');
    this.error.set(null);
    this.nameInput().nativeElement.focus();
  }
  protected remove(): void {
    const id = this.deletingId();
    if (!id) return;
    this.library.deleteCollection(id);
    this.deletingId.set(null);
    if (this.editingId() === id) this.cancelEdit();
    this.heading().nativeElement.focus();
  }
}
