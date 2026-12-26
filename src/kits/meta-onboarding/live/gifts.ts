// The welcome gifts and the key charm in the Goods Kit's catalogue: this kit's names for them, and theirs.
import type { ItemId } from '@/kits/pet-goods-kit';
import type { MemberId } from '../types';

export const WELCOME_ITEMS: Readonly<Record<string, ItemId>> = {
  'gift.driftwood-heart': 'keep-driftwood-heart',
  'gift.striped-pebble': 'keep-lucky-striped-pebble',
  'gift.lantern-jar': 'decor-lantern-jar',
  'gift.kelp-bow': 'bow-kelp-ribbon',
  'gift.tin-kettle': 'decor-tin-kettle',
  'gift.star-blanket': 'blanket-star-patch',
  'meta.charm.raft-key': 'charm-raft-key',
};

/**
 * Safe to repeat: the same member gets one of each, whatever happens. Our own screens show what they give; anywhere
 * else (a gift from before there was a place for it) the Goods Kit says that something new is here.
 */
export async function giveWelcomeItem(ref: string, to: MemberId): Promise<void> {
  const item = WELCOME_ITEMS[ref];
  if (!item) throw new Error(`meta-onboarding: no item for "${ref}"`); // not marked as given, so a newer app still can
  const { grantItem } = await import('@/kits/pet-goods-kit');
  await grantItem(item, { to, via: 'welcome', quiet: window.location.pathname.startsWith('/welcome') });
}
