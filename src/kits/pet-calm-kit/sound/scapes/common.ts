// What a soundscape recipe gets to build with. Recipes only create nodes and connect them to their layer
// outputs; the engine owns fading, volume, the stop-after envelope and disposal.
import type { NoiseBank, NoiseColour, Scheduler } from '../noise';
import { noiseSource } from '../noise';

export interface ScapeKit {
  ctx: AudioContext;
  bank: NoiseBank;
  sched: Scheduler;
  /** The gain node of one layer; connect the layer's last node to it. */
  out(layerId: string): AudioNode;
  /** An independent random stream for one layer. */
  rand(label: string): () => number;
  /** A looping noise source, already started and stopped for you on disposal. */
  noise(colour: NoiseColour, rand: () => number): AudioBufferSourceNode;
  /** A started oscillator, stopped for you on disposal. */
  osc(freq: number, startAt?: number, type?: OscillatorType): OscillatorNode;
  /** Register extra clean-up (timers, wanderers). */
  onDispose(fn: () => void): void;
}

export type ScapeBuild = (k: ScapeKit) => void;

export function createScapeKit(
  ctx: AudioContext,
  bank: NoiseBank,
  sched: Scheduler,
  layers: Record<string, AudioNode>,
  fork: (label: string) => () => number,
): { kit: ScapeKit; dispose(): void } {
  const sources: AudioScheduledSourceNode[] = [];
  const cleanups: (() => void)[] = [];
  const kit: ScapeKit = {
    ctx,
    bank,
    sched,
    out(layerId) {
      const node = layers[layerId];
      if (!node) throw new Error(`pet-calm-kit: unknown layer ${layerId}`);
      return node;
    },
    rand: fork,
    noise(colour, rand) {
      const src = noiseSource(ctx, bank, colour, rand);
      sources.push(src);
      return src;
    },
    osc(freq, startAt = 0, type = 'sine') {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.start(startAt);
      sources.push(o);
      return o;
    },
    onDispose(fn) {
      cleanups.push(fn);
    },
  };
  return {
    kit,
    dispose() {
      for (const fn of cleanups) {
        try {
          fn();
        } catch {
          /* keep disposing */
        }
      }
      for (const src of sources) {
        try {
          src.stop();
          src.disconnect();
        } catch {
          /* already stopped */
        }
      }
      sources.length = 0;
      cleanups.length = 0;
    },
  };
}

export function biquad(ctx: BaseAudioContext, type: BiquadFilterType, freq: number, q = 0.707): BiquadFilterNode {
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

export function gain(ctx: BaseAudioContext, value: number): GainNode {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}
