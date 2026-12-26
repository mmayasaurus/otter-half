// Receipts, newest first, with undo on my own while it lasts.
import { useState, type ReactElement } from 'react';
import { Button, Card, CurrencyIcon, EmptyState, ListRow, cx } from '@/core/ui';
import { cap, dateLabel, num, timeLabel } from '@/core/copy';
import { canUndo } from '../../spend';
import { t } from '../../strings';
import type { LedgerEntry } from '../../types';
import { undoWithToast } from '../Host';
import { hidesAmount, ledgerVerb } from './parts';
import { PouchSheet } from './PouchSheet';
import { useMoments } from './useClock';
import { useMeOrNull } from '../who';

const ICON: Record<LedgerEntry['kind'], string> = { spend: '🛍️', gift: '🎁', pouch: '👝', lantern: '🏮' };

function Entry({ entry, me, at, onRead }: { entry: LedgerEntry; me: string; at: number; onRead: () => void }): ReactElement {
  const [busy, setBusy] = useState(false);
  const undo = canUndo(entry, me, at);
  const verb = ledgerVerb(entry, me);
  const back = Boolean(entry.undoneAt);
  const secret = hidesAmount(entry, me);
  const readable = entry.kind === 'pouch' && entry.pouch === 'opened';
  const date = cap(dateLabel(new Date(entry.at)));
  const when = undo ? t('ledger.undo', { time: timeLabel(new Date(entry.undoUntil)) }) : readable && entry.note ? t('ledger.pouch.read', { date }) : date;
  return (
    <li>
      <ListRow
        clamp={false}
        leading={ICON[entry.kind]}
        title={<span className={cx(back && 'text-ink-2')}>{entry.label ? `${verb}: ${entry.label}` : verb}</span>}
        subtitle={when}
        chevron={readable}
        onClick={readable ? onRead : undefined}
        trailing={
          <span className="flex items-center gap-2">
            {undo && (
              <Button
                size="sm" variant="secondary" loading={busy}
                onClick={() => {
                  setBusy(true);
                  void undoWithToast(entry.id).finally(() => setBusy(false));
                }}
              >
                {t('btn.undo')}
              </Button>
            )}
            {!secret && (
              <span className={cx('nums inline-flex items-center gap-1 font-extrabold', back ? 'text-ink-3 line-through' : 'text-ink')}>
                {num(entry.amount)}
                <CurrencyIcon kind={entry.currency} size={16} />
              </span>
            )}
          </span>
        }
      />
    </li>
  );
}

export function LedgerList({ entries }: { entries: readonly LedgerEntry[] }): ReactElement {
  const me = useMeOrNull()?.id ?? '';
  const [reading, setReading] = useState<LedgerEntry | null>(null);
  const at = useMoments(entries.map((entry) => entry.undoUntil));
  if (entries.length === 0) {
    return <Card variant="flat"><EmptyState compact icon="🧾" title={t('ledger.empty.title')} body={t('ledger.empty.body')} /></Card>;
  }
  return (
    <Card padded={false}>
      <ul className="divide-y divide-line">
        {entries.map((entry) => <Entry key={entry.id} entry={entry} me={me} at={at} onRead={() => setReading(entry)} />)}
      </ul>
      {reading && <PouchSheet key={reading.id} entry={reading} onClose={() => setReading(null)} />}
    </Card>
  );
}
