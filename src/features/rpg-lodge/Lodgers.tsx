// Who lives here. No meter, no gifts, no upkeep: only somebody at the table with something to say.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, ListRow } from '@/core/ui';
import { REGION_LABELS } from '@/kits/rpg-art-world';
import { RpgNotice } from '@/kits/rpg-ui';
import { regionOf } from './adapters';
import { LodgerPortrait } from './bits';
import { linesFor } from './chatter';
import { useLodge } from './lodge';
import { marigoldIndex, utcDay } from './model';
import type { Lodger, Warmth } from './model';
import { T, say } from './strings';

/** What somebody might say now: first what fits today, then what was said earlier. */
export function repertoire(l: Pick<Lodger, 'id' | 'warmth'>): string[] {
  return ([2, 1, 0] as Warmth[]).filter((w) => w <= l.warmth).flatMap((w) => linesFor(l.id, w));
}
const LABELS: Readonly<Record<string, string | undefined>> = REGION_LABELS;
const islandOf = (l: Lodger): string => LABELS[regionOf(l.chapterId) ?? ''] ?? '';

function Waiting(): ReactNode {
  const { packs, flags } = useLodge();
  const somebody = Object.values(flags).some((f) => f.bunk !== undefined);
  if (!somebody) return <EmptyState icon="🛏️" title={say(T.lodgersTitle)} body={say(T.lodgersEmpty)} />;
  return packs.status === 'missing' ? <RpgNotice kind={packs.reason === 'offline' ? 'offline' : 'error'} onRetry={packs.retry} /> : <RpgNotice kind="loading" />;
}

export function Lodgers(): ReactNode {
  const nav = useNav();
  const { lodgers, index, campaign, at, meId } = useLodge();
  if (!lodgers.length) return <Waiting />;
  return (
    <Card padded={false} className="mb-6">
      {lodgers.map((l) => {
        const lines = linesFor(l.id, l.warmth);
        return (
          <ListRow
            key={l.chapterId} clamp={false} leading={<LodgerPortrait who={l} index={index} size={56} />} title={l.name} onClick={() => nav.go(`/lodgers/${l.id}`)}
            subtitle={<><span className="block">{say(T.from, { island: islandOf(l) })}</span><span className="block text-ink">{lines[marigoldIndex(`${campaign.seed}.${l.id}`, utcDay(at), meId, lines.length)]}</span></>}
          />
        );
      })}
    </Card>
  );
}

export function LodgerDetail({ id }: { id: string }): ReactNode {
  const nav = useNav();
  const { lodgers, index, packs } = useLodge();
  const [n, setN] = useState(0);
  const who = lodgers.find((l) => l.id === id);
  const gone = !who && packs.status === 'ready';
  const { go: goIn } = nav;
  useEffect(() => { if (gone) goIn('/lodgers', { replace: true }); }, [gone, goIn]);
  if (!who) return <Waiting />;
  const lines = repertoire(who);
  return (
    <div className="flex flex-col items-center gap-4 pb-6 text-center">
      <LodgerPortrait who={who} index={index} size={148} />
      <div>
        <h2 className="font-display text-2xl leading-tight font-semibold">{who.name}</h2>
        <p className="text-sm font-semibold text-ink-2">{say(T.from, { island: islandOf(who) })}</p>
      </div>
      <p className="max-w-sm leading-snug">{who.blurb}</p>
      <Card className="w-full">
        <p key={n} className="min-h-12 text-lg leading-snug font-semibold transition-opacity duration-200 starting:opacity-0" aria-live="polite">{lines[n % lines.length]}</p>
        {lines.length > 1 && <Button variant="secondary" size="sm" className="mt-3" onClick={() => { sfx.play('tap'); setN((x) => (x + 1) % lines.length); }}>{say(T.andThen)}</Button>}
      </Card>
    </div>
  );
}
