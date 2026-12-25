// A slim strip that says when this phone is offline or still sending changes. It sits in the page flow just
// above the tab bar, so it never covers a header or a button.
import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CloudOff, RefreshCw } from 'lucide-react';
import { useConnection } from '@/core/sdk';
import { cx } from '@/core/ui';

export type BannerState = { kind: 'hidden' } | { kind: 'offline'; pending: number } | { kind: 'syncing'; pending: number };

/** Pure decision, so it can be tested: what the strip shows for a connection state. */
export function bannerState(conn: { online: boolean; syncing: boolean; pendingWrites: number }, browserOnline: boolean, settled: boolean): BannerState {
  if (!settled) return { kind: 'hidden' }; // give the first connection a moment before saying anything
  if (!browserOnline || !conn.online) return { kind: 'offline', pending: conn.pendingWrites };
  if (conn.syncing && conn.pendingWrites > 0) return { kind: 'syncing', pending: conn.pendingWrites };
  return { kind: 'hidden' };
}

export function bannerText(state: BannerState): string {
  if (state.kind === 'offline') {
    if (state.pending === 0) return 'Offline. You can keep going — changes are saved on this phone.';
    return `Offline. ${state.pending} ${state.pending === 1 ? 'change is' : 'changes are'} saved here and will be sent when you are back.`;
  }
  if (state.kind === 'syncing') return `Sending ${state.pending} ${state.pending === 1 ? 'change' : 'changes'}…`;
  return '';
}

const SETTLE_MS = 2500;
const SYNC_DELAY_MS = 1200;

export function ConnectionBanner({ bottomInset }: { bottomInset: boolean }) {
  const conn = useConnection();
  const [browserOnline, setBrowserOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [settled, setSettled] = useState(false);
  const [slowSync, setSlowSync] = useState(false);

  useEffect(() => {
    const update = () => setBrowserOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    const timer = window.setTimeout(() => setSettled(true), SETTLE_MS);
    return () => {
      window.removeEventListener('online', update);
      window.removeEventListener('offline', update);
      window.clearTimeout(timer);
    };
  }, []);

  // "Sending…" only appears when it takes a while: quick syncs stay invisible.
  const busy = conn.online && conn.syncing && conn.pendingWrites > 0;
  useEffect(() => {
    if (!busy) {
      setSlowSync(false);
      return;
    }
    const timer = window.setTimeout(() => setSlowSync(true), SYNC_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [busy]);

  let state = bannerState(conn, browserOnline, settled);
  if (state.kind === 'syncing' && !slowSync) state = { kind: 'hidden' };
  const offline = state.kind === 'offline';

  return (
    <AnimatePresence initial={false}>
      {state.kind !== 'hidden' && (
        <motion.div
          key="banner"
          role="status"
          aria-live="polite"
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: 'auto', opacity: 1 }}
          exit={{ height: 0, opacity: 0 }}
          transition={{ duration: 0.22 }}
          className={cx('relative z-10 shrink-0 overflow-hidden', offline ? 'bg-warn-soft text-ink' : 'bg-primary-soft text-ink')}
        >
          <div className={cx('flex items-center justify-center gap-2 px-4 py-1.5 text-center text-[0.8rem] font-bold leading-snug', bottomInset && 'pb-safe-2')}>
            {offline ? <CloudOff size={15} aria-hidden="true" className="shrink-0 text-warn" /> : <RefreshCw size={14} aria-hidden="true" className="shrink-0 animate-spin text-primary" />}
            <span>{bannerText(state)}</span>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
