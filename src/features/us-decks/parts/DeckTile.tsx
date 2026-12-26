// One deck on the shelf.
import type { ReactElement } from 'react';
import { Lock } from 'lucide-react';
import { Card, Skeleton } from '@/core/ui';
import type { Pack } from '@/kits/us-prompt-kit';
import { depthRange } from '../shelf';

export function DeckTile({ pack, talked, onOpen }: { pack: Pack; /** null = not known so far */ talked: number | null; onOpen(): void }): ReactElement {
  return (
    <Card onClick={onOpen} padded="md" className="h-full">
      <span className="dk-tile">
        <span className="dk-tile__emoji" aria-hidden="true">{pack.emoji}</span>
        <span className="font-display text-lg leading-tight text-ink">{pack.title}</span>
        <span className="text-sm leading-snug text-ink-2">{pack.blurb}</span>
        <span className="mt-auto pt-1.5 text-[0.8125rem] font-bold leading-tight text-cove">{depthRange(pack.depths)}</span>
        {talked === null ? <Skeleton className="h-4 w-20" /> : talked > 0 && <span className="text-[0.8125rem] leading-tight text-ink-2">{talked} talked through</span>}
      </span>
    </Card>
  );
}

export function ClosedTile({ pack, reason, onOpen }: { pack: Pack; reason: string; onOpen?(): void }): ReactElement {
  return (
    <Card variant="flat" onClick={onOpen} padded="md">
      <span className="flex items-start gap-3 text-left">
        <span className="text-2xl leading-tight opacity-60 grayscale" aria-hidden="true">{pack.emoji}</span>
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="font-display text-lg leading-tight text-ink-2">{pack.title}</span>
          <span className="text-sm leading-snug text-ink-2">{reason}</span>
        </span>
        {onOpen && <Lock size={18} aria-hidden="true" className="mt-1 flex-none text-ink-3" />}
      </span>
    </Card>
  );
}
