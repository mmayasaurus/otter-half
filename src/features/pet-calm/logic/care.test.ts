import { describe, expect, it } from 'vitest';
import type { RunCtx, RunEnd, ToolId } from '../types';
import { COUNT_AFTER, careFor, lengthWords, plainRefOf, runOfLeftover } from './care';

const ctx = (over: Partial<RunCtx> = {}): RunCtx => ({ lee: false, shareDefault: 'me', duo: false, paired: true, ...over });
/** A run of so many seconds, summed up the way the calm kit does. */
const run = (tool: ToolId, ref: string, sec: number, extra: RunEnd['extra'] = {}, countAfter = COUNT_AFTER[tool]): RunEnd => {
  const counted = sec >= countAfter;
  return { tool, ref, extra, summary: { counted, completed: false, minutes: counted ? Math.max(1, Math.round(sec / 60)) : 0 } };
};

describe('careFor: thresholds', () => {
  const rows: [string, (sec: number) => RunEnd, number, object][] = [
    ['breath', (s) => run('breath', 'even-tide', s), 30, { kind: 'breath', refId: 'even-tide', minutes: 1 }],
    ['sweep', (s) => run('sweep', 'sense-sweep', s, { traysFilled: 1 }), 30, { kind: 'grounding', refId: 'sense-sweep', minutes: 1 }],
    ['unknot', (s) => run('unknot', 'unknot-7', s, { stopsDone: 1 }), 30, { kind: 'release', refId: 'unknot-7', minutes: 1 }],
    ['listen', (s) => run('listen', 'swell', s, { scapeName: 'Swell' }), 60, { kind: 'sound', refId: 'swell', minutes: 1 }],
    ['tide', (s) => run('tide', 'tide', s), 30, { kind: 'reflection', refId: 'tide', minutes: 1 }],
    ['kind minute', (s) => run('pause', 'kind-minute', s, { stopsDone: 2 }), 30, { kind: 'kindness', refId: 'kind-minute', minutes: 1 }],
    ['paws up', (s) => run('pause', 'paws-up', s), 30, { kind: 'rest', refId: 'paws-up', minutes: 1 }],
    ['savour', (s) => run('pause', 'savour', s, {}, 20), 20, { kind: 'gratitude', refId: 'savour', minutes: 1 }],
  ];
  it.each(rows)('%s counts at its threshold and not one second under', (_name, make, at, want) => {
    expect(careFor(make(at), ctx())).toEqual({ source: 'pet-calm', share: 'me', ...want });
    expect(careFor(make(at - 1), ctx())).toBeNull();
  });
  it('needs a filled tray, a real stop, two kind steps', () => {
    expect(careFor(run('sweep', 'sense-sweep', 300, { traysFilled: 0 }), ctx())).toBeNull();
    expect(careFor(run('unknot', 'unknot-4', 30, { stopsDone: 0 }), ctx())).toBeNull();
    expect(careFor(run('pause', 'kind-minute', 60, { stopsDone: 1 }), ctx())).toBeNull();
    expect(careFor(run('pause', 'made-up', 60), ctx())).toBeNull();
  });
  it('counts a let-go at once, and always as one minute', () => {
    expect(careFor(run('tide', 'tide', 2, { hadText: true }), ctx())?.minutes).toBe(1);
    expect(careFor(run('tide', 'tide', 600), ctx())?.minutes).toBe(1);
  });
  it('keeps the real minutes of longer sessions', () => {
    expect(careFor(run('breath', 'even-tide', 300), ctx())?.minutes).toBe(5);
  });
});

describe('careFor: who sees it', () => {
  const breath = run('breath', 'even-tide', 180, { patternName: 'Even Tide', lengthLabel: '3 min' });
  it('labels at Full only', () => {
    expect(careFor(breath, ctx({ shareDefault: 'full' }))).toMatchObject({ share: 'full', label: 'Even Tide, 3 min' });
    expect(careFor(breath, ctx({ shareDefault: 'sky' }))).not.toHaveProperty('label');
    expect(careFor(breath, ctx())).not.toHaveProperty('label');
    const full = ctx({ shareDefault: 'full' });
    expect(careFor(run('sweep', 'sense-sweep', 60, { traysFilled: 5 }), full)?.label).toBe('Sense Sweep');
    expect(careFor(run('unknot', 'unknot-4', 60, { stopsDone: 4 }), full)?.label).toBe('Unknot');
    expect(careFor(run('listen', 'drizzle', 60, { scapeName: 'Drizzle on Kelp' }), full)?.label).toBe('Listening: Drizzle on Kelp');
  });
  it('is just me from the Lee, for the tide and when unpaired', () => {
    for (const [end, over] of [[breath, { lee: true }], [run('tide', 'tide', 60), {}], [breath, { paired: false }]] as const) {
      const input = careFor(end, ctx({ shareDefault: 'full', ...over }));
      expect(input?.share).toBe('me');
      expect(input).not.toHaveProperty('label');
    }
  });
  it('sets together only for two', () => {
    expect(careFor(breath, ctx({ duo: true }))?.together).toBe(true);
    expect(careFor(breath, ctx())).not.toHaveProperty('together');
  });
});

describe('careFor: care items', () => {
  const breath = run('breath', 'even-tide', 60, { patternName: 'Even Tide', lengthLabel: '1 min' });
  it('logs against the item that sent me here', () => {
    expect(careFor(breath, ctx({ item: 'abc' }))?.refId).toBe('abc');
    expect(plainRefOf(breath)).toBe('even-tide');
  });
  it('follows the item for who sees it', () => {
    expect(careFor(breath, ctx({ item: 'abc', itemShare: 'full' }))).toMatchObject({ share: 'full', label: 'Even Tide, 1 min' });
    expect(careFor(breath, ctx({ item: 'abc', itemShare: 'me', shareDefault: 'full' }))).toMatchObject({ share: 'me' });
  });
  it('lets go of a shown item in the Lee, so the session stays mine', () => {
    expect(careFor(breath, ctx({ item: 'abc', itemShare: 'full', lee: true }))).toMatchObject({ refId: 'even-tide', share: 'me' });
    expect(careFor(breath, ctx({ item: 'abc', lee: true }))).toMatchObject({ refId: 'even-tide', share: 'me' });
    expect(careFor(breath, ctx({ item: 'abc', itemShare: 'me', lee: true }))).toMatchObject({ refId: 'abc', share: 'me' });
  });
});

it('takes a recovered session at its active time', () => {
  const left = (tool: ToolId, ref: string, counted: boolean) =>
    careFor(runOfLeftover({ tool, ref, lee: true, duo: false }, { counted, minutes: counted ? 1 : 0, completed: false }), ctx({ lee: true, shareDefault: 'full' }));
  expect(left('sweep', 'sense-sweep', true)).toMatchObject({ kind: 'grounding', share: 'me' });
  expect(left('unknot', 'unknot-4', true)).toMatchObject({ kind: 'release', refId: 'unknot-4' });
  expect(left('breath', 'even-tide', false)).toBeNull();
});

it('names the planned length only when it was reached', () => {
  expect(lengthWords('5 min', { completed: true, minutes: 5 })).toBe('5 min');
  expect(lengthWords('5 min', { completed: false, minutes: 2 })).toBe('2 min');
});
