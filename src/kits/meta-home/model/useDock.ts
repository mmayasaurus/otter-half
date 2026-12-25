import { useMemo } from 'react';
import { allDockActions, resolveDock } from '../logic';
import { port } from '../port';
import type { DockAction } from '../types';
import { useMeDoc } from './useMe';

/** The four actions on the dock and everything that could be there. */
export function useDock(): { dock: DockAction[]; all: DockAction[] } {
  const { features } = port().useFeatures();
  const saved = useMeDoc().me.dock;
  return useMemo(() => {
    const offered = features
      .filter((f) => f.status !== 'hidden')
      .flatMap((f) =>
        (f.quickActions ?? []).map((a): DockAction => ({ ...a, key: `${f.id}:${a.id}`, moduleId: f.id, group: f.category === 'system' ? 'meta' : f.category })),
      );
    return { dock: resolveDock(saved, offered), all: allDockActions(offered) };
  }, [features, saved]);
}
