// The six welcome gifts. Free; each id is also the pet catalogue's item ref.
import type { WelcomeGiftId } from '../types';

export interface WelcomeGift { id: WelcomeGiftId; name: string; line: string }
export const GIFTS: readonly WelcomeGift[] = [
  { id: 'gift.driftwood-heart', name: 'Driftwood heart', line: 'Found on the beach. It was already this shape.' },
  { id: 'gift.striped-pebble', name: 'Lucky striped pebble', line: 'For the pocket. Otters keep their favourites.' },
  { id: 'gift.lantern-jar', name: 'Lantern jar', line: 'For reading under the blanket.' },
  { id: 'gift.kelp-bow', name: 'Kelp-ribbon bow', line: 'Goes with everything.' },
  { id: 'gift.tin-kettle', name: 'Tiny tin kettle', line: 'Holds exactly two cups.' },
  { id: 'gift.star-blanket', name: 'Star-patch blanket', line: 'Big enough for two, just about.' },
];
export const giftById = (id: string | undefined): WelcomeGift | undefined => GIFTS.find((g) => g.id === id);
