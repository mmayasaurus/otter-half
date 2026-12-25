// The shared run at the top of the lobby, with a mark for each recent doodle (filled = solved, open ring = not).
import { Badge, Card } from '@/core/ui';
import { ZERO } from '../logic/tallies';
import type { Tallies } from '../logic/types';

export function RunStrip({ tallies, recent }: { tallies: Tallies | undefined; recent: readonly { id: string; solved: boolean }[] }) {
  const t = tallies ?? ZERO;
  if (!t.rounds) {
    return (
      <Card tone="play" padded="sm">
        <p className="text-center font-display text-lg text-ink">Your first doodle starts the run.</p>
      </Card>
    );
  }
  const solved = recent.filter((r) => r.solved).length;
  return (
    <Card tone="play" padded="sm" data-testid="run-strip">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="font-display text-2xl leading-tight text-ink">Run of {t.run}</p>
          <p className="text-sm font-semibold text-ink-2">Longest {t.best} · {t.points} {t.points === 1 ? 'point' : 'points'}</p>
        </div>
        {t.run === t.best && t.best >= 3 && <Badge tone="shell">Longest yet</Badge>}
      </div>
      {recent.length > 0 && (
        <p className="mt-2 flex flex-wrap gap-1.5" role="img" aria-label={`Latest doodles: ${solved} of ${recent.length} solved`}>
          {recent.map((r) => (
            <span key={r.id} aria-hidden="true"
              className={`size-3 rounded-full ${r.solved ? 'bg-play' : 'border-2 border-line-strong'}`} />
          ))}
        </p>
      )}
    </Card>
  );
}
