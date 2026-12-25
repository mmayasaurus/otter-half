// Mounting and tapping, for tests that start with `// @vitest-environment happy-dom`.
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { UiRoot } from '@/core/ui';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root | null = null;

export async function mount(node: ReactNode): Promise<void> {
  await unmount();
  const host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root?.render(<>{node}<UiRoot /></>));
}

export async function unmount(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}

/** Run a hook under React and read its latest answer from `.now`. */
export async function hook<T>(use: () => T): Promise<{ readonly now: T }> {
  const seen = { now: undefined as T };
  function Probe(): null {
    seen.now = use();
    return null;
  }
  await mount(<Probe />);
  return seen;
}

export const page = (): string => document.body.textContent ?? '';
export const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
export const buttons = (name: string | RegExp): HTMLButtonElement[] =>
  [...document.querySelectorAll('button')].filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));

export function button(name: string | RegExp): HTMLButtonElement {
  const [hit] = buttons(name);
  if (!hit) throw new Error(`no button "${name}" among: ${[...document.querySelectorAll('button')].map(nameOf).join(' | ')}`);
  return hit;
}

/** Let promises and zero timers run, inside act. */
export const settle = (ms = 0): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));

export async function tap(el: HTMLElement): Promise<void> {
  await act(async () => el.click());
  await settle();
}

export async function type(el: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, text);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
