// Putting on and taking off, from anywhere.
import { sfx, haptics } from '@/core/fx';
import { toast } from '@/core/ui';
import type { Slot } from '@/kits/rpg-engine';
import { rpg, useExpedition, useRun } from '@/kits/rpg-save';
import { firstTry } from '../actions';
import type { Changes } from '../actions';
import { COPY, say } from '../copy';
import type { ItemView } from '../logic/adapt';

/** Answers true when it is done. */
export async function wearIt(v: ItemView, run: Changes['run']): Promise<boolean> {
  const { slot } = v;
  if (!slot) return false;
  const ok = await run('wear', async () => { await rpg.equip(slot, v.item.uid); return true; });
  if (!ok) return false;
  sfx.play('place');
  haptics.tap();
  toast(say(COPY.wornToast, { item: v.name }), { tone: 'good', key: 'rpg-gear.worn' });
  firstTry();
  return true;
}
export async function takeOff(slot: Slot, name: string, run: Changes['run']): Promise<boolean> {
  const ok = await run('wear', async () => { await rpg.equip(slot, null); return true; });
  if (!ok) return false;
  sfx.play('slide');
  haptics.tap();
  toast(say(COPY.offToast, { item: name }), { key: 'rpg-gear.worn' });
  return true;
}
/** An untangling is under way, with the gear it started with. */
export function useBattleOpen(): boolean {
  const run = useRun(useExpedition()?.openRunId ?? '-');
  return run?.status === 'open' && run.battle !== undefined;
}
