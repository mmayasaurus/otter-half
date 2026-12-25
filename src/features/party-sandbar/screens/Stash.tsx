// The stash: every deck that takes secret cards, without opening its game (spec 3.5).
import { Fragment, useMemo } from 'react';
import { useNav } from '@/core/nav';
import { Card, EmptyState, ListRow, Screen, Section } from '@/core/ui';
import { useAvailableGames } from '@/kits/party-play-kit';
import { useAvailableSlots, useBottleFeeds, useBottleTotals } from '../store/bottles';
import { STASH } from '../strings';
import { OfflineChip } from '../ui/common';

export function Stash() {
  const nav = useNav();
  const games = useAvailableGames();
  const slots = useAvailableSlots();
  const feeds = useBottleFeeds();
  const { partnerWaiting } = useBottleTotals();
  const groups = useMemo(() => [...games]
    .sort((a, b) => a.priority - b.priority || a.title.localeCompare(b.title, 'en'))
    .map((game) => ({ game, slots: slots.filter((s) => s.moduleId === game.id) }))
    .filter((g) => g.slots.length > 0), [games, slots]);
  const tally = (deckId: string) => {
    const f = feeds[deckId];
    return f && f.mineWaiting + f.mineFound > 0 ? STASH.tally(f.mineWaiting, f.mineFound) : STASH.none;
  };
  return (
    <Screen title={STASH.title} subtitle={STASH.subtitle} headerExtra={<OfflineChip />}>
      <Card variant="inset">
        <div className="flex items-center gap-3">
          <span aria-hidden="true" className="text-4xl">🍾</span>
          <p className="text-ink-2">{STASH.explainer}</p>
        </div>
      </Card>
      {partnerWaiting > 0 && (
        <p data-drifting="" className="mt-3 flex items-center gap-2.5 rounded-control bg-cove-soft px-4 py-3 font-bold text-ink">
          <span aria-hidden="true">🌊</span>{STASH.drifting(partnerWaiting)}
        </p>
      )}
      {groups.length === 0
        ? <div className="mt-4"><EmptyState icon="🫙" title={STASH.emptyTitle} body={STASH.emptyBody} /></div>
        : (
          <Section className="mt-6" title={STASH.slots}>
            <Card padded={false}>
              {groups.map(({ game, slots: own }) => (
                <Fragment key={game.id}>
                  <h3 className="flex items-center gap-2 px-4 pb-1 pt-3.5 text-base"><span aria-hidden="true">{game.glyph}</span>{game.title}</h3>
                  {own.map((s) => (
                    <div key={s.deckId} data-slot={s.deckId}>
                      <ListRow clamp={false} title={s.label} onClick={() => nav.go(`/stash/${encodeURIComponent(s.deckId)}`)}
                        subtitle={<><span className="block">{s.hint}</span><span className="nums mt-0.5 block text-sm font-bold text-ink-2">{tally(s.deckId)}</span></>} />
                    </div>
                  ))}
                </Fragment>
              ))}
            </Card>
          </Section>
        )}
    </Screen>
  );
}
