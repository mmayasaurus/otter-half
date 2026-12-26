// Sixteen chalk doodles to choose from. No typing, no notice, and it can be changed as often as one likes.
import type { ReactNode } from 'react';
import { haptics, sfx } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, Sheet } from '@/core/ui';
import { BOARD } from './model';
import { DOODLES, DoodleArt } from './doodles';
import { ChalkPanel, usePace } from './parts';
import { useSlate } from './context';
import { T, say } from './strings';

export function Margin({ open, onClose }: { open: boolean; onClose(): void }): ReactNode {
  const { board, saved, desk, meId } = useSlate();
  const pace = usePace();
  const mine = board?.doodle?.id;
  const choose = (id: string | null): void => {
    // the board is written by me alone, so a plain merge is enough, with or without a signal
    void desk.docs.merge(BOARD, meId, { doodle: id && { id, at: now() } }).catch(() => undefined);
    if (id) { sfx.play('tap'); haptics.light(); }
  };
  return (
    <Sheet
      open={open} onClose={onClose} title={say(T.marginTitle)} tone="adventure"
      footer={<Button block variant="ghost" disabled={!mine || !saved} onClick={() => choose(null)}>{say(T.wipe)}</Button>}
    >
      <ChalkPanel>
        <div role="radiogroup" aria-label={say(T.marginTitle)} className="grid grid-cols-4 gap-1 p-2">
          {DOODLES.map((d) => (
            <button
              key={d.id} type="button" role="radio" aria-checked={mine === d.id} disabled={!saved} onClick={() => choose(d.id)}
              className={`flex min-h-24 min-w-0 flex-col items-center justify-start gap-1 rounded-control px-0.5 py-2 text-center text-xs leading-tight ${mine === d.id ? 'bg-surface-2 text-shell ring-2 ring-shell' : 'text-ink'}`}
            >
              <DoodleArt key={String(mine === d.id)} id={d.id} size={44} drawing={mine === d.id && pace === 'normal'} />
              <span className="min-w-0 max-w-full wrap-break-word">{d.name}</span>
            </button>
          ))}
        </div>
      </ChalkPanel>
      <p className="py-3 text-center text-ink-2">{say(T.marginLine)}</p>
    </Sheet>
  );
}
