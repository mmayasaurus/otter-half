// A verdict can be undone for UNDO_MS before it is saved. Until then it is noted on this phone, so a reload or a closed
// app in between does not lose it: whichever inbox or toast host mounts next picks it up.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, now, OfflineError } from '@/core/sdk';
import { LexiconError } from '@/kits/word-kit';
import type { LexiconEntry, MemberId, Word } from '@/kits/word-kit';
import { copy } from './copy';
import { UNDO_MS } from './vouch';

export type Verdict = 'vouched' | 'declined';
interface Note {
  status: Verdict;
  /** server time of the tap */
  at: number;
}
type Notes = Record<Word, Note>;

/** A second tap this soon is the end of a double tap, not a change of mind: buttons swap places under the finger. */
export const DOUBLE_TAP_MS = 400;
const STALE_MS = 7 * 86_400_000;
const keyOf = (me: MemberId) => `word-play-kit:verdicts:${me}`;

/** Used instead of localStorage once that has refused a write. */
let memory: Map<string, string> | null = null;
function writeNotes(me: MemberId, notes: Notes): void {
  const text = JSON.stringify(notes);
  if (!memory) {
    try {
      if (Object.keys(notes).length) localStorage.setItem(keyOf(me), text);
      else localStorage.removeItem(keyOf(me));
      return;
    } catch {
      memory = new Map();
    }
  }
  memory.set(keyOf(me), text);
}
export function readNotes(me: MemberId): Notes {
  try {
    const raw: unknown = JSON.parse((memory ? memory.get(keyOf(me)) : localStorage.getItem(keyOf(me))) ?? '{}');
    if (typeof raw !== 'object' || raw === null) return {};
    return Object.fromEntries(
      Object.entries(raw as Record<string, Partial<Note> | null>).filter(
        ([, n]) => (n?.status === 'vouched' || n?.status === 'declined') && typeof n.at === 'number',
      ),
    ) as Notes;
  } catch {
    return {};
  }
}
function note(me: MemberId, word: Word, value: Note): void {
  writeNotes(me, { ...readNotes(me), [word]: value });
}
/** Drops the note, but only the one written at `at`: a newer verdict on the same word stays. */
function dropNote(me: MemberId, word: Word, at: number): void {
  const { [word]: old, ...rest } = readNotes(me);
  if (old?.at === at) writeNotes(me, rest);
}

/** Verdicts some mounted component is already looking after, as "member word". */
const held = new Set<string>();
const holdKey = (me: MemberId, word: Word) => `${me} ${word}`;

interface Waiting {
  me: MemberId;
  status: Verdict;
  at: number;
  tapped: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

const without = <T,>(all: Readonly<Record<Word, T>>, word: Word): Readonly<Record<Word, T>> => {
  const { [word]: _gone, ...rest } = all;
  return rest;
};

/**
 * Verdicts wait UNDO_MS before they are saved; leaving the screen or the app saves them at once.
 * `quiet` shows nothing and only finishes what an earlier page left behind, once its undo time is over.
 */
export function useDeferredVerdicts({ meId, pending, decide, onVouched, quiet = false }: {
  meId: MemberId | null;
  pending: readonly LexiconEntry[];
  decide: (word: Word, status: Verdict) => Promise<void>;
  onVouched: (word: Word) => void;
  quiet?: boolean;
}) {
  const [chosen, setChosen] = useState<Readonly<Record<Word, Verdict>>>({});
  const [problem, setProblem] = useState<Readonly<Record<Word, string>>>({});
  const latest = useRef({ decide, onVouched });
  useEffect(() => {
    latest.current = { decide, onVouched };
  });

  const api = useMemo(() => {
    const waiting = new Map<Word, Waiting>();
    const save = async (word: Word): Promise<void> => {
      const item = waiting.get(word);
      if (!item) return;
      clearTimeout(item.timer);
      waiting.delete(word);
      // Without its note the verdict was undone in another window.
      if (readNotes(item.me)[word]?.at === item.at) {
        try {
          await latest.current.decide(word, item.status);
          if (item.status === 'vouched') latest.current.onVouched(word);
        } catch (error) {
          // Decided or withdrawn elsewhere: the live list already shows the truth.
          const gone = error instanceof ConflictError || (error instanceof LexiconError && error.code === 'not-found');
          if (!gone) setProblem((all) => ({ ...all, [word]: error instanceof OfflineError ? copy.inbox.offline : copy.inbox.failed }));
        }
        // Only now: if the page goes away while saving, the note is what brings the verdict back.
        dropNote(item.me, word, item.at);
      }
      held.delete(holdKey(item.me, word));
      setChosen((all) => without(all, word));
    };
    const hold = (me: MemberId, word: Word, { status, at }: Note, tapped: number, wait: number) => {
      held.add(holdKey(me, word));
      setProblem((all) => without(all, word));
      setChosen((all) => ({ ...all, [word]: status }));
      waiting.set(word, { me, status, at, tapped, timer: setTimeout(() => void save(word), wait) });
    };
    return {
      adopt(me: MemberId, word: Word, left: Note, wait: number) {
        if (!held.has(holdKey(me, word))) hold(me, word, left, -DOUBLE_TAP_MS, wait);
      },
      saveAll() {
        for (const word of [...waiting.keys()]) void save(word);
      },
      choose(me: MemberId | null, word: Word, status: Verdict) {
        if (!me || held.has(holdKey(me, word))) return;
        const fresh = { status, at: now() };
        note(me, word, fresh);
        hold(me, word, fresh, performance.now(), UNDO_MS);
      },
      undo(word: Word) {
        const item = waiting.get(word);
        if (!item || performance.now() - item.tapped < DOUBLE_TAP_MS) return;
        clearTimeout(item.timer);
        waiting.delete(word);
        dropNote(item.me, word, item.at);
        held.delete(holdKey(item.me, word));
        setChosen((all) => without(all, word));
      },
    };
  }, []);

  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') api.saveAll();
    };
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', api.saveAll);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', api.saveAll);
      api.saveAll();
    };
  }, [api]);

  // Verdicts an earlier page did not get to save.
  useEffect(() => {
    if (!meId) return;
    const timers = [
      setTimeout(() => {
        for (const [word, left] of Object.entries(readNotes(meId))) {
          const entry = pending.find((e) => e.word === word);
          if (!entry) {
            // Not loaded yet, or settled long ago.
            if (now() - left.at > STALE_MS) dropNote(meId, word, left.at);
          } else if (held.has(holdKey(meId, word))) continue;
          else if (entry.askedAt > left.at) dropNote(meId, word, left.at); // asked again since: a new question
          else {
            const wait = Math.min(UNDO_MS, Math.max(0, left.at + UNDO_MS - now()));
            if (quiet) timers.push(setTimeout(() => api.adopt(meId, word, left, 0), wait));
            else api.adopt(meId, word, left, wait);
          }
        }
      }, 0),
    ];
    return () => timers.forEach(clearTimeout);
  }, [api, meId, pending, quiet]);

  return { chosen, problem, choose: (word: Word, status: Verdict) => api.choose(meId, word, status), undo: api.undo };
}
