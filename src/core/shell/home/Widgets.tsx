// The widget cards on Home. The shell draws the frame (card, icon, title, tap to open) and the feature draws
// the body. Every widget loads lazily, shows a skeleton meanwhile, and crashes alone.
import { lazy, Suspense, useMemo, useState, type ComponentType, type LazyExoticComponent } from 'react';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { Button, IconButton, Sheet, Skeleton, Switch } from '@/core/ui';
import type { Feature } from '@/core/registry';
import { useMySetting } from '@/core/services';
import { go, link } from '@/core/nav';
import { ErrorBoundary } from '../host/ErrorBoundary';
import { pickWidgets, WIDGETS_MAX, type Recent } from '../logic/home';
import { BlockTitle, CATEGORY_STYLE, CountDot, FeatureIcon } from '../parts/common';

export const WIDGETS_SETTING = 'shell.widgets';

const cache = new Map<string, LazyExoticComponent<ComponentType<any>>>();
function widgetOf(feature: Feature): LazyExoticComponent<ComponentType<any>> {
  let comp = cache.get(feature.id);
  if (!comp) {
    comp = lazy(() => feature.widget!().catch((error: unknown) => (cache.delete(feature.id), Promise.reject(error)))); // fetched again next time
    cache.set(feature.id, comp);
  }
  return comp;
}

function WidgetCard({ feature, unread }: { feature: Feature; unread: number }) {
  const Body = widgetOf(feature);
  return (
    <article className="overflow-hidden rounded-card border border-line bg-surface shadow-card has-[[data-widget-body]:empty]:hidden" data-widget={feature.id}>
      <button type="button" onClick={() => go(link(feature.id))} className="flex min-h-11 w-full items-center gap-2.5 px-3.5 pt-2.5 pb-1 text-left">
        <FeatureIcon feature={feature} size={30} />
        <span className="min-w-0 flex-1 truncate font-display text-[1.05rem] font-semibold text-ink">{feature.title}</span>
        <CountDot count={unread} label={`${unread} new in ${feature.title}`} />
        <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />
      </button>
      {/* A widget that brings its own Card would be a card in a card: flatten the outermost one. */}
      <div
        data-widget-body=""
        data-tone={feature.category === 'system' ? 'primary' : feature.category}
        className="max-h-60 overflow-hidden px-3.5 pt-0.5 pb-3.5 text-ink [&>.oh-card]:rounded-none [&>.oh-card]:border-0 [&>.oh-card]:bg-transparent [&>.oh-card]:p-0 [&>.oh-card]:shadow-none"
      >
        <ErrorBoundary fallback={() => <p className="text-sm text-ink-2">This one is resting. Open {feature.title} to wake it.</p>}>
          <Suspense
            fallback={
              <div className="flex flex-col gap-2 py-1" aria-hidden="true">
                <Skeleton className="h-4 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
              </div>
            }
          >
            <Body />
          </Suspense>
        </ErrorBoundary>
      </div>
    </article>
  );
}

/** Holds the place of the cards while the list of features is on its way. */
export function WidgetsLoading() {
  return (
    <div aria-hidden="true" className="flex flex-col gap-3 pt-2">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-3 rounded-card border border-line bg-surface p-3.5 shadow-card">
          <Skeleton className="h-6 w-2/5" />
          <Skeleton className="h-4 w-3/4" />
          <Skeleton className="h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

function ArrangeSheet({ open, onClose, all, shown, onChange, onReset }: { open: boolean; onClose: () => void; all: Feature[]; shown: Feature[]; onChange: (ids: string[]) => void; onReset: () => void }) {
  const ids = shown.map((f) => f.id);
  const full = ids.length >= WIDGETS_MAX;
  return (
    <Sheet open={open} onClose={onClose} title="Cards on Home">
      <p className="mb-3 text-sm text-ink-2">Pick up to {WIDGETS_MAX}. This is only for you; your partner arranges their own.</p>
      <div className="flex flex-col gap-1">
        {all.map((f) => {
          const on = ids.includes(f.id);
          return (
            <Switch
              key={f.id}
              label={`${f.icon} ${f.title}`}
              value={on}
              disabled={!on && full}
              onChange={(next: boolean) => onChange(next ? [...ids, f.id] : ids.filter((id) => id !== f.id))}
            />
          );
        })}
      </div>
      <div className="mt-4 pb-2">
        <Button variant="ghost" block onClick={onReset}>Let Home choose for me</Button>
      </div>
    </Sheet>
  );
}

export function Widgets({ features, unread, recents }: { features: Feature[]; unread: Record<string, number>; recents: Recent[] }) {
  const [chosen, setChosen] = useMySetting<string[] | null>(WIDGETS_SETTING, null);
  const [arranging, setArranging] = useState(false);
  const all = useMemo(() => features.filter((f) => typeof f.widget === 'function' && f.status !== 'hidden'), [features]);
  const shown = useMemo(() => pickWidgets(features, chosen, new Map(Object.entries(unread)), recents), [features, chosen, unread, recents]);
  if (all.length === 0) return null;
  return (
    <section aria-label="Cards on Home">
      <BlockTitle action={<IconButton label="Choose cards" icon={<SlidersHorizontal size={18} />} onClick={() => setArranging(true)} />}>On deck</BlockTitle>
      {shown.length > 0 ? (
        <div className="flex flex-col gap-3">
          {shown.map((f) => (
            <WidgetCard key={f.id} feature={f} unread={unread[f.id] ?? 0} />
          ))}
        </div>
      ) : (
        <button type="button" onClick={() => setArranging(true)} className="min-h-14 w-full rounded-card border-2 border-dashed border-line-strong px-4 text-ink-2">
          Your deck is clear. Tap to put something on it.
        </button>
      )}
      <ArrangeSheet open={arranging} onClose={() => setArranging(false)} all={all} shown={shown} onChange={(ids) => void setChosen(ids)} onReset={() => { void setChosen(null); setArranging(false); }} />
    </section>
  );
}

/** One line per feature that has something for today. Each row runs its feature's own hook in isolation. */
function TodayRow({ feature }: { feature: Feature }) {
  const item = feature.todayItem!();
  if (!item) return null;
  const done = item.state === 'done';
  return (
    <button
      type="button"
      data-today=""
      style={{ order: item.order }}
      onClick={() => go(item.link)}
      className="flex min-h-13 w-full items-center gap-3 px-3.5 py-2 text-left"
    >
      <span aria-hidden="true" className="text-xl leading-none">{item.icon}</span>
      <span className={done ? 'min-w-0 flex-1 text-ink-3' : 'min-w-0 flex-1 font-bold text-ink'}>{item.label}</span>
      <span className={done ? `text-sm font-bold ${CATEGORY_STYLE[feature.category].text}` : 'text-sm font-bold text-ink-3'}>
        {done ? 'Done' : item.state === 'saved-for-partner' ? 'Saved for them' : ''}
      </span>
      {!done && <ChevronRight size={18} aria-hidden="true" className="shrink-0 text-ink-3" />}
    </button>
  );
}

export function Today({ features }: { features: Feature[] }) {
  const daily = features.filter((f) => typeof f.todayItem === 'function' && f.status !== 'hidden' && f.contentTier !== 'spicy');
  if (daily.length === 0) return null;
  return (
    <section aria-label="Today" className="hidden has-[[data-today]]:block">
      <BlockTitle>Today, if you like</BlockTitle>
      <div className="flex flex-col rounded-card border border-line bg-surface py-1.5 shadow-card">
        {daily.map((f) => (
          <ErrorBoundary key={f.id} fallback={() => null}>
            <TodayRow feature={f} />
          </ErrorBoundary>
        ))}
      </div>
    </section>
  );
}
