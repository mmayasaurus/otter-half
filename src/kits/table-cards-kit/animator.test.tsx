// @vitest-environment happy-dom
import { act, useEffect, useLayoutEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardGrid, HIDDEN, MeldRow, Pile, parseCards, useCardAnimator, type CardAnim, type CardId } from './index';
import { mount, unmountAll } from './testing-dom';
import type { Comfort } from './types';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

const [SEVEN, KING] = parseCards('7S KC') as [CardId, CardId];
type Api = ReturnType<typeof useCardAnimator>;

function Table(p: { speed?: Comfort['speed']; grab(api: Api, swap: () => void): void }) {
  const [moved, setMoved] = useState(false);
  const api = useCardAnimator(p.speed ?? 1);
  p.grab(api, () => {
    setMoved(true);
    api.release();
  });
  return (
    <div style={{ position: 'relative' }}>
      <Pile label="Stock" faceDown count={9} />
      <CardGrid rows={1} cols={2} cards={moved ? [HIDDEN, KING] : [SEVEN, KING]} zone="hand" />
      <Pile label="Discard" count={moved ? 1 : 0} top={moved ? SEVEN : undefined} />
      {api.layer}
    </div>
  );
}
function setup(speed?: Comfort['speed']) {
  const at = {} as { api: Api; swap(): void; host: HTMLElement };
  at.host = mount(<Table speed={speed} grab={(api, swap) => Object.assign(at, { api, swap })} />).host;
  return at;
}
const PLAY: CardAnim = { t: 'play', card: SEVEN, from: { zone: 'hand', card: SEVEN }, to: 'discard' };
const clones = (host: Element): number => host.querySelectorAll('[data-tc-clone]').length;
const visible = (host: Element, id: CardId): number =>
  [...host.querySelectorAll(`[data-tc-card="${id}"]`)].filter((e) => !e.closest('[data-tc-away]')).length;
const wait = (ms: number): Promise<void> => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe('useCardAnimator', () => {
  it('hides the source, resolves when the card lands, and swaps without a double', async () => {
    const t = setup();
    const done = vi.fn();
    act(() => void t.api.run([PLAY]).then(done));
    expect(t.api.busy).toBe(true);
    await wait(1);
    expect(clones(t.host)).toBe(1);
    expect(visible(t.host, SEVEN)).toBe(1);
    await wait(200);
    expect(done).not.toHaveBeenCalled();
    await wait(120);
    expect(done).toHaveBeenCalledTimes(1);
    expect(t.api.busy).toBe(false);
    expect(visible(t.host, SEVEN)).toBe(1); // the landed clone waits for the swap
    act(() => t.swap());
    expect(clones(t.host)).toBe(0);
    expect(visible(t.host, SEVEN)).toBe(1); // now the real card on the pile
    expect(t.host.querySelectorAll('[data-tc-away]')).toHaveLength(0);
  });

  it('skip() ends everything at once, at the destination', async () => {
    const t = setup();
    const done = vi.fn();
    act(() => void t.api.run([PLAY, { t: 'draw', card: HIDDEN, from: 'stock', to: 'hand' }, { t: 'flip', card: KING, from: { zone: 'hand', slot: 1 }, to: 'hand' }]).then(done));
    await wait(50);
    act(() => t.api.skip());
    await wait(0);
    expect(done).toHaveBeenCalledTimes(1);
    expect(clones(t.host)).toBe(3);
    act(() => t.api.release());
    expect(clones(t.host)).toBe(0);
    act(() => t.api.skip()); // harmless when nothing runs
  });

  it('draws nothing at speed off and resolves on the next tick', async () => {
    const t = setup('off');
    const done = vi.fn();
    act(() => void t.api.run([PLAY]).then(done));
    expect(clones(t.host)).toBe(0);
    await wait(0);
    expect(done).toHaveBeenCalledTimes(1);
    expect(clones(t.host)).toBe(0);
  });

  it('lets a step to nowhere, a bounce and an empty run pass', async () => {
    const t = setup();
    for (const steps of [[], [{ ...PLAY, to: 'attic' }], [{ ...PLAY, from: 'attic' }], [{ ...PLAY, t: 'bounce' as const }]]) {
      const done = vi.fn();
      act(() => void t.api.run(steps).then(done));
      await wait(0);
      expect(done).toHaveBeenCalledTimes(1);
      expect(clones(t.host)).toBe(0);
    }
  });

  it('a new run finishes the old one; leaving the page resolves too', async () => {
    const t = setup();
    const [one, two] = [vi.fn(), vi.fn()];
    act(() => void t.api.run([PLAY]).then(one));
    await wait(50);
    act(() => void t.api.run([PLAY]).then(two));
    await wait(1);
    expect(one).toHaveBeenCalledTimes(1);
    expect(two).not.toHaveBeenCalled();
    expect(clones(t.host)).toBe(1);
    unmountAll();
    await wait(0);
    expect(two).toHaveBeenCalledTimes(1);
  });

  it('works from an effect in StrictMode', async () => {
    const done = vi.fn();
    const started = vi.fn();
    function Auto() {
      const { run, layer } = useCardAnimator(1);
      useEffect(() => { started(); void run([{ t: 'draw', card: HIDDEN, from: 'stock', to: 'discard' }]).then(done); }, [run]);
      return (
        <div>
          <Pile label="Stock" faceDown count={9} />
          <Pile label="Discard" count={0} />
          {layer}
        </div>
      );
    }
    const { host } = mount(<Auto />, {}, true);
    await wait(10);
    expect(clones(host)).toBe(1);
    await wait(400);
    expect(started).toHaveBeenCalledTimes(2);
    expect(done).toHaveBeenCalledTimes(2);
  });
});

describe('taking the top of a pile', () => {
  const [FOUR, FIVE] = parseCards('4S 5H') as [CardId, CardId];
  type Take = { cards?: CardId[]; count: number; from: CardAnim['from'] };
  function start(p: Take) {
    let api!: Api;
    function T() {
      api = useCardAnimator(1);
      return (
        <div>
          <Pile label="Discard" top={KING} cards={p.cards} count={p.count} />
          <CardGrid rows={1} cols={1} cards={[FOUR]} zone="hand" />
          {api.layer}
        </div>
      );
    }
    const { host } = mount(<T />);
    act(() => void api.run([{ t: 'draw', card: KING, from: p.from, to: 'hand' }]));
    return host;
  }
  const seen = (host: Element, selector: string): number => [...host.querySelectorAll(`[data-tc-zone="discard"] ${selector}`)].filter((e) => !e.closest('[data-tc-away]')).length;

  it.each([['its name', 'discard'], ['its card', { zone: 'discard', card: KING }]] as const)('by %s shows the card once and the one beneath it', async (_n, from) => {
    const host = start({ cards: [FIVE, KING], count: 2, from });
    await wait(100);
    expect(visible(host, KING)).toBe(1);
    expect(visible(host, FIVE)).toBe(1);
  });

  it('leaves paper when the next card is not known, and an empty place after the last', async () => {
    const more = start({ count: 3, from: 'discard' });
    await wait(100);
    expect(seen(more, '[data-tc-card]')).toBe(0);
    expect(seen(more, '[data-pile-under="paper"]')).toBe(1);
    unmountAll();
    const last = start({ count: 1, from: 'discard' });
    await wait(100);
    expect(seen(last, '[data-pile-under="empty"]')).toBe(1);
  });
});

describe('laying melds', () => {
  function Lay(p: { steps: CardAnim[]; grab(api: Api): void; melds: CardId[][] }) {
    const api = useCardAnimator(1);
    p.grab(api);
    return (
      <div>
        <CardGrid rows={1} cols={3} size="md" cards={parseCards('6D 7D 8D')} zone="hand" />
        <MeldRow melds={p.melds} owner={0} />
        {api.layer}
      </div>
    );
  }
  const play = (text: string, to: CardAnim['to']): CardAnim[] => parseCards(text).map((card) => ({ t: 'play', card, from: { zone: 'hand', card }, to, stagger: true }));
  function lay(steps: CardAnim[], melds: CardId[][] = [parseCards('9S 9H 9C')]) {
    let api!: Api;
    const { host } = mount(<Lay steps={steps} grab={(a) => (api = a)} melds={melds} />);
    act(() => void api.run(steps));
    return { host, api: () => api };
  }

  it('makes room for a new meld at the size of the row, and gives it back', async () => {
    const { host, api } = lay(play('6D 7D 8D', 'melds'));
    await wait(200);
    const fliers = [...host.querySelectorAll<HTMLElement>('[data-tc-clone]')];
    expect(fliers.map((c) => c.style.width)).toEqual(['40px', '40px', '40px']);
    const lefts = fliers.map((c) => parseFloat(c.style.left));
    expect([lefts[1]! - lefts[0]!, lefts[2]! - lefts[1]!]).toEqual([18, 18]);
    const rooms = [...host.querySelectorAll<HTMLElement>('[data-tc-room]')];
    expect(rooms.map((r) => r.style.width)).toEqual(['80px']); // 40 + 2 x 18, and the padding of a group
    await wait(400);
    act(() => api().release());
    expect(host.querySelectorAll('[data-tc-room], [data-tc-clone]')).toHaveLength(0);
  });

  it('tells two melds in one go apart', async () => {
    const { host } = lay(play('6D 7D 8D', 'melds'), []);
    await wait(1);
    expect(host.querySelectorAll('[data-tc-room]')).toHaveLength(1);
    unmountAll();
    const cards = parseCards('6D 7D 8D 7S 7H 7C');
    const two = lay(cards.map((card) => ({ t: 'play', card, from: { zone: 'hand', slot: 0 }, to: 'melds', stagger: true })), []);
    await wait(1);
    expect(two.host.querySelectorAll('[data-tc-room]')).toHaveLength(2);
  });

  it('opens a meld on the side the laid-off card belongs to', async () => {
    const run = parseCards('7D 8D 9D');
    const at = (host: Element): HTMLElement => host.querySelector<HTMLElement>('[data-tc-group]')!;
    const low = lay([{ t: 'play', card: parseCards('6D')[0]!, from: { zone: 'hand', slot: 0 }, to: { zone: 'melds', card: run[2]! } }], [run]);
    await wait(1);
    expect([at(low.host).style.paddingLeft, at(low.host).style.paddingRight]).toEqual(['20px', '']);
    await wait(400);
    act(() => low.api().release());
    expect(at(low.host).style.paddingLeft).toBe('');
    unmountAll();
    const high = lay([{ t: 'play', card: parseCards('TD')[0]!, from: { zone: 'hand', slot: 0 }, to: { zone: 'melds', card: run[0]! } }], [run]);
    await wait(1);
    expect([at(high.host).style.paddingLeft, at(high.host).style.paddingRight]).toEqual(['', '20px']);
  });
});

it('measures only after the components have measured themselves', async () => {
  // CardGrid draws at a guessed width first and again before the first paint. A flight that starts in the very same
  // commit must aim at the second drawing.
  const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(120);
  const offset = vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockImplementation(function (this: HTMLElement) {
    return parseFloat(this.style.width) || 0;
  });
  function OnMount() {
    const { run, layer } = useCardAnimator(1);
    useLayoutEffect(() => void run([{ t: 'draw', card: SEVEN, from: 'stock', to: { zone: 'grid', slot: 0 } }]), [run]);
    return (
      <div>
        <Pile label="Stock" faceDown count={9} />
        <CardGrid rows={1} cols={2} cards={[KING, HIDDEN]} />
        {layer}
      </div>
    );
  }
  const { host } = mount(<OnMount />);
  await wait(10);
  expect(host.querySelector<HTMLElement>('[data-tc-clone]')!.style.width).toBe('56px');
  width.mockRestore();
  offset.mockRestore();
});
