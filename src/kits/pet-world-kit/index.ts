// World and Lore Pack — the only public entry of src/kits/pet-world-kit. See README.md for the API with examples.
export type {
  MemberId, ServerTime, OtterStage, Traits, ModuleId, ItemId, Rarity,
  MoonName, TideLevel, CoveSeason, TimeOfDay, Hemisphere, MoonPhase, TideState, CoveClock,
  VoyageLength, Habitat, Destination, PlaceContext, Blocker, DestinationStatus, DestinationArtProps,
  NeighbourLineKey, PronounSet, Neighbour, NeighbourArtProps,
  Opinion, DiscoveryKind, Reply, Light, Discovery, FactTopic, FactCard, SlotKind, LineNeeds, Line, BlankLine, LinePools,
  WorldPack, DiscoveryGlyphProps, DiscoveryEntry,
  SatchelItemId, Steer, SatchelItem, CrewMember, StoryOtter, StoryContext, StoryBlank, VoyageStory, FillEnv,
  StoryInputs, SeasonStep, SeasonDef, HiddenCove, CoveState, CoveRow, CoveCountsInput,
  DiscoveryDoc, FactDoc, UsageDoc, CoveDoc, CoveCounts,
} from './types';

export {
  moonPhase, tideState, coveSeason, timeOfDay, timeOfDayForHour, SEASON_NAMES, backdropTide, storyTide, coveClock,
} from './clock';
export { DESTINATIONS, destination } from './destinations';
export { destinationStatus, availableDestinations, blockerText } from './unlock';

export { useCoveClock } from './useCoveClock';
export { DestinationArt } from './art/DestinationArt';
export { NeighbourArt } from './art/NeighbourArt';
export { DiscoveryGlyph, MoonGlyph } from './art/glyphs';
export { NEIGHBOURS, neighbour, neighbourLine, neighbourCue } from './neighbours';
export { HEDGE_LABELS, loadWorldPack, useWorldPack, discovery, factCard, factSourceHint } from './pack';
export { opinionOf, opinionLine, otterPicksReply } from './opinion';
export { SATCHEL_ITEMS, availableSatchelItems, crewMember } from './satchel';
export { composeVoyageStory, fillBlank } from './compose';
export { fillLine, StoryFillError } from './fill';
export { SEASONS, currentSeasonDef, seasonProgress } from './seasons';
export { HIDDEN_COVES, evaluateCoves } from './coves';
export {
  useDiscoveries, recordDiscovery, useFacts, unlockFact, useStoryInputs, commitStory, useNeighboursMet,
  useHiddenCoves, syncHiddenCoves, reviveCove,
} from './logs';
