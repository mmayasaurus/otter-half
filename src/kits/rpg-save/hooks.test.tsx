// @vitest-environment happy-dom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { COLLECTIONS, TOGETHER_WAIT_MS } from './constants';
import {
  RpgGate, rpg, rpgLinks, useBattleDriver, useCampaign, useExpedition, useItems, useMaterials, useOpenRuns, useParty, useReachable, useSealedPair, useSteps, useTogetherGate, useWaitingOnMe,
} from './index';
import { createFakeServer, itemSeed, makeKit, seedCampaign, settle, swapKit } from './testing';
import type { FakeServer, TestKit } from './testing';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let roots: Root[] = [];
function render(node: ReactNode): { unmount(): void; rerender(): void } {
  const root = createRoot(document.body.appendChild(document.createElement('div')));
  roots.push(root);
  act(() => { root.render(node); });
  return { unmount: () => { act(() => { root.render(null); }); }, rerender: () => { act(() => { root.render(node); }); } };
}
function renderHook<T>(hook: () => T): { result: { current: T }; unmount(): void; rerender(): void } {
  const result = {} as { current: T };
  function Probe({ n: _n }: { n: number }): null { result.current = hook(); return null; }
  let n = 0;
  const root = createRoot(document.createElement('div'));
  roots.push(root);
  const show = (): void => { act(() => { root.render(<Probe n={n++} />); }); };
  show();
  return { result, rerender: show, unmount: () => { act(() => { root.render(null); }); } };
}
const text = (): string => document.body.textContent ?? '';
const button = (name: string): Element | undefined => [...document.querySelectorAll('button')].find((el) => el.textContent === name);

let s: FakeServer;
let a: TestKit;
let b: TestKit;
let back: () => void;
beforeEach(() => {
  s = createFakeServer();
  ({ a, b } = seedCampaign(s, { expedition: true }));
  back = swapKit(a);
});
afterEach(() => {
  act(() => { for (const root of roots) root.unmount(); });
  roots = [];
  document.body.replaceChildren();
  back();
});
const later = (ms = 0): Promise<void> => act(async () => { if (ms) s.clock.advance(ms); await settle(); });

describe('RpgGate', () => {
  const gate = (): ReturnType<typeof render> => render(<RpgGate whenNone={<p>begin</p>}><p>inside</p></RpgGate>);

  it('opens onto the screen, says that somebody is here, and says goodbye', async () => {
    const { unmount } = gate();
    await later();
    expect(text()).toContain('inside');
    expect(b.client.env.presence.partner().state.rpg).toBe(1);
    unmount();
    expect(b.client.env.presence.partner().state.rpg).not.toBe(1);
  });

  it('asks for the update the moment a newer document arrives, and writes nothing', async () => {
    gate();
    await later();
    const rev = s.docs(COLLECTIONS.campaign)[0]!.rev;
    await act(async () => { s.put(COLLECTIONS.codex, 'fish.new', { v: 99 }); await settle(); });
    expect(text()).not.toContain('inside');
    expect(text()).toContain('Update to keep adventuring');
    expect(button('Refresh')).toBeTruthy();
    expect(button('Back home')).toBeTruthy();
    await expect(rpg.setSettings({ pace: 'weekends' })).rejects.toMatchObject({ reason: 'needs-update' });
    expect(s.docs(COLLECTIONS.campaign)[0]!.rev).toBe(rev);
  });

  it('shows the way in when there is no campaign', async () => {
    back();
    back = swapKit(makeKit(createFakeServer().client({ id: 'm-a', name: 'Alder' })));
    gate();
    await later();
    expect(text()).toContain('begin');
  });
});

describe('hooks', () => {
  it('follow what either phone does', async () => {
    const { result } = renderHook(() => ({
      campaign: useCampaign(), party: useParty(), steps: useSteps(), items: useItems({ ownerId: 'm-a' }), mats: useMaterials(), expedition: useExpedition(), reach: useReachable(),
    }));
    await later();
    expect(result.current.campaign.status).toBe('ready');
    expect(result.current.party).toMatchObject({ level: 1, seat: 'a', fray: false, partnerHere: false });
    expect(result.current.steps).toMatchObject({ banked: 3, freeNow: false });
    await act(async () => { b.client.env.presence.set({ rpg: 1 }); await settle(); });
    expect(result.current.steps.freeNow).toBe(true);
    expect(result.current.party.partnerHere).toBe(true);
    await act(async () => { await b.rpg.grant({ items: [itemSeed('fx-coat')], mats: { 'spare-line': 2 } }, 'g'); await settle(); });
    expect(result.current.items).toHaveLength(1);
    expect(result.current.mats).toEqual({ 'spare-line': 2 });
    const [way] = result.current.reach.nodes;
    await act(async () => { await b.rpg.openNode(result.current.expedition!.id, way!.id); await settle(); });
    expect(result.current.reach.openRunId).not.toBeNull();
    expect(rpgLinks.hero()).toBe('/f/rpg-hero/h/m-a');
  });

  it('list what is open and which half is missing, as either phone goes on', async () => {
    const { result } = renderHook(() => ({ open: useOpenRuns(), mine: useWaitingOnMe() }));
    await later();
    expect(result.current).toEqual({ open: [], mine: [] });
    const run = (defId: string): Promise<string> => b.rpg.openRun({ kind: 'camp', defId, origin: { free: true }, returnTo: '/' });
    let ids: string[] = [];
    await act(async () => { const first = await run('x'); s.clock.advance(5); ids = [await run('y'), first]; await b.seals.lock('kettle.7', { runId: first }, 'soup'); await settle(); });
    expect(result.current.open.map((r) => r.id)).toEqual(ids);
    expect(result.current.mine).toEqual([{ runId: ids[1], ctx: 'kettle.7' }]);
    await act(async () => { await a.seals.lock('kettle.7', { runId: ids[1]! }, 'toast'); await b.rpg.finishRun(ids[0]!, { result: 'rested', bundle: {} }); await settle(); });
    expect(result.current.open.map((r) => r.id)).toEqual([ids[1]]);
    expect(result.current.mine).toEqual([]);
  });

  it('keep the same value while nothing it depends on has changed', async () => {
    const { result, rerender } = renderHook(() => useItems());
    await later();
    const before = result.current;
    rerender();
    await act(async () => { await b.rpg.say({ by: 'm-b', kind: 'errand', chapterId: 'ch-fx', data: {} }); await settle(); });
    expect(result.current).toBe(before);
  });

  it('let a Together moment go by the clock alone', async () => {
    b.client.setOnline(false);
    const run = await a.rpg.openRun({ kind: 'snarl', defId: 'fx-the-muddle', origin: { free: true }, returnTo: '/', together: true });
    const { result } = renderHook(() => useTogetherGate(run));
    await later();
    expect(result.current.state).toBe('waiting');
    await later(TOGETHER_WAIT_MS + 10);
    expect(result.current.state).toBe('released');
  });

  it('open a sealed pair on both phones at once', async () => {
    const { result } = renderHook(() => useSealedPair<string>('kettle.1'));
    await later();
    await act(async () => { await b.seals.lock('kettle.1', {}, 'the ferry'); await settle(); });
    expect(result.current).toMatchObject({ status: 'theirs-sealed', theirsLocked: true });
    expect(result.current.theirs).toBeUndefined();
    act(() => { result.current.draft('the p'); });
    expect(result.current.mine).toEqual({ payload: 'the p', locked: false });
    await act(async () => { await result.current.lock('the pier'); await settle(); });
    expect(result.current).toMatchObject({ status: 'both', theirs: 'the ferry', mine: { payload: 'the pier', locked: true } });
  });

  it('drive a fight', async () => {
    const run = await a.rpg.openRun({ kind: 'untangle', defId: 'fx-two-threads', origin: { free: true }, returnTo: '/' });
    b.client.setOnline(false);
    const { result, unmount } = renderHook(() => useBattleDriver(run));
    await later();
    expect(result.current).toMatchObject({ status: 'plan', maxActions: 3 });
    await act(async () => { await result.current.plan.lock({ actions: [{ use: 'basic', targets: [] }] }); await settle(); });
    expect(result.current.plan.status).toBe('mine-sealed');
    await act(async () => { await result.current.continueWithFray(); await settle(); });
    expect(result.current.run!.battle!.exchanges).toBe(1);
    expect(result.current.eventsToPlay.length).toBeGreaterThan(0);
    unmount();
  });
});
