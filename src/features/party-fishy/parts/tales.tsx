// Pieces of a Tall Tail: its three statements with tags, the fins on the water, and the tales so far.
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { floatText, sfx, useReducedMotion } from '@/core/fx';
import { Card, cx } from '@/core/ui';
import { author, caught } from '../logic/tails';
import type { Tale, Three } from '../logic/types';
import { BonesGlyph, FinGlyph } from './glyphs';
import { Turn } from './motion';

/** Three statements, each turned over to say True or Fib. */
export function Statements(p: { tale: Tale; pickedBy?: string; animate?: boolean; children?: (i: Three) => ReactNode }): JSX.Element {
  const { tale } = p;
  return (
    <ol className="flex w-full flex-col gap-2.5 text-left">
      {tale.s.map((s, n) => {
        const i = n as Three;
        const fib = tale.fib === i;
        const row = (
          <div data-tag={fib ? 'fib' : 'true'} className={cx('rounded-[1.125rem] border-2 px-3.5 py-3', fib ? 'border-pearl bg-pearl-soft' : 'border-line bg-surface')}>
            <p className="font-bold leading-snug [overflow-wrap:anywhere]"><span className="nums text-ink-2">{i + 1}. </span>{s}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.875rem] font-extrabold">
              {fib ? <span className="flex items-center gap-2 text-ink"><BonesGlyph size={34} />Fib</span>
                : <span className="flex items-center gap-1 text-good"><Check size={17} strokeWidth={3.5} aria-hidden="true" />True</span>}
              {tale.pick === i && p.pickedBy ? <span className="rounded-pill bg-surface-2 px-2.5 py-0.5 text-[0.8125rem] text-ink">{p.pickedBy}</span> : null}
            </div>
            {p.children?.(i)}
          </div>
        );
        return <li key={i}>{p.animate ? <Turn order={fib ? 3 : i}>{row}</Turn> : row}</li>;
      })}
    </ol>
  );
}

/** Fins rising out of a strip of water while a stake is chosen. */
export function StakeWater({ fins }: { fins: number }): JSX.Element {
  const reduced = useReducedMotion();
  return (
    <div aria-hidden="true" className="relative h-14 overflow-hidden rounded-[1rem] bg-cove-soft text-primary">
      <div className="absolute inset-x-0 bottom-2 flex justify-center gap-5">
        {[1, 2, 3].map((n) => (
          <motion.span key={n} initial={false} animate={{ y: n <= fins ? 0 : 44, opacity: n <= fins ? 1 : 0 }} transition={reduced ? { duration: 0.15 } : { type: 'spring', stiffness: 320, damping: 17 }}>
            <FinGlyph size={36} />
          </motion.span>
        ))}
      </div>
      <Water />
    </div>
  );
}

function Water(): JSX.Element {
  return (
    <svg viewBox="0 0 200 14" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-3.5 w-full text-cove">
      <path d="M0 5c8-5 17-5 25 0s17 5 25 0 17-5 25 0 17 5 25 0 17-5 25 0 17 5 25 0 17-5 25 0 17 5 25 0v9H0z" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/** The staked fins swim over to whoever won them: to the left is me, to the right is my partner. */
export function FinSwim(p: { fins: number; toMe: boolean; other: string }): JSX.Element {
  const reduced = useReducedMotion();
  const land = useRef<HTMLSpanElement>(null);
  const { fins, toMe } = p;
  useEffect(() => {
    const id = setTimeout(() => {
      sfx.play('splash');
      if (land.current) floatText(`+${fins}`, land.current);
    }, reduced ? 200 : 1300);
    return () => clearTimeout(id);
  }, [fins, reduced]);
  return (
    <div aria-hidden="true" className="relative h-16 w-full overflow-hidden rounded-[1rem] bg-cove-soft">
      <span className={cx('absolute left-3 top-1.5 text-[0.8125rem] font-extrabold', toMe ? 'text-ink' : 'text-ink-3')}>You</span>
      <span className={cx('absolute right-3 top-1.5 max-w-[45%] truncate text-[0.8125rem] font-extrabold', toMe ? 'text-ink-3' : 'text-ink')}>{p.other}</span>
      <span ref={land} className={cx('absolute bottom-3 h-4 w-4', toMe ? 'left-10' : 'right-10')} />
      <motion.span className="absolute bottom-1.5 flex gap-1 text-primary" style={{ x: '-50%' }}
        initial={{ left: reduced ? (toMe ? '20%' : '80%') : '50%', opacity: reduced ? 0 : 1 }} animate={{ left: toMe ? '20%' : '80%', opacity: 1 }} transition={{ delay: reduced ? 0 : 0.5, duration: reduced ? 0.2 : 0.9, ease: 'easeInOut' }}>
        {Array.from({ length: fins }, (_, i) => (
          <motion.span key={i} style={{ scaleX: toMe ? -1 : 1 }} animate={reduced ? {} : { y: [0, -4, 0] }} transition={{ delay: 0.5 + i * 0.08, duration: 0.45, repeat: 1 }}><FinGlyph size={28} /></motion.span>
        ))}
      </motion.span>
      <Water />
    </div>
  );
}

export const finWord = (n: number): string => (n === 1 ? '1 fin' : `${n} fins`);

/** Every tale so far as a closed row; a guessed one opens to its statements. `names` by seat. */
export function Timeline(p: { tales: readonly Tale[]; names: readonly [string, string]; title?: string; by?: readonly (0 | 1)[] }): JSX.Element | null {
  const [open, setOpen] = useState<number | null>(null);
  if (p.tales.length === 0) return null;
  return (
    <section className="w-full text-left" aria-label={p.title ?? 'The set so far'}>
      <h3 aria-hidden="true" className="mb-2 px-1 text-[0.75rem] font-extrabold uppercase tracking-[0.09em] text-ink-3">{p.title ?? 'The set so far'}</h3>
      <Card padded={false}>
        <ol>
          {p.tales.map((t, k) => {
            const seat = p.by?.[k] ?? author(k);
            const teller = p.names[seat];
            const other = p.names[1 - seat]!;
            const done = t.pick !== undefined;
            const line = done ? `${caught(t) ? `Caught. ${finWord(t.stake!)} to ${other}` : `Swallowed whole. ${finWord(t.stake!)} to ${teller}`}` : t.passed ? 'Drifted by' : 'Out there now';
            const head = (
              <>
                <span className="min-w-0 flex-1"><span className="block font-bold leading-snug">{t.cat.text}</span><span className="block text-[0.875rem] leading-snug text-ink-2">{teller}. {line}.</span></span>
                {done ? <ChevronDown size={18} aria-hidden="true" className={cx('flex-none text-ink-3 transition-transform', open === k && 'rotate-180')} /> : null}
              </>
            );
            const cls = 'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left';
            return (
              <li key={k} className="border-line [&:not(:first-child)]:border-t">
                {done ? <button type="button" aria-expanded={open === k} className={cls} onClick={() => setOpen(open === k ? null : k)}>{head}</button> : <div className={cls}>{head}</div>}
                {done && open === k ? <div className="px-3 pb-3"><Statements tale={t} pickedBy={`${other} picked this`} /></div> : null}
              </li>
            );
          })}
        </ol>
      </Card>
    </section>
  );
}
