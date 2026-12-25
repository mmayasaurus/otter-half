// Shared helpers of this kit's DOM tests (never imported by the app).
import { StrictMode, act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';

export const T0 = 1_780_000_000_000;

// Read when tests are collected, so it has to be set while the module loads.
vi.setConfig({ testTimeout: 40_000 });

export function useTestClock(): void {
  vi.useFakeTimers({ now: T0, toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'Date'] });
  // Ten frames a second are plenty for a whole session and keep the tests quick.
  vi.stubGlobal('requestAnimationFrame', (fn: (t: number) => void) => setTimeout(() => fn(Date.now()), 100));
  vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
}

/** Call from `afterEach`: takes every page down and hands the real clock back. */
export async function cleanUp(): Promise<void> {
  await setVisibility('visible');
  for (const close of [...open]) await close();
  vi.unstubAllGlobals();
  vi.useRealTimers();
}

const open = new Set<() => Promise<void>>();
let visibility: DocumentVisibilityState = 'visible';

export async function setVisibility(v: DocumentVisibilityState): Promise<void> {
  visibility = v;
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => visibility });
  await act(async () => {
    document.dispatchEvent(new Event('visibilitychange'));
  });
}

export async function pass(ms: number): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

export function mount(): {
  host: HTMLElement;
  render(node: ReactNode): Promise<void>;
  unmount(): Promise<void>;
  button(name: string): HTMLButtonElement | undefined;
  click(name: string): Promise<void>;
  text(): string;
} {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement('div');
  document.body.append(host);
  let root: Root | null = createRoot(host);
  const unmount = async () => {
    open.delete(unmount);
    await act(async () => root?.unmount());
    root = null;
    host.remove();
  };
  open.add(unmount);
  const button = (name: string) =>
    [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name);
  return {
    host,
    render: (node) => act(async () => root?.render(<StrictMode>{node}</StrictMode>)),
    unmount,
    button,
    async click(name) {
      const b = button(name);
      if (!b) throw new Error(`no button "${name}"; there are: ${[...document.querySelectorAll('button')].map((x) => x.getAttribute('aria-label') ?? x.textContent).join(' | ')}`);
      await act(async () => b.click());
    },
    text: () => host.textContent ?? '',
  };
}
