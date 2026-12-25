// PartyProviders: tells the kit's plain functions who is here, and warms up what every party screen needs.
import { useLayoutEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { COLL, NOTIFY_PREFS } from './config';
import { scheduleHousekeeping } from './housekeeping';
import { setInstalled } from './notices';
import { getPorts } from './ports';
import type { Whereabouts } from './ports';
import { background, mountRuntime } from './runtime';
import type { Runtime } from './runtime';
import type { ModuleId } from './types';

/**
 * Rendered as the first sibling, so its layout effect runs before any effect of the game below it: a game may call
 * createSession or finishPlay from its very first effect.
 */
function Binder({ moduleId }: { moduleId: ModuleId }): null {
  const ports = getPorts();
  const { me, partner } = ports.hooks.useIdentity();
  const online = ports.hooks.useOnline();
  const where = ports.hooks.useWhereabouts();
  const { features } = ports.hooks.useInstalled();
  const live = useRef<{ online: boolean; where: Whereabouts }>({ online, where });
  const rt = useMemo<Runtime | null>(() => (me === null ? null : {
    ports, moduleId, me, partner, online: () => live.current.online, whereabouts: () => live.current.where,
  }), [ports, moduleId, me, partner]);

  useLayoutEffect(() => { live.current = { online, where }; }, [online, where]);
  useLayoutEffect(() => { setInstalled(features); }, [features]);
  useLayoutEffect(() => {
    if (!rt) return undefined;
    const unmount = mountRuntime(rt);
    background('loading', Promise.all([COLL.sessions, COLL.entries, COLL.finishes, COLL.stats, NOTIFY_PREFS].map((c) => ports.docs.load(c))));
    scheduleHousekeeping(rt);
    return unmount;
  }, [rt, ports]);
  return null;
}

/** Mount once at the root of every party feature (and the Sandbar). Renders children immediately. */
export function PartyProviders({ moduleId, children }: { moduleId: ModuleId; children: ReactNode }) {
  return (
    <>
      <Binder moduleId={moduleId} />
      {children}
    </>
  );
}
