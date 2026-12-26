// Keeps the engine running while the app is open: loads the Logbook, feeds it, watches the counters.
import { useEffect } from 'react';
import { configureRhythm, localDay, myDaysSinceLastStamp, onRhythm } from '@/core/days';
import { useSession } from '@/core/sdk';
import { useAmbient } from './ambient';
import { useLogbook } from './context';
import { dev } from './dev.flags';
import { bumpStat, logbook } from './instance';
import { useTriedInWake } from './wakeFeed';

let fixtures: Promise<void> | null = null;

const DAYS_STAMPED = 'meta-rhythm.daysStamped';

/** The Tide Chart hands its Raft counters over a port, and tells about my own stamps by an event (kept private here). */
function useRhythmFeed(ready: boolean): void {
  // Never taken away again: the toast host and the Logbook both mount this, and the counters belong to the whole app.
  useEffect(() => {
    configureRhythm({ bumpStat: (name, n, opts) => bumpStat(name, n, opts) });
  }, []);
  useEffect(() => {
    if (!ready) return;
    const count = (day: string): void => {
      logbook.countDay(DAYS_STAMPED, day).catch(() => undefined);
    };
    // Today's stamp may have been set before this listener was there.
    if (myDaysSinceLastStamp() === 0) count(localDay());
    return onRhythm('stamp', (event) => count(event.day));
  }, [ready]);
}

function Feeder() {
  const ambient = useAmbient();
  const book = useLogbook();
  useRhythmFeed(ambient.ready);
  useEffect(() => {
    book.core.setAmbient(ambient);
  });
  // Scores live in the platform's record; a changed best there counts as topping it (spec 4.2, `meta.bests`).
  useEffect(() => {
    if (ambient.ready) book.core.load().then(() => book.noteBests(), () => undefined);
  }, [book, ambient.ready, ambient.core]);
  const tried = useTriedInWake();
  useEffect(() => {
    if (!ambient.ready || tried.length === 0) return;
    // Loaded first: a mark that is there already is not written again.
    book.core.load().then(() => tried.forEach((id) => book.keepsakes.tried(id)), () => undefined);
  }, [book, ambient.ready, tried]);
  return null;
}

/** Mounted by the toast host and by the Logbook itself; several at once share one engine. */
export function LogbookRuntime() {
  const book = useLogbook();
  const session = useSession();
  const who = session.status === 'ready' && session.me ? session.me.id : null;
  useEffect(() => {
    if (!who || book !== logbook) return;
    let stop: (() => void) | undefined;
    let gone = false;
    const begin = (): void => {
      if (!gone) stop = book.engine.start();
    };
    if (import.meta.env.DEV && dev.fixtures) {
      fixtures ??= import('./fixtures.dev').then((m) => m.installFixtures());
      void fixtures.then(begin);
    } else begin();
    // Failures are reported by the core; the engine asks again on the next change.
    book.core.load().catch(() => undefined);
    return () => {
      gone = true;
      stop?.();
    };
  }, [book, who]);
  return who && book === logbook ? <Feeder /> : null;
}
