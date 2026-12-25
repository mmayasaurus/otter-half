// arcade-board-kit — the arcade's toolbox: grid arithmetic, packed boards, driftwood shapes, fair bags, board
// layout and touch mapping, sea tokens, plank and sand cells, water, frames, the arcade otter and juice presets.
// This file is the only public entry. Importing it is safe in a plain Node test process.
// Reference with examples: README.md

// Grid
export {
  cellCoord, cellIndex, colCells, collapseRows, compactDown, floodFill, fullCols, fullRows, hexNeighbors, inBounds,
  neighborTable, neighbors4, neighbors8, rowCells,
} from './grid';
export type { GridSize } from './grid';

// Packed boards
export { PACK_FORMAT, PackError, packCells, packedLength, tryUnpackCells, unpackCells } from './pack';
export type { BitsPerCell } from './pack';

// Driftwood shapes
export {
  DRIFTWOOD_SHAPES, SHAPE_SETS, SHAPE_TONE, anyPlacement, distinctRotations, findLibraryShape, findPlacements, fitsAt,
  makeShape, rotateShape, rotationShift, shapeAt, shapeCellsAt, shapeKey, shapeSize,
} from './shapes';
export type { Shape, ShapeId, Turns } from './shapes';

// Fair bags
export { makeBag } from './bag';
export type { FairBag, RngLike } from './bag';

// Layout and touch
export {
  DRAG_LIFT_PX, MIN_TOUCH_CELL, cellAtPoint, cellCenter, cellRect, dragLift, fitBoard, hexCellAtPoint, liftedAnchor,
} from './layout';
export type { BoardLayout } from './layout';

// Sea tokens
export { SEA_TOKENS, SEA_TOKEN_ORDER, tokenLabel, tokenSet } from './palette';
export type { BoardTheme, PlankTone, SeaToken, SeaTokenId } from './palette';
export type { SeaGlyph } from './glyphs';
export { drawToken, prewarmTokens, tokenSprite } from './drawTokens';
export type { TokenStyle } from './drawTokens';

// Cells, water, frame, otter
export { drawPlankCell, drawSandCell } from './drawCells';
export type { SandState } from './drawCells';
export { drawBoardFrame, drawWater } from './drawScene';
export { BOT_OTTER_COLORS, drawArcadeOtter, otterColors } from './drawOtter';
export type { OtterColors, OtterPose } from './drawOtter';
export { boardTheme, clearSpriteCache } from './sprites';

// Juice presets
export {
  CALM_PREF_KEY, chainFrequency, chainSemitone, isCalmEffects, otterFrame, particleBudget, playChainPop, setCalmEffects,
  shakeOffset, shakeSpec, useCalmEffects,
} from './juice';
export type { ShakeSize } from './juice';

// Components
export { SeaTokenIcon } from './components/SeaTokenIcon';
export type { SeaTokenIconProps } from './components/SeaTokenIcon';
export { ScorePop, useScorePops } from './components/ScorePop';
export type { ScorePopProps } from './components/ScorePop';
export { PackedBoardPreview } from './components/PackedBoardPreview';
export type { PackedBoardPreviewProps, PreviewSwatch } from './components/PackedBoardPreview';
export { ShapeIcon } from './components/ShapeIcon';
export type { ShapeIconProps } from './components/ShapeIcon';
export { CalmEffectsRow } from './components/CalmEffectsRow';
export { BoardKitGallery } from './components/BoardKitGallery';
export type { BoardKitGalleryProps } from './components/BoardKitGallery';
