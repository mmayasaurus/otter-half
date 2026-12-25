import type { ReactNode } from 'react';
import { Badge, Card } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterFace } from '@/kits/pet-otter-kit';
import { RarityDot } from '@/kits/pet-goods-kit';
import { DiscoveryGlyph, HEDGE_LABELS, opinionLine, opinionOf, useWorldPack } from '@/kits/pet-world-kit';
import type { Opinion } from '@/kits/pet-world-kit';
import { COPY } from '../content/copy';
import { discoveryOf, factOf } from '../data/places';
import type { Otters } from '../data/store';
import { crewIds } from '../logic/phase';
import type { VoyageDoc } from '../types';

const FACE: Record<Opinion, OtterFace> = { loves: 'delighted', likes: 'happy', unsure: 'curious', 'not-for-me': 'thoughtful' };

/** What they found, what each otter thinks of it, and the field note it came with. */
export function DiscoveryCard({ voyage, otters }: { voyage: VoyageDoc; otters: Otters }): ReactNode {
  const pack = useWorldPack();
  const found = discoveryOf(voyage.story?.discoveryId, pack);
  if (!pack || !found) return null;
  const fact = factOf(voyage.granted?.facts[0] ?? voyage.loot?.factId, pack);
  const isNew = voyage.loot?.discoveryIsNew === true;
  return (
    <Card className="flex flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="pvy-pop grid size-20 shrink-0 place-items-center rounded-card bg-tone-soft">
          <DiscoveryGlyph kind={found.kind} destinationId={found.destinationId} size={64} fresh={isNew} />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="font-display text-xl leading-snug font-semibold text-ink">{found.title}</h3>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1.5">
            <RarityDot rarity={found.rarity} label />
            <Badge tone={isNew ? 'accent' : 'neutral'} icon={isNew ? '✨' : '💛'}>{isNew ? COPY.firstTime : COPY.oldFavourite}</Badge>
          </div>
        </div>
      </div>
      <ul className="flex flex-col gap-2">
        {crewIds(voyage).map((id) => {
          const who = { memberId: id, ...otters.named(id) };
          return (
            <li key={id} className="flex items-center gap-3 rounded-card bg-surface-2 p-2 pr-3" data-testid={`opinion-${id}`}>
              <Otter memberId={id} size={64} pose="peek" face={FACE[opinionOf(found.id, id, pack)]} label={who.name} className="shrink-0" />
              <p className="min-w-0 text-sm text-ink">{opinionLine(found.id, who, pack)}</p>
            </li>
          );
        })}
      </ul>
      {fact && (
        <div className="rounded-card border border-dashed border-line p-3">
          <p className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="font-bold text-tone">{COPY.fieldNote}</span><span className="text-ink-2">{HEDGE_LABELS[fact.hedge]}</span>
          </p>
          <p className="mt-1 font-bold text-ink">{fact.title}</p>
          <p className="mt-0.5 text-sm text-ink-2">{fact.body}</p>
        </div>
      )}
    </Card>
  );
}
