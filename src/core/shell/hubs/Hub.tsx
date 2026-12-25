// A hub: every feature of one category as tiles, with search. Play adds group chips and "Surprise us".
import { useMemo, useState } from 'react';
import { Dices, Search, X } from 'lucide-react';
import { Badge, Button, Chip, EmptyState, Screen, Skeleton, cx } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { useInbox } from '@/core/services';
import { ShellBlocks, type Feature, type PlayGroup } from '@/core/registry';
import { go, link } from '@/core/nav';
import { getPref, setPref, usePref } from '@/core/prefs';
import { usePartner } from '@/core/sdk';
import { RECENTS_PREF, useVisibleFeatures } from '../hooks';
import { HUBS, PLAY_GROUPS, browsable, groupCounts, inCategory, inGroup, searchFeatures, surprise, type HubCategory } from '../logic/catalog';
import type { Recent } from '../logic/home';
import { CATEGORY_STYLE, CountDot, FeatureIcon, TextAction } from '../parts/common';

function minutesText(f: Feature): string | null {
  if (!f.minutes) return null;
  const [a, b] = f.minutes;
  return a === b ? `${a} min` : `${a}–${b} min`;
}

function Tile({ feature, unread, locked }: { feature: Feature; unread: number; locked: boolean }) {
  const minutes = minutesText(feature);
  return (
    <li className="min-w-0">
      <button
        type="button"
        data-feature={feature.id}
        onClick={() => {
          sfx.play('tap');
          go(link(feature.id));
        }}
        className="relative flex h-full w-full flex-col items-start gap-2 rounded-card border border-line bg-surface p-3 text-left shadow-card transition-transform active:scale-[0.97]"
      >
        <span className="flex w-full items-start justify-between gap-2">
          <FeatureIcon feature={feature} size={50} />
          <span className="flex items-center gap-1">
            {feature.status === 'beta' && <Badge tone="shell">Beta</Badge>}
            <CountDot count={unread} label={`${unread} new in ${feature.title}`} />
          </span>
        </span>
        <span className="block w-full">
          <span className="block font-display text-[1.08rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{feature.title}</span>
          <span className="mt-1 line-clamp-3 text-[0.84rem] leading-snug text-ink-2">{feature.tagline}</span>
        </span>
        {(minutes || locked) && <span className="mt-auto text-[0.78rem] font-bold text-ink-3">{locked ? 'Takes two' : minutes}</span>}
      </button>
    </li>
  );
}

function TileGrid({ features, unread, paired }: { features: Feature[]; unread: Record<string, number>; paired: boolean }) {
  return (
    <ul className="grid grid-cols-2 gap-3 min-[560px]:grid-cols-3">
      {features.map((f) => (
        <Tile key={f.id} feature={f} unread={unread[f.id] ?? 0} locked={f.needsPartner && !paired} />
      ))}
    </ul>
  );
}

const EMPTY: Record<HubCategory, { title: string; body: string }> = {
  cove: { title: 'The Cove is quiet', body: 'Nothing has moved in here yet. Your otters are waiting for you on Home.' },
  together: { title: 'A clean slate', body: 'Nothing to share here yet. Your Raft and your otters are on Home.' },
  play: { title: 'The game shelf is bare', body: 'No games on this Raft yet. Your otters are happy to float a while.' },
  adventure: { title: 'The map is still blank', body: 'No voyage is ready on this Raft yet. Home is just a tab away.' },
};

const GROUP_PREF = 'shell.playGroup';

export function Hub({ category }: { category: HubCategory }) {
  const hub = HUBS.find((h) => h.id === category)!;
  const { features, loading } = useVisibleFeatures();
  const inbox = useInbox();
  const partner = usePartner();
  const [query, setQuery] = useState('');
  const [groupPref, setGroup] = usePref<PlayGroup | null>(GROUP_PREF, null);

  const mine = useMemo(() => inCategory(features, category), [features, category]);
  const counts = useMemo(() => groupCounts(mine), [mine]);
  const groups = category === 'play' ? PLAY_GROUPS.filter((g) => counts[g.id] > 0) : [];
  // A remembered group that has emptied out counts as "All".
  const group = groups.some((g) => g.id === groupPref) ? groupPref : null;
  const searching = query.trim().length > 0;
  const shown = useMemo(() => (searching ? searchFeatures(mine, query) : inGroup(mine, group)), [mine, group, query, searching]);
  const elsewhere = useMemo(
    () => (searching ? searchFeatures(browsable(features).filter((f) => f.category !== category), query).slice(0, 6) : []),
    [features, category, query, searching],
  );

  const surpriseUs = () => {
    const pool = inGroup(mine, group).filter((f) => f.featurable !== false && f.contentTier !== 'spicy' && (partner || !f.needsPartner));
    const pick = surprise(pool, getPref<Recent[]>(RECENTS_PREF, []).map((r) => r.id), Math.random);
    if (!pick) return;
    haptics.medium();
    sfx.play('whoosh');
    go(link(pick.id));
  };

  return (
    <Screen
      back={false}
      tone={category}
      title={hub.title}
      subtitle={hub.blurb}
      headerExtra={
        mine.length > 3 ? (
          <label className="relative mb-1 block">
            <span className="sr-only">Search</span>
            <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3" />
            <input
              type="search"
              inputMode="search"
              enterKeyHint="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={category === 'play' ? 'Find a game' : 'Find something'}
              className="h-11 w-full appearance-none rounded-pill border border-line bg-surface pr-11 pl-10 font-semibold text-ink [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="absolute top-0 right-0 grid h-11 w-11 place-items-center text-ink-2">
                <X size={18} aria-hidden="true" />
              </button>
            )}
          </label>
        ) : undefined
      }
    >
      <div className="mx-auto flex max-w-[40rem] flex-col gap-4">
        {!searching && <ShellBlocks slot={`hub.${category}`} />}
        {category === 'play' && !searching && mine.length > 1 && (
          <>
            <button type="button" onClick={surpriseUs} className="flex min-h-16 w-full items-center gap-3.5 rounded-[1.9rem_1.2rem_1.7rem_1.3rem] bg-play-soft px-4 py-2.5 text-left transition-transform active:scale-[0.98]">
              <Dices size={30} aria-hidden="true" className="shrink-0 -rotate-12 text-play" />
              <span>
                <span className="block font-display text-[1.15rem] font-semibold leading-tight text-ink">Surprise us</span>
                <span className="block text-sm text-ink-2">Can't decide? Let the tide pick a game.</span>
              </span>
            </button>
            {groups.length > 1 && (
              <div role="group" aria-label="Kind of game" className="scrollbar-none -mx-4 flex gap-2 overflow-x-auto px-4 py-0.5">
                <Chip selected={group === null} onClick={() => setGroup(null)}>All</Chip>
                {groups.map((g) => (
                  <Chip key={g.id} selected={group === g.id} onClick={() => setGroup(g.id)}>{g.label}</Chip>
                ))}
              </div>
            )}
          </>
        )}
        {loading ? (
          <div className="grid grid-cols-2 gap-3" aria-busy="true" aria-label="Loading">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-40 w-full rounded-card" />
            ))}
          </div>
        ) : shown.length > 0 ? (
          <TileGrid features={shown} unread={inbox.unreadByFeature} paired={partner !== null} />
        ) : searching ? (
          elsewhere.length === 0 && (
            <EmptyState icon="🔎" title={`Nothing for "${query.trim()}"`} body="Try a shorter word, or clear the search to see everything." action={<Button variant="secondary" onClick={() => setQuery('')}>Clear search</Button>} />
          )
        ) : (
          <EmptyState icon={hub.emoji} title={EMPTY[category].title} body={EMPTY[category].body} action={<Button variant="secondary" onClick={() => go('/', { replace: true })}>Go Home</Button>} />
        )}
        {elsewhere.length > 0 && (
          <section>
            <h2 className={cx('mb-2.5 px-1 font-display text-[1.18rem] font-semibold', CATEGORY_STYLE[category].text)}>{shown.length ? 'Also on the Raft' : 'Found elsewhere on the Raft'}</h2>
            <TileGrid features={elsewhere} unread={inbox.unreadByFeature} paired={partner !== null} />
          </section>
        )}
        {searching && shown.length > 0 && <div className="text-center"><TextAction onClick={() => setQuery('')}>Show everything</TextAction></div>}
      </div>
    </Screen>
  );
}

/** Used when leaving a Raft, so the next one starts on "All". */
export function resetHubPrefs(): void {
  setPref(GROUP_PREF, null);
}
