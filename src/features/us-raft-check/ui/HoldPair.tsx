// Two names, one second each, in either order, within half a minute of each other. A finger, a mouse, or Space
// and Enter held down; "Tap instead" turns both into plain buttons.
import { useEffect, useRef, useState } from 'react';
import type { ReactElement } from 'react';
import { Check } from 'lucide-react';
import type { Member } from '@/core/sdk';
import { Button, OtterAvatar } from '@/core/ui';
import { useFeel } from './Calm';

export const HOLD_MS = 1000;
export const WINDOW_MS = 30_000;

export function HoldPair({ people, onBoth }: { people: readonly [Member, Member]; onBoth(): void }): ReactElement {
  const feel = useFeel();
  const [tap, setTap] = useState(false);
  const [done, setDone] = useState<string[]>([]);
  const finished = useRef(false);
  useEffect(() => {
    if (done.length !== 1) return;
    const timer = setTimeout(() => setDone([]), WINDOW_MS);
    return () => clearTimeout(timer);
  }, [done]);
  const confirm = (id: string): void => {
    if (done.includes(id) || finished.current) return;
    feel.touch('light');
    const next = [...done, id];
    setDone(next);
    if (next.length < 2) return;
    finished.current = true;
    onBoth();
  };
  const left = people.find((p) => !done.includes(p.id));
  return (
    <div className="flex flex-col items-center gap-3">
      <div className="grid w-full grid-cols-2 gap-3">
        {people.map((p) => <HoldButton key={p.id} person={p} tap={tap} done={done.includes(p.id)} onConfirm={() => confirm(p.id)} />)}
      </div>
      <p role="status" className="min-h-6 text-center text-ink-2">
        {done.length === 1 && left ? `And ${left.name}.` : done.length === 0 ? (tap ? 'Each tap your own name.' : 'Each hold your own name for a second.') : ''}
      </p>
      <Button variant="ghost" size="sm" onClick={() => setTap(!tap)}>{tap ? 'Hold instead' : 'Tap instead'}</Button>
    </div>
  );
}

function HoldButton({ person, tap, done, onConfirm }: { person: Member; tap: boolean; done: boolean; onConfirm(): void }): ReactElement {
  const [held, setHeld] = useState(false);
  const latest = useRef(onConfirm);
  useEffect(() => {
    latest.current = onConfirm;
  });
  useEffect(() => {
    if (!held) return;
    const timer = setTimeout(() => {
      setHeld(false);
      latest.current();
    }, HOLD_MS);
    return () => clearTimeout(timer);
  }, [held]);
  const start = (): void => {
    if (!tap && !done) setHeld(true);
  };
  const stop = (): void => setHeld(false);
  return (
    <button
      type="button" className="rc-hold min-h-28 rounded-card border-2 bg-surface px-2 py-3 text-ink shadow-card" style={{ borderColor: person.color }}
      data-held={held} data-done={done} aria-pressed={done} aria-label={`${tap ? 'Tap' : 'Hold'} for ${person.name}`}
      onPointerDown={(e) => { if (e.button === 0) start(); }} onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop} onBlur={stop}
      onKeyDown={(e) => {
        if (e.key !== ' ' && e.key !== 'Enter') return;
        if (!tap) e.preventDefault();
        if (!e.repeat) start();
      }}
      onKeyUp={stop} onContextMenu={(e) => e.preventDefault()} onClick={() => { if (tap) onConfirm(); }}
    >
      <span className="rc-hold-fill opacity-25" style={{ background: person.color }} aria-hidden="true" />
      <span className="relative flex flex-col items-center gap-1">
        <OtterAvatar look={person.otter} size={56} mood={done ? 'happy' : 'calm'} />
        <span className="flex max-w-full items-center gap-1 font-bold break-words">{person.name}{done && <Check size={18} aria-hidden="true" className="flex-none text-good" />}</span>
      </span>
    </button>
  );
}
