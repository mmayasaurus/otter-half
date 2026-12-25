// The meeting place before a live board. The Live kit brings us together and counts down; from the moment the curtain
// lifts the round runs on each phone's own run document, because this clock never pauses.
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { LiveLobby, useLiveSession } from '@/core/live';
import { now, useMe, usePartner } from '@/core/sdk';
import { Card, PartnerGate, Screen } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { PuzzleShimmer, usePuzzle } from '@/kits/word-duo-kit';
import { PoolArt } from '../components/art';
import { Drained, Gate } from '../components/Gate';
import { BOARDS, ID, LOCAL } from '../config';
import { STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { boardOpts, setBoardKey, startRun } from '../hooks/boards';
import { writeLocal } from '../hooks/local';
import { useHere } from '../hooks/useHere';
import { useSetView } from '../hooks/useSets';
import { makeBoard } from '../logic/boards';
import type { BoardNo, BoardPayload, SetDoc } from '../logic/types';
import { nextBoard, playedAt, roundIdOf } from '../logic/views';

/** The partner's phone may leave the room a moment before mine does: a start that is this close stands. */
const COMMITTED_MS = 1500;

export function LiveRoom({ setId }: { setId: string }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { dict } = useDictionary();
  const { set, rows, loading } = useSetView(setId);
  const n = set ? nextBoard(set, me.id) : null;
  const row = rows.find((r) => r.n === n);
  // Nothing to be ready for: all played, already running, or the partner's ghost is waiting instead.
  const away = !set ? null : n === null || !row || set.status === 'banked' ? `/set/${setId}` : row.state === 'playing' || playedAt(set, partner?.id ?? null, n) !== null ? `/set/${setId}/b/${n}` : null;
  useEffect(() => {
    if (away) nav.go(away, { replace: true });
  }, [away]); // eslint-disable-line react-hooks/exhaustive-deps
  const handle = usePuzzle<BoardPayload>(ID, setBoardKey(setId, n ?? 1), (seed) => makeBoard(dict!, seed, set!.board), { ...boardOpts('set', dict), enabled: dict !== null && set !== undefined && n !== null });
  return (
    <Screen title={set?.name ?? 'Tidepool'} subtitle={set && n ? `Live · pool ${n} of ${set.length}` : 'Live'} back={() => nav.go(`/set/${setId}`)}>
      <PartnerGate>
        {!set ? (loading ? <PuzzleShimmer /> : <Drained />) : n !== null && !away && (
          <Gate handle={handle}>{(_, board) => board && <Room key={n} setId={setId} n={n} set={set} board={board} />}</Gate>
        )}
      </PartnerGate>
    </Screen>
  );
}

function Room({ setId, n, set, board }: { setId: string; n: BoardNo; set: SetDoc; board: BoardPayload }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const round = roundIdOf(setId, n);
  useHere('live', setId);
  const session = useLiveSession<Record<string, never>>({ feature: ID, sessionId: round, init: {}, countdownMs: 4000, onDrop: 'end' });
  const { startAt, phase, solo } = session;
  const timer = useRef<{ at: number; id: ReturnType<typeof setTimeout> } | null>(null);
  const gone = useRef(false);

  useEffect(() => {
    const planned = timer.current;
    const counting = (phase === 'countdown' || phase === 'playing') && startAt !== null && !solo;
    if (counting && planned?.at !== startAt) {
      if (planned) clearTimeout(planned.id);
      timer.current = {
        at: startAt,
        id: setTimeout(() => {
          if (gone.current) return;
          gone.current = true;
          void writeLocal(LOCAL.draft(round), { words: [], unknown: [], turns: 0 });
          void startRun({ setId, n, set, me, partner }, 'live', startAt, board.seconds);
          nav.go(`/set/${setId}/b/${n}`, { replace: true });
        }, Math.max(0, startAt - now())),
      };
    } else if (!counting && planned && planned.at - now() > COMMITTED_MS) {
      clearTimeout(planned.id);
      timer.current = null;
    }
  }, [phase, startAt, solo]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current.id);
  }, []);

  return (
    <LiveLobby
      session={session} title="Tidepool" soloLabel="Play it now and leave a ghost" onSolo={() => nav.go(`/set/${setId}/b/${n}`, { replace: true })}
      inviteTitle={`${me.name} is waiting at the Tidepool`} inviteBody={`${set.name} · ${STYLE_LABEL[set.style]}. Hop in when you can.`} invitePath={`/live/${setId}`}
    >
      <Card className="text-center">
        <PoolArt className="mx-auto w-36" />
        <p className="mt-2 font-bold">{BOARDS[set.board].label} · {STYLE_LABEL[set.style]}</p>
        <p className="text-ink-2">{BOARDS[set.board].blurb}</p>
        <p className="text-ink-2 text-balance">{STYLE_BLURB[set.style]}</p>
        <p className="mt-2 text-sm text-ink-2">The clock doesn't pause once it starts, for either of you.</p>
      </Card>
    </LiveLobby>
  );
}
