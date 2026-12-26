// A versus board: curtain, count-in, the round, and sealing it. The clock lives in my run document and never stops.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMySetting } from '@/core/services';
import { now, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, EmptyState, PartnerGate, Screen } from '@/core/ui';
import { useDictionary, useLexicon, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, useGhost, usePuzzle, useSealedRound } from '@/kits/word-duo-kit';
import { TraceGrid } from '@/kits/word-play-kit';
import { Kelp } from '../components/art';
import { GhostRow, LiveChip, PaceChip } from '../components/Chips';
import { Drained, Gate } from '../components/Gate';
import { Options } from '../components/Options';
import { askedOf, Round, type RoundEnd } from '../components/Round';
import { BOARDS, COUNT_IN_MS, GRACE_MS, ID, LOCAL, SETTING } from '../config';
import { STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { boardOpts, sealRun, setBoardKey, startRun, type BoardRef } from '../hooks/boards';
import { readLocal, writeLocal } from '../hooks/local';
import { useArrive } from '../hooks/useArrive';
import { useHere } from '../hooks/useHere';
import { useLiveTicks } from '../hooks/useLiveTicks';
import { useSetView } from '../hooks/useSets';
import { useSettled } from '../hooks/useSettled';
import { makeBoard } from '../logic/boards';
import { EMPTY_TALLY, readDraft, tallyOf, type Draft } from '../logic/round';
import type { BoardNo, BoardPayload, RunDoc, SetDoc, TidepoolEntry } from '../logic/types';
import { playedAt, roundIdOf, type BoardRow } from '../logic/views';

const NO_DRAFT: Draft = { words: [], unknown: [], turns: 0 };

export function Pips({ rows, at }: { rows: readonly BoardRow[]; at: number }) {
  if (rows.length < 2) return null;
  return (
    <span className="inline-flex gap-1" role="img" aria-label={`Pool ${at} of ${rows.length}`}>
      {rows.map((r) => <span key={r.n} className={`h-2.5 w-2.5 rounded-pill border-2 border-ink-2 ${r.n === at ? 'bg-ink-2' : ''}`} />)}
    </span>
  );
}

export function Play({ setId, n }: { setId: string; n: BoardNo }) {
  const nav = useNav();
  const { set, rows, runOf, loading } = useSetView(setId);
  const row = rows.find((r) => r.n === n);
  const locked = useSettled(row?.state === 'locked');
  const target = locked ? `/set/${setId}` : row?.state === 'sealed' || row?.state === 'revealed' ? `/set/${setId}/b/${n}/result` : null;
  useEffect(() => {
    if (target) nav.go(target, { replace: true });
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen title={set?.name ?? 'Tidepool'} subtitle={set ? <span className="flex items-center gap-2">{STYLE_LABEL[set.style]} <Pips rows={rows} at={n} /></span> : undefined} back={() => nav.go(`/set/${setId}`)} actions={<Options />}>
      <PartnerGate>
        {!set || !row ? (loading ? <PuzzleShimmer /> : <Drained />) : target ? null : row.state === 'locked' ? <PuzzleShimmer /> : <Board setId={setId} n={n} set={set} row={row} run={runOf(n)} />}
      </PartnerGate>
    </Screen>
  );
}

function Board({ setId, n, set, row, run }: { setId: string; n: BoardNo; set: SetDoc; row: BoardRow; run?: RunDoc }) {
  const { dict } = useDictionary();
  const handle = usePuzzle<BoardPayload>(ID, setBoardKey(setId, n), (seed) => makeBoard(dict!, seed, set.board), { ...boardOpts('set', dict), enabled: dict !== null });
  return <Gate handle={handle}>{(d, board) => board && <Loaded dict={d} board={board} setId={setId} n={n} set={set} row={row} run={run} />}</Gate>;
}

interface LoadedProps {
  dict: Dictionary;
  board: BoardPayload;
  setId: string;
  n: BoardNo;
  set: SetDoc;
  row: BoardRow;
  run?: RunDoc;
}

function Loaded({ dict, board, setId, n, set, row, run }: LoadedProps) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const { entries } = useLexicon();
  const round = roundIdOf(setId, n);
  useHere('play', round);
  const { round: sealed, submit } = useSealedRound<TidepoolEntry>(ID, round, { notify: false });
  const ghost = useGhost(ID, round, 'partner');
  const [draft, setDraft] = useState<Draft | null | undefined>(undefined);
  const [failed, setFailed] = useState<RoundEnd | null>(null);
  const [begun, setBegun] = useState(false);
  useEffect(() => {
    let live = true;
    void readLocal(LOCAL.draft(round)).then((v) => live && setDraft(readDraft(v)));
    return () => {
      live = false;
    };
  }, [round]);

  const ref = useMemo<BoardRef>(() => ({ setId, n, set, me, partner }), [setId, n, set, me, partner]);
  const startedAt = run?.startedAt ?? 0;
  const seal = useCallback(async (end: RoundEnd): Promise<void> => {
    setFailed(null);
    try {
      await sealRun(ref, submit, { ...end, startedAt, dictVersion: dict.version });
      arrive(`/set/${setId}/b/${n}/result`, { replace: true });
    } catch (err) {
      console.warn('word-tidepool: sealing failed', err);
      setFailed(end);
    }
  }, [ref, submit, startedAt, dict.version, arrive, setId, n]);

  // My other phone was quicker: its entry stands.
  const inTime = run !== undefined && draft !== undefined && !sealed.loading && !sealed.myDone && now() <= run.endsAt + GRACE_MS;
  useEffect(() => {
    if (inTime) setBegun(true); // from here on only the round itself ends it, however late its timer fires
  }, [inTime]);
  const doneElsewhere = sealed.myDone && !begun;
  useEffect(() => {
    if (doneElsewhere) nav.go(`/set/${setId}/b/${n}/result`, { replace: true });
  }, [doneElsewhere]); // eslint-disable-line react-hooks/exhaustive-deps

  // Time ran out while the app was closed: what was saved is sealed without a word.
  const overdue = run !== undefined && !begun && now() > run.endsAt + GRACE_MS;
  const saved = overdue && draft ? draft : null;
  useEffect(() => {
    if (!saved || !run || doneElsewhere || sealed.loading) return;
    void seal({ tally: tallyOf(saved.words), asked: askedOf(saved.unknown, entries, me.id), endedAt: run.endsAt, endedBy: 'recovered' });
  }, [saved !== null, sealed.loading, doneElsewhere]); // eslint-disable-line react-hooks/exhaustive-deps

  if (failed) {
    return (
      <EmptyState
        icon="🪢" title="The knot slipped" body="Your words are safe on this phone, but sealing them did not work."
        action={<Button onClick={() => void seal(failed)}>Seal it again</Button>}
      />
    );
  }
  if (draft === undefined || sealed.loading || doneElsewhere || saved) return <PuzzleShimmer />;

  const start = (): void => {
    const at = now() + COUNT_IN_MS;
    setBegun(true);
    setDraft(NO_DRAFT);
    void writeLocal(LOCAL.draft(round), NO_DRAFT);
    void startRun(ref, 'ghost', at, board.seconds);
  };

  if (!run) return <Before board={board} set={set} row={row} partnerName={partner?.name ?? 'Your partner'} onStart={start} />;
  if (overdue) {
    return (
      <EmptyState
        icon="⏳" title="Your clock on this pool has run out" body="Seal it with what was saved here (0 words)?"
        action={<Button onClick={() => void seal({ tally: EMPTY_TALLY, asked: [], endedAt: run.endsAt, endedBy: 'recovered' })}>Seal it</Button>}
      />
    );
  }

  // Only a ghost that was already there when I started races me; otherwise I set the pace to the end.
  const theirs = playedAt(set, partner?.id ?? null, n);
  const racing = run.way === 'ghost' && ghost && theirs !== null && theirs < run.startedAt ? ghost : null;
  const common = {
    dict, board, startedAt: run.startedAt, endsAt: run.endsAt, initial: draft ?? NO_DRAFT,
    onDraft: (d: Draft) => void writeLocal(LOCAL.draft(round), d),
    onEnd: (end: RoundEnd) => {
      setBegun(true);
      void seal(end);
    },
  };
  if (run.way === 'live') return <LiveRound {...common} round={round} partnerDone={theirs !== null} />;
  return (
    <Round
      {...common} chip={racing ? undefined : () => <PaceChip />}
      extra={racing ? (raw) => <GhostRow run={racing} startedAt={run.startedAt} seconds={board.seconds} raw={raw} /> : undefined}
    />
  );
}

function LiveRound({ round, partnerDone, ...props }: Omit<Parameters<typeof Round>[0], 'chip' | 'extra' | 'onTally'> & { round: string; partnerDone: boolean }) {
  const { theirs, send } = useLiveTicks(round);
  const { initial } = props;
  useEffect(() => {
    const t = tallyOf(initial.words);
    if (t.raw > 0) send(t.raw, t.words.length);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return <Round {...props} onTally={(t) => send(t.raw, t.words.length)} chip={() => <LiveChip raw={theirs.raw} count={theirs.count} done={partnerDone} />} />;
}

function Before({ board, set, row, partnerName, onStart }: { board: BoardPayload; set: SetDoc; row: BoardRow; partnerName: string; onStart(): void }) {
  const nav = useNav();
  const [told, setTold] = useMySetting(SETTING.toldGhost, false);
  return (
    <div className="mx-auto flex w-full max-w-md flex-col gap-4" data-testid="curtain">
      <div className="text-center">
        <h2 className="font-display text-2xl font-bold">{row.ghost ? `${partnerName}'s ghost is waiting` : 'You set the pace'}</h2>
        <p className="mt-1 text-ink-2">{BOARDS[board.kind].label} · {BOARDS[board.kind].blurb}</p>
        <p className="mt-1 text-ink-2 text-balance">{STYLE_BLURB[set.style]}</p>
        {row.bonus && <Badge className="mt-2">Just for fun</Badge>}
      </div>
      <div className="relative mx-auto w-full max-w-[300px]" aria-hidden="true">
        <TraceGrid size={board.size} cells={board.cells} mode="adjacent" concealed preview={false} onCommit={() => undefined} />
        <Kelp />
      </div>
      {row.ghost && !told && <p className="rounded-card bg-surface-2 p-3 text-center text-sm">The ghost shows raw points. {set.style === 'clash' ? 'Clashes' : 'Echoes'} are settled at the end.</p>}
      <Button
        block size="lg"
        onClick={() => {
          if (row.ghost && !told) void setTold(true);
          onStart();
        }}
      >
        Start
      </Button>
      <p className="-mt-1 text-center text-sm text-ink-2">The clock doesn't pause once you start.</p>
      {set.way === 'live' && !row.ghost && <Button variant="ghost" onClick={() => nav.go(`/live/${nav.path.split('/')[2]}`, { replace: true })}>Play it live instead</Button>}
    </div>
  );
}
