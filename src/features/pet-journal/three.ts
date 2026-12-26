// The three questions of this part of the day, for Home and for the card outside the module (spec 4.2).
import { useMemo } from 'react';
import { now } from '@/core/sdk';
import { useToday } from '@/core/services';
import { useLowTide, useWarmth } from '@/kits/pet-cove-kit';
import { usePrompts } from './content/load';
import { answeredIn } from './logic/pages';
import { partOf, todaysThree } from './logic/pick';
import { useRecentPages } from './store';
import type { Who } from './store';

export function useQuiet(): boolean {
  const low = useLowTide().on;
  return useWarmth().gentleDay || low;
}
export function useThree(who: Who, reroll: number) {
  const today = useToday();
  const quiet = useQuiet();
  const bank = usePrompts();
  const { pages, loading } = useRecentPages();
  const part = partOf(new Date(now()).getHours());
  const answered = useMemo(() => answeredIn(pages), [pages]);
  const paired = who.partner !== null;
  const three = useMemo(
    () => (bank.prompts && !loading ? todaysThree({ prompts: bank.prompts, seed: `${who.me.id}:${today}:${part}`, part, quiet, answered, today, reroll, paired }) : null),
    [bank.prompts, loading, who.me.id, today, part, quiet, answered, reroll, paired],
  );
  return { three, part, quiet, failed: bank.failed, retry: bank.retry };
}
