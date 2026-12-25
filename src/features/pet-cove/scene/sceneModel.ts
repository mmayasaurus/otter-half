// The Float's scene as data (spec 4.1, 4.2): where everything sits, what each otter is doing, what the
// captions say, and the sentence a screen reader hears. Pure: time, seeds and state come in as arguments.
import { rng } from '@/core/gamekit';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';
import type { RaftState, Whereabouts } from '@/kits/pet-cove-kit';
import { hash32 } from '../hash';
import { S } from '../strings';

export { hash32 };

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export type Weather = 'clear' | 'mist' | 'drizzle' | 'snow' | 'glimmer';
export type Tide3 = 'low' | 'mid' | 'high';
export type SeasonKey = 'none' | 'stormlight' | 'welling' | 'longlight' | 'gathering';
export type MoonName = 'new' | 'waxing' | 'full' | 'waning';

// ---- 4.1 scene parameters -----------------------------------------------------------------------------------

/** Canopy height 0..1 from "Tides together". Only ever grows with its input. */
export function kelpHeight(together: number): number {
  const t = Math.max(0, Number.isFinite(together) ? together : 0);
  return Math.round(Math.min(1, 0.12 + 0.88 * Math.sqrt(t / 180)) * 100) / 100;
}

/** Scene box height for a container width (3.1). */
export function sceneHeight(width: number): number {
  return Math.min(400, Math.max(320, Math.round(width * 0.92)));
}

/** Otter size for a container width (3.1). */
export function otterSize(width: number): number {
  return Math.min(132, Math.max(108, Math.round(width * 0.31)));
}

/** Cumulative weights in the order clear, mist, drizzle, snow. */
export const WEATHER_WEIGHTS: Record<SeasonKey, readonly [number, number, number, number]> = {
  none: [0.65, 0.2, 0.15, 0],
  stormlight: [0.4, 0.2, 0.25, 0.15],
  welling: [0.55, 0.25, 0.2, 0],
  longlight: [0.75, 0.15, 0.1, 0],
  gathering: [0.5, 0.3, 0.2, 0],
};
const WEATHER_ORDER: readonly Weather[] = ['clear', 'mist', 'drizzle', 'snow'];

/** The weather for a roll in [0, 1). Scenery only: it is never derived from anybody's check-in. */
export function weatherFromRoll(roll: number, season: SeasonKey, timeOfDay: TimeOfDay, moon: MoonName): Weather {
  const weights = WEATHER_WEIGHTS[season] ?? WEATHER_WEIGHTS.none;
  let picked: Weather = 'clear';
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    if (weights[i] <= 0) continue;
    acc += weights[i];
    picked = WEATHER_ORDER[i];
    if (roll < acc) break;
  }
  if (picked === 'clear' && timeOfDay === 'night' && moon === 'new') return 'glimmer';
  return picked;
}

/** One weather per Raft per local day (the glimmer rule can still switch it on at night). */
export function weatherFor(
  day: string, raftId: string, season: Exclude<SeasonKey, 'none'>, timeOfDay: TimeOfDay, moon: MoonName,
  seasonsOn: boolean, roll: (seed: string) => number = (seed) => rng(seed).next(),
): Weather {
  return weatherFromRoll(roll('weather:' + raftId + ':' + day), seasonsOn ? season : 'none', timeOfDay, moon);
}

// ---- 4.2 posing the otters ----------------------------------------------------------------------------------

type Idle = readonly OtterPose[];
const IDLE: Record<TimeOfDay, Idle> = {
  dawn: ['float', 'groom', 'paws-up', 'float'],
  day: ['float', 'float', 'paws-up', 'groom', 'juggle', 'float', 'peek'],
  dusk: ['float', 'float', 'paws-up', 'groom'],
  night: ['float', 'float', 'float', 'groom'],
};

/** The idle pose of an otter at home. Both phones compute the same pose for the same otter at the same moment. */
export function idlePose(
  memberId: string, nowMs: number, timeOfDay: TimeOfDay, opts: { reducedMotion?: boolean; dawnFirstHour?: boolean } = {},
): { pose: OtterPose; face: OtterFace } {
  const cycle = IDLE[timeOfDay];
  const bucket = Math.floor(nowMs / (opts.reducedMotion ? 60_000 : 20_000));
  const pose = cycle[hash32(memberId + ':' + bucket) % cycle.length];
  let face: OtterFace;
  if (timeOfDay === 'dawn') face = opts.dawnFirstHour ? 'sleepy' : 'content';
  else if (timeOfDay === 'day') face = pose === 'peek' ? 'curious' : pose === 'juggle' ? 'cheeky' : 'content';
  else if (timeOfDay === 'dusk') face = 'calm';
  else face = 'sleepy';
  return { pose, face };
}

export interface SceneMember { id: string; name: string; where: Whereabouts }

export interface SceneInput {
  me: SceneMember;
  partner: SceneMember | null; // null until the second partner joins
  nowMs: number;
  hour: number; // my local hour, 0..23
  timeOfDay: TimeOfDay;
  dawnFirstHour?: boolean;
  tide: Tide3;
  weather: Weather;
  kelp: number;
  raftState: RaftState; // tonight
  pocketCount: number;
  pearlWaiting: 'mine' | 'theirs' | null;
  /** My own return is waiting to be opened (a voyage that is back, or the First Paddle). Never set for the partner. */
  myReturnWaiting?: boolean;
  reducedMotion?: boolean;
  // own-phone extras, never synced
  cheering?: boolean;
  waving?: boolean;
  surfacing?: boolean;
  clock: (ms: number) => string;
}

export type SlotState = 'home' | 'out' | 'back' | 'resting' | 'asleep' | 'sheltering';

export interface OtterSlot {
  who: 'me' | 'partner';
  memberId: string;
  name: string;
  state: SlotState;
  draw: 'otter' | 'ring';
  x: number; // % of the scene box
  y: number;
  scale: number;
  inLee: boolean;
  pose: OtterPose;
  face: OtterFace;
  facing: 'left' | 'right';
  caption: { text: string; accent: boolean } | null;
  label: string; // accessible name of the button
}

export interface SceneModel {
  /** Both asleep on a rafted night: one pair is drawn at `pair` instead of the two otters. */
  rafted: boolean;
  pair: { x: number; y: number } | null;
  me: OtterSlot;
  partner: OtterSlot | null;
  spare: { x: number; y: number; caption: string; label: string } | null;
  plank: { x: number; y: number; waiting: 'mine' | 'theirs' } | null;
  pocketBulge: boolean;
  tideShift: number;
  description: string;
}

const TIDE_SHIFT: Record<Tide3, number> = { low: 3, mid: 0, high: -3 };

/** What to draw for a whereabouts, after the two defensive rules (stale voyage, asleep at midday). */
export function slotState(where: Whereabouts, nowMs: number, hour: number, mine: boolean, returnWaiting = false): SlotState {
  if (where.state === 'voyage') {
    if (where.until > nowMs) return 'out';
    return mine ? 'back' : 'home'; // a partner's finished voyage is never shown as unopened
  }
  if (mine && returnWaiting) return 'back';
  if (where.state === 'asleep') return hour >= 10 && hour <= 15 ? 'home' : 'asleep';
  if (where.state === 'resting') return 'resting';
  if (where.state === 'sheltering') return 'sheltering';
  return 'home';
}

const POSE_WORDS: Partial<Record<OtterPose, string>> = {
  float: 'floating',
  'paws-up': 'floating, paws up',
  groom: 'grooming',
  juggle: 'juggling a pebble',
  peek: 'peeking over the kelp',
  wave: 'waving',
  cheer: 'cheering',
  surface: 'surfacing',
  carry: 'back with something',
  'nap-blanket': 'resting under a blanket',
  'sleep-kelp': 'asleep in the kelp',
  sit: 'sitting in the lee',
};

const POSE_SENTENCE: Partial<Record<OtterPose, string>> = {
  float: 'is floating belly-up',
  'paws-up': 'is floating with both paws in the air',
  groom: 'is grooming, very thoroughly',
  juggle: 'is juggling a pebble',
  peek: 'is peeking over the kelp',
  wave: 'is waving',
  cheer: 'is cheering',
  surface: 'has just surfaced',
};

function buildSlot(who: 'me' | 'partner', m: SceneMember, input: SceneInput, leeIndex: number): OtterSlot {
  const mine = who === 'me';
  const state = slotState(m.where, input.nowMs, input.hour, mine, mine && input.myReturnWaiting);
  const shift = TIDE_SHIFT[input.tide];
  let x = mine ? 33 : 67;
  let y = 60 + shift;
  let scale = 1;
  let inLee = false;
  let pose: OtterPose = 'float';
  let face: OtterFace = 'content';
  let caption: OtterSlot['caption'] = null;
  let draw: OtterSlot['draw'] = 'otter';

  switch (state) {
    case 'home': {
      const idle = idlePose(m.id, input.nowMs, input.timeOfDay, input);
      pose = idle.pose;
      face = idle.face;
      if (mine && input.surfacing) pose = 'surface';
      if (input.waving) { pose = 'wave'; face = 'happy'; }
      if (mine && input.cheering) { pose = 'cheer'; face = 'delighted'; }
      break;
    }
    case 'out': {
      draw = 'ring';
      const where = m.where as Extract<Whereabouts, { state: 'voyage' }>;
      caption = { text: S.capOut(where.label, input.clock(where.until)), accent: false };
      break;
    }
    case 'back':
      pose = 'carry';
      face = 'proud';
      caption = { text: S.capBack, accent: true };
      break;
    case 'resting':
      pose = 'nap-blanket';
      face = 'sleepy';
      caption = { text: S.capResting, accent: false };
      break;
    case 'asleep':
      pose = 'sleep-kelp';
      face = 'sleepy';
      break;
    case 'sheltering':
      pose = 'sit';
      face = 'calm';
      inLee = true;
      x = 12 + leeIndex * 14;
      y = 58 + shift;
      scale = 0.85;
      caption = { text: S.capLee, accent: false };
      break;
  }

  const label = draw === 'ring'
    ? `${m.name} is out. A float ring with a flag. Open details.`
    : `${m.name}, ${POSE_WORDS[pose] ?? 'floating'}. Open details.`;
  return {
    who, memberId: m.id, name: m.name, state, draw, x, y, scale, inLee, pose, face,
    facing: mine ? 'right' : 'left', caption, label,
  };
}

function kelpWord(kelp: number): string {
  if (kelp >= 0.7) return 'tall kelp';
  if (kelp >= 0.4) return 'kelp halfway to the surface';
  return 'young kelp';
}

const TOD_WORD: Record<TimeOfDay, string> = { dawn: 'Dawn', day: 'Day', dusk: 'Dusk', night: 'Night' };
const WEATHER_WORD: Record<Weather, string> = {
  clear: '', mist: ', misty', drizzle: ', a light drizzle', snow: ', snow falling', glimmer: ', the water glimmering',
};

function slotSentence(slot: OtterSlot, where: Whereabouts, clock: (ms: number) => string): string {
  switch (slot.state) {
    case 'out': {
      const w = where as Extract<Whereabouts, { state: 'voyage' }>;
      return `${slot.name} is out on ${w.label}, back around ${clock(w.until)}.`;
    }
    case 'back': return `${slot.name} is back with something for you.`;
    case 'resting': return `${slot.name} is resting under a blanket.`;
    case 'asleep': return `${slot.name} is asleep, wrapped in kelp.`;
    case 'sheltering': return `${slot.name} is tucked in the lee.`;
    default: return `${slot.name} ${POSE_SENTENCE[slot.pose] ?? 'is floating'}.`;
  }
}

/** The scene's accessible name, e.g. "Dusk on the Float, low tide, tall kelp. Mossy is floating belly-up. …". */
export function describeScene(model: Omit<SceneModel, 'description'>, input: SceneInput): string {
  const parts: string[] = [
    `${TOD_WORD[input.timeOfDay]} on the Float, ${input.tide} tide, ${kelpWord(input.kelp)}${WEATHER_WORD[input.weather]}.`,
  ];
  if (model.rafted && model.partner) {
    parts.push(`${model.me.name} and ${model.partner.name} are rafted up, holding paws.`);
  } else {
    parts.push(slotSentence(model.me, input.me.where, input.clock));
    if (model.partner && input.partner) parts.push(slotSentence(model.partner, input.partner.where, input.clock));
    else parts.push('There is a spare float ring. Room on the raft for one more.');
  }
  if (model.plank) parts.push('Half a Pearl is on the raft.');
  if (model.pocketBulge) parts.push('Something is waiting in your pocket.');
  return parts.join(' ');
}

export function sceneModel(input: SceneInput): SceneModel {
  const shift = TIDE_SHIFT[input.tide];
  const me = buildSlot('me', input.me, input, 0);
  const partner = input.partner ? buildSlot('partner', input.partner, input, me.inLee ? 1 : 0) : null;
  const rafted = Boolean(partner) && input.raftState === 'rafted' && me.state === 'asleep' && partner?.state === 'asleep';
  const base: Omit<SceneModel, 'description'> = {
    rafted,
    pair: rafted ? { x: 50, y: 60 + shift } : null,
    me,
    partner,
    spare: partner ? null : { x: 67, y: 60 + shift, caption: S.capSpare, label: S.spareLabel },
    plank: input.pearlWaiting ? { x: 50, y: 76, waiting: input.pearlWaiting } : null,
    pocketBulge: input.pocketCount > 0,
    tideShift: shift,
  };
  return { ...base, description: describeScene(base, input) };
}
