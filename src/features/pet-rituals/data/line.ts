// The line for tomorrow, as one private care item. Carried items are simply my open items of this module.
import { useMemo } from 'react';
import { now, useSession } from '@/core/sdk';
import { CoveError, archiveCareItem, saveCareItem, useCareItems } from '@/kits/pet-cove-kit';
import type { CareItem } from '@/kits/pet-cove-kit';
import { MODULE } from '../constants';
import { carryDay, carryItem, planCarry } from '../logic/carry';
import { warn } from './warn';

export function useCarried(): CareItem[] {
  const me = useSession().me?.id;
  const items = useCareItems({ owner: me, module: MODULE });
  return useMemo(() => (me ? items : []), [me, items]);
}
/** A line from an earlier evening that is still open. */
export const stillFloating = (items: readonly CareItem[], atMs: number): CareItem | undefined =>
  items.filter((i) => !i.doneOn && (i.schedule.date ?? '') < carryDay(atMs)).at(-1);

export async function dropLine(id: string): Promise<void> {
  try {
    await archiveCareItem(id);
  } catch (error) {
    // Already put away on another screen or phone: what was asked for is true.
    warn('letting a line go', error);
  }
}

export type ParkResult = { ok: true; itemId?: string; text?: string } | { ok: false; full: boolean };
/** Carry `line` to tomorrow, or clear tonight's when it is empty. Room is made before the new line is written. */
export async function parkLine(me: string, items: readonly CareItem[], line: string): Promise<ParkResult> {
  const at = now();
  const plan = planCarry(items, line, at);
  try {
    for (const id of plan.archive) await dropLine(id);
    if (plan.update) {
      const { id, title } = plan.update;
      const saved = await saveCareItem({ ...carryItem(me, title, carryDay(at)), id });
      return { ok: true, itemId: saved.id, text: title };
    }
    if (plan.upsert) {
      const saved = await saveCareItem(carryItem(me, plan.upsert.title, plan.upsert.date));
      return { ok: true, itemId: saved.id, text: plan.upsert.title };
    }
    return { ok: true };
  } catch (error) {
    warn('parking a line', error);
    return { ok: false, full: error instanceof CoveError && error.code === 'invalid' };
  }
}
