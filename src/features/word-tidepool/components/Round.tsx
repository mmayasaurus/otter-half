// One timed (or calm) round of my own, from the count-in to the last letter. Versus and practice both use it.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { now, useMe } from '@/core/sdk';
import { Button, confirmDialog, formatClock } from '@/core/ui';
import { useLexicon, type Dictionary } from '@/kits/word-kit';
import { RoundTimer, useWordToast, type FoundItem } from '@/kits/word-play-kit';
import { ASKS_PER_ROUND, GRACE_MS, ID, SETTING } from '../config';
import { fill, TOAST } from '../data/copy';
import { useTick } from '../hooks/useTick';
import { gridOf } from '../logic/boards';
import { addWord, judge, seenIn, tallyOf, type Draft, type Tally } from '../logic/round';
import type { BoardPayload, TidepoolEntry } from '../logic/types';
import { Kelp } from './art';
import { Table, useDevWords, type Caught, type Repeat } from './Table';

const TIDE_MS = 10_000;

export interface RoundEnd {
  tally: Tally;
  asked: string[];
  endedAt: number;
  endedBy: TidepoolEntry['endedBy'];
}

export interface RoundProps {
  dict: Dictionary;
  board: BoardPayload;
  startedAt: number;
  /** null = calm, no clock. */
  endsAt: number | null;
  initial: Draft;
  /** Right of my score: the partner, their ghost, or nothing. */
  chip?(raw: number): ReactNode;
  /** Full width, under the numbers. */
  extra?(raw: number): ReactNode;
  onDraft(draft: Draft): void;
  onTally?(tally: Tally): void;
  onEnd(end: RoundEnd): void;
}

export function askedOf(unknown: readonly string[], entries: readonly { word: string; askedBy: string }[], meId: string): string[] {
  return unknown.filter((w) => entries.some((e) => e.word === w && e.askedBy === meId)).slice(0, ASKS_PER_ROUND);
}

export function Round({ dict, board, startedAt, endsAt, initial, chip, extra, onDraft, onTally, onEnd }: RoundProps) {
  const me = useMe();
  const still = useReducedMotion();
  const toast = useWordToast();
  const { entries } = useLexicon();
  const [confirmEarly] = useMySetting(SETTING.confirmEndEarly, true);
  const [tally, setTally] = useState(() => tallyOf(initial.words));
  const [unknown, setUnknown] = useState(initial.unknown);
  const [turns, setTurns] = useState(initial.turns);
  const [over, setOver] = useState(false);
  const [started, setStarted] = useState(() => now() >= startedAt);
  const [tide, setTide] = useState(false);
  const grid = useMemo(() => gridOf(board), [board]);
  const asked = useMemo(() => askedOf(unknown, entries, me.id), [unknown, entries, me.id]);
  useDevWords(dict, board);

  const latest = useRef({ tally, unknown, turns, asked, onDraft, onTally, onEnd });
  useEffect(() => {
    latest.current = { ...latest.current, asked, onDraft, onTally, onEnd };
  });
  const keep = useCallback((change: Partial<Pick<Draft, 'unknown' | 'turns'>> & { tally?: Tally }) => {
    Object.assign(latest.current, change);
    const { tally: t, unknown: u, turns: q } = latest.current;
    latest.current.onDraft({ words: t.words, unknown: u, turns: q });
  }, []);

  useEffect(() => {
    if (started) return;
    const timer = setTimeout(() => {
      setStarted(true);
      sfx.play('splash');
    }, Math.max(0, startedAt - now()));
    return () => clearTimeout(timer);
  }, [started, startedAt]);
  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => setTide(true), Math.max(0, endsAt - TIDE_MS - now()));
    return () => clearTimeout(timer);
  }, [endsAt]);

  const ended = useRef(false);
  const end = useCallback((endedBy: 'clock' | 'early') => {
    if (ended.current) return;
    ended.current = true;
    setOver(true);
    const { tally: t, asked: a } = latest.current;
    latest.current.onEnd({ tally: t, asked: a, endedAt: endedBy === 'clock' && endsAt !== null ? endsAt : now(), endedBy });
  }, [endsAt]);
  const expire = useCallback(() => {
    sfx.play('splash');
    // A finger that is already lifting still gets its word.
    setTimeout(() => end('clock'), GRACE_MS + 20);
  }, [end]);

  const trace = useCallback((path: number[]): Caught | Repeat | 'bad' | void => {
    const { tally: old, unknown: turnedDown, asked: used } = latest.current;
    const at = now();
    const verdict = judge(path, { dict, grid, minLength: board.minLength, seen: seenIn(old), at, startedAt, endsAt });
    if (verdict.type === 'ignore' || ended.current) return;
    if (verdict.type === 'accept') {
      const next = addWord(old, verdict.word, at - startedAt);
      setTally(next);
      keep({ tally: next });
      latest.current.onTally?.(next);
      if (verdict.deep) toast.say('deep-find', fill(TOAST.deep, { word: verdict.word.toUpperCase() }));
      return { word: verdict.word, points: verdict.points };
    }
    if (verdict.reason === 'repeat') {
      toast.say('repeat', TOAST.repeat);
      return { repeat: verdict.word };
    }
    if (verdict.reason === 'too-short') {
      toast.say('short', TOAST.short[board.kind]);
      return 'bad';
    }
    const mayAsk = verdict.canVouch && used.length < ASKS_PER_ROUND;
    toast.say('unknown', TOAST.unknown, mayAsk ? { word: verdict.word, moduleId: ID } : undefined);
    if (verdict.canVouch && !turnedDown.includes(verdict.word)) {
      const next = [...turnedDown, verdict.word];
      setUnknown(next);
      keep({ unknown: next });
    }
    return 'bad';
  }, [dict, grid, board, startedAt, endsAt, toast, keep]);

  const stop = async (): Promise<void> => {
    const left = endsAt === null ? null : Math.max(0, endsAt - now());
    if (confirmEarly && left !== null) {
      const sure = await confirmDialog({ title: `End with ${formatClock(left)} left?`, body: 'Your net is sealed as it is.', confirmLabel: "I'm done", cancelLabel: 'Keep going' });
      if (!sure) return;
    }
    end('early');
  };

  const items = useMemo<FoundItem[]>(
    () => tally.words.map(([word]) => ({ word, by: me.id, deep: dict.isDeepFind(word) })),
    [tally, dict, me.id],
  );
  const swirl = (): void => {
    const next = (turns + 1) % 4;
    setTurns(next);
    keep({ turns: next });
  };

  return (
    <Table
      board={board} items={items} turns={turns} onSwirl={swirl} onTrace={trace} total={tally.raw} locked={!started || over} concealed={!started} tide={tide && started}
      emptyText={started ? 'Your net is empty. Trace a word.' : 'Paws ready…'} extra={extra?.(tally.raw)}
      hud={
        <div className="grid grid-cols-[minmax(5.5rem,1fr)_auto_minmax(5.5rem,1.3fr)] items-center gap-3">
          <div>
            {endsAt === null
              ? <span className="font-bold text-ink-2">No clock</span>
              : started
                ? <RoundTimer endsAt={endsAt} onExpire={expire} totalMs={board.seconds * 1000} size="sm" />
                : <span className="nums font-display text-xl font-bold text-ink-2">{formatClock(board.seconds * 1000)}</span>}
          </div>
          <p className="text-center" aria-label={`Your score, ${tally.raw}`}>
            <span className="nums block font-display text-3xl leading-none font-bold" data-testid="my-raw">{tally.raw}</span>
            <span className="text-xs text-ink-2">{tally.words.length} {tally.words.length === 1 ? 'word' : 'words'}</span>
          </p>
          <div className="min-w-0">{chip?.(tally.raw)}</div>
        </div>
      }
      cover={
        <>
          <Kelp parted={started} still={still} />
          {!started && <CountIn startedAt={startedAt} />}
        </>
      }
      buttons={<Button variant="secondary" disabled={!started || over} loading={over} onClick={() => void stop()}>I'm done</Button>}
    />
  );
}

function CountIn({ startedAt }: { startedAt: number }) {
  const at = useTick(100);
  const left = Math.max(1, Math.ceil((startedAt - at) / 1000));
  useEffect(() => {
    sfx.play('tick');
  }, [left]);
  return (
    <div className="absolute inset-x-0 top-0 grid aspect-square place-items-center" role="status" aria-label={`Starting in ${left}`}>
      <span key={left} className="nums grid h-28 w-28 place-items-center rounded-pill bg-surface font-display text-6xl font-bold shadow-card" aria-hidden="true">{Math.min(left, 9)}</span>
    </div>
  );
}
