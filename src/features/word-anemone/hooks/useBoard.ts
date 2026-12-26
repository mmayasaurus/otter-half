// Everything a play screen does with letters: typing, checking, claiming, and what the ring shows for it.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { now } from '@/core/sdk';
import { celebrate, haptics, semitones, sfx } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { checkWord, useLexicon } from '@/kits/word-kit';
import type { CheckRules, Word } from '@/kits/word-kit';
import { useWordEntry, useWordToast, wordFx } from '@/kits/word-play-kit';
import type { WordEntry } from '@/kits/word-play-kit';
import { MAX_ENTRY, MIN_WORD, MODULE } from '../config';
import { copy } from '../data/copy';
import { rankName } from '../data/ranks';
import { catchUp } from '../logic/day';
import type { CatchUp } from '../logic/day';
import { rankToCelebrate } from '../logic/moments';
import { fitsLetters } from '../logic/ring';
import { classify, tideOf } from '../logic/score';
import type { Tide, TideRules } from '../logic/score';
import type { FoundDoc, MemberId, Rank } from '../types';
import type { FoundStore } from './useFound';
import type { People } from './usePeople';
import { useSeen } from './useSeen';
import type { Solved, Words } from './useWords';

export type Mood = 'gulp' | 'shiver' | 'bloom' | null;

export interface BoardInput {
  ringKey: string;
  letters: string;
  max: number;
  joint: TideRules['joint'];
  store: FoundStore;
  words: Words;
  solved: Solved | null;
  people: People;
  /** Words to take although this phone's dictionary may not know them (a bud, the secret of a made-for-you ring). */
  sealed?: (word: Word) => boolean;
  /** Whose bud this word opens. */
  assistFor?: (word: Word) => MemberId | undefined;
  /** A last look before the check: true means it was dealt with. */
  intercept?: (word: Word) => boolean;
  /** False once the ring is closed (and says so itself). */
  canEnter?: () => boolean;
  onAccepted?: (find: FoundDoc) => void;
  /** Shown instead of the usual praise. */
  praiseFor?: (find: FoundDoc) => string | null;
}

export interface Board {
  input: BoardInput;
  entry: WordEntry;
  submit(): void;
  /** Add this word whatever is typed, skipping `intercept`. */
  addAnyway(word: Word): void;
  /** Checks the entry like Add does, but adds nothing. Null: rejected, and the player has been told why. */
  probe(): Word | null;
  /** what I see: confirmed words and mine that still wait */
  finds: readonly FoundDoc[];
  tide: Tide;
  /** confirmed words only: what rewards and reports go by */
  confirmed: Tide;
  mood: Mood;
  moodKey: number;
  /** the word the petals spell during a full bloom */
  spelled: Word | null;
  /** the word that landed last, mine or the partner's */
  fresh: Word | null;
  fish: { key: number; by: MemberId } | null;
  ticker: string | null;
  spoken: string;
  rankUp: { rank: Rank; key: number } | null;
  missed: CatchUp | null;
  isNew(find: FoundDoc): boolean;
  /** accepted words of mine in this visit */
  turns: number;
  ready: boolean;
  /** null until this phone knows what it showed last time */
  startRank: number | null;
}

const MOOD_MS = { gulp: 420, shiver: 420, bloom: 1500 } as const;
const TICKER_MS = 2200;
const SPEAK_GAP_MS = 3000;

export function useBoard(input: BoardInput): Board {
  const { ringKey, letters, max, joint, store, words, solved, people } = input;
  const { me, partner } = people;
  const toast = useWordToast();
  const lexicon = useLexicon();
  const [tickerOn] = useMySetting(`${MODULE}.ticker`, true);
  const heart = letters[0];

  const finds = useMemo(() => [...store.finds, ...store.pending], [store.finds, store.pending]);
  const [jointA, jointB] = joint ?? [null, null];
  const rules = useMemo<TideRules>(() => ({ joint: jointA === null ? null : [jointA, jointB] }), [jointA, jointB]);
  const tide = useMemo(() => tideOf(finds, max, rules), [finds, max, rules]);
  const confirmed = useMemo(() => tideOf(store.finds, max, rules), [store.finds, max, rules]);
  const owners = useMemo(() => new Map(finds.map((f) => [f.w, f.by])), [finds]);

  // ---- short-lived reactions of the ring ----
  const [mood, setMood] = useState<{ kind: Mood; key: number; word: Word | null }>({ kind: null, key: 0, word: null });
  const react = useCallback((kind: Exclude<Mood, null>, word: Word | null = null) => setMood((m) => ({ kind, key: m.key + 1, word })), []);
  useEffect(() => {
    if (!mood.kind) return;
    const timer = setTimeout(() => setMood((m) => (m.key === mood.key ? { ...m, kind: null, word: null } : m)), MOOD_MS[mood.kind]);
    return () => clearTimeout(timer);
  }, [mood]);
  const [fresh, setFresh] = useState<Word | null>(null);
  const [spoken, setSpoken] = useState('');
  const [turns, setTurns] = useState(0);

  // ---- adding a word ----
  const latest = useRef(input);
  latest.current = input; // read by handlers only; a key press can come between commit and effects

  const accept = useCallback(
    (word: Word, check: { deepFind: boolean; tier: string }) => {
      const now_ = latest.current;
      const assist = now_.assistFor?.(word);
      const find: FoundDoc = {
        ...classify(word, now_.letters, now_.solved?.everyday ?? new Set(), check),
        by: now_.people.me.id,
        at: now(),
        ...(assist ? { assist } : {}),
      };
      const shelf = !find.req;
      const line =
        now_.praiseFor?.(find) ??
        (assist ? copy.budOpened(now_.people.nameOf(assist), find.req ? find.pts : 0)
        : shelf ? (find.bloom ? copy.shelfBloom(word) : find.raft ? copy.raftPraise(word) : copy.shelfPraise(word))
        : copy.praise(word.length, find.pts, find.bloom === true));
      toast.say('nice', line, { silent: true });
      react(find.bloom ? 'bloom' : 'gulp', word);
      if (find.bloom) {
        [...word].forEach((_, i) => sfx.tone(440 * semitones([0, 2, 4, 7, 9, 12, 14, 16][Math.min(i, 7)]), 0.16, { delay: i * 0.09 }));
        celebrate('stars');
        haptics.heavy();
      }
      if (assist) sfx.play('flip');
      if (find.bloom || assist) setTicker(line); // the toast is gone in a second; these deserve longer
      setFresh(word);
      setTurns((n) => n + 1);
      const after = tideOf([...now_.store.finds, ...now_.store.pending, find], now_.max, { joint: now_.joint });
      setSpoken(copy.spokenFind(word, find.req ? find.pts : 0, rankName(after.rank), after.pct));
      now_.onAccepted?.(find);
      void now_.store.add(find).then((outcome) => {
        if (outcome === 'beaten') toast.say('repeat', copy.beaten(now_.people.partner?.name ?? copy.someone));
        else if (outcome === 'failed') toast.say('rule', copy.claimFailed);
      });
    },
    [react, toast],
  );

  const check: CheckRules = useMemo(
    () => ({ minLength: MIN_WORD, maxLength: MAX_ENTRY, mustInclude: heart, allowedLetters: letters, seen: new Set(owners.keys()) }),
    [heart, letters, owners],
  );
  const entry = useWordEntry(words.dict, check, {
    moduleId: MODULE,
    maxLength: MAX_ENTRY,
    messages: {
      'too-short': copy.tooShort,
      rule: copy.needsHeart(heart),
      repeat: (word) => {
        const by = word ? owners.get(word) : undefined;
        return by && by !== me.id ? copy.repeatPartner(people.nameOf(by)) : copy.repeatMine;
      },
      unknown: (word) => {
        if (word && partner && lexicon.stateOf(word)?.status === 'asked') return copy.unknownAsked(partner.name);
        if (word && word.length > 8 && !words.hasLong) return copy.unknownLong(partner?.name ?? null);
        return copy.unknown;
      },
    },
    onAccept: (r) => accept(r.word, r),
    onReject: (r) => {
      if (!r.ok && r.reason === 'repeat' && r.word) setFresh(r.word);
      if (!r.ok && r.reason !== 'empty' && r.reason !== 'not-ready') react('shiver');
    },
  });

  const { submitWord, clear } = entry;
  const typed = entry.value;
  const addAnyway = useCallback(
    (word: Word) => {
      const { sealed, letters: ring, store: list } = latest.current;
      const taken = [...list.finds, ...list.pending].some((f) => f.w === word);
      if (sealed?.(word) && !taken && fitsLetters(ring, word)) {
        const known = words.dict ? checkWord(words.dict, word, { minLength: MIN_WORD, maxLength: MAX_ENTRY }) : null;
        if (!known?.ok) {
          wordFx.accept(word.length);
          clear();
          accept(word, { deepFind: false, tier: 'sealed' });
          return;
        }
      }
      submitWord(word);
    },
    [accept, clear, submitWord, words.dict],
  );
  const submit = useCallback(() => {
    if (latest.current.canEnter && !latest.current.canEnter()) return clear();
    if (typed && latest.current.intercept?.(typed)) return;
    addAnyway(typed);
  }, [addAnyway, clear, typed]);
  const probe = useCallback((): Word | null => {
    if (latest.current.canEnter && !latest.current.canEnter()) {
      clear();
      return null;
    }
    const result = words.dict && typed ? checkWord(words.dict, typed, check) : null;
    if (result?.ok) return result.word;
    submitWord(typed); // the same words and wobble as Add
    return null;
  }, [check, clear, submitWord, typed, words.dict]);

  // ---- the partner's words, as they land ----
  const [fish, setFish] = useState<Board['fish']>(null);
  const [ticker, setTicker] = useState<string | null>(null);
  const known = useRef<{ ringKey: string; words: Set<Word> } | null>(null);
  const lastSpoken = useRef(0);
  const loaded = !store.loading;
  const partnerId = partner?.id ?? null;
  useEffect(() => {
    if (!loaded) return;
    const all = new Set(store.finds.map((f) => f.w));
    const before = known.current?.ringKey === ringKey ? known.current.words : null;
    known.current = { ringKey, words: all };
    if (!before || document.visibilityState === 'hidden') return;
    const landed = store.finds.filter((f) => f.by === partnerId && !before.has(f.w));
    const last = landed.at(-1);
    if (!last) return;
    setFresh(last.w);
    setFish((f) => ({ key: (f?.key ?? 0) + 1, by: last.by }));
    sfx.play('pop', { volume: 0.4 });
    const name = people.nameOf(last.by);
    if (tickerOn) setTicker(copy.ticker(name, last.w, last.req ? last.pts : 0));
    if (now() - lastSpoken.current > SPEAK_GAP_MS) {
      lastSpoken.current = now();
      setSpoken(copy.spokenPartner(name, last.w));
    }
  }, [loaded, store.finds, ringKey, partnerId, people, tickerOn]);
  useEffect(() => {
    if (!ticker) return;
    const timer = setTimeout(() => setTicker(null), TICKER_MS);
    return () => clearTimeout(timer);
  }, [ticker, fish]);

  // ---- ranks: each one is celebrated once on this phone, whoever caused it ----
  const { visit, mark } = useSeen(ringKey);
  const shown = useRef<{ ringKey: string; rank: number } | null>(null);
  const [rankUp, setRankUp] = useState<Board['rankUp']>(null);
  useEffect(() => {
    if (!loaded || !visit || max <= 0 || document.visibilityState === 'hidden') return;
    if (shown.current?.ringKey !== ringKey) shown.current = { ringKey, rank: visit.before.rank };
    const reached = rankToCelebrate(shown.current.rank, tide.rank);
    if (reached) {
      shown.current.rank = reached;
      setRankUp((r) => ({ rank: reached, key: (r?.key ?? 0) + 1 }));
      sfx.play(reached === 7 ? 'win' : 'levelup');
      // This can be the first thing a cold-opened page does, and browsers refuse to vibrate before a touch.
      if (navigator.userActivation?.hasBeenActive !== false) haptics.success();
      if (reached === 7) celebrate('confetti');
      else if (reached >= 4) celebrate('stars', { count: 14, power: 0.6 });
    }
    mark(tide.rank);
  }, [loaded, visit, max, ringKey, tide.rank, finds.length, mark]);

  const missed = useMemo(() => {
    if (!visit || turns > 0) return null;
    return catchUp(store.finds.filter((f) => f.at <= visit.startedAt), visit.before, partnerId, confirmed.rank);
  }, [visit, turns, store.finds, partnerId, confirmed.rank]);
  const isNew = useCallback(
    (f: FoundDoc) => visit !== null && f.by === partnerId && f.at > visit.before.at && f.at <= visit.startedAt,
    [visit, partnerId],
  );

  return {
    input, entry, submit, addAnyway, probe, finds, tide, confirmed,
    mood: mood.kind, moodKey: mood.key, spelled: mood.kind === 'bloom' ? mood.word : null,
    fresh, fish, ticker, spoken, rankUp, missed, isNew, turns,
    ready: words.dict !== null && solved !== null, startRank: visit?.before.rank ?? null,
  };
}
