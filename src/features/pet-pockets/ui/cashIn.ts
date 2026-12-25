import { haptics, sfx } from '@/core/fx';
import { confirmDialog } from '@/core/ui';
import { cashCoupon } from '../act/paper';
import { S } from '../content/strings';

/** Asks, tells the giver once, and stamps the coupon (spec 4.6). */
export async function cashIn(id: string, myName: string, partnerName: string): Promise<void> {
  if (!(await confirmDialog({ title: S.cash.title, body: S.cash.body(partnerName), confirmLabel: S.cash.yes }))) return;
  if (!(await cashCoupon(id, myName))) return;
  sfx.play('place');
  haptics.success();
}
