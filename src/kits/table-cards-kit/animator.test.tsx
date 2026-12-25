// @vitest-environment happy-dom
import { act, useEffect, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CardGrid, HIDDEN, Pile, parseCards, useCardAnimator, type CardAnim, type CardId } from './index';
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
