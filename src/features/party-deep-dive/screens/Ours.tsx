import { useMemo } from 'react';
import { Heart } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, Card, EmptyState, formatRelative, IconButton, Screen, Section, Skeleton } from '@/core/ui';
import { DEPTH_NAMES, useDeck } from '@/kits/party-deck-kit';
import { DepthBadge } from '@/kits/party-stage-kit';
import { deepDeck } from '../deck';
import { useExchanges, useOurs } from '../hooks';
import { lastAnsweredOf } from '../logic/history';
import { OURS_MIN } from '../logic/plan';
import type { Depth } from '../logic/plan';

export function Ours() {
  const nav = useNav();
  const deck = useDeck(deepDeck);
  const { status, cards } = useOurs();
  const { exchanges } = useExchanges();
  // Only what Soundings lists: a deep card nobody kept leaves no trace here either.
  const last = useMemo(() => lastAnsweredOf(exchanges.filter((e) => e.kept)), [exchanges]);
  const enough = cards.length >= OURS_MIN;
  return (
    <Screen title="Ours" subtitle="Cards you both hearted." back={() => nav.back()}
      footer={(
        <div>
          <Button block size="lg" disabled={!enough} onClick={() => nav.go('/new/ours')}>Dive into Ours</Button>
          {enough ? null : <p className="mt-2 text-center text-sm leading-snug text-ink-2">Three shared hearts and this becomes a deck.</p>}
        </div>
      )}>
      {status === 'loading' ? <Skeleton variant="card" /> : cards.length === 0 ? (
        <EmptyState icon="💞" title="Hearts you both give gather here." action={<Button variant="secondary" onClick={() => nav.go('/ponder')}>Ponder a few cards</Button>} />
      ) : (
        <div className="flex flex-col gap-6">
          {([1, 2, 3, 4] as Depth[]).map((d) => {
            const here = cards.filter((c) => c.depth === d);
            if (here.length === 0) return null;
            return (
              <Section key={d} title={DEPTH_NAMES[d]}>
                <ul className="flex flex-col gap-3">
                  {here.map((c) => (
                    <Card key={c.id} as="li" className="dd-lazy">
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <DepthBadge depth={c.depth} />
                          <p className="mt-2 font-display text-lg font-semibold leading-snug">{c.text}</p>
                          {last.has(c.id) ? <p className="mt-1 text-sm text-ink-2">answered {formatRelative(last.get(c.id)!, now())}</p> : null}
                        </div>
                        <IconButton label="Take my heart back" icon={<Heart aria-hidden="true" fill="currentColor" className="text-shell" />} onClick={() => void deck.heart(c.id, false)} />
                      </div>
                    </Card>
                  ))}
                </ul>
              </Section>
            );
          })}
        </div>
      )}
    </Screen>
  );
}
