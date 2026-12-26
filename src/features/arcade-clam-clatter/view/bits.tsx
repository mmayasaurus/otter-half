// Small pieces both playing screens share.
import { useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useConnection } from '@/core/sdk';
import { useNav } from '@/core/nav';
import { Button, Skeleton, Switch, cx } from '@/core/ui';
import { copy } from '../content';
import { clock, setClockOffset } from '../data/clock';
import { useAutoFast, useFireMode } from '../data/store';

/** The two aiming settings, plus whatever the screen adds. */
export function PlaySettings({ children, danger }: { children?: ReactNode; danger?: { label: string; onClick: () => void; testId: string } }) {
  const [fire, setFire] = useFireMode();
  const [fast, setFast] = useAutoFast();
  return (
    <div className="flex flex-col gap-1" data-testid="cc-settings">
      <Switch label={copy.settings.button} description={copy.settings.buttonHint} value={fire === 'button'} onChange={(on) => setFire(on ? 'button' : 'release')} />
      <Switch label={copy.settings.fast} description={copy.settings.fastHint} value={fast} onChange={setFast} />
      {children}
      {danger && <Button className="mt-2" variant="secondary" size="sm" onClick={danger.onClick} data-testid={danger.testId}>{danger.label}</Button>}
    </div>
  );
}

/** What just happened, in words. Always there, so nothing moves when it changes. */
export function Caption({ text, tall = false }: { text: string; tall?: boolean }) {
  return (
    <p
      aria-live="polite" data-testid="cc-caption"
      className={cx('flex flex-none items-center justify-center text-balance px-3 text-center font-bold leading-tight text-ink', tall ? 'h-9 text-sm' : 'h-6 text-xs')}
    >
      {text}
    </p>
  );
}

export function FieldSkeleton() {
  return (
    <div className="fixed inset-0 z-40 flex flex-col gap-3 bg-bg p-3 pt-safe-4" role="status" aria-label="Loading the wall">
      <Skeleton height={36} />
      <div className="flex min-h-0 flex-1 items-start justify-center"><Skeleton variant="card" className="aspect-[2/3] max-h-full w-full" height="auto" /></div>
    </div>
  );
}

/** How long to give a closing sheet to hand its place in the history back. */
const SHEET_GONE_MS = 600;

/**
 * Back to wherever this screen was opened from; after a cold deep link, to the lobby. An open sheet (the pause sheet's
 * "Leave") has a history entry of its own and must be closed first: `close` does that.
 */
export function useLeave(close?: () => void): () => void {
  const nav = useNav();
  return useCallback(() => {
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

/** The time, looked at again now and then (a day has passed, a cover has become possible). */
export function useClock(everyMs = 20_000): number {
  const [at, setAt] = useState(clock);
  useEffect(() => {
    const look = (): void => setAt(clock());
    const timer = setInterval(look, everyMs);
    window.addEventListener('focus', look);
    window.addEventListener('clam-clock', look);
    return () => {
      clearInterval(timer);
      window.removeEventListener('focus', look);
      window.removeEventListener('clam-clock', look);
    };
  }, [everyMs]);
  return at;
}

declare global {
  interface Window {
    /** Development builds only: the field is a canvas, so the two-phone scenario reads and plays it through this. */
    __clamClatter?: { state: () => unknown; launch: (aim: number) => void; setClockOffset: (ms: number) => void };
  }
}

export function useDevHook(state: () => unknown, launch: (aim: number) => void): void {
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const hook = {
      state, launch,
      setClockOffset: (ms: number) => {
        setClockOffset(ms);
        window.dispatchEvent(new Event('clam-clock'));
      },
    };
    window.__clamClatter = hook;
    return () => {
      if (window.__clamClatter === hook) delete window.__clamClatter;
    };
  });
}
