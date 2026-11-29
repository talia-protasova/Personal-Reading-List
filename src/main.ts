import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';

bootstrapApplication(AppComponent, appConfig).catch((error: unknown) => {
  console.error(error);
  const root = document.querySelector('app-root');
  if (root) {
    root.textContent = 'Bookshelf couldn’t open. Please reload the page to try again.';
    root.setAttribute('role', 'alert');
  }
});
