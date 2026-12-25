// Rough water, met kindly: a gentle day, a way to the calm shelf, one tap for a soft day (spec 4.8).
// Everything here is on my phone only, except Sheltering once I tap its button.
import { Suspense, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useFeature } from '@/core/registry';
import { Button, Card, Chip, ListRow, Stack, toast } from '@/core/ui';
import { setSheltering, useSheltering } from '@/kits/pet-cove-kit';
import { ParcelRow } from '../bridge';
import { WISHES } from '../content/wishes';
import type { Who } from '../store';
import type { WishChip } from '../types';

function SoftDay({ who, name }: { who: Who; name: string }): ReactNode {
  const shelter = useSheltering(who.me.id);
  const [busy, setBusy] = useState(false);
  const change = (work: Promise<void>): void => {
    setBusy(true);
    work.catch(() => toast("That didn't take. One more tap may do it.", { tone: 'warn' })).finally(() => setBusy(false));
  };
  if (!shelter?.on) {
    return <Button block variant="secondary" loading={busy} onClick={() => change(setSheltering(true, { share: true }))}>Let {name} know I'd like a soft day</Button>;
  }
  return (
    <div role="group" aria-label="Soft day">
      <p className="font-bold text-ink">Soft day is on. {name} sees your otter sheltering, nothing else.</p>
      <p className="mb-2 mt-3 text-sm font-semibold text-ink-2">Anything you'd like?</p>
      <div className="flex flex-wrap gap-2">
        {WISHES.map((w) => (
          <Chip key={w.id} selected={shelter.wish === w.id}
            onClick={() => change(setSheltering(true, { share: true, ...(shelter.wish === w.id ? {} : { wish: w.id as WishChip }) }))}>{w.label}</Chip>
        ))}
      </div>
      <Button variant="ghost" size="sm" className="-ml-2 mt-2" onClick={() => change(setSheltering(false))}>Turn off</Button>
    </div>
  );
}

export function HardDayCard({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const calm = useFeature('pet-calm').feature;
  const pockets = useFeature('pet-pockets').feature;
  return (
    <Stack gap={3} as="section" aria-label="Gentle day">
      <Card variant="flat" className="bg-pearl-soft">
        <p className="font-display text-lg font-semibold text-ink">Gentle day.</p>
        <p className="text-ink-2">Everything counts a little extra, quietly.</p>
        {who.partner && <div className="mt-3"><SoftDay who={who} name={who.partner.name} /></div>}
      </Card>
      {calm && (
        <Card padded={false}>
          <ListRow leading="🪨" clamp={false} title="Something steadying, from the In the Lee shelf" onClick={() => nav.open('pet-calm', '/?shelf=lee&from=pet-checkin')} />
        </Card>
      )}
      {pockets && <Suspense fallback={null}><ParcelRow /></Suspense>}
    </Stack>
  );
}
