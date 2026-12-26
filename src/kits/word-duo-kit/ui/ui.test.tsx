// @vitest-environment happy-dom
import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// happy-dom rejects `finished` on cancelled animations without marking it handled, as browsers must. Without
// Element.animate, motion runs its animations in JavaScript, which is all these tests need.
vi.hoisted(() => Reflect.deleteProperty(Element.prototype, 'animate'));

vi.mock('../platform', () => ({
  featureTitle: (id: string) => id, isKnownFeature: () => true, link: (id: string) => `/f/${id}`, go: vi.fn(),
  useFeatures: () => [], usePendingWordTurn: () => null, deviceZone: () => 'UTC', createDay: vi.fn(), realPlatform: {},
}));

import type { Member } from '@/core/sdk';
import type { SealedPhase, SealedRound } from '../types';
import { GhostBar } from './GhostBar';
import { HintGiftSheet } from './HintGiftSheet';
import { MailList } from './MailList';
import { DuoMembersContext } from './members';
import { SealedRevealCard } from './SealedRevealCard';
import { SealedWaiting } from './SealedWaiting';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
const member = (id: string, name: string): Member => ({ id, name, color: '#1e9e94', joinedAt: 0, otter: { fur: '#8a5a3c', belly: '#f1dcb9' } });
const me = member('m_robin', 'Robin');
const partner = member('m_sam', 'Sam');
let root: Root;
let box: HTMLElement;

const show = (node: ReactNode, alone = false): Promise<void> =>
  act(async () => root.render(<DuoMembersContext value={{ me, partner: alone ? null : partner }}>{node}</DuoMembersContext>));
const button = (name: string): HTMLButtonElement | undefined =>
  [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === name);
/** Let time pass in small steps, so that React renders between one timer and the next. */
async function pass(ms: number): Promise<void> {
  for (let left = ms; left > 0; left -= 50) await act(async () => vi.advanceTimersByTimeAsync(Math.min(left, 50)));
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  box = document.body.appendChild(document.createElement('div'));
  root = createRoot(box);
});
afterEach(async () => {
  await act(async () => root.unmount());
  box.remove();
  vi.useRealTimers();
});

describe('SealedRevealCard', () => {
  const card = (over: object = {}): ReactNode => <SealedRevealCard title="Tide Table" left={<b>4 rows</b>} right={<b>5 rows</b>} verdict="Robin, by 1." verdictTone="win" onDone={() => undefined} {...over} />;
  const slots = (): Element | null => box.querySelector('[inert]');

  it('keeps both results shut until the count is over, then says everything once', async () => {
    await show(card());
    expect(slots()).not.toBeNull();
    expect(box.querySelector('[aria-live]')?.textContent).toBe('Revealing');
    expect(button('Done')).toBeUndefined();
    await pass(400 + 3 * 700 - 50);
    expect(slots()).not.toBeNull();
    await pass(60);
    expect(slots()).toBeNull();
    await pass(1000);
    expect(box.querySelector('[aria-live]')?.textContent).toBe('Robin: 4 rows. Sam: 5 rows. Robin, by 1.');
    expect(document.activeElement).toBe(button('Done'));
  });

  it('can be skipped with one tap, and watched again', async () => {
    await show(card());
    await act(async () => button('Skip to the reveal')?.click());
    expect(slots()).toBeNull();
    await pass(400);
    expect(button('Done')).toBeDefined();
    await act(async () => button('Watch it again')?.click());
    expect(slots()).not.toBeNull();
  });

  it('stays shut while not ready, and has no curtain when instant', async () => {
    await show(card({ ready: false }));
    await pass(10_000);
    expect(slots()).not.toBeNull();
    expect(box.textContent).toMatch(/Unsealing|back online/);
    expect(button('Skip to the reveal')).toBeUndefined();
    await show(card({ ready: true }));
    await pass(5000);
    expect(button('Done')).toBeDefined();
    await show(card({ instant: true, key: 'again' }));
    expect(slots()).toBeNull();
  });
});

describe('SealedWaiting', () => {
  const round = (phase: SealedPhase): SealedRound<unknown> => ({
    id: 'r1', sealing: 'casual', loading: false, phase, mine: 1, theirs: null, myDone: true, theirDone: false, revealed: false, closed: phase === 'closed', mineAt: 1, theirsAt: null,
  });

  it('offers exactly three things and one tease', async () => {
    const onSend = vi.fn();
    const onPress = vi.fn();
    await show(<SealedWaiting round={round('waiting')} moduleId="word-tide-table" actions={[{ label: 'Practise', onPress }]} tease={{ onSend }} />);
    const rows = [...box.querySelectorAll('li button')] as HTMLButtonElement[];
    expect(rows).toHaveLength(3);
    await act(async () => rows[0].click());
    expect(onPress).toHaveBeenCalledOnce();
    const input = box.querySelector('input') as HTMLInputElement;
    expect(button('Send tease')?.disabled).toBe(true);
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(input, ' Bring  snacks. ');
      input.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => button('Send tease')?.click());
    expect(onSend).toHaveBeenCalledExactlyOnceWith('Bring snacks.');
    expect(box.querySelector('input')).toBeNull();
    expect(box.textContent).toContain('You left a tease');
  });

  it('knows about a missing partner and a closed round', async () => {
    await show(<SealedWaiting round={round('waiting')} moduleId="x" actions={[]} tease={{ onSend: () => undefined }} />, true);
    expect(box.querySelector('h2')?.textContent).toMatch(/joins the Raft/);
    expect(box.querySelector('input')).toBeNull();
    expect(box.querySelectorAll('li button')).toHaveLength(3);
    await show(<SealedWaiting round={round('closed')} moduleId="x" actions={[]} tease={{ onSend: () => undefined }} />);
    expect(box.querySelector('h2')?.textContent).toMatch(/counts|stayed yours|solo swim/);
    expect(box.querySelector('input')).toBeNull();
  });
});

describe('the smaller parts', () => {
  it('GhostBar is a labelled progress bar', async () => {
    const run = { by: 'm_sam', events: [{ t: 100, k: 'w', s: 14 }], durationMs: 200, finalScore: 20 };
    await show(<GhostBar run={run} elapsedMs={150} />);
    const bar = box.querySelector('[role=progressbar]');
    expect(bar?.getAttribute('aria-label')).toBe("Sam's ghost, 14 points");
    expect([bar?.getAttribute('aria-valuenow'), bar?.getAttribute('aria-valuemax')]).toEqual(['14', '20']);
    await show(<GhostBar run={run} elapsedMs={200} />);
    expect(box.querySelector('[role=progressbar]')?.getAttribute('aria-label')).toMatch(/home|hauled out.*20 points/);
  });

  it('a wrapped gift keeps its content to itself', async () => {
    const gift = { id: 'g', from: 'm_sam', to: 'm_robin', puzzleKey: 'k', kind: 'l', payload: 'E', sentAt: 1 };
    const onOpen = vi.fn();
    const sheet = (openedAt?: number): ReactNode => <HintGiftSheet open onClose={() => undefined} gifts={[{ ...gift, openedAt }]} onOpen={onOpen} render={() => 'The letter E'} />;
    await show(sheet());
    expect(document.body.textContent).not.toContain('The letter E');
    await act(async () => button('Unwrap')?.click());
    expect(onOpen).toHaveBeenCalledWith('g');
    await show(sheet(5));
    await pass(400);
    expect(document.body.textContent).toContain('The letter E');
    expect(document.body.textContent).toContain('Unwrapped');
  });

  it('MailList words the status for each side and explains a secret that is on its way', async () => {
    const mail = { id: 'm', from: 'm_sam', to: 'm_robin', kind: 'hunt', pub: 1, status: 'sent' as const, hasSecret: true, revealOn: 'finished' as const, secretOpen: false, sentAt: 1 };
    await show(<MailList items={[mail]} perspective="inbox" onOpen={() => undefined} empty="none" />);
    expect(box.textContent).toContain('New');
    await show(<MailList items={[mail]} perspective="sent" onOpen={() => undefined} empty="none" />);
    expect(box.textContent).toContain('Delivered');
    await show(<MailList items={[{ ...mail, status: 'solved', finishedAt: 2 }]} perspective="inbox" onOpen={() => undefined} empty="none" />);
    expect(box.textContent).toContain("The rest arrives when Sam's phone next surfaces.");
    await show(<MailList items={[]} perspective="inbox" onOpen={() => undefined} empty="none" />);
    expect(box.textContent).toBe('none');
  });

  it('MailList puts the status before the date when text is large, once', async () => {
    const mail = { id: 'm', from: 'm_sam', to: 'm_robin', kind: 'hunt', pub: 1, status: 'opened' as const, hasSecret: false, revealOn: 'finished' as const, secretOpen: false, sentAt: 1 };
    document.documentElement.style.fontSize = '32px';
    try {
      await show(<MailList items={[mail]} perspective="inbox" onOpen={() => undefined} empty="none" />);
      expect(box.textContent?.match(/Opened/g)).toHaveLength(1);
      const badge = [...box.querySelectorAll('span')].find((e) => e.textContent === 'Opened');
      expect(badge && badge.compareDocumentPosition(box.querySelector('time') as Node) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });
});
