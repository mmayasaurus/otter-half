// One level: intro → play → outro. The guard sends a level that is not open yet back to the chart.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearch } from 'wouter';
import { useDoc } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton, confirmDialog, toast } from '@/core/ui';
import { newSeed, useComfort, type RewardGrant } from '@/kits/arcade-kit';
import { copy } from '../content/copy';
import { COLL, BoardSaver, cancelRescue, rescueStatus, saveBoard, useCaughtUp, useGrants, voyageId, type Voyage } from '../data/store';
import { GAME_ID } from '../logic/constants';
import { newAttempt, replaceNeedsConfirm, unpackAttempt, type AttemptRun } from '../logic/attempt';
import { campaignLen, chapterOf, chartLevel, isOpenSea, lastLevelOf, levelNow } from '../logic/levels';
import { isOpen } from '../logic/rescue';
import type { AttemptDoc } from '../logic/types';
import type { LevelDef } from '@/kits/arcade-seaglass-kit';
import { now } from '@/core/sdk';
import { showCard } from './ChapterCard';
import { Intro } from './level/Intro';
import { Outro } from './level/Outro';
import { Play, clearRun, type Cleared } from './level/Play';

function Waiting({ title }: { title: string }) {
  return <Screen title={title} back tone="play"><div className="flex flex-col gap-4 pt-3"><Skeleton variant="card" height={150} /><Skeleton variant="card" height={120} /></div></Screen>;
}

function Charting({ n }: { n: number }) {
  return (
    <Screen title={`Level ${n}`} back tone="play">
      <div role="status"><EmptyState icon="🧭" title="Charting…" body="Nobody has sailed this stretch before. Sounding the depths." /></div>
    </Screen>
  );
}

export function LevelScreen({ voyage, param }: { voyage: Voyage; param: string }) {
  const nav = useNav();
  const caughtUp = useCaughtUp(0);
  const n = /^[1-9]\d{0,5}$/.test(param) ? Number(param) : 0;
  const { chart, loading, me } = voyage;
  const attempt = useDoc<AttemptDoc>(COLL.attempts, voyageId(me.id));
  // Once a level has been opened here it stays: nothing arriving later may close it under the player.
  const [entered, setEntered] = useState(0);
  const open = n > 0 && !loading && n <= chart.unlocked;
  useEffect(() => { if (open) setEntered(n); }, [open, n]);
  const locked = !loading && !open && entered !== n && (n === 0 || caughtUp);
  const { unlocked } = chart;
  const hasPartner = voyage.partner !== null;
  useEffect(() => {
    if (!locked) return;
    toast(n > 1 ? copy.locked(n - 1, hasPartner) : 'That level is not on the chart.', { key: 'sgv-locked' });
    nav.go(`/map?focus=${unlocked}`, { replace: true });
  }, [locked, n, unlocked, hasPartner, nav]);

  // Bundled levels are at hand; an Open Sea level may still have to be charted.
  const [tries, setTries] = useState(0);
  const [charted, setCharted] = useState<{ n: number; level: LevelDef | null } | null>(null);
  const level = open ? levelNow(n) ?? (charted?.n === n ? charted.level : null) : null;
  const broken = open && !level && charted?.n === n;
  useEffect(() => {
    if (!open || levelNow(n)) return undefined;
    let here = true;
    chartLevel(n).then(
      (l) => { if (here) setCharted({ n, level: l }); },
      (err: unknown) => {
        console.warn(`${GAME_ID}: chart a level (try ${tries})`, err);
        if (here) setCharted({ n, level: null });
      },
    );
    return () => { here = false; };
  }, [open, n, tries]);

  if (broken) {
    return (
      <Screen title={`Level ${n}`} back tone="play">
        <EmptyState icon="🌊" title="Choppy chart" body="This stretch of sea would not hold still. Give it another go."
          action={<Button onClick={() => { setCharted(null); setTries((t) => t + 1); }}>Try again</Button>} />
      </Screen>
    );
  }
  if (open && !level) return <Charting n={n} />;
  if (!open || !level || attempt.loading) return <Waiting title={n > 0 ? `Level ${n}` : 'Level'} />;
  return <LevelRoom key={n} n={n} level={level} voyage={voyage} doc={attempt.data} />;
}

type Phase = { at: 'intro'; sent?: boolean } | { at: 'play'; run: AttemptRun } | { at: 'outro'; done: Cleared };

function LevelRoom({ n, level, voyage, doc }: { n: number; level: LevelDef; voyage: Voyage; doc: AttemptDoc | undefined }) {
  const nav = useNav();
  const search = useSearch();
  const { me, rescues } = voyage;
  const [comfort] = useComfort(GAME_ID);
  const saved = useMemo(() => unpackAttempt(doc), [doc]);
  const mine = saved?.level === n ? saved : null;
  const id = voyageId(me.id);
  const [grants, setGrants] = useState<RewardGrant[]>([]);
  useGrants((more) => setGrants((g) => [...g, ...more]));
  const [busy, setBusy] = useState(false);

  const wheel = mine?.rescueId ? rescues.find((r) => r.id === mine.rescueId) : undefined;
  // `busy`: a cancel shows at once on this phone but only counts when the server agrees.
  const moored = !!wheel && (isOpen(wheel.data, now()) || busy);
  const returned = rescues.find((r) => r.data.kind === 'wheel' && r.data.level === n && r.data.from === me.id && r.data.status === 'returned' && !r.data.seen);

  // ?play=1 goes straight to the board that is waiting (a reload in the middle of a level, or a board just taken back).
  const [phase, setPhase] = useState<Phase>(() =>
    (new URLSearchParams(search).has('play') && mine?.state.status === 'playing' && !moored ? { at: 'play', run: mine } : { at: 'intro' }));

  // A board from older rules is set aside, once, without fuss.
  const unreadable = !!doc && !saved;
  useEffect(() => {
    if (!unreadable) return;
    new BoardSaver(id).drop();
    toast(copy.board, { key: 'sgv-aside' });
  }, [unreadable, id]);

  const finish = useCallback((done: Cleared) => {
    void done.summary.grants.then((g) => { if (g.length) setGrants((old) => [...old, ...g]); });
    setPhase({ at: 'outro', done });
    if (done.summary.opened && !isOpenSea(n) && n === lastLevelOf(chapterOf(n), campaignLen())) showCard(chapterOf(n) + 1);
    nav.go(`/level/${n}`, { replace: true });
  }, [n, nav]);

  // A board my partner's paw has already finished: taking it back is the clear.
  const won = phase.at === 'intro' && mine?.state.status === 'won' ? mine : null;
  const handled = useRef<AttemptRun | null>(null);
  useEffect(() => {
    if (!won || handled.current) return;
    handled.current = won;
    const summary = clearRun(n, level, won);
    new BoardSaver(id).drop();
    finish({ summary, bonus: 0 });
  }, [won, n, level, id, finish]);

  const start = (run: AttemptRun): void => {
    setGrants([]);
    setPhase({ at: 'play', run });
    nav.go(`/level/${n}?play=1`, { replace: true });
  };
  const fresh = async (): Promise<void> => {
    if (saved && saved.level !== undefined && replaceNeedsConfirm(saved, n)) {
      const ok = await confirmDialog({ title: copy.replaceTitle, body: copy.replaceBody(n, saved.level), confirmLabel: 'Start this one', cancelLabel: 'Keep it' });
      if (!ok) return;
    }
    start(newAttempt(n, level, comfort, newSeed()));
  };
  const takeOver = async (): Promise<void> => {
    if (!mine || !wheel) return;
    setBusy(true);
    const result = await cancelRescue(wheel.id);
    setBusy(false);
    if (result === 'offline') { toast(copy.cancelOffline); return; }
    if (result === 'gone' && rescueStatus(wheel.id) === 'returned') { nav.go(`/rescue/${wheel.id}`); return; }
    const { rescueId: _with, ...rest } = mine;
    saveBoard(id, rest);
    start(rest);
  };
  const toChart = (): void => nav.go(`/map?focus=${n}`, { replace: true });

  if (phase.at === 'play') {
    return (
      <Play
        n={n} level={level} voyage={voyage} initial={phase.run} onCleared={finish} onChart={toChart}
        onMoored={() => { setPhase({ at: 'intro', sent: true }); nav.go(`/level/${n}`, { replace: true }); }}
      />
    );
  }
  if (phase.at === 'outro') {
    return (
      <Outro
        n={n} done={phase.done} voyage={voyage} grants={grants} onChart={toChart}
        onNext={() => nav.go(`/level/${n + 1}`, { replace: true })}
        onAgain={() => start(newAttempt(n, level, comfort, newSeed()))}
      />
    );
  }
  if (won) return <Waiting title={`Level ${n}`} />;
  return (
    <Intro
      n={n} level={level} voyage={voyage} saved={mine?.state.status === 'playing' ? mine : null} moored={moored} returned={returned}
      busy={busy} justSent={phase.sent === true} onResume={() => { if (mine) start(mine); }} onFresh={() => void fresh()} onTakeOver={() => void takeOver()}
    />
  );
}
