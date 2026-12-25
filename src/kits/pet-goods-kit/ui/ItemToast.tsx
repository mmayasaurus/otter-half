// The "new thing" moment (spec 8).
import { celebrate, haptics, sfx } from '@/core/fx';
import { toast } from '@/core/ui';
import { ItemArt } from '../art/ItemArt';
import { getItem, itemName } from '../catalog';
import { S } from '../strings';
import type { OwnedItem } from '../types';
import './ui.css';

export function showItemToast(owned: OwnedItem): void {
  const rarity = getItem(owned.itemId)?.rarity;
  toast(S.newThing(itemName(owned.itemId, owned.variant, owned.meta)), {
    key: `pet-goods-kit:new:${owned.id}`,
    icon: (
      <span className="gk-pop inline-flex">
        <ItemArt itemId={owned.itemId} size={34} decorative {...(owned.variant ? { variant: owned.variant } : {})} {...(owned.meta ? { meta: owned.meta } : {})} />
      </span>
    ),
  });
  sfx.play('pop');
  haptics.light();
  if (rarity === 'rare' || rarity === 'treasure') celebrate('stars');
}
