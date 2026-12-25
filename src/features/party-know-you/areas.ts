// The ten corners of the Discovery Reef. Pure data.
import type { AreaId } from './types';

export interface Area {
  id: AreaId;
  title: string;
  blurb: string;
  /** Name of the coral that grows here. */
  coral: string;
  /** Reef scene position of the cluster's foot, in the 360 x 520 drawing. */
  at: { x: number; y: number };
}

export const AREAS: readonly Area[] = [
  { id: 'food', title: 'Tastes', blurb: 'Food, drink, cooking and cravings.', coral: 'plate coral', at: { x: 64, y: 126 } },
  { id: 'comforts', title: 'Comforts', blurb: 'Rest, soothing and being looked after.', coral: 'bubble coral', at: { x: 180, y: 112 } },
  { id: 'childhood', title: 'Small Days', blurb: 'Being young, school and early loves.', coral: 'staghorn coral', at: { x: 296, y: 126 } },
  { id: 'habits', title: 'Everyday', blurb: 'Routines, mornings and quirks.', coral: 'tube coral', at: { x: 64, y: 254 } },
  { id: 'favourites', title: 'Favourites', blurb: 'Films, music, places, seasons and things.', coral: 'sea fan', at: { x: 180, y: 240 } },
  { id: 'peeves', title: 'Pet Peeves', blurb: 'Tiny annoyances about the world.', coral: 'thorn coral', at: { x: 296, y: 254 } },
  { id: 'dreams', title: 'Dreams', blurb: 'Wishes, someday plans and what-ifs.', coral: 'sea whip', at: { x: 64, y: 382 } },
  { id: 'fears', title: 'Brave Spots', blurb: 'Fears large and small, and what takes nerve.', coral: 'brain coral', at: { x: 296, y: 382 } },
  { id: 'play', title: 'Play', blurb: 'Games, humour, hobbies and mischief.', coral: 'finger coral', at: { x: 180, y: 368 } },
  { id: 'us', title: 'Us', blurb: 'The two of you.', coral: 'twin anemone', at: { x: 180, y: 494 } },
];

export const AREA_IDS: readonly AreaId[] = AREAS.map((a) => a.id);
/** Areas a question about one person can belong to. */
export const ME_AREAS: readonly AreaId[] = AREA_IDS.filter((id) => id !== 'us');

const byId = new Map<string, Area>(AREAS.map((a) => [a.id, a]));
export const isArea = (x: unknown): x is AreaId => typeof x === 'string' && byId.has(x);
export const areaOf = (id: AreaId): Area => byId.get(id)!;

/** Growth stages: the smallest piece count of each, and its name. */
export const STAGES: readonly { from: number; name: string }[] = [
  { from: 0, name: 'bare rock' },
  { from: 1, name: 'first shoots' },
  { from: 4, name: 'taking hold' },
  { from: 9, name: 'branching out' },
  { from: 16, name: 'thriving' },
  { from: 25, name: 'in full bloom' },
];

export type Stage = 0 | 1 | 2 | 3 | 4 | 5;
export function stageOf(pieces: number): Stage {
  let stage = 0;
  STAGES.forEach((s, i) => { if (pieces >= s.from) stage = i; });
  return stage as Stage;
}
export const stageName = (pieces: number): string => STAGES[stageOf(pieces)]!.name;
