// @vitest-environment happy-dom
import { useState } from 'react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prompt } from '../fixtures';
import { ANN, BEN, actAs, all, click, mount, named, reset, text, type, unmount } from '../testing/fake';
import type { AnswerForm, AnswerValue, Prompt } from '../types';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });      // a busy machine is not a failure
vi.mock('@/core/sdk', async () => (await import('../testing/fake')).sdk);
vi.mock('@/core/services', async () => (await import('../testing/fake')).services);
vi.mock('@/core/fx', async (real) => ({ ...(await real<object>()), sfx: { play: () => {} }, haptics: { tap() {}, light() {}, medium() {} }, useReducedMotion: () => true }));

const { AnswerInput } = await import('./AnswerInput');
const { AnswerPairView, AnswerView } = await import('./AnswerView');
const { PromptCard } = await import('./PromptCard');
const { isComplete } = await import('../answers');

let value: AnswerValue | undefined;
function Live(p: { prompt: Prompt; echo?: boolean; mode?: 'guess' }): ReactElement {
  const [v, set] = useState<AnswerValue | undefined>(value);
  return <AnswerInput {...p} value={v} onChange={(next) => { value = next; set(next); }} />;
}
const opts = { options: ['Tea', 'Coffee', 'Soup', 'Juice'] };
const inputs = (): HTMLElement[] => all('input[type=radio], input[type=checkbox]');

beforeEach(() => {
  reset();
  actAs(ANN);
  value = undefined;
});
afterEach(unmount);

describe('AnswerInput: complete, then clear', () => {
  it('text and finish', async () => {
    for (const form of ['text', 'finish'] as const) {
      value = undefined;
      const p = prompt('x', { form, text: 'My best idea is…' });
      await mount(<Live prompt={p} />);
      const field = all('textarea, input')[0]!;
      await type(field, 'a boat');
      expect(value).toEqual({ form, text: 'a boat' });
      await type(field, ' ');
      expect(isComplete(p, value)).toBe(false);
    }
  });
  it('pick-one and this-or-that keep the note while the pick changes', async () => {
    for (const form of ['pick-one', 'this-or-that'] as const) {
      value = undefined;
      await mount(<Live prompt={prompt('x', { form, options: opts.options.slice(0, form === 'pick-one' ? 4 : 2) })} />);
      await click(inputs()[1]!);
      await type(all('input:not([type=radio])')[0]!, 'always');
      await click(inputs()[0]!);
      expect(value).toEqual({ form, pick: 0, note: 'always' });
      await click(named('Clear my pick'));
      expect(value).toBeUndefined();
    }
  });
  it('pick-many stops at three and says so', async () => {
    const p = prompt('x', { form: 'pick-many', ...opts });
    await mount(<Live prompt={p} />);
    for (const i of [2, 0, 1, 3]) await click(inputs()[i]!);
    expect(value).toEqual({ form: 'pick-many', picks: [0, 1, 2] });
    expect(text()).toContain("Three's the limit");
    for (const i of [0, 1, 2]) await click(inputs()[i]!);
    expect(isComplete(p, value)).toBe(false);
  });
  it('slider has no value until touched; arrow keys move by five', async () => {
    await mount(<Live prompt={prompt('x', { form: 'slider', slider: { left: 'calm', right: 'wild' } })} />);
    const range = all('input[type=range]')[0]!;
    expect(range.getAttribute('aria-valuetext')).toBe('not set yet');
    const { act } = await import('react');
    await act(async () => void range.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
    expect(value).toEqual({ form: 'slider', at: 50 });
    await act(async () => void range.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true })));
    expect(value).toEqual({ form: 'slider', at: 55 });
    expect(range.getAttribute('aria-valuetext')).toBe('right in the middle');
    await click(named('Clear my pick'));
    expect(value).toBeUndefined();
  });
  it('emoji fills up to three slots and empties by tapping', async () => {
    const p = prompt('x', { form: 'emoji', options: ['😌', '😂', '🌊', '🔥', '🌱', '💤'] });
    await mount(<Live prompt={p} />);
    for (const e of ['😌', '😂', '🌊', '🔥']) await click(named(e));
    expect(value).toEqual({ form: 'emoji', emoji: ['😌', '😂', '🌊'] });
    await click(named('Remove 😂'));
    expect(value).toEqual({ form: 'emoji', emoji: ['😌', '🌊'] });
  });
  it('echo asks whether it is still true', async () => {
    await mount(<Live echo prompt={prompt('x')} />);
    await click(inputs()[1]!);
    expect(value).toEqual({ form: 'echo', still: 'mostly' });
  });
  it('a guess has no note field and names the partner', async () => {
    await mount(<Live mode="guess" prompt={prompt('x', { form: 'pick-one', ...opts })} />);
    expect(text()).toContain('What will Ben pick?');
    await click(inputs()[1]!);
    expect(text()).not.toContain('Add a few words');
  });
  it('photo and forms from a newer app version become a text field', async () => {
    for (const form of ['photo', 'hologram'] as AnswerForm[]) {
      await mount(<Live prompt={prompt('x', { form })} />);
      expect(all('textarea')).toHaveLength(1);
    }
  });
});

describe('answers on show', () => {
  const values: [Partial<Prompt>, AnswerValue, string][] = [
    [{}, { form: 'text', text: 'hello there' }, 'hello there'],
    [{ form: 'finish', text: 'What I like about {partner} is…' }, { form: 'finish', text: 'the laugh' }, 'What I like about Ann is the laugh'],
    [{ form: 'pick-one', ...opts }, { form: 'pick-one', pick: 1, note: 'oat milk' }, 'oat milk'],
    [{ form: 'pick-many', ...opts }, { form: 'pick-many', picks: [0, 2] }, 'Soup'],
    [{ form: 'this-or-that', options: ['Sea', 'Hill'] }, { form: 'this-or-that', pick: 0 }, 'Sea'],
    [{ form: 'slider', slider: { left: 'calm', right: 'wild' } }, { form: 'slider', at: 90 }, 'all the way wild'],
    [{ form: 'emoji' }, { form: 'emoji', emoji: ['🌊'] }, '🌊'],
    [{}, { form: 'echo', still: 'changed' }, "It's changed"],
    [{ form: 'hologram' as AnswerForm }, { form: 'hologram', text: 'from the future' } as unknown as AnswerValue, 'from the future'],
  ];
  it('renders every form, in the words of the person who answered', async () => {
    for (const [over, v, expected] of values) {
      const p = prompt('x', over);
      for (const compact of [false, true]) {
        await mount(<AnswerView prompt={p} value={v} by="ben" compact={compact} />);
        if (!compact) expect(text()).toContain(expected);
        else expect(text().length).toBeGreaterThan(0);
      }
    }
  });
  it('compares without scoring', async () => {
    const p = prompt('x', { form: 'pick-one', ...opts });
    await mount(<AnswerPairView prompt={p} mine={{ form: 'pick-one', pick: 1 }} theirs={{ form: 'pick-one', pick: 1 }} />);
    expect(text()).toContain('Same wavelength');
    await mount(<AnswerPairView prompt={p} mine={{ form: 'pick-one', pick: 1 }} theirs={{ form: 'pick-one', pick: 2 }} />);
    expect(text()).toContain('Two takes');
    await mount(<AnswerPairView prompt={p} mine={{ form: 'pick-one', pick: 1 }} />);
    expect(text()).not.toMatch(/Two takes|Same wavelength/);
  });
});

describe('PromptCard', () => {
  const card = { index: 0, prompt: prompt('x', { text: 'Secret words' }), source: 'pack' as const, at: 1, held: false, veiled: false, swapsLeft: 1 };
  it('gives the true reason for covering a card', async () => {
    const says = async (veiledFor: 'topic' | 'depth' | 'retired'): Promise<string> => {
      await mount(<PromptCard prompt={{ ...card, veiled: true, veiledFor }} />);
      expect(text()).not.toContain('Secret words');
      return text();
    };
    expect(await says('topic')).toContain("something you've switched off");
    expect(await says('depth')).toContain('deeper than your dial');
    expect(await says('retired')).toContain('waved goodbye');
  });
  it('hides the swap when held or spent, and the text when veiled', async () => {
    const swap = vi.fn();
    await mount(<PromptCard prompt={card} onSwap={swap} />);
    await click(named('Swap this question'));
    expect(swap).toHaveBeenCalledOnce();
    for (const over of [{ held: true }, { swapsLeft: 0 }]) {
      await mount(<PromptCard prompt={{ ...card, ...over }} onSwap={swap} />);
      expect(all('[aria-label="Swap this question"]')).toHaveLength(0);
    }
    const unveil = vi.fn();
    await mount(<PromptCard prompt={{ ...card, veiled: true }} onUnveil={unveil} />);
    expect(document.body.innerHTML).not.toContain('Secret words');
    await click(named('Show me anyway'));
    expect(unveil).toHaveBeenCalledOnce();
  });
  it('names who asked, and never offers "Not for us" on a written question', async () => {
    const written = { ...card, source: 'custom' as const, askedBy: BEN.id, askedFor: ANN.id };
    await mount(<PromptCard prompt={written} onRetire={() => {}} />);
    expect(text()).toContain('A question from Ben');
    expect(all('[aria-label="More for this question"]')).toHaveLength(0);
  });
});
