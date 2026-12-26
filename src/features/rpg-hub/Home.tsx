// Home of the Adventure (spec 3.2): gathers the inputs, lays out the blocks, and keeps the hub's own small notes.
import { useEffect, useRef, useState } from 'react';
import { Settings } from 'lucide-react';
import { useNav } from '@/core/nav';
import { db, useDoc, useMe, usePartner } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { IconButton, Sheet } from '@/core/ui';
import { REGION_PALETTES } from '@/kits/rpg-art-world';
import type { FrayMood } from '@/kits/rpg-art-world';
import { manifest, preloadChapter } from '@/kits/rpg-content';
import { rpgMoments, useItems, useYarn } from '@/kits/rpg-save';
import { RpgNotice, RpgScreen } from '@/kits/rpg-ui';
import { useActs } from './actions';
import { useKeepSettings } from './asks';
import { CeremonyView } from './Ceremonies';
import { ChapterCard } from './ChapterCard';
import {
  ceremonyQueue, closing, isOlder, isRegionId, islandStates, lineStates, litSince, starsOf, tileList, toPreload,
} from './derive';
import type { Ceremony, CeremonyInput } from './derive';
import { ForTwoCard } from './ForTwoCard';
import { useHub } from './input';
import type { Hub } from './input';
import { IslandSheet } from './IslandSheet';
import { MapPeek } from './MapPeek';
import { NextThing } from './NextThing';
import { PartyStrip } from './PartyStrip';
import { RecapCard } from './RecapCard';
import { quietCursor, recapView } from './recap';
import type { SeenApi } from './seen';
import { contentLabel } from './selectors';
import SettingsBlock from './SettingsBlock';
import { S, TILE_COPY } from './strings';
import { Tiles } from './Tiles';
import type { TodayHint } from './today';

const TILE_IDS = Object.keys(TILE_COPY);
const SETTLE_MS = 1000;
const PROUD_MS = 6000;

/** Yarn of a partner turned into a card, for Home and for the card on the app's home screen. */
export function useRecap(hub: Hub, recapAt: number, levelSeen: number) {
  const meId = useMe().id;
  const partnerId = usePartner()?.id ?? null;
  const entries = useYarn({ since: recapAt, limit: 50 });
  const items = useItems({ ownerId: meId });
  const { party, content } = hub;
  const view = recapView({
    entries, recapAt, meId, partnerId, items, levelNow: party.level, levelSeen,
    names: { ...(party.me ? { [meId]: party.me.name } : {}), ...(party.partner && partnerId ? { [partnerId]: party.partner.name } : {}) },
    label: (id) => contentLabel(content.index, id),
  });
  return { view, quiet: quietCursor(entries, recapAt, partnerId) };
}

/** What the today item knows about the Adventure: rewritten a second after something in it changed. */
function useTodayHint(hub: Hub): void {
  const meId = useMe().id;
  const today = useToday();
  const { doc, loading } = useDoc<TodayHint>('rpg-hub.today', meId);
  const yarn = useYarn({ limit: 50 });
  const hint: TodayHint = {
    v: 1, day: today, steps: hub.steps.banked, cap: hub.steps.cap, forTwo: hub.forTwo?.title ?? null,
    played: yarn.some((e) => (e.by === meId || e.by === 'both') && day.key(e.at) === today),
  };
  const next = JSON.stringify(hint);
  const stale = !loading && (!doc || (Object.keys(hint) as (keyof TodayHint)[]).some((k) => doc.data[k] !== hint[k]));
  useEffect(() => {
    if (!stale) return undefined;
    const timer = setTimeout(() => {
      // private counts when the document is created; a merge would create a shared one
      const write = db.get('rpg-hub.today', meId) ? db.merge : db.set;
      void write('rpg-hub.today', meId, JSON.parse(next) as TodayHint, { private: true });
    }, SETTLE_MS);
    return () => clearTimeout(timer);
  }, [stale, next, meId]);
}

export function Home({ seen: api }: { seen: SeenApi }) {
  const nav = useNav();
  const meId = useMe().id;
  const partnerId = usePartner()?.id;
  const today = useToday();
  const hub = useHub();
  const { campaign, party, steps, content, chapter, resolved } = hub;
  const { seen, settled, patch } = api;
  useKeepSettings();
  useTodayHint(hub);

  const forTwo = useRef<HTMLDivElement>(null);
  const { busy, run } = useActs(() => { setTimeout(() => forTwo.current?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 80); });

  // ---- sheets are addresses
  const island = nav.match('/island/:regionId')?.regionId;
  const settings = nav.match('/settings') !== null;
  const lost = island !== undefined && !isRegionId(island);
  useEffect(() => { if (lost) nav.go('/', { replace: true }); }, [lost, nav]);
  const atHome = nav.path === '/';

  // ---- once per member
  const { mineAt, theirsAt } = hub.heroes;
  const linesTied = campaign?.linesTied ?? [];
  const input: CeremonyInput = {
    seen, level: party.level, linesTied, hasMyHero: party.me !== undefined, hasPartnerHero: party.partner !== undefined,
    myHeroIsOlder: mineAt === undefined || theirsAt === undefined || !partnerId || isOlder({ id: meId, at: mineAt }, { id: partnerId, at: theirsAt }),
  };
  // a card that is up stays up: news that comes in meanwhile waits its turn
  const shown = useRef<Ceremony['t'] | null>(null);
  const queue = settled && atHome ? ceremonyQueue(input) : [];
  const ceremony = queue.find((c) => c.t === shown.current) ?? queue[0];
  useEffect(() => { shown.current = ceremony?.t ?? null; }, [ceremony?.t]);
  const lighting = ceremony?.t === 'line-tied' && ceremony.lineIndexes.some((n) => !seen.lines.includes(n));
  const [proud, setProud] = useState(false);
  useEffect(() => {
    if (!proud) return undefined;
    const timer = setTimeout(() => setProud(false), PROUD_MS);
    return () => clearTimeout(timer);
  }, [proud]);

  const firstTry = settled && !seen.posted.firstTry;
  useEffect(() => {
    if (!firstTry) return;
    void rpgMoments.firstTry('rpg-hub').then(() => patch({ posted: { firstTry: true } }), () => undefined); // offline: next visit
  }, [firstTry, patch]);

  // ---- the Yarn so far
  const [closed, setClosed] = useState(false);
  const levelSeen = useRef<number | null>(null);
  if (settled && levelSeen.current === null) levelSeen.current = seen.level;
  const recap = useRecap(hub, seen.recapAt, levelSeen.current ?? party.level);
  const quiet = settled ? recap.quiet : null;
  useEffect(() => {
    if (quiet === null) return undefined;
    const timer = setTimeout(() => patch({ recapAt: quiet }), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [quiet, patch]);

  // ---- the next chapter, ahead of time
  const preload = campaign ? toPreload(manifest.chapters, campaign.chapterId, hub.legsDone, hub.onALeg) : null;
  useEffect(() => { if (preload) preloadChapter(preload); }, [preload]);

  const chapters = manifest.chapters.map((c) => (c.id === chapter.id ? { ...c, available: chapter.available } : c));
  const islands = islandStates(chapters, chapter.id, linesTied, hub.flags);
  const yarn = useYarn({ limit: 50 });
  const litAt = ceremony?.t === 'line-tied' ? litSince(yarn, ceremony.chapterIds) : undefined;
  const mood: FrayMood = proud ? 'proud' : resolved.notes.includes('steps-resting') ? 'asleep' : 'holding';
  const offline = content.status === 'missing' && content.reason !== 'not-built';

  return (
    <RpgScreen
      title={S.title} subtitle={chapter.subtitle} steps={{ banked: steps.banked, freeNow: steps.freeNow, cap: steps.cap }}
      tint={isRegionId(chapter.regionId) ? REGION_PALETTES[chapter.regionId].a : undefined} onBack={() => nav.home()}
      actions={<IconButton label={S['home.settings']} icon={Settings} onClick={() => nav.go('/settings')} />}
      banner={offline ? <RpgNotice compact kind={content.reason === 'offline' ? 'offline' : 'missing-chapter'} onRetry={content.retry} onAction={content.retry} /> : undefined}
      footer={<NextThing resolved={resolved} caption={hub.caption} loading={content.status === 'loading'} busy={busy} run={run} />}
    >
      <div className="flex flex-col gap-5 pb-2">
        {settled && recap.view && !closed && (
          <RecapCard
            view={recap.view} hasYarn={hub.has('rpg-chronicle')} hasGear={hub.has('rpg-gear')}
            onClose={() => { setClosed(true); patch({ recapAt: recap.view!.cursor }); }}
          />
        )}
        <MapPeek
          islands={islands} lines={lineStates(linesTied, settled ? seen.lines : [0, 1, 2, 3, 4, 5, 6, 7, 8], lighting)} stars={starsOf(chapters, campaign?.stars ?? [])}
          focus={chapter.regionId} lanterns={party.partnerHere ? 2 : 1} lighting={lighting} {...(litAt !== undefined ? { litAt } : {})}
          onIsland={(id) => nav.go(`/island/${id}`)}
          onLit={(n) => patch((s) => (s.lines.includes(n) ? {} : { lines: [...s.lines, n].sort((a, b) => a - b) }))}
        />
        <ChapterCard hub={hub} />
        <ForTwoCard ref={forTwo} hub={hub} seen={api} run={run} />
        <PartyStrip party={party} mood={mood} today={today} />
        <Tiles
          tiles={tileList({ ...hub.tiles, has: hub.has, known: settled ? seen.tiles : TILE_IDS, learn: hub.learn })}
          onKnown={(id) => patch((s) => (s.tiles.includes(id) ? {} : { tiles: [...s.tiles, id] }))}
        />
      </div>

      <Sheet open={settings} onClose={() => nav.back()} title={S['home.settings']} tone="adventure"><SettingsBlock /></Sheet>
      {island !== undefined && isRegionId(island) && (
        <IslandSheet regionId={island} state={islands.find((i) => i.regionId === island)?.state ?? 'far'} hub={hub} onClose={() => nav.back()} />
      )}
      {ceremony && !lighting && (
        <CeremonyView
          key={ceremony.t} ceremony={ceremony} hub={hub}
          onClose={() => { setProud(true); patch(closing(ceremony, input)); }}
        />
      )}
    </RpgScreen>
  );
}
