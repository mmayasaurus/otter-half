import { expect, it } from 'vitest';
import { carry, parseFrom, resolveTool } from './params';

const q = (s: string): URLSearchParams => new URLSearchParams(s);

it.each([
  ['tool=lantern', '/lantern'],
  ['tool=lantern&item=abc&from=pet-goals', '/lantern?item=abc&from=pet-goals'],
  ['tool=raft&from=pet-cove', '/raft?from=pet-cove'],
  ['tool=breath', '/breath'],
  ['tool=duet&pattern=even-tide&seconds=60&from=pet-calm', '/breath?from=pet-calm'],
  ['tool=toString', null],
  ['tool=squeeze', null],
  ['', null],
])('?%s', (search, path) => expect(resolveTool(q(search))).toBe(path));

it('carries only what Done needs', () => {
  expect(carry(q('tool=raft&item=a&from=%2Ff%2Fpet-goals%2F%3Freturned%3Da&x=1'))).toBe('?item=a&from=%2Ff%2Fpet-goals%2F%3Freturned%3Da');
  expect(carry(q(''))).toBe('');
});
it('returns to a module or a path inside one', () => {
  expect(parseFrom('pet-goals')).toEqual({ module: 'pet-goals', path: '/' });
  expect(parseFrom('/f/pet-goals/?returned=a')).toEqual({ module: 'pet-goals', path: '/?returned=a' });
  expect(parseFrom('/f/pet-goals?returned=a')).toEqual({ module: 'pet-goals', path: '/?returned=a' });
  expect(parseFrom('%2Ff%2Fpet-cove%2Fday')).toEqual({ module: 'pet-cove', path: '/day' });
  expect(parseFrom('/f/pet-cove')).toEqual({ module: 'pet-cove', path: '/' });
});
it.each(['https://example.com', '//example.com', '/settings', 'pet', '%E0%A4%A', 'javascript:alert(1)', '', null, undefined])('ignores %s', (raw) => expect(parseFrom(raw)).toBeNull());
