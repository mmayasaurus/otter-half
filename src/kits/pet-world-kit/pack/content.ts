// The lazy text pack, assembled. Reached only through `loadWorldPack()` in ./index.ts.
import type { WorldPack } from '../types';
import { DISCOVERIES } from './discoveries';
import { FACTS } from './facts';
import { LINES } from './lines';

export const PACK: WorldPack = { discoveries: DISCOVERIES, facts: FACTS, lines: LINES };
