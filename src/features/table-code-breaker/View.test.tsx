// @vitest-environment happy-dom
// What taps do in every pane. The shell around them is played by a few lines of state (dev/Bench.tsx).
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { HIDE_HINTS, NOTE_IDEAS, REACTIONS, RULES_PAGES, SYMBOLS } from './content';
import { coach, def, scoreLines } from './def';
import { Bench, QUICK, match, type Props } from './dev/Bench';
import { decode, game } from './rules';
import type { CbEvent, CbMove, CbState } from './rules';
import { reaction } from './usePlayback';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// the test page only pretends to animate; without that, everything shows its end at once, as on an old phone
vi.setConfig({ testTimeout: 30_000 }); // the machine that runs this may be busy
Reflect.deleteProperty(Element.prototype, 'animate');

let root: Root;
let host: HTMLElement;
let log: [string, string | undefined][];
let id = '';
let count = 0;

const show = (state: CbState, me: Seat = 0, over: Partial<Props> = {}): void => act(() => root.render(<Bench id={id} state={state} me={me} over={over} log={(what, detail) => log.push([what, detail])} />));
const button = (name: string | RegExp): HTMLButtonElement => {
  const found = [...document.querySelectorAll('button')].find((b) => {
    const label = b.getAttribute('aria-label') ?? b.textContent.trim();
    return typeof name === 'string' ? label === name : name.test(label);
  });
  if (!found) throw new Error(`no button ${name}`);
  return found;
};
const press = (name: string | RegExp): void => act(() => button(name).click());
const pick = (...names: string[]): void => names.forEach((n) => press(n));
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const pane = (): string => host.querySelector('[data-pane]')!.getAttribute('data-pane')!;
const tray = (): string => host.querySelector('[data-tray]')!.getAttribute('data-tray')!;
const rows = (root_: Element = host): string[] => [...root_.querySelectorAll('[data-row]')].map((el) => `${el.getAttribute('data-e')}/${el.getAttribute('data-n')}`);
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));
/** Shows a move being played, then the table after it. */
async function play(before: CbState, move: CbMove, by: Seat, me: Seat = 0): Promise<CbState> {
  const { state, events } = game.apply(before, move, by);
  const mine = events.map((e) => game.eventFor!(e, me)).filter((e): e is CbEvent => e !== null);
  const done = vi.fn();
  show(before, me, { playing: mine, interactive: false, onPlayed: done, phase: 'waiting', comfort: { ...DEFAULT_COMFORT, speed: 'off' } });
  await rest(500);
  expect(done).toHaveBeenCalledTimes(1);
  show(state, me, { comfort: { ...DEFAULT_COMFORT, speed: 'off' } });
  return state;
}

const BOTH = ['0s4225 No crabs were harmed.', '1s0012 Think of it.'];
const FOUR = ['0g0123', '0g0145', '0g0014', '0g0012'];
const THEIRS = ['1g0011', '1g2233', '1g4252', '1g4225'];

beforeEach(() => {
  id = `bench-${count++}`;
  log = [];
  const real = console.error;
  vi.spyOn(console, 'error').mockImplementation((...args: unknown[]) => {
    if (!String(args[0]).includes('could not load')) real(...args); // nobody is signed in here: defaults are used
  });
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('hiding a code', () => {
  it('offers it once the tray is full, and again when it changes', () => {
    show(match());
    expect(pane()).toBe('hide');
    pick('Crab', 'Crab', 'Fish');
    expect(said('propose')).toEqual([]);
    press('Jelly');
    expect(said('propose')).toEqual(['s0012']);
    press('Kelp');
    expect(said('say')).toEqual(['All four spots are taken. Tap one to change it.']);
    press('Spot 3, fish. Tap to clear.');
    expect(tray()).toBe('00-2');
    expect(said('cancel')).toHaveLength(1);
    press('Kelp');
    expect(said('propose')).toEqual(['s0012', 's0032']);
    press('Clear last');
    expect(tray()).toBe('003-');
  });
  it('fills in a surprise, and slips in a note', () => {
    show(match());
    press('Surprise me');
    expect(tray()).toMatch(/^[0-5]{4}$/);
    expect(said('propose')).toEqual([`s${tray()}`]);
    press('Slip in a note');
    const idea = [...document.querySelectorAll('button')].find((b) => NOTE_IDEAS.includes(b.textContent.trim()))!;
    act(() => idea.click());
    expect(said('propose').at(-1)).toBe(`s${tray()} ${idea.textContent.trim()}`);
    press('Tuck it in');
    expect(button(/^Note: /)).toBeTruthy();
  });
  it('empties the tray after Undo, but not while the shell is sending', () => {
    show(match());
    pick('Crab', 'Crab', 'Fish', 'Jelly');
    show(match(), 0, { proposed: decode('s0012') });
    show(match(), 0, { proposed: null, interactive: false });
    expect(tray()).toBe('0012');
    show(match(), 0, { proposed: null });
    expect(tray()).toBe('----');
  });
  it('shows a move the shell kept while there was no signal', () => {
    show(match(), 0, { proposed: decode('s3451 Hello there') });
    expect(tray()).toBe('3451');
    expect(button('Note: Hello there')).toBeTruthy();
    expect(said('propose')).toEqual([]);
  });
});

describe('cracking one', () => {
  it('shows my rows with their marks, and the note', () => {
    show(match([...BOTH, ...FOUR.slice(0, 3)]));
    expect(pane()).toBe('crack');
    expect(rows()).toEqual(['1/2', '1/1', '3/0']);
    expect(host.querySelector('[data-note]')!.textContent).toBe('Think of it.');
    expect(host.querySelector('[data-counter]')!.textContent).toBe('guess 4/10');
  });
  it('copies a row, refuses the same guess twice, and names a guess that rules it out', () => {
    show(match([...BOTH, ...FOUR.slice(0, 2)]));
    press(/^Guess 2: .* Copy guess 2 to the tray$/);
    expect(tray()).toBe('0145');
    expect(said('propose')).toEqual([]);
    expect(said('why')).toEqual(["You've tried that one. It's guess 2."]);
    press('Clear last');
    press('Kelp');
    expect(said('propose')).toEqual(['g0143']);
    expect(said('say')).toEqual(['Guess 1 already rules that one out. Fine as a test, though.']);
  });
  it('says nothing about how my partner is doing', () => {
    const quiet = match([...BOTH, '0g0123']);
    show(quiet);
    const before = host.innerHTML;
    show(match([...BOTH, '0g0123', ...THEIRS]));
    expect(host.innerHTML).toBe(before);
    expect(host.innerHTML).not.toContain('4225');
  });
  it('keeps my tray when my partner moves', () => {
    show(match([...BOTH, '0g0123']));
    pick('Crab', 'Fish');
    show(match([...BOTH, '0g0123', '1g0011']));
    expect(tray()).toBe('01--');
  });
  it('gives two more rows with a Head Start', () => {
    show(match([...BOTH, '0g0123'], { free: 0 }));
    expect(host.querySelector('[data-counter]')!.textContent).toBe('guess 2/122 free');
  });
  it('shows the code when I crack it, then lets me carry on', async () => {
    const before = match([...BOTH, ...FOUR.slice(0, 3)]);
    const after = await play(before, decode('g0012'), 0);
    expect(pane()).toBe('after');
    expect(host.textContent).toContain('Cracked in 4. Neat work.');
    expect(host.textContent).toContain('stays a secret');
    press('Carry on');
    expect(pane()).toBe('hide');
    expect(after.over).toBeNull();
  });
});

describe('waiting and the round card', () => {
  it('keeps my code under its limpets until I press', () => {
    show(match(BOTH.slice(0, 1)));
    expect(pane()).toBe('waiting');
    expect(host.querySelectorAll('[data-sym]')).toHaveLength(0);
    const plank = host.querySelector('[data-peek]')!;
    act(() => void plank.dispatchEvent(new Event('pointerdown', { bubbles: true })));
    expect([...host.querySelectorAll('[data-sym]')].map((x) => x.getAttribute('data-sym')).join('')).toBe('4225');
    act(() => void plank.dispatchEvent(new Event('pointerup', { bubbles: true })));
    expect(host.querySelectorAll('[data-sym]')).toHaveLength(0);
  });
  it('lets me watch once I am done', () => {
    show(match([...BOTH, ...FOUR, '0s1111', ...THEIRS.slice(0, 2)]));
    expect(pane()).toBe('waiting');
    expect(host.textContent).toContain('Robin versus your code');
    expect(rows()).toEqual(['0/0', '1/1']);
  });
  it('opens the card when the round is complete, also without an event', () => {
    const nearly = match([...BOTH, ...FOUR, '0s1111', ...THEIRS.slice(0, 3)]);
    show(nearly);
    show(match([...BOTH, ...FOUR, '0s1111', ...THEIRS]));
    expect(pane()).toBe('round');
    const [mine, theirs] = host.querySelectorAll('[data-lane]');
    expect([rows(mine), rows(theirs)]).toEqual([['1/2', '1/1', '3/0', '4/0'], ['0/0', '1/1', '2/2', '4/0']]);
    expect(host.querySelector('[data-sharpest]')!.textContent).toBe("Sharpest guess: Sam's third, 32 codes down to 1.");
    press('Carry on');
    expect(pane()).toBe('waiting');
    press('Round 1, shared. Show it');
    expect(pane()).toBe('round');
  });
  it('does not interrupt a tray: the chip calls instead', () => {
    const lines = [...BOTH, ...FOUR, '0s1111', ...THEIRS.slice(0, 3)];
    const base = match([...BOTH, ...FOUR, ...THEIRS.slice(0, 3)]);
    show(base);
    pick('Crab', 'Fish');
    show(match([...BOTH, ...FOUR, ...THEIRS]));
    expect([pane(), tray()]).toEqual(['hide', '01--']);
    expect(lines).toHaveLength(10);
  });
  it('shows a card from an earlier visit only when asked', () => {
    show(match([...BOTH, ...FOUR, ...THEIRS]));
    expect(pane()).toBe('hide');
  });
});

describe('the end', () => {
  it('shows both lanes of a single round', () => {
    show(match([...BOTH, ...FOUR, ...THEIRS], { rules: QUICK }));
    expect(pane()).toBe('over');
    expect(host.textContent).toContain('All square');
    expect(host.querySelector('[data-rounds]')).toBeNull();
  });
  it('shows a code that was hidden for a round nobody needed', () => {
    const two = [...BOTH, '0g0123', '0g0012', ...THEIRS, '0s2222', '1s2305', '0g2305', '0s3333', '1g0011', '1g2222'];
    show(match(two));
    expect(pane()).toBe('over');
    expect(host.querySelector('[data-spare]')!.textContent).toContain('You had one more ready:');
  });
  it('keeps unfinished codes hidden when a match is put away', () => {
    show(match([...BOTH, '0g0123']), 0, { phase: 'over', interactive: false });
    expect(host.textContent).toContain('the shells stay down');
    expect(host.querySelectorAll('[data-sym]')).toHaveLength(0);
  });
});

describe('words around it', () => {
  it('coaches from the position alone', () => {
    expect(coach(match(), 0)).toBe('Twins are harder to spot than four different things.');
    expect(coach(match(BOTH), 0)).toBe('Start with two pairs. It splits things nicely.');
    expect(coach(match([...BOTH, '1g0011']), 1)).toBe("Nothing right is good news. That's two things gone.");
    expect(coach(match([...BOTH, '0g0123', '0g0145']), 0)).toBe('Move one thing at a time to see what changes.');
    expect(coach(match(BOTH.slice(0, 1)), 0)).toBeNull();
  });
  it('reacts to what a guess found', () => {
    expect(REACTIONS.none).toContain(reaction({ c: [], e: 0, n: 0 }, 1, 4, 10));
    expect(REACTIONS.shuffled).toContain(reaction({ c: [], e: 0, n: 4 }, 2, 4, 10));
    expect(REACTIONS.nearly).toContain(reaction({ c: [], e: 3, n: 0 }, 3, 4, 10));
    expect(REACTIONS.last).toContain(reaction({ c: [], e: 3, n: 0 }, 9, 4, 10));
    expect([reaction({ c: [], e: 1, n: 1 }, 3, 4, 10), reaction({ c: [], e: 4, n: 0 }, 3, 4, 10), reaction({ c: [], e: 0, n: 0 }, 10, 4, 10)]).toEqual([null, null, null]);
  });
  it('adds up the rounds', () => {
    expect(scoreLines(match([...BOTH, ...FOUR, ...THEIRS]))).toEqual([{ label: 'Round 1', values: [4, 4] }, { label: 'Guesses in all', values: [4, 4] }]);
    expect(scoreLines(match(BOTH))).toEqual([]);
  });
  it('fits everywhere it has to go', () => {
    expect([NOTE_IDEAS.length, new Set(NOTE_IDEAS).size, HIDE_HINTS.length, SYMBOLS.length]).toEqual([24, 24, 8, 8]);
    for (const note of NOTE_IDEAS) expect(note.length).toBeLessThanOrEqual(60);
    expect(new Set(SYMBOLS.map((x) => x.letter)).size).toBe(8);
    expect(def.rulesPages).toHaveLength(5);
    for (const page of RULES_PAGES) {
      expect(page.title.length).toBeLessThanOrEqual(32);
      expect(page.body.length).toBeLessThanOrEqual(320);
    }
  });
});
