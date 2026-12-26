import { describe, expect, it } from 'vitest';
import { readAloud, readAloudText } from './readAloud';

describe('reading a card aloud', () => {
  it('has nothing to add to an open question', () => {
    expect(readAloud({ form: 'text' })).toBeNull();
    expect(readAloud({ form: 'finish' })).toBeNull();
  });
  it('lists the choices', () => {
    const one = readAloud({ form: 'pick-one', options: ['Tea', 'Toast', 'Both'] });
    expect(one).toEqual({ kind: 'list', options: ['Tea', 'Toast', 'Both'] });
    expect(readAloudText(one!)).toBe('Tea, Toast, Both.');
    const many = readAloud({ form: 'pick-many', options: ['A', 'B', 'C', 'D'] });
    expect(readAloudText(many!)).toBe('Pick up to three: A, B, C, D.');
  });
  it('puts two choices either side of an "or"', () => {
    expect(readAloudText(readAloud({ form: 'this-or-that', options: ['Loft', 'Cellar'] })!)).toBe('Loft, or Cellar.');
  });
  it('names both ends of a slider', () => {
    expect(readAloudText(readAloud({ form: 'slider', slider: { left: 'never', right: 'always' } })!)).toBe('From never to always.');
  });
  it('stays quiet when a card came without its choices', () => {
    for (const form of ['pick-one', 'pick-many', 'this-or-that', 'slider'] as const) expect(readAloud({ form })).toBeNull();
  });
});
