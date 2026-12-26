// @vitest-environment happy-dom
// The three bite screens played by hand, without a server: what is typed and tapped must reach the run.
import { act, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { loadTestDictionary } from '@/kits/word-kit/testing';

// The stand-in browser starts animations but cannot cancel them: without `animate`, motion runs its own.
vi.hoisted(() => {
  delete (Element.prototype as { animate?: unknown }).animate;
});
vi.setConfig({ testTimeout: 40_000 });
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<object>()),
  useMe: () => ({ id: 'me', name: 'Robin', color: '#345', otter: null, joinedAt: 1 }),
}));
// The how-to opens by itself on a first visit and would cover the keyboard.
vi.mock('@/kits/word-play-kit', async (original) => ({
  ...(await original<object>()),
  useHowTo: () => ({ open: false, show: () => undefined, hide: () => undefined }),
}));

import type { BiteRoom } from './BiteFrame';
import { CodeBite } from './CodeBite';
import { StonesBite } from './StonesBite';
import { TangleBite } from './TangleBite';
import type { Bite, BiteProgress, OpenTable } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const dict = loadTestDictionary();
const table: OpenTable = {
  code: { len: 5, answer: 'marsh' },
  tangle: { letters: 'ntralen', answer: 'lantern', lockIndex: 3 },
  stones: { start: 'salt', target: 'mist', par: 3, commonPath: ['malt', 'mast', 'mist'] },
};
let root: Root | null = null;
let host: HTMLElement;
let runs: BiteProgress = {};

function Play<B extends Bite>({ bite, Screen }: { bite: B; Screen: (p: { room: BiteRoom<B> }) => ReactElement }): ReactElement {
  const [run, setRun] = useState(runs[bite]);
  runs = { ...runs, [bite]: run };
  return (
    <Screen
      room={{
        mode: 'practice', when: 'Practice', tableKey: 'practice-0', table, dict, run,
        update: (change) => setRun((before) => change(before)), onBack: () => undefined, onward: [{ label: 'Done', onPress: () => undefined }],
      }}
    />
  );
}
async function open<B extends Bite>(bite: B, Screen: (p: { room: BiteRoom<B> }) => ReactElement, before: BiteProgress = {}): Promise<void> {
  runs = before;
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
  await act(async () => root!.render(<Play bite={bite} Screen={Screen} />));
}
const wait = (ms: number): Promise<void> => act(async () => new Promise((r) => setTimeout(r, ms)));
const press = (label: string | RegExp): Promise<void> =>
  act(async () => {
    const all = [...document.querySelectorAll('button')].filter((b) => !b.disabled);
    const name = (b: HTMLButtonElement) => b.getAttribute('aria-label') ?? b.textContent ?? '';
    const found = all.find((b) => (typeof label === 'string' ? name(b) === label : label.test(name(b))));
    if (!found) throw new Error(`no button ${label}; there are: ${all.map(name).join(' | ')}`);
    found.click();
  });
const key = (name: string): Promise<void> => act(async () => void window.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })));
const type = async (word: string): Promise<void> => {
  for (const name of [...word, 'Enter']) await key(name);
};

beforeAll(() => {
  window.matchMedia = ((media: string) => ({ media, matches: media.includes('reduce'), addEventListener: () => undefined, removeEventListener: () => undefined })) as never;
  Element.prototype.scrollIntoView ??= () => undefined;
});
afterEach(async () => {
  await act(async () => root?.unmount());
  host.remove();
});

describe('Code', () => {
  it('loses no letter typed while the marks of the last guess are still washing in', async () => {
    await open('code', CodeBite);
    for (const word of ['stone', 'sassy', 'marsh']) await type(word);
    expect(runs.code).toMatchObject({ guesses: ['stone', 'sassy', 'marsh'], solved: true });
  });
  it('uses a row for a real word only, and ends on the answer', async () => {
    await open('code', CodeBite);
    await type('zzzzz');
    expect(runs.code).toBeUndefined();
    for (let i = 0; i < 5; i++) await key('Backspace');
    await type('sassy');
    expect(runs.code?.guesses).toEqual(['sassy']);
    await wait(1000);
    expect(host.querySelector('[aria-live="polite"]')).toBeTruthy();
    expect(host.textContent).toContain('S gone, A anchored, S gone, S anchored, Y gone');
    await type('marsh');
    expect(runs.code).toMatchObject({ guesses: ['sassy', 'marsh'], solved: true });
    await wait(1100);
    expect(host.querySelector('[aria-label="3 of 3 drops"]')).toBeTruthy();
    expect(host.textContent).toContain('Done');
  });
});

describe('Tangle', () => {
  it('checks by itself when the row is full, and counts a wrong order as a try', async () => {
    await open('tangle', TangleBite);
    await press('Start');
    expect(runs.tangle).toMatchObject({ calm: false, tries: 0 });
    for (const ch of 'NTRALEN') await press(`letter ${ch}`);
    await wait(320);
    expect(runs.tangle?.tries).toBe(1);
    expect(runs.tangle?.endedAt).toBeUndefined();
    await wait(300);
    expect(runs.tangle?.tries).toBe(1);
    await press('Clear');
    await press(/^First letter nudge/);
    expect(runs.tangle?.nudges).toEqual(['first']);
    for (const ch of 'ANTERN') await press(`letter ${ch}`);
    await wait(320);
    expect(runs.tangle).toMatchObject({ solved: true, nudges: ['first'], tries: 1 });
    await wait(1100);
    expect(host.querySelector('[aria-label="3 of 3 drops"]')).toBeTruthy();
  });
});

describe('Stones', () => {
  it('needs a picked letter, lays, lifts, borrows the otter and crosses', async () => {
    await open('stones', StonesBite);
    await type('m');
    expect(runs.stones).toBeUndefined();
    await press('letter 1, S');
    await type('m');
    expect(runs.stones?.path).toEqual(['malt']);
    await press('Lift');
    expect(runs.stones).toMatchObject({ path: [], laid: ['malt'], lifts: 1 });
    await press(/^Otter's stone/);
    expect(runs.stones?.otter).toBe(true);
    expect(runs.stones?.laid).toHaveLength(2);
    await press('Lift');
    await press('letter 1, S');
    await type('m');
    await press('letter 3, L');
    await type('s');
    await press('letter 2, A');
    await type('i');
    expect(runs.stones).toMatchObject({ path: ['malt', 'mast', 'mist'], solved: true });
    await wait(1200);
    expect(host.querySelector('[aria-label="2 of 3 drops"]')).toBeTruthy();
  });
  it('lays the stone on Enter while the picked tile still has the focus', async () => {
    await open('stones', StonesBite);
    await press('letter 1, S');
    await key('m');
    const tile = [...document.querySelectorAll('button')].find((b) => b.getAttribute('aria-label') === 'letter 1, M, selected')!;
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    await act(async () => void tile.dispatchEvent(enter));
    expect(enter.defaultPrevented).toBe(true);
    expect(runs.stones?.path).toEqual(['malt']);
  });
  it('opens a finished bite read-only', async () => {
    await open('stones', StonesBite, { stones: { startedAt: 1, path: [], laid: [], lifts: 0, otter: false, endedAt: 2, solved: false } });
    expect(host.textContent).toContain('mast');
    expect(host.querySelector('[aria-label="0 of 3 drops"]')).toBeTruthy();
  });
});
