import { createContext, useContext, useMemo, type JSX } from 'react';
import { usePref } from '@/core/prefs';
import { Switch } from '@/core/ui';
import type { ContentIndex, ItemBaseDef, ItemTraitDef, MaterialDef, SkillDef } from '@/kits/rpg-engine';
import { COPY, say } from './copy';
import { PREF_QUICK, PREF_TYPE } from './motion';
import type { RpgNames, RpgPartyView, RpgUiProviderProps } from './types';

interface Ctx { party?: RpgPartyView; names?: RpgNames; quiet: boolean }
const RpgUiContext = createContext<Ctx>({ quiet: false });
export const useRpgUi = (): Ctx => useContext(RpgUiContext);
/** The title of the RpgScreen around a notice, so that a screen keeps its loading line. */
export const ScreenTitleContext = createContext('');

/** Optional defaults for everything below it. A nested provider only replaces what it is given. */
export function RpgUiProvider({ party, names, quiet, children }: RpgUiProviderProps): JSX.Element {
  const above = useRpgUi();
  const value = useMemo(
    () => ({ party: party ?? above.party, names: names ?? above.names, quiet: quiet ?? above.quiet }),
    [party, names, quiet, above],
  );
  return <RpgUiContext value={value}>{children}</RpgUiContext>;
}

/** RpgNames from a ContentIndex. Build it once (useMemo) and hand it to RpgScreen or RpgUiProvider. */
export function namesFromContent(c: Pick<ContentIndex, 'get'>): RpgNames {
  return {
    item: (id) => c.get<ItemBaseDef>('item', id)?.name,
    itemArt: (id) => c.get<ItemBaseDef>('item', id)?.art,
    trait: (id) => c.get<ItemTraitDef>('trait', id),
    material: (id) => c.get<MaterialDef>('material', id)?.name,
    skill: (id) => c.get<SkillDef>('skill', id)?.name,
  };
}

/** Two switches of this phone only. */
export function useRpgUiPrefs(): {
  quickReveals: boolean; typewriter: boolean; set(p: Partial<{ quickReveals: boolean; typewriter: boolean }>): void;
} {
  const [quickReveals, setQuick] = usePref(PREF_QUICK, false);
  const [typewriter, setType] = usePref(PREF_TYPE, true);
  return {
    quickReveals, typewriter,
    set: (p) => {
      if (p.quickReveals !== undefined) setQuick(p.quickReveals);
      if (p.typewriter !== undefined) setType(p.typewriter);
    },
  };
}

/** Two labelled switches for any settings sheet. */
export function RpgUiSettings(): JSX.Element {
  const { quickReveals, typewriter, set } = useRpgUiPrefs();
  return (
    <div className="flex flex-col gap-1">
      <Switch label={say(COPY.quickReveals)} description={say(COPY.quickRevealsHint)} value={quickReveals} onChange={(v) => set({ quickReveals: v })} />
      <Switch label={say(COPY.typewriter)} description={say(COPY.typewriterHint)} value={typewriter} onChange={(v) => set({ typewriter: v })} />
    </div>
  );
}
