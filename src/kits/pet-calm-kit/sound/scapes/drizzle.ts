// Drizzle on Kelp: steady soft rain, single drops, the odd leaf patter and the sea far behind it.
import { biquad, gain, type ScapeBuild } from './common';

export const DROPS_PER_SEC: [number, number] = [6, 12];
export const PATTER_PER_SEC: [number, number] = [0.5, 2];

export const buildDrizzle: ScapeBuild = (k) => {
  const { ctx } = k;
  const t0 = ctx.currentTime + 0.05;

  // Rain: white noise with the rumble and the fizz taken off, wobbling by a tenth.
  const rainHigh = biquad(ctx, 'highpass', 1200);
  const rainLow = biquad(ctx, 'lowpass', 8000);
  const rainLevel = gain(ctx, 0.16);
  const wobble = k.osc(0.3, t0);
  const wobbleSwing = gain(ctx, 0.016);
  wobble.connect(wobbleSwing);
  wobbleSwing.connect(rainLevel.gain);
  k.noise('white', k.rand('rain')).connect(rainHigh);
  rainHigh.connect(rainLow);
  rainLow.connect(rainLevel);
  rainLevel.connect(k.out('rain'));

  // Drops: tiny noise bursts through a narrow band at a random pitch, scattered left and right.
  const dropRand = k.rand('drops');
  const white = k.bank.get('white');
  const dropsOut = k.out('drops');
  let dropRate = DROPS_PER_SEC[0] + dropRand() * (DROPS_PER_SEC[1] - DROPS_PER_SEC[0]);
  k.sched.add({
    rate: () => {
      // The shower drifts between lighter and heavier.
      dropRate += (dropRand() - 0.5) * 0.6;
      dropRate = Math.min(DROPS_PER_SEC[1], Math.max(DROPS_PER_SEC[0], dropRate));
      return dropRate;
    },
    fire(at) {
      const seconds = 0.008 + dropRand() * 0.012;
      const src = ctx.createBufferSource();
      src.buffer = white;
      const band = biquad(ctx, 'bandpass', 1800 + dropRand() * 3400, 8);
      const env = gain(ctx, 0);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.5 + dropRand() * 0.5, at + 0.002);
      env.gain.linearRampToValueAtTime(0, at + seconds);
      src.connect(band);
      band.connect(env);
      let tail: AudioNode = env;
      if (typeof ctx.createStereoPanner === 'function') {
        const pan = ctx.createStereoPanner();
        pan.pan.value = dropRand() * 1.6 - 0.8;
        env.connect(pan);
        tail = pan;
      }
      tail.connect(dropsOut);
      src.onended = () => {
        src.disconnect();
        band.disconnect();
        env.disconnect();
        if (tail !== env) tail.disconnect();
      };
      src.start(at, dropRand() * 3.5, seconds + 0.01);
    },
  });

  // Leaf patter: soft sine blips that fall to 60% of their pitch in 60 ms.
  const patterRand = k.rand('patter');
  const patterOut = k.out('patter');
  k.sched.add({
    rate: () => PATTER_PER_SEC[0] + patterRand() * (PATTER_PER_SEC[1] - PATTER_PER_SEC[0]),
    fire(at) {
      const freq = 300 + patterRand() * 400;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, at);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.6, at + 0.06);
      const env = gain(ctx, 0);
      env.gain.setValueAtTime(0, at);
      env.gain.linearRampToValueAtTime(0.12 + patterRand() * 0.1, at + 0.004);
      env.gain.exponentialRampToValueAtTime(0.0008, at + 0.11);
      osc.connect(env);
      env.connect(patterOut);
      osc.onended = () => {
        osc.disconnect();
        env.disconnect();
      };
      osc.start(at);
      osc.stop(at + 0.13);
    },
  });

  // Far surf: dark brown noise rising and falling very slowly.
  const surfFilter = biquad(ctx, 'lowpass', 300);
  const surfLevel = gain(ctx, 0.6);
  const surfWave = k.osc(0.07, t0);
  const surfSwing = gain(ctx, 0.3);
  surfWave.connect(surfSwing);
  surfSwing.connect(surfLevel.gain);
  k.noise('brown', k.rand('far-surf')).connect(surfFilter);
  surfFilter.connect(surfLevel);
  const surfTrim = gain(ctx, 2);
  surfLevel.connect(surfTrim);
  surfTrim.connect(k.out('far-surf'));
};
