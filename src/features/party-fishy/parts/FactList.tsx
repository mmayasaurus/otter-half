// Every fact of a round, read-only: on the summary and in the history (spec 3.7, 3.11).
import type { JSX } from 'react';
import { Check } from 'lucide-react';
import { Card } from '@/core/ui';
import type { FactKind, FactRow, FactStyle, OptionId } from '../logic/types';
import { styleOption } from '../logic/fake';
import { BLANK } from './StemCard';

export interface ListedFact { id: string; text: string; answer: string; payoff: string; decoys?: [string, string, string]; style?: FactStyle; kind?: FactKind }

/** What a pick says. `theirFake` = the fake written by the other one. Old records may not know their decoys. */
export function pickText(pick: OptionId, fact: ListedFact, theirFake: string | null): string {
  if (pick === 'T') return shown(fact.answer, fact);
  if (pick === 'P') return shown(theirFake ?? '', fact);
  const decoy = fact.decoys?.[Number(pick[1])];
  return decoy === undefined ? 'a decoy' : shown(decoy, fact);
}
export const shown = (raw: string, fact: ListedFact): string => styleOption(raw, { style: fact.style ?? 'lower', kind: fact.kind ?? 'word' });

export function FactList(p: { rows: readonly FactRow[]; facts: readonly ListedFact[]; seat: 0 | 1; names: { me: string; other: string } }): JSX.Element {
  return (
    <ul className="flex flex-col gap-3">
      {p.rows.filter((r) => r.counted).map((r) => {
        const fact = p.facts[r.f];
        if (!fact || r.xPick === null || r.yPick === null) return null;
        const flip = p.seat === 1;
        const [mine, theirs] = flip ? [r.yFake, r.xFake] : [r.xFake, r.yFake];
        const [my, their] = flip ? [r.yPick, r.xPick] : [r.xPick, r.yPick];
        const [a, b] = fact.text.split(BLANK);
        const line = (name: string, fake: string | null, pick: OptionId, bait: string | null, pts: number) => (
          <div className="mt-2.5 border-t border-line pt-2.5 text-[0.9375rem] leading-snug">
            <p className="flex justify-between gap-3 font-extrabold"><span>{name}</span><span className="nums text-shell">+{pts}</span></p>
            <p className="[overflow-wrap:anywhere]"><span className="text-ink-2">Picked </span>{pickText(pick, fact, bait)}{pick === 'T' ? <Check size={15} strokeWidth={3.5} aria-label="the truth" className="ml-1 inline text-good" /> : pick === 'P' ? <span className="text-ink-2">, a fake</span> : <span className="text-ink-2">, a decoy</span>}</p>
            <p className="[overflow-wrap:anywhere]"><span className="text-ink-2">Wrote </span>{fake === null ? <span className="text-ink-2">nothing, and let Barnacle bluff</span> : shown(fake, fact)}</p>
          </div>
        );
        return (
          <li key={r.f}>
            <Card>
              <p className="font-display text-[1.0625rem] font-semibold leading-snug">{a}<span className="text-good">{shown(fact.answer, fact)}</span>{b}</p>
              {line(p.names.me, mine, my, theirs, flip ? r.yPts : r.xPts)}
              {line(p.names.other, theirs, their, mine, flip ? r.xPts : r.yPts)}
              <p className="mt-2.5 border-t border-line pt-2.5 text-[0.9375rem] leading-snug text-ink-2">{fact.payoff}</p>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
