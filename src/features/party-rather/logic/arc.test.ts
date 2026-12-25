import { describe, expect, it } from 'vitest';
import type { Dealt } from '@/kits/party-deck-kit';
import { arrangeArc, buildSteps, toneOf } from './arc';
import type { Dilemma } from './types';

interface C { id: string; depth: number; bottle: boolean }
const c = (id: string, depth: number, bottle = false): C => ({ id, depth, bottle });
const run = (cards: C[]): string => arrangeArc(cards, (x) => x).map((x) => x.id).join('');

describe('arrangeArc', () => {
  it('leaves one or two cards alone', () => {
    expect(run([c('a', 3)])).toBe('a');
    expect(run([c('a', 3), c('b', 1)])).toBe('ab');
    expect(run([])).toBe('');
  });
  it('puts the deepest in the middle and is stable', () => {
    expect(run([c('a', 3), c('b', 1), c('c', 2)])).toBe('bac');
    // sorted: b d f a g c e → s0 s2 s4 s6 s5 s3 s1
    expect(run([c('a', 2), c('b', 1), c('c', 3), c('d', 1), c('e', 3), c('f', 1), c('g', 2)])).toBe('bfgecad');
  });
  it('never opens or closes with a bottle', () => {
    const bottles = [c('A', 2, true), c('B', 2, true)];
    for (const plain of [[c('x', 3), c('y', 3)], [c('x', 3), c('y', 3), c('z', 3)], [c('x', 1), c('y', 3), c('z', 3), c('w', 2), c('v', 3)]]) {
      const out = run([...bottles, ...plain]);
      expect(out).toMatch(/^[a-z].*[a-z]$/);
      expect([...out].sort()).toEqual([...bottles, ...plain].map((p) => p.id).sort());
    }
  });
});

describe('buildSteps', () => {
  const card = (id: string, depth: 1 | 2, extra: object = {}) => ({ id, depth, heat: 0 as const, a: `${id} a`, b: `${id} b`, ...extra });
  it('snapshots the text and drops what is not a dilemma', () => {
    const dealt: Dealt<Dilemma>[] = [
      { id: 'rth-0100', source: 'pack', card: card('rth-0100', 1, { lead: 'Lead', followUps: ['Ask?'], topics: ['work'] }) },
      { id: 'btl_1', source: 'custom', card: card('btl_1', 2), authorId: 'm1' },
      { id: 'rth-0200', source: 'pack', card: card('rth-0200', 2) },
      { id: 'gone', source: 'resting' },
      { id: 'wild-0001', source: 'wildcard', card: { id: 'wild-0001', depth: 1, heat: 0, text: 'x', act: 'say' } },
    ];
    const steps = buildSteps(dealt);
    expect(steps).toHaveLength(3);
    expect(steps.find((s) => s.cardId === 'rth-0100')).toEqual({
      cardId: 'rth-0100', source: 'pack', a: 'rth-0100 a', b: 'rth-0100 b', depth: 1, lead: 'Lead', topics: ['work'], pack: 'cozy', followUp: 'Ask?',
    });
    expect(steps[1]).toMatchObject({ source: 'custom', authorId: 'm1', depth: 2 });
    expect(steps[1]).not.toHaveProperty('pack');
  });
  it('knows the pack from the number', () => {
    expect(['rth-0001', 'rth-0090', 'rth-0091', 'rth-0165', 'rth-0166', 'rth-0225', 'rth-0226', 'rth-0300'].map(toneOf))
      .toEqual(['silly', 'silly', 'cozy', 'cozy', 'thorny', 'thorny', 'whatif', 'whatif']);
    expect([toneOf('btl_x'), toneOf('rth-0000'), toneOf('rth-0301')]).toEqual([undefined, undefined, undefined]);
  });
});
