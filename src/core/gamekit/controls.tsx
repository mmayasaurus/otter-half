// On-screen controls for canvas games: a thumb DPad and round action buttons.
//
// Both respond on touch-DOWN (not on click, which would add latency), work with several fingers at
// once, can feed a shared `Input` so the game reads `input.held('left')` no matter whether the
// press came from the pad or a keyboard, and are operable from a keyboard themselves.

import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import clsx from 'clsx';
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp } from 'lucide-react';
import { haptics } from '@/core/fx';
import type { Input } from './input';

export type Direction = 'up' | 'down' | 'left' | 'right';

export interface RepeatOptions {
  /** Milliseconds before the first repeat. Default 220. */
  delay?: number;
  /** Milliseconds between repeats. Default 70. */
  interval?: number;
}

function repeatTimes(repeat: boolean | RepeatOptions | undefined): { delay: number; interval: number } | null {
  if (!repeat) return null;
  const o = repeat === true ? {} : repeat;
  return { delay: Math.max(30, o.delay ?? 220), interval: Math.max(20, o.interval ?? 70) };
}

// ---------------------------------------------------------------------------------------------
// DPad
// ---------------------------------------------------------------------------------------------

export interface DPadProps {
  /** A direction went down. With `repeat` it is called again while held. */
  onPress?: (dir: Direction) => void;
  /** A direction was let go (finger lifted or slid to another direction). */
  onRelease?: (dir: Direction) => void;
  /** The held axis changed: x and y are -1, 0 or 1 (y = 1 is down). */
  onChange?: (axis: { x: -1 | 0 | 1; y: -1 | 0 | 1 }) => void;
  /** Feed presses into a game input as the actions 'up' / 'down' / 'left' / 'right'. */
  input?: Input | null;
  /** Allow diagonals (two directions at once). Default false: exactly one direction at a time. */
  diagonals?: boolean;
  /** Auto-repeat `onPress` while held — for grid movement. `true` uses 220 ms then every 70 ms. */
  repeat?: boolean | RepeatOptions;
  /** Diameter in CSS px. Default 148. */
  size?: number;
  /** A light haptic tick on each new direction. Default true. */
  haptic?: boolean;
  disabled?: boolean;
  /** Accessible name of the group. Default 'Direction pad'. */
  label?: string;
  className?: string;
  style?: CSSProperties;
}

const DIRS: readonly Direction[] = ['up', 'right', 'down', 'left'];
const DIR_LABEL: Record<Direction, string> = { up: 'Up', down: 'Down', left: 'Left', right: 'Right' };
const DIR_ICON = { up: ChevronUp, down: ChevronDown, left: ChevronLeft, right: ChevronRight } as const;

/** Which directions a touch at (dx, dy) from the pad centre means. Exported for tests. */
export function dpadDirections(dx: number, dy: number, radius: number, diagonals: boolean): Direction[] {
  const dead = radius * 0.16;
  const d2 = dx * dx + dy * dy;
  if (d2 < dead * dead) return [];
  if (!diagonals) {
    if (Math.abs(dx) >= Math.abs(dy)) return [dx >= 0 ? 'right' : 'left'];
    return [dy >= 0 ? 'down' : 'up'];
  }
  // Eight sectors: an axis counts when it holds at least ~38% of the offset (tan 22.5° ≈ 0.414).
  const out: Direction[] = [];
  const ax = Math.abs(dx);
  const ay = Math.abs(dy);
  if (ax > ay * 0.4142) out.push(dx >= 0 ? 'right' : 'left');
  if (ay > ax * 0.4142) out.push(dy >= 0 ? 'down' : 'up');
  return out;
}

export function DPad(props: DPadProps) {
  const { size = 148, diagonals = false, disabled = false, haptic = true } = props;
  const rootRef = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const heldRef = useRef<Set<Direction>>(new Set());
  const pointerRef = useRef<number | null>(null);
  const timersRef = useRef<Map<Direction, ReturnType<typeof setTimeout>>>(new Map());
  const [held, setHeld] = useState<ReadonlySet<Direction>>(() => new Set());

  const stopRepeat = useCallback((dir: Direction) => {
    const t = timersRef.current.get(dir);
    if (t !== undefined) {
      clearTimeout(t);
      timersRef.current.delete(dir);
    }
  }, []);

  /** Move from the currently held set to `next`, firing releases, presses and axis changes. */
  const apply = useCallback(
    (next: readonly Direction[], source: string) => {
      const current = heldRef.current;
      const p = latest.current;
      let changed = false;
      for (const dir of [...current]) {
        if (next.includes(dir)) continue;
        current.delete(dir);
        stopRepeat(dir);
        p.input?.release(dir, source);
        p.onRelease?.(dir);
        changed = true;
      }
      for (const dir of next) {
        if (current.has(dir)) continue;
        current.add(dir);
        p.input?.press(dir, source);
        p.onPress?.(dir);
        if (p.haptic ?? true) haptics.tap();
        const times = repeatTimes(p.repeat);
        if (times) {
          const tick = () => {
            if (!heldRef.current.has(dir)) return;
            latest.current.onPress?.(dir);
            timersRef.current.set(dir, setTimeout(tick, times.interval));
          };
          timersRef.current.set(dir, setTimeout(tick, times.delay));
        }
        changed = true;
      }
      if (!changed) return;
      setHeld(new Set(current));
      p.onChange?.({
        x: ((current.has('right') ? 1 : 0) - (current.has('left') ? 1 : 0)) as -1 | 0 | 1,
        y: ((current.has('down') ? 1 : 0) - (current.has('up') ? 1 : 0)) as -1 | 0 | 1,
      });
    },
    [stopRepeat],
  );

  const fromPointer = useCallback(
    (e: React.PointerEvent<HTMLDivElement>): Direction[] => {
      const el = rootRef.current;
      if (!el) return [];
      const r = el.getBoundingClientRect();
      return dpadDirections(e.clientX - (r.left + r.width / 2), e.clientY - (r.top + r.height / 2), r.width / 2, diagonals);
    },
    [diagonals],
  );

  // Let go of everything when disabled or unmounted — a direction must never stay stuck.
  useEffect(() => {
    if (disabled) {
      pointerRef.current = null;
      apply([], 'dpad');
    }
  }, [disabled, apply]);
  useEffect(
    () => () => {
      for (const t of timersRef.current.values()) clearTimeout(t);
      timersRef.current.clear();
      const p = latest.current;
      for (const dir of heldRef.current) {
        p.input?.release(dir, 'dpad');
        p.onRelease?.(dir);
      }
      heldRef.current.clear();
    },
    [],
  );

  const end = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerRef.current !== e.pointerId) return;
    pointerRef.current = null;
    apply([], 'dpad');
  };

  const arm = Math.round(size * 0.36);
  const gap = Math.round(size * 0.02);

  return (
    <div
      ref={rootRef}
      role="group"
      aria-label={props.label ?? 'Direction pad'}
      aria-disabled={disabled || undefined}
      className={clsx(
        'relative shrink-0 rounded-full border border-line bg-surface-2 shadow-card',
        disabled && 'opacity-50',
        props.className,
      )}
      style={{
        width: size,
        height: size,
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        WebkitTouchCallout: 'none',
        WebkitTapHighlightColor: 'transparent',
        ...props.style,
      }}
      onPointerDown={(e) => {
        if (disabled || pointerRef.current !== null) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pointerRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* capture is optional */
        }
        e.preventDefault();
        apply(fromPointer(e), 'dpad');
      }}
      onPointerMove={(e) => {
        if (pointerRef.current !== e.pointerId) return;
        apply(fromPointer(e), 'dpad'); // sliding the thumb across changes direction without lifting
      }}
      onPointerUp={end}
      onPointerCancel={end}
      onLostPointerCapture={end}
      onContextMenu={(e) => e.preventDefault()}
    >
      {DIRS.map((dir) => {
        const Icon = DIR_ICON[dir];
        const active = held.has(dir);
        const pos: CSSProperties =
          dir === 'up'
            ? { top: gap, left: '50%', marginLeft: -arm / 2 }
            : dir === 'down'
              ? { bottom: gap, left: '50%', marginLeft: -arm / 2 }
              : dir === 'left'
                ? { left: gap, top: '50%', marginTop: -arm / 2 }
                : { right: gap, top: '50%', marginTop: -arm / 2 };
        return (
          <button
            key={dir}
            type="button"
            aria-label={DIR_LABEL[dir]}
            aria-pressed={active}
            disabled={disabled}
            data-dir={dir}
            // Touches are handled by the pad as a whole (so the thumb can slide between arrows);
            // the buttons themselves exist for keyboards and assistive technology.
            className={clsx(
              'pointer-events-none absolute flex items-center justify-center rounded-full outline-none transition-transform duration-75',
              'focus-visible:ring-2 focus-visible:ring-primary',
              active ? 'scale-90 bg-primary text-primary-ink' : 'bg-surface text-ink-2',
            )}
            style={{ width: arm, height: arm, ...pos }}
            onKeyDown={(e) => {
              if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
              e.preventDefault();
              apply([...new Set([...heldRef.current, dir])], 'dpad');
            }}
            onKeyUp={(e) => {
              if (e.key !== 'Enter' && e.key !== ' ') return;
              apply(
                [...heldRef.current].filter((d) => d !== dir),
                'dpad',
              );
            }}
            onClick={(e) => {
              // Assistive-technology activation arrives as a click without pointer events:
              // treat it as a short press.
              if (e.detail !== 0 || heldRef.current.has(dir)) return;
              apply([...new Set([...heldRef.current, dir])], 'dpad');
              setTimeout(() => apply([...heldRef.current].filter((d) => d !== dir), 'dpad'), 90);
            }}
            onBlur={() => {
              if (pointerRef.current === null && heldRef.current.has(dir)) {
                apply(
                  [...heldRef.current].filter((d) => d !== dir),
                  'dpad',
                );
              }
            }}
          >
            <Icon aria-hidden="true" size={Math.round(arm * 0.62)} strokeWidth={3} />
          </button>
        );
      })}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-1/2 rounded-full bg-line"
        style={{ width: size * 0.14, height: size * 0.14, marginLeft: -size * 0.07, marginTop: -size * 0.07 }}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// ActionButton
// ---------------------------------------------------------------------------------------------

export interface ActionButtonProps {
  /** Accessible name; also shown as the caption when there are no children. */
  label: string;
  /** What to draw inside (an icon, an emoji, a letter). Defaults to the label. */
  children?: ReactNode;
  /** Fires on touch-down / key-down. With `repeat` it fires again while held. */
  onPress?: () => void;
  /** Fires when let go. */
  onRelease?: () => void;
  /** Feed a game input: holds this action ('a', 'b', or your own name) while pressed. */
  action?: string;
  input?: Input | null;
  /** Auto-repeat `onPress` while held. `true` uses 220 ms then every 70 ms. */
  repeat?: boolean | RepeatOptions;
  /** Diameter in CSS px. Default 68 (minimum 44). */
  size?: number;
  /** Colour role. Default 'primary'. */
  tone?: 'primary' | 'accent' | 'neutral';
  /** A light haptic tick on press. Default true. */
  haptic?: boolean;
  disabled?: boolean;
  className?: string;
  style?: CSSProperties;
}

const TONE_CLASS: Record<NonNullable<ActionButtonProps['tone']>, string> = {
  primary: 'bg-primary text-primary-ink',
  accent: 'bg-accent text-accent-ink',
  neutral: 'bg-surface text-ink border border-line',
};

export function ActionButton(props: ActionButtonProps) {
  const { size = 68, tone = 'primary', disabled = false } = props;
  const latest = useRef(props);
  latest.current = props;
  const [down, setDown] = useState(false);
  const downRef = useRef(false);
  const pointerRef = useRef<number | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sourceRef = useRef(`button:${props.action ?? props.label}`);

  const release = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pointerRef.current = null;
    if (!downRef.current) return;
    downRef.current = false;
    setDown(false);
    const p = latest.current;
    if (p.action) p.input?.release(p.action, sourceRef.current);
    p.onRelease?.();
  }, []);

  const press = useCallback(() => {
    if (downRef.current) return;
    downRef.current = true;
    setDown(true);
    const p = latest.current;
    if (p.action) p.input?.press(p.action, sourceRef.current);
    p.onPress?.();
    if (p.haptic ?? true) haptics.tap();
    const times = repeatTimes(p.repeat);
    if (times) {
      const tick = () => {
        if (!downRef.current) return;
        latest.current.onPress?.();
        timerRef.current = setTimeout(tick, times.interval);
      };
      timerRef.current = setTimeout(tick, times.delay);
    }
  }, []);

  useEffect(() => {
    if (disabled) release();
  }, [disabled, release]);
  useEffect(() => release, [release]);

  const diameter = Math.max(44, size);

  return (
    <button
      type="button"
      aria-label={props.label}
      aria-pressed={down}
      disabled={disabled}
      className={clsx(
        'relative inline-flex shrink-0 select-none items-center justify-center rounded-full font-display font-bold shadow-pop outline-none',
        'transition-transform duration-75 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
        TONE_CLASS[tone],
        down && 'scale-90',
        disabled && 'opacity-50',
        props.className,
      )}
      style={{
        width: diameter,
        height: diameter,
        fontSize: Math.round(diameter * (props.children == null ? 0.24 : 0.4)),
        lineHeight: 1,
        touchAction: 'none',
        WebkitTouchCallout: 'none',
        WebkitTapHighlightColor: 'transparent',
        ...props.style,
      }}
      onPointerDown={(e) => {
        if (disabled || pointerRef.current !== null) return;
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        pointerRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* capture is optional */
        }
        press();
      }}
      onPointerUp={(e) => {
        if (pointerRef.current === e.pointerId) release();
      }}
      onPointerCancel={(e) => {
        if (pointerRef.current === e.pointerId) release();
      }}
      onLostPointerCapture={(e) => {
        if (pointerRef.current === e.pointerId) release();
      }}
      onKeyDown={(e) => {
        if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return;
        e.preventDefault();
        press();
      }}
      onKeyUp={(e) => {
        if (e.key === 'Enter' || e.key === ' ') release();
      }}
      onClick={(e) => {
        // Assistive-technology activation arrives as a click without pointer events.
        if (e.detail !== 0 || downRef.current) return;
        press();
        setTimeout(release, 90);
      }}
      onBlur={() => {
        if (pointerRef.current === null) release();
      }}
      onContextMenu={(e) => e.preventDefault()}
    >
      {props.children ?? props.label}
    </button>
  );
}
