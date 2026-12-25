// The Cove map (spec 3.7): only places that are really there. Nothing is ever locked or greyed out.
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { Button, Card, EmptyState, Screen, cx } from '@/core/ui';
import { COVE_PLACES } from '@/kits/pet-cove-kit';
import { PlaceArt } from './placeArt';
import { isNewPlace, visiblePlaces } from './places';
import { useCove } from './state';
import { S } from './strings';

export default function MapScreen(): ReactNode {
  const nav = useNav();
  const { my, clock, patchMe } = useCove();
  const { features, loading } = useFeatures();
  const places = visiblePlaces(COVE_PLACES, features);
  const few = places.length <= 2;
  return (
    <Screen title={S.mapTitle} tone="cove" back>
      {places.length === 0 && !loading && (
        <EmptyState icon="🦦" title={S.mapEmptyTitle} body={S.mapEmptyBody} action={<Button onClick={() => nav.go('/')}>{S.mapBackToFloat}</Button>} />
      )}
      <ul className={cx('m-0 grid list-none gap-3 p-0', few ? 'mx-auto max-w-72 grid-cols-1' : 'grid-cols-2 sm:grid-cols-3')}>
        {places.map((p) => {
          const fresh = isNewPlace(p, my?.seenPlaces);
          return (
            <li key={p.id} className="flex">
              <Card padded={false} data-place={p.module} className="relative flex h-full w-full flex-col text-left"
                onClick={() => { haptics.tap(); patchMe({ seenPlaces: { [p.module]: clock.day } }); nav.open(p.module); }}>
                <PlaceArt module={p.module} icon={p.icon} className="block aspect-[4/3] w-full" />
                {fresh && (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-pill bg-surface px-2 py-0.5 text-xs font-bold text-ink shadow-card">
                    <span className="size-2 rounded-full bg-accent" aria-hidden="true" />{S.mapNew}
                  </span>
                )}
                <span className="block px-3 pt-2 pb-3">
                  <span className="block font-display text-lg leading-tight text-ink">{p.name}</span>
                  <span className="mt-1 block text-sm leading-snug text-ink-2">{p.blurb}</span>
                </span>
              </Card>
            </li>
          );
        })}
      </ul>
    </Screen>
  );
}
