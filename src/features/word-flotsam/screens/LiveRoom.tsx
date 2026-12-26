// The meeting place before a live rack. The Live kit brings us together and counts down; from the moment the letters
// turn over the round runs on each phone's own run document, because this clock never pauses.
import { useEffect, useRef } from 'react';
import { useNav } from '@/core/nav';
import { LiveLobby, useLiveSession } from '@/core/live';
import { now, useMe, usePartner } from '@/core/sdk';
import { Card, PartnerGate, Screen } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, usePuzzle } from '@/kits/word-duo-kit';
import { FaceDown } from '../components/Curtain';
import { Letters, Vanished, Words } from '../components/Gate';
import { ID, LOCAL } from '../config';
import { PLAY, STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { puzzleOpts, startRun } from '../hooks/rounds';
import { writeLocal } from '../hooks/local';
import { useRoundView } from '../hooks/useRounds';
import { useWaitingHere } from '../hooks/useWaiting';
import { makeRackPayload } from '../logic/rack';
import { EMPTY_HAUL } from '../logic/round';
import type { RackPayload, RoundDoc } from '../logic/types';
import { playPath, rackKey } from '../logic/views';

/** The partner's phone may leave the room a moment before mine does: a start that is this close stands. */
const COMMITTED_MS = 1500;

export function LiveRoom({ roundId }: { roundId: string }) {
  const nav = useNav();
  const { round, state, loading } = useRoundView(roundId);
  // Nothing to be ready for: already running or played, or the partner's ghost is waiting instead.
  const away = round !== undefined && (round.kind === 'untangle' || state !== 'fresh');
  useEffect(() => {
    if (away && round) nav.go(playPath(roundId, round), { replace: true });
  }, [away]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen title={round?.name ?? 'Flotsam'} subtitle={round?.style ? `Live · ${STYLE_LABEL[round.style]}` : 'Live'} back={() => nav.go('/')}>
      <PartnerGate>
        {!round ? (loading ? <PuzzleShimmer /> : <Vanished />) : !away && <Words>{(dict) => <Waiting dict={dict} roundId={roundId} round={round} />}</Words>}
      </PartnerGate>
    </Screen>
  );
}

function Waiting({ dict, roundId, round }: { dict: Dictionary; roundId: string; round: RoundDoc }) {
  const handle = usePuzzle<RackPayload>(ID, rackKey(roundId), (seed) => makeRackPayload(dict, seed), puzzleOpts(dict));
  return <Letters handle={handle}>{(rack) => <Room roundId={roundId} round={round} rack={rack} />}</Letters>;
}

function Room({ roundId, round, rack }: { roundId: string; round: RoundDoc; rack: RackPayload }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  useWaitingHere(roundId);
  const session = useLiveSession<Record<string, never>>({ feature: ID, sessionId: roundId, init: {}, countdownMs: 4000, onDrop: 'end' });
  const { startAt, phase, solo } = session;
  const timer = useRef<{ at: number; id: ReturnType<typeof setTimeout> } | null>(null);
  const gone = useRef(false);
  const style = round.style ?? 'clash';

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
          void writeLocal(LOCAL.draft(roundId), EMPTY_HAUL);
          void startRun({ roundId, me }, 'live', startAt, rack.seconds);
          nav.go(playPath(roundId, round), { replace: true });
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
      session={session} title="Flotsam" soloLabel="Play it now and leave a ghost" onSolo={() => nav.go(playPath(roundId, round), { replace: true })}
      inviteTitle={`${me.name} is waiting on the tideline`} inviteBody={`${round.name} · ${STYLE_LABEL[style]}. Hop in when you can.`} invitePath={`/live/${roundId}`}
    >
      <Card className="overflow-hidden text-center">
        <FaceDown />
        <p className="mt-2 font-bold">{rack.seconds} seconds · {STYLE_LABEL[style]}</p>
        <p className="text-ink-2 text-balance">{STYLE_BLURB[style]}</p>
        <p className="mt-2 text-sm text-ink-2">You see {partner?.name ?? 'each other'}'s points, never the words. {PLAY.noPause}</p>
      </Card>
    </LiveLobby>
  );
}
