// The one full-screen layer behind PassThePhone, TalkingOverlay and ReadAloudBook: a portal with dialog
// semantics, a focus trap, focus return and safe-area padding.
import { useEffect, useRef } from 'react';
import type { JSX, KeyboardEvent as ReactKeyboardEvent, ReactNode, RefObject } from 'react';
import { createPortal } from 'react-dom';
import './stage.css';

const FOCUSABLE = 'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Overlay(p: {
  /** accessible name: either a string or the id of the element that titles the dialog */
  label?: string;
  labelledBy?: string;
  /** 'cover' = fully opaque `bg` (nothing beneath shows); 'scrim' = 70% of the `bg` token over the game */
  tone: 'cover' | 'scrim';
  /** Escape was pressed. Leave undefined to make Escape do nothing. */
  onEscape?: () => void;
  /** Extra key handling (arrow keys in the book). */
  onKeyDown?: (e: ReactKeyboardEvent<HTMLDivElement>) => void;
  /** Receives focus on mount; defaults to the first focusable element inside. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** fade the layer in (motion allowed) */
  fade?: boolean;
  testId?: string;
  children: ReactNode;
}): JSX.Element | null {
  const root = useRef<HTMLDivElement | null>(null);
  const { initialFocus } = p;

  useEffect(() => {
    const before = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const node = root.current;
    const target = initialFocus?.current ?? node?.querySelector<HTMLElement>(FOCUSABLE) ?? node;
    target?.focus({ preventScroll: true });
    return () => {
      if (before && before.isConnected) before.focus({ preventScroll: true });
    };
  }, [initialFocus]);

  // Keep focus inside even when something outside tries to take it (a late autofocus, a programmatic focus).
  useEffect(() => {
    const onFocusIn = (e: FocusEvent) => {
      const node = root.current;
      if (!node || !(e.target instanceof Node) || node.contains(e.target)) return;
      (node.querySelector<HTMLElement>(FOCUSABLE) ?? node).focus({ preventScroll: true });
    };
    document.addEventListener('focusin', onFocusIn);
    return () => document.removeEventListener('focusin', onFocusIn);
  }, []);

  const onKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      p.onEscape?.();
      return;
    }
    if (e.key === 'Tab') {
      const node = root.current;
      if (!node) return;
      const items = Array.from(node.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
      return;
    }
    p.onKeyDown?.(e);
  };

  if (typeof document === 'undefined') return null;
  return createPortal(
    <div
      ref={root}
      role="dialog"
      aria-modal="true"
      aria-label={p.labelledBy ? undefined : p.label}
      aria-labelledby={p.labelledBy}
      tabIndex={-1}
      data-stage-overlay={p.tone}
      data-testid={p.testId}
      onKeyDown={onKeyDown}
      className={[
        'fixed inset-0 z-[80] flex flex-col pt-safe pb-safe pl-safe pr-safe text-ink outline-none',
        p.tone === 'cover' ? 'bg-bg' : 'bg-bg/70',
        p.fade ? 'psk-fade-250' : '',
      ].join(' ')}
    >
      {p.children}
    </div>,
    document.body,
  );
}
