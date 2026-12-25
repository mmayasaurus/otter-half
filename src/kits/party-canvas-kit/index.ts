// Canvas Kit — the only public entry of the kit. Reference with examples: README.md in this folder.
export type {
  Allowance, ConstraintPreset, DrawConstraints, Drawing, DrawingChunkDoc, DrawingFacts, DrawingReplayProps,
  DrawingThumbProps, DrawPadHandle, DrawPadProps, Hand, LiveCanvasProps, LiveInk, PadLimit, Paper, SaveInfo,
  SaveOptions, StoredDrawingState, StoredDrawingStatus, Stroke, Timeline, Violation,
} from './types';
export {
  CONSTRAINT_PRESETS, LIMITS, PALETTE, PALETTE_DARK, PALETTE_NAMES, PAPER, Q_MAX, WIDTHS, WIDTH_NAMES,
} from './constants';

export { defaultAlt, drawingFacts, emptyDrawing, inkUsed, isBlank, normalizeDrawing, simplify } from './drawing';
export { decodeDrawing, DrawingDecodeError, encodeDrawing, tryDecodeDrawing } from './codec';
export { previewOf } from './fit';
export { admitPoint, allowance, canStartStroke, violations } from './constraints';
export { buildTimeline } from './timeline';

export { DrawPad } from './DrawPad';
export { LiveCanvas } from './LiveCanvas';
export { DrawingReplay } from './DrawingReplay';
export { DrawingThumb } from './DrawingThumb';
export { DrawSettings, useDrawHand } from './settings';

export { useLiveInk } from './useLiveInk';
export {
  deleteDrawing, inkShard, revealDrawing, saveDrawing, useStoredDrawing, useStoredDrawingState,
} from './storage';
export { drawingToPng } from './png';
export { renderDrawing } from './render';
