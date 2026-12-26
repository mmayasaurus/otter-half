// The one line between the raft and the rack: what this arrangement would do, or what just happened.
import { useState } from 'react';
import { Button, Sheet } from '@/core/ui';
import type { HistoryEntry } from '@/kits/word-tiles-kit';
import { copy } from '../data/copy';
import type { Who } from '../data/copy';
import { deedOf } from '../game/defs';
import type { Chip, StripModel } from '../game/view';
import { CountUp } from './ScoreBar';

export interface StripProps {
  model: StripModel;
  /** Shown instead of the model: the dictionary's troubles, a final turn, a held move. */
  notice: { text: string; action?: { label: string; onClick(): void } } | null;
  /** Under a legal play that would not score. */
  warning: string | null;
  /** A play that has just landed: its words count up. */
  counting: HistoryEntry | null;
  players: readonly [Who, Who];
  hint: string;
  onResult(): void;
}

const MAX_CHIPS = 3;
const chipOf = (w: HistoryEntry['words'][number]): Chip => ({ word: w.word, score: w.score, base: w.base, multiplier: w.multiplier, unknown: false });

function WordChip({ chip, detail, from, delay }: { chip: Chip; detail: boolean; from?: number; delay?: number }) {
  return (
    <span
      className="inline-flex h-7 flex-none items-center gap-1 rounded-full bg-surface px-2.5 text-sm font-bold text-ink ring-1 ring-line" data-unknown={chip.unknown ? 'true' : undefined}
      data-testid="chip" aria-label={`${chip.word.toUpperCase()} ${chip.score}${chip.unknown ? ', not in our dictionary' : ''}`}
    >
      <span className={chip.unknown ? 'underline decoration-dotted decoration-2 underline-offset-2' : ''}>{chip.word.toUpperCase()}</span>
      {chip.unknown && <span className="text-xs text-ink-2">?</span>}
      <span className="font-display font-semibold text-ink-2 tabular-nums">
        {detail && chip.multiplier > 1 ? `${chip.base} ×${chip.multiplier}` : <CountUp value={chip.score} from={from} delay={delay} />}
      </span>
    </span>
  );
}

export function Strip({ model, notice, warning, counting, players, hint, onResult }: StripProps) {
  const [detail, setDetail] = useState(false);
  const [all, setAll] = useState(false);
  const line = (text: string) => <p className="min-w-0 flex-1 text-sm leading-tight font-semibold text-ink-2">{text}</p>;
  const row = 'flex min-h-8 items-center gap-1.5 px-3';

  if (notice) {
    return (
      <div className={row} data-testid="strip">
        {line(notice.text)}
        {notice.action && <Button size="sm" variant="secondary" onClick={notice.action.onClick}>{notice.action.label}</Button>}
      </div>
    );
  }
  if (model.kind === 'over') {
    return (
      <div className={row} data-testid="strip">
        {line(copy.turn.over)}
        <Button size="sm" variant="secondary" onClick={onResult}>{copy.strip.result}</Button>
      </div>
    );
  }
  if (counting && counting.words.length > 0) {
    return (
      <div className={`${row} overflow-hidden`} data-testid="strip" aria-hidden="true">
        {counting.words.slice(0, MAX_CHIPS).map((w, i) => <WordChip key={i} chip={chipOf(w)} detail={false} from={0} delay={i * 220} />)}
        <span className="ml-auto font-display text-xl font-semibold text-ink tabular-nums"><CountUp value={counting.score} from={0} delay={counting.words.length * 200} /></span>
      </div>
    );
  }
  if (model.kind === 'reason') return <div className={row} data-testid="strip">{line(model.text)}</div>;
  if (model.kind === 'banner') {
    const { entry } = model;
    return <div className={row} data-testid="strip">{line(entry ? `${players[entry.seat].me ? 'You' : players[entry.seat].name} ${deedOf(entry)}.` : hint)}</div>;
  }
  const { chips, bonus, total } = model;
  const more = chips.length - MAX_CHIPS;
  const visible = more > 0 ? chips.slice(0, MAX_CHIPS - 1) : chips;
  const wait = model.wait === 'dictionary' ? copy.strip.dictLoading : model.wait === 'long' ? copy.strip.longLoading : null;
  return (
    <div className={`${row} flex-wrap py-0.5`} data-testid="strip">
      <button type="button" className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5 text-left" onClick={() => (more > 0 ? setAll(true) : setDetail((d) => !d))} aria-label={`${copy.strip.all}: ${chips.map((c) => `${c.word.toUpperCase()} ${c.score}`).join(', ')}`}>
        {visible.map((chip, i) => <WordChip key={i} chip={chip} detail={detail} />)}
        {more > 0 && <span className="text-sm font-bold text-ink-2">{copy.strip.more(chips.length - visible.length)}</span>}
        {bonus > 0 && <span className="inline-flex h-7 items-center rounded-full bg-primary px-2.5 text-sm font-bold text-primary-ink">{`+${bonus} ${copy.strip.fullHaul}`}</span>}
      </button>
      <span className={`flex-none font-display text-xl font-semibold tabular-nums ${model.unknown || model.wait ? 'text-ink-3' : 'text-ink'}`} data-testid="total">{total}</span>
      {(wait ?? warning) && <p className="w-full text-xs font-semibold text-ink-2">{wait ?? warning}</p>}
      <Sheet open={all} onClose={() => setAll(false)} title={copy.strip.all}>
        <ul className="flex flex-wrap gap-2">
          {chips.map((chip, i) => <li key={i}><WordChip chip={chip} detail /></li>)}
        </ul>
      </Sheet>
    </div>
  );
}
