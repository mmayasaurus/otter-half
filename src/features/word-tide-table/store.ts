// Reading and writing Tide Table's documents: tables, my progress, day records, teases. Screens use the hooks.
import { useCallback, useMemo } from 'react';
import { rng } from '@/core/gamekit';
import { useMySetting } from '@/core/services';
import { db, useCollection, useDoc, useMe } from '@/core/sdk';
import type { Doc } from '@/core/sdk';
import { toast } from '@/core/ui';
import type { Dictionary, MemberId, Word } from '@/kits/word-kit';
import { useDictionary } from '@/kits/word-kit';
import type { StoredPuzzle } from '@/kits/word-duo-kit';
import { usePuzzle } from '@/kits/word-duo-kit';
import { generateDay, TABLE_VERSION } from './generate';
import {
  codeLengthFor, isDayKey, MODULE, openTable, practiceCodeLength, practiceKey, readPayload,
} from './rules';
import type { Bite, BiteProgress, DayProgress, DayRecord, OpenTable, TidePayload } from './types';

export const COLL = {
  daily: `${MODULE}.daily`,
  sealed: `${MODULE}.sealed`,
  progress: `${MODULE}.progress`,
  days: `${MODULE}.days`,
  tally: `${MODULE}.tally`,
} as const;

export const progressId = (dayKey: string, memberId: MemberId): string => `${dayKey}.${memberId}`;

/** A plain write only fails when it was never valid; say so rather than lose it quietly. */
export function keep(write: Promise<unknown>): void {
  write.catch((error: unknown) => {
    console.warn('word-tide-table: a write was refused', error);
    toast("That didn't save. Try again in a moment.", { tone: 'warn' });
  });
}

// ---- my progress -----------------------------------------------------------------------------------------------

export function useProgress(dayKey: string): { progress: DayProgress | null; loading: boolean } {
  const me = useMe();
  const { data, loading } = useDoc<DayProgress>(COLL.progress, progressId(dayKey, me.id));
  return { progress: data ?? null, loading };
}

export const readProgress = (dayKey: string, memberId: MemberId): DayProgress | null =>
  db.get<DayProgress>(COLL.progress, progressId(dayKey, memberId))?.data ?? null;

export function saveProgress(dayKey: string, memberId: MemberId, patch: Partial<DayProgress>): Promise<unknown> {
  return db.merge(COLL.progress, progressId(dayKey, memberId), { dayKey, ...patch }, { private: true });
}

/** Changes one bite, starting from its newest stored state. Returning the same state writes nothing. */
export type UpdateBite = <B extends Bite>(
  bite: B, change: (run: BiteProgress[B]) => BiteProgress[B],
) => void;

export function useStoredBites(dayKey: string): UpdateBite {
  const me = useMe();
  return useCallback(
    (bite, change) => {
      const before = readProgress(dayKey, me.id)?.[bite] as BiteProgress[typeof bite];
      const next = change(before);
      if (next !== undefined && next !== before) keep(saveProgress(dayKey, me.id, { [bite]: next }));
    },
    [dayKey, me.id],
  );
}

// ---- tables ----------------------------------------------------------------------------------------------------

export interface StoredTable {
  dayKey: string;
  table: OpenTable | null;
  /** The table was made by a build this one does not understand. */
  newer: boolean;
  tease?: { by: MemberId; text: string };
}

type DailyDoc = Pick<StoredPuzzle<TidePayload>, 'payload'> & { tease?: { by?: unknown; text?: unknown } | null };

function readTable(doc: Doc<DailyDoc> | undefined): StoredTable | null {
  // rev 0 is this phone's own unconfirmed attempt: it may still lose to the partner's.
  if (!doc || doc.rev <= 0 || !doc.data || !isDayKey(doc.id)) return null;
  const payload = readPayload(doc.data.payload);
  const t = doc.data.tease;
  return {
    dayKey: doc.id,
    table: payload && payload !== 'newer' ? openTable(payload, doc.id) : null,
    newer: payload === 'newer',
    ...(t && typeof t.by === 'string' && typeof t.text === 'string' && t.text ? { tease: { by: t.by, text: t.text } } : {}),
  };
}

export function useStoredTable(dayKey: string): { stored: StoredTable | null; loading: boolean } {
  const { doc, loading } = useDoc<DailyDoc>(COLL.daily, dayKey);
  return useMemo(() => ({ stored: readTable(doc), loading }), [doc, loading]);
}

/** Every stored table before `today`, newest first. */
export function usePastTables(today: string): { tables: StoredTable[]; loading: boolean } {
  const { docs, loading } = useCollection<DailyDoc>(COLL.daily);
  return useMemo(() => {
    const tables = docs.filter((d) => d.id < today).map(readTable).filter((t) => t !== null);
    return { tables: tables.reverse(), loading };
  }, [docs, loading, today]);
}

/** Code and Tangle answers of the 60 newest tables on this phone. */
function recentAnswers(): Set<Word> {
  const out = new Set<Word>();
  for (const doc of db.list<DailyDoc>(COLL.daily).slice(-60)) {
    const table = readTable(doc)?.table;
    if (table) out.add(table.code.answer).add(table.tangle.answer);
  }
  return out;
}

export type TableStatus =
  | 'loading' | 'ready' | 'newer' | 'missing' // stored tables
  | 'dictionary' | 'dictionary-error' | 'offline' | 'error'; // only while making today's

export interface TableHandle {
  status: TableStatus;
  table: OpenTable | null;
  tease?: { by: MemberId; text: string };
  retry(): void;
  /** One line per table; whoever writes first keeps it. */
  leaveTease(text: string): Promise<void>;
}

/** The table of a day. With `create`, today's is made and stored if nobody has opened the day yet. */
export function useTable(dayKey: string, opts: { create: boolean; dayReady: boolean }): TableHandle {
  const { stored, loading } = useStoredTable(dayKey);
  const words = useDictionary('core');
  const enabled = opts.create && opts.dayReady && !loading && stored === null && words.dict !== null;
  const made = usePuzzle<TidePayload>(
    MODULE, dayKey,
    (seed) => generateDay(words.dict!, seed, { key: dayKey, codeLength: codeLengthFor(dayKey), avoid: recentAnswers() }),
    { genVersion: TABLE_VERSION, dictVersion: words.dict?.version ?? '', enabled },
  );
  const { retry: retryWords } = words;
  const { retry: retryTable, setTease: leaveTease } = made;
  const retry = useCallback(() => {
    retryWords();
    retryTable();
  }, [retryWords, retryTable]);

  let status: TableStatus;
  if (stored) status = stored.newer ? 'newer' : stored.table ? 'ready' : 'error';
  else if (loading) status = 'loading';
  else if (!opts.create) status = 'missing';
  else if (words.status === 'error') status = 'dictionary-error';
  else if (words.dict === null) status = 'dictionary';
  else if (made.status === 'offline' || made.status === 'error') status = made.status;
  else status = 'loading';
  return useMemo(() => ({ status, table: stored?.table ?? null, tease: stored?.tease, retry, leaveTease }), [status, stored, retry, leaveTease]);
}

/** Practice trio `n`: made on this phone, never stored. */
export function usePracticeTable(n: number, dict: Dictionary | null): { table: OpenTable | null; failed: boolean; retry(): void } {
  const key = practiceKey(n);
  const { puzzle, status, retry } = usePuzzle<TidePayload>(
    MODULE, String(n),
    (seed) => generateDay(dict!, seed, { key, codeLength: practiceCodeLength(n) }),
    { kind: 'practice', scope: 'local', genVersion: TABLE_VERSION, dictVersion: dict?.version ?? '', enabled: dict !== null },
  );
  const table = useMemo(() => (puzzle ? openTable(puzzle.payload, key) : null), [puzzle, key]);
  return { table, failed: status === 'error', retry };
}

/** The practice trio I am on. */
export const usePracticeNumber = (): [number, (n: number) => Promise<void>] => {
  const [n, setN] = useMySetting<number>(`${MODULE}.practiceN`, 0);
  return [Number.isInteger(n) && n >= 0 ? n : 0, setN];
};

export const useRevealLetters = (): [boolean, (on: boolean) => Promise<void>] =>
  useMySetting<boolean>(`${MODULE}.revealLetters`, false);

// ---- tease -----------------------------------------------------------------------------------------------------

/** Three of the lines for this day, the same ones every time it is opened. */
export function teaseIdeas(lines: readonly string[], dayKey: string, memberId: MemberId): string[] {
  return rng(`${dayKey}|${memberId}|tease`).sample(lines, 3);
}

// ---- day records -----------------------------------------------------------------------------------------------

export function useDayRecords(): { records: ReadonlyMap<string, DayRecord>; loading: boolean } {
  const { docs, loading } = useCollection<DayRecord>(COLL.days);
  return useMemo(
    () => ({ records: new Map(docs.filter((d) => isDayKey(d.id) && d.data).map((d) => [d.id, d.data])), loading }),
    [docs, loading],
  );
}
