// @vitest-environment happy-dom
import { act, createElement, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FakeServer } from './fixtures/fakePort';
import type { FakePhone } from './fixtures/fakePort';
import { ROBIN, SAM, T0 } from './fixtures/match';
import { pebbles } from './fixtures/pebbles';
import { createTableMatch, useComfort, useOurRules, useSoloSession, useSoloSummary, useTableMatches, useTableSession, useTabletopSession } from './index';
import { setPortForTests } from './port';
import type { BotChooser, RuleSpec } from './types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let server: FakeServer;
let sam: FakePhone;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers({ now: T0 });
  server = new FakeServer();
  sam = server.phone(SAM);
  setPortForTests(sam);
  root = createRoot(document.createElement('div'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  setPortForTests(null);
  vi.useRealTimers();
});

const settle = (ms = 50): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

/** Runs a hook under StrictMode and keeps its latest value. */
async function render<T>(use: () => T): Promise<{ now: T; renders: number }> {
  const out = { now: undefined as T, renders: 0 };
  const Probe = (): null => {
    out.now = use();
    out.renders += 1;
    return null;
  };
  await act(async () => root.render(createElement(StrictMode, null, createElement(Probe))));
  await settle();
  return out;
}

const NO_OPTIONS = {};

describe('the hooks', () => {
  it('follow a match without rendering in a loop, even with new options every time', async () => {
    const made = createTableMatch(pebbles, { mode: 'partner', rules: { pile: 9 }, first: 0 });
    await settle();
    const { matchId } = await made;
    const s = await render(() => useTableSession(pebbles, matchId, { feats: () => [] }));
    expect(s.now).toMatchObject({ phase: 'active', myTurn: true });
    const before = s.renders;
    await settle(5000);
    expect(s.renders).toBe(before);
    let played: unknown;
    await act(async () => void s.now.play({ take: 2 }).then((r) => (played = r)));
    await settle();
    expect(played).toMatchObject({ ok: true });
    expect(s.now).toMatchObject({ commitNo: 1, view: { pile: 7 } });
  });
  it('list matches', async () => {
    const list = await render(() => useTableMatches({ game: 'table-four-in-a-row' }));
    expect(list.now).toEqual({ matches: [], loading: false });
    let matchId = '';
    await act(async () => void createTableMatch(pebbles, { mode: 'partner', rules: { pile: 9 }, first: 1 }).then((m) => (matchId = m.matchId)));
    await settle();
    expect(list.now.matches).toMatchObject([{ matchId, myTurn: false, awaiting: [ROBIN], status: 'active' }]);
  });
  it('practise', async () => {
    const bot: BotChooser<any, any> = () => Promise.resolve({ take: 1 });
    const s = await render(() => useSoloSession(pebbles, 'a', { bot }));
    expect(s.now.empty).toBe(true);
    await act(async () => s.now.restart({ mode: 'solo', rules: { pile: 9 }, first: 0 }));
    await act(async () => void (await s.now.play({ take: 1 })));
    await settle(500);
    expect(s.now).toMatchObject({ commitNo: 2, myTurn: true });
    const summary = await render(() => useSoloSummary('table-four-in-a-row', 'a'));
    expect(summary.now).toMatchObject({ loading: false, empty: false, finished: false, commitNo: 2 });
    const none = await render(() => useSoloSummary('table-four-in-a-row', 'b'));
    expect(none.now).toMatchObject({ empty: true, commitNo: 0 });
  });
  it('settle and tidy from a list that was open before the connection was', async () => {
    const outcome = { kind: 'win', winner: 0, reason: 'x' };
    const record = {
      matchId: 'm', game: 'table-reversi', mode: 'partner', finishedAt: T0, outcome, seats: [SAM, ROBIN], firstSeat: 0, commits: 20,
      feats: [], tags: {}, rewarded: true, weight: 2, featsDone: true,
    };
    server.broadcast(server.apply([{ op: 'set', coll: 'table-core-kit.results', id: 'm', data: record }], ROBIN)!);
    sam.setLine('opening');
    await render(() => useTableMatches());
    await settle(500);
    expect(server.grants.size).toBe(0);
    await act(async () => sam.setLine('open'));
    await settle(500);
    expect(server.grants.has(`table:m:shells:${SAM}`)).toBe(true);
  });
  it('show a comfort change at once while offline and keep keys they do not know', async () => {
    server.broadcast(server.apply([{ op: 'set', coll: 'table-core-kit.comfort', id: SAM, data: { speed: 2, futureKey: 'kept' } }], SAM)!);
    await settle();
    const s = await render(() => useComfort());
    expect(s.now[0]).toMatchObject({ speed: 2, drag: true });
    sam.setOnline(false);
    await act(async () => s.now[1]({ leftHanded: true }));
    expect(s.now[0]).toMatchObject({ leftHanded: true, speed: 2 });
    sam.setOnline(true);
    await settle();
    expect(server.doc('table-core-kit.comfort', SAM)).toMatchObject({ futureKey: 'kept', leftHanded: true, speed: 2 });
  });
  it('share Our Rules, repaired and trimmed', async () => {
    type Rules = { pile: number; gentle: boolean };
    const specs: RuleSpec<Rules>[] = [
      { key: 'pile', kind: 'choice', label: 'Pile', help: 'x', default: 10, options: [{ value: 10, label: '10' }, { value: 20, label: '20' }] },
      { key: 'gentle', kind: 'toggle', label: 'Gentle', help: 'x', default: false },
    ];
    const s = await render(() => useOurRules('table-chess', specs));
    expect(s.now).toMatchObject({ saved: false, rules: { pile: 10, gentle: false } });
    await act(async () => void s.now.save({ pile: 20, gentle: 3 } as never, `  ${'Rainy Sunday rules '.repeat(3)}`));
    await settle();
    expect(s.now).toMatchObject({ saved: true, updatedBy: SAM, rules: { pile: 20, gentle: false } });
    expect(s.now.name!.length).toBeLessThanOrEqual(24);
    expect(server.doc('table-core-kit.rules', 'table-chess')).toMatchObject({ updatedBy: SAM });
  });
  it('say plainly that one-phone play is not there', async () => {
    const s = await render(() => useTabletopSession(pebbles, NO_OPTIONS as never));
    expect(s.now.phase).toBe('missing');
    await expect(s.now.play({ take: 1 })).rejects.toMatchObject({ reason: 'unavailable' });
  });
});
