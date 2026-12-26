// A chest with a loop on each side, and room for one of two baskets.
import { useMemo, useRef, useState } from 'react';
import type { JSX } from 'react';
import { sfx } from '@/core/fx';
import { go } from '@/core/nav';
import { useDoc } from '@/core/sdk';
import { Button, cx } from '@/core/ui';
import { MaterialIcon } from '@/kits/rpg-art';
import { RegionBackdrop } from '@/kits/rpg-art-world';
import { useItems, useReceipt } from '@/kits/rpg-save';
import type { RunDoc } from '@/kits/rpg-save';
import { RewardSummary, RpgScreen, rpgHaptics, rpgSfx } from '@/kits/rpg-ui';
import { leanTo, liftLid, takeBasket } from '../data';
import { cacheOf, materialOf } from '../logic/adapt';
import { basketsOf } from '../logic/cache';
import { COLL } from '../logic/types';
import type { CacheDoc } from '../logic/types';
import { pickLine } from '../road';
import type { Road } from '../road';
import { SETS, say } from '../strings';
import { PawIcon, tellError } from './bits';

const HOLD_MS = 400;

function Chest({ open, onLift }: { open: boolean; onLift(): void }): JSX.Element {
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const drop = (): void => clearTimeout(timer.current);
  return (
    <button
      type="button" disabled={open} aria-label={say('cache.lid')} onClick={onLift} data-testid="chest" data-open={open}
      onPointerDown={() => { timer.current = setTimeout(onLift, HOLD_MS); }} onPointerUp={drop} onPointerLeave={drop} onPointerCancel={drop}
      className="mx-auto block w-64 max-w-full transition-transform active:scale-[0.98]"
    >
      <svg viewBox="0 0 220 170" className="w-full overflow-visible" aria-hidden="true" strokeLinecap="round" strokeLinejoin="round">
        <ellipse cx="110" cy="156" rx="92" ry="10" fill="rgb(var(--oh-shadow-rgb) / 0.18)" />
        <path d="M34 84h152l-8 66c-1 6-4 8-10 8H52c-6 0-9-2-10-8Z" fill="var(--oh-accent-soft)" stroke="var(--oh-ink)" strokeWidth="4" />
        <path d="M37 104h146M40 126h140" stroke="var(--oh-ink-3)" strokeWidth="2.5" fill="none" />
        <path d="M66 86v70M154 86v70" stroke="var(--oh-ink-2)" strokeWidth="7" fill="none" />
        {open && <path d="M42 84c10-22 24-14 32-22s18 6 28-4 20 6 30-2 22 6 28 4 14 10 18 24Z" fill="var(--oh-surface)" stroke="var(--oh-ink-2)" strokeWidth="3" />}
        <g className="exp-lid" style={{ rotate: open ? '-24deg' : '0deg', transformBox: 'view-box' }}>
          <path d="M30 84c0-46 30-58 80-58s80 12 80 58Z" fill="var(--oh-accent-soft)" stroke="var(--oh-ink)" strokeWidth="4" />
          <path d="M66 33v50M154 33v50" stroke="var(--oh-ink-2)" strokeWidth="7" fill="none" />
          <path d="M44 62c30-10 100-10 132 0" stroke="var(--oh-ink-3)" strokeWidth="2.5" fill="none" />
          {!open && <path d="M98 84v14c0 8 24 8 24 0V84Z" fill="var(--oh-surface)" stroke="var(--oh-ink)" strokeWidth="4" />}
        </g>
        <path d="M34 104c-22-6-28 26-4 24M186 104c22-6 28 26 4 24" fill="none" stroke="var(--oh-together)" strokeWidth="6" />
      </svg>
    </button>
  );
}

export default function Cache({ road, run }: { road: Road; run: RunDoc }): JSX.Element {
  const { exp, ch, index, deps, online, me, partner, theirName } = road;
  const { data } = useDoc<CacheDoc>(COLL.caches, run.id);
  const receipt = useReceipt(`run.${run.id}`);
  const items = useItems({});
  const [busy, setBusy] = useState(false);
  const lifted = useRef(false);
  const baskets = useMemo(() => basketsOf(run.seedKey, ch?.index ?? 0), [run.seedKey, ch?.index]);
  const cache = useMemo(() => (index ? cacheOf(index, run.defId, ch?.region) : null), [index, run.defId, ch]);
  const open = Boolean(data?.lid) || run.status === 'done';
  const mine = data?.lean?.[me];
  const theirs = partner ? data?.lean?.[partner] : undefined;
  const nameOf = (id: string): string => materialOf(index, id)?.name ?? id;
  const back = (): void => go(run.returnTo);

  const lift = (): void => {
    if (open || lifted.current) return;
    lifted.current = true;
    rpgSfx.knot();
    rpgHaptics.flourish();
    liftLid(deps, run.id).catch(tellError);
  };
  const take = (): void => {
    if (mine === undefined || !cache) return;
    setBusy(true);
    takeBasket(deps, run, baskets[mine], cache).catch(tellError).finally(() => setBusy(false));
  };
  const line = pickLine(cache?.finds.length ? cache.finds : SETS.lid, run.id);
  const done = run.status === 'done';
  return (
    <RpgScreen
      title={say('cache.title')} subtitle={road.title} regionId={ch?.regionId ?? exp.chapterId} back={run.returnTo} party={road.view} {...(road.names ? { names: road.names } : {})}
      footer={done ? (receipt ? undefined : <Button block size="lg" onClick={back}>{say('trade.map')}</Button>) : open ? (
        <div className="flex flex-col gap-1">
          <Button block size="lg" loading={busy} disabled={mine === undefined || !online || !cache} onClick={take}>{say(mine === undefined ? 'cache.choose' : 'cache.take')}</Button>
          {!online && <p className="text-center text-sm text-ink-2">{say('cache.offline')}</p>}
        </div>
      ) : <Button block size="lg" onClick={lift}>{say('cache.lid')}</Button>}
    >
      <div className="flex flex-col gap-4" data-testid="cache" data-state={done ? 'done' : open ? 'open' : 'closed'}>
        <div className="relative isolate -mx-4 -mt-4 overflow-hidden px-4 pt-14 pb-3">
          <div className="absolute inset-0 -z-10" aria-hidden="true"><RegionBackdrop regionId={ch?.regionId ?? 'pebble-harbor'} variant="camp" decorative still /></div>
          <Chest open={open} onLift={lift} />
        </div>
        <p className="text-center font-display text-lg leading-snug font-semibold" aria-live="polite">{open ? line : say('cache.lead')}</p>
        {!open && <p className="-mt-2 text-center text-sm text-ink-2">{say('cache.hint')}</p>}
        {open && !done && (
          <>
            <p className="text-center leading-snug text-ink-2">{say('cache.pick')}</p>
            <div className="grid grid-cols-2 gap-3" role="group" aria-label={say('cache.pick')}>
              {baskets.map((b, i) => (
                <button
                  key={b.materialId} type="button" aria-pressed={mine === i} data-basket={i}
                  onClick={() => { sfx.play('place'); leanTo(deps, run.id, i as 0 | 1).catch(tellError); }}
                  className={cx('exp-rise relative flex min-h-36 flex-col items-center justify-center gap-1.5 rounded-card border-3 bg-surface p-3 text-center transition-transform active:scale-95', mine === i ? 'border-adventure shadow-pop' : 'border-line shadow-card')}
                >
                  <MaterialIcon id={b.materialId} size={64} />
                  <span className="leading-tight font-bold wrap-anywhere">{`${nameOf(b.materialId)} ×${b.n}`}</span>
                  {mine === i && <span className="flex items-center gap-1 text-xs font-bold text-adventure"><PawIcon size={14} />{say('cache.mine')}</span>}
                  {theirs === i && <span className="exp-rise flex items-center gap-1 text-xs font-bold text-together"><PawIcon size={14} />{say('cache.lean', { partner: theirName })}</span>}
                </button>
              ))}
            </div>
          </>
        )}
        {done && !receipt && <p className="text-center text-ink-2">{say('cache.done')}</p>}
        {done && data?.took && data.took.by !== me && <p className="text-center font-semibold" data-testid="cache-by">{say('cache.theirs', { partner: road.nameOf(data.took.by), material: nameOf(data.took.materialId) })}</p>}
        {done && receipt && <RewardSummary bundle={receipt} item={(uid) => items.find((it) => it.uid === uid)} forBoth onDone={back} doneLabel={say('cache.onward')} />}
      </div>
    </RpgScreen>
  );
}
