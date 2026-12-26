import type { JSX } from 'react';
import { Badge, Card } from '@/core/ui';
import { LooseEnd, SnarlFigure } from '@/kits/rpg-art-world';
import type { ContentIndex, LooseEndDef, SnarlDef } from '@/kits/rpg-engine';
import { MARK_INFO } from '@/kits/rpg-ui';
import { cardsOf, type CastRow } from '../logic/packExtras';
import { say, T } from '../strings';

/** Who is here, and the one habit of each that matters. */
export function CastCards({ rows, c, isNew }: { rows: readonly CastRow[]; c: ContentIndex; isNew(id: string): boolean }): JSX.Element {
  return (
    <ul className="flex flex-col gap-2">
      {rows.map((r) => {
        const def = c.get<LooseEndDef>('looseEnd', r.defId);
        const snarl = r.kind === 'snarl' ? c.get<SnarlDef>('snarl', r.defId) : undefined;
        const [first] = snarl?.phases ?? [];
        const knots = first?.knots.knots?.map((k) => (k.need && k.need !== 'any' ? MARK_INFO[k.need].label : say(T.anyKnot))) ?? [];
        return (
          <li key={r.defId}>
            <Card variant="flat" padded="sm">
              <div className="flex gap-3">
                <span className="flex-none">
                  {snarl ? <SnarlFigure snarlId={snarl.art ?? snarl.id} phase={0} knots={[]} size={84} still decorative />
                    : <LooseEnd defId={r.defId} family={r.family ?? 'ravels'} tier={def?.tier ?? 1} art={def?.art} mood="tangled" size={56} still decorative />}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex flex-wrap items-center gap-x-2 gap-y-1"><b className="font-display text-base leading-tight">{r.name}</b>{r.n > 1 && <span className="nums text-sm font-bold text-ink-2">{say(T.times, { n: r.n })}</span>}{r.tier !== undefined && <span className="text-xs font-semibold text-ink-2">{say(T.tier, { n: r.tier })}</span>}{isNew(r.defId) && <Badge tone="shell">{say(T.meet)}</Badge>}</p>
                  {cardsOf(c, r.defId).map((line) => <p key={line} className="text-sm leading-snug">{line}</p>)}
                  {snarl && first && <p className="text-sm leading-snug">{say(T.phases, { n: snarl.phases.length, m: first.knots.every })}</p>}
                  {knots.length > 0 && <p className="text-sm leading-snug">{say(T.firstKnots, { list: knots.join(', ') })}</p>}
                  {r.becomes && <p className="mt-0.5 text-sm leading-snug text-ink-2">{say(T.becomes, { thing: r.becomes })}</p>}
                </div>
              </div>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
