// Canvas Kit — the hook around a live ink channel.
import { useEffect, useMemo, useSyncExternalStore } from 'react';
import { channel as openChannel } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { DrawerCore, WatcherCore } from './liveCore';
import type { CoreIO, LiveCore } from './liveCore';
import type { LiveInk } from './types';

/** The engine behind each LiveInk handed out: how DrawPad and LiveCanvas reach past the public surface. */
const cores = new WeakMap<LiveInk, LiveCore>();

export function drawerOf(ink: LiveInk | undefined): DrawerCore | null {
  const core = ink ? cores.get(ink) : undefined;
  return core instanceof DrawerCore ? core : null;
}
export function watcherOf(ink: LiveInk | undefined): WatcherCore | null {
  const core = ink ? cores.get(ink) : undefined;
  return core instanceof WatcherCore ? core : null;
}

/**
 * Live ink over a realtime channel. `channel` is a full, namespaced channel name owned by the caller, e.g.
 * `party-doodle.ink.<matchId>`. Changing the channel or the role resets the hook. `connected`, `active` and
 * `strokeCount` are React state; the methods are safe to call at any time.
 */
export function useLiveInk(channel: string, role: 'draw' | 'watch'): LiveInk {
  const core = useMemo<LiveCore>(() => {
    const io: CoreIO = {
      send: (msg) => openChannel<Json>(channel).send(msg as unknown as Json),
      now: () => performance.now(),
    };
    return role === 'draw' ? new DrawerCore(io) : new WatcherCore(io);
  }, [channel, role]);

  useEffect(() => {
    const off = openChannel<Json>(channel).on((msg) => core.receive(msg));
    core.start();
    return () => {
      core.stop();
      off();
    };
  }, [channel, core]);

  const status = useSyncExternalStore(core.subscribeStatus, core.getStatus, core.getStatus);
  return useMemo(() => {
    const ink: LiveInk = {
      role,
      channel,
      connected: status.connected,
      active: status.active,
      strokeCount: status.strokeCount,
      snapshot: () => core.snapshot(),
      clear: () => core.clear(),
      onChange: (fn) => core.onChange(() => fn()),
    };
    cores.set(ink, core);
    return ink;
  }, [core, role, channel, status.connected, status.active, status.strokeCount]);
}
