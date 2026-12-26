// The last thing you do: blow it out together (spec sections 3.5 and 4.10). Two holds in either order, half a minute apart at most.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import type { Member } from '@/core/sdk';
import { haptics } from '@/core/fx';
import { Avatar, Button, Sheet, confirmDialog } from '@/core/ui';
import { COPY } from './copy';

const HOLD_MS = 1000;
const WINDOW_MS = 30_000;

export function FinishSheet({ open, me, partner, quiet, onClose, onFinish }: {
  open: boolean; me: Member; partner: Member; quiet: boolean; onClose(): void; onFinish(together: boolean): void;
}): ReactElement {
  return (
    <Sheet open={open} onClose={onClose} title={COPY.blowTitle} description={COPY.blowBody}>
      <Holds me={me} partner={partner} quiet={quiet} onBoth={() => onFinish(true)} />
      <Button variant="ghost" block className="mt-3" onClick={() => onFinish(false)}>{COPY.blowQuietly}</Button>
    </Sheet>
  );
}

function Holds({ me, partner, quiet, onBoth }: { me: Member; partner: Member; quiet: boolean; onBoth(): void }): ReactElement {
  const [held, setHeld] = useState<readonly string[]>([]);
  const latest = useRef<readonly string[]>([]);                // two people hold at once: each hold must see the other's
  const expiry = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(expiry.current), []);
  const show = (next: readonly string[]): void => {
    latest.current = next;
    setHeld(next);
  };
  const done = (id: string): void => {
    if (latest.current.includes(id)) return;
    show([...latest.current, id]);
    if (!quiet) haptics.medium();
    clearTimeout(expiry.current);
    if (latest.current.length === 2) onBoth();
    else expiry.current = setTimeout(() => show([]), WINDOW_MS);
  };
  return (
    <div className="grid grid-cols-2 gap-3">
      {[me, partner].map((m) => <Hold key={m.id} member={m} held={held.includes(m.id)} onHeld={() => done(m.id)} />)}
    </div>
  );
}

function Hold({ member, held, onHeld }: { member: Member; held: boolean; onHeld(): void }): ReactElement {
  const [down, setDown] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const stop = (): void => {
    clearTimeout(timer.current);
    setDown(false);
  };
  return (
    <button
      type="button" className="dk-hold" data-down={down} data-held={held} aria-disabled={held}
      aria-label={held ? `${member.name} is ready` : `${member.name}: hold to blow it out`}
      onPointerDown={(e) => {
        if (held || e.button !== 0) return;
        setDown(true);
        timer.current = setTimeout(() => {
          setDown(false);
          onHeld();
        }, HOLD_MS);
      }}
      onPointerUp={stop} onPointerCancel={stop} onPointerLeave={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        if (held || e.detail !== 0) return;                    // a key or a switch cannot hold: ask instead
        void confirmDialog({ title: `${member.name}, blow out the lantern?`, confirmLabel: 'Blow it out', cancelLabel: 'Not just yet' })
          .then((yes) => (yes ? onHeld() : undefined));
      }}
    >
      <span className="dk-hold__tide" aria-hidden="true" />
      <span className="relative"><Avatar member={member} size={56} decorative mood={held ? 'love' : down ? 'excited' : 'happy'} /></span>
      <span className="relative flex max-w-full items-center gap-1.5 leading-tight">
        {held && <Check size={18} strokeWidth={3} aria-hidden="true" className="flex-none" />}
        <span className="min-w-0 [overflow-wrap:anywhere]">{member.name}</span>
      </span>
    </button>
  );
}
