// @vitest-environment happy-dom
// What a phone may show about the partner: only the joint result. The same screen must come out whenever the joint
// result is the same, whatever the partner's own dial, switches or Dive toggle say.
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ANN, BEN, NOW, TODAY, actAs, all, click, db, mount, named, reset, sent, text, type, unmount, until } from '../testing/fake';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });      // a busy machine is not a failure
vi.mock('@/core/sdk', async () => (await import('../testing/fake')).sdk);
vi.mock('@/core/services', async () => (await import('../testing/fake')).services);
vi.mock('@/core/fx', async (real) => ({ ...(await real<object>()), sfx: { play: () => {} }, haptics: { tap() {}, light() {}, medium() {} }, useReducedMotion: () => true }));

const { DepthDial } = await import('./DepthDial');
const { TopicSwitches } = await import('./TopicSwitches');
const { DivePact } = await import('./DivePact');
const { PromptComposer } = await import('./PromptComposer');
const { PromptSettings } = await import('./PromptSettings');
const host = { feature: 'us-decks', link: '/f/us-decks' };

async function asBen(write: () => Promise<void>): Promise<void> {
  await act(async () => {
    actAs(BEN);
    await write();
    actAs(ANN);
  });
}
const html = (): string => document.body.innerHTML.replace(/_r_\w+_|:r\w+:/g, 'ID');

beforeEach(() => {
  reset();
  actAs(ANN);
});
afterEach(unmount);

describe('DepthDial', () => {
  it('shows the meeting point, and looks the same whichever deeper stop the partner chose', async () => {
    await db.set('us-prompt-kit.dials', 'ann', { depth: 1, at: 1 });
    const seen: string[] = [];
    for (const depth of [1, 2, 3]) {
      await asBen(() => db.set('us-prompt-kit.dials', 'ben', { depth, at: 1 }));
      await mount(<DepthDial />);
      expect(text()).toContain("Together you're at: Splash");
      expect(text()).not.toContain('Ben');
      seen.push(html());
    }
    expect(new Set(seen).size).toBe(1);
  });

  it('says that the first week is Splash only, also to someone alone on the Raft', async () => {
    const fresh = { ...ANN, joinedAt: NOW - 86_400_000 };
    for (const crew of [[fresh], [fresh, BEN]]) {
      actAs(fresh, crew);
      await mount(<DepthDial />);
      expect(text()).toContain('First week: Splash only until');
    }
    actAs(ANN);
    await mount(<DepthDial />);
    expect(text()).not.toContain('First week');
  });

  it('moves only my own stop', async () => {
    await mount(<DepthDial />);
    await click(all('input[type=radio]')[2]!);
    expect(db.get('us-prompt-kit.dials', 'ann')?.data).toMatchObject({ depth: 3 });
    expect(db.get('us-prompt-kit.dials', 'ben')).toBeUndefined();
    expect(text()).toContain("Together you're at: Wade");
  });
});

describe('TopicSwitches', () => {
  it('says nothing about the partner beyond whether a topic is open for both', async () => {
    const seen: string[] = [];
    for (const on of [true, false]) {
      await asBen(() => db.set('us-prompt-kit.switches', 'ben', { on: { money: on, kids: on, faith: on }, at: 1 }));
      await mount(<TopicSwitches />);
      expect(text()).not.toContain('Ben');
      seen.push(html());
    }
    expect(seen[0]).toBe(seen[1]);
    await click(named('Money'));
    expect(text()).toContain("On for you. Opens when it's on for you both.");
    await asBen(() => db.merge('us-prompt-kit.switches', 'ben', { on: { money: true } }));
    expect(text()).not.toContain("Opens when it's on for you both.");
  });

  it('a quiet mute is private and shows on my own row only', async () => {
    await mount(<TopicSwitches />);
    await click(named('More for Home'));
    await click(all('[role^=menuitem]').find((el) => el.textContent?.includes('Mute quietly'))!);
    await until(() => text().includes('muted (only you can see this)'), 'the mute');
    expect(db.get('us-prompt-kit.mutes', 'ann')).toMatchObject({ private: true, data: { tags: { home: true } } });
    actAs(BEN);
    await mount(<TopicSwitches />);
    expect(text()).not.toMatch(/muted/i);
  });
});

describe('DivePact', () => {
  const slot = `s.${TODAY}`;
  it('on two phones, never shows that the partner has already said yes', async () => {
    await mount(<DivePact slot={slot} mode="two-phones" minutes={25} />);
    const before = html();
    await asBen(() => db.set('us-prompt-kit.deals.2026-12', `${slot}.p.b`, { k: 'pact', slot, at: 1 }));
    await mount(<DivePact slot={slot} mode="two-phones" minutes={25} />);
    expect(html()).toBe(before);
    await click(named("I'm up for a Dive tonight"));
    expect(text()).toMatch(/Tonight's depth:.*Dive/);
  });
  it('is closed for short sessions', async () => {
    await mount(<DivePact slot={slot} mode="one-phone" minutes={10} />);
    expect(text()).toContain('A Dive wants at least 15 minutes.');
  });
  it('on one phone, needs both names held, and a short press does nothing', async () => {
    vi.useFakeTimers();
    try {
      await mount(<DivePact slot={slot} mode="one-phone" minutes={25} />);
      const press = async (name: string, ms: number): Promise<void> => {
        const el = all('button').find((b) => b.textContent?.includes(name))!;
        await act(async () => void el.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })));
        await act(async () => vi.advanceTimersByTime(ms));
        await act(async () => void el.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })));
      };
      await press('Ann', 1300);
      await press('Ben', 600);
      expect(text()).not.toContain('You both chose a Dive');
      await press('Ben', 1300);
      expect(text()).toContain('You both chose a Dive');
    } finally {
      vi.useRealTimers();
    }
  });
  it('on one phone, two people may hold at the same time', async () => {
    vi.useFakeTimers();
    try {
      await mount(<DivePact slot={slot} mode="one-phone" minutes={25} />);
      const button = (name: string): HTMLElement => all('button').find((b) => b.textContent?.includes(name))!;
      const send = (name: string, event: string): Promise<void> =>
        act(async () => void button(name).dispatchEvent(new PointerEvent(event, { bubbles: true, button: 0 })));
      await send('Ann', 'pointerdown');
      await act(async () => vi.advanceTimersByTime(150));
      await send('Ben', 'pointerdown');
      await act(async () => vi.advanceTimersByTime(1100));
      expect(button('Ann').getAttribute('aria-label')).toBe('Ann said yes');
      await act(async () => vi.advanceTimersByTime(200));
      expect(text()).toContain('You both chose a Dive');
    } finally {
      vi.useRealTimers();
    }
  });
  it('on one phone, a yes that nobody joins lapses after half a minute', async () => {
    vi.useFakeTimers();
    try {
      await mount(<DivePact slot={slot} mode="one-phone" minutes={25} />);
      const button = (name: string): HTMLElement => all('button').find((b) => b.textContent?.includes(name))!;
      const hold = async (name: string): Promise<void> => {
        await act(async () => void button(name).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 })));
        await act(async () => vi.advanceTimersByTime(1300));
      };
      await hold('Ann');
      await act(async () => vi.advanceTimersByTime(30_000));
      expect(button('Ann').getAttribute('aria-label')).toBe('Ann: hold to say yes');
      await hold('Ben');
      expect(text()).not.toContain('You both chose a Dive');
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('writing and settings', () => {
  it('tags by the words, saves, and sends one gift that does not quote the question', async () => {
    await mount(<PromptComposer host={host} />);
    expect((named('Tuck it into the tide') as HTMLButtonElement).disabled).toBe(true);
    await type(all('textarea')[0]!, 'What would you do if we had no rent for a year?');
    expect(text()).toContain('Looks like this touches Money.');
    await click(named('Tuck it into the tide'));
    expect(db.list('us-prompt-kit.custom')[0]!.data).toMatchObject({ by: 'ann', for: 'ben', depth: 1, topics: ['money'] });
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: 'gift', key: `us-prompt-kit:custom:ann:${TODAY}`, title: 'Ann tucked a question into the tide for you' });
    expect(JSON.stringify(sent)).not.toContain('rent');
    actAs(BEN);
    await mount(<PromptSettings host={host} />);
    expect(text()).toContain('1 question from Ann is waiting');
    expect(text()).not.toContain('rent for a year');
  });
  it('renders signed out without throwing', async () => {
    actAs(null);
    await mount(<PromptSettings host={host} />);
    expect(text()).toContain('How deep?');
  });
});
