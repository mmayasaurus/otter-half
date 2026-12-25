// What both partners see while notice is given (spec 3.7): the date, one tap to keep the Raft, and who may do what.
import { useState } from 'react';
import type { ReactElement } from 'react';
import { go } from '@/core/nav';
import { now, useConnection, useMe } from '@/core/sdk';
import { Button, toast } from '@/core/ui';
import type { LeaveResult, RaftLife } from '../types';
import { longDate } from '../platform/time';
import { HoldButton } from '../sections/rows';
import { str } from '../strings';
import { keepRaft, mayRemove, removeEverythingNow } from './life';

const FAREWELL_MS = 30_000;

/** Signed out, over the welcome screen: the toast host lives above the session. */
export function sayFarewell(): void {
  toast(str('leave.calm.gone'), { duration: FAREWELL_MS });
  go('/', { replace: true });
}

export function lineFor(reason: LeaveResult['reason']): string {
  if (reason === 'offline') return str('offline.needs');
  if (reason === 'changed') return str('leave.calm.changed');
  if (reason === 'not-yet') return str('leave.calm.notYet');
  return str('leave.calm.failed');
}

export function KeepButton({ onProblem }: { onProblem?(line: string | null): void }): ReactElement {
  const { online } = useConnection();
  const [busy, setBusy] = useState(false);
  const keep = async () => {
    setBusy(true);
    onProblem?.(null);
    try {
      const { ok, reason } = await keepRaft();
      if (!ok) onProblem?.(lineFor(reason));
    } catch (err) {
      console.warn('[meta-settings] keep the Raft', err);
      onProblem?.(lineFor(undefined));
    }
    setBusy(false);
  };
  return <Button block loading={busy} disabled={!online} onClick={() => void keep()}>{str('left.calm.keep')}</Button>;
}

export function PuttingAway({ life }: { life: Extract<RaftLife, { state: 'winding-down' }> }): ReactElement {
  const me = useMe();
  const { online } = useConnection();
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const may = me !== null && mayRemove(life, me.id, now()) === 'yes';
  const past = now() >= life.purgeAt;
  const remove = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const { ok, reason } = await removeEverythingNow();
      if (ok) {
        sayFarewell();
        return;
      }
      setProblem(lineFor(reason));
    } catch (err) {
      console.warn('[meta-settings] remove everything', err);
      setProblem(lineFor(undefined));
    }
    setBusy(false);
  };
  return (
    <section className="mt-6 rounded-card border border-line bg-surface p-4">
      <h2 className="text-lg">{str(past ? 'left.calm.past' : 'left.calm.title', { date: longDate(life.purgeAt) })}</h2>
      <p className="mb-4 mt-1 text-ink-2">{str('left.calm.body')}</p>
      <KeepButton onProblem={setProblem} />
      {may && (
        <div className="mt-6 border-t border-line pt-4">
          <p className="mb-3 text-sm text-ink-2">{str('left.calm.remove.hint')}</p>
          <HoldButton
            label={str(past ? 'left.calm.removePast' : 'left.calm.remove')} tone="calm-danger" holdMs={2000}
            disabled={!online || busy} onConfirm={() => void remove()}
          />
        </div>
      )}
      {!online && <p className="mt-2 text-sm text-ink-2">{str('offline.needs')}</p>}
      {problem && <p role="alert" className="mt-2 text-sm">{problem}</p>}
    </section>
  );
}
