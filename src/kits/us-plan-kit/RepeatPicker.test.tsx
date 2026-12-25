// @vitest-environment happy-dom
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RepeatPicker } from './RepeatPicker';
import { button, buttons, fill, mount, nameOf, tap } from './testing';
import type { RepeatRule } from './types';

vi.mock('@/core/services', async (original) => ({ ...(await original<typeof import('@/core/services')>()), useToday: () => '2027-01-14' }));

let view: Awaited<ReturnType<typeof mount>> | null = null;
let sent: (RepeatRule | undefined)[] = [];
const last = (): RepeatRule | undefined => sent[sent.length - 1];

function Host({ start, ...rest }: { start?: RepeatRule; allowAfterDone?: boolean; anchor?: string; weekStartsOn?: 0 | 1 }) {
  const [value, setValue] = useState(start);
  return (
    <RepeatPicker
      {...rest}
      value={value}
      onChange={(r) => {
        sent.push(r);
        setValue(r);
      }}
    />
  );
}

beforeEach(() => {
  sent = [];
});
afterEach(async () => {
  await view?.unmount();
  view = null;
});

const THU = '2027-01-14';
const page = (): string => document.body.textContent ?? '';
const pressed = (): string[] => buttons(/./).filter((b) => b.getAttribute('aria-pressed') === 'true').map(nameOf);

describe('RepeatPicker', () => {
  it('each preset emits its rule', async () => {
    view = await mount(<Host />);
    const cases: [string, RepeatRule][] = [
      ['Every day', { mode: 'schedule', every: 1, unit: 'day', anchor: THU }],
      ['Every week', { mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: THU }],
      ['Every 2 weeks', { mode: 'schedule', every: 2, unit: 'week', weekdays: [4], anchor: THU }],
      ['Every month', { mode: 'schedule', every: 1, unit: 'month', monthDay: 14, anchor: THU }],
      ['Every year', { mode: 'schedule', every: 1, unit: 'year', anchor: THU }],
    ];
    for (const [name, rule] of cases) {
      await tap(button(name));
      expect(last()).toEqual(rule);
      expect(pressed()).toContain(name);
    }
    await tap(button("Doesn't repeat"));
    expect(sent).toHaveLength(6);
    expect(last()).toBeUndefined();
  });

  it('starts at the given day', async () => {
    view = await mount(<Host anchor="2027-02-02" />);
    await tap(button('Every week'));
    expect(last()).toMatchObject({ weekdays: [2], anchor: '2027-02-02' });
  });

  it('one weekday always stays on, and the anchor follows the first day', async () => {
    view = await mount(<Host />);
    await tap(button('Custom'));
    expect(last()).toMatchObject({ weekdays: [4] });
    const before = sent.length;
    await tap(button('Thursday'));
    expect(sent).toHaveLength(before);
    await tap(button('Monday'));
    expect(last()).toMatchObject({ weekdays: [1, 4], anchor: THU });
    await tap(button('Thursday'));
    expect(last()).toMatchObject({ weekdays: [1], anchor: '2027-01-18' });
    await tap(button('More Every'));
    expect(last()).toMatchObject({ every: 2, weekdays: [1], anchor: '2027-01-18' });
  });

  it('orders the weekdays by the first day of the week', async () => {
    view = await mount(<Host start={{ mode: 'schedule', every: 1, unit: 'week', weekdays: [2, 4], anchor: THU }} weekStartsOn={0} />);
    expect(buttons(/^(Sun|Mon|Tues|Wednes|Thurs|Fri|Satur)day$/).map(nameOf)[0]).toBe('Sunday');
  });

  it('counts from the last time it was done', async () => {
    view = await mount(<Host allowAfterDone />);
    await tap(button('Custom'));
    await tap(button(/^When it was last done/));
    expect(last()).toEqual({ mode: 'after-done', every: 1, unit: 'week' });
    expect(page()).toContain('Next one lands 1 week after you tick it.');
    expect(buttons('Monday')).toEqual([]);
    await tap(button('Year'));
    expect(last()).toMatchObject({ mode: 'schedule', unit: 'year' });
    expect(buttons(/^When it was last done/)).toEqual([]);
  });

  it('hides that choice when the caller does not want it', async () => {
    view = await mount(<Host />);
    await tap(button('Custom'));
    expect(buttons(/^When it was last done/)).toEqual([]);
  });

  it('describes the rule and shows three dates', async () => {
    view = await mount(<Host start={{ mode: 'schedule', every: 1, unit: 'week', weekdays: [4], anchor: THU }} />);
    expect(pressed()).toEqual(expect.arrayContaining(['Every week']));
    expect(page()).toContain('every week on Thu');
    expect(page()).toMatch(/Next:\s*Thu 14 Jan ·Thu 21 Jan ·Thu 28 Jan/);
  });

  it('month: a day or the last day, with a word about short months', async () => {
    view = await mount(<Host start={{ mode: 'schedule', every: 1, unit: 'month', monthDay: 28, anchor: '2027-01-28' }} />);
    await tap(button('Custom'));
    expect(page()).not.toContain('Shorter months');
    await tap(button('More On day'));
    expect(last()).toMatchObject({ monthDay: 29, anchor: '2027-01-29' });
    expect(page()).toContain('Shorter months use their last day.');
    await tap(button('Last day'));
    expect(last()).toMatchObject({ monthDay: 'last', anchor: '2027-01-31' });
  });

  it('ends on a date, never before it starts', async () => {
    view = await mount(<Host start={{ mode: 'schedule', every: 3, unit: 'day', anchor: THU }} />);
    await tap(button('On a date'));
    expect(last()).toMatchObject({ until: '2027-04-14' });
    const date = document.querySelector<HTMLInputElement>('input[type="date"]');
    if (!date) throw new Error('no date input');
    await fill(date, '2027-02-01');
    expect(last()).toMatchObject({ until: '2027-02-01' });
    const before = sent.length;
    await fill(date, '2027-01-01');
    expect(sent).toHaveLength(before);
    expect(page()).toContain('Pick a day on or after the first one.');
    await tap(button('Never'));
    expect(last()).toEqual({ mode: 'schedule', every: 3, unit: 'day', anchor: THU });
  });
});
