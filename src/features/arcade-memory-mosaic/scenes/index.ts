// The six Cove scenes: portraits in a logical 900 x 1200 space, identical every time they are drawn.
import type { Crop, SceneId } from '../types';
import { draw as kelpNap } from './kelpNap';
import { draw as lanternRaft } from './lanternRaft';
import { draw as nightCove } from './nightCove';
import { draw as shellShelf } from './shellShelf';
import { draw as stormKite } from './stormKite';
import { draw as tidePool } from './tidePool';

export const SCENES: Readonly<Record<SceneId, (ctx: CanvasRenderingContext2D) => void>> = {
  'lantern-raft': lanternRaft, 'tide-pool': tidePool, 'kelp-nap': kelpNap, 'storm-kite': stormKite,
  'shell-shelf': shellShelf, 'night-cove': nightCove,
};

/** Draws a crop of a scene into the w x h rectangle at the context's origin. */
export function drawScene(ctx: CanvasRenderingContext2D, id: SceneId, crop: Crop, w: number, h: number): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  ctx.scale(w / crop.w, h / crop.h);
  ctx.translate(-crop.x, -crop.y);
  SCENES[id](ctx);
  ctx.restore();
}
