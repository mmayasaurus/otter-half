// The kit's one text field: a single line, clamped to `max` code points, with a counter that only appears near
// the end. Behind BecauseInput and ChoiceRow's "Other". Kit-internal.
import { useEffect, useId, useRef } from 'react';
import type { ClipboardEvent, JSX } from 'react';
import { TextField } from '@/core/ui';
import { useStageLabels } from './labels';
import { clampNote, noteCounter } from './logic';
import { cx, SrOnly } from './parts';

export function NoteField(p: {
  label: string; value: string; onChange: (v: string) => void; max: number; placeholder?: string;
  disabled?: boolean; focusOnMount?: boolean;
}): JSX.Element {
  const labels = useStageLabels();
  const leftId = useId();
  const input = useRef<HTMLInputElement | null>(null);
  const counter = noteCounter(p.value, p.max);
  const wantsFocus = useRef(p.focusOnMount === true);

  useEffect(() => {
    if (wantsFocus.current) input.current?.focus();
  }, []);

  const emit = (raw: string) => {
    const next = clampNote(raw, p.max);
    if (next !== p.value) p.onChange(next);
    else if (input.current && input.current.value !== next) input.current.value = next;
  };

  // A single-line input drops pasted line breaks and glues the words together; turn them into spaces instead.
  const onPaste = (e: ClipboardEvent<HTMLInputElement>) => {
    const text = e.clipboardData.getData('text');
    if (!/[\r\n\u2028\u2029]/.test(text)) return;
    e.preventDefault();
    const el = e.currentTarget;
    const start = el.selectionStart ?? el.value.length;
    const end = el.selectionEnd ?? start;
    emit(el.value.slice(0, start) + text.replace(/[\r\n\u2028\u2029]+/g, ' ') + el.value.slice(end));
  };

  return (
    <div>
      <TextField ref={input} label={p.label} hideLabel value={p.value} onChange={emit} placeholder={p.placeholder} disabled={p.disabled}
        aria-describedby={leftId} autoComplete="off" enterKeyHint="done" onPaste={onPaste}
        onBlur={() => {
          const trimmed = p.value.trimEnd();
          if (trimmed !== p.value) p.onChange(trimmed);
        }}
        trailing={counter.show ? (
          <span aria-hidden="true" data-counter="" className={cx('nums text-[0.8125rem]', counter.full ? 'font-black text-warn' : 'font-semibold text-ink-2')}>
            {counter.n}/{p.max}
          </span>
        ) : undefined} />
      <SrOnly id={leftId} live="polite">{counter.show ? labels.charsLeft(counter.left) : ''}</SrOnly>
    </div>
  );
}
