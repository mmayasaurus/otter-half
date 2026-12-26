import { describe, expect, it } from 'vitest';
import { buildTableLink, parseTableRoute, sanitizeStake } from './route';

describe('parseTableRoute', () => {
  it.each([
    ['/', '', { kind: 'lobby' }],
    ['', '', { kind: 'lobby' }],
    ['/', '?m=abc-1', { kind: 'match', matchId: 'abc-1' }],
    ['/m/abc-1', '', { kind: 'match', matchId: 'abc-1' }],
    ['/m/abc-1', '?new=1', { kind: 'match', matchId: 'abc-1' }],
    ['/', 'm=practice', { kind: 'practice' }],
    ['/', '?m=tabletop', { kind: 'tabletop' }],
    ['/', '?new=1', { kind: 'new' }],
    ['/new', '', { kind: 'new' }],
    ['/', '?new=0', { kind: 'lobby' }],
    ['/', '?m=<bad>', { kind: 'lobby' }],
    ['/', '?new=1&mode=team&preset=quick', { kind: 'new', mode: 'team', presetId: 'quick' }],
    ['/', '?new=1&mode=chaos&preset=no%20such', { kind: 'new' }],
    ['/', '?new=1&preset=ours', { kind: 'new', presetId: 'ours' }],
    ['/', '?new=1&series=s-1', { kind: 'new', seriesId: 's-1' }],
    ['/', '?new=1&stake=tea%20%20for+two', { kind: 'new', stake: 'tea for two' }],
    ['/', '?rules=1', { kind: 'lobby', rulesOpen: true }],
    ['/', '?m=abc&rules=1', { kind: 'match', matchId: 'abc', rulesOpen: true }],
    ['/', '?mystery=1', { kind: 'lobby' }],
  ] as const)('%s %s', (path, search, want) => {
    expect(parseTableRoute(path, search)).toEqual({ tags: {}, ...want });
  });

  it('keeps at most four good tags', () => {
    const { tags } = parseTableRoute('/', '?new=1&tag=date:2026-01-02&tag=Bad:x&tag=a:1&tag=b:has%20space&tag=c:3&tag=d:4&tag=e:5&tag=nope');
    expect(tags).toEqual({ date: '2026-01-02', a: '1', c: '3', d: '4' });
  });
});

describe('buildTableLink', () => {
  it.each([
    [{}, '/'],
    [{ kind: 'lobby' }, '/'],
    [{ matchId: 'abc' }, '/?m=abc'],
    [{ kind: 'match', matchId: 'abc' }, '/?m=abc'],
    [{ kind: 'practice' }, '/?m=practice'],
    [{ kind: 'new', mode: 'team', presetId: 'quick' }, '/?new=1&mode=team&preset=quick'],
    [{ kind: 'lobby', rulesOpen: true }, '/?rules=1'],
  ] as const)('%j', (link, want) => {
    expect(buildTableLink(link)).toBe(want);
  });

  it('reads back everything it writes', () => {
    const link = { kind: 'new', mode: 'partner', presetId: 'ours', tags: { night: 'n-1', slot: '2' }, seriesId: 's.1', stake: 'tea & "cake" / 50%', rulesOpen: true } as const;
    const url = buildTableLink(link);
    expect(parseTableRoute('/', url.slice(1))).toEqual(link);
  });
});

it('sanitizeStake trims, collapses and cuts by character, not by half an emoji', () => {
  expect(sanitizeStake(undefined)).toBe('');
  expect(sanitizeStake('  a \n b  ')).toBe('a b');
  expect([...sanitizeStake('🦦'.repeat(80))]).toHaveLength(60);
});
