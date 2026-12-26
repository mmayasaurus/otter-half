// @vitest-environment happy-dom
// The states of the shed that no scenario reaches: no plans, no content, no Tender, a signal lost, a pile that got stuck.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { Lodge } from './lodge';
import { CeremonyHost } from './Ceremony';
import { Shed } from './Shed';
import { StationSheet } from './StationSheet';

const LEVELS = { 'workbench': 1, 'galley': 1, 'chart-table': 1, 'glasshouse': 1, 'bunkroom': 1, 'hearth': 1 };
const ready = { status: 'ready', retry: vi.fn() };
const base = {
  campaign: { seed: 's', linesTied: ['ch0'], chapterId: 'ch0' }, party: { partnerHere: false }, meId: 'a', at: 0, online: true, index: { get: () => undefined, all: () => [] },
  core: ready, packs: ready, levels: LEVELS, stations: null, plaques: [], timers: [], rows: [], unread: [], flags: {}, lodgers: [], seats: [], pick: null,
  hero: () => undefined, nameOf: () => 'Fern', mine: { shells: 100 }, builtNews: false, seen: undefined, mark: vi.fn(), settle: vi.fn(async () => undefined), put: vi.fn(), claim: vi.fn(),
};
let lodge: Lodge;
vi.mock('./lodge', () => ({ useLodge: () => lodge, backLine: () => '' }));

let root: Root;
let box: HTMLElement;
const show = async (ui: ReactNode, more: Record<string, unknown> = {}): Promise<string> => {
  lodge = { ...base, ...more } as unknown as Lodge;
  await act(async () => root.render(ui));
  return document.body.textContent ?? '';
};
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => { await act(async () => root.unmount()); box.remove(); vi.useRealTimers(); });

it('opens without station plans and stays read-only', async () => {
  const text = await show(<Shed />);
  expect(text).toContain('The lumber order is not in yet.');
  expect(text).toContain('Make your Tender');
  expect(await show(<StationSheet id="hearth" />)).toContain('Level 1 of 5');
  expect(document.body.textContent).not.toContain('Put it in');
});
it('keeps the scene when content cannot be read', async () => {
  const text = await show(<Shed />, { index: null, core: { status: 'missing', reason: 'offline', retry: vi.fn() } });
  expect(document.querySelector('[role="group"][aria-label*="Workbench"]')).not.toBeNull();
  expect(text).not.toContain('At the door');
});
it('says one calm line without a signal', async () => {
  expect(await show(<Shed />, { online: false })).toContain('No signal at the harbor. Everything is where you left it.');
});
it('offers to set a full pile in place, after a moment', async () => {
  vi.useFakeTimers();
  const next = { level: 2, gives: 'x', rows: [{ id: 'shells', need: 60, have: 60, left: 0 }], pct: 100, stuck: true };
  const stations = [{ id: 'hearth', name: 'Hearth', desc: '', level: 1, gives: 'y', next }];
  expect(await show(<StationSheet id="hearth" />, { stations })).toContain('Somebody is fetching a mallet.');
  await act(async () => { vi.advanceTimersByTime(3100); });
  const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Set it in place');
  await act(async () => button?.click());
  expect(base.settle).toHaveBeenCalledWith('hearth', 2);
});
it('introduces a new lodger once, however often it renders before the mark lands', async () => {
  const sock = { chapterId: 'ch0', index: 3, id: 'odd-sock', name: 'Odd Sock', blurb: '', art: 'odd-sock', warmth: 0 };
  const more = { lodgers: [sock], seats: [sock], seen: { v: 1, levels: {}, dockets: {}, lodgers: {} } };
  await show(<Shed />, more);
  await show(<Shed />, { ...more, at: 1 });
  const text = await show(<Shed />, { ...more, at: 2 });
  expect(text.split('Odd Sock has taken the bunk by the window.')).toHaveLength(2);
  expect(text).toContain('That is another mug. I have a system.');
});
it('takes a ceremony down again when it turns out to be watched', async () => {
  const levels = { ...LEVELS, workbench: 2 };
  const seen = (workbench: number) => ({ v: 1, levels: { ...LEVELS, workbench }, dockets: {}, lodgers: {} });
  await show(<CeremonyHost />, { levels, seen: seen(1) });
  expect(document.querySelector('[data-testid="ceremony"]')).not.toBeNull();
  await show(<CeremonyHost />, { levels, seen: seen(2) });
  expect(document.querySelector('[data-testid="ceremony"]')).toBeNull();
});
