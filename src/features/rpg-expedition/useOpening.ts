// Everything the map does by a tap: opening a stop, leaving a pick, walking into a run.
import { useCallback, useEffect, useRef, useState } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { toast } from '@/core/ui';
import type { SceneDef } from '@/kits/rpg-engine';
import { rpg, rpgLinks } from '@/kits/rpg-save';
import { rpgHaptics } from '@/kits/rpg-ui';
import { followUpTogether, openFollowUp, openStop, settleBuffs } from './data';
import type { Road } from './road';
import { say } from './strings';
import { tellError } from './screens/bits';

const HOP_MS = 650;
const BUSY_AFTER = 200;
const wait = (ms: number): Promise<void> => new Promise((done) => { setTimeout(done, ms); });

export interface Opening {
  /** What is on its way: a node id, or 'next' for a follow-up. */
  busy: string | null;
  open(nodeId: string): void;
  vote(nodeId: string): void;
  enter(): void;
  followUp(): void;
  /** This phone opened the stop and walks in once the reveal is over. */
  entering: boolean;
}
/** `held`: something is open on top of the map, a note that just unfolded for one. Nobody is walked away from it. */
export function useOpening(road: Road, announce: (line: string) => void, held: boolean): Opening {
  const [busy, setBusy] = useState<string | null>(null);
  const [enterRun, setEnterRun] = useState<string | null>(null);
  const flying = useRef(false);
  const calm = useReducedMotion();
  const latest = useRef(road);
  useEffect(() => { latest.current = road; }, [road]);

  /** One thing at a time: a second tap while one is on its way does nothing. */
  const fly = useCallback((what: string, work: () => Promise<void>): void => {
    if (flying.current) return;
    if (!latest.current.online) { toast(say('offline.banner'), { key: 'rpg-expedition' }); return; }
    flying.current = true;
    const slow = setTimeout(() => setBusy(what), BUSY_AFTER);
    work().catch(tellError).finally(() => {
      clearTimeout(slow);
      setBusy(null);
      flying.current = false;
    });
  }, []);

  const open = useCallback((nodeId: string) => fly(nodeId, async () => {
    const { deps, exp, picksNow } = latest.current;
    await settleBuffs(deps, exp.id); // before the next stop is the newest one
    const r = await openStop(deps, exp.id, nodeId, picksNow, wait);
    if (!('blocked' in r)) { setEnterRun(r.runId); return; }
    if (r.blocked === 'vote') {
      sfx.play('place');
      rpgHaptics.seal();
      announce(say('dock.sealed'));
    } else if (r.blocked === 'steps') announce(say('resting'));
  }), [fly, announce]);

  const vote = useCallback((nodeId: string) => {
    // a pick is left in its shell with or without a signal
    const { exp } = latest.current;
    rpg.voteRoute(exp.id, exp.at, nodeId).then(() => {
      sfx.play('place');
      rpgHaptics.seal();
      announce(say('dock.sealed'));
    }, tellError);
  }, [announce]);

  const enter = useCallback(() => {
    const { run } = latest.current;
    if (run) go(rpgLinks.run(run));
  }, []);

  const followUp = useCallback(() => fly('next', async () => {
    const { deps, exp, next, index } = latest.current;
    if (!next) return;
    const scene = next.kind === 'scene' ? index?.get<SceneDef>('scene', next.defId) : undefined;
    const id = await openFollowUp(deps, exp.id, next, followUpTogether(next, scene));
    go(rpgLinks.run({ id, kind: next.kind }));
  }), [fly]);

  // walk in once the run is here, its fork has been watched and the pair has hopped over
  const { run, revealing } = road;
  const ready = Boolean(enterRun && run?.id === enterRun && !revealing && !held);
  useEffect(() => {
    if (!ready || !run) return;
    const timer = setTimeout(() => { setEnterRun(null); go(rpgLinks.run(run)); }, calm ? 0 : HOP_MS);
    return () => clearTimeout(timer);
  }, [ready, run, calm]);

  return { busy, open, vote, enter, followUp, entering: enterRun !== null && !held };
}
