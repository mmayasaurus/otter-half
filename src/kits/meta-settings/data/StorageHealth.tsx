// The tide pool card (spec 4.6): what this phone holds, told truthfully.
import { useRef, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { useNames } from '@/core/copy';
import { Button, toast } from '@/core/ui';
import { clockTime, localDayOf, shortDate } from '../platform/time';
import { ActionRow } from '../sections/rows';
import { str } from '../strings';
import { TidePool } from './art';
import { useStorageHealth } from './health';
import { aboutSize } from './size';

/** 'today at 14:02', 'on 3 May', 'not yet on this phone' */
export function whenSynced(at: number | null): string {
  if (at === null) return str('pool.syncedNever');
  return localDayOf(at) === localDayOf(Date.now()) ? str('pool.syncedAt', { time: clockTime(at) }) : str('pool.syncedOn', { date: shortDate(at) });
}

function Fact({ label, children }: { label: string; children: ReactNode }): ReactElement {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-t border-line px-4 py-3">
      <dt className="font-bold">{label}</dt>
      <dd className="text-ink-2">{children}</dd>
    </div>
  );
}

export function StorageHealth(): ReactElement {
  const pool = useStorageHealth();
  const { partner } = useNames();
  const [declined, setDeclined] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const outbox = useRef(pool.outbox);
  outbox.current = pool.outbox;
  const waiting = pool.outbox > 0;
  const sync = async () => {
    setSyncing(true);
    await pool.syncNow();
    setSyncing(false);
    if (outbox.current === 0) toast(str('pool.synced.now'));
  };
  return (
    <section className="lk overflow-hidden rounded-card border border-line bg-surface">
      <h2 className="px-4 pb-2 pt-4 text-lg">{str('pool.title')}</h2>
      <TidePool synced={pool.lastSyncAt} />
      <dl>
        <Fact label={str('pool.protected')}>
          {str(pool.persisted === null ? 'pool.unknown' : pool.persisted ? 'pool.yes' : 'pool.notYet')}
          {pool.canAskToProtect && !declined && (
            <Button size="sm" variant="secondary" className="ml-3" onClick={() => void pool.askToProtect().then((yes) => setDeclined(!yes))}>
              {str('pool.ask')}
            </Button>
          )}
        </Fact>
        {declined && <p role="status" className="px-4 pb-3 text-sm text-ink-2">{str('pool.phoneDecides')}</p>}
        {pool.usageBytes !== null && (
          <Fact label={str('pool.size')}>
            {aboutSize(pool.usageBytes)}
          </Fact>
        )}
        <Fact label={str('pool.synced')}>{whenSynced(pool.lastSyncAt)}</Fact>
        <Fact label={str('pool.waiting')}>{pool.outbox}</Fact>
      </dl>
      <div className="border-t border-line bg-surface-2 px-4 py-3 text-sm">
        {waiting && <p className="mb-1 font-bold">{str('pool.only', { n: pool.outbox })} {str('pool.waiting.more', { n: pool.outbox })}</p>}
        <p>{str('pool.safe', { partner })}</p>
      </div>
      <div className="lk-rows">
        <ActionRow
          label={str('pool.sync')} disabled={!pool.online || syncing} disabledWhy={syncing ? undefined : str('offline.needs')} onPress={sync}
        />
      </div>
    </section>
  );
}
