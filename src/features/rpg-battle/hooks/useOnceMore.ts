// Another go at the same knot. Whoever taps first opens it; the other one lands in the same run.
import { useCallback, useState } from 'react';
import { useNav } from '@/core/nav';
import { toast } from '@/core/ui';
import { rpg, RpgError, rpgErrorLine, rpgLinks, useExpedition, useQuest, type RunDoc } from '@/kits/rpg-save';

export function useOnceMore(run: RunDoc): { go(): void; busy: boolean; /** The partner has opened the next one already. */ waiting: boolean } {
  const nav = useNav();
  const [busy, setBusy] = useState(false);
  const { origin } = run;
  const expedition = useExpedition('expeditionId' in origin ? origin.expeditionId : undefined);
  const quest = useQuest('questId' in origin ? origin.questId : '');
  const next = 'expeditionId' in origin ? expedition?.openNodeId === origin.nodeId && expedition.openRunId : 'questId' in origin ? quest?.runId : null;
  const waiting = Boolean(next && next !== run.id);

  const go = useCallback(() => {
    if (busy) return;
    setBusy(true);
    const back = (): void => {
      const to = rpgLinks.parse(run.returnTo);
      if (to) nav.open(to.moduleId, to.rest, { replace: true });
      else nav.back();
    };
    const open = async (): Promise<string | null> => {
      if (waiting && next) return next;
      if ('expeditionId' in origin) {
        const r = await rpg.openNode(origin.expeditionId, origin.nodeId);
        return 'runId' in r ? r.runId : null;
      }
      const same = { kind: run.kind, defId: run.defId, origin, returnTo: run.returnTo, ...(run.together && { together: true }) };
      return rpg.openRun('free' in origin ? { ...same, key: `again.${run.id}` } : same);
    };
    open().then((id) => (id ? nav.go(`/r/${encodeURIComponent(id)}`, { replace: true }) : back()), (err: unknown) => {
      setBusy(false);
      toast(rpgErrorLine(err instanceof RpgError ? err.reason : 'invalid'), { tone: 'warn' });
    });
  }, [busy, nav, run, origin, waiting, next]);
  return { go, busy, waiting };
}
