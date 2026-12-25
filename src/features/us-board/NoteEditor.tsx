// Writing straight onto the note (spec 3.4). The paper is the text field, with the board's own type sizes.
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { Check } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Screen, confirmDialog, cx } from '@/core/ui';
import { requestReveal } from './boardUi';
import { useBoard } from './context';
import { COPY, NOTE_COLORS, NOTE_PLACEHOLDERS, noteColor } from './content/copy';
import { NOTE_COUNTER_FROM, NOTE_MAX, noteFontSize, pinRefusal } from './layout';
import type { ItemOf } from './types';

const SIDE = 'min(100%, 340px)';

export function NoteEditor({ note }: { note?: ItemOf<'note'> }): ReactElement {
  const nav = useNav();
  const { onBoard, prefs, setPrefs, store } = useBoard();
  const [text, setText] = useState(note?.text ?? '');
  const [color, setColor] = useState(note?.color ?? prefs.noteColor);
  const [placeholder] = useState(() => NOTE_PLACEHOLDERS[Math.floor(Math.random() * NOTE_PLACEHOLDERS.length)]);
  const paper = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const [width, setWidth] = useState(320);
  const clean = text.trim();
  const paint = noteColor(color);
  const changed = note ? text !== note.text || color !== note.color : clean.length > 0;

  useLayoutEffect(() => {
    const el = paper.current;
    if (!el) return;
    const observer = new ResizeObserver(() => setWidth(el.clientWidth));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const fontSize = width * noteFontSize(clean.length);
  useLayoutEffect(() => {
    const el = field.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, width * 0.84)}px`;
  }, [text, fontSize, width]);

  const back = async (): Promise<void> => {
    if (changed && !(await confirmDialog({ title: note ? 'Leave without saving?' : 'Leave this note unpinned?', confirmLabel: 'Leave', cancelLabel: 'Keep writing' }))) return;
    nav.back();
  };
  const save = (): void => {
    if (!clean) return;
    if (note) {
      if (changed) store.editNote(note.id, text, color);
      requestReveal({ id: note.id, how: 'show' });
    } else {
      const id = store.pinNote(text, color);
      if (!id) return;
      requestReveal({ id, how: 'drop' });
    }
    nav.back();
  };

  if (!note && pinRefusal(onBoard, 'note')) {
    return (
      <Screen title="New note">
        <p className="rounded-card bg-warn-soft px-4 py-5 text-center text-ink" role="status">{COPY.full}</p>
      </Screen>
    );
  }
  return (
    <Screen
      title={note ? 'Edit note' : 'New note'} back={() => void back()}
      footer={<Button block disabled={!clean} onClick={save}>{note ? 'Save' : 'Pin it'}</Button>}
    >
      <div className="flex flex-col items-center gap-6 pt-3">
        <div
          ref={paper} className={cx('usb-card usb-note grid aspect-square rotate-[-1.2deg] place-items-center transition-colors duration-200 motion-reduce:transition-none', paint.bg, paint.edge)}
          style={{ width: SIDE, height: 'auto', padding: width * 0.08 }} onClick={() => field.current?.focus()}
        >
          <textarea
            ref={field} aria-label="Your note" value={text} maxLength={NOTE_MAX} rows={1} autoFocus placeholder={placeholder}
            onChange={(e) => setText(e.target.value)}
            className="relative w-full resize-none overflow-y-auto bg-transparent text-center font-display font-medium text-ink caret-primary outline-none scrollbar-none placeholder:text-ink-3 placeholder:italic"
            style={{ fontSize, lineHeight: 1.2, overflowWrap: 'anywhere' }}
          />
        </div>
        <p className="-my-3 h-5 text-sm font-semibold text-ink-2" role="status">{text.length >= NOTE_COUNTER_FROM ? `${NOTE_MAX - text.length} left` : ''}</p>
        <div role="radiogroup" aria-label="Note colour" className="flex w-full max-w-[340px] justify-between">
          {NOTE_COLORS.map((c) => (
            <button
              key={c.id} type="button" role="radio" aria-checked={color === c.id} aria-label={c.label} title={c.label}
              onClick={() => {
                setColor(c.id);
                setPrefs({ noteColor: c.id });
                haptics.tap();
              }}
              className="grid h-12 w-12 place-items-center rounded-full"
            >
              <span className={cx('grid h-10 w-10 place-items-center rounded-full border border-line shadow-card transition-transform motion-reduce:transition-none', c.bg, c.edge, color === c.id && 'scale-110 ring-3 ring-primary')}>
                {color === c.id && <Check aria-hidden="true" className="h-5 w-5" strokeWidth={3} />}
              </span>
            </button>
          ))}
        </div>
      </div>
    </Screen>
  );
}
