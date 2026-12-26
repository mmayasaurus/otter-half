// Straight back into whatever is waiting on me.
import { PawPrint } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Card, Chip } from '@/core/ui';
import { YOUR_MOVE_CHIPS } from '../config';
import { useHub } from '../data/useHub';
import { matchLink } from '../links';
import type { MatchRow } from '../logic/matches';

export function YourMoveStrip({ mine }: { mine: readonly MatchRow[] }) {
  const hub = useHub();
  const nav = useNav();
  if (mine.length === 0) return null;
  return (
    <Card as="section" tone="accent" padded="sm" aria-label="Your move" data-strip={mine.length}>
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex min-h-9 items-center gap-2 font-display text-lg leading-tight font-semibold">
          <PawPrint size={20} aria-hidden="true" className="shrink-0 text-accent" />
          Your move in {mine.length === 1 ? '1 game' : `${mine.length} games`}
        </h2>
        {mine.length > YOUR_MOVE_CHIPS && (
          <Button variant="ghost" size="sm" className="shrink-0" onClick={() => nav.go('/matches', { replace: true })}>All matches</Button>
        )}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {mine.slice(0, YOUR_MOVE_CHIPS).map((r) => (
          <Chip key={r.matchId} icon={hub.iconOf(r.game)} onClick={() => nav.open(r.game, matchLink(r.matchId))}>{hub.titleOf(r.game)}</Chip>
        ))}
      </div>
    </Card>
  );
}
