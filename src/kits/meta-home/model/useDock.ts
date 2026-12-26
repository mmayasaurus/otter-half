import { useMemo } from 'react';
import { allDockActions, resolveDock } from '../logic';
import { port } from '../port';
import type { DockAction } from '../types';
import { useMeDoc } from './useMe';

/**
 * The four actions on the dock and everything that could be there. `ready`: my saved choice and the features are both
 * known, so this really is my dock and may be edited.
 */
export function useDock(): { dock: DockAction[]; all: DockAction[]; ready: boolean } {
  const { features, loading } = port().useFeatures();
  const { me, ready } = useMeDoc();
  const saved = me.dock;
  const list = useMemo(() => {
    const offered = features
      .filter((f) => f.status !== 'hidden')
      .flatMap((f) =>
        (f.quickActions ?? []).map((a): DockAction => ({ ...a, key: `${f.id}:${a.id}`, moduleId: f.id, group: f.category === 'system' ? 'meta' : f.category })),
      );
    return { dock: resolveDock(saved, offered), all: allDockActions(offered) };
  }, [features, saved]);
  return { ...list, ready: ready && !loading };
}
