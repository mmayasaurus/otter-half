// "What I'd like": one chip that shapes everything my partner can send back (spec 6.4).
import type { ReactNode } from 'react';
import { Chip, TextField } from '@/core/ui';
import { WISHES } from '../content/wishes';
import { LIMITS } from '../types';
import type { WishChip } from '../types';

export function WishPicker({ wish, oneThing, onWish, onOneThing }: {
  wish: WishChip; oneThing: string; onWish(next: WishChip): void; onOneThing(next: string): void;
}): ReactNode {
  return (
    <div>
      <h3 className="mb-2 font-bold text-ink">What I'd like</h3>
      <div role="group" aria-label="What I'd like" className="flex flex-wrap gap-2">
        {WISHES.map((w) => <Chip key={w.id} selected={wish === w.id} onClick={() => onWish(w.id)}>{w.label}</Chip>)}
      </div>
      {wish === 'one-thing' && (
        <TextField className="mt-3" label="The one thing (optional)" value={oneThing} onChange={onOneThing} maxLength={LIMITS.oneThing} showCount={oneThing.length > 60} placeholder="Ring the dentist, find my keys…" />
      )}
    </div>
  );
}
