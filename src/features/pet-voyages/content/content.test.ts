import { describe, expect, it } from 'vitest';
import { PRONOUN_PRESETS } from '@/kits/pet-otter-kit';
import { VOYAGE } from '../logic/config';
import { COPY, REWARD_REASON, fill, pickLine } from './copy';
import * as L from './lines';
import { STANDIN_FILLERS } from './standins';

const fillers = Object.values(STANDIN_FILLERS).flat();
const lines = L.ALL_LINES.flat();
const vars = {
  place: 'the Tall Green', partner: 'Sam', clock: '4:40', item: 'the reed whistle', n: 3, cost: 10, length: 'Drift', a: 'Pip', b: 'Moss',
  season: 'Longlight', stage: 'Paddler', list: 'x', line: 'x',
};
const all = [...lines, ...fillers, ...Object.values(COPY), ...Object.values(REWARD_REASON)];

describe('content', () => {
  it('has the amounts the spec asks for', () => {
    expect(L.SEND_OFF_LINES).toHaveLength(12);
    for (const leg of Object.values(L.AWAY_LINES)) expect(leg).toHaveLength(8);
    expect(L.RIDER_LINES).toHaveLength(6);
    expect(L.HOMECOMING_LINES).toHaveLength(12);
    expect(Object.values(L.FALLBACK_LINES)).toHaveLength(8);
    expect(L.MATCH_LINES).toHaveLength(12);
    expect(L.CONTRAST_LINES).toHaveLength(12);
    expect(L.STAND_IN_INTROS).toHaveLength(8);
    for (const set of Object.values(STANDIN_FILLERS)) expect(set).toHaveLength(6);
    expect(L.HOMECOMING_LINES[0]).toBe('Back from {place} with something for you.');
  });

  it('never repeats a line', () => {
    const norm = [...lines, ...fillers].map((s) => s.toLowerCase());
    expect(new Set(norm).size).toBe(norm.length);
  });

  it('keeps to the vocabulary of the Cove', () => {
    const banned = /\b(streaks?|missed|failed|lapsed|forgot|overdue|lonely|sad|come back|should|must|pets?)\b/i;
    expect(all.filter((s) => banned.test(s))).toEqual([]);
  });

  it('fills every slot for every way of being named', () => {
    for (const p of PRONOUN_PRESETS) {
      for (const s of all) expect(fill(s, { name: 'Pip', pronouns: p.pronouns }, vars), s).not.toMatch(/[{}]/);
    }
  });

  it('follows a name with a verb for one otter, whatever the pronouns', () => {
    expect(all.filter((s) => /\{name\} (\{(are|have|were|do)\}|\w+\{(s|es|ies)\}|are |have |were )/.test(s))).toEqual([]);
  });

  it('starts sentences with a capital place', () => {
    expect(fill('{Place} at {place}', undefined, vars)).toBe('The Tall Green at the Tall Green');
  });

  it('keeps stand-in lines within what a person could type, and picks lines steadily', () => {
    expect(fillers.filter((f) => f.length > VOYAGE.lineMax)).toEqual([]);
    expect(pickLine(L.MATCH_LINES, 'v1')).toBe(pickLine(L.MATCH_LINES, 'v1'));
  });
});
