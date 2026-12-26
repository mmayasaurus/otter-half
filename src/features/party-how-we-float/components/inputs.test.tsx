// @vitest-environment happy-dom
// The answer inputs by keyboard and in words (spec section 9): never a number, never a drag that has no other way.
import { act, createElement, useState } from 'react';
import type { ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Gesture, Rating } from '../types';
import { LinePair } from './LinePair';
import { LineSlider } from './LineSlider';
import { PickThree } from './PickThree';
import { RateGrid } from './RateGrid';

const me = { id: 'm1', name: 'Sam', color: '#c65b7c' };
const other = { id: 'm2', name: 'Alex', color: '#3b7ea1' };
let root: Root;
let box: HTMLElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(() => { act(() => root.unmount()); box.remove(); });
const show = (el: ReactElement): void => { act(() => root.render(el)); };
const all = (q: string): HTMLElement[] => [...box.querySelectorAll<HTMLElement>(q)];
const click = (el: HTMLElement): void => { act(() => el.click()); };
const press = (el: HTMLElement, key: string): void => { act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })); }); };

describe('LineSlider', () => {
  function Host() {
    const [v, setV] = useState<number>();
    return createElement(LineSlider, { label: 'How full is the day?', low: 'Loose plan', high: 'Full plan', me, value: v, onChange: setV });
  }
  it('speaks in five worded steps', () => {
    show(createElement(Host));
    const slider = all('[role="slider"]')[0]!;
    const said = (): string | null => slider.getAttribute('aria-valuetext');
    expect(said()).toBe('Not placed yet');
    press(slider, 'Home'); expect(said()).toBe('All the way towards loose plan');
    for (let i = 0; i < 4; i += 1) press(slider, 'ArrowRight');
    expect(slider.getAttribute('aria-valuenow')).toBe('20');
    expect(said()).toBe('Leaning towards loose plan');
    press(slider, 'End'); expect(said()).toBe('All the way towards full plan');
    press(slider, 'ArrowRight'); expect(slider.getAttribute('aria-valuenow')).toBe('100');
    click(all('button').find((b) => b.textContent === 'Right in the middle')!);
    expect(said()).toBe('In the middle');
  });
  it('has a button at each end, so nobody has to drag', () => {
    show(createElement(Host));
    click(all('button[aria-label="Towards Full plan"]')[0]!);
    expect(all('[role="slider"]')[0]!.getAttribute('aria-valuenow')).toBe('55');
    click(all('button[aria-label="Towards Loose plan"]')[0]!);
    expect(all('[role="slider"]')[0]!.getAttribute('aria-valuenow')).toBe('50');
  });
});

describe('PickThree', () => {
  const items = ['Tea', 'Toast', 'Jam', 'Honey'].map((text) => ({ id: text, text }));
  function Host({ ordered }: { ordered: boolean }) {
    const [value, onChange] = useState<string[]>([]);
    return createElement(PickThree, { label: 'Favourites', items, value, ordered, onChange });
  }
  const said = (): string[] => all('button').map((b) => b.querySelector('.psk-sr-only')!.textContent!.replace(', ', ''));
  it('says the place, closes gaps and leaves a fourth tap alone', () => {
    show(createElement(Host, { ordered: true }));
    for (const i of [2, 0, 1]) click(all('button')[i]!);
    expect(said()).toEqual(['Second', 'Third', 'First', 'Not chosen']);
    click(all('button')[3]!);
    expect(said()).toEqual(['Second', 'Third', 'First', 'Not chosen']);
    click(all('button')[2]!);
    expect(said()).toEqual(['First', 'Second', 'Not chosen', 'Not chosen']);
  });
  it('a guess has no order', () => {
    show(createElement(Host, { ordered: false }));
    click(all('button')[1]!);
    expect(said()).toEqual(['Not chosen', 'Chosen', 'Not chosen', 'Not chosen']);
  });
});

describe('RateGrid', () => {
  it('is one radio group per gesture, and a rating can be taken back', () => {
    const gestures: Gesture[] = ['Soup', 'A note'].map((text) => ({ id: text, text, tryText: '', nudge: '' }));
    function Host() {
      const [value, onChange] = useState<Record<string, Rating>>({});
      return createElement('div', { 'data-value': JSON.stringify(value) }, createElement(RateGrid, { gestures, value, onChange, own: '', onOwn: () => undefined }));
    }
    show(createElement(Host));
    expect(all('[role="radiogroup"]').map((g) => g.getAttribute('aria-label'))).toEqual(['Soup', 'A note']);
    const radios = all('input[type="radio"]');
    expect(radios).toHaveLength(8);
    click(radios[3]!);
    expect(all('[data-value]')[0]!.dataset.value).toBe('{"Soup":3}');
    click(all('input[type="radio"]')[3]!);
    expect(all('[data-value]')[0]!.dataset.value).toBe('{}');
  });
});

describe('LinePair', () => {
  const line = { id: 'plan', low: 'Loose plan', high: 'Full plan', texts: { nearLow: '', nearMid: '', nearHigh: '', apart: '', opposite: '' } };
  const tops = (): string[] => all('[data-spot-of]').map((e) => e.style.top);
  it('has a text equivalent without a number', () => {
    show(createElement(LinePair, { line, markers: [{ who: me, spot: 17 }, { who: other, spot: 77 }] }));
    const text = all('.psk-sr-only')[0]!.textContent!;
    expect(text).toBe('Loose plan to full plan. Sam sits towards loose plan, Alex towards full plan.');
    expect(box.textContent).not.toMatch(/\d/);
  });
  it('stacks two otters that would cover each other', () => {
    show(createElement(LinePair, { line, markers: [{ who: me, spot: 50 }, { who: other, spot: 60 }] }));
    expect(new Set(tops()).size).toBe(2);
    show(createElement(LinePair, { line, markers: [{ who: me, spot: 20 }, { who: other, spot: 60 }] }));
    expect(new Set(tops()).size).toBe(1);
  });
  it('draws the earlier spot as a ghost', () => {
    show(createElement(LinePair, { line, markers: [{ who: me, spot: 70, before: 20 }, { who: other, spot: 60 }] }));
    expect(all('[data-before-of]')).toHaveLength(1);
  });
});
