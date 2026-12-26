import type { JSX } from 'react';
import { Sheet } from '@/core/ui';
import { logLine } from '@/kits/rpg-engine';
import type { BattleEvent, BattleState, ContentIndex, StandingOrders } from '@/kits/rpg-engine';
import { orderText } from '@/kits/rpg-ui';
import { framesOf, rewind } from '../logic/rewind';
import { splitRounds } from '../logic/reveal';
import { missedAt } from '../logic/splice';
import type { Seat } from '../logic/types';
import { say, T } from '../strings';

/** One event as a sentence, or nothing when there is nothing to tell. */
export function lineOf(e: BattleEvent, s: BattleState, c: ContentIndex, names: Record<string, string>): string | null {
  if (e.t === 'round' || e.t === 'focus' || (e.t === 'status' && e.op === 'tick')) return null;
  return logLine(e, s, c, names);
}
export interface LogSheetProps {
  open: boolean; onClose(): void; events: readonly BattleEvent[]; start: BattleState; end: BattleState; c: ContentIndex; names: Record<string, string>;
  orders: Partial<Record<Seat, StandingOrders>>;
}
/** The whole last exchange as plain text, round by round. */
export function LogSheet({ open, onClose, events, start: known, end, c, names, orders }: LogSheetProps): JSX.Element {
  // the last exchange once it has been shown: only what came of it is still there
  const start = open && known === end ? rewind(end, events) : known;
  const frames = open ? framesOf(start, events, c) : [];
  const skill = (id: string): string | undefined => c.get<{ name: string }>('skill', id)?.name;
  return (
    <Sheet open={open} onClose={onClose} title={say(T.logTitle)} tone="adventure" size="half">
      <div className="flex flex-col gap-4 pb-3 select-text">
        {!events.length && <p className="text-ink-2">{say(T.logEmpty)}</p>}
        {open && splitRounds(events).map((r) => (
          <section key={r.n}>
            <h3 className="font-display text-base font-semibold">{say(T.round, { n: r.n })}</h3>
            <ul className="mt-1 flex flex-col gap-1 text-[0.9375rem] leading-snug">
              {r.events.map((e, i) => {
                const line = lineOf(e, frames[r.at + i] ?? start, c, names);
                if (!line) return null;
                const rule = e.t === 'act' && e.byRule !== undefined ? orders[e.uid as Seat]?.rules[e.byRule] : undefined;
                const missed = missedAt(events, r.at + i);
                return <li key={i}>{line}{missed && ` ${say(missed === 'same' ? T.sameHalf : T.loneHalf)}`}{rule && e.t === 'act' && <span className="block text-sm text-ink-2">{say(T.asOrders, { hero: names[e.uid] ?? '', rule: orderText(rule, { skill }) })}</span>}</li>;
              })}
            </ul>
          </section>
        ))}
      </div>
    </Sheet>
  );
}
