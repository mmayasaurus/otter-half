// @vitest-environment happy-dom
// What taps do on the real board and dice kits. The shell around the View is played by a few lines of state.
import { act, useState, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TableSession, TurnRecord } from '@/kits/table-core-kit';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { DICE_COPY } from '@/kits/table-dice-kit';
import { cellAt, dotSpot, lastMarks, ownAt } from './board';
import { TEXT, WHY } from './content';
import type { Pts } from './moves';
import type { Props } from './playback';
import { luckOf, scoreLines } from './result';
import { encode, game, legalMoves, newState, type BgEvent, type BgMove, type BgState } from './rules';
import { side } from './testkit';
import { View } from './View';

// happy-dom has half of the Web Animations API, which the motion library trips over; without it everything just lands
Reflect.deleteProperty(Element.prototype, 'animate');
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let root: Root;
let host: HTMLElement;
let said: string[];
let proposals: { move: string; direct: boolean }[];
let problems: unknown[][];
let update: (p: Partial<Props>) => void;

const START = newState({ start: 'classic' }, { seed: 'bg-1', n: 0 });
const at = (mine: string, theirs: string, dice: [number, number] | null, o: Partial<BgState> = {}): BgState => ({
  ...START, pts: [side(mine), side(theirs)] as [Pts, Pts], phase: dice ? 'move' : 'roll', turn: 0, dice, turnNo: 4, last: { seat: 1, dice: [2, 1], steps: [] }, ...o,
});
const G1 = (dice: [number, number], turn: Seat = 0): BgState => {
  const open = '24:2 13:5 8:3 6:5';
  return at(open, open, dice, { turn });
};
const seat = (n: Seat, me: Seat) => ({ seat: n, who: `m${n}`, name: n === 0 ? 'Sam' : 'Robin', color: '#333333', otter: null, isMe: n === me });

function Table({ view, me, over }: { view: BgState; me: Seat; over: Partial<Props> & { online?: boolean } }): ReactElement {
  const [proposed, setProposed] = useState<BgMove | null>(null);
  const [extra, setExtra] = useState(over);
  update = (p) => setExtra((e) => ({ ...e, ...p }));
  const now = extra.view ?? view;
  const interactive = extra.interactive ?? now.turn === me;
  const { online = true, ...rest } = extra;
  const session = {
    matchId: 'x', mode: 'partner', seats: [seat(0, me), seat(1, me)], outcome: null, me, view: now, commitNo: 3, online, fair: { words: ['kelp', 'drift', 'cove', 'tern'] },
    history: () => Promise.resolve([]),
  } as unknown as Props['session'];
  return (
    <View
      session={session} view={now} me={me} legal={interactive ? legalMoves(now, me) : []} interactive={interactive} playing={null} onPlayed={() => undefined}
      propose={(m, o) => {
        proposals.push({ move: encode(m), direct: o?.direct === true });
        if (m.t === 'play') setProposed(m);
      }}
      proposed={proposed} cancel={() => setProposed(null)} ghost={null} hint={null} comfort={{ ...DEFAULT_COMFORT, speed: 'off' }} hints
      why={(line) => void said.push(line)} say={(line) => void said.push(line)} phase={now.over ? 'over' : interactive ? 'play' : 'waiting'} names={['Sam', 'Robin']}
      lastEvents={null} policyFor={() => 'preview'} {...rest}
    />
  );
}

async function show(view: BgState, me: Seat = 0, over: Partial<Props> & { online?: boolean } = {}): Promise<void> {
  await act(async () => root.render(<Table view={view} me={me} over={over} />));
}
const cell = (id: number): HTMLElement => host.querySelector<HTMLElement>(`button[data-tb-cell="${id}"]`)!;
const tap = (own: number, me: Seat = 0): Promise<void> => act(async () => cell(cellAt(me, own)).click());
const label = (own: number, me: Seat = 0): string => cell(cellAt(me, own)).getAttribute('aria-label')!;
const dice = (): string[] => [...host.querySelectorAll('[data-bg-die]')].map((el) => el.getAttribute('aria-label')!);
const tapDie = (i: number): Promise<void> => act(async () => host.querySelectorAll<HTMLElement>('[data-bg-die]')[i]!.click());
const data = (name: string): string => host.querySelector<HTMLElement>('[data-testid="bg"]')!.dataset[name]!;
const button = (name: RegExp): HTMLElement | undefined => [...host.querySelectorAll('button')].find((b) => name.test(b.getAttribute('aria-label') ?? b.textContent));

beforeEach(() => {
  said = [];
  proposals = [];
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

describe('spending the dice', () => {
  it('a tap plays the higher die, a second one carries on, and the turn is offered as a whole', async () => {
    await show(G1([3, 6]));
    expect(dice()).toEqual(['3, unused', '6, unused, plays first']);
    expect(label(24)).toBe('24 point, 2 of yours, can move');
    await tap(24);
    expect(data('pips')).toBe('161,167');
    expect(dice()).toEqual(['3, unused, plays first', '6, used. Activate to step back.']);
    expect([said.at(-1), proposals]).toEqual(['24 to 18, 3 left to play', []]);
    await tap(18);
    expect(data('pips')).toBe('158,167');
    expect(proposals).toEqual([{ move: 'x6r3', direct: false }]);
    expect(said.at(-1)).toBe('18 to 15, ready to end your turn');
    await tap(13);
    expect(said.at(-1)).toBe(WHY.spent(false));
  });
  it('a used die steps back exactly one step, also from a finished turn', async () => {
    await show(G1([3, 6]));
    await tap(24);
    await tap(18);
    await tapDie(0);
    expect(data('pips')).toBe('161,167');
    expect(said.at(-1)).toBe('Stepped back to the 18');
    expect(dice()[0]).toBe('3, unused, plays first');
    await tapDie(1);
    expect(data('pips')).toBe('167,167');
  });
  it('Undo in the bar takes all of it back', async () => {
    await show(G1([3, 6]));
    await tap(24);
    await tap(18);
    await act(async () => update({ proposed: null }));
    expect(data('pips')).toBe('167,167');
  });
  it('keeps the finished turn on the board while it is being sent', async () => {
    await show(G1([3, 6]));
    await tap(24);
    await tap(18);
    await act(async () => update({ proposed: null, interactive: false }));
    expect(data('pips')).toBe('158,167');
    await act(async () => update({ interactive: true })); // it was refused
    expect(data('pips')).toBe('167,167');
  });
  it('a die I ask for is never swapped for the other one', async () => {
    await show(G1([6, 5]));
    await tapDie(1);
    expect(dice()).toEqual(['6, unused', '5, unused, plays first']);
    await tap(24);
    expect(data('pips')).toBe('167,167');
    expect(said.at(-1)).toBe(WHY.held('Robin', [19]));
    expect(host.querySelectorAll('[data-bg-ring]').length).toBeGreaterThan(0);
  });
  it('shows a double as four dice', async () => {
    await show(G1([2, 2]));
    expect(dice()).toHaveLength(4);
    await tap(13);
    expect(dice().map((d) => d.includes('used.'))).toEqual([true, false, false, false]);
  });
  it('steps back over a bump: both checkers return', async () => {
    await show(at('8:1 1:1', '21:1 1:2', [4, 1]));
    const before = data('pips');
    await tap(8);
    expect(label(25)).toContain('empty');
    expect(cell(25).getAttribute('aria-label')).toBe("Bar, 1 of Robin's");
    await tapDie(0);
    expect(data('pips')).toBe(before);
  });
  it('drops the steps when the match is called off or put away', async () => {
    for (const phase of ['over', 'shelved'] as const) {
      await act(async () => root.render(null));
      await show(G1([3, 6]));
      await tap(24);
      await act(async () => update({ phase, interactive: false }));
      expect(data('pips')).toBe('167,167');
    }
  });
});

describe('rolling', () => {
  it('the button rolls directly; the board only explains', async () => {
    await show(at('6:5', '6:5', null));
    await tap(6);
    expect([said, proposals]).toEqual([[WHY.rollFirst], []]);
    await act(async () => button(/^Roll\./)!.click());
    expect(proposals).toEqual([{ move: 'r', direct: true }]);
  });
  it('without a connection nothing is sent', async () => {
    await show(at('6:5', '6:5', null), 0, { online: false });
    await act(async () => button(/^Roll\./)!.click());
    expect([said, proposals]).toEqual([[DICE_COPY.offline], []]);
  });
  it('says that the roll is still there when I come back to it', async () => {
    await show(G1([3, 6]));
    expect(said).toEqual([TEXT.stillHere]);
  });
  it('tells both phones how the opening went, and offers no Roll', async () => {
    const view: BgState = { ...G1([3, 6], 1), opening: [[3, 3], [3, 6]], turnNo: 0, last: null };
    for (const me of [0, 1] as const) {
      await act(async () => root.render(null));
      await show(view, me);
      expect(host.querySelector('[data-bg-opening]')!.textContent).toBe('You tied on 3s first. Opening roll: Sam 3, Robin 6. Robin starts with both.');
      expect(button(/^Roll/)).toBeUndefined();
      expect(said.pop()).toContain('kelp, drift, cove, tern');
    }
  });
});

describe('what the board says', () => {
  it('counts ties at the opening once each', () => {
    expect(TEXT.opening([[2, 2], [5, 5], [2, 2], [2, 6]], ['Sam', 'Robin'])).toBe('You tied on 2s twice and 5s first. Opening roll: Sam 2, Robin 6. Robin starts with both.');
  });
  it('names every place in the numbers of the one who looks', async () => {
    await show(at('8:3 6:2 bar:1 off:4', '8:2 24:1 off:2', [6, 5], { turn: 0 }), 0);
    expect([label(8), label(17), label(5), label(25), label(0)]).toEqual([
      '8 point, 3 of yours', "17 point, 2 of Robin's, blocked", '5 point, empty', 'Bar, 1 of yours, comes in first', 'Your shelf, 4 home',
    ]);
    expect(cell(27).getAttribute('aria-label')).toBe("Robin's shelf, 2 home");
    expect(host.querySelector('[data-bg-strip] .sr-only')!.textContent).toBe('You have 61 pips to go, Robin has 40');
  });
  it('shows both sides their own home at the same place', async () => {
    await show(G1([3, 6], 1), 1);
    expect(label(24, 1)).toBe('24 point, 2 of yours, can move');
    expect(cellAt(1, 24)).toBe(cellAt(0, 1));
    for (const me of [0, 1] as const) for (let own = 0; own <= 25; own++) expect(ownAt(me, cellAt(me, own))).toBe(own);
    expect(dotSpot(cellAt(1, 6), 2, true)).toEqual(dotSpot(cellAt(0, 6), 2, false));
  });
  it('marks where the last play began and ended, each checker once', () => {
    const pts = [side('6:5'), side('10:1 8:1')] as const;
    const last = { seat: 1 as Seat, dice: [3, 3] as [number, number], steps: [{ from: 16, to: 13, die: 3, hit: false }, { from: 13, to: 10, die: 3, hit: false }] };
    expect(lastMarks(last, pts)).toEqual([{ cell: cellAt(1, 16), kind: 'last-from' }, { cell: cellAt(1, 10), kind: 'last-to' }]);
  });
  it('one good roll', async () => {
    await show(at('3:1 1:1 off:13', '6:5 off:10', null));
    expect(host.querySelector('[data-bg-strip]')!.textContent).toContain(TEXT.oneGoodRoll);
  });
});

describe('playback', () => {
  const played = async (view: BgState, events: BgEvent[], me: Seat = 0): Promise<number> => {
    let done = 0;
    await show(view, me, { interactive: false, playing: events, onPlayed: () => void (done += 1) });
    for (let i = 0; i < 40 && !done; i++) await act(async () => new Promise((resolve) => setTimeout(resolve, 25)));
    return done;
  };
  it('a roll that fits nowhere tumbles, says so and ends once', async () => {
    expect(await played(at('bar:1 6:1', '6:2 5:2 4:2 3:2 2:2 1:2', null), [{ t: 'roll', seat: 0, dice: [6, 5] }, { t: 'blocked', seat: 0, onBar: true }])).toBe(1);
    expect(said).toContain(TEXT.noWayIn);
    expect(host.querySelector('[data-bg-dice]')!.getAttribute('data-bg-dice')).toBe('6,5');
  });
  it("plays the other side's steps, a bump and the end", async () => {
    const view = at('5:1 3:1', '22:1 24:1', [2, 1], { turn: 1 });
    expect(await played(view, [
      { t: 'step', seat: 1, from: 22, to: 20, die: 2, hit: true }, { t: 'step', seat: 1, from: 24, to: 23, die: 1, hit: false },
    ])).toBe(1);
  });
});

describe('the result card', () => {
  const turn = (n: number, seat: Seat, events: BgEvent[]): TurnRecord<BgMove, BgEvent> => ({ n, seat, by: `m${seat}`, move: { t: 'roll' }, events, at: 0 } as unknown as TurnRecord<BgMove, BgEvent>);
  const turns = [
    turn(1, 0, [{ t: 'roll', seat: 0, dice: [6, 6] }, { t: 'blocked', seat: 0, onBar: true }]),
    turn(2, 1, [{ t: 'roll', seat: 1, dice: [2, 1] }]),
    turn(3, 1, [{ t: 'step', seat: 1, from: 6, to: 4, die: 2, hit: false }]),
    turn(4, 0, [{ t: 'roll', seat: 0, dice: [3, 1] }, { t: 'blocked', seat: 0, onBar: false }]),
    turn(5, 1, [{ t: 'roll', seat: 1, dice: [5, 5] }]),
    turn(6, 0, [{ t: 'roll', seat: 0, dice: [4, 4] }]),
  ];
  it('counts doubles and turns without a move exactly', () => {
    const report = luckOf(turns, START, ['Sam', 'Robin']);
    expect(report.lines.at(-1)).toEqual({ label: 'Turns with no move', values: ['2', '0'] });
    const doubles = report.lines.find((l) => /double/i.test(l.label))!;
    expect(doubles.values).toEqual(['2 of 3', '1 of 2']);
    expect(report.lines).toHaveLength(4);
  });
  it('says how big the win was, beside the winner only', () => {
    const over = { ...at('off:15', '6:9 off:0 bar:1', null), phase: 'over' as const, over: { winner: 0 as Seat, value: 3 as const } };
    expect(scoreLines(over).map((l) => l.values)).toEqual([[15, 0], [0, 79], [0, 0], ['Backgammon · counts triple', '']]);
    expect(game.outcome(over)).toMatchObject({ kind: 'win' });
  });
});
