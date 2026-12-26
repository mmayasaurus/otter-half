// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPref } from '@/core/prefs';
import { DEFAULT_COMFORT } from '@/kits/table-core-kit';
import { parseCards } from '@/kits/table-cards-kit';
import { Bench, finish, fresh, run, table, type Props } from './dev/Bench';
import { all, byTest, cleanup, click, eventually, get, render } from './dev/dom';
import { game, type CribState } from './rules';
import { comboKey, showScore } from './score';

const D2 = (scores?: [number, number]): CribState => table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD', scores);
const SHOW = (rules = {}): ReturnType<typeof finish> => finish(table('7S 7H 8D KC', '5D 5C 6S JH', '9H', '2S 4S 8C QD', [38, 44], rules));
const STILL = { comfort: { ...DEFAULT_COMFORT, speed: 'off' as const } } as Partial<Props>;

let log: string[] = [];
const note = (what: string, detail?: string): void => void log.push(detail === undefined ? what : `${what} ${detail}`);
// the test page only pretends to animate; without that everything shows its end at once, as on an old phone
Reflect.deleteProperty(Element.prototype, 'animate');
let id = '';
let n = 0;
beforeEach(() => {
  log = [];
  id = `t${n++}`;
});
afterEach(cleanup);

const hand = (): HTMLElement => document.querySelector<HTMLElement>('[data-tc-zone="hand"]')!;
const card = (name: RegExp): HTMLElement => get('button', name, hand());
const blocks = (panel: HTMLElement): HTMLElement[] => [...panel.querySelectorAll<HTMLElement>('[data-testid="show-block"]')];
const cards = (): HTMLElement[] => [...hand().querySelectorAll<HTMLElement>('[data-hand-index] button')];
const show = (state: CribState, o: { me?: 0 | 1; over?: Partial<Props> } = {}): void =>
  render(<Bench id={id} state={state} me={o.me} over={{ ...STILL, ...o.over }} log={note} />);

describe('discarding', () => {
  it('proposes two slots in deal order, lowers the first for a third, and drops with one', async () => {
    const s = fresh();
    show(s);
    await eventually(() => expect(cards()).toHaveLength(6));
    click(cards()[0]!);
    expect(document.body.textContent).toContain('And one more.');
    click(cards()[1]!);
    click(cards()[2]!);
    const code = (a: number, b: number): string => {
      const order = [...s.hand[0]].sort((x, y) => (x % 13) - (y % 13) || x - y);
      return `propose c:${[order[a]!, order[b]!].map((c) => s.hand[0].indexOf(c)).sort().join('')}`;
    };
    expect(log).toEqual([code(0, 1), code(1, 2)]);
    expect(document.body.textContent).toContain('Keeping');
    click(cards()[1]!);
    expect(log.at(-1)).toBe('cancel');
    expect(document.body.textContent).toContain('And one more.');
  });

  it('never puts a hidden card in the page', async () => {
    const s = run(fresh(), 'c:03').s;
    show(s, { me: 1 });
    await eventually(() => expect(cards()).toHaveLength(6));
    const seen = [...document.querySelectorAll('[data-tc-card]')].map((el) => Number(el.getAttribute('data-tc-card')));
    const secret = [...s.hand[0], ...s.laid[0], s.cut];
    expect(seen.filter((c) => secret.includes(c))).toEqual([]);
    expect(byTest('crib')!.getAttribute('data-count')).toBe('2');
    expect(get('img', "Sam's crib, 2 cards, face down")).toBeTruthy();
  });
});

describe('laying cards', () => {
  it('lifts, previews and lays on the second tap or with the well', () => {
    show(run(D2(), '7S 8S').s);
    click(card(/nine of clubs/i));
    expect(log).toEqual(['propose p:9C']);
    const well = get('button', /^Lay the nine of clubs, count 24, 3 points$/i);
    click(well);
    expect(log.at(-1)).toBe('direct p:9C');
    click(card(/nine of clubs/i));
    expect(log.at(-1)).toBe('direct p:9C');
  });

  it('asks for the button every time when the member wants that', () => {
    show(run(D2(), '7S 8S').s, { over: { comfort: { ...DEFAULT_COMFORT, speed: 'off', confirm: 'always' } } });
    click(card(/nine of clubs/i));
    click(card(/nine of clubs/i));
    expect(log.filter((x) => x.startsWith('direct'))).toEqual([]);
  });

  it('explains a card that does not fit, and asks for a card first', () => {
    const s = table('7S 8H 9C KD', '8S 7D 6C 2H', 'QH', 'AS 3D 4C JD');
    const pile = parseCards('TS 9S').map((c) => ({ c, by: 1 as const }));
    show({ ...s, pile });
    click(card(/king of diamonds/i));
    expect(log).toContain('propose p:KD');
    cleanup();
    log = [];
    id += 'b';
    show({ ...s, pile: parseCards('TS JC 3S').map((c) => ({ c, by: 1 as const })), hand: [parseCards('7S 8H KD 9C'), s.hand[1]] });
    click(card(/king of diamonds/i));
    expect(log).toContain('why That would make 33. The count stops at 31.');
    click(document.querySelector<HTMLElement>('button[data-well]')!);
    expect(log.at(-1)).toBe('why Pick a card first.');
  });

  it('offers the one card that fits, and says go when nothing does', async () => {
    const s = D2();
    show({ ...s, pile: parseCards('TS JC 3S').map((c) => ({ c, by: 1 as const })), hand: [parseCards('KD 8H 9C'), s.hand[1]] });
    await eventually(() => expect(log).toEqual(['propose p:8H']));
    cleanup();
    log = [];
    id += 'b';
    show({ ...s, pile: parseCards('TS JC 9S').map((c) => ({ c, by: 1 as const })), hand: [parseCards('KD 8H 9C'), s.hand[1]] });
    click(get('button', 'Say go'));
    expect(log.at(-1)).toBe('direct g');
  });

  it('plays a commit and calls back once', async () => {
    const before = run(D2(), '7S 8S').s;
    const { events } = run(before, '9C');
    const done = vi.fn();
    show(before, { over: { playing: events, onPlayed: done, interactive: false } });
    await eventually(() => expect(done).toHaveBeenCalledTimes(1));
    expect(byTest('count')!.getAttribute('data-count')).toBe('24');
    expect(byTest('crib-caption')!.textContent).toContain('Run of three for 3');
  });
});

describe('the show', () => {
  it('stays until it is dismissed, hides the next hand, and lifts exactly the cards of a chip', async () => {
    const { s } = SHOW();
    show(s);
    const panel = byTest('show-panel')!;
    expect(cards()).toHaveLength(0);
    expect(blocks(panel).map((x) => x.getAttribute('data-points'))).toEqual(s.show!.parts.map((x) => String(x.pts)));
    const first = s.show!.parts[0]!;
    const combos = showScore(first.cards, s.show!.cut, false).combos;
    const block = blocks(panel)[0]!;
    for (const chip of all('button', /./, block)) {
      click(chip);
      const up = [...block.querySelectorAll('[data-lifted] [data-tc-card]')].map((el) => Number(el.getAttribute('data-tc-card'))).sort((a, b) => a - b);
      expect(combos.map((c) => [...c.cards].sort((a, b) => a - b).join())).toContain(up.join());
    }
    click(get('button', 'On to the next deal', panel));
    await eventually(() => expect(cards()).toHaveLength(6));
    expect(byTest('show-panel')).toBeNull();
    // and again on purpose
    click(get('button', 'Last count'));
    expect(byTest('show-panel')!).toBeTruthy();
    click(get('button', 'Back to the table'));
    expect(byTest('show-panel')).toBeNull();
  });

  it('opens already while the last commit is being played', async () => {
    const { before, s, events, seat } = SHOW();
    const done = vi.fn();
    const me = seat;
    const view = game.viewFor!(before, me);
    const newest = game.viewFor!(s, me);
    const session = { matchId: id, mode: 'partner', seats: [0, 1].map((x) => ({ seat: x, who: `m${x}`, name: '', otter: null })), me, view: newest, busy: false, online: true, commitNo: 9 };
    show(before, { me, over: { view, session: session as unknown as Props['session'], playing: events, onPlayed: done, interactive: false } });
    await eventually(() => expect(done).toHaveBeenCalledTimes(1));
    expect(byTest('show-panel')!).toBeTruthy();
  });

  it('says what did not have to be counted', async () => {
    const { s } = finish(table('7S 7H 8D KC', '5D 5C 6S JH', '9H', '2S 4S 8C QD', [108, 90]));
    expect(s.over).toEqual({ winner: 0, reason: 'hand' });
    show(s, { me: 1 });
    expect(document.body.textContent.match(/Not needed: Sam was already home\./g)).toHaveLength(2);
    expect(get('button', 'Back to the table')).toBeTruthy();
  });
});

describe('Count it yourself', () => {
  it('takes claims, keeps them, and never shows a total', async () => {
    const { s } = SHOW({ countIt: true });
    show(s, { me: 0 });
    const panel = byTest('count-panel')!;
    expect(byTest('show-panel')).toBeNull();
    const pick = (...names: RegExp[]): void => names.forEach((name) => click(get('button', name, panel)));
    const submit = (): void => click(get('button', 'Count these', panel));
    pick(/king of clubs/i, /seven of spades/i);
    submit();
    expect(log.at(-1)).toBe('why Nothing in that mix. Try another.');
    pick(/king of clubs/i, /seven of hearts/i); // king down, both sevens up
    submit();
    expect(log.at(-1)).toBe('say A pair for 2');
    expect(byTest('count-found')!.textContent).toBe('2 so far');
    expect(panel.textContent).not.toContain(String(s.show!.max[0]));
    click(get('button', "That's all I see", panel));
    expect(log.at(-1)).toBe('direct n:2');
    cleanup();
    // the phone was locked and opened again
    show(s, { me: 0 });
    expect(byTest('count-found')!.textContent).toBe('2 so far');
    cleanup();
    show(game.apply(s, { t: 'count', found: 2 }, 0).state, { me: 0 });
    expect(get('heading').textContent).toContain(`You found 2 of ${s.show!.max[0]}.`);
    expect(document.querySelectorAll('[data-chip^="missed-"]').length).toBeGreaterThan(0);
  });

  it('does not lose claims of an older deal into a new one', async () => {
    const { s } = SHOW({ countIt: true });
    const all = showScore(s.show!.parts[0]!.cards, s.show!.cut, false).combos.map(comboKey);
    act(() => setPref(`table-cribbage.count.${id}`, { dealNo: 77, hand: all, crib: [] }));
    show(s, { me: 0 });
    expect(byTest('count-found')!.textContent).toBe('0 so far');
  });
});
