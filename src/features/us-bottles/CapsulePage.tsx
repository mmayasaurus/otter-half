// /capsule/:id — one capsule, by kind and by where it is in its life.
import type { ReactElement } from 'react';
import { now } from '@/core/sdk';
import { deviceZone } from '@/core/services';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { openInstant, seasonOf, yearCapsule } from './capsule';
import { CapsuleReader } from './CapsuleReader';
import { CustomCapsule } from './CustomCapsule';
import { routes } from './model';
import { useCapsule, useTick, type Us } from './useNotes';
import { useYear } from './useYear';
import { YearHalf } from './YearHalf';

export function CapsulePage({ id, us }: { id: string; us: Us }): ReactElement {
  const nav = useNav();
  const { capsule, loading } = useCapsule(id);
  const year = useYear(us);
  useTick(capsule?.kind === 'year' && openInstant(capsule) > now() ? Math.min(openInstant(capsule) - now(), 2_000_000_000) : undefined);
  if (loading || year.loading) return <Screen title="Capsule"><Skeleton variant="card" height={300} /></Screen>;
  if (capsule?.kind === 'custom') return <CustomCapsule c={capsule} us={us} />;
  if (capsule) return now() >= openInstant(capsule) ? <CapsuleReader c={capsule} us={us} year={year} /> : <YearHalf c={capsule} us={us} recorded />;
  // Season has begun and nobody could record it yet: writing needs no record.
  const season = year.md ? seasonOf(year.md, us.today) : null;
  if (season?.id === id) return <YearHalf c={{ ...yearCapsule(season, { tz: deviceZone(), me: us.me.id, now: now() }), id }} us={us} recorded={false} season={season} />;
  return (
    <Screen title="Capsule">
      <EmptyState icon="🌊" title="This capsule has drifted off" action={<Button onClick={() => nav.go(routes.capsules, { replace: true })}>Back to capsules</Button>} />
    </Screen>
  );
}
