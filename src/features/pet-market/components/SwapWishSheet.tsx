import type { ReactNode } from 'react';
import { Button, ListRow, Sheet } from '@/core/ui';
import { itemName } from '@/kits/pet-goods-kit';
import type { ItemId } from '@/kits/pet-goods-kit';
import { COPY } from '../content/copy';
import { ArtTile } from './bits';

export interface SwapWishSheetProps { open: boolean; wishes: readonly ItemId[]; onSwap(old: ItemId): void; onClose(): void }

export function SwapWishSheet({ open, wishes, onSwap, onClose }: SwapWishSheetProps): ReactNode {
  return (
    <Sheet open={open} onClose={onClose} title={COPY.wishes.fullTitle}
      footer={<Button block variant="secondary" onClick={onClose}>{COPY.wishes.keep}</Button>}>
      <div className="flex flex-col gap-1">
        {wishes.map((id) => (
          <ListRow key={id} leading={<ArtTile itemId={id} size={44} />} title={<><span aria-hidden="true">{itemName(id)}</span><span className="sr-only">{COPY.wishes.swap(itemName(id))}</span></>} chevron={false} onClick={() => onSwap(id)} />
        ))}
      </div>
    </Sheet>
  );
}
