// Gathers everything the resolver and the blocks of Home need, in one hook, for Home and for the card on the app's home screen.
import { useMemo } from 'react';
import { getFeature, useFeatures } from '@/core/registry';
import { useMe } from '@/core/sdk';
import { manifest, useContent } from '@/kits/rpg-content';
import type { ContentState } from '@/kits/rpg-content';
import type { ChapterDef, Id } from '@/kits/rpg-engine';
import {
  isTogether, rpgLinks, useCampaign, useExpedition, useFlags, useItems, useParty, useReachable, useSteps, useTogetherGate, useYarn,
} from '@/kits/rpg-save';
import type { Campaign, HeroTab, PartyView, RunDoc, StepsView, TogetherGateView } from '@/kits/rpg-save';
import { chapterLine, chapterProgress, fallbackLegs, gateOpen, knackPending, learnPending, legLine, regionName } from './derive';
import type { ChapterProgress, TileInput } from './derive';
import { captionOf, resolveNext } from './resolve';
import type { HubInput, Resolved } from './resolve';
import { titleOf, useHalvesForMe, useHeroFacts, usePendingFollowUp, useRuns, useSlateItems } from './selectors';
import type { HeroFacts } from './selectors';
import { GENERIC } from './strings';

/** The scene the first chapter opens with, for as long as its content is still on the way. */
const FIRST_SCENE = 'ch0-sworn-in';

export interface ForTwo { run: RunDoc; title: string; gate: TogetherGateView }
export interface Hub {
  campaign: Campaign | null;
  party: PartyView; steps: StepsView; content: ContentState;
  chapter: { id: Id; index: number; title: string; regionId: Id; regionName: string; available: boolean; tied: boolean; subtitle: string; line: string };
  progress: ChapterProgress;
  onALeg: boolean; legsDone: number;
  resolved: Resolved; caption?: string;
  forTwo: ForTwo | null;
  knack: boolean; learn: boolean;
  flags: Id[];
  tiles: TileInput; has(id: string): boolean;
  heroes: HeroFacts;
  openRunIds: string[];
}

export const useModules = (): ((id: string) => boolean) => {
  const { features } = useFeatures();
  return useMemo(() => (id: string) => features.some((f) => f.id === id && f.status !== 'hidden'), [features]);
};
/** Outside React: is there a screen behind this link? */
export const moduleExists = (id: string): boolean => getFeature(id) !== undefined;

export function useHub(): Hub {
  const meId = useMe().id;
  const has = useModules();
  const { campaign } = useCampaign();
  const party = useParty();
  const steps = useSteps();
  const expedition = useExpedition();
  const reach = useReachable();
  const content = useContent(campaign ? [campaign.chapterId] : undefined);
  const { index } = content;
  const runs = useRuns();
  const items = useItems();
  const yarn = useYarn({ limit: 1 });
  const flags = useFlags('ch0');
  const heroes = useHeroFacts();

  const entry = manifest.chapters.find((c) => c.id === campaign?.chapterId) ?? manifest.chapters[0]!;
  const def = index?.get<ChapterDef>('chapter', entry.id);
  const linesTied = campaign?.linesTied ?? [];
  const tied = linesTied.includes(entry.id);
  const active = expedition?.status === 'active' ? expedition : undefined;
  const legs = def?.expeditions.length ?? fallbackLegs(entry.index);
  const legsDone = campaign?.expeditionsDone[entry.id] ?? 0;
  const region = regionName(entry.regionId);
  // a pack may be in the build and still not on this phone; only one that was never built closes the way
  const available = entry.available && content.reason !== 'not-built';

  const followUp = usePendingFollowUp(campaign, def, runs);
  const open = runs.filter((r) => r.status === 'open');
  const mainRun = open.find((r) => r.id === (reach.openRunId ?? followUp?.openRunId));
  const gate = useTogetherGate(mainRun?.id ?? '');
  const halves = useHalvesForMe(runs, has('rpg-campfire'));
  const tiles: TileInput = { hasMyHero: party.me !== undefined, items: items.length, yarn: yarn.length > 0, linesTied };
  const questsOpen = has('rpg-quests') && gateOpen('rpg-quests', tiles);
  const slate = useSlateItems(questsOpen, index);

  const me = party.me;
  const learn = me ? learnPending(me, party.level) : false;
  const knack = knackPending(party.partner !== undefined, campaign?.knacks.length ?? 0, party.level);
  const swearId = def ? def.prologueSceneId : content.reason === 'not-built' ? undefined : FIRST_SCENE;
  const swearIn = entry.index === 0 && swearId && has('rpg-story') && !tied && legsDone === 0 && !active && !flags.signed
    && !runs.some((r) => r.defId === swearId) ? { defId: swearId } : null;
  const titled = (kind: RunDoc['kind'], defId?: Id): { title?: string } => {
    const title = titleOf(index, kind, defId);
    return title ? { title } : {};
  };

  const input: HubInput = {
    hasCampaign: campaign !== null, hasMyHero: me !== undefined, phase: campaign?.phase ?? 'prologue',
    steps: { banked: steps.banked, freeNow: steps.freeNow }, waitsForPartner: party.waitsForPartner,
    waitingOnMe: halves.map(({ defId, ...h }) => ({ ...h, mainPath: h.runId === mainRun?.id, ...titled(h.kind, defId) })),
    mainRun: mainRun ? { runId: mainRun.id, kind: mainRun.kind, together: mainRun.together, gate: gate.state, ...titled(mainRun.kind, mainRun.defId) } : null,
    sideRuns: open.filter((r) => r.id !== mainRun?.id).map((r) => ({ runId: r.id, kind: r.kind, openedAt: r.openedAt, ...titled(r.kind, r.defId) })),
    expedition: active ? {
      id: active.id, voteWaiting: reach.resolvesAt !== undefined, ...(reach.myVote !== undefined ? { myVote: reach.myVote } : {}),
      reachable: reach.nodes.map((n) => ({ nodeId: n.id, kind: n.kind, together: isTogether(n), paid: active.paid.includes(n.id), ...titled(n.kind, n.defId) })),
    } : null,
    followUp: followUp ? { nodeId: followUp.nodeId, kind: followUp.kind, ...titled(followUp.kind, followUp.defId) } : null,
    swearIn,
    chapter: campaign ? {
      id: entry.id, index: entry.index, title: entry.title, regionName: region, available, tied, legs, legsDone,
      nextKind: (def?.expeditions[legsDone]?.kind ?? (entry.index === 0 ? 'short' : 'story')) === 'short' ? 'short' : 'story',
    } : null,
    flags: slate.flags.map((id) => ({ regionId: id, regionName: regionName(id) })).filter((f) => f.regionName), oddJobs: slate.jobs,
    hero: me ? { name: me.name, learnPending: learn, knackPending: knack, hasOrders: heroes.hasOrders } : null,
    modules: { gear: has('rpg-gear') && gateOpen('rpg-gear', tiles), quests: questsOpen },
    links: {
      hub: rpgLinks.hub, hero: (tab) => rpgLinks.hero(meId, tab as HeroTab | undefined), expedition: () => rpgLinks.expedition(),
      run: (id, kind) => rpgLinks.run({ id, kind }), slate: rpgLinks.slate, gear: () => rpgLinks.gear(),
    },
  };
  const resolved = resolveNext(input);
  const forTwo = mainRun?.together && party.waitsForPartner && (gate.state === 'waiting' || gate.state === 'released')
    ? { run: mainRun, title: input.mainRun!.title ?? GENERIC[mainRun.kind], gate } : null;
  const caption = captionOf(resolved, steps.banked, forTwo?.title);
  const progress = chapterProgress({ legs, done: legsDone, tied, expedition: active ? { at: active.at, map: active.map } : null });
  const chapter = {
    id: entry.id, index: entry.index, title: entry.title, regionId: entry.regionId, regionName: region, available, tied,
    subtitle: chapterLine(input.phase, entry), line: legLine(progress, { tied, available, legsDone, regionName: region }),
  };
  return {
    campaign, party, steps, content, chapter, progress, onALeg: active !== undefined, legsDone, resolved, ...(caption ? { caption } : {}),
    forTwo, knack, learn, flags: slate.flags, tiles, has, heroes, openRunIds: open.map((r) => r.id),
  };
}
