// @vitest-environment happy-dom
import { act, type ReactElement } from 'react';
import { MotionGlobalConfig } from 'motion/react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.setConfig({ testTimeout: 60_000 });
MotionGlobalConfig.skipAnimations = true; // the simulated DOM cannot cancel a running animation
const { tap } = vi.hoisted(() => ({ tap: vi.fn() }));
vi.mock('@/core/fx', async (load) => ({
  ...(await load<typeof import('@/core/fx')>()), haptics: { tap, medium: vi.fn(), light: vi.fn() }, floatText: vi.fn(), useReducedMotion: () => false,
}));
vi.mock('@/kits/table-core-kit', async (load) => ({
  ...(await load<typeof import('@/kits/table-core-kit')>()), useComfort: () => [{ boardTheme: 'driftwood', pieceStyle: 'seaglass', speed: 1 }, () => {}],
}));

import type { Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { CLASSIC, game } from './rules';
import type { MancalaEvent, MancalaMove, MancalaState } from './rules';
import { View } from './View';

type Props = ViewProps<MancalaState, MancalaMove, MancalaEvent>;
const WIDTH = 744;

const after = (codes: string): MancalaState => {
  let s = game.setup(CLASSIC, { seed: 'v', n: 0 }, { firstSeat: 0 });
  for (const c of codes) s = game.apply(s, game.decode!(c), s.turn).state;
  return s;
};
const propose = vi.fn();
const why = vi.fn();
const say = vi.fn();
function props(view: MancalaState, me: Seat, patch: Partial<Props> = {}, mode = 'partner'): Props {
  const mine = view.turn === me && !view.over;
  const seat = (who: string) => ({ who, otter: { fur: '#6b4a32', belly: '#e2c9a3' } });
  return {
    session: { mode, seats: [seat('m1'), seat(mode === 'solo' ? 'tide' : 'm2')] } as unknown as Props['session'],
    view, me, legal: mine ? game.legalMoves(view, me) : [], interactive: mine, playing: null, onPlayed: vi.fn(), propose, proposed: null, ghost: null,
    comfort: { speed: 'off' } as Props['comfort'], hints: false, why, cancel: vi.fn(), phase: view.over ? 'over' : mine ? 'play' : 'waiting',
    names: ['Sam', mode === 'solo' ? 'The Tide' : 'Robin'], lastEvents: null, say, policyFor: () => 'preview', hint: null, ...patch,
  };
}

let root: Root;
let box: HTMLElement;
const show = (node: ReactElement): void => act(() => root.render(node));
const button = (id: number): HTMLElement => box.querySelector(`[data-tb-cell="${id}"]`)!;
const label = (id: number): string => button(id).getAttribute('aria-label')!;
const line = (): string => box.querySelector('[data-preview]')!.textContent;
const chip = (): string | undefined => box.querySelector('[data-chip]')?.textContent;
const marked = (word: string): number[] => Array.from({ length: 14 }, (_, i) => i).filter((i) => label(i).includes(word));
const rims = (): number[] => [...box.querySelectorAll('[data-rim]')].map((el) => Number(el.getAttribute('data-rim')));
/** A finger on a pit, as this phone draws it. */
const finger = (type: string, x: number, y: number): void => act(() => {
  button(0).dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: y, isPrimary: true, button: 0, pointerType: 'touch' }));
});

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  vi.useFakeTimers();
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, WIDTH, 480));
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(() => {
  act(() => root.unmount());
  box.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
  for (const f of [propose, why, say, tap]) f.mockClear();
});

describe('the board', () => {
  it('says what lies where, and where it would end', () => {
    show(<View {...props(after(''), 0)} />);
    expect(label(2)).toBe('Your house 3: 4 pebbles. Ends in your store, go again');
    expect(label(8)).toContain("Robin's house 2: 4 pebbles");
    expect(label(6)).toBe('Your store: 0');
    expect(label(13)).toBe("Robin's store: 0");
    show(<View {...props(after('3'), 1)} />);
    expect(label(2)).toContain("Sam's house 3: empty");
    expect(label(7)).toContain('Your house 1: 4 pebbles');
    expect(label(13)).toBe('Your store: 0');
  });

  it('proposes my houses and explains everything else', () => {
    show(<View {...props(after(''), 0)} />);
    act(() => button(2).click());
    expect(propose).toHaveBeenLastCalledWith({ t: 'sow', house: 2 });
    act(() => button(9).click());
    expect(why).toHaveBeenLastCalledWith("That's Robin's row. Yours is the one nearest you.");
    act(() => button(6).click());
    expect(why).toHaveBeenLastCalledWith('Pebbles in your store are yours to keep.');
    act(() => button(13).click());
    expect(why).toHaveBeenLastCalledWith("Robin's store. Hands off, sadly.");
    expect(propose).toHaveBeenCalledTimes(1);
  });

  it('off turn only my own houses go to the shell, which says whose go it is', () => {
    show(<View {...props(after('1'), 0)} />);
    act(() => button(9).click());
    act(() => button(6).click());
    expect(why).not.toHaveBeenCalled();
    act(() => button(2).click());
    expect(propose).toHaveBeenCalledTimes(1);
  });

  it('gives learners a star where a sowing goes home', () => {
    show(<View {...props(after(''), 0, { hints: true })} />);
    expect(marked('suggested')).toEqual([2]);
    expect(rims()).toEqual([0, 1, 2, 3, 4, 5]);
    show(<View {...props(after('3'), 0, { hints: true, proposed: { t: 'sow', house: 1 } })} />);
    expect(rims()).toEqual([]);
    show(<View {...props(after('3'), 0, { hints: true })} />);
    expect(rims()).toEqual([0, 1, 3, 4, 5]);
    show(<View {...props(after(''), 0, { hints: true, hint: { t: 'sow', house: 5 } })} />);
    expect(marked('suggested')).toEqual([5]);
    show(<View {...props(after(''), 0)} />);
    expect(marked('suggested')).toEqual([]);
  });
});

describe('previews', () => {
  it('shows a proposal with its chip and its line', () => {
    show(<View {...props(after(''), 0, { proposed: { t: 'sow', house: 2 } })} />);
    expect([chip(), line()]).toEqual(['Again', '4 pebbles. The last one lands in your store: go again.']);
    show(<View {...props(after('51'), 0, { proposed: { t: 'sow', house: 0 } })} />);
    expect([chip(), line()]).toEqual(['+7', '4 pebbles. Lands in an empty house and scoops 7.']);
    const thin = { ...after(''), pits: [0, 0, 0, 0, 0, 1, 20, 2, 0, 3, 0, 1, 1, 20] };
    show(<View {...props(thin, 0, { proposed: { t: 'sow', house: 5 } })} />);
    expect([chip(), line()]).toEqual(['Ends it', '1 pebble. That empties your row and ends it, 21 to 27.']);
  });

  it("draws my partner's idea without chips or words", () => {
    show(<View {...props(after('1'), 0, { ghost: { t: 'sow', house: 2 } })} />);
    expect(button(9).getAttribute('aria-pressed')).toBe('true');
    expect([chip(), line()]).toEqual([undefined, '']);
  });

  it('a hold shows, on either row, and never sows', () => {
    show(<View {...props(after(''), 0)} />);
    finger('pointerdown', 322, 340); // my house 3
    act(() => void vi.advanceTimersByTime(200));
    expect(line()).toBe('');
    act(() => void vi.advanceTimersByTime(60));
    expect([chip(), line()]).toEqual(['Again', '4 pebbles. The last one lands in your store: go again.']);
    expect(tap).toHaveBeenCalledTimes(1);
    finger('pointerup', 322, 340);
    act(() => button(2).click());
    expect(line()).toBe('');
    expect(propose).not.toHaveBeenCalled();
    act(() => button(2).click()); // the next tap is a tap again
    expect(propose).toHaveBeenCalledTimes(1);

    finger('pointerdown', 422, 140); // their house 3 on the far side
    act(() => void vi.advanceTimersByTime(260));
    expect(line()).toBe('If Robin sows this: lands in their store, and they go again.');
    finger('pointercancel', 422, 140);
    expect(line()).toBe('');
  });

  it('a hold finds the right house on the turned board, and off turn', () => {
    show(<View {...props(after(''), 1)} />);
    finger('pointerdown', 322, 340); // seat 1's own house 3
    act(() => void vi.advanceTimersByTime(260));
    expect(line()).toBe('4 pebbles. The last one lands in your store: go again.');
  });

  it('a quick tap, a drag and a playing board never peek', () => {
    show(<View {...props(after(''), 0)} />);
    finger('pointerdown', 322, 340);
    finger('pointerup', 322, 340);
    act(() => void vi.advanceTimersByTime(400));
    expect(line()).toBe('');
    finger('pointerdown', 322, 340);
    finger('pointermove', 340, 340);
    act(() => void vi.advanceTimersByTime(400));
    expect(line()).toBe('');
    show(<View {...props(after(''), 0, { phase: 'catchup', interactive: false, legal: [] })} />);
    finger('pointerdown', 322, 340);
    act(() => void vi.advanceTimersByTime(400));
    expect(line()).toBe('');
  });
});

describe('the line under the board', () => {
  it('says "Go again." until I touch a house', () => {
    show(<View {...props(after('3'), 0)} />);
    expect(line()).toBe('Go again.');
    act(() => button(0).click());
    expect(line()).toBe('');
    show(<View {...props(after('3'), 1)} />);
    expect(line()).toBe('');
  });

  it('gives the result, but not for a match that was put away', () => {
    show(<View {...props(after('63224126231'), 0)} />);
    expect(line()).toBe('33 to 15, Sam takes it.');
    show(<View {...props(after('632'), 0, { phase: 'over', interactive: false, legal: [] })} />);
    expect(line()).toBe('');
  });
});

it('in practice, warns once about a house the Tide could take', () => {
  const s = { ...after(''), pits: [0, 6, 0, 0, 0, 1, 0, 4, 0, 0, 0, 0, 1, 0] };
  show(<View {...props(s, 0, { hints: true }, 'solo')} />);
  show(<View {...props({ ...s }, 0, { hints: true }, 'solo')} />);
  expect(say.mock.calls).toEqual([['The Tide has its eye on house 2.']]);
  show(<View {...props({ ...s, ply: 9 }, 0, { hints: true })} />);
  expect(say).toHaveBeenCalledTimes(1);
});

it('plays a commit to its end and reports back once', async () => {
  const onPlayed = vi.fn();
  const s = after('');
  const { events } = game.apply(s, { t: 'sow', house: 2 }, 0);
  show(<View {...props(s, 0, { playing: events, onPlayed, interactive: false, legal: [], phase: 'catchup' })} />);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(onPlayed).toHaveBeenCalledTimes(1);
});
