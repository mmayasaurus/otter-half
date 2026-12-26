// Names on a station: who put what into this level, and who made the ones before.
import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { ItemGlyph, RopeMark } from './bits';
import { useLodge } from './lodge';
import { byOf, itemsOf, plaquesFor } from './model';
import type { StationView } from './model';
import { T, itemLabel, itemList, say } from './strings';

/** "Level 2, by Fern and Moss" */
export function useDoneBy(): (level: number, by: readonly string[]) => string {
  const { nameOf } = useLodge();
  return (n, by) => {
    const [a, b] = by.map(nameOf);
    if (!a) return say(T.doneByRest, { n });
    return b ? say(T.doneByBoth, { n, a, b }) : say(T.doneBy, { n, name: a });
  };
}

export function PlaqueBlock({ view }: { view: StationView }): ReactNode {
  const { plaques, nameOf } = useLodge();
  const doneBy = useDoneBy();
  const now = view.next ? plaquesFor(plaques, view.id, view.next.level) : [];
  const done = Array.from({ length: view.level - 1 }, (_, i) => view.level - i);
  return (
    <section className="rounded-card border-2 border-line bg-surface-2 px-4 py-3">
      <h3 className="font-display text-base font-semibold">{say(T.plaque)}</h3>
      {now.length === 0 && done.length === 0 && <p className="mt-1 text-sm text-ink-2">{say(T.plaqueEmpty)}</p>}
      <ul className="mt-1 flex flex-col gap-1.5 text-sm leading-snug">
        {now.map((p) => <li key={p.id} className="wrap-anywhere">{say(T.added, { name: nameOf(p.by), items: itemList(itemsOf(p)) })}</li>)}
        {done.map((level) => {
          const by = byOf(plaquesFor(plaques, view.id, level));
          return <li key={level} className="flex items-center gap-2 font-semibold"><RopeMark both={by.length > 1} /><span className="min-w-0 wrap-anywhere">{doneBy(level, by)}</span></li>;
        })}
      </ul>
    </section>
  );
}

/** Materials as small pictures, without anybody's totals. */
export function ItemRow({ items }: { items: Readonly<Record<string, number>> }): ReactNode {
  return (
    <span className="flex flex-wrap items-center gap-1.5">
      {Object.keys(items).map((id) => <Fragment key={id}><ItemGlyph id={id} size={26} /><span className="oh-sr">{itemLabel(id)}</span></Fragment>)}
    </span>
  );
}
