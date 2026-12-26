// @vitest-environment happy-dom
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Hand, formatCards, parseCards, useHandSelection, type CardId } from './index';
import { button, click, drag, key, mount, pointer, unmountAll } from './testing-dom';

afterEach(unmountAll);
const HAND = parseCards('3S 9H KC 2D');
const order = (host: Element): string => formatCards([...host.querySelectorAll('[data-hand-index] [data-tc-card]')].map((e) => Number(e.getAttribute('data-tc-card'))));

function Table(p: { onPlay(c: CardId): void; disabled?: boolean; playable?: CardId[]; onIllegal?(c: CardId): void; multi?: boolean }) {
  const [cards, setCards] = useState(HAND);
  const sel = useHandSelection({ cards, playable: p.playable, mode: p.multi ? 'multi' : 'single', onPlay: p.onPlay, onIllegal: p.onIllegal });
  return (
    <>
      <Hand cards={cards} selected={sel.selected} playable={p.playable} onTap={sel.onTap} onPlay={sel.onPlay} onReorder={setCards} sortButton disabled={p.disabled} multi={p.multi} />
      <output>{formatCards(sel.selected)}</output>
    </>
  );
}
const lifted = (host: Element): string => host.querySelector('output')!.textContent!;

describe('tapping', () => {
  it('lifts, moves the lift, and plays on the second tap', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Table onPlay={onPlay} />);
    click(button(host, /^three of spades/));
    expect(lifted(host)).toBe('3S');
    expect(button(host, /^three of spades/).getAttribute('aria-label')).toBe('three of spades, lifted');
    click(button(host, /^nine of hearts/));
    expect(lifted(host)).toBe('9H');
    expect(onPlay).not.toHaveBeenCalled();
    click(button(host, /^nine of hearts/));
    expect(onPlay.mock.calls).toEqual([[HAND[1]]]);
    expect(lifted(host)).toBe('');
  });

  it('never plays when disabled, and says why when a card is not playable', () => {
    const onPlay = vi.fn();
    const onIllegal = vi.fn();
    const a = mount(<Table onPlay={onPlay} disabled />).host;
    click(button(a, /^three/));
    click(button(a, /^three/));
    drag(button(a, /^three/), 0, -90);
    const b = mount(<Table onPlay={onPlay} playable={[HAND[1]!]} onIllegal={onIllegal} />).host;
    click(button(b, /^three/));
    expect(onIllegal).not.toHaveBeenCalled();
    click(button(b, /^three/));
    expect(onIllegal.mock.calls).toEqual([[HAND[0]]]);
    expect(onPlay).not.toHaveBeenCalled();
  });

  it('lifts several in multi mode and lowers on the second tap', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Table onPlay={onPlay} multi />);
    click(button(host, /^three/));
    click(button(host, /^king/));
    expect(lifted(host)).toBe('3S KC');
    click(button(host, /^three/));
    expect(lifted(host)).toBe('KC');
    expect(onPlay).not.toHaveBeenCalled();
  });

  it('drops a lifted card that leaves the hand', () => {
    function Probe({ cards }: { cards: CardId[] }) {
      const sel = useHandSelection({ cards });
      return (
        <>
          <button onClick={() => sel.onTap(HAND[0]!)}>lift</button>
          <output>{sel.lifted ?? 'none'}</output>
        </>
      );
    }
    const { host, render } = mount(<Probe cards={HAND} />);
    click(button(host, 'lift'));
    expect(host.querySelector('output')!.textContent).toBe(String(HAND[0]));
    render(<Probe cards={HAND.slice(1)} />);
    expect(host.querySelector('output')!.textContent).toBe('none');
  });
});

describe('dragging', () => {
  it('up 48 px plays once; less springs back', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Table onPlay={onPlay} />);
    drag(button(host, /^three/), 4, -40);
    expect(onPlay).not.toHaveBeenCalled();
    drag(button(host, /^three/), 4, -60);
    expect(onPlay.mock.calls).toEqual([[HAND[0]]]);
    expect(lifted(host)).toBe('');
  });

  it('sideways arranges, and a cancelled drag changes nothing', () => {
    const { host } = mount(<Table onPlay={() => {}} />);
    drag(button(host, /^three/), 145, 6);
    expect(order(host)).toBe('9H KC 3S 2D');
    const el = button(host, /^nine/);
    pointer(el, 'pointerdown', 0, 0);
    pointer(el, 'pointermove', 200, 0);
    pointer(el, 'pointercancel', 200, 0);
    expect(order(host)).toBe('9H KC 3S 2D');
  });

  it('lets go of the drag when its card leaves the hand', () => {
    const onPlay = vi.fn();
    const onReorder = vi.fn();
    const table = (cards: CardId[]) => <Hand cards={cards} onPlay={onPlay} onReorder={onReorder} />;
    for (const [dx, dy] of [[4, -90], [-160, 0]] as const) {
      const { host, render } = mount(table(HAND));
      const last = button(host, /^two of diamonds/);
      pointer(last, 'pointerdown', 300, 400);
      pointer(last, 'pointermove', 300 + dx, 400 + dy);
      render(table(HAND.slice(0, 3)));
      expect(order(host)).toBe('3S 9H KC');
      const king = button(host, /^king/);
      pointer(king, 'pointermove', 300 + dx, 400 + dy - 1);
      pointer(king, 'pointerup', 300 + dx, 400 + dy - 1);
    }
    expect(onPlay).not.toHaveBeenCalled();
    expect(onReorder).not.toHaveBeenCalled();
  });

  it('never plays the card that slid into the place of the one held', () => {
    const onPlay = vi.fn();
    const { host, render } = mount(<Hand cards={HAND} onPlay={onPlay} />);
    pointer(button(host, /^nine/), 'pointerdown', 100, 400);
    pointer(button(host, /^nine/), 'pointermove', 100, 310);
    render(<Hand cards={HAND.filter((c) => c !== HAND[1])} onPlay={onPlay} />);
    pointer(button(host, /^king/), 'pointerup', 100, 310);
    expect(onPlay).not.toHaveBeenCalled();
  });

  it('works again after the pressed card has gone and the finger was lifted elsewhere', () => {
    const onPlay = vi.fn();
    const { host, render } = mount(<Hand cards={HAND} onPlay={onPlay} />);
    pointer(button(host, /^three/), 'pointerdown', 100, 400);
    render(<Hand cards={parseCards('4S 5H')} onPlay={onPlay} />);
    // Even if the browser never says that the finger is gone, a new press starts a new drag.
    drag(button(host, /^four/), 0, -90);
    expect(onPlay.mock.calls).toEqual([parseCards('4S')]);
    pointer(button(host, /^five/), 'pointerdown', 100, 400);
    pointer(button(host, /^five/), 'pointermove', 100, 340);
    pointer(document.body, 'pointerup', 100, 200);
    pointer(button(host, /^five/), 'pointermove', 100, 200);
    pointer(button(host, /^five/), 'pointerup', 100, 200);
    expect(onPlay).toHaveBeenCalledTimes(1);
  });

  it('keeps a second finger out of a drag', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Hand cards={HAND} onPlay={onPlay} />);
    pointer(button(host, /^three/), 'pointerdown', 100, 400);
    pointer(button(host, /^king/), 'pointerdown', 200, 400, { pointerId: 2, isPrimary: false });
    pointer(button(host, /^three/), 'pointermove', 100, 320);
    pointer(button(host, /^three/), 'pointerup', 100, 320);
    expect(onPlay.mock.calls).toEqual([[HAND[0]]]);
  });

  it('does not swallow the next key press after a drag without a click', () => {
    const onTap = vi.fn();
    const { host } = mount(<Hand cards={HAND} onTap={onTap} onPlay={() => {}} />);
    const el = button(host, /^three/);
    pointer(el, 'pointerdown', 100, 400);
    pointer(el, 'pointermove', 100, 375);
    pointer(el, 'pointerup', 100, 375);
    key(button(host, /^nine/), 'Enter');
    click(button(host, /^nine/)); // what a browser makes of Enter on a button
    expect(onTap.mock.calls).toEqual([[HAND[1]]]);
  });

  it('shows the held card outside a sliding hand, which would cut it off', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Hand cards={HAND} onPlay={onPlay} overflow="scroll" />);
    const many = mount(<Hand cards={Array.from({ length: 26 }, (_, i) => i)} onPlay={onPlay} />).host;
    expect(host.querySelector('[data-hand-scroll]')).toBeNull(); // four cards need no sliding
    const el = many.querySelector('[data-hand-index="4"] [data-tc-card]')!;
    pointer(el, 'pointerdown', 100, 400);
    pointer(el, 'pointermove', 100, 300);
    const held = many.querySelector('[data-hand-held]')!;
    expect(held.closest('[data-hand-scroll]')).toBeNull();
    expect(held.querySelector('[data-tc-card="4"]')).not.toBeNull();
    expect(many.querySelector<HTMLElement>('[data-hand-index="4"]')!.style.opacity).toBe('0');
    pointer(el, 'pointerup', 100, 300);
    expect(many.querySelector('[data-hand-held]')).toBeNull();
    expect(onPlay.mock.calls).toEqual([[4]]);
  });

  it('is replaced by the arrow buttons when switched off', () => {
    const onPlay = vi.fn();
    const { host } = mount(<Table onPlay={onPlay} />, { drag: false });
    drag(button(host, /^three/), 145, 0); // the click still counts as a tap
    drag(button(host, /^nine/), 0, -90);
    expect(order(host)).toBe('3S 9H KC 2D');
    expect(onPlay).not.toHaveBeenCalled();
    expect(lifted(host)).toBe('9H');
    click(button(host, 'Move card right'));
    expect(order(host)).toBe('3S KC 9H 2D');
    click(button(host, 'Move card left'));
    click(button(host, 'Move card left'));
    expect(order(host)).toBe('9H 3S KC 2D');
    expect(button(host, 'Move card left').disabled).toBe(true);
  });
});

describe('keyboard and names', () => {
  it('has one tab stop, arrow keys, and Alt with arrows to arrange', () => {
    const { host } = mount(<Table onPlay={() => {}} />);
    const stops = () => [...host.querySelectorAll('[data-hand-index] button')].filter((b) => b.getAttribute('tabindex') === '0').map((b) => b.getAttribute('aria-label'));
    expect(stops()).toHaveLength(1);
    button(host, /^three/).focus();
    key(document.activeElement!, 'ArrowRight');
    expect(document.activeElement!.getAttribute('aria-label')).toMatch(/^nine of hearts/);
    key(document.activeElement!, 'ArrowRight', { altKey: true });
    expect(order(host)).toBe('3S KC 9H 2D');
    expect(stops()[0]).toMatch(/^nine of hearts/);
    key(document.activeElement!, 'End');
    expect(document.activeElement!.getAttribute('aria-label')).toMatch(/^two of diamonds/);
  });

  it('keeps the focus in the hand when the focused card is played', () => {
    const hand = (cards: CardId[]) => <Hand cards={cards} onPlay={() => {}} />;
    const { host, render } = mount(hand(HAND));
    const focused = (): string => document.activeElement?.getAttribute('aria-label') ?? '';
    button(host, /^nine/).focus();
    render(hand(HAND.filter((c) => c !== HAND[1])));
    expect(focused()).toMatch(/^king/);
    button(host, /^two/).focus();
    render(hand([HAND[0]!, HAND[2]!]));
    expect(focused()).toMatch(/^king/);
    // Cards that go while the focus is somewhere else do not pull it back.
    (document.activeElement as HTMLElement).blur();
    render(hand([HAND[0]!]));
    expect(document.activeElement).toBe(document.body);
  });

  it('names the hand and says which cards wait', () => {
    const { host } = mount(<Table onPlay={() => {}} playable={[HAND[1]!]} />);
    expect(host.querySelector('[role="group"]')!.getAttribute('aria-label')).toBe('Your hand, 4 cards');
    expect(button(host, /^three/).getAttribute('aria-label')).toBe('three of spades, not playable right now');
    expect(button(host, /^nine/).getAttribute('aria-label')).toBe('nine of hearts');
  });

  it('sorts by suit, then by rank', () => {
    const { host } = mount(<Table onPlay={() => {}} />);
    click(button(host, 'Sort: suits'));
    expect(order(host)).toBe('3S 9H KC 2D');
    click(button(host, 'Sort: ranks'));
    expect(order(host)).toBe('2D 3S 9H KC');
  });

  it('draws groups first and keeps them in place', () => {
    const onReorder = vi.fn();
    const { host } = mount(<Hand cards={parseCards('KC 7S 2D 7H 7D')} groups={[parseCards('7S 7H 7D')]} onReorder={onReorder} />);
    expect(order(host)).toBe('7S 7H 7D KC 2D');
    drag(host.querySelector('[data-hand-index="0"] [data-tc-card]')!, 160, 0);
    expect(onReorder).not.toHaveBeenCalled();
    drag(host.querySelector('[data-hand-index="4"] [data-tc-card]')!, -300, 0);
    expect(formatCards(onReorder.mock.calls[0]![0])).toBe('7S 7H 7D 2D KC');
  });
});

describe('the hint for a sliding hand', () => {
  const hintAt = (px: number): boolean => {
    const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(px);
    try {
      const { host } = mount(<Hand cards={Array.from({ length: 26 }, (_, i) => i)} />);
      return host.textContent!.includes('Slide it sideways');
    } finally {
      width.mockRestore();
    }
  };

  it('waits for the real width, so a hand that fits in two rows never shows it or uses it up', () => {
    localStorage.clear();
    expect(hintAt(430)).toBe(false);
    expect(hintAt(300)).toBe(true);
    expect(hintAt(300)).toBe(false); // only once on this phone
  });
});
