// Things only this phone remembers. Storage can be full or blocked: a lost draft must never stop a round.
import { del, get, set, update } from 'idb-keyval';
import { LOCAL, REELS_KEPT, SENDABLE_RUNS } from '../config';
import { readSoloRacks, type SoloRack } from '../logic/solo';

const shrug = (err: unknown): void => console.warn('word-flotsam: local storage unavailable', err);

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

const listOf = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);

export const sawHaul = async (roundId: string): Promise<boolean> => listOf(await readLocal(LOCAL.seenHauls)).includes(roundId);
export const rememberHaul = (roundId: string): Promise<void> =>
  update<unknown>(LOCAL.seenHauls, (old) => [...listOf(old).filter((id) => id !== roundId), roundId].slice(-REELS_KEPT)).catch(shrug);

/** The racks of my last few timed runs, words and all, so one of them can still be sent to the partner. */
export interface Sendable {
  runId: string;
  racks: SoloRack[];
  /** index of the rack → the round it became */
  sent: Record<string, string>;
}
function readSendable(value: unknown): Sendable[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((v: Partial<Sendable> | null) => (v && typeof v.runId === 'string' ? [{ runId: v.runId, racks: readSoloRacks(v.racks), sent: v.sent ?? {} }] : []));
}
export const loadSendable = async (runId: string): Promise<Sendable | null> => readSendable(await readLocal(LOCAL.sendable)).find((s) => s.runId === runId) ?? null;
export const saveSendable = (entry: Sendable): Promise<void> =>
  update<unknown>(LOCAL.sendable, (old) => [...readSendable(old).filter((s) => s.runId !== entry.runId), entry].slice(-SENDABLE_RUNS)).catch(shrug);
