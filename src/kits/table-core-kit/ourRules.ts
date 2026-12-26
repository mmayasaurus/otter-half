// Our Rules as a hook (spec 4.16): the couple's saved way of playing a game, shared and last-write-wins.
import { useCallback, useMemo } from 'react';
import { NAME_MAX } from './machine';
import { getPort, usePortCollection } from './port';
import { normalizeRules } from './rules';
import type { MemberId, ModuleId, OurRulesDoc, RuleSpec, ServerTime } from './types';

export const RULES = 'table-core-kit.rules';

export interface OurRules<O> {
  rules: O;
  name?: string;
  presetId?: string;
  saved: boolean;
  /** Who saved them last, and when. */
  updatedBy?: MemberId;
  updatedAt?: ServerTime;
  save(r: O, name?: string, presetId?: string): Promise<void>;
}

export function useOurRules<O>(game: ModuleId, specs: RuleSpec<O>[]): OurRules<O> {
  const port = getPort();
  const { docs } = usePortCollection<OurRulesDoc>(RULES);
  const stored = docs.find((d) => d.id === game)?.data;
  const save = useCallback(
    async (r: O, name?: string, presetId?: string) => {
      const me = port.me()?.id;
      if (!me) return;
      const label = [...(name ?? '').trim()].slice(0, NAME_MAX).join('').trim();
      const doc: OurRulesDoc = {
        rules: normalizeRules(specs, r) as Record<string, unknown>,
        ...(label ? { name: label } : {}),
        ...(presetId ? { presetId } : {}),
        updatedBy: me, updatedAt: port.now(),
      };
      await port.set(RULES, game, doc);
    },
    [port, game, specs],
  );
  return useMemo(
    () => ({
      rules: normalizeRules(specs, stored?.rules),
      saved: stored !== undefined,
      ...(stored ? { updatedBy: stored.updatedBy, updatedAt: stored.updatedAt } : {}),
      ...(stored?.name ? { name: stored.name } : {}),
      ...(stored?.presetId ? { presetId: stored.presetId } : {}),
      save,
    }),
    [specs, stored, save],
  );
}
