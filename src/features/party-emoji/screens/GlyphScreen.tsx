// /m/:id: one glyph. Its state and my seat decide between guessing, watching and the result (spec 3.3 to 3.5).
import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Menu, confirmDialog, toast } from '@/core/ui';
import { PartnerOtter, WaitingPanel } from '@/kits/party-stage-kit';
import { TRIES } from '../config';
import { categoryLabel } from '../content/deck';
import { usePartnerReads, useReading, useWho } from '../hooks/people';
import { useRecentMonths } from '../hooks/useBackground';
import { useResting } from '../hooks/useResting';
import { boardOf } from '../logic/board';
import { triesLeft, worthNow } from '../logic/game';
import { utcMonth } from '../logic/shelf';
import type { GlyphRound, Tier } from '../logic/types';
import { secretOf } from '../logic/veil';
import { cardOf, isResting } from '../store/desk';
import { takeBack, useGlyph, useRounds } from '../store/rounds';
import { seenHere, useMonths } from '../store/shelf';
import { GlyphView } from '../ui/GlyphView';
import { Guesses } from '../ui/Guesses';
import { GuessPanel } from '../ui/GuessPanel';
import type { GuessPanelProps } from '../ui/GuessPanel';
import { DriftedAway, GlyphSkeleton, plainFrame } from '../ui/Page';
import { Tries, Worth } from '../ui/Pips';
import { ResultCard } from '../ui/ResultCard';

export const RESTING_LINE = 'This card is resting. On to the next.';

export function GlyphScreen({ id }: { id: string }) {
  const nav = useNav();
  const { status, round, play } = useGlyph(id);
  const months = useRecentMonths();
  const { rows, loading } = useMonths(months);
  const kept = rows.find((r) => r.id === id);
  const home = status === 'missing' && kept ? `/g/${kept.month}/${id}` : null;
  useEffect(() => {
    if (home) nav.go(home, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home]);
  const { resting, loading: checking } = useResting([round && cardOf(round)]);

  if (status === 'missing' && !home && !loading) return plainFrame({ children: <DriftedAway /> });
  if (!round || checking) return plainFrame({ children: <GlyphSkeleton /> });
  if (isResting(round, resting)) return plainFrame({ children: <DriftedAway title={RESTING_LINE} /> });
  if (round.status === 'abandoned') return plainFrame({ children: <DriftedAway /> });
  if (round.state.outcome === 'dropped') {
    return plainFrame({ children: <DriftedAway title="This one slipped back into the sea." action={<Button onClick={() => nav.go('/make', { replace: true })}>Make a glyph</Button>} /> });
  }
  if (round.state.outcome !== null) return <Result round={round} />;
  return round.iMade ? <Watch round={round} /> : <Reading key={round.id} round={round} play={play} />;
}

function Reading({ round, play }: Pick<GuessPanelProps, 'round' | 'play'>) {
  useReading(round.id);
  return <GuessPanel round={round} play={play} frame={plainFrame} />;
}

function Watch({ round }: { round: GlyphRound }) {
  const nav = useNav();
  const who = useWho();
  const partner = who(round.guesserId);
  const here = usePartnerReads(round.id);
  const { state } = round;
  const secret = secretOf(round.config);
  const [scratch, setScratch] = useState(0);
  const undo = async (): Promise<void> => {
    if (!(await confirmDialog({ title: 'Take this glyph back?', body: 'It leaves the water without a ripple. The run stays as it is.', confirmLabel: 'Take it back' }))) return;
    const r = await takeBack(round.id);
    if (r === 'done') nav.go('/', { replace: true });
    else if (r === 'offline') toast('That needs a connection.', { tone: 'warn' });
    else if (r === 'error') toast('That did not stick. Give it another go.', { tone: 'warn' });
  };
  return plainFrame({
    partnerState: here ? 'thinking' : undefined,
    menu: round.moveCount === 0 && state.guesses.length === 0 ? <Menu label="More" items={[{ label: 'Take it back', onSelect: () => void undo() }]} /> : undefined,
    children: (
      <div className="flex flex-col gap-5" data-testid="watch">
        <div className="rounded-card bg-surface px-2 py-5 shadow-card">
          <GlyphView glyph={state.glyph} spares={state.spares} pocket={secret?.spares.slice(state.spares.length)} />
          <p className="mt-3 px-2 text-center font-display text-2xl leading-tight text-ink" data-testid="my-phrase">{secret?.a}</p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <span className="rounded-pill bg-surface-2 px-3 py-1 text-sm font-bold text-ink">{categoryLabel(state.cat)}</span>
          <Worth value={worthNow(state) as Tier} label={`Worth ${worthNow(state)} now`} />
          <Tries left={triesLeft(state)} of={TRIES} />
        </div>
        <div role="status"><Guesses guesses={state.guesses.map((g) => g.t)} warm={boardOf(state).warm} title={state.guesses.length ? 'Guesses so far' : undefined} /></div>
        {here ? (
          <button type="button" onClick={() => setScratch((n) => n + 1)} className="mx-auto flex min-h-11 flex-col items-center gap-2" data-testid="looking" aria-label={`${partner.name} is looking at it`}>
            <PartnerOtter key={scratch} who={partner} mood={scratch % 2 ? 'delighted' : 'curious'} size={72} silent />
            <span className="font-semibold text-ink-2">{partner.name} is looking at it</span>
          </button>
        ) : (
          <WaitingPanel headline="Floating" actions={[
            { label: 'Make another', onPress: () => nav.go('/make') }, { label: 'Write a phrase for later', onPress: () => nav.go('/bottles') },
          ]} />
        )}
      </div>
    ),
  });
}

/** The oldest glyph that waits for my guess, this one left out. */
export function useNextForMe(except?: string): GlyphRound | undefined {
  const { rounds } = useRounds();
  const open = useMemo(() => rounds.filter((r) => r.status === 'active' && !r.iMade && r.id !== except).sort((a, b) => a.startedAt - b.startedAt), [rounds, except]);
  const { resting, loading } = useResting(useMemo(() => open.map(cardOf), [open]));
  return loading ? undefined : open.find((r) => !isResting(r, resting));
}

function Result({ round }: { round: GlyphRound }) {
  const nav = useNav();
  const me = useMe();
  const month = utcMonth(round.finishedAt ?? round.updatedAt);
  const { rows } = useMonths(useMemo(() => [month], [month]));
  const row = rows.find((r) => r.id === round.id);
  const next = useNextForMe(round.id);
  useEffect(() => { seenHere.add(round.id); }, [round.id]);
  return plainFrame({
    menu: <Menu label="More" items={[{ label: 'Shelf', onSelect: () => nav.go('/shelf') }]} />,
    footer: (
      <div className="flex flex-wrap gap-2">
        {next && <Button variant="secondary" className="flex-1" onClick={() => nav.go(`/m/${next.id}`, { replace: true })}>Next one for you</Button>}
        <Button className="flex-1" onClick={() => nav.go('/make', { replace: true })}>{round.guesserId === me.id ? 'Send one back' : 'Make another'}</Button>
      </div>
    ),
    children: <ResultCard key={round.id} round={round} row={row} />,
  });
}
