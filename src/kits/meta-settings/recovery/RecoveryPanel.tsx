// The way back aboard in v1: a second device, and signing out without closing the door behind you (spec 3.7).
import { useEffect, useState } from 'react';
import type { ReactElement } from 'react';
import { go } from '@/core/nav';
import { now, session, useConnection } from '@/core/sdk';
import { Button } from '@/core/ui';
import { clockTime } from '../platform/time';
import { HoldButton, InfoNote, SettingsGroup } from '../sections/rows';
import { str } from '../strings';
import { Qr } from './Qr';
import { linkAnotherDevice, rememberLinked, useLinkedOnce } from './hooks';
import { linkAddress, showLinkCode } from './linkCode';

interface Ticket { code: string; expiresAt: number }

function LinkDevice(): ReactElement {
  const { online } = useConnection();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [state, setState] = useState<'idle' | 'busy' | 'failed' | 'past' | 'aboard'>('idle');

  // The code signs someone in as me: it leaves the screen when it runs out and when the app goes to the background.
  useEffect(() => {
    if (!ticket) return;
    const put = (next: 'past' | 'idle') => {
      setTicket(null);
      setState(next);
    };
    const timer = setTimeout(() => put('past'), Math.max(0, ticket.expiresAt - now()));
    const hidden = () => {
      if (document.visibilityState === 'hidden') put('idle');
    };
    document.addEventListener('visibilitychange', hidden);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [ticket]);

  const show = async () => {
    setState('busy');
    try {
      setTicket(await linkAnotherDevice());
      setState('idle');
    } catch (err) {
      console.warn('[meta-settings] link code', err);
      setState('failed');
    }
  };
  if (ticket) {
    return (
      <div className="flex flex-col gap-4 p-4 text-center">
        <p className="nums font-display text-3xl" translate="no">{showLinkCode(ticket.code)}</p>
        <Qr value={linkAddress(window.location.origin, ticket.code)} label={str('recovery.link.qr')} />
        <p className="font-bold">{str('recovery.link.until', { time: clockTime(ticket.expiresAt) })}</p>
        <p className="text-sm text-ink-2">{str('recovery.link.how')}</p>
        <p className="text-sm text-ink-2">{str('recovery.link.careful')}</p>
        <Button
          block variant="secondary"
          onClick={() => {
            rememberLinked();
            setTicket(null);
            setState('aboard');
          }}
        >
          {str('recovery.link.aboard')}
        </Button>
      </div>
    );
  }
  return (
    <div className="p-4">
      <HoldButton key={state} label={str('recovery.link.show')} holdMs={800} disabled={!online || state === 'busy'} onConfirm={() => void show()} />
      <p role="status" className="text-center text-sm text-ink-2 empty:hidden">
        {!online ? str('offline.needs') : state === 'failed' ? str('recovery.link.failed') : state === 'past' ? str('recovery.link.past') : state === 'aboard' ? str('recovery.link.done') : ''}
      </p>
    </div>
  );
}

function SignOut({ linked }: { linked: boolean }): ReactElement {
  const { pendingWrites } = useConnection();
  const [busy, setBusy] = useState(false);
  const leave = async () => {
    setBusy(true);
    await session.signOut();
    go('/', { replace: true });
  };
  return (
    <div className="p-4">
      <p className="mb-3 text-[0.9375rem] text-ink-2">{str(linked ? 'recovery.out.linked' : 'recovery.out.only')}</p>
      <HoldButton label={str('recovery.out')} holdMs={2000} tone="calm-danger" disabled={busy || pendingWrites > 0} onConfirm={() => void leave()} />
      {pendingWrites > 0 && <p role="status" className="text-center text-sm text-ink-2">{str('recovery.out.waiting', { n: pendingWrites })}</p>}
    </div>
  );
}

export function RecoveryPanel(): ReactElement {
  const linked = useLinkedOnce();
  return (
    <>
      <SettingsGroup>
        <div className="px-4 py-3">
          <p className="lk-label">{str(linked ? 'index.recovery.linked' : 'index.recovery.one')}</p>
          {!linked && <p className="lk-hint">{str('recovery.one')}</p>}
        </div>
      </SettingsGroup>
      <SettingsGroup title={str('recovery.link')}><LinkDevice /></SettingsGroup>
      <SettingsGroup title={str('recovery.out')}><SignOut linked={linked} /></SettingsGroup>
      <InfoNote>{str('recovery.note')}</InfoNote>
    </>
  );
}
