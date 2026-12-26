// The hub's other rules, all pure: the map, the four beats, tiles, pending picks, tuning, the Kettle and the ceremonies (spec 4.2 to 4.9).
import type { ChapterEntry } from '@/kits/rpg-content';
import { knownSkillSlots, unlocksBetween } from '@/kits/rpg-engine';
import type { ExpeditionMap, HeroBuild, Id, MemberId, Tuning, Unlock, YarnEntry } from '@/kits/rpg-engine';
import { MAIN_LINES, REGION_LABELS, WORLD_LAYOUT, starSlot } from '@/kits/rpg-art-world';
import type { RegionId, WorldMapIsland, WorldMapLine, WorldMapStar } from '@/kits/rpg-art-world';
import { fmt } from '@/kits/rpg-ui';
import type { Campaign } from '@/kits/rpg-save';
import { TILE_COPY, UNLOCK_COPY, say } from './strings';
import type { TileId } from './strings';

export type Chapters = readonly Pick<ChapterEntry, 'id' | 'index' | 'title' | 'regionId' | 'available'>[];
export const regionName = (id: Id): string => (REGION_LABELS as Record<string, string>)[id] ?? '';
export const isRegionId = (id: string): id is RegionId => Object.hasOwn(WORLD_LAYOUT, id);

// ------------------------------------------------------------------------------------------------ the map (4.2)

export function islandStates(chapters: Chapters, chapterId: Id, linesTied: readonly Id[], flagged: readonly Id[] = []): WorldMapIsland[] {
  const cur = chapters.find((c) => c.id === chapterId);
  const reachesOn = cur !== undefined && (cur.available || linesTied.includes(cur.id));
  return chapters.map((c) => {
    const tied = linesTied.includes(c.id);
    const state = tied ? 'tied'
      : c === cur ? (c.available ? 'current' : 'reachable')
        : cur && reachesOn && c.index === cur.index + 1 ? 'reachable' : 'far';
    return { regionId: c.regionId, state, flag: tied && flagged.includes(c.regionId), name: regionName(c.regionId) };
  });
}

const lineOf = (chapterId: Id): number => Number(/^ch(\d+)$/.exec(chapterId)?.[1] ?? -1);
/** The map lines that go with these tied chapters, in chapter order. The last chapter has none. */
export const lineIndexes = (chapterIds: readonly Id[]): number[] =>
  chapterIds.map(lineOf).filter((n) => n >= 0 && n < MAIN_LINES.length).sort((a, b) => a - b);

/**
 * `lighting`: the tied card is on, so unseen lines light now. Until then a tied line nobody watched on this member's phones is
 * drawn slack, because the map starts lighting a `justLit` line the moment it is told about it.
 */
export function lineStates(linesTied: readonly Id[], seenLines: readonly number[], lighting: boolean): WorldMapLine[] {
  const tied = new Set(lineIndexes(linesTied));
  return MAIN_LINES.map(({ index, from, to }) => {
    const fresh = tied.has(index) && !seenLines.includes(index);
    return { from, to, tied: tied.has(index) && (!fresh || lighting), justLit: fresh && lighting };
  });
}

export const starsOf = (chapters: Chapters, stars: readonly { name: string; chapterId: Id }[]): WorldMapStar[] =>
  stars.map((s) => ({ name: s.name, ...starSlot(chapters.find((c) => c.id === s.chapterId)?.index ?? 0) }));

/** When the newest of these lines was tied, so two phones light it in step. */
export function litSince(yarn: readonly YarnEntry[], chapterIds: readonly Id[]): number | undefined {
  let at: number | undefined;
  for (const e of yarn) {
    if (e.kind === 'line.tied' && chapterIds.includes(String(e.data.chapterId)) && (at === undefined || e.at > at)) at = e.at;
  }
  return at;
}

export const MAP_W = 360;
export const MAP_H = 460;
export const PEEK_H = 240;
/** How far the folded map is pushed up, so the island that matters sits in the middle of the frame. */
export function peekOffset(regionId: Id | undefined, frameWidth: number): number {
  const scale = frameWidth / MAP_W;
  const y = regionId !== undefined && isRegionId(regionId) ? WORLD_LAYOUT[regionId].y : MAP_H;
  return Math.round(Math.min(Math.max(y * scale - PEEK_H / 2, 0), Math.max(0, MAP_H * scale - PEEK_H)));
}

// ------------------------------------------------------------------------------------------------ chapter progress (4.3)

export type BeatState = 'done' | 'now' | 'ahead';
export interface ChapterProgress { p1000: number; beats: BeatState[]; stop: number; stops: number; leg: number; legs: number; active: boolean }

/** Legs while the chapter's content is not here: one short leg, eight ordinary ones, and the finale's two. */
export const fallbackLegs = (chapterIndex: number): number => (chapterIndex === 0 ? 1 : chapterIndex === 9 ? 2 : 4);

export function chapterProgress(i: {
  legs: number; done: number; tied: boolean; expedition: null | { at: string | null; map: Pick<ExpeditionMap, 'nodes'> };
}): ChapterProgress {
  const legs = Math.max(1, i.legs);
  const done = Math.min(Math.max(0, i.done), legs);
  const nodes = i.expedition?.map.nodes ?? [];
  const stops = nodes.length > 0 ? Math.max(...nodes.map((n) => n.row)) + 1 : 9;
  const at = i.expedition?.at;
  const here = at ? nodes.find((n) => n.id === at) : undefined;
  const cleared = here ? here.row + 1 : 0;
  const p1000 = Math.min(1000, Math.floor((done * 1000 + Math.floor((cleared * 1000) / stops)) / legs));
  const beatNow = Math.min(3, Math.floor((p1000 * 4) / 1000));
  const beats = [0, 1, 2, 3].map((k): BeatState => (i.tied || k < beatNow ? 'done' : k === beatNow ? 'now' : 'ahead'));
  return { p1000, beats, stop: Math.min(cleared + 1, stops), stops, leg: Math.min(done + 1, legs), legs, active: i.expedition !== null };
}

export function legLine(p: ChapterProgress, c: { tied: boolean; available: boolean; legsDone: number; regionName: string }): string {
  if (c.tied) return say('leg.tied', { region: c.regionName });
  if (p.active) return say('leg.active', { leg: p.leg, legs: p.legs, stop: p.stop, stops: p.stops });
  if (!c.available) return say('leg.inking');
  if (c.legsDone < p.legs) return say('leg.ready', { leg: p.leg, legs: p.legs });
  return say('leg.tie');
}

export function chapterLine(phase: 'prologue' | 'chapter' | 'tending', c: { index: number; title: string }): string {
  if (phase === 'tending') return say('chapter.tending');
  return c.index === 0 ? say('chapter.prologue', { title: c.title }) : say('chapter.nth', { n: c.index, title: c.title });
}

/** The chapter to fetch ahead of time, or null. */
export function toPreload(chapters: Chapters, chapterId: Id, done: number, onALeg: boolean): Id | null {
  const cur = chapters.find((c) => c.id === chapterId);
  if (!cur || !(done >= 3 || (cur.index === 0 && (onALeg || done >= 1)))) return null;
  const next = chapters.find((c) => c.index === cur.index + 1);
  return next?.available ? next.id : null;
}

// ------------------------------------------------------------------------------------------------ what a Tender may still pick (4.4 rules 3, 4)

/** rpg-hero 4.3; a copy, because features cannot import each other. */
export const traitPoints = (level: number): number => 4 + Math.floor(level / 5);
export function learnPending(hero: Pick<HeroBuild, 'knownSkillIds' | 'path' | 'traits'>, level: number): boolean {
  const spent = Object.values(hero.traits).reduce((a, b) => a + b, 0);
  return knownSkillSlots(level) > hero.knownSkillIds.length || (level >= 10 && !hero.path) || traitPoints(level) > spent;
}
export const KNACK_LEVELS = [8, 16, 24] as const;
export const knackPending = (hasPartnerHero: boolean, picked: number, level: number): boolean =>
  hasPartnerHero && picked < KNACK_LEVELS.filter((n) => n <= level).length;

// ------------------------------------------------------------------------------------------------ tiles (3.3)

export interface TileInput { hasMyHero: boolean; items: number; yarn: boolean; linesTied: readonly Id[] }
const GATES: readonly { id: TileId; icon: string; open(i: TileInput): boolean }[] = [
  { id: 'rpg-hero', icon: '🦦', open: (i) => i.hasMyHero },
  { id: 'rpg-gear', icon: '🎒', open: (i) => i.items > 0 || i.linesTied.includes('ch0') },
  { id: 'rpg-chronicle', icon: '📜', open: (i) => i.yarn },
  { id: 'rpg-lodge', icon: '🏠', open: (i) => i.linesTied.includes('ch0') },
  { id: 'rpg-quests', icon: '🪧', open: (i) => i.linesTied.includes('ch0') },
  { id: 'rpg-fishing', icon: '🎣', open: (i) => i.linesTied.includes('ch1') },
  { id: 'rpg-galley', icon: '🍲', open: (i) => i.linesTied.includes('ch2') },
];
export interface Tile { id: TileId; icon: string; title: string; tagline: string; fresh: boolean; learn: boolean }

export const gateOpen = (id: TileId, i: TileInput): boolean => GATES.find((g) => g.id === id)?.open(i) ?? false;
/** The doors there are: the module exists and the story has reached it. `known` are the tiles whose dot was cleared. */
export function tileList(i: TileInput & { has(id: string): boolean; known: readonly string[]; learn: boolean }): Tile[] {
  return GATES.filter((g) => i.has(g.id) && g.open(i)).map(({ id, icon }) => ({
    id, icon, title: TILE_COPY[id][0], tagline: TILE_COPY[id][1], fresh: !i.known.includes(id), learn: id === 'rpg-hero' && i.learn,
  }));
}

// ------------------------------------------------------------------------------------------------ settings (4.8)

export function wantTuning(mineGentler: boolean, theirsGentler: boolean, knottierActive: boolean): Tuning {
  return mineGentler || theirsGentler ? 'gentler' : knottierActive ? 'knottier' : 'standard';
}
export type Pace = Campaign['settings']['pace'];
export type KettleDepth = 'sparks' | 'embers' | 'deep-coals';
const ORDER: readonly KettleDepth[] = ['sparks', 'embers', 'deep-coals'];
/** As deep as both are up for. The mutual switch has the last word on Deep Coals, as it has for the Kettle itself. */
export function effectiveKettle(mine: KettleDepth, theirs: KettleDepth, deepCoalsActive = true): KettleDepth {
  const both = ORDER[Math.min(ORDER.indexOf(mine), ORDER.indexOf(theirs))]!;
  return both === 'deep-coals' && !deepCoalsActive ? 'embers' : both;
}

// ------------------------------------------------------------------------------------------------ ceremonies (4.9)

/** rpg-hub.seen/{memberId}, private to its member. */
export interface SeenDoc {
  v: 1;
  prologue: boolean; sworn: boolean; partnerHero: boolean;
  level: number; lines: number[]; chapters: Id[]; recapAt: number; tiles: string[]; invited: string[];
  posted: { firstTry?: true };
}
/** What a member who has never seen the hub starts from: everything so far is old news. */
export const firstSight = (i: { level: number; linesTied: readonly Id[]; now: number }): SeenDoc => ({
  v: 1, prologue: false, sworn: false, partnerHero: false, level: i.level, lines: lineIndexes(i.linesTied), chapters: [...i.linesTied],
  recapAt: i.now, tiles: [], invited: [], posted: {},
});

export type Ceremony =
  | { t: 'sworn'; second: boolean }
  | { t: 'joined' }
  | { t: 'line-tied'; chapterIds: Id[]; lineIndexes: number[] }
  | { t: 'level-up'; from: number; to: number; unlocks: Unlock[] };
export interface CeremonyInput {
  seen: SeenDoc; level: number; linesTied: readonly Id[]; hasMyHero: boolean; hasPartnerHero: boolean; myHeroIsOlder: boolean;
}

export function ceremonyQueue(i: CeremonyInput): Ceremony[] {
  if (!i.hasMyHero) return [];
  const out: Ceremony[] = [];
  if (!i.seen.sworn) out.push({ t: 'sworn', second: i.hasPartnerHero });
  if (i.hasPartnerHero && !i.seen.partnerHero && i.myHeroIsOlder) out.push({ t: 'joined' });
  // whoever ties on to a journey under way is sworn in, and the rest of it is history
  if (!i.seen.sworn && i.hasPartnerHero && !i.myHeroIsOlder) return out;
  const fresh = i.linesTied.filter((id) => !i.seen.chapters.includes(id)).sort((a, b) => lineOf(a) - lineOf(b));
  if (fresh.length > 0) out.push({ t: 'line-tied', chapterIds: fresh, lineIndexes: lineIndexes(fresh) });
  if (i.level > i.seen.level) out.push({ t: 'level-up', from: i.seen.level, to: i.level, unlocks: unlocksBetween(i.seen.level, i.level) });
  return out;
}

const union = <T,>(a: readonly T[], b: readonly T[]): T[] => [...a, ...b.filter((x) => !a.includes(x))];
/** What closing a ceremony writes to my own `seen` document. */
export function closing(c: Ceremony, i: CeremonyInput): Partial<SeenDoc> {
  switch (c.t) {
    case 'joined': return { partnerHero: true };
    case 'line-tied':
      return { chapters: union(i.seen.chapters, c.chapterIds), lines: union(i.seen.lines, c.lineIndexes).sort((a, b) => a - b) };
    case 'level-up': return { level: Math.max(c.to, i.seen.level) };
    case 'sworn':
      if (!i.hasPartnerHero || i.myHeroIsOlder) return { sworn: true };
      return {
        sworn: true, partnerHero: true, level: Math.max(i.level, i.seen.level),
        chapters: union(i.seen.chapters, i.linesTied), lines: union(i.seen.lines, lineIndexes(i.linesTied)).sort((a, b) => a - b),
      };
  }
}

/** One row per kind, in the order the engine lists them. */
export function unlockRows(unlocks: readonly Unlock[]): { kind: Unlock['kind']; text: string }[] {
  const count = new Map<Unlock['kind'], number>();
  for (const u of unlocks) count.set(u.kind, (count.get(u.kind) ?? 0) + (u.n ?? 1));
  return [...count].map(([kind, n]) => ({ kind, text: n === 1 ? UNLOCK_COPY[kind][0] : fmt(UNLOCK_COPY[kind][1], { n }) }));
}

/** Two heroes made in the same instant still get one "older" on both phones. */
export const isOlder = (mine: { id: MemberId; at: number }, theirs: { id: MemberId; at: number }): boolean =>
  mine.at < theirs.at || (mine.at === theirs.at && mine.id < theirs.id);
