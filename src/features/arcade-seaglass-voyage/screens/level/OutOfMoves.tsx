// The moves ran out: what was left, a kind word, and a fresh board one tap away. Nothing about it is stored.
import { useState } from 'react';
import { Button, OtterAvatar, Sheet } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { OUT_OF_MOVES, pick } from '../../content/copy';

export function OutOfMoves({ open, left, seed, me, passTo, onAgain, onPass, onChart }: {
  open: boolean; left: string | null; seed: number; me: Member; /** Partner's name when the level can be passed on. */ passTo: string | null;
  onAgain(): void; onPass(): void; onChart(): void;
}) {
  const [line] = useState(() => pick(OUT_OF_MOVES, seed));
  return (
    <Sheet open={open} onClose={onChart} title="Tide’s out" tone="play" dismissible={false}>
      <div className="flex flex-col gap-4 pb-2" data-testid="sgv-out">
        <div className="flex items-center gap-3">
          <OtterAvatar look={me.otter} size={64} mood="calm" />
          <div className="min-w-0">
            {left && <p className="font-display text-lg leading-tight">So close: {left}.</p>}
            <p className="text-ink-2">{line}</p>
          </div>
        </div>
        <Button block size="lg" onClick={onAgain}>Dip again</Button>
        {passTo && <Button block variant="secondary" onClick={onPass}>Pass it to {passTo}</Button>}
        <Button block variant="ghost" onClick={onChart}>Back to the chart</Button>
      </div>
    </Sheet>
  );
}
