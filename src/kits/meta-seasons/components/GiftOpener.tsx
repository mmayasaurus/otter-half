// P1 and P2: opening a gift, opening them all, and seeing what a partner opened. Claims happen here once; replays
// only show the card again.
import { type ReactElement, type ReactNode, useCallback, useRef, useState } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { Button, Currency, Dialog, OtterAvatar } from '@/core/ui';
import { PATH_HEADLINE_STEP, PATH_KEY_AMOUNTS, PATH_STEPS, pathById } from '../content/paths';
import { useSnap } from '../hooks';
import { claimAll, claimStep, claimTide } from '../paths/claims';
import { TIDE_RETURN_KEY, type TideGift } from '../paths/tidegifts';
import { almanacCore } from '../store';
import { t } from '../strings';
import type { PathStep, TideDef } from '../types';
import { haulOf } from '../words';
import { OpenedBox } from './art';
import { pathTone } from './tones';

export interface OpenedGift {
  title: string;
  icon?: string;
  blurb?: string;
  reward: PathStep['reward'];
  kicker: string;
  tone: string;
  headline?: boolean;
  by: 'me' | 'partner';
  /** Opened earlier; the partner line would be out of date. */
  replay?: boolean;
}

/** Shells and Pearls as chips. Shells are each partner's share; the wallet they share gets both. */
export function RewardLine({ reward }: { reward: PathStep['reward'] }): ReactElement | null {
  if (!reward.shells && !reward.pearls) return null;
  return (
    <span className="flex flex-wrap items-center justify-center gap-3">
      {reward.shells ? (
        <span className="flex flex-col items-center gap-1">
          <Currency kind="shells" amount={reward.shells} signed pill size="lg" showLabel />
          <span className="text-sm text-ink-2">{t('open.each')}</span>
        </span>
      ) : null}
      {reward.pearls ? (
        <span className="flex flex-col items-center gap-1">
          <Currency kind="pearls" amount={reward.pearls} signed pill size="lg" showLabel />
          <span className="text-sm text-ink-2">{t('open.raft')}</span>
        </span>
      ) : null}
    </span>
  );
}

export function giftOfStep(pathId: string, n: number, by: 'me' | 'partner', replay?: boolean): OpenedGift {
  const path = pathById(pathId)!;
  const step = path.steps[n - 1];
  return {
    title: step.name ?? t('node.sheet.title', { n }), icon: step.icon, blurb: step.blurb, reward: step.reward,
    kicker: n === PATH_HEADLINE_STEP ? t('open.headline') : n === PATH_STEPS ? t('open.finish') : step.name ? t('open.step', { n, path: path.title }) : path.title,
    tone: pathTone(pathId), headline: n === PATH_HEADLINE_STEP || n === PATH_STEPS, by, replay,
  };
}

export function giftOfTide(tide: TideDef, kind: 'tide' | 'tide-return', by: 'me' | 'partner', replay?: boolean): OpenedGift {
  const { gift, title } = tide;
  return kind === 'tide'
    ? { title: gift.name, icon: gift.icon, blurb: gift.blurb, reward: { itemRef: gift.itemRef }, kicker: title, tone: 'cove', by, replay }
    : { title: t('open.tideAgain'), reward: { shells: PATH_KEY_AMOUNTS[TIDE_RETURN_KEY].shells }, kicker: title, tone: 'cove', by, replay };
}

function ring(g: OpenedGift): void {
  if (g.headline) {
    sfx.play('levelup');
    haptics.success();
    celebrate('stars');
    return;
  }
  sfx.play('pop');
  haptics.light();
  if (g.reward.pearls) sfx.play('pearl');
  else if (g.reward.shells) sfx.play('coin');
}

/** The medallion an item rises on; the headline gets slow rays behind it and both otters below. */
function Medallion({ gift }: { gift: OpenedGift }): ReactNode {
  const { me, partner } = useSnap().people;
  const reduced = useReducedMotion();
  const size = gift.headline ? 148 : 112;
  if (!gift.icon) {
    return <span className="al-pop grid size-28 place-items-center rounded-full bg-tone-soft"><OpenedBox size={88} pearl={!gift.reward.shells} /></span>;
  }
  return (
    <span className="relative grid place-items-center" style={{ width: size + 40, height: size + (gift.headline ? 40 : 12) }}>
      {gift.headline && (
        <svg className="al-spin absolute inset-0 m-auto" width={size + 40} height={size + 40} viewBox="-60 -60 120 120" aria-hidden>
          {Array.from({ length: 12 }, (_, i) => <path key={i} d="M-5 0 0-60 5 0Z" transform={`rotate(${i * 30})`} fill="var(--oh-shell-soft)" />)}
        </svg>
      )}
      <span className="al-pop relative grid place-items-center rounded-full bg-tone-soft" style={{ width: size, height: size, border: '3px solid var(--oh-tone)', fontSize: size * 0.46 }}>
        <span aria-hidden>{gift.icon}</span>
      </span>
      {gift.headline && [me, partner].map((m, i) =>
        m ? (
          <span key={m.id} className="absolute bottom-0" style={i ? { right: 4 } : { left: 4 }}>
            <OtterAvatar look={m.otter} size={48} mood="excited" animated={!reduced} />
          </span>
        ) : null,
      )}
    </span>
  );
}

interface Showing { gifts: OpenedGift[]; at: number; summary?: { steps: PathStep[]; tone: string } }

export function useGiftOpener() {
  const [showing, setShowing] = useState<Showing | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);
  const lock = useRef(false);
  const { people } = useSnap();

  const guard = useCallback(async (id: string, work: () => Promise<void>) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(id);
    setOffline(false);
    try {
      await work();
    } catch (e) {
      console.warn('[almanac] a gift stayed wrapped', e);
      setOffline(true);
    } finally {
      lock.current = false;
      setBusy(null);
    }
  }, []);

  const show = useCallback((gifts: OpenedGift[]) => {
    if (gifts.length === 0) return;
    ring(gifts[0]);
    setShowing({ gifts, at: 0 });
  }, []);

  const open = useCallback((pathId: string, n: number) => guard(`${pathId}.${n}`, async () => {
    const r = await claimStep(almanacCore(), pathId, n);
    if (r.ok) show([giftOfStep(pathId, n, r.by)]);
    else if (r.reason === 'offline') setOffline(true);
  }), [guard, show]);

  const openAll = useCallback((pathId: string) => guard('all', async () => {
    const results = await claimAll(almanacCore(), pathId);
    const done = results.flatMap((r) => (r.ok ? [r.step] : []));
    if (results.some((r) => !r.ok && r.reason === 'offline')) setOffline(true);
    // The two big moments of a path keep their own card, after the pile.
    const big = done.filter((n) => n === PATH_HEADLINE_STEP || n === PATH_STEPS).map((n) => giftOfStep(pathId, n, 'me'));
    if (done.length === 1) show([giftOfStep(pathId, done[0], 'me')]);
    else if (done.length > 1) {
      sfx.play('pop');
      sfx.play('coin');
      haptics.success();
      setShowing({ gifts: big, at: -1, summary: { steps: done.map((n) => pathById(pathId)!.steps[n - 1]), tone: pathTone(pathId) } });
    }
  }), [guard, show]);

  const openTide = useCallback((g: TideGift) => guard(g.claimId, async () => {
    const by = await claimTide(almanacCore(), g);
    if (by === 'offline') setOffline(true);
    else show([giftOfTide(g.tide, g.kind, by)]);
  }), [guard, show]);

  const last = !showing || showing.at >= showing.gifts.length - 1;
  const gift = showing && showing.at >= 0 ? showing.gifts[showing.at] : null;
  const haul = showing?.summary && !gift ? haulOf(showing.summary.steps) : null;
  const next = () => {
    if (!showing || last) return setShowing(null);
    ring(showing.gifts[showing.at + 1]);
    setShowing({ ...showing, at: showing.at + 1 });
  };

  const dialog = (
    <Dialog
      open={showing !== null} onClose={() => setShowing(null)}
      title={gift ? gift.title : haul ? t('open.some', { n: haul.count }) : ''}
      actions={<Button block onClick={next}>{t(last ? 'open.done' : 'open.next')}</Button>}
    >
      {gift && (
        <div key={showing!.at} data-tone={gift.tone} data-gift className="flex flex-col items-center gap-3 text-center">
          <p className="text-sm font-semibold text-ink-2">{gift.kicker}</p>
          <Medallion gift={gift} />
          {gift.blurb && <p className="text-ink">{gift.blurb}</p>}
          <RewardLine reward={gift.reward} />
          {gift.reward.itemRef && <p className="text-sm text-ink-2">{t('open.forBoth')}</p>}
          {gift.by === 'partner' && !gift.replay && people.partner && (
            <p className="text-sm text-ink-2">{t('open.partner', { name: people.partner.name })}</p>
          )}
        </div>
      )}
      {haul && (
        <div data-tone={showing!.summary!.tone} data-gift className="flex flex-col items-center gap-4 text-center">
          {haul.items.length > 0 && (
            <ul className="flex w-full flex-col gap-2">
              {haul.items.map((i) => (
                <li key={i.name} className="flex items-center gap-3 rounded-2xl bg-tone-soft p-2 pe-4 text-start">
                  <span className="grid size-12 flex-none place-items-center rounded-full bg-surface text-2xl" aria-hidden>{i.icon}</span>
                  <span className="min-w-0 break-words font-semibold text-ink">{i.name}</span>
                </li>
              ))}
            </ul>
          )}
          <RewardLine reward={{ shells: haul.shells, pearls: haul.pearls }} />
          {haul.items.length > 0 && <p className="text-sm text-ink-2">{t('open.forBoth')}</p>}
        </div>
      )}
    </Dialog>
  );
  return { open, openAll, openTide, show, dialog, busy, offline };
}
