import { describe, expect, it } from 'vitest';
import { StoryFillError, fillLine, normaliseCrew } from './fill';
import { CUSTOM, FINN, MAPLE, SHAPES, THEY, aboard, otter } from './fixtures';
import type { FillEnv } from './types';

const solo: FillEnv = { crew: [aboard(MAPLE)] };
const duo: FillEnv = SHAPES['two paddlers'];

describe('fillLine', () => {
  it('speaks for one otter with its own pronouns', () => {
    expect(fillLine('{crew} {crewWas} early. {They} said {they} {was} on {their} way. It followed {them}.', solo))
      .toBe('Maple was early. She said she was on her way. It followed her.');
    expect(fillLine('{They} {was} pleased with {their} hat.', { crew: [aboard(otter('x', 'Wren', THEY))] })).toBe('They were pleased with their hat.');
    expect(fillLine('{They} {was} pleased with {their} hat.', { crew: [aboard(otter('x', 'Juniper', CUSTOM))] })).toBe('Xe was pleased with xyr hat.');
    expect(fillLine('{They} {was} pleased with {their} hat.', { crew: [aboard(otter('x', 'Wren', { ...THEY, nameOnly: true }))] })).toBe("Wren was pleased with Wren's hat.");
  });

  it('speaks for two', () => {
    expect(fillLine('{crew} {crewWas} early. {They} {was} on {their} way. {a} waved {a.their} paw at {b}, and {b.they} waved back.', duo))
      .toBe('Maple and Finn were early. They were on their way. Maple waved her paw at Finn, and he waved back.');
  });

  it('puts paddlers first and always has one', () => {
    expect(fillLine('{a} paddled, {b} rode.', SHAPES['paddler and rider'])).toBe('Maple paddled, Finn rode.');
    expect(normaliseCrew([aboard(FINN, 'riding-along')])[0]!.aboard).toBe('paddling');
    expect(normaliseCrew([aboard(MAPLE), aboard(MAPLE), aboard(FINN), aboard(otter('m_c', 'Third', THEY))]).map((c) => c.name)).toEqual(['Maple', 'Finn']);
  });

  it('knows the otter at home only when somebody stayed there', () => {
    expect(fillLine('{home} kept {home.their} place.', SHAPES['solo, one at home'])).toBe('Finn kept his place.');
    expect(() => fillLine('{home} waved.', solo)).toThrow(StoryFillError);
    expect(() => fillLine('{home} waved.', { ...duo, home: FINN })).toThrow(StoryFillError);
  });

  it('throws on a token it cannot honour', () => {
    for (const t of ['{b}', '{nb}', '{item}', '{packer}', '{find}', '{dest}', '{me}', '{other}', '{wings}', '{a.hers}', '{a.their.x}', '{}']) {
      expect(() => fillLine(`x ${t}`, solo), t).toThrow(StoryFillError);
    }
  });

  it('never scans replaced text again', () => {
    expect(fillLine('{crew} waved.', { crew: [aboard(otter('x', '{b} {nope}', THEY))] })).toBe('{b} {nope} waved.');
  });
});
