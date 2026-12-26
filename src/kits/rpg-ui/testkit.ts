// Test helpers only; nothing here ships.
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';

export interface Stage { host: HTMLElement; show(node: ReactNode): Promise<void>; text(): string; button(name: string | RegExp): HTMLButtonElement; tap(name: string | RegExp): Promise<void>; close(): Promise<void> }

export function stage(): Stage {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.body.appendChild(document.createElement('div'));
  const root: Root = createRoot(host);
  const nameOf = (b: Element): string => b.getAttribute('aria-label') ?? b.textContent ?? '';
  const button = (name: string | RegExp): HTMLButtonElement => {
    const all = [...document.body.querySelectorAll('button')];
    const hit = all.find((b) => (typeof name === 'string' ? nameOf(b).trim() === name : name.test(nameOf(b))));
    if (!hit) throw new Error(`no button ${name}; there are: ${all.map(nameOf).join(' | ')}`);
    return hit;
  };
  return {
    host, button,
    show: (node) => act(async () => root.render(node)),
    text: () => host.textContent ?? '',
    tap: (name) => act(async () => button(name).click()),
    close: async () => {
      await act(async () => root.unmount());
      host.remove();
    },
  };
}
