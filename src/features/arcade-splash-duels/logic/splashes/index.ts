// The rules registry: the only list of splashes. Pictures are added in ../../splashes/index.ts.
import type { SplashId, SplashRules } from '../types';
import { heaveHo } from './heaveHo';
import { numberNibbles } from './numberNibbles';
import { quickPaws } from './quickPaws';
import { shellCount } from './shellCount';
import { thumbType } from './thumbType';
import { tideOrder } from './tideOrder';

/** In the order pickers and how-to show them. */
export const RULES: readonly SplashRules[] = [quickPaws, heaveHo, numberNibbles, shellCount, thumbType, tideOrder];
export const SPLASH_IDS: readonly SplashId[] = RULES.map((r) => r.id);

const BY_ID = new Map(RULES.map((r) => [r.id, r]));
export function rulesOf(id: SplashId): SplashRules {
  const rules = BY_ID.get(id);
  if (!rules) throw new Error(`no such splash: ${id}`);
  return rules;
}
export const isSplashId = (value: unknown): value is SplashId => BY_ID.has(value as SplashId);
