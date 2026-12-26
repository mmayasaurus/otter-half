// "On deck" (spec 4.1): features' widgets, system cards and the cards other kits contribute.
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import type { ComponentType } from 'react';
import { motion } from 'motion/react';
import { ChevronRight, X } from 'lucide-react';
import { LABEL } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { cx, toast } from '@/core/ui';
import { HOME } from '../config';
import { mountedWidgets, orderCards, pruneDismissed, t } from '../logic';
import { useFilled } from '../model/useFilled';
import { useHomeModel } from '../model/useHomeModel';
import type { HomeModel } from '../model/useHomeModel';
import { Isolate, Render, systemCardProbes } from '../model/probes';
import { patchMe, readMe } from '../model/useMe';
import { useStable } from '../model/useStable';
import type { Feature } from '../port';
import { port } from '../port';
import type { HomeCard, Pillar } from '../types';
import { Block, TextButton } from './parts';

const SWIPE_PX = 96;
const LEAVE_MS = 220;
/** Widgets kept mounted to find out whether they have something to show. */
const MOUNTED_MAX = 12;

type Loader = NonNullable<Feature['widget']>;
const lazies = new Map<Loader, ComponentType>();
function lazyOf(load: Loader): ComponentType {
  let C = lazies.get(load);
  if (!C) {
    C = lazy(load as () => Promise<{ default: ComponentType }>);
    lazies.set(load, C);
  }
  return C;
}

interface Card extends HomeCard {
  feature?: Feature;
}

const PILLAR_SOFT: Record<Pillar | 'system', string> = {
  cove: 'bg-cove-soft', together: 'bg-together-soft', play: 'bg-play-soft', adventure: 'bg-adventure-soft', system: 'bg-surface-2',
};

/** Widgets as cards, in the order of the features (spec 4.10). */
function useWidgetCards(dismissed: Readonly<Record<string, string>>): Card[] {
  const p = port();
  const { features } = p.useFeatures();
  const recent = p.useRecentFeatures();
  const { items } = p.useInbox();
  const unread = [...new Set(items.filter((n) => n.unread).map((n) => n.moduleId))].sort().join(' ');
  const all = useMemo(
    () =>
      features
        .filter((f) => typeof f.widget === 'function' && f.status !== 'hidden')
        .map((f, i): Card => {
          const Widget = lazyOf(f.widget!);
          return { id: `widget:${f.id}`, priority: Math.max(10, 60 - i), feature: f, render: () => <Widget /> };
        }),
    [features],
  );
  return useMemo(() => {
    const open = all.filter((c) => !(c.id in dismissed));
    const mounted = new Set(mountedWidgets(open.map((c) => c.feature!.id), new Set(unread.split(' ')), recent, MOUNTED_MAX));
    return open.filter((c) => mounted.has(c.feature!.id));
  }, [all, dismissed, unread, recent]);
}

function dismiss(id: string, day: string): void {
  const { dropped } = pruneDismissed(readMe().dismissed, day, port().dayDiff);
  patchMe({ dismissed: { ...Object.fromEntries(dropped.map((d) => [d, null])), [id]: day } });
  toast(t('cards.dismissed'), { duration: HOME.UNDO_MS, key: 'meta-home-card', action: { label: LABEL.undo, onClick: () => patchMe({ dismissed: { [id]: null } }) } });
}

const Frame = memo(function Frame({ card, shown, day, onFilled }: { card: Card; shown: boolean; day: string; onFilled(id: string, filled: boolean): void }) {
  const still = useReducedMotion();
  const [leaving, setLeaving] = useState(false);
  const [body, filled] = useFilled<HTMLDivElement>();
  const { id, feature } = card;
  useEffect(() => {
    onFilled(id, filled);
  }, [id, filled, onFilled]);
  useEffect(() => () => onFilled(id, false), [id, onFilled]);
  // on a timer, not on the end of the slide: a phone that skips the animation still puts the card away
  useEffect(() => {
    if (!leaving) return undefined;
    const timer = setTimeout(() => {
      dismiss(id, day);
      setLeaving(false);
    }, LEAVE_MS);
    return () => clearTimeout(timer);
  }, [leaving, id, day]);
  const canGo = card.dismissible !== false;
  const go = useCallback(() => {
    if (still) dismiss(id, day);
    else setLeaving(true);
  }, [still, id, day]);
  return (
    <motion.article
      data-card={id}
      hidden={!shown}
      drag={canGo && shown && !still ? 'x' : false}
      dragDirectionLock
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={{ left: 0.8, right: 0.05 }}
      onDragEnd={(_, info) => {
        if (info.offset.x < -SWIPE_PX) go();
      }}
      initial={false}
      animate={leaving ? { x: '-115%', opacity: 0 } : { x: 0, opacity: 1 }}
      transition={{ duration: LEAVE_MS / 1000, ease: 'easeIn' }}
      className={cx('relative overflow-hidden rounded-card border border-line bg-surface shadow-card', !feature && 'p-4')}
    >
      {feature && (
        <div className="flex items-center pl-4 pr-1 pt-1.5">
          <button type="button" onClick={() => port().go(`/f/${feature.id}`)} className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
            <span aria-hidden="true" className={cx('grid size-8 shrink-0 place-items-center rounded-[0.7rem_0.9rem_0.75rem_0.95rem] text-[1.05rem] leading-none', PILLAR_SOFT[feature.category])}>{feature.icon}</span>
            <h3 className="truncate font-display text-[1.05rem] font-semibold text-ink">{feature.title}</h3>
            <ChevronRight size={17} aria-hidden="true" className="shrink-0 text-ink-3" />
          </button>
          {canGo && <CloseButton onClick={go} />}
        </div>
      )}
      {!feature && canGo && <div className="absolute right-1 top-1 z-10"><CloseButton onClick={go} /></div>}
      <div ref={body} className={cx(feature ? 'mh-widget max-h-80 overflow-hidden px-4 pb-4 pt-1' : canGo && 'pr-9')}>
        <Isolate label={`card ${id}`}>
          <Suspense fallback={null}><Render of={card.render} /></Suspense>
        </Isolate>
      </div>
    </motion.article>
  );
});

function CloseButton({ onClick }: { onClick(): void }) {
  return (
    <button type="button" aria-label={t('cards.dismiss')} onClick={onClick} className="grid size-11 shrink-0 place-items-center rounded-pill text-ink-3 active:bg-surface-2">
      <X size={18} aria-hidden="true" />
    </button>
  );
}

export const CardStack = memo(function CardStack() {
  const model = useHomeModel();
  return model?.ready ? <Stack model={model} /> : null;
});

function Stack({ model }: { model: HomeModel }) {
  const { Blocks } = port().ui;
  const dismissed = useStable(model.meDoc.dismissed); // the same cards while only other notes changed
  const widgets = useWidgetCards(dismissed);
  const system = systemCardProbes.use();
  const [filled, setFilled] = useState<ReadonlySet<string>>(new Set());
  const [open, setOpen] = useState(false);
  const [guests, hasGuests] = useFilled<HTMLDivElement>();
  const onFilled = useCallback((id: string, on: boolean) => {
    setFilled((s) => {
      if (s.has(id) === on) return s;
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  }, []);

  const cards = useMemo<Card[]>(() => {
    const list: Card[] = [...system.values(), ...widgets];
    const seen = new Set<string>();
    return list.filter((c) => !seen.has(c.id) && seen.add(c.id));
  }, [system, widgets]);
  const { visible, more } = useMemo(
    () => orderCards(cards.filter((c) => filled.has(c.id)), dismissed, { firstDay: model.firstDay }),
    [cards, filled, dismissed, model.firstDay],
  );
  const shown = open ? [...visible, ...more] : visible;
  const order = new Map(shown.map((c, i) => [c.id, i]));
  // one flat keyed list: a card keeps its state while it moves, and a hidden one can still turn out to have content
  const sorted = [...cards].sort((a, b) => (order.get(a.id) ?? 99) - (order.get(b.id) ?? 99));
  const any = shown.length > 0 || hasGuests;

  return (
    <div className={cx(!any && 'hidden')}>
      <Block title={t('title.cards')}>
        <div className="flex flex-col gap-3 pt-1">
          <div ref={guests} hidden={!hasGuests} className="flex flex-col gap-3">
            <Blocks slot="home.cards" />
          </div>
          <div className="contents">
            {sorted.map((c) => <Frame key={c.id} card={c} shown={order.has(c.id)} day={model.day} onFilled={onFilled} />)}
          </div>
          {more.length > 0 && (
            <TextButton className="mx-0 justify-center" aria-expanded={open} onClick={() => setOpen(!open)}>
              {open ? t('cards.fewer') : t('cards.more', { n: more.length })}
            </TextButton>
          )}
        </div>
      </Block>
    </div>
  );
}
