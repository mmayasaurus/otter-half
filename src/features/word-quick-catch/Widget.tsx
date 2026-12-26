// The home card (spec 3.9): the first thing that applies, in one line. It never opens a sealed net.
import { useMemo } from 'react';
import { useNav } from '@/core/nav';
import { useCollection, useMe, usePartner } from '@/core/sdk';
import { Skeleton } from '@/core/ui';
import { MODULE_ID } from './config';
import { t } from './data/strings';
import { glance } from './logic/phase';
import type { Glance } from './logic/phase';
import { COLL } from './store';
import type { GameDoc, SheetDoc } from './types';

const ORDER = ['reveal', 'appeal', 'play', 'weigh', 'wait'] as const;
const ICON = { reveal: '🪸', appeal: '🤨', play: '🎣', weigh: '⚖️', wait: '🌊' } as const;

export default function Widget() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const games = useCollection<GameDoc>(COLL.games);
  const sheets = useCollection<SheetDoc>(COLL.sheets);
  const best = useMemo(() => {
    const sheet = (game: string, member: string | undefined) => sheets.docs.find((d) => d.id === `${game}.${member}`)?.data;
    return games.docs
      .map((d) => ({ id: d.id, at: d.data.at, glance: glance(d.data, sheet(d.id, me.id), sheet(d.id, partner?.id)) }))
      .filter((g): g is typeof g & { glance: NonNullable<Glance> } => g.glance !== null)
      .sort((a, b) => ORDER.indexOf(a.glance.kind) - ORDER.indexOf(b.glance.kind) || b.at - a.at)[0];
  }, [games.docs, sheets.docs, me.id, partner?.id]);

  if (games.loading || sheets.loading) return <Skeleton variant="text" lines={1} />;
  const kind = partner && best ? best.glance.kind : null;
  const text = kind === null
    ? t('widget.cast')
    : best!.glance.kind === 'reveal' ? t('status.reveal', { n: best!.glance.n }) : t(`widget.${kind as 'appeal'}`, { p: partner!.name });
  return (
    <button type="button" onClick={() => nav.open(MODULE_ID, kind ? `/g/${best!.id}` : '/')} className="flex min-h-11 w-full items-center gap-3 text-left">
      <span aria-hidden="true" className="grid size-10 flex-none place-items-center rounded-control bg-tone-soft text-xl">{kind ? ICON[kind] : '🪝'}</span>
      <span className="min-w-0 flex-1 leading-snug font-bold text-ink">{text}</span>
    </button>
  );
}
