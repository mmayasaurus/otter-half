// Closes a fight that is over, as soon as it is over, so that nothing is lost when somebody puts the phone away.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ContentIndex, Id } from '@/kits/rpg-engine';
import { rpg, rpgLinks, rpgMoments, useCodex, type GrantReceipt, type RewardReceipt, type RunDoc } from '@/kits/rpg-save';
import { bundleFor, sumTallies, yarnFor } from '../logic/finish';
import type { ExchangeTally } from '../logic/types';
import { callingOf } from '../logic/units';
import { bookIsFull, discoverSplice, useDropSignals } from './useFights';

export interface FinishView { status: 'idle' | 'working' | 'ready' | 'error'; receipt?: GrantReceipt; reward?: RewardReceipt; retry(): void }

export function useFinish(o: {
  run: RunDoc | undefined; over: boolean; c: ContentIndex | null; tallies: ExchangeTally[]; talliesReady: boolean; me: string; chapterId: Id; snarlLine(name: string): string;
}): FinishView {
  const { run, over, c, tallies, talliesReady, me, chapterId, snarlLine } = o;
  const [view, setView] = useState<Omit<FinishView, 'retry'>>({ status: 'idle' });
  const [attempt, setAttempt] = useState(0);
  const started = useRef('');
  const dropSignals = useDropSignals();
  const book = useCodex('splice');
  const state = run?.battle?.state;

  useEffect(() => {
    if (!run || !state?.outcome || !over || !c || !talliesReady) return;
    const key = `${run.id}/${attempt}`;
    if (started.current === key) return;
    started.current = key;
    setView({ status: 'working' });
    const sum = sumTallies(tallies);
    const close = async (): Promise<void> => {
      const receipt = await rpg.finishRun(run.id, {
        result: state.outcome!, bundle: bundleFor(run.defId, state, c), yarn: yarnFor(state, sum),
        ...('expeditionId' in run.origin && { expedition: { tether: state.tether } }),
      });
      setView({ status: 'ready', receipt });
      if (receipt.took.includes(me)) {
        const reward = await rpgMoments.nodeDone(run.id, 'rpg-battle').catch(() => undefined);
        if (reward) setView({ status: 'ready', receipt, reward });
      }
      if (receipt.duplicate) return;
      // everything below happens once for the couple, on the phone whose finish counted
      if (sum.splices.length) rpgMoments.bump('rpg.splices', sum.splices.length);
      void rpgMoments.resolved(run.id).catch(() => undefined);
      dropSignals(run.id);
      for (const id of new Set(sum.splices)) await discoverSplice(run, id, c, chapterId).catch(() => false);
      if (state.outcome === 'settled' && sum.fray && receipt.took.length === 1) {
        await rpg.say({ by: receipt.took[0]!, kind: 'fray.held', chapterId, data: { frayFor: sum.fray.for, frayRule: sum.fray.rule, fraySkill: sum.fray.skill, runId: run.id } }).catch(() => undefined);
      }
      const snarl = state.units.find((u) => u.kind === 'snarl' && u.settled);
      if (state.outcome === 'settled' && snarl) {
        const name = c.get<{ name: string }>('snarl', snarl.defId)?.name ?? '';
        await rpgMoments.post('snarl', snarlLine(name), { weight: 3, dedupeKey: `rpg.snarl.${run.id}`, link: rpgLinks.hub() }).catch(() => undefined);
      }
    };
    close().catch(() => setView({ status: 'error' }));
  }, [run, state, over, c, tallies, talliesReady, me, chapterId, snarlLine, attempt, dropSignals]);

  // the milestone is claimed once by the kit, however often it is asked
  const spliced = tallies.some((t) => t.splices.length > 0);
  const full = Boolean(state && spliced && bookIsFull(book, callingOf(state, 'a'), callingOf(state, 'b')));
  const claimed = useRef(false);
  useEffect(() => {
    if (!full || claimed.current) return;
    claimed.current = true;
    void rpgMoments.milestone('splice-book').catch(() => undefined);
  }, [full]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { ...view, retry };
}
