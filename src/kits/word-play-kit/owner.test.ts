import { describe, expect, it } from 'vitest';
import { ownerStyles, unknownOwner } from './owner';

const member = (id: string, name: string, joinedAt: number) => ({ id, name, joinedAt, color: `var(--${id})` });

describe('ownerStyles', () => {
  it('gives the first to join a solid pattern, whatever the order of the list', () => {
    const s = ownerStyles([member('b', 'Robin', 200), member('a', 'Sam', 100)], 'b');
    expect(s.a).toEqual({ memberId: 'a', name: 'Sam', color: 'var(--a)', initial: 'S', pattern: 'solid', isMe: false });
    expect(s.b).toMatchObject({ initial: 'R', pattern: 'dashed', isMe: true });
  });
  it('uses two letters when initials match, numbers when that does not help', () => {
    const initials = (x: string, y: string) => Object.values(ownerStyles([member('a', x, 1), member('b', y, 2)], 'a')).map((o) => o.initial);
    expect(initials('Sam', 'Sofia')).toEqual(['Sa', 'So']);
    expect(initials('sam', 'Sofia')).toEqual(['Sa', 'So']);
    expect(initials('Sam', 'Sam')).toEqual(['1', '2']);
    expect(initials('Sam', 'Sally')).toEqual(['1', '2']);
    expect(initials('S', 'Sam')).toEqual(['S', 'Sa']);
  });
  it('breaks a tie in joining time the same way on both phones', () => {
    const a = member('a', 'Sam', 5);
    const b = member('b', 'Robin', 5);
    expect(ownerStyles([a, b], 'a').a.pattern).toBe(ownerStyles([b, a], 'b').a.pattern);
  });
  it('works for one member and for awkward names', () => {
    expect(ownerStyles([member('a', 'Émile', 1)], 'a').a).toMatchObject({ initial: 'É', pattern: 'solid' });
    expect(ownerStyles([member('a', '  ', 1)], 'a').a.initial).toBe('?');
    expect(ownerStyles([], '')).toEqual({});
  });
  it('has a neutral style for strangers', () => {
    expect(unknownOwner('x')).toEqual({ memberId: 'x', name: 'Someone', color: 'var(--oh-ink-3)', initial: '?', pattern: 'solid', isMe: false });
  });
});
