import { describe, expect, it } from 'vitest';
import { DEFAULT_BREATH_PREFS, DEFAULT_SOUND_PREFS, normaliseBreathPrefs, normaliseSoundPrefs, normaliseStepPrefs, readBreathPrefs, writeBreathPrefs } from './prefs';

describe('stored preferences', () => {
  it('survives junk', () => {
    for (const junk of [null, undefined, 7, 'x', []]) {
      expect(normaliseBreathPrefs(junk)).toEqual(DEFAULT_BREATH_PREFS);
      expect(normaliseSoundPrefs(junk, ['swell'])).toEqual(DEFAULT_SOUND_PREFS);
      expect(normaliseStepPrefs(junk)).toEqual({ altOn: false });
    }
    expect(normaliseBreathPrefs({ patternId: 'gone', seconds: -4, cueVolume: 9, cues: { sound: false } })).toEqual({
      ...DEFAULT_BREATH_PREFS, cueVolume: 1, cues: { sound: false, haptics: true, words: true },
    });
    expect(normaliseSoundPrefs({ lastId: 'gone', volume: 'loud', stopAfterSec: null, layers: { swell: { wash: 4, hiss: 'x' } } }, ['swell'])).toMatchObject({
      lastId: 'swell', volume: 0.6, stopAfterSec: null, layers: { swell: { wash: 1 } },
    });
  });

  it('patches one field at a time', () => {
    writeBreathPrefs({ gentler: true });
    writeBreathPrefs({ seconds: 180 });
    expect(readBreathPrefs()).toMatchObject({ gentler: true, seconds: 180, patternId: 'even-tide' });
  });
});
