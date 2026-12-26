// @vitest-environment happy-dom
import { act, StrictMode, useLayoutEffect, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({ played: [] as string[], tones: 0, reduced: false }));
vi.mock('@/core/fx', () => {
  const quiet = () => undefined;
  return {
    sfx: { play: (name: string) => { fx.played.push(name); }, tone: () => { fx.tones += 1; }, unlock: quiet, setVolume: quiet },
    haptics: { tap: quiet, light: quiet, medium: quiet, heavy: quiet, success: quiet, error: quiet, warning: quiet },
    useReducedMotion: () => fx.reduced,
    prefersReducedMotion: () => fx.reduced,
    celebrate: quiet,
    confetti: quiet,
  };
});

import * as kit from './index';
import { setOtterKitLoaderForTests } from './otterBridge';
import { ALEX, BOOK, PROMPTS, SAM } from './gallery/fixtures';
import { revealAnnouncement } from './a11y';
import { hasBannedPhrase } from './logic';

// Time inside the tests is fake; this is only patience for a busy machine (the gallery is one big render).
vi.setConfig({ testTimeout: 60_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// performance.now() never goes backwards on a phone, but each fake clock starts again at 0. The sound guard keeps
// its last call at module level, so every test starts later than the one before it ended.
let clock = 0;
let host: HTMLDivElement;
let root: Root;
let errors: ReturnType<typeof vi.spyOn>;

const render = (ui: ReactNode) => act(async () => { root.render(ui); });
const advance = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const $ = <T extends Element = HTMLElement>(sel: string) => document.querySelector<T>(sel);
const $$ = (sel: string) => Array.from(document.querySelectorAll<HTMLElement>(sel));
const must = (sel: string) => {
  const el = $(sel);
  if (!el) throw new Error(`no element for ${sel}`);
  return el;
};
const byText = (text: string, sel = 'button') => {
  const el = $$(sel).find((e) => e.textContent?.trim() === text);
  if (!el) throw new Error(`no ${sel} reading "${text}"`);
  return el;
};
const click = (el: Element) => act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
const key = (el: Element, k: string) => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })); });
const type = (el: Element, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'performance', 'Date', 'requestAnimationFrame', 'cancelAnimationFrame'] });
  clock += 1_000_000;
  vi.advanceTimersByTime(clock);
  fx.played = []; fx.tones = 0; fx.reduced = false;
  setOtterKitLoaderForTests(null);
  errors = vi.spyOn(console, 'error');
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  await vi.advanceTimersByTimeAsync(1000);
  host.remove();
  expect(fx.played.filter((n) => /fail|error|lose/.test(n))).toEqual([]);
  expect(errors.mock.calls.filter((c: unknown[]) => !String(c[0]).includes('party-stage-kit'))).toEqual([]);
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const answers = { me: 'Tea', partner: 'Coffee' };
const reveal = (extra: Partial<kit.RevealStageProps> = {}) => (
  <kit.RevealStage me={ALEX} partner={SAM} left={<p>Tea</p>} right={<p>Coffee</p>} answers={answers} {...extra} />
);
const live = () => must('[data-reveal-live]').textContent;

describe('RevealStage', () => {
  it('keeps both answers out of the document until one shared pop, then calls onDone once', async () => {
    const onDone = vi.fn();
    await render(reveal({ verdict: 'twin', delayMs: 900, onDone }));
    await advance(899);
    expect($$('[data-reveal-content]')).toHaveLength(0);
    expect(document.body.textContent).not.toMatch(/Tea|Coffee/);
    expect(live()).toBe('Both answers are in.');
    await advance(1);
    expect($$('[data-reveal-content]')).toHaveLength(2);
    expect(live()).toBe(revealAnnouncement({ me: ALEX, partner: SAM, answers, verdict: 'twin' }));
    expect(fx.played).toContain('pop');
    await advance(1199);
    expect(onDone).not.toHaveBeenCalled();
    await advance(1);
    expect(onDone).toHaveBeenCalledTimes(1);
    await advance(10_000);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('settles at delay + 300 with reduced motion and moves nothing', async () => {
    const onDone = vi.fn();
    await render(reveal({ verdict: 'discovery', delayMs: 500, reducedMotion: true, onDone }));
    await advance(500);
    expect($('.psk-droplet, .psk-burst, .psk-rise, .psk-ripple, .psk-content-in, .psk-swell, .psk-bob')).toBeNull();
    await advance(299);
    expect(onDone).not.toHaveBeenCalled();
    await advance(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('instant shows everything with no timer, sound or onDone', async () => {
    const onDone = vi.fn();
    await render(reveal({ verdict: 'split', instant: true, onDone }));
    expect($$('[data-reveal-content]')).toHaveLength(2);
    await advance(20_000);
    expect(fx.played).toEqual([]);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('a discovery is named, drawn, and never dressed as a mistake', async () => {
    await render(reveal({ verdict: 'discovery', delayMs: 100 }));
    await advance(1500);
    const banner = must('[data-verdict-banner="discovery"]');
    expect(banner.textContent).toBe('New discovery');
    expect(banner.querySelector('svg')).not.toBeNull();
    expect(host.innerHTML).not.toMatch(/\b(?:bg|text|border|ring|stroke|fill)-(?:bad|warn)\b|cross/);
    expect(fx.played).toContain('flip');
  });

  it('counts the delay from render, so a slow commit does not push the pop back', async () => {
    const Slow = () => {
      useLayoutEffect(() => { vi.advanceTimersByTime(300); }, []);
      return null;
    };
    await render(<><Slow />{reveal({ delayMs: 900 })}</>);
    await advance(599);
    expect($$('[data-reveal-content]')).toHaveLength(0);
    await advance(1);
    expect($$('[data-reveal-content]')).toHaveLength(2);
  });

  it('a tap brings the pop forward; unmounting stops everything', async () => {
    await render(reveal({ delayMs: 3000 }));
    await click(must('[data-stage="RevealStage"]'));
    expect($$('[data-reveal-content]')).toHaveLength(2);
    const onDone = vi.fn();
    await render(<div key="other">{reveal({ delayMs: 500, onDone })}</div>);
    await render(null);
    await advance(5000);
    expect(onDone).not.toHaveBeenCalled();
  });

  it('pops once and finishes once under StrictMode', async () => {
    const onDone = vi.fn();
    await render(<StrictMode>{reveal({ delayMs: 200, onDone })}</StrictMode>);
    await advance(5000);
    expect(fx.played.filter((n) => n === 'pop')).toHaveLength(1);
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});

describe('RevealStage.reducedMotion wins over the device, both ways', () => {
  const moving = () => $$('.psk-hop, .psk-tilt, [data-otter-reaction]').length;
  for (const verdict of ['twin', 'discovery'] as const) {
    it(`${verdict}: true keeps every otter still, false lets both move`, async () => {
      const call = vi.fn();
      setOtterKitLoaderForTests(() => Promise.resolve({ OtterAvatar: () => <svg />, OtterReaction: () => <i />, playOtterCall: call }));
      await render(reveal({ verdict, delayMs: 300, reducedMotion: true }));
      await advance(700);
      expect($$('[data-mood-badge]')).toHaveLength(2);
      expect(moving()).toBe(0);
      expect(call).toHaveBeenCalledTimes(2); // still heard
      fx.reduced = true;
      await render(<div key="full">{reveal({ verdict, delayMs: 300, reducedMotion: false })}</div>);
      await advance(800);
      expect($$('[data-otter-reaction]')).toHaveLength(2);
      expect($$('.psk-hop, .psk-tilt')).toHaveLength(2);
    });
  }
});

describe('SealedBubble', () => {
  it('never reports on the partner, in any state', async () => {
    for (const state of ['empty', 'mine', 'theirs', 'both'] as const) {
      for (const count of [undefined, 3]) {
        await render(<kit.SealedBubble state={state} count={count} who={SAM} onOpen={() => undefined} />);
        const el = must('[data-stage="SealedBubble"]');
        const words = `${el.getAttribute('aria-label')} ${el.textContent}`;
        expect(words).not.toMatch(/not answered|waiting on|still waiting|hasn't/i);
        expect(hasBannedPhrase(words)).toBe(false);
      }
    }
  });
});

describe('ChoiceRow', () => {
  const options = [{ id: 'a', label: 'Fog' }, { id: 'b', label: 'Dark' }, { id: 'c', label: 'Neither' }];
  it('is a radio group; re-picking the same tile does nothing; arrows move', async () => {
    const onPick = vi.fn();
    await render(<kit.ChoiceRow options={options} value="b" onPick={onPick} />);
    const radios = $$('[role=radiogroup] [role=radio]');
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['false', 'true', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
    await click(radios[1]!);
    expect(onPick).not.toHaveBeenCalled();
    await click(radios[0]!);
    expect(onPick).toHaveBeenLastCalledWith('a');
    radios[1]!.focus();
    await key(radios[1]!, 'ArrowDown');
    expect(document.activeElement).toBe(radios[2]);
  });
  it('a non-empty other answer unchecks every tile; picking a tile clears it first', async () => {
    const calls: string[] = [];
    await render(<kit.ChoiceRow options={options} value="b" onPick={(id) => calls.push(`pick:${id}`)}
      allowOther={{ value: 'A lighthouse', onChange: (t) => calls.push(`other:${t}`) }} />);
    expect($$('[role=radio][aria-checked=true]')).toHaveLength(0);
    await click($$('[role=radio]')[1]!);
    expect(calls).toEqual(['other:', 'pick:b']);
  });
  it('clearing a restored answer keeps the field, and the keyboard, where they are', async () => {
    const Restored = () => {
      const [text, setText] = useState('Boat');
      return <kit.ChoiceRow options={options} onPick={() => undefined} allowOther={{ value: text, onChange: setText }} />;
    };
    await render(<Restored />);
    const input = must('input');
    input.focus();
    await type(input, '');
    expect($('input')).toBe(input);
    expect(document.activeElement).toBe(input);
    await type(input, 'Bo');
    await click($$('[role=radio]')[0]!);
    expect($('input')).toBeNull();
  });
  it('says that the other answer is the chosen one, and names the group', async () => {
    const row = (value: string, label?: string) => (
      <kit.ChoiceRow options={options} onPick={() => undefined} label={label} allowOther={{ value, onChange: () => undefined }} />
    );
    await render(row(''));
    expect(must('[data-other] button').getAttribute('aria-pressed')).toBe('false');
    expect(must('[role=radiogroup]').getAttribute('aria-label')).toBe(kit.DEFAULT_LABELS.choices);
    await render(row('Boat', 'Fog or dark?'));
    expect(must('[data-other] button').getAttribute('aria-pressed')).toBe('true');
    expect(must('[role=radiogroup]').getAttribute('aria-label')).toBe('Fog or dark?');
    await render(<kit.FilterChips single options={options} value={[]} onChange={() => undefined} label="Mood" />);
    expect(must('[role=radiogroup]').getAttribute('aria-label')).toBe('Mood');
  });
  it('disabled calls nothing', async () => {
    const spy = vi.fn();
    await render(<kit.ChoiceRow disabled options={options} onPick={spy} allowOther={{ value: '', onChange: spy }} />);
    for (const b of $$('button')) await click(b);
    expect(spy).not.toHaveBeenCalled();
    expect($('input')).toBeNull();
  });
});

describe('PredictRow', () => {
  it('shows every option it is given', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const options = Array.from({ length: 8 }, (_, i) => ({ id: String(i), label: `Option ${i}` }));
    await render(<kit.PredictRow label="What will Sam pick?" options={options} onPick={() => undefined} />);
    expect($$('[role=radio]')).toHaveLength(8);
  });
});

describe('BecauseInput', () => {
  it('emits at most 80 code points and never a line break; the counter starts at 60', async () => {
    const onChange = vi.fn();
    await render(<kit.BecauseInput value="" onChange={onChange} />);
    await type(must('input'), '🦦'.repeat(120));
    expect(Array.from(onChange.mock.lastCall![0] as string)).toHaveLength(80);
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(paste, { clipboardData: { getData: () => 'one\r\ntwo\nthree' } });
    await act(async () => { must('input').dispatchEvent(paste); });
    expect(onChange).toHaveBeenLastCalledWith('one two three');
    await render(<kit.BecauseInput value={'x'.repeat(59)} onChange={onChange} />);
    expect($('[data-counter]')).toBeNull();
    await render(<kit.BecauseInput value={'x'.repeat(60)} onChange={onChange} />);
    expect(must('[data-counter]').textContent).toBe('60/80');
    expect(document.body.textContent).toContain('20 characters left');
  });
});

describe('SealButton', () => {
  it('ignores presses until ready, and a double tap seals once', async () => {
    const onSeal = vi.fn();
    await render(<kit.SealButton ready={false} sealed={false} onSeal={onSeal} />);
    await click(byText('Pick an answer to seal'));
    expect(onSeal).not.toHaveBeenCalled();
    await render(<kit.SealButton ready sealed={false} onSeal={onSeal} />);
    await click(byText('Seal it'));
    await click(byText('Seal it'));
    expect(onSeal).toHaveBeenCalledTimes(1);
    expect(fx.played).toEqual(['place']);
  });
  it('is silent when mounted already sealed, and offers the way back', async () => {
    const onUnseal = vi.fn();
    const onSeal = vi.fn();
    await render(<kit.SealButton ready sealed onSeal={onSeal} onUnseal={onUnseal} />);
    await click(byText('Sealed'));
    expect(onSeal).not.toHaveBeenCalled();
    expect(fx.played).toEqual([]);
    await click(byText('Change my answer'));
    expect(onUnseal).toHaveBeenCalledTimes(1);
  });
});

describe('PartnerOtter', () => {
  const tier = () => $('[data-otter-tier]')?.getAttribute('data-otter-tier');
  it('falls from the couple\'s otter to the platform otter to the initial', async () => {
    await render(<kit.PartnerOtter who={ALEX} />);
    expect(tier()).toBe('3');
    expect(must('[role=img]').textContent).toBe('A');
    await render(<kit.PartnerOtter key="p" who={{ ...ALEX, otter: { fur: '#8a5a3c', belly: '#f0dcc0' } }} />);
    expect(tier()).toBe('2');
  });
  it('uses the pet kit when it draws, and recovers when it throws or draws nothing', async () => {
    const good = () => Promise.resolve({ OtterAvatar: (): ReactElement => <svg data-pet="" /> });
    setOtterKitLoaderForTests(good);
    await render(<kit.PartnerOtter key="good" who={ALEX} />);
    await advance(0);
    expect($('[data-otter-tier="1"] [data-pet]')).not.toBeNull();

    setOtterKitLoaderForTests(() => Promise.resolve({ OtterAvatar: (): ReactElement => <span role="img" /> }));
    await render(<kit.PartnerOtter key="empty" who={ALEX} />);
    await advance(0);
    expect(tier()).toBe('3');

    errors.mockImplementation(() => undefined);
    setOtterKitLoaderForTests(() => Promise.resolve({ OtterAvatar: () => { throw new Error('boom'); } }));
    await render(<kit.PartnerOtter key="bad" who={ALEX} />);
    await advance(0);
    expect(tier()).toBe('3');
    errors.mockClear();
  });
});

describe('the reaction of the pet kit', () => {
  it('plays over the avatar, in its box and at its size, then hands back', async () => {
    let finish: () => void = () => undefined;
    setOtterKitLoaderForTests(() => Promise.resolve({
      OtterAvatar: () => <svg data-pet="" />,
      OtterReaction: (p: { size?: number; onDone?: () => void }) => {
        finish = () => p.onDone?.();
        return <i data-size={p.size} />;
      },
    }));
    await render(<kit.PartnerOtter who={ALEX} size={40} />);
    await advance(0);
    await render(<kit.PartnerOtter who={ALEX} size={40} mood="delighted" />);
    const layer = must('[data-otter-reaction=chirp]');
    expect(layer.className).toContain('absolute');
    expect(layer.querySelector('[data-size="40"]')).not.toBeNull();
    expect(must('[data-otter-tier="1"]').parentElement!.className).toContain('invisible');
    await act(async () => { finish(); });
    expect($('[data-otter-reaction]')).toBeNull();
    expect(must('[data-otter-tier="1"]').parentElement!.className).not.toContain('invisible');
  });
});

describe('ReadAloudBook', () => {
  const page = () => must('[data-book-page]').getAttribute('data-book-page');
  it('turns by button and key, closes on Escape, and announces the page', async () => {
    const onClose = vi.fn();
    await render(<kit.ReadAloudBook {...BOOK} onClose={onClose} />);
    expect(page()).toBe('cover');
    await click(must('button[aria-label="Next page"]'));
    expect(page()).toBe('1');
    await key(document.activeElement!, 'ArrowRight');
    expect(page()).toBe('2');
    expect(must('[aria-live]').textContent).toBe(kit.pageAnnouncement(BOOK.pages[1]!, 1, 4));
    expect(must('mark').textContent).toBe('teabag');
    await key(document.activeElement!, 'ArrowLeft');
    expect(page()).toBe('1');
    await key(document.activeElement!, 'Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  it('goes from cover to end with no pages, stops there, and can open mid-book', async () => {
    await render(<kit.ReadAloudBook title="Blank" pages={[]} onClose={() => undefined} />);
    await click(must('button[aria-label="Next page"]'));
    await click(must('button[aria-label="Next page"]'));
    expect(page()).toBe('end');
    await render(<kit.ReadAloudBook key="mid" {...BOOK} startPage={2} onClose={() => undefined} />);
    expect(page()).toBe('3');
  });
});

describe('PassThePhone and TalkingOverlay', () => {
  it('the cover ignores Escape and the first 400 ms, then answers once', async () => {
    const onReady = vi.fn();
    await render(<kit.PassThePhone to={SAM} onReady={onReady} />);
    const button = byText("I'm Sam");
    expect(document.activeElement).toBe(button);
    await advance(399);
    await click(button);
    await key(document.activeElement!, 'Escape');
    expect(onReady).not.toHaveBeenCalled();
    await advance(1);
    await click(button);
    await click(button);
    expect(onReady).toHaveBeenCalledTimes(1);
  });
  it('talking shows no digits and is still there ten minutes later', async () => {
    const onResume = vi.fn();
    await render(<kit.TalkingOverlay onResume={onResume} />);
    await advance(600_000);
    expect(must('[role=dialog]').textContent).not.toMatch(/\d/);
    expect(onResume).not.toHaveBeenCalled();
    await key(document.activeElement!, 'Escape');
    expect(onResume).toHaveBeenCalledTimes(1);
  });
});

describe('a very large text size', () => {
  it('stacks every ChoiceRow on the screen, and goes back', async () => {
    const two = [{ id: 'a', label: 'Fog' }, { id: 'b', label: 'Dark' }];
    const layouts = () => $$('[data-stage=ChoiceRow]').map((el) => el.getAttribute('data-layout'));
    const resize = (px: string) => act(async () => {
      document.documentElement.style.fontSize = px;
      window.dispatchEvent(new Event('resize'));
    });
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(360);
    try {
      await render(<><kit.ChoiceRow options={two} onPick={() => undefined} /><kit.ChoiceRow options={two} onPick={() => undefined} /></>);
      expect(layouts()).toEqual(['two', 'two']);
      await resize('32px');
      expect(layouts()).toEqual(['stack', 'stack']);
    } finally {
      await resize('');
    }
    expect(layouts()).toEqual(['two', 'two']);
  });
  it('looks again after a resize, when the new size could not be read yet', async () => {
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(360);
    await render(<kit.ChoiceRow options={[{ id: 'a', label: 'Fog' }, { id: 'b', label: 'Dark' }]} onPick={() => undefined} />);
    try {
      await act(async () => { window.dispatchEvent(new Event('resize')); });
      document.documentElement.style.fontSize = '32px';
      expect(must('[data-stage=ChoiceRow]').dataset.layout).toBe('two');
      await advance(150);
      expect(must('[data-stage=ChoiceRow]').dataset.layout).toBe('stack');
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });
});

describe('the back gesture', () => {
  const back = () => act(async () => {
    await vi.advanceTimersByTimeAsync(400);
    window.dispatchEvent(new PopStateEvent('popstate', { state: null }));
    await vi.advanceTimersByTimeAsync(400);
  });
  it('closes the book and the talking layer, but never uncovers the first answer', async () => {
    const leave = vi.fn();
    const ready = vi.fn();
    vi.spyOn(window.history, 'state', 'get').mockReturnValue(null);
    await render(<kit.TalkingOverlay onResume={leave} />);
    await back();
    expect(leave).toHaveBeenCalledTimes(1);
    await render(<kit.ReadAloudBook {...BOOK} onClose={leave} />);
    await back();
    expect(leave).toHaveBeenCalledTimes(2);
    await render(<kit.PassThePhone to={SAM} onReady={ready} />);
    await back();
    expect(ready).not.toHaveBeenCalled();
    expect($('[data-stage=PassThePhone]')).not.toBeNull();
  });
});

describe('Meter and CountdownRing', () => {
  it('clamps out-of-range values and exposes the real numbers', async () => {
    await render(<kit.Meter label="Wave" value={14} of={9} stars={2} />);
    const bar = must('[role=progressbar]');
    expect([bar.getAttribute('aria-valuenow'), bar.getAttribute('aria-valuemax')]).toEqual(['9', '9']);
    expect($$('[data-star=filled]')).toHaveLength(2);
    await render(<kit.Meter label="Wave" value={-3} of={9} />);
    expect(must('[role=progressbar]').getAttribute('aria-valuenow')).toBe('0');
  });
  it('announces at 30, 10 and 5 seconds only, and nothing when calm', async () => {
    const heard = async (calm: boolean) => {
      const out: string[] = [];
      for (let ms = 40_000; ms >= 0; ms -= 250) {
        await render(<kit.CountdownRing key={String(calm)} ms={ms} total={40_000} calm={calm} />);
        const said = $('[aria-live]')?.textContent ?? '';
        if (said && out.at(-1) !== said) out.push(said);
      }
      return out;
    };
    expect(await heard(false)).toEqual(['30 seconds left', '10 seconds left', '5 seconds left']);
    expect(await heard(true)).toEqual([]);
    expect($('[data-seconds]')).toBeNull();
  });
});

describe('smaller pieces', () => {
  it('one stamp per round; an unknown given value is ignored', async () => {
    const onStamp = vi.fn();
    await render(<kit.StampTray given="loudest" onStamp={onStamp} />);
    await click(must('[data-stamp=funniest]'));
    expect(onStamp).toHaveBeenCalledWith('funniest');
    await render(<kit.StampTray given="funniest" onStamp={onStamp} />);
    await advance(1000);
    await click(must('[data-stamp=sweetest]'));
    expect(onStamp).toHaveBeenCalledTimes(1);
    expect(must('[data-stamp=funniest]').getAttribute('aria-pressed')).toBe('true');
  });
  it('the summary counts its rewards in once and hides zero amounts', async () => {
    await render(<kit.SummaryCard title="Done" lines={['Fine']} rewards={{ shells: 4, pearls: 0 }} primary={{ label: 'Again', onPress: () => undefined }} />);
    await advance(700);
    expect(fx.played).toEqual(['coin']);
    expect(must('[data-rewards]').textContent).toContain('4');
    expect(must('[data-rewards]').textContent).not.toMatch(/pearl/i);
  });
  it('the partner badge names its state for two seconds', async () => {
    await render(<kit.SessionShell title="T" step={1} steps={5} me={ALEX} partner={SAM} partnerState="sealed" onExit={() => undefined}><p>x</p></kit.SessionShell>);
    expect(must('[data-step-row]').getAttribute('aria-label')).toBe(kit.DEFAULT_LABELS.stepOf(2, 5));
    await click(must('[data-partner-state=sealed]'));
    expect(must('[data-partner-tip]').textContent).toBe(kit.DEFAULT_LABELS.partner.sealed('Sam'));
    await advance(2000);
    expect($('[data-partner-tip]')).toBeNull();
  });
  it('an empty prompt holds its place, labels can be overridden', async () => {
    await render(<kit.PromptCard text="" />);
    expect($('h2')).toBeNull();
    await render(<kit.StageLabelsProvider value={{ seal: 'Lock it in' }}><kit.SealButton ready sealed={false} onSeal={() => undefined} /></kit.StageLabelsProvider>);
    expect(byText('Lock it in')).toBeTruthy();
    expect(PROMPTS).toHaveLength(12);
  });
});

describe('the README example', () => {
  it('goes from picking to sealed to one shared reveal', async () => {
    const { ExampleRound } = await import('./dev/example');
    const onSeal = vi.fn();
    const base = { me: ALEX, partner: SAM, now: () => 5000, onExit: () => undefined, onNext: vi.fn(), partnerOnline: true, onSeal };
    await render(<ExampleRound {...base} />);
    await click($$('[role=radio]')[0]!);
    await click(byText('Seal it'));
    expect(onSeal).toHaveBeenCalledWith('fog');
    await render(<ExampleRound {...base} mine={{ answer: 'fog', at: 4000 }} />);
    expect(must('[data-stage=SealedBubble]').getAttribute('aria-label')).toBe('Your answer is sealed');
    await render(<ExampleRound {...base} mine={{ answer: 'fog', at: 4000 }} theirs={{ answer: 'dark', at: 4900 }} />);
    await advance(5000);
    expect(live()).toBe('Alex: Fog picnic. Sam: Dark museum. Two different answers.');
    expect(base.onNext).toHaveBeenCalledTimes(1);
  });
});

describe('the gallery', () => {
  it('renders every section without an error', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { default: Gallery, GALLERY_SECTIONS } = await import('./gallery/Gallery');
    await render(<Gallery />);
    expect($$('[data-gallery]').map((s) => s.dataset.gallery)).toEqual([...GALLERY_SECTIONS]);
    const names = Object.keys(kit).filter((k) => /^[A-Z][a-z]/.test(k) && !['StageLabelsProvider', 'StageGallery', 'PassThePhone', 'TalkingOverlay', 'ReadAloudBook'].includes(k));
    const shown = new Set($$('[data-stage]').map((e) => e.dataset.stage));
    expect(names.filter((n) => !shown.has(n))).toEqual([]);
  });
});
