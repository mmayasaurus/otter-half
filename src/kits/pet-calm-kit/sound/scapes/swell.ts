// Swell: slow surf that breathes at the Even Tide pace (one wave every 11 seconds), by design.
import { biquad, gain, type ScapeBuild } from './common';

/** One wave every 11 s. */
export const SWELL_WAVE_HZ = 1 / 11;

/** Maps an LFO value in -1..1 to ((1 + x) / 2)², so foam arrives as a short hiss when the wave breaks. */
export function foamCurve(size = 257): Float32Array {
  const curve = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const x = (i / (size - 1)) * 2 - 1;
    curve[i] = ((1 + x) / 2) ** 2;
  }
  return curve;
}

export const buildSwell: ScapeBuild = (k) => {
  const { ctx } = k;
  const t0 = ctx.currentTime + 0.05;

  // The wave itself: one slow sine shared by the wash's filter and loudness.
  const wave = k.osc(SWELL_WAVE_HZ, t0);

  // Wash: brown noise through a low-pass that opens (300 to 900 Hz) and swells (0.35 to 1) with the wave.
  const washFilter = biquad(ctx, 'lowpass', 600, 0.6);
  const cutoffSwing = gain(ctx, 300);
  wave.connect(cutoffSwing);
  cutoffSwing.connect(washFilter.frequency);
  const washLevel = gain(ctx, 0.675);
  const levelSwing = gain(ctx, 0.325);
  wave.connect(levelSwing);
  levelSwing.connect(washLevel.gain);
  k.noise('brown', k.rand('wash')).connect(washFilter);
  washFilter.connect(washLevel);
  const washTrim = gain(ctx, 2.2);
  washLevel.connect(washTrim);
  washTrim.connect(k.out('wash'));

  // Foam: white noise in a band around 2.5 kHz, following the same wave a quarter cycle late and squared.
  const late = ctx.createOscillator();
  late.setPeriodicWave(
    ctx.createPeriodicWave(new Float32Array([0, -1]), new Float32Array([0, 0]), { disableNormalization: true }),
  );
  late.frequency.value = SWELL_WAVE_HZ;
  late.start(t0);
  k.onDispose(() => {
    late.stop();
    late.disconnect();
  });
  const shaper = ctx.createWaveShaper();
  shaper.curve = foamCurve() as Float32Array<ArrayBuffer>;
  const foamLevel = gain(ctx, 0);
  late.connect(shaper);
  shaper.connect(foamLevel.gain);
  const foamBand = biquad(ctx, 'bandpass', 2500, 0.7);
  k.noise('white', k.rand('foam')).connect(foamBand);
  foamBand.connect(foamLevel);
  const foamTrim = gain(ctx, 0.3);
  foamLevel.connect(foamTrim);
  foamTrim.connect(k.out('foam'));

  // Deep hum: a soft fifth (98 and 147 Hz) with a very slow tremolo, kept dark by a low-pass.
  const humLevel = gain(ctx, 0.75);
  const tremolo = k.osc(0.05, t0);
  const tremoloSwing = gain(ctx, 0.25);
  tremolo.connect(tremoloSwing);
  tremoloSwing.connect(humLevel.gain);
  const humMix = gain(ctx, 0.22);
  k.osc(98, t0).connect(humMix);
  k.osc(147, t0).connect(humMix);
  humMix.connect(humLevel);
  const humFilter = biquad(ctx, 'lowpass', 400);
  humLevel.connect(humFilter);
  humFilter.connect(k.out('deep'));
};
