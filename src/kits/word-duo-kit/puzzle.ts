// Stored puzzles (spec 4.2): whoever opens first generates, the document is created once, both play its letters.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, OfflineError, useConnection, useDoc, useSession } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { PUZZLE_ADOPT_MS, PUZZLE_KEY_MAX, PUZZLE_MAX_BYTES, TEASE_MAX } from './config';
import { useLatest } from './hooks';
import { realIO, type DuoIO } from './io';
import { seedFor } from './raft-day';
import { DuoError, type JsonLike, type MemberId, type PuzzleHandle, type PuzzleOpts, type PuzzleStatus, type StoredPuzzle } from './types';
import { checkBytes, checkId, isRecord, oneLine, warnDev } from './validate';

interface PuzzleDoc<T> {
  v: 1;
  kind: string;
  seed: number;
  payload: T;
  genVersion: number;
  dictVersion: string;
  tease?: { by: MemberId; text: string; at: number };
}

type Generate<T> = (seed: number) => T;

export const puzzleColl = (moduleId: string): string => `${checkId(moduleId, 'module id')}.daily`;

/** The puzzle in a document, or null while it is unconfirmed (rev 0: it may still lose the race) or unreadable. */
export function readPuzzle<T>(doc: Doc<unknown> | undefined): StoredPuzzle<T> | null {
  if (!doc || doc.rev <= 0) return null;
  const d = doc.data;
  if (!isRecord(d) || d.payload === undefined || typeof d.seed !== 'number') return null;
  const t = d.tease;
  return {
    key: doc.id,
    kind: typeof d.kind === 'string' ? d.kind : 'daily',
    seed: d.seed,
    payload: d.payload as T,
    genVersion: typeof d.genVersion === 'number' ? d.genVersion : 0,
    dictVersion: typeof d.dictVersion === 'string' ? d.dictVersion : '',
    createdBy: doc.createdBy,
    createdAt: doc.createdAt,
    tease: isRecord(t) && typeof t.by === 'string' && typeof t.text === 'string'
      ? { by: t.by, text: t.text, at: typeof t.at === 'number' ? t.at : 0 }
      : undefined,
  };
}

/** Wait until the partner's copy has arrived in this phone's cache. */
function adopt<T>(io: DuoIO, coll: string, key: string): Promise<StoredPuzzle<T>> {
  return new Promise((resolve, reject) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let off: () => void = () => undefined;
    const settle = (found: StoredPuzzle<T> | null): void => {
      clearTimeout(timer);
      off();
      if (found) resolve(found);
      else reject(new DuoError('not-ready', `The stored puzzle ${coll}/${key} did not arrive`));
    };
    const look = (): StoredPuzzle<T> | null => readPuzzle<T>(io.db.get(coll, key));
    const already = look();
    if (already) return settle(already);
    timer = setTimeout(() => settle(look()), PUZZLE_ADOPT_MS);
    off = io.db.subscribe(coll, () => {
      const found = look();
      if (found) settle(found);
    });
    io.db.load(coll).catch(() => undefined);
  });
}

export async function ensurePuzzleCore<T extends JsonLike>(
  io: DuoIO,
  moduleId: string,
  key: string,
  generate: Generate<T>,
  opts: PuzzleOpts,
  paint: () => Promise<void> = () => Promise.resolve(),
): Promise<StoredPuzzle<T>> {
  const coll = puzzleColl(moduleId);
  checkId(key, 'puzzle key', PUZZLE_KEY_MAX);
  const kind = opts.kind ?? 'daily';
  const seed = seedFor(io.spaceId, moduleId, kind, key);

  await io.db.load(coll);
  const stored = readPuzzle<T>(io.db.get(coll, key));
  if (stored) return stored;

  await paint();
  const payload = generate(seed);
  checkBytes(payload, 'The puzzle payload', PUZZLE_MAX_BYTES);
  const doc: PuzzleDoc<T> = { v: 1, kind, seed, payload, genVersion: opts.genVersion, dictVersion: opts.dictVersion };
  try {
    const written = await io.db.set(coll, key, doc, { ifRev: 0 });
    return readPuzzle<T>(written) ?? (await adopt<T>(io, coll, key));
  } catch (err) {
    if (!(err instanceof ConflictError)) throw err;
    return adopt<T>(io, coll, key);
  }
}

// ---- this-phone-only puzzles --------------------------------------------------------------------------------------

const LOCAL_MAX = 60;
const localPuzzles = new Map<string, StoredPuzzle<unknown>>();

export function localPuzzleCore<T extends JsonLike>(
  io: DuoIO, moduleId: string, key: string, generate: Generate<T>, opts: PuzzleOpts,
): StoredPuzzle<T> {
  checkId(moduleId, 'module id');
  checkId(key, 'puzzle key', PUZZLE_KEY_MAX);
  const kind = opts.kind ?? 'daily';
  const memo = `${io.spaceId}|${moduleId}|${kind}|${key}|${opts.genVersion}|${opts.dictVersion}`;
  const known = localPuzzles.get(memo);
  if (known) return known as StoredPuzzle<T>;
  const seed = seedFor(io.spaceId, moduleId, kind, key);
  const puzzle: StoredPuzzle<T> = {
    key, kind, seed, payload: generate(seed), genVersion: opts.genVersion, dictVersion: opts.dictVersion,
    createdBy: io.me.id, createdAt: io.now(),
  };
  if (localPuzzles.size >= LOCAL_MAX) localPuzzles.delete(localPuzzles.keys().next().value as string);
  localPuzzles.set(memo, puzzle);
  return puzzle;
}

// ---- tease --------------------------------------------------------------------------------------------------------

export async function setTeaseCore(io: DuoIO, moduleId: string, key: string, text: string): Promise<void> {
  const clean = oneLine(text);
  if (clean.length < 1 || clean.length > TEASE_MAX) throw new DuoError('invalid', `A tease is 1 to ${TEASE_MAX} characters`);
  const coll = puzzleColl(moduleId);
  const doc = io.db.get<PuzzleDoc<unknown>>(coll, key);
  if (!doc) throw new DuoError('not-ready', 'There is no stored puzzle to leave a tease on');
  if (doc.data?.tease) return; // one per puzzle: whoever wrote first
  await io.db.merge(coll, key, { tease: { by: io.me.id, text: clean, at: io.now() } });
}

// ---- public -------------------------------------------------------------------------------------------------------

/** One frame for the shimmer; a hidden tab gets no frames, so a short timer stands in. */
function nextFrame(): Promise<void> {
  if (typeof requestAnimationFrame !== 'function') return Promise.resolve();
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, 100);
    requestAnimationFrame(() => {
      clearTimeout(timer);
      setTimeout(resolve, 0); // after the paint, not before it
    });
  });
}

const inFlight = new Map<string, Promise<StoredPuzzle<unknown>>>();

export function ensurePuzzle<T extends JsonLike>(
  moduleId: string, key: string, generate: Generate<T>, opts: PuzzleOpts,
): Promise<StoredPuzzle<T>> {
  return Promise.resolve().then(async () => {
    const io = realIO();
    if (opts.scope === 'local') {
      await nextFrame();
      return localPuzzleCore(io, moduleId, key, generate, opts);
    }
    // A widget and a screen (or a double effect) asking for the same puzzle share one attempt.
    const id = `${io.spaceId}|${moduleId}|${key}`;
    let job = inFlight.get(id);
    if (!job) {
      job = ensurePuzzleCore(io, moduleId, key, generate, opts, nextFrame).finally(() => inFlight.delete(id));
      inFlight.set(id, job);
    }
    return (await job) as StoredPuzzle<T>;
  });
}

type Attempt<T> = { id: string; status: 'loading' | 'offline' | 'error' | 'ready'; local?: StoredPuzzle<T> };

export function usePuzzle<T extends JsonLike>(
  moduleId: string, key: string, generate: Generate<T>, opts: PuzzleOpts,
): PuzzleHandle<T> {
  const { kind = 'daily', genVersion, dictVersion, enabled = true, scope = 'raft' } = opts;
  const shared = scope === 'raft';
  const meId = useSession().me?.id;
  const { online } = useConnection();
  const { doc } = useDoc<unknown>(puzzleColl(moduleId), shared ? key : null);
  const stored = useMemo(() => (shared ? readPuzzle<T>(doc) : null), [shared, doc]);

  const id = `${scope}|${moduleId}|${kind}|${key}|${genVersion}|${dictVersion}`;
  const [attempt, setAttempt] = useState<Attempt<T>>({ id: '', status: 'loading' });
  const [tries, setTries] = useState(0);
  const latest = useLatest(generate);
  const made = useRef<{ id: string; payload: T } | null>(null); // generated once per mount, also across retries
  const have = stored !== null;

  useEffect(() => {
    if (!enabled || have || !meId) return;
    let alive = true;
    const report = (next: Omit<Attempt<T>, 'id'>): void => {
      if (alive) setAttempt({ id, ...next });
    };
    const once = (seed: number): T => {
      if (made.current?.id !== id) made.current = { id, payload: latest.current(seed) };
      return made.current.payload;
    };
    report({ status: 'loading' });
    ensurePuzzle<T>(moduleId, key, once, { kind, genVersion, dictVersion, scope }).then(
      (puzzle) => report({ status: 'ready', local: scope === 'local' ? puzzle : undefined }),
      (err: unknown) => {
        if (err instanceof OfflineError) return report({ status: 'offline' });
        warnDev(`could not make the puzzle ${moduleId}/${key}`, err);
        report({ status: 'error' });
      },
    );
    return () => {
      alive = false;
    };
  }, [enabled, have, meId, id, tries, moduleId, key, kind, genVersion, dictVersion, scope, latest]);

  // The connection came back: try again without being asked.
  const waiting = attempt.id === id && attempt.status === 'offline';
  useEffect(() => {
    if (online && waiting) setTries((n) => n + 1);
  }, [online, waiting]);

  const retry = useCallback(() => setTries((n) => n + 1), []);
  const setTease = useCallback(
    async (text: string) => {
      if (shared) await setTeaseCore(realIO(), moduleId, key, text);
    },
    [shared, moduleId, key],
  );

  const current = attempt.id === id ? attempt : null;
  const puzzle = enabled ? (stored ?? current?.local ?? null) : null;
  const status: PuzzleStatus = !enabled
    ? 'idle'
    : puzzle
      ? 'ready'
      : current?.status === 'offline' || current?.status === 'error'
        ? current.status
        : 'loading';

  return useMemo(
    () => ({
      puzzle,
      status,
      createdByMe: puzzle !== null && puzzle.createdBy === meId,
      versionSkew: puzzle !== null && (puzzle.genVersion !== genVersion || puzzle.dictVersion !== dictVersion),
      retry,
      setTease,
    }),
    [puzzle, status, meId, genVersion, dictVersion, retry, setTease],
  );
}
