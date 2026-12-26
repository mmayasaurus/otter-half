// One session, from the first card to the summary. What is on screen comes from documents (spec 4.5).
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Ellipsis, FastForward } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { Button, Menu, Skeleton, confirmDialog } from '@/core/ui';
import { useResolved } from '@/kits/party-deck-kit';
import { barnacle, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import { SessionShell } from '@/kits/party-stage-kit';
import { Lift } from '../components/Lift';
import { QuietSkip } from '../components/QuietSkip';
import { Waiting } from '../components/Waiting';
import { DECKS } from '../decks';
import { useConfSessions } from '../hooks/useConfSessions';
import { useFinish, useTitles } from '../hooks/useFinish';
import { useLater } from '../hooks/useLater';
import { useLiveLink } from '../hooks/useLiveLink';
import { usePair } from '../hooks/usePair';
import { useSessionNotes } from '../hooks/useViews';
import { nextView, sameView } from '../logic/flow';
import type { FlowInput, View } from '../logic/flow';
import { scoreNever, scoreWhich } from '../logic/score';
import { debateOf, storyOf, storyOfBoth } from '../logic/stories';
import { isNewTitle, titleId } from '../logic/titles';
import { DECK_TITLES } from '../logic/types';
import type { ConfSession, Summary } from '../logic/types';
import { AnswerStep } from './Answer';
import { Reveal } from './Reveal';
import { SummaryView } from './Summary';

const NOBODY: readonly number[] = [];

export function SessionView({ session }: { session: ConfSession }) {
  const nav = useNav();
  const { me, partner, other, seats, seat } = usePair();
  const { online } = useConnection();
  const { markWatched } = useSession(session.id);
  const all = useSealedAll<string, string>(session.id);
  const notes = useSessionNotes(session.id);
  const { canBank, resumeOf } = useConfSessions();
  const { titles } = useTitles();
  const later = useLater(notes);
  const { deck } = session.config;
  const n = session.steps.length;
  const indexes = useMemo(() => session.steps.map((_, i) => i), [session.steps]);
  const theirs = partner ? session.sealed[partner.id] ?? NOBODY : NOBODY;
  const answerOf = useCallback((list: typeof all.mine, i: number) => list.find((e) => e.step === i), []);

  // ---- cards that are resting by now are skipped for both of us, and nobody is told why (spec 4.6)
  const ids = useMemo(() => (session.summary ? [] : session.steps.map((s) => s.cardId)), [session.summary, session.steps]);
  const resolved = useResolved(DECKS[deck], ids);
  const settled = Boolean(session.summary) || resolved.status !== 'loading';
  const hidden = useMemo(() => (session.summary || resolved.status !== 'ready' ? [] : indexes.filter((i) => {
    const d = resolved.cards[i];
    return d?.source === 'resting' && !d.stale;
  })), [session.summary, resolved, indexes]);
  const visible = useMemo(() => indexes.filter((i) => !hidden.includes(i)), [indexes, hidden]);
  const loaded = useSealedStep<string, string>(session.id, 0).status === 'ready' && !notes.loading && settled;

  // ---- the state machine
  const [shown, setShown] = useState<View | null>(null);
  const [due, setDue] = useState(false);
  const [justSealed, setJustSealed] = useState<number[]>([]);
  const [kept, setKept] = useState<number[]>([]);
  const [peek, setPeek] = useState<number | null>(null);
  /** The step I took my answer back from: its old entry may linger for a moment. */
  const [reopened, setReopened] = useState<number | null>(null);
  /** Reveals I am done with on this visit. */
  const [passed, setPassed] = useState<number[]>([]);
  const [wrapping, setWrapping] = useState(false);
  const [lift, setLift] = useState(0);
  const [skipLine, setSkipLine] = useState<string | null>(null);
  const [said, setSaid] = useState('');
  const revealsShown = useRef(0);

  const where = shown?.kind === 'answer' || shown?.kind === 'reveal' ? shown.kind : 'other';
  const current = shown && 'step' in shown ? shown.step : undefined;
  const live = useLiveLink(session.id, where, current, shown?.kind === 'answer' && theirs.includes(shown.step));

  const mineSteps = useMemo(() => (wrapping ? indexes : [...new Set([...all.mine.map((e) => e.step), ...justSealed, ...hidden])]), [wrapping, indexes, all.mine, justSealed, hidden]);
  /** Nothing to pop here: somebody skipped it, or the card is resting. */
  const empty = useMemo(() => indexes.filter((i) => hidden.includes(i) || answerOf(all.mine, i)?.answer === null || answerOf(all.partner, i)?.answer === null),
    [indexes, hidden, all, answerOf]);
  const watched = useMemo(() => [...new Set([...(session.watched[me.id] ?? []), ...(notes.mine.watched ?? []), ...passed, ...empty])], [session.watched, me.id, notes.mine.watched, passed, empty]);
  const input: FlowInput = {
    steps: n, reveal: session.reveal, live: session.pace === 'live' && live.present, mine: mineSteps, theirs,
    revealed: all.revealedSteps, watched, kept: [...kept, ...empty], finished: notes.mine.finishedAt !== undefined,
  };
  const latest = useRef(input);
  latest.current = input;

  useEffect(() => {
    // After a reload my newest answers can arrive a moment after the first ones, and a card can start resting while I
    // look at it: never stay on a card that is settled.
    const stale = shown?.kind === 'answer' && peek === null && (hidden.includes(shown.step) || wrapping || (reopened !== shown.step && answerOf(all.mine, shown.step) !== undefined));
    const gone = shown?.kind === 'reveal' && hidden.includes(shown.step);
    if (!loaded || !(shown === null || due || stale || gone || shown.kind === 'waiting')) return;
    const next = nextView(latest.current);
    if (due) setDue(false);
    if (!shown || !sameView(shown, next)) setShown(next);
  });

  // A step with nothing to pop is ticked off, so the lobby never promises a reveal that is not there.
  useEffect(() => {
    if (!loaded || all.allRevealed) return;
    const tick = empty.filter((i) => all.revealedSteps.includes(i) && !(session.watched[me.id] ?? []).includes(i));
    if (tick.length) markWatched(tick).catch((err) => console.warn('[party-confessions] watched', err));
  }, [loaded, all, empty, session.watched, me.id, markWatched]);

  const again = useCallback(() => { setPeek(null); setDue(true); }, []);

  // ---- the result
  const summary = useMemo<Summary | undefined>(() => {
    if (session.summary) return session.summary;
    if (!seats || !all.allRevealed || !settled) return undefined;
    const [x, y] = seat === 0 ? [all.mine, all.partner] : [all.partner, all.mine];
    const resting = new Set(hidden);
    return deck === 'which' ? scoreWhich(session.steps, x, y, seats, resting) : scoreNever(n, x, y, seats, resting);
  }, [session.summary, session.steps, seats, seat, all, settled, hidden, deck, n]);
  const atEnd = shown?.kind === 'summary';
  const ended = notes.mine.finishedAt !== undefined;
  const firstTime = useRef<boolean | null>(null);
  if (atEnd && firstTime.current === null) firstTime.current = !ended;
  const result = useFinish(session, atEnd ? summary : undefined, notes);
  // Play-kit lists a session only while something in it is unwatched or it is finished. So the last reveal is reported
  // after the finish, not before: whoever leaves in between still finds it in the lobby.
  useEffect(() => {
    if (atEnd && ended) markWatched().catch((err) => console.warn('[party-confessions] watched', err));
  }, [atEnd, ended, markWatched]);

  /** "Tell me later" for one card, whatever it is about. */
  const laterFor = (i: number) => {
    const { text } = session.steps[i]!;
    if (deck === 'which') return later(i, debateOf(text));
    const [x, y] = [answerOf(all.mine, i)?.answer, answerOf(all.partner, i)?.answer];
    const row = summary?.kind === 'never' ? summary.rows[i] : undefined;
    const mine = row ? (seat === 0 ? row.x : row.y) : x;
    const their = row ? (seat === 0 ? row.y : row.x) : y;
    return mine === 'have' && their === 'have' ? later(i, storyOfBoth(text)) : later(i, storyOf(other.name, text), other.id);
  };
  const see = (steps: readonly number[]): void => {
    const next = [...new Set([...(notes.mine.watched ?? []), ...steps])].sort((x, y) => x - y);
    if (next.length > (notes.mine.watched ?? []).length) notes.patch({ watched: next }).catch((err) => console.warn('[party-confessions] watched', err));
  };

  const wrapUp = async (): Promise<void> => {
    const left = indexes.filter((i) => !mineSteps.includes(i)).length;
    if (left === 0 || !await confirmDialog({
      title: 'Skip the rest of this stack?', body: 'Everything you have both answered still pops, titles and stories included.', confirmLabel: 'Wrap it up', cancelLabel: 'Keep going',
    })) return;
    setWrapping(true);
    again();
  };
  const base = {
    title: DECK_TITLES[deck], me, partner: other, partnerState: live.state, onExit: () => nav.go('/', { replace: true }),
    menu: shown?.kind === 'answer' || (shown?.kind === 'reveal' && mineSteps.length < n)
      ? <Menu label="Stack options" icon={Ellipsis} items={[{ label: 'Wrap it up here', icon: FastForward, onSelect: () => void wrapUp() }]} /> : undefined,
  };
  // One at a time: in a per-session stack the last answer sends the whole pack.
  const toSkip = !loaded ? undefined : (wrapping ? indexes : hidden).find((i) => !answerOf(all.mine, i));
  const quiet = toSkip === undefined || session.summary ? null : <QuietSkip key={`skip-${toSkip}`} sessionId={session.id} step={toSkip} />;

  const screen = (): ReactNode => {
    if (!shown) return <SessionShell {...base}>{quiet}<Skeleton variant="card" height="8rem" /><Skeleton variant="card" height="10rem" /></SessionShell>;

    if (shown.kind === 'answer') {
      const index = peek ?? shown.step;
      const place = visible.indexOf(index);
      return (
        <AnswerStep key={index} session={session} index={index} base={base} quiet={quiet} lift={lift} hostLine={skipLine} focus={said !== ''}
          place={place} count={visible.length}
          ready={session.reveal === 'per-step' && all.revealedSteps.some((i) => !watched.includes(i))}
          onBack={place > 0 ? () => setPeek(visible[place - 1]!) : undefined}
          onForward={peek !== null ? () => setPeek(visible[place + 1] === shown.step ? null : visible[place + 1] ?? null) : undefined}
          onUnsealed={() => { setReopened(index); setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); setPeek(null); }}
          onSealed={(skipped) => {
            setJustSealed((l) => [...l, index]);
            setReopened(null);
            setSaid(`${skipped ? 'Skipped' : 'Sealed'}. Card ${place + 1} of ${visible.length}.`);
            setSkipLine(skipped ? barnacle.line('skip', `${session.id}:${index}`) : null);
            if (skipped) setKept((l) => [...l, index]);
            else setLift(performance.now());
            again();
          }}
          onFailed={() => { setJustSealed((l) => l.filter((i) => i !== index)); setShown({ kind: 'answer', step: index }); }} />
      );
    }

    if (shown.kind === 'reveal') {
      const i = shown.step;
      const mine = answerOf(all.mine, i);
      const their = answerOf(all.partner, i);
      const rest = indexes.filter((k) => k > i && all.revealedSteps.includes(k) && !watched.includes(k));
      const last = rest.length === 0 && mineSteps.length === n && all.allRevealed;
      const next = (steps: readonly number[], toEnd: boolean): void => {
        haptics.tap();
        see(steps);
        setPassed((l) => [...l, ...steps]);
        if (toEnd) again(); else void markWatched([...steps]).then(again, again);
      };
      return (
        <SessionShell {...base} step={visible.indexOf(i)} steps={visible.length} footer={(
          <>
            <Button size="lg" block onClick={() => next([i], last)}>{last ? 'See the summary' : 'Next'}</Button>
            {!last && all.allRevealed ? <Button variant="ghost" block className="mt-1" onClick={() => next(all.revealedSteps, true)}>Skip to the summary</Button> : null}
          </>
        )}>
          {quiet}
          {mine?.answer && their?.answer && seats ? (
            <Reveal key={i} session={session} index={i} seats={seats} mine={mine} theirs={their} first={revealsShown.current === 0} later={laterFor(i)}
              heldBefore={(holder) => !isNewTitle(titles.get(titleId(session.steps[i]!.cardId, holder)), session.id)}
              remoteCase={live.caseStart} onCase={live.sendCase}
              onSeen={() => {
                revealsShown.current += 1;
                see([i]);
                if (!last) markWatched([i]).catch((err) => console.warn('[party-confessions] watched', err));
              }} />
          ) : <Skeleton variant="card" height="12rem" />}
        </SessionShell>
      );
    }

    if (shown.kind === 'waiting') {
      const { step } = shown;
      const bothIn = step === undefined ? theirs.length === n && all.mine.length === n : theirs.includes(step);
      const headline = bothIn ? (online ? 'Both in. Ready to pop.' : 'Sealed. It pops as soon as this phone is back online.')
        : step !== undefined || (session.pace === 'live' && live.present) ? "Sealed. Popping when you're both in." : 'Sealed and floating.';
      return (
        <SessionShell {...base} {...(step === undefined ? {} : { step: visible.indexOf(step), steps: visible.length })}>
          {quiet}
          <div className="relative flex flex-col gap-4">
            <Lift at={lift} />
            <Waiting deck={deck} headline={headline} seed={session.id} popping={bothIn} short={step !== undefined}
              count={step === undefined ? all.mine.filter((e) => e.answer !== null).length : 1}
              onKeepGoing={shown.canContinue && step !== undefined ? () => { setKept((l) => [...l, step]); again(); sfx.play('tap'); } : undefined} />
          </div>
        </SessionShell>
      );
    }

    return (
      <SessionShell {...base}>
        {summary ? (
          <SummaryView session={session} summary={summary} notes={notes} result={result} fresh={firstTime.current === true} titles={titles}
            canDeal={canBank && !resumeOf(deck)} laterFor={laterFor} />
        ) : <Skeleton variant="card" height="14rem" />}
      </SessionShell>
    );
  };

  return (
    <>
      <p role="status" aria-live="polite" className="psk-sr-only">{said}</p>
      {screen()}
    </>
  );
}
