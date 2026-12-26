// Shared by this kit's happy-dom tests. Not part of the public API.
import { StrictMode, act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { vi } from 'vitest';
import { CardStyleProvider } from './style';
import type { CardStyle } from './types';

// These tests run on fake time, but drawing cards takes real CPU, and a crowded machine has little to spare.
vi.setConfig({ testTimeout: 30_000 });

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

export const STYLE: CardStyle = { back: 'kelp-weave', fourColour: false, largeIndex: false, leftHanded: false, drag: true, speed: 1 };

let mounted: { root: Root; host: HTMLElement }[] = [];

export function mount(node: ReactNode, style: Partial<CardStyle> = {}, strict = false): { host: HTMLElement; render(next: ReactNode, style?: Partial<CardStyle>): void } {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  mounted.push({ root, host });
  const render = (next: ReactNode, patch: Partial<CardStyle> = style): void => {
    const styled = <CardStyleProvider value={{ ...STYLE, ...patch }}>{next}</CardStyleProvider>;
    act(() => root.render(strict ? <StrictMode>{styled}</StrictMode> : styled)); // effects run twice only below a strict root
  };
  render(node);
  return { host, render };
}

export function unmountAll(): void {
  for (const { root, host } of mounted) {
    act(() => root.unmount());
    host.remove();
  }
  mounted = [];
}

export function button(host: Element, name: string | RegExp): HTMLButtonElement {
  const all = [...host.querySelectorAll<HTMLButtonElement>('button')];
  const found = all.find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent ?? '';
    return typeof name === 'string' ? label === name : name.test(label);
  });
  if (!found) throw new Error(`no button ${name} among: ${all.map((b) => b.getAttribute('aria-label') ?? b.textContent).join(' | ')}`);
  return found;
}

export const click = (el: Element): void => act(() => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) as unknown as void);

export function pointer(el: Element, type: string, x: number, y: number, more: PointerEventInit = {}): void {
  act(() => {
    el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, clientX: x, clientY: y, ...more }));
  });
}

export function drag(el: Element, dx: number, dy: number): void {
  pointer(el, 'pointerdown', 100, 400);
  for (const k of [0.3, 0.7, 1]) pointer(el, 'pointermove', 100 + dx * k, 400 + dy * k);
  pointer(el, 'pointerup', 100 + dx, 400 + dy);
  click(el); // browsers send a click after a short drag; it must not count as a tap
}

export const key = (el: Element, k: string, more: KeyboardEventInit = {}): void =>
  act(() => el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...more })) as unknown as void);
