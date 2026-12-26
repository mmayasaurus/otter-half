// @/kits/rpg-art — the two Tenders, their gear, and every small picture the Adventure needs. See README.md.
export type {
  AnchorName, Expression, Facing, FurPalette, FxKind, GearArtInfo, KinDef, KinId, LayerSlot, NodeState, PairContrast, PairScene, Pose,
} from './types';
export { EXPRESSIONS, LAYER_ORDER, POSES } from './types';
export { ART_IDS, ART_INDEX, ART_V, hasArt } from './ids';
export { gearInfo } from './gear-index';
export { colorDistance } from './color';
export {
  describeLook, FUR_PALETTES, KIN, lookFromIdentity, normalizeLook, pairContrast, pairOrder, randomLook, suggestTrimSwap,
  TRIM_SWATCHES, withKin, withPalette,
} from './look';
export { poseAnchor } from './rig/poses';
export { HeroFigure, HeroPair, HeroPortrait, HeroSilhouette, HeroThumb } from './Hero';
export type { HeroFigureProps, HeroPairProps, HeroPortraitProps } from './Hero';
export { heroBitmap } from './raster';
export { ItemIcon } from './icons/ItemIcon';
export { SkillIcon } from './icons/SkillIcon';
export { CallingCrest, MarkIcon, MaterialIcon, NodeGlyph, SlotGlyph } from './icons/glyphs';
export { Fx } from './Fx';
export { RpgArtGallery } from './Gallery';
