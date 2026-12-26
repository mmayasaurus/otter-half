// World Art: the only public entry of the kit. Consumers import from '@/kits/rpg-art-world' and nothing deeper.
export { LooseEnd } from './LooseEnd';
export { SnarlFigure, SnarlCenter } from './SnarlFigure';
export { NpcPortrait } from './NpcPortrait';
export { RegionBackdrop } from './RegionBackdrop';
export { WorldMap } from './WorldMap';
export { CampScene } from './CampScene';
export { FrayMascot } from './FrayMascot';
export { RopewalkScene } from './RopewalkScene';
export { MooringKnot } from './MooringKnot';
export { WorldArtGallery } from './LazyGallery';

export { AMBER, INK, PAPER, NIGHT_SEA, NIGHT_SKY, REGION_PALETTES, islandFill } from './palette';
export { WORLD_LAYOUT, MAIN_LINES, starSlot, knotStage } from './geom';
export { WORLD_ART_IDS, WORLD_ART_PLANNED, hasWorldArt } from './ids';
export {
  REGION_LABELS, describeBackdrop, describeCamp, describeFray, describeLooseEnd, describeNpc, describeRopewalk,
  describeSnarl, describeWorldMap,
} from './describe';

export type {
  ArtCommon, BackdropVariant, CampSceneProps, CastId, FamilyId, FolkSpecies, FrayMascotProps, FrayMood, IslandState,
  KettleState, KnotView, LooseEndMood, LooseEndProps, MooringKnotProps, MotifId, NpcExpression, NpcPortraitProps,
  RegionBackdropProps, RegionId, RopewalkSceneProps, Seat, SnarlArtId, SnarlCenterProps, SnarlFigureProps,
  StationArtId, WeatherId, WorldMapIsland, WorldMapLine, WorldMapProps, WorldMapStar,
} from './types';
