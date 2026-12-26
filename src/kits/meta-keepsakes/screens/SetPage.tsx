// One collection: the tide pool, the album or the shelf, the market, the reward (spec 4.10, 4.16).
import { useState } from 'react';
import { go } from '@/core/nav';
import { OfflineError } from '@/core/sdk';
import { useWallet } from '@/core/services';
import { Badge, Button, Card, Currency, Screen, Section, Sheet, Stack, toast } from '@/core/ui';
import { ItemArt } from '../art';
import { Stamp, itemLabel } from '../components';
import { ITEM_VALUE, SET_SHELLS } from '../config';
import { useLogbook, useWorld } from '../context';
import { useSet } from '../hooks';
import { isFound, isHalves, isKept, joinablePairs, twinOf, winnerOf } from '../sets';
import { UNDO_MS } from '../setOps';
import { t } from '../strings';
import type { SetDef, SetItem } from '../types';
import { MissingPage, useDateOf } from './bits';
import { FreshHalf, JoinPair, Whole, useFresh, useJustCompleted } from './join';

function BuySheet({ item, onClose }: { item: SetItem | null; onClose: () => void }) {
  const { core, keepsakes, sets } = useLogbook();
  const purse = useWallet().shells;
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const price = ITEM_VALUE[item?.rarity ?? 'common'];
  const close = (): void => {
    setNote(null);
    onClose();
  };
  const buy = async (): Promise<void> => {
    if (!item) return;
    setBusy(true);
    setNote(null);
    try {
      const got = await keepsakes.buyHalf(item.id);
      if (got.ok) {
        const { ledgerId } = got;
        close();
        toast(t('buy.done', { name: item.name }), {
          icon: item.icon, duration: UNDO_MS,
          ...(ledgerId ? {
            action: {
              label: t('btn.undo'),
              onClick: () => void sets.undoBuy(item.id, ledgerId).then((back) => {
                if (back) toast(t('buy.undone', { n: price }), { icon: '🐚' });
              }, (error: unknown) => {
                core.ports.report('putting a half back', error);
                toast(t(error instanceof OfflineError ? 'buy.undo.offline' : 'buy.undo.failed'), { icon: '🐚' });
              }),
            },
          } : {}),
        });
      } else if (got.reason === 'offline') setNote(t('buy.offline'));
      else if (got.reason === 'insufficient') setNote(t('buy.short', { n: Math.max(1, price - purse) }));
      else setNote(t('buy.gone'));
    } catch (error) {
      core.ports.report('a purchase', error);
      setNote(t('buy.failed'));
    } finally {
      setBusy(false);
    }
  };
  const half = t(item?.half === 'left' ? 'sets.side.left' : 'sets.side.right');
  return (
    <Sheet
      open={item !== null} onClose={close} title={t('buy.title')}
      footer={(
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" onClick={close}>{t('btn.notnow')}</Button>
          <Button className="flex-1" loading={busy} onClick={() => void buy()}>{t('btn.buy')}</Button>
        </div>
      )}
    >
      {item && (
        <div className="flex flex-col items-center gap-3 text-center">
          <ItemArt item={item} size={120} />
          <p className="text-ink">{t('buy.body', { half, name: item.name })}</p>
          <Currency kind="shells" amount={price} size="lg" pill showLabel />
          {note && <p role="status" className="font-bold text-ink">{note}</p>}
        </div>
      )}
    </Sheet>
  );
}

function FoundSheet({ item, onClose }: { item: SetItem | null; onClose: () => void }) {
  const world = useWorld();
  const { core: { registry } } = useLogbook();
  const date = useDateOf();
  const def = item && registry.item(item.id)?.set;
  const parts = item && def ? [item, twinOf(def, item)].filter((i): i is SetItem => i !== undefined) : [];
  const placed = item ? world?.item(item.id)?.placed?.at : undefined;
  return (
    <Sheet open={item !== null} onClose={onClose} title={item?.name ?? ''}>
      {item && world && (
        <div className="flex flex-col items-center gap-3 pb-2 text-center">
          <ItemArt item={item} size={148} whole={placed !== undefined || !item.half} />
          {item.note && <p className="max-w-72 font-display text-lg leading-snug text-balance text-ink italic">{item.note}</p>}
          <Badge>{t(`sets.rare.${item.rarity ?? 'common'}`)}</Badge>
          <div className="text-sm text-ink-2">
            {parts.map((part) => {
              const draw = winnerOf(world.item(part.id))?.draw;
              if (!draw) return null;
              const when = { date: date(draw.at) };
              return (
                <p key={part.id}>
                  {draw.by === world.who.me ? t('sets.foundYou', when) : t('sets.found', { ...when, name: world.who.names[draw.by] ?? '' })}
                </p>
              );
            })}
            {placed !== undefined && <p>{t('sets.joined', { date: date(placed) })}</p>}
          </div>
        </div>
      )}
    </Sheet>
  );
}

function MarketButton({ item, onBuy }: { item: SetItem; onBuy: (item: SetItem) => void }) {
  return (
    <button
      type="button" onClick={() => onBuy(item)} aria-label={`${itemLabel({ ...item }, 'missing')}. ${t('sets.market')}, ${t('buy.price', { n: ITEM_VALUE[item.rarity ?? 'common'] })}`}
      className="mt-1 flex min-h-11 w-full flex-col items-center justify-center gap-0.5 rounded-control bg-shell-soft px-2 py-1.5 text-center active:translate-y-px"
    >
      <span className="text-xs leading-tight font-semibold text-ink">{t('sets.market')}</span>
      <Currency kind="shells" amount={ITEM_VALUE[item.rarity ?? 'common']} size="sm" />
    </button>
  );
}

/** One whole of the album: joined, half there, or an empty place. */
function AlbumTile({ def, left, right, justJoined, onOpen, onBuy }: {
  def: SetDef; left: SetItem; right: SetItem; justJoined: boolean; onOpen: (item: SetItem) => void; onBuy: (item: SetItem) => void;
}) {
  const world = useWorld();
  if (!world) return null;
  const kept = isKept(left, world.item(left.id));
  const found = [left, right].map((item) => isFound(world.item(item.id)));
  const { open } = world.setView(def);
  const forSale = [left, right].find((item) => open.includes(item.id));
  const art = kept ? (
    <Whole left={left} right={right} size={92} justJoined={justJoined} />
  ) : (
    <span className="mk-join" aria-hidden="true">
      <ItemArt item={left} size={92} ghost={!found[0]} />
      <ItemArt item={right} size={92} ghost={!found[1]} />
    </span>
  );
  const name = kept || found.includes(true) ? left.name : '?';
  const body = (
    <>
      {art}
      <span className="mt-1 text-center text-sm leading-tight font-bold break-words text-ink">{name}</span>
      {!kept && found.includes(true) && <span className="text-xs text-ink-2">{t('sets.pooled')}</span>}
    </>
  );
  return (
    <Card as="li" padded="sm" variant={kept ? 'raised' : 'outline'} className="flex flex-col items-center">
      {kept || found.includes(true)
        ? <button type="button" className="flex w-full flex-1 flex-col items-center justify-center" onClick={() => onOpen(found[0] ? left : right)}>{body}</button>
        : <div className="flex w-full flex-1 flex-col items-center justify-center" role="img" aria-label={t('sets.unknown')}>{body}</div>}
      {forSale && <MarketButton item={forSale} onBuy={onBuy} />}
    </Card>
  );
}

const GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,8.75rem),1fr))] gap-3';

export function SetPage({ id }: { id: string }) {
  const world = useWorld();
  const view = useSet(id);
  const [open, setOpen] = useState<SetItem | null>(null);
  const [buying, setBuying] = useState<SetItem | null>(null);
  const joined = useFresh(view.have);
  const thump = useJustCompleted(view.complete);
  const date = useDateOf();
  const { def } = view;
  if (!world) return null;
  if (!def) return <MissingPage />;
  const halves = isHalves(def);
  const pairs = joinablePairs(def, world.item);
  const paired = new Set(pairs.flat().map((item) => item.id));
  const lone = def.items.filter((item) => view.pool.includes(item.id) && !paired.has(item.id));
  const wholes = def.items.filter((item) => item.half === 'left').map((left) => [left, twinOf(def, left)!] as const);
  const delivered = world.set(def.id)?.rewardDelivered === true;
  const label = def.rewardLabel;
  const reward = !view.complete
    ? label ? t('sets.reward.extra', { n: SET_SHELLS, label }) : t('sets.reward', { n: SET_SHELLS })
    : label ? t(delivered || def.moduleId === 'meta-keepsakes' ? 'sets.delivered' : 'sets.onway', { label }) : null;
  return (
    <Screen title={def.title} subtitle={t('sets.progress', { a: view.have.length, b: view.total })}>
      <Stack gap={6}>
        <div className="text-center">
          {def.blurb && <p className="font-display text-lg leading-snug text-balance text-ink italic">{def.blurb}</p>}
          {view.complete
            ? (
              <p className="mt-3 flex flex-col items-center gap-2">
                <Stamp thump={thump}>{t('sets.complete')}</Stamp>
                {view.completedAt !== undefined && <span className="text-sm text-ink-2">{t('sets.completeOn', { date: date(view.completedAt) })}</span>}
              </p>
            )
            : def.hint && <p className="mt-1 text-[0.95rem] text-ink-2">{def.hint}</p>}
        </div>
        {halves && !view.complete && (
          <Section title={t('sets.pool')} {...(view.pool.length > 0 ? { description: t('sets.pool.sub') } : {})}>
            <Card tone="cove">
              {view.pool.length === 0 ? <p className="text-center text-ink-2">{t('sets.pool.empty')}</p> : (
                <Stack gap={3}>
                  {pairs.map(([left, right]) => <JoinPair key={left.id} left={left} right={right} />)}
                  {lone.length > 0 && (
                    <ul className="flex flex-wrap items-start justify-center gap-x-4 gap-y-3">
                      {lone.map((item) => (
                        <li key={item.id}>
                          <button type="button" className="flex w-24 flex-col items-center text-center" onClick={() => setOpen(item)}>
                            <FreshHalf item={item} size={64} />
                            <span className="text-xs leading-tight font-bold text-ink">{itemLabel(item, 'kept')}</span>
                            <span className="text-xs leading-tight text-ink-2">{t(item.half === 'left' ? 'sets.side.left' : 'sets.side.right')}</span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </Stack>
              )}
            </Card>
          </Section>
        )}
        <Section title={t(halves ? 'sets.album' : 'sets.items')}>
          <ul className={GRID}>
            {halves
              ? wholes.map(([left, right]) => (
                <AlbumTile key={left.id} def={def} left={left} right={right} justJoined={joined.has(left.id)} onOpen={setOpen} onBuy={setBuying} />
              ))
              : def.items.map((item) => {
                const has = isFound(world.item(item.id));
                const body = (
                  <>
                    <ItemArt item={item} size={84} ghost={!has} />
                    <span className="mt-1 text-center text-sm leading-tight font-bold break-words text-ink">{has ? item.name : t('sets.unknown')}</span>
                  </>
                );
                return (
                  <Card as="li" key={item.id} padded="sm" variant={has ? 'raised' : 'outline'}>
                    {has
                      ? <button type="button" className="flex min-h-28 w-full flex-col items-center justify-center" onClick={() => setOpen(item)}>{body}</button>
                      : <div className="flex min-h-28 w-full flex-col items-center justify-center">{body}</div>}
                  </Card>
                );
              })}
          </ul>
        </Section>
        {(view.complete || reward) && (
          <div className="flex flex-col gap-1 text-center text-[0.95rem] text-ink-2">
            {view.complete && <p>{t('sets.paid', { n: SET_SHELLS })}</p>}
            {reward && <p>{reward}</p>}
          </div>
        )}
        {def.link && !view.complete && <Button variant="secondary" block onClick={() => go(def.link!)}>{t('sets.more')}</Button>}
      </Stack>
      <FoundSheet item={open} onClose={() => setOpen(null)} />
      <BuySheet item={buying} onClose={() => setBuying(null)} />
    </Screen>
  );
}
