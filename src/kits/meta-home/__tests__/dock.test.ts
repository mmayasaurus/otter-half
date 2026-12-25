import { describe, expect, it } from 'vitest';
import { moveDockEntry, resolveDock } from '../logic';
import type { DockAction } from '../types';

const act = (moduleId: string, id: string): DockAction => ({ key: `${moduleId}:${id}`, moduleId, id, group: 'together', label: id, icon: '🐚', link: `/f/${moduleId}` });
const all = [act('us-chat', 'write'), act('us-chat', 'photo'), act('us-lists', 'add'), act('pet-checkin', 'go'), act('word-dive', 'play')];
const keys = (a: DockAction[]): string[] => a.map((x) => x.key);

describe('resolveDock', () => {
  it('gives the usual four when every module is there', () => {
    expect(keys(resolveDock(null, all))).toEqual(['us-chat:write', 'us-lists:add', 'pet-checkin:go', 'meta:play']);
  });
  it('fills missing modules from the built-ins', () => {
    expect(keys(resolveDock(null, []))).toEqual(['meta:play', 'meta:inbox', 'meta:hub', 'meta:purse']);
    expect(keys(resolveDock(null, [all[0]]))).toEqual(['us-chat:write', 'meta:play', 'meta:inbox', 'meta:hub']);
  });
  it('drops saved ids that are gone and keeps the saved order', () => {
    expect(keys(resolveDock(['meta:logbook', 'gone:x', 'word-dive:play'], all))).toEqual(['meta:logbook', 'word-dive:play', 'meta:play', 'meta:inbox']);
  });
  it('always has four distinct actions', () => {
    for (const saved of [null, [], ['meta:play', 'meta:play'], all.map((a) => a.key)]) {
      const r = keys(resolveDock(saved, all));
      expect(r).toHaveLength(4);
      expect(new Set(r).size).toBe(4);
    }
  });
});

describe('moveDockEntry', () => {
  it('moves one place and ignores impossible moves', () => {
    expect(moveDockEntry(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveDockEntry(['a', 'b'], 0, -1)).toEqual(['a', 'b']);
    expect(moveDockEntry(['a', 'b'], 1, 1)).toEqual(['a', 'b']);
  });
});
