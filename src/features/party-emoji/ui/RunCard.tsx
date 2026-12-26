// The pair's run and totals: always for the two of them together (spec 3.1, 7.4).
import { Card } from '@/core/ui';
import type { Tallies } from '../logic/types';

const points = (n: number): string => `${n} ${n === 1 ? 'point' : 'points'} together`;

export function RunCard({ tallies: t, full = false }: { tallies?: Tallies; full?: boolean }) {
  if (!t || t.rounds === 0) {
    return (
      <Card variant="inset" data-testid="run-card">
        <p className="text-center font-display text-lg text-ink">Your first glyph starts the run.</p>
      </Card>
    );
  }
  return (
    <Card tone="play" data-testid="run-card">
      {t.run > 0 ? (
        <>
          <p className="font-display text-3xl leading-tight text-ink">Run of {t.run}</p>
          <p className="text-sm font-bold text-ink-2">Longest {t.best} · {points(t.points)}</p>
        </>
      ) : (
        <>
          <p className="font-display text-2xl leading-tight text-ink">Fresh run.</p>
          <p className="text-sm font-bold text-ink-2">{t.best > 0 ? `Longest so far: ${t.best}` : 'Clean sand'} · {points(t.points)}</p>
        </>
      )}
      {full && (
        <p className="mt-1 text-sm font-bold text-ink-2">{t.solved} of {t.rounds} solved · {t.firstTry} on the first try · {t.hard} hard {t.hard === 1 ? 'one' : 'ones'}</p>
      )}
    </Card>
  );
}
