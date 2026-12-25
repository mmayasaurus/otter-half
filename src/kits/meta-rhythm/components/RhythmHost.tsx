// Mounted once for a signed-in member. Draws nothing except the milestone sheet; keeps the loop, the clock, the
// Tide Goal gate, the ceiling watcher and the paw channel running (spec 4.11).
import { useEffect, useState } from 'react';
import { useConnection, useSession } from '@/core/sdk';
import { configureRewards, useUnlock, useWallet } from '@/core/rewards';
import { useNav } from '@/core/nav';
import { setWaitingMilestone, waitingMilestone } from '../ceremonies';
import { localDay } from '../clock';
import { RHYTHM } from '../config';
import { onRhythm } from '../events';
import { useLocalDay } from '../hooks';
import { subscribePawLive } from '../pawlive';
import { requestReconcile, runReconciler } from '../reconcile';
import { markCaughtUp } from '../store';
import { setTideGate } from '../tide';
import { tuckIn } from '../tuck';
import { MilestoneSheet } from './MilestoneSheet';

// The economy's day is this kit's day: 04:00 on the member's own clock.
configureRewards({ dayClock: { localDay, onRollover: (cb) => onRhythm('rollover', cb) } });

export function RhythmHost() {
  const { status, me, space } = useSession();
  if (status !== 'ready' || !me || !space) return null;
  const who = `${space.id}/${me.id}`;
  return <Host key={who} who={who} />;
}

function Host({ who }: { who: string }) {
  const day = useLocalDay();
  const { open, openedAt } = useUnlock(RHYTHM.tide.unlockId);
  const { resting, ready } = useWallet();
  const { online, syncing } = useConnection();

  useEffect(runReconciler, []);
  useEffect(() => subscribePawLive(() => {}), []);
  useEffect(() => {
    if (!online || syncing) return;
    const timer = setTimeout(() => void markCaughtUp(), RHYTHM.caughtUpMs);
    return () => clearTimeout(timer);
  }, [online, syncing]);
  useEffect(() => {
    setTideGate({ open, openedAt });
    if (open) requestReconcile();
  }, [open, openedAt]);
  useEffect(() => {
    if (!resting || !ready) return;
    // Settled first: right after 04:00 yesterday's "resting" may still be on its way out.
    const timer = setTimeout(() => void tuckIn('ceiling'), RHYTHM.ceilingSettleMs);
    return () => clearTimeout(timer);
  }, [resting, ready, day]);

  return <MilestoneMoment who={who} />;
}

const QUIET_MS = 1500;

/** Opens the sheet at the next quiet moment on home; never over a game, a sheet or a hold. */
function MilestoneMoment({ who }: { who: string }) {
  const { path } = useNav();
  const [waiting, setWaiting] = useState(() => waitingMilestone(who));
  const [shown, setShown] = useState<number | null>(null);
  useEffect(() => onRhythm('milestone', () => setWaiting(waitingMilestone(who))), [who]);

  const home = path === '/' || path === '';
  useEffect(() => {
    if (waiting === null || shown !== null || !home) return;
    let timer: ReturnType<typeof setTimeout>;
    const wait = (): void => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const busy = document.visibilityState !== 'visible' || document.querySelector('[role="dialog"], [role="alertdialog"]');
        if (busy) return wait();
        setWaitingMilestone(who, null);
        setWaiting(null);
        setShown(waiting);
      }, QUIET_MS);
    };
    const events = ['pointerdown', 'pointerup', 'keydown'] as const;
    events.forEach((e) => window.addEventListener(e, wait, true));
    wait();
    return () => {
      clearTimeout(timer);
      events.forEach((e) => window.removeEventListener(e, wait, true));
    };
  }, [waiting, shown, home, who]);

  return <MilestoneSheet n={shown} onClose={() => setShown(null)} />;
}
