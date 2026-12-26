// @vitest-environment happy-dom
// What the screens do when something goes sideways: answers that never come, words half typed, buttons refused.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiRoot } from '@/core/ui';
import { fitFlag } from '../art/scene';
import { App } from '../dev/App';
import { stage, type SceneId, type Stage } from '../dev/scenes';
import { COLL, PREFS, draftId } from '../docs';
import { resolveGate } from '../gate';
import { readPendingCode } from '../ops/pairing';
import { EnvProvider } from '../ports';
import type { Phone } from '../testing/phone';

vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Reflect.deleteProperty(Element.prototype, 'animate'); // see scenes.test.tsx

let root: Root;
beforeEach(() => { root = createRoot(document.body.appendChild(document.createElement('div'))); });
afterEach(async () => {
  await act(async () => root.unmount());
  document.body.innerHTML = '';
});
const wait = (ms = 40) => act(async () => { await new Promise((done) => setTimeout(done, ms)); });
const show = async (p: Phone) => {
  await act(async () => root.render(<EnvProvider value={p.env}><App /><UiRoot /></EnvProvider>));
  await wait(60);
};
const open = async (id: SceneId): Promise<Stage & { phone: Phone }> => {
  const s = await stage(id);
  const phone = s[s.shown];
  await show(phone);
  return { ...s, phone };
};
const text = () => (document.body.textContent ?? '').replace(/\s+/g, ' ');
const button = (re: RegExp) => [...document.querySelectorAll('button')].find((b) => re.test(b.textContent ?? ''));
const tap = async (re: RegExp) => {
  const b = button(re);
  if (!b) throw new Error(`no button ${String(re)} on: ${text()}`);
  await act(async () => b.click());
  await wait();
};
const type = async (selector: string, value: string) => {
  const el = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(selector);
  if (!el) throw new Error(`no ${selector}`);
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await wait();
};
const goTo = async (p: Phone, path: string) => {
  await act(async () => p.env.nav.go(path));
  await wait(60);
};

describe('a join whose answer got lost', () => {
  const lose = async () => {
    const s = await open('join-found');
    s.phone.loseNextJoinAnswer();
    await tap(/That's my person/);
    await type('input', 'Juno');
    await tap(/^Next$/);
    await tap(/Climb aboard/);
    await wait(800);
    expect(s.phone.location().path).toBe('/join');
    expect(text()).toContain('No signal just now');
    expect(s.wren.raft()?.members).toHaveLength(2);
    return s;
  };
  it('Try again finishes it', async () => {
    const s = await lose();
    await tap(/Try again/);
    await wait(1700);
    expect(s.phone.location().path).toBe('/welcome/aboard');
    expect(s.wren.raft()?.members).toHaveLength(2);
  });
  it('and so does opening the app again', async () => {
    const s = await lose();
    await act(async () => root.unmount());
    s.phone.env.nav.go('/join?c=' + (readPendingCode(s.phone.env) ?? ''));
    root = createRoot(document.body.appendChild(document.createElement('div')));
    await show(s.phone);
    await wait(1700);
    expect(s.phone.location().path).toBe('/welcome/aboard');
  });
  it('a full Raft still says so to everybody else', async () => {
    const s = await stage('join');
    const code = s.wren.raft()?.code?.code ?? '';
    s.server.join(code, { name: 'Kit', color: '#3f7fbf', otter: null }, 'somebody');
    s.juno.env.nav.go(`/join?c=${code}`);
    await show(s.juno);
    expect(text()).toContain("Someone's already aboard with that code");
  });
});

it('the breather ends by itself', async () => {
  const s = await open('join');
  const { retryAt } = s.phone.env.identity;
  let until = 0;
  s.phone.env.identity.retryAt = () => until;
  for (let i = 0; i < 12; i++) s.server.peek('CCCCCC');
  until = s.server.now + 700;
  await type('input', 'CCCCCC');
  expect(text()).toContain('Try again after');
  expect(document.querySelector('input')?.disabled).toBe(true);
  s.server.now += 800; // a server says nothing to a phone that is not signed in
  await wait(900);
  expect(document.querySelector('input')?.disabled).toBe(false);
  expect(text()).toContain('Breather over');
  expect(button(/Try again/)).toBeDefined();
  s.phone.env.identity.retryAt = retryAt;
});

describe('Android', () => {
  const boot = (p: Phone) => resolveGate({
    path: '/', search: '', standalone: true, platform: 'android-chromium', hasSession: false, removed: false, installSkipped: false, pendingCode: readPendingCode(p.env),
  });
  it('the code waits in the installed app without anybody copying it', async () => {
    const s = await open('install-android');
    expect(text()).toContain('waiting in the app');
    await tap(/Install Otter Half/);
    expect(boot(s.phone)).toEqual({ kind: 'redirect', to: `/join?c=${s.wren.raft()?.code?.code}` });
  });
  it('a washed-out code is not kept', async () => {
    const s = await open('install-washed');
    await wait(60);
    expect(readPendingCode(s.phone.env)).toBeUndefined();
  });
  it('an iPhone tab promises nothing', async () => {
    const s = await open('install-invited');
    expect(text()).not.toContain('waiting in the app');
    expect(readPendingCode(s.phone.env)).toBeUndefined();
  });
});

describe('sharing the invite', () => {
  it('says that copying is switched off, not that there is no connection', async () => {
    const s = await stage('invite');
    s.wren.set({ share: 'unavailable', canCopy: false });
    await show(s.wren);
    await tap(/Share invite/);
    expect(text()).toContain('Copying is switched off here');
    expect(text()).not.toContain('Needs a connection');
  });
  it('says when the code washes out, to the minute', async () => {
    await open('invite');
    expect(text()).toMatch(/Good until .*\d{1,2}[:.]\d{2}/);
  });
});

it('a first answer in the making is still there after leaving', async () => {
  const s = await open('first-choose');
  await tap(/\?$/);
  await type('textarea', 'A long and careful answer');
  await goTo(s.phone, '/');
  expect(s.phone.env.docs.get(COLL.firstq, draftId(s.phone.me() ?? ''))).toMatchObject({ private: true, data: { text: 'A long and careful answer' } });
  await goTo(s.phone, '/welcome/first-question');
  expect(document.querySelector('textarea')?.value).toBe('A long and careful answer');
  await tap(/Tuck it in/);
  await wait(500);
  expect(s.phone.env.docs.get(COLL.firstq, draftId(s.phone.me() ?? ''))).toBeUndefined();
  expect(s.phone.env.docs.get(COLL.firstq, s.phone.me() ?? '')).toMatchObject({ data: { text: 'A long and careful answer' } });
});

describe('things that were never tucked in', () => {
  const keep = async () => {
    const s = await open('confirm');
    await tap(/Yes, that's/);
    await wait(100);
    await tap(/Keep them/);
    expect(text()).toContain('They wait in your Locker');
    await goTo(s.phone, '/welcome/basket');
    expect(text()).toContain('Not quite finished');
    return s;
  };
  it('can still be handed over later', async () => {
    const s = await keep();
    await tap(/Hand it over/);
    expect(s.juno.env.docs.get(COLL.basket, 'note')).toMatchObject({ data: { text: 'Not quite finished' } });
    expect(s.wren.raft()?.notices.filter((n) => n.kind === 'gift.arrived')).toHaveLength(1);
    expect(button(/Hand it over/)).toBeUndefined();
  });
  it('or let go', async () => {
    const s = await keep();
    await tap(/Let it go/);
    await wait(300);
    await act(async () => [...document.querySelectorAll('button')].filter((b) => b.textContent === 'Let it go').at(-1)?.click());
    await wait(100);
    expect(s.phone.env.docs.get(COLL.basket, draftId('note'))).toBeUndefined();
  });
});

it('back ashore, the way back aboard with a Raft key is open', async () => {
  const s = await open('adrift');
  expect(s.phone.prefs.get(PREFS.unconfirmed)).toBeTruthy();
  await tap(/Been here before/);
  expect(s.phone.location().path).toBe('/aboard');
});

it('any Raft name fits its flag', () => {
  for (const name of ['Bob', 'The Kelp Knot', 'W'.repeat(24), 'm'.repeat(24), '\u{1F9A6}'.repeat(12), 'Supercalifragilisticexpi']) {
    const { size, length } = fitFlag(name);
    expect(length).toBeLessThanOrEqual(146);
    expect(size).toBeGreaterThanOrEqual(9.5);
  }
});
