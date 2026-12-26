// League: friendly records, together first (spec 3.4). No verdict on anybody, and no sum across games.
import { useEffect, useRef, useState } from 'react';
import { go, link, useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import type { Feature } from '@/core/registry';
import { useReducedMotion } from '@/core/fx';
import { useCollection } from '@/core/sdk';
import { day, useStats } from '@/core/services';
import { Button, Card, EmptyState, ListRow, Skeleton, formatDate, toast } from '@/core/ui';
import { OwnerBadge } from '@/kits/word-play-kit';
import { copy, factLine, shelfLine, sr } from '../content';
import { eligibleFacts, factsOfDay, shelfOf } from '../logic/facts';
import type { Shelf } from '../logic/facts';
import { CO_OP_BESTS, WORD_GAMES, daysBothPlayed, longestWord, mostPlayed, raftBest } from '../logic/league';
import type { TallyDoc, Unit } from '../logic/league';
import { filterPath, wordPath } from '../logic/route';
import { Part, Spoken } from '../parts';
import { installed, usePocket, useWaited } from '../store';

/** Always all twelve, in the same order, so the hooks never move; games that are not installed drop out afterwards. */
function useLeague() {
  const { me, partner } = usePocket();
  const { features, loading } = useFeatures();
  const all = WORD_GAMES.map((id) => {
    // eslint-disable-next-line react-hooks/rules-of-hooks -- WORD_GAMES is a constant
    const stats = useStats(id);
    // eslint-disable-next-line react-hooks/rules-of-hooks -- WORD_GAMES is a constant
    const tally = useCollection<unknown>(`${id}.tally`);
    return { id, stats, docs: tally.docs as readonly TallyDoc[], loading: stats.loading || tally.loading };
  });
  const members = partner ? [me.id, partner.id] : [me.id];
  const games = all.flatMap((game) => {
    const feature = installed(features).find(({ id }) => id === game.id);
    return feature ? [{ ...game, feature }] : [];
  });
  return {
    busy: loading || all.some((game) => game.loading),
    days: partner ? daysBothPlayed(games.map((game) => game.docs)) : 0,
    bests: CO_OP_BESTS.flatMap((best) => {
      const game = games.find(({ id }) => id === best.game);
      const value = game ? raftBest(game.docs, best.key, members) : null;
      return game && value !== null ? [{ ...best, value, feature: game.feature }] : [];
    }),
    versus: partner ? games.filter((game) => game.stats.h2h.plays > 0) : [],
    favourite: mostPlayed(games.map(({ feature, stats }) => ({
      id: feature.id, title: feature.title, icon: feature.icon, plays: stats.me.plays + stats.partner.plays,
      lastPlayedAt: Math.max(stats.me.lastPlayedAt ?? 0, stats.partner.lastPlayedAt ?? 0),
    }))),
    played: games.some(({ stats }) => stats.me.plays + stats.partner.plays > 0),
  };
}

const showValue = (value: number, unit: Unit): string =>
  unit === 'percent' ? `${value}%` : unit === 'points' ? `${value.toLocaleString('en')} ${value === 1 ? 'point' : 'points'}` : value.toLocaleString('en');

const openGame = (feature: Feature): void => go(link(feature.id));

function BigNumbers({ items }: { items: { n: number; label: string }[] }) {
  return (
    <Card tone="together">
      <dl className="flex flex-wrap gap-x-4 gap-y-3">
        {items.map(({ n, label }) => (
          <div key={label} className="flex min-w-[5.5rem] flex-1 flex-col-reverse justify-end">
            <dt className="text-sm leading-snug text-ink-2">{label}</dt>
            <dd className="nums font-display text-4xl leading-tight font-semibold text-ink">{n.toLocaleString('en')}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function AlphabetShelf({ shelf, shelfLit }: { shelf: Shelf; shelfLit: { current: boolean } }) {
  const nav = useNav();
  const still = useReducedMotion();
  const box = useRef<HTMLDivElement>(null);
  const [lighting] = useState(!shelfLit.current && !still);
  useEffect(() => {
    shelfLit.current = true;
  }, [shelfLit]);
  return (
    <Part title={copy.shelf}>
      <div ref={box} className="wpo-shelf" data-lighting={lighting}>
        {shelf.niches.map(({ letter, n }, i) => (
          <button
            key={letter} type="button" className="wpo-niche" data-lit={n > 0} aria-label={sr.niche(letter, n)} style={{ '--i': i } as React.CSSProperties}
            onClick={() => (n > 0 ? nav.go(filterPath({ by: 'letter', letter }), { replace: true }) : toast(copy.nothingUnder(letter), { key: 'word-pocket-niche' }))}
          >
            {letter.toUpperCase()}
          </button>
        ))}
      </div>
      <p className="mt-2 text-ink-2">{shelfLine(shelf)}</p>
    </Part>
  );
}

export function League({ shelfLit }: { shelfLit: { current: boolean } }) {
  const nav = useNav();
  const { partner, pocket, album, stats, dayKey, nameOf, gameName } = usePocket();
  const league = useLeague();
  const waited = useWaited();
  const house = [...pocket.values()].filter((item) => item.vouched).length;
  const longest = longestWord(pocket);
  const facts = factsOfDay(eligibleFacts(pocket, day.key), dayKey);
  const numbers = [
    { n: league.days, label: copy.bothPlayed }, { n: stats.count, label: copy.inPocket(stats.count) }, { n: house, label: copy.ofOurOwn(house) },
  ].filter(({ n }) => n > 0);

  if (pocket.size === 0 && !league.played && numbers.length === 0 && league.bests.length === 0) {
    if (league.busy || !waited) return <div aria-busy="true"><Skeleton variant="card" height={140} /></div>;
    return (
      <EmptyState
        icon="🏅" title={copy.leagueEmpty.title} body={copy.leagueEmpty.body}
        action={<Button onClick={() => nav.go('/today', { replace: true })}>{copy.empty.action}</Button>}
      />
    );
  }
  return (
    <>
      <p className="mb-4 text-ink-2">{copy.leagueLine}</p>
      {numbers.length > 0 && <Part title={copy.together}><BigNumbers items={numbers} /></Part>}
      {league.bests.length > 0 && (
        <Part title={copy.bestTogether}>
          <Card padded={false}>
            {league.bests.map(({ game, key, label, value, unit, feature }) => (
              <ListRow
                key={`${game} ${key}`} leading={feature.icon} title={feature.title} subtitle={label} clamp={false}
                trailing={<span className="nums font-display text-lg font-semibold text-ink">{showValue(value, unit)}</span>}
              />
            ))}
          </Card>
        </Part>
      )}
      {partner && league.versus.length > 0 && (
        <Part title={copy.headToHead}>
          <Card padded={false}>
            {league.versus.map(({ feature, stats: { h2h } }) => (
              <ListRow
                key={feature.id} leading={feature.icon} clamp={false} onClick={() => openGame(feature)}
                title={<Spoken text={sr.versus(feature.title, h2h.me, h2h.partner, h2h.draws, partner.name)}>{feature.title}</Spoken>}
                subtitle={<span aria-hidden="true" className="nums">{copy.versus(h2h.me, h2h.partner, h2h.draws, partner.name)}</span>}
              />
            ))}
          </Card>
        </Part>
      )}
      {(longest || league.favourite) && (
        <div className="mb-6 flex flex-wrap gap-3">
          {longest && (
            <Card className="min-w-[9.5rem] flex-1 text-left" onClick={() => nav.go(wordPath(longest.word))}>
              <span className="block text-sm text-ink-2">{copy.longest}</span>
              <span className="block font-display text-2xl leading-tight font-semibold wrap-anywhere text-ink">{longest.word}</span>
              <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-2">
                {copy.letters(longest.word.length)} <OwnerBadge owner={longest.find?.foundBy ?? longest.vouched?.askedBy ?? ''} size="xs" />
              </span>
            </Card>
          )}
          {league.favourite && (
            <Card className="min-w-[9.5rem] flex-1">
              <span className="block text-sm text-ink-2">{copy.mostPlayed}</span>
              <span className="block font-display text-2xl leading-tight font-semibold text-ink">{league.favourite.title}</span>
            </Card>
          )}
        </div>
      )}
      {facts.length > 0 && (
        <Part title={copy.oddFacts}>
          <ul className="flex flex-col gap-2">
            {facts.map((fact) => (
              <li key={fact.id} className="rounded-card bg-surface-2 px-4 py-3 wrap-anywhere text-ink">{factLine(fact, { person: nameOf, game: gameName, date: (at) => formatDate(at) })}</li>
            ))}
          </ul>
        </Part>
      )}
      {album.length > 0 && <AlphabetShelf shelf={shelfOf(album)} shelfLit={shelfLit} />}
    </>
  );
}
