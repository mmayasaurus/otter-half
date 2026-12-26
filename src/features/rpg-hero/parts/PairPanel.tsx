import type { JSX } from 'react';
import { Badge } from '@/core/ui';
import { MarkIcon } from '@/kits/rpg-art';
import type { CallingId, ContentIndex } from '@/kits/rpg-engine';
import { MARK_INFO } from '@/kits/rpg-ui';
import { say, WIZARD } from '../content/copy';
import { pairLine } from '../content/pair-lines';
import { callingOf, splices } from '../core';
import { pairLinks } from '../pair';
import { Bold } from './words';

/** What two Callings do for each other. `partner` is null while the raft holds one person. */
export function PairPanel({ c, mine, theirs, partner, deciding }: {
  c: ContentIndex; mine: CallingId; theirs: CallingId | undefined; partner: string | null; deciding?: boolean;
}): JSX.Element {
  const [x, y] = [callingOf(c, mine), callingOf(c, theirs)];
  if (!x || !y || !theirs || !partner) {
    return <p className="rounded-control bg-surface-2 px-3 py-2.5 text-sm">{partner ? say(WIZARD.anyPair, { partner }) : say(WIZARD.everyPair)}</p>;
  }
  const both = mine === theirs;
  const links = pairLinks(x, y);
  const names = splices(c, mine, theirs);
  return (
    <div className="flex flex-col gap-2 rounded-control bg-together-soft px-3 py-2.5 text-sm" data-testid="pair-panel">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <h4 className="font-display text-base leading-tight font-semibold">{both ? say(WIZARD.same) : `${x.name} and ${y.name}`}</h4>
        {deciding && <Badge variant="outline">{say(WIZARD.deciding)}</Badge>}
      </div>
      <p>{pairLine(mine, theirs)}</p>
      {both ? <p>{say(WIZARD.sameBonus)}</p> : (
        <div>
          <p className="font-bold">{say(WIZARD.links, { n: links.length })}</p>
          <ul className="mt-1 flex flex-col gap-1">
            {links.map((l) => (
              <li key={`${l.setBy}${l.mark}`} className="flex items-center gap-2">
                <MarkIcon mark={l.mark} size={22} />
                <span className="min-w-0">{say(l.setBy === 'x' ? WIZARD.linkMine : WIZARD.linkTheirs, { mark: MARK_INFO[l.mark].label, partner })}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div>
        <p className="font-bold">{say(WIZARD.yourSplices)}</p>
        <ul className="mt-0.5 text-ink-2">
          {both ? <li><strong className="font-bold text-ink">{names.mine}</strong></li> : (
            <>
              <li><Bold text={say(WIZARD.spliceMine, { splice: names.mine })} bold={names.mine} /></li>
              <li><Bold text={say(WIZARD.spliceTheirs, { splice: names.theirs, partner })} bold={names.theirs} /></li>
            </>
          )}
        </ul>
      </div>
    </div>
  );
}
