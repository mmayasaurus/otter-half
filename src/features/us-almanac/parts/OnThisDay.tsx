// Something the two of you kept on this day in an earlier year.
import { useMemo, type ReactElement } from 'react';
import { useNav } from '@/core/nav';
import { blobs } from '@/core/sdk';
import { Card } from '@/core/ui';
import { onThisDay, RefChip, useKeepsakes, useUs } from '@/kits/us-common-kit';
import { useInstalled } from '../platform';

export function OnThisDay(): ReactElement | null {
  const { me, partner, today } = useUs();
  const nav = useNav();
  const album = useInstalled().has('us-memories');
  const all = useKeepsakes();
  const matches = useMemo(() => onThisDay(all, today), [all, today]);
  const kept = matches[0];
  if (!kept) return null;
  const years = Number(today.slice(0, 4)) - Number(kept.day.slice(0, 4));
  const sides = [me, partner].flatMap((m) => (m && kept.sides?.[m.id] ? [{ name: m.name, line: kept.sides[m.id] }] : []));
  const more = `and ${matches.length - 1} more`;
  return (
    <Card as="section" aria-label="On this day" className="flex flex-col gap-2">
      <h2 className="text-sm font-bold text-ink-2">On this day, {years === 1 ? 'last year' : `${years} years ago`}</h2>
      <div className="flex items-start gap-3">
        <p className="min-w-0 flex-1 break-words font-display text-xl font-semibold leading-snug text-ink">{kept.title}</p>
        {kept.photos?.[0] ? <img src={blobs.url(kept.photos[0])} alt="" loading="lazy" className="size-20 shrink-0 rounded-control bg-surface-2 object-cover" /> : null}
      </div>
      {sides.map((s) => <p key={s.name} className="text-ink-2"><span className="font-bold text-ink">{s.name}:</span> {s.line}</p>)}
      <div className="flex flex-wrap items-center gap-x-3">
        <RefChip target={kept.source} size="sm" />
        {matches.length > 1 ? (
          album ? <button type="button" className="min-h-11 text-sm font-bold text-tone" onClick={() => nav.open('us-memories')}>{more}</button> : <span className="text-sm text-ink-3">{more}</span>
        ) : null}
      </div>
    </Card>
  );
}
