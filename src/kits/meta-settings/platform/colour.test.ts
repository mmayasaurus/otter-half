import { describe, expect, it } from 'vitest';
import { colourToWear, wearing, type Wearer, type Worn } from './colour';

const ALL = ['#coral', '#teal', '#gold'];
const ada = (color: string): Wearer => ({ id: 'ada', color, joinedAt: 1 });
const bo = (color: string): Wearer => ({ id: 'bo', color, joinedAt: 2 });

/** What one phone does after seeing these pairs of colours (mine, theirs) in turn. */
function after(me: (c: string) => Wearer, partner: (c: string) => Wearer, ...seen: [string, string][]): string | null {
  let worn: Worn | null = null;
  for (const [mine, theirs] of seen) worn = wearing(worn, me(mine), partner(theirs));
  const [mine, theirs] = seen[seen.length - 1];
  return worn && colourToWear(worn, me(mine), partner(theirs), ALL);
}

describe('both in one colour', () => {
  it('sends the later joiner back to their last colour, whichever change arrives first', () => {
    expect(after(bo, ada, ['#teal', '#coral'], ['#gold', '#coral'], ['#gold', '#GOLD'])).toBe('#teal');
    expect(after(bo, ada, ['#teal', '#coral'], ['#teal', '#gold'], ['#gold', '#gold'])).toBe('#teal');
  });

  it('leaves the earlier joiner as they are', () => {
    expect(after(ada, bo, ['#coral', '#teal'], ['#gold', '#teal'], ['#gold', '#gold'])).toBeNull();
  });

  it('takes the next free colour when the last one is not known', () => {
    expect(after(bo, ada, ['#coral', '#teal'], ['#coral', '#coral'])).toBe('#teal');
  });

  it('does nothing while they differ, or when they were alike from the start', () => {
    expect(after(bo, ada, ['#teal', '#coral'])).toBeNull();
    expect(after(bo, ada, ['#coral', '#coral'])).toBeNull();
  });

  it('lets exactly one of two give way when they came aboard at once', () => {
    const twin = (id: string) => (color: string): Wearer => ({ id, color, joinedAt: 5 });
    const answers = [after(twin('x'), twin('y'), ['#teal', '#coral'], ['#gold', '#gold']), after(twin('y'), twin('x'), ['#coral', '#teal'], ['#gold', '#gold'])];
    expect(answers.filter((c) => c !== null)).toHaveLength(1);
  });
});
