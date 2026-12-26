import { useMemo, useState } from 'react';
import { ChevronRight, PackageOpen } from 'lucide-react';
import { go, useNav } from '@/core/nav';
import { getFeature } from '@/core/registry';
import { useToday } from '@/core/services';
import { Button, Card, Sheet } from '@/core/ui';
import type { ItemInstance } from '@/kits/rpg-engine';
import { ItemIcon } from '@/kits/rpg-art';
import { rpgLinks, useCodex } from '@/kits/rpg-save';
import { ItemCard, SLOT_LABEL } from '@/kits/rpg-ui';
import { COPY, pick, say, THISTLE } from '../copy';
import { useGear, useHold } from '../gear-context';
import { mendStep, SLOTS, viewItem, workbenchRecipes } from '../logic/adapt';
import { look } from '../logic/bag';
import { recipeRows } from '../logic/craft';
import { CostChips, Heading } from '../parts/bits';
import { Frame } from '../parts/Frame';
import { MendSheet } from '../parts/MendSheet';
import { ParcelArt } from '../parts/Parcel';
import { withoutNote } from '../parts/UnwrapDialog';
import { useAllFlags } from '../parts/useAllFlags';

function MendRow({ item, onOpen }: { item: ItemInstance; onOpen(): void }) {
  const g = useGear();
  const v = viewItem(item, g.c);
  const step = mendStep(item, g.c);
  return (
    <button type="button" className="gear-row" onClick={onOpen} disabled={!v.known}>
      <ItemIcon baseId={item.baseId} art={v.art} rarity={item.rarity} plus={item.plus} twin={Boolean(item.twinOf)} size={48} />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="flex flex-wrap items-baseline gap-x-2 leading-tight font-bold">
          <span className="wrap-anywhere">{v.name}</span>
          {step && <span className="nums text-sm text-ink-2">{say(COPY.step, { from: item.plus, to: step.to })}</span>}
        </span>
        {step && step.workbench <= g.workbench && <CostChips cost={step.mats} stock={g.mine.stock} c={g.c} />}
        {step && step.workbench > g.workbench && <span className="text-sm font-semibold text-ink-2">{say(COPY.needsBench, { n: step.workbench })}</span>}
        {!step && <span className="text-sm leading-snug text-ink-2">{v.known ? COPY.topped : COPY.unknownBody}</span>}
      </span>
      <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-3" />
    </button>
  );
}

export default function Bench() {
  const g = useGear();
  const nav = useNav();
  const today = useToday();
  const flags = useAllFlags();
  const made = useCodex('recipe');
  const [picking, setPicking] = useState(false);
  // the sheet follows the live item while it is mended, and keeps its last picture while it closes
  const [target, setTarget] = useState<string>();
  const [open, setOpen] = useState(false);
  const item = g.mine.items.find((i) => i.uid === target);
  const mend = (uid: string): void => { setTarget(uid); setPicking(false); setOpen(true); };
  useHold(picking);

  const { stock } = g.mine;
  const rows = useMemo(() => recipeRows(workbenchRecipes(g.c), { flags, stock, workbench: g.workbench }), [g.c, flags, stock, g.workbench]);
  const others = useMemo(
    () => look(g.mine.items, { sort: 'strength', filters: [], pins: g.pins, c: g.c }).filter((i) => !g.mine.wornSet.has(i.uid) && !g.tray.some((e) => e.key === i.uid) && mendStep(i, g.c) !== null),
    [g.mine, g.pins, g.c, g.tray],
  );
  const worn = SLOTS.flatMap((s) => (g.mine.worn[s] ? [g.mine.worn[s]] : []));
  const lodge = getFeature('rpg-lodge') !== undefined;
  const level = say(COPY.benchLevel, { n: g.workbench });

  return (
    <Frame title={COPY.benchTitle} tab="/bench">
      <div className="flex flex-col gap-5 pb-4">
        <div className="gear-plank">
          <p className="font-display text-lg leading-snug">{pick(THISTLE, `${today}bench`)}</p>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-x-3">
            <span className="text-sm font-semibold text-ink-2">{COPY.thistle}</span>
            {lodge
              ? <Button size="sm" variant="ghost" iconRight={ChevronRight} onClick={() => go(rpgLinks.lodge('workbench'))}>{level}</Button>
              : <span className="text-sm font-bold">{level}</span>}
          </div>
        </div>

        <section className="flex flex-col gap-2.5" data-testid="on-bench">
          <Heading>{COPY.onBench}</Heading>
          {worn.length > 0
            ? <Card padded={false}><ul>{worn.map((i) => <li key={i.uid}><MendRow item={i} onOpen={() => mend(i.uid)} /></li>)}</ul></Card>
            : <p className="px-1 text-sm leading-snug text-ink-2">{COPY.onBenchEmpty}</p>}
          <Button variant="secondary" icon={PackageOpen} onClick={() => setPicking(true)}>{COPY.fromBag}</Button>
        </section>

        <section className="flex flex-col gap-2.5" data-testid="make">
          <Heading>{COPY.makeTitle}</Heading>
          <p className="-mt-1.5 px-1 text-sm leading-snug text-ink-2">{COPY.makeHint}</p>
          <Card padded={false}>
            <ul>
              {rows.map(({ recipe: r, known }) => (
                <li key={r.id}>
                  {known ? (
                    <button type="button" className="gear-row" data-recipe={r.id} onClick={() => nav.go(`/bench/${r.id}`)}>
                      <ItemIcon baseId={r.baseId} art={r.art} rarity={r.rarity} size={48} />
                      <span className="flex min-w-0 flex-1 flex-col gap-1">
                        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 leading-tight font-bold">
                          <span className="wrap-anywhere">{r.name}</span>
                          <span className="text-sm font-semibold text-ink-2">{SLOT_LABEL[r.slot]}</span>
                          {made[r.id] && <span className="gear-stampmark">{COPY.made}</span>}
                        </span>
                        <CostChips cost={r.cost} stock={stock} c={g.c} />
                        {r.stationLevel > g.workbench && <span className="text-sm font-semibold text-ink-2">{say(COPY.needsBench, { n: r.stationLevel })}</span>}
                      </span>
                      <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-3" />
                    </button>
                  ) : (
                    <div className="gear-row gear-row--quiet"><ParcelArt paper={{ look: 'found' }} size={48} className="gear-silhouette" /><span className="font-semibold text-ink-2">{COPY.silhouette}</span></div>
                  )}
                </li>
              ))}
            </ul>
          </Card>
        </section>
      </div>

      <Sheet open={picking} onClose={() => setPicking(false)} title={COPY.fromBagTitle} tone="adventure">
        <ul className="flex flex-col gap-2 pb-4" data-testid="picker">
          {others.map((i) => <li key={i.uid}><ItemCard compact item={withoutNote(i)} base={viewItem(i, g.c).base} onPress={() => mend(i.uid)} /></li>)}
          {others.length === 0 && <li className="py-3 text-center text-ink-2">{COPY.fromBagEmpty}</li>}
        </ul>
      </Sheet>
      {item && <MendSheet key={item.uid} item={item} open={open} onClose={() => setOpen(false)} />}
    </Frame>
  );
}
