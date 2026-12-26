// Development only: App.tsx imports this behind import.meta.env.DEV. A bench that makes real dips without playing a
// game (the two-phone scenario uses it), and still previews of states that take days to reach: /dev?view=<screen>:<state>:<twist>,
// for example reveal:pair-seen:split, card:sealed, beach, rope, strip.
import { useState } from 'react';
import { useNav } from '@/core/nav';
import { useMe, usePartner } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Button, Card, Screen, TextField } from '@/core/ui';
import { ARCADE_GAMES, formatScore, submitRun } from '@/kits/arcade-kit';
import type { ChallengeEntry, DailyView } from '@/kits/arcade-kit';
import type { Dip } from '../hooks/useDip';
import { useDip } from '../hooks/useDip';
import { keyOfDayNumber, dayNumber } from '../logic/dayMath';
import type { DipState } from '../logic/dipState';
import { CeremonyScreen } from '../sections/Ceremony';
import { RopeCard } from '../sections/KelpTugCard';
import { ShorelineStrip } from '../sections/ShorelineStrip';
import { TodayCard } from '../sections/TodayCard';
import Widget from '../Widget';
import { Beach } from './ShorelineScreen';

/** Keeps the day it was opened on, like a game that is still running at midnight: that one run may land a day late. */
function TestDip() {
  const today = useToday();
  const [raftDay] = useState(today);
  const { view, state, variant } = useDip(raftDay);
  const [score, setScore] = useState('');
  const [note, setNote] = useState('');
  if (!view) return <p>No pool for {raftDay}.</p>;
  const fallback = variant ? Math.round((variant.par.floor + variant.par.target) / 2) : 100;
  const submit = async (): Promise<void> => {
    try {
      const outcome = await submitRun({
        gameId: view.gameId, variantId: view.variantId, seed: view.seed, rulesVersion: view.rulesVersion || 1,
        score: score === '' ? fallback : Number(score), durationMs: 60_000, comfort: 'rolling', context: { kind: 'daily', raftDay },
      });
      setNote(`counted as ${outcome.countedAs}`);
    } catch (error) {
      setNote(error instanceof Error ? error.message : String(error));
    }
  };
  return (
    <Card>
      <p className="font-bold">{raftDay} · {view.gameId}/{view.variantId} · {state}</p>
      <TextField label="Score" value={score} onChange={setScore} placeholder={String(fallback)} inputMode="numeric" />
      <Button className="mt-3" onClick={() => void submit()} data-testid="dev-today">Test dip: today</Button>
      <p data-testid="dev-note">{note}</p>
    </Card>
  );
}

const entry = (score: number, onDay = true): ChallengeEntry => ({ score, durationMs: 90_000, comfort: score % 2 ? 'choppy' : 'calm', at: score, onDay });

/** A day that never happened, for looking at. Nothing it does is stored. */
function sampleDip(raftDay: string, state: DipState, twist?: string): Dip {
  const game = ARCADE_GAMES.find((g) => g.id === 'arcade-tidestack')!;
  const variant = game.variants.find((v) => v.daily)!;
  const pair = state.startsWith('pair');
  const view: DailyView = {
    raftDay, gameId: game.id, variantId: variant.id, seed: 1, rulesVersion: 1, closed: false, canPlay: state === 'open',
    mine: state.startsWith('open') || state === 'unavailable' ? undefined : entry(12_400), theirs: pair && twist !== 'gone' ? entry(7_001, twist !== 'late') : undefined,
    theirsIn: pair || state === 'open-partner-in', revealed: pair, pairScore: pair && twist !== 'unrated' ? 80 : undefined,
    split: twist === 'split', mixedRules: twist === 'mixed',
  };
  return {
    raftDay, loading: false, empty: false, view, state, game, variant, gameTitle: game.title, gameIcon: game.icon,
    spec: variant.score, format: (score) => formatScore(variant.score, score),
    log: { loading: false, seenOf: () => 'none', wavedOn: () => false, markSeen: () => false, markWaved: () => undefined },
  };
}

function Previews({ name }: { name: string }) {
  const today = useToday();
  const me = useMe();
  const partner = usePartner();
  const [kind, state, twist] = name.split(':') as [string, DipState | undefined, string | undefined];
  const days = Array.from({ length: 58 }, (_, i) => ({
    raftDay: keyOfDayNumber(dayNumber(today) - Math.floor(i * 1.7)), gameId: ARCADE_GAMES[(i * 7) % ARCADE_GAMES.length]!.id,
  }));
  if (kind === 'reveal') return <CeremonyScreen dip={sampleDip(today, state ?? 'pair-seen', twist)} />;
  if (kind === 'beach') return <Beach days={days} />;
  return (
    <Screen title="Previews">
      <div className="flex flex-col gap-6">
        {kind === 'card' && <TodayCard dip={sampleDip(today, state ?? 'sealed', twist)} onBrowse={() => undefined} />}
        {kind === 'rope' && [[5, 3, 4, me.id], [2, 14, 15, partner?.id], [3, 3, 7, 'tie']].map(([mine, theirs, together, captain]) => (
          <RopeCard
            key={String(together)} week={{
              week: '2026-W52', myKnots: Number(mine), partnerKnots: Number(theirs), together: Number(together), pull: 0,
              togetherGoal: 7, togetherFull: false, captainLastWeek: captain as string | undefined,
            }}
          />
        ))}
        {kind === 'rope' && <ShorelineStrip days={days} />}
        {kind === 'strip' && [0, 1, 5].map((n) => <div key={n}><ShorelineStrip days={days.slice(0, n)} /></div>)}
      </div>
    </Screen>
  );
}

export function DevHarness() {
  const view = useNav().query.get('view');
  if (view) return <Previews name={view} />;
  return (
    <Screen title="Dip test bench">
      <div className="flex flex-col gap-4">
        <TestDip />
        <Card padded="sm"><Widget /></Card>
      </div>
    </Screen>
  );
}
