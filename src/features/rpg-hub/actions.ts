// What the buttons of the hub do: open a door, or one of the five transactions of rpg-save and then a door (spec 4.4).
import { useCallback, useRef, useState } from 'react';
import { useNav } from '@/core/nav';
import { toast } from '@/core/ui';
import { db } from '@/core/sdk';
import { COLLECTIONS, RpgError, rpg, rpgErrorLine, rpgLinks } from '@/kits/rpg-save';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import { moduleExists } from './input';
import type { Act, Thing } from './resolve';
import { S } from './strings';

/** The line for something that did not work, from the kit when it knows one. */
export const errorLine = (err: unknown): string => (err instanceof RpgError ? rpgErrorLine(err.reason) : S['error.odd']);
export function toastError(err: unknown): void {
  if (!(err instanceof RpgError)) console.warn('rpg-hub', err);
  toast(errorLine(err), { icon: '🪢', key: 'rpg-hub.error' });
}

export function useGoTo(): (path: string) => void {
  const nav = useNav();
  return useCallback((path) => {
    const to = rpgLinks.parse(path);
    if (to && moduleExists(to.moduleId)) nav.open(to.moduleId, to.rest);
    else toast(S['toast.closed'], { icon: '🎨', key: 'rpg-hub.closed' });
  }, [nav]);
}

/** Runs one thing at a time. `busy` is the key of the thing under way. */
export function useActs(onForTwo: () => void): { busy: string | null; run(thing: Pick<Thing, 'key' | 'act'>): void } {
  const goTo = useGoTo();
  const [busy, setBusy] = useState<string | null>(null);
  const lock = useRef(false);

  const perform = async (act: Act): Promise<void> => {
    switch (act.t) {
      case 'go': goTo(act.path); return;
      case 'set-out': {
        const id = await rpg.startExpedition({ chapterId: act.chapterId, index: act.index, kind: act.kind });
        goTo(rpgLinks.expedition(id));
        return;
      }
      case 'swear-in': {
        const id = await rpg.openRun({ kind: 'scene', defId: act.defId, origin: { free: true }, returnTo: rpgLinks.hub(), key: 'prologue' });
        goTo(rpgLinks.run({ id, kind: 'scene' }));
        return;
      }
      case 'open-node': {
        const r = await rpg.openNode(act.expeditionId, act.nodeId);
        // the kit may have opened another node than the one that was tapped, so its answer decides
        if ('runId' in r && !('blocked' in r)) {
          const nodes = db.get<ExpeditionDoc>(COLLECTIONS.expeditions, act.expeditionId)?.data.map.nodes;
          goTo(rpgLinks.run({ id: r.runId, kind: nodes?.find((n) => n.id === r.nodeId)?.kind ?? act.kind }));
        } else if (r.blocked === 'steps') toast(S['toast.steps'], { icon: '🌙', key: 'rpg-hub.steps' });
        else if (r.blocked === 'vote') goTo(rpgLinks.expedition());
        else onForTwo();
      }
    }
  };

  const run = (thing: Pick<Thing, 'key' | 'act'>): void => {
    if (lock.current) return;
    lock.current = true;
    if (thing.act.t !== 'go') setBusy(thing.key);
    void perform(thing.act).catch(toastError).finally(() => { lock.current = false; setBusy(null); });
  };
  return { busy, run };
}
