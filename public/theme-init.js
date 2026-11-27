// Keep preference validation and resolution aligned with ThemeService.
(() => {
  let preference = 'system';
  try {
    const saved = window.localStorage.getItem('bookshelf.theme');
    if (saved === 'system' || saved === 'light' || saved === 'dark') {
      preference = saved;
    }
  } catch {
    // Blocked storage must not prevent the first render.
  }
  const dark = window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
  const theme = preference === 'system' ? (dark ? 'dark' : 'light') : preference;
  document.documentElement.setAttribute('data-theme', theme);
})();
