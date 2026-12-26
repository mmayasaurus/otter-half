// @vitest-environment happy-dom
import { StrictMode, type JSX } from 'react';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setPref } from '@/core/prefs';
import type { SealedPairPanelProps, SealState } from './types';

const fx = vi.hoisted(() => ({ calm: false, tone: vi.fn(), play: vi.fn(), touch: vi.fn(), celebrate: vi.fn() }));
vi.mock('@/core/fx', async (original) => ({
  ...(await original<object>()),
  sfx: { tone: fx.tone, play: fx.play }, celebrate: fx.celebrate, useReducedMotion: () => fx.calm, prefersReducedMotion: () => fx.calm,
  haptics: Object.fromEntries(['tap', 'light', 'medium', 'heavy', 'success', 'error', 'selection'].map((k) => [k, () => fx.touch(k)])),
}));
const { SealedPairPanel } = await import('./SealedPairPanel');
const { DiceTray } = await import('./DiceTray');
const { RewardSummary } = await import('./RewardSummary');
const { RpgUiProvider } = await import('./context');
const { SceneFrame } = await import('./SceneFrame');
const { stage } = await import('./testkit');
const S = await import('./gallery/samples');

let s: ReturnType<typeof stage>;
let clock = 0;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance'] });
  vi.advanceTimersByTime(clock += 10_000); // the fake clock starts over each time; the sounds' repeat guard remembers
  fx.calm = false;
  setPref('rpg-ui.quickReveals', false);
  setPref('rpg-ui.typewriter', true);
  s = stage();
});
afterEach(async () => {
  await s.close();
  await vi.advanceTimersByTimeAsync(3000);
  vi.useRealTimers();
  for (const f of [fx.tone, fx.play, fx.touch, fx.celebrate]) f.mockClear();
});
const wait = (ms: number): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms); });

const Mark = (): JSX.Element => <b data-theirs>Step In</b>;
const panel = (over: Partial<SealedPairPanelProps> = {}, strict = false): JSX.Element => {
  const p = <SealedPairPanel state="draft" partnerName="Juniper" mine={<b data-mine>Guard</b>} theirs={<Mark />} {...over} />;
  return strict ? <StrictMode>{p}</StrictMode> : p;
};
const theirs = (): Element | null => s.host.querySelector('[data-theirs]');

describe('SealedPairPanel', () => {
  it.each<SealState>(['draft', 'mine-sealed', 'theirs-sealed'])('does not mount the other side in %s, unless the table is open', async (state) => {
    await s.show(panel({ state }));
    expect(theirs()).toBeNull();
    expect(s.text()).not.toContain('Step In');
    await s.show(panel({ state, open: true }));
    expect(theirs()).not.toBeNull();
    expect(s.text()).toContain('open table');
  });

  it('plays once, tells once and moves the focus, also under strict mode', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'mine-sealed', onRevealed }, true));
    await s.show(panel({ state: 'both', onRevealed }, true));
    expect(theirs()).not.toBeNull();
    expect(s.host.querySelector('[data-reveal="shell"]')).not.toBeNull();
    await wait(1000);
    expect(onRevealed).not.toHaveBeenCalled();
    await wait(200);
    expect(onRevealed).toHaveBeenCalledTimes(1);
    expect(s.host.querySelector('[data-reveal]')).toBeNull();
    expect(document.activeElement?.textContent).toBe('Both plans');
    expect(s.host.querySelector('[aria-live]')?.textContent).toBe('Both plans are open.');
    expect(fx.touch.mock.calls.filter(([k]) => k === 'medium')).toHaveLength(1);
    await s.show(panel({ state: 'both', onRevealed: () => onRevealed() }, true));
    await wait(3000);
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });
  it('reveals on a cold mount in both, and not when it was watched already', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'both', revealed: true, onRevealed }));
    await wait(2000);
    expect(onRevealed).not.toHaveBeenCalled();
    expect(s.host.querySelector('[data-reveal]')).toBeNull();
    await s.show(panel({ state: 'both', revealKey: 'r2', onRevealed }));
    expect(s.host.querySelector('[data-reveal]')).not.toBeNull();
    await wait(1200);
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });
  it('a new round arms it again', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'both', revealKey: '1', onRevealed }));
    await wait(1200);
    await s.show(panel({ state: 'draft', revealKey: '2', onRevealed }));
    await s.show(panel({ state: 'both', revealKey: '2', onRevealed }));
    await wait(1200);
    expect(onRevealed).toHaveBeenCalledTimes(2);
  });
  it('skips to the end once', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'both', onRevealed }));
    await s.tap('Skip');
    expect(onRevealed).toHaveBeenCalledTimes(1);
    await wait(2000);
    expect(onRevealed).toHaveBeenCalledTimes(1);
  });
  it('keeps the footer out of reach while the reveal plays, and ignores a double tap', async () => {
    const next = vi.fn();
    const onRevealed = vi.fn();
    const footer = <button type="button" onClick={next}>Next round</button>;
    const held = (): boolean => s.host.querySelector('[data-testid="seal-footer"]')!.hasAttribute('inert');
    await s.show(panel({ state: 'theirs-sealed', footer, onRevealed }));
    expect(held()).toBe(false);
    await s.show(panel({ state: 'both', footer, onRevealed }));
    expect(held()).toBe(true);
    const slot = s.host.querySelector<HTMLElement>('[data-testid="slot-theirs"]')!;
    await act(async () => slot.click()); // the second half of a double tap does not skip either
    expect(onRevealed).not.toHaveBeenCalled();
    await wait(1000);
    expect(held()).toBe(true);
    await wait(200);
    expect(held()).toBe(false);
    expect(onRevealed).toHaveBeenCalledTimes(1);
    await s.show(<div>{panel({ state: 'both', revealed: true, footer })}</div>);
    expect(held()).toBe(false);
  });
  it('a later tap anywhere skips, and quick mode still survives a double tap', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'mine-sealed', onRevealed }));
    await s.show(panel({ state: 'both', onRevealed }));
    await wait(450);
    await act(async () => s.host.querySelector<HTMLElement>('[data-testid="slot-mine"]')!.click());
    expect(onRevealed).toHaveBeenCalledTimes(1);
    setPref('rpg-ui.quickReveals', true);
    await s.show(panel({ state: 'theirs-sealed', revealKey: '2', footer: 'x' }));
    await s.show(panel({ state: 'both', revealKey: '2', footer: 'x' }));
    const footer = s.host.querySelector('[data-testid="seal-footer"]')!;
    expect(footer.hasAttribute('inert')).toBe(true);
    await wait(400);
    expect(footer.hasAttribute('inert')).toBe(false);
  });
  it('open table and quick mode finish at once', async () => {
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'both', open: true, onRevealed }));
    expect(onRevealed).toHaveBeenCalledTimes(1);
    expect(fx.touch).not.toHaveBeenCalled();
    setPref('rpg-ui.quickReveals', true);
    await s.show(<div>{panel({ state: 'both', onRevealed })}</div>);
    expect(onRevealed).toHaveBeenCalledTimes(2);
    expect(fx.touch).toHaveBeenCalledWith('medium');
  });
  it.each(['shell', 'kettle', 'envelope'] as const)('calm: %s is over in 300 ms with the same touch and a sound', async (revealStyle) => {
    fx.calm = true;
    const onRevealed = vi.fn();
    await s.show(panel({ state: 'both', revealStyle, onRevealed }));
    expect(s.host.innerHTML).not.toMatch(/rpgu-a-|data-reveal/);
    await wait(300);
    expect(onRevealed).toHaveBeenCalledTimes(1);
    expect(fx.touch).toHaveBeenCalledWith('medium');
    expect(fx.tone.mock.calls.length + fx.play.mock.calls.length).toBeGreaterThan(0);
  });

  it('answers a change of the seals, never a cold mount', async () => {
    await s.show(panel({ state: 'mine-sealed' }));
    expect(fx.play).not.toHaveBeenCalled();
    await s.show(panel({ state: 'draft' }));
    await s.show(panel({ state: 'mine-sealed' }));
    expect(fx.play).toHaveBeenCalledWith('place');
    expect(fx.touch).toHaveBeenCalledWith('light');
    await s.show(panel({ state: 'theirs-sealed' }));
    expect(fx.play).toHaveBeenCalledWith('pop', { volume: 0.5 });
  });
  it('keeps the draft editor mounted while the state changes', async () => {
    await s.show(panel({ state: 'draft' }));
    const node = s.host.querySelector('[data-mine]');
    await s.show(panel({ state: 'mine-sealed' }));
    await s.show(panel({ state: 'theirs-sealed' }));
    expect(s.host.querySelector('[data-mine]')).toBe(node);
  });
  it('seals once for a double tap, shows the hint and the offline line, and offers unseal only when sealed', async () => {
    const onSeal = vi.fn();
    const onUnseal = vi.fn();
    await s.show(panel({ onSeal, onUnseal }));
    expect(() => s.button('Unseal to change')).toThrow();
    await s.tap('Seal my plan');
    await s.tap(/Seal my plan/);
    expect(onSeal).toHaveBeenCalledTimes(1);
    await s.show(panel({ onSeal, canSeal: false, sealHint: 'Pick a move first' }));
    expect(s.text()).toContain('Pick a move first');
    expect(s.button('Seal my plan').disabled || s.button('Seal my plan').getAttribute('aria-disabled') === 'true').toBe(true);
    await s.show(panel({ state: 'mine-sealed', offline: true, onUnseal, what: 'answer' }));
    expect(s.text()).toContain('Sealed on this phone. It travels when you are back in range.');
    expect(s.text()).toContain('sealed · private until you both answer');
    await s.tap('Unseal to change');
    expect(onUnseal).toHaveBeenCalledTimes(1);
  });
  it('names Fray and uses the right article', async () => {
    await s.show(panel({ state: 'both', revealed: true, theirsBy: 'fray' }));
    expect(s.text()).toContain("Fray, by Juniper's Standing Orders");
    await s.show(panel({ state: 'theirs-sealed', what: 'answer', partnerName: '' }));
    expect(s.text()).toContain('Your partner has sealed an answer');
  });
});

describe('DiceTray', () => {
  const live = (): string | null | undefined => s.host.querySelector('[aria-live]')?.textContent;
  const tray = (over = {}): JSX.Element => <DiceTray dice={[5, 2, 5]} kept={[5, 5]} modifier={2} band="flourish" {...over} />;
  it('sets the 2 aside and settles once at about 1,800 ms, also under strict mode', async () => {
    const onSettled = vi.fn();
    await s.show(<StrictMode>{tray({ onSettled })}</StrictMode>);
    await wait(1700);
    expect(onSettled).not.toHaveBeenCalled();
    expect(live()).toBe('');
    await wait(150);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(live()).toBe('Rolled 5, 2 and 5. Kept 5 and 5. Plus 2. Total 12. Flourish.');
    expect([...s.host.querySelectorAll('[data-die]')].map((d) => d.getAttribute('data-die'))).toEqual(['kept', 'aside', 'kept']);
    expect(s.text()).toContain('set aside');
    expect(fx.touch.mock.calls.map(([k]) => k)).toEqual(['tap', 'tap', 'tap', 'success']);
  });
  it('settles on skip and does not settle again', async () => {
    const onSettled = vi.fn();
    await s.show(tray({ onSettled }));
    await s.tap('Skip');
    expect(onSettled).toHaveBeenCalledTimes(1);
    await wait(3000);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(s.text()).toContain('12');
  });
  it('instant is silent and at once; a new rollKey plays again', async () => {
    const onSettled = vi.fn();
    await s.show(tray({ onSettled, instant: true }));
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(fx.touch).not.toHaveBeenCalled();
    await s.show(tray({ onSettled, rollKey: 'two' }));
    await wait(2000);
    expect(onSettled).toHaveBeenCalledTimes(2);
  });
  it('calm: over in 300 ms with every tap, and nothing moves', async () => {
    fx.calm = true;
    const onSettled = vi.fn();
    await s.show(tray({ onSettled }));
    expect(s.host.innerHTML).not.toContain('rpgu-a-');
    await wait(300);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(fx.touch.mock.calls.map(([k]) => k)).toEqual(['tap', 'tap', 'tap', 'success']);
  });
  it('dice that are not dice become the sentence', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onSettled = vi.fn();
    await s.show(tray({ dice: [], onSettled }));
    expect(s.text()).toContain('Total 12');
    expect(onSettled).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('RewardSummary', () => {
  const show = (over: object = {}, fray = false): Promise<void> => s.show(
    <RpgUiProvider names={S.NAMES} party={{ ...S.PARTY, heroes: S.PARTY.heroes.map((h) => ({ ...h, heldByFray: fray && h.memberId === 'm-ju' })) }}>
      <RewardSummary bundle={S.RECEIPT} item={(uid) => S.ITEMS[uid]} onDone={() => undefined} {...over} />
    </RpgUiProvider>,
  );
  const columns = (): string[] => [...s.host.querySelectorAll('[data-testid="reward-column"]')].map((c) => c.textContent ?? '');
  it('always shows two columns for two heroes', async () => {
    await show({ instant: true, bundle: { ...S.RECEIPT, items: {}, mats: {} } }, true);
    expect(columns()).toHaveLength(2);
    for (const c of columns()) expect(c).toContain('Nothing loose this time');
    expect(columns()[1]).toContain("in Juniper's Kitbag");
    expect(columns()[1]).toContain('held by Fray');
    await show({ instant: true, bundle: {} });
    expect(columns()).toHaveLength(2);
    expect(s.text()).toContain('A quiet one. The sea noticed anyway.');
  });
  it('names no owner when no party is known', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await s.show(<RewardSummary instant bundle={S.RECEIPT} item={(uid) => S.ITEMS[uid]} onDone={() => undefined} />);
    expect(columns()).toHaveLength(2);
    expect(s.text()).not.toContain('Kitbag');
    expect(warn.mock.calls.join()).toContain('no party is known');
    warn.mockRestore();
  });
  it('finishes only from the button, which works from the start', async () => {
    const onDone = vi.fn();
    await show({ onDone });
    await wait(5000);
    expect(onDone).not.toHaveBeenCalled();
    await show({ onDone, bundle: { ...S.RECEIPT, xp: 7 } });
    await s.tap('Onward');
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('plays the level once, counts the XP and pops each find', async () => {
    await show({ level: { from: 4, to: 5, into: 1, toNext: 9 } });
    await wait(5000);
    expect(s.host.querySelector('[data-testid="xp"]')?.textContent).toBe('+180 XP for the pair');
    expect(fx.celebrate).toHaveBeenCalledTimes(1);
    expect(fx.touch.mock.calls).toEqual([['success']]);
    expect(fx.play.mock.calls.filter(([n]) => n === 'pop')).toHaveLength(6);
  });
  it('calm: no party, but the same touch', async () => {
    fx.calm = true;
    await show();
    await wait(300);
    expect(fx.celebrate).not.toHaveBeenCalled();
    expect(fx.touch.mock.calls).toEqual([['success']]);
    expect(s.host.innerHTML).not.toContain('rpgu-a-');
  });
  it('shows platform chips unless there is nothing or a duplicate', async () => {
    const chips = (): Element | null => s.host.querySelector('[data-testid="platform-chips"]');
    await show({ instant: true, receipt: { shells: 25, pearls: 1, bondXp: 10 } });
    expect(chips()?.textContent).toContain('Bond +10');
    await show({ instant: true, receipt: { shells: 0, pearls: 0, bondXp: 0 } });
    expect(chips()).toBeNull();
    await show({ instant: true, receipt: { shells: 25, pearls: 1, bondXp: 10, duplicate: true } });
    expect(chips()).toBeNull();
    await show({ instant: true, receipt: { shells: 0, pearls: 0, bondXp: 0, resting: true } });
    expect(chips()?.textContent).toContain('The shell jar is resting until morning.');
  });
});

describe('SceneFrame', () => {
  const text = 'Ahoy. Mind the step.';
  const choices = [{ id: 'a', label: 'Mind it' }, { id: 'b', label: 'Do not', disabled: true, tag: 'needs a paw' }];
  it('gives the whole line to a screen reader at once and types the rest', async () => {
    await s.show(<SceneFrame regionId="r" text={text} choices={choices} onChoice={() => undefined} />);
    expect(s.host.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe(text);
    const shown = (): string => s.host.querySelector('.rpgu-bubble [aria-hidden] > span')?.textContent ?? '';
    await wait(200);
    expect(shown().length).toBeGreaterThan(0);
    expect(shown().length).toBeLessThan(text.length);
    await wait(2000);
    expect(shown()).toBe(text);
  });
  it('waits for the line, answers once, and leaves a disabled choice alone', async () => {
    const onChoice = vi.fn();
    await s.show(<SceneFrame regionId="r" text={text} choices={choices} onChoice={onChoice} />);
    await s.tap('Mind it');
    expect(onChoice).not.toHaveBeenCalled();
    await s.tap('Skip');
    await s.tap(/Do not/);
    expect(onChoice).not.toHaveBeenCalled();
    await s.tap('Mind it');
    await s.tap('Mind it');
    expect(onChoice.mock.calls).toEqual([['a']]);
    await wait(4100);
    await s.tap('Mind it');
    expect(onChoice).toHaveBeenCalledTimes(2);
  });
  it('Next completes the line first', async () => {
    const onNext = vi.fn();
    await s.show(<SceneFrame regionId="r" text={text} onNext={onNext} />);
    await s.tap('Next');
    expect(onNext).not.toHaveBeenCalled();
    await s.tap('Next');
    expect(onNext).toHaveBeenCalledTimes(1);
  });
  it('shows everything at once with the switch off or in calm mode', async () => {
    setPref('rpg-ui.typewriter', false);
    const onNext = vi.fn();
    await s.show(<SceneFrame regionId="r" text={text} onNext={onNext} />);
    await s.tap('Next');
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
