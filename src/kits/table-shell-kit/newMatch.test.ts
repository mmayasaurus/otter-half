import type { Member } from '@/core/sdk';
import { describe, expect, it } from 'vitest';
import { pebbles } from './bench/pebbles';
import { defaultDraft, defaultLevel, offeredModes, rememberChoice, seatOfMember, toOptions } from './newMatch';
import type { Draft } from './newMatch';

const NONE = { saved: false, rules: { pile: 14, most: 3, quiet: false } };
const OURS = { saved: true, rules: { pile: 21, most: 4, quiet: true }, name: 'Sofa rules' };
const MODES = offeredModes(['partner', 'team', 'solo', 'tabletop'], true, true);

describe('offeredModes', () => {
  it('follows core, the shell and the bot', () => {
    expect(MODES.map((m) => m.mode)).toEqual(['partner', 'team', 'solo']);
    expect(offeredModes(['partner', 'solo'], false, true)).toEqual([{ mode: 'partner' }]);
    expect(offeredModes(['solo', 'partner'], true, true).map((m) => m.mode)).toEqual(['partner', 'solo']);
  });
  it('locks what takes two before pairing', () => {
    expect(offeredModes(['partner', 'team', 'solo'], true, false)).toEqual([{ mode: 'partner', locked: 'unpaired' }, { mode: 'team', locked: 'unpaired' }, { mode: 'solo' }]);
  });
});

describe('defaultDraft', () => {
  const draft = (o: Partial<Parameters<typeof defaultDraft>[0]> = {}) => defaultDraft({ def: pebbles, modes: MODES, ours: NONE, ...o });

  it('starts with the first mode, the classic preset and nobody in particular', () => {
    expect(draft()).toEqual({ mode: 'partner', rules: { kind: 'preset', id: 'classic' }, level: 'swell', first: 'auto', stake: '', headStart: null });
  });
  it('mode: link, then last time, then the first one on offer', () => {
    expect(draft({ last: { mode: 'solo' } }).mode).toBe('solo');
    expect(draft({ last: { mode: 'solo' }, link: { mode: 'team' } }).mode).toBe('team');
    expect(draft({ last: { mode: 'tabletop' } }).mode).toBe('partner');
    expect(draft({ modes: offeredModes(['partner', 'solo'], true, false), link: { mode: 'partner' } }).mode).toBe('solo');
  });
  it('rules: link, then Our Rules, then the default preset, then classic', () => {
    expect(draft({ ours: OURS }).rules).toEqual({ kind: 'ours' });
    expect(draft({ ours: OURS, link: { presetId: 'quick' } }).rules).toEqual({ kind: 'preset', id: 'quick' });
    expect(draft({ ours: OURS, link: { presetId: 'nope' } }).rules).toEqual({ kind: 'ours' });
    expect(draft({ link: { presetId: 'ours' } }).rules).toEqual({ kind: 'preset', id: 'classic' });
    expect(draft({ def: { ...pebbles, defaultPresetId: 'cairn' } }).rules).toEqual({ kind: 'preset', id: 'cairn' });
    expect(draft({ def: { ...pebbles, presets: [] } }).rules).toEqual({ kind: 'custom', rules: { pile: 14, most: 3, quiet: false } });
  });
  it('takes the stake from the link', () => {
    expect(draft({ link: { stake: '  tea ' } }).stake).toBe('tea');
  });
  it('level: last time, then swell, then the middle one', () => {
    expect(defaultLevel(['ripple', 'swell', 'surge'], 'surge')).toBe('surge');
    expect(defaultLevel(['ripple', 'surge'], 'swell')).toBe('surge');
    expect(defaultLevel(['ripple', 'swell'], 'surge')).toBe('swell');
    expect(defaultLevel([])).toBe('swell');
  });
});

describe('toOptions', () => {
  const base: Draft = { mode: 'partner', rules: { kind: 'preset', id: 'classic' }, level: 'surge', first: 'auto', stake: '', headStart: null };
  const options = (d: Partial<Draft> = {}, more: Partial<Parameters<typeof toOptions>[0]> = {}) => toOptions({ draft: { ...base, ...d }, def: pebbles, ours: OURS, mySeat: 1, ...more });

  it('hands over only what was chosen', () => {
    expect(options()).toEqual({ mode: 'partner', rules: NONE.rules, presetId: 'classic' });
  });
  it('names the starter by seat, not by turn', () => {
    expect(options({ first: 'me' }).first).toBe(1);
    expect(options({ first: 'other' }).first).toBe(0);
    expect(options({ first: 'random' }).first).toBe('random');
    expect(options({ first: 'me' }, { def: { ...pebbles, layout: { hideWhoStarts: true } } }).first).toBeUndefined();
  });
  it('sends a level only where the Tide plays and a stake only between two people', () => {
    expect(options({ mode: 'solo', stake: 'tea' })).toMatchObject({ botLevel: 'surge' });
    expect(options({ mode: 'solo', stake: 'tea' }).stake).toBeUndefined();
    expect(options({ stake: ' tea ' })).toMatchObject({ stake: 'tea' });
    expect(options().botLevel).toBeUndefined();
  });
  it('Our Rules bring their name; a tweak that equals a preset is that preset', () => {
    expect(options({ rules: { kind: 'ours' } })).toMatchObject({ rules: OURS.rules, rulesName: 'Sofa rules' });
    expect(options({ rules: { kind: 'ours' } }).presetId).toBeUndefined();
    expect(options({ rules: { kind: 'custom', rules: { pile: 7, most: 3, quiet: false } } }).presetId).toBe('quick');
  });
  it('merges a head start into the rules, in partner matches only', () => {
    const headStart = { forSeat: 0, optionId: 'smaller' } as const;
    expect(options({ headStart })).toMatchObject({ headStart, rules: { pile: 7 } });
    expect(options({ headStart, mode: 'solo' }).headStart).toBeUndefined();
  });
  it('carries tags and series from the link', () => {
    expect(options({}, { link: { tags: { night: 'n1' }, seriesId: 's1' } })).toMatchObject({ tags: { night: 'n1' }, seriesId: 's1' });
  });
});

it('seatOfMember: who joined first, then the smaller id', () => {
  const who = (id: string, joinedAt: number): Member => ({ id, joinedAt, name: id, color: '#2f8f83', otter: {} as Member['otter'] });
  const a = who('a', 5);
  const b = who('b', 3);
  expect([seatOfMember(a, b), seatOfMember(b, a)]).toEqual([1, 0]);
  expect([seatOfMember(a, { ...b, joinedAt: 5 }), seatOfMember({ ...b, joinedAt: 5 }, a)]).toEqual([0, 1]);
  expect(seatOfMember(a, null)).toBe(0);
});

it('rememberChoice merges and keeps the level of another mode', () => {
  const once = rememberChoice({ other: { mode: 'team' } }, 'g', { mode: 'solo', botLevel: 'surge' });
  expect(rememberChoice(once, 'g', { mode: 'partner' })).toEqual({ other: { mode: 'team' }, g: { mode: 'partner', level: 'surge' } });
});
