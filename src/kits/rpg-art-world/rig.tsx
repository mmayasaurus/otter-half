// The shared drawing rig: one svg root, one sticker style, one set of eyes, one knot. Every figure is built from this.
import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { CSSProperties, JSX, KeyboardEvent, ReactNode, RefObject } from 'react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { AMBER, INK, PAPER } from './palette';
import { formatPath, lerpPath, parsePath, pointOnCubic } from './geom';
import type { ArtCommon } from './types';
import './world.css';

export type Ink = 'body' | 'shade' | 'detail' | 'second' | 'prop' | 'ink' | 'paper' | 'amber';
const FILL: Record<Ink, string> = {
  body: 'var(--rw-body)', shade: 'var(--rw-shade)', detail: 'var(--rw-detail)', second: 'var(--rw-detail)', prop: 'var(--rw-prop)',
  ink: INK, paper: PAPER, amber: AMBER,
};
export const inkOf = (k: Ink): string => FILL[k];

/** One shape of a figure. `w` makes it a stroked line of that width; `o` gives it an ink outline and a paper rim. `b` squares
 * off the line's ends, for the short piece of rope that lies on top where a rope crosses itself. */
export interface Part { d: string; k: Ink; w?: number; o?: boolean; b?: boolean }

/** Whether idle loops may run: not for `still`, not under reduced motion. */
export function useLive(still?: boolean): boolean {
  const reduced = useReducedMotion();
  return !still && !reduced;
}

const watchPage = (changed: () => void): (() => void) => {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
};
const pageShown = (): boolean => document.visibilityState !== 'hidden';
/** Whether anyone can see the page: false in a pocket, or while another app is in front. */
export const useAwake = (): boolean => useSyncExternalStore(watchPage, pageShown, () => true);

/** Any size prop: finite and at least 16. */
export const safeSize = (v: number | undefined, fallback: number): number => (v === undefined ? fallback : Number.isFinite(v) && v >= 16 ? v : 16);

export type Vars = CSSProperties & Record<`--${string}`, string | number>;
export const vars = (v: Record<`--${string}`, string | number>): Vars => v as Vars;

/** The svg root of every component: viewBox, size, accessible name, and whether loops run. */
export function Art(o: {
  p: ArtCommon; label: string; box: readonly [number, number]; size?: readonly [number | string, number | string]; live: boolean;
  /** 'group' when the picture holds real controls. */
  role?: 'img' | 'group'; fit?: string; style?: Vars; className?: string; clip?: boolean; children: ReactNode;
}): JSX.Element {
  const awake = useAwake();
  const name = o.p.title ?? o.label;
  const a11y = o.p.decorative ? { 'aria-hidden': true as const } : { role: o.role ?? 'img', 'aria-label': name };
  return (
    <svg
      viewBox={`0 0 ${o.box[0]} ${o.box[1]}`} width={o.size?.[0] ?? '100%'} height={o.size?.[1]} preserveAspectRatio={o.fit}
      className={cx('rw', o.live && 'rw-live', !awake && 'rw-asleep', o.clip && 'rw-clip', o.className, o.p.className)} style={o.style} focusable="false" {...a11y}
    >
      {!o.p.decorative && <title>{name}</title>}
      {o.children}
    </svg>
  );
}

/** Radius of a round tap area in a 360-wide scene: still 44 px across when the scene is only 328 px wide. */
export const HIT_R = 25;

/** Enter and Space for svg buttons. */
export function pressable(label: string, onPress: () => void): {
  role: 'button'; tabIndex: 0; 'aria-label': string; className: string; onClick(): void; onKeyDown(e: KeyboardEvent): void;
} {
  return {
    role: 'button', tabIndex: 0, 'aria-label': label, className: 'rw-press', onClick: onPress,
    onKeyDown: (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      onPress();
    },
  };
}

const outlined = (p: Part): boolean => p.o ?? (p.k === 'body' || p.k === 'prop');

/** The paper rim of a whole figure, drawn once under everything. */
export function Rim({ parts, w = 5 }: { parts: readonly Part[]; w?: number }): JSX.Element {
  const solid = parts.filter((p) => outlined(p) && !p.w).map((p) => p.d).join('');
  const lines = new Map<number, string>();
  for (const p of parts) if (outlined(p) && p.w && !p.b) lines.set(p.w, (lines.get(p.w) ?? '') + p.d);
  return (
    <g className="rw-rim" stroke={PAPER} strokeLinejoin="round" strokeLinecap="round">
      {solid && <path d={solid} fill={PAPER} strokeWidth={w} />}
      {[...lines].map(([width, d]) => <path key={width} d={d} fill="none" strokeWidth={width + w} />)}
    </g>
  );
}

export function Parts({ parts, line = 2 }: { parts: readonly Part[]; line?: number }): JSX.Element {
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {parts.map((p, i) => {
        const cls = p.k === 'detail' ? 'rw-detail' : undefined;
        if (!p.w) return <path key={i} d={p.d} fill={FILL[p.k]} stroke={outlined(p) ? INK : undefined} strokeWidth={outlined(p) ? line : undefined} className={cls} />;
        if (!outlined(p)) return <path key={i} d={p.d} fill="none" stroke={FILL[p.k]} strokeWidth={p.w} className={cls} />;
        const cap = p.b ? 'butt' as const : undefined;
        return (
          <Fragment key={i}>
            <path d={p.d} fill="none" stroke={INK} strokeWidth={p.w + line} strokeLinecap={cap} />
            <path d={p.d} fill="none" stroke={FILL[p.k]} strokeWidth={p.w - line / 2} strokeLinecap={cap} className={cls} />
          </Fragment>
        );
      })}
    </g>
  );
}

// ---- faces
export type EyeMode = 'dot' | 'wide' | 'arc' | 'lid';
export interface EyeSpec { x1: number; x2: number; y: number; r?: number }

/** Two ink dots, always. `squint` closes one of them to a stubborn dash. */
export function Eyes({ at, mode = 'dot', dx = 0, inward = 0, squint, blink }: {
  at: EyeSpec; mode?: EyeMode; dx?: number; inward?: number; squint?: boolean; blink?: boolean;
}): JSX.Element {
  const r = mode === 'wide' ? 2.8 * ((at.r ?? 2.2) / 2.2) : (at.r ?? 2.2);
  const eye = (x: number, dash: boolean): JSX.Element => {
    if (mode === 'arc') return <path d={`M${x - r - 0.2} ${at.y + 1}Q${x} ${at.y - r - 0.8} ${x + r + 0.2} ${at.y + 1}`} fill="none" stroke={INK} strokeWidth="1.8" strokeLinecap="round" />;
    if (mode === 'lid' || dash) return <path d={`M${x - r} ${at.y}H${x + r}`} fill="none" stroke={INK} strokeWidth="2" strokeLinecap="round" />;
    return <circle cx={x} cy={at.y} r={r} fill={INK} />;
  };
  return <g className={blink ? 'rw-blink' : undefined} data-eyes={mode}>{eye(at.x1 + dx + inward, false)}{eye(at.x2 + dx - inward, Boolean(squint) && mode !== 'arc')}</g>;
}

// ---- the knot
export const TOP_KNOT = [
  'M2 9 C4 6 6 6 8 8 C10 10 11 10 12 8 C13 6 14 6 15 7',
  'M2 10 C4 4 12 4 11 8 C10 10 7 9 8 7 C10 5 13 7 14 10',
  'M2 10 C3 3 13 3 11 8 C9 11 5 8 8 5 C11 3 14 7 13 11',
  'M2 10 C2 2 14 2 10 8 C7 12 3 6 8 4 C12 2 15 8 12 11',
].map((d) => formatPath(parsePath(d))) as [string, string, string, string];

const easeOut = (t: number): number => 1 - (1 - t) ** 3;

/** Moves a path (or several refs of it) to a new shape by blending its numbers. Jumps when `ms` is 0. */
export function useMorph(d: string, ms: number, onFrame?: (d: string, t: number) => void): RefObject<SVGGElement | null> {
  const ref = useRef<SVGGElement | null>(null);
  const shown = useRef(d);
  const frame = useRef(onFrame);
  useEffect(() => { frame.current = onFrame; });
  useEffect(() => {
    const draw = (next: string, t: number): void => {
      shown.current = next;
      ref.current?.querySelectorAll('[data-morph]').forEach((el) => el.setAttribute('d', next));
      frame.current?.(next, t);
    };
    const from = shown.current;
    if (from === d || ms <= 0 || !pageShown()) {
      draw(d, 1);
      return;
    }
    let id = 0;
    let start = -1;
    const tick = (at: number): void => {
      if (start < 0) start = at;
      const t = Math.min(1, (at - start) / ms);
      draw(lerpPath(from, d, easeOut(t)), t);
      if (t < 1) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [d, ms]);
  return ref;
}

/** The small knot of line every Loose End carries; its tightness is the Tangle left. */
export function TopKnot({ at, stage, ms, jitter, bead }: {
  at: readonly [number, number]; stage: 0 | 1 | 2 | 3; ms: number; jitter?: boolean; bead?: boolean;
}): JSX.Element {
  const [first] = useState(TOP_KNOT[stage]);
  const dot = useRef<SVGCircleElement | null>(null);
  const ref = useMorph(TOP_KNOT[stage], ms, (d, t) => {
    const [x, y] = pointOnCubic(d, t);
    dot.current?.setAttribute('cx', String(x));
    dot.current?.setAttribute('cy', String(y));
  });
  return (
    <g transform={`translate(${at[0] - 8} ${at[1] - 10})`} data-knot={stage}>
      <g className={jitter ? 'rw-jitter' : undefined} ref={ref} fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path data-morph="" d={first} stroke={PAPER} strokeWidth="5" />
        <path data-morph="" d={first} stroke={INK} strokeWidth="2.5" />
        {(stage === 0 || bead) && <circle ref={dot} cx="15" cy="7" r="1.9" fill={AMBER} />}
      </g>
    </g>
  );
}

// ---- one-shots
export interface Beats {
  /** How many beats have passed; Infinity once the last one has. */
  beat: number;
  /** Goes up each time the page is put away half-way. As a `key` it gives the next showing fresh elements, so CSS plays again. */
  take: number;
}
/**
 * Runs a list of beats while `active`, and calls `done` once after the last. A one-shot belongs to the person watching: while
 * the page is hidden nothing runs and nothing is reported, and it plays from the start when they are back.
 * Unmounting or going inactive cancels everything.
 */
export function useBeats(active: boolean, at: readonly number[], done?: () => void): Beats {
  const awake = useAwake();
  const [beat, setBeat] = useState(0);
  const [take, setTake] = useState(0);
  const over = useRef(false);
  const last = useRef(done);
  useEffect(() => { last.current = done; });
  const plan = at.join();
  useEffect(() => {
    if (!active) over.current = false;
    // A new plan (motion switched off, say) does not replay what has already ended.
    if (over.current) return;
    setBeat(0);
    if (!active) return;
    if (!awake) {
      setTake((n) => n + 1);
      return;
    }
    const times = plan.split(',').map(Number);
    const timers = times.map((ms, i) => setTimeout(() => {
      over.current = i === times.length - 1;
      setBeat(over.current ? Infinity : i + 1);
      if (over.current) last.current?.();
    }, ms));
    return () => timers.forEach(clearTimeout);
  }, [active, awake, plan]);
  return { beat: active ? beat : 0, take };
}

/** Counts changes of a value after the first render. */
export function useChanges(value: unknown): number {
  const [seen, setSeen] = useState({ value, n: 0 });
  if (!Object.is(seen.value, value)) setSeen({ value, n: seen.n + 1 });
  return Object.is(seen.value, value) ? seen.n : seen.n + 1;
}

/** Counts changes of `value`, and says whether the last one is less than `ms` old. */
export function useFlash(value: unknown, ms: number): { n: number; on: boolean } {
  const n = useChanges(value);
  const [over, setOver] = useState(0);
  useEffect(() => {
    if (n === 0) return;
    const t = setTimeout(() => setOver(n), ms);
    return () => clearTimeout(t);
  }, [n, ms]);
  return { n, on: n !== over };
}
