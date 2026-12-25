// "A parcel was tucked away for a day like this." The only place this module touches the goods kit (spec 4.8, 11.3).
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { Card, ListRow } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { useRainyDayRelease } from '@/kits/pet-goods-kit';

export default function ParcelRow(): ReactNode {
  const nav = useNav();
  const gift = useRainyDayRelease(useWarmth().gentleDay);
  if (!gift) return null;
  return <Card padded={false}><ListRow leading="🎁" clamp={false} title="A parcel was tucked away for a day like this." onClick={() => nav.open('pet-pockets')} /></Card>;
}
