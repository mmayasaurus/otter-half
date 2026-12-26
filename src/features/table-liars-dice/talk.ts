// Which three lines are offered with a bid. It knows the match and the round and nothing else, so an offer can never
// give away whether a bid is true.
import { shuffled } from '@/kits/table-core-kit';
import { TABLE_TALK } from './content';

export function talkFor(round: string): string[] {
  const [order] = shuffled({ seed: `talk:${round}`, n: 0 }, TABLE_TALK);
  return order.slice(0, 3);
}
