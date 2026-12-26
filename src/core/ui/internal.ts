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
  /** The back gesture has asked it to close and the owner has not answered yet: see askToClose(). */
  asked?: ReturnType<typeof setTimeout>;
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
    flushSettled();
  }, 350);
}

let settleWaiters: Array<() => void> = [];

function flushSettled(): void {
  if (reconcileQueued || ignorePops > 0) return;
  const waiting = settleWaiters;
  settleWaiters = [];
  waiting.forEach((fn) => fn());
}

/**
 * Resolves once the browser history matches the open overlays again. An overlay owns a history entry (for the
 * back gesture) that is removed asynchronously when it closes; code that navigates right after closing one
 * waits for this, so `if (await confirmDialog(…)) nav.back()` leaves the screen and not just the dialog's entry.
 */
export function overlaysSettled(): Promise<void> {
  if (!canUseDOM) return Promise.resolve();
  return new Promise((resolve) => {
    settleWaiters.push(resolve);
    queueReconcile();
  });
}

/** How long an owner that never renders again may leave the question of the back gesture open. */
const ANSWER_WITHIN = 400;
/** After a render of the owner: a route change that is still on its way gets this long to take the overlay away. */
const ANSWER_SETTLES = 120;

/**
 * The back gesture used up this overlay's history entry: ask the owner to close. Until the owner has answered, the
 * layer gets no new entry and is not asked again. Otherwise an overlay that is a route (`onClose={nav.back}`), whose
 * own step back is still on its way, would be asked a second time and step off the screen underneath as well.
 */
function askToClose(layer: Layer): void {
  if (layer.asked !== undefined) return;
  layer.asked = setTimeout(() => answered(layer), ANSWER_WITHIN);
  layer.requestClose();
}

/** The owner kept the overlay open: it gets its history entry back. */
function answered(layer: Layer): void {
  if (layer.asked === undefined) return;
  clearTimeout(layer.asked);
  layer.asked = undefined;
  queueReconcile();
}

function ownerRendered(layer: Layer): void {
  if (layer.asked === undefined) return;
  clearTimeout(layer.asked);
  layer.asked = setTimeout(() => answered(layer), ANSWER_SETTLES);
}

function queueReconcile(): void {
  if (reconcileQueued || !canUseDOM) return;
  reconcileQueued = true;
  setTimeout(reconcileHistory, 0);
}

/** Make the history entries match the open layers: pop entries of closed layers, push entries for new ones. */
function reconcileHistory(): void {
  reconcileQueued = false;
  if (typeof window.history?.pushState !== 'function') return flushSettled();
  if (ignorePops > 0) return; // a pop is on its way; its handler reconciles again
  const want = layers.filter((l) => l.back && l.asked === undefined).map((l) => l.id);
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
      break;
    }
  }
  flushSettled();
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
  let live = false;
  for (const id of gone.reverse()) {
    const layer = layers.find((l) => l.id === id);
    if (!layer) continue;
    live = true;
    if (layer.dismissible()) askToClose(layer);
  }
  if (gone.length > 0 && !live) {
    // The overlay had just been closed by code that then went back itself (`close(); nav.back()`): that step
    // only used up the overlay's own entry, so take the step it meant.
    window.history.back();
    return;
  }
  queueReconcile();
}

function onKeyDown(event: globalThis.KeyboardEvent): void {
  if (event.key !== 'Escape' || event.defaultPrevented) return;
  const top = layers[layers.length - 1];
  if (!top) return;
  event.preventDefault();
  if (event.repeat || top.asked !== undefined) return; // a held key asks once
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
  // Something opened on top (a "Discard this?" dialog): whoever was asked to close below has given its answer.
  layers.forEach(answered);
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
  clearTimeout(layer.asked);
  layer.asked = undefined;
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
 * returns to where it was when it closes. Sheet, Dialog and Menu use it; call it yourself only for a full-screen
 * page of your own (a read-aloud book, "pass the phone") that must close like every other overlay.
 */
export function useOverlayLayer(options: OverlayLayerOptions): void {
  const latest = useRef(options);
  const registered = useRef<Layer | null>(null);
  useEffect(() => {
    latest.current = options;
    if (registered.current) ownerRendered(registered.current);
  });
  const { active } = options;
  // Remember the opener while rendering: an autoFocus field inside takes the focus before effects run.
  const opener = useRef<HTMLElement | null>(null);
  const wasActive = useRef(false);
  if (active !== wasActive.current) {
    wasActive.current = active;
    if (active && canUseDOM) opener.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  }
  const back = options.closeOnBack !== false;
  useEffect(() => {
    if (!active) return;
    const layer: Layer = {
      id: ++layerSeq,
      requestClose: () => latest.current.onClose(),
      dismissible: () => latest.current.dismissible !== false,
      back,
    };
    addLayer(layer);
    registered.current = layer;
    const panel = latest.current.panel.current;
    const target =
      latest.current.initialFocus?.current ?? panel?.querySelector<HTMLElement>('[data-autofocus]') ?? panel;
    if (target && document.activeElement !== target) target.focus({ preventScroll: true });
    return () => {
      registered.current = null;
      removeLayer(layer);
      // Give the focus back, unless something else has deliberately taken it meanwhile.
      const now = document.activeElement;
      const lost = !now || now === document.body || (panel?.contains(now) ?? false);
      if (lost && opener.current?.isConnected) opener.current.focus({ preventScroll: true });
    };
  }, [active, back]);
}

/** Clamp a number into [min, max]. */
export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
