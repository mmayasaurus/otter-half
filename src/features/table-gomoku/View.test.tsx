// @vitest-environment happy-dom
// The match as the shell drives it, against the real board kit: what lies where, what the key says, and when a move is done.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat, type TableSession } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { PAGES } from './content';
import { CROSS, CUT, LINES, THREE, answerTo, demoCells } from './demo-scripts';
import { demos } from './demos';
import { def } from './def';
import { finishing, game, linesThrough, type GomokuEvent, type GomokuMove, type GomokuState } from './rules';
import { OPEN, SWAP, after, line, start } from './testkit';
import { View } from './View';

type Props = ViewProps<GomokuState, GomokuMove, GomokuEvent>;
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// the simulated browser rejects a cancelled animation where nobody can catch it; without this, motion animates by itself
Reflect.deleteProperty(Element.prototype, 'animate');
vi.setConfig({ testTimeout: 60_000 }); // quick alone, slow while the shared machine is busy

let root: Root;
let host: HTMLElement;
let problems: unknown[][];
const NAMES: [string, string] = ['Sam', 'Robin'];

function show(view: GomokuState, me: Seat = 0, over: Partial<Props> & { solo?: 'ripple' | 'surge' } = {}): void {
  const { solo, ...props } = over;
  const interactive = props.interactive ?? (view.turn === me && !view.over);
  const seat = (n: Seat) => ({ seat: n, who: solo && n !== me ? 'tide' : `m${n}`, name: NAMES[n], color: 'x', otter: null, isMe: n === me });
  const session = { mode: solo ? 'solo' : 'partner', botLevel: solo, seats: [seat(0), seat(1)], me, view } as unknown as TableSession<GomokuState, GomokuMove, GomokuEvent>;
  act(() => root.render(
    <View
      session={session} view={view} me={me} legal={interactive ? game.legalMoves(view, me) : []} interactive={interactive} playing={null} onPlayed={() => undefined}
      propose={() => undefined} proposed={null} cancel={() => undefined} ghost={null} hint={null} comfort={DEFAULT_COMFORT} hints={false}
      why={() => undefined} say={() => undefined} phase={view.over ? 'over' : interactive ? 'play' : 'waiting'} names={NAMES} lastEvents={null}
      policyFor={() => 'preview'} {...props}
    />,
  ));
}
const all = (selector: string): Element[] => [...host.querySelectorAll(selector)];
const stones = (side: 0 | 1): number[] => all(`[data-tb-token][data-tb-side="${side}"]`).map((el) => Number(el.getAttribute('data-tb-at'))).sort((x, y) => x - y);
const marked = (kind: string): number[] => all(`[data-tb-mark="${kind}"]`).map((el) => Number(el.getAttribute('data-tb-mark-cell'))).sort((x, y) => x - y);
const key = (): Element => host.querySelector('[data-stone-key]')!;
const half = (tone: string): string => host.querySelector(`[data-key="${tone}"]`)!.textContent;
const label = (cell: number): string => host.querySelector(`button[data-tb-cell="${cell}"]`)!.getAttribute('aria-label')!;
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

beforeEach(() => {
  vi.useFakeTimers();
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
  vi.useRealTimers();
  expect(problems).toEqual([]);
});

describe('the board', () => {
  it('has 169 points, five stars, and says whose stone is whose', () => {
    show(start(SWAP));
    expect(all('button[data-tb-cell]')).toHaveLength(169);
    expect(label(84)).toBe('g7, open');
    show(after(SWAP, '84 85 98'));
    expect(label(84)).toBe('g7, dark stone');
    show(after(SWAP, '84 85 98 d'), 1);
    expect(label(84)).toBe('g7, dark stone, yours');
    expect(label(85)).toBe("h7, light stone, Sam's");
  });
  it('keeps every stone and tone when a side is chosen', () => {
    for (const choice of ['', ' d', ' l']) {
      show(after(SWAP, `84 85 98${choice}`), 1);
      expect([stones(0), stones(1)]).toEqual([[84, 98], [85]]);
    }
  });
  it('shows one ghost, mine before my partner’s, and proposes what is tapped', () => {
    const propose = vi.fn();
    show(after(SWAP, '84'), 0, { propose, proposed: { t: 'stone', cell: 85 }, ghost: { t: 'stone', cell: 3 } });
    expect(marked('ghost')).toEqual([85]);
    act(() => (host.querySelector('button[data-tb-cell="86"]') as HTMLElement).click());
    expect(propose).toHaveBeenCalledWith({ t: 'stone', cell: 86 });
    show(after(SWAP, '84'), 1, { ghost: { t: 'stone', cell: 3 } });
    expect(marked('ghost')).toEqual([3]);
  });
  it('lights the winning line, and is a picture then', () => {
    show(after(OPEN, '82 95 83 96 84 97 85 98 86'));
    expect(marked('win')).toEqual([82, 83, 84, 85, 86]);
    expect(all('button')).toHaveLength(0);
  });
  it('is plain when a match was called off, in every phase', () => {
    for (const codes of ['84', '84 85 98', '84 85 98 l 0']) {
      show(after(SWAP, codes), 0, { phase: 'over', interactive: false, hints: true });
      expect([marked('win'), marked('legal'), all('button').length]).toEqual([[], [], 0]);
      expect(key().textContent).not.toMatch(/pick/i);
      expect(all('[data-next]')).toHaveLength(0);
    }
  });
  it('dots the finishing points of both tones for a learner only', () => {
    const s = after(OPEN, '82 95 83 96 84 97 85 98');
    const dots = [81, 86, 94, 99];
    show(s, 0, { hints: true });
    expect(marked('legal')).toEqual(dots);
    expect(label(81)).toContain('d7, open, finishes five for dark');
    show(s, 0, { hints: true, solo: 'ripple' });
    expect(marked('legal')).toEqual(dots);
    show(s, 0, { hints: true, solo: 'surge' });
    expect(marked('legal')).toEqual([]);
    show(s, 0, { hints: false });
    expect(marked('legal')).toEqual([]);
  });
});

describe('the key', () => {
  it('walks through the opening', () => {
    show(start(SWAP), 0);
    expect(key().textContent).toBe('Next: darkRobin picks a side after three.');
    show(after(SWAP, '84'), 1);
    expect(key().textContent).toBe('Next: lightThen you pick a side.');
    expect(host.querySelector('[data-opening="1"]')).not.toBeNull();
  });
  it('gives the chooser two buttons, and the other side a caption, once', () => {
    const s = after(SWAP, '84 85 98');
    const propose = vi.fn();
    show(s, 1, { propose, proposed: { t: 'take', tone: 'dark' } });
    const [dark, light] = all('button[data-take]') as HTMLElement[];
    expect(dark!.getAttribute('aria-label')).toBe('Take dark, Sam goes next');
    expect(dark!.getAttribute('aria-pressed')).toBe('true');
    expect(dark!.textContent).toContain('You');
    expect(light!.getAttribute('aria-label')).toBe('Take light, you go next');
    act(() => light!.click());
    expect(propose).toHaveBeenCalledWith({ t: 'take', tone: 'light' });
    const say = vi.fn();
    show(s, 0, { say, ghost: { t: 'take', tone: 'light' } });
    show(s, 0, { say });
    show(s, 0, { say, ghost: { t: 'take', tone: 'light' } });
    expect(say.mock.calls).toEqual([['Robin is picking a side.']]);
    expect(all('button[data-take]')).toHaveLength(0);
    expect(host.querySelector('[data-looking]')?.textContent).toBe('?');
  });
  it('names the owners by tone, not by seat', () => {
    show(after(SWAP, '84 85 98 d'), 0);
    expect([half('dark'), half('light')]).toEqual(['Robin', 'You']);
    expect(host.querySelector('[data-next]')?.getAttribute('data-key')).toBe('light');
    expect(key().getAttribute('aria-label')).toBe('Dark: Robin. Light: you.');
    show(after(SWAP, '84 85 98 l'), 0);
    expect([half('dark'), half('light')]).toEqual(['You', 'Robin']);
    show(start(OPEN, 1), 0);
    expect([half('dark'), half('light')]).toEqual(['Robin', 'You']);
  });
});

describe('playing a commit', () => {
  it('ends once for a stone, a choice and a win, at every speed', async () => {
    const runs = [['84', 700], ['84 85 98 l', 400], ['84 85 98 l 71 70 72 69 73 30 74 32 75', 1800]] as const;
    for (const [codes, limit] of runs) {
      const { before, events } = line(SWAP, codes);
      for (const speed of [0.5, 1, 2, 'off'] as const) {
        const onPlayed = vi.fn();
        show(before, 0, { playing: [...events], onPlayed, interactive: false, comfort: { ...DEFAULT_COMFORT, speed } });
        await wait(speed === 'off' ? 80 : limit / speed);
        expect(onPlayed, `${codes} at ${speed}`).toHaveBeenCalledTimes(1);
        show(before, 0);
      }
    }
  });
  it('moves the names while the choice is played', () => {
    const { before, events } = line(SWAP, '84 85 98 d');
    show(before, 0, { playing: events, interactive: false });
    expect([half('dark'), half('light')]).toEqual(['Robin', 'You']);
  });
  it('leaves nothing running when the screen closes mid-move', async () => {
    const { before, events } = line(SWAP, '84 85 98 l 71 70 72 69 73 30 74 32 75');
    show(before, 0, { playing: events, interactive: false });
    await wait(100);
    act(() => root.render(null));
    await wait(5000);
    expect(host.innerHTML).toBe('');
  });
});

describe('after the match', () => {
  it('gives the card its two lines by seat, whoever owned dark', () => {
    const s = after(SWAP, '84 0 85 d 1 86 2 87 3 88'); // seat 1 took dark and won
    expect(def.scoreLines!(s, NAMES)).toEqual([{ label: 'Stones placed', values: [4, 5] }, { label: 'Fours made', values: [1, 1] }]);
    expect(def.scoreLines!(after(SWAP, '84'), NAMES)).toEqual([]);
  });
});

describe('the rules pages', () => {
  it('show lines the rules agree with', () => {
    for (const s of [...LINES, CROSS]) {
      const cells = demoCells(s, s.then.length);
      const last = s.then.at(-1)![1];
      expect(linesThrough(cells, 7, last, false).map((l) => [...l].sort((a, b) => a - b))).toEqual([[...s.line!].sort((a, b) => a - b)]);
      expect(linesThrough(demoCells(s, 0), 7, s.dark[0]!, false)).toEqual([]);
    }
    expect(finishing(demoCells(CROSS, 1), 7, false)[0]).toEqual([18, 26]); // two at once
    expect(finishing(demoCells(CROSS, 2), 7, false)[0]).toEqual([18]);
    expect(demoCells(CUT, 3).filter(Boolean)).toHaveLength(3);
  });
  it('know what an open row of three turns into', () => {
    for (let light = 0; light < 49; light++) {
      if (THREE.includes(light)) continue;
      const answer = answerTo(light);
      expect(answer === null).toBe(light === 22 || light === 26);
      if (answer) expect(finishing(demoCells({ dark: [...THREE, answer.dark], light: [light], then: [] }, 0), 7, false)[0]).toEqual(answer.ends);
    }
  });
  it('are all drawn; the open row answers a tap', async () => {
    for (const { demo } of PAGES) {
      if (!demo) continue;
      const Demo = demos[demo];
      act(() => root.render(<Demo key={demo} />));
      expect(all('[data-tb-board]')).toHaveLength(1);
      if (demo !== 'open') {
        await wait(4000);
        continue;
      }
      act(() => (host.querySelector('button[data-tb-cell="26"]') as HTMLElement).click());
      expect(host.textContent).toContain('Blocked in time.');
      await wait(1900);
      act(() => (host.querySelector('button[data-tb-cell="0"]') as HTMLElement).click());
      await wait(500);
      expect(host.textContent).toContain('Now it has two open ends.');
      await wait(1000);
      expect(marked('legal')).toEqual([22, 27]);
    }
  });
});
