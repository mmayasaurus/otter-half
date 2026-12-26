// The beach every way of playing shares: seven letters, a clock, and the words already in the bucket.
import { useCallback, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from 'react';
import { celebrate, floatText, pulse, sfx, useReducedMotion } from '@/core/fx';
import { useMySetting } from '@/core/services';
import { now, useMe } from '@/core/sdk';
import { confirmDialog, cx, formatClock } from '@/core/ui';
import type { Dictionary } from '@/kits/word-kit';
import { FoundWordList, LetterRack, RoundTimer, useRack, useWordEntry, useWordToast, WordToastHost, type FoundItem } from '@/kits/word-play-kit';
import { ID, MIN_WORD, RACK_LENGTH, SETTING, SUBMIT_GRACE_MS, TIDE_MS } from '../config';
import { CATCH_AGAIN, CATCH_LINES, fill, many, pickLine, PLAY, praise } from '../data/copy';
import { useRackKeys } from '../hooks/useRackKeys';
import { useTick } from '../hooks/useTick';
import { chartFor, namedCatch, solve } from '../logic/rack';
import { accept, inTime } from '../logic/round';
import type { FlotsamEntry, Haul, RackPayload } from '../logic/types';
import { CatchMoment } from './CatchMoment';
import { TideChart } from './TideChart';

declare global {
  interface Window {
    /** DEV builds only, for e2e.play.mjs: everyday words of the rack on screen, and its named catch. */
    __flotsam?: { words(n: number): string[]; catchWord(): string };
  }
}

const WASH_MS = 520;

export interface RackEnd {
  haul: Haul;
  endedAt: number;
  endedBy: FlotsamEntry['endedBy'];
}
export interface RackControl {
  /** Ends the rack now; asks first unless `sure`. */
  stop(sure?: boolean): Promise<void>;
}

export interface RackGameProps {
  dict: Dictionary;
  rack: RackPayload;
  startedAt: number;
  /** null = calm, no clock */
  endsAt: number | null;
  initial: Haul;
  /** Between the two of us: deep finds are kept quiet until the reveal. */
  versus: boolean;
  control?: Ref<RackControl>;
  /** The question before stopping early; by default the haul is sealed as it is. */
  stopAsk?: { title: string; body: string; confirm: string };
  /** Right of my score. */
  chip?(haul: Haul): ReactNode;
  /** Full width, under the numbers. */
  extra?(haul: Haul): ReactNode;
  /** Between the bucket and the letters. */
  above?(haul: Haul): ReactNode;
  onHaul(haul: Haul): void;
  onEnd(end: RackEnd): void;
}

export function RackGame({ dict, rack: payload, startedAt, endsAt, initial, versus, control, stopAsk, chip, extra, above, onHaul, onEnd }: RackGameProps) {
  const me = useMe();
  const still = useReducedMotion();
  const toast = useWordToast();
  const rack = useRack(payload.letters);
  const [confirmEarly] = useMySetting(SETTING.confirmEndEarly, true);
  const [haul, setHaul] = useState(initial);
  const [started, setStarted] = useState(() => now() >= startedAt);
  const [turning, setTurning] = useState(false);
  const [over, setOver] = useState(false);
  const [tide, setTide] = useState(false);
  const [fresh, setFresh] = useState<string>();
  const [moment, setMoment] = useState<{ word: string; line: string } | null>(null);
  const [said, setSaid] = useState('');
  const line = useRef<HTMLDivElement>(null);
  const bucket = useRef<HTMLDivElement>(null);
  const latest = useRef({ haul, onHaul, onEnd });
  useEffect(() => {
    latest.current = { ...latest.current, onHaul, onEnd };
  });

  const seen = useMemo(() => new Set(haul.words), [haul.words]);
  const letters = payload.letters.join('');
  const rules = useMemo(() => ({ minLength: MIN_WORD, maxLength: RACK_LENGTH, multiset: letters, seen }), [letters, seen]);
  const entry = useWordEntry(dict, rules, { moduleId: ID, clearOn: 'never', praise: false, recordFinds: !versus });

  useEffect(() => {
    if (started) return;
    const timer = setTimeout(() => {
      setStarted(true);
      setTurning(true);
      sfx.play('flip');
    }, Math.max(0, startedAt - now()));
    return () => clearTimeout(timer);
  }, [started, startedAt]);
  useEffect(() => {
    if (endsAt === null) return;
    const timer = setTimeout(() => setTide(true), Math.max(0, endsAt - TIDE_MS - now()));
    return () => clearTimeout(timer);
  }, [endsAt]);

  useEffect(() => {
    if (!import.meta.env.DEV) return;
    window.__flotsam = { words: (n) => solve(dict, payload.letters).common.slice(-n), catchWord: () => namedCatch(solve(dict, payload.letters)) ?? '' };
    return () => {
      delete window.__flotsam;
    };
  }, [dict, payload.letters]);

  const ended = useRef(false);
  const end = useCallback((endedBy: 'clock' | 'early') => {
    if (ended.current) return;
    ended.current = true;
    const endedAt = endedBy === 'clock' && endsAt !== null ? endsAt : now();
    setOver(true);
    sfx.play('splash');
    setTimeout(() => latest.current.onEnd({ haul: latest.current.haul, endedAt, endedBy }), still ? 0 : WASH_MS);
  }, [endsAt, still]);
  // A thumb that is already on its way still gets its word.
  const expire = useCallback(() => void setTimeout(() => end('clock'), SUBMIT_GRACE_MS + 20), [end]);

  useImperativeHandle(control, () => ({
    async stop(sure) {
      if (now() < startedAt) return;
      if (!sure && confirmEarly) {
        const ask = stopAsk ?? { title: `End with ${formatClock(Math.max(0, (endsAt ?? 0) - now()))} left?`, body: 'Your haul is sealed as it is.', confirm: "I'm done" };
        const yes = await confirmDialog({ title: ask.title, body: ask.body, confirmLabel: ask.confirm, cancelLabel: 'Keep combing' });
        if (!yes) return;
      }
      end('early');
    },
  }), [end, startedAt, endsAt, confirmEarly, stopAsk]);

  const playing = started && !over;
  const submit = (): void => {
    const at = now();
    if (!playing || ended.current || rack.word === '' || !inTime(at, startedAt, endsAt)) return;
    const res = entry.submitWord(rack.word);
    if (!res.ok) {
      if (res.reason !== 'repeat') return; // the letters stay, so the word can be mended
      const chipEl = [...(bucket.current?.querySelectorAll('li') ?? [])].find((li) => li.textContent?.includes(rack.word));
      if (chipEl) pulse(chipEl);
      rack.clear();
      return;
    }
    const got = accept(latest.current.haul, res.word, at - startedAt);
    if (got.points === 0) return;
    latest.current.haul = got.haul;
    setHaul(got.haul);
    latest.current.onHaul(got.haul);
    setFresh(res.word);
    rack.clear();
    if (line.current) floatText(`+${got.points}`, line.current);
    setSaid(`${res.word}, ${many(got.points, 'point')}, total ${got.haul.raw}`);
    const shout = res.word.toUpperCase();
    if (got.caught === 'first') setMoment({ word: res.word, line: pickLine(CATCH_LINES, `${startedAt}`, { word: shout }) });
    else if (got.caught === 'more') toast.say('nice', CATCH_AGAIN, { silent: true });
    else if (res.deepFind && versus) toast.say('deep-find', fill(PLAY.deep, { word: shout }), { word: res.word });
    else toast.say('nice', praise(res.word, got.haul.words.length), { silent: true });
    if (res.word.length === 6 && !still) celebrate('pearls', { origin: line.current ?? undefined, count: 8, power: 0.5 });
  };
  useRackKeys(rack, submit, playing);

  const items = useMemo<FoundItem[]>(() => haul.words.map((word) => ({ word, by: me.id, deep: dict.isDeepFind(word) })), [haul.words, me.id, dict]);
  const chart = useMemo(() => chartFor(dict, payload, haul.words), [dict, payload, haul.words]);

  return (
    <div className="relative mx-auto flex min-h-full w-full max-w-md flex-col gap-2.5" data-testid="rack-game" data-playing={playing}>
      <div className="grid min-h-11 grid-cols-[minmax(5.5rem,1fr)_auto_minmax(5.5rem,1fr)] items-center gap-2">
        <div>
          {endsAt === null
            ? <span className="font-bold text-ink-2">No clock</span>
            : started
              ? <RoundTimer endsAt={endsAt} onExpire={expire} totalMs={payload.seconds * 1000} size="sm" />
              : <span className="nums font-display text-xl font-bold text-ink-2">{formatClock(payload.seconds * 1000)}</span>}
        </div>
        <p className="text-center" aria-label={`Your score, ${haul.raw}`} role="img">
          <span className="nums block font-display text-3xl leading-none font-bold" data-testid="my-raw">{haul.raw}</span>
          <span className="text-xs text-ink-2">{many(haul.words.length, 'word')}</span>
        </p>
        <div className="min-w-0">{chip?.(haul)}</div>
      </div>
      {extra?.(haul)}
      <TideChart chart={chart} caught={haul.catchAt !== null} hidden={!started} />
      <div ref={bucket} className="max-h-[max(92px,calc(100dvh-640px))] min-h-[76px] grow overflow-y-auto overscroll-contain rounded-card bg-surface-2/60 p-2" data-testid="bucket">
        <FoundWordList items={items} layout="chips" sort="recent" freshWord={fresh} emptyText={started ? PLAY.empty : 'Paws ready…'} />
      </div>
      <WordToastHost />
      {playing && above?.(haul)}
      <div ref={line} className={cx('relative isolate mt-auto rounded-card', turning && 'flotsam-turn', over && !still && 'flotsam-wash')}>
        {tide && started && (
          <div className="pointer-events-none absolute -inset-x-4 -top-7 -bottom-5 -z-10 overflow-hidden" aria-hidden="true"><div className="flotsam-rise relative h-full bg-cove-soft" /></div>
        )}
        <LetterRack
          letters={started ? rack.order : rack.order.map(() => '')} picked={started ? rack.picked : []} onPick={rack.pick} onUnpick={rack.unpick} onShuffle={rack.shuffle}
          onSubmit={submit} onClear={rack.clear} minLength={MIN_WORD} disabled={!playing} shake={entry.shakeKey}
        />
        {!started && <CountIn startedAt={startedAt} />}
      </div>
      {moment && <CatchMoment word={moment.word} line={moment.line} onOver={() => setMoment(null)} />}
      <p className="sr-only" aria-live="polite">{said}</p>
      <p className="sr-only" role="status">{moment ? `The catch! ${moment.word}.` : ''}</p>
    </div>
  );
}

export function CountIn({ startedAt }: { startedAt: number }) {
  const at = useTick(100);
  const left = Math.max(1, Math.ceil((startedAt - at) / 1000));
  useEffect(() => {
    sfx.play('tick');
  }, [left]);
  return (
    <div className="absolute inset-0 z-10 grid place-items-center" role="status" aria-label={`Starting in ${left}`}>
      <span key={left} className="flotsam-pop nums grid h-24 w-24 place-items-center rounded-pill border-2 border-line bg-surface font-display text-5xl font-bold shadow-pop" aria-hidden="true">{Math.min(left, 9)}</span>
    </div>
  );
}
