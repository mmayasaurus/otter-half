import { usePartner } from '@/core/sdk';
import { COPY, fill } from '../content/lines';
import type { Query } from '../types';

/** Shown when a favourite of my partner's brought me here. They never learn whether I opened it. */
export function FavouriteBanner({ query }: { query: Query }) {
  const partner = usePartner();
  if (!partner || query.from !== 'pet-pockets') return null;
  return <p className="rounded-control bg-cove-soft px-3.5 py-2.5 text-center text-sm leading-snug text-ink">{fill(COPY.favourite, { partner: partner.name })}</p>;
}
