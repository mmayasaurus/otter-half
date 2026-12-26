// Documents to state: every note of the couple, what may be read of each, and what happens when one ends.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { bumpStat } from '@/core/keepsakes';
import { db, now, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { stats } from '@/core/services';
import { DuoError, usePuzzleMail, wordMoment } from '@/kits/word-duo-kit';
import type { MomentResult, PuzzleMailHandle } from '@/kits/word-duo-kit';
import { cipherBoard, cleanMap, hiddenPairs, solution } from './cipher';
import type { CipherBoard } from './cipher';
import { ALPHABET, COLL, MODULE_ID, NOTES_STAT, findSwaps, isFinished, isKnownPub, letterSlots, swapDone, swapVerdict, tideState } from './rules';
import type { Swap, TideInput, TideState } from './rules';
import { rebuildCipher, rebuildTide } from './seal';
import type { CipherPub, InkMail, InkPub, InkResult, InkSecret, LetterGift, ProgressDoc, TidePub } from './types';

const HINTS = `${MODULE_ID}.hints`;
/** Rewards and records of older endings are settled, or their once-only keys may be forgotten: leave them alone. */
const RECENT_MS = 21 * 86_400_000;

export const report = (what: string) => (error: unknown): void => console.warn(`[${MODULE_ID}] ${what}`, error);

export function useAsked(coll: string): boolean {
  const [asked, setAsked] = useState(false);
  useEffect(() => {
    let alive = true;
    const done = () => {
      if (alive) setAsked(true);
    };
    db.load(coll).then(done, done);
    return () => {
      alive = false;
    };
  }, [coll]);
  return asked;
}

const isLetter = (x: unknown): x is string => typeof x === 'string' && /^[a-z]$/.test(x);
export const readGiftLetter = (payload: unknown): LetterGift | null => {
  const g = payload as LetterGift | null;
  return g && typeof g === 'object' && isLetter(g.p) && (g.c === undefined || isLetter(g.c)) ? { p: g.p, ...(g.c ? { c: g.c } : {}) } : null;
};

const NO_PROGRESS: ProgressDoc = { v: 1, by: '' };
interface GiftsOfNote { opened: LetterGift[]; unopened: number }
const NO_GIFTS: GiftsOfNote = { opened: [], unopened: 0 };

export interface Shore {
  me: Member;
  partner: Member | null;
  online: boolean;
  loading: boolean;
  /** has the server been asked yet: tells "not here" from "not here yet" */
  asked: boolean;
  mail: PuzzleMailHandle<InkPub, InkSecret>;
  all: InkMail[];
  swaps: ReadonlyMap<string, Swap>;
  progressOf(mail: InkMail): ProgressDoc;
  giftsOf(mail: InkMail): GiftsOfNote;
  /** The words, if I may read them and my phone has them. */
  textOf(mail: InkMail): string | null;
  /** The words may be read by me, whether or not they have arrived. */
  mayRead(mail: InkMail): boolean;
}

export type TideMail = InkMail & { pub: TidePub };
export type CipherMail = InkMail & { pub: CipherPub };
export const isTide = (mail: InkMail): mail is TideMail => mail.pub.seal === 'tide';
export const isCipher = (mail: InkMail): mail is CipherMail => mail.pub.seal === 'cipher';

const numbers = (tries: unknown): Record<string, number> =>
  typeof tries === 'object' && tries !== null
    ? Object.fromEntries(Object.entries(tries).filter((e): e is [string, number] => isLetter(e[0]) && typeof e[1] === 'number'))
    : {};

export const tideInputOf = (pub: TidePub, progress: ProgressDoc, gifts: readonly LetterGift[]): TideInput => ({
  sealed: pub.sealed, shown: pub.shown, tries: numbers(progress.tries), gifts: gifts.map((g) => g.p),
  otter: Object.keys(progress.otter ?? {}).filter(isLetter),
});
export const lockedOf = (pub: CipherPub, gifts: readonly LetterGift[]): Record<string, string> => ({
  ...pub.puzzle.starters, ...Object.fromEntries(gifts.flatMap((g) => (g.c ? [[g.c, g.p]] : []))),
});

export function useShore(): Shore {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const mail = usePuzzleMail<InkPub, InkSecret>(MODULE_ID);
  const { loading: mailLoading } = useCollection(COLL.mail);
  const progress = useCollection<ProgressDoc>(COLL.progress);
  const hints = useCollection<{ to?: string; puzzleKey?: string; payload?: unknown; openedAt?: number }>(HINTS);
  const asked = useAsked(COLL.mail);

  const all = useMemo(() => [...mail.inbox, ...mail.sent].sort((a, b) => b.sentAt - a.sentAt), [mail.inbox, mail.sent]);
  const swaps = useMemo(() => findSwaps(all.filter((m) => isKnownPub(m.pub))), [all]);
  const byNote = useMemo(() => new Map(progress.docs.map((d) => [d.id, d.data])), [progress.docs]);
  const gifts = useMemo(() => {
    const map = new Map<string, GiftsOfNote>();
    for (const { data } of hints.docs) {
      const letter = readGiftLetter(data?.payload);
      if (!letter || typeof data.puzzleKey !== 'string') continue;
      const of = map.get(data.puzzleKey) ?? { opened: [], unopened: 0 };
      if (data.openedAt === undefined) of.unopened += 1;
      else of.opened.push(letter);
      map.set(data.puzzleKey, of);
    }
    return map;
  }, [hints.docs]);

  return useMemo<Shore>(() => {
    const progressOf = (m: InkMail) => byNote.get(m.id) ?? NO_PROGRESS;
    const giftsOf = (m: InkMail) => gifts.get(m.id) ?? NO_GIFTS;
    const mayRead = (m: InkMail) => m.from === me.id || m.status === 'solved' || m.secretOpen;
    return {
      me, partner, online, loading: mailLoading || progress.loading || hints.loading, asked, mail, all, swaps, progressOf, giftsOf, mayRead,
      textOf: (m) => {
        if (!mayRead(m) || !isKnownPub(m.pub)) return null;
        const secret = mail.secretOf(m.id)?.text;
        if (secret !== undefined || m.status !== 'solved') return secret ?? null;
        if (isTide(m)) return rebuildTide(m.pub);
        if (!isCipher(m)) return null;
        const { guess, solved } = cipherBoard(m.pub.puzzle, cleanMap(progressOf(m).map), lockedOf(m.pub, giftsOf(m).opened));
        return solved ? rebuildCipher(m.pub, guess) : null;
      },
    };
  }, [me, partner, online, mailLoading, progress.loading, hints.loading, asked, mail, all, swaps, byNote, gifts]);
}

// ---- one note ----------------------------------------------------------------------------------------------------------

export type NoteBoard = { seal: 'tide'; input: TideInput; state: TideState } | { seal: 'cipher'; locked: Record<string, string>; board: CipherBoard };

/** The solver's board. `progress` may be fresher than what React has seen. */
export function noteBoard(mail: InkMail, progress: ProgressDoc, gifts: readonly LetterGift[]): NoteBoard | null {
  if (isTide(mail)) {
    const input = tideInputOf(mail.pub, progress, gifts);
    return { seal: 'tide', input, state: tideState(input) };
  }
  if (!isCipher(mail)) return null;
  const locked = lockedOf(mail.pub, gifts);
  return { seal: 'cipher', locked, board: cipherBoard(mail.pub.puzzle, cleanMap(progress.map), locked) };
}

export interface Hidden { p: string; c?: string; count: number }
/** What the writer may know before the end: how full the paper is, and which letters are still hidden. */
export function writerSees(mail: InkMail, secret: InkSecret | null, progress: ProgressDoc, gifts: readonly LetterGift[]): { fill: number; hidden: Hidden[] } {
  const board = noteBoard(mail, progress, gifts);
  if (board?.seal === 'tide' && isTide(mail)) {
    const slots = letterSlots(mail.pub.sealed);
    const hidden = ALPHABET.filter((p) => slots.has(p) && !board.state.open.has(p)).map((p) => ({ p, count: slots.get(p)?.length ?? 0 }));
    return { fill: board.state.fill, hidden: hidden.sort((a, b) => b.count - a.count) };
  }
  if (board?.seal === 'cipher' && isCipher(mail) && secret?.key) {
    const { cipherText } = mail.pub.puzzle;
    const hidden = hiddenPairs(cipherText, secret.key, board.board.guess);
    const left = hidden.reduce((n, h) => n + h.count, 0);
    return { fill: mail.pub.letters === 0 ? 1 : 1 - left / mail.pub.letters, hidden };
  }
  return { fill: 0, hidden: [] };
}
export const cipherTruth = (mail: CipherMail, secret: InkSecret): Record<string, string> => solution(mail.pub.puzzle.cipherText, secret.key ?? '');

/** The freshest progress: writes land in the cache in the same tick, so quick taps never lose each other. */
export const freshProgress = (id: string): ProgressDoc => db.get<ProgressDoc>(COLL.progress, id)?.data ?? NO_PROGRESS;
export type ProgressPatch = Omit<Partial<ProgressDoc>, 'map' | 'v' | 'by'> & { map?: Record<string, string | null> };
export const saveProgress = (id: string, meId: string, patch: ProgressPatch): void => {
  db.merge(COLL.progress, id, { v: 1, by: meId, ...patch }).catch(report('progress not saved'));
};

// ---- endings -----------------------------------------------------------------------------------------------------------

const settling = new Set<string>();

/** Ends a note once. A note that is already over (another device, a second tap) is simply over. */
export async function settleNote(mail: Shore['mail'], id: string, outcome: 'solved' | 'gave-up', result: InkResult): Promise<void> {
  if (settling.has(id)) return;
  settling.add(id);
  try {
    await mail.finish(id, outcome, { ...result });
  } catch (error) {
    if (!(error instanceof DuoError && error.code === 'forbidden')) report('note not finished')(error);
  } finally {
    settling.delete(id);
  }
}

const paid = new Map<string, Promise<MomentResult>>();

/** What the solver's phone does for a finished note, once however often it is asked. */
export function rewardNote(note: InkMail, counted: boolean, meId: string): Promise<MomentResult> {
  const before = paid.get(note.id);
  if (before) return before;
  const job = (async () => {
    if (!isFinished(note) || note.to !== meId || now() - (note.finishedAt ?? 0) > RECENT_MS) return { shells: 0, pearls: 0, xp: 0 };
    const solved = note.status === 'solved';
    const moment = await wordMoment(MODULE_ID, {
      type: 'finished', ref: note.id, mode: 'coop', outcome: solved ? 'clear' : 'miss', at: note.finishedAt,
    });
    if (solved && !counted && moment.skipped !== 'duplicate') {
      saveProgress(note.id, meId, { counted: 1 });
      bumpStat(NOTES_STAT);
    }
    return moment;
  })();
  paid.set(note.id, job);
  return job;
}

export function useNoteReward(note: InkMail, shore: Shore): MomentResult | null {
  const [result, setResult] = useState<MomentResult | null>(null);
  const counted = shore.progressOf(note).counted === 1;
  const meId = shore.me.id;
  useEffect(() => {
    let alive = true;
    void rewardNote(note, counted, meId).then((r) => {
      if (alive) setResult(r);
    });
    return () => {
      alive = false;
    };
  }, [note, counted, meId]);
  return result;
}

const settledSwaps = new Set<string>();

/** A swap that both have finished is recorded by each phone for its own member, whichever screen sees it first. */
export function useSwapRecords(shore: Shore): void {
  const { swaps, me } = shore;
  useEffect(() => {
    for (const swap of swaps.values()) {
      if (!swap.reply || !swapDone(swap) || settledSwaps.has(swap.id)) continue;
      const at = Math.max(swap.first.finishedAt ?? 0, swap.reply.finishedAt ?? 0);
      settledSwaps.add(swap.id);
      if (now() - at > RECENT_MS) continue;
      const verdict = swapVerdict(swap.first, swap.reply);
      const result = !('winner' in verdict) ? 'draw' : verdict.winner === me.id ? 'win' : 'loss';
      void wordMoment(MODULE_ID, { type: 'together', ref: `swap.${swap.id}`, reason: 'swap', at });
      stats.record(MODULE_ID, { result, vs: 'partner', mode: 'swap', key: `swap.${swap.id}` }).catch(report('swap not recorded'));
    }
  }, [swaps, me.id]);
}

/** Finished boards stay a moment, so the last letter is seen landing. */
export function useLinger(playing: boolean, ms: number): boolean {
  const [was, setWas] = useState(playing);
  const [lingering, setLingering] = useState(false);
  if (was !== playing) {
    setWas(playing);
    setLingering(was && !playing);
  }
  useEffect(() => {
    if (!lingering) return;
    const timer = setTimeout(() => setLingering(false), ms);
    return () => clearTimeout(timer);
  }, [lingering, ms]);
  return lingering;
}

export const useStable = <A extends unknown[], R>(fn: (...args: A) => R): ((...args: A) => R) => {
  const [box] = useState(() => ({ fn }));
  useEffect(() => {
    box.fn = fn;
  });
  return useCallback((...args: A) => box.fn(...args), [box]);
};
