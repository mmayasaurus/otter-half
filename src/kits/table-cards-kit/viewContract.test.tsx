// @vitest-environment happy-dom
// The wiring from the README under a shell: `view` is the position before `playing`, and the next position comes some
// time after onPlayed(). Whatever is on screen, every known card is there exactly once.
import { act, useLayoutEffect, useState } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { HIDDEN, Hand, OpponentHand, Pile, parseCards, topOf, useCardAnimator, type CardAnim, type CardId } from './index';
import { mount, unmountAll } from './testing-dom';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});

interface Position {
  mine: CardId[];
  theirs: number;
  stock: number;
  discard: CardId[];
}
const [THREE, NINE, KING, TWO] = parseCards('3S 9H KC 2D') as [CardId, CardId, CardId, CardId];
const POSITIONS: Position[] = [
  { mine: [THREE, NINE], theirs: 2, stock: 20, discard: [KING] },
  { mine: [THREE, NINE, TWO], theirs: 2, stock: 19, discard: [KING] },
  { mine: [THREE, TWO], theirs: 2, stock: 19, discard: [KING, NINE] },
  { mine: [THREE, TWO], theirs: 3, stock: 18, discard: [KING, NINE] },
];
const BATCHES: CardAnim[][] = [
  [{ t: 'draw', card: TWO, from: 'stock', to: 'hand' }],
  [{ t: 'discard', card: NINE, from: { zone: 'hand', card: NINE }, to: 'discard' }],
  [{ t: 'draw', card: HIDDEN, from: 'stock', to: 'opp' }],
];

function View({ view, playing, onPlayed }: { view: Position; playing: CardAnim[] | null; onPlayed(): void }) {
  const { run, skip, release, layer } = useCardAnimator(1);
  useLayoutEffect(() => {
    if (!playing) return;
    let live = true;
    void run(playing, { quiet: true }).then(() => {
      if (live) onPlayed();
    });
    return () => {
      live = false;
      skip();
      release();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);
  return (
    <div style={{ position: 'relative' }}>
      <OpponentHand count={view.theirs} />
      <Pile label="Stock" faceDown count={view.stock} />
      <Pile label="Discard" top={topOf(view.discard)} count={view.discard.length} />
      <Hand cards={view.mine} />
      {layer}
    </div>
  );
}

/** Shows the next position only `dwell` ms after onPlayed, as the shell may. */
function Shell({ played, dwell }: { played(): void; dwell: number }) {
  const [at, setAt] = useState(0);
  const onPlayed = (): void => {
    played();
    setTimeout(() => setAt((n) => n + 1), dwell);
  };
  return <View view={POSITIONS[at]!} playing={BATCHES[at] ?? null} onPlayed={onPlayed} />;
}

const visible = (host: Element, id: CardId): number =>
  [...host.querySelectorAll(`[data-tc-card="${id}"]`)].filter((el) => !el.closest('[data-tc-away]')).length;
const clones = (host: Element): number => host.querySelectorAll('[data-tc-clone]').length;

it.each([0, 200])('plays batch after batch without a double or a gap (next position after %i ms)', async (dwell) => {
  const played = vi.fn();
  const { host } = mount(<Shell played={played} dwell={dwell} />, {}, true);
  let held = false;
  for (let ms = 0; ms < 2400; ms += 20) {
    await act(async () => void (await vi.advanceTimersByTimeAsync(20)));
    for (const id of [THREE, NINE]) expect(visible(host, id)).toBe(1);
    expect(visible(host, TWO)).toBeLessThanOrEqual(1);
    // Until the drawn card is in the hand, its clone stays where it landed.
    if (played.mock.calls.length === 1 && host.querySelectorAll('[data-hand-index]').length === 2) {
      expect(visible(host, TWO)).toBe(1);
      held = true;
    }
  }
  if (dwell > 0) expect(held).toBe(true);
  expect(played).toHaveBeenCalledTimes(3);
  expect(clones(host)).toBe(0);
  expect(host.querySelectorAll('[data-tc-away]')).toHaveLength(0);
  for (const id of [THREE, NINE, TWO]) expect(visible(host, id)).toBe(1);
});
