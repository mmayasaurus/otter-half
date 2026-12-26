/// <reference types="node" />
// The fairness gate (spec 11.4). The suite plays a sample; TOT_FULL=1 plays the 1,000 matches the constants were set on:
//   TOT_FULL=1 ./node_modules/.bin/vitest run src/features/arcade-seaglass-duel/rules/balance.test.ts
import { describe, expect, it } from 'vitest';
import { roundOf } from './duel';
import { playBots } from './testkit';

const FULL = process.env.TOT_FULL === '1';
const MATCHES = FULL ? 1000 : 300;
const [LOW, HIGH] = FULL ? [0.45, 0.55] : [0.4, 0.58];

describe('balance', () => {
  it(`holds over ${MATCHES} bot matches`, () => {
    let opener = 0;
    let ties = 0;
    let capped = 0;
    const rounds: number[] = [];
    for (let i = 0; i < MATCHES; i++) {
      const end = playBots('tot-balance', i);
      if (end.over?.winner === 0) opener++;
      if (end.over?.winner === 'draw') ties++;
      if (end.over?.reason === 'rounds') capped++;
      rounds.push(roundOf(end));
    }
    rounds.sort((a, b) => a - b);
    const share = opener / (MATCHES - ties);
    if (FULL) console.info({ share, ties, capped, p10: rounds[MATCHES * 0.1], median: rounds[MATCHES / 2], p90: rounds[MATCHES * 0.9] });
    expect(share).toBeGreaterThanOrEqual(LOW);
    expect(share).toBeLessThanOrEqual(HIGH);
    expect(rounds[MATCHES / 2]).toBeGreaterThanOrEqual(4);
    expect(rounds[MATCHES / 2]).toBeLessThanOrEqual(8);
    expect(capped / MATCHES).toBeLessThan(0.05);
    expect(ties / MATCHES).toBeLessThan(0.08);
  }, 300_000);
});
