// @vitest-environment happy-dom
// Every prepared scene of the demo draws, on the right screen, with nothing thrown or logged as an error.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../dev/App';
import { SCENES, stage, type SceneId } from '../dev/scenes';
import { EnvProvider } from '../ports';

// The first scenes load the drawing code, which takes a while on a busy machine; one timeout would spoil all that follow.
vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// This DOM's Web Animations reject when cancelled, which browsers handle; motion then animates in script instead.
Reflect.deleteProperty(Element.prototype, 'animate');

const EXPECT: Partial<Record<SceneId, { path: string; text: RegExp }>> = {
  hello: { path: '/welcome', text: /Start a Raft/ },
  'install-moved': { path: '/install', text: /./ },
  invite: { path: '/welcome/invite', text: /Share invite/ },
  'basket-packed': { path: '/welcome/basket', text: /3 of 3/ },
  'join-found': { path: '/join', text: /The Kelp Knot/ },
  confirm: { path: '/', text: /Juno/ },
  adrift: { path: '/welcome/adrift', text: /Back ashore/ },
  crates: { path: '/welcome/crates', text: /./ },
};

let root: Root;
let box: HTMLElement;
beforeEach(() => {
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});

describe('demo scenes', () => {
  it.each(Object.keys(SCENES) as SceneId[])('%s', async (id) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const s = await stage(id);
    const phone = s[s.shown];
    await act(async () => root.render(<EnvProvider value={phone.env}><App /></EnvProvider>));
    await act(async () => { await new Promise((done) => setTimeout(done, 30)); });
    const text = document.body.textContent ?? '';
    expect(text.length).toBeGreaterThan(20);
    const want = EXPECT[id];
    if (want) {
      expect(phone.location().path).toBe(want.path);
      expect(text).toMatch(want.text);
    }
    expect(errors.mock.calls).toEqual([]);
    errors.mockRestore();
  });
});

describe('moved in, on an iPhone tab without Raft keys', () => {
  const show = async (offline: boolean) => {
    const s = await stage('install-moved-code');
    s.wren.set({ offline });
    await act(async () => root.render(<EnvProvider value={s.wren.env}><App /></EnvProvider>));
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === 'Bring this Raft to the app');
    await act(async () => { button?.click(); await new Promise((done) => setTimeout(done, 30)); });
  };
  it('gives a short-lived code to type in the new app', async () => {
    await show(false);
    expect(document.querySelector('[data-code]')?.getAttribute('data-code')).toBe('WAVE2TJQ');
    expect(document.body.textContent).toMatch(/Come back aboard/);
  });
  it('says so when there is no signal, and shows no code', async () => {
    await show(true);
    expect(document.querySelector('[data-code]')).toBeNull();
    expect(document.querySelector('[data-move-in] p')?.textContent).toBeTruthy();
  });
});

describe('"Is this your person?", asked over another screen', () => {
  it('is asked once: a yes turns the same sheet into the ceremony', async () => {
    const s = await stage('confirm');
    await act(async () => root.render(<EnvProvider value={s.wren.env}><App /></EnvProvider>));
    const button = [...document.querySelectorAll('button')].find((b) => b.textContent === "Yes, that's Juno");
    expect(button).toBeDefined();
    await act(async () => { button?.click(); await new Promise((done) => setTimeout(done, 60)); });
    expect(document.body.textContent).toContain('Tied together');
    expect(document.body.textContent).not.toContain('Is this your person?');
    expect(s.wren.raft()?.grants.filter((g) => g.key === 'milestone.paired')).toHaveLength(1);
  });
});
