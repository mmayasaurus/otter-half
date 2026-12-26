// The decks (spec 3.6): what may be dealt, and what never suits you two.
import { type ReactElement } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, IconButton, ListRow, Screen, Section, Skeleton, Stack, formatDay } from '@/core/ui';
import { DECKS, deckMeta } from '../content/meta';
import { hideCard, showCard } from '../data';
import { useHidden, useHistory, useWorld } from '../hooks';
import type { DeckCard } from '../types';

export function Decks({ deckId }: { deckId?: string }): ReactElement {
  const nav = useNav();
  const { decks, decksFailed, reloadDecks } = useWorld();
  const { hidden } = useHidden();
  const history = useHistory();
  const meta = deckMeta(deckId);
  if (!meta) {
    return (
      <Screen title="Decks">
        <Stack gap={4}>
          <p className="text-ink-2">Allergies, grudges, that one restaurant. Hide it and it's never dealt again.</p>
          <Card padded={false}>{DECKS.map((d) => <ListRow key={d.id} leading={d.emoji} title={d.title} subtitle={d.question} onClick={() => nav.go(`/decks/${d.id}`)} />)}</Card>
        </Stack>
      </Screen>
    );
  }
  const deck = decks?.find((d) => d.id === deckId);
  const cards = deck?.cards.filter((c) => !c.retired) ?? [];
  const on = cards.filter((c) => !hidden.has(c.id));
  const off = cards.filter((c) => hidden.has(c.id));
  const row = (c: DeckCard): ReactElement => {
    const gone = hidden.has(c.id);
    const last = history.bySrc.get(c.id)?.lastWonDay;
    return (
      <div key={c.id} className="flex items-center gap-1 border-b border-line pr-2 last:border-0">
        <ListRow className="min-w-0 flex-1" clamp={false} leading={<span className={gone ? 'text-2xl opacity-45' : 'text-2xl'} aria-hidden="true">{c.emoji}</span>} title={c.title} subtitle={last ? `${c.hint} Last picked ${formatDay(last)}.` : c.hint} />
        <IconButton label={gone ? `Offer ${c.title} again` : `Hide ${c.title}`} icon={gone ? EyeOff : Eye} variant={gone ? 'soft' : 'plain'} onClick={() => {
          haptics.tap();
          if (gone) showCard(c.id);
          else hideCard(c.id);
        }} />
      </div>
    );
  };
  return (
    <Screen title={meta.title} subtitle={deck ? `${on.length} of ${cards.length} in the deck` : undefined}>
      <Stack gap={5}>
        <p className="text-ink-2">Allergies, grudges, that one restaurant. Hide it and it's never dealt again.</p>
        {deck ? (
          <>
            <Card padded={false}>{on.map(row)}</Card>
            {off.length > 0 && <Section title="Never offered"><Card padded={false} variant="flat">{off.map(row)}</Card></Section>}
          </>
        ) : decksFailed ? <EmptyState icon="🌊" title="The decks didn't wash in" body="Check your connection and try again." action={<Button onClick={reloadDecks}>Try again</Button>} />
          : <Stack gap={2}>{[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} height={60} />)}</Stack>}
      </Stack>
    </Screen>
  );
}
