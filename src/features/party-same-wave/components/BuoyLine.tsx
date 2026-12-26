// The line: two ideas, the water between them, a buoy, its rings and a marker (spec 3.3). Everything is placed in
// per cent of the track, so nothing is measured and the drawing is right from its first frame.
import { useEffect, useRef, useState } from 'react';
import type { CSSProperties, KeyboardEvent, PointerEvent as ReactPointerEvent, ReactNode } from 'react';
import { motion } from 'motion/react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { BANDS, MARK_MAX, MARK_MIN } from '../config';
import { positionText } from '../logic/text';
import './wave.css';

export interface Owner { name: string; color: string }
export interface BuoyLineProps {
  left: string;
  right: string;
  /** Pass only what `visibleTarget` hands out. */
  target?: number;
  showRings?: boolean;
  marker?: number;
  /** Whose marker it is: colour and initial. */
  who?: Owner;
  /** The marker belongs to somebody who is still deciding. */
  ghost?: 'fresh' | 'stale';
  /** Makes the line interactive. */
  onMarker?: (pos: number) => void;
  showNumber?: boolean;
  /** The buoy comes up out of the water instead of lying there. */
  breach?: boolean;
  /** 48 px, no ends: for lists. */
  compact?: boolean;
}

const PAD = 24;
const CENTRE = 66;
const TALL = 100;
const SMALL = 48;
const DIGITS = [{ r: 4, text: '4', off: 0 }, { r: 9, text: '3', off: 6.5 }, { r: 14, text: '2', off: 11.5 }] as const;
const RING_HEIGHTS = [28, 42, 56] as const;
const SPLASH: readonly [number, number][] = [[-26, -30], [24, -34], [-40, -12], [38, -10], [-10, -44], [12, -40]];
const LEAN_MS = 140;
const SLIDE_GAP_MS = 500;
const SAY_AFTER_MS = 400;

const x = (pos: number): string => `calc(${PAD}px + (100% - ${PAD * 2}px) * ${pos / 100})`;
const wide = (units: number): string => `calc((100% - ${PAD * 2}px) * ${units / 100})`;
const clamp = (n: number): number => Math.min(MARK_MAX, Math.max(MARK_MIN, Math.round(n)));

export function BuoyArt({ size = 40 }: { size?: number }) {
  return (
    <svg width={size * 0.75} height={size} viewBox="0 0 30 40" aria-hidden="true" className="block overflow-visible">
      <path d="M11 16 L13 7 h4 L19 16 Z" fill="none" stroke="#5b4636" strokeWidth="2" strokeLinejoin="round" />
      <path d="M11.6 7.4 a3.4 3.6 0 0 1 6.8 0 l0.8 1.6 h-8.4 Z" fill="#f2b632" stroke="#5b4636" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M6.6 16 h16.8 l2.6 17 q-11 6 -22 0 Z" fill="#fff6e6" />
      <path d="M5.9 20.6 h18.2 l0.9 6 h-20 Z" fill="#e2553f" />
      <path d="M4.4 31 h21.2 l0.4 2 q-11 6 -22 0 Z" fill="#e2553f" />
      <path d="M6.6 16 h16.8 l2.6 17 q-11 6 -22 0 Z" fill="none" stroke="#5b4636" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

function FlagArt(p: { who: Owner; toLeft: boolean; ghost: boolean; small: boolean }) {
  const h = p.small ? 34 : 62;
  const flag = p.small ? 15 : 22;
  return (
    <span className="pointer-events-none absolute bottom-0 left-0 block" style={{ height: h }} aria-hidden="true">
      <span className="absolute bottom-0 rounded-full" style={{ left: -1.5, width: 3, height: h, background: 'var(--oh-ink)' }} />
      <span className="absolute bottom-[-4px] left-[-7px] h-2 w-3.5 rounded-full bg-ink" />
      <span className="absolute top-0 flex items-center justify-center bg-surface font-extrabold leading-none text-ink"
        style={{
          [p.toLeft ? 'right' : 'left']: 0, width: flag + 4, height: flag, fontSize: p.small ? 10 : 13,
          border: `${p.small ? 2 : 3}px ${p.ghost ? 'dashed' : 'solid'} ${p.who.color}`,
          borderRadius: p.toLeft ? '7px 2px 2px 7px' : '2px 7px 7px 2px',
        }}>
        {Array.from(p.who.name)[0]?.toUpperCase()}
      </span>
    </span>
  );
}

function Ends({ left, right, children }: { left: string; right: string; children: ReactNode }) {
  const card = 'flex-1 basis-0 min-w-0 text-[0.9375rem] font-bold leading-snug text-ink text-balance hyphens-auto [overflow-wrap:anywhere]';
  return (
    <div className="@container">
      <div className="hidden flex-col gap-2 @min-[17rem]:flex">
        <div className="flex items-end justify-between gap-6 px-1">
          <p data-end="left" className={card}>{left}</p>
          <p data-end="right" className={cx(card, 'text-right')}>{right}</p>
        </div>
      </div>
      {/* Very large text: one end above the water, the other below it. */}
      <p className="px-1 text-[0.9375rem] font-bold leading-snug @min-[17rem]:hidden">{left}</p>
      <div className="mt-2">{children}</div>
      <p className="mt-2 px-1 text-right text-[0.9375rem] font-bold leading-snug @min-[17rem]:hidden">{right}</p>
    </div>
  );
}

export function BuoyLine(p: BuoyLineProps) {
  const reduced = useReducedMotion();
  const scene = useRef<HTMLDivElement | null>(null);
  const [lean, setLean] = useState(0);
  const [moving, setMoving] = useState(false);
  const [said, setSaid] = useState('');
  const lastSlide = useRef(0);
  const small = p.compact === true;
  const height = small ? SMALL : TALL;
  const base = small ? 34 : CENTRE;
  const numbered = p.showNumber === true && !small;
  const live = p.onMarker !== undefined;
  const { marker, target } = p;

  // The marker leans into the way it goes, for a moment.
  const before = useRef(marker);
  useEffect(() => {
    const from = before.current;
    before.current = marker;
    if (marker === undefined || from === undefined || from === marker || reduced) return undefined;
    setLean(Math.max(-14, Math.min(14, (marker - from) * 3)));
    setMoving(true);
    const id = setTimeout(() => { setLean(0); setMoving(false); }, LEAN_MS);
    return () => clearTimeout(id);
  }, [marker, reduced]);

  // Its place, spoken once it has come to rest.
  const first = useRef(true);
  useEffect(() => {
    if (!live || marker === undefined) return undefined;
    if (first.current) { first.current = false; return undefined; }
    const id = setTimeout(() => setSaid(positionText(marker, p.left, p.right)), SAY_AFTER_MS);
    return () => clearTimeout(id);
  }, [live, marker, p.left, p.right]);

  const to = (next: number): void => {
    const v = clamp(next);
    if (!p.onMarker || marker === undefined || v === marker) return;
    const tens = Math.floor(v / 10) !== Math.floor(marker / 10) || v % 10 === 0;
    if (tens) haptics.light();
    const t = performance.now();
    if (t - lastSlide.current > SLIDE_GAP_MS) { lastSlide.current = t; sfx.play('slide', { volume: 0.3 }); }
    p.onMarker(v);
  };
  const place = (e: ReactPointerEvent): void => {
    const box = scene.current?.getBoundingClientRect();
    if (box) to(((e.clientX - box.left - PAD) / (box.width - PAD * 2)) * 100);
  };
  const keys = (e: KeyboardEvent): void => {
    if (marker === undefined) return;
    const step: Record<string, number> = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1, PageDown: -10, PageUp: 10, Home: -MARK_MAX, End: MARK_MAX };
    const by = step[e.key];
    if (by === undefined) return;
    e.preventDefault();
    to(marker + by);
  };

  const describe = [
    `A line from “${p.left}” to “${p.right}”.`,
    ...(target === undefined ? [] : [`The buoy is at ${positionText(target, p.left, p.right)}.`]),
    ...(marker === undefined || live ? [] : [`${p.who?.name ?? 'The'} marker: ${positionText(marker, p.left, p.right)}.`]),
  ].join(' ');
  const toLeft = marker !== undefined && (marker > 88 || (marker > 12 && target !== undefined && marker < target));
  const role = live
    ? {
      role: 'slider', tabIndex: 0, 'aria-label': `Your marker, from “${p.left}” to “${p.right}”`, 'aria-valuemin': MARK_MIN, 'aria-valuemax': MARK_MAX,
      'aria-valuenow': marker, 'aria-valuetext': positionText(marker ?? 0, p.left, p.right), onKeyDown: keys,
      onPointerDown: (e: ReactPointerEvent) => { if (e.button !== 0) return; e.currentTarget.setPointerCapture(e.pointerId); place(e); },
      onPointerMove: (e: ReactPointerEvent) => { if (e.currentTarget.hasPointerCapture(e.pointerId)) place(e); },
    }
    : { role: 'img', 'aria-label': describe };

  const water = (
    <div ref={scene} className="sw-scene" data-interactive={live || undefined} {...role} style={{ height: height + (numbered ? 22 : 0), paddingTop: numbered ? 22 : 0 }}>
      <div className="absolute inset-x-0 bottom-0" style={{ height }}>
        <div className={cx('sw-sea', !reduced && 'sw-drift')} style={{ height: height - base + 5 }}>
          <svg viewBox="0 0 400 40" preserveAspectRatio="none" aria-hidden="true">
            <path d="M0 5 Q12.5 0 25 5 T50 5 T75 5 T100 5 T125 5 T150 5 T175 5 T200 5 T225 5 T250 5 T275 5 T300 5 T325 5 T350 5 T375 5 T400 5 V40 H0 Z" fill="var(--oh-primary-soft)" />
            <path d="M0 5 Q12.5 0 25 5 T50 5 T75 5 T100 5 T125 5 T150 5 T175 5 T200 5 T225 5 T250 5 T275 5 T300 5 T325 5 T350 5 T375 5 T400 5" fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
          </svg>
        </div>
        {[0, 25, 50, 75, 100].map((t) => <span key={t} aria-hidden="true" className="sw-tick" style={{ left: x(t), top: base + (small ? 6 : 20), height: small ? 5 : 8 }} />)}

        {target !== undefined && p.showRings ? BANDS.map((b, i) => (
          <span key={b.max} aria-hidden="true" className={cx('absolute inset-0', p.breach && !reduced ? 'sw-in' : '')} style={{ animationDelay: `${0.12 + i * 0.12}s` }}>
            <span className={cx('sw-ring', !reduced && 'sw-breathe')} data-ring={b.points} style={{ left: x(target), top: base, width: wide(b.max * 2), height: RING_HEIGHTS[i]! * (small ? 0.42 : 1) }} />
          </span>
        )) : null}
        {target !== undefined && p.showRings && !small ? DIGITS.flatMap((d) => (d.off === 0 ? [target] : [target - d.off, target + d.off])
          .filter((at) => at > -4 && at < 104)
          .map((at) => <span key={`${d.text}${at}`} aria-hidden="true" className="sw-digit nums" style={{ left: x(at), top: base + 8 }}>{d.text}</span>)) : null}

        {target !== undefined && marker !== undefined && !p.ghost && !live && Math.abs(target - marker) > 0 ? (
          <span aria-hidden="true" className={cx('sw-gap', !reduced && p.breach && 'sw-in')}
            style={{ left: x(Math.min(target, marker)), width: wide(Math.abs(target - marker)), top: base - 1, animationDelay: '0.5s' }} />
        ) : null}

        {target !== undefined ? (
          <span className="sw-stand" style={{ left: x(target), top: base }} data-testid="buoy" data-pos={target}>
            <motion.span className="absolute bottom-[-5px] block" style={{ left: small ? -9 : -15 }}
              initial={p.breach ? (reduced ? { opacity: 0 } : { y: 54, opacity: 0.4 }) : false} animate={{ y: 0, opacity: 1 }}
              transition={reduced ? { duration: 0.25 } : { type: 'spring', stiffness: 260, damping: 13 }}>
              <span className={cx('block origin-bottom', !reduced && 'sw-bob')}><BuoyArt size={small ? 24 : 40} /></span>
            </motion.span>
            {p.breach && !reduced ? SPLASH.map(([dx, dy], i) => (
              <span key={i} aria-hidden="true" className="sw-splash" style={{ '--sw-dx': `${dx}px`, '--sw-dy': `${dy}px` } as CSSProperties} />
            )) : null}
          </span>
        ) : null}

        {marker !== undefined && p.who ? (
          <span className="sw-stand" data-testid="marker" data-pos={marker}
            style={{
              left: x(marker), top: base, opacity: p.ghost === 'stale' ? 0.4 : p.ghost ? 0.6 : 1,
              transition: p.ghost && !reduced ? 'left 0.18s linear, opacity 0.3s' : undefined,
            }}>
            <motion.span className="absolute block" initial={!live && !p.ghost && !reduced ? { y: -8 } : false} animate={{ y: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 12 }}>
              <span className="absolute block origin-bottom" style={{ transform: `rotate(${lean}deg)`, transition: 'transform 0.14s ease-out' }}>
                <FlagArt who={p.who} toLeft={toLeft} ghost={p.ghost !== undefined} small={small} />
              </span>
            </motion.span>
            {moving ? <span aria-hidden="true" className="absolute h-1 w-7 rounded-full bg-primary opacity-40" style={{ top: 3, [lean > 0 ? 'right' : 'left']: 6 }} /> : null}
            {numbered ? (
              <span aria-hidden="true" className="nums absolute rounded-pill bg-ink px-2 py-0.5 text-[0.8125rem] font-extrabold leading-tight text-bg" style={{ bottom: 65, transform: 'translateX(-50%)' }}>{marker}</span>
            ) : null}
          </span>
        ) : null}
      </div>
    </div>
  );

  return (
    <div data-testid="line">
      {small ? water : <Ends left={p.left} right={p.right}>{water}</Ends>}
      {live ? <span role="status" className="sr-only">{said}</span> : null}
    </div>
  );
}
