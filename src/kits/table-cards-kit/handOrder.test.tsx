// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { getPref } from '@/core/prefs';
import { formatCards, parseCards, reconcileOrder, useHandOrder, type CardId } from './index';
import { button, click, mount, unmountAll } from './testing-dom';
import type { SortMode } from './types';

const p = parseCards;

describe('reconcileOrder', () => {
  const mine = p('KC 2H 9S');
  it('keeps a manual order when a card leaves and puts a new one on the right', () => {
    expect(formatCards(reconcileOrder(mine, p('9S KC'), 'manual'))).toBe('KC 9S');
    expect(formatCards(reconcileOrder(mine, p('9S KC 2H 5D'), 'manual'))).toBe('KC 2H 9S 5D');
  });
  it('sorts again in the other modes', () => {
    expect(formatCards(reconcileOrder(mine, p('9S KC 2H 5D'), 'suit'))).toBe('9S 2H KC 5D');
    expect(formatCards(reconcileOrder(mine, p('9S KC 2H AD'), 'rank', true))).toBe('2H 9S KC AD');
  });
});

function Probe(o: { k?: string; cards: CardId[]; initial?: SortMode }) {
  const h = useHandOrder(o.k ?? 'm1', o.cards, { initial: o.initial });
  return (
    <>
      <output>{`${formatCards(h.ordered)} | ${h.mode} | ${h.newest === null ? '-' : formatCards([h.newest])}`}</output>
      <button onClick={() => h.setOrder([...h.ordered].reverse())}>reverse</button>
      <button onClick={() => h.sortBy('rank')}>rank</button>
    </>
  );
}
const says = (host: Element): string => host.querySelector('output')!.textContent!;

describe('useHandOrder', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.useFakeTimers();
  });
  afterEach(() => {
    unmountAll();
    vi.useRealTimers();
  });

  it('starts sorted, marks a drawn card for four seconds', () => {
    const { host, render } = mount(<Probe k="new" cards={p('KC 2H')} />);
    expect(says(host)).toBe('2H KC | suit | -');
    render(<Probe k="new" cards={p('KC 2H AS')} />);
    expect(says(host)).toBe('AS 2H KC | suit | AS');
    act(() => void vi.advanceTimersByTime(3900));
    expect(says(host)).toBe('AS 2H KC | suit | AS');
    act(() => void vi.advanceTimersByTime(200));
    expect(says(host)).toBe('AS 2H KC | suit | -');
    render(<Probe k="new" cards={p('KC 2H AS 5D 6D')} />);
    expect(says(host)).toBe('AS 2H KC 5D 6D | suit | -');
  });

  it('remembers a manual order per key, across a remount', () => {
    const one = mount(<Probe k="keep" cards={p('KC 2H AS')} />);
    click(button(one.host, 'reverse'));
    expect(says(one.host)).toBe('KC 2H AS | manual | -');
    one.render(<Probe k="keep" cards={p('KC AS 9D')} />);
    expect(says(one.host)).toBe('KC AS 9D | manual | 9D');
    one.render(<Probe k="keep" cards={p('KC AS 9D 3S')} />);
    expect(says(one.host)).toBe('KC AS 9D 3S | manual | 3S');
    unmountAll();
    const two = mount(<Probe k="keep" cards={p('3S 9D AS KC')} />);
    expect(says(two.host)).toBe('KC AS 9D 3S | manual | -');
    two.render(<Probe k="other" cards={p('3S 9D AS KC')} />);
    expect(says(two.host)).toBe('AS 3S KC 9D | suit | -');
    click(button(two.host, 'rank'));
    expect(says(two.host)).toBe('AS 3S 9D KC | rank | -');
  });

  it('forgets the oldest arrangements', () => {
    const { host, render } = mount(<Probe k="k0" cards={p('KC 2H')} />);
    click(button(host, 'reverse'));
    for (let i = 1; i <= 24; i++) render(<Probe k={`k${i}`} cards={p('KC 2H')} />);
    expect(getPref('table-cards.order.k0', null)).toBeNull();
    expect(getPref('table-cards.order.k1', null)).not.toBeNull();
    expect(getPref<string[]>('table-cards.order._keys', [])).toHaveLength(24);
  });
});
