// @vitest-environment happy-dom
// The parts of the store that a browser run cannot reach on purpose: a care log that refuses, and what is kept then.
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getPref, setPref } from '@/core/prefs';
import type { CareResult } from '@/kits/pet-cove-kit';
import type { CareInput } from './types';

const logCare = vi.fn<(input: CareInput) => Promise<CareResult>>();
const items = vi.hoisted(() => ({ list: [] as unknown[] }));
const share = vi.hoisted(() => ({ level: 'full' }));
vi.mock('@/kits/pet-cove-kit', () => {
  class CoveError extends Error {
    code: string;
    constructor(code: string) {
      super(code);
      this.code = code;
    }
  }
  return { CoveError, logCare: (input: CareInput) => logCare(input), useCareItems: () => items.list, useShareDefault: () => [share.level, vi.fn()] };
});
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<object>()),
  useMe: () => ({ id: 'me', name: 'Me' }),
  usePartner: () => ({ id: 'them', name: 'Them' }),
}));

const { CoveError } = await import('@/kits/pet-cove-kit');
const { drainOutbox, useRunner } = await import('./store');
type Runner = ReturnType<typeof useRunner>;

const OUTBOX = 'pet-calm.outbox';
const outbox = () => getPref<{ tryId: string; input: { refId: string } }[]>(OUTBOX, []);
const failure = (code: string) => new (CoveError as unknown as new (code: string) => Error)(code);
let ids = 0;
const accept = (input: CareInput) => Promise.resolve({ entry: { id: `e${++ids}`, ...input }, undoUntil: 0 } as unknown as CareResult);
const settle = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

function mountRunner(query: Record<string, string> = {}): Runner {
  let runner: Runner | undefined;
  function Probe() {
    runner = useRunner(query);
    return null;
  }
  act(() => createRoot(document.createElement('div')).render(<Probe />));
  if (!runner) throw new Error('the probe did not render');
  return runner;
}
const minute = { tool: 'breath', ref: 'even-tide', summary: { counted: true, minutes: 1, completed: true } } as const;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  logCare.mockReset().mockImplementation(accept);
  items.list = [];
  share.level = 'full';
  setPref(OUTBOX, []);
  setPref('pet-calm.recents', []);
});

describe('finishing', () => {
  it('logs once per session, and again after a new one began', async () => {
    const runner = mountRunner();
    runner.begin('pet-calm.breath', { tool: 'breath', ref: 'even-tide' });
    expect(getPref('pet-calm.cpmeta.pet-calm.breath', null)).toMatchObject({ tool: 'breath', lee: false });
    expect(runner.finish(minute, { variant: { seconds: 60 }, stay: true })).toBe(true);
    expect(runner.finish(minute, { variant: { seconds: 60 }, stay: true })).toBe(false);
    await settle();
    expect(logCare).toHaveBeenCalledTimes(1);
    expect(getPref('pet-calm.cpmeta.pet-calm.breath', null)).toBeNull();
    expect(getPref('pet-calm.recents', [])).toMatchObject([{ entry: 'even-tide', variant: { seconds: 60 } }]);
    runner.begin('pet-calm.breath', { tool: 'breath', ref: 'even-tide' });
    runner.finish(minute, { variant: {}, stay: true });
    await settle();
    expect(logCare).toHaveBeenCalledTimes(2);
  });

  it('writes nothing at all for a session that does not count', async () => {
    const runner = mountRunner();
    expect(runner.finish({ ...minute, summary: { counted: false, minutes: 0, completed: false } }, { variant: {}, stay: true })).toBe(false);
    await settle();
    expect(logCare).not.toHaveBeenCalled();
    expect(getPref('pet-calm.recents', [])).toEqual([]);
  });

  it('logs a session of a goal that is already done today under its plain name', async () => {
    logCare.mockImplementationOnce(() => Promise.reject(failure('done-for-today')));
    mountRunner({ item: 'goal1' }).finish(minute, { variant: {}, stay: true });
    await settle();
    expect(logCare.mock.calls.map(([input]) => input.refId)).toEqual(['goal1', 'even-tide']);
    expect(outbox()).toEqual([]);
  });

  it('shows that session to whoever sees my calm time, not to whoever sees the goal', async () => {
    share.level = 'me';
    items.list = [{ id: 'goal1', owner: 'me', mode: 'mine-flagged', share: 'full' }];
    logCare.mockImplementationOnce(() => Promise.reject(failure('done-for-today')));
    mountRunner({ item: 'goal1' }).finish(minute, { variant: {}, stay: true });
    await settle();
    expect(logCare.mock.calls.map(([input]) => [input.refId, input.share])).toEqual([['goal1', 'full'], ['even-tide', 'me']]);
    expect(logCare.mock.calls[1][0].label).toBeUndefined();
  });

  it('keeps a sheltered session private even when its goal is shown to my partner', async () => {
    items.list = [{ id: 'goal1', owner: 'me', mode: 'mine-flagged', share: 'full' }];
    mountRunner({ item: 'goal1', lee: '1' }).finish(minute, { variant: {}, stay: true });
    await settle();
    expect(logCare.mock.calls[0][0]).toMatchObject({ refId: 'even-tide', share: 'me' });
    expect(logCare.mock.calls[0][0].label).toBeUndefined();
  });

  it('drops what the log calls invalid instead of trying for ever', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    logCare.mockImplementationOnce(() => Promise.reject(failure('invalid')));
    mountRunner().finish(minute, { variant: {}, stay: true });
    await settle();
    expect(outbox()).toEqual([]);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
  });
});

describe('the outbox', () => {
  const refuse = async (ref: 'even-tide' | 'long-ebb') => {
    logCare.mockImplementationOnce(() => Promise.reject(new Error('no storage')));
    mountRunner().finish({ ...minute, ref }, { variant: {}, stay: true });
    await settle();
  };

  it('keeps a refused session and sends it exactly once, oldest first', async () => {
    await refuse('even-tide');
    await refuse('long-ebb');
    expect(outbox().map((r) => r.input.refId)).toEqual(['even-tide', 'long-ebb']);
    logCare.mockClear();
    await act(async () => { await Promise.all([drainOutbox(), drainOutbox()]); });
    expect(logCare.mock.calls.map(([input]) => input.refId)).toEqual(['even-tide', 'long-ebb']);
    expect(outbox()).toEqual([]);
  });

  it('takes a record out before sending it, and puts it back when it is refused again', async () => {
    await refuse('even-tide');
    await refuse('long-ebb');
    const before = outbox();
    logCare.mockClear().mockImplementationOnce(() => {
      expect(outbox().map((r) => r.input.refId)).toEqual(['long-ebb']);
      return Promise.reject(new Error('still nothing'));
    });
    await act(() => drainOutbox());
    expect(logCare).toHaveBeenCalledTimes(1);
    expect(outbox()).toEqual(before);
  });
});
