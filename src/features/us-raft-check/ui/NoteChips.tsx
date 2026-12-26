// "From your notes": my private prep notes, one tap from the field. In a session the phone is about to change
// hands, so there they stay hidden and show only while pressed.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { EyeOff } from 'lucide-react';
import { Button, cx } from '@/core/ui';
import { MAX } from '../logic/half';
import { cut } from '../logic/text';
import { usePrep } from '../data';
import type { PrepNote } from '../data';
import type { PrepTag, Step } from '../types';

const SHOWN = 4;
const order = (notes: PrepNote[], tag: PrepTag | undefined): PrepNote[] =>
  [...notes].sort((a, b) => Number(b.tag === tag && !!tag) - Number(a.tag === tag && !!tag));

export function NoteChips({ step, used, onPick }: { step: Step; used: readonly string[]; onPick(note: PrepNote): void }): ReactElement | null {
  const { notes } = usePrep(MAX.notes);
  const [all, setAll] = useState(false);
  const left = order(notes.filter((n) => !used.includes(n.id)), step as PrepTag);
  if (left.length === 0) return null;
  return (
    <div role="group" aria-label="From your notes" className="flex flex-col gap-1">
      <p className="text-sm font-bold text-ink-2">From your notes</p>
      <div className="flex flex-wrap gap-x-2">
        {(all ? left : left.slice(0, SHOWN)).map((n) => (
          <button key={n.id} type="button" className="group inline-flex min-h-11 max-w-full items-center" onClick={() => onPick(n)}>
            <span className="min-h-9 max-w-full rounded-2xl border-2 border-dashed border-line-strong/60 bg-surface px-3 py-1.5 text-left text-sm break-words text-ink group-active:scale-95 motion-reduce:transition-none">{cut(n.text, 60)}</span>
          </button>
        ))}
        {!all && left.length > SHOWN && <Button variant="ghost" size="sm" onClick={() => setAll(true)}>{left.length - SHOWN} more</Button>}
      </div>
    </div>
  );
}

/** Peek: shown while pressed, or toggled from the keyboard. Only ever my own notes. */
export function PeekNotes({ step }: { step: Step }): ReactElement | null {
  const { notes } = usePrep(MAX.notes);
  const [pressed, setPressed] = useState(false);
  const [toggled, setToggled] = useState(false);
  if (notes.length === 0) return null;
  const open = pressed || toggled;
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" aria-expanded={open} className={cx('inline-flex min-h-11 touch-none items-center gap-2 rounded-pill px-4 text-sm font-bold text-ink-2 select-none', open && 'bg-surface-2')}
        onPointerDown={() => setPressed(true)} onPointerUp={() => setPressed(false)} onPointerLeave={() => setPressed(false)} onPointerCancel={() => setPressed(false)}
        onContextMenu={(e) => e.preventDefault()} onClick={(e) => { if (e.detail === 0) setToggled(!toggled); }} onBlur={() => setToggled(false)}>
        <EyeOff size={16} aria-hidden="true" />Peek at my notes
      </button>
      {open && (
        <ul className="w-full rounded-card bg-surface-2 px-5 py-3 text-ink">
          {order(notes, step as PrepTag).slice(0, 5).map((n) => <li key={n.id} className="list-disc py-0.5 break-words">{n.text}</li>)}
        </ul>
      )}
    </div>
  );
}
