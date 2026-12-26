// Where everything is, in logical units: 360 wide, as high as the phone allows. `right` is the side the thumb and the jetty are on.
import { poseAnchor } from '@/kits/rpg-art';
import { lerp } from '@/core/gamekit';

export const HERO = 92;
export type HeroPose = 'sit' | 'pull' | 'cheer';
export interface Point { x: number; y: number }
export interface Scene {
  H: number; right: boolean;
  /** The far shore; the boards of the jetty. */
  shore: number; deck: number;
  me: Point; friend: Point; bollard: Point;
  hand: Record<HeroPose, Point>;
  gauge: { x: number; y: number; w: number; h: number };
}
/** Mirrors an x for a left thumb. */
const side = (x: number, right: boolean): number => (right ? x : 360 - x);

export function sceneFor(H: number, thumb: number, right: boolean): Scene {
  const deck = H - thumb - 34;
  const top = deck - HERO * 0.9;
  const hand = (pose: HeroPose): Point => {
    const [ax, ay] = poseAnchor(pose, 'handF', { facing: right ? 'left' : 'right', size: HERO });
    return { x: side(238, right) - HERO / 2 + ax, y: top + ay };
  };
  return {
    H, right, shore: H * 0.31, deck,
    me: { x: side(238, right), y: top }, friend: { x: side(300, right), y: top }, bollard: { x: side(334, right), y: deck },
    hand: { sit: hand('sit'), pull: hand('pull'), cheer: hand('cheer') },
    gauge: { x: right ? 14 : 302, y: Math.max(54, deck - 334), w: 44, h: 300 },
  };
}
export const FAR_GAP = 30;
/** Where a throw of `d` comes down. Written into `out`: this runs in every frame. */
export function targetOf(s: Scene, d: number, out: Point): void {
  out.x = side(lerp(146, 128, d / 100), s.right);
  out.y = lerp(s.deck - 44, s.shore + FAR_GAP, d / 100);
}
/** Things look smaller toward the far shore. */
export const depth = (s: Scene, y: number): number => lerp(0.72, 1.12, (y - s.shore) / Math.max(1, s.deck - s.shore));
/** Where the other line is: a little further over, so the two never cross. */
export function friendTarget(s: Scene, out: Point): void {
  out.x = side(212, s.right);
  out.y = lerp(s.shore, s.deck, 0.42);
}
