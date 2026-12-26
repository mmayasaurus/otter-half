// The sea-state pad: drag a little float to where your water is (spec 3.2, 4.1, 8, 9).
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode, RefObject } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { STATES, STATE_LIST, STATE_ORDER } from '../content/states';
import { PRESET, depth, depthPhrase, fromPointer, nudge, padFits, padToState } from '../pad';
import type { SeaState } from '../types';
import { SeaBadge, SeaGlyph } from './SeaGlyph';
import { glint, haze, surface, amplitude, speed, wavePath } from './water';
import './fluff.css';

export interface PadPoint { x: number; y: number }
export const DEAD_LABEL = 'Drag the float to where you are';
export const LIST_LABEL = 'Pick the water you are on';
export function readingLabel(p: PadPoint, list = false): string {
  const state = padToState(p.x, p.y);
  return state ? depthPhrase(state, depth(p.x, p.y)) : list ? LIST_LABEL : DEAD_LABEL;
}

const MIN = 240;
const MAX = 320;
const ROWS = [0.2, 0.4, 0.6, 0.8];
const GLINTS: [number, number, number][] = [[0.6, 0.3, 7], [0.9, 0.34, 6], [0.72, 0.44, 9], [0.86, 0.56, 7], [0.6, 0.6, 6], [0.76, 0.7, 8], [0.93, 0.76, 6]];
const CORNER: Record<SeaState, string> = {
  choppy: 'left-0 top-0 items-start rounded-br-control pb-2 pl-3 pr-3 pt-2.5 text-left',
  sparkling: 'right-0 top-0 items-end rounded-bl-control pb-2 pl-3 pr-3 pt-2.5 text-right',
  foggy: 'bottom-0 left-0 items-start rounded-tr-control pb-2.5 pl-3 pr-3 pt-2 text-left',
  still: 'bottom-0 right-0 items-end rounded-tl-control pb-2.5 pl-3 pr-3 pt-2 text-right',
};
const TINT: Record<SeaState, string> = { choppy: 'left-0 top-0', sparkling: 'right-0 top-0', foggy: 'bottom-0 left-0', still: 'bottom-0 right-0' };
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };

function Buoy(): ReactNode {
  return (
    <svg width={44} height={44} viewBox="0 0 44 44" aria-hidden="true" focusable="false">
      <circle cx={22} cy={22} r={14} fill="none" stroke="var(--oh-ink)" strokeWidth={13} />
      <circle cx={22} cy={22} r={14} fill="none" stroke="var(--oh-surface)" strokeWidth={9.5} />
      <circle cx={22} cy={22} r={14} fill="none" stroke="var(--oh-accent)" strokeWidth={9.5} strokeDasharray="11 11" strokeDashoffset={5.5} />
    </svg>
  );
}

/** The side of the pad that fits a box, and whether its names fit inside that at the current text size. */
export function usePadSize<T extends HTMLElement>(): { frame: RefObject<T | null>; size: number; fits: boolean } {
  const frame = useRef<T>(null);
  const [room, setRoom] = useState({ size: 296, fits: true });
  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return undefined;
    // On a short phone the first row of words still fits above the footer. Read once: the keyboard changes the
    // height later, and the pad stays as it is.
    const tall = Math.floor(window.innerHeight * 0.44);
    const fit = (): void => {
      const size = Math.max(MIN, Math.min(MAX, tall, Math.floor(el.clientWidth)));
      const fits = padFits(size, parseFloat(getComputedStyle(document.documentElement).fontSize) || 16);
      setRoom((r) => (r.size === size && r.fits === fits ? r : { size, fits }));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return { frame, ...room };
}

export function SeaPad({ value, size, onChange }: { value: PadPoint; size: number; onChange(next: PadPoint): void }): ReactNode {
  const reduced = useReducedMotion();
  const pad = useRef<HTMLDivElement>(null);
  const buoy = useRef<HTMLDivElement>(null);
  const waves = useRef<(SVGPathElement | null)[]>([]);
  const [drop, setDrop] = useState<{ n: number; x: number; y: number } | null>(null);
  const latest = useRef(value);
  latest.current = value;
  const gesture = useRef<{ id: number; from: SeaState | null; sx: number; sy: number; moved: boolean } | null>(null);
  const tapped = useRef(0);
  const state = padToState(value.x, value.y);

  const move = useCallback((next: PadPoint) => {
    const before = padToState(latest.current.x, latest.current.y);
    const after = padToState(next.x, next.y);
    if (before && after && before !== after) haptics.light();
    latest.current = next;
    onChange(next);
  }, [onChange]);

  const land = useCallback((p: PadPoint) => {
    sfx.play('splash', { volume: 0.4 });
    setDrop((d) => ({ n: (d?.n ?? 0) + 1, x: p.x, y: p.y }));
  }, []);

  const at = (e: { clientX: number; clientY: number }): PadPoint => {
    const r = pad.current?.getBoundingClientRect();
    return r ? fromPointer(e.clientX, e.clientY, r.left + r.width / 2, r.top + r.height / 2, r.width / 2) : latest.current;
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0 || gesture.current) return;
    const corner = (e.target as Element).closest('[data-state]')?.getAttribute('data-state') as SeaState | null;
    gesture.current = { id: e.pointerId, from: corner, sx: e.clientX, sy: e.clientY, moved: false };
    if (!corner) move(at(e));
  };
  // The rest of the gesture is followed on the window, so a drag may leave the pad and come home again.
  useEffect(() => {
    const onMove = (e: PointerEvent): void => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      if (!g.moved && Math.hypot(e.clientX - g.sx, e.clientY - g.sy) < 5) return;
      g.moved = true;
      move(at(e));
    };
    const onUp = (e: PointerEvent): void => {
      const g = gesture.current;
      if (!g || e.pointerId !== g.id) return;
      gesture.current = null;
      tapped.current = performance.now();
      if (g.from && !g.moved) {
        if (e.type === 'pointercancel') return;
        move(PRESET[g.from]);
      }
      land(latest.current);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [move, land]);

  // Water: the reading eases in, the lines follow, the float bobs on them.
  useEffect(() => {
    if (reduced) return undefined;
    let raf = 0;
    let last = performance.now();
    let clock = 0;
    const w = { ...latest.current };
    const draw = (t: number): void => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.05, (t - last) / 1000);
      last = t;
      clock += dt;
      const k = Math.min(1, dt * 6);
      w.x += (latest.current.x - w.x) * k;
      w.y += (latest.current.y - w.y) * k;
      ROWS.forEach((r, i) => waves.current[i]?.setAttribute('d', wavePath(size, size * r, w, clock, i)));
      const bob = gesture.current ? 0 : amplitude(w.y) * 0.3 * surface(clock * speed(w.y), 0);
      if (buoy.current) buoy.current.style.transform = `translateY(${bob.toFixed(1)}px) rotate(${(bob * 1.2).toFixed(1)}deg)`;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [reduced, size]);

  const pick = (s: SeaState): void => {
    move(PRESET[s]);
    land(PRESET[s]);
  };
  const onRadioKey = (e: KeyboardEvent, s: SeaState): void => {
    if (!ARROWS[e.key]) return;
    e.preventDefault();
    const [dx, dy] = ARROWS[e.key];
    const p = PRESET[s];
    const next = STATE_ORDER.find((c) => c === padToState(dx ? dx * 0.6 : p.x, dy ? dy * 0.6 : p.y)) ?? s;
    pick(next);
    pad.current?.querySelector<HTMLElement>(`[data-state="${next}"]`)?.focus();
  };
  const left = ((value.x + 1) / 2) * size;
  const top = ((1 - value.y) / 2) * size;
  const shine = glint(value);

  return (
    <div className="flex w-full flex-col items-center">
      <p className="mb-1 text-xs font-semibold text-ink-3" aria-hidden="true">high energy</p>
      <div ref={pad} onPointerDown={down}
        className="relative touch-none select-none overflow-hidden rounded-card border border-line-strong/50 bg-surface shadow-card" style={{ width: size, height: size }}>
        {STATE_ORDER.map((s) => (
          <span key={s} aria-hidden="true" className={cx('absolute h-1/2 w-1/2', TINT[s], STATES[s].soft)}>
            <span className={cx('absolute inset-0 transition-opacity duration-300', STATES[s].solid)} style={{ opacity: state === s ? 0.2 : 0 }} />
          </span>
        ))}
        <svg className="pointer-events-none absolute inset-0" width={size} height={size} aria-hidden="true" focusable="false">
          {!reduced && ROWS.map((r, i) => (
            <path key={r} ref={(el) => { waves.current[i] = el; }} fill="none" stroke="var(--oh-ink)" strokeOpacity={0.17} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          ))}
          <path d={`M${size / 2} 0 V${size} M0 ${size / 2} H${size}`} stroke="var(--oh-ink)" strokeOpacity={0.14} strokeDasharray="1 7" strokeLinecap="round" strokeWidth={2} />
          {!reduced && GLINTS.map(([gx, gy, r], i) => (
            <g key={`${gx}${gy}`} style={{ opacity: Math.max(0, Math.min(1, shine * 7 - i * 0.8)), transition: 'opacity 0.4s' }}>
              <path className="fu-twinkle" style={{ animationDelay: `${i * -0.37}s` }} fill="var(--oh-shell)"
                transform={`translate(${gx * size} ${gy * size})`} d={`M0 ${-r} Q${r * 0.14} ${-r * 0.14} ${r} 0 Q${r * 0.14} ${r * 0.14} 0 ${r} Q${-r * 0.14} ${r * 0.14} ${-r} 0 Q${-r * 0.14} ${-r * 0.14} 0 ${-r}Z`} />
            </g>
          ))}
        </svg>
        {!reduced && (
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 transition-opacity duration-500"
            style={{ opacity: haze(value) * 0.75, background: 'radial-gradient(120% 90% at 20% 90%, var(--oh-surface) 10%, transparent 70%)' }} />
        )}
        <div role="radiogroup" aria-label="Sea state" className="contents">
        {STATE_ORDER.map((s) => {
          const on = state === s;
          return (
            <button key={s} type="button" role="radio" aria-checked={on} aria-label={`${STATES[s].name}, ${STATES[s].corner}`} data-state={s}
              tabIndex={on || (!state && s === STATE_ORDER[0]) ? 0 : -1} onKeyDown={(e) => onRadioKey(e, s)}
              // Taps are handled with the drag above; this catches Enter, Space and screen-reader activation.
              onClick={() => { if (performance.now() - tapped.current > 400) pick(s); }}
              className={cx('absolute flex min-h-14 min-w-24 justify-center', s === 'foggy' || s === 'still' ? 'flex-col-reverse' : 'flex-col', CORNER[s], STATES[s].text)}>
              <span className={cx('flex items-center gap-1.5 text-base font-extrabold', (s === 'sparkling' || s === 'still') && 'flex-row-reverse')}>
                <SeaGlyph state={s} size={22} />{STATES[s].name}
              </span>
              {/* Makes room for the float, which rests right about here once this water is picked. */}
              <span className={cx('text-xs font-semibold text-ink-2 transition-opacity', on && 'opacity-0')}>{STATES[s].corner}</span>
            </button>
          );
        })}
        </div>
        {drop && !reduced && (
          <span key={drop.n} aria-hidden="true" className="fu-ring pointer-events-none absolute size-12 rounded-pill border-2 border-ink"
            style={{ left: ((drop.x + 1) / 2) * size, top: ((1 - drop.y) / 2) * size }} />
        )}
        <div role="slider" tabIndex={0} aria-label="Float" aria-valuemin={-1} aria-valuemax={1} aria-valuenow={value.x} aria-valuetext={readingLabel(value)}
          onKeyDown={(e) => {
            const d = ARROWS[e.key];
            if (!d) return;
            e.preventDefault();
            move(nudge(latest.current, d[0], d[1]));
          }}
          className="absolute -ml-[22px] -mt-[22px] size-11 cursor-grab rounded-pill" style={{ left: Math.max(20, Math.min(size - 20, left)), top: Math.max(20, Math.min(size - 20, top)) }}>
          <div ref={buoy} className="drop-shadow-md"><Buoy /></div>
        </div>
      </div>
      <div className="mt-1 flex justify-between text-xs font-semibold text-ink-3" style={{ width: size }} aria-hidden="true">
        <span>rough</span><span>low energy</span><span>pleasant</span>
      </div>
    </div>
  );
}

/** "Pick from a list": the same four readings without a drag. */
export function SeaList({ value, onChange }: { value: PadPoint; onChange(next: PadPoint): void }): ReactNode {
  const state = padToState(value.x, value.y);
  const rows = useRef<(HTMLButtonElement | null)[]>([]);
  const pick = (s: SeaState): void => {
    haptics.light();
    onChange(PRESET[s]);
  };
  return (
    <div role="radiogroup" aria-label="Sea state" className="grid grid-cols-[minmax(0,1fr)] gap-2">
      {STATE_LIST.map((s, i) => {
        const on = state === s;
        return (
          <button key={s} ref={(el) => { rows.current[i] = el; }} type="button" role="radio" aria-checked={on} aria-label={`${STATES[s].name}, ${STATES[s].corner}`} tabIndex={on || (!state && i === 0) ? 0 : -1} onClick={() => pick(s)}
            onKeyDown={(e) => {
              const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' ? 1 : e.key === 'ArrowUp' || e.key === 'ArrowLeft' ? -1 : 0;
              if (!step) return;
              e.preventDefault();
              const n = (i + step + STATE_LIST.length) % STATE_LIST.length;
              pick(STATE_LIST[n]);
              rows.current[n]?.focus();
            }}
            className={cx('flex min-h-16 items-center gap-[12px] rounded-control border-2 p-[12px] text-left', on ? cx(STATES[s].border, STATES[s].soft) : 'border-line bg-surface')}>
            <SeaBadge state={s} size={44} />
            <span className="min-w-0 flex-1"><span className="block font-extrabold text-ink">{STATES[s].name}</span><span className="block text-sm text-ink-2">{STATES[s].corner}</span></span>
            <span aria-hidden="true" className={cx('grid size-[24px] shrink-0 place-items-center rounded-pill border-2', on ? cx(STATES[s].border, STATES[s].solid) : 'border-line-strong')}>
              {on && <span className="size-[10px] rounded-pill bg-surface" />}
            </span>
          </button>
        );
      })}
    </div>
  );
}
