// Every question of a finished game: the answer, who picked what, and the line worth keeping.
import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cx } from '@/core/ui';
import type { Who } from '@/kits/party-stage-kit';
import type { Row, StepItem } from '../logic/types';
import { CrossGlyph, TickGlyph } from './glyphs';
import { answerText, withUnit } from './PayoffPanel';

export interface ResultRow {
  step: StepItem;
  picks: { who: Who; me: boolean; pick: number | null; pts?: number }[];
  washed?: boolean;
  tag?: string;
  note?: string;
}

/** Summary rows by seat, turned into rows a person can read. */
export function resultRows(steps: readonly StepItem[], rows: readonly Row[], people: readonly [Who, Who], me: string): ResultRow[] {
  return rows.flatMap((row, i): ResultRow[] => {
    const step = steps[i];
    if (!step) return [];
    const picks = people.map((who, seat) => ({
      who, me: who.id === me, pick: seat === 0 ? row.x : row.y, ...(row.pts ? { pts: row.pts[seat as 0 | 1] } : {}),
    }));
    return [{ step, picks: picks.sort((a, b) => Number(b.me) - Number(a.me)), ...(row.void ? { washed: true } : {}) }];
  });
}

function Pick({ step, who, me, pick, pts }: ResultRow['picks'][number] & { step: StepItem }) {
  const right = step.num ? null : pick === step.a;
  const text = pick === null ? 'no pick' : step.num ? withUnit(pick) : step.opts[pick];
  return (
    <span className="flex min-w-0 items-start gap-1.5 text-sm leading-snug text-ink">
      {right === null ? null : right ? <TickGlyph className="h-4 w-4 flex-none translate-y-0.5 text-good" /> : <CrossGlyph className="h-4 w-4 flex-none translate-y-0.5 text-ink-3" />}
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="font-bold">{me ? 'You' : who.name}</span>
        {right === null ? '' : <span className="sr-only">{right ? ' knew it' : ' missed it'}</span>}: {text}
        {pts !== undefined ? <span className="nums text-ink-2"> · +{pts}</span> : null}
      </span>
    </span>
  );
}

export function ResultList({ rows, openAll = false, shown = rows.length }: { rows: readonly ResultRow[]; openAll?: boolean; shown?: number }) {
  const [open, setOpen] = useState<ReadonlySet<number>>(new Set());
  const flip = (i: number): void => setOpen((cur) => { const next = new Set(cur); if (!next.delete(i)) next.add(i); return next; });
  return (
    <ol className="flex flex-col gap-2.5" aria-label="Every question">
      {rows.slice(0, shown).map(({ step, picks, washed, tag, note }, i) => {
        const wide = openAll || open.has(i);
        return (
          <li key={`${step.id}-${i}`} data-result-row={step.id} className="tt-fade rounded-control bg-surface shadow-card">
            <button type="button" aria-expanded={wide} onClick={() => flip(i)} className="flex w-full flex-col gap-1.5 rounded-control p-3 text-left">
              <span className="flex w-full items-start gap-2">
                <span className={cx('min-w-0 flex-1 text-sm font-semibold leading-snug text-ink-2', !wide && 'line-clamp-2')}>{step.q}</span>
                {tag ? <span className="flex-none rounded-full bg-tone-soft px-2 py-0.5 text-xs font-bold text-ink">{tag}</span> : null}
                <ChevronDown size={18} aria-hidden="true" className={cx('mt-0.5 flex-none text-ink-3 transition-transform', wide && 'rotate-180')} />
              </span>
              <span className="font-display text-base font-semibold leading-snug text-ink">{answerText(step)}</span>
              {washed ? <span className="text-sm text-ink-2">This one washed out, so it counts for neither of you.</span>
                : <span className="flex flex-wrap gap-x-4 gap-y-1">{picks.map((p) => <Pick key={p.who.id} step={step} {...p} />)}</span>}
              <span className={cx('text-sm leading-snug text-ink-2', !wide && 'truncate max-w-full')}>{step.explain}</span>
              {note ? <span className="text-sm font-bold text-ink">{note}</span> : null}
            </button>
          </li>
        );
      })}
    </ol>
  );
}
