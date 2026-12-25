import { useEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { Avatar } from '@/core/ui';
import type { MemberId, Word } from '@/kits/word-kit';
import { copy } from './copy';
import { DropletRing, TwinRings } from './glyphs';
import { drawn, useKitPeople, useOwnerStyle } from './owner';
import type { KitPerson } from './owner';
import { OwnerBadge } from './OwnerBadge';
import type { FoundItem } from './types';
import './play.css';

export interface FoundWordListProps {
  items: FoundItem[];
  layout: 'chips' | 'columns';
  /** default 'given'; 'recent' = reversed */
  sort?: 'given' | 'recent' | 'alpha' | 'length';
  emptyText?: string;
  /** beyond max: one "+N more" chip that expands; default 60 */
  max?: number;
  /** this chip pops in and is scrolled into view */
  freshWord?: Word;
  onWordPress?: (word: Word) => void;
}

export function sortFound(items: readonly FoundItem[], sort: NonNullable<FoundWordListProps['sort']>): FoundItem[] {
  const list = [...items];
  const alpha = (a: FoundItem, b: FoundItem) => (a.word < b.word ? -1 : a.word > b.word ? 1 : 0);
  if (sort === 'recent') list.reverse();
  else if (sort === 'alpha') list.sort(alpha);
  else if (sort === 'length') list.sort((a, b) => b.word.length - a.word.length || alpha(a, b));
  return list;
}

/** Scrolls only a small scrolling box around the list, never the whole screen (that would move the game). */
function revealInList(el: HTMLElement): void {
  for (let box = el.parentElement; box; box = box.parentElement) {
    const overflow = getComputedStyle(box).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && box.scrollHeight > box.clientHeight + 1) {
      if (box.clientHeight > window.innerHeight * 0.6) return;
      const a = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      if (a.top < b.top) box.scrollTop -= b.top - a.top + 8;
      else if (a.bottom > b.bottom) box.scrollTop += a.bottom - b.bottom + 8;
      return;
    }
  }
}

function useNames() {
  const styleOf = useOwnerStyle();
  return (item: FoundItem): string => {
    const parts = [copy.found.foundBy(item.word, styleOf(item.by).name)];
    if (item.score !== undefined) parts.push(copy.found.points(item.score));
    if (item.deep) parts.push(copy.found.deep);
    if (item.shared) parts.push(copy.found.shared);
    return parts.join(', ');
  };
}

function Extras({ item }: { item: FoundItem }) {
  const styleOf = useOwnerStyle();
  const { me, partner } = useKitPeople();
  return (
    <>
      {item.deep && <DropletRing size={17} className="text-accent" />}
      {item.shared && me && partner && (() => {
        const pair = [styleOf(me.id), styleOf(partner.id)].sort((a) => (a.pattern === 'solid' ? -1 : 1));
        return <TwinRings a={drawn(pair[0].color)} b={drawn(pair[1].color)} />;
      })()}
      {item.score !== undefined && <span className="text-sm text-ink-2 tabular-nums">{item.score}</span>}
    </>
  );
}

const keyOf = (item: FoundItem) => `${item.word}:${item.by}`;

/** The words caught so far: one shared pile of chips, or two columns side by side. */
export function FoundWordList({ items, layout, sort = 'given', emptyText = copy.found.empty, max = 60, freshWord, onWordPress }: FoundWordListProps) {
  const [open, setOpen] = useState(false);
  const still = useReducedMotion();
  const fresh = useRef<HTMLLIElement>(null);
  const nameOf = useNames();
  const sorted = useMemo(() => sortFound(items, sort), [items, sort]);
  useEffect(() => {
    if (freshWord && fresh.current) revealInList(fresh.current);
  }, [freshWord, items.length]);

  if (layout === 'columns') return <Columns items={sorted} emptyText={emptyText} max={max} freshWord={freshWord} onWordPress={onWordPress} />;
  if (items.length === 0) return <p className="py-1 text-center text-ink-3">{emptyText}</p>;
  const shown = open ? sorted : sorted.slice(0, max);
  return (
    <ul className="flex flex-wrap" style={{ gap: onWordPress ? '12px 6px' : 6 }} aria-label={copy.found.list} data-still={still ? 'true' : undefined}>
      {shown.map((item) => {
        const body = (
          <>
            <OwnerBadge owner={item.by} size="xs" />
            <span>{item.word}</span>
            <Extras item={item} />
          </>
        );
        const isFresh = item.word === freshWord;
        return (
          <li key={keyOf(item)} ref={isFresh ? fresh : undefined} className="flex max-w-full">
            {onWordPress ? (
              <button type="button" className={`wpk-chip${isFresh ? ' wpk-fresh' : ''}`} aria-label={nameOf(item)} onClick={() => onWordPress(item.word)}>{body}</button>
            ) : (
              <span className={`wpk-chip${isFresh ? ' wpk-fresh' : ''}`}>
                <span className="sr-only">{nameOf(item)}</span>
                <span aria-hidden="true" className="contents">{body}</span>
              </span>
            )}
          </li>
        );
      })}
      {sorted.length > shown.length && (
        <li className="flex">
          <button type="button" className="wpk-chip" style={{ paddingInline: 12 }} onClick={() => setOpen(true)}>{copy.found.more(sorted.length - shown.length)}</button>
        </li>
      )}
    </ul>
  );
}

function Columns({ items, emptyText, max, freshWord, onWordPress }: { items: FoundItem[]; emptyText: string; max: number; freshWord?: Word; onWordPress?: (word: Word) => void }) {
  const { me, partner } = useKitPeople();
  const still = useReducedMotion();
  const people = [me, partner].filter((p): p is KitPerson => p !== null);
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(${Math.max(1, people.length)}, minmax(0, 1fr))` }} data-still={still ? 'true' : undefined}>
      {people.map((person) => (
        <Column key={person.id} person={person} items={items.filter((i) => i.shared || i.by === person.id)} emptyText={emptyText} max={max} freshWord={freshWord} onWordPress={onWordPress} />
      ))}
    </div>
  );
}

function Column({ person, items, emptyText, max, freshWord, onWordPress }: { person: KitPerson; items: FoundItem[]; emptyText: string; max: number; freshWord?: Word; onWordPress?: (word: Word) => void }) {
  const [open, setOpen] = useState(false);
  const nameOf = useNames();
  // A shared word may be listed once per finder; each column shows it once.
  const own: FoundItem[] = [];
  const seen = new Set<Word>();
  for (const item of [...items].sort((a, b) => Number(b.by === person.id) - Number(a.by === person.id))) {
    if (!seen.has(item.word)) seen.add(item.word);
    else continue;
    own.push(item);
  }
  const mine = items.filter((item) => own.includes(item));
  const scored = mine.some((item) => item.score !== undefined);
  const total = mine.reduce((sum, item) => sum + (item.score ?? 0), 0);
  const shown = open ? mine : mine.slice(0, max);
  const row = (item: FoundItem) => (
    <>
      <span className="min-w-0 flex-1 text-left font-bold break-words">{item.word}</span>
      <Extras item={item} />
    </>
  );
  const labelFor = (item: FoundItem) => nameOf({ ...item, by: item.shared ? (person.id as MemberId) : item.by });
  return (
    <section aria-label={person.name} className="min-w-0">
      <header className="mb-2 flex items-center gap-2 border-b border-line pb-2">
        <Avatar member={person} size={32} decorative />
        <div className="min-w-0">
          <p className="truncate font-bold text-ink">{person.name}</p>
          <p className="text-sm text-ink-2 tabular-nums">
            {copy.found.words(mine.length)}
            {scored ? ` · ${total}` : ''}
          </p>
        </div>
      </header>
      {mine.length === 0 ? (
        <p className="text-sm text-ink-3">{emptyText}</p>
      ) : (
        <ul aria-label={copy.found.list}>
          {shown.map((item) => (
            <li key={keyOf(item)} className={item.word === freshWord ? 'wpk-fresh rounded-md' : undefined}>
              {onWordPress ? (
                <button type="button" className="flex min-h-11 w-full items-center gap-2" aria-label={labelFor(item)} onClick={() => onWordPress(item.word)}>{row(item)}</button>
              ) : (
                <div className="flex min-h-8 items-center gap-2">
                  <span className="sr-only">{labelFor(item)}</span>
                  <span className="contents" aria-hidden="true">{row(item)}</span>
                </div>
              )}
            </li>
          ))}
          {mine.length > shown.length && (
            <li><button type="button" className="min-h-11 text-sm font-bold text-ink-2" onClick={() => setOpen(true)}>{copy.found.more(mine.length - shown.length)}</button></li>
          )}
        </ul>
      )}
    </section>
  );
}
