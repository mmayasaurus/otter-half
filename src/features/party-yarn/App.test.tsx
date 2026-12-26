// @vitest-environment happy-dom
// The real screens, kits and services over one Raft in memory: what a browser run cannot wait for (three days, thirty
// days), and what it can hardly provoke (a refused move, two phones binding at once, a lift that crosses a binding).
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { COLL, DAY_MS } from './config';
import { lineId } from './logic/book';
import type { BookDoc, Claim, LineDoc, YarnConfig, YarnMove, YarnState } from './logic/types';
import { A, B, raft, sdk } from './testing/raft';

vi.mock('@/core/sdk', async () => (await import('./testing/raft')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, category: 'party', status: 'ready', icon: '🧶' }),
  useFeatures: () => ({ features: [], loading: false }),
  useFeature: () => ({ feature: undefined, loading: false }),
  useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true;
// The test DOM's own animation player reports the end of animations that were cancelled; without it motion does the work.
Reflect.deleteProperty(Element.prototype, 'animate');

type Who = typeof A;
const HOME = '/f/party-yarn';
const MATCHES = 'party-yarn.matches';
let root: Root | null = null;
const settle = (ms = 25): Promise<void> => act(async () => new Promise((resolve) => { setTimeout(resolve, ms); }));
const text = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname.replace(HOME, '') || '/';
async function until(what: () => unknown, ms = 15_000): Promise<void> {
  const end = Date.now() + ms;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up at ${path()} on ${what.toString()} with: ${text().slice(0, 700)}`);
    await settle();
  }
}
const sees = (words: string): Promise<void> => until(() => text().includes(words));
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
async function open(who: Who, sub = '', alone = false): Promise<void> {
  await close();
  raft.hold(who, alone);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const nameOf = (el: Element): string => (el.getAttribute('aria-label') ?? el.textContent ?? '').trim();
const buttons = (name: string | RegExp): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('button')]
  .filter((b) => (typeof name === 'string' ? nameOf(b) === name : name.test(nameOf(b))));
const usable = (b: HTMLButtonElement): boolean => !b.disabled && b.getAttribute('aria-disabled') !== 'true';
async function tap(name: string | RegExp): Promise<void> {
  await until(() => buttons(name).some(usable));
  await act(async () => buttons(name).findLast(usable)?.click());
  await settle();
}
async function type(selector: 'textarea' | 'input', value: string): Promise<void> {
  await until(() => document.querySelector<HTMLInputElement>(selector)?.disabled === false);
  const el = document.querySelector<HTMLInputElement>(selector)!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
const line = (id: string, t: number): LineDoc | undefined => raft.all<LineDoc>(COLL.lines).find((d) => d.id === lineId(id, t))?.data;
const state = (id: string): YarnState => raft.all<{ state: YarnState }>(MATCHES).find((d) => d.id === id)!.data.state;
const books = (): { id: string; data: BookDoc }[] => raft.all<BookDoc>(COLL.books);
const kept = (coll: string): { id: string; data: Record<string, unknown> }[] => raft.all<Record<string, unknown>>(`party-play-kit.${coll}`);

/** A yarn by A with the first `n` lines in, written without a screen. */
async function yarn(length: number, n: number, patch: Partial<YarnConfig> = {}): Promise<string> {
  const { matchActions } = await import('@/core/match');
  const { yarnGame } = await import('./game');
  raft.hold(A);
  const made = await matchActions(yarnGame).create({ vs: 'partner', first: 'me', config: {
    v: 1, starter: A.id, length, vis: 'line', seed: 'seed', opener: { id: 'yo-0001', text: 'The kettle spoke first.', genre: 'cozy-mystery' },
    dice: Array.from({ length: length * 2 }, (_, i) => `yd-${String(i + 1).padStart(4, '0')}`), twist: { id: 'fallback', text: 'Something changes that nobody saw coming.', turn: length / 2 }, ...patch,
  } });
  if (!made.ok) throw new Error(made.message);
  for (let t = 1; t <= n; t += 1) await put(made.id, t);
  return made.id;
}
async function put(id: string, t: number, words = `Line number ${t}.`, claim: Claim = 'a'): Promise<void> {
  const { matchActions } = await import('@/core/match');
  const { yarnGame } = await import('./game');
  raft.hold(t % 2 ? A : B);
  raft.pass(1000);
  await sdk.db.set(COLL.lines, lineId(id, t), { m: id, t, by: t % 2 ? A.id : B.id, text: words, claim, at: sdk.now() });
  const move: YarnMove = { t: 'line', claim, len: words.length };
  const out = await matchActions(yarnGame).play(id, move);
  if (!out.ok) throw new Error(out.message);
}
async function sealTitle(title: string | null): Promise<void> {
  if (title === null) { await tap('You name it'); return; }
  await type('input', title);
  await tap('Seal the title');
}

beforeEach(() => { raft.reset(); });
afterEach(close);

describe('the lobby', () => {
  it('offers bottles but no yarn to somebody on their own', async () => {
    await open(A, '', true);
    await sees('Nothing on the line yet');
    expect(buttons('Start a yarn')).toHaveLength(0);
    expect(buttons(/Cork an opener/)).toHaveLength(1);
  });

  it('stops at three yarns, and a yarn untouched for thirty days makes room', async () => {
    for (let i = 0; i < 3; i += 1) await yarn(8, 1);
    await open(A);
    await sees('Three yarns on the line. Plenty to knot.');
    expect(buttons('Start a yarn')).toHaveLength(0);
    await close();
    raft.pass(31 * DAY_MS);
    await open(A);
    await sees('Becalmed');
    expect(buttons('Start a yarn').length).toBeGreaterThan(0);
    await tap(/Becalmed/);
    expect(buttons(/1 of 8 knots/)).toHaveLength(3);
  });

  it('puts the oldest of my turns first and says what is special about one', async () => {
    const old = await yarn(8, 7);
    await yarn(8, 1);
    await open(B);
    await sees('Last line');
    await tap('Add your line');
    expect(path()).toBe(`/m/${old}`);
    await sees('Last line.');
    await sees('Line number 7.');
    expect(text()).not.toContain('Line number 6.');
  });
});

describe('taking a turn', () => {
  it('uses the free pass once', async () => {
    const id = await yarn(8, 1);
    await open(B, `/m/${id}`);
    await tap('Neither this time, one per yarn');
    await type('textarea', 'No dice for me.');
    await tap('Fold it over');
    await until(() => state(id).n === 2);
    expect(state(id).claims[1]).toBe('n');
    await close();
    await put(id, 3);
    await open(B, `/m/${id}`);
    await until(() => buttons('Free pass used').length === 1);
    expect(usable(buttons('Free pass used')[0]!)).toBe(false);
  });

  it('finishes a send that was cut short, without being asked', async () => {
    const id = await yarn(8, 1);
    raft.hold(B);
    await sdk.db.set(COLL.lines, lineId(id, 2), { m: id, t: 2, by: B.id, text: 'Half way out of the door.', claim: 'b', at: sdk.now() });
    await open(A, `/m/${id}`);
    await sees('Folded over.');
    expect(text()).not.toContain('Half way out');
    await open(B, `/m/${id}`);
    await until(() => state(id).n === 2);
    expect(state(id).claims[1]).toBe('b');
  });

  it('gives the text back when the move is refused', async () => {
    const id = await yarn(8, 1);
    await put(id, 2, 'My one free pass.', 'n');
    await put(id, 3);
    // Left behind by something that did not know the pass was spent.
    raft.hold(B);
    await sdk.db.set(COLL.lines, lineId(id, 4), { m: id, t: 4, by: B.id, text: 'This one will bounce.', claim: 'n', at: sdk.now() });
    await open(B, `/m/${id}`);
    await sees("That didn't go through. Try again.");
    expect(line(id, 4)).toBeUndefined();
    expect(state(id).n).toBe(3);
    expect(document.querySelector('textarea')?.value).toBe('This one will bounce.');
  });

  it('keeps the words while there is no signal', async () => {
    const id = await yarn(8, 1);
    await open(B, `/m/${id}`);
    await tap(/^Story die/);
    await type('textarea', 'Tucked away for now.');
    await act(async () => raft.online(false));
    await tap('Fold it over');
    await sees('No signal. Your line is tucked away');
    expect(line(id, 2)).toBeUndefined();
    expect(document.querySelector('textarea')?.value).toBe('Tucked away for now.');
  });
});

describe('telling and binding', () => {
  it('lets one of us bind alone after three days, with their own title', async () => {
    const id = await yarn(4, 4);
    await open(A, `/m/${id}`);
    await sealTitle('Kettle Trouble');
    await sees('Your title is sealed and floating.');
    expect(buttons('Bind it now')).toHaveLength(0);
    await close();
    raft.pass(3 * DAY_MS + 1000);
    await open(A);
    await sees('Ready to bind.');
    await open(A, `/m/${id}`);
    await tap('Bind it now');
    await until(() => books().length === 1);
    expect(books()[0]!.data).toMatchObject({ title: 'Kettle Trouble', titleFrom: 'only', boundBy: A.id });
    await sees('Read it aloud');
    // B never sealed: the step leaves the Sandbar by itself, the book is there, and both are paid once.
    await open(B);
    await until(() => (books()[0]!.data.paid ?? {})[B.id]);
    await sees('Kettle Trouble');
    expect(text()).not.toContain('Name it.');
    await until(() => kept('sealed').length + kept('entries').length >= 2);
    expect(kept('keepsakes')).toHaveLength(1);
  });

  it('names a story after its first dice when nobody will', async () => {
    const id = await yarn(4, 4);
    await open(A, `/m/${id}`);
    await sealTitle(null);
    await sees('Your title is sealed and floating.');
    await open(B, `/m/${id}`);
    await sealTitle(null);
    await until(() => books().length === 1);
    expect(books()[0]!.data.titleFrom).toBe('dice');
    expect(books()[0]!.data.title).toMatch(/^The .+ and the .+$/);
  });

  it('skips the vote for twins', async () => {
    const id = await yarn(4, 4);
    await open(A, `/m/${id}`);
    await sealTitle('the kettle!');
    await sees('Your title is sealed and floating.');
    await open(B, `/m/${id}`);
    await sealTitle('The Kettle');
    await until(() => books().length === 1);
    expect(books()[0]!.data).toMatchObject({ title: 'the kettle!', titleFrom: 'twin' });
  });

  it('ends with one book when the other phone is a moment faster', async () => {
    const id = await yarn(4, 4);
    await open(A, `/m/${id}`);
    await sealTitle('First');
    await sees('Your title is sealed and floating.');
    await open(B, `/m/${id}`);
    await sealTitle('Second');
    await until(() => buttons('Read the pages').length === 0 && text().includes('Which one goes on the cover?'));
    raft.hold(A);
    await sdk.db.merge(COLL.meta, id, { picks: { [A.id]: 'a' } });
    await act(async () => raft.hold(B));
    raft.beforeNextGuardedWrite(async () => {
      const { buildBook, linesByTurn } = await import('./logic/book');
      const { yarnNow } = await import('./store');
      const lines = linesByTurn(raft.all<LineDoc>(COLL.lines).map((d) => d.data), id);
      raft.hold(A);
      await sdk.db.set(COLL.books, id, JSON.parse(JSON.stringify(buildBook({
        yarn: yarnNow(id)!, lines, meta: { picks: { [A.id]: 'a', [B.id]: 'a' } }, fallback: 'x', now: 5, by: A.id,
        title: { mineSealed: true, revealed: true, pa: 'First', pb: 'Second' },
      }))));
      raft.hold(B);
    });
    await tap(/^First/);
    await until(() => books().length === 1);
    expect(books()[0]!.data).toMatchObject({ boundBy: A.id, title: 'First' });
    await sees('Read it aloud');
  });

  it('honours a line lifted while the other phone was binding', async () => {
    const id = await yarn(4, 4);
    raft.hold(B);
    const { buildBook, linesByTurn } = await import('./logic/book');
    const { yarnNow } = await import('./store');
    const book = buildBook({ yarn: yarnNow(id)!, lines: linesByTurn(raft.all<LineDoc>(COLL.lines).map((d) => d.data), id), meta: undefined, fallback: 'x', now: 5, by: B.id, title: { mineSealed: true, revealed: true, pa: 'One', pb: null } });
    await sdk.db.set(COLL.books, id, JSON.parse(JSON.stringify(book)));
    raft.hold(A);
    await (await import('./data')).liftLine(id, 3);
    await open(A);
    await until(() => raft.all<LineDoc>(COLL.lines).every((d) => d.data.by === B.id));
    expect(books()[0]!.data.pages.map((p) => p.turn)).toEqual([0, 1, 2, 4]);
  });
});

describe('rewards', () => {
  it('pays four lines a day and never a fifth, however often the lobby opens', async () => {
    for (let i = 0; i < 5; i += 1) await yarn(8, 1);
    await open(A);
    await until(() => kept('finishes').length >= 4);
    await settle(300);
    await open(A);
    await settle(300);
    expect(kept('finishes').map((d) => d.id).sort()).toEqual([1, 2, 3, 4].map((n) => expect.stringMatching(new RegExp(`^yl\\..+\\.${n}$`))));
  });
});

describe('a launch from Moonpath', () => {
  it('puts both phones in the same six-turn yarn and hands the evening back', async () => {
    const { encodeEntry, handoffSessionId } = await import('@/kits/party-play-kit');
    const launch = { playlistId: 'evening', stepIndex: 2, returnTo: '/f/party-moonpath/run' };
    const door = `/go/${encodeEntry({ mode: 'classic', rounds: 6, launch })}`;
    await open(A, door);
    await until(() => path().startsWith('/m/'));
    const id = path().slice(3);
    await open(B, door);
    await until(() => path() === `/m/${id}`);
    expect(raft.all(MATCHES)).toHaveLength(1);
    expect(raft.all<{ config: YarnConfig }>(MATCHES)[0]!.data.config).toMatchObject({ length: 6, vis: 'line', launch });
    await close();
    for (let t = 1; t <= 6; t += 1) await put(id, t);
    await open(A, `/m/${id}`);
    await sealTitle(null);
    await sees('Your title is sealed and floating.');
    expect(kept('sessions').map((d) => d.id)).toEqual([handoffSessionId(launch)]);
    await open(B, `/s/${handoffSessionId(launch)}`);
    await until(() => path() === `/m/${id}`);
    await sealTitle('An Evening Out');
    await until(() => buttons('Back to your evening').length === 1);
    await until(() => kept('handoffs').length === 1);
    await tap('Back to your evening');
    expect(window.location.pathname).toBe('/f/party-moonpath/run');
  });

  it('starts a short yarn from a quick link, and finds my turn when there is one', async () => {
    const { encodeEntry } = await import('@/kits/party-play-kit');
    await open(A, `/go/${encodeEntry({ mode: 'whatever', rounds: 5 })}`);
    await until(() => path().startsWith('/m/'));
    expect(state(path().slice(3)).length).toBe(6);
    const id = path().slice(3);
    await open(A, `/go/${encodeEntry({ mode: 'classic' })}`);
    await until(() => path() === `/m/${id}`);
  });
});

describe('the shelf', () => {
  it('keeps a quiet yarn quiet', async () => {
    const id = await yarn(4, 4);
    raft.hold(A);
    await (await import('./data')).keepQuiet(id);
    await open(A, `/m/${id}`);
    await sealTitle('Hush');
    await sees('Your title is sealed and floating.');
    await open(B, `/m/${id}`);
    await sealTitle(null);
    await until(() => kept('keepsakes').length === 1);
    expect(kept('keepsakes')[0]!.data.preview).toEqual({ glyph: '🧶' });
    await until(() => (books()[0]!.data.paid ?? {})[B.id]);
    const others = ['activity', 'feed'].flatMap((name) => raft.all<unknown>(name)).map((d) => JSON.stringify(d.data)).join(' ');
    expect(others).not.toContain('Hush');
  });

  it('stamps one line of the other one, moves the stamp and takes it back', async () => {
    const id = await yarn(4, 4);
    await open(A, `/m/${id}`);
    await sealTitle(null);
    await sees('Your title is sealed and floating.');
    await open(B, `/m/${id}`);
    await sealTitle('Stamps');
    await until(() => books().length === 1);
    await open(B, `/b/${id}`);
    await sees('Line number 1.');
    expect(buttons(/^Stamp this line/)).toHaveLength(2);
    await tap(/^Stamp this line: Line number 1/);
    await tap(/Funniest/i);
    await tap(/^Stamp this line: Line number 3/);
    await tap(/Sweetest/i);
    expect(books()[0]!.data.stamps?.[B.id]).toEqual({ turn: 3, kind: 'sweetest' });
    await until(() => kept('stamps').length === 1);
    await tap(/^Stamp this line: Line number 3/);
    await tap('Take it back');
    expect(books()[0]!.data.stamps?.[B.id]).toBeUndefined();
    await until(() => kept('stamps').length === 0);
  });

  it('knows the way from a book that is not bound yet, and from one that never was', async () => {
    const id = await yarn(4, 2);
    await open(A, `/b/${id}`);
    await until(() => path() === `/m/${id}`);
    await open(A, '/b/nothing');
    await sees("That book isn't on the shelf.");
  });
});

describe('leaving the line', () => {
  it('hides a drifted yarn at once and closes it on the phone that holds the pen', async () => {
    const id = await yarn(8, 1);
    raft.hold(A);
    await (await import('./data')).letDrift(id);
    await open(A);
    await sees('Nothing on the line yet');
    expect(state(id).drifted).toBeUndefined();
    await open(B);
    await until(() => state(id).drifted);
    await until(() => !raft.all<LineDoc>(COLL.lines).some((d) => d.data.by === B.id));
  });
});
