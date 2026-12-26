// Words on result pages: two nets side by side, the ones that got away, and a small board that draws any of them.
import { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { motion, useInView } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { useMe, useMembers, usePartner, type Member } from '@/core/sdk';
import { Avatar, Badge, Button, Card, cx, IconButton, Section } from '@/core/ui';
import { TRACE_SCORE, useFinds, useLexicon, type Dictionary } from '@/kits/word-kit';
import { TraceGrid, VouchInbox } from '@/kits/word-play-kit';
import { GOT_AWAY_LINE } from '../data/copy';
import { byLength } from '../logic/score';
import { findPath } from '../logic/trace';
import type { BoardPayload } from '../logic/types';

const STEP_MS = 170;

/** Draws a word letter by letter with a rising tone, once it is on screen. A word without an `owner` was found by nobody: a dotted trail. `beside` puts the word to the right of a smaller board. */
function MiniTrace({ board, word, owner, beside = false }: { board: BoardPayload; word: string; owner?: string; beside?: boolean }) {
  const still = useReducedMotion();
  const path = useMemo(() => findPath(board, word), [board, word]);
  const [shown, setShown] = useState(still ? 99 : 1);
  const box = useRef<HTMLDivElement>(null);
  const seen = useInView(box, { once: true, amount: 0.6 });
  useEffect(() => {
    if (still || !path) {
      setShown(99);
      return;
    }
    setShown(1);
    if (!seen) return;
    let step = 1;
    const timer = setInterval(() => {
      if (step >= path.length) {
        clearInterval(timer);
        return;
      }
      step++;
      sfx.tone(260 * 2 ** (step / 7), 0.07, { volume: 0.25 });
      setShown(step);
    }, STEP_MS);
    return () => clearInterval(timer);
  }, [path, still, seen]);
  return (
    <div ref={box} className={beside ? 'flex items-center gap-3' : 'mx-auto w-full max-w-[220px]'} data-testid="mini-trace" data-word={word}>
      <div className={beside ? 'w-36 shrink-0' : undefined}>
        <TraceGrid
          size={board.size} cells={board.cells} mode="adjacent" disabled preview={false} onCommit={() => undefined}
          label={`${word} on the board`} highlights={path ? [{ path: path.slice(0, shown), owner: owner ?? '', tone: owner ? 'found' : 'hint' }] : []}
        />
      </div>
      <p className={cx('min-w-0 font-display text-lg leading-tight font-bold wrap-anywhere', !beside && 'mt-1 text-center')} aria-live="polite">
        {word.toUpperCase()} <span className={cx('nums text-ink-2', beside && 'block')}>+{TRACE_SCORE(word.length)}</span>
      </p>
    </div>
  );
}

/** Any word tapped on a result page, held at the bottom of the screen until it is put away. Goes last in its column. */
export function WordPeek({ board, word, owner, onClose }: { board: BoardPayload; word: string; owner?: string; onClose(): void }) {
  return (
    <div className="sticky bottom-2 z-10 rounded-card border border-line bg-surface p-3 pr-14 shadow-pop" data-testid="word-peek">
      <MiniTrace board={board} word={word} owner={owner} beside />
      <div className="absolute top-1.5 right-1.5"><IconButton label="Put the board away" icon={X} onClick={onClose} /></div>
    </div>
  );
}

export interface WordChipProps {
  word: string;
  points?: number | string;
  picked?: boolean;
  tag?: string;
  onPress(word: string): void;
}
export function WordChip({ word, points, picked, tag, onPress }: WordChipProps) {
  return (
    <button
      type="button" aria-pressed={picked} onClick={() => onPress(word)}
      className={`inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-pill border-2 px-3 text-left font-bold ${picked ? 'border-primary bg-primary-soft' : 'border-line bg-surface'}`}
    >
      <span className="truncate">{word}</span>
      {points !== undefined && <span className="nums text-sm font-normal text-ink-2">{points}</span>}
      {tag && <span className="text-xs font-normal text-ink-2">{tag}</span>}
    </button>
  );
}

function Column({ member, words, picked, onPress, label }: { member: Member; words: readonly string[]; picked: string | null; onPress(w: string): void; label: string }) {
  return (
    <div className="min-w-0">
      <p className="mb-2 flex items-center gap-1.5 text-sm font-bold"><Avatar member={member} size={24} decorative /><span className="truncate">{label}</span></p>
      <ul className="flex flex-col items-start gap-1.5">
        {words.map((w) => <li key={w} className="max-w-full"><WordChip word={w} points={TRACE_SCORE(w.length)} picked={picked === w} onPress={onPress} /></li>)}
      </ul>
      {words.length === 0 && <p className="text-sm text-ink-2">Nothing here.</p>}
    </div>
  );
}

export function WordColumns({ mine, theirs, picked, onPress }: { mine: readonly string[]; theirs: readonly string[]; picked: string | null; onPress(w: string): void }) {
  const me = useMe();
  const partner = usePartner();
  return (
    <div className="grid grid-cols-2 gap-3">
      <Column member={me} words={mine} picked={picked} onPress={onPress} label="Only you" />
      {partner && <Column member={partner} words={theirs} picked={picked} onPress={onPress} label={`Only ${partner.name}`} />}
    </div>
  );
}

const FIRST_MISSED = 12;
export function GotAway({ board, words, picked, onPress }: { board: BoardPayload; words: readonly string[]; picked: string | null; onPress(w: string): void }) {
  const [all, setAll] = useState(false);
  const shown = all ? words : words.slice(0, FIRST_MISSED);
  return (
    <Section title="The ones that got away" description={words.length ? GOT_AWAY_LINE : 'Nothing common got away. Extraordinary.'}>
      {words.length > 0 && <div className="mb-3"><MiniTrace board={board} word={words[0]} /></div>}
      <div className="flex flex-wrap gap-1.5" data-testid="got-away">
        {shown.map((w) => <WordChip key={w} word={w} picked={picked === w} onPress={onPress} />)}
      </div>
      {!all && words.length > FIRST_MISSED && <Button className="mt-2" variant="ghost" onClick={() => setAll(true)}>Show all {words.length}</Button>}
    </Section>
  );
}

export interface FoundBy { word: string; by: readonly string[] }

export function DeepFinds({ dict, found, picked, onPress }: { dict: Dictionary; found: readonly FoundBy[]; picked: string | null; onPress(w: string): void }) {
  const members = useMembers();
  const finds = useFinds();
  const deep = found.filter((f) => dict.isDeepFind(f.word));
  if (deep.length === 0) return null;
  const first = (f: FoundBy): boolean => finds.some((d) => d.word === f.word && f.by.includes(d.foundBy) && d.foundIn === 'word-tidepool');
  const names = (f: FoundBy): string => members.filter((m) => f.by.includes(m.id)).map((m, i) => (m === members[0] ? 'you' : i >= 0 ? m.name : '')).join(' & ');
  return (
    <Section title="Deep finds" description="Rare ones, kept in the Pocket.">
      <div className="flex flex-wrap gap-1.5">
        {deep.map((f) => <WordChip key={f.word} word={f.word} tag={`${names(f)}${first(f) ? ' · first on the Raft' : ''}`} picked={picked === f.word} onPress={onPress} />)}
      </div>
    </Section>
  );
}

const ASK_STATE = { asked: 'Waiting', vouched: 'Vouched', declined: 'Not this time' } as const;
export function AskedWords({ words }: { words: readonly string[] }) {
  const { stateOf } = useLexicon();
  return (
    <>
      {words.length > 0 && (
        <Section title="Words you asked for">
          <Card padded="sm">
            <ul className="flex flex-col gap-2">
              {words.map((w) => {
                const state = stateOf(w)?.status ?? 'declined';
                return (
                  <li key={w} className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{w}</span>
                    <span className="flex items-center gap-2 text-sm text-ink-2">
                      {state === 'vouched' && `Worth +${TRACE_SCORE(w.length)} next time.`}
                      <Badge tone={state === 'vouched' ? 'good' : 'neutral'}>{ASK_STATE[state]}</Badge>
                    </span>
                  </li>
                );
              })}
            </ul>
          </Card>
        </Section>
      )}
      <VouchInbox />
    </>
  );
}

/** A score that counts up to its value. */
export function CountUp({ value, className }: { value: number; className?: string }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(still ? value : 0);
  useEffect(() => {
    if (still || value === 0) {
      setShown(value);
      return;
    }
    let step = 0;
    const timer = setInterval(() => {
      step++;
      setShown(Math.round((value * step) / 12));
      sfx.play('coin', { volume: 0.15 });
      if (step >= 12) clearInterval(timer);
    }, 70);
    return () => clearInterval(timer);
  }, [value, still]);
  return <motion.span className={className} aria-label={String(value)}>{shown}</motion.span>;
}

export const sortWords = (words: Iterable<string>): string[] => [...words].sort(byLength);
