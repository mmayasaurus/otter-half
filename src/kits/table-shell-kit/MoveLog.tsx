// Every commit of a match, oldest first (spec 4.14). Read when the sheet opens, never on each commit.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { Avatar, Button, Skeleton } from '@/core/ui';
import { REACTIONS } from '@/kits/table-core-kit';
import type { TableEvent, TableSession, TurnRecord } from '@/kits/table-core-kit';
import { STATES } from './copy';
import { SheetOrInline } from './small/SheetOrInline';
import { memberOf } from './small/SideFace';
import { TideMark } from './small/TideMark';

const PAGE = 60;

export interface MoveLogProps {
  session: TableSession<any, any, any>;
  describe(e: TableEvent): string;
  open?: boolean;
  onClose?(): void;
}

export function MoveLog({ session, describe, open, onClose }: MoveLogProps): ReactElement {
  return (
    <SheetOrInline open={open} onClose={onClose} title="Move log" size="half">
      <Rows session={session} describe={describe} follow={open !== undefined} />
    </SheetOrInline>
  );
}

function Rows({ session, describe, follow }: Pick<MoveLogProps, 'session' | 'describe'> & { follow: boolean }): ReactElement {
  const [turns, setTurns] = useState<TurnRecord<any, any>[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [pages, setPages] = useState(1);
  const [attempt, setAttempt] = useState(0);
  const end = useRef<HTMLDivElement>(null);
  const read = useRef(session);
  read.current = session;

  useEffect(() => {
    let live = true;
    read.current.history().then(
      (all) => {
        if (!live) return;
        setFailed(false);
        setTurns(all);
      },
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [session.matchId, session.commitNo, session.view, attempt]);
  const loaded = turns !== null;
  useLayoutEffect(() => {
    if (loaded && follow) end.current?.scrollIntoView({ block: 'end' });
  }, [loaded, follow]);

  if (failed && !turns) {
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-ink-2">The log needs a connection just now.</p>
        <Button size="sm" variant="secondary" onClick={() => setAttempt((n) => n + 1)}>Try again</Button>
      </div>
    );
  }
  if (!turns) return <div className="flex flex-col gap-3">{[0, 1, 2].map((i) => <Skeleton key={i} height={44} />)}</div>;
  if (!turns.length) return <p className="py-4 text-ink-2">{session.commitNo > 0 && session.phase === 'over' ? STATES.historyGone : STATES.historyEmpty}</p>;
  const from = Math.max(0, turns.length - pages * PAGE);
  return (
    <>
      {from > 0 && <Button variant="ghost" block onClick={() => setPages((n) => n + 1)}>Show earlier</Button>}
      <ol className="flex flex-col divide-y divide-line">
        {turns.slice(from).map((t) => {
          const seat = session.seats[t.seat];
          const who = session.seats.find((s) => s.who === t.by) ?? seat;
          const lines = t.events.map(describe).filter(Boolean);
          const marks = Object.values(t.reactions ?? {});
          return (
            <li key={t.n} className="flex gap-3 py-2.5" data-turn={t.n}>
              {t.by === 'tide' ? <TideMark size={32} /> : <Avatar member={memberOf(who)} size={32} decorative />}
              <div className="min-w-0 flex-1">
                {lines.map((line, i) => <p key={i} className="break-words">{line}</p>)}
                {t.auto && <p className="text-xs text-ink-2">Played by the table: the only move.</p>}
                {t.note && <p className="mt-1 rounded-control bg-accent-soft px-2.5 py-1.5 text-sm break-words">“{t.note}”</p>}
              </div>
              {marks.map((r, i) => {
                const known = REACTIONS.find((x) => x.id === r);
                return known && <span key={i} role="img" aria-label={known.label}>{known.emoji}</span>;
              })}
            </li>
          );
        })}
      </ol>
      <div ref={end} />
    </>
  );
}
