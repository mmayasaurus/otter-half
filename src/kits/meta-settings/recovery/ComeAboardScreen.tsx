// /aboard: back onto the Raft from another device, before anyone is signed in here. One input for a link code.
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import { Button, TextField } from '@/core/ui';
import { ApiError, OfflineError, session, useConnection, useSession } from '@/core/sdk';
import { go } from '@/core/nav';
import { InfoNote } from '../sections/rows';
import { str } from '../strings';
import { LockerPage } from '../screens/LockerPage';
import { deviceKindFromUA } from './device';
import { rememberLinked } from './hooks';
import { cleanLinkCode, showLinkCode } from './linkCode';

const CODE_LENGTH = 8;

/** /aboard?code=K7QM2XWD fills the code in and takes it out of the address bar at once: it is a key. */
function readCode(): string {
  const code = new URLSearchParams(window.location.search).get('code');
  if (code) window.history.replaceState(window.history.state, '', window.location.pathname);
  return cleanLinkCode(code ?? '');
}

function reason(err: unknown): string {
  if (err instanceof OfflineError) return str('offline.needs');
  if (err instanceof ApiError && err.code === 'rate_limited') return str('aboard.err.pause');
  if (err instanceof ApiError && err.code === 'bad_code') return str('aboard.err.code');
  console.warn('[meta-settings] come aboard', err);
  return str('aboard.err.failed');
}

export function ComeAboardScreen(): ReactElement {
  const { status } = useSession();
  const { online } = useConnection();
  const [code, setCode] = useState(readCode);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const line = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (error) line.current?.focus();
  }, [error]);

  if (status === 'ready' && !busy) {
    return (
      <LockerPage title={str('aboard.title')}>
        <p className="mb-5">{str('aboard.already')}</p>
        <Button block onClick={() => go('/', { replace: true })}>{str('aboard.home')}</Button>
      </LockerPage>
    );
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || code.length !== CODE_LENGTH) return;
    setBusy(true);
    setError(null);
    try {
      await session.claimDevice(code);
      rememberLinked();
      go('/', { replace: true });
    } catch (err) {
      setError(reason(err));
      setBusy(false);
    }
  };
  const ios = ['iphone', 'ipad'].includes(deviceKindFromUA(navigator.userAgent, navigator.maxTouchPoints));
  const inTab = ios && !window.matchMedia('(display-mode: standalone)').matches;
  return (
    <LockerPage title={str('aboard.title')} back={() => go('/', { replace: true })}>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <p className="text-ink-2">{str('aboard.lead')}</p>
        <TextField
          label={str('aboard.label')} value={showLinkCode(code)} disabled={busy} placeholder="K7QM · 2XWD"
          autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false}
          onChange={(v) => {
            // Deleting the separator deletes the letter before it, or the field would seem stuck.
            const next = cleanLinkCode(v);
            const stuck = v.length < showLinkCode(code).length && next === code;
            setCode((stuck ? next.slice(0, -1) : next).slice(0, CODE_LENGTH));
            setError(null);
          }}
        />
        <Button type="submit" block loading={busy} disabled={code.length !== CODE_LENGTH || !online}>{str('aboard.go')}</Button>
      </form>
      {error && <p ref={line} tabIndex={-1} role="alert" className="mt-4 lk-clay">{error}</p>}
      {!online && <InfoNote>{str('offline.needs')}</InfoNote>}
      {inTab && <InfoNote tone="calm">{str('aboard.ios')}</InfoNote>}
    </LockerPage>
  );
}

export default ComeAboardScreen;
