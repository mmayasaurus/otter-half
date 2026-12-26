// Barnaby deals in pairs: one price, one for each of us. Prices and goods are on the table before anybody pays.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { useWallet } from '@/core/services';
import { now, useCollection, useDoc } from '@/core/sdk';
import { Button, Card, Currency, Sheet, toast } from '@/core/ui';
import { ItemIcon, MaterialIcon } from '@/kits/rpg-art';
import { NpcPortrait } from '@/kits/rpg-art-world';
import { loadCore } from '@/kits/rpg-content';
import type { ConditionDef, Id, ItemBaseDef, ItemInstance } from '@/kits/rpg-engine';
import { useEquipped, useMaterials } from '@/kits/rpg-save';
import type { RunDoc } from '@/kits/rpg-save';
import { ItemCard, RARITY_LABEL, RpgNotice, RpgScreen, rpgHaptics, rpgSfx } from '@/kits/rpg-ui';
import { buyGood, finishTrader, setUpStall, stepUp } from '../data';
import type { BuyResult } from '../data';
import { conditionNumber, materialOf, pricesOf, traderOf } from '../logic/adapt';
import { BACK, buildStall, leftOf, newSale } from '../logic/stall';
import { COLL } from '../logic/types';
import type { KitLogDoc, StallDoc, StallGood } from '../logic/types';
import type { Road } from '../road';
import { SETS, SHELLS, say } from '../strings';
import { tellError } from './bits';

const instance = (g: Extract<StallGood, { k: 'item' }>, me: string): ItemInstance =>
  ({ v: 1, uid: `stall-${g.id}`, ownerId: me, foundBy: me, foundAt: 0, ...g.seed }) as ItemInstance;
const nameOfGood = (road: Road, g: StallGood): string => (g.k === 'item' ? road.index?.get<ItemBaseDef>('item', g.seed.baseId)?.name ?? g.seed.baseId
  : materialOf(road.index, g.materialId)?.name ?? g.materialId);
const perHero = (g: StallGood): number => (g.k === 'mat' ? g.n : 1);

/** Puts the awning up if nobody has yet. */
function useStall(road: Road, run: RunDoc): StallDoc | undefined {
  const { deps, index, ch, exp, online, seats } = road;
  const { data: stall, loading } = useDoc<StallDoc>(COLL.stalls, run.id);
  const logs = useCollection<KitLogDoc>(COLL.kitlog);
  const mineHeld = useMaterials(seats.a);
  const theirs = useMaterials(seats.b ?? '-');
  const held = useRef<Record<Id, number>>({});
  held.current = Object.fromEntries([...new Set([...Object.keys(mineHeld), ...Object.keys(theirs)])].map((id) => [id, (mineHeld[id] ?? 0) + (seats.b ? theirs[id] ?? 0 : 0)]));
  const lately = (m: string | null): KitLogDoc['lately'][number] | undefined => (m ? logs.docs.find((d) => d.id === m)?.data.lately[0] : undefined);
  const owners = [lately(seats.a), lately(seats.b)];
  const latest = useRef(owners);
  latest.current = owners;
  const blocked = Boolean(stall) || loading || logs.loading || !road.ready || !online || !index || run.status !== 'open';
  useEffect(() => {
    if (blocked || !index) return;
    let live = true;
    void loadCore().then((core) => {
      if (!live) return undefined;
      const far = exp.buffs.map((b) => index.get<ConditionDef>('condition', b)).filter((c) => c?.kind === 'far-line');
      return setUpStall(deps, run.id, () => buildStall({
        runId: run.id, expeditionId: exp.id, seedKey: run.seedKey, level: run.level, chapterIndex: ch?.index ?? 0, trader: traderOf(index, run.defId), index,
        prices: pricesOf(core.tuning), traderPct: conditionNumber([ch?.condition, ...far], 'traderPct'), held: held.current, lately: latest.current,
        spare: { greetings: SETS.greeting.length, shells: SHELLS }, now: now(),
      }));
    }).catch(tellError);
    return () => { live = false; };
  }, [blocked, index, deps, run, exp, ch]);
  const open = run.status === 'open';
  useEffect(() => { if (stall && open) stepUp(deps, stall).catch(tellError); }, [stall, open, deps]);
  return stall ? { ...stall, sold: stall.sold ?? {}, here: stall.here ?? {} } : undefined;
}

function GoodRow({ road, stall, good, onOpen }: { road: Road; stall: StallDoc; good: StallGood; onOpen(): void }): JSX.Element {
  const left = leftOf(stall, good);
  const base = good.k === 'item' ? road.index?.get<ItemBaseDef>('item', good.seed.baseId) : undefined;
  return (
    <li>
      <button type="button" onClick={onOpen} data-good={good.id} className="flex min-h-16 w-full items-center gap-3 border-b border-line px-3 py-2.5 text-left last:border-0 active:bg-surface-2">
        <span className={left ? 'flex-none' : 'flex-none opacity-50'}>
          {good.k === 'item' ? <ItemIcon baseId={base?.art ?? good.seed.baseId} rarity={good.seed.rarity} size={50} /> : <MaterialIcon id={good.materialId} size={46} />}
        </span>
        <span className="min-w-0 flex-1">
          {good.id === BACK && <span className="mb-0.5 inline-block rounded-pill bg-accent-soft px-2 py-0.5 text-xs font-bold">{say('trade.back')}</span>}
          <span className="block leading-tight font-bold wrap-anywhere">{nameOfGood(road, good)}</span>
          <span className="block text-sm text-ink-2">{[good.k === 'item' && RARITY_LABEL[good.seed.rarity], say('trade.each', { n: perHero(good) }), say('trade.left', { n: left })].filter(Boolean).join(' · ')}</span>
        </span>
        <span className="flex-none"><Currency kind="shells" amount={good.shells} pill /></span>
      </button>
    </li>
  );
}

function GoodSheet({ road, run, stall, good, onClose }: { road: Road; run: RunDoc; stall: StallDoc | undefined; good: StallGood | null; onClose(): void }): JSX.Element {
  const { shells } = useWallet();
  const { deps, online, me, index, paired, theirName } = road;
  const worn = useEquipped(me);
  const [busy, setBusy] = useState(false);
  const [kept, keep] = useState(good);
  if (good && good !== kept) keep(good);
  const g = good ?? kept;
  if (!g || !stall) return <Sheet open={false} onClose={onClose} label={say('trade.title')}>{null}</Sheet>;
  const left = leftOf(stall, g);
  const short = g.shells - shells;
  const base = g.k === 'item' ? index?.get<ItemBaseDef>('item', g.seed.baseId) : undefined;
  const mine = base ? worn[base.slot] : undefined;
  const mineBase = mine && index?.get<ItemBaseDef>('item', mine.baseId);
  const mat = g.k === 'mat' ? materialOf(index, g.materialId) : undefined;
  const told: Partial<Record<BuyResult, string>> = {
    bought: paired ? say('trade.bought', { partner: theirName }) : say('trade.bought.solo'), beaten: say('trade.beaten', { partner: theirName }), offline: say('trade.offline'), gone: say('trade.sold'),
  };
  const buy = (): void => {
    setBusy(true);
    buyGood(deps, run.id, g.id).then((r) => {
      if (r === 'bought') { sfx.play('coin'); rpgHaptics.cash(); onClose(); } else if (r === 'beaten' || r === 'gone') onClose();
      const line = told[r];
      if (line) toast(line, { key: 'stall' });
    }, tellError).finally(() => setBusy(false));
  };
  return (
    <Sheet
      open={good !== null} onClose={onClose} title={nameOfGood(road, g)} tone="adventure"
      footer={(
        <div className="flex flex-col gap-2">
          <Button block size="lg" loading={busy} disabled={left === 0 || short > 0 || !online} onClick={buy}>
            {left === 0 ? say('trade.sold') : short > 0 ? say('trade.more', { n: short }) : say('trade.buy', { n: g.shells })}
          </Button>
          {!online && <p className="text-center text-sm text-ink-2">{say('trade.offline')}</p>}
        </div>
      )}
    >
      <div className="flex flex-col gap-3 pb-2">
        {g.id === BACK && <p className="leading-snug italic">{SETS.back[0]}</p>}
        {g.k === 'item' && base && <ItemCard item={instance(g, me)} base={base} {...(mine && mineBase ? { compareTo: mine, compareBase: mineBase } : {})} />}
        {mat && <div className="flex items-center gap-4"><MaterialIcon id={mat.id} size={72} /><p className="min-w-0 flex-1 leading-snug">{(mat.buffId && index?.get<ConditionDef>('condition', mat.buffId)?.desc) || mat.desc}</p></div>}
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-ink-2"><span>{say('trade.each', { n: perHero(g) })}</span><span>{say('trade.left', { n: left })}</span></p>
      </div>
    </Sheet>
  );
}

export default function Trader({ road, run }: { road: Road; run: RunDoc }): JSX.Element {
  const { exp, ch, index, deps, online, theirName, me } = road;
  const { shells } = useWallet();
  const stall = useStall(road, run);
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [news, setNews] = useState<string | null>(null);
  const [duck, setDuck] = useState(0);
  const greetings = useMemo(() => traderOf(index, run.defId)?.greetings ?? [], [index, run.defId]);
  const back = (): void => go(run.returnTo);

  // the partner bought something while I was looking: Barnaby ducks under for the other one
  const before = useRef<StallDoc | undefined>(undefined);
  useEffect(() => {
    const was = before.current;
    before.current = stall;
    const sale = was && stall ? newSale(was, stall, me) : null;
    const good = sale && stall?.goods.find((g) => g.id === sale.slot);
    if (stall && was && Object.keys(stall.sold).length && JSON.stringify(stall.sold) !== JSON.stringify(was.sold)) setDuck((n) => n + 1);
    if (good) {
      setNews(say('trade.theirs', { partner: theirName, item: nameOfGood(road, good) }, { maxLen: 60 }));
      sfx.play('coin', { volume: 0.5 });
    }
  }, [stall, me, theirName, road]);

  const closed = exp.status !== 'active' || (!stall && run.status !== 'open');
  const bye = (): void => {
    if (run.status === 'done' || exp.status !== 'active') { back(); return; }
    setBusy(true);
    finishTrader(deps, run.id).then(() => { rpgSfx.settle(); back(); }, tellError).finally(() => setBusy(false));
  };
  const greeting = stall ? (greetings.length ? greetings : SETS.greeting)[stall.greetingId % (greetings.length || SETS.greeting.length)]! : say('trade.wait');
  const open_ = run.status === 'open' && !closed;
  return (
    <RpgScreen
      title={say('trade.title')} subtitle={stall?.shell ? say('trade.shell', { shell: stall.shell }, { maxLen: 40 }) : ''} regionId={ch?.regionId ?? exp.chapterId} back={run.returnTo} party={road.view}
      {...(road.names ? { names: road.names } : {})}
      actions={<span aria-label={say('trade.purse')} role="group" data-testid="purse" data-shells={shells}><Currency kind="shells" amount={shells} pill /></span>}
      footer={(
        <div className="flex flex-col gap-1">
          <Button block size="lg" loading={busy} disabled={open_ && !online} onClick={bye}>{say(open_ ? 'trade.bye' : 'trade.map')}</Button>
          {open_ && !online && <p className="text-center text-sm text-ink-2">{say('trade.offline')}</p>}
        </div>
      )}
    >
      <div className="flex flex-col gap-4" data-testid="stall">
        <div className="flex items-end gap-3">
          <span key={duck} className={duck ? 'exp-duck flex-none' : 'flex-none'}><NpcPortrait npcId="barnaby-crank" regionId={ch?.regionId ?? 'pebble-harbor'} expression={duck ? 'pleased' : 'plain'} size={116} decorative /></span>
          <p className="exp-paper mb-3 min-w-0 flex-1 p-3 font-display text-lg leading-snug">{closed ? say('trade.over') : greeting}</p>
        </div>
        {!closed && !stall && <RpgNotice kind={online ? 'loading' : 'offline'} {...(online ? {} : { detail: say('trade.offline') })} compact />}
        {!closed && stall && (
          <>
            <p className="text-sm leading-snug text-ink-2">{say('trade.pairs')}</p>
            <Card padded={false}><ul>{stall.goods.map((g) => <GoodRow key={g.id} road={road} stall={stall} good={g} onOpen={() => setOpen(g.id)} />)}</ul></Card>
            {!online && <p role="status" className="text-center text-sm font-semibold">{say('trade.offline')}</p>}
          </>
        )}
        <p role="status" aria-live="polite" className="min-h-6 text-center font-semibold" data-testid="stall-news">{news}</p>
      </div>
      <GoodSheet road={road} run={run} stall={stall} good={stall?.goods.find((g) => g.id === open) ?? null} onClose={() => setOpen(null)} />
    </RpgScreen>
  );
}
