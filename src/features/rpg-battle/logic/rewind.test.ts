import { beforeAll, expect, it } from 'vitest';
import type { CallingId, ContentIndex } from '@/kits/rpg-engine';
import { begin, exchange, realIndex } from './fixture.test-util';
import { framesOf, rewind } from './rewind';

let c: ContentIndex;
beforeAll(async () => { c = await realIndex(); });

const CALLINGS: CallingId[] = ['breakwater', 'whipcord', 'weatherhand', 'kelpwright', 'lightkeeper', 'rigger'];
const ENCOUNTERS = ['fx0-two-threads', 'fx0-sock-and-sulk', 'fx0-granny', 'fx0-the-muddle'];

it('goes back and forth to the stored bars on 200 seeded fights', { timeout: 90_000 }, () => {
  let exchanges = 0;
  for (let i = 0; i < 200; i++) {
    const seed = `rewind-${i}`;
    let s = begin(c, ENCOUNTERS[i % 4]!, CALLINGS[i % 6]!, CALLINGS[(i * 5 + 1) % 6]!, 5, i % 5, seed);
    for (let round = 0; round < 8 && !s.outcome; round++) {
      const x = exchange(s, c, 1 + (i % 3), seed);
      const back = rewind(x.end, x.events);
      expect(back.round).toBe(x.start.round);
      expect(back.outcome).toBeUndefined();
      const last = framesOf(back, x.events, c).at(-1)!;
      for (const u of x.end.units) {
        const drawn = last.units.find((y) => y.uid === u.uid)!;
        expect(drawn.hp, `${seed} r${round} ${u.uid}`).toBe(u.hp);
        expect([Boolean(drawn.settled), Boolean(drawn.away), Boolean(drawn.frazzled)]).toEqual([Boolean(u.settled), Boolean(u.away), Boolean(u.frazzled)]);
        expect(drawn.marks.map((m) => m.id).sort()).toEqual(u.marks.map((m) => m.id).sort());
      }
      expect(last.tether).toBe(x.end.tether);
      expect(last.weather).toBe(x.end.weather);
      s = x.end;
      exchanges += 1;
    }
  }
  expect(exchanges).toBeGreaterThan(400);
});

it('forwards from the true start is the truth, all the way', () => {
  for (let i = 0; i < 40; i++) {
    const seed = `forward-${i}`;
    let s = begin(c, ENCOUNTERS[i % 4]!, CALLINGS[i % 6]!, CALLINGS[(i + 3) % 6]!, 5, 0, seed);
    for (let round = 0; round < 8 && !s.outcome; round++) {
      const x = exchange(s, c, 2, seed);
      const last = framesOf(s, x.events, c).at(-1)!;
      for (const u of x.end.units) {
        const drawn = last.units.find((y) => y.uid === u.uid)!;
        expect([drawn.hp, drawn.cover], `${seed} ${u.uid}`).toEqual([u.hp, u.cover]);
      }
      expect(last.tether).toBe(x.end.tether);
      expect(last.knots.map((k) => [k.id, k.untied])).toEqual(expect.arrayContaining(x.end.knots.map((k) => [k.id, k.untied])));
      s = x.end;
    }
  }
});

it('never touches what it is given, and skips what it does not know', () => {
  const s = begin(c, 'fx0-two-threads');
  const before = JSON.stringify(s);
  const x = exchange(s, c, 2);
  rewind(x.end, x.events);
  framesOf(s, x.events, c);
  expect(JSON.stringify(s)).toBe(before);
  const odd = { t: 'moonrise' } as unknown as (typeof x.events)[number];
  expect(framesOf(s, [odd], c)[0]).toBe(s);
});
