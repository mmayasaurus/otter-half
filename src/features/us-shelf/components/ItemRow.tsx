// One title on the shelf (spec 3.1).
import type { ReactElement, ReactNode } from 'react';
import type { SyntheticListenerMap } from '@dnd-kit/core/dist/hooks/utilities';
import { GripVertical, PawPrint } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Menu, cx, type MenuItem } from '@/core/ui';
import { SyncWave, WhoDot } from '@/kits/us-common-kit';
import { Clam } from '@/kits/us-seal-kit';
import { ottersInWords } from '../copy';
import { drifted, mayRate } from '../logic/items';
import { readVerdict } from '../logic/verdict';
import { pairIdOf } from '../refs';
import { openedPair, useShelf } from '../shelf';
import type { Item, Verdict } from '../types';
import { Cover } from './Cover';
import { KeenPaws, RowThread, lineOf, partnerName } from './parts';

export interface RowProps {
  item: Item;
  /** put up by my partner since my last visit */
  isNew?: boolean;
  /** landed while I was looking */
  arrived?: boolean;
  drag?: SyntheticListenerMap | null;
  menu?: (MenuItem | 'divider' | false | null)[];
  children?: ReactNode;
}

export function ItemRow({ item, isNew, arrived, drag, menu, children }: RowProps): ReactElement {
  const { go } = useNav();
  const shelf = useShelf();
  const open = (): void => go(`/item/${item.id}`);
  return (
    <div className="sh-row relative flex min-h-19 items-center gap-1 px-2 py-2" data-item={item.title} data-id={item.id}>
      <div {...(drag ?? {})} onClick={open} className={cx('relative z-1 flex shrink-0 cursor-pointer items-center', drag && 'sh-grip')} data-grip={drag ? 'true' : undefined}>
        {drag !== undefined && <GripVertical className={cx('-ml-1 size-5 text-ink-3', !drag && 'invisible')} aria-hidden="true" />}
        <span className={cx('block', arrived && 'sh-land')}><Cover title={item.title} kind={item.kind} size={56} /></span>
        {arrived && shelf.partner && <PawPrint className="sh-print absolute -right-1 bottom-0 size-6" style={{ color: shelf.partner.color }} fill="currentColor" aria-hidden="true" />}
        {isNew && <span role="img" aria-label={`New from ${partnerName(shelf)}`} data-new className="absolute top-0 right-0 size-3.5 rounded-pill border-2 border-surface bg-accent" />}
      </div>
      <div className="min-w-0 flex-1 pl-2">
        <button type="button" onClick={open} className="block w-full min-w-0 text-left after:absolute after:inset-0 after:content-['']">
          <span className="line-clamp-2 leading-snug font-bold break-words text-ink">{item.title}</span>
        </button>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-ink-2">
          <span className="min-w-0 break-words">{lineOf(item)}</span>
          <span className="relative z-1 inline-flex items-center gap-1.5">
            <KeenPaws item={item} />
            {item.who !== 'both' && <WhoDot who={item.who} size={11} />}
            <SyncWave pending={item.pending} />
            <RowThread item={item} />
          </span>
        </div>
      </div>
      <div className="relative z-1 flex shrink-0 items-center">
        {children}
        {menu && menu.length > 0 && <Menu label={`More for ${item.title}`} items={menu} />}
      </div>
    </div>
  );
}

/** What a finished row says about its verdicts: clams, counts, or that it drifted off. */
export function RowVerdict({ item }: { item: Item }): ReactElement {
  const { me, partner, pairs } = useShelf();
  if (drifted(item)) return <span className="px-2 text-sm font-semibold text-ink-2">Drifted off</span>;
  const pair = pairs.get(pairIdOf(item));
  const both = openedPair(pair);
  const mine = readVerdict(pair?.mine?.body);
  const theirs = readVerdict(pair?.theirs?.body);
  if (both) return <Counts mine={both.mine} theirs={both.theirs} />;
  if (item.who === me.id) return mine ? <Counts mine={mine} /> : <Nudge />;
  if (item.who !== 'both') return theirs ? <Counts theirs={theirs} /> : <></>;
  if (!pair?.mine && !pair?.theirs) return mayRate(item, me.id) ? <Nudge /> : <></>;
  return (
    <span className="flex px-1" data-clams>
      <Clam color={me.color} size={28} state={pair.mine && !pair.mine.removed ? 'sealed' : 'dim'} label={pair.mine ? 'Your verdict is sealed' : 'Room for your verdict'} />
      {partner && <Clam color={partner.color} size={28} state={pair.theirs && !pair.theirs.removed ? 'sealed' : 'dim'} label={pair.theirs ? `${partner.name}'s verdict is sealed` : `Room for ${partner.name}'s verdict`} />}
    </span>
  );
}

const Nudge = (): ReactElement => <span className="rounded-pill bg-tone-soft px-2.5 py-1 text-xs font-bold text-tone">Verdict?</span>;

function Counts({ mine, theirs }: { mine?: Verdict; theirs?: Verdict }): ReactElement {
  const { me, partner } = useShelf();
  const label = [mine && `You: ${ottersInWords(mine.otters)}`, theirs && `${partner?.name ?? ''}: ${ottersInWords(theirs.otters)}`].filter(Boolean).join('. ');
  const one = (n: number, color: string): ReactElement => (
    <span className="nums inline-grid size-8 place-items-center rounded-pill border-2 bg-surface font-display text-lg leading-none font-bold text-ink" style={{ borderColor: color }}>{n}</span>
  );
  return (
    <span role="img" aria-label={label} className="flex items-center gap-1 px-1" data-counts={[mine?.otters, theirs?.otters].filter(Boolean).join('·')}>
      {mine && one(mine.otters, me.color)}{theirs && partner && one(theirs.otters, partner.color)}
    </span>
  );
}

/** A miniature row for strips and choices: cover, title, what kind. */
export function MiniRow({ item, children, note }: { item: Item; children?: ReactNode; note?: ReactNode }): ReactElement {
  return (
    <div className="flex min-h-16 items-center gap-3 py-1.5" data-mini={item.title}>
      <Cover title={item.title} kind={item.kind} size={50} />
      <div className="min-w-0 flex-1"><p className="line-clamp-2 leading-snug font-bold break-words text-ink">{item.title}</p><p className="text-sm text-ink-2">{note ?? lineOf(item)}</p></div>
      {children}
    </div>
  );
}
