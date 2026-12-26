import { useEffect, useRef, useState, type JSX } from 'react';
import { ArrowDown, ArrowUp, Eye, Plus, X } from 'lucide-react';
import { motion } from 'motion/react';
import { sfx, useReducedMotion } from '@/core/fx';
import { Button, Card, confirmDialog, IconButton, Section, SegmentedControl, toast } from '@/core/ui';
import { defaultOrders } from '@/kits/rpg-content';
import type { Order, StandingOrders } from '@/kits/rpg-engine';
import { DEFAULT_ORDERS, rpg, useOrders, useStations } from '@/kits/rpg-save';
import { CALLING_LABEL } from '@/kits/rpg-ui';
import { ORDERS, say, STANCE_BLURB, STANCE_NAME } from '../../content/copy';
import { same } from '../../growth';
import { advisories, clearRule, moveRule, orderProblems, sentence } from '../../orders';
import { attempt, has } from '../../saveReads';
import { RuleSheet } from './RuleSheet';
import { TryIt } from './TryIt';
import type { TabProps } from './types';

const STANCES = ['bold', 'steady', 'careful'] as const;

export function OrdersTab({ w, hero, mine, seen, markSeen }: TabProps): JSX.Element {
  const { c, party, partner, partnerName, theirHero } = w;
  const reduced = useReducedMotion();
  const suggested = defaultOrders(c, hero.calling, party.level);
  const orders = useOrders(hero.memberId) ?? suggested;
  const frayOrders = defaultOrders(c, party.snapshot()?.heroes.find((h) => h.build.memberId !== hero.memberId)?.build.calling ?? 'breakwater', party.level);
  const partnerOrders = useOrders(theirHero && partner ? partner.id : undefined);
  const maxRules = useStations().bunkroom.level >= 3 ? 4 : 3;
  const [editing, setEditing] = useState<number>();
  const [trying, setTrying] = useState(false);
  const [intro, setIntro] = useState(!seen.ordersIntro);
  const cards = useRef<(HTMLLIElement | null)[]>([]);
  const focusOn = useRef<{ i: number; by: -1 | 1 }>(undefined);
  const snapshot = trying || mine ? party.snapshot() : undefined;
  // a fixed party for the whole visit of the result sheet: the live one is a new object on every render
  const [shot, setShot] = useState(snapshot);

  useEffect(() => { if (mine && !seen.ordersIntro) markSeen({ ordersIntro: true }); }, [markSeen, mine, seen.ordersIntro]);
  useEffect(() => {
    const f = focusOn.current;
    if (!f) return;
    focusOn.current = undefined;
    const all = [...(cards.current[f.i]?.querySelectorAll<HTMLButtonElement>('[data-move]') ?? [])];
    (all.find((b) => !b.disabled && b.dataset.move === String(f.by)) ?? all.find((b) => !b.disabled))?.focus();
  }, [orders]);

  const save = async (next: StandingOrders, o: { quiet?: boolean } = {}): Promise<void> => {
    if (same(next, orders)) return;
    const before = orders;
    if (!await attempt(() => rpg.setOrders(next)) || o.quiet) return;
    toast(say(ORDERS.saved), { key: 'rpg-hero', duration: 6000, action: { label: 'Undo', onClick: () => void attempt(() => rpg.setOrders(before)) } });
  };
  const move = (i: number, by: -1 | 1): void => {
    const next = moveRule(orders, i, by);
    const wrong = orderProblems(c, hero, next, maxRules)[0];
    if (wrong) { toast(wrong.text, { key: 'rpg-hero', tone: 'warn' }); return; }
    focusOn.current = { i: i + by, by };
    sfx.play('place');
    void save(next);
  };
  const suggest = async (): Promise<void> => {
    const calling = CALLING_LABEL[hero.calling];
    const own = !same(orders, DEFAULT_ORDERS);
    if (own && !await confirmDialog({ title: say(ORDERS.useTitle, { calling }), body: say(ORDERS.useBody), confirmLabel: say(ORDERS.use, { calling }) })) return;
    void save(suggested);
  };

  const notes = advisories(c, hero, orders.rules);
  const stance = say(STANCE_NAME[orders.stance]);
  const text = (r: Order): string => sentence(c, r);
  return (
    <div className="flex flex-col gap-6 *:mt-0">
      {mine ? (
        <details open={intro} onToggle={(e) => setIntro(e.currentTarget.open)} className="rounded-card bg-surface-2 px-4 py-1">
          <summary className="flex min-h-11 cursor-pointer items-center font-bold">{say(ORDERS.introTitle)}</summary>
          <p className="pb-2 text-sm">{say(ORDERS.intro)}</p>
          <p className="pb-3 text-sm text-ink-2">{say(ORDERS.splices)}</p>
        </details>
      ) : <p className="text-sm text-ink-2">{say(ORDERS.readOnly, { partner: partnerName })}</p>}

      <Section title="Stance">
        {mine
          ? <SegmentedControl label="Stance" options={STANCES.map((s) => ({ value: s, label: say(STANCE_NAME[s]) }))} value={orders.stance} onChange={(s) => void save({ ...orders, stance: s })} />
          : <p className="font-display text-lg font-semibold">{stance}</p>}
        <p className="mt-2 text-sm text-ink-2" aria-live="polite">{say(STANCE_BLURB[orders.stance])}</p>
      </Section>

      <Section title="Orders">
        <ol className="flex flex-col gap-2.5" data-testid="orders">
          {orders.rules.map((r, i) => (
            <motion.li
              key={`${text(r)}|${orders.rules.slice(0, i).filter((x) => same(x, r)).length}`} ref={(el) => { cards.current[i] = el; }} layout={reduced ? false : 'position'} transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              className="rounded-card border-2 border-line bg-surface shadow-card" data-rule={i}
            >
              <div className="flex items-stretch">
                {mine ? (
                  <button type="button" onClick={() => setEditing(i)} className="flex min-w-0 flex-1 items-start gap-2.5 rounded-card p-3 text-left active:bg-surface-2">
                    <span aria-hidden className="nums grid size-7 flex-none place-items-center rounded-full bg-primary font-bold text-primary-ink">{i + 1}</span>
                    <span className="sr-only">{say(ORDERS.slot, { n: i + 1 })}: </span><span className="min-w-0 pt-0.5 leading-snug font-semibold">{text(r)}</span>
                  </button>
                ) : (
                  <p className="flex min-w-0 flex-1 items-start gap-2.5 p-3"><span aria-hidden className="nums grid size-7 flex-none place-items-center rounded-full bg-primary font-bold text-primary-ink">{i + 1}</span><span className="min-w-0 pt-0.5 leading-snug font-semibold">{text(r)}</span></p>
                )}
              </div>
              {mine && notes[i]!.map((n) => (
                <p key={n.k} className="flex flex-wrap items-center gap-x-2 px-3 pb-1 pl-12.5 text-sm text-ink-2">
                  {n.k === 'shadow' ? say(ORDERS.shadow) : n.k === 'twice' ? say(ORDERS.twice) : <>{say(ORDERS.unequipped, { skill: n.skill })}<Button size="sm" variant="ghost" onClick={() => setEditing(i)}>Swap it</Button></>}
                </p>
              ))}
              {mine && (
                <div className="flex justify-end gap-1 border-t border-line px-2 py-1">
                  <IconButton data-move="-1" label={`Move order ${i + 1} up`} icon={ArrowUp} disabled={i === 0} onClick={() => move(i, -1)} />
                  <IconButton data-move="1" label={`Move order ${i + 1} down`} icon={ArrowDown} disabled={i === orders.rules.length - 1} onClick={() => move(i, 1)} />
                  <IconButton label={`Clear order ${i + 1}`} icon={X} onClick={() => { sfx.play('whoosh', { volume: 0.5 }); void save(clearRule(orders, i)); }} />
                </div>
              )}
            </motion.li>
          ))}
          {mine && orders.rules.length < maxRules && (
            <li>
              <Card variant="outline" padded="sm" onClick={() => setEditing(orders.rules.length)}><span className="flex min-h-9 items-center gap-2.5 font-bold"><Plus size={20} aria-hidden />{say(ORDERS.add)}</span></Card>
            </li>
          )}
          <li className="rounded-card bg-surface-2 px-4 py-3 text-sm font-semibold text-ink-2">{say(ORDERS.otherwise, { stance: stance.toLowerCase() })}</li>
        </ol>
        {mine && maxRules === 3 && has('rpg-lodge') && <p className="mt-2 text-sm text-ink-2">{say(ORDERS.fourth)}</p>}
      </Section>

      {mine && (
        <div className="sticky -bottom-[calc(1.75rem+env(safe-area-inset-bottom,0px))] z-10 -mx-4 -mb-[calc(1.75rem+env(safe-area-inset-bottom,0px))] flex flex-col gap-1 border-t border-line bg-bg px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
          <Button block icon={Eye} loading={!snapshot} onClick={() => { setShot(party.snapshot()); setTrying(true); }}>{say(ORDERS.watch)}</Button>
          <Button block size="sm" variant="ghost" disabled={same(orders, suggested)} onClick={() => void suggest()}>{say(ORDERS.use, { calling: CALLING_LABEL[hero.calling] })}</Button>
        </div>
      )}
      {editing !== undefined && (
        <RuleSheet hero={hero} orders={orders} at={editing} maxRules={maxRules} onClose={() => setEditing(undefined)} onDone={(next) => { setEditing(undefined); void save(next); }} />
      )}
      {trying && shot && <TryItHeld hero={hero} orders={orders} partnerOrders={partnerOrders ?? frayOrders} snapshot={shot} onClose={() => setTrying(false)} />}
    </div>
  );
}

/** Holds on to what was true when the sheet opened, so nothing in the background starts it over. */
function TryItHeld(p: Parameters<typeof TryIt>[0]): JSX.Element {
  const [first] = useState(p);
  return <TryIt {...first} onClose={p.onClose} />;
}
