// Which goals a check-in may tick (spec 4.7 against 4.3). Pure.
import type { CareItem } from '@/kits/pet-cove-kit';

type Goal = Pick<CareItem, 'id' | 'mode' | 'prevIds'>;

/**
 * The care log gives an entry the level of its goal, whatever level the caller asks for. Only a goal that is mine alone keeps a
 * check-in private; logged against any other, my partner's phone would receive it.
 */
export function quietGoalIds(goals: readonly Goal[]): Set<string> {
  return new Set(goals.filter((g) => g.mode === 'mine').flatMap((g) => [g.id, ...(g.prevIds ?? [])]));
}
/** The goal this check-in came from, when it is one my partner can see and was therefore left unticked. */
export function leftUnticked<T extends Goal>(goals: readonly T[], item: string | undefined): T | undefined {
  return item ? goals.find((g) => g.mode !== 'mine' && (g.id === item || g.prevIds?.includes(item))) : undefined;
}
