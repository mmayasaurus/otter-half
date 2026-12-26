// @vitest-environment happy-dom
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Member } from '@/core/sdk';
import { QuickAddBar } from './QuickAddBar';
import type { QuickAddBarProps } from './QuickAddBar';
import { button, buttons, fill, mount, nameOf, paste, press, tap, wait } from './testing';
import type { QuickAddResult } from './types';

const ALEX: Member = { id: 'A', name: 'Alex', color: '#c60', joinedAt: 0, otter: { fur: '#a86', belly: '#fed' } };
const SAM: Member = { ...ALEX, id: 'S', name: 'Sam', color: '#06c' };
const people = vi.hoisted(() => ({ partner: null as unknown }));
const said = vi.hoisted(() => ({ toasts: [] as string[] }));

// Wednesday 13 January 2027, noon on this device.
const NOON = new Date(2027, 0, 13, 12, 0).getTime();
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  useMe: () => ALEX, usePartner: () => people.partner, now: () => NOON,
}));
vi.mock('@/core/services', async (original) => ({ ...(await original<typeof import('@/core/services')>()), useToday: () => '2027-01-13' }));
vi.mock('@/core/ui', async (original) => ({
  ...(await original<typeof import('@/core/ui')>()),
  toast: (message: string) => void said.toasts.push(message),
}));

let view: Awaited<ReturnType<typeof mount>> | null = null;
let added: QuickAddResult[][] = [];

beforeEach(() => {
  people.partner = SAM;
  said.toasts = [];
  added = [];
});
afterEach(async () => {
  await view?.unmount();
  view = null;
});

const box = (): HTMLInputElement => {
  const el = document.querySelector<HTMLInputElement>('input[aria-label="Add"]');
  if (!el) throw new Error('no input');
  return el;
};
const chips = (): string[] => [...document.querySelectorAll('[data-chip]')].map(nameOf);
const open = async (props: Partial<QuickAddBarProps> & Pick<QuickAddBarProps, 'mode'>): Promise<void> => {
  view = await mount(<QuickAddBar onAdd={(r) => void added.push(r)} {...props} />);
};

describe('QuickAddBar', () => {
  it('shows typed words as chips and tints them behind the text', async () => {
    await open({ mode: 'event' });
    await fill(box(), 'fri 7pm dinner');
    expect(chips()).toEqual([expect.stringMatching(/^Day: Friday 15 January\. Change$/), expect.stringMatching(/^Time: 7.*Change$/)]);
    const tints = [...document.querySelectorAll('[data-mirror] [data-token]')].map((el) => el.textContent);
    expect(tints).toEqual(['fri', '7pm']);
    expect(document.querySelector('[data-mirror]')?.textContent).toBe('fri 7pm dinner');
  });

  it('Enter adds, clears and keeps the focus', async () => {
    await open({ mode: 'event' });
    await act(async () => box().focus());
    await fill(box(), 'fri 7pm dinner');
    await press(box(), 'Enter');
    expect(added).toEqual([[expect.objectContaining({ title: 'dinner', day: '2027-01-15', time: '19:00' })]]);
    expect(box().value).toBe('');
    expect(document.activeElement).toBe(box());
  });

  it('"Just text" turns a chip back into words', async () => {
    await open({ mode: 'event' });
    await fill(box(), 'fri 7pm dinner');
    await tap(button(/^Day:/));
    await tap(button('Just text'));
    await vi.waitFor(async () => {
      await wait(30);
      expect(chips()).toHaveLength(1);
    });
    await press(box(), 'Enter');
    expect(added[0][0]).toMatchObject({ title: 'fri dinner', time: '19:00' });
    expect(added[0][0].tokens.map((t) => t.kind)).toEqual(['time']);
  });

  it('adds nothing for an empty title', async () => {
    await open({ mode: 'event' });
    await press(box(), 'Enter');
    await fill(box(), 'fri 7pm');
    await press(box(), 'Enter');
    await tap(button('Add'));
    expect(added).toEqual([]);
    expect(box().value).toBe('fri 7pm');
  });

  it('a ghost button sets a chip by hand, once', async () => {
    await open({ mode: 'item' });
    await act(async () => box().focus());
    await fill(box(), 'lemons');
    await tap(button('Add a quantity'));
    await tap(button('More Quantity'));
    await tap(button('Done'));
    expect(chips()).toEqual(['Quantity 3. Change']);
    await press(box(), 'Enter');
    await fill(box(), 'pears');
    await press(box(), 'Enter');
    expect(added[0][0]).toMatchObject({ title: 'lemons', qty: 3 });
    expect(added[1][0].qty).toBeUndefined();
  });

  it('a manual chip can be removed', async () => {
    await open({ mode: 'todo', defaults: { who: 'S' } });
    await fill(box(), 'bins');
    expect(chips()).toEqual(['For Sam. Change']);
    await tap(button('For Sam. Change'));
    await tap(button('Remove'));
    await press(box(), 'Enter');
    expect(added[0][0].who).toBeUndefined();
    await fill(box(), 'recycling');
    await press(box(), 'Enter');
    expect(added[1][0].who).toBe('S');
  });

  it('several things at once share the chips set by hand', async () => {
    await open({ mode: 'item', defaults: { who: 'both' } });
    await fill(box(), 'milk, 2 eggs; bread');
    expect(document.body.textContent).toContain('Adds 3 things');
    await tap(button('Add'));
    expect(added[0].map((r) => [r.title, r.qty, r.who])).toEqual([['milk', undefined, 'both'], ['eggs', 2, 'both'], ['bread', undefined, 'both']]);
  });

  it('a pasted block is added in order without touching the typed text', async () => {
    await open({ mode: 'item' });
    await fill(box(), 'half');
    expect(await paste(box(), '- milk\n- eggs\n- [ ] bread')).toBe(true);
    expect(added[0].map((r) => r.title)).toEqual(['milk', 'eggs', 'bread']);
    expect(box().value).toBe('half');
    expect(await paste(box(), 'one line')).toBe(false);
  });

  it('a paste leaves the half-typed line its chips; into an empty box the chips go with it', async () => {
    await open({ mode: 'item' });
    const forUs = async () => {
      await act(async () => box().focus());
      await tap(button('Whose is it?'));
      await tap(button('us'));
    };
    await fill(box(), 'cheese');
    await forUs();
    await paste(box(), 'rope\ntape');
    expect(added[0].map((r) => [r.title, r.who])).toEqual([['rope', undefined], ['tape', undefined]]);
    expect(chips()).toEqual(['For both of you. Change']);
    await press(box(), 'Enter');
    expect(added[1][0]).toMatchObject({ title: 'cheese', who: 'both' });
    await wait(300);
    await forUs();
    await paste(box(), 'soap\nsalt');
    expect(added[2].map((r) => r.who)).toEqual(['both', 'both']);
    await fill(box(), 'jam');
    await press(box(), 'Enter');
    expect(added[3][0].who).toBeUndefined();
  });

  it('asks before adding more than twelve', async () => {
    await open({ mode: 'item' });
    const block = Array.from({ length: 13 }, (_, i) => `thing ${'abcdefghijklm'[i]}`).join('\n');
    await paste(box(), block);
    expect(added).toEqual([]);
    expect(document.body.textContent).toContain('Add all 13?');
    await tap(button('Not now'));
    await wait(400);
    expect(added).toEqual([]);
    await paste(box(), block);
    await tap(button('Add all'));
    expect(added[0]).toHaveLength(13);
    expect(said.toasts).toEqual([]);
  });

  it('caps a big haul at one hundred and says so', async () => {
    await open({ mode: 'item' });
    await paste(box(), Array.from({ length: 130 }, () => 'thing').join('\n'));
    await tap(button('Add all'));
    expect(added[0]).toHaveLength(100);
    expect(said.toasts).toEqual(["That's a big haul. The first 100 are in."]);
  });

  it('keeps the line when adding fails, at once or later', async () => {
    let how: () => void | Promise<void> = () => {
      throw new Error('no');
    };
    await open({ mode: 'item', onAdd: () => how() });
    await fill(box(), '2 lemons');
    await press(box(), 'Enter');
    expect(box().value).toBe('2 lemons');
    how = () => Promise.reject(new Error('later'));
    await press(box(), 'Enter');
    await wait(5);
    expect(box().value).toBe('2 lemons');
    await paste(box(), 'milk\neggs');
    await wait(5);
    expect(box().value).toBe('milk\teggs\t2 lemons');
    expect(new Set(said.toasts)).toEqual(new Set(["That didn't go in. It's still in the box."]));
  });

  it('a suggestion adds straight away with the chips', async () => {
    const suggest = vi.fn((p: string) => ['lemons', 'lemonade', 'c', 'd', 'e', 'f'].map((label) => ({ label, hint: p })));
    await open({ mode: 'item', suggest });
    expect(suggest).not.toHaveBeenCalled();
    await fill(box(), '2 lem');
    expect(suggest).toHaveBeenLastCalledWith('lem');
    expect(document.querySelectorAll('[aria-label="Suggestions"] button')).toHaveLength(5);
    await tap(button(/^lemonade/));
    expect(added[0]).toEqual([expect.objectContaining({ title: 'lemonade', qty: 2 })]);
    expect(box().value).toBe('');
  });

  it('Escape clears; long titles are clipped', async () => {
    await open({ mode: 'item' });
    await fill(box(), 'milk');
    await press(box(), 'Escape');
    expect(box().value).toBe('');
    await fill(box(), 'x'.repeat(200));
    await press(box(), 'Enter');
    expect(added[0][0].title).toHaveLength(140);
  });

  it('folds the chip row only after a press elsewhere is over', async () => {
    await open({ mode: 'item' });
    const fire = async (type: string) => {
      window.dispatchEvent(new Event(type));
      await wait(200);
    };
    await act(async () => box().focus());
    expect(buttons('Add a note')).toHaveLength(1);
    await fire('pointerdown');
    await act(async () => box().blur());
    await wait(200);
    expect(buttons('Add a note')).toHaveLength(1);
    await fire('pointerup');
    expect(buttons('Add a note')).toHaveLength(0);
  });

  it('names new chips for screen readers after a pause', async () => {
    await open({ mode: 'todo' });
    await fill(box(), 'bins every thu @sam');
    const live = () => document.querySelector('p[aria-live="polite"]')?.textContent;
    expect(live()).toBe('');
    await wait(700);
    expect(live()).toBe('Repeats every week on Thursday. For Sam');
  });

  it('names the same chip again on the next line, but not a default', async () => {
    await open({ mode: 'item', defaults: { who: 'S' } });
    const heard: string[] = [];
    const live = document.querySelector('p[aria-live="polite"]')!;
    const watch = new MutationObserver(() => live.textContent && heard.push(live.textContent));
    watch.observe(live, { childList: true, characterData: true, subtree: true });
    for (const line of ['2 lemons', '2 apples']) {
      await fill(box(), line);
      await wait(700);
      await press(box(), 'Enter');
    }
    await wait(700);
    watch.disconnect();
    expect(heard).toEqual(['Quantity 2', 'Quantity 2']);
  });

  it('floating: fixed to the bottom edge while no keyboard is open, and it adds all the same', async () => {
    await open({ mode: 'item', floating: true });
    const bar = box().closest<HTMLElement>('.fixed');
    expect(bar?.style.bottom).toBe('0px');
    await fill(box(), '2 lemons');
    await press(box(), 'Enter');
    expect(added[0][0]).toMatchObject({ title: 'lemons', qty: 2 });
  });

  it('works before the partner has joined', async () => {
    people.partner = null;
    await open({ mode: 'todo' });
    await act(async () => box().focus());
    await fill(box(), 'bins @them');
    expect(chips()).toEqual([]);
    await tap(button('Whose is it?'));
    expect(buttons(/^(me|us|Sam)$/).map(nameOf)).toEqual(['me', 'us']);
    await tap(button('us'));
    await press(box(), 'Enter');
    expect(added[0][0]).toMatchObject({ title: 'bins @them', who: 'both' });
  });
});
