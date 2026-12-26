// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CardGrid, HIDDEN, MeldRow, OpponentHand, Pile, PlayingCard, parseCards } from './index';
import { button, click, mount, unmountAll } from './testing-dom';

afterEach(() => {
  unmountAll();
  vi.useRealTimers();
});
const p = parseCards;
const backs = (host: Element): string[] => [...host.querySelectorAll('[data-back]')].map((e) => e.getAttribute('data-back')!);

describe('hidden cards', () => {
  it('draw the chosen back everywhere', () => {
    const style = { back: 'night-swell' };
    const count = (node: React.ReactNode): number => {
      const all = backs(mount(node, style).host);
      expect(new Set(all)).toEqual(new Set(['night-swell']));
      return all.length;
    };
    expect(count(<PlayingCard id={HIDDEN} />)).toBe(1);
    expect(count(<Pile label="Stock" faceDown count={1} />)).toBe(1);
    expect(count(<CardGrid rows={1} cols={3} cards={[HIDDEN, 4, HIDDEN]} />)).toBe(2);
    expect(count(<OpponentHand count={7} />)).toBe(7);
    expect(count(<OpponentHand count={40} />)).toBe(13);
  });

  it('turn over when a cell becomes known', () => {
    vi.useFakeTimers();
    const { host, render } = mount(<CardGrid rows={1} cols={1} cards={[HIDDEN]} />);
    render(<CardGrid rows={1} cols={1} cards={p('7H')} />);
    expect(host.querySelector('.tck-out')).not.toBeNull();
    expect(backs(host)).toHaveLength(1); // still the back during the first half
    act(() => void vi.advanceTimersByTime(150));
    expect(backs(host)).toHaveLength(0);
    expect(host.querySelector('.tck-in')).not.toBeNull();
    act(() => void vi.advanceTimersByTime(150));
    expect(host.querySelector('.tck-in')).toBeNull();
  });
});

describe('Pile', () => {
  it.each([{ disabled: true }, { onTap: undefined }])('keeps the keyboard where it was when a tap switches it off (%o)', (off) => {
    const onTap = vi.fn();
    const props = { label: 'Stock', faceDown: true, count: 31, action: 'Draw', onTap };
    const { host, render } = mount(<Pile {...props} />);
    const el = host.querySelector('button')!;
    const matches = el.matches.bind(el);
    Object.assign(el, { matches: (q: string) => q === ':focus-visible' || matches(q) }); // no pointer here: a browser would say yes
    act(() => el.focus());
    render(<Pile {...props} {...off} />);
    expect(document.activeElement).toBe(el);
    expect(el.disabled).toBe(false);
    expect(el.getAttribute('aria-disabled')).toBe('true');
    click(el);
    expect(onTap).not.toHaveBeenCalled();
    render(<Pile {...props} />);
    expect(document.activeElement).toBe(el);
    expect(el.getAttribute('aria-disabled')).toBeNull();
    render(<Pile {...props} {...off} />);
    act(() => el.blur());
    expect(host.querySelector('button:not([disabled])')).toBeNull();
  });
  it('says what it holds and what a tap does', () => {
    const onTap = vi.fn();
    const { host, render } = mount(<Pile label="Stock" faceDown count={31} action="Draw" onTap={onTap} />);
    click(button(host, 'Stock, 31 cards. Draw.'));
    expect(onTap).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-tc-zone="stock"]')).not.toBeNull();
    render(<Pile label="Stock" faceDown count={31} action="Draw" onTap={onTap} disabled />);
    expect(host.querySelector('button')!.disabled).toBe(true);
    render(<Pile label="Discard" count={6} top={p('KC')[0]} />);
    expect(host.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Discard, 6 cards, top card king of clubs');
    render(<Pile label="Discard" count={0} />);
    expect(host.querySelector('[role="img"]')!.getAttribute('aria-label')).toBe('Discard, empty');
  });

  it('never names the top of a face-down pile', () => {
    const { host } = mount(<Pile label="Stock" faceDown count={2} top={p('KC')[0]} />);
    expect(host.innerHTML).not.toMatch(/king|data-tc-card="51"/);
  });
});

describe('OpponentHand', () => {
  it('counts out loud', () => {
    const { host, render } = mount(<OpponentHand count={10} name="Robin" />);
    const name = (): string => host.querySelector('[role="img"]')!.getAttribute('aria-label')!;
    expect(name()).toBe("Robin's hand: 10 cards, face down");
    render(<OpponentHand count={0} name="Robin" />);
    expect(host.textContent).toContain('No cards');
    expect(host.querySelectorAll('[data-tc-card]')).toHaveLength(0);
  });

  it('turns a revealed hand up one card after another', () => {
    vi.useFakeTimers();
    const { host, render } = mount(<OpponentHand count={3} />);
    render(<OpponentHand count={3} revealed={p('2S 3S 4S')} />);
    expect(backs(host)).toHaveLength(3);
    for (let i = 0; i < 20; i++) act(() => void vi.advanceTimersByTime(60));
    expect(backs(host)).toHaveLength(0);
    expect(host.querySelector('[role="img"]')!.getAttribute('aria-label')).toContain('two of spades');
  });
});

describe('MeldRow', () => {
  it('names melds and lets only the lit ones be tapped', () => {
    const onMeldTap = vi.fn();
    const { host } = mount(<MeldRow owner={1} melds={[p('7D 8D 9D'), p('KS KH KC')]} highlight={[1]} onMeldTap={onMeldTap} loose={{ cards: p('2C'), label: 'Left over' }} />);
    expect(host.querySelectorAll('button')).toHaveLength(1);
    click(host.querySelector('button')!);
    expect(onMeldTap).toHaveBeenCalledWith(1);
    const names = [...host.querySelectorAll('[aria-label]')].map((e) => e.getAttribute('aria-label'));
    expect(names.join('\n')).toMatch(/run.*seven of diamonds/i);
    expect(names.join('\n')).toMatch(/set.*king of spades/i);
    expect(host.querySelectorAll('[data-owner="1"]')).toHaveLength(2);
  });
});

describe('CardGrid', () => {
  it('names cells, offers only the selectable ones and joins a pair', () => {
    const onTap = vi.fn();
    const { host } = mount(<CardGrid rows={2} cols={2} cards={p('?? 4H ?? 4C')} selectable={[0, 2]} selected={2} marks={{ 1: 'pair', 3: 'pair' }} onTap={onTap} />);
    expect([...host.querySelectorAll('button')].map((b) => b.getAttribute('aria-label'))).toEqual(['row 1, column 1: face-down card', 'row 2, column 1: face-down card, lifted']);
    click(host.querySelectorAll('button')[1]!);
    expect(onTap).toHaveBeenCalledWith(2);
    expect(host.querySelectorAll('[data-join]')).toHaveLength(1);
    expect(host.querySelector('[data-join="1"]')).not.toBeNull();
  });
});
