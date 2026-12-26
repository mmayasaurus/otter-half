// Text fields save by themselves: on leaving the field or 600 ms after the last key (spec 4.8).
import { useCallback, useEffect, useRef, useState } from 'react';
import { checkName, countCharacters, tidy } from '../platform/text';

const PAUSE_MS = 600;
const TICK_MS = 1_500;

export interface AutoSave {
  draft: string;
  setDraft(v: string): void;
  /** Save now: on blur, on Enter, and to try a failed save again. */
  flush(): void;
  why: 'empty' | 'long' | null;
  left: number;
  /** After 'failed' the field still holds what was typed. */
  state: 'idle' | 'saved' | 'failed';
}

export function useAutoSave(value: string, max: number, write: (name: string) => Promise<unknown>): AutoSave {
  const [draft, setText] = useState(value);
  const [state, setState] = useState<AutoSave['state']>('idle');
  const editing = useRef(false);
  const latest = useRef({ draft, value, write });
  latest.current = { draft, value, write };

  // A change from the other phone shows up, unless this field is being typed in.
  useEffect(() => {
    if (!editing.current) setText(value);
  }, [value]);

  const flush = useCallback(() => {
    const now = latest.current;
    const checked = checkName(now.draft, max);
    if (!checked.ok) return;
    editing.current = false;
    if (checked.name === now.value) {
      setState('idle');
      setText(checked.name);
      return;
    }
    now.write(checked.name).then(
      () => setState('saved'),
      () => {
        editing.current = true; // nothing typed is thrown away, whatever arrives from the other phone meanwhile
        setState('failed');
      },
    );
  }, [max]);

  useEffect(() => {
    if (!editing.current) return;
    const timer = setTimeout(flush, PAUSE_MS);
    return () => clearTimeout(timer);
  }, [draft, flush]);

  // Leaving the page counts as leaving the field.
  useEffect(() => () => {
    if (editing.current) flush();
  }, [flush]);

  useEffect(() => {
    if (state !== 'saved') return;
    const timer = setTimeout(() => setState('idle'), TICK_MS);
    return () => clearTimeout(timer);
  }, [state]);

  const checked = checkName(draft, max);
  return {
    draft, flush, state,
    setDraft: (v) => {
      editing.current = true;
      setState('idle');
      setText(v);
    },
    why: checked.ok ? null : checked.why,
    left: Math.max(0, max - countCharacters(tidy(draft))),
  };
}
