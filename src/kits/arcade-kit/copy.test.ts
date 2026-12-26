import { describe, expect, it } from 'vitest';
import { ARCADE_GAMES, approxLabel, findVariant, getGame, getVariant, isArcadeGameId } from './catalog';
import * as deck from './copy';
import { ArcadeError } from './errors';
import { bannerLine, dailyLine, driftLine, openLine, resultLine, revealLine } from './ui/lines';
import type { ChallengeView, DailyView, RunOutcome } from './types';

/** Every sentence of the deck, functions called with plausible arguments. */
function sentences(value: unknown, path = ''): Array<[string, string]> {
  if (typeof value === 'string') return [[path, value]];
  if (typeof value === 'function') {
    const out: unknown = (value as (...a: unknown[]) => unknown)('Jo', 'Mara', 2, 1, 3);
    return typeof out === 'string' ? [[path, out]] : [];
  }
  if (value && typeof value === 'object') return Object.entries(value).flatMap(([k, v]) => sentences(v, `${path}.${k}`));
  return [];
}

describe('the copy deck', () => {
  const all = [
    ...sentences({ copy: deck.copy, bands: deck.BAND_LINES, how: deck.KIT_HOW_TO, blurb: deck.COMFORT_BLURB, reason: deck.MOMENT_REASON }),
    ...sentences({ push: deck.push, feed: deck.feed }),
    ...ARCADE_GAMES.flatMap((g) => [[g.id, g.pitch], [g.id, g.genre]] as Array<[string, string]>),
  ];

  it('avoids the words the arcade avoids', () => {
    expect(all.length).toBeGreaterThan(150);
    const banned = /\b(lives|game over|lose|loses|loser|lost|fail(s|ed|ure)?|streaks?|easy mode|noob|kill(s|ed)?|bombs?|nag|your partner is waiting)\b/i;
    expect(all.filter(([, text]) => banned.test(text))).toEqual([]);
  });

  it('uses plain quotes and no leftovers', () => {
    expect(all.filter(([, text]) => /[‘’“”]|TODO|undefined|NaN|\[object/.test(text))).toEqual([]);
  });

  it('writes ordinals', () => {
    expect(['01', '02', '03', '04', '11', '12', '13', '21', '22', '23', '31'].map((d) => deck.ordinalDay(`2026-12-${d}`)))
      .toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '23rd', '31st']);
  });
});

describe('the catalog', () => {
  it('has seventeen games with unique ids and sane variants', () => {
    expect(ARCADE_GAMES).toHaveLength(17);
    expect(new Set(ARCADE_GAMES.map((g) => g.id)).size).toBe(17);
    for (const v of ARCADE_GAMES.flatMap((g) => g.variants)) {
      expect(v.score.better === 'higher' ? v.par.target > v.par.floor : v.par.target < v.par.floor, v.id).toBe(true);
    }
  });

  it('looks things up and refuses unknown ids', () => {
    expect(getGame('arcade-cairn').title).toBe('Cairn');
    expect(getVariant('arcade-glass-jars', 'pours').score.unitLabel).toEqual(['pour', 'pours']);
    expect(() => getGame('arcade-nope' as 'arcade-cairn')).toThrow(ArcadeError);
    expect(() => getVariant('arcade-cairn', 'nope')).toThrow(ArcadeError);
    expect(findVariant('arcade-cairn', 'nope')).toBeUndefined();
    expect([isArcadeGameId('arcade-cairn'), isArcadeGameId('us-chat')]).toEqual([true, false]);
    expect([45, 120, 900].map(approxLabel)).toEqual(['about 45 sec', 'about 2 min', 'about 15 min']);
  });
});

const spec = getVariant('arcade-urchin-hunt', 'solo10').score;
const points = getVariant('arcade-tidestack', 'sprint').score;
const e = (score: number) => ({ score, durationMs: 1, comfort: 'rolling' as const, at: 1 });
const view = (over: Partial<ChallengeView>): ChallengeView => ({
  id: 'c', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 1, rulesVersion: 1, style: 'chase', status: 'open',
  createdBy: 'you', createdAt: 0, expiresAt: 1, role: 'answerer', theirsIn: true, attemptsLeft: 2, canPlay: true, seen: false, ...over,
});
const outcome = (over: Partial<RunOutcome>): RunOutcome => ({ personalBest: false, raftBest: false, rewards: [], countedAs: 'free', ...over });

describe('which line goes with which state', () => {
  it('results', () => {
    expect(resultLine({ score: 400 }, points, undefined)).toBe('Washed ashore with 400.');
    expect(resultLine({ score: 102349 }, spec, undefined)).toBe("Tide's out. 1:42.3 on the clock.");
    expect(resultLine({ score: 400 }, points, outcome({ personalBest: true }))).toBe(deck.copy.results.first);
    expect(resultLine({ score: 400 }, points, outcome({ personalBest: true, previousBest: 300 }))).toBe(deck.copy.results.best);
    expect(resultLine({ score: 400 }, points, outcome({ personalBest: true, raftBest: true, previousBest: 300 }))).toBe(deck.copy.results.raftBest);
    expect(resultLine({ score: 390 }, points, outcome({ previousBest: 400 }))).toBe('So close: 10 off your best.');
    expect(resultLine({ score: 200 }, points, outcome({ previousBest: 400 }))).toBe('Washed ashore with 200.');
    expect(resultLine({ score: 400 }, points, outcome({ previousBest: 400 }))).toBe('Washed ashore with 400.');
  });

  it('reveals credit both and never say who scored less', () => {
    const shown = (winner: string, a: number, b: number) => revealLine(view({ status: 'revealed', winner, mine: e(a), theirs: e(b) }), 'me', 'Jo');
    expect(shown('me', 900, 400)).toBe('You take the knot, 900 to 400. Same Shells for you both.');
    expect(shown('you', 400, 900)).toBe('Jo takes the knot, 900 to 400. Same Shells for you both.');
    expect(shown('you', 990, 999)).toBe('A whisker in it. Jo takes the knot by 9.');
    // Two clock scores 40 ms apart read the same: no "by 0:00.0", and no "0:00.0 to go".
    const clock = { gameId: 'arcade-urchin-hunt', variantId: 'solo10' } as const;
    expect(revealLine(view({ ...clock, status: 'revealed', winner: 'me', mine: e(60_000), theirs: e(60_040) }), 'me', 'Jo'))
      .toBe('A whisker in it. You take the knot by a hair.');
    expect(openLine(view({ ...clock, theirs: e(60_000), mine: e(60_040), attemptsLeft: 1 }), 'Jo')).toContain('One dip left, a hair to go.');
    expect(openLine(view({ ...clock, theirs: e(60_000), mine: e(60_000), attemptsLeft: 1 }), 'Jo')).toContain('Anything under it');
    expect(shown('tie', 400, 400)).toBe('Dead heat at 400. The rope stays put.');
  });

  it('an open chase', () => {
    expect(openLine(view({ theirs: e(900) }), 'Jo')).toBe("Chasing Jo's 900. Two dips left.");
    expect(openLine(view({ theirs: e(900), mine: e(700), attemptsLeft: 1 }), 'Jo')).toBe("Chasing Jo's 900. One dip left, 200 to go.");
    expect(openLine(view({ theirs: e(900), mine: e(900), attemptsLeft: 2 }), 'Jo'))
      .toBe("Level with Jo's 900. Anything over it takes the lead. Two dips left.");
    expect(openLine(view({ theirsIn: false }), 'Jo')).toBe('Jo is still setting the pace.');
    expect(openLine(view({ role: 'setter', mine: e(900) }), 'Jo')).toBe('Jo is chasing your 900.');
    expect(bannerLine(view({ theirs: e(900), attemptsLeft: 1 }))).toBe('Chasing 900 · 1 dip left');
    expect(bannerLine(view({ style: 'blind' }))).toBe('Sealed dip');
  });

  it('a sealed duel never mentions the partner\'s score', () => {
    expect(openLine(view({ style: 'blind' }), 'Jo')).toContain('sealed');
    expect(openLine(view({ style: 'blind', mine: e(5), theirsIn: false }), 'Jo')).toBe('Sealed. Opens when Jo dips.');
  });

  it('drifting', () => {
    expect(driftLine(view({ status: 'drifted', closeReason: 'version' }), 'Jo')).toBe(deck.copy.drift.version);
    expect(driftLine(view({ status: 'drifted', theirs: e(900) }), 'Jo')).toContain("Jo's 900 stands on its own");
    expect(driftLine(view({ status: 'drifted', mine: e(5) }), 'Jo')).toContain('Your 5');
    expect(driftLine(view({ status: 'drifted' }), 'Jo')).toBe(deck.copy.drift.nobody);
  });

  it('the daily', () => {
    const d = (over: Partial<DailyView>): DailyView => ({
      raftDay: '2026-12-25', gameId: 'arcade-tidestack', variantId: 'sprint', seed: 1, rulesVersion: 1, theirsIn: false,
      revealed: false, closed: false, canPlay: true, ...over,
    });
    expect(dailyLine(d({}), 'Jo')).toBe(deck.copy.daily.open);
    expect(dailyLine(d({ theirsIn: true }), 'Jo')).toBe('Jo has dipped. The score is under the shell.');
    expect(dailyLine(d({ mine: e(5) }), 'Jo')).toBe('Dipped. Sealed until Jo dips or the day ends.');
    expect(dailyLine(d({ mine: e(5), theirs: e(6), revealed: true, pairScore: 71 }), 'Jo')).toBe('Pair score 71');
    expect(dailyLine(d({ mine: e(5), revealed: true, closed: true }), 'Jo')).toBe('You dipped solo on the 25th. The shoreline waits for two.');
    expect(dailyLine(d({ theirs: e(5), theirsIn: true, closed: true, revealed: true }), 'Jo')).toBe('Jo dipped solo on the 25th.');
  });
});
