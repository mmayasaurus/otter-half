import type { JSX } from 'react';
import { Button, Sheet } from '@/core/ui';
import { LooseEnd } from '@/kits/rpg-art-world';
import type { ContentIndex, FoeIntent, LooseEndDef, Unit } from '@/kits/rpg-engine';
import { MarkChip, SpeedTag, TangleBar } from '@/kits/rpg-ui';
import { answersOf, cardsOf } from '../logic/packExtras';
import type { Seat } from '../logic/types';
import { say, T } from '../strings';

export interface FoeSheetProps {
  unit: Unit | undefined; onClose(): void; c: ContentIndex; names: Record<string, string>; me: Seat;
  /** One entry a round, up to three. */
  intents: readonly (FoeIntent | undefined)[]; round: number;
  cashable(mark: string): boolean;
  /** Set while a move is being aimed and this one is a legal target. */
  onReach?(): void;
}
/** Everything about one Loose End: what it plans, what is on it, and the habit it cannot help. */
export function FoeSheet({ unit: u, onClose, c, names, me, intents, round, cashable, onReach }: FoeSheetProps): JSX.Element {
  const def = u && c.get<LooseEndDef>('looseEnd', u.defId);
  const line = (i: FoeIntent): string => {
    if (i.tell === 'none') return say(T.noAct);
    const on = i.targets.filter((t) => t === 'a' || t === 'b');
    const target = on.length > 1 ? say(T.targetsBoth) : names[on[0] ?? ''];
    return [i.tell === 'windup' ? `${say(T.windingUp)}: ${i.name}` : i.name, target && `→ ${target}`, i.amount && say(T.forAmount, { n: i.amount[0], m: i.amount[1] })].filter(Boolean).join(' ');
  };
  return (
    <Sheet
      open={u !== undefined} onClose={onClose} tone="adventure" title={u ? say(T.about, { foe: names[u.uid] ?? '' }) : undefined} label={say(T.menuWho)}
      footer={onReach && <Button block onClick={onReach}>{say(T.reachFor)}</Button>}
    >
      {u && (
        <div className="flex flex-col gap-4 pb-3">
          <div className="flex items-center gap-3">
            {def && <LooseEnd defId={def.id} family={def.family} tier={def.tier} art={def.art} mood={u.settled ? 'settled' : 'tangled'} size={72} still decorative />}
            <div className="min-w-0 flex-1"><TangleBar value={u.hp} max={u.maxHp} settled={Boolean(u.settled)} /></div>
          </div>
          {!u.settled && !u.away && (
            <section>
              <h3 className="font-display text-base font-semibold">{say(T.nextRounds)}</h3>
              <ul className="mt-1 flex flex-col gap-1.5">
                {intents.map((i, k) => i && (
                  <li key={k} className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm leading-snug">
                    <span className="nums font-bold text-ink-2">{say(T.round, { n: round + k })}</span><span className="font-semibold">{line(i)}</span>
                    {i.tell !== 'none' && <SpeedTag speed={i.speed} size="sm" />}{!i.firm && <span className="text-ink-2">{say(T.likely)}</span>}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <h3 className="font-display text-base font-semibold">{say(T.marksOn)}</h3>
            {u.marks.length === 0 ? <p className="text-sm text-ink-2">{say(T.noMarks)}</p> : (
              <div className="mt-1 flex flex-wrap gap-2">
                {u.marks.map((m) => <MarkChip key={`${m.id}${m.by}`} mark={m.id} turns={m.turns} mine={m.by === me} byName={names[m.by] ?? ''} cashableByMe={cashable(m.id)} />)}
              </div>
            )}
          </section>
          {def && (
            <section>
              <h3 className="font-display text-base font-semibold">{say(T.habits)}</h3>
              {cardsOf(c, def.id).map((t) => <p key={t} className="text-sm leading-snug">{t}</p>)}
              {answersOf(c, def.id).map((t) => <p key={t} className="text-sm leading-snug text-ink-2">{t}</p>)}
            </section>
          )}
        </div>
      )}
    </Sheet>
  );
}
