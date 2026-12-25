import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { celebrate, floatText, sfx } from '@/core/fx';
import { Badge, Card, Currency, Spinner } from '@/core/ui';
import { ItemArt, ItemCard, itemName } from '@/kits/pet-goods-kit';
import { COPY, fill } from '../content/copy';
import { FALLBACK_LINES } from '../content/lines';
import { itemOf } from '../data/places';
import { VOYAGE } from '../logic/config';
import type { VoyageDoc } from '../types';

const sidesLine = (n: number): string =>
  n >= VOYAGE.sideFindMax ? FALLBACK_LINES.sidesFull : n === 1 ? FALLBACK_LINES.sidesOne : n > 1 ? fill(FALLBACK_LINES.sidesMany, undefined, { n }) : FALLBACK_LINES.sidesNone;

/** Everything the satchel held. The amounts are what was really paid. `lively` plays it out once. */
export function LootList({ voyage, lively = false }: { voyage: VoyageDoc; lively?: boolean }): ReactNode {
  const { loot, story, granted } = voyage;
  const ready = voyage.lootDone === true && granted !== undefined;
  const shells = useRef<HTMLDivElement>(null);
  const pearl = useRef<HTMLDivElement>(null);
  const played = useRef(false);
  useEffect(() => {
    if (!lively || !ready || played.current) return;
    played.current = true;
    if (loot?.keepsakeItemId) sfx.play('pop');
    const timers = [
      setTimeout(() => { if (granted.shells > 0) { sfx.play('coin'); if (shells.current) floatText(`+${granted.shells}`, shells.current); } }, 450),
      setTimeout(() => { if (granted.pearls > 0) { sfx.play('pearl'); celebrate('pearls', pearl.current ? { origin: pearl.current } : {}); } }, 1100),
    ];
    return () => timers.forEach(clearTimeout);
  }, [lively, ready, loot, granted]);

  if (!loot || !story) return null;
  if (!ready) return <Card className="flex items-center gap-3 text-ink-2"><Spinner /> {COPY.sorting}</Card>;
  const sides = voyage.sideGranted ?? 0;
  const joint = loot.joint;
  return (
    <Card className="flex flex-col gap-4" data-testid="loot">
      {itemOf(loot.keepsakeItemId) && loot.keepsakeItemId
        ? <div className="pvy-pop"><ItemCard itemId={loot.keepsakeItemId} layout="row" className="!bg-surface-2 !shadow-none" /></div>
        : <p className="rounded-card bg-surface-2 px-3.5 py-3 text-ink">{fill(COPY.pocketsFull, undefined, { n: VOYAGE.noKeepsakeShells })}</p>}

      <div>
        <p className="text-sm text-ink-2">{sidesLine(sides)}</p>
        {sides > 0 && (
          <ul className="mt-2 flex flex-wrap gap-2">
            {Array.from({ length: sides }, (_, k) => {
              const item = itemOf(story.sideFinds[k]);
              return (
                <li key={k} className="pvy-tumble flex min-h-11 items-center gap-2 rounded-card bg-surface-2 py-1 pr-3 pl-2 text-sm text-ink" style={{ animationDelay: `${k * 220}ms` }}>
                  {item ? <><ItemArt itemId={item.id} size={40} decorative /><span>{itemName(item.id)}</span></> : <Currency kind="shells" amount={VOYAGE.sideFindShells} signed showLabel />}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <dl className="flex flex-col divide-y divide-line">
        <div ref={shells} className="flex min-h-11 items-center justify-between gap-3 py-2">
          <dt className="text-ink-2">Shells</dt>
          <dd>{granted.shells > 0 ? <Currency kind="shells" amount={granted.shells} signed /> : <span className="text-sm text-ink-2">{COPY.capped}</span>}</dd>
        </div>
        {joint && (
          <div ref={pearl} className="flex min-h-11 items-center justify-between gap-3 py-2">
            <dt className="min-w-0 text-ink-2">{granted.pearls > 0 ? COPY.onePearl : COPY.pearlAlt}</dt>
            {granted.pearls > 0 && <dd><Currency kind="pearls" amount={granted.pearls} signed /></dd>}
          </div>
        )}
        <div className="flex min-h-11 items-center justify-between gap-3 py-2">
          <dt className="text-ink-2">{COPY.bond}</dt>
          <dd><Badge tone="together">+{granted.xp}</Badge></dd>
        </div>
      </dl>
    </Card>
  );
}
