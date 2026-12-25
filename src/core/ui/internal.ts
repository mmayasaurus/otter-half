// Shared plumbing for the UI kit: class names, reduced motion, the on-screen keyboard, and the overlay stack
// (focus, Escape, the phone's back gesture, scroll lock). Not part of the public API except where index.ts
// re-exports it.
import { useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type RefObject } from 'react';
import clsx, { type ClassValue } from 'clsx';
import { PREF, getPref } from '@/core/prefs';

/** Join class names; falsy values are skipped. `cx('a', cond && 'b', { c: on })`. */
export function cx(...values: ClassValue[]): string {
  return clsx(values);
}

export const canUseDOM = typeof window !== 'undefined' && typeof document !== 'undefined';

/** True when motion should be reduced: the in-app preference or the device setting. */
export function prefersReducedMotion(): boolean {
  if (getPref<boolean>(PREF.reducedMotion, false) === true) return true;
  try {
    return canUseDOM && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  } catch {
    return false;
  }
}

export type Tone =
  | 'primary'
  | 'accent'
  | 'good'
  | 'warn'
  | 'bad'
  | 'shell'
  | 'pearl'
  | 'cove'
  | 'together'
  | 'play'
  | 'adventure'
  | 'neutral';

/* ---------------------------------------------------------------------------------------------------------
   On-screen keyboard
   --------------------------------------------------------------------------------------------------------- */

let keyboardInset = 0;
let keyboardTracking = false;
const keyboardListeners = new Set<() => void>();

function measureKeyboard(): number {
  const vv = window.visualViewport;
  if (!vv || vv.scale > 1.01) return 0; // pinch-zoomed: the numbers below mean something else
  const inset = Math.round(window.innerHeight - vv.height - vv.offsetTop);
  return inset > 60 ? inset : 0; // small differences are browser bars, not a keyboard
}

function updateKeyboard(): void {
  const next = measureKeyboard();
  if (next === keyboardInset) return;
  keyboardInset = next;
  const root = document.documentElement;
  root.style.setProperty('--oh-kb', `${next}px`);
  if (next > 0) root.dataset.kb = 'open';
  else delete root.dataset.kb;
  keyboardListeners.forEach((fn) => fn());
}

/** Start publishing the keyboard height as the CSS variable --oh-kb (idempotent). */
export function ensureKeyboardTracking(): void {
  if (keyboardTracking || !canUseDOM) return;
  keyboardTracking = true;
  window.visualViewport?.addEventListener('resize', updateKeyboard);
  window.visualViewport?.addEventListener('scroll', updateKeyboard);
  window.addEventListener('resize', updateKeyboard);
  updateKeyboard();
}

function subscribeKeyboard(fn: () => void): () => void {
  ensureKeyboardTracking();
  keyboardListeners.add(fn);
  return () => {
    keyboardListeners.delete(fn);
  };
}

/**
 * Height in CSS px of the on-screen keyboard covering the bottom of the page (0 when it is closed).
 * `Screen` and `Sheet` already move out of its way; use this for custom fixed or absolutely placed elements.
 */
export function useKeyboardInset(): number {
  return useSyncExternalStore(
    subscribeKeyboard,
    () => keyboardInset,
    () => 0,
  );
}

/* ---------------------------------------------------------------------------------------------------------
   Enter / exit presence
   --------------------------------------------------------------------------------------------------------- */

/** Keeps something mounted for `exitMs` after `open` turns false so it can animate out. */
export function useExitPresence(open: boolean, exitMs: number): { mounted: boolean; state: 'open' | 'closing' } {
  const [mounted, setMounted] = useState(open);
  if (open && !mounted) setMounted(true);
  useEffect(() => {
    if (open || !mounted) return;
    const timer = setTimeout(() => setMounted(false), prefersReducedMotion() ? 0 : exitMs);
    return () => clearTimeout(timer);
  }, [open, mounted, exitMs]);
  return { mounted: open || mounted, state: open ? 'open' : 'closing' };
}

/* ---------------------------------------------------------------------------------------------------------
   Overlay stack: Escape, the back gesture, scroll lock, focus
   --------------------------------------------------------------------------------------------------------- */

interface Layer {
  id: number;
  /** ask the owner to close (it may ignore the request) */
  requestClose: () => void;
  dismissible: () => boolean;
  /** owns a history entry so the back gesture closes it */
  back: boolean;
}

interface OverlayHistoryState {
  ohOverlay?: number;
  [key: string]: unknown;
}

const layers: Layer[] = [];
let layerSeq = 0;
let listening = false;

/** Layer ids that currently own a history entry, bottom to top. */
const pushed: number[] = [];
let ignorePops = 0;
let ignoreTimer: ReturnType<typeof setTimeout> | undefined;
let reconcileQueued = false;
let historyReady = false;

function historyState(): OverlayHistoryState | null {
  try {
    return (window.history.state as OverlayHistoryState | null) ?? null;
  } catch {
    return null;
  }
}

function expectPop(): void {
  ignorePops++;
  clearTimeout(ignoreTimer);
  // If the browser never reports the pop (or there was nothing to pop), do not swallow a later real one.
  ignoreTimer = setTimeout(() => {
    ignorePops = 0;
  }, 600);
}

function queueReconcile(): void {
  if (reconcileQueued || !canUseDOM) return;
  reconcileQueued = true;
  setTimeout(reconcileHistory, 0);
}

/** Make the history entries match the open layers: pop entries of closed layers, push entries for new ones. */
function reconcileHistory(): void {
  reconcileQueued = false;
  if (typeof window.history?.pushState !== 'function') return;
  const want = layers.filter((l) => l.back).map((l) => l.id);
  let keep = 0;
  while (keep < pushed.length && keep < want.length && pushed[keep] === want[keep]) keep++;
  const drop = pushed.length - keep;
  if (drop > 0) {
    // Only step back when the current entry really is our top entry; after a navigation it is not, and the
    // stale entries are skipped later when the person walks back onto them.
    const onOurEntry = historyState()?.ohOverlay === pushed.length;
    pushed.length = keep;
    if (onOurEntry) {
      expectPop();
      window.history.go(-drop);
      return; // the popstate handler continues
    }
  }
  for (let i = keep; i < want.length; i++) {
    try {
      window.history.pushState({ ...(historyState() ?? {}), ohOverlay: pushed.length + 1 }, '');
      pushed.push(want[i]);
    } catch {
      return;
    }
  }
}

function onPopState(): void {
  if (ignorePops > 0) {
    ignorePops--;
    queueReconcile();
    return;
  }
  const depth = historyState()?.ohOverlay ?? 0;
  if (depth > pushed.length) {
    // Landed on the entry of an overlay that is gone (closed by navigation, or the page was reloaded): skip it.
    expectPop();
    window.history.back();
    return;
  }
  const gone = pushed.splice(depth);
  for (const id of gone.reverse()) {
    const layer = layers.find((l) => l.id === id);
    if (layer?.dismissible()) layer.requestClose();
  }
  queueReconcile();
}

function onKeyDown(event: globalThis.KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const top = layers[layers.length - 1];
  if (!top) return;
  event.preventDefault();
  if (top.dismissible()) top.requestClose();
}

/** Install the back-gesture handling once, and step off a stale overlay entry left by a reload. */
export function ensureOverlayHistory(): void {
  if (historyReady || !canUseDOM) return;
  historyReady = true;
  window.addEventListener('popstate', onPopState);
  if ((historyState()?.ohOverlay ?? 0) > 0) {
    expectPop();
    window.history.back();
  }
}

function addLayer(layer: Layer): void {
  ensureOverlayHistory();
  layers.push(layer);
  if (!listening) {
    listening = true;
    document.addEventListener('keydown', onKeyDown);
  }
  document.documentElement.dataset.overlay = 'open';
  queueReconcile();
}

function removeLayer(layer: Layer): void {
  const i = layers.indexOf(layer);
  if (i >= 0) layers.splice(i, 1);
  if (layers.length === 0) {
    delete document.documentElement.dataset.overlay;
    if (listening) {
      listening = false;
      document.removeEventListener('keydown', onKeyDown);
    }
  }
  queueReconcile();
}

/** How many overlays are open (for tests and the dev gallery). */
export function openOverlayCount(): number {
  return layers.length;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]):not([type="hidden"]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function focusableIn(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => !el.closest('[inert]'));
}

/** Keep Tab inside `panel`. Call from the panel's onKeyDown. */
export function trapTab(event: KeyboardEvent<HTMLElement>, panel: HTMLElement | null): void {
  if (event.key !== 'Tab' || !panel) return;
  const items = focusableIn(panel);
  if (items.length === 0) {
    event.preventDefault();
    panel.focus();
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  const active = document.activeElement;
  if (event.shiftKey && (active === first || active === panel)) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

export interface OverlayLayerOptions {
  /** the overlay is open (not merely animating out) */
  active: boolean;
  onClose: () => void;
  /** Escape, the back gesture and the scrim may close it. Default true. */
  dismissible?: boolean;
  /** Give it a history entry so the phone's back gesture closes it. Default true. */
  closeOnBack?: boolean;
  panel: RefObject<HTMLElement | null>;
  /** Focus this instead of the panel when it opens. */
  initialFocus?: RefObject<HTMLElement | null>;
}

/**
 * Registers an open overlay: Escape and the back gesture close the topmost one, focus moves into it and
 * returns to where it was when it closes.
 */
export function useOverlayLayer(options: OverlayLayerOptions): void {
  const latest = useRef(options);
  useEffect(() => {
    latest.current = options;
  });
  const { active } = options;
  const back = options.closeOnBack !== false;
  useEffect(() => {
    if (!active) return;
    const layer: Layer = {
      id: ++layerSeq,
      requestClose: () => latest.current.onClose(),
      dismissible: () => latest.current.dismissible !== false,
      back,
    };
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    addLayer(layer);
    const panel = latest.current.panel.current;
    const target =
      latest.current.initialFocus?.current ?? panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
    target?.focus({ preventScroll: true });
    return () => {
      removeLayer(layer);
      if (previous?.isConnected) previous.focus({ preventScroll: true });
    };
  }, [active, back]);
}

/** A stable id for label / description wiring, honouring an explicit one. */
export function pickId(explicit: string | undefined, generated: string): string {
  return explicit ?? `oh-${generated.replace(/[^a-zA-Z0-9_-]/g, '')}`;
}

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
