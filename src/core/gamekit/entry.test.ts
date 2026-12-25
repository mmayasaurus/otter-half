// The public entry must be importable in a plain node environment: feature logic tests import `rng`
// and the grid helpers from '@/core/gamekit' without a DOM.
import { describe, expect, it } from 'vitest';
import * as gamekit from '@/core/gamekit';
import * as fx from '@/core/fx';

describe('public entries', () => {
  it('gamekit exports every name in the PLATFORM contract', () => {
    const names = [
      'GameCanvas', 'useGameLoop', 'createLoop', 'createInput', 'rng', 'dailySeed', 'createParticles', 'ease',
      'lerp', 'clamp', 'makeGrid', 'DPad', 'ActionButton', 'GameHud', 'PauseOverlay', 'GameOver',
    ];
    for (const name of names) expect(gamekit, name).toHaveProperty(name);
  });

  it('dailySeed works signed out, is stable within a call pair and separates keys', () => {
    expect(gamekit.dailySeed('a')).toBe(gamekit.dailySeed('a'));
    expect(gamekit.dailySeed('a')).not.toBe(gamekit.dailySeed('b'));
  });

  it('fx is a safe no-op without a browser', async () => {
    for (const name of fx.sfx.names) expect(() => fx.sfx.play(name)).not.toThrow();
    expect(() => fx.sfx.tone(440, 0.1)).not.toThrow();
    expect(await fx.sfx.unlock()).toBe(false);
    expect(fx.sfx.ready).toBe(false);
    expect(await fx.sfx.render('tap')).toBeNull();
    expect(() => (fx.music.start(), fx.music.stop())).not.toThrow();
    fx.haptics.tap();
    fx.haptics.success();
    expect(fx.haptics.pattern([10, 20])).toBe(false);
    await fx.celebrate('confetti').done;
    fx.clearCelebrations();
    fx.floatText('+5', null);
    fx.shake(null);
    fx.pulse(undefined);
    expect(fx.prefersReducedMotion()).toBe(false);
  });
});
