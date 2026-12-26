// @vitest-environment happy-dom
// What taps do at the table, against the real cards kit. The shell around it is played by a few lines of state.
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardStyleProvider, cardCode, parseCards } from '@/kits/table-cards-kit';
import { DEFAULT_COMFORT, type Seat } from '@/kits/table-core-kit';
import { COACH, PANEL, UI, WHY } from './content';
import { coach, def } from './def';
import { Bench, type Props } from './dev/Bench';
import { NAMES, play, position, readyToKnock } from './dev/positions';
import { decode, game, type GinEvent, type GinState } from './rules';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// the test page only pretends to animate; without that, everything shows its end at once, as on an old phone
Reflect.deleteProperty(Element.prototype, 'animate');

const STILL = { ...DEFAULT_COMFORT, speed: 'off' } as const;
const STYLE = { fourColour: false, largeIndex: false, back: 'kelp-weave', drag: true, speed: 'off', leftHanded: false } as const;

let root: Root;
let host: HTMLElement;
let id = '';
let count = 0;
let log: [string, string | undefined][];
let problems: unknown[][];

const show = (state: GinState, me: Seat = 0, over: Partial<Props> = {}): void => act(() => root.render(
  <CardStyleProvider value={STYLE}><Bench key={id} id={id} state={state} me={me} over={{ comfort: STILL, ...over }} log={(what, detail) => log.push([what, detail])} /></CardStyleProvider>,
));
const zone = (name: string): HTMLElement => host.querySelector<HTMLElement>(`[data-tc-zone="${name}"]`)!;
const byTest = (name: string): HTMLElement | null => host.querySelector(`[data-testid="${name}"]`);
const id0 = (code: string): number => parseCards(code)[0]!;
const cardOf = (code: string): HTMLElement => zone('hand').querySelector<HTMLElement>(`[data-tc-card="${id0(code)}"]`)!;
const tapCard = (code: string): void => act(() => (cardOf(code).closest('button') ?? cardOf(code).querySelector('button') ?? cardOf(code)).click());
const press = (name: string): void => act(() => {
  const button = [...host.querySelectorAll('button')].find((b) => b.textContent.trim() === name || b.getAttribute('aria-label') === name);
  if (!button) throw new Error(`no button "${name}"`);
  button.click();
});
const tapPile = (name: 'stock' | 'discard'): void => act(() => {
  const el = zone(name);
  (el.matches('button') ? el : (el.querySelector('button') ?? el.closest('button')))!.click();
});
const said = (what: string): (string | undefined)[] => log.filter(([kind]) => kind === what).map(([, detail]) => detail);
const total = (): string => byTest('gin-total')!.textContent;
const inHand = (): number => zone('hand').querySelectorAll('[data-tc-card]').length;
const rest = (ms: number): Promise<void> => act(() => new Promise<void>((done) => setTimeout(done, ms)));

const HANDS: [string, string] = ['4H 5H 6H 9S 9D KC QD JD 2S 7C', '3S 3D 3H TS TD TH 7H 8H 2C 6S'];
const drawing = (o: Partial<Parameters<typeof position>[0]> = {}): GinState => position({ hands: HANDS, pile: 'KS 9C', ...o });
const shedding = (o: Partial<Parameters<typeof position>[0]> = {}): GinState => position({ hands: [`${HANDS[0]} 9C`, HANDS[1]], pile: 'KS 8C', phase: 'shed', ...o });
const spare = (s: GinState): string => cardCode(s.hands[0].at(-1)!);

beforeEach(() => {
  id = `gin-${count++}`;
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

describe('drawing', () => {
  it('commits a draw or a take with one tap', () => {
    show(drawing());
    tapPile('stock');
    tapPile('discard');
    expect(said('commit')).toEqual(['d', 't']);
  });

  it('will not deal from the stock while the first card is on offer, and lets me pass', () => {
    show(drawing({ phase: 'offer', over: { turns: 0, passes: 0 } }), 0, { phase: 'catchup' });
    tapPile('stock');
    expect(said('why')).toEqual([WHY.onOffer]);
    act(() => byTest('gin-pass')!.click());
    expect(said('commit')).toEqual(['p']);
  });

  it('says why a second draw is not possible', () => {
    show(shedding());
    tapPile('stock');
    expect(said('why')).toEqual([WHY.drawnAlready]);
    expect(said('commit')).toEqual([]);
  });
});

describe('letting go', () => {
  it('lifts a card, moves the lift, and lays it down with a second tap that is not a double tap', async () => {
    show(shedding());
    tapCard('KC');
    tapCard('QD');
    expect(said('propose')).toEqual(['x:KC', 'x:QD']);
    tapCard('QD');
    expect(said('commit')).toEqual([]);
    await rest(380);
    tapCard('QD');
    expect(said('commit')).toEqual(['x:QD']);
  });

  it('lets the lifted card go on the pile', async () => {
    show(shedding());
    tapCard('KC');
    await rest(380);
    tapPile('discard');
    expect(said('commit')).toEqual(['x:KC']);
  });

  it('leaves it to the button when every move wants one, and when the card ends the hand', async () => {
    show(shedding(), 0, { comfort: { ...STILL, confirm: 'always' } });
    tapCard('KC');
    await rest(380);
    tapCard('KC');
    expect(said('commit')).toEqual([]);
    show(shedding({ stock: 2 }), 0, { policyFor: () => 'explicit' });
    tapPile('discard');
    expect(said('commit')).toEqual([]);
    expect(said('say')).toEqual([UI.endsHand]);
  });

  it('keeps the card I have just picked up', () => {
    show(shedding({ over: { took: id0('9C') } }));
    tapCard('9C');
    expect(said('why')).toEqual([WHY.justTook]);
    expect(said('propose')).toEqual([]);
  });

  it('shows what a card would leave', () => {
    show(shedding());
    const before = total();
    tapCard('KC');
    expect(total()).not.toBe(before);
    expect(total()).toMatch(/K♣/);
  });

  it('lets me lift a card to think with while it is not my go, and proposes nothing', () => {
    show(drawing({ turn: 1 }));
    const lifted = (): number => zone('hand').querySelectorAll('[data-selected]').length;
    tapCard('KC');
    expect(lifted()).toBe(1);
    tapCard('KC');
    expect(lifted()).toBe(0);
    expect(said('propose')).toEqual([]);
    show(drawing());
    tapCard('KC');
    expect(said('say')).toEqual([WHY.drawFirst]);
  });
});

describe('knocking', () => {
  it('is offered as soon as it is possible, and never commits by a tap', async () => {
    const s = readyToKnock('S2');
    show(s);
    expect(byTest('gin-knock')!.textContent).toBe(UI.knock);
    act(() => byTest('gin-knock')!.click());
    expect(said('propose')).toHaveLength(1);
    expect(said('propose')[0]).toMatch(new RegExp(`^k:${spare(s)}`));
    expect(total()).toBe(UI.knockWith(3));
    await rest(380);
    tapCard(spare(s));
    tapPile('discard');
    expect(said('commit')).toEqual([]);
    press(UI.notYet);
    expect(said('cancel')).toHaveLength(1);
    expect(byTest('gin-knock')).not.toBeNull();
  });

  it('turns into a plain discard, with the reason, when another card is too heavy to go down with', () => {
    show(readyToKnock('S2'));
    act(() => byTest('gin-knock')!.click());
    tapCard('KC');
    expect(said('propose').at(-1)).toBe('x:KC');
    expect(said('why')[0]).toContain('Ten or less to knock');
  });

  it('calls gin by its name', () => {
    show(readyToKnock('S5'));
    expect(byTest('gin-knock')!.textContent).toBe(UI.gin);
    act(() => byTest('gin-knock')!.click());
    expect(total()).toBe(UI.knockWith(0));
  });

  it('has no button with eleven or more left', () => {
    show(shedding());
    expect(byTest('gin-knock')).toBeNull();
  });
});

describe('my own arrangement', () => {
  it('splits a meld, counts it as unmatched, and tidies up again', () => {
    show(shedding());
    const best = Number(byTest('gin-total')!.dataset.total);
    press(UI.arrange);
    tapCard('4H');
    press(UI.split);
    expect(Number(byTest('gin-total')!.dataset.total)).toBe(best + 15);
    press(UI.done);
    press(UI.tidyTo(best));
    expect(Number(byTest('gin-total')!.dataset.total)).toBe(best);
    expect(said('propose')).toEqual([]);
  });

  it('makes a meld only of cards that are one', () => {
    show(shedding());
    press(UI.arrange);
    const make = (): HTMLButtonElement => [...host.querySelectorAll('button')].find((b) => b.textContent === UI.make)!;
    tapCard('2S');
    tapCard('7C');
    expect(make().disabled).toBe(true);
    expect(host.textContent).toContain(UI.notAMeld);
    tapCard('2S');
    tapCard('7C');
    for (const code of ['9S', '9D', '9C']) tapCard(code);
    expect(make().disabled).toBe(false);
  });
});

describe('the end of a hand', () => {
  const before = readyToKnock('S2');
  const after = play(before, `k:${spare(before)}`);

  it('stays until it is closed, hides the new hand, and can be opened again', async () => {
    show(before);
    show(after);
    const panel = byTest('gin-panel')!;
    expect(panel.textContent).toContain('32');
    expect(panel.textContent).toContain(PANEL.nextDeal(NAMES[0]));
    expect(document.activeElement).toBe(panel.querySelector('h2'));
    expect(inHand()).toBe(0);
    press(PANEL.dealMeIn);
    await rest(50);
    expect(byTest('gin-panel')).toBeNull();
    expect(inHand()).toBe(10);
    press(UI.lastHand);
    expect(byTest('gin-panel')).not.toBeNull();
    press(PANEL.back);
    expect(byTest('gin-panel')).toBeNull();
    expect(inHand()).toBe(10);
  });

  it('is not in the way when I come back to a hand that is long under way', () => {
    show(after);
    expect(byTest('gin-panel')).toBeNull();
  });

  it('shows both hands at the end of the match, whoever looks', () => {
    const one = readyToKnock('S1', { rules: { target: 1 } });
    const over = play(one, `k:${spare(one)}`);
    for (const me of [0, 1] as const) {
      show(over, me);
      expect(host.querySelectorAll('[data-seat]')).toHaveLength(2);
      expect(host.querySelector('[data-seat="0"] [data-points]')!.textContent).toBe('+6');
      expect(host.querySelectorAll('[data-tc-card]').length).toBeGreaterThanOrEqual(20);
      expect(byTest('gin-panel')).toBeNull();
    }
  });
});

describe('playing a move', () => {
  const run = async (before: GinState, code: string, me: Seat): Promise<GinState> => {
    const { events, state } = game.apply(before, decode(code), before.turn);
    const onPlayed = vi.fn();
    show(before, me);
    show(before, me, { playing: events.map((e) => game.eventFor?.(e, me) ?? e) as GinEvent[], onPlayed, interactive: false, phase: 'waiting' });
    for (let i = 0; i < 100 && !onPlayed.mock.calls.length; i++) await rest(20);
    await rest(30);
    expect(onPlayed).toHaveBeenCalledTimes(1);
    return state;
  };

  it('reports back once for every kind of move, on both sides', async () => {
    const knock = readyToKnock('S3');
    const moves: [GinState, string][] = [
      [drawing(), 'd'], [drawing(), 't'], [shedding(), 'x:KC'], [knock, `k:${spare(knock)}`],
      [drawing({ phase: 'offer', over: { turns: 0, passes: 0 } }), 'p'], [shedding({ stock: 2 }), 'x:KC'],
    ];
    for (const [before, code] of moves) for (const me of [0, 1] as const) await run(before, code, me);
  });

  it('says so when a hand is washed out, and goes straight on', async () => {
    const after = await run(shedding({ stock: 2 }), 'x:KC', 0);
    expect(said('say')).toHaveLength(1);
    show(after);
    await rest(50);
    expect(byTest('gin-panel')).toBeNull();
    expect(inHand()).toBe(10);
  });
});

describe('what the other side can see', () => {
  it('has no name of a hidden card in the page', () => {
    const state = drawing({ turn: 1 });
    show(state);
    const html = host.innerHTML;
    for (const card of state.hands[1]) expect(html).not.toContain(`data-tc-card="${card}"`);
  });
});

describe('wiring', () => {
  it('coaches by hand and phase, never about the first card', () => {
    expect(coach(drawing({ phase: 'offer' }), 0)).toBeNull();
    expect(coach(drawing({ over: { no: 1 } }), 0)).toBe(COACH[2]);
    expect(coach(shedding({ over: { no: 5 } }), 0)).toBe(COACH[3]);
  });

  it('has a default for every rule and a preset for every catalogue length', () => {
    expect(def.ruleSpecs.map((r) => r.key)).toEqual(['target', 'ginBonus', 'undercut', 'upcard']);
    expect(def.presets.map((p) => p.id)).toEqual(['classic', 'quick', 'one-hand']);
    expect(def.rulesPages).toHaveLength(6);
  });
});
