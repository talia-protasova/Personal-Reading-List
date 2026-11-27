import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

// Load Node test helpers without adding Node types to the browser application.
const { readFileSync } = await vi.importActual<{
  readFileSync(path: string, encoding: 'utf8'): string;
}>('node:fs');
const { runInNewContext } = await vi.importActual<{
  runInNewContext(code: string, context: Record<string, unknown>): unknown;
}>('node:vm');

const initScript = readFileSync('public/theme-init.js', 'utf8');
const scenarios = [
  { stored: null, dark: false, preference: 'system', resolved: 'light' },
  { stored: null, dark: true, preference: 'system', resolved: 'dark' },
  { stored: 'system', dark: true, preference: 'system', resolved: 'dark' },
  { stored: 'system', dark: false, preference: 'system', resolved: 'light' },
  { stored: 'light', dark: true, preference: 'light', resolved: 'light' },
  { stored: 'dark', dark: false, preference: 'dark', resolved: 'dark' },
  { stored: 'invalid', dark: true, preference: 'system', resolved: 'dark' },
  { stored: '', dark: false, preference: 'system', resolved: 'light' },
] as const;

function environment(stored: string | null = null, dark = false) {
  const listeners = new Set<(event: { matches: boolean }) => void>();
  const media = {
    matches: dark,
    addEventListener: vi.fn((_name: string, listener: (event: { matches: boolean }) => void) =>
      listeners.add(listener),
    ),
    removeEventListener: vi.fn((_name: string, listener: (event: { matches: boolean }) => void) =>
      listeners.delete(listener),
    ),
  };
  const storage = { getItem: vi.fn(() => stored), setItem: vi.fn() };
  const attributes = new Map<string, string>();
  const document = {
    defaultView: { localStorage: storage, matchMedia: vi.fn(() => media) },
    documentElement: { setAttribute: (name: string, value: string) => attributes.set(name, value) },
  };
  return {
    document,
    storage,
    media,
    attributes,
    systemChange: (matches: boolean) => {
      media.matches = matches;
      for (const listener of listeners) listener({ matches });
    },
  };
}

function createService(env: ReturnType<typeof environment>) {
  TestBed.configureTestingModule({ providers: [{ provide: DOCUMENT, useValue: env.document }] });
  return TestBed.inject(ThemeService);
}

function runEarlyInit(env: ReturnType<typeof environment>) {
  runInNewContext(initScript, { window: env.document.defaultView, document: env.document });
}

describe('theme preference resolution', () => {
  for (const scenario of scenarios) {
    it(`aligns early init and service for ${scenario.stored ?? 'missing'} with system dark=${scenario.dark}`, () => {
      const env = environment(scenario.stored, scenario.dark);
      runEarlyInit(env);
      expect(env.attributes.get('data-theme')).toBe(scenario.resolved);
      const service = createService(env);
      expect(service.preference()).toBe(scenario.preference);
      expect(service.resolvedTheme()).toBe(scenario.resolved);
      expect(env.attributes.get('data-theme')).toBe(scenario.resolved);
      expect(env.storage.getItem).toHaveBeenCalledWith('bookshelf.theme');
      expect(env.storage.setItem).not.toHaveBeenCalled();
    });
  }

  it('updates signals, the root attribute and persisted preference immediately', () => {
    const env = environment(null, true);
    const service = createService(env);
    service.setPreference('light');
    expect(service.preference()).toBe('light');
    expect(service.resolvedTheme()).toBe('light');
    expect(env.attributes.get('data-theme')).toBe('light');
    expect(env.storage.setItem).toHaveBeenCalledWith('bookshelf.theme', 'light');
    service.setPreference('system');
    expect(env.storage.setItem).toHaveBeenLastCalledWith('bookshelf.theme', 'system');
    expect(service.resolvedTheme()).toBe('dark');
  });

  it('follows OS changes in system mode and keeps the listener current during manual mode', () => {
    const env = environment();
    const service = createService(env);
    env.systemChange(true);
    expect(service.resolvedTheme()).toBe('dark');
    expect(env.attributes.get('data-theme')).toBe('dark');
    service.setPreference('light');
    env.systemChange(false);
    env.systemChange(true);
    expect(service.resolvedTheme()).toBe('light');
    expect(env.attributes.get('data-theme')).toBe('light');
    service.setPreference('dark');
    env.systemChange(false);
    expect(service.resolvedTheme()).toBe('dark');
    service.setPreference('system');
    expect(service.resolvedTheme()).toBe('light');
    expect(env.storage.setItem).toHaveBeenCalledTimes(3);
  });

  it('survives storage read and write failures in both initialization paths', () => {
    const env = environment(null, true);
    env.storage.getItem.mockImplementation(() => {
      throw new Error('Blocked');
    });
    env.storage.setItem.mockImplementation(() => {
      throw new Error('Blocked');
    });
    expect(() => runEarlyInit(env)).not.toThrow();
    expect(env.attributes.get('data-theme')).toBe('dark');
    const service = createService(env);
    expect(service.preference()).toBe('system');
    expect(() => service.setPreference('light')).not.toThrow();
    expect(env.attributes.get('data-theme')).toBe('light');
  });

  it('handles exceptions when accessing localStorage itself', () => {
    const env = environment(null, true);
    Object.defineProperty(env.document.defaultView, 'localStorage', {
      get: () => {
        throw new Error('Unavailable');
      },
    });
    runEarlyInit(env);
    expect(env.attributes.get('data-theme')).toBe('dark');
    const service = createService(env);
    service.setPreference('light');
    expect(env.attributes.get('data-theme')).toBe('light');
  });

  it('works without storage or matchMedia support', () => {
    const env = environment();
    Reflect.deleteProperty(env.document.defaultView, 'localStorage');
    Reflect.deleteProperty(env.document.defaultView, 'matchMedia');
    runEarlyInit(env);
    const service = createService(env);
    expect(service.resolvedTheme()).toBe('light');
    service.setPreference('dark');
    expect(env.attributes.get('data-theme')).toBe('dark');
  });

  it('removes its single system listener when destroyed', () => {
    const env = environment();
    createService(env);
    expect(env.media.addEventListener).toHaveBeenCalledTimes(1);
    TestBed.resetTestingModule();
    expect(env.media.removeEventListener).toHaveBeenCalledWith(
      'change',
      env.media.addEventListener.mock.calls[0][1],
    );
  });
});
