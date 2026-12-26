import { describe, expect, it } from 'vitest';
import { barPrimary, barSecondary, barStatus, onlyMineIn } from './bars';
import type { BarInput } from './bars';

const base: BarInput = {
  phase: 'play', mode: 'partner', hold: 'none', toMove: 0, me: 0, commitNo: 4, mineIn: false, otherName: 'Sam', partnerHere: false,
  resultShort: 'Went to Sam', proposal: 'none', canUndo: 'no', asking: false, chip: false, revealed: false, sending: false, slow: false,
};
const waiting: Partial<BarInput> = { phase: 'waiting', toMove: 1 };

describe('status, one test per row', () => {
  it.each<[string, Partial<BarInput>, string]>([
    ['loading', { phase: 'loading' }, ''],
    ['offline hold', { hold: 'offline', proposal: 'preview' }, 'Waiting for signal'],
    ['committing', { hold: 'committing' }, 'Playing…'],
    ['shelved', { phase: 'shelved' }, 'On the Back Shelf'],
    ['shelved under a held move', { phase: 'shelved', hold: 'offline', proposal: 'preview' }, 'On the Back Shelf'],
    ['over', { phase: 'over', toMove: null }, 'Went to Sam'],
    ['a proposal', { proposal: 'preview' }, 'Happy with that?'],
    ['both', { toMove: 'both' }, "Your go. Sam's setting up too."],
    ["both, the game's words", { toMove: 'both', layout: { bothStatus: 'Pick six. {name} is picking too.' } }, 'Pick six. Sam is picking too.'],
    ['my go', {}, 'Your go'],
    ["the Tide, the game's words", { ...waiting, tideSeat: 1, botLevel: 'surge', lines: { thinking: { ripple: ['a'], swell: ['b'], surge: ['c', 'd'] }, hint: [] } }, 'c'],
    ['mine is in', { ...waiting, mineIn: true }, "Yours is in. Sam's is still to come."],
    ['team', { ...waiting, mode: 'team' }, "Sam's go for the two of you"],
    ['partner here', { ...waiting, partnerHere: true }, "Sam's go · Sam's here"],
    ['partner away', waiting, "Sam's go. We'll let you know when it's yours."],
  ])('%s', (_name, over, want) => {
    expect(barStatus({ ...base, ...over })).toBe(want);
  });
  it('the Tide without words of its own', () => {
    expect(barStatus({ ...base, ...waiting, tideSeat: 1, commitNo: 3 })).toMatch(/Tide/);
  });
});

describe('primary', () => {
  it.each<[string, Partial<BarInput>, unknown]>([
    ['nothing without a proposal', {}, null],
    ['preview', { proposal: 'preview' }, { id: 'play', label: 'Play' }],
    ['explicit', { proposal: 'explicit' }, { id: 'play', label: 'Play', note: "Can't be taken back" }],
    ['multi-step at rest', { layout: { multiStep: true } }, { id: 'play', label: 'End turn', disabled: true }],
    ['multi-step ready', { layout: { multiStep: true }, proposal: 'preview' }, { id: 'play', label: 'End turn' }],
    ['own label', { customLabel: 'Roll', proposal: 'explicit' }, { id: 'play', label: 'Roll', note: "Can't be taken back" }],
    ['own label at rest', { customLabel: 'Roll' }, { id: 'play', label: 'Roll', disabled: true }],
    ['offline', { hold: 'offline', proposal: 'preview' }, { id: 'retry', label: 'Try again' }],
    ['shelved', { phase: 'shelved' }, { id: 'unshelve', label: 'Bring it back' }],
    ['over', { phase: 'over' }, { id: 'result', label: 'See the result' }],
    ['waiting', waiting, null],
    ['sent from the bar, slowly', { hold: 'committing', sending: true, slow: true }, { id: 'play', label: 'Play', disabled: true, loading: true }],
    ['sent with a tap', { hold: 'committing' }, null],
  ])('%s', (_name, over, want) => {
    expect(barPrimary({ ...base, ...over })).toEqual(want);
  });
});

describe('the undo ladder', () => {
  it.each<[string, Partial<BarInput>, string | null]>([
    ['a proposal is cancelled', { proposal: 'preview', canUndo: 'ask' }, 'cancel'],
    ['a held move too', { hold: 'offline' }, 'cancel'],
    ['nothing while committing', { hold: 'committing', canUndo: 'live' }, null],
    ['live after a tap', { ...waiting, canUndo: 'live', chip: true }, 'chip'],
    ['live after a preview', { ...waiting, canUndo: 'live' }, 'undo'],
    ['not seen yet', { ...waiting, canUndo: 'free' }, 'undo'],
    ['seen', { ...waiting, canUndo: 'ask' }, 'ask'],
    ['asked already', { ...waiting, canUndo: 'ask', asking: true }, null],
    ['it showed something', { ...waiting, revealed: true }, 'none'],
    ['too late', waiting, null],
    ['over', { phase: 'over', canUndo: 'ask' }, null],
    ['put away under a lined-up move', { phase: 'shelved', proposal: 'preview' }, null],
  ])('%s', (_name, over, want) => {
    expect(barSecondary({ ...base, ...over })?.id ?? null).toBe(want);
  });
});

describe('is mine the only half in?', () => {
  const tapped = { both: true, from: 0 };
  it.each<[string, Parameters<typeof onlyMineIn>, boolean]>([
    ['on its way', [tapped, 0, false], true],
    ['shown before the server has it', [tapped, 1, false], true],
    ['in, and first', [{ ...tapped, n: 1 }, 1, false], true],
    ['the other one followed', [{ ...tapped, n: 1 }, 2, false], false],
    ['the other one got there in the same second', [{ ...tapped, n: 2 }, 2, false], false],
    ['both seen before my answer came', [tapped, 2, false], false],
    ['later in the match', [{ both: true, from: 6, n: 7 }, 7, false], true],
    ['my go again', [{ ...tapped, n: 1 }, 1, true], false],
    ['an ordinary turn', [{ both: false, from: 0, n: 1 }, 1, false], false],
    ['nothing played', [null, 1, false], false],
  ])('%s', (_name, args, want) => {
    expect(onlyMineIn(...args)).toBe(want);
  });
});
