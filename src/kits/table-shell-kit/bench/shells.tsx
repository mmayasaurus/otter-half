// Bench game 2, hidden information: draw shells into a closed hand, or stop. The higher hand wins.
import type { ReactElement } from 'react';
import { HIDDEN, IllegalMoveError, nextInt, otherSeat, shuffled } from '@/kits/table-core-kit';
import type { Seat, TableGame } from '@/kits/table-core-kit';
import type { RulesPage, ShellBotHandle, TableGameDef, ViewProps } from '../types';
import { usePlayEvents } from '../usePlayEvents';

export type Hands = { stock: number[]; hands: [number[], number[]]; turn: Seat; stopped: [boolean, boolean] };
export type Draw = { t: 'draw' } | { t: 'stop' };
export type Drawn = { t: 'draw'; seat: Seat; secret?: { shell: number } } | { t: 'stop'; seat: Seat };

const FULL = 4;
/** Far from every other number on the screen, so a test can look for one that leaked. */
export const SHELL_BASE = 700;
const over = (s: Hands): boolean => s.stopped[0] && s.stopped[1];
const total = (hand: number[]): number => hand.reduce((a, b) => a + (b - SHELL_BASE), 0);

const game: TableGame<Hands, Draw, Drawn, Record<string, never>> = {
  id: 'table-deciders', version: 1,
  setup(_rules, seed, ctx) {
    const [stock] = shuffled(seed, Array.from({ length: 12 }, (_, i) => SHELL_BASE + i + 1));
    return { stock, hands: [[], []], turn: ctx.firstSeat, stopped: [false, false] };
  },
  toMove: (s) => (over(s) ? null : s.turn),
  legalMoves: (s, seat) => (over(s) || s.turn !== seat ? [] : s.hands[seat].length < FULL ? [{ t: 'draw' }, { t: 'stop' }] : [{ t: 'stop' }]),
  apply(s, m, seat) {
    if (over(s) || s.turn !== seat) throw new IllegalMoveError('The basket is on the other side just now.');
    const hands: Hands['hands'] = [s.hands[0].slice(), s.hands[1].slice()];
    const stopped: Hands['stopped'] = [s.stopped[0], s.stopped[1]];
    let { stock } = s;
    let event: Drawn;
    if (m.t === 'draw') {
      if (hands[seat].length >= FULL) throw new IllegalMoveError('Four shells is a full paw. Time to stop.');
      const shell = stock[0]!;
      stock = stock.slice(1);
      hands[seat].push(shell);
      event = { t: 'draw', seat, secret: { shell } };
    } else {
      stopped[seat] = true;
      event = { t: 'stop', seat };
    }
    const next = otherSeat(seat);
    return { state: { stock, hands, stopped, turn: stopped[next] ? seat : next }, events: [event] };
  },
  outcome(s) {
    if (!over(s)) return null;
    const [a, b] = [total(s.hands[0]), total(s.hands[1])];
    return a === b ? { kind: 'draw', reason: 'level' } : { kind: 'win', winner: a > b ? 0 : 1, reason: 'higher-hand', margin: Math.abs(a - b) };
  },
  viewFor(s, viewer) {
    if (over(s)) return s;
    const hide = (list: number[]): number[] => list.map(() => HIDDEN);
    return { ...s, stock: hide(s.stock), hands: [viewer === 0 ? s.hands[0] : hide(s.hands[0]), viewer === 1 ? s.hands[1] : hide(s.hands[1])] };
  },
  reveals: (_s, m) => m.t === 'draw',
  describe: (e, names) => (e.t === 'draw' ? `${names[e.seat]} draws from the basket.` : `${names[e.seat]} stops there.`),
};

const PAGES: RulesPage[] = [
  { title: 'The basket', body: 'Twelve shells, worth **1 to 12**. On your go, draw one or stop.' },
  { title: 'Keep it quiet', body: 'Your shells stay in your own paw until you have **both** stopped.' },
  { title: 'Show paws', body: 'The higher total takes it. Four shells is a full paw.' },
];

function Hand({ list, open }: { list: number[]; open: boolean }): ReactElement {
  return (
    <ul className="flex min-h-16 justify-center gap-2">
      {list.map((n, i) => (
        <li key={i} className={`flex h-16 w-12 items-center justify-center rounded-control border-2 font-display text-lg font-bold ${open && n !== HIDDEN ? 'border-shell bg-shell-soft' : 'border-line-strong bg-surface-2'}`}>
          {open && n !== HIDDEN ? <span data-shell={n}>{n - SHELL_BASE}</span> : <span aria-label="Face down">·</span>}
        </li>
      ))}
    </ul>
  );
}

function View(p: ViewProps<Hands, Draw, Drawn>): ReactElement {
  usePlayEvents(p.playing, p.onPlayed, () => new Promise((done) => setTimeout(done, 250)));
  const them = otherSeat(p.me);
  return (
    <div className="flex size-full flex-col items-center justify-center gap-6 px-4" data-interactive={p.interactive} data-proposed={p.proposed?.t ?? ''} data-hands={`${p.view.hands[p.me].length}/${p.view.hands[them].length}`}>
      <Hand list={p.view.hands[them]} open />
      <button type="button" aria-label="Draw a shell" onClick={() => p.propose({ t: 'draw' })} className={`flex h-24 w-32 flex-col items-center justify-center rounded-card border-2 bg-surface-2 font-semibold ${p.proposed?.t === 'draw' ? 'border-primary' : 'border-line-strong'}`}>
        <span className="font-display text-2xl">{p.view.stock.length}</span>in the basket
      </button>
      <Hand list={p.view.hands[p.me]} open />
      <button type="button" onClick={() => p.propose({ t: 'stop' }, { direct: true })} className="min-h-11 rounded-pill border-2 border-line-strong bg-surface px-5 font-bold">Stop there</button>
    </div>
  );
}

const connect = (): ShellBotHandle<Hands, Draw> => ({
  choose: (view, seat, _level, seed) => {
    const legal = game.legalMoves(view, seat);
    return new Promise((resolve) => setTimeout(() => resolve(legal[nextInt({ seed, n: 0 }, legal.length)[0]]!), 600));
  },
  dispose: () => {},
});

export const shells: TableGameDef<Hands, Draw, Drawn, Record<string, never>> = {
  game, ruleSpecs: [], presets: [{ id: 'classic', title: 'Classic', blurb: 'Twelve shells, four in a paw.', kind: 'classic', rules: {} }], rulesPages: PAGES, View,
  bot: { connect, levels: ['ripple', 'swell'] },
  luck: (turns, final, names) => {
    const drew = (seat: Seat): number => turns.filter((t) => t.seat === seat && t.events.some((e) => e.t === 'draw')).length;
    const average = (seat: Seat): string => (final.hands[seat].length ? (total(final.hands[seat]) / final.hands[seat].length).toFixed(1) : '–');
    const lucky = total(final.hands[0]) >= total(final.hands[1]) ? 0 : 1;
    return {
      headline: `The basket liked ${names[lucky]}.`,
      lines: [{ label: 'Shells drawn', values: [String(drew(0)), String(drew(1))] }, { label: 'Average shell', values: [average(0), average(1)], expected: '6.5' }],
    };
  },
};
