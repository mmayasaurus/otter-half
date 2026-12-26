// @vitest-environment happy-dom
// What taps do on the table, against the real cards kit. The shell around it is played by a few lines of state.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import type { ConfirmPolicy } from '@/kits/table-shell-kit';
import { parseCards } from '@/kits/table-cards-kit';
import { patient } from './connect';
import { TEXT } from './content';
import { def } from './def';
import { Bench, position, type Position, type Props } from './dev/Bench';
import { revealTimes, REVEAL_CAP_MS } from './reveal';
import { decode, game } from './rules';
import type { CrazyEvent, CrazyState } from './rules';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });
// the test page only pretends to animate; without that, everything shows its end at once, as on an old phone
Reflect.deleteProperty(Element.prototype, 'animate');

let root: Root;
let host: HTMLElement;
let id = '';
let count = 0;
let log: [string, string | undefined][];

const show = (state: CrazyState, o: { me?: Seat; policy?: ConfirmPolicy; over?: Partial<Props> } = {}): void =>
  act(() => root.render(<Bench key={id} id={id} state={state} {...o} log={(what, detail) => log.push([what, detail])} />));
const at = (o: Partial<Position> = {}): CrazyState => position({ mine: '7H 2C KS 8D', pile: '4C TH', ...o });
const code = (c: string): number => parseCards(c)[0]!;
const card = (c: string): HTMLElement => host.querySelector<HTMLElement>(`[data-tc-zone="hand"] [data-tc-card="${code(c)}"]`)!;
const tap = (el: HTMLElement | null): void => act(() => el!.click());
const byId = (name: string): HTMLElement | null => host.querySelector(`[data-testid="${name}"]`);
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const isUp = (c: string): boolean => card(c).hasAttribute('data-selected');
const suit = (name: string): HTMLElement => host.querySelector<HTMLElement>(`[data-testid="ce-picker"] [data-suit="${name}"]`)!;
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));

beforeEach(() => {
  id = `bench-${count++}`;
  log = [];
  // nobody is signed in here, so the comfort settings cannot be loaded and the defaults are used
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

describe('a card that fits', () => {
  it('by turns: the first tap offers it, the second plays it', () => {
    show(at());
    tap(card('7H'));
    expect(isUp('7H')).toBe(true);
    expect(said('propose')).toEqual(['p:7H']);
    tap(card('7H'));
    expect(said('propose')).toEqual(['p:7H', 'p:7H']);
  });
  it('live: the first tap only lifts it', () => {
    show(at(), { policy: 'instant-undo' });
    tap(card('7H'));
    expect(isUp('7H')).toBe(true);
    expect(said('propose')).toEqual([]);
    tap(card('7H'));
    expect(said('propose')).toEqual(['p:7H']);
  });
  it('is also played by a tap on the pile', () => {
    show(at(), { policy: 'instant-undo' });
    expect(host.querySelector('[data-testid="ce-pile"] button')).toBeNull();
    tap(card('7H'));
    tap(host.querySelector('[data-testid="ce-pile"] button'));
    expect(said('propose')).toEqual(['p:7H']);
  });
  it('stands higher than the others', () => {
    show(at());
    const high = (c: string): string => card(c).closest<HTMLElement>('[data-hand-index]')!.style.translate;
    expect([high('7H'), high('8D'), high('2C'), high('KS')]).toEqual(['0px -6px', '0px -6px', '', '']);
  });
  it('goes back down on a tap beside it, or Escape', () => {
    show(at());
    tap(card('7H'));
    tap(byId('ce-line'));
    expect(isUp('7H')).toBe(false);
    tap(card('7H'));
    act(() => void card('7H').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })));
    expect(isUp('7H')).toBe(false);
    expect(said('cancel')).toHaveLength(2);
  });
});

describe('a card that does not fit', () => {
  it('says why and settles back', async () => {
    show(at());
    tap(card('KS'));
    expect(said('why')).toEqual(["That's a spade. We're on hearts, or any ten."]);
    expect(said('propose')).toEqual([]);
    await rest(320);
    expect(isUp('KS')).toBe(false);
  });
  it('names whoever asked for the suit', () => {
    show(at({ pile: '4C 8H', suit: 'clubs', by: 1 }));
    tap(card('7H'));
    expect(said('why')).toEqual(['Robin asked for clubs. A club or an eight will do.']);
  });
});

describe('an eight', () => {
  it('asks for a suit before anything is offered', () => {
    show(at(), { policy: 'instant-undo' });
    tap(card('8D'));
    expect(said('propose')).toEqual([]);
    expect([...byId('ce-picker')!.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual([
      'Name spades. You hold 1.', 'Name hearts. You hold 1.', 'Name clubs. You hold 1.', 'Name diamonds. You hold 0.']);
    expect(document.activeElement).toBe(suit('spades'));
    tap(suit('clubs'));
    expect(said('propose')).toEqual(['p:8D>C']);
    expect(suit('clubs').getAttribute('aria-pressed')).toBe('true');
    tap(suit('hearts'));
    expect(said('propose')).toEqual(['p:8D>C', 'p:8D>H']);
  });
  it('closes the picker when it is tapped again', () => {
    show(at());
    tap(card('8D'));
    tap(card('8D'));
    expect(byId('ce-picker')).toBeNull();
    expect(isUp('8D')).toBe(false);
  });
  it('as a last card needs no suit, and only Play lays it down', () => {
    show(at({ mine: '8D' }));
    tap(card('8D'));
    expect(byId('ce-picker')).toBeNull();
    expect(said('propose')).toEqual(['p:8D']);
    expect(said('say')).toEqual([TEXT.lastCard]);
    tap(card('8D'));
    expect(said('propose')).toEqual(['p:8D']);
  });
});

describe('drawing and passing', () => {
  it('draws from the stock or the button, at once', () => {
    show(at({ drawn: 1 }));
    expect(byId('ce-stock')!.getAttribute('aria-label')).toBe('Draw a card. 20 in the stock, 2 draws left this turn.');
    expect(byId('ce-draw')!.textContent).toContain('Draw · 2 left');
    tap(byId('ce-stock'));
    tap(byId('ce-draw'));
    expect(said('propose')).toEqual(['d!', 'd!']);
  });
  it('offers Pass in its place after three', () => {
    show(at({ drawn: 3 }));
    expect(byId('ce-draw')).toBeNull();
    expect(byId('ce-stock')).toBeNull();
    tap(byId('ce-pass'));
    expect(said('propose')).toEqual(['x!']);
  });
  it('says when the pile will be shuffled, and when nothing is left', () => {
    show(at({ stock: 0 }));
    expect(byId('ce-draw')!.textContent).toContain('Shuffle and draw');
    show(at({ stock: 0, reshuffles: 2 }));
    expect(byId('ce-draw')!.textContent).toContain('No more cards');
    expect((byId('ce-draw') as HTMLButtonElement).disabled).toBe(true);
    expect(byId('ce-line')!.textContent).toBe('No cards left to draw. Play what you have.');
  });
});

describe("the partner's turn", () => {
  it('leaves my cards to look at, and hands an eager second tap to the shell', () => {
    show(at({ turn: 1 }));
    expect(byId('ce-table')!.dataset.legal).toBe('');
    expect(byId('ce-draw')).toBeNull();
    tap(card('KS'));
    expect(isUp('KS')).toBe(true);
    expect(said('propose')).toEqual([]);
    tap(card('KS'));
    expect(said('propose')).toEqual(['p:KS']);
  });
  it('never names a card of theirs or of the stock', () => {
    const s = at({ theirs: 5 });
    show(s);
    const shown = new Set([...host.querySelectorAll<HTMLElement>('[data-tc-card]')].map((el) => Number(el.dataset.tcCard)));
    for (const c of [...s.hands[1], ...s.stock]) expect(shown.has(c)).toBe(false);
  });
});

describe('a hint', () => {
  it('is said under the pile and lifts the card a little', () => {
    show(at(), { over: { hint: decode('p:8D>C') } });
    expect(byId('ce-line')!.textContent).toBe('The Tide would play the eight of diamonds and name clubs.');
    expect(card('8D').closest<HTMLElement>('[data-hand-index]')!.style.translate).toBe('0px -14px');
    show(at(), { over: { hint: decode('d') } });
    expect(byId('ce-line')!.textContent).toBe('The Tide would draw.');
  });
});

describe('the badge', () => {
  it('says what to follow, and who named it', () => {
    show(at());
    expect(byId('ce-badge')!.getAttribute('aria-label')).toBe('Suit to follow: hearts.');
    show(at({ pile: '8H', suit: 'spades', by: 1 }));
    expect(byId('ce-badge')!.getAttribute('aria-label')).toBe('Suit to follow: spades, named by Robin.');
  });
});

describe('the end of a hand', () => {
  const end = (o: Partial<Position> = {}): { before: CrazyState; state: CrazyState; events: CrazyEvent[] } => {
    const before = position({ mine: '7H', theirs: '8S KD 3C', pile: '4C TH', scores: [10, 20], handNo: 3, ...o });
    return { before, ...game.apply(before, decode('p:7H'), 0) };
  };
  it('counts what was left, and only the one who did not win can deal', () => {
    const { state } = end();
    show(state, { me: 1 });
    expect(byId('ce-between')!.textContent).toContain('Sam takes hand 3');
    expect(byId('ce-between')!.textContent).toContain('8♠ 50 · 3♣ 3 · K♦ 10 = 63');
    expect(host.querySelector('[data-total]')!.textContent).toBe('63 points');
    tap(byId('ce-deal'));
    expect(said('propose')).toEqual(['n!']);
    id = `${id}b`;
    show(state, { me: 0 });
    expect(byId('ce-deal')).toBeNull();
    expect(byId('ce-deal-wait')!.textContent).toBe('Robin deals the next hand.');
  });
  it('turns the cards up while the shell waits, then lets it go on once', async () => {
    const { before, state, events } = end();
    const playing = [...events];
    show(before, { over: { playing, interactive: false } });
    for (let i = 0; i < 36; i++) await rest(50); // in steps: a render waits for the end of its act
    expect(byId('ce-between')).not.toBeNull();
    expect(said('played')).toHaveLength(1);
    show(before, { over: { playing: null, view: game.viewFor!(state, 0), interactive: false } });
    expect(byId('ce-between')!.dataset.counted).toBe('true');
    expect(host.querySelector('[data-total]')!.textContent).toBe('63 points');
  });
  it('has nobody deal when the match is over', () => {
    show(end({ length: 'single' }).state, { me: 1 });
    expect(byId('ce-deal')).toBeNull();
    expect(byId('ce-deal-wait')).toBeNull();
  });
});

describe('playback', () => {
  it('shows every kind of commit within the time the shell allows', async () => {
    const cases: [Partial<Position>, string][] = [
      [{}, 'p:7H'], [{}, 'p:8D>S'], [{}, 'd'], [{ stock: 0 }, 'd'], [{ mine: '7H 2C' }, 'p:7H'],
    ];
    for (const [o, move] of cases) {
      id = `play-${count++}`;
      log = [];
      const before = at(o);
      const { events } = game.apply(before, decode(move), 0);
      show(before, { over: { playing: [...events], interactive: false } });
      const limit = 1500 + 350 * events.length;
      const t = Date.now();
      while (said('played').length === 0 && Date.now() - t < limit) await rest(50);
      expect(said('played'), move).toHaveLength(1);
      act(() => root.render(null));
    }
  });
  it('shows nothing of a card the other side draws', async () => {
    const before = at({ turn: 1 });
    const { events } = game.apply(before, decode('d'), 1);
    const masked = events.map((e) => (e.t === 'draw' ? { t: e.t, seat: e.seat, nth: e.nth, stock: e.stock } : e)) as CrazyEvent[];
    show(before, { over: { playing: masked, interactive: false } });
    await rest(100);
    expect([...host.querySelectorAll<HTMLElement>('[data-tc-clone]')].map((el) => el.dataset.tcClone)).toEqual(['back']);
    await rest(500);
    expect(said('played')).toHaveLength(1);
  });
});

describe('the count', () => {
  it('fits the time, with a longer beat on an eight', () => {
    expect(revealTimes(parseCards('8S KD 3C'))).toEqual([320, 500, 680]);
    expect(revealTimes(parseCards('AS 2S 3S 4S 5S 6S 7S 9S TS JS QS KS')).at(-1)).toBe(REVEAL_CAP_MS);
    expect(revealTimes([])).toEqual([]);
  });
});

describe('what the shell gets', () => {
  it('two presets, one choice and nothing that is not built', () => {
    expect(def.presets.map((x) => [x.id, x.title])).toEqual([['classic', 'Classic to 100'], ['quick', 'Single hand']]);
    expect(def.ruleSpecs.map((x) => x.key)).toEqual(['length']);
    expect(def.rulesPages.filter((x) => x.demo)).toHaveLength(4);
    expect(def.bot!.card!('surge').facts.join(' ')).toContain('Counts suits');
  });
  it('a Tide that leaves time to look before it deals', async () => {
    const choose = vi.fn(async () => ({ t: 'next' as const }));
    const handle = patient({ choose, dispose: vi.fn() }, 200);
    const s = { ...at(), phase: 'between' as const };
    const deal = handle.choose(s, 0, 'ripple', 'x');
    await rest(80);
    expect(choose).not.toHaveBeenCalled();
    await deal;
    expect(choose).toHaveBeenCalledTimes(1);
    await handle.choose(at(), 0, 'ripple', 'x');
    expect(choose).toHaveBeenCalledTimes(2);
    expect(await handle.hint!(s, 0)).toBeNull();
  });
});

describe('without motion', () => {
  it('speed off still tells the shell when a commit has been shown', async () => {
    const before = at();
    show(before, { over: { playing: [...game.apply(before, decode('p:7H'), 0).events], interactive: false, comfort: { ...DEFAULT_COMFORT, speed: 'off' } } });
    await rest(60);
    expect(said('played')).toHaveLength(1);
  });
});
