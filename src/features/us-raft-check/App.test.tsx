// @vitest-environment happy-dom
// The real screens, kits and services over an in-memory store: who sees what, what is written, what is paid.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { NEVER_SAY } from './content';
import { A, B, fake, sdk } from './testing/fake';
import type { CheckDoc } from './types';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, category: 'together', status: 'ready', icon: '🛶' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 90_000 });

const BASE = '/f/us-raft-check';
const DAY = 86_400_000;
let root: Root | null = null;
let broken: unknown[] = [];
const settle = (ms = 20): Promise<void> => act(async () => new Promise((resolve) => setTimeout(resolve, ms)));
const text = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname.replace(BASE, '') || '/';
async function until(what: () => unknown, why = String(what)): Promise<void> {
  const end = Date.now() + 15_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${why} at ${path()} with: ${text().slice(0, 900)}`);
    await settle();
  }
}
const see = (words: string): Promise<void> => until(() => text().includes(words), `seeing "${words}"`);
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
async function open(sub = ''): Promise<void> {
  await close();
  window.history.replaceState(null, '', BASE + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')), { onUncaughtError: (e) => broken.push(e) });
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
async function as(who: typeof A, sub = ''): Promise<void> {
  await close();
  fake.hold(who);
  await open(sub);
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.closest('label')?.textContent ?? el.textContent ?? '').trim();
const find = (name: string | RegExp): HTMLElement[] =>
  [...document.querySelectorAll<HTMLElement>('button, input[type=radio], [role=radio], [role=switch], [role=menuitem], summary')]
    .filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
async function tap(name: string | RegExp): Promise<void> {
  await until(() => find(name).some((b) => !(b as HTMLButtonElement).disabled), `button ${name}`);
  await act(async () => find(name).find((b) => !(b as HTMLButtonElement).disabled)?.click());
  await settle();
}
const fields = (): (HTMLTextAreaElement | HTMLInputElement)[] => [...document.querySelectorAll<HTMLTextAreaElement | HTMLInputElement>('textarea, input:not([type=radio]):not([type=checkbox])')];
async function write(value: string, nth = 0): Promise<void> {
  await until(() => fields().length > nth, `field ${nth}`);
  const el = fields()[nth];
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el) as object, 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
const S = 'us-raft-check.sessions';
const sessions = () => fake.all(S).map((r) => ({ id: r.id, data: r.data as unknown as CheckDoc }));
const notes = () => fake.all('us-common-kit.thanks');
const paid = () => fake.all('core.ledger').map((r) => r.data as { feature: string; pearls?: number; shells?: number });
const pearls = () => paid().reduce((sum, p) => sum + (p.pearls ?? 0), 0);
const inbox = () => JSON.stringify(fake.all('core.inbox').map((r) => r.data));

/** A Standard half in your own time, topic and all. */
async function halfOf(who: typeof A, topic = true): Promise<string> {
  await as(who, '/start?mode=own');
  await tap(/^Standard/);
  await tap('Push off');
  await until(() => path() === '/half/thanks');
  await write('Thank you for fixing the lamp');
  await tap('Drop it in the jar');
  await see('In the jar.');
  await tap('Next');
  await write('Laughing about toast');
  await tap('Next');
  await write('Buy bin bags, late Tuesday');
  await tap('Next');
  if (topic) {
    await tap('Write it here');
    await tap('tired');
    await write('Late evenings that run on', 1);
    await write('One early night', 2);
    await tap('Next');
  } else await tap('Skip');
  await write('A long hug at the door');
  await tap('Next');
  await write('Pancakes on Saturday');
  await tap('Tuck in my half');
  await until(() => path().startsWith('/check/'));
  return path().slice('/check/'.length);
}
async function quickHalf(who: typeof A, id: string): Promise<void> {
  await as(who, `/half/thanks?for=${id}`);
  await tap('Skip');
  await write('Home by six');
  await tap('Next');
  await write('Tea in the morning');
  await tap('Tuck in my half');
  await until(() => path() === `/check/${id}`);
}
async function openIt(): Promise<void> {
  await tap('Open');
  await see('notch');
}

beforeEach(() => {
  fake.reset();
  broken = [];
  window.localStorage.clear();
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: undefined });
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no network in tests')));
  vi.stubGlobal('IntersectionObserver', class { observe(): void {} unobserve(): void {} disconnect(): void {} });
});
afterEach(async () => {
  await close();
  vi.unstubAllGlobals();
  expect(broken).toEqual([]);
});

describe('in our own time', () => {
  it('a draft leaves no trace, a tucked-in half shows no content, and both open together', async () => {
    await as(A, '/start?mode=own');
    await tap(/^Standard/);
    await tap('Push off');
    await tap('Skip');
    await write('Laughing about toast');
    fake.hold(B);
    expect(sdk.db.list(S)).toEqual([]);
    expect(sdk.db.list('us-raft-check.drafts')).toEqual([]);
    expect(sdk.db.list('us-raft-check.halves')).toEqual([]);
    fake.hold(A);

    const id = await halfOf(A);
    expect(id).toBe('2026-W52-1');
    expect(fake.all('us-raft-check.drafts').filter((r) => (r.data as { body?: unknown }).body)).toEqual([]);
    expect(notes()).toHaveLength(1);
    expect(fake.all('us-raft-check.topics')).toHaveLength(1);
    expect(inbox()).toContain('Robin left their half of the Raft Check');
    expect(inbox()).not.toMatch(/evenings|toast|talk through/);

    await as(B);
    await see('Robin left their half. Add yours and both open.');
    await open(`/check/${id}`);
    await see('Add yours and both open.');
    expect(text()).not.toMatch(/toast|bin bags|Pancakes|talk through|early night/);
    await open(`/topic/${id}.${A.id}`);
    await see('This opens with the rest.');
    expect(text()).not.toMatch(/evenings/);

    fake.pass(6 * 3_600_000); // Monday, a new week
    await quickHalf(B, id);
    await openIt();
    expect(text()).toContain('Laughing about toast');
    expect(text()).toContain('Tea in the morning');
    expect(text()).toContain('Your first notch on the paddle.');
    expect(text()).not.toContain('Late evenings');
    await tap(/has something to talk through/);
    await see('Late evenings that run on');
    expect(text()).toContain('One early night');

    await as(A, `/check/${id}`);
    await openIt();
    await see('You wrote something to talk through.');
    await until(() => pearls() > 0);
    await settle(100);
    expect(pearls()).toBe(2);
    expect(sessions().map((s) => s.id)).toEqual([id]);

    await open('/log');
    await see('One Raft Check');
    expect(text()).not.toMatch(/evenings|talk through|topic/i);
    for (const word of NEVER_SAY) expect(text().toLowerCase()).not.toContain(word);
  });

  it('take back and edit keep the words, and the thank-you is given once', async () => {
    const id = await halfOf(A);
    await tap('Unsend');
    await until(() => path() === '/');
    await see("You've got a half on the go.");
    expect(fake.all('us-raft-check.topics')).toHaveLength(0);
    expect(sessions()[0].data.at ?? {}).toEqual({});
    await tap('Carry on');
    for (let i = 0; i < 5; i++) await tap('Next');
    expect(fields()[0].value).toBe('Pancakes on Saturday');
    await tap('Tuck in my half');
    await until(() => path() === `/check/${id}`);
    expect(notes()).toHaveLength(1);
    expect(fake.all('us-raft-check.topics')).toHaveLength(1);

    await tap('Edit');
    await see('Already in the jar');
    await tap('Next');
    await write('Laughing about toast, twice');
    for (let i = 0; i < 4; i++) await tap('Next');
    await tap('Save changes');
    await see('Laughing about toast, twice');
    expect(notes()).toHaveLength(1);
  });

  it('an edit that comes too late keeps the words', async () => {
    const id = await halfOf(A, false);
    await tap('Edit');
    await tap('Next');
    await write('Too late now');
    await close();
    await quickHalf(B, id);
    await openIt();
    await as(A, `/half/well?edit=${id}`);
    await see('Your changes are still here');
    expect(fields()[0].value).toBe('Too late now');
    await tap('Let the changes go');
    await until(() => path() === `/check/${id}`);
  });

  it('a half sent ahead reads as a letter', async () => {
    const id = await halfOf(A, false);
    await tap('Send mine now');
    await tap('Send it ahead');
    await until(() => inbox().includes('sent their half ahead'));
    await as(B, `/check/${id}`);
    await see("A letter from Robin's half");
    expect(text()).toContain('Laughing about toast');
    await tap('Add mine, if you like');
    expect(path()).toBe('/half/thanks');
  });

  it('after three days it drifts over, topic included', async () => {
    const id = await halfOf(A);
    fake.pass(3 * DAY + 60_000);
    await as(B, `/check/${id}`);
    await see("A letter from Robin's half");
    await tap(/has something to talk through/);
    await see('Late evenings that run on');
    fake.pass(31 * DAY);
    await open('/');
    await until(() => fake.all('us-raft-check.topics').length === 0, 'the topic to fade');
  });

  it('works out of range', async () => {
    fake.online(false);
    const id = await halfOf(A);
    expect(sessions()[0].id).toBe(id);
    expect(text()).toContain('Pancakes on Saturday');
  });

  it('a thank-you that left just before the app was closed is not given twice', async () => {
    await as(A, '/start?mode=own');
    await tap('Push off');
    await write('For the soup');
    await settle(700); // the draft is saved now, still without the note
    const before = structuredClone(fake.all('us-raft-check.drafts')[0].data);
    fake.pass(1000);
    await tap('Drop it in the jar');
    await see('In the jar.');
    await close();
    await sdk.db.set('us-raft-check.drafts', fake.all('us-raft-check.drafts')[0].id, before, { private: true });
    await open('/half/thanks');
    await see('In the jar.');
    expect(find('Drop it in the jar')).toEqual([]);
    expect(notes()).toHaveLength(1);
  });

  it('asks before a written thank-you is left behind', async () => {
    await as(A, '/start?mode=own');
    await tap('Push off');
    await write('For the soup');
    await tap('Skip');
    await write('Quiet week');
    await tap('Next');
    await tap('Tuck in my half');
    await see('Drop your thank-you in the jar first?');
    await tap('Leave it out');
    await until(() => path().startsWith('/check/'));
    expect(notes()).toHaveLength(0);
    expect(JSON.stringify(fake.all('us-raft-check.halves'))).not.toContain('soup');
  });

  it('"say it out loud" shares only the title', async () => {
    await as(A, '/start?mode=own');
    await tap(/^Standard/);
    await tap('Push off');
    for (let i = 0; i < 3; i++) await tap('Skip');
    await tap("I'd rather say it out loud");
    await write('The spare room');
    await tap('Next');
    await until(() => path() === '/half/ask');
    fake.hold(B);
    const parked = fake.all('us-seal-kit.').filter((r) => JSON.stringify(r.data).includes('The spare room'));
    expect(parked).toHaveLength(1);
    expect(fake.all('us-raft-check.topics')).toHaveLength(0);
  });

  it('taking my words out leaves theirs; removing the check keeps the notch', async () => {
    const id = await halfOf(A);
    await quickHalf(B, id);
    await openIt();
    await tap('More for this check');
    await tap('Take my words out');
    await tap('Take them out');
    await until(() => !text().includes('Tea in the morning'));
    expect(text()).toContain('Laughing about toast');
    await tap('More for this check');
    await tap('Remove this check');
    await tap('Remove it');
    await until(() => path() === '/');
    await see('One notch on the paddle');
    await as(A);
    await until(() => !JSON.stringify(fake.all('us-raft-check.halves')).includes('toast'), 'my half to empty itself');
    expect(text()).toContain('One notch on the paddle');
    expect(text()).not.toContain('Raft log');
  });
});

describe('side by side', () => {
  const beat = () => sessions().find((s) => s.data.mode === 'room')?.data.room?.beat;
  async function push(length: RegExp): Promise<string> {
    await as(A, '/start?mode=room');
    await tap(length);
    await tap('Push off');
    await until(() => path().startsWith('/room/'));
    return path().slice('/room/'.length);
  }
  it('runs a Quick one to both names, with one runner at a time', async () => {
    const id = await push(/^Quick/);
    expect(beat()).toBe('thanks.0');
    await tap(/^Pass the paddle to/);
    await tap('Next');
    await see('You have the paddle together');
    await write('Bin bags, stamps');
    await open(`/room/${id}`);
    expect(beat()).toBe('week');
    expect(fields()[0].value).toBe('Bin bags, stamps');

    await as(B, `/room/${id}`);
    await see("Side by side on Robin's phone.");
    expect(find('Next')).toEqual([]);
    fake.online(false);
    await tap('Continue here');
    await see('You need a connection to move it across.');
    fake.online(true);
    await tap('Continue here');
    await see('You have the paddle together');
    expect(sessions()[0].data.room?.host).toBe(B.id);
    fake.pass(130_000);
    await tap('Next');
    await tap(/^Pass the paddle to/);
    await tap('Next');
    await see('Paddle down.');
    await tap('Tap instead');
    await tap('Tap for Robin');
    await tap('Tap for Sam');
    await see('Your first notch on the paddle.');
    const { room } = sessions()[0].data;
    expect(room).toMatchObject({ endedHow: 'finished', together: true, beat: 'close' });
    await until(() => pearls() > 0);
    await as(A, `/check/${id}`);
    await see('Bin bags, stamps');
    await settle(100);
    expect(pearls()).toBe(2);
    expect(paid().filter((p) => p.feature === 'us-raft-check' && p.shells)).toHaveLength(2);
  });

  it('a topic turn has no input, comes back for another try, and leaves nothing behind', async () => {
    const id = await push(/^Standard/);
    for (let i = 0; i < 3; i++) {
      await tap('More for this session');
      await tap('Skip this step');
    }
    await see('Nothing tonight');
    await tap('Sam has one');
    await tap('Go on');
    await see('Your job: listen');
    expect(fields()).toEqual([]);
    expect(document.querySelector('.rotate-180')).not.toBeNull();
    await tap("We're on the same side");
    expect(document.querySelector('.rotate-180')).toBeNull();
    await tap("That's it from me");
    await tap('Not quite, let me try again');
    await see('Your job: listen');
    await tap("That's it from me");
    expect(fields()).toEqual([]);
    await tap("Yes, that's it");
    await see("Some things don't get solved");
    await tap('Go on');
    expect(beat()).toMatch(/^ask/);
    await tap('More for this session');
    await tap('Stop here for tonight');
    await until(() => path() === '/');
    const doc = JSON.stringify(sessions().find((s) => s.id === id));
    expect(doc).not.toMatch(/topic/);
    expect(pearls()).toBe(0);
  });

  it('a breather has one time for both phones and names nobody', async () => {
    const id = await push(/^Quick/);
    await tap('More for this session');
    await tap('Need a breather');
    await tap('30 min');
    await tap('Take a breather');
    await see('Breather. Back at');
    const line = /Back at [^.]+\./.exec(text())?.[0] ?? 'nothing';
    await as(B, `/room/${id}`);
    await see(line);
    expect(text()).not.toMatch(/Robin|Sam/);
    await as(A);
    await see('Taking a breather.');
    fake.pass(31 * 60_000);
    await open(`/room/${id}`);
    await see("Whenever you're both ready.");
    await tap('Skip to the last bit');
    expect(beat()).toBe('ask.0');
    expect(sessions()[0].data.room?.breather).toBeUndefined();
  });
});

describe('round the edges', () => {
  it('prep notes are private, tagged, editable, and can be brought back', async () => {
    await as(A, '/prep');
    await write('The boat trip');
    await tap('Logistics');
    await tap('Save note');
    await see('The boat trip');
    const [note] = fake.all('us-raft-check.prep');
    expect(note).toMatchObject({ private: true, data: { text: 'The boat trip', tag: 'week' } });
    await tap(/^More for the note/);
    await tap('Delete');
    await see('Nothing tucked away.');
    await tap('Undo');
    await see('The boat trip');
    expect(fake.all('us-raft-check.prep')[0].private).toBe(true);
  });
  it('alone: notes work, the rest shows the gate', async () => {
    fake.reset(true);
    await open('/');
    await see('Five minutes?');
    await tap('Start');
    await see("Your notes will keep until they're aboard.");
    await open('/half/week');
    await see("Your notes will keep until they're aboard.");
  });
  it.each(['/check/nope', '/check/2026-W01-1', '/room/2026-W01-r1', '/nowhere'])('%s has drifted off', async (sub) => {
    await open(sub);
    await see('That one has drifted off');
  });
  it('a check from a later version says so', async () => {
    await sdk.db.set(S, '2026-W52-l1', { v: 1, week: '2026-W52', n: 1, mode: 'live' });
    await open('/check/2026-W52-l1');
    await see('Update the app on this phone');
    await open('/');
    await see('Five minutes?');
  });
  it('settings show every switch', async () => {
    await open('/settings');
    for (const label of ['Ritual day', 'Invite me on the ritual day', 'Tide ring', 'Keep the screen awake', 'Facing layout', 'Bigger than an app']) expect(text()).toContain(label);
  });
});
