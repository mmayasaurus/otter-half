// A shared rack: the curtain, ninety seconds, and sealing it. The clock lives in my run document and never stops.
import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { now, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, PartnerGate, Screen } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, useGhost, usePuzzle } from '@/kits/word-duo-kit';
import { GhostRow, LiveChip, PaceChip, Vanishing } from '../components/Chips';
import { Curtain } from '../components/Curtain';
import { Knot, Letters, Vanished, Words } from '../components/Gate';
import { PlayMenu } from '../components/Options';
import { RackGame, type RackControl, type RackEnd, type RackGameProps } from '../components/RackGame';
import { COUNTDOWN_MS, ID, SETTING } from '../config';
import { fill, PLAY, STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { puzzleOpts, type RoundRef } from '../hooks/rounds';
import { useHalf, type Settled } from '../hooks/useHalf';
import { useLiveTicks } from '../hooks/useLiveTicks';
import { useRoundView } from '../hooks/useRounds';
import { makeRackPayload } from '../logic/rack';
import { buildEntry, buildGhost, EMPTY_HAUL, readHaul } from '../logic/round';
import type { FlotsamEntry, Haul, RackPayload, RoundDoc, RunDoc } from '../logic/types';
import { playedAt, rackKey, resultPath, type RowState } from '../logic/views';

export function RackPlay({ roundId }: { roundId: string }) {
  const nav = useNav();
  const me = useMe();
  const { round, run, state, loading } = useRoundView(roundId);
  const control = useRef<RackControl>(null);
  const keptAsSolo = round !== undefined && state === 'banked' && playedAt(round, me.id) === null;
  const done = round !== undefined && !keptAsSolo && (state === 'sealed' || state === 'reveal-ready' || state === 'revealed' || state === 'banked');
  useEffect(() => {
    if (done && round) nav.go(resultPath(roundId, round), { replace: true });
  }, [done]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Screen
      title={round?.name ?? 'Flotsam'} subtitle={round?.style ? STYLE_LABEL[round.style] : undefined} back={() => nav.go('/')}
      actions={<PlayMenu onDone={state === 'playing' ? () => void control.current?.stop() : undefined} />}
    >
      <PartnerGate>
        {!round || !state ? (loading ? <PuzzleShimmer /> : <Vanished />)
          : keptAsSolo ? <KeptAsSolo round={round} />
            : done ? <PuzzleShimmer />
              : <Words>{(dict) => <Rack dict={dict} roundId={roundId} round={round} run={run} state={state} control={control} />}</Words>}
      </PartnerGate>
    </Screen>
  );
}

export function KeptAsSolo({ round }: { round: RoundDoc }) {
  const nav = useNav();
  const partner = usePartner();
  return (
    <EmptyState
      icon="🪣" title={`${round.bankedBy === partner?.id && partner ? partner.name : 'Somebody'} kept this one as a solo run`} body="It had been waiting for a while. There is always another tide."
      action={<Button onClick={() => nav.go('/', { replace: true })}>Back to the shore</Button>}
    />
  );
}

interface RackProps {
  dict: Dictionary;
  roundId: string;
  round: RoundDoc;
  run: RunDoc | undefined;
  state: RowState;
  control: RefObject<RackControl | null>;
}

function Rack(props: RackProps) {
  const { dict, roundId } = props;
  const handle = usePuzzle<RackPayload>(ID, rackKey(roundId), (seed) => makeRackPayload(dict, seed), puzzleOpts(dict));
  return <Letters handle={handle}>{(rack) => <Loaded {...props} rack={rack} />}</Letters>;
}

function Loaded({ dict, roundId, round, run, state, control, rack }: RackProps & { rack: RackPayload }) {
  const me = useMe();
  const partner = usePartner();
  const ghost = useGhost(ID, roundId, 'partner');
  const ref = useMemo<RoundRef>(() => ({ roundId, round, me, partner }), [roundId, round, me, partner]);
  const settle = (haul: Haul, startedAt: number, endedAt: number, endedBy: FlotsamEntry['endedBy']): Settled<FlotsamEntry> => ({
    entry: buildEntry(haul, { startedAt, endedAt, endedBy, dictVersion: dict.version }),
    ghost: buildGhost(haul, me.id, endedAt - startedAt),
  });
  const half = useHalf<FlotsamEntry, Haul>({ ref, run, read: readHaul, settle: (haul, r) => settle(haul, r.startedAt, r.endsAt, 'recovered') });

  if (half.phase === 'failed') return <Knot onRetry={half.retry} />;
  if (half.phase === 'loading') return <PuzzleShimmer />;
  if (half.phase === 'before' || !run) {
    return <Before rack={rack} round={round} roundId={roundId} state={state} onStart={() => half.begin('ghost', now() + COUNTDOWN_MS, rack.seconds, EMPTY_HAUL)} />;
  }
  if (half.phase === 'lost') {
    return (
      <EmptyState
        icon="⏳" title="Your clock on this rack has run out" body="Seal it with what was saved (0 words)?"
        action={<Button onClick={() => half.close(settle(EMPTY_HAUL, run.startedAt, run.endsAt, 'recovered'))}>Seal it</Button>}
      />
    );
  }

  // Only a ghost that was there when I tapped Start races me; otherwise I set the pace to the end.
  const theirs = playedAt(round, partner?.id ?? null);
  const racing = run.way === 'ghost' && ghost && theirs !== null && theirs <= run.startedAt ? ghost : null;
  const game: RackGameProps = {
    dict, rack, startedAt: run.startedAt, endsAt: run.endsAt, initial: half.draft ?? EMPTY_HAUL, versus: true, control,
    onHaul: half.keep,
    onEnd: ({ haul, endedAt, endedBy }: RackEnd) => void half.seal(settle(haul, run.startedAt, endedAt, endedBy)),
  };
  if (run.way === 'live') return <LiveRack {...game} roundId={roundId} partnerDone={theirs !== null} />;
  return (
    <RackGame
      {...game} chip={racing ? undefined : () => <PaceChip />}
      extra={racing ? (haul) => <GhostRow run={racing} startedAt={run.startedAt} seconds={rack.seconds} raw={haul.raw} /> : undefined}
    />
  );
}

function LiveRack({ roundId, partnerDone, ...game }: RackGameProps & { roundId: string; partnerDone: boolean }) {
  const { theirs, send } = useLiveTicks(roundId);
  const say = (h: Haul): void => send({ raw: h.raw, count: h.words.length, caught: h.catchAt !== null });
  useEffect(() => {
    if (game.initial.raw > 0) say(game.initial); // back after a reload
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <RackGame
      {...game} chip={() => <LiveChip tick={theirs} done={partnerDone} />} extra={() => <Vanishing done={partnerDone} />}
      onHaul={(h) => {
        game.onHaul(h);
        say(h);
      }}
    />
  );
}

function Before({ rack, round, roundId, state, onStart }: { rack: RackPayload; round: RoundDoc; roundId: string; state: RowState; onStart(): void }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const [told, setTold] = useMySetting(SETTING.toldGhost, false);
  const style = round.style ?? 'clash';
  const ghost = state === 'ghost-waiting';
  const tease = round.challenge && round.challenge.by !== me.id ? round.challenge.tease : null;
  return (
    <Curtain
      title={ghost ? fill(PLAY.ghostWaiting, { partner: partner?.name ?? 'Your partner' }) : PLAY.pace}
      lines={[...(tease ? [<b key="t" className="text-ink">“{tease}”</b>] : []), <b key="s">{rack.seconds} seconds · {STYLE_LABEL[style]}</b>, STYLE_BLURB[style]]}
      note={ghost && !told ? (style === 'clash' ? PLAY.rawClash : PLAY.rawEcho) : undefined}
      onStart={() => {
        if (ghost && !told) void setTold(true);
        onStart();
      }}
    >
      {round.way === 'live' && !ghost && <Button variant="ghost" onClick={() => nav.go(`/live/${roundId}`, { replace: true })}>Play it live instead</Button>}
    </Curtain>
  );
}
