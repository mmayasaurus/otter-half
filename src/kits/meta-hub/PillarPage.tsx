// /cove, /together, /play and /adventure: one side of the Raft, shelf by shelf.
import type { ReactElement } from 'react';
import { ShellBlocks } from '@/core/registry';
import { go } from '@/core/nav';
import { Button, EmptyState } from '@/core/ui';
import { KelpRibbon } from './art';
import { FeatureTile } from './FeatureTile';
import { HubPage } from './HubPage';
import { RightNowCard, Shelf, SurpriseButton, YourTurnStrip } from './parts';
import { groupByShelf } from './filter';
import { PILLARS, SHELVES } from './shelves';
import { useFavorites, useFeatured, useFeatures } from './stores';
import { t } from './strings';
import type { Pillar } from './types';

/** A pillar that is one place with many doors opens with that place, across the full width. */
const FRONT_DOOR: Partial<Record<Pillar, string>> = { adventure: 'rpg-hub' };

export function FeaturedTile({ id }: { id: string }): ReactElement {
  return (
    <div className="relative pt-2.5">
      <FeatureTile id={id} size="lg" />
      <KelpRibbon>{t('ribbon.week')}</KelpRibbon>
    </div>
  );
}

export function PillarPage({ pillar }: { pillar: Pillar }): ReactElement {
  const info = PILLARS[pillar];
  const features = useFeatures({ pillar });
  const { ours, ids } = useFavorites();
  const { game, together } = useFeatured();
  const front = features.find((f) => f.id === FRONT_DOOR[pillar]);
  const featured = features.find((f) => f !== front && (f.id === game || f.id === together));
  const shelves = groupByShelf(features.filter((f) => f !== front), ours, ids);
  return (
    <HubPage title={info.title} subtitle={info.blurb} tone={pillar} pillar={pillar} top={<ShellBlocks slot={`hub.${pillar}`} />}>
      <YourTurnStrip pillar={pillar} />
      {features.length === 0 && (
        <EmptyState icon={info.icon} title={t('empty.pillar.title')} body={t('empty.pillar.body')} action={<Button variant="secondary" onClick={() => go('/hub')}>{t('btn.allPlaces')}</Button>} />
      )}
      {front && <FeatureTile id={front.id} size="lg" />}
      {featured && <FeaturedTile id={featured.id} />}
      <RightNowCard pillar={pillar} />
      {features.filter((f) => f.featurable).length >= 2 && <SurpriseButton pool={{ pillar }} />}
      {shelves.map((s) => (
        <Shelf key={s.shelf} title={SHELVES[s.shelf].label} blurb={SHELVES[s.shelf].blurb} ids={s.items.map((f) => f.id)} />
      ))}
    </HubPage>
  );
}
