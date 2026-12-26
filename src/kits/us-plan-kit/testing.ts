// Test helpers only: React's own createRoot and act with native events, since no testing library is installed.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { vi } from 'vitest';

// These tests render real components; on the shared, busy machine one can take longer than the 5 s default.
vi.setConfig({ testTimeout: 30_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// happy-dom's Web Animations stub rejects and fires late finish events; without it motion runs its own timeline.
Reflect.deleteProperty(Element.prototype, 'animate');

export async function mount(node: ReactNode): Promise<{ update(next: ReactNode): Promise<void>; unmount(): Promise<void> }> {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  await act(async () => root.render(node));
  return {
    update: (next) => act(async () => root.render(next)),
    unmount: async () => {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}

/** The visible button whose spoken name matches. */
export function button(name: string | RegExp): HTMLElement {
  const found = buttons(name);
  if (found.length === 0) throw new Error(`no button ${String(name)} among: ${buttons(/./).map(nameOf).join(' | ')}`);
  return found[found.length - 1];
}

export function buttons(name: string | RegExp): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('button, [role="radio"]')].filter((el) => {
    const n = nameOf(el);
    return typeof name === 'string' ? n === name : name.test(n);
  });
}

export function nameOf(el: Element): string {
  const label = el.getAttribute('aria-label');
  if (label !== null) return label.trim();
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden="true"]').forEach((hidden) => hidden.remove());
  return (copy.textContent ?? '').trim();
}

export async function tap(el: HTMLElement): Promise<void> {
  await act(async () => el.click());
}

/** Sets a controlled input the way typing does. */
export async function fill(el: HTMLInputElement | HTMLTextAreaElement, value: string): Promise<void> {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

export async function press(el: HTMLElement, key: string): Promise<void> {
  await act(async () => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
  });
}

export async function paste(el: HTMLElement, text: string): Promise<boolean> {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
  await act(async () => {
    el.dispatchEvent(event);
  });
  return event.defaultPrevented;
}

export async function wait(ms: number): Promise<void> {
  await act(async () => new Promise<void>((resolve) => setTimeout(resolve, ms)));
}
