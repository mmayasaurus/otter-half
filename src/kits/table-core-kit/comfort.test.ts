import { describe, expect, it } from 'vitest';
import { DEFAULT_COMFORT, confirmPolicy, resolveComfort } from './comfort.logic';

const auto = DEFAULT_COMFORT;
const always = { ...auto, confirm: 'always' as const };
const never = { ...auto, confirm: 'never' as const };
const plain = { reveals: false, multiStep: false };

describe('confirmPolicy, row by row', () => {
  it.each([
    ['reveals', { live: true, reveals: true, multiStep: true, comfort: never }, 'explicit'],
    ['several steps', { live: true, reveals: false, multiStep: true, comfort: never }, 'preview'],
    ['always', { ...plain, live: true, comfort: always }, 'preview'],
    ['never, live', { ...plain, live: true, cellPx: 20, comfort: never }, 'instant-undo'],
    ['never, apart', { ...plain, live: false, cellPx: 20, comfort: never }, 'instant'],
    ['small cells', { ...plain, live: true, cellPx: 35, comfort: auto }, 'preview'],
    ['live', { ...plain, live: true, cellPx: 36, comfort: auto }, 'instant-undo'],
    ['apart', { ...plain, live: false, comfort: auto }, 'preview'],
  ] as const)('%s', (_name, input, want) => expect(confirmPolicy(input)).toBe(want));
});

describe('resolveComfort', () => {
  it('fills in and repairs', () => {
    expect(resolveComfort(undefined)).toEqual(DEFAULT_COMFORT);
    expect(resolveComfort({ speed: 'off', drag: false, confirm: 'maybe', leftHanded: 'x', cardBack: 'waves', other: 1 })).toEqual({
      ...DEFAULT_COMFORT, speed: 'off', drag: false, cardBack: 'waves',
    });
  });
});
