// What has been ticked, folded away under the list: the basket for groceries, Done for everything else.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { now } from '@/core/sdk';
import { Button, cx, formatDay } from '@/core/ui';
import { ThanksStamp } from '@/kits/us-common-kit';
import { nice } from '../content/copy';
import { useHistory, useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import type { ItemRow as Row } from '../logic/itemState';
import { doerOf, doneBlock } from '../logic/todo';
import { doneRef } from '../refs';
import { ItemRow } from './ItemRow';
import { useName } from './bits';

function Block({ icon, title, count, children, action }: { icon: string; title: string; count: number; children: ReactNode; action?: ReactNode }) {
  const [open, setOpen] = useState(false);
  const reduced = useReducedMotion();
  return (
    <section className="mt-5 overflow-hidden rounded-card bg-surface-2">
      <div className="flex items-center pr-2">
        <button type="button" aria-expanded={open} className="flex min-h-14 min-w-0 flex-1 items-center gap-2 pl-4 text-left font-extrabold text-ink" onClick={() => setOpen(!open)}>
          <motion.span
            key={count} data-basket aria-hidden="true" className="text-xl"
            initial={{ scale: 1, rotate: 0 }}
            animate={reduced ? { scale: 1, rotate: 0 } : { scale: [1, 1.4, 1], rotate: [0, -10, 0] }}
            transition={{ duration: 0.35, delay: 0.34 }}
          >
            {icon}
          </motion.span>
          <span className="min-w-0 truncate">{title} · <span className="nums">{count}</span></span>
          <ChevronDown aria-hidden="true" className={cx('size-5 shrink-0 text-ink-2 transition-transform', open && 'rotate-180')} />
        </button>
        {action}
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: reduced ? 0 : 0.18 }} className="overflow-hidden">
            <div className="divide-y divide-line border-t border-line">{children}</div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

export function BasketBlock({ groceries, rows, onUntick, onMore, onRemove, onClear }: {
  groceries: boolean; rows: readonly Row[]; onUntick(row: Row): void; onMore(row: Row): void; onRemove(row: Row): void;
  /** left out while a run is on: what is in the basket then is the run */
  onClear?(): void;
}) {
  if (rows.length === 0) return null;
  return (
    <Block
      icon={groceries ? '🧺' : '☑️'} title={groceries ? 'In the basket' : 'Done'} count={rows.length}
      action={onClear && <Button variant="ghost" size="sm" onClick={onClear}>{groceries ? 'Clear basket' : 'Clear done'}</Button>}
    >
      {rows.map((r) => <ItemRow key={r.id} row={r} checked onToggle={() => onUntick(r)} onMore={() => onMore(r)} onRemove={() => onRemove(r)} />)}
    </Block>
  );
}

/** To-dos finished in the last two weeks, one row per turn, with room for a thank-you. */
export function DoneTodos({ list }: { list: ListRowData }) {
  const { act, partner, today } = useListsApp();
  const history = useHistory();
  const name = useName();
  const done = doneBlock(history, list.id, today);
  if (done.length === 0) return null;
  return (
    <Block icon="✅" title="Done · last 14 days" count={done.length}>
      {done.map(({ id, data }) => {
        const doer = doerOf(data);
        if (!doer) return null;
        const who = name(doer.by);
        const title = nice(data.title);
        return (
          <div key={id} className="flex min-h-14 items-center gap-1 pr-3" data-done={data.title}>
            <button type="button" aria-label={`Undo ${title}`} className="grid size-14 shrink-0 place-items-center" onClick={() => act.undoComplete(id)}>
              <span className="grid size-7 place-items-center rounded-full bg-good text-good-ink"><Check aria-hidden="true" className="size-4.5" strokeWidth={3.4} /></span>
            </button>
            {/* The stamp grows a few links once it is given; then it takes a line of its own instead of squeezing the title. */}
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-1">
              <p className="min-w-0 flex-1 basis-40 py-2">
                <span className="block font-bold break-words text-ink">{title}</span>
                <span className="text-sm font-semibold text-ink-2">{who.charAt(0).toUpperCase() + who.slice(1)} · {formatDay(doer.at, now())}</span>
              </p>
              {partner && !list.isPrivate && <ThanksStamp about={doneRef(id, data.title, list.data.emoji)} to={doer.by} compact />}
            </div>
          </div>
        );
      })}
    </Block>
  );
}
