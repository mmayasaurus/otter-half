// /tails/m/:id: one set of Tall Tails, whatever it is waiting for (spec 3.10, 4.9).
import { useEffect, useMemo, useRef } from 'react';
import type { JSX, ReactNode } from 'react';
import { MatchShell, useMatch } from '@/core/match';
import { useNav } from '@/core/nav';
import { Button, Card, Currency, EmptyState, Screen, Skeleton, toast } from '@/core/ui';
import { celebrate, haptics, sfx } from '@/core/fx';
import { useResolved } from '@/kits/party-deck-kit';
import { useFinishReceipt } from '@/kits/party-play-kit';
import { WaitingPanel } from '@/kits/party-stage-kit';
import { HOW_TAILS } from '../content/tips';
import { categoryDeck } from '../decks';
import { usePair } from '../hooks/usePair';
import { useTailsFinish } from '../hooks/useTails';
import { useTaleSecret } from '../hooks/useTaleSecret';
import { useMyTailView } from '../hooks/useViews';
import { guessedTales, nextTailsView, tailsGame } from '../logic/tails';
import type { TailsMatch } from '../logic/tails';
import { useAwayActions } from '../parts/Away';
import { FinGlyph } from '../parts/glyphs';
import { Timeline } from '../parts/tales';
import { useTaleEditor } from './TaleEditor';
import { GuessedTale, MyTaleLanded } from './TaleReveal';
import { TaleGuess } from './TaleGuess';

const RESIGN = { label: 'Call off the set', title: 'Call off this set?', body: 'It ends here for both of you, without a winner. The tales you have guessed stay in the tale book.' };
const RULES = <ol className="flex flex-col gap-3 pb-2">{HOW_TAILS.map((t, i) => <li key={t} className="flex gap-3 leading-snug"><span aria-hidden="true" className="nums font-display text-lg font-semibold leading-snug text-primary">{i + 1}</span><span>{t}</span></li>)}</ol>;

export function TailsSet({ id }: { id: string }): JSX.Element {
  const nav = useNav();
  const match = useMatch(tailsGame, id);
  const { me, partner, other } = usePair();
  const view = useMyTailView(id);
  const doc = match.match as TailsMatch | undefined;
  const { mySeat: seat, state, online } = match;
  const home = (): void => nav.go('/', { replace: true });
  const secret = useTaleSecret(id, doc, seat);
  const receipt = useFinishReceipt(id);

  // The set is over: pay, record and tidy, once.
  const rows = useMemo(() => (doc && seat !== null ? [{ id, match: doc, seat }] : []), [doc, seat, id]);
  const settled = useMemo(() => () => view.doc.settledAt !== undefined, [view.doc.settledAt]);
  useTailsFinish(rows, settled, !view.loading);

  const table = state?.phase === 'guess' ? state.tales[state.k] : undefined;
  const cat = useResolved(categoryDeck, table ? [table.cat.id] : []);
  const card = cat.cards[0];
  const resting = Boolean(table && card?.source === 'resting' && !card.stale);

  const next = state && seat !== null && !view.loading ? nextTailsView(state, seat, view.doc.seen, secret.pending !== null) : null;
  const key = next ? `${next.kind}:${'k' in next ? next.k : state!.k}` : '';
  const top = useRef<HTMLDivElement>(null);
  useEffect(() => { top.current?.closest('.oh-screen__body')?.scrollTo({ top: 0 }); }, [key]);

  // A set that just ended in front of me.
  const cheered = useRef(false);
  const final = next?.kind === 'final';
  const outcome = match.outcome;
  useEffect(() => {
    if (!final || cheered.current || view.doc.settledAt !== undefined) return;
    cheered.current = true;
    sfx.play('success');
    haptics.success();
    if (outcome === 'win') celebrate('shells');
  }, [final, outcome, view.doc.settledAt]);

  if (match.missing) {
    return <Screen title="Tall Tails" back={home}><EmptyState icon="🌊" title="This set drifted off." body="It was put away a while ago. Every tale you guessed is in the tale book." action={<Button onClick={home}>Back to Something Fishy</Button>} /></Screen>;
  }
  if (!state || seat === null || !next) {
    return <MatchShell game={tailsGame} match={match} onBack={home} onLobby={home}><Skeleton variant="card" height="14rem" /></MatchShell>;
  }

  const seen = (k: number): void => {
    haptics.tap();
    view.patch({ seen: [...new Set([...view.doc.seen, k])] }).catch(() => toast('That did not stick. Try once more.', { tone: 'warn' }));
  };
  const names: [string, string] = seat === 0 ? [me.name, other.name] : [other.name, me.name];
  const over = match.status !== 'active';
  const frame = (body: ReactNode, banner: { title: string; detail?: string; tone?: 'you' | 'them' | 'good' | 'neutral' }, footer?: ReactNode): JSX.Element => (
    <MatchShell game={tailsGame} match={{ ...match, resign: match.callOff }} title="Tall Tails" subtitle={`Tale ${Math.min(state.k + 1, state.n)} of ${state.n}`} rules={RULES} resign={RESIGN} effects={false}
      onBack={home} onLobby={home} footer={footer} banner={() => ({ tone: 'neutral', ...banner })} showRematch={partner !== null}
      playerDetail={(p) => <span className="nums flex items-center gap-1 text-[0.9375rem] font-extrabold text-ink" data-fins={state.fins[p.seat]}><FinGlyph size={18} className="text-primary" />{state.fins[p.seat]}<span className="sr-only"> fins</span></span>}
      result={receipt && (receipt.shells > 0 || receipt.pearls > 0) && next.kind === 'final' ? (
        <p className="flex items-center justify-center gap-3 text-sm font-bold text-ink-2">Brought home {receipt.shells > 0 ? <Currency kind="shells" amount={receipt.shells} size="sm" signed /> : null}{receipt.pearls > 0 ? <Currency kind="pearls" amount={receipt.pearls} size="sm" signed /> : null}</p>
      ) : undefined}>
      <div ref={top} className="flex w-full flex-col gap-4">{body}</div>
    </MatchShell>
  );
  const timeline = <Timeline tales={state.tales} names={names} />;

  if (match.status === 'abandoned') {
    return frame(timeline, { title: 'This set was called off.', detail: state.tales.length ? 'Here is how far it got.' : 'Nobody had told a tale yet.' });
  }
  switch (next.kind) {
    case 'result': return frame(<MyTaleLanded key={next.k} matchId={id} k={next.k} tale={state.tales[next.k]!} onNext={() => seen(next.k)} />, { title: 'Your tale came back', tone: 'you' });
    case 'reveal': return frame(<GuessedTale key={next.k} matchId={id} k={next.k} tale={state.tales[next.k]!} view={view} onNext={() => seen(next.k)} />, { title: `${other.name}'s tale, opened`, tone: 'you' });
    case 'checking': return frame(
      <Card padded="lg" className="text-center">
        <p className="font-display text-xl font-semibold" role="status">Checking the net…</p>
        {secret.slow ? <p role="status" className="mt-2 text-[0.9375rem] text-ink-2">The tide is slow. Your guess is locked in and will land.</p> : null}
      </Card>, { title: 'Your guess is locked in', tone: 'you' });
    case 'final': {
      const [mine, theirs] = [state.fins[seat], state.fins[seat === 0 ? 1 : 0]];
      const learned = guessedTales(state).length * 2;
      return frame(timeline, {
        title: mine === theirs ? 'Dead heat.' : `This set goes to ${mine > theirs ? me.name : other.name}.`,
        detail: `${mine} to ${theirs} on fins. ${learned} true things learned.`, tone: 'good',
      });
    }
    case 'guess':
      if (cat.status === 'loading') return frame(<Skeleton variant="card" height="16rem" />, { title: `A tale from ${other.name}`, tone: 'you' });
      if (resting) {
        return frame(
          <Card padded="lg" className="text-center">
            <p className="mb-4 font-display text-lg font-semibold">This card is resting. On to the next.</p>
            <Button size="lg" block loading={match.busy} disabled={!online} onClick={() => void match.play({ t: 'pass' })}>Next tale</Button>
          </Card>, { title: `A tale from ${other.name}`, tone: 'you' });
      }
      return frame(<TaleGuess key={state.k} id={`${id}:${state.k}`} tale={table!} teller={other.name} online={online} lockIn={secret.lockIn} onPass={() => match.play({ t: 'pass' })} />,
        { title: `A tale from ${other.name}`, detail: 'Find the fib', tone: 'you' });
    case 'tell': return <Telling key={state.k} id={id} k={state.k} home={home} frame={frame} />;
    default: return frame(
      <>
        {resting && !over ? <Card className="text-center font-semibold">This card is resting. On to the next.</Card> : null}
        <AwayFromSet headline={state.phase === 'guess' ? 'Your tale is out there.' : `${other.name} is thinking up a tale.`} />
        {timeline}
      </>, { title: state.phase === 'guess' ? `${other.name} is looking for the fib` : `${other.name} has the pen`, tone: 'them' });
  }
}

function Telling(p: { id: string; k: number; home: () => void; frame: (body: ReactNode, banner: { title: string; detail?: string; tone?: 'you' }, footer?: ReactNode) => JSX.Element }): JSX.Element {
  const editor = useTaleEditor({ matchId: p.id, k: p.k, onSent: () => {}, onSaved: () => { toast('Your tale is on the desk.'); p.home(); } });
  return p.frame(editor.body, { title: 'Your tale to tell', detail: 'Two truths, one fib', tone: 'you' }, editor.footer);
}

function AwayFromSet({ headline }: { headline: string }): JSX.Element {
  const nav = useNav();
  const away = useAwayActions();
  return <WaitingPanel headline={headline} actions={[...(away.deal ? [{ label: 'Deal a fishy round', onPress: () => nav.go('/new') }] : [away.sandbar]), away.solo]} />;
}
