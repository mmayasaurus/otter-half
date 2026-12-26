import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PullDef, SceneDef } from '@/kits/rpg-engine';
import { allBeats, factKey, readPull, readScript, readSet, resolvePull } from './script';
import { NONE, scene, script } from './testkit';

const line = (text: string, id?: string): object => ({ k: 'line', who: 'narrator', text, ...(id ? { id } : {}) });
const authored = (x: object): SceneDef => ({ id: 's', title: 'A scene', regionId: 'pebble-harbor', kind: 'scene', ...x }) as unknown as SceneDef;

afterEach(() => vi.restoreAllMocks());

describe('readScript', () => {
  const sections = [{ id: 'start', beats: [line('One.'), { k: 'goto', to: 'end' }] }, { id: 'end', beats: [line('Two.')] }];

  it('reads sections, passages and a flat list with labels as the same script', () => {
    const one = readScript(authored({ sections }), NONE);
    const two = readScript(authored({ start: 'start', passages: { end: sections[1]!.beats, start: sections[0]!.beats } }), NONE);
    const three = readScript(authored({ beats: [line('One.'), { at: 'end', ...line('Two.') }] }), NONE);
    expect(two).toEqual(one);
    expect(three).toEqual(one);
    expect(one.start).toBe('start');
    expect(allBeats(one).map((b) => [b.id, b.ord])).toEqual([['start.0', 0], ['start.1', 1], ['end.0', 2]]);
  });

  it('reads the older speakers and the older ways to set a flag', () => {
    const s = script({ start: [{ k: 'line', who: 'narr', text: 'x' }, { k: 'line', who: 'p', text: 'y' }, { k: 'line', who: 'q', text: 'z' },
      { k: 'choice', lead: 'either', options: [{ id: 'a', label: 'A', set: [['f', 2]] }, { id: 'b', label: 'B', set: { g: 3 } }] }] });
    const [n, p, q, c] = allBeats(s);
    expect([n, p, q].map((b) => b?.k === 'line' && b.who)).toEqual(['narrator', 'hero-p', 'hero-q']);
    expect(c?.k === 'choice' && c.options.map((o) => o.set)).toEqual([[{ flag: 'f', n: 2 }], [{ flag: 'g', n: 3 }]]);
    expect(readSet(['plain', { flag: 'h' }, 4])).toEqual([{ flag: 'plain' }, { flag: 'h' }]);
  });

  it('skips a beat of an unknown kind with one warning, and keeps the places of the others', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = script({ start: [line('a'), { k: 'cartwheel' }, line('b')] });
    expect(allBeats(s).map((b) => b.id)).toEqual(['start.0', 'start.2']);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('gives a second beat of the same id its own', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const s = script({ start: [line('a', 'x'), line('b', 'x'), line('c', 'x')] });
    expect(allBeats(s).map((b) => b.id)).toEqual(['x', 'x~2', 'x~3']);
  });

  it('adds a separate festival after the tie-up, with its own section names', () => {
    const fest = authored({ id: 'fest', sections: [{ id: 'start', beats: [{ k: 'goto', to: 'end' }] }, { id: 'end', beats: [{ k: 'toast' }] }] });
    const s = readScript(authored({ sections }), NONE, fest);
    expect(s.order).toEqual(['start', 'end', 'f.start', 'f.end']);
    expect(s.festival).toBe('f.start');
    expect(s.sections['f.start']![0]).toMatchObject({ k: 'goto', to: 'f.end' });
  });

  it('splices in a scene that a goto names, once', () => {
    const other = authored({ id: 'other', sections: [{ id: 'one', beats: [{ k: 'goto', to: 'two' }] }, { id: 'two', beats: [line('There.')] }] });
    const lookup = { get: <T,>(_: string, id: string) => (id === 'other' ? (other as T) : undefined) };
    const s = readScript(scene({ start: [{ k: 'goto', to: 'other', if: [{ flag: 'x', op: 'set' }] }, { k: 'goto', to: 'other' }] }), lookup);
    expect(s.order).toEqual(['start', 'other', 'other.two']);
    expect(s.sections.other![0]).toMatchObject({ to: 'other.two' });
  });

  it('names the flags of another chapter by that chapter', () => {
    expect(factKey({ flag: 'x', op: 'set', chapterId: 'ch1' }, 'ch4')).toBe('ch1:x');
    expect(factKey({ flag: 'x', op: 'set', chapterId: 'ch4' }, 'ch4')).toBe('x');
  });
});

describe('readPull', () => {
  const def = (x: object): PullDef => ({ id: 'p', ends: ['Left', 'Right'], beats: 3, ...x }) as unknown as PullDef;
  const options = [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }];

  it('gives a plain pull a first, a middle and a last heave', () => {
    const m = readPull(def({}));
    expect(m.steps).toHaveLength(3);
    expect(new Set(m.steps.map((s) => s.heave)).size).toBe(3);
    expect([m.fixedSeats, m.steps.every((s) => s.asks[0].length + s.asks[1].length === 0)]).toEqual([false, true]);
    expect(readPull(def({ beats: 9 })).steps).toHaveLength(5);
  });

  it('puts a puzzle at the end it is asked of, with the clue for the other', () => {
    const m = readPull(def({ steps: [{ heave: 'H', puzzles: [{ clueTo: 0, clue: 'It is A.', askedOf: 1, prompt: 'Which?', options, right: 'a', wrong: { b: 'No.' } }] }] }));
    expect(m.steps[0]).toEqual({ heave: 'H', asks: [[], [{ prompt: 'Which?', clue: 'It is A.', options, rule: 'right', right: 'a', slip: { b: 'No.' } }]] });
    expect(m.fixedSeats).toBe(false);
  });

  it('reads the older spellings, whose ends belong to a seat', () => {
    const old = readPull(def({ steps: [{ prompt: 'Which?', options, rule: 'no-repeat', slip: 'Again?' }], outro: 'Done.', frayLine: 'Fray!' }));
    expect(old).toMatchObject({ fixedSeats: true, done: 'Done.', fray: 'Fray!' });
    expect(old.steps[0]!.asks.map((x) => x[0]?.rule)).toEqual(['no-repeat', 'no-repeat']);
    expect(readPull(def({ heaves: ['One', 'Two'] }))).toMatchObject({ fixedSeats: true, steps: [{ heave: 'One' }, { heave: 'Two' }] });
  });

  it('finds a pull on its snarl, and invents one rather than lose a tie-up', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const lookup = { get: () => undefined, all: (k: string) => (k === 'snarl' ? [{ pull: def({ title: 'Here' }) }] : []) };
    expect(resolvePull(lookup, 'p').title).toBe('Here');
    expect(resolvePull(lookup, 'gone').steps).toHaveLength(3);
    expect(warn).toHaveBeenCalledTimes(1);
  });
});
