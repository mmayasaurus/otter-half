// Three pockets each. Mine start from my standing list and can be changed for this trip; my partner's are only shown.
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { useDoc } from '@/core/sdk';
import { Button, Sheet, cx, toast } from '@/core/ui';
import { MaterialIcon } from '@/kits/rpg-art';
import type { ConditionDef, Id } from '@/kits/rpg-engine';
import { useMaterials } from '@/kits/rpg-save';
import { packPockets } from '../data';
import { materialOf, suppliesIn } from '../logic/adapt';
import { SLOTS, fillable, total } from '../logic/supplies';
import type { Counts } from '../logic/supplies';
import type { Road } from '../road';
import { say } from '../strings';
import { tellError } from './bits';

/** Read only: `rpg-gear` writes it. */
const PACKS = 'rpg-gear.packs';
const EMPTY: (Id | null)[] = [null, null, null];
const slotsKey = (expId: string): string => `rpg-expedition.pockets.${expId}`;

export interface MyPockets { slots: (Id | null)[]; put(at: number, id: Id | null): void; stock: Counts; load(): void }
export function usePockets(road: Pick<Road, 'exp' | 'me' | 'deps' | 'index'>): MyPockets {
  const { exp, me, deps, index } = road;
  const stock = useMaterials(me);
  const { data } = useDoc<{ slots?: (Id | null)[] }>(PACKS, me);
  const [draft, setDraft] = useState<(Id | null)[] | null>(() => getPref<(Id | null)[] | null>(slotsKey(exp.id), null));
  const slots = useMemo(() => {
    const wanted = draft ?? data?.slots ?? EMPTY;
    const known = new Set(suppliesIn(index).map((m) => m.id));
    return fillable(Array.from({ length: SLOTS }, (_, i) => { const id = wanted[i] ?? null; return id && known.has(id) ? id : null; }), stock);
  }, [draft, data, stock, index]);
  return {
    slots, stock,
    put: (at, id) => {
      const next = slots.map((s, i) => (i === at ? id : s));
      setDraft(next);
      setPref(slotsKey(exp.id), next);
    },
    load: () => {
      // it finishes by itself if this screen is gone by then; the next look at the map repeats what was cut short
      const names = [...new Set(slots)].flatMap((id) => (id ? materialOf(index, id)?.name ?? [] : []));
      packPockets(deps, exp.id, slots, stock).then((r) => {
        if (r === 'waits') toast(say('brief.offline'), { key: 'supplies' });
        else if (r === 'short' && names[0]) toast(say('brief.out', { supply: names[0] }), { key: 'supplies' });
        else setPref(slotsKey(exp.id), null);
      }, tellError);
    },
  };
}

const Slot = ({ road, id, n, onPress }: { road: Pick<Road, 'index'>; id: Id | null; n: number; onPress?(): void }): JSX.Element => {
  const name = id ? materialOf(road.index, id)?.name ?? id : null;
  const inside = (
    <>
      {id ? <MaterialIcon id={id} size={34} /> : <span aria-hidden="true" className="grid h-[34px] place-items-center font-display text-2xl text-ink-3">{onPress ? '+' : '·'}</span>}
      <span className="text-xs leading-tight font-bold wrap-anywhere">{name}</span>
    </>
  );
  const box = cx('flex min-h-[4.5rem] w-full flex-col items-center justify-center gap-1 rounded-control border-2 px-1 py-2 text-center', id ? 'border-line bg-surface' : 'border-dashed border-line-strong bg-surface-2');
  const label = name ? say('brief.slot.full', { n, supply: name }) : say('brief.slot', { n });
  return onPress
    ? <button type="button" className={cx(box, 'transition-transform active:scale-95')} aria-label={label} onClick={onPress}>{inside}</button>
    : <div className={box} role="img" aria-label={label}>{inside}</div>;
};

export function MyRow({ road, pockets }: { road: Road; pockets: MyPockets }): JSX.Element {
  const [at, setAt] = useState<number | null>(null);
  const { index } = road;
  const { slots, stock, put } = pockets;
  const owned = suppliesIn(index).filter((m) => (stock[m.id] ?? 0) > 0);
  const choose = (id: Id | null): void => {
    if (at !== null) put(at, id);
    sfx.play(id ? 'place' : 'slide');
    setAt(null);
  };
  if (!owned.length) return <p className="text-sm leading-snug text-ink-2">{say('brief.none')}</p>;
  return (
    <>
      <ul className="grid grid-cols-3 gap-2">{slots.map((id, i) => <li key={i}><Slot road={road} id={id} n={i + 1} onPress={() => setAt(i)} /></li>)}</ul>
      <Sheet
        open={at !== null} onClose={() => setAt(null)} title={say('pick.title')} tone="adventure"
        footer={at !== null && slots[at] !== null && <Button block variant="secondary" onClick={() => choose(null)}>{say('pick.empty')}</Button>}
      >
        <ul className="flex flex-col gap-1 pb-2">
          {owned.map((m) => {
            const left = (stock[m.id] ?? 0) - slots.filter((s, i) => s === m.id && i !== at).length;
            return (
              <li key={m.id}>
                <button type="button" disabled={left <= 0} onClick={() => choose(m.id)} className="flex w-full items-center gap-3 rounded-control p-2 text-left active:bg-surface-2 disabled:opacity-50">
                  <MaterialIcon id={m.id} size={42} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-bold">{m.name}</span>
                    <span className="block text-sm leading-snug text-ink-2">{(m.buffId && index?.get<ConditionDef>('condition', m.buffId)?.desc) || m.desc}</span>
                    <span className="block text-sm text-ink-2">{say('pick.have', { n: stock[m.id] ?? 0 })}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </>
  );
}

export function TheirRow({ road }: { road: Road }): JSX.Element {
  const { paired, partner, trip, theirName } = road;
  const packed = partner ? trip.packed[partner] : undefined;
  if (!paired || !partner) return <p className="text-sm text-ink-2">{say('brief.fray')}</p>;
  if (!packed) return <p className="text-sm text-ink-2">{say('brief.boarding', { partner: theirName })}</p>;
  if (total(packed.counts) === 0) return <p className="text-sm text-ink-2">{say('brief.packed.none')}</p>;
  const ids = Object.entries(packed.counts).flatMap(([id, n]) => Array.from({ length: n }, () => id));
  return <ul className="grid grid-cols-3 gap-2">{Array.from({ length: SLOTS }, (_, i) => <li key={i}><Slot road={road} id={ids[i] ?? null} n={i + 1} /></li>)}</ul>;
}

/** Packing later, from the map. */
export function PocketSheet({ road, open, onClose }: { road: Road; open: boolean; onClose(): void }): JSX.Element {
  const pockets = usePockets(road);
  const empty = pockets.slots.every((s) => s === null);
  return (
    <Sheet
      open={open} onClose={onClose} title={say('brief.mine')} tone="adventure"
      footer={<Button block size="lg" disabled={empty} onClick={() => { pockets.load(); sfx.play('place'); onClose(); }}>{say('map.pack')}</Button>}
    >
      <div className="pb-2"><MyRow road={road} pockets={pockets} /></div>
    </Sheet>
  );
}
