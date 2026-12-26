// Our own emoji keyboard: the same 300 pictures on both phones, and nothing to type a letter with (spec 3.8).
import { useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { shake, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { TABS, keyOf, searchKeys } from '../content/keyboard';
import type { Key, TabId } from '../content/keyboard';
import { recentKeys, rememberKey } from '../store/device';

export function Keyboard({ ban, onKey, onBarred }: {
  ban: readonly string[];
  /** false when the emoji found no place */
  onKey(e: string): boolean;
  onBarred(): void;
}) {
  const [recent, setRecent] = useState(recentKeys);
  const [tab, setTab] = useState<TabId | 'recent'>(recent.length ? 'recent' : 'faces');
  const [query, setQuery] = useState('');
  const grid = useRef<HTMLDivElement>(null);
  const searching = query.trim() !== '';
  const keys = useMemo<readonly Key[]>(() => (searching ? searchKeys(query)
    : tab === 'recent' ? recent.flatMap((e) => keyOf(e) ?? []) : TABS.find((t) => t.id === tab)!.keys), [searching, query, tab, recent]);

  const open = (id: TabId | 'recent'): void => {
    // the row of recent ones changes only when it is opened, never under the thumb
    if (id === 'recent') setRecent(recentKeys());
    setTab(id);
    setQuery('');
    sfx.play('tap', { volume: 0.4 });
    if (grid.current) grid.current.scrollTop = 0;
  };
  const press = (k: Key, el: HTMLElement): void => {
    if (ban.includes(k.e)) {
      sfx.play('tick', { volume: 0.5 });
      shake(el, { intensity: 4 });
      onBarred();
      return;
    }
    if (onKey(k.e)) rememberKey(k.e);
    else shake(el, { intensity: 2 });
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-1.5" data-testid="keyboard">
      <label className="flex h-11 flex-none items-center gap-2 rounded-pill border-2 border-line bg-surface px-3 focus-within:border-tone">
        <Search size={18} strokeWidth={2.6} aria-hidden="true" className="flex-none text-ink-2" />
        <input type="text" inputMode="search" enterKeyHint="search" autoComplete="off" autoCapitalize="none" spellCheck={false} value={query} aria-label="Search the emoji"
          placeholder="Search" onChange={(e) => setQuery(e.target.value)} className="min-w-0 flex-1 bg-transparent text-base font-semibold text-ink outline-none placeholder:text-ink-2" />
        {query && (
          <button type="button" aria-label="Clear the search" onClick={() => setQuery('')} className="-mr-2 grid size-10 flex-none place-items-center text-ink-2"><X size={18} strokeWidth={2.6} aria-hidden="true" /></button>
        )}
      </label>
      <div role="tablist" aria-label="Emoji themes" className="scrollbar-none flex flex-none gap-0.5 overflow-x-auto">
        <TabButton on={!searching && tab === 'recent'} label="Recent" icon="🕘" onOpen={() => open('recent')} />
        {TABS.map((t) => <TabButton key={t.id} on={!searching && tab === t.id} label={t.label} icon={t.icon} onOpen={() => open(t.id)} />)}
      </div>
      <div ref={grid} role="group" aria-label={searching ? 'Search results' : tab === 'recent' ? 'Recent' : TABS.find((t) => t.id === tab)!.label}
        className="min-h-[5.75rem] flex-1 overflow-y-auto overscroll-contain rounded-card">
        {keys.length === 0 ? (
          <p className="px-4 py-6 text-center text-sm font-semibold text-ink-2" role="status">{searching ? 'Nothing by that name on this beach.' : 'What you use most will gather here.'}</p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,44px)] justify-between gap-y-[3px] pb-1">
            {keys.map((k) => {
              const barred = ban.includes(k.e);
              return (
                <button key={k.e} type="button" data-testid={barred ? 'key-barred' : 'key'} data-key={k.e} aria-disabled={barred || undefined}
                  aria-label={barred ? `${k.l}, off the table for this phrase` : k.l} onClick={(e) => press(k, e.currentTarget)}
                  className="relative grid size-11 place-items-center rounded-xl text-[1.75rem] leading-none select-none active:scale-90 active:bg-tone-soft motion-reduce:active:scale-100">
                  <span aria-hidden="true" className={cx(barred && 'opacity-40')}>{k.e}</span>
                  {barred && <span aria-hidden="true" className="absolute h-[3px] w-10 -rotate-45 rounded-full bg-ink-2" />}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function TabButton({ on, label, icon, onOpen }: { on: boolean; label: string; icon: string; onOpen(): void }) {
  return (
    <button type="button" role="tab" aria-selected={on} aria-label={label} title={label} onClick={onOpen}
      className={cx('grid h-10 min-w-11 flex-none place-items-center rounded-t-xl border-b-[3px] text-xl leading-none select-none', on ? 'border-tone bg-tone-soft' : 'border-transparent opacity-80')}>
      <span aria-hidden="true">{icon}</span>
    </button>
  );
}
