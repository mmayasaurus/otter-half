// Pieces that several screens share.
import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CloudOff, Trash2 } from 'lucide-react';
import { celebrate, haptics, sfx } from '@/core/fx';
import { go, link } from '@/core/nav';
import { Card, Menu, confirmDialog, cx, formatDate, toast } from '@/core/ui';
import { OwnerBadge } from '@/kits/word-play-kit';
import { useLexicon } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { StarMark } from './art';
import { copy, sr } from './content';
import { MODULE } from './logic/pocket';
import type { AlbumWord, NoteView } from './logic/pocket';
import { failed, toggleStar, usePocket } from './store';
import './pocket.css';

/** Shown one way, read out another. */
export function Spoken({ text, children }: { text: string; children: ReactNode }) {
  return (
    <>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">{children}</span>
    </>
  );
}

export function StarButton({ word, stars }: { word: Word; stars: NoteView['stars'] }) {
  const { partner } = usePocket();
  const button = useRef<HTMLButtonElement>(null);
  const [pop, setPop] = useState(0);
  const toggle = (): void => {
    const on = !stars.mine;
    toggleStar(word, on).catch(failed);
    if (!on) return;
    setPop((n) => n + 1);
    haptics.tap();
    if (stars.theirs) {
      sfx.play('match');
      celebrate('stars', { origin: button.current, count: 10, power: 0.5 });
    } else sfx.play('pop');
  };
  return (
    <button
      ref={button} type="button" className="wpo-star" onClick={toggle} aria-pressed={stars.mine}
      aria-label={sr.star(word, stars, partner?.name ?? '')} data-on={stars.mine} data-pop={pop || undefined}
    >
      <StarMark key={pop} mine={stars.mine} theirs={stars.theirs} />
      {stars.theirs && !stars.mine && partner && <span className="wpo-star__owner" aria-hidden="true"><OwnerBadge owner={partner.id} size="xs" /></span>}
    </button>
  );
}

export function Saving() {
  return <CloudOff size={16} strokeWidth={2.2} className="flex-none text-ink-3" role="img" aria-label={copy.saving} />;
}

/** One word of the album. The card is a button; its star is a sibling, never nested. */
export function WordCard({ item, isNew, onOpen }: { item: AlbumWord; isNew: boolean; onOpen: (word: Word) => void }) {
  const { nameOf, gameName } = usePocket();
  const { word, current, find, pending } = item;
  const game = gameName(find.foundIn);
  const date = formatDate(find.foundAt);
  const label = sr.card({
    word, kind: current?.kind ?? null, meaning: current?.text ?? null, origin: sr.found(nameOf(find.foundBy), game, date), isNew, pending,
  });
  return (
    <li className="wpo-item" data-word={word}>
      <Card onClick={() => onOpen(word)} aria-label={label} className="w-full pr-14 text-left">
        <span className="flex items-center gap-2">
          <span className="font-display text-[1.375rem] leading-tight font-semibold wrap-anywhere text-ink">{word}</span>
          {current?.kind && <span className="text-sm text-ink-3 italic">{current.kind}</span>}
          {isNew && <span className="wpo-dot" title={copy.newDot} />}
          {pending && <Saving />}
        </span>
        <span className={`mt-0.5 line-clamp-2 wrap-anywhere ${current ? 'text-ink-2' : 'text-ink-3'}`}>{current?.text ?? copy.noMeaning}</span>
        <span className="mt-1.5 flex items-center gap-1.5 text-sm text-ink-3">
          <OwnerBadge owner={find.foundBy} size="xs" />
          <span className="min-w-0">{copy.foundIn(game, date)}</span>
        </span>
      </Card>
      <span className="absolute top-1.5 right-3"><StarButton word={word} stars={item.stars} /></span>
    </li>
  );
}

const ENTRY_GONE_MS = 500;

/**
 * A sheet that has an address. An open sheet owns a step in the phone's history, so its address is only replaced once
 * that step is gone; replacing it sooner would leave the sheet's address behind, one step back. `close(then)` goes on to
 * another screen from there.
 */
export function useSheetRoute(active: boolean, rest: string): { open: boolean; close: (then?: string) => void } {
  const [leaving, setLeaving] = useState<{ then?: string } | null>(null);
  if (!active && leaving) setLeaving(null);
  useEffect(() => {
    if (!active || !leaving) return;
    const replace = (): void => {
      go(link(MODULE, rest), { replace: true });
      if (leaving.then) go(link(MODULE, leaving.then));
    };
    const ownsStep = (): boolean => Boolean((window.history.state as { ohOverlay?: number } | null)?.ohOverlay);
    if (!ownsStep()) return replace();
    let next: ReturnType<typeof setTimeout> | undefined;
    const onPop = (): void => {
      next = setTimeout(() => ownsStep() || replace(), 0);
    };
    window.addEventListener('popstate', onPop);
    const lastResort = setTimeout(replace, ENTRY_GONE_MS);
    return () => {
      window.removeEventListener('popstate', onPop);
      clearTimeout(lastResort);
      clearTimeout(next);
    };
  }, [active, leaving, rest]);
  return { open: active && !leaving, close: (then) => setLeaving({ then }) };
}

/** Asks first; either of you may do it. */
export async function removeWord(word: Word, remove: (word: Word) => Promise<void>): Promise<void> {
  const ask = copy.removeAsk;
  if (!(await confirmDialog({ title: ask.title(word), body: ask.body, confirmLabel: ask.confirm, cancelLabel: ask.cancel, danger: true }))) return;
  try {
    await remove(word);
    toast(copy.removed(word));
  } catch (error) {
    failed(error);
  }
}

export function WordMenu({ word }: { word: Word }) {
  const { remove } = useLexicon();
  return <Menu label={copy.more(word)} items={[{ label: copy.remove, icon: Trash2, danger: true, onSelect: () => void removeWord(word, remove) }]} />;
}

/** The heading of a part of a tab. */
export function Part({ title, children, className }: { title: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx('mb-6', className)}>
      <h2 className="mb-2 font-display text-xl font-semibold text-ink">{title}</h2>
      {children}
    </section>
  );
}
