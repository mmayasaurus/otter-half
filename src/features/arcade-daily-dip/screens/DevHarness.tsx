// Development only: App.tsx imports this behind import.meta.env.DEV. Lets the two-phone scenario make real dips
// without any game being installed.
import { useState } from 'react';
import { useToday } from '@/core/services';
import { Button, Card, Screen, TextField } from '@/core/ui';
import { submitRun } from '@/kits/arcade-kit';
import { useDip } from '../hooks/useDip';
import { prevDay } from '../logic/dayMath';
import { parBandFor } from '../logic/pairScore';

function TestDip({ label, raftDay, testId }: { label: string; raftDay: string; testId: string }) {
  const { view, state } = useDip(raftDay);
  const [score, setScore] = useState('');
  const [note, setNote] = useState('');
  if (!view) return <p data-testid={`${testId}-none`}>No pool for {raftDay}.</p>;
  const band = parBandFor(view.gameId, view.variantId);
  const fallback = band ? Math.round((band.shallow + band.deep) / 2) : 100;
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
      <TextField label={`Score for ${label}`} value={score} onChange={setScore} placeholder={String(fallback)} inputMode="numeric" />
      <Button className="mt-3" onClick={() => void submit()} data-testid={testId}>Test dip: {label}</Button>
      <p data-testid={`${testId}-note`}>{note}</p>
    </Card>
  );
}

export function DevHarness() {
  const today = useToday();
  return (
    <Screen title="Dip test bench">
      <div className="flex flex-col gap-4">
        <TestDip label="today" raftDay={today} testId="dev-today" />
        <TestDip label="yesterday" raftDay={prevDay(today)} testId="dev-yesterday" />
      </div>
    </Screen>
  );
}
