// Each data file becomes a hashed asset of its own. The URLs must stay static literals: that is how the build
// finds them. The dictionary text must never end up inside a JavaScript chunk.
import type { DictScope } from './types';

const dict5 = new URL('./data/dict-5.txt', import.meta.url).href;
const dictCore = new URL('./data/dict-core.txt', import.meta.url).href;
const dictLong = new URL('./data/dict-long.txt', import.meta.url).href;
const common4 = new URL('./data/common-4.txt', import.meta.url).href;
const common5 = new URL('./data/common-5.txt', import.meta.url).href;
const common6 = new URL('./data/common-6.txt', import.meta.url).href;
const common7 = new URL('./data/common-7.txt', import.meta.url).href;
const common8 = new URL('./data/common-8.txt', import.meta.url).href;
const familiar = new URL('./data/familiar.txt', import.meta.url).href;
const deny = new URL('./data/deny.txt', import.meta.url).href;
const extra = new URL('./data/extra.txt', import.meta.url).href;
const quiet = new URL('./data/quiet.txt', import.meta.url).href;

export interface ScopeAssets {
  base: string[];
  common: string[];
  familiar: string;
  deny: string;
  /** Playable words that are never deep finds: the extras, and well-known words nobody should be asked for. */
  extra: string[];
}

const allCommon = [common4, common5, common6, common7, common8];

export const SCOPE_ASSETS: Readonly<Record<DictScope, ScopeAssets>> = {
  five: { base: [dict5], common: [common5], familiar, deny, extra: [extra, quiet] },
  core: { base: [dictCore], common: allCommon, familiar, deny, extra: [extra, quiet] },
  long: { base: [dictCore, dictLong], common: allCommon, familiar, deny, extra: [extra, quiet] },
};
