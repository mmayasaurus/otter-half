// The one full-screen layer behind PassThePhone, TalkingOverlay and ReadAloudBook.
//
// It lives inside the UI kit's Sheet, stripped of every visible part (see `.psk-layer` in stage.css). The Sheet
// brings the behaviour all overlays in the app share: dialog semantics, one stack for Escape and the phone's back
// gesture, and focus that returns to where it was. The page itself, its tones and its fades are drawn here.
// (docs/requests/party-stage-kit--overlay-layer.md asks for that behaviour as a hook of its own.)
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { JSX, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react';
import { Sheet } from '@/core/ui';
import { cx } from './parts';
import './stage.css';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
const nothing = () => undefined;

export function Overlay(p: {
  /** accessible name of the dialog */
  label: string;
  /** 'cover' = fully opaque `bg` (nothing beneath shows); 'scrim' = 70% of the `bg` token over the game */
  tone: 'cover' | 'scrim';
  /** Escape or the phone's back gesture. Leave undefined and both do nothing: only the content's own button leaves. */
  onDismiss?: () => void;
  /** Extra key handling (arrow keys in the book). */
  onKeyDown?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  /** Receives focus on mount */
  initialFocus: RefObject<HTMLElement | null>;
  /** 250 ms fades in and out (pass only when motion is allowed) */
  fade?: boolean;
  children: ReactNode;
}): JSX.Element {
  const root = useRef<HTMLDivElement | null>(null);

  // Keep focus inside even when something outside tries to take it (a late autofocus, a programmatic focus).
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const node = root.current;
      if (!node || !(e.target instanceof Element) || node.contains(e.target)) return;
      if (e.target.closest('[aria-modal="true"]')) return; // a sheet or dialog opened on top owns its own focus
      (node.querySelector<HTMLElement>(FOCUSABLE) ?? node).focus({ preventScroll: true });
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  // The caller removes the overlay by unmounting it, so the way out is played by an inert copy.
  const fade = useRef(p.fade === true);
  fade.current = p.fade === true;
  useLayoutEffect(() => {
    const node = root.current;
    return () => {
      if (!node || !fade.current) return;
      queueMicrotask(() => {
        if (node.isConnected) return; // development double-invoke, not a real unmount
        const ghost = node.cloneNode(true) as HTMLElement;
        for (const name of ['data-stage-overlay', 'tabindex']) ghost.removeAttribute(name);
        ghost.setAttribute('aria-hidden', 'true');
        ghost.inert = true;
        ghost.classList.replace('psk-fade-250', 'psk-fade-out-250');
        ghost.style.pointerEvents = 'none';
        document.body.appendChild(ghost);
        setTimeout(() => ghost.remove(), 260);
      });
    };
  }, []);

  // The Sheet has a trap of its own, but it would count the parts stage.css hides.
  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'Tab') {
      p.onKeyDown?.(e);
      return;
    }
    const node = root.current;
    if (!node) return;
    e.stopPropagation();
    const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
    const first = items[0] ?? node;
    const last = items[items.length - 1] ?? node;
    const active = document.activeElement;
    if (e.shiftKey ? active === first || active === node : active === last || items.length === 0) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  };

  return (
    <Sheet open onClose={p.onDismiss ?? nothing} dismissible={p.onDismiss !== undefined} label={p.label} padded={false}
      initialFocus={p.initialFocus} className="psk-layer">
      <div ref={root} tabIndex={-1} data-stage-overlay={p.tone} onKeyDown={onKeyDown}
        className={cx('fixed inset-0 z-[60] flex flex-col pt-safe pb-safe pl-safe pr-safe text-ink outline-none',
          p.tone === 'cover' ? 'bg-bg' : 'bg-bg/70', p.fade && 'psk-fade-250')}>
        {p.children}
      </div>
    </Sheet>
  );
}
