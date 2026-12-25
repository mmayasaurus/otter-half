// One roving-tabindex radio group for ChoiceRow, PredictRow and single-select FilterChips.
import { useCallback, useRef } from 'react';
import type { KeyboardEvent } from 'react';

export interface RadioItemProps {
  role: 'radio';
  'aria-checked': boolean;
  tabIndex: 0 | -1;
  onKeyDown: (e: KeyboardEvent<HTMLElement>) => void;
  ref: (el: HTMLElement | null) => void;
}

/**
 * `ids` in visual order, `selected` the checked id (or undefined). Arrow keys move focus (wrapping), Home and
 * End jump; Space and Enter are the buttons' own click. The tab stop is the checked item, else the first.
 */
export function useRadioGroup(ids: readonly string[], selected: string | undefined): (id: string) => RadioItemProps {
  const nodes = useRef(new Map<string, HTMLElement>());
  const tabStop = selected !== undefined && ids.includes(selected) ? selected : ids[0];

  const onKeyDown = useCallback((e: KeyboardEvent<HTMLElement>, id: string) => {
    const i = ids.indexOf(id);
    if (i < 0 || ids.length === 0) return;
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (i + 1) % ids.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (i - 1 + ids.length) % ids.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = ids.length - 1;
    if (next < 0) return;
    e.preventDefault();
    nodes.current.get(ids[next]!)?.focus();
  }, [ids]);

  return (id: string) => ({
    role: 'radio',
    'aria-checked': selected === id,
    tabIndex: id === tabStop ? 0 : -1,
    onKeyDown: (e) => onKeyDown(e, id),
    ref: (el) => {
      if (el) nodes.current.set(id, el);
      else nodes.current.delete(id);
    },
  });
}
