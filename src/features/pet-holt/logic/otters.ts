// Where the otters are in the den: the same answer on both phones, with nothing written (spec 4.9). Pure.
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import type { DenState, MemberId, RoomKey, ServerTime } from '../types';
import { hash32 } from './hash';
import { piecesIn } from './pieces';
import { nookKeyOf } from './rooms';

export type WhereState = 'home' | 'voyage' | 'resting' | 'asleep' | 'sheltering';
export interface OtterSpot {
  memberId: MemberId;
  room: RoomKey;
  /** left column; an otter is two cells wide */
  x: number;
  pose: OtterPose;
  face: OtterFace;
  facing: 'left' | 'right';
  /** both otters share the commons and lean together */
  together: boolean;
}

export const BUCKET_MS = 600_000;
export const bucketOf = (now: ServerTime) => Math.floor(now / BUCKET_MS);
const POSES: readonly OtterPose[] = ['sit', 'sit', 'sit', 'write', 'weave'];

export interface OtterInput {
  now: ServerTime;
  spaceId: string;
  state: DenState;
  where: Readonly<Record<MemberId, WhereState | undefined>>;
}

export function otterSpots({ now, spaceId, state, where }: OtterInput): OtterSpot[] {
  const bucket = bucketOf(now);
  const out: (OtterSpot & { roll: number })[] = [];
  for (const memberId of state.nooks) {
    if (!memberId) continue;
    const home = nookKeyOf(state.nooks, memberId)!;
    const roll = hash32(`${spaceId}|${memberId}|${bucket}`);
    const now_ = where[memberId] ?? 'home';
    if (now_ === 'voyage') continue;
    if (now_ !== 'home') {
      out.push({ memberId, room: home, x: column(state, home, roll, 2), pose: 'nap-blanket', face: 'sleepy', facing: 'right', together: false, roll });
      continue;
    }
    const room: RoomKey = roll % 3 === 0 ? 'commons' : home;
    const pose = POSES[(roll >>> 3) % POSES.length] as OtterPose;
    const x = column(state, room, roll, 2);
    out.push({
      memberId, room, x, pose, face: pose === 'write' ? 'thoughtful' : 'content',
      facing: (roll >>> 9) % 2 ? 'left' : 'right', together: false, roll,
    });
  }
  const [a, b] = out;
  if (a && b && a.room === 'commons' && b.room === 'commons') {
    const x = column(state, 'commons', hash32(`${spaceId}|pair|${bucket}`), 4);
    Object.assign(a, { x, pose: 'sit', face: 'tender', facing: 'right', together: true });
    Object.assign(b, { x: x + 2, pose: 'sit', face: 'tender', facing: 'left', together: true });
  }
  return out.map(({ roll: _roll, ...spot }) => spot);
}

/** The columns least covered by furniture in front, ties broken by the roll. */
function column(state: DenState, room: RoomKey, roll: number, width: number): number {
  const [min, max] = room === 'commons' ? [3, 12 - width] : [0, 6 - width];
  const front = piecesIn(state, room).filter((p) => p.def.zone === 'floor' && p.spot.depth === 1);
  let least = Infinity;
  let best: number[] = [];
  for (let x = min; x <= max; x++) {
    let covered = 0;
    for (const p of front) covered += Math.max(0, Math.min(x + width, (p.spot.x ?? 0) + p.def.w) - Math.max(x, p.spot.x ?? 0));
    if (covered < least) { least = covered; best = [x]; } else if (covered === least) best.push(x);
  }
  return best[(roll >>> 6) % best.length] as number;
}

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export function timeOfDay(hour: number): TimeOfDay {
  return hour >= 5 && hour <= 7 ? 'dawn' : hour >= 8 && hour <= 16 ? 'day' : hour >= 17 && hour <= 19 ? 'dusk' : 'night';
}
