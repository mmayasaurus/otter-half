// The two sheets behind the shelf's menu (spec 9).
import type { ReactElement } from 'react';
import { useSpaceSetting } from '@/core/services';
import { Button, EmptyState, Sheet, Switch } from '@/core/ui';
import { useRecentlyRemoved } from '@/kits/us-plan-kit';
import { SETTING, putBack } from '../actions';
import { KIND_IDS } from '../copy';
import { ITEMS } from '../refs';
import type { ItemDoc } from '../types';
import { Cover } from './Cover';

export function RemovedSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  return <Sheet open={open} onClose={onClose} title="Recently removed" description="Kept for 30 days, for both of you."><Removed /></Sheet>;
}
function Removed(): ReactElement {
  const rows = useRecentlyRemoved<ItemDoc>(ITEMS).filter((r) => typeof r.data.title === 'string' && KIND_IDS.includes(r.data.kind));
  if (rows.length === 0) return <EmptyState compact icon="🧺" title="Nothing in the drawer" body="What you take down rests here for a while." />;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {rows.map((r) => (
        <li key={r.id} className="flex items-center gap-3 py-2">
          <Cover title={r.data.title} kind={r.data.kind} size={44} />
          <span className="min-w-0 flex-1"><span className="line-clamp-2 font-bold break-words text-ink">{r.data.title}</span><span className="block text-sm text-ink-2">{r.daysLeft === 1 ? 'One more day' : `${r.daysLeft} more days`} in the drawer</span></span>
          <Button size="sm" variant="secondary" aria-label={`Put back ${r.data.title}`} onClick={() => putBack(r.id)}>Put back</Button>
        </li>
      ))}
    </ul>
  );
}

export function SettingsSheet({ open, onClose }: { open: boolean; onClose(): void }): ReactElement {
  const [feedTitles, setFeedTitles] = useSpaceSetting<boolean>(SETTING.feedTitles, true);
  return (
    <Sheet open={open} onClose={onClose} title="Shelf settings">
      <Switch label="Name titles in the feed" description="For both of you. When this is off, the feed only says that you finished something together. Verdicts never appear there." value={feedTitles} onChange={(v) => void setFeedTitles(v)} />
    </Sheet>
  );
}
