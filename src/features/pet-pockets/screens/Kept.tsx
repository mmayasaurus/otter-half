// The Kept drawer: papers I opened and words I drew. Private to me; no dates, no totals (spec 3.5).
import { useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { Heart, Trash2 } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useCollection, useMe, useMembers } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { Button, Card, EmptyState, IconButton, Menu, Screen, Skeleton, TabPanel, Tabs, confirmDialog, formatDay } from '@/core/ui';
import { Otter, useMyOtter } from '@/kits/pet-otter-kit';
import { letGo, pin } from '../act/keep';
import { S } from '../content/strings';
import { C, useKept } from '../data';
import { isKeptTab, keptFor } from '../logic/kept';
import type { KeptTab } from '../logic/kept';
import type { KeptDoc } from '../types';
import { cashIn } from '../ui/cashIn';
import { Ticket } from '../ui/Ticket';
import { useQuery } from '../ui/useQuery';

const PAGE = 40;
const quiet = (e: unknown): void => console.warn('pet-pockets: kept drawer', e);

export function Kept(): ReactNode {
  const nav = useNav();
  const asked = useQuery().get('tab');
  const tab: KeptTab = isKeptTab(asked) ? asked : 'notes';
  const { loading } = useCollection(C.kept);
  const rows = useKept();
  const shown = useMemo(() => keptFor(rows, tab), [rows, tab]);
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => setLimit(PAGE), [tab]);
  const me = useMe();
  return (
    <Screen title={S.kept.title} subtitle={S.kept.sub}
      headerExtra={<Tabs idPrefix="pk-kept" label={S.kept.title} value={tab} onChange={(t) => nav.go(`/kept?tab=${t}`, { replace: true })}
        tabs={(['notes', 'coupons', 'words'] as const).map((value) => ({ value, label: S.kept.tabs[value] }))} />}>
      <div aria-hidden="true" className="-mt-4 -mb-3 flex h-14 justify-end overflow-hidden pr-3"><Otter memberId={me.id} pose="peek" size={84} /></div>
      <TabPanel idPrefix="pk-kept" value={tab}>
        {loading && rows.length === 0 ? <Skeleton variant="card" /> : shown.length === 0 ? (
          <EmptyState icon={tab === 'notes' ? '✉️' : tab === 'coupons' ? '🎟️' : '🫙'} title={S.kept.empty[tab]}
            {...(tab === 'words' ? { action: <Button onClick={() => nav.go('/jar')}>{S.kept.openJar}</Button> } : {})} />
        ) : (
          <ul className="m-0 flex list-none flex-col gap-3 p-0" data-testid="kept-list">
            {shown.slice(0, limit).map((row) => <li key={row.id}><Paper row={row} /></li>)}
          </ul>
        )}
        {shown.length > limit && <Button className="mt-3" block variant="ghost" onClick={() => setLimit((n) => n + PAGE)}>{S.kept.more}</Button>}
      </TabPanel>
    </Screen>
  );
}

function Paper({ row }: { row: Doc<KeptDoc> }): ReactNode {
  const { id, data: k } = row;
  const me = useMe();
  const members = useMembers();
  const myOtter = useMyOtter()?.name ?? S.myOtter;
  const from = k.from === 'otter' ? myOtter : (members.find((m) => m.id === k.from)?.name ?? S.aPartner);
  const drop = async (): Promise<void> => {
    if (await confirmDialog({ title: S.kept.letGoTitle, confirmLabel: S.kept.letGo, danger: true })) await letGo(id);
  };
  const controls = (
    <div className="-mr-2 flex shrink-0 items-center">
      <IconButton label={k.pinned ? S.kept.unpin : S.kept.pin} aria-pressed={k.pinned === true} onClick={() => { haptics.light(); pin(id, !k.pinned).catch(quiet); }}
        icon={<Heart size={20} className={k.pinned ? 'fill-current text-accent' : ''} />} />
      <Menu label={S.kept.options} items={[{ label: S.kept.letGo, icon: Trash2, danger: true, onSelect: () => { drop().catch(quiet); } }]} />
    </div>
  );
  if (k.kind === 'coupon') {
    return (
      <div>
        <Ticket small={S.home.from(from)} stamp={k.cashedAt === undefined ? undefined : S.cash.stamp(formatDay(k.cashedAt))}>
          <p className="font-display text-xl leading-snug [overflow-wrap:anywhere] select-text">{k.text}</p>
        </Ticket>
        <div className="mt-1 flex items-center justify-between gap-2 pr-2">
          {k.cashedAt === undefined
            ? <Button size="sm" variant="secondary" onClick={() => { cashIn(id, me.name, from).catch(quiet); }}>{S.cash.yes}</Button> : <span />}
          {controls}
        </div>
      </div>
    );
  }
  return (
    <Card className="bg-speckle">
      <p className="font-display text-xl leading-snug [overflow-wrap:anywhere] select-text">{k.text}</p>
      <div className="mt-1 flex items-center justify-between gap-2">
        <p className="min-w-0 text-sm text-ink-2 [overflow-wrap:anywhere]">{S.home.from(from)}</p>
        {controls}
      </div>
    </Card>
  );
}
