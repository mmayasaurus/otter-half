import { describe, expect, it } from 'vitest';
import { HOUR_MS, planSky, skyOf } from './skyRules';
import { HELP_TAGS, SKY_KINDS, helpLine, openWaterLine } from './content/sky';
import type { Sky } from './types';

const T0 = Date.UTC(2026, 11, 25, 9, 0);

describe('skyOf', () => {
  const sky: Sky = { by: 'a', kind: 'foggy', setAt: T0, expiresAt: T0 + 8 * HOUR_MS };
  it('returns the sky until the millisecond it expires', () => {
    expect(skyOf(sky, sky.expiresAt - 1)).toBe(sky);
    expect(skyOf(sky, sky.expiresAt)).toBeNull();
    expect(skyOf(sky, sky.expiresAt + 1)).toBeNull();
    expect(skyOf(undefined, T0)).toBeNull();
    expect(skyOf(null, T0)).toBeNull();
  });
});

describe('planSky', () => {
  it('lasts eight hours by default', () => {
    expect(planSky({ kind: 'foggy', help: 'space' }, 'a', T0)).toEqual({ by: 'a', kind: 'foggy', help: 'space', setAt: T0, expiresAt: T0 + 8 * HOUR_MS });
  });

  it('clamps a chosen lifetime to 1..24 hours', () => {
    expect(planSky({ kind: 'sunny' }, 'a', T0, 3)?.expiresAt).toBe(T0 + 3 * HOUR_MS);
    expect(planSky({ kind: 'sunny' }, 'a', T0, 0)?.expiresAt).toBe(T0 + HOUR_MS);
    expect(planSky({ kind: 'sunny' }, 'a', T0, 100)?.expiresAt).toBe(T0 + 24 * HOUR_MS);
    expect(planSky({ kind: 'sunny' }, 'a', T0, Number.NaN)?.expiresAt).toBe(T0 + 8 * HOUR_MS);
  });

  it('follows away.backAt, clamped between one hour and three days', () => {
    const away = (backAt: number) => planSky({ kind: 'breezy', away: { label: 'Long run', backAt } }, 'a', T0, 2);
    expect(away(T0 + 5 * HOUR_MS)?.expiresAt).toBe(T0 + 5 * HOUR_MS);
    expect(away(T0 + 5 * 24 * HOUR_MS)?.expiresAt).toBe(T0 + 72 * HOUR_MS);
    expect(away(T0 + 60_000)?.expiresAt).toBe(T0 + HOUR_MS);
    expect(away(T0 - HOUR_MS)?.expiresAt).toBe(T0 + HOUR_MS);
    // an away label without a time uses the ordinary lifetime
    expect(planSky({ kind: 'breezy', away: { label: 'Family day' } }, 'a', T0)?.expiresAt).toBe(T0 + 8 * HOUR_MS);
  });

  it('trims the note to 60 and the away label to 40 characters', () => {
    const sky = planSky({ kind: 'starry', note: `  ${'n'.repeat(90)} `, away: { label: 'l'.repeat(70) } }, 'a', T0);
    expect(sky?.note).toHaveLength(60);
    expect(sky?.away?.label).toHaveLength(40);
    expect(planSky({ kind: 'starry', note: '   ', away: { label: '  ' } }, 'a', T0)).toEqual({ by: 'a', kind: 'starry', setAt: T0, expiresAt: T0 + 8 * HOUR_MS });
  });

  it('drops an unknown help tag and refuses an unknown kind', () => {
    expect(planSky({ kind: 'sunny', help: 'pizza' as never }, 'a', T0)).not.toHaveProperty('help');
    expect(planSky({ kind: 'tornado' as never }, 'a', T0)).toBeNull();
  });
});

describe('sky content', () => {
  it('has eight kinds and seven help tags with complete copy', () => {
    expect(Object.keys(SKY_KINDS)).toEqual(['sunny', 'breezy', 'cloudy', 'foggy', 'drizzly', 'stormy', 'starry', 'glowing']);
    for (const v of Object.values(SKY_KINDS)) expect(v.label && v.line).toBeTruthy();
    expect(Object.keys(HELP_TAGS)).toHaveLength(7);
    expect(helpLine('snack')).toBe('would help: a snack');
    expect(helpLine('space')).toBe('would help: some space');
    expect(openWaterLine('Long run', '18:30')).toBe('🌊 In open water: Long run · back around 18:30');
    expect(openWaterLine('Family day')).toBe('🌊 In open water: Family day');
  });
});
