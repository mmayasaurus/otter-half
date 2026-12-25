// Touch-first input for a game surface: pointer events → taps, double taps, swipes, drags, long
// presses and pinches (see ./gestures), plus keyboard "actions" for desktop testing and a shared
// held-action state that the on-screen DPad / ActionButton feed too.
//
// While attached it stops the browser from scrolling, zooming, selecting text or opening the
// long-press menu on the target element, and restores everything on `destroy()`.

import {
  createGestures,
  type ActivePointer,
  type GestureEvents,
  type GestureOptions,
  type PointerGesture,
  type TapGesture,
  type SwipeGesture,
  type DragGesture,
  type PinchGesture,
} from './gestures';
import type { Point } from './math';

export interface KeyInput {
  /** `KeyboardEvent.key`, e.g. 'ArrowLeft', 'a', ' '. */
  key: string;
  /** `KeyboardEvent.code`, e.g. 'ArrowLeft', 'KeyA', 'Space' (layout independent). */
  code: string;
  /** The action this key is mapped to, or null. */
  action: string | null;
  down: boolean;
  /** True for auto-repeat keydown events. */
  repeat: boolean;
}

export interface ActionInput {
  /** 'left' | 'right' | 'up' | 'down' | 'a' | 'b' | 'pause' or your own names. */
  action: string;
  /** True when the action went from released to held, false when the last source let go. */
  down: boolean;
  /** Who caused it: 'key' (keyboard), 'pad' (DPad / ActionButton) or a custom source name. */
  source: string;
}

export interface InputEvents extends GestureEvents {
  /** Every mapped or unmapped key press and release (not fired while typing in a text field). */
  key: KeyInput;
  /** A held action changed state. Auto-repeat does not fire it. */
  action: ActionInput;
}

/** Focused controls that use Enter / Space themselves (a pause button, a dialog's buttons). */
const KEY_OPERATED = 'button, a[href], summary, [role="button"], [role="switch"], [role="tab"], [role="menuitem"]';

/** Default keyboard map: `KeyboardEvent.code` → action. */
export const DEFAULT_KEYS: Readonly<Record<string, string>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'up',
  KeyS: 'down',
  Space: 'a',
  Enter: 'a',
  KeyZ: 'a',
  KeyJ: 'a',
  KeyX: 'b',
  KeyK: 'b',
  ShiftLeft: 'b',
  Escape: 'pause',
  KeyP: 'pause',
};

export interface InputOptions extends GestureOptions {
  /**
   * Convert viewport coordinates to the game's coordinates. Default: CSS pixels relative to the
   * target's top-left corner. `GameCanvas` passes its logical-coordinate mapping here.
   */
  toLocal?: (clientX: number, clientY: number) => Point;
  /**
   * Keyboard support. `true` (default) uses `DEFAULT_KEYS`; pass your own code → action map to
   * replace it; `false` disables the keyboard.
   */
  keyboard?: boolean | Readonly<Record<string, string>>;
  /** Where key events are listened for. Default `window`. */
  keyTarget?: EventTarget;
  /** Block scrolling / zooming / selection / context menu on the target. Default true. */
  preventDefault?: boolean;
  /** Start disabled. Default false. */
  disabled?: boolean;
  /**
   * Deliver every intermediate touch sample the browser batched into one event (up to ~240 Hz) as its
   * own `move` / `drag`. For drawing and scribbling games that want smooth strokes. Default false.
   */
  coalesced?: boolean;

  onDown?: (e: PointerGesture) => void;
  onMove?: (e: PointerGesture) => void;
  onUp?: (e: PointerGesture) => void;
  onCancel?: (e: PointerGesture) => void;
  onTap?: (e: TapGesture) => void;
  onDoubleTap?: (e: TapGesture) => void;
  onLongPress?: (e: PointerGesture) => void;
  onSwipe?: (e: SwipeGesture) => void;
  onDragStart?: (e: DragGesture) => void;
  onDrag?: (e: DragGesture) => void;
  onDragEnd?: (e: DragGesture) => void;
  onPinch?: (e: PinchGesture) => void;
  onPinchEnd?: (e: PinchGesture) => void;
  onKey?: (e: KeyInput) => void;
  onAction?: (e: ActionInput) => void;
}

export interface Input {
  /** Subscribe to an event; returns an unsubscribe function. */
  on<K extends keyof InputEvents>(type: K, handler: (event: InputEvents[K]) => void): () => void;
  /** Is this action currently held by any source (keyboard, DPad, ActionButton)? */
  held(action: string): boolean;
  /** -1, 0 or 1 from the held 'left' / 'right' actions (both held = 0). */
  axisX(): -1 | 0 | 1;
  /** -1 (up), 0 or 1 (down) from the held 'up' / 'down' actions. */
  axisY(): -1 | 0 | 1;
  /** Hold / let go of an action from code — this is what DPad and ActionButton call. */
  press(action: string, source?: string): void;
  release(action: string, source?: string): void;
  /** Pointers currently down, by pointer id, in local coordinates. */
  readonly pointers: ReadonlyMap<number, ActivePointer>;
  /** Disabled input ignores everything and releases what was held. */
  enabled: boolean;
  /** Let go of every pointer, key and action (call when pausing). */
  reset(): void;
  /** Detach all listeners and restore the element's styles. */
  destroy(): void;
}

type HandlerMap = { [K in keyof InputEvents]?: Set<(event: InputEvents[K]) => void> };

const STYLE_PROPS = ['touchAction', 'userSelect', 'webkitUserSelect', 'webkitTouchCallout', 'webkitTapHighlightColor', 'overscrollBehavior'] as const;

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as (HTMLElement & { isContentEditable?: boolean }) | null;
  if (!el || typeof el.tagName !== 'string') return false;
  const tag = el.tagName;
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || el.isContentEditable === true;
}

function isActivatingControl(e: KeyboardEvent): boolean {
  if (e.code !== 'Enter' && e.code !== 'Space' && e.code !== 'NumpadEnter') return false;
  const el = e.target as Element | null;
  return typeof el?.closest === 'function' && el.closest(KEY_OPERATED) !== null;
}

export function createInput(target: HTMLElement, options: InputOptions = {}): Input {
  const handlers: HandlerMap = {};
  const preventDefault = options.preventDefault ?? true;
  const keyMap: Readonly<Record<string, string>> | null =
    options.keyboard === false ? null : typeof options.keyboard === 'object' ? options.keyboard : DEFAULT_KEYS;
  const keyTarget: EventTarget | null = options.keyTarget ?? (typeof window !== 'undefined' ? window : null);
  let enabled = !options.disabled;
  let destroyed = false;

  function emit<K extends keyof InputEvents>(type: K, event: InputEvents[K]): void {
    const set = handlers[type] as Set<(event: InputEvents[K]) => void> | undefined;
    if (!set) return;
    for (const fn of [...set]) fn(event);
  }

  function on<K extends keyof InputEvents>(type: K, handler: (event: InputEvents[K]) => void): () => void {
    let set = handlers[type] as Set<(event: InputEvents[K]) => void> | undefined;
    if (!set) {
      set = new Set();
      (handlers as Record<string, unknown>)[type] = set;
    }
    set.add(handler);
    return () => {
      set.delete(handler);
    };
  }

  const shortcuts: Array<[keyof InputEvents, ((e: never) => void) | undefined]> = [
    ['down', options.onDown],
    ['move', options.onMove],
    ['up', options.onUp],
    ['cancel', options.onCancel],
    ['tap', options.onTap],
    ['doubletap', options.onDoubleTap],
    ['longpress', options.onLongPress],
    ['swipe', options.onSwipe],
    ['dragstart', options.onDragStart],
    ['drag', options.onDrag],
    ['dragend', options.onDragEnd],
    ['pinch', options.onPinch],
    ['pinchend', options.onPinchEnd],
    ['key', options.onKey],
    ['action', options.onAction],
  ];
  for (const [type, fn] of shortcuts) {
    if (fn) on(type, fn as (event: InputEvents[typeof type]) => void);
  }

  const gestures = createGestures({ emit }, options);

  // ---- held actions -------------------------------------------------------------------------
  const holders = new Map<string, Set<string>>();

  function press(action: string, source = 'pad'): void {
    if (!enabled || destroyed) return;
    let set = holders.get(action);
    if (!set) holders.set(action, (set = new Set()));
    const wasHeld = set.size > 0;
    set.add(source);
    if (!wasHeld) emit('action', { action, down: true, source });
  }

  function release(action: string, source = 'pad'): void {
    const set = holders.get(action);
    if (!set || !set.delete(source)) return;
    if (set.size === 0) emit('action', { action, down: false, source });
  }

  function releaseAll(): void {
    for (const [action, set] of holders) {
      if (set.size === 0) continue;
      const source = set.values().next().value ?? 'pad';
      set.clear();
      emit('action', { action, down: false, source });
    }
    keysDown.clear();
  }

  const held = (action: string): boolean => (holders.get(action)?.size ?? 0) > 0;

  // ---- pointers -----------------------------------------------------------------------------
  const toLocal =
    options.toLocal ??
    ((clientX: number, clientY: number): Point => {
      const r = target.getBoundingClientRect();
      return { x: clientX - r.left, y: clientY - r.top };
    });

  function sample(e: PointerEvent) {
    const p = toLocal(e.clientX, e.clientY);
    return {
      id: e.pointerId,
      x: p.x,
      y: p.y,
      clientX: e.clientX,
      clientY: e.clientY,
      time: e.timeStamp,
      pointerType: e.pointerType || 'touch',
    };
  }

  function onPointerDown(e: PointerEvent): void {
    if (!enabled) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try {
      target.setPointerCapture(e.pointerId);
    } catch {
      /* capture is a nicety; some synthetic or already-released pointers cannot be captured */
    }
    if (preventDefault && e.cancelable && e.pointerType === 'mouse') e.preventDefault();
    gestures.down(sample(e));
  }
  function onPointerMove(e: PointerEvent): void {
    if (!enabled || !gestures.pointers.has(e.pointerId)) return;
    if (options.coalesced && typeof e.getCoalescedEvents === 'function') {
      const batch = e.getCoalescedEvents();
      if (batch.length > 1) {
        for (const part of batch) gestures.move(sample(part));
        return;
      }
    }
    gestures.move(sample(e));
  }
  function onPointerUp(e: PointerEvent): void {
    if (!gestures.pointers.has(e.pointerId)) return;
    gestures.up(sample(e));
  }
  function onPointerCancel(e: PointerEvent): void {
    if (!gestures.pointers.has(e.pointerId)) return;
    gestures.cancel(sample(e));
  }
  function block(e: Event): void {
    if (preventDefault && e.cancelable) e.preventDefault();
  }

  // ---- keyboard -----------------------------------------------------------------------------
  const keysDown = new Set<string>();

  function onKeyDown(event: Event): void {
    const e = event as KeyboardEvent;
    if (!enabled || isTypingTarget(e.target)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    // Keys someone else already used (a dialog closing on Escape) or that press a focused button
    // must keep doing that: the game neither swallows nor reacts to them.
    if (e.defaultPrevented || isActivatingControl(e)) return;
    const action = keyMap?.[e.code] ?? null;
    if (action && preventDefault && e.cancelable) e.preventDefault(); // arrows / space would scroll
    const repeat = e.repeat || keysDown.has(e.code);
    keysDown.add(e.code);
    emit('key', { key: e.key, code: e.code, action, down: true, repeat });
    if (action && !repeat) press(action, 'key:' + e.code);
  }
  function onKeyUp(event: Event): void {
    const e = event as KeyboardEvent;
    if (!keysDown.delete(e.code)) return;
    const action = keyMap?.[e.code] ?? null;
    emit('key', { key: e.key, code: e.code, action, down: false, repeat: false });
    if (action) release(action, 'key:' + e.code);
  }
  function onBlur(): void {
    reset();
  }

  function reset(): void {
    gestures.reset(typeof performance !== 'undefined' ? performance.now() : 0);
    releaseAll();
  }

  // ---- attach -------------------------------------------------------------------------------
  const savedStyles: Partial<Record<(typeof STYLE_PROPS)[number], string>> = {};
  if (preventDefault) {
    const style = target.style as unknown as Record<string, string>;
    for (const prop of STYLE_PROPS) savedStyles[prop] = style[prop] ?? '';
    style.touchAction = 'none';
    style.userSelect = 'none';
    style.webkitUserSelect = 'none';
    style.webkitTouchCallout = 'none';
    style.webkitTapHighlightColor = 'transparent';
    style.overscrollBehavior = 'contain';
  }

  const passiveFalse: AddEventListenerOptions = { passive: false };
  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerup', onPointerUp);
  target.addEventListener('pointercancel', onPointerCancel);
  // Belt and braces for browsers that do not fully honour `touch-action` (older iOS): cancel the
  // native gesture at the touch-event level too, and stop double-tap zoom / long-press menus.
  target.addEventListener('touchstart', block, passiveFalse);
  target.addEventListener('touchmove', block, passiveFalse);
  target.addEventListener('contextmenu', block);
  target.addEventListener('dblclick', block);
  target.addEventListener('selectstart', block);
  target.addEventListener('gesturestart', block);
  target.addEventListener('dragstart', block);
  if (keyMap && keyTarget) {
    keyTarget.addEventListener('keydown', onKeyDown);
    keyTarget.addEventListener('keyup', onKeyUp);
    keyTarget.addEventListener('blur', onBlur);
  }

  return {
    on,
    held,
    axisX: () => ((held('right') ? 1 : 0) - (held('left') ? 1 : 0)) as -1 | 0 | 1,
    axisY: () => ((held('down') ? 1 : 0) - (held('up') ? 1 : 0)) as -1 | 0 | 1,
    press,
    release,
    pointers: gestures.pointers,
    get enabled() {
      return enabled;
    },
    set enabled(value: boolean) {
      if (enabled === value) return;
      if (!value) reset();
      enabled = value;
    },
    reset,
    destroy() {
      if (destroyed) return;
      reset();
      destroyed = true;
      enabled = false;
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerUp);
      target.removeEventListener('pointercancel', onPointerCancel);
      target.removeEventListener('touchstart', block);
      target.removeEventListener('touchmove', block);
      target.removeEventListener('contextmenu', block);
      target.removeEventListener('dblclick', block);
      target.removeEventListener('selectstart', block);
      target.removeEventListener('gesturestart', block);
      target.removeEventListener('dragstart', block);
      if (keyMap && keyTarget) {
        keyTarget.removeEventListener('keydown', onKeyDown);
        keyTarget.removeEventListener('keyup', onKeyUp);
        keyTarget.removeEventListener('blur', onBlur);
      }
      if (preventDefault) {
        const style = target.style as unknown as Record<string, string>;
        for (const prop of STYLE_PROPS) style[prop] = savedStyles[prop] ?? '';
      }
      for (const key of Object.keys(handlers)) delete (handlers as Record<string, unknown>)[key];
    },
  };
}
