// The ten otter calls. Each is a short list of tones played through `sfx`, which owns the audio context, the
// sound preference, the unlock gesture and the volume. Nothing here creates audio nodes.
import { semitones, sfx } from '@/core/fx';
import type { ToneOptions } from '@/core/fx';
import { db } from '@/core/sdk';
import { fnv1a32 } from './bib';
import { CALL_TEXT } from './content';
import { STAGE_SHAPE, isStage } from './stages';
import type { MemberId, OtterCall, OtterDoc, OtterStage } from './types';

export interface CallTone extends Omit<ToneOptions, 'slideTo' | 'delay'> { hz: number; to?: number; at: number; seconds: number }

const times = (n: number, make: (i: number) => CallTone): CallTone[] => Array.from({ length: n }, (_, i) => make(i));
/** Two voices `beat` Hz apart shimmer at that rate: a tremolo without an extra node. */
const beating = (hz: number, beat: number, tone: Omit<CallTone, 'hz'>): CallTone[] => [{ ...tone, hz: hz - beat / 2 }, { ...tone, hz: hz + beat / 2 }];

const RECIPES: Record<OtterCall, { seconds: number; tones: CallTone[] }> = {
  chirp: { seconds: 0.12, tones: [{ hz: 1400, to: 2100, at: 0, seconds: 0.07 }, { hz: 2100, to: 1700, at: 0.055, seconds: 0.065, volume: 0.8 }] },
  chuckle: {
    seconds: 0.4,
    tones: times(5, (i) => ({ hz: 420 * 0.92 ** i, to: 420 * 0.92 ** i * 0.85, at: i * 0.08, seconds: 0.055, type: 'triangle', volume: 1.1 })),
  },
  coo: { seconds: 0.62, tones: beating(520, 5, { to: 440, at: 0, seconds: 0.62, attack: 0.06, volume: 0.6 }) },
  whistle: {
    seconds: 0.5,
    tones: [{ hz: 1800, to: 2600, at: 0, seconds: 0.32, attack: 0.03, volume: 0.7 }, { hz: 2600, to: 2200, at: 0.29, seconds: 0.21, attack: 0.02, volume: 0.6 }],
  },
  twitter: { seconds: 0.35, tones: times(7, (i) => ({ hz: i % 2 ? 2900 : 2400, at: i * 0.05, seconds: 0.035, volume: 0.55 })) },
  buzz: { seconds: 0.3, tones: beating(180, 28, { at: 0, seconds: 0.3, type: 'sawtooth', attack: 0.01, volume: 0.9 }) },
  hum: {
    seconds: 0.9,
    tones: [{ hz: 220, at: 0, seconds: 0.9, attack: 0.15, volume: 0.9 }, { hz: 330, at: 0, seconds: 0.9, attack: 0.15, volume: 0.5 }],
  },
  squeak: { seconds: 0.15, tones: [{ hz: 2600, to: 3400, at: 0, seconds: 0.15, volume: 0.6 }] },
  purr: {
    seconds: 0.8,
    tones: [...beating(90, 22, { at: 0, seconds: 0.8, attack: 0.08, type: 'triangle', volume: 1.1 }), { hz: 180, at: 0, seconds: 0.8, attack: 0.1, volume: 0.25 }],
  },
  hah: {
    seconds: 0.18,
    tones: [{ hz: 1900, to: 1500, at: 0, seconds: 0.05, type: 'square', volume: 0.35 }, { hz: 600, to: 300, at: 0.05, seconds: 0.13, type: 'triangle', volume: 1.2 }],
  },
};

export const OTTER_CALLS: { id: OtterCall; label: string; seconds: number }[] = (Object.keys(RECIPES) as OtterCall[])
  .map((id) => ({ id, label: CALL_TEXT[id].label, seconds: RECIPES[id].seconds }));

/** Each otter's own pitch: -2..2 semitones from the member id, plus 3 for a Fluff and 1 for a Paddler. */
export function voiceSemitones(memberId: MemberId, stage: OtterStage = 'raftmate'): number {
  return (fnv1a32(memberId) % 5) - 2 + STAGE_SHAPE[stage].pitch;
}

/** The tones of a call at a pitch multiplier. Pure. */
export function callTones(call: OtterCall, pitch = 1): CallTone[] {
  return RECIPES[call].tones.map((t) => ({ ...t, hz: t.hz * pitch, ...(t.to === undefined ? {} : { to: t.to * pitch }) }));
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
  const stored = opts.memberId ? db.get<OtterDoc>('pet-otter-kit.otters', opts.memberId)?.data?.stage : undefined;
  const pitch = opts.memberId ? semitones(voiceSemitones(opts.memberId, isStage(stored) ? stored : 'fluff')) : 1;
  for (const { hz, to, at, seconds, ...rest } of callTones(call, pitch)) {
    sfx.tone(hz, seconds, { ...rest, volume: (rest.volume ?? 1) * volume, delay: at, ...(to === undefined ? {} : { slideTo: to }) });
  }
}
