// The names and words of the three moves everybody has. Not on the ContentIndex, so they are asked for once.
import { useEffect, useState } from 'react';
import { loadCore, type FullCorePack } from '@/kits/rpg-content';
import type { CallingId, Id } from '@/kits/rpg-engine';

export interface CoreWords { basics: Partial<Record<CallingId, string>>; about: Record<Id, string>; names: Record<Id, string> }
const NONE: CoreWords = { basics: {}, about: {}, names: {} };
let kept: CoreWords | undefined;

export function useCore(): CoreWords {
  const [words, setWords] = useState(kept ?? NONE);
  useEffect(() => {
    if (kept) return undefined;
    let here = true;
    loadCore().then((pack) => {
      const core = pack as FullCorePack;
      kept = {
        basics: core.extras.basicNames, about: Object.fromEntries(core.actions.map((a) => [a.id, a.desc])), names: Object.fromEntries(core.actions.map((a) => [a.id, a.name])),
      };
      if (here) setWords(kept);
    }, () => undefined);
    return () => { here = false; };
  }, []);
  return words;
}
