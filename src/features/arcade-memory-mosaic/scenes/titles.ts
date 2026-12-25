import type { SceneId } from '../types';

/** Kept apart from the drawings, so titles do not load them. */
export const SCENE_TITLES: Readonly<Record<SceneId, string>> = {
  'lantern-raft': 'Lantern Raft at Dusk',
  'tide-pool': 'Tide Pool Morning',
  'kelp-nap': 'Kelp Forest Nap',
  'storm-kite': 'Storm Kite',
  'shell-shelf': 'The Shell Shelf',
  'night-cove': 'Night Cove',
};
export const SCENE_IDS = Object.keys(SCENE_TITLES) as SceneId[];
