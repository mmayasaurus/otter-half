// Pieces both boards share: the settings block, the info pills and the offline hint.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useNav } from '@/core/nav';
import { Button, Switch, cx } from '@/core/ui';
import { copy } from '../content';

export function PlaySettings({ note, danger }: { note?: string; danger?: { label: string; onClick: () => void } }) {
  const [liftHigh, setLiftHigh] = useMySetting<boolean>('arcade-raftwright.liftHigh', false);
  const [confirm, setConfirm] = useMySetting<boolean>('arcade-raftwright.confirm', false);
  const [nextUp, setNextUp] = useMySetting<boolean>('arcade-raftwright.nextUp', true);
  return (
    <div className="flex flex-col gap-1" data-testid="rw-settings">
      <Switch label={copy.settings.lift} description={copy.settings.liftHint} value={liftHigh} onChange={setLiftHigh} />
      <Switch label={copy.settings.confirm} description={copy.settings.confirmHint} value={confirm} onChange={setConfirm} />
      <Switch label={copy.settings.nextUp} value={nextUp} onChange={setNextUp} />
      {note && <p className="py-1 text-sm text-ink-2">{note}</p>}
      {danger && <Button className="mt-2" variant="secondary" size="sm" onClick={danger.onClick} data-testid="rw-danger">{danger.label}</Button>}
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

/** How long to wait for a closing sheet to give its place in the history back. */
const SHEET_GONE_MS = 600;
const ONE_STEP_MS = 1500;

/**
 * Back to wherever this screen was opened from; after a cold deep link, to the lobby. An open sheet (the pause sheet's
 * "Leave") has a history entry of its own and must be closed first: `close` does that.
 */
export function useLeave(close?: () => void): () => void {
  const nav = useNav();
  const last = useRef(-Infinity);
  return useCallback(() => {
    // A double tap on "Leave" is one step back, not two.
    if (performance.now() - last.current < ONE_STEP_MS) return;
    last.current = performance.now();
    close?.();
    const until = performance.now() + SHEET_GONE_MS;
    const step = (): void => {
      const { ohOverlay } = (window.history.state ?? {}) as { ohOverlay?: number };
      if (ohOverlay && performance.now() < until) setTimeout(step, 16);
      else nav.back();
    };
    step();
  }, [nav, close]);
}

/** False for a moment after mounting, so the end of a double tap does not press a button that has only just arrived. */
export function useArrived(afterMs: number): boolean {
  const [arrived, setArrived] = useState(afterMs <= 0);
  useEffect(() => {
    if (afterMs <= 0) return undefined;
    const timer = setTimeout(() => setArrived(true), afterMs);
    return () => clearTimeout(timer);
  }, [afterMs]);
  return arrived;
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
