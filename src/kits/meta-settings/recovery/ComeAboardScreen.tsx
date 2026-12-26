// /aboard: back onto the Raft before anyone is signed in here, with the six words of a Raft key or a link code.
import { useEffect, useRef, useState } from 'react';
import type { FormEvent, ReactElement } from 'react';
import { Button, Tabs, TextField } from '@/core/ui';
import { ApiError, OfflineError, session, useSession } from '@/core/sdk';
import { go } from '@/core/nav';
import { InfoNote } from '../sections/rows';
import { str } from '../strings';
import type { RedeemResult } from '../types';
import { LockerPage } from '../screens/LockerPage';
import { deviceKindFromUA } from './device';
import { clockTime } from '../platform/time';
import { rememberLinked } from './hooks';
import { redeem } from './key';
import { cleanLinkCode, showLinkCode } from './linkCode';
import { NO_WORDS, WordInputs, completeWords, useKeywords } from './WordInputs';
import { wordsFromFragment } from './words';

const CODE_LENGTH = 8;

/** /aboard?code=K7QM2XWD fills the code in and takes it out of the address bar at once: it is a key. */
function readCode(): string {
  const code = new URLSearchParams(window.location.search).get('code');
  if (code) window.history.replaceState(window.history.state, '', window.location.pathname);
  return cleanLinkCode(code ?? '');
}

/** /aboard#k=word-word-… from a Raft key's QR code: read once, and out of the address bar just as quickly. */
function readWords(): readonly string[] {
  const { hash, pathname, search } = window.location;
  if (!hash.includes('k=')) return NO_WORDS;
  window.history.replaceState(window.history.state, '', pathname + search);
  return wordsFromFragment(hash) ?? NO_WORDS;
}

function reason(err: unknown): string {
  if (err instanceof OfflineError) return str('offline.needs');
  if (err instanceof ApiError && err.code === 'rate_limited') return str('aboard.err.pause');
  if (err instanceof ApiError && err.code === 'bad_code') return str('aboard.err.code');
  console.warn('[meta-settings] come aboard', err);
  return str('aboard.err.failed');
}

function refusal(result: Extract<RedeemResult, { ok: false }>): string {
  if (result.reason === 'offline') return str('offline.needs');
  if (result.reason === 'rate-limited') return result.retryAt ? str('aboard.err.rate', { time: clockTime(result.retryAt) }) : str('aboard.err.pause');
  return str('aboard.err.unknown');
}

export function ComeAboardScreen(): ReactElement {
  const { status } = useSession();
  const [words, setWords] = useState(readWords);
  const [code, setCode] = useState(readCode);
  const [tab, setTab] = useState<'key' | 'link'>(code ? 'link' : 'key');
  const list = useKeywords();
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
  const six = completeWords(words, list);
  const ready = tab === 'key' ? six !== null : code.length === CODE_LENGTH;
  // Not gated on useConnection(): it speaks of the live connection, which nobody has before they are signed in.
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setError(null);
    try {
      if (tab === 'link') {
        await session.claimDevice(code);
        rememberLinked();
      } else if (six) {
        const result = await redeem({ kind: 'raft-key', words: six });
        if (!result.ok) {
          setError(refusal(result));
          setBusy(false);
          return;
        }
      }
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
      <div className="mb-5">
        <Tabs
          label={str('aboard.title')} fit value={tab}
          tabs={[{ value: 'key', label: str('aboard.tab.key') }, { value: 'link', label: str('aboard.tab.link') }]}
          onChange={(next) => {
            setTab(next);
            setError(null);
          }}
        />
      </div>
      <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-4">
        <p className="text-ink-2">{str(tab === 'key' ? 'aboard.key.lead' : 'aboard.lead')}</p>
        {tab === 'key' ? (
          <WordInputs
            value={words} disabled={busy}
            onChange={(next) => {
              setWords(next);
              setError(null);
            }}
          />
        ) : (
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
        )}
        <Button type="submit" block loading={busy} disabled={!ready}>{str('aboard.go')}</Button>
      </form>
      {error && <p ref={line} tabIndex={-1} role="alert" className="mt-4 lk-clay">{error}</p>}
      {inTab && <InfoNote tone="calm">{str('aboard.ios')}</InfoNote>}
    </LockerPage>
  );
}

export default ComeAboardScreen;
