import { describe, expect, it } from 'vitest';
import { getPattern, lengthsFor } from '@/kits/pet-calm-kit';
import { isBreathId } from './menu';
import { carry, doneTarget, parseFrom, parseQuery, resolveRedirect, snapSeconds, withQuery, type RedirectEnv } from './params';

const env: RedirectEnv = {
  lengths: (id) => (isBreathId(id) ? lengthsFor(getPattern(id)).map((l) => l.seconds) : null),
  lastSeconds: () => undefined,
  hasScape: (id) => id === 'swell' || id === 'drizzle',
};
const to = (search: string, more: Partial<RedirectEnv> = {}) => resolveRedirect(parseQuery(search), { ...env, ...more });

describe('resolveRedirect', () => {
  it('follows every row of the table', () => {
    expect(to('?tool=breath&pattern=even-tide')).toBe('/breath/go?pattern=even-tide&seconds=60');
    expect(to('?tool=breath')).toBe('/breath');
    expect(to('?tool=breath&pattern=made-up&seconds=60')).toBe('/breath');
    expect(to('?tool=grounding')).toBe('/sweep');
    expect(to('?tool=release')).toBe('/unknot?stops=4');
    expect(to('?tool=release&stops=7')).toBe('/unknot?stops=7');
    expect(to('?tool=release&stops=9')).toBe('/unknot?stops=4');
    expect(to('?tool=sound')).toBe('/sound');
    expect(to('?tool=sound&scape=drizzle')).toBe('/sound?scape=drizzle');
    expect(to('?tool=sound&scape=made-up')).toBe('/sound');
    expect(to('?tool=tide')).toBe('/lee/tide?lee=1');
  });
  it('stays on the menu for anything else', () => {
    for (const q of ['', '?tool=nope', '?tool=pause&id=savour', '?shelf=lee', '?intent=sleep']) expect(to(q)).toBeNull();
  });
  it('uses what I chose last time when the link does not say', () => {
    expect(to('?tool=breath&pattern=even-tide', { lastSeconds: () => 300 })).toBe('/breath/go?pattern=even-tide&seconds=300');
    expect(to('?tool=release', { lastStops: 7 })).toBe('/unknot?stops=7');
  });
  it('snaps lengths, and Lullaby Count has only one', () => {
    expect(to('?tool=breath&pattern=even-tide&seconds=170')).toBe('/breath/go?pattern=even-tide&seconds=180');
    expect(to('?tool=breath&pattern=even-tide&seconds=abc')).toBe('/breath/go?pattern=even-tide&seconds=60');
    expect(to('?tool=breath&pattern=lullaby-count&seconds=300')).toBe('/breath/go?pattern=lullaby-count&seconds=76');
  });
  it('carries where I came from', () => {
    expect(to('?tool=grounding&from=pet-checkin&item=abc&lee=1&other=x')).toBe('/sweep?from=pet-checkin&item=abc&lee=1');
  });
});

it('snaps to the nearest length and a tie to the shorter', () => {
  expect(snapSeconds(120, [60, 180, 300])).toBe(60);
  expect(snapSeconds(121, [60, 180, 300])).toBe(180);
  expect(snapSeconds(240, [300, 180, 60])).toBe(180);
  expect(snapSeconds(9999, [60, 180, 300])).toBe(300);
});

describe('parseFrom', () => {
  it('accepts a module id and an in-app path, encoded or not', () => {
    expect(parseFrom('pet-checkin')).toEqual({ module: 'pet-checkin', path: '/' });
    expect(parseFrom('%2Ff%2Fpet-goals%2F%3Freturned%3Dabc')).toEqual({ module: 'pet-goals', path: '/?returned=abc' });
    expect(parseFrom('/f/pet-goals/?returned=abc')).toEqual({ module: 'pet-goals', path: '/?returned=abc' });
    expect(parseFrom('/f/pet-goals?returned=abc')).toEqual({ module: 'pet-goals', path: '/?returned=abc' });
    expect(parseFrom('/f/pet-goals')).toEqual({ module: 'pet-goals', path: '/' });
  });
  it('refuses everything else', () => {
    for (const raw of [undefined, '', 'https://example.com', 'https%3A%2F%2Fexample.com', '//example.com', '/settings', '/f/', 'plain', 'javascript:alert(1)', '%E0%A4%A']) {
      expect(parseFrom(raw)).toBeNull();
    }
  });
});

it('carry keeps from, item, lee and the way in only', () => {
  expect(carry({ via: 'here', from: 'pet-cove', stops: '4' })).toEqual({ via: 'here', from: 'pet-cove' });
  expect(carry({ via: 'https://example.com' })).toEqual({});
  expect(carry({ from: 'pet-cove', item: 'x', lee: '1', tool: 'breath', seconds: '60' })).toEqual({ from: 'pet-cove', item: 'x', lee: '1' });
  expect(carry({ lee: '0' })).toEqual({});
});

it('builds queries without empty values', () => {
  expect(withQuery('/a', { x: undefined, y: '', z: 'a b&c' })).toBe('/a?z=a%20b%26c');
  expect(withQuery('/a?x=1', { y: 2 })).toBe('/a?x=1&y=2');
});

describe('doneTarget', () => {
  const all = () => true;
  it('puts the shelf first, then the caller, then the menu', () => {
    expect(doneTarget({ lee: '1', from: 'pet-checkin', item: 'i' }, all)).toEqual({ to: 'inside', path: '/?shelf=lee&from=pet-checkin&item=i' });
    expect(doneTarget({ from: 'pet-checkin' }, all)).toEqual({ to: 'module', module: 'pet-checkin', path: '/' });
    expect(doneTarget({ from: 'pet-checkin' }, () => false)).toEqual({ to: 'inside', path: '/' });
    expect(doneTarget({ from: 'https://example.com' }, all)).toEqual({ to: 'inside', path: '/' });
  });
  it('steps back to the screen of this module that opened it, unless another module is waiting', () => {
    expect(doneTarget({ via: 'here' }, all)).toEqual({ to: 'back' });
    expect(doneTarget({ via: 'here', lee: '1', from: 'pet-checkin' }, all)).toEqual({ to: 'back' });
    expect(doneTarget({ via: 'here', from: 'pet-checkin' }, all)).toEqual({ to: 'module', module: 'pet-checkin', path: '/' });
    expect(doneTarget({ via: 'here', from: 'pet-checkin' }, () => false)).toEqual({ to: 'back' });
  });
});
