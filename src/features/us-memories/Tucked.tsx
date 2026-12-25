// Tucked away (spec 3.9).
import type { ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { COPY } from './copy';
import { useDriftwood } from './hooks';
import { LineCard, Live } from './KeepsakeCard';
import { bringBack } from './KeepsakeMenu';
import { shotsOf } from './photos';
import { screenPath } from './store';
import { useSettled } from './Timeline';

export function Tucked(): ReactElement {
  const nav = useNav();
  const { tucked, metas } = useDriftwood();
  const settled = useSettled(tucked.length > 0);
  return (
    <Screen title="Tucked away">
      <p className="mb-4 text-ink-2">{COPY.tuckedIntro}</p>
      {!settled ? <Skeleton variant="card" height={72} /> : tucked.length === 0 ? <EmptyState icon="🧺" title={COPY.tuckedEmpty} /> : (
        <ul className="flex flex-col gap-2.5">
          {tucked.map((k) => (
            <li key={k.id}>
              <LineCard k={k} plain shot={shotsOf(k.photos, metas.get(k.id), undefined)[0]} onOpen={() => nav.go(screenPath(k))}
                trailing={<Live><Button size="sm" variant="secondary" aria-label={`Bring back ${k.title}`} onClick={() => bringBack(k)}>Bring back</Button></Live>} />
            </li>
          ))}
        </ul>
      )}
    </Screen>
  );
}
