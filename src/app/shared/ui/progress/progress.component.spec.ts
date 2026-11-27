import { TestBed } from '@angular/core/testing';
import { ProgressComponent } from './progress.component';

describe('ProgressComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [ProgressComponent] }));

  it.each([
    { value: 0, max: 24, expected: 0, maximum: 24, percent: 0 },
    { value: 12, max: 24, expected: 12, maximum: 24, percent: 50 },
    { value: 24, max: 24, expected: 24, maximum: 24, percent: 100 },
    { value: 100, max: 24, expected: 24, maximum: 24, percent: 100 },
    { value: -1, max: 24, expected: 0, maximum: 24, percent: 0 },
    { value: NaN, max: 24, expected: 0, maximum: 24, percent: 0 },
    { value: Infinity, max: 24, expected: 0, maximum: 24, percent: 0 },
    { value: 50, max: 0, expected: 50, maximum: 100, percent: 50 },
    { value: 50, max: -1, expected: 50, maximum: 100, percent: 50 },
    { value: 50, max: NaN, expected: 50, maximum: 100, percent: 50 },
    { value: 50, max: Infinity, expected: 50, maximum: 100, percent: 50 },
  ])(
    'presents accessible, bounded progress for $value / $max',
    async ({ value, max, expected, maximum, percent }) => {
      const fixture = TestBed.createComponent(ProgressComponent);
      fixture.componentRef.setInput('label', 'Example reading goal');
      fixture.componentRef.setInput('value', value);
      fixture.componentRef.setInput('max', max);
      await fixture.whenStable();
      const progress = fixture.nativeElement.querySelector('progress') as HTMLProgressElement;
      expect(progress.getAttribute('aria-label')).toBe('Example reading goal');
      expect(progress.value).toBe(expected);
      expect(progress.max).toBe(maximum);
      expect(fixture.nativeElement.textContent).toContain(`${expected} / ${maximum} · ${percent}%`);
      expect(progress.hasAttribute('role')).toBe(false);
    },
  );
});
