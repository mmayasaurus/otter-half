// One line with one or two otters on it. The only drawing of a spot in this game: no ticks, no numbers, no filling bar.
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { PartnerOtter } from '@/kits/party-stage-kit';
import type { Who } from '@/kits/party-stage-kit';
import { motion } from 'motion/react';
import { lineAria } from '../logic/words';
import type { Line } from '../types';
import { Rope } from './LineSlider';

export interface Marker { who: Who; spot: number; before?: number }

const SIZE = 38;
/** Closer than this, in hundredths of the width, two otters would sit on top of each other. */
const CROWDED = 12;
const left = (v: number): string => `calc((100% - ${SIZE}px) * ${v / 100})`;

/** `row`: -1 above the line, 0 on it, 1 below it. */
function Otter(p: { m: Marker; row: -1 | 0 | 1; labelAbove: boolean; drift: boolean; near: boolean; index: number }) {
  const { m, row, drift } = p;
  const reduced = useReducedMotion();
  const dance = p.near ? { x: [0, p.index ? -5 : 5, 0] } : { rotate: [0, -9, 9, -5, 0] };
  return (
    <>
      <motion.span className="absolute z-[1] flex" data-spot-of={m.who.id} style={{ width: SIZE, height: SIZE, top: `calc(50% - ${SIZE / 2}px + ${row * 25}px)`, left: left(m.spot) }}
        initial={!drift ? false : reduced ? { opacity: 0 } : { left: left(50) }}
        animate={reduced ? { opacity: 1, left: left(m.spot) } : { left: left(m.spot) }}
        transition={reduced ? { duration: 0.15 } : { type: 'spring', duration: 0.7, bounce: 0.3 }}>
        <motion.span className="flex rounded-full bg-surface ring-2 ring-surface" animate={drift && !reduced ? dance : undefined} transition={{ delay: 0.75, duration: p.near ? 0.35 : 0.8 }}>
          <PartnerOtter who={m.who} size={SIZE} silent mood={drift ? 'delighted' : 'idle'} />
        </motion.span>
        {row ? <span className={cx('absolute left-1/2 h-2 w-0.5 -translate-x-1/2 bg-line-strong', row < 0 ? 'top-full' : 'bottom-full')} /> : null}
      </motion.span>
      <span className={cx('absolute max-w-[70%] truncate text-[0.8125rem] font-extrabold leading-tight text-ink', p.labelAbove ? 'top-0' : 'bottom-0')}
        style={{ left: `${m.spot}%`, transform: `translateX(-${m.spot}%)` }}>{m.who.name}</span>
    </>
  );
}

export function LinePair(p: { line: Line; markers: readonly Marker[]; drift?: boolean; mini?: boolean }) {
  const { line, markers } = p;
  const [a, b] = markers;
  const near = Boolean(a && b && Math.abs(a.spot - b.spot) <= CROWDED);
  const text = lineAria(line, markers.map((m) => ({ name: m.who.name, spot: m.spot })));

  if (p.mini) {
    return (
      <span aria-hidden="true" className="relative block h-3 w-full">
        <span className="absolute inset-x-0 top-1/2 h-0.5 -translate-y-1/2 rounded-pill bg-tone/40" />
        {markers.map((m, i) => (
          <span key={m.who.id} className={cx('absolute h-2.5 w-2.5 border-2 border-surface', i ? 'rounded-[2px]' : 'rounded-full')}
            style={{ left: `calc((100% - 10px) * ${m.spot / 100})`, top: near ? (i ? 4 : -2) : 1, backgroundColor: m.who.color }} />
        ))}
      </span>
    );
  }
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-end justify-between gap-6 text-[0.875rem] font-bold leading-snug text-ink-2" aria-hidden="true">
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">{line.low}</span>
        <span className="min-w-0 flex-1 text-right [overflow-wrap:anywhere]">{line.high}</span>
      </div>
      <p className="psk-sr-only">{text}</p>
      <div aria-hidden="true" data-line={line.id} className={cx('relative', !markers.length ? 'h-8' : near ? 'h-[8.25rem]' : 'h-24')}>
        <Rope />
        {markers.map((m) => (m.before === undefined ? null : (
          <span key={`${m.who.id}-before`}>
            <span className="absolute top-1/2 border-t-[3px] border-dotted border-line-strong"
              style={{ left: `calc(${left(Math.min(m.before, m.spot))} + ${SIZE / 2}px)`, width: `calc((100% - ${SIZE}px) * ${Math.abs(m.before - m.spot) / 100})`, marginTop: -1.5 }} />
            <span data-before-of={m.who.id} className="absolute flex rounded-full opacity-45 outline-2 outline-dashed outline-line-strong grayscale-[0.4]"
              style={{ width: 28, height: 28, top: 'calc(50% - 14px)', left: `calc(${left(m.before)} + ${(SIZE - 28) / 2}px)` }}>
              <PartnerOtter who={m.who} size={28} mood="sleepy" silent reducedMotion />
            </span>
          </span>
        )))}
        {markers.map((m, i) => (
          <Otter key={m.who.id} m={m} index={i} row={near ? (i ? 1 : -1) : 0} labelAbove={i === 0} near={near} drift={Boolean(p.drift)} />
        ))}
      </div>
    </div>
  );
}
