// The add bar with everything around it: suggestions from our own history, Recents while the box is empty, and
// the row of shortcuts that steps aside while somebody types.
import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Chip, useKeyboardInset } from '@/core/ui';
import { QuickAddBar } from '@/kits/us-plan-kit';
import type { QuickAddResult } from '@/kits/us-plan-kit';
import { PACKING_WORDS } from '../content/packing.data';
import { PLACEHOLDER, nice, pick } from '../content/copy';
import { useBuys, useListsApp, useLists, useTemplates } from '../hooks';
import type { ListRowData } from '../hooks';
import { isOpen } from '../logic/itemState';
import type { ItemRow } from '../logic/itemState';
import { sectionIndex } from '../logic/sections';
import { rankPlain, rankSuggestions, recents } from '../logic/suggest';
import type { Suggestion } from '../logic/suggest';

export function useSuggest(list: ListRowData, rows: readonly ItemRow[]): ((prefix: string) => Suggestion[]) | undefined {
  const { today } = useListsApp();
  const buys = useBuys(list.isPrivate);
  const { templates } = useTemplates();
  const { kind } = list.data;
  return useMemo(() => {
    if (kind === 'todo' || kind === 'checklist') return undefined;
    const on = new Set(rows.filter(isOpen).map((r) => r.data.norm));
    if (kind === 'groceries') return (prefix) => rankSuggestions(prefix, buys, sectionIndex().vocab, on, today);
    const packed = templates.filter((t) => t.data.kind === 'packing').flatMap((t) => t.data.items.map((i) => i.title));
    return (prefix) => rankPlain(prefix, packed, PACKING_WORDS, on);
  }, [kind, rows, buys, templates, today]);
}

export function AddBar({ list, rows, onAdd, shortcuts, autoFocus }: {
  list: ListRowData; rows: readonly ItemRow[]; onAdd(results: QuickAddResult[]): void; shortcuts?: ReactNode; autoFocus?: boolean;
}) {
  const { weekStartsOn } = useListsApp();
  const { lists } = useLists();
  const suggest = useSuggest(list, rows);
  const buys = useBuys(list.isPrivate);
  const [focused, setFocused] = useState(false);
  const [typed, setTyped] = useState(false);
  const inset = useKeyboardInset();
  const { kind } = list.data;
  const recent = useMemo(
    () => (kind === 'groceries' ? recents(buys, new Set(rows.filter(isOpen).map((r) => r.data.norm))) : []),
    [kind, buys, rows],
  );
  const others = useMemo(() => lists.filter((l) => l.id !== list.id && l.data.archivedAt == null).map((l) => ({ id: l.id, name: l.data.title })), [lists, list.id]);
  const add = (results: QuickAddResult[]): void => {
    setTyped(false);
    onAdd(results);
  };
  return (
    <div>
      {!focused && inset === 0 && shortcuts && <div className="flex gap-2 pb-2">{shortcuts}</div>}
      {focused && !typed && recent.length > 0 && (
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-2 scrollbar-none" role="group" aria-label="Recents" data-recents="">
          {recent.map((b) => (
            // Keep the keyboard up: the box must not lose focus to a chip.
            <span key={b.norm} className="shrink-0" onMouseDown={(e) => e.preventDefault()}>
              <Chip onClick={() => add([{ raw: b.title, title: b.title, tokens: [] }])}>{nice(b.title)}</Chip>
            </span>
          ))}
        </div>
      )}
      <div
        onFocus={(e) => setFocused(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)}
        onBlur={() => setFocused(false)}
        onInput={(e) => setTyped((e.target as HTMLInputElement).value !== '')}
      >
        <QuickAddBar
          mode={kind === 'todo' ? 'todo' : 'item'} onAdd={add} suggest={suggest} lists={others} weekStartsOn={weekStartsOn}
          placeholder={pick(PLACEHOLDER[kind], list.id)} autoFocus={autoFocus} label={`Add to ${list.data.title}`}
        />
      </div>
    </div>
  );
}

