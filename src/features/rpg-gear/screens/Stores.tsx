import { useState } from 'react';
import { Plus, Ship } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { newId, now, useConnection } from '@/core/sdk';
import { Button, Card, Sheet, Stepper, toast } from '@/core/ui';
import type { Id } from '@/kits/rpg-engine';
import { MaterialIcon } from '@/kits/rpg-art';
import { rpgErrorLine, useExpedition } from '@/kits/rpg-save';
import { deliver, firstTry, useChanges } from '../actions';
import { COPY, say } from '../copy';
import { useGear, useHold } from '../gear-context';
import { storeRows, viewMaterial } from '../logic/adapt';
import type { MaterialClass, MaterialView } from '../logic/adapt';
import { GIVE_MAX, openOf } from '../logic/delivery';
import { AloneNote } from '../parts/GiftSheet';
import { Heading } from '../parts/bits';
import { Frame } from '../parts/Frame';

const GROUPS: readonly [MaterialClass, string][] = [['material', COPY.materials], ['ingredient', COPY.ingredients], ['supply', COPY.supplies]];

function GiveSheet({ view, open, onClose }: { view: MaterialView; open: boolean; onClose(): void }) {
  const g = useGear();
  const { busy, run } = useChanges();
  const { online: connected } = useConnection();
  const [n, setN] = useState(1);
  useHold(open);
  const have = g.mine.stock[view.id] ?? 0;
  const max = Math.min(have, GIVE_MAX);
  const amount = Math.max(1, Math.min(n, max));
  const partner = g.theirs?.hero;
  const give = async (): Promise<void> => {
    if (!partner) return;
    // the journal is a plain write: without a signal it would wait and go off later, when nobody expects it
    if (!connected) { toast(rpgErrorLine('offline'), { tone: 'warn', key: 'rpg-gear.error' }); return; }
    const doc = { v: 1 as const, id: newId(), from: g.me, to: partner.memberId, materialId: view.id, n: amount, state: 'open' as const, at: now() };
    const done = await run('give', () => deliver(doc, g.mine.hero.name, (id) => viewMaterial(id, g.c).said));
    // on an error the journal has it: the line at the top says so, and it goes on by itself
    if (done === undefined) { onClose(); return; }
    if (done === 'short') { toast(COPY.notEnough, { key: 'rpg-gear.short' }); return; }
    sfx.play('slide');
    haptics.light();
    toast(say(COPY.given, { partner: g.partnerName }), { tone: 'good', icon: '🪢' });
    firstTry();
    setN(1);
    onClose();
  };
  return (
    <Sheet
      open={open} onClose={onClose} title={view.name} description={view.desc || undefined} tone="adventure" dismissible={busy === null}
      footer={partner && max > 0 && <Button block loading={busy === 'give'} disabled={!g.online} onClick={() => void give()}>{say(COPY.give, { n: amount, partner: g.partnerName })}</Button>}
    >
      <div className="flex flex-col gap-4 pb-2" data-testid="give">
        <div className="flex items-center gap-4 rounded-card bg-surface-2 p-3.5">
          <MaterialIcon id={view.id} size={56} />
          <p className="nums flex flex-col font-bold"><span>{say(COPY.yours, { n: have })}</span>{partner && <span className="text-ink-2">{say(COPY.theirs, { partner: g.partnerName, n: g.theirs?.stock[view.id] ?? 0 })}</span>}</p>
        </div>
        {view.buff && <p className="leading-snug">{view.buff}</p>}
        {!partner && <AloneNote />}
        {partner && max === 0 && <p className="text-ink-2">{COPY.giveNone}</p>}
        {partner && max > 0 && (
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex-1"><Stepper label={COPY.amount} value={amount} onChange={setN} min={1} max={max} /></div>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setN(Math.max(1, Math.floor(max / 2)))}>{COPY.half}</Button>
              <Button variant="secondary" onClick={() => setN(max)}>{COPY.allOfIt}</Button>
            </div>
          </div>
        )}
      </div>
    </Sheet>
  );
}

function Packing() {
  const g = useGear();
  const expedition = useExpedition();
  const [at, setAt] = useState<number | null>(null);
  useHold(at !== null);
  const { stock } = g.mine;
  const { packs } = g;
  const used = (id: Id, but: number | null): number => packs.filter((p, i) => p === id && i !== but).length;
  const owned = storeRows(g.c, stock, {}).supply;
  const put = (id: Id | null): void => {
    if (at === null) return;
    g.setPacks(packs.map((p, i) => (i === at ? id : p)));
    sfx.play(id ? 'place' : 'slide');
    haptics.tap();
    setAt(null);
  };
  const aboard = Object.entries(expedition?.supplies ?? {}).filter(([, n]) => n > 0);
  return (
    <Card className="flex flex-col gap-3" data-testid="packing">
      <div>
        <h2 className="font-display text-lg leading-tight font-semibold">{COPY.packTitle}</h2>
        <p className="mt-0.5 text-sm leading-snug text-ink-2">{COPY.packHint}</p>
      </div>
      <ul className="grid grid-cols-3 gap-2">
        {packs.map((id, i) => {
          const view = id ? viewMaterial(id, g.c) : null;
          // the third of a supply I own two of is the one that is missing
          const out = id !== null && packs.slice(0, i + 1).filter((p) => p === id).length > (stock[id] ?? 0);
          return (
            <li key={i}>
              <button
                type="button" className="gear-pack" data-out={out || undefined} data-empty={!view || undefined} onClick={() => setAt(i)}
                aria-label={view ? `${say(COPY.packSlot, { n: i + 1 })}: ${view.name}${out ? `. ${COPY.packOut}` : ''}` : say(COPY.packSlotEmpty, { n: i + 1 })}
              >
                {view ? <MaterialIcon id={view.id} size={36} /> : <Plus size={24} aria-hidden="true" />}
                <span className="text-xs leading-tight font-bold wrap-anywhere">{view ? view.name : COPY.packAdd}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {packs.some((id, i) => id !== null && packs.slice(0, i + 1).filter((p) => p === id).length > (stock[id] ?? 0)) && <p className="text-sm leading-snug text-ink-2">{COPY.packOut}</p>}
      {expedition?.status === 'active' && (
        <div className="flex items-start gap-2.5 border-t border-line pt-3 text-sm leading-snug">
          <Ship size={20} aria-hidden="true" className="flex-none text-adventure" />
          <p><strong className="block">{COPY.aboard}</strong>{aboard.length ? aboard.map(([id, n]) => `${n} ${viewMaterial(id, g.c).said}`).join(', ') : COPY.aboardNone}</p>
        </div>
      )}
      <Sheet
        open={at !== null} onClose={() => setAt(null)} title={COPY.packPick} tone="adventure"
        footer={at !== null && packs[at] !== null && <Button block variant="secondary" onClick={() => put(null)}>{COPY.packLeave}</Button>}
      >
        {owned.length === 0 && <p className="pb-4 leading-snug text-ink-2">{COPY.packNone}</p>}
        <ul className="flex flex-col pb-2">
          {owned.map((s) => {
            const left = (stock[s.id] ?? 0) - used(s.id, at);
            return (
              <li key={s.id}>
                <button type="button" className="gear-row disabled:opacity-50" disabled={left <= 0} onClick={() => put(s.id)}>
                  <MaterialIcon id={s.id} size={40} />
                  <span className="min-w-0 flex-1"><span className="block font-bold">{s.name}</span><span className="block text-sm leading-snug text-ink-2">{s.buff ?? s.desc}</span></span>
                  <span className="nums font-bold">{stock[s.id] ?? 0}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </Card>
  );
}

export default function Stores() {
  const g = useGear();
  const [picked, setPicked] = useState<MaterialView>();
  const [open, setOpen] = useState(false);
  const theirs = g.theirs?.stock ?? {};
  const rows = storeRows(g.c, g.mine.stock, theirs);
  const moving = openOf(g.deliveries, g.me);
  return (
    <Frame title={COPY.storesTitle} tab="/stores">
      <div className="flex flex-col gap-5 pb-4">
        {moving.length > 0 && !open && (
          <div role="status" className="rounded-control bg-surface-2 px-3.5 py-2.5 text-sm leading-snug font-semibold" data-testid="moving">
            {moving.map((d) => <p key={d.id}>{say(COPY.onTheWay, { n: d.n, material: viewMaterial(d.materialId, g.c).said, partner: g.partnerName })}</p>)}
          </div>
        )}
        {GROUPS.map(([cls, title]) => rows[cls].length > 0 && (
          <section key={cls} className="flex flex-col gap-2.5">
            <Heading>{title}</Heading>
            <Card padded={false}>
              <ul>
                {rows[cls].map((m) => {
                  const [n, p] = [g.mine.stock[m.id] ?? 0, theirs[m.id] ?? 0];
                  return (
                    <li key={m.id}>
                      <button
                        type="button" className="gear-row flex-wrap" data-material={m.id} onClick={() => { setPicked(m); setOpen(true); }}
                        aria-label={g.theirs ? say(COPY.rowNameBoth, { material: m.name, n, partner: g.partnerName, m: p }) : say(COPY.rowName, { material: m.name, n })}
                      >
                        <MaterialIcon id={m.id} size={40} />
                        <span className="min-w-0 flex-[1_1_5.5rem] leading-tight font-bold">{m.name}</span>
                        <span className="nums ml-auto flex flex-col items-end text-sm leading-snug">
                          <span className="font-bold">{say(COPY.yours, { n })}</span>
                          {g.theirs && <span className="text-ink-2">{say(COPY.theirs, { partner: g.partnerName, n: p })}</span>}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </section>
        ))}
        <Packing />
      </div>
      {picked && <GiveSheet key={picked.id} view={picked} open={open} onClose={() => setOpen(false)} />}
    </Frame>
  );
}
