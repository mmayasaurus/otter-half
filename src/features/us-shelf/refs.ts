// Ids and refs other features may hold on to (spec section 5).
import type { UsRef } from '@/kits/us-common-kit';
import { KINDS } from './copy';
import type { Item, Kind } from './types';

export const ITEMS = 'us-shelf.items';
export const NIGHTS = 'us-shelf.nights';
/** Only ever touched through useBlindMatch. */
export const VOTES = 'us-shelf.votes';
/** Only ever touched through useSealedPair and useSealedPairs. */
export const RATINGS = 'us-shelf.ratings';

export const itemRef = (item: { id: string; title: string; kind: Kind }): UsRef => ({
  module: 'us-shelf', kind: 'item', id: item.id, title: item.title, emoji: KINDS[item.kind].emoji,
});
export const nightRef = (nightId: string): UsRef => ({ module: 'us-shelf', kind: 'night', id: nightId, title: 'Tonight?', emoji: '🎬' });

export const pairIdOf = (item: Pick<Item, 'id' | 'round'>, round = item.round): string => `${item.id}-r${round}`;
