// Bottles that washed up while I was away, played one after another on the Float (spec 4.4, "Receiving bottles").
import { useEffect, useRef, useState } from 'react';
import { COLL, HOME } from '../config';
import { advanceCursor, heardCursor, replayCaption, tv, unplayedTouches } from '../logic';
import type { ReplayPlan } from '../logic';
import { port } from '../port';
import { iAmVeiled } from '../touch/sendTouch';
import { played } from '../touch/played';
import { arrive, say } from '../touch/stage';
import { buzzReceipt, IN_VOLUME, playCall } from '../touch/touchSound';
import type { TouchDayDoc } from '../types';
import { patchMe, readMe, useMeDoc } from './useMe';

const touchDaysOf = (partner: string): TouchDayDoc[] =>
  port().db.list<TouchDayDoc>(COLL.touchdays).map((d) => d.data).filter((d) => d?.from === partner);

function plan(partner: string, max: number): ReplayPlan {
  return unplayedTouches(touchDaysOf(partner), readMe().touchCursor, played.set(), { max });
}

export function useReplay(o: { max: number; atOnce: boolean }): void {
  const p = port();
  const partner = p.usePartner();
  const { me, ready } = useMeDoc();
  const { docs } = p.db.useDocs<TouchDayDoc>(COLL.touchdays);
  const inbox = p.useInbox();
  const [visible, setVisible] = useState(() => document.visibilityState === 'visible');
  const [running, setRunning] = useState(false);
  const mountedAt = useRef(0);
  const max = useRef(o.max);
  max.current = o.max;
  const partnerId = partner?.id ?? null;
  const partnerName = partner?.name ?? '';

  useEffect(() => {
    mountedAt.current = performance.now();
    const onVisible = (): void => setVisible(document.visibilityState === 'visible');
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    if (!ready || !partnerId || !visible) return undefined;
    // heard live, and bottled all the same because my answer came too late: my other devices need not play it again
    const heard = heardCursor(touchDaysOf(partnerId), readMe().touchCursor, played.set());
    if (heard !== null) patchMe({ touchCursor: heard });
    if (plan(partnerId, max.current).play.length === 0) return undefined;
    const timers: ReturnType<typeof setTimeout>[] = [];
    let last: string | null = null;
    const finish = (): void => {
      const cursor = advanceCursor(readMe().touchCursor, last);
      if (last !== null && cursor) patchMe({ touchCursor: cursor });
      last = null;
      setRunning(false);
    };
    const wait = o.atOnce ? 0 : Math.max(0, HOME.REPLAY_START_MS - (performance.now() - mountedAt.current));
    timers.push(
      setTimeout(() => {
        const { play, skipped } = plan(partnerId, max.current);
        if (play.length === 0) return;
        setRunning(true);
        const quiet = iAmVeiled();
        const caption =
          play.length === 1 && skipped === 0
            ? tv(`got.${play[0].touch}.`, play[0].id, { partner: partnerName })
            : replayCaption(play.map((x) => x.touch), partnerName, skipped);
        say(caption, (play.length - 1) * HOME.REPLAY_GAP_MS + HOME.PHASE_IDLE_MS);
        play.forEach((x, i) => {
          timers.push(
            setTimeout(() => {
              played.add(x.id);
              last = x.id;
              if (!quiet) {
                playCall(x.touch, IN_VOLUME, partnerId);
                buzzReceipt(x.touch);
              }
              arrive(x.touch, x.id, 'bottle', null);
              if (i === play.length - 1) finish();
            }, i * HOME.REPLAY_GAP_MS),
          );
        });
      }, wait),
    );
    return () => {
      timers.forEach(clearTimeout);
      finish(); // leaving halfway: what was heard stays heard
    };
    // `docs` is the trigger for a bottle that arrives while I am here; a running replay re-plans from the cursor.
  }, [ready, partnerId, partnerName, visible, docs, o.atOnce]);

  // Once nothing is left to hear, my own read marks on those notices follow. Private: the sender learns nothing.
  const { items, markRead } = inbox;
  useEffect(() => {
    if (!ready || !partnerId || !visible || running) return;
    if (plan(partnerId, max.current).play.length > 0) return;
    const heard = new Set(
      docs.map((d) => d.data).filter((d) => d?.from === partnerId).sort((a, b) => (a.day < b.day ? 1 : -1))
        .slice(0, HOME.REPLAY_DOC_DAYS).map((d) => `meta-home.touch:${partnerId}:${d.day}`),
    );
    for (const item of items) if (item.unread && item.tag && heard.has(item.tag)) markRead(item.id);
  }, [ready, partnerId, visible, running, docs, items, markRead, me.touchCursor]);
}
