// /set/:id: a live set. The view follows the shared set document and its rounds (spec 3.4, 4.7).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { OfflineError, now, useConnection, useDoc, useMe, usePartner } from '@/core/sdk';
import { AvatarPair, Button, Menu, PartnerGate, confirmDialog, toast } from '@/core/ui';
import { DrawingThumb } from '@/kits/party-canvas-kit';
import { useDeck } from '@/kits/party-deck-kit';
import { barnacle, finishPlay, leaveTo } from '@/kits/party-play-kit';
import { HostLine, PartnerOtter, SessionShell, SummaryCard, WaitingPanel } from '@/kits/party-stage-kit';
import { COLL, GATHER_ALONE_MS, ID, LIVE_LEAD_MS, SET_IDLE_MS, TITLE } from '../config';
import { PICKING } from '../content/lines';
import { wordDeck } from '../deck';
import { usePartnerWho } from '../hooks/people';
import { skipWords, useOffer } from '../hooks/useOffer';
import { useResting } from '../hooks/useResting';
import { useRt } from '../hooks/useRt';
import { wordOf } from '../logic/secret';
import { setView } from '../logic/set';
import { ZERO } from '../logic/tallies';
import type { LiveSet, RoundKind, RoundView, Tallies, Verdict } from '../logic/types';
import { inkColl, setStars, utcMonth } from '../logic/views';
import { cleanWord } from '../logic/words';
import { deleteDraft, forgetDeviceDrawing } from '../store/draft';
import type { PickedWord } from '../store/draft';
import { useMonths } from '../store/gallery';
import { createRound, loadRounds, playRound, useRounds } from '../store/rounds';
import { newRid, roundConfig } from '../store/send';
import { createSet, endSet, joinSet, linkRound, nextRound, roundOfSlot, useSet } from '../store/sets';
import { RAFT, countable } from '../store/settle';
import { GuessBubbles } from '../ui/GuessBubbles';
import { DriftedAway, PageWidth, PaperSkeleton, RoundShell } from '../ui/Page';
import type { Frame } from '../ui/Page';
import { WordHeader } from '../ui/WordHeader';
import { ChooseWords } from './ChooseWords';
import { ClueView } from './ClueView';
import { DoodleCard } from './DoodleCard';
import { ClueCards } from './GuessView';
import { LiveGuess, LivePad } from './LiveRound';

/** Both phones may tap "Play another set": the same id for both makes it one set. */
function nextSetId(id: string): string {
  const m = id.match(/^(.*)\.n(\d+)$/);
  return m ? `${m[1]}.n${Number(m[2]) + 1}` : `${id}.n2`;
}
const NO_LUCK = 'That needs a connection. Try again in a moment.';
const oops = (e: unknown): void => {
  if (!(e instanceof OfflineError)) console.warn('[party-doodle] live set', e);
  toast(NO_LUCK, { tone: 'warn', key: 'doodle-live' });
};

export function SetScreen({ id }: { id: string }) {
  const { status, set } = useSet(id);
  const partner = usePartner();
  if (!partner) return <RoundShell><PartnerGate title="Live takes two" /></RoundShell>;
  if (status === 'loading') return <RoundShell><PageWidth><PaperSkeleton line="Finding the room." /></PageWidth></RoundShell>;
  if (!set) return <RoundShell><DriftedAway title="This live set has drifted away." /></RoundShell>;
  return <OpenSet key={id} id={id} set={set} />;
}

function OpenSet({ id, set }: { id: string; set: LiveSet }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartnerWho();
  const { rounds } = useRounds();
  const [clock, setClock] = useState(now);
  useEffect(() => {
    // re-read the idle limit now and then; nothing else in this screen depends on the time
    const t = setInterval(() => setClock(now()), Math.min(60_000, SET_IDLE_MS));
    return () => clearInterval(t);
  }, []);
  const byId = useMemo(() => {
    const map = new Map(rounds.map((r) => [r.id, r]));
    return map;
  }, [rounds]);
  const [echo, setEcho] = useState<{ rid: string; list: { text: string; verdict: Verdict }[] }>({ rid: '', list: [] });
  const round = byId.get(set.roundIds[set.cursor] ?? '') ?? roundOfSlot(rounds, id, set.cursor);
  const rid = round?.config.rid ?? '';
  const rt = useRt(id, 'room', useCallback((text: string, verdict: Verdict) => {
    setEcho((e) => (e.rid === rid ? { rid, list: [...e.list, { text, verdict }] } : { rid, list: [{ text, verdict }] }));
  }, [rid]));

  const joined = Boolean(set.joined[me.id]);
  const open = set.status === 'open';
  useEffect(() => {
    if (!joined && open) void joinSet(id, me.id).catch(oops);
  }, [id, joined, open, me.id]);

  // the slot may already have its round although the set does not say so yet (the link got lost on the way)
  const unlinked = round && !set.roundIds[set.cursor] && round.iDraw && open ? round.id : null;
  useEffect(() => {
    if (unlinked) void linkRound(id, set.cursor, unlinked).catch(oops);
  }, [unlinked, id, set.cursor]);

  // the drawer's pad stays a moment after the last guess, so the final stroke is on the page that is stored
  const [padOf, setPadOf] = useState('');
  const base = setView(set, byId, me.id, Math.max(clock, set.updatedAt));
  const view = base === 'choose' && round ? 'play' : base;
  const drawingNow = view === 'play' && round?.iDraw ? round.id : null;
  useEffect(() => { if (drawingNow) setPadOf(drawingNow); }, [drawingNow]);

  const end = async (): Promise<void> => {
    if (await confirmDialog({ title: 'End the set here?', body: 'Finished doodles stay. An open one floats on as a regular doodle.', confirmLabel: 'End the set' })) {
      await endSet(id).catch(oops);
    }
  };
  const menu = view === 'summary' ? undefined : <Menu label="More" items={[{ label: 'End the set here', onSelect: () => void end() }]} />;
  const frame: Frame = (parts) => (
    <SessionShell title={TITLE} me={me} partner={partner} partnerState={parts.partnerState ?? rt.partnerState} menu={parts.menu ?? menu} footer={parts.footer}
      step={Math.min(set.cursor, set.rounds - 1)} steps={set.rounds} onExit={nav.back}>
      {parts.children}
    </SessionShell>
  );

  if (round?.iDraw && round.config.kind === 'clue' && view === 'play') {
    return frame({
      children: (
        <div className="flex flex-col gap-4">
          <WordHeader word={{ text: wordOf(round) ?? '', tier: round.config.tier }} />
          <ClueCards words={round.config.clue ?? []} />
          <GuessBubbles guesses={round.state.guesses} open />
          <p className="text-center font-semibold text-ink-2">{partner.name} is turning it over.</p>
        </div>
      ),
    });
  }
  if (round?.iDraw && round.config.kind === 'ink' && round.status !== 'abandoned' && (view === 'play' || (view === 'between' && padOf === round.id))) {
    return <LivePad key={round.id} round={round} rt={rt} frame={frame} echo={echo.rid === rid ? echo.list : []} onStored={() => setPadOf('')} />;
  }
  switch (view) {
    case 'gather': return <Gather id={id} frame={frame} />;
    case 'choose': return <LiveChoose id={id} set={set} frame={frame} />;
    case 'picking': return frame({
      children: (
        <div className="flex flex-col items-center gap-5 pt-10 text-center">
          <PartnerOtter who={partner} mood="curious" size={96} />
          <p className="font-display text-2xl text-ink">{partner.name} is picking a word…</p>
          <p className="max-w-xs font-semibold text-ink-2">{barnacle.pick(`${id}:${set.cursor}`, PICKING)}</p>
        </div>
      ),
    });
    case 'play': return round
      ? <LiveGuess key={round.id} round={round} play={(m) => playRound(round.id, m)} rt={rt} frame={frame} />
      : frame({ children: <PageWidth><PaperSkeleton line="The page is on its way." /></PageWidth> });
    case 'between': return <Between id={id} set={set} round={round!} frame={frame} />;
    case 'summary': return <Summary id={id} set={set} frame={frame} />;
  }
}

function Gather({ id, frame }: { id: string; frame: Frame }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const [alone, setAlone] = useState(false);
  useEffect(() => {
    if (alone) return;
    const t = setTimeout(() => setAlone(true), GATHER_ALONE_MS);
    return () => clearTimeout(t);
  }, [alone]);
  return frame({
    children: (
      <div className="flex flex-col items-center gap-5 pt-8 text-center">
        <AvatarPair members={[me, partner]} size={84} presence />
        <p className="font-display text-2xl text-ink">Waiting room for two.</p>
        <p className="font-semibold text-ink-2">It opens by itself when {partner?.name ?? 'your partner'} drifts in.</p>
        {alone && (
          <WaitingPanel headline="No rush. Live works when you're both here." actions={[
            { label: 'Send a regular doodle instead', onPress: () => { void endSet(id).catch(oops); nav.go('/draw', { replace: true }); } },
            { label: 'Keep the room open', onPress: () => setAlone(false) },
          ]} />
        )}
      </div>
    ),
  });
}

function LiveChoose({ id, set, frame }: { id: string; set: LiveSet; frame: Frame }) {
  const me = useMe();
  const deck = useDeck(wordDeck);
  const index = set.cursor;
  const slot = useMemo(() => ({ id, index }), [id, index]);
  const offer = useOffer('live', { set: slot, categories: set.launch?.filter?.categories });
  const [clueFor, setClueFor] = useState<PickedWord | null>(null);

  const begin = async (word: PickedWord, kind: RoundKind, clue?: string[]): Promise<void> => {
    try {
      const known = roundOfSlot(await loadRounds(me.id), id, index);
      let roundId = known?.id;
      if (!roundId) {
        const rid = newRid();
        await forgetDeviceDrawing(rid);
        const made = await createRound(roundConfig(word, rid, {
          kind, pace: 'live', set: slot,
          ...(kind === 'ink' ? { ink: { coll: inkColl(now()), id: rid }, liveAt: now() + LIVE_LEAD_MS } : { clue }),
        }));
        if (!made.ok) {
          toast(made.reason === 'offline' ? NO_LUCK : 'That did not start. Give it another go.', { tone: 'warn', key: 'doodle-live' });
          return;
        }
        roundId = made.id;
      }
      await linkRound(id, index, roundId);
      const rest = (offer.draft?.offer ?? []).filter((w) => w.cardId !== word.cardId);
      await deleteDraft(me.id, 'live');
      await skipWords(deck, rest);
    } catch (e) {
      oops(e);
    }
  };
  if (clueFor) {
    return (
      <ClueView word={clueFor} initial={[]} frame={frame} locked={false} sendLabel="Send clue" onType={() => undefined}
        onBack={() => setClueFor(null)} onSend={(clue) => begin(clueFor, 'clue', clue)} />
    );
  }
  return (
    <ChooseWords offer={offer} frame={frame} startLabel="Start drawing" onStart={async (pick, own, kind) => {
      const w = pick === 'own' ? null : offer.draft?.offer[pick];
      const word: PickedWord | null = pick === 'own' ? { text: cleanWord(own ?? ''), tier: 2, alts: [], source: 'own' }
        : w ? { text: w.text, tier: w.tier, alts: w.alts, source: w.source, cardId: w.cardId, authorId: w.authorId } : null;
      if (!word) return;
      if (kind === 'clue') setClueFor(word);
      else await begin(word, 'ink');
    }} />
  );
}

function Between({ id, set, round, frame }: { id: string; set: LiveSet; round: RoundView; frame: Frame }) {
  const [busy, setBusy] = useState(false);
  const months = useMemo(() => [utcMonth(round.finishedAt ?? round.updatedAt)], [round.finishedAt, round.updatedAt]);
  const { rows } = useMonths(months);
  const row = rows.find((r) => r.id === round.id);
  const { resting } = useResting([round.config.cardId]);
  const last = set.cursor + 1 >= set.rounds;
  const next = async (): Promise<void> => {
    setBusy(true);
    try {
      await nextRound(id, set.cursor);
    } catch (e) {
      oops(e);
    } finally {
      setBusy(false);
    }
  };
  const gone = round.status === 'abandoned' || round.state.outcome === 'dropped' || (round.config.cardId && resting.has(round.config.cardId));
  return frame({
    footer: <Button block size="lg" loading={busy} onClick={() => void next()}>{last ? 'See how you did' : 'Next'}</Button>,
    children: gone ? <p className="py-16 text-center font-display text-xl text-ink">This doodle has drifted away.</p>
      : <DoodleCard key={round.id} round={round} row={row} />,
  });
}

function Summary({ id, set, frame }: { id: string; set: LiveSet; frame: Frame }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online, syncing } = useConnection();
  const { rounds } = useRounds();
  const months = useMemo(() => [...new Set([utcMonth(set.createdAt), utcMonth(set.updatedAt)])], [set.createdAt, set.updatedAt]);
  const { rows, loading } = useMonths(months);
  const { data: tallies } = useDoc<Tallies>(COLL.tallies, RAFT);
  const { resting } = useResting(rows.filter((r) => r.setId === id).map((r) => r.cardId));
  const [busy, setBusy] = useState(false);
  const all = useMemo(() => rows.filter((r) => r.setId === id).sort((a, b) => a.at - b.at), [rows, id]);
  const played = all.filter((r) => !r.cardId || !resting.has(r.cardId));
  const solved = all.filter((r) => r.outcome === 'solved').length;
  const points = all.reduce((n, r) => n + r.points, 0);
  const t = tallies ?? ZERO;
  const unsettled = countable(rounds).some((r) => r.config.set?.id === id && !all.some((e) => e.id === r.id));
  const ready = !loading && !unsettled && online && !syncing;

  // the hand-back to Moonpath (and nothing else: every round has paid for itself)
  const told = useRef(false);
  const takesPart = Boolean(partner && set.drawers.includes(me.id));
  useEffect(() => {
    if (!ready || !takesPart || !partner || told.current || (all.length === 0 && !set.launch)) return;
    told.current = true;
    finishPlay({ id, moduleId: ID, ...(set.launch ? { launch: set.launch } : {}) }, {
      tier: 'none', outcome: { kind: 'coop', stars: setStars(solved, all.length) }, participants: [me.id, partner.id], mode: 'live',
      feed: null, summaryLine: `Solved ${solved} of ${all.length} in ${TITLE}`,
    }).catch((e: unknown) => {
      told.current = false;
      if (!(e instanceof OfflineError)) console.warn('[party-doodle] the set could not be handed back yet', e);
    });
  }, [ready, takesPart, partner, all.length, solved, set.launch, id, me.id]);

  const again = async (): Promise<void> => {
    if (!partner) return;
    setBusy(true);
    try {
      // whoever drew second starts the next one
      const made = await createSet({ me: me.id, partner: partner.id, first: set.drawers[1] ?? me.id, rounds: set.rounds, id: nextSetId(id) });
      nav.go(`/set/${made.id}`, { replace: true });
    } catch (e) {
      oops(e);
    } finally {
      setBusy(false);
    }
  };
  const launch = set.launch;
  return frame({
    children: all.length === 0 ? (
      <SummaryCard title="Live set done" lines={['No doodles this time. The paper keeps.']}
        primary={launch ? { label: 'Back to Moonpath', onPress: () => leaveTo(launch.returnTo) } : { label: 'Back to the lobby', onPress: () => nav.go('/', { replace: true }) }} />
    ) : (
      <div aria-busy={busy || !ready} data-testid="set-summary">
        <SummaryCard
          title="Live set done"
          lines={[`Solved ${solved} of ${all.length}`, `${points} ${points === 1 ? 'point' : 'points'} this set`, `Run of ${t.run} · longest ${t.best}`]}
          primary={launch ? { label: 'Back to Moonpath', onPress: () => leaveTo(launch.returnTo) } : { label: 'Play another set', onPress: () => void again() }}
          secondary={{ label: 'Back to the lobby', onPress: () => nav.go('/', { replace: true }) }}
        >
          <ul className="flex flex-wrap justify-center gap-3" aria-label="The doodles of this set">
            {played.map((r) => (
              <li key={r.id} className="flex w-[4.5rem] flex-col items-center gap-1 text-center">
                <button type="button" aria-label={`Open ${r.word}`} onClick={() => nav.go(`/d/${r.month}/${r.id}`)} className="rounded-xl">
                  {r.thumb ? <DrawingThumb drawing={r.thumb} size={72} alt="" /> : <span className="grid size-[4.5rem] place-items-center rounded-xl bg-surface-2 text-xs font-bold text-ink-2">{r.clue?.[0] ?? '…'}</span>}
                </button>
                <span className="w-full text-xs font-bold break-words text-ink-2">{r.word}</span>
              </li>
            ))}
          </ul>
        </SummaryCard>
        {t.run === 0 && <div className="mt-3"><HostLine text="Clean sand for the next set." /></div>}
      </div>
    ),
  });
}

