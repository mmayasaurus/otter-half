import type { Id, Slot } from '@/kits/rpg-engine';

export type KinId = 'otter' | 'hare' | 'stoat' | 'heron' | 'seal' | 'newt';
export type Pose = 'idle' | 'ready' | 'act' | 'guard' | 'cheer' | 'frazzled' | 'sit' | 'pull' | 'wave';
export type Expression = 'calm' | 'grin' | 'oops' | 'determined' | 'sleepy' | 'touched';
export type Facing = 'left' | 'right';
export type LayerSlot =
  | 'cape-back' | 'tool-back' | 'tail' | 'body' | 'garb' | 'arm-back' | 'head' | 'face'
  | 'hat-back' | 'ears' | 'hat-front' | 'arm-front' | 'tool-front' | 'fx';
export type AnchorName = 'hip' | 'neck' | 'chest' | 'belt' | 'back' | 'crown' | 'handF' | 'handB' | 'ground' | 'headTop';
export type PairScene = 'side-by-side' | 'high-paw' | 'pulling' | 'one-holds';
export type FxKind = 'splash' | 'glow' | 'spark' | 'knot-undo' | 'line-light' | 'shell-crack' | 'confetti';
export type NodeState = 'ahead' | 'next' | 'here' | 'done';

export interface KinDef {
  id: KinId; name: string; blurb: string; available: boolean;
  /** The first entry of each list is the default. */
  ears: Id[]; tails: Id[]; faces: Id[]; markings: Id[];
}
export interface FurPalette { id: Id; name: string; main: string; accent: string; trim: string }
export interface PairContrast { main: number; trim: number; ok: boolean }
export interface GearArtInfo { id: Id; slot: Slot; shape: Id; tint: Id; label: string; onFigure: boolean }

/** Back to front. Every figure's slot groups are a subsequence of this list. */
export const LAYER_ORDER: readonly LayerSlot[] = [
  'cape-back', 'tool-back', 'tail', 'body', 'garb', 'arm-back', 'head', 'face',
  'hat-back', 'ears', 'hat-front', 'arm-front', 'tool-front', 'fx',
];
export const POSES: readonly Pose[] = ['idle', 'ready', 'act', 'guard', 'cheer', 'frazzled', 'sit', 'pull', 'wave'];
export const EXPRESSIONS: readonly Expression[] = ['calm', 'grin', 'oops', 'determined', 'sleepy', 'touched'];

// ---- internal ------------------------------------------------------------------------------------

/** A colour role. Resolved to `var(--rpg-…)` / `var(--g…)`; a value starting with '#' or 'url' is used as it is. */
export type Tint = 'main' | 'accent' | 'trim' | 'shade' | 'ink' | 'blush' | 'g1' | 'g2' | 'g3' | 'none' | `#${string}` | `url(${string}`;

/** One drawn path. `s` left out = the shared ink outline, `s: 0` = no outline, `s: tint` = a line of width `w`. */
export interface Part { d: string; f?: Tint; s?: Tint | 0; w?: number; o?: number }

export interface SvgNode { tag: string; attrs: Record<string, string | number>; children?: SvgNode[]; text?: string }

export interface PoseDef {
  hip: [number, number]; lean: number; squash: [number, number]; head: [number, number, number];
  handF: [number, number]; handB: [number, number];
  feet: [[number, number, number], [number, number, number]];     // back, front
  tail: number; toolAt: 'hand' | 'back' | 'ground'; toolRot: number; expression: Expression;
  /** The near arm is up: it is drawn behind the head. */
  raised: boolean;
}
