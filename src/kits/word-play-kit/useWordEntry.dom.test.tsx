// @vitest-environment happy-dom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { createDictionary } from '@/kits/word-kit';
import type { CheckRules, Dictionary } from '@/kits/word-kit';
import type { WordEntryOptions } from './types';
import { useWordEntry } from './useWordEntry';
import type { WordEntry } from './useWordEntry';

const { recordFind, known } = vi.hoisted(() => ({
  recordFind: vi.fn(() => Promise.resolve({ first: true, confirmed: true })),
  known: new Set<string>(),
}));
vi.mock('@/kits/word-kit', async (original) => ({
  ...(await original<typeof import('@/kits/word-kit')>()),
  recordFind,
  isKnownFind: (word: string) => known.has(word),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let entry: WordEntry;
function Probe(p: { dict: Dictionary | null; rules: CheckRules; opts: WordEntryOptions }) {
  entry = useWordEntry(p.dict, p.rules, p.opts);
  return null;
}
const render = (dict: Dictionary | null, rules: CheckRules, opts: WordEntryOptions) => act(async () => root.render(<Probe dict={dict} rules={rules} opts={opts} />));

beforeEach(() => {
  recordFind.mockClear();
  known.clear();
  root = createRoot(document.createElement('div'));
});
afterEach(() => act(async () => root.unmount()));

it('types, rejects, accepts and records a deep find once', async () => {
  const dict = createDictionary({ scope: 'core', version: 'test', base: 'kelp\nqoph\ntide', common: 'kelp\ntide' });
  const onAccept = vi.fn();
  const onReject = vi.fn();
  const seen = new Set<string>();
  const opts: WordEntryOptions = { moduleId: 'word-demo', onAccept, onReject };
  await render(dict, { minLength: 3, maxLength: 5, seen }, opts);
  const first = entry;

  // Two keys inside one frame both count.
  await act(async () => {
    entry.type('T');
    entry.type('i');
    entry.type('7');
  });
  expect(entry.value).toBe('ti');
  await act(async () => void entry.submit());
  expect(entry.last).toMatchObject({ ok: false, reason: 'too-short' });
  expect(entry.shakeKey).toBe(1);
  expect(entry.value).toBe('ti');

  await act(async () => {
    entry.type('d');
    entry.type('e');
    entry.submit();
  });
  expect(entry.value).toBe('');
  expect(onAccept).toHaveBeenCalledWith(expect.objectContaining({ word: 'tide' }));
  expect(recordFind).not.toHaveBeenCalled();

  seen.add('tide');
  await act(async () => void entry.submitWord('tide'));
  expect(onReject).toHaveBeenLastCalledWith(expect.objectContaining({ reason: 'repeat' }));

  await act(async () => void entry.submitWord('qoph'));
  expect(recordFind).toHaveBeenCalledExactlyOnceWith('qoph', 'word-demo');
  known.add('qoph');
  await act(async () => void entry.submitWord('qoph'));
  expect(recordFind).toHaveBeenCalledTimes(1);

  expect(entry.submit).toBe(first.submit);
  expect(entry.type).toBe(first.type);
});

it('does not judge without a dictionary, caps typing, and follows new rules', async () => {
  await render(null, { minLength: 3 }, { moduleId: 'word-demo', maxLength: 4 });
  expect(entry.ready).toBe(false);
  await act(async () => [...'tides'].forEach((ch) => entry.type(ch)));
  expect(entry.value).toBe('tide');
  let result;
  await act(async () => {
    result = entry.submit();
  });
  expect(result).toMatchObject({ reason: 'not-ready' });
  expect(entry).toMatchObject({ value: 'tide', shakeKey: 0 });

  await render(createDictionary({ scope: 'core', version: 'test', base: 'kelp\ntide' }), { minLength: 5 }, { moduleId: 'word-demo', maxLength: 4 });
  await act(async () => void entry.submit());
  expect(entry.last).toMatchObject({ reason: 'too-short' });
  await act(async () => entry.clear());
  await act(async () => void entry.submit());
  expect(entry).toMatchObject({ value: '', shakeKey: 1 });
  expect(entry.last).toMatchObject({ reason: 'empty' });
});
