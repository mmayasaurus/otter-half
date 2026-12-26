import { describe, expect, it } from 'vitest';
import { cleanName, lintTemplate } from '@/kits/rpg-ui';
import * as copy from './strings';

const KEYS = ['a', 'b', 'hero', 'other', 'winner', 'lender', 'partner', 'name', 'label', 'region', 'star', 'n', 'max', 'what', 'end', 'one', 'two', 'mine', 'theirs', 'trait', 'chapter', 'text'];

function every(x: unknown, path: string, out: [string, string][]): [string, string][] {
  if (typeof x === 'string') out.push([path, x]);
  else if (typeof x === 'object' && x !== null) for (const [k, v] of Object.entries(x)) every(v, `${path}.${k}`, out);
  return out;
}

describe('strings', () => {
  it('has the quantities of spec 6.1', () => {
    expect(copy.IN_SYNC).toHaveLength(10);
    expect(copy.SPLIT).toHaveLength(8);
    expect(copy.COIN).toHaveLength(8);
    expect([copy.SWAY_SPENT.length, copy.SWAY_RECEIVED.length]).toEqual([4, 4]);
    expect([copy.HEAVES.first.length, copy.HEAVES.middle.length, copy.HEAVES.last.length]).toEqual([3, 3, 3]);
    expect(copy.HELD).toHaveLength(4);
    expect([copy.OONA_REACTIONS.length, copy.OONA_CUP.length]).toEqual([12, 4]);
    expect(copy.TOAST_STARTERS).toHaveLength(10);
    expect(copy.STAR_IDEAS).toHaveLength(40);
    expect(new Set(copy.STAR_IDEAS).size).toBe(40);
    expect(copy.PAW_GRIT.lent.length + copy.PAW_GRIT.grit.length).toBe(6);
  });

  it('passes the domain lint, every sentence of it', () => {
    const problems = every(copy, '', []).flatMap(([path, text]) => lintTemplate(text, KEYS).map((p) => `${path}: ${p}`));
    expect(problems).toEqual([]);
  });

  it('keeps star ideas to 18 characters', () => {
    expect(copy.STAR_IDEAS.filter((s) => cleanName(s, 18) !== s)).toEqual([]);
  });
});
