// The ten otter calls. Each is a short list of tones and breaths of noise played through `sfx`, which owns the audio context, the
// sound preference, the unlock gesture and the volume. Nothing here creates audio nodes.
import { semitones, sfx } from '@/core/fx';
import type { NoiseOptions, ToneOptions } from '@/core/fx';
import { db, session } from '@/core/sdk';
import { fnv1a32 } from './bib';
import { CALL_TEXT } from './content';
import { STAGE_SHAPE, isStage } from './stages';
import type { MemberId, OtterCall, OtterDoc, OtterStage } from './types';

export interface CallTone extends Omit<ToneOptions, 'slideTo' | 'delay'> { hz: number; to?: number; at: number; seconds: number }
/** A band of noise around `hz`: the breath in a whistle, a purr or a "hah". */
export interface CallBreath extends Omit<NoiseOptions, 'delay'> { noise: true; hz: number; at: number; seconds: number }
export type CallPart = CallTone | CallBreath;

const times = (n: number, make: (i: number) => CallTone): CallTone[] => Array.from({ length: n }, (_, i) => make(i));

const RECIPES: Record<OtterCall, { seconds: number; parts: CallPart[] }> = {
  chirp: { seconds: 0.12, parts: [{ hz: 1400, to: 2100, at: 0, seconds: 0.07 }, { hz: 2100, to: 1700, at: 0.055, seconds: 0.065, volume: 0.8 }] },
  chuckle: {
    seconds: 0.4,
    parts: times(5, (i) => ({ hz: 420 * 0.92 ** i, to: 420 * 0.92 ** i * 0.85, at: i * 0.08, seconds: 0.055, type: 'triangle', volume: 1.1 })),
  },
  coo: { seconds: 0.62, parts: [{ hz: 520, to: 440, at: 0, seconds: 0.62, attack: 0.06, vibrato: { hz: 5, semitones: 0.3 } }] },
  whistle: {
    seconds: 0.5,
    parts: [
      { hz: 1800, to: 2600, at: 0, seconds: 0.32, attack: 0.03, volume: 0.7 }, { hz: 2600, to: 2200, at: 0.29, seconds: 0.21, attack: 0.02, volume: 0.6 },
      { noise: true, hz: 3000, at: 0, seconds: 0.5, attack: 0.05, volume: 0.1 },
    ],
  },
  twitter: { seconds: 0.35, parts: times(7, (i) => ({ hz: i % 2 ? 2900 : 2400, at: i * 0.05, seconds: 0.035, volume: 0.55 })) },
  buzz: { seconds: 0.3, parts: [{ hz: 180, at: 0, seconds: 0.3, type: 'sawtooth', attack: 0.01, volume: 1.3, tremolo: { hz: 28, depth: 0.8 } }] },
  hum: {
    seconds: 0.9,
    parts: [{ hz: 220, at: 0, seconds: 0.9, attack: 0.15, volume: 0.9 }, { hz: 330, at: 0, seconds: 0.9, attack: 0.15, volume: 0.5 }],
  },
  squeak: { seconds: 0.15, parts: [{ hz: 2600, to: 3400, at: 0, seconds: 0.15, volume: 0.6 }] },
  purr: {
    seconds: 0.8,
    // The octave above is what a phone speaker can actually carry.
    parts: [
      { hz: 90, at: 0, seconds: 0.8, attack: 0.08, type: 'triangle', volume: 1.2, tremolo: { hz: 22, depth: 0.8 } },
      { hz: 180, at: 0, seconds: 0.8, attack: 0.1, volume: 0.5, tremolo: { hz: 22, depth: 0.8 } },
      { noise: true, hz: 260, at: 0, seconds: 0.8, attack: 0.1, q: 0.6, volume: 0.25 },
    ],
  },
  hah: {
    seconds: 0.18,
    parts: [{ noise: true, hz: 2200, at: 0, seconds: 0.06, attack: 0.004, q: 0.5, volume: 0.5 }, { hz: 600, to: 300, at: 0.05, seconds: 0.13, type: 'triangle', volume: 1.2 }],
  },
};

export const OTTER_CALLS: { id: OtterCall; label: string; seconds: number }[] = (Object.keys(RECIPES) as OtterCall[])
  .map((id) => ({ id, label: CALL_TEXT[id].label, seconds: RECIPES[id].seconds }));

/** Each otter's own pitch: -2..2 semitones from the member id, plus 3 for a Fluff and 1 for a Paddler. */
export function voiceSemitones(memberId: MemberId, stage: OtterStage = 'raftmate'): number {
  return (fnv1a32(memberId) % 5) - 2 + STAGE_SHAPE[stage].pitch;
}

/** The voices of a pair, in Raft order. When both would sound the same, the second one moves two steps round the five. */
export function pairVoices(pair: readonly { id: MemberId; stage: OtterStage }[]): number[] {
  const [first, second] = pair.map((m) => voiceSemitones(m.id, m.stage));
  if (first === undefined || second === undefined || first !== second) return pair.map((m) => voiceSemitones(m.id, m.stage));
  const { id, stage } = pair[1]!;
  return [first, (((fnv1a32(id) % 5) + 2) % 5) - 2 + STAGE_SHAPE[stage].pitch];
}

const stageOf = (id: MemberId): OtterStage => {
  const stored = db.get<OtterDoc>('pet-otter-kit.otters', id)?.data?.stage;
  return isStage(stored) ? stored : 'fluff';
};
function voiceOf(id: MemberId): number {
  const pair = (session.get().space?.members ?? []).slice(0, 2).map((m) => ({ id: m.id, stage: stageOf(m.id) }));
  const at = pair.findIndex((m) => m.id === id);
  return at === -1 ? voiceSemitones(id, stageOf(id)) : pairVoices(pair)[at]!;
}

/** The parts of a call at a pitch multiplier. Pure. */
export function callParts(call: OtterCall, pitch = 1): CallPart[] {
  return RECIPES[call].parts.map((t) => ({ ...t, hz: t.hz * pitch, ...('noise' in t || t.to === undefined ? {} : { to: t.to * pitch }) }));
}

const MAX_CALLS = 3;
const SAME_CALL_MS = 150;
const lastAt = new Map<OtterCall, number>();
let playing: number[] = [];

/** Play a call in a member's voice. Silent when sound is off, before the first tap, or with three already sounding. */
export function playOtterCall(call: OtterCall, opts: { volume?: number; memberId?: MemberId } = {}): void {
  if (!Object.prototype.hasOwnProperty.call(RECIPES, call) || !sfx.enabled) return;
  const t = performance.now();
  playing = playing.filter((end) => end > t);
  if (playing.length >= MAX_CALLS || t - (lastAt.get(call) ?? -Infinity) < SAME_CALL_MS) return;
  lastAt.set(call, t);
  playing.push(t + RECIPES[call].seconds * 1000);
  const volume = Math.min(1, Math.max(0, opts.volume ?? 1));
  const pitch = opts.memberId ? semitones(voiceOf(opts.memberId)) : 1;
  for (const part of callParts(call, pitch)) {
    const loud = (part.volume ?? 1) * volume;
    if ('noise' in part) sfx.noise(part.hz, part.seconds, { q: part.q, attack: part.attack, volume: loud, delay: part.at });
    else {
      const { hz, to, at, seconds, ...rest } = part;
      sfx.tone(hz, seconds, { ...rest, volume: loud, delay: at, ...(to === undefined ? {} : { slideTo: to }) });
    }
  }
}
