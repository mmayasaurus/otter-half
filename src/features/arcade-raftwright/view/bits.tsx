// Pieces both boards share: the settings block, the info pills and the offline hint.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Switch, cx } from '@/core/ui';
import { copy } from '../content';

export function PlaySettings({ note, danger, onLeave }: { note?: string; danger?: { label: string; onClick: () => void }; onLeave: () => void }) {
  const [liftHigh, setLiftHigh] = useMySetting<boolean>('arcade-raftwright.liftHigh', false);
  const [confirm, setConfirm] = useMySetting<boolean>('arcade-raftwright.confirm', false);
  const [nextUp, setNextUp] = useMySetting<boolean>('arcade-raftwright.nextUp', true);
  return (
    <div className="flex flex-col gap-1" data-testid="rw-settings">
      <Switch label={copy.settings.lift} description={copy.settings.liftHint} value={liftHigh} onChange={setLiftHigh} />
      <Switch label={copy.settings.confirm} description={copy.settings.confirmHint} value={confirm} onChange={setConfirm} />
      <Switch label={copy.settings.nextUp} value={nextUp} onChange={setNextUp} />
      {note && <p className="py-1 text-sm text-ink-2">{note}</p>}
      <div className="mt-2 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={onLeave} data-testid="rw-put-down">{copy.settings.putDown}</Button>
        {danger && <Button variant="ghost" size="sm" onClick={danger.onClick} data-testid="rw-danger">{danger.label}</Button>}
      </div>
    </div>
  );
}

export function Pill({ tone = 'plain', children, testId }: { tone?: 'plain' | 'live'; children: ReactNode; testId?: string }) {
  return (
    <span
      data-testid={testId}
      className={cx('inline-flex h-6 flex-none items-center gap-1 rounded-pill px-2.5 text-xs font-bold leading-none nums', tone === 'live' ? 'bg-tone text-tone-ink' : 'bg-surface-2 text-ink')}
    >
      {children}
    </span>
  );
}

/** True only after a few seconds without a connection: opening the app always starts with a short gap. */
export function useOffline(afterMs = 2500): boolean {
  const { online } = useConnection();
  const [offline, setOffline] = useState(false);
  useEffect(() => {
    if (online) {
      setOffline(false);
      return undefined;
    }
    const timer = setTimeout(() => setOffline(true), afterMs);
    return () => clearTimeout(timer);
  }, [online, afterMs]);
  return offline;
}
