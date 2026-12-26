// One round of Fishy Facts, from the first fake to the summary. What is on screen comes from documents (spec 4.5).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, Menu, Sheet, Skeleton, confirmDialog, toast } from '@/core/ui';
import { ComfortPanel, useResolved } from '@/kits/party-deck-kit';
import { useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { SessionShell } from '@/kits/party-stage-kit';
import type { SessionShellProps } from '@/kits/party-stage-kit';
import { LOG } from '../config';
import { factDeck } from '../decks';
import { useFactsFinish } from '../hooks/useFactsFinish';
import { usePair } from '../hooks/usePair';
import { useMyView } from '../hooks/useViews';
import { nextFactsView, sameView } from '../logic/flow';
import type { FactsView } from '../logic/flow';
import { fakeAt, pickAt, scoreFacts } from '../logic/score';
import type { FactsAnswer, FactsSession as Round, FactsSummary } from '../logic/types';
import { Waiting } from '../parts/Away';
import { Lift } from '../parts/motion';
import { FactReveal } from './FactReveal';
import { FactsSummaryView } from './FactsSummary';
import { PickView } from './PickView';
import { WriteView } from './WriteView';

export type ShellBase = Omit<SessionShellProps, 'children' | 'step' | 'steps' | 'footer' | 'partnerState'>;
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];

const warn = (what: string) => (err: unknown): void => console.warn(LOG, what, err);

/** Seals a step of a resting fact as a skip, without ever showing it (spec 4.6). */
function QuietSkip(p: { sessionId: string; step: number }): null {
  const { status, mine, seal } = useSealedStep<FactsAnswer>(p.sessionId, p.step);
  const sent = useRef(false);
  useEffect(() => {
    if (status !== 'ready' || mine || sent.current) return;
    sent.current = true;
    seal(null).catch((err) => { sent.current = false; warn('resting fact')(err); });
  }, [status, mine, seal]);
  return null;
}

export function FactsSession({ session }: { session: Round }): JSX.Element {
  const nav = useNav();
  const { me, partner, other, seats, seat } = usePair();
  const { online } = useConnection();
  const { markWatched } = useSession(session.id);
  const all = useSealedAll<FactsAnswer>(session.id);
  const view = useMyView(session.id);
  const facts = session.config.facts;
  const n = facts.length;
  const ended = session.finishedAt !== undefined;

  // ---- facts that rest since the deal: nobody sees them, nobody waits for them. The summary, once written, stands.
  const resolved = useResolved(factDeck, facts.map((f) => f.id));
  const settled = ended || resolved.status !== 'loading';
  const resting = useMemo(() => (session.summary ? [] : resolved.cards.flatMap((c, f) => (c.source === 'resting' && !c.stale ? [f] : []))),
    [session.summary, resolved.cards]);
  const visible = useMemo(() => facts.map((_, f) => f).filter((f) => !resting.includes(f)), [facts, resting]);

  const loaded = useSealedStep<FactsAnswer>(session.id, 0).status === 'ready' && !view.loading && settled;

  // ---- the state machine
  const [shown, setShown] = useState<FactsView | null>(null);
  const [due, setDue] = useState(false);
  const [justSealed, setJustSealed] = useState<number[]>([]);
  const [keepGoing, setKeepGoing] = useState(false);
  /** Reveals I am done with. The last ones are reported to play-kit only after the finish, see `next` below. */
  const [passed, setPassed] = useState<number[]>([]);
  const [wrapped, setWrapped] = useState(false);
  const [lift, setLift] = useState<{ n: number; words?: string }>({ n: 0 });
  const [comfort, setComfort] = useState(false);
  const again = useCallback(() => setDue(true), []);

  const mine = useMemo(() => [...new Set([...all.mine.map((e) => e.step), ...justSealed])], [all.mine, justSealed]);
  const sealedByThem = useMemo(() => (partner ? session.sealed[partner.id] ?? [] : []), [partner, session.sealed]);
  const open = all.revealedSteps;
  /** Sealed by both, but this phone has not been given the content yet (it is offline, or a moment behind). */
  const onItsWay = sealedByThem.some((i) => mine.includes(i) && !open.includes(i));
  const theirs = useMemo(() => sealedByThem.filter((i) => open.includes(i) || !mine.includes(i)), [sealedByThem, open, mine]);
  /** Picks with nothing to show: somebody let that fact swim by. */
  const empty = useMemo(() => facts.flatMap((_, f) => (open.includes(n + f) && (pickAt(all.mine, f, n) === null || pickAt(all.partner, f, n) === null) ? [n + f] : [])),
    [facts, n, open, all]);
  const seen = useMemo(() => session.watched[me.id] ?? [], [session.watched, me.id]);
  const finished = view.doc.finishedAt !== undefined;
  const input = {
    n, flow: session.config.flow, mine, theirs, watched: [...seen, ...passed, ...empty], keepGoing, finished: finished || wrapped, ended, resting,
  };
  const latest = useRef(input);
  latest.current = input;

  const kind = shown?.kind;
  const f = shown && 'f' in shown ? shown.f : undefined;
  useEffect(() => {
    // After a reload my newest answers may arrive a moment after the first ones: never stay on a step that is sealed.
    const stale = (kind === 'write' && all.mine.some((e) => e.step === f)) || (kind === 'pick' && all.mine.some((e) => e.step === n + f!));
    // The round was wrapped up on the other phone, or this fact went to rest while it was in front of me.
    const gone = (ended && (kind === 'write' || kind === 'pick')) || (f !== undefined && resting.includes(f));
    if (!loaded || !(shown === null || due || stale || gone || kind === 'waiting')) return;
    const next = nextFactsView(latest.current);
    if (due) setDue(false);
    if (!shown || !sameView(shown, next)) setShown(next);
  });

  // Openings without a show of their own are ticked off at once, so the lobby never promises them.
  useEffect(() => {
    if (!loaded || all.allRevealed) return;
    const quiet = open.filter((i) => (i < n || empty.includes(i)) && !seen.includes(i));
    if (quiet.length) markWatched(quiet).catch(warn('watched'));
  }, [loaded, all.allRevealed, open, empty, n, seen, markWatched]);

  // ---- the result
  const computed = useMemo<FactsSummary | undefined>(() => {
    if (session.summary) return session.summary;
    if (!seats || !(all.allRevealed || wrapped)) return undefined;
    const [x, y] = seat === 0 ? [all.mine, all.partner] : [all.partner, all.mine];
    return scoreFacts(facts, seats, x, y, resting);
  }, [session.summary, facts, seats, seat, all, wrapped, resting]);
  const atEnd = kind === 'summary';
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = !finished;
  const result = useFactsFinish(session, atEnd ? computed : undefined, view);
  useEffect(() => {
    if (atEnd && finished) markWatched().catch(warn('watched'));
  }, [atEnd, finished, markWatched]);

  // ---- wrap up here
  const closed = visible.filter((i) => open.includes(n + i) && input.watched.includes(n + i) && !empty.includes(n + i));
  const canWrap = !ended && !finished && !wrapped && closed.length > 0 && visible.some((i) => !open.includes(n + i));
  const wrapUp = async (): Promise<void> => {
    if (!await confirmDialog({
      title: 'Wrap up here?', body: 'The round ends for both of you with the facts you have seen so far. The rest swim off.', confirmLabel: 'Wrap up', cancelLabel: 'Keep playing',
    })) return;
    setWrapped(true);
    again();
  };

  const base: ShellBase = {
    title: 'Fishy Facts', me, partner: other, onExit: () => nav.go('/', { replace: true }),
    menu: (
      <Menu label="Round options" items={[
        canWrap && { label: 'Wrap up here', onSelect: () => void wrapUp() },
        { label: 'Comfort', onSelect: () => setComfort(true) },
      ]} />
    ),
  };
  const extras: ReactNode = (
    <>
      {ended ? null : resting.flatMap((i) => [i, n + i]).filter((i) => !all.mine.some((e) => e.step === i)).map((i) => <QuietSkip key={i} sessionId={session.id} step={i} />)}
      <Sheet open={comfort} onClose={() => setComfort(false)} title="Comfort"><ComfortPanel /></Sheet>
    </>
  );

  if (!shown) return <SessionShell {...base}>{extras}<Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="5rem" /></SessionShell>;

  const sealed = (step: number, words?: string): void => {
    setJustSealed((l) => [...l, step]);
    setKeepGoing(false);
    setLift((l) => (words === undefined ? { n: 0 } : { n: l.n + 1, words }));
    again();
  };
  const reopened = (step: number): void => setJustSealed((l) => l.filter((i) => i !== step));
  /** Earlier facts I may look back at: in a fact-by-fact round only the ones that are not out yet. */
  const lookBack = (offset: number): number[] => visible.filter((i) => all.mine.some((e) => e.step === offset + i)
    && (session.config.flow === 'batch' || !open.includes(offset + i)));
  const bounced = (back: FactsView) => (step: number): void => { // the seal did not go through: the step is open again
    setJustSealed((l) => l.filter((i) => i !== step));
    setShown(back);
    toast('That did not seal. Try once more.', { tone: 'warn' });
  };
  const nextLeads = nextFactsView({ ...input, mine: [...mine, ...(kind === 'write' ? [f!] : kind === 'pick' ? [n + f!] : [])] });

  if (shown.kind === 'write') {
    // "The line-up is ready" while I am still writing: the next thing is mine already, no need to hurry.
    const ready = facts.some((_, i) => input.mine.includes(n + i) && open.includes(n + i) && !input.watched.includes(n + i)) ? 'reveal'
      : visible.some((i) => open.includes(i) && !mine.includes(n + i)) ? 'lineup' : null;
    return (
      <WriteView key={shown.f} base={base} session={session} f={shown.f} visible={visible} extras={extras} lift={lift} ready={ready} back={lookBack(0)}
        onSealed={sealed} onUnsealed={reopened} onBounced={bounced(shown)} />
    );
  }

  if (shown.kind === 'pick') {
    const f = shown.f;
    return open.includes(f) ? (
      <PickView key={f} base={base} session={session} f={f} visible={visible} extras={extras}
        fakes={(i) => ({ mine: fakeAt(all.mine, i), theirs: fakeAt(all.partner, i) })} leadsToReveal={nextLeads.kind === 'reveal'} back={lookBack(n)}
        onSealed={sealed} onUnsealed={reopened} onBounced={bounced(shown)} />
    ) : <SessionShell {...base}>{extras}<Skeleton variant="card" height="9rem" /><Skeleton variant="card" height="14rem" /></SessionShell>;
  }

  if (shown.kind === 'reveal') {
    const i = shown.f;
    const my = all.mine.find((e) => e.step === n + i);
    const their = all.partner.find((e) => e.step === n + i);
    const rest = visible.filter((k) => k !== i && open.includes(n + k) && !input.watched.includes(n + k));
    const last = rest.length === 0 && (all.allRevealed || ended);
    // Play-kit lists a round only while something in it is unwatched or it is finished. So the reveal that leads to the
    // summary is reported after the finish, not before: whoever leaves in between still finds it in the lobby.
    const next = (steps: number[], toEnd: boolean): void => {
      haptics.tap();
      setPassed((l) => [...l, ...steps]);
      if (!toEnd) markWatched(steps).catch(warn('watched'));
      setLift({ n: 0 });
      again();
    };
    return (
      <SessionShell {...base} step={visible.indexOf(i)} steps={visible.length} footer={(
        <>
          <Button size="lg" block onClick={() => next([n + i], last)}>{last ? 'See the round' : 'Next'}</Button>
          {!last && all.allRevealed ? <Button variant="ghost" block className="mt-1" onClick={() => next([i, ...rest].map((k) => n + k), true)}>Skip to the summary</Button> : null}
        </>
      )}>
        {extras}
        {my && their ? (
          <FactReveal key={i} session={session} f={i} mine={my} theirs={their} myFake={fakeAt(all.mine, i)} theirFake={fakeAt(all.partner, i)} view={view}
            onSeen={() => { if (!last) markWatched([n + i]).catch(warn('watched')); }} />
        ) : <Skeleton variant="card" height="14rem" />}
      </SessionShell>
    );
  }

  if (shown.kind === 'waiting') {
    const single = session.config.flow === 'fact';
    const headline = onItsWay ? (online ? 'Both in. Hauling up the net…' : 'Sealed. It pops as soon as this phone is back online.')
      : single ? "Sealed. Popping when you're both in."
        : shown.on === 'picks' ? "Picks sealed. It pops when you're both in."
          : `${visible.length === 1 ? 'Your fake is' : `${COUNT_WORDS[visible.length] ?? visible.length} fakes`} sealed and floating.`;
    return (
      <SessionShell {...base} {...(shown.f === undefined ? {} : { step: visible.indexOf(shown.f), steps: visible.length })}>
        {extras}
        <div className="relative flex flex-col gap-4">
          <Lift n={lift.n} words={lift.words} />
          <Waiting headline={headline} seed={session.id} popping={onItsWay} count={single ? 1 : visible.length}
            onKeepGoing={shown.canContinue ? () => { setKeepGoing(true); again(); haptics.tap(); } : undefined} />
        </div>
      </SessionShell>
    );
  }

  return (
    <SessionShell {...base} menu={undefined}>
      {extras}
      {computed ? <FactsSummaryView session={session} summary={computed} view={view} result={result} fresh={firstTime.current === true} />
        : <Skeleton variant="card" height="16rem" />}
    </SessionShell>
  );
}
