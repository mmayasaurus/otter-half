// The Keystone toast: small, never modal, never takes focus, waits for quiet screens (spec 4.6).
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { PointerEvent } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { go } from '@/core/nav';
import { notify } from '@/core/notify';
import { useSession } from '@/core/sdk';
import { Currency, OtterAvatar, toast } from '@/core/ui';
import { Medallion } from './art';
import { TOAST_GAP_MS, TOAST_GATHER_MS, TOAST_MS, TOAST_SEEN_MS } from './config';
import { useLogbook, useWorld } from './context';
import { tierName, type LogbookNews, type WaitingTier } from './engine';
import { LogbookRuntime } from './runtime';
import { t } from './strings';
import { toastPlan } from './toastPlan';
import type { World } from './world';

// ----- quiet screens ---------------------------------------------------------------------------------------------

let quiet = 0;
const quietListeners = new Set<() => void>();
const setQuiet = (by: number): void => {
  quiet += by;
  for (const cb of [...quietListeners]) cb();
};
const subscribeQuiet = (cb: () => void): (() => void) => {
  quietListeners.add(cb);
  return () => quietListeners.delete(cb);
};

/** Holds Keystone toasts while the caller is on screen: calm tools, hard-day screens, a game in progress. */
export function useQuietScreen(): void {
  useEffect(() => {
    setQuiet(1);
    return () => setQuiet(-1);
  }, []);
}

const subscribeVisible = (cb: () => void): (() => void) => {
  document.addEventListener('visibilitychange', cb);
  return () => document.removeEventListener('visibilitychange', cb);
};
const isHidden = (): boolean => document.visibilityState === 'hidden';

// ----- the toast -------------------------------------------------------------------------------------------------

type Show = { kind: 'single'; tiers: [WaitingTier] } | { kind: 'summary'; tiers: WaitingTier[]; reveal: boolean };

const sumOf = (show: Show, what: 'shells' | 'pearls'): number => show.tiers.reduce((n, tier) => n + tier[what], 0);
const keyOf = (show: Show): string => (show.kind === 'single' ? `${show.tiers[0].docId}:${show.tiers[0].k}` : `many:${show.tiers.length}`);

function words(show: Show): { kind: string; line: string; find?: string; link: string; aria: string } {
  if (show.kind === 'summary') {
    const n = show.tiers.length;
    const line = show.reveal
      ? t('raise.reveal', { n })
      : n === 1 ? t('raise.one') : t.any('raise.many', { n }, { seed: keyOf(show) });
    return { kind: t('keystones.title'), line, link: '/logbook/keystones', aria: t('keystones.title') };
  }
  const [tier] = show.tiers;
  const name = tierName(tier.k);
  const vars = { title: tier.title, tier: name };
  return {
    kind: `${t(tier.mine ? 'toast.kind.mine' : 'toast.kind', { tier: name })}${tier.def?.hidden ? ` · ${t('keystone.surprise')}` : ''}`,
    line: tier.mine ? t.any('raise.mine', vars, { seed: keyOf(show) }) : t.any('raise.raft', vars, { seed: keyOf(show) }),
    ...(tier.find ? { find: tier.find === 'pool' ? t.any('find.pool', {}, { seed: keyOf(show) }) : t.any('find.pocket', {}, { seed: keyOf(show) }) } : {}),
    link: `/logbook/keystones/${encodeURIComponent(tier.id)}`,
    aria: t('toast.aria', { title: tier.title }),
  };
}

function ToastCard({ show, onClose }: { show: Show; onClose: () => void }) {
  const { me } = useSession();
  const still = useReducedMotion();
  const from = useRef<number | null>(null);
  const swiped = useRef(false);
  const { kind, line, find, link, aria } = words(show);
  const top = show.tiers[show.tiers.length - 1]!;
  const drop = (event: PointerEvent): void => {
    if (from.current !== null && event.clientY - from.current < -16) {
      swiped.current = true;
      onClose();
    }
    from.current = null;
  };
  return (
    <motion.div
      className="pointer-events-auto relative w-full max-w-[25rem]"
      initial={still ? { opacity: 0 } : { opacity: 0, y: -90 }}
      animate={still ? { opacity: 1 } : { opacity: 1, y: 0, transition: { type: 'spring', stiffness: 420, damping: 24 } }}
      exit={still ? { opacity: 0 } : { opacity: 0, y: -70, transition: { duration: 0.2 } }}
    >
      <button
        type="button" aria-label={`${kind}. ${line} ${aria}`}
        className="relative flex min-h-[4.75rem] w-full touch-none items-center gap-3 overflow-hidden rounded-card border border-line bg-surface py-2.5 pr-3 pl-3 text-left shadow-pop active:translate-y-px"
        onPointerDown={(event) => { from.current = event.clientY; swiped.current = false; }}
        onPointerUp={drop}
        onPointerCancel={() => { from.current = null; }}
        onClick={() => {
          if (swiped.current) return;
          onClose();
          go(link);
        }}
      >
        <motion.span
          className="relative shrink-0"
          initial={still ? false : { y: -46, scaleY: 1.15 }}
          animate={still ? {} : { y: 0, scaleY: [1.15, 0.86, 1.04, 1], transition: { delay: 0.12, duration: 0.42, ease: [0.34, 1.3, 0.64, 1] } }}
          style={{ originY: 1 }}
        >
          <Medallion id={top.id} icon={top.def?.icon ?? '🪨'} tier={Number(top.k) as 1 | 2 | 3} of={top.def?.tiers.length ?? 3} size={54} />
        </motion.span>
        <span className="min-w-0 flex-1">
          <span className="block text-xs font-extrabold tracking-wide text-ink-2">{kind}</span>
          <span className="mt-0.5 block font-display text-[1.02rem] leading-snug font-semibold text-ink">{line}</span>
          <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm font-semibold text-ink-2">
            <Currency kind="shells" amount={sumOf(show, 'shells')} signed size="sm" />
            {sumOf(show, 'pearls') > 0 && <Currency kind="pearls" amount={sumOf(show, 'pearls')} signed size="sm" />}
            {find && <span>{find}</span>}
          </span>
        </span>
        <span className="-mr-1 -mb-6 shrink-0 self-end"><OtterAvatar look={me?.otter} size={52} mood="happy" animated={!still} /></span>
      </button>
    </motion.div>
  );
}

/** The small news beside the stones: a shelf that is complete, a find that both paws reached. */
function tellNews(news: LogbookNews, stones: boolean): void {
  if (news.kind === 'collision') {
    toast(t('collision', { n: news.shells }), { icon: '🐚' });
    return;
  }
  // The shelf itself says it too: without toasts it is simply found there.
  if (!stones) return;
  const [set] = news.sets;
  const one = news.sets.length === 1 && set;
  toast(one ? t('shelf.one', { title: one.title, n: news.shells }) : t('shelf.many', { sets: news.sets.length, n: news.shells }), {
    icon: one ? one.icon : '🐚', tone: 'shell', key: 'meta-keepsakes:shelf',
    action: { label: t('shelf.see'), onClick: () => go(one ? `/logbook/sets/${encodeURIComponent(one.id)}` : '/logbook/sets') },
  });
}

/** Shows what waits, one thing at a time. */
export function ToastLayer() {
  const world = useWorld();
  const { core, engine } = useLogbook();
  const isQuiet = useSyncExternalStore(subscribeQuiet, () => quiet > 0, () => false);
  const hidden = useSyncExternalStore(subscribeVisible, isHidden, () => false);
  const hold = isQuiet || hidden;
  const [show, setShow] = useState<Show | null>(null);
  const [resting, setResting] = useState(false);

  const planFor = useCallback((now: World) => toastPlan({
    unseen: engine.waiting(now), now: core.ports.now(), enabled: now.ambient.toasts, hold,
    ...(now.seen.revealAt === undefined ? {} : { revealAt: now.seen.revealAt }),
  }), [engine, core, hold]);

  useEffect(() => {
    if (!world || show || resting) return;
    const plan = planFor(world);
    if (plan.kind === 'silent') engine.markSeen(plan.tiers);
    if (plan.kind !== 'single' && plan.kind !== 'summary') return;
    const next: Show = plan.kind === 'single' ? { kind: 'single', tiers: [plan.tier] } : { kind: 'summary', tiers: plan.tiers, reveal: plan.reveal };
    const timer = setTimeout(() => setShow(next), TOAST_GATHER_MS);
    return () => clearTimeout(timer);
  }, [world, show, resting, planFor, engine]);

  useEffect(() => {
    if (!show) return;
    sfx.play('place');
    haptics.light();
    if (show.tiers.some((tier) => tier.k === '3')) {
      sfx.play('success');
      celebrate('stars', { count: 14, power: 0.6, origin: { x: window.innerWidth / 2, y: 70 } });
    }
    const seen = setTimeout(() => engine.markSeen(show.tiers), TOAST_SEEN_MS);
    const close = setTimeout(() => setShow(null), TOAST_MS);
    return () => {
      clearTimeout(seen);
      clearTimeout(close);
      setResting(true);
    };
  }, [show, engine]);
  // Bottle Post uses the same place at the top: what arrives now comes after the stone, not on top of it.
  const showing = show !== null;
  useEffect(() => (showing ? notify.holdToasts('keystone') : undefined), [showing]);
  useEffect(() => {
    if (!resting || show) return;
    const timer = setTimeout(() => setResting(false), TOAST_GAP_MS);
    return () => clearTimeout(timer);
  }, [resting, show]);

  // A quiet screen opened under a toast: put it away; if it had not been seen yet it comes back later.
  useEffect(() => {
    if (hold) setShow(null);
  }, [hold]);

  // Small news comes last: after a quiet screen, and after the stones that were raised in the same breath.
  const [news, setNews] = useState<readonly LogbookNews[]>([]);
  useEffect(() => engine.onNews((next) => setNews((old) => [...old, next])), [engine]);
  useEffect(() => {
    if (!world || hold || show || resting || news.length === 0) return;
    const { kind } = planFor(world);
    if (kind === 'single' || kind === 'summary') return;
    const timer = setTimeout(() => {
      for (const item of news) tellNews(item, world.ambient.toasts);
      setNews([]);
    }, 2 * TOAST_GATHER_MS);
    return () => clearTimeout(timer);
  }, [world, hold, show, resting, news, planFor]);

  return (
    <div
      role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 top-0 flex justify-center px-3"
      style={{ zIndex: 'var(--oh-z-toast)', paddingTop: 'calc(env(safe-area-inset-top, 0px) + 10px)' }}
    >
      <AnimatePresence>
        {show && (
          <ToastCard
            key={keyOf(show)} show={show}
            onClose={() => {
              engine.markSeen(show.tiers);
              setShow(null);
            }}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/** Mounted once by the shell: keeps the Logbook running and shows its toasts. */
export function KeystoneToastHost() {
  return (
    <>
      <LogbookRuntime />
      <ToastLayer />
    </>
  );
}
