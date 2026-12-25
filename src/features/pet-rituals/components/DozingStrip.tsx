// A picture of company while I breathe alone. It says nothing about where my partner is or what they are doing.
import type { ReactNode } from 'react';
import { Otter } from '@/kits/pet-otter-kit';
import { BREATH_COPY } from '../content/breath';

export function DozingStrip({ memberId, name }: { memberId: string; name: string }): ReactNode {
  return (
    <div className="flex shrink-0 items-center justify-center gap-2 text-sm text-ink-2" data-dozing>
      <Otter memberId={memberId} pose="sleep-kelp" face="sleepy" size={64} label="" />
      <p>{BREATH_COPY.dozes(name)}</p>
    </div>
  );
}
