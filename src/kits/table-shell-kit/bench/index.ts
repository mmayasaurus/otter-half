import type { AnyTableDef } from '../types';
import { duo } from './duo';
import { pebbles } from './pebbles';
import { shells } from './shells';

export { duo, pebbles, shells };
export const BENCH: Readonly<Record<string, AnyTableDef>> = { pebbles, shells, duo };
