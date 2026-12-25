import { describe, expect, it } from 'vitest';
import { ARCADE_GAMES } from '@/kits/arcade-kit';
import { COOP_RECORDS } from '../content/coopRecords';
import { LENGTH_NOTES } from '../content/lengthNotes';
import { PAR_BANDS } from '../content/parBands';
import { SHELL_FOR_GAME } from '../content/shellMap';
import { hasDaily, matchesFilter, modeBadges, scoringRule, secondsLabel, typicalLength, type GameLike } from './catalogView';

const game = (models: GameLike['models'], seconds: number[] = [], daily = false): GameLike => ({
  id: 'arcade-test', models, variants: seconds.map((approxSeconds) => ({ approxSeconds, daily })),
});

describe('typicalLength', () => {
  it('switches wording at 45, 90 and 600 seconds', () => {
    expect([44, 45, 89, 90, 599, 600].map(secondsLabel)).toEqual([
      'under a minute', '~1 min', '~1 min', '~2 min', '~10 min', '10+ min',
    ]);
  });
  it('takes the shortest variant, a note when there is one, and nothing without variants', () => {
    expect(typicalLength(game(['solo'], [240, 120]))).toBe('~2 min');
    expect(typicalLength({ ...game(['solo'], [120]), id: 'arcade-seaglass-voyage' })).toBe('~3 min a level');
    expect(typicalLength(game(['solo']))).toBe('');
  });
});

describe('modeBadges', () => {
  it('keeps the fixed order and folds after four', () => {
    expect(modeBadges(game(['solo', 'async-duel', 'async-turns']))).toEqual({ shown: ['Turns', 'Duel', 'Solo'], more: 0 });
    expect(modeBadges(game(['solo', 'live-coop', 'async-coop', 'live-versus', 'async-duel', 'same-phone']))).toEqual({
      shown: ['Co-op', 'Duel', 'Live co-op', 'Live versus'], more: 2,
    });
  });
});

describe('matchesFilter', () => {
  it('maps play models to filters', () => {
    expect(matchesFilter(game([]), 'All')).toBe(true);
    expect(matchesFilter(game(['async-coop']), 'Together')).toBe(true);
    expect(matchesFilter(game(['live-coop']), 'Together')).toBe(true);
    expect(matchesFilter(game(['async-turns']), 'Together')).toBe(false);
    expect(matchesFilter(game(['async-turns']), 'Versus')).toBe(true);
    expect(matchesFilter(game(['solo']), 'Versus')).toBe(false);
    expect(matchesFilter(game(['live-versus']), 'Live')).toBe(true);
    expect(matchesFilter(game(['async-duel']), 'Live')).toBe(false);
    expect(matchesFilter(game(['same-phone']), 'One phone')).toBe(true);
    expect(matchesFilter(game(['solo']), 'One phone')).toBe(false);
  });
});

describe('scoringRule', () => {
  it('says how the pool is won in words', () => {
    expect(scoringRule({ unit: 'points', better: 'higher' })).toBe('Most points wins the tide');
    expect(scoringRule({ unit: 'ms', better: 'lower' })).toBe('Fastest time wins the tide');
    expect(scoringRule({ unit: 'moves', better: 'lower' })).toBe('Fewest moves wins the tide');
    expect(scoringRule({ unit: 'moves', better: 'lower', unitLabel: ['pour', 'pours'] })).toBe('Fewest pours wins the tide');
  });
});

describe('content tables against the kit catalog', () => {
  const byId = new Map(ARCADE_GAMES.map((g) => [g.id as string, g]));
  const daily = ARCADE_GAMES.flatMap((g) => g.variants.filter((v) => v.daily).map((v) => ({ key: `${g.id}/${v.id}`, v })));

  it('has one par band per daily variant, pointing the way the score does', () => {
    expect(Object.keys(PAR_BANDS).sort()).toEqual(daily.map((d) => d.key).sort());
    for (const { key, v } of daily) {
      const band = PAR_BANDS[key]!;
      expect(band.deep > band.shallow, key).toBe(v.score.better === 'higher');
      expect(band.deep).not.toBe(band.shallow);
    }
  });
  it('gives every game a shell and only names real games', () => {
    expect(Object.keys(SHELL_FOR_GAME).sort()).toEqual([...byId.keys()].sort());
    for (const id of [...Object.keys(COOP_RECORDS), ...Object.keys(LENGTH_NOTES)]) expect(byId.has(id), id).toBe(true);
    for (const records of Object.values(COOP_RECORDS)) {
      expect(records.length).toBeLessThanOrEqual(3);
      expect(new Set(records.map((r) => r.key)).size).toBe(records.length);
    }
  });
  it('finds the daily-capable games', () => {
    expect(ARCADE_GAMES.filter(hasDaily)).toHaveLength(14);
  });
});
