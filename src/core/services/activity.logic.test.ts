import { describe, expect, it } from 'vitest';
import { activityShard, cleanPredicate, describeActivity, mergeActivity, monthsBack } from './activity.logic';
import type { ActivityItem } from './activity.logic';

const names: Record<string, string> = { a: 'Robin', b: 'Sam' };
const nameOf = (id: string): string | undefined => names[id];

function item(partial: Partial<ActivityItem> & { id: string; at: number }): ActivityItem {
  return { by: 'a', feature: 'table-chess', text: 'won a game', icon: null, link: null, together: false, key: null, ...partial };
}

describe('describeActivity', () => {
  it('says "You" for the viewer\'s own moments', () => {
    expect(describeActivity({ by: 'a', text: 'won Four in a Row', together: false }, 'a', nameOf)).toEqual({
      actor: 'me',
      subject: 'You',
      predicate: 'won Four in a Row',
      text: 'You won Four in a Row',
    });
  });

  it('uses the partner\'s name for theirs', () => {
    expect(describeActivity({ by: 'a', text: 'won Four in a Row', together: false }, 'b', nameOf).text).toBe(
      'Robin won Four in a Row',
    );
  });

  it('says "You two" for together moments, whoever posted', () => {
    const post = { by: 'a', text: 'finished the crossword', together: true };
    expect(describeActivity(post, 'a', nameOf).text).toBe('You two finished the crossword');
    expect(describeActivity(post, 'b', nameOf)).toMatchObject({ actor: 'both', subject: 'You two' });
  });

  it('falls back kindly when the name is unknown', () => {
    expect(describeActivity({ by: 'gone', text: 'left a note', together: false }, 'b', nameOf).text).toBe(
      'Your partner left a note',
    );
    expect(describeActivity({ by: 'x', text: 'left a note', together: false }, 'b', () => '  ').subject).toBe('Your partner');
  });

  it('tidies the predicate', () => {
    expect(cleanPredicate('  won   the\nround. ')).toBe('won the round');
    expect(describeActivity({ by: 'a', text: '', together: false }, 'a', nameOf).text).toBe('You');
  });
});

describe('month shards', () => {
  it('names shard collections', () => {
    expect(activityShard('2026-12')).toBe('core.activity.2026-12');
  });

  it('lists months going back, across years', () => {
    expect(monthsBack('2027-02', 4)).toEqual(['2027-02', '2027-01', '2026-12', '2026-11']);
  });

  it('stops at the month the Raft was created', () => {
    expect(monthsBack('2027-02', 12, '2026-12')).toEqual(['2027-02', '2027-01', '2026-12']);
    expect(monthsBack('2026-12', 12, '2026-12')).toEqual(['2026-12']);
  });
});

describe('mergeActivity', () => {
  it('merges shards newest first and applies the limit', () => {
    const merged = mergeActivity(
      [
        [item({ id: '1', at: 100 }), item({ id: '3', at: 300 })],
        [item({ id: '2', at: 200 }), item({ id: '4', at: 400 })],
      ],
      3,
    );
    expect(merged.map((i) => i.id)).toEqual(['4', '3', '2']);
  });

  it('keeps only the newest copy of a repeated key', () => {
    const merged = mergeActivity(
      [
        [item({ id: 'old', at: 100, key: 'k1' }), item({ id: 'x', at: 150 })],
        [item({ id: 'new', at: 200, key: 'k1' }), item({ id: 'other', at: 120, key: 'k2' })],
      ],
      10,
    );
    expect(merged.map((i) => i.id)).toEqual(['new', 'x', 'other']);
  });
});
