// Things only this phone remembers. Storage can be full or blocked: a lost draft must never stop a round.
import { del, get, set, update } from 'idb-keyval';
import { LOCAL } from '../config';

const shrug = (err: unknown): void => console.warn('word-tidepool: local storage unavailable', err);

export async function readLocal(key: string): Promise<unknown> {
  try {
    return (await get(key)) as unknown;
  } catch (err) {
    shrug(err);
    return undefined;
  }
}
export const writeLocal = (key: string, value: unknown): Promise<void> => set(key, value).catch(shrug);
export const dropLocal = (key: string): Promise<void> => del(key).catch(shrug);

const REELS_KEPT = 50;
const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

export const sawReel = async (roundId: string): Promise<boolean> => listOf(await readLocal(LOCAL.seenReels)).includes(roundId);
export const rememberReel = (roundId: string): Promise<void> =>
  update<unknown>(LOCAL.seenReels, (old) => [...listOf(old).filter((id) => id !== roundId), roundId].slice(-REELS_KEPT)).catch(shrug);
export const readPending = async (poolId: string): Promise<string[]> => listOf(await readLocal(LOCAL.pending(poolId)));
