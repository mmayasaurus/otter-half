// The staples grid (spec 3.6): one tap per regular, hold a tile to star it.
import { useMemo, useRef, useState } from 'react';
import { Star } from 'lucide-react';
import { haptics, pulse, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, EmptyState, Screen, Section, Stack, cx, toast } from '@/core/ui';
import { COPY, nice } from '../content/copy';
import { useBuys, useLargeText, useList, useListItems, useListsApp } from '../hooks';
import { isOpen } from '../logic/itemState';
import { SECTION_META, isSectionId } from '../logic/sections';
import { staples } from '../logic/suggest';
import { routes } from '../refs';
import type { BuyDoc } from '../types';

export function Staples({ listId }: { listId: string }) {
  const { act, today } = useListsApp();
  const nav = useNav();
  const { list } = useList(listId);
  const { rows } = useListItems(listId);
  const buys = useBuys(list?.isPrivate ?? false);
  const { starred, often } = useMemo(() => staples(buys, today), [buys, today]);
  const open = useMemo(() => new Map(rows.filter(isOpen).map((r) => [r.data.norm, r])), [rows]);
  // Only what this visit switched on may be switched off again by a second tap.
  const [mine, setMine] = useState<ReadonlySet<string>>(new Set());
  const large = useLargeText();
  const back = (): void => nav.go(routes.list(listId), { replace: true });
  if (!list) return <Screen title="Staples" back={back}><EmptyState icon="🌊" title="This list has drifted off" /></Screen>;

  const tap = (b: BuyDoc, el: HTMLElement): void => {
    const row = open.get(b.norm);
    if (!row) {
      sfx.play('pop');
      haptics.tap();
      act.add(list, [{ title: b.title }]);
      setMine((s) => new Set(s).add(b.norm));
    } else if (mine.has(b.norm)) {
      sfx.play('tap');
      act.removeItem(row);
      setMine((s) => new Set([...s].filter((n) => n !== b.norm)));
    } else {
      pulse(el);
      toast(COPY.alreadyOn, { key: 'us-lists.already' });
    }
  };
  const star = (b: BuyDoc): void => {
    const on = b.star !== true;
    haptics.medium();
    sfx.play(on ? 'success' : 'tap', { volume: 0.6 });
    act.star(b.title, b.section, list.isPrivate, on);
    toast(on ? `${nice(b.title)} is a staple now` : `${nice(b.title)} is no longer a staple`, { icon: '⭐', key: 'us-lists.star' });
  };
  const grid = (list: BuyDoc[]): React.ReactNode => (
    <div className={cx('grid gap-2', large ? 'grid-cols-2' : 'grid-cols-3')}>
      {list.map((b) => <StapleTile key={b.norm} buy={b} on={open.has(b.norm)} onTap={(el) => tap(b, el)} onHold={() => star(b)} />)}
    </div>
  );
  const none = starred.length + often.length === 0;
  return (
    <Screen title="Staples" subtitle={`For ${list.data.title}`} back={back} footer={<Button block onClick={back}>Done</Button>}>
      {none ? (
        <EmptyState icon="⭐" title="No staples yet" body="Star anything you buy on repeat. Things you buy often show up here by themselves." />
      ) : (
        <Stack gap={5}>
          {starred.length > 0 && <Section title="Starred">{grid(starred)}</Section>}
          {often.length > 0 && <Section title="Often">{grid(often)}</Section>}
          <p className="px-1 text-sm font-semibold text-ink-2">Hold a tile to star it, or to take its star away.</p>
        </Stack>
      )}
    </Screen>
  );
}

function StapleTile({ buy, on, onTap, onHold }: { buy: BuyDoc; on: boolean; onTap(el: HTMLElement): void; onHold(): void }) {
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const heldIt = useRef(false);
  const stop = (): void => clearTimeout(timer.current);
  const hold = (): void => {
    if (heldIt.current) return;
    heldIt.current = true;
    onHold();
  };
  const emoji = SECTION_META[isSectionId(buy.section) ? buy.section : 'other'].emoji;
  return (
    <button
      type="button" aria-pressed={on} aria-label={`${nice(buy.title)}${buy.star ? ', starred' : ''}${on ? ', on the list' : ''}`} data-staple={buy.title}
      className={cx(
        'relative flex min-h-[5.5rem] min-w-0 touch-manipulation flex-col items-center justify-center gap-0.5 rounded-card border p-2 text-center select-none active:scale-95 [-webkit-touch-callout:none]',
        on ? 'border-primary bg-primary-soft' : 'border-line bg-surface shadow-card',
      )}
      onPointerDown={() => {
        heldIt.current = false;
        timer.current = setTimeout(hold, 450);
      }}
      onPointerUp={stop} onPointerLeave={stop} onPointerCancel={stop}
      onContextMenu={(e) => {
        e.preventDefault();
        stop();
        hold();
      }}
      onClick={(e) => {
        if (!heldIt.current) onTap(e.currentTarget);
      }}
    >
      {buy.star && <Star aria-hidden="true" className="absolute top-2 right-2 size-3.5 fill-accent text-accent" />}
      <span aria-hidden="true" className="text-xl">{on ? '✓' : emoji}</span>
      <span className="line-clamp-2 text-sm leading-tight font-extrabold break-words text-ink">{nice(buy.title)}</span>
      {on && <span className="text-xs font-bold text-ink-2">on the list</span>}
    </button>
  );
}
