import { describe, expect, it } from 'vitest';
import { formatCards, parseCards, rankOf, type CardId } from '@/kits/table-cards-kit';
import { SLOTS, claim, claimed, comboKey, groupCombos, keepValues, pegCards, pegPoints, pegTotal, showScore, suitCombos, toss, type Combo } from './score';

const p = parseCards;
const one = (code: string): CardId => p(code)[0]!;
const kinds = (combos: Combo[]): string =>
  groupCombos(combos).map((g) => `${g.combos.length} ${g.kind}${g.kind === 'run' || g.kind === 'flush' ? ` of ${g.size}` : ''}`).join(', ');

describe('the show', () => {
  it.each([
    ['5H 5D 5S JC', '5C', false, 29, '8 fifteen, 6 pair, 1 nobs'],
    ['7S 7H 8D 8C', '9S', false, 24, '4 fifteen, 2 pair, 4 run of 3'],
    ['4S 4H 5D 6C', '6S', false, 24, '4 fifteen, 2 pair, 4 run of 3'],
    ['3S 3H 3D 9C', '3C', false, 24, '6 fifteen, 6 pair'],
    ['AS 2H 3D 3C', '2S', false, 16, '2 pair, 4 run of 3'],
    ['6S 7H 8D 9C', '7S', false, 16, '3 fifteen, 1 pair, 2 run of 4'],
    ['5S 5H TD JC', 'JD', false, 16, '6 fifteen, 2 pair'],
    ['4H 5H 6H 7H', '8H', false, 14, '2 fifteen, 1 run of 5, 1 flush of 5'],
    ['TS JS QD KC', '5S', false, 13, '4 fifteen, 1 run of 4, 1 nobs'],
    ['AS AH 2D 3C', 'KS', false, 12, '2 fifteen, 1 pair, 2 run of 3'],
    ['AS 2H 3D 4C', '5S', false, 7, '1 fifteen, 1 run of 5'],
    ['9S TH JD QC', '8S', false, 5, '1 run of 5'],
    ['2S 4H 6D 8C', 'TS', false, 0, ''],
    ['2H 6H 8H KH', '4S', false, 4, '1 flush of 4'],
    ['2H 6H 8H KH', '4S', true, 0, ''],
    ['2H 6H 8H KH', '4H', true, 5, '1 flush of 5'],
  ])('%s with %s (crib: %s) is %i', (four, cut, crib, pts, detail) => {
    const r = showScore(p(four), one(cut), crib);
    expect(r.pts).toBe(pts);
    expect(kinds(r.combos)).toBe(detail);
    expect(r.combos.reduce((sum, c) => sum + c.pts, 0)).toBe(pts);
  });

  // V-all: this proves the scorer completely. Points from ranks are the scorer's own, remembered per set of ranks.
  it('scores all 12,994,800 hands', { timeout: 240_000 }, () => {
    const seen = new Array<number>(30).fill(0);
    const byRanks = new Int8Array(14 ** 5).fill(-1);
    const suit = Array.from({ length: 52 }, (_, c) => Math.floor(c / 13));
    const rank = Array.from({ length: 52 }, (_, c) => rankOf(c));
    // points that depend on suits, per pattern "four suits, jacks, cut suit", again from the scorer itself
    const bySuits = new Map<number, number>();
    const five = [0, 0, 0, 0, 0];
    for (five[0] = 0; five[0] < 48; five[0]++) for (five[1] = five[0] + 1; five[1] < 49; five[1]++) for (five[2] = five[1] + 1; five[2] < 50; five[2]++)
      for (five[3] = five[2] + 1; five[3] < 51; five[3]++) for (five[4] = five[3] + 1; five[4] < 52; five[4]++) {
        const key = five.map((c) => rank[c]!).sort((a, b) => a - b).reduce((k, r) => k * 14 + r, 0);
        let base = byRanks[key]!;
        if (base < 0) {
          base = showScore(five.slice(0, 4), five[4]!, false).combos.reduce((sum, c) => (c.kind === 'flush' || c.kind === 'nobs' ? sum : sum + c.pts), 0);
          byRanks[key] = base;
        }
        for (let k = 0; k < 5; k++) {
          const cut = five[k]!;
          let pattern = suit[cut]!;
          for (let i = 0; i < 5; i++) if (i !== k) pattern = pattern * 8 + suit[five[i]!]! * 2 + (rank[five[i]!] === 11 ? 1 : 0);
          let extra = bySuits.get(pattern);
          if (extra === undefined) bySuits.set(pattern, (extra = suitCombos(five.filter((_, i) => i !== k), cut, false).reduce((sum, c) => sum + c.pts, 0)));
          seen[base + extra]!++;
        }
      }
    expect(seen).toEqual([
      1009008, 99792, 2813796, 505008, 2855676, 697508, 1800268, 751324, 1137236, 361224, 388740, 51680, 317340, 19656, 90100, 9168, 58248, 11196, 2708, 0,
      8068, 2496, 444, 356, 3680, 0, 0, 0, 76, 4,
    ]);
  });
});

describe('laying cards', () => {
  it.each([
    ['7S 8S 9H 7D', '7:0 15:2 24:3 31:5'],
    ['4S 4H 4D 4C', '4:0 8:2 12:6 16:12'],
    ['8S 7H 7D 6C', '8:0 15:2 22:2 28:0'],
    ['4S 6H 5D 4C', '4:0 10:0 15:5 19:3'],
    ['6S 8H 7D 9C', '6:0 14:0 21:3 30:4'],
    ['3S 2H AD 3C 2S AC', '3:0 5:0 6:3 9:3 11:3 12:3'],
    ['AS 2H 3D 4C 5S 6S 7H', '1:0 3:0 6:3 10:4 15:7 21:6 28:7'],
    ['TS JH QD AC', '10:0 20:0 30:3 31:2'],
  ])('%s', (cards, want) => {
    const run = p(cards);
    expect(run.map((_, i) => pegPoints(run.slice(0, i + 1))).map((x) => `${x.count}:${pegTotal(x)}`).join(' ')).toBe(want);
  });

  it('knows which cards made the points', () => {
    expect(formatCards(pegCards(p('7S 8S 9H 7D'), 'run'))).toBe('8S 9H 7D');
    expect(formatCards(pegCards(p('7S 8S 9H 7D'), '31'))).toBe('7S 8S 9H 7D');
    expect(formatCards(pegCards(p('2S 4H 4D 4C'), 'pair'))).toBe('4H 4D 4C');
    expect(formatCards(pegCards(p('2S 4H'), 'go'))).toBe('4H');
  });
});

describe('counting it yourself', () => {
  const set = (four: string, cut: string, crib = false) => ({ four: p(four), cut: one(cut), crib });
  const add = (sel: string, s: ReturnType<typeof set>, done: string[] = []): string => {
    const r = claim(p(sel), s, done);
    return r.ok ? `${r.add.map((c) => c.kind).join(' ')} ${r.add.reduce((sum, c) => sum + c.pts, 0)}` : r.line;
  };

  it('takes everything a selection names', () => {
    expect(add('4S 5D 6C', set('4S 5D 6C KH', 'KD'))).toBe('fifteen run 5');
    expect(add('3S 3H 3D', set('3S 3H 3D 9C', '3C'))).toBe('pair pair pair 6');
    expect(add('3S 3H 3D 3C', set('3S 3H 3D 9C', '3C'))).toBe('pair pair pair pair pair pair 12');
    expect(add('2H 6H 8H KH', set('2H 6H 8H KH', '4S'))).toBe('flush 4');
    expect(add('2H 6H 8H KH 4H', set('2H 6H 8H KH', '4H', true))).toBe('flush 5');
    expect(add('JS', set('TS JS QD KC', '5S'))).toBe('nobs 1');
    expect(add('JS 5S', set('TS JS QD KC', '5S'))).toBe('fifteen nobs 3');
  });

  it('says kindly why something is worth nothing', () => {
    const run = set('4S 5D 6C 7H', 'KD');
    expect(add('5D 6C 7H', run)).toBe('longer-run');
    expect(add('4S KD', run)).toBe('nothing');
    expect(add('', run)).toBe('nothing');
    expect(add('KD', run)).toBe('nothing');
    expect(add('2H 6H 8H KH', set('2H 6H 8H KH', '4H'))).toBe('flush-cut');
    expect(add('2H 6H 8H KH', set('2H 6H 8H KH', '4S', true))).toBe('crib-flush');
    const threes = set('3S 3H 3D 9C', '3C');
    expect(add('3S 3H', threes, [comboKey({ kind: 'pair', cards: p('3H 3S') })])).toBe('already');
    expect(add('3S 3H 3D', threes, [comboKey({ kind: 'pair', cards: p('3H 3S') })])).toBe('pair pair 4');
  });

  it('never finds more than there is', () => {
    const s = set('7S 7H 8D 8C', '9S');
    const all = showScore(s.four, s.cut, false).combos.map(comboKey);
    expect(claimed(s, [...all, ...all, 'pair:AS AH']).pts).toBe(24);
    expect(claimed(s, all.slice(0, 2)).pts).toBe(4);
  });
});

describe('keeping cards', () => {
  it('lists 15 splits and averages every cut', () => {
    expect(SLOTS.map((s) => s.join('')).join(' ')).toBe('01 02 03 04 05 12 13 14 15 23 24 25 34 35 45');
    const six = p('5H 5D JS 9C 2D KH');
    const values = keepValues(six);
    for (const v of [values[0]!, values[11]!]) {
      let sum = 0;
      for (let c = 0; c < 52; c++) if (!six.includes(c)) sum += showScore(v.keep, c, false).pts;
      expect(v.avg).toBeCloseTo(sum / 46, 9);
    }
    const best = values.reduce((a, b) => (b.avg > a.avg ? b : a));
    expect(formatCards(best.keep)).toBe('5H 5D JS KH');
  });

  it('values what goes into a crib', () => {
    expect(toss(one('5H'), one('5D'))).toBeCloseTo(5.6);
    expect(toss(one('5H'), one('KD'))).toBeCloseTo(3.6);
    expect(toss(one('2H'), one('3D'))).toBeCloseTo(1.5);
    expect(toss(one('AH'), one('4D'))).toBeCloseTo(0.6);
    expect(toss(one('7H'), one('9D'))).toBeCloseTo(0.5);
    expect(toss(one('KH'), one('2D'))).toBe(0);
  });
});
