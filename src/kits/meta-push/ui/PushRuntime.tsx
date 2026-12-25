// Mounted once inside the signed-in app. Renders nothing.
import { useEffect, useRef } from 'react';
import { go, useNav } from '@/core/nav';
import { NOTIFY_CONFIG, registerPushActive, useInbox } from '@/core/notify';
import { now, useCollection, useSession } from '@/core/sdk';
import { startPushDuties } from '../duties';
import { handedOverTurn } from '../logic/offer';
import type { TurnLike } from '../logic/offer';
import { browserDevice, sdkTransport } from '../platform';
import { offerStore, pushState, pushStore } from '../runtime';

/** How long meta-notify's launch routing gets to take over '/?n=…' before this kit opens the bottle itself. */
const HANDOVER_MS = 600;

const noticeOf = (path: string): string | null => new URL(path, location.origin).searchParams.get('n');

export function PushRuntime(): null {
  const { status, me, partner } = useSession();
  const signedIn = status === 'ready' && me !== null;
  const { items, markRead } = useInbox();
  const inbox = useRef({ items, markRead });
  inbox.current = { items, markRead };

  useEffect(() => registerPushActive(() => pushState() === 'subscribed'), []);

  useEffect(() => {
    if (status === 'signed-out') void pushStore.forget();
  }, [status]);

  useEffect(() => {
    if (!signedIn) return;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const openPath = (path: string): void => {
      timers.forEach(clearTimeout);
      timers = [];
      go(path);
      const id = noticeOf(path);
      if (!id) return;
      const still = (): boolean => noticeOf(location.pathname + location.search) === id;
      const open = (last: boolean): void => {
        if (!still()) return; // the launch routing already took them there
        const notice = inbox.current.items.find((n) => n.id === id);
        if (notice) {
          inbox.current.markRead(id);
          go(notice.link, { replace: true });
        } else if (last) go('/inbox', { replace: true });
      };
      timers = [setTimeout(() => open(false), HANDOVER_MS), setTimeout(() => open(true), NOTIFY_CONFIG.launch.explicitWaitMs + HANDOVER_MS)];
    };
    const stop = startPushDuties({ store: pushStore, device: browserDevice, transport: sdkTransport, now, openPath });
    return () => {
      timers.forEach(clearTimeout);
      stop();
    };
  }, [signedIn]);

  useFirstTurn(signedIn ? me.id : null, partner?.id ?? null);
  return null;
}

/** The moment the value is obvious: I just handed a turn over and would like to know when it comes back. */
function useFirstTurn(meId: string | null, partnerId: string | null): void {
  const since = useRef(now());
  const { full } = useNav();
  const where = useRef({ path: full, hasPartner: partnerId !== null });
  where.current = { path: full, hasPartner: partnerId !== null };
  // The item itself, not useInbox(): this one is addressed to my partner.
  const { docs } = useCollection<TurnLike>('core.inbox');
  useEffect(() => {
    if (!meId || !partnerId) return;
    if (handedOverTurn(docs.map((d) => d.data), meId, partnerId, since.current)) offerStore.turnHandedOver(() => where.current);
  }, [docs, meId, partnerId]);
}

export default PushRuntime;
