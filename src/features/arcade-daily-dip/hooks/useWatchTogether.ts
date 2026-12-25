import { useEffect } from 'react';
import { now, setPresence, useChannel, usePresence } from '@/core/sdk';
import { useOpenTogether } from './useDipSettings';

const CHANNEL = 'arcade-daily-dip.reveal';
export const LEAD_MS = 700;
/** A start older than this belongs to a ceremony that is long over. */
const STALE_MS = 10_000;

interface StartMsg { t: 'start'; raftDay: string; at: number }

/**
 * Watch together (spec 4.7): while I sit in front of closed shells my partner can see it, and either of us opens both.
 * `onStart` gets the moment to begin, on the shared clock.
 */
export function useWatchTogether(raftDay: string, ready: boolean, onStart: (at: number) => void): { here: boolean; announce: () => number } {
  const { online, state } = usePresence();
  const [together] = useOpenTogether();
  useEffect(() => {
    if (!ready) return undefined;
    setPresence({ dipReveal: raftDay });
    return () => setPresence({ dipReveal: null });
  }, [ready, raftDay]);
  const send = useChannel<StartMsg>(CHANNEL, (msg) => {
    if (msg?.t !== 'start' || msg.raftDay !== raftDay || typeof msg.at !== 'number' || !ready || !together) return;
    if (now() - msg.at < STALE_MS) onStart(Math.min(msg.at, now() + LEAD_MS));
  });
  return {
    here: online && state.dipReveal === raftDay,
    announce: () => {
      const at = now() + LEAD_MS;
      send({ t: 'start', raftDay, at });
      return at;
    },
  };
}
