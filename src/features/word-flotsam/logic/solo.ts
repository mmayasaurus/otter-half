// A Solo run: rack after rack, three floats, and the catch as the ticket to the next one (spec 4.9).
import { FLOATS, SOLO_ROWS } from '../config';
import { accept, EMPTY_HAUL, inTime, readHaul, type Accepted } from './round';
import { longestOf } from './score';
import type { Haul, MemberId, RackPayload, SoloRow, SoloRunDoc } from './types';

/** Racks 1 to 3: 90 s, 4 to 6: 80 s, 7 to 9: 70 s, then 60 s. */
export const soloSeconds = (rack: number): number => (rack <= 3 ? 90 : rack <= 6 ? 80 : rack <= 9 ? 70 : 60);

/** A finished rack with everything that is needed to turn it into a ghost round later. */
export interface SoloRack {
  payload: RackPayload;
  haul: Haul;
  startedAt: number;
  endedAt: number;
  early: boolean;
  got: string | null;
  swept: boolean;
}

export interface SoloRun {
  runId: string;
  calm: boolean;
  floats: number;
  /** Number of the rack on the sand, from 1. */
  index: number;
  phase: 'play' | 'breather' | 'over';
  rack: RackPayload;
  startedAt: number;
  /** null in a calm run */
  endsAt: number | null;
  haul: Haul;
  cleared: number;
  score: number;
  done: SoloRack[];
}

export function layRack(rack: RackPayload, at: number, calm: boolean): Pick<SoloRun, 'rack' | 'startedAt' | 'endsAt' | 'haul' | 'phase'> {
  return { rack, startedAt: at, endsAt: calm ? null : at + rack.seconds * 1000, haul: EMPTY_HAUL, phase: 'play' };
}

export const startSolo = (runId: string, calm: boolean, rack: RackPayload, at: number): SoloRun => ({
  runId, calm, floats: FLOATS, index: 1, cleared: 0, score: 0, done: [], ...layRack(rack, at, calm),
});

export function soloAccept(run: SoloRun, word: string, at: number): { run: SoloRun; got: Accepted | null } {
  if (run.phase !== 'play' || !inTime(at, run.startedAt, run.endsAt)) return { run, got: null };
  const got = accept(run.haul, word, at - run.startedAt);
  return { run: { ...run, haul: got.haul }, got };
}

/** The rack is over: cleared when a whole word is in the haul, otherwise a float sinks. */
export function finishRack(run: SoloRun, at: number, whole: string | null, swept: boolean): SoloRun {
  if (run.phase !== 'play') return run;
  const cleared = run.haul.catchAt !== null;
  const floats = cleared ? run.floats : run.floats - 1;
  const endedAt = run.endsAt === null ? at : Math.min(at, run.endsAt);
  const rack: SoloRack = {
    payload: run.rack, haul: run.haul, startedAt: run.startedAt, endedAt, early: run.endsAt === null || endedAt < run.endsAt,
    got: cleared ? null : whole, swept,
  };
  return { ...run, floats, cleared: run.cleared + (cleared ? 1 : 0), score: run.score + run.haul.raw, done: [...run.done, rack], phase: floats === 0 ? 'over' : 'breather' };
}

export function nextRack(run: SoloRun, rack: RackPayload, at: number): SoloRun {
  if (run.phase !== 'breather') return run;
  return { ...run, index: run.index + 1, ...layRack(rack, at, run.calm) };
}

/** Stopping on a breather costs nothing. */
export const endRun = (run: SoloRun): SoloRun => (run.phase === 'breather' ? { ...run, phase: 'over' } : run);

/** Time passed while the app was closed: the rack settles from the saved words. */
export const isOverdue = (run: SoloRun, at: number): boolean => run.phase === 'play' && run.endsAt !== null && !inTime(at, run.startedAt, run.endsAt);

export const isBetterRun = (a: { cleared: number; score: number }, b: { cleared: number; score: number } | undefined): boolean =>
  b === undefined || a.cleared > b.cleared || (a.cleared === b.cleared && a.score > b.score);

export const caughtWord = (haul: Pick<Haul, 'words'>): string | null => haul.words.find((w) => w.length === 7) ?? null;

const rowOf = (r: SoloRack): SoloRow => ({
  name: r.payload.name, letters: r.payload.letters.join(''), caught: caughtWord(r.haul), got: r.got, points: r.haul.raw, best: longestOf(r.haul.words),
});

export function toRunDoc(run: SoloRun, by: MemberId, at: number, isDeep: (word: string) => boolean = () => false): SoloRunDoc {
  const words = run.done.flatMap((r) => r.haul.words);
  const doc: SoloRunDoc = {
    by, at, calm: run.calm, cleared: run.cleared, played: run.done.length, score: run.score,
    racks: run.done.slice(0, SOLO_ROWS).map(rowOf), longest: longestOf(words), words: words.length,
  };
  const swept = run.done.flatMap((r, i) => (r.swept ? [i + 1] : []));
  if (swept.length > 0) doc.swept = swept;
  const deep = [...new Set(words.filter(isDeep))].slice(0, SOLO_ROWS);
  if (deep.length > 0) doc.deep = deep;
  return doc;
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;
const isRack = (v: unknown): v is RackPayload =>
  isObject(v) && Array.isArray(v.letters) && v.letters.every((l) => typeof l === 'string') && typeof v.seconds === 'number' && isObject(v.byLength) && typeof v.name === 'string';

function readSoloRack(v: unknown): SoloRack | null {
  if (!isObject(v) || !isRack(v.payload) || typeof v.startedAt !== 'number' || typeof v.endedAt !== 'number') return null;
  const haul = readHaul(v.haul);
  return haul && { payload: v.payload, haul, startedAt: v.startedAt, endedAt: v.endedAt, early: v.early === true, got: typeof v.got === 'string' ? v.got : null, swept: v.swept === true };
}
export const readSoloRacks = (v: unknown): SoloRack[] => (Array.isArray(v) ? v.map(readSoloRack).filter((r): r is SoloRack => r !== null) : []);

/** The run kept on this phone, or null when it is missing or damaged. */
export function readSolo(v: unknown): SoloRun | null {
  if (!isObject(v) || !isRack(v.rack) || typeof v.runId !== 'string' || typeof v.startedAt !== 'number') return null;
  const haul = readHaul(v.haul);
  const phase = v.phase === 'play' || v.phase === 'breather' || v.phase === 'over' ? v.phase : null;
  const num = (x: unknown): number | null => (typeof x === 'number' && Number.isFinite(x) ? x : null);
  const [floats, index, cleared, score] = [num(v.floats), num(v.index), num(v.cleared), num(v.score)];
  if (!haul || !phase || floats === null || index === null || cleared === null || score === null) return null;
  return {
    runId: v.runId, calm: v.calm === true, floats, index, phase, rack: v.rack, startedAt: v.startedAt, endsAt: num(v.endsAt), haul, cleared, score, done: readSoloRacks(v.done),
  };
}
