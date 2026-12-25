// My remembered share level per category (private to me).
import { useCallback, useMemo } from 'react';
import { useSession } from '@/core/sdk';
import { COLL } from './constants';
import { CoveError } from './errors';
import { useEngine, useLists } from './hooks';
import { SHARE_DEFAULTS, isShareLevel } from './logic/share';
import { ensureCove, mineOf, patchMine } from './store';
import type { MemberId, ShareCategory, ShareLevel } from './types';

export function shareDefaultOf(me: MemberId, category: ShareCategory): ShareLevel {
  const mine = mineOf(me).shareDefaults?.[category];
  return isShareLevel(mine) ? mine : SHARE_DEFAULTS[category];
}

export function useShareDefault(cat: ShareCategory): [ShareLevel, (l: ShareLevel) => Promise<void>] {
  useEngine();
  const lists = useLists([COLL.mine]);
  const meId = useSession().me?.id;
  const level = useMemo(() => (meId ? shareDefaultOf(meId, cat) : SHARE_DEFAULTS[cat]), [meId, cat, lists]);
  const set = useCallback(async (l: ShareLevel) => {
    if (!isShareLevel(l)) throw new CoveError('invalid');
    await ensureCove();
    await patchMine({ shareDefaults: { [cat]: l } });
  }, [cat]);
  return [level, set];
}
