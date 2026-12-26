// /hearts — the cards worth coming back to (spec section 3.8).
import { useState } from 'react';
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, ChipGroup, EmptyState, ListRow, Screen } from '@/core/ui';
import { WhoDot } from '@/kits/us-common-kit';
import { allowedForMe, listPacks, renderText, useReady } from '@/kits/us-prompt-kit';
import { COPY } from './copy';
import { filterHearts, groupHearts } from './hearts';
import type { HeartFilter } from './hearts';
import { LanternScene } from './parts/Lantern';
import { useHearts } from './store';
import { useCouple } from './useCouple';

export function Hearts(): ReactElement {
  const nav = useNav();
  const { me, partner, partnerName } = useCouple();
  const [filter, setFilter] = useState<HeartFilter>('all');
  useReady([]);                                                // follows my dial and switches as they change
  const cards = groupHearts(useHearts(), me.id, partner?.id ?? null).filter((c) => allowedForMe(c.prompt));
  const shown = filterHearts(cards, filter);
  const packs = listPacks();
  return (
    <Screen title="Hearted cards">
      {cards.length === 0 ? (
        <div className="flex flex-col items-center pt-4">
          <LanternScene me={me} partner={partner} lit={false} mood="calm" />
          <EmptyState compact title="Nothing lit so far" body={COPY.noHearts} action={<Button onClick={() => nav.go('/one')}>Flip a card</Button>} />
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ChipGroup label="Whose hearts" hideLabel value={filter} onChange={(f) => setFilter(f)} options={[
            { value: 'all', label: 'All' },
            ...(partner ? [{ value: 'ours' as const, label: 'Ours' }] : []),
            { value: 'mine', label: 'Mine' },
            ...(partner ? [{ value: 'theirs' as const, label: `${partnerName}'s` }] : []),
          ]} />
          {shown.length === 0 && <p className="py-6 text-center text-base text-ink-2">{COPY.noneHere}</p>}
          <div className="flex flex-col gap-2">
            {shown.map((c) => (
              <ListRow key={c.promptId} clamp={false} onClick={() => nav.go(`/card/${encodeURIComponent(c.promptId)}`)}
                leading={<span className="text-2xl" aria-hidden="true">{packs.find((p) => p.id === c.prompt.pack)?.emoji ?? '🏮'}</span>}
                title={<span className="line-clamp-2">{renderText(c.prompt.text, { me: me.name, partner: partnerName })}</span>}
                subtitle={<WhoDot who={c.mine && c.theirs ? 'both' : c.mine ? me.id : partner?.id ?? me.id} label />} chevron />
            ))}
          </div>
        </div>
      )}
    </Screen>
  );
}
