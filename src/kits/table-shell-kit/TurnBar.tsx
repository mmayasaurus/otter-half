// Whose turn it is, the score, and the one or two things I can do about it (spec 4.10).
import { useEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { PawPrint, RotateCcw, Undo2 } from 'lucide-react';
import { otherSeat, useComfort } from '@/kits/table-core-kit';
import type { Seat, TableSession } from '@/kits/table-core-kit';
import { Button, IconButton, Skeleton, cx } from '@/core/ui';
import { clip } from './copy';
import { SideFace } from './small/SideFace';
import type { BarAction, UndoChip } from './types';
import './shell.css';

const NAME_MAX = 12;
/** Longer lines are set smaller, so the row keeps its 44 px at 360 px width. */
const LONG_STATUS = 44;
const TAG_MS = 2500;
const LIVE_UNDO_MS = 3000;

export interface TurnBarProps {
  session: TableSession<any, any, any>;
  scores?: [ReactNode, ReactNode];
  primary?: Omit<BarAction, 'loading' | 'note'>;
  secondary?: Omit<BarAction, 'loading' | 'note'>;
  /** The line between the two sides; '' draws a skeleton. Left out: "Your go" or "Sam's go". */
  status?: string;
  undoChip?: UndoChip | null;
  primaryLoading?: boolean;
  primaryNote?: string;
  onReplay?(): void;
  /** Default: the member's own comfort setting. */
  leftHanded?: boolean;
  /** Whose go the board shows; default `session.toMove`. */
  toMove?: Seat | 'both' | null;
  /** Keep the button row's height while it is empty, so the board above never moves. */
  steady?: boolean;
  /** A new match: a shell flips once and lands on whoever starts. */
  intro?: boolean;
}

export function TurnBar(p: TurnBarProps): ReactElement {
  const { session, primary, secondary, undoChip } = p;
  const [comfort] = useComfort();
  const left = p.leftHanded ?? comfort.leftHanded;
  const me = session.me;
  const other = otherSeat(me);
  const toMove = p.toMove === undefined ? session.toMove : p.toMove;
  const scores: [ReactNode, ReactNode] | undefined = p.scores ?? session.scores;
  const status = p.status ?? (session.phase === 'loading' ? '' : session.myTurn ? 'Your go' : `${session.seats[other].name}'s go`);
  const turnOf = (seat: Seat): boolean => toMove === seat || toMove === 'both';
  const buttons = primary || secondary || undoChip;
  const note = p.primaryNote;
  return (
    <div className="bg-surface shadow-[inset_0_1px_0_var(--oh-line)]">
      <div className="grid min-h-11 grid-cols-[fit-content(6.75rem)_minmax(0,1fr)_fit-content(6.75rem)] items-center gap-1.5 px-3 py-0.5">
        <Side session={session} seat={me} active={turnOf(me)} score={scores?.[me]} />
        <div className="flex min-w-0 items-center justify-center gap-0.5">
          {p.intro && <StartShell />}
          {status === '' ? (
            <Skeleton variant="text" width={110} />
          ) : (
            <p className={cx('min-w-0 text-center font-semibold text-balance break-words', status.length > LONG_STATUS ? 'line-clamp-3 text-xs leading-[1.1]' : 'text-[13px] leading-tight')} data-status>{status}</p>
          )}
          {p.onReplay && <IconButton label="Watch that again" icon={RotateCcw} size="sm" onClick={p.onReplay} />}
        </div>
        <Side session={session} seat={other} active={turnOf(other)} score={scores?.[other]} end />
      </div>
      {(buttons || p.steady) && (
        <div className={cx('flex h-13 items-start gap-2 px-3', left && 'flex-row-reverse')}>
          {secondary && (
            <Button variant="secondary" className="h-12 min-w-0 flex-1" disabled={secondary.disabled} onClick={secondary.onPress}>{secondary.label}</Button>
          )}
          {!secondary && undoChip && <UndoChipButton chip={undoChip} wide={!primary} />}
          {primary && (
            <div className={cx('min-w-0', secondary || undoChip ? 'flex-2' : 'flex-1')}>
              <Button
                key={primary.disabled ? 'rest' : 'ready'} block className={cx('h-12', !primary.disabled && 'ts-grow')} disabled={primary.disabled} loading={p.primaryLoading}
                onClick={primary.onPress}
              >
                {note ? <span className="flex flex-col leading-tight"><span>{primary.label}</span><span className="text-xs font-semibold">{note}</span></span> : primary.label}
              </Button>
            </div>
          )}
        </div>
      )}
      <div className="pb-safe" />
    </div>
  );
}

function Side({ session, seat, active, score, end }: { session: TurnBarProps['session']; seat: Seat; active: boolean; score: ReactNode; end?: boolean }): ReactElement {
  const info = session.seats[seat];
  const [tag, setTag] = useState(false);
  useEffect(() => {
    if (!tag) return;
    const timer = setTimeout(() => setTag(false), TAG_MS);
    return () => clearTimeout(timer);
  }, [tag]);
  const partner = !info.isMe && info.who !== 'tide' && info.who !== 'us';
  const here = partner && session.partnerHere;
  const mood = session.phase === 'over' ? 'happy' : active ? 'calm' : 'happy';
  const face = (
    <span className={cx('flex rounded-pill', active && 'ring-2 ring-tone ring-offset-2 ring-offset-surface')}>
      <span className={cx('flex transition-transform', !active && session.ghost !== null && info.isMe && 'ts-lean')}>
        <SideFace seat={info} size={32} mood={mood} here={here} thinking={active && info.who === 'tide'} level={session.botLevel} />
      </span>
    </span>
  );
  return (
    <div className={cx('relative flex min-w-0 items-center gap-2', end ? 'ts-seat-r flex-row-reverse text-right' : 'ts-seat-l')} data-side={end ? 'other' : 'me'} data-active={active}>
      {partner ? (
        <button type="button" className="relative shrink-0 rounded-pill after:absolute after:-inset-1.5" aria-label={here ? `${info.name}, here now` : info.name} onClick={() => setTag(true)}>
          {face}
        </button>
      ) : (
        <span className="shrink-0">{face}</span>
      )}
      <span className="min-w-0 flex-1 leading-tight">
        <span className={cx('flex items-center gap-0.5 text-xs font-semibold', end && 'justify-end')}>
          {active && <PawPrint size={12} strokeWidth={2.6} aria-label="To move" className="ts-hop shrink-0 text-tone" />}
          <span className="truncate">{clip(info.name, NAME_MAX)}</span>
        </span>
        {score !== undefined && <span className={cx('nums block truncate font-display leading-tight font-bold', String(score).length > 5 ? 'text-sm' : 'text-lg')} data-score>{score}</span>}
      </span>
      {tag && (
        <span role="status" className={cx('ts-fade absolute -top-9 z-10 rounded-pill bg-ink px-3 py-1 text-xs font-semibold whitespace-nowrap text-bg', end ? 'right-0' : 'left-0')}>
          {here ? `${info.name} · here now` : info.name}
        </span>
      )}
    </div>
  );
}

function UndoChipButton({ chip, wide }: { chip: UndoChip; wide: boolean }): ReactElement {
  // the ring starts from what was left when the chip appeared; later renders must not restart it
  const start = useRef(chip.msLeft);
  return (
    <button
      type="button" onClick={chip.onPress}
      className={cx('ts-fade inline-flex h-12 items-center justify-center gap-2 rounded-pill bg-accent-soft px-4 font-bold text-ink', wide ? 'mx-auto' : 'flex-1')}
    >
      <span className="relative flex size-7 items-center justify-center">
        <svg viewBox="0 0 28 28" className="absolute inset-0 -rotate-90" aria-hidden="true">
          <circle cx="14" cy="14" r="12" fill="none" className="stroke-line-strong" strokeWidth="2.5" />
          <circle
            cx="14" cy="14" r="12" fill="none" pathLength="100" strokeDasharray="100" strokeWidth="2.5" className="ts-ring stroke-accent"
            style={{ animationDuration: `${LIVE_UNDO_MS}ms`, animationDelay: `${start.current - LIVE_UNDO_MS}ms` }}
          />
        </svg>
        <Undo2 size={14} aria-hidden="true" />
      </span>
      Undo
    </button>
  );
}

function StartShell(): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" className="ts-flip pointer-events-none absolute">
      <path d="M12 21 9 20C3.5 17.400 1.500 10 4.700 6.200 6.300 3.300 9.500 2.600 12 2.600s5.700.7 7.300 3.600C22.500 10 20.500 17.400 15 20Z" className="fill-shell stroke-shell-ink" strokeWidth="1.4" />
      <path d="M12 19V5.500M10.400 18.600 6.800 8.200M13.600 18.600l3.600-10.400" className="stroke-shell-ink" strokeWidth="1.2" strokeLinecap="round" fill="none" opacity="0.6" />
    </svg>
  );
}
