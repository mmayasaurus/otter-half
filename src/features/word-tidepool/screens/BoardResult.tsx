// After a versus board: sealed until both have played, then the reel and the full haul.
import { useEffect, useMemo, useRef, useState } from 'react';
import { link, useNav } from '@/core/nav';
import { notify, useInbox } from '@/core/services';
import { celebrate, useReducedMotion } from '@/core/fx';
import { db, now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, OtterAvatar, Screen, toast } from '@/core/ui';
import { TRACE_SCORE, useDictionary, type Dictionary } from '@/kits/word-kit';
import { PuzzleShimmer, SealedWaiting, usePuzzle, useSealedRound, type DuoAction } from '@/kits/word-duo-kit';
import { Drained, Gate } from '../components/Gate';
import { Reel } from '../components/Reel';
import { AskedWords, CountUp, DeepFinds, GotAway, sortWords, WordChip, WordColumns, WordPeek } from '../components/WordViews';
import { BOARDS, COLL, ID, noticeKey, OPEN_SETS } from '../config';
import { ECHO_TIERS, compareLists, echoTier, longestOf, standingOf, wordsOf } from '../logic/score';
import { many, OTTER_LINES, pickLine, SEALED_LINE, STYLE_LABEL, VERDICT, type Situation } from '../data/copy';
import { boardOpts, createSet, extra, finishSealing, reportBoard, saveSummary, setBoardKey, shareFinds, type BoardRef } from '../hooks/boards';
import { rememberReel, sawReel } from '../hooks/local';
import { useArrive } from '../hooks/useArrive';
import { useRuns, useSets, useSetView } from '../hooks/useSets';
import { useSettled } from '../hooks/useSettled';
import { makeBoard, solveBoard } from '../logic/boards';
import type { BoardNo, BoardPayload, RunDoc, SetDoc, TidepoolEntry } from '../logic/types';
import { lobbyCards, nextBoard, openSets, playedAt, roundIdOf, runIdOf } from '../logic/views';
import { Pips } from './Play';

export function BoardResult({ setId, n }: { setId: string; n: BoardNo }) {
  const nav = useNav();
  const { dict } = useDictionary();
  const { set, rows, loading } = useSetView(setId);
  const round = roundIdOf(setId, n);
  const { round: sealed } = useSealedRound<TidepoolEntry>(ID, round, { notify: false });
  const handle = usePuzzle<BoardPayload>(ID, setBoardKey(setId, n), (seed) => makeBoard(dict!, seed, set!.board), { ...boardOpts('set', dict), enabled: dict !== null && set !== undefined });
  const notMine = useSettled(set !== undefined && !sealed.loading && !sealed.myDone);
  useEffect(() => {
    if (notMine) nav.go(`/set/${setId}`, { replace: true });
  }, [notMine]); // eslint-disable-line react-hooks/exhaustive-deps

  const me = useMe();
  const partner = usePartner();
  const unsaid = set !== undefined && set.status !== 'banked' && sealed.mine != null && playedAt(set, me.id, n) === null;
  const paired = sealed.theirs != null;
  useEffect(() => {
    if (unsaid && set) void extra('finishing the seal', () => finishSealing({ setId, n, set, me, partner }, paired));
  }, [unsaid, paired]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Screen
      title={handle.puzzle?.payload.name ?? set?.name ?? 'Tidepool'} back={() => nav.go(set?.length === 3 ? `/set/${setId}` : '/')}
      subtitle={set ? <span className="flex items-center gap-2">{BOARDS[set.board].label} · {STYLE_LABEL[set.style]} <Pips rows={rows} at={n} /></span> : undefined}
    >
      {!set ? (loading ? <PuzzleShimmer /> : <Drained />) : !sealed.mine ? <PuzzleShimmer /> : (
        <Gate handle={handle}>
          {(d, board) => board && (sealed.theirs
            ? <Revealed dict={d} board={board} setId={setId} n={n} set={set} mine={sealed.mine!} theirs={sealed.theirs} />
            : <Sealed setId={setId} n={n} set={set} mine={sealed.mine!} dict={d} sealed={sealed} />)}
        </Gate>
      )}
    </Screen>
  );
}

function Sealed({ setId, n, set, mine, dict, sealed }: { setId: string; n: BoardNo; set: SetDoc; mine: TidepoolEntry; dict: Dictionary; sealed: Parameters<typeof SealedWaiting>[0]['round'] }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const next = set.status === 'open' ? nextBoard(set, me.id) : null;
  const actions = useMeanwhile(setId);
  return (
    <div className="flex flex-col gap-5" data-testid="sealed">
      {next !== null && next > n && (
        <Button block size="lg" onClick={() => nav.go(playedAt(set, partner?.id ?? null, next) === null && set.way === 'live' ? `/live/${setId}` : `/set/${setId}/b/${next}`)}>
          {set.way === 'live' ? `Ready for pool ${next}` : 'Next pool'}
        </Button>
      )}
      <SealedWaiting round={sealed} moduleId={ID} mine={<MyWords entry={mine} dict={dict} />} actions={actions} />
      <p className="text-center text-sm text-ink-2">{SEALED_LINE}</p>
      <AskedWords words={mine.asked} />
    </div>
  );
}

/** Practice first, then whatever else in the Tidepool could do with me. */
export function useMeanwhile(setId?: string): DuoAction[] {
  const me = useMe();
  const partner = usePartner();
  const { sets } = useSets();
  const { runs } = useRuns();
  return useMemo(() => {
    const actions: DuoAction[] = [{ label: 'Practise on a fresh pool', icon: '🏊', href: link(ID, '/practice') }];
    const card = lobbyCards({ me: me.id, partner: partner?.id ?? null, sets: sets.filter((s) => s.id !== setId), runs, pool: null, at: now() }).forYou[0];
    if (card && card.kind !== 'coop') {
      actions.push({ label: card.kind === 'reveal' ? `See the results: ${card.set.data.name}` : `Play ${card.set.data.name}`, icon: '🌊', href: link(ID, `/set/${card.set.id}`) });
    }
    return actions;
  }, [me.id, partner?.id, sets, runs, setId]);
}

function MyWords({ entry, dict }: { entry: TidepoolEntry; dict: Dictionary }) {
  const words = sortWords(wordsOf(entry));
  return (
    <div data-testid="my-words">
      <p className="mb-2"><span className="nums font-display text-3xl font-bold">{entry.raw}</span> <span className="text-ink-2">raw {entry.raw === 1 ? 'point' : 'points'} · {many(words.length, 'word')}</span></p>
      <ul className="flex flex-wrap gap-1.5">
        {words.map((w) => (
          <li key={w} className="rounded-pill border-2 border-line bg-surface px-3 py-1 font-bold">
            {w} <span className="nums text-sm font-normal text-ink-2">{TRACE_SCORE(w.length)}{dict.isDeepFind(w) ? ' · deep find' : ''}</span>
          </li>
        ))}
      </ul>
      {words.length === 0 && <p className="text-ink-2">{pickLine(VERDICT.zero, String(entry.startedAt))}</p>}
    </div>
  );
}

interface RevealedProps {
  dict: Dictionary;
  board: BoardPayload;
  setId: string;
  n: BoardNo;
  set: SetDoc;
  mine: TidepoolEntry;
  theirs: TidepoolEntry;
}

function Revealed({ dict, board, setId, n, set, mine, theirs }: RevealedProps) {
  const me = useMe();
  const partner = usePartner();
  const still = useReducedMotion();
  const { online } = useConnection();
  const { items: inbox } = useInbox();
  const round = roundIdOf(setId, n);
  const [stage, setStage] = useState<'loading' | 'reel' | 'page'>('loading');
  const myWords = useMemo(() => wordsOf(mine), [mine]);
  const theirWords = useMemo(() => wordsOf(theirs), [theirs]);
  const cmp = useMemo(() => compareLists(myWords, theirWords, set.style), [myWords, theirWords, set.style]);
  const missed = useMemo(() => {
    const found = new Set([...myWords, ...theirWords]);
    return sortWords(solveBoard(dict, board).common.filter((w) => !found.has(w)));
  }, [dict, board, myWords, theirWords]);

  useEffect(() => {
    let live = true;
    void sawReel(round).then((seen) => live && setStage(seen || still ? 'page' : 'reel'));
    return () => {
      live = false;
    };
  }, [round, still]);

  // Summary, rewards and tidying up: each is once-only by itself, so a revisit or a reconnect may simply repeat them.
  const ref = useMemo<BoardRef>(() => ({ setId, n, set, me, partner }), [setId, n, set, me, partner]);
  // One after the other. Rewards announce themselves, so they wait until the reel has had its moment.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const watched = stage === 'page';
  useEffect(() => {
    queue.current = queue.current.then(async () => {
      const id = runIdOf(round, me.id);
      await extra('the summary', () => saveSummary(ref, mine, theirs));
      if (!watched) return;
      const run = db.get<RunDoc>(COLL.runs, id)?.data;
      if (run && run.seenAt === undefined) await extra('marking it seen', () => db.merge<RunDoc>(COLL.runs, id, { seenAt: now() }));
      if (online) {
        await extra('the report', () => reportBoard(ref, mine, theirs));
        await extra('sharing deep finds', () => shareFinds(dict, myWords));
      }
    });
  }, [round, online, watched]); // eslint-disable-line react-hooks/exhaustive-deps

  const revealKey = noticeKey('reveal', setId, me.id);
  const waiting = inbox.some((i) => i.key === revealKey);
  useEffect(() => {
    if (waiting) void extra('clearing the notice', () => notify.clear(revealKey));
  }, [waiting, revealKey]);

  const showPage = (): void => {
    setStage('page');
    void rememberReel(round);
    if (cmp.scoreA === cmp.scoreB && !still) celebrate('hearts', { count: 22 });
  };
  if (stage === 'loading') return <PuzzleShimmer />;
  if (stage === 'reel') return <Reel shared={cmp.shared} style={set.style} onDone={showPage} />;
  return <Page dict={dict} board={board} setId={setId} n={n} set={set} mine={mine} theirWords={theirWords} cmp={cmp} missed={missed} onReplay={still ? undefined : () => setStage('reel')} />;
}

function verdict(set: SetDoc, cmp: ReturnType<typeof compareLists>, mine: readonly string[], theirs: readonly string[], seed: string, partner: string): string {
  const margin = cmp.scoreA - cmp.scoreB;
  let what: Situation;
  if (mine.length === 0 && theirs.length === 0) what = 'zero';
  else if (set.style === 'echo') what = `echo${echoTier(cmp.shared.length)}`;
  else what = margin === 0 ? 'draw' : margin > 0 ? 'clashWin' : 'clashLoss';
  // A line that praises a word needs one.
  const word = longestOf(mine);
  const lines = word ? VERDICT[what] : VERDICT[what].filter((l) => !l.includes('{word}'));
  return pickLine(lines, seed, { partner, n: set.style === 'echo' ? cmp.shared.length : Math.abs(margin), word: word.toUpperCase() });
}

interface PageProps {
  dict: Dictionary;
  board: BoardPayload;
  setId: string;
  n: BoardNo;
  set: SetDoc;
  mine: TidepoolEntry;
  theirWords: string[];
  cmp: ReturnType<typeof compareLists>;
  missed: string[];
  onReplay?(): void;
}

function Page({ dict, board, setId, n, set, mine, theirWords, cmp, missed, onReplay }: PageProps) {
  const nav = useNav();
  const arrive = useArrive();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { sets } = useSets();
  const myWords = wordsOf(mine);
  const [picked, setPicked] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!partner) return null;
  const echo = set.style === 'echo';
  const margin = cmp.scoreA - cmp.scoreB;
  const round = roundIdOf(setId, n);
  const crown = margin === 0 ? 'In sync' : margin > 0 ? 'You take this pool' : `${partner.name} takes this pool`;
  const next = set.status !== 'banked' ? nextBoard(set, me.id) : null;
  const decided = set.length === 3 ? standingOf(set, [me.id, partner.id]).decidedAfter : null;
  const owner = !picked ? undefined : myWords.includes(picked) ? me.id : theirWords.includes(picked) ? partner.id : undefined;
  const found = [...new Set([...myWords, ...theirWords])].map((word) => ({ word, by: [...(myWords.includes(word) ? [me.id] : []), ...(theirWords.includes(word) ? [partner.id] : [])] }));

  const rematch = async (): Promise<void> => {
    setBusy(true);
    try {
      const id = await createSet({ board: set.board, style: set.style, way: set.way, length: set.length }, dict, me);
      arrive(set.way === 'live' ? `/live/${id}` : `/set/${id}/b/1`, { replace: true });
    } catch (err) {
      console.warn('word-tidepool: rematch failed', err);
      setBusy(false);
      toast('A rematch needs a connection. Try again in a moment.');
    }
  };

  return (
    <div className="flex flex-col gap-6" data-testid="result">
      <Card className="text-center">
        <p className="sr-only">{many(cmp.shared.length, 'word')} {echo ? 'echoed' : 'clashed'}. You {cmp.scoreA}, {partner.name} {cmp.scoreB}.</p>
        {echo && (
          <>
            <h2 className="font-display text-3xl font-bold">{ECHO_TIERS[echoTier(cmp.shared.length)]}</h2>
            <p className="text-ink-2">{cmp.scoreA + cmp.scoreB} together</p>
          </>
        )}
        <div className="mt-2 grid grid-cols-[1fr_auto_1fr] items-end gap-3">
          {([[me, cmp.scoreA, margin >= 0, 'You'], [partner, cmp.scoreB, margin <= 0, partner.name]] as const).map(([m, score, up, name], i) => (
            <div key={m.id} className={`min-w-0 ${i === 1 ? 'order-3' : ''}`}>
              <OtterAvatar look={m.otter} size={72} mood={margin === 0 ? 'love' : up ? 'excited' : 'happy'} className={`mx-auto ${margin !== 0 && up ? 'tidepool-roll' : ''}`} />
              <CountUp value={score} className="nums block font-display text-4xl leading-tight font-bold" />
              <p className="truncate font-bold">{name}</p>
            </div>
          ))}
          <span className="order-2 pb-8 text-ink-2" aria-hidden="true">{margin === 0 ? '=' : '·'}</span>
        </div>
        <p className="mt-2"><Badge tone={margin === 0 ? 'accent' : 'neutral'}>{echo && margin !== 0 ? `Top finder: ${margin > 0 ? 'you' : partner.name}` : crown}</Badge></p>
        <p className="mt-3 font-display text-lg leading-snug text-balance">{verdict(set, cmp, myWords, theirWords, round, partner.name)}</p>
        <p className="mt-1 text-sm text-ink-2">“{pickLine(OTTER_LINES, `otter.${round}`)}”</p>
        {onReplay && <Button className="mt-2" size="sm" variant="ghost" onClick={onReplay}>Replay</Button>}
      </Card>

      <div className="flex flex-col gap-2">
        {next !== null && next > n && (
          <Button block size="lg" onClick={() => nav.go(set.way === 'live' && playedAt(set, partner.id, next) === null ? `/live/${setId}` : `/set/${setId}/b/${next}`)}>
            {decided !== null ? 'One more for fun' : set.way === 'live' ? `Ready for pool ${next}` : 'Next pool'}
          </Button>
        )}
        {set.length === 3 && <Button block variant="secondary" onClick={() => nav.go(`/set/${setId}`)}>Set result</Button>}
        {(set.length === 1 || decided !== null) && (
          <Button block variant={next === null ? 'primary' : 'secondary'} loading={busy} disabled={!online || openSets(sets) >= OPEN_SETS} onClick={() => void rematch()}>Rematch</Button>
        )}
        <Button block variant="ghost" onClick={() => nav.go('/')}>Back to the shore</Button>
      </div>

      <section aria-label={echo ? 'Echoes' : 'Clashes'}>
        <h2 className="mb-2 font-display text-xl font-bold">{echo ? 'You both rang' : 'You both reached for'} <span className="nums text-ink-2">{cmp.shared.length}</span></h2>
        <div className="flex flex-wrap gap-1.5" data-testid="shared">
          {cmp.shared.map((w) => <WordChip key={w} word={w} points={echo ? `×2 = ${2 * TRACE_SCORE(w.length)}` : '±0'} picked={picked === w} onPress={setPicked} />)}
        </div>
        {cmp.shared.length === 0 && <p className="text-ink-2">Not one word in common.</p>}
      </section>
      <WordColumns mine={cmp.onlyA} theirs={cmp.onlyB} picked={picked} onPress={setPicked} />
      <GotAway board={board} words={missed} picked={picked} onPress={setPicked} />
      <DeepFinds dict={dict} found={found} picked={picked} onPress={setPicked} />
      <AskedWords words={mine.asked} />
      {picked && <WordPeek board={board} word={picked} owner={owner} onClose={() => setPicked(null)} />}
    </div>
  );
}
