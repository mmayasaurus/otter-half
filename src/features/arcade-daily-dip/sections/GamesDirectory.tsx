import { useState } from 'react';
import { usePartner, usePresence } from '@/core/sdk';
import { Badge, Button, Card, Chip, Section } from '@/core/ui';
import { useAvailableGames } from '@/kits/arcade-kit';
import type { ArcadeGameMeta } from '@/kits/arcade-kit';
import { useOpenGame } from '../hooks/useDip';
import { GAME_FILTERS, hasDaily, matchesFilter, modeBadges, typicalLength } from '../logic/catalogView';
import type { GameFilter } from '../logic/catalogView';
import { GameTile, QuietNote } from './common';

function GameCard({ game, onOpen }: { game: ArcadeGameMeta; onOpen: () => void }) {
  const { shown, more } = modeBadges(game);
  const facts = [game.genre, typicalLength(game)].filter(Boolean).join(' · ');
  return (
    <Card onClick={onOpen} padded="sm" className="w-full text-left" data-testid={`game-${game.id}`}>
      <span className="flex items-start gap-3">
        <GameTile icon={game.icon} size={52} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center justify-between gap-2">
            <span className="font-display text-lg leading-tight text-ink">{game.title}</span>
            {hasDaily(game) && <Badge tone="cove">dip</Badge>}
          </span>
          <span className="block text-sm text-ink-2">{facts}</span>
          <span className="mt-1 block text-ink">{game.pitch}</span>
          <span className="mt-2 flex flex-wrap gap-1.5">
            {shown.map((label) => <Badge key={label} variant="outline">{label}</Badge>)}
            {more > 0 && <Badge variant="outline">+{more}</Badge>}
          </span>
        </span>
      </span>
    </Card>
  );
}

export function GamesDirectory() {
  const partner = usePartner();
  const { online } = usePresence();
  const { games } = useAvailableGames();
  const { lobby } = useOpenGame();
  const [filter, setFilter] = useState<GameFilter>('All');
  const shown = games.filter((g) => matchesFilter(g, filter));
  return (
    <Section title="All games" data-testid="games-dir">
      {partner && online && filter !== 'Live' && (
        <Button variant="secondary" size="sm" className="mb-3" onClick={() => setFilter('Live')}>{partner.name} is here. Fancy something live?</Button>
      )}
      <div className="mb-4 flex flex-wrap gap-x-2 gap-y-2.5" role="group" aria-label="Show">
        {GAME_FILTERS.map((f) => <Chip key={f} selected={filter === f} onClick={() => setFilter(f)}>{f}</Chip>)}
      </div>
      {shown.length === 0 ? <QuietNote>Nothing in this corner yet.</QuietNote> : (
        <ul className="flex flex-col gap-3">
          {shown.map((g) => <li key={g.id}><GameCard game={g} onOpen={() => lobby(g.id)} /></li>)}
        </ul>
      )}
    </Section>
  );
}
