// Mounted once, app-wide (shell slot `app.overlay`). Draws nothing: hears live touches on any screen and answers
// them, keeps my float doc honest, prunes old touch days, notices an absence.
import { useEffect } from 'react';
import { COLL, HOME } from '../config';
import { staleTouchDays } from '../logic';
import { useHonestFloat } from '../model/useFloat';
import { checkAbsence } from '../model/welcome';
import { port } from '../port';
import type { TouchDayDoc } from '../types';
import { freezeWiring } from '../wiring';
import { report, touchEngine } from './sendTouch';

const alwaysShared = (): boolean => true;

function Host(): null {
  const p = port();
  const wiring = freezeWiring();
  const me = p.useMe()?.id;
  const day = p.useDay();
  const shared = (wiring.usePresenceShared ?? alwaysShared)();

  // Subscribed here so that the port's plain getters (online, partnerOnline) are live on every screen.
  const { online } = p.useConnection();
  p.usePresence();
  useHonestFloat(shared);
  p.db.useDocs(COLL.touchdays); // keeps today's touch log in the cache for the notice cap and the sequence

  useEffect(() => p.channel.on((msg, from) => touchEngine().receive(msg, from)), [p]);

  // Again on a new day, on coming back to the app and on finding signal: a phone that keeps the app open for a week
  // still has to know which days it was looked at.
  useEffect(() => {
    if (!me) return undefined;
    const check = (): void => {
      if (document.visibilityState === 'visible') checkAbsence().catch(report('absence check'));
    };
    check();
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [me, day, online]);

  useEffect(() => {
    if (!me) return undefined;
    let alive = true;
    p.db.load(COLL.touchdays).then(() => {
      if (!alive) return;
      const docs = p.db.list<TouchDayDoc>(COLL.touchdays);
      for (const id of staleTouchDays(docs, me, day, p.dayDiff, HOME.TOUCHDAY_KEEP_DAYS)) {
        p.db.del(COLL.touchdays, id).catch(report('pruning'));
      }
    }, report('touch log'));
    return () => {
      alive = false;
    };
  }, [p, me, day]);

  return null;
}

/** Safe on any screen and before sign-in (it waits for a session). */
export function TouchHost() {
  return port().useMe() ? <Host /> : null;
}
