// The split card after a splash, and the card that closes a series. Both columns fill with water to their points.
import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { motion } from 'motion/react';
import { sfx } from '@/core/fx';
import { OtterAvatar, cx } from '@/core/ui';
import { particleBudget, useCalmEffects } from '@/kits/arcade-board-kit';
import { CARDS } from '../content/cards';
import { COPY, fill } from '../content/copy';
import type { RoundOutcome } from '../logic/series';
import type { SplashId } from '../logic/types';
import { ComfortChip } from './SplashIntro';
import type { Side } from './sides';
import { useCountUp } from './hooks';

const FILL_MS = 900;

export interface SideResult { points: number; line: string; again?: number }

function Column({ side, result, top, calm }: { side: Side; result: SideResult | undefined; top: boolean; calm: boolean }) {
  const n = useCountUp(result?.points ?? 0, FILL_MS, calm);
  const level = result ? 10 + (result.points / 1000) * 78 : 6;
  return (
    <div className="relative flex min-w-0 flex-1 flex-col items-center gap-1 overflow-hidden rounded-card border-2 border-line bg-surface px-2 pb-3 pt-4">
      <motion.div
        className="absolute inset-x-0 bottom-0 h-full origin-bottom" style={{ background: side.color, opacity: 0.24 }}
        initial={{ scaleY: calm ? level / 100 : 0 }} animate={{ scaleY: level / 100 }} transition={{ duration: calm ? 0 : FILL_MS / 1000, ease: 'easeOut' }}
      />
      {top && !calm && Array.from({ length: particleBudget(6) }, (_, i) => (
        <motion.span
          key={i} className="absolute size-2.5 rounded-pill" style={{ background: side.color, left: `${14 + i * 14}%`, top: '30%' }} aria-hidden="true"
          initial={{ y: 0, opacity: 0 }} animate={{ y: [0, -46 - (i % 3) * 14, 26], opacity: [0, 1, 0] }} transition={{ delay: 0.75 + i * 0.04, duration: 0.7 }}
        />
      ))}
      <div className="relative"><OtterAvatar look={side.otter} size={84} mood={top ? 'excited' : 'happy'} /></div>
      <p className="relative max-w-full truncate font-extrabold">{side.name}</p>
      {result ? (
        <>
          <p className="relative font-display text-5xl nums">{n}</p>
          <p className="relative min-h-10 text-balance text-center text-sm font-bold text-ink-2">{result.line}</p>
          {!!result.again && <p className="relative rounded-pill bg-warn-soft px-2 text-xs font-bold text-warn">{COPY.live.startedOver}</p>}
        </>
      ) : <p className="relative flex min-h-22 items-center text-center text-sm font-bold text-ink-2">{COPY.live.pending}</p>}
      <ComfortChip level={side.comfort} className="relative mt-auto" />
    </div>
  );
}

export interface SplitResultProps {
  splash: SplashId;
  me: Side; them: Side;
  mine: SideResult; theirs: SideResult | undefined;
  outcome: RoundOutcome;
  ribbon: string;
  /** Under the ribbon: pips, Pebble's remark, buttons. */
  children?: ReactNode;
}

export function SplitResult({ splash, me, them, mine, theirs, outcome, ribbon, children }: SplitResultProps) {
  const calm = useCalmEffects();
  useEffect(() => {
    sfx.play(outcome === 'a' ? 'success' : 'splash', { volume: 0.6, delay: 0.5 });
  }, [outcome]);
  return (
    <div className="mx-auto flex h-full w-full max-w-lg flex-col gap-3 overflow-y-auto p-4" data-testid="sd-split" data-outcome={outcome}>
      <p className="text-center font-display text-xl"><span aria-hidden="true">{CARDS[splash].icon}</span> {CARDS[splash].title}</p>
      <div className="flex min-h-72 flex-1 gap-3" aria-hidden="true">
        <Column side={me} result={mine} top={outcome !== 'b'} calm={calm} />
        <Column side={them} result={theirs} top={outcome !== 'a'} calm={calm} />
      </div>
      <motion.p
        className="rounded-control bg-tone px-4 py-2.5 text-center font-display text-xl text-tone-ink shadow-card" data-testid="sd-ribbon"
        initial={calm ? { opacity: 0 } : { scaleX: 0.2, opacity: 0 }} animate={{ scaleX: 1, opacity: 1 }} transition={{ delay: calm ? 0 : 0.7, type: 'spring', stiffness: 320, damping: 22 }}
      >
        {ribbon}
      </motion.p>
      <p className="sr-only" role="status">{theirs ? fill(COPY.results.announce, { a: mine.points, b: theirs.points, name: them.name, line: ribbon }) : ribbon}</p>
      {children}
    </div>
  );
}

export interface SeriesRow { splash: SplashId; a?: number; b?: number; outcome?: RoundOutcome }

/** Icon, title and both points for every splash of a series. */
export function SeriesTable({ rows, me, them }: { rows: readonly SeriesRow[]; me: Side; them: Side }) {
  return (
    <table className="w-full table-fixed border-separate border-spacing-y-1 text-left" data-testid="sd-table">
      <caption className="sr-only">{COPY.live.table}</caption>
      <thead><tr className="text-xs font-extrabold text-ink-2"><th scope="col" className="w-1/2 font-extrabold">{COPY.live.table}</th><th scope="col" className="truncate text-right font-extrabold">{me.name}</th><th scope="col" className="truncate pr-2 text-right font-extrabold">{them.name}</th></tr></thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={i} className="bg-surface-2">
            <th scope="row" className="truncate rounded-l-control py-1.5 pl-3 text-sm font-bold"><span aria-hidden="true">{CARDS[row.splash].icon}</span> {CARDS[row.splash].title}</th>
            <td className={cx('text-right nums', row.outcome === 'a' ? 'font-extrabold text-tone' : 'text-ink-2')}>{row.outcome === 'a' && <span aria-label="takes it">✓ </span>}{row.a ?? '–'}</td>
            <td className={cx('rounded-r-control pr-3 text-right nums', row.outcome === 'b' ? 'font-extrabold text-tone' : 'text-ink-2')}>{row.outcome === 'b' && <span aria-label="takes it">✓ </span>}{row.b ?? '–'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function KelpBow() {
  return <svg viewBox="0 0 60 36" className="absolute -bottom-1 left-1/2 w-12 -translate-x-1/2" aria-hidden="true"><path d="M30 18C10-2 2 6 6 18s6 18 24 0Zm0 0C50-2 58 6 54 18s-6 18-24 0Z" fill="#5f8d2b" stroke="#2f4c12" strokeWidth="3" /><circle cx="30" cy="18" r="7" fill="#86b34a" stroke="#2f4c12" strokeWidth="3" /></svg>;
}

export interface SeriesCardProps {
  me: Side; them: Side; a: number; b: number; line: string; rows: readonly SeriesRow[]; pips?: ReactNode; children: ReactNode;
}

export function SeriesCard({ me, them, a, b, line, rows, pips, children }: SeriesCardProps) {
  const calm = useCalmEffects();
  const lean = (dir: 1 | -1) => (calm ? {} : { x: [dir * -30, dir * 10, 0], rotate: [0, dir * 8, 0] });
  return (
    <div className="mx-auto flex h-full w-full max-w-lg flex-col gap-3 overflow-y-auto p-4 pb-safe-4" data-testid="sd-series" data-a={a} data-b={b}>
      <div className="flex items-end justify-center gap-2 pt-2">
        <motion.div className="relative" initial={false} animate={lean(1)} transition={{ duration: 0.6 }}><OtterAvatar look={me.otter} size={104} mood={a >= b ? 'excited' : 'happy'} title={me.name} />{a > b && <KelpBow />}</motion.div>
        <motion.div className="relative" initial={false} animate={lean(-1)} transition={{ duration: 0.6 }}><OtterAvatar look={them.otter} size={104} mood={b >= a ? 'excited' : 'happy'} title={them.name} />{b > a && <KelpBow />}</motion.div>
      </div>
      {pips ?? <p className="text-center font-display text-4xl nums">{a}<span className="px-2 text-ink-3">–</span>{b}</p>}
      <p className="text-balance text-center font-display text-2xl" role="status" data-testid="sd-series-line">{line}</p>
      <SeriesTable rows={rows} me={me} them={them} />
      <div className="mt-auto flex flex-col gap-2 pt-1">{children}</div>
    </div>
  );
}
