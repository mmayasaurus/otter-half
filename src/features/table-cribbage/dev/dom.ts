// Just enough to test the View by what a member sees: role, name, text. For the tests only.
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SELECTOR: Record<string, string> = { button: 'button', img: '[role="img"]', heading: 'h2' };
let mounted: { root: Root; host: HTMLElement } | null = null;

export function render(ui: ReactElement): void {
  cleanup();
  const host = document.body.appendChild(document.createElement('div'));
  const root = createRoot(host);
  mounted = { root, host };
  act(() => root.render(ui));
}

export function cleanup(): void {
  const old = mounted;
  mounted = null;
  if (!old) return;
  act(() => old.root.unmount());
  old.host.remove();
}

export const click = (el: HTMLElement): void => act(() => el.click());

/** Waits until `check` stops throwing. */
export async function eventually(check: () => void): Promise<void> {
  for (let tries = 0; ; tries++) {
    try {
      check();
      return;
    } catch (err) {
      if (tries >= 150) throw err;
      await act(() => new Promise<void>((done) => setTimeout(done, 20)));
    }
  }
}

const nameOf = (el: Element): string => el.getAttribute('aria-label') ?? el.textContent;

export function all(role: string, name: string | RegExp = /./, within: ParentNode = document): HTMLElement[] {
  return [...within.querySelectorAll<HTMLElement>(SELECTOR[role]!)].filter((el) => (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el))));
}

export function get(role: string, name?: string | RegExp, within?: ParentNode): HTMLElement {
  const found = all(role, name, within);
  if (found.length !== 1) throw new Error(`${found.length} × ${role} ${String(name)}`);
  return found[0]!;
}

export const byTest = (id: string): HTMLElement | null => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
