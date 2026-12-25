// The Sandbar's front: what is waiting, tonight, the doors, and every game (spec 3.1).
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { dailySeed, rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import { useMe, usePartner, usePresence } from '@/core/sdk';
import { useToday } from '@/core/services';
import { Badge, Button, Card, EmptyState, Screen, Section, Skeleton } from '@/core/ui';
import { useTonight } from '@/kits/party-deck-kit';
import { barnacle, partyLink, useAvailableGames, useKeepsakes, useStoryQueue, type PartyGame } from '@/kits/party-play-kit';
import { HostLine } from '@/kits/party-stage-kit';
import { openLink } from '../links';
import { awayOptions, gamesByFamily, quickDips, tagsFor, type AwayOption, type DipGame } from '../model/games';
import { moduleBadge } from '../model/stack';
import { partnerPlace } from '../model/misc';
import { useAvailableSlots, useBottleTotals } from '../store/bottles';
import { useCanBank, useStack } from '../store/store';
import { COMMON, CONTEXT, DIPS, GAMES, SCENE } from '../strings';
import { OfflineChip, OptionRow } from '../ui/common';
import { Doors } from '../ui/Doors';
import { DipCard, GameCard } from '../ui/GameCard';
import { SandbarScene } from '../ui/SandbarScene';
import { StackGrid } from '../ui/StackGrid';
import { TonightStrip } from '../ui/TonightStrip';

export const SHELF_LIMIT = 100_000; // everything: play-kit's own default stops at 200

const dipLink = (g: DipGame) => partyLink(g.id, { mode: g.quick.mode, rounds: g.quick.rounds });
/** Both phones shuffle alike all day; a new day is noticed when the app comes back to the front. */
const dipSeed = () => rng(dailySeed('party-sandbar.dips'));

export function useQuickDips(): DipGame<PartyGame>[] {
  const today = useToday();
  const games = useAvailableGames();
  const { tonight } = useTonight();
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` is what the seed is made of
  return useMemo(() => quickDips(games, tonight.setting, dipSeed()), [games, tonight.setting, today]);
}
export const openDip = (g: DipGame) => openLink(dipLink(g));

export function Home() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const today = useToday();
  const { loading } = useFeatures();
  const games = useAvailableGames();
  const { tonight } = useTonight();
  const presence = usePresence();
  const place = partner ? partnerPlace(presence) : 'offline';
  const stack = useStack();
  const dips = useQuickDips();
  const keepsakes = useKeepsakes({ limit: SHELF_LIMIT });
  const { items: stories } = useStoryQueue();
  const bottles = useBottleTotals();
  const slots = useAvailableSlots();
  const canBank = useCanBank();
  const families = useMemo(() => gamesByFamily(games, tonight.setting), [games, tonight.setting]);
  const body = useRef<HTMLDivElement>(null);
  const partnerName = partner?.name ?? COMMON.partnerFallback;

  const away = useMemo(() => (place === 'offline' ? awayOptions({
    games, setting: tonight.setting, rand: dipSeed(), paired: partner !== null, canBank, hasSlots: slots.length > 0, hasKeepsakes: keepsakes.length > 0,
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `today` is what the seed is made of
  }) : []), [place, games, tonight.setting, partner, canBank, slots.length, keepsakes.length, today]);
  const live = useMemo(() => families.flatMap((f) => f.games).filter((g) => g.paces.includes('live')).slice(0, 3), [families]);

  // "Find something to make" on an empty shelf lands here, at the right shelf of games.
  const wanted = useRef(new URLSearchParams(window.location.search).get('family'));
  useEffect(() => {
    if (!wanted.current || families.length === 0) return;
    const id = families.some((f) => f.id === wanted.current) ? wanted.current : families[0]!.id;
    wanted.current = null;
    const timer = setTimeout(() => body.current?.querySelector(`[data-family="${id}"]`)?.scrollIntoView({ block: 'start' }), 60);
    return () => clearTimeout(timer);
  }, [families]);

  const choose = useCallback((o: AwayOption) => {
    if (o.kind === 'bubble') {
      const dip = games.find((g): g is DipGame<PartyGame> => g.id === o.moduleId && g.quick !== undefined);
      if (dip) openDip(dip);
    } else if (o.kind === 'solo') nav.open(o.moduleId);
    else nav.go({ bottle: '/stash', shelf: '/shelf', story: '/stories' }[o.kind]);
  }, [games, nav]);

  return (
    <Screen title={COMMON.feature} bodyRef={body} headerExtra={<OfflineChip />}>
      <SandbarScene me={me} partner={partner} place={place} waiting={stack.total} setting={tonight.setting} />
      {place === 'sandbar' && <div className="mt-2.5" data-here=""><Badge tone="primary">{SCENE.here(partnerName)}</Badge></div>}
      <div className="mt-3"><HostLine text={barnacle.line('welcome', `${today}:${me.id}`) || SCENE.barnacleFallback} /></div>

      <div className="mt-6"><StackGrid stack={stack} loading={loading} /></div>
      <div className="mt-6"><TonightStrip /></div>
      <Doors shelf={keepsakes.length} stories={stories.filter((s) => s.toldAt === undefined).length} stash={bottles.mineWaiting} />

      {!loading && place === 'offline' && (
        <Section className="mt-6" title={partner ? CONTEXT.awayTitle(partner.name) : CONTEXT.unpairedTitle} data-section="away">
          <Card variant="inset">
            <HostLine text={barnacle.line('waiting', today) || SCENE.waitingFallback} />
            <div className="mt-3 flex flex-col gap-2">
              {away.map((o) => <OptionRow key={o.kind} testId={o.kind} glyph={o.glyph} title={o.label} hint={o.hint} onClick={() => choose(o)} />)}
            </div>
          </Card>
        </Section>
      )}
      {!loading && place === 'sandbar' && live.length > 0 && (
        <Section className="mt-6" title={CONTEXT.hereTitle} description={CONTEXT.hereBody} data-section="here">
          <Card variant="inset">
            <div className="flex flex-col gap-2">
              {live.map((g) => <OptionRow key={g.id} testId={g.id} glyph={g.glyph} title={CONTEXT.liveRow(g.title)} hint={g.pitch} onClick={() => nav.open(g.id)} />)}
            </div>
          </Card>
        </Section>
      )}

      {loading && <div className="mt-6 flex flex-col gap-3" aria-busy="true">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-24 rounded-card" />)}</div>}
      {!loading && games.length === 0 && (
        <div className="mt-6" data-section="no-games">
          <EmptyState icon="📦" title={GAMES.emptyTitle} body={GAMES.emptyBody} action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button onClick={() => nav.go('/stash')}>{GAMES.emptyStash}</Button>
              <Button variant="secondary" onClick={() => nav.go('/stories')}>{GAMES.emptyStories}</Button>
            </div>} />
        </div>
      )}
      {dips.length > 0 && (
        <Section className="mt-6" title={DIPS.heading} data-section="dips">
          <div className="scrollbar-none -mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 py-1">
            {dips.map((g) => <DipCard key={g.id} game={g} onOpen={() => openDip(g)} />)}
          </div>
        </Section>
      )}
      {families.length > 0 && (
        <div className="mt-7" data-section="games">
          <h2 className="text-xl">{GAMES.heading}</h2>
          {families.map((f) => (
            <section key={f.id} data-family={f.id} aria-labelledby={`family-${f.id}`} className="mt-4 scroll-mt-3">
              <h3 id={`family-${f.id}`} className="text-lg">{f.heading}</h3>
              <p className="mb-2.5 text-sm text-ink-2">{f.blurb}</p>
              <div className="flex flex-col gap-2.5">
                {f.games.map((g) => <GameCard key={g.id} game={g} tags={tagsFor(g, partner !== null)} waiting={moduleBadge(stack, g.id)} onOpen={() => nav.open(g.id)} />)}
              </div>
            </section>
          ))}
        </div>
      )}
    </Screen>
  );
}
