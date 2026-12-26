// Solo lines: loading them, the board on the go, and what happens when one ends (spec 4.8, 5).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { db, now, useDoc, useMe } from '@/core/sdk';
import { day } from '@/core/services';
import { wordMoment } from '@/kits/word-duo-kit';
import type { MomentResult } from '@/kits/word-duo-kit';
import { applyPatch, cipherBoard, cleanMap, hiddenPairs, solution } from './cipher';
import type { MapPatch } from './cipher';
import { COLL, KEEP_HIDDEN, MODULE_ID, OTTER_LETTERS_SOLO, guessLetter, otterLetter, tideState } from './rules';
import type { TideInput } from './rules';
import { capsOf } from './seal';
import { doneKey, soloCipher, soloRef, soloTide } from './solo';
import type { Line, SealKind, SoloDoc, SoloNowDoc } from './types';
import { report } from './useNote';
import type { OtterHelp } from './parts/common';

export type Lines = { status: 'loading' | 'error'; lines: null; retry(): void } | { status: 'ready'; lines: readonly Line[]; retry(): void };

/** The lines are loaded by the solo screens only. */
export function useLines(): Lines {
  const [attempt, setAttempt] = useState(0);
  const [lines, setLines] = useState<readonly Line[] | null>(null);
  const [failed, setFailed] = useState(-1);
  useEffect(() => {
    let alive = true;
    import('./data/lines').then((m) => {
      if (alive) setLines(m.LINES);
    }, (error: unknown) => {
      report('lines not loaded')(error);
      if (alive) setFailed(attempt);
    });
    return () => {
      alive = false;
    };
  }, [attempt]);
  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return lines ? { status: 'ready', lines, retry } : { status: failed === attempt ? 'error' : 'loading', lines: null, retry };
}

export const useSoloDoc = (): { doc: SoloDoc | undefined; loading: boolean } => {
  const { data, loading } = useDoc<SoloDoc>(COLL.solo, useMe().id);
  return { doc: data, loading };
};

const freshNow = (line: string): SoloNowDoc => ({ v: 1, line, otter: [], ms: 0, ideas: 0 });
type End = NonNullable<SoloNowDoc['over']>;

export interface SoloPlay {
  loading: boolean;
  now: SoloNowDoc;
  ended: End | null;
  moment: MomentResult | null;
  letGo(): void;
  again(): void;
  saveTime(ms: number): void;
  /** the longest the clock has run, set by the screen */
  setClock(total: () => number): void;
  tide: { input: TideInput; caps: readonly number[]; guess(letter: string): void; otter: OtterHelp };
  cipher: ReturnType<typeof soloCipher> & { map: Record<string, string>; locked: Record<string, string>; patch(p: MapPatch): void; otter: OtterHelp; idea(): void };
}

export function useSoloPlay(line: Line, seal: SealKind): SoloPlay {
  const me = useMe();
  const id = `${me.id}.now-${seal === 'tide' ? 't' : 'c'}`;
  const { data, loading } = useDoc<SoloNowDoc>(COLL.solo, id);
  const solo = useSoloDoc();
  const [moment, setMoment] = useState<MomentResult | null>(null);
  const [clock] = useState(() => ({ total: (): number | null => null }));
  const current = useMemo(() => (data?.line === line.id ? data : freshNow(line.id)), [data, line.id]);

  const sealed = useMemo(() => soloTide(line), [line]);
  const caps = useMemo(() => capsOf(line.text), [line]);
  const made = useMemo(() => soloCipher(line), [line]);
  const truth = useMemo(() => solution(made.puzzle.cipherText, made.key), [made]);

  const inputOf = useCallback((n: SoloNowDoc): TideInput => ({ sealed, shown: [], tries: n.tries ?? {}, gifts: [], otter: n.otter }), [sealed]);
  const lockedOf = useCallback(
    (n: SoloNowDoc) => ({ ...made.puzzle.starters, ...Object.fromEntries(n.otter.map((c) => [c, truth[c]])) }),
    [made, truth],
  );
  const endOf = useCallback((n: SoloNowDoc): End | null => {
    if (n.over) return n.over;
    if (seal === 'tide') {
      const { status } = tideState(inputOf(n));
      return status === 'playing' ? null : status;
    }
    return cipherBoard(made.puzzle, cleanMap(n.map), lockedOf(n)).solved ? 'solved' : null;
  }, [seal, inputOf, lockedOf, made]);

  /** The freshest board: writes land in the cache in the same tick. */
  const read = useCallback((): SoloNowDoc => {
    const stored = db.get<SoloNowDoc>(COLL.solo, id)?.data;
    return stored?.line === line.id ? stored : freshNow(line.id);
  }, [id, line.id]);

  const finish = useCallback((n: SoloNowDoc, end: End) => {
    const key = doneKey(seal, line.id);
    const at = now();
    const score = seal === 'tide' ? tideState(inputOf(n)).marks : Math.round(n.ms / 1000);
    db.merge(COLL.solo, me.id, end === 'solved'
      ? { v: 1, done: { [key]: { d: day.today(), n: score, at } }, lost: { [key]: null } }
      : { v: 1, lost: { [key]: at } }, { private: true }).catch(report('solo line not recorded'));
    void wordMoment(MODULE_ID, { type: 'finished', ref: soloRef(seal, line.id), mode: 'solo', outcome: end === 'solved' ? 'win' : 'miss' }).then(setMoment);
  }, [seal, line.id, me.id, inputOf]);

  const write = useCallback((next: SoloNowDoc) => {
    const stored = { ...next, ms: clock.total() ?? next.ms };
    const end = endOf(stored);
    const ending = end !== null && !stored.over;
    db.set(COLL.solo, id, ending ? { ...stored, over: end } : stored, { private: true }).catch(report('solo board not saved'));
    if (ending) finish(stored, end);
  }, [clock, endOf, finish, id]);

  const ended = endOf(current);
  // The app may have closed between the last letter and the record of it.
  useEffect(() => {
    if (!loading && ended && !current.over) write(read());
  }, [loading, ended, current.over, write, read]);

  const input = useMemo(() => inputOf(current), [inputOf, current]);
  const map = useMemo(() => cleanMap(current.map), [current.map]);
  const locked = useMemo(() => lockedOf(current), [lockedOf, current]);
  const left = Math.max(0, OTTER_LETTERS_SOLO - current.otter.length);

  const askTide = () => {
    const n = read();
    const letter = n.otter.length < OTTER_LETTERS_SOLO ? otterLetter(inputOf(n)) : null;
    if (letter) write({ ...n, otter: [...n.otter, letter] });
  };
  const pairs = (n: SoloNowDoc) => hiddenPairs(made.puzzle.cipherText, made.key, cipherBoard(made.puzzle, cleanMap(n.map), lockedOf(n)).guess);
  const askCipher = () => {
    const n = read();
    const hidden = pairs(n);
    if (n.otter.length < OTTER_LETTERS_SOLO && hidden.length >= KEEP_HIDDEN) write({ ...n, otter: [...n.otter, hidden[0].c] });
  };

  return {
    loading: loading || solo.loading, now: current, ended, moment,
    letGo: () => {
      const n = read();
      write({ ...n, over: 'gone' });
      if (!n.over) finish(n, 'gone');
    },
    again: () => {
      setMoment(null);
      db.set(COLL.solo, id, freshNow(line.id), { private: true }).catch(report('solo board not saved'));
    },
    saveTime: (ms) => {
      const n = read();
      if (!endOf(n)) db.set(COLL.solo, id, { ...n, ms }, { private: true }).catch(report('time not saved'));
    },
    setClock: (total) => {
      clock.total = total;
    },
    tide: {
      input, caps,
      guess: (letter) => {
        const n = read();
        const next = guessLetter(inputOf(n), letter);
        if (next && !n.over) write({ ...n, tries: { ...n.tries, ...next } });
      },
      otter: { left, enough: seal === 'tide' && otterLetter(input) === null, ask: askTide },
    },
    cipher: {
      ...made, map, locked,
      patch: (p) => {
        const n = read();
        if (!n.over) write({ ...n, map: applyPatch(cleanMap(n.map), p) });
      },
      otter: { left, enough: seal === 'cipher' && pairs(current).length < KEEP_HIDDEN, ask: askCipher },
      idea: () => {
        const n = read();
        write({ ...n, ideas: n.ideas + 1 });
      },
    },
  };
}
