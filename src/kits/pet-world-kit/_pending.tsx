// Temporary bodies for exports whose real module has not landed yet. Signatures are final (see types.ts and
// docs/specs/pet/pet-world-kit.md); index.ts moves each export to its real module as it is finished.
import type { ReactElement } from 'react';
import type * as T from './types';

const NOT_YET = 'pet-world-kit: this part is still being built';
const D0 = () => new Date(0);

export function moonPhase(_at: Date): T.MoonPhase { return { fraction: 0, name: 'new', ageDays: 0, illumination: 0 }; }
export function tideState(_at: Date): T.TideState { return { level: 'mid', height: 0, lowLowWindow: false, nextLowLow: D0() }; }
export function coveSeason(_at: Date, _h: T.Hemisphere): T.CoveSeason { return 'welling'; }
export function timeOfDay(_at: Date): T.TimeOfDay { return 'day'; }
export function timeOfDayForHour(_hour: number): T.TimeOfDay { return 'day'; }
export const SEASON_NAMES: Record<T.CoveSeason, { name: string; inText: string; blurb: string }> = {
  stormlight: { name: 'Stormlight', inText: 'Stormlight', blurb: '' },
  welling: { name: 'The Welling', inText: 'the Welling', blurb: '' },
  longlight: { name: 'Longlight', inText: 'Longlight', blurb: '' },
  gathering: { name: 'The Gathering', inText: 'the Gathering', blurb: '' },
};
export function backdropTide(level: T.TideLevel): 'low' | 'mid' | 'high' { return level === 'low-low' ? 'low' : level; }
export function storyTide(_at: Date): T.TideLevel { return 'mid'; }
export function coveClock(at: Date, h: T.Hemisphere): T.CoveClock {
  return { at, moon: moonPhase(at), tide: tideState(at), season: coveSeason(at, h), timeOfDay: 'day', label: '' };
}
export function useCoveClock(h: T.Hemisphere): T.CoveClock { return coveClock(D0(), h); }
export function MoonGlyph(_p: { fraction: number; size?: number; label?: string }): ReactElement { return <span />; }

export const DESTINATIONS: T.Destination[] = [];
export function destination(_id: string): T.Destination { throw new Error(NOT_YET); }
export function destinationStatus(d: T.Destination, _ctx: T.PlaceContext): T.DestinationStatus { return { destination: d, known: false, open: false, blockers: [] }; }
export function availableDestinations(_ctx: T.PlaceContext): T.Destination[] { return []; }
export function blockerText(_b: T.Blocker, _at: Date): string { return ''; }
export function DestinationArt(_p: T.DestinationArtProps): ReactElement { return <span />; }

export const NEIGHBOURS: T.Neighbour[] = [];
export function neighbour(_id: string): T.Neighbour { throw new Error(NOT_YET); }
export function neighbourLine(_id: string, _key: T.NeighbourLineKey, _seed: string, _fill?: T.FillEnv): string { return ''; }
export function neighbourCue(_id: string): void {}
export function NeighbourArt(_p: T.NeighbourArtProps): ReactElement { return <span />; }
export function useNeighboursMet(): { id: string; times: number }[] { return []; }

export const HEDGE_LABELS: Record<T.FactCard['hedge'], string> = {
  solid: 'Well documented', sometimes: 'True sometimes', 'popular-but-overstated': 'Popular, a bit overstated',
};
export function loadWorldPack(): Promise<T.WorldPack> { return Promise.reject(new Error(NOT_YET)); }
export function useWorldPack(): T.WorldPack | undefined { return undefined; }
export function discovery(_id: string, _pack: T.WorldPack): T.Discovery { throw new Error(NOT_YET); }
export function factCard(_id: string, _pack: T.WorldPack): T.FactCard { throw new Error(NOT_YET); }
export function factSourceHint(_id: string, _pack: T.WorldPack): string { return ''; }
export function opinionOf(_d: string, _m: T.MemberId, _pack: T.WorldPack): T.Opinion { return 'likes'; }
export function opinionLine(_d: string, _o: { memberId: T.MemberId; name: string; pronouns: T.PronounSet }, _pack: T.WorldPack): string { return ''; }
export function otterPicksReply(_d: T.Discovery, _t: T.Traits, _seed: string): T.Reply['id'] { return 'a'; }
export function DiscoveryGlyph(_p: T.DiscoveryGlyphProps): ReactElement { return <span />; }
export function useDiscoveries(): T.DiscoveryEntry[] { return []; }
export function recordDiscovery(_id: string, _o?: { by?: T.MemberId[] }): Promise<{ isNew: boolean }> { return Promise.resolve({ isNew: false }); }
export function useFacts(): string[] { return []; }
export function unlockFact(_id: string, _via?: string): Promise<{ isNew: boolean }> { return Promise.resolve({ isNew: false }); }

export const SATCHEL_ITEMS: T.SatchelItem[] = [];
export function availableSatchelItems(_n: number): T.SatchelItem[] { return []; }
export function crewMember(o: { memberId: T.MemberId; name: string; pronouns: T.PronounSet }, aboard: T.CrewMember['aboard'], packed?: T.SatchelItemId): T.CrewMember {
  return { memberId: o.memberId, aboard, packed, name: o.name, pronouns: o.pronouns };
}
export function composeVoyageStory(_ctx: T.StoryContext, _pack: T.WorldPack): T.VoyageStory { throw new Error(NOT_YET); }
export function fillBlank(stem: string, answer: string): string { return stem.replace('____', answer); }
export function useStoryInputs(): T.StoryInputs { return { ready: false, seen: [], usage: {}, owned: [] }; }
export function commitStory(_seed: string, _s: T.VoyageStory, _crew: T.MemberId[]): Promise<{ newDiscovery: boolean; newFacts: string[] }> { return Promise.resolve({ newDiscovery: false, newFacts: [] }); }
export function fillLine(template: string, _env: T.FillEnv): string { return template; }
export class StoryFillError extends Error {}

export const SEASONS: T.SeasonDef[] = [];
export function currentSeasonDef(_at: Date, _h: T.Hemisphere): T.SeasonDef { throw new Error(NOT_YET); }
export function seasonProgress(_def: T.SeasonDef, _points: number): { reached: number; next?: { at: number; toGo: number } } { return { reached: 0 }; }
export const HIDDEN_COVES: T.HiddenCove[] = [];
export function useHiddenCoves(): T.CoveRow[] { return []; }
export function syncHiddenCoves(_c: T.CoveCountsInput): Promise<{ found: string[] }> { return Promise.resolve({ found: [] }); }
export function reviveCove(_id: string, _o: { feature: T.ModuleId }): Promise<{ ok: boolean; items: T.ItemId[] }> { return Promise.resolve({ ok: false, items: [] }); }
export function evaluateCoves(_rows: Pick<T.CoveRow, 'id' | 'state'>[], _c: { coupleTides: number; discoveries: number; sketches: number }): { toFind: string[]; ready: string[] } { return { toFind: [], ready: [] }; }
