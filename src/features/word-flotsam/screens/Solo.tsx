// Solo run: rack after rack, three floats. Everything lives on this phone until the run ends, so it works at sea.
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { useNav } from '@/core/nav';
import { sfx } from '@/core/fx';
import { newId, now, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, Screen, toast } from '@/core/ui';
import { hashSeed, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer } from '@/kits/word-duo-kit';
import { useCalmMode } from '@/kits/word-play-kit';
import { Driftwood, Floats } from '../components/art';
import { Words } from '../components/Gate';
import { PlayMenu } from '../components/Options';
import { RackGame, type RackControl, type RackEnd } from '../components/RackGame';
import { AskedWords, BigWord, DeepFinds, GotAway, MissedCatch } from '../components/WordViews';
import { COUNTDOWN_MS, ID, LOCAL } from '../config';
import { many } from '../data/copy';
import { readLocal, writeLocal } from '../hooks/local';
import { closeRun } from '../hooks/solo';
import { useArrive } from '../hooks/useArrive';
import { useRecords } from '../hooks/useRounds';
import { chartFor, isCleanSweep, makeRackPayload, namedCatch, solve } from '../logic/rack';
import { missedWords } from '../logic/score';
import { caughtWord, endRun, finishRack, isOverdue, nextRack, readSolo, soloSeconds, startSolo, type SoloRun } from '../logic/solo';
import type { Haul } from '../logic/types';

const LET_GO = { title: 'Let this one go?', body: 'The catch gets away, and a float goes under with it.', confirm: 'Let it go' };

export function Solo() {
  const control = useRef<RackControl>(null);
  const [stop, setStop] = useState<string | null>(null);
  return (
    <Screen title="Solo run" back actions={<PlayMenu onDone={stop ? () => void control.current?.stop() : undefined} doneLabel={stop ?? undefined} />}>
      <Words>{(dict) => <Run dict={dict} control={control} onStoppable={setStop} />}</Words>
    </Screen>
  );
}

function Run({ dict, control, onStoppable }: { dict: Dictionary; control: RefObject<RackControl | null>; onStoppable(label: string | null): void }) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const [calm] = useCalmMode();
  const [run, setRun] = useState<SoloRun | null | undefined>(undefined);
  const latest = useRef<SoloRun | null>(null);
  const save = useCallback((next: SoloRun) => {
    latest.current = next;
    setRun(next);
    void writeLocal(LOCAL.solo, next);
  }, []);
  // For the end-to-end script: racks that last a few seconds. Production builds ignore it.
  const clock = import.meta.env.DEV ? Number(nav.query.get('clock')) || null : null;

  const settle = useCallback((r: SoloRun, at: number): SoloRun => {
    const whole = namedCatch(solve(dict, r.rack.letters));
    return finishRack(r, at, whole, isCleanSweep(chartFor(dict, r.rack, r.haul.words)));
  }, [dict]);

  useEffect(() => {
    let live = true;
    void readLocal(LOCAL.solo).then((stored) => {
      if (!live) return;
      const found = readSolo(stored);
      if (found && isOverdue(found, now())) save(settle(found, now()));
      else {
        latest.current = found;
        setRun(found);
      }
    });
    return () => {
      live = false;
    };
  }, [save, settle]);

  const playing = run?.phase === 'play';
  const has = playing && run.haul.catchAt !== null;
  useEffect(() => {
    onStoppable(!playing ? null : has ? 'Next rack' : 'Let this one go');
    return () => onStoppable(null);
  }, [playing, has, onStoppable]);

  const lay = (runId: string, index: number): SoloRun['rack'] | null => {
    try {
      return makeRackPayload(dict, hashSeed(ID, 'solo', me.id, runId, String(index)), clock ?? soloSeconds(index));
    } catch (err) {
      console.warn('word-flotsam: no rack', err);
      toast("That rack wouldn't wash ashore. Try again.");
      return null;
    }
  };
  const pushOff = (): void => {
    const runId = newId();
    const rack = lay(runId, 1);
    if (rack) save(startSolo(runId, calm, rack, now() + COUNTDOWN_MS));
  };
  const next = (r: SoloRun): void => {
    const rack = lay(r.runId, r.index + 1);
    if (rack) save(nextRack(r, rack, now() + COUNTDOWN_MS));
  };
  const finish = async (r: SoloRun): Promise<void> => {
    const over = endRun(r);
    save(over);
    await closeRun(over, dict, me.id);
    arrive(`/solo/run/${over.runId}`, { replace: true });
  };

  if (run === undefined) return <PuzzleShimmer />;
  if (run === null) return <StartCard calm={calm} onStart={pushOff} />;
  if (run.phase !== 'play') return <Breather key={run.index} run={run} dict={dict} onNext={() => next(run)} onFinish={() => finish(run)} />;

  const keep = (haul: Haul): void => {
    const cur = latest.current;
    if (cur?.phase === 'play') save({ ...cur, haul });
  };
  const over = ({ haul, endedAt }: RackEnd): void => {
    const cur = latest.current;
    if (cur?.phase === 'play') save(settle({ ...cur, haul }, endedAt));
  };
  return (
    <RackGame
      key={`${run.runId}.${run.index}`} dict={dict} rack={run.rack} startedAt={run.startedAt} endsAt={run.endsAt} initial={run.haul} versus={false} control={control} stopAsk={LET_GO}
      onHaul={keep} onEnd={over}
      chip={(haul) => (
        <div className="flex flex-col items-end">
          <Floats left={run.floats} />
          <span className="text-xs whitespace-nowrap text-ink-2"><b className="text-ink">Rack {run.index}</b> · <span className="nums" data-testid="run-score">{run.score + haul.raw}</span></span>
        </div>
      )}
      above={(haul) => haul.catchAt !== null
        ? <Button block variant="secondary" onClick={() => void control.current?.stop(true)}>Next rack</Button>
        : run.calm && <Button block size="sm" variant="ghost" onClick={() => void control.current?.stop()}>Let this one go</Button>}
    />
  );
}

function StartCard({ calm, onStart }: { calm: boolean; onStart(): void }) {
  const me = useMe();
  const partner = usePartner();
  const mine = useRecords(me.id)?.bestSolo;
  const theirs = useRecords(partner?.id)?.bestSolo;
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-5" data-testid="solo-start">
      <Driftwood className="mx-auto w-52" letters="SOLO" />
      <div className="text-center"><Floats left={3} bob /></div>
      <p className="text-center text-lg text-balance">Find the word that uses all seven letters and the next rack washes in. Every one that gets away sinks a float, and three sunk floats end the run.</p>
      {mine && <p className="text-center font-bold">Best: {many(mine.cleared, 'rack')} · {many(mine.score, 'point')}</p>}
      {partner && theirs && <p className="text-center text-ink-2">{partner.name}: {many(theirs.cleared, 'rack')} · {many(theirs.score, 'point')}</p>}
      <div className="mt-auto">
        <Button block size="lg" onClick={onStart}>{calm ? 'Push off, no clock' : 'Push off'}</Button>
        <p className="mt-2 text-center text-sm text-ink-2 text-balance">{calm ? 'Calm runs never count as a best.' : 'Ninety seconds a rack to start with, less further out.'}</p>
      </div>
    </div>
  );
}

const WAKE_MS = 450;

export function Breather({ run, dict, onNext, onFinish }: { run: SoloRun; dict: Dictionary; onNext(): void; onFinish(): Promise<void> }) {
  const rack = run.done.at(-1);
  const over = run.phase === 'over';
  const [busy, setBusy] = useState(false);
  // These buttons turn up where a finger was tapping letters a moment ago.
  const [awake, setAwake] = useState(false);
  const lost = rack?.got !== null && rack !== undefined;
  useEffect(() => {
    sfx.play(lost ? 'splash' : 'success');
    const timer = setTimeout(() => setAwake(true), WAKE_MS);
    return () => clearTimeout(timer);
  }, [lost]);
  if (!rack) return null;
  const { words, raw } = rack.haul;
  const caught = caughtWord(rack.haul);
  const missed = missedWords(solve(dict, rack.payload.letters), words, (w) => dict.isDenied(w));
  const finish = (): void => {
    setBusy(true);
    void onFinish().catch((err: unknown) => {
      console.warn('word-flotsam: the run could not be saved', err);
      setBusy(false);
      toast('That did not work. Try again.');
    });
  };
  return (
    <div className="mx-auto flex min-h-full w-full max-w-md flex-col gap-5" data-testid="breather" data-lost={lost} data-over={over}>
      <Card className="text-center">
        <p className="flex items-center justify-center gap-2 font-bold text-ink-2">Rack {run.index} · {rack.payload.name}{run.calm && <Badge>Calm</Badge>}</p>
        <div className="my-3"><Floats left={run.floats} justLost={lost} bob={!lost} /></div>
        {caught
          ? <><BigWord word={caught} /><p className="mt-3 font-display text-xl font-bold">Hauled in {caught.toUpperCase()}</p></>
          : rack.got && <MissedCatch word={rack.got} seed={run.runId + run.index} />}
        <p className="mt-2 text-ink-2">{many(raw, 'point')} · {many(words.length, 'word')} · {run.score} in this run</p>
        {rack.swept && <p className="mt-2"><Badge tone="good">Swept clean, every everyday word</Badge></p>}
      </Card>
      <div className="flex flex-col gap-2">
        {over ? <Button block size="lg" loading={busy} disabled={!awake} onClick={finish}>See the run</Button> : (
          <>
            <Button block size="lg" disabled={!awake || busy} onClick={onNext}>Next rack</Button>
            <Button block variant="secondary" loading={busy} disabled={!awake} onClick={finish}>End the run here</Button>
          </>
        )}
      </div>
      <GotAway {...missed} first={6} />
      <DeepFinds dict={dict} mine={words} />
      <AskedWords from={rack.startedAt} to={rack.endedAt} />
    </div>
  );
}
