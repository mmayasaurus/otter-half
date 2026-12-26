// @vitest-environment happy-dom
// What taps do at the table, against the real dice kit. The shell around it is played by a few lines of state.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { TABLE_TALK, TEXT, WHY } from './content';
import { coach, def } from './def';
import { Bench, match } from './dev/Bench';
import { game } from './rules';
import type { LiarEvent, LiarState } from './rules';
import { talkFor } from './talk';
import { matching } from './useReveal';
import type { Props } from './View';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
Reflect.deleteProperty(Element.prototype, 'animate'); // everything shows its end at once, as on an old phone

let root: Root;
let host: HTMLElement;
let log: [string, string | undefined][];
let problems: unknown[][];
const FAST = { ...DEFAULT_COMFORT, speed: 'off' as const };

const show = (state: LiarState, me: Seat = 0, over: Partial<Props> = {}, mode: 'partner' | 'solo' = 'partner'): void =>
  act(() => root.render(<Bench state={state} me={me} mode={mode} over={{ comfort: FAST, ...over }} log={(what, detail) => log.push([what, detail])} />));
const find = (selector: string): HTMLElement | null => host.querySelector<HTMLElement>(selector);
const tap = (selector: string): void => act(() => find(selector)!.click());
const press = (name: string): void => act(() => [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === name)!.click());
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));
/** There is nothing left to shake once I have bid this round. */
const shake = async (): Promise<void> => {
  if (!find('[data-shake]')) return;
  tap('[data-shake]');
  for (let i = 0; i < 60 && host.textContent.includes(TEXT.shaking); i++) await rest(50);
};

beforeEach(() => {
  log = [];
  problems = [];
  // nobody is signed in here, so the comfort settings cannot be loaded and the defaults are used
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('could not load')) problems.push(args);
  });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  expect(problems).toEqual([]);
});

describe('the gate', () => {
  it('keeps my dice and a waiting bid under the cup until I shake', async () => {
    show(match('b1.4'), 1);
    expect(find('[data-mine]')).toBeNull();
    expect(host.textContent).not.toContain('one 4');
    expect(find('[data-picker]')).toBeNull();
    await shake();
    expect(find('[aria-label="Your dice: 1, 2, 3, 4 and 5"]')).not.toBeNull();
    expect(host.textContent).toContain('Sam says: one 4');
    expect(find('[data-picker]')).not.toBeNull();
  });
  it('is gone once I have bid this round', () => {
    show(match('b1.4 b2.2 b3.5'), 1);
    expect(find('[data-mine]')).not.toBeNull();
    expect(host.textContent).toContain('Sam says: three 5s');
  });
  it('holds the recap until I shake, even if the next round has been opened', async () => {
    const s = match('b5.4 l b1.2');
    show(s, 0);
    expect(find('[data-recap="1"]')!.textContent).toContain('You bid five 4s. There were five.');
    expect(find('[data-recap="1"]')!.textContent).toContain('The bid holds. Not one to spare.');
    expect(host.textContent).not.toContain('one 2');
    await shake();
    expect(find('[data-recap]')).toBeNull();
    expect(host.textContent).toContain('Robin says: one 2');
  });
});

describe('what my phone knows', () => {
  it('has nothing of the other cup anywhere in the page', async () => {
    const a = match('b1.4 b3.5');
    const b: LiarState = { ...a, cups: [a.cups[0], [6, 6, 6, 6, 6]] };
    show(a);
    await shake();
    const one = host.innerHTML;
    show(b);
    expect(host.innerHTML).toBe(one);
    expect(find('[aria-label="Robin\'s cup: 5 hidden dice"]')).not.toBeNull();
    expect([...find('[data-theirs]')!.querySelectorAll('[data-value]')].map((el) => el.getAttribute('data-value'))).toEqual(Array(5).fill('-1'));
  });
});

describe('building a bid', () => {
  beforeEach(async () => {
    show(match('b1.4 b3.5'));
    await shake();
  });
  it('starts a face at its lowest bid and keeps a higher number', () => {
    expect(said('propose')).toEqual([]);
    tap('[data-face="1"]');
    tap('[data-face="6"]');
    tap('[data-face="2"]');
    tap('[data-face="6"]');
    expect(said('propose')).toEqual(['b2.1', 'b3.6', 'b4.2', 'b4.6']);
    expect(find('[data-face="6"]')!.getAttribute('aria-pressed')).toBe('true');
    expect(find('[role="spinbutton"]')!.getAttribute('aria-valuetext')).toBe('four 6s');
    expect(find('[data-face="5"]')!.getAttribute('aria-label')).toBe('Bid on 5s, lowest is four');
  });
  it('steps, and says why when it cannot', () => {
    tap('[data-face="1"]');
    tap(`[aria-label="${TEXT.fewer}"]`);
    expect(said('why')).toEqual(['To switch to 1s you need at least two.']);
    for (let i = 0; i < 9; i++) tap(`[aria-label="${TEXT.more}"]`);
    expect(said('propose').at(-1)).toBe('b10.1');
    expect(said('why').at(-1)).toBe('There are only ten dice on the table.');
  });
  it('lights up my own dice that help', () => {
    tap('[data-face="2"]');
    expect(find('[data-mine]')!.innerHTML.match(/scale\(1\.04\)/g)).toHaveLength(4);
  });
  it('attaches one line at most, and takes it off again', () => {
    expect(find('[data-talk]')).toBeNull();
    press(TEXT.lowest);
    const [first, second] = [...find('[data-talk]')!.querySelectorAll('button')].map((b) => b.textContent);
    press(first!);
    press(second!);
    press(second!);
    expect(said('propose')).toEqual(['b3.6', `b3.6|${first}`, `b3.6|${second}`, 'b3.6|']);
  });
  it('shows the next steps', () => {
    tap(`[aria-label="${TEXT.peek}"]`);
    expect([...find('[data-steps]')!.children].map((li) => li.textContent)).toEqual(['three 6s,', 'four 2s,', 'four 3s,', 'four 4s,', 'four 5s,', 'four 6s']);
  });
  it('lifts only on the second tap', async () => {
    tap('[data-lift]');
    expect(find('[data-lift]')!.textContent).toContain(TEXT.sure);
    expect(said('direct')).toEqual([]);
    tap('[data-lift]');
    expect(said('direct')).toEqual(['l']);
  });
});

describe('other tables', () => {
  it('explains a face that is used up, and the very top', async () => {
    show(match('b1.4 b10.5'));
    await shake();
    tap('[data-face="4"]');
    expect(said('why')).toEqual([WHY.spent]);
    show(match('b1.4 b10.1'), 0);
    expect(host.textContent).toContain(TEXT.top);
    expect(find('[data-picker]')).toBeNull();
  });
  it('offers no table talk to the Tide, lifts at once when asked to, and shows its hint', async () => {
    show(match('b1.4 b3.5'), 0, { comfort: { ...FAST, confirm: 'never' }, hint: { t: 'bid', q: 4, f: 2 } }, 'solo');
    await shake();
    expect(find('[data-hint]')!.textContent).toBe('The Tide would bid four 2s.');
    tap('[data-face="2"]');
    expect(find('[data-talk]')).toBeNull();
    tap('[data-lift]');
    expect(said('direct')).toEqual(['l']);
  });
  it('waits quietly', async () => {
    show(match('b1.4'), 0);
    expect(find('[data-waiting]')!.textContent).toContain('Robin is thinking about it.');
    expect(find('[data-lift]')).toBeNull();
  });
});

describe('a lift', () => {
  it('counts both cups from its own events, tells the shell once, then shows the recap', async () => {
    const before = match('b1.4 b5.4');
    const { state, events } = game.apply(before, { t: 'lift' }, 0);
    show(before, 0, { playing: events as LiarEvent[], interactive: false });
    await rest(100);
    expect(find('[data-count]')!.textContent).toBe('5');
    expect(find('[data-stage]')!.textContent).toContain('You lifted the cups');
    expect(host.querySelectorAll('[data-mark]')).toHaveLength(5);
    expect(host.querySelectorAll('[data-mark="wild"]')).toHaveLength(3);
    expect(find('[aria-label="Robin\'s cup: 1, 2, 3, 4 and 5"]')).not.toBeNull();
    await rest(800);
    expect(said('played')).toHaveLength(1);
    show(state);
    expect(find('[data-recap="1"]')!.textContent).toContain('You set a die aside');
  });
  it('leaves a bid unseen while my cup is down, but still answers the shell', async () => {
    const before = match();
    const { events } = game.apply(before, { t: 'bid', q: 2, f: 3 }, 0);
    show(before, 1, { playing: events as LiarEvent[], interactive: false });
    await rest(300);
    expect(host.textContent).not.toContain('two 3s');
    expect(said('played')).toHaveLength(1);
  });
  it('hops the bidder first', () => {
    const { last } = match('b5.4 l');
    expect(matching(last!, true).map((h) => `${h.seat}${h.i}${h.wild ? '*' : ''}`)).toEqual(['00*', '01*', '04', '10*', '13']);
  });
});

describe('the wiring', () => {
  it('offers three different lines, the same for the same round', () => {
    const offers = Array.from({ length: 30 }, (_, i) => talkFor(`m${i}`));
    for (const o of offers) expect(new Set(o).size).toBe(3);
    expect(talkFor('m1')).toEqual(offers[1]);
    expect(new Set(offers.flat()).size).toBeGreaterThan(TABLE_TALK.length / 2);
  });
  it('coaches from what I can see', () => {
    expect(coach(match(), 0)).toBe('You can see 5 of the 10 dice. Roughly a third of the rest will help any bid.');
    expect(coach(match('b1.4 b3.5', { wilds: false }), 0)).toBe('Not sure? Raise by one, or lift.');
    expect(coach(match('', { wilds: false }), 0)).toContain('a sixth');
    expect(def.game.viewFor).toBeDefined();
  });
});
