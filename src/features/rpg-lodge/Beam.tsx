// Every finished level as a notch in the long beam, newest first.
import { useMemo } from 'react';
import type { ReactNode } from 'react';
import { EmptyState } from '@/core/ui';
import { RopeMark, STATION_ICON } from './bits';
import { useLodge } from './lodge';
import { notches } from './model';
import { ItemRow } from './Plaque';
import { T, itemLabel, say } from './strings';

const dateOf = (at: number): string => new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(at);

export function Beam(): ReactNode {
  const { plaques, levels, stations, nameOf } = useLodge();
  const all = useMemo(() => notches(plaques, levels), [plaques, levels]);
  if (!all.length) return <EmptyState icon="🪵" title={say(T.beamTitle)} body={say(T.beamEmpty)} />;
  return (
    <ol className="relative flex flex-col gap-3 border-l-8 border-line pb-6 pl-4">
      {all.map((n) => {
        const Icon = STATION_ICON[n.stationId];
        const [a, b] = n.by.map(nameOf);
        return (
          <li key={`${n.stationId}-${n.level}`} className="relative rounded-card bg-surface px-4 py-3 shadow-card before:absolute before:top-6 before:-left-5 before:h-1.5 before:w-5 before:rounded-pill before:bg-adventure">
            <h2 className="flex items-center gap-2 font-display text-base leading-tight font-semibold">
              <Icon size={20} strokeWidth={2.4} className="flex-none text-adventure-ink" aria-hidden="true" />
              {say(T.notch, { station: stations?.find((s) => s.id === n.stationId)?.name ?? itemLabel(n.stationId), n: n.level })}
            </h2>
            <p className="mt-1 flex items-center gap-2 text-sm font-semibold">
              <RopeMark both={n.by.length > 1} /><span className="min-w-0 wrap-anywhere">{!a ? say(T.carvedByRest) : b ? say(T.carvedByBoth, { a, b }) : say(T.carvedBy, { name: a })}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
              <ItemRow items={n.items} />{n.at > 0 && <time className="text-sm text-ink-2" dateTime={new Date(n.at).toISOString()}>{dateOf(n.at)}</time>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
