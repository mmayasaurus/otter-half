// The home card: the next shop at a glance, what is due today, and the run while one is on.
import { ChevronRight } from 'lucide-react';
import { go, link } from '@/core/nav';
import { Skeleton } from '@/core/ui';
import { useUs } from '@/kits/us-common-kit';
import { WaveTrack, shopperOf } from './components/RunCard';
import { FEATURE } from './constants';
import { nice } from './content/copy';
import { useAllItems, useLists, useRun, useRunRows } from './hooks';
import { isOpen } from './logic/itemState';
import { runProgress } from './logic/run';
import { todayStrip } from './logic/todo';
import { routes } from './refs';

export default function Widget() {
  const { me, partner, today } = useUs();
  const { lists, loading } = useLists();
  const { byList } = useAllItems();
  const live = lists.filter((l) => l.data.archivedAt == null);
  const list = live.find((l) => l.data.kind === 'groceries' && !l.isPrivate) ?? live.find((l) => l.data.kind === 'groceries');
  const { active } = useRun(list);
  const runRows = useRunRows(list?.id ?? '', active);
  if (loading && lists.length === 0) return <Skeleton variant="text" lines={2} />;
  const due = todayStrip(live.filter((l) => l.data.kind === 'todo').flatMap((l) => byList.get(l.id) ?? []), me.id, today);
  const rows = list ? (byList.get(list.id) ?? []).filter((r) => r.view.visible) : [];
  const open = rows.filter(isOpen);
  const shopper = active ? shopperOf(active, me, partner) : null;
  const progress = active ? runProgress(runRows, active.data) : null;
  const line = 'flex min-h-11 w-full items-center gap-2 text-left active:opacity-70';
  return (
    <div className="flex flex-col">
      {shopper && progress && list ? (
        <button type="button" className="block w-full text-left" onClick={() => go(link(FEATURE, routes.list(list.id)))}>
          <span className="block font-bold text-ink">{shopper.id === me.id ? 'You are' : `${shopper.name} is`} on a run · <span className="nums">{progress.got} of {progress.total}</span></span>
          <WaveTrack progress={progress} shopper={shopper} size={34} />
        </button>
      ) : (
        <button type="button" className={line} onClick={() => go(link(FEATURE, list ? routes.list(list.id) : '/'))}>
          <span className="min-w-0 flex-1">
            <span className="nums block font-bold text-ink">{open.length ? `${open.length} to get` : list ? 'Nothing to get right now' : 'Start a list for the shop, a plan or a trip'}</span>
            {open.length > 0 && <span className="block truncate text-sm font-semibold text-ink-2">{open.slice(0, 3).map((r) => nice(r.data.title)).join(', ')}</span>}
          </span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
        </button>
      )}
      {due.length > 0 && (
        <button type="button" className={line} onClick={() => go(link(FEATURE, due.length === 1 ? routes.list(due[0].data.listId) : '/'))}>
          <span className="nums min-w-0 flex-1 truncate font-bold text-ink">{due.length} for today<span className="font-semibold text-ink-2"> · {nice(due[0].data.title)}</span></span>
          <ChevronRight aria-hidden="true" className="size-5 shrink-0 text-ink-3" />
        </button>
      )}
    </div>
  );
}
