import { describe, expect, it } from 'vitest';
import { fact } from './fixtures';
import { buildLineup, soloLineup } from './lineup';

const f = fact();
const ids = (l: { id: string }[]): string[] => l.map((o) => o.id).sort();

describe('buildLineup', () => {
  it('holds the truth, three decoys and the partner\'s fake, never mine', () => {
    const l = buildLineup(f, 'Bell Tower', 'post office', 's', 0, 'aa');
    expect(ids(l)).toEqual(['D0', 'D1', 'D2', 'P', 'T']);
    expect(l.map((o) => o.text)).not.toContain('post office');
    expect(l.find((o) => o.id === 'P')!.text).toBe('bell tower');
    expect(l.find((o) => o.id === 'T')!.text).toBe('lighthouse');
  });
  it('drops a missing fake, a twin and a fake that collides with a house option', () => {
    for (const [theirs, mine] of [[null, 'post office'], ['Post Office', 'the postoffice'], ['light house', 'x'], ['fish markets', null]] as const) {
      expect(ids(buildLineup(f, theirs, mine, 's', 0, 'aa'))).toEqual(['D0', 'D1', 'D2', 'T']);
    }
  });
  it('keeps its order for one viewer and usually differs for the other', () => {
    let same = 0;
    for (let i = 0; i < 60; i++) {
      const a = buildLineup(f, 'bell tower', 'x', `s${i}`, 0, 'aa').map((o) => o.id).join();
      expect(buildLineup(f, 'bell tower', 'y', `s${i}`, 0, 'aa').map((o) => o.id).join()).toBe(a);
      if (buildLineup(f, 'bell tower', 'x', `s${i}`, 0, 'bb').map((o) => o.id).join() === a) same += 1;
    }
    expect(same).toBeLessThan(6);
  });
  it('moves the truth around', () => {
    const at = new Set(Array.from({ length: 40 }, (_, i) => buildLineup(f, 'bell tower', null, `r${i}`, 1, 'aa').findIndex((o) => o.id === 'T')));
    expect(at.size).toBe(5);
  });
});

it('soloLineup has four options in a fixed order per run', () => {
  const l = soloLineup(f, 'run', 1);
  expect(ids(l)).toEqual(['D0', 'D1', 'D2', 'T']);
  expect(soloLineup(f, 'run', 1)).toEqual(l);
});
