// @vitest-environment happy-dom
// The vouch loop around the edges: verdicts that outlive their page, asks from both sides, double taps.
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { now } from '@/core/sdk';
import type { LexiconEntry } from '@/kits/word-kit';
import { DemoMembersContext } from './owner';
import type { KitPerson } from './owner';
import { toastStore } from './toast';
import { readNotes } from './verdicts';
import { VouchInbox } from './VouchInbox';
import { VouchPrompt } from './VouchPrompt';
import { WordToastHost } from './WordToastHost';

const lexicon = vi.hoisted(() => ({ entries: [] as LexiconEntry[], ask: vi.fn(), decide: vi.fn() }));
vi.mock('@/kits/word-kit', async (original) => ({
  ...(await original<typeof import('@/kits/word-kit')>()),
  useLexicon: () => ({ ...lexicon, pendingForMe: lexicon.entries.filter((e) => e.status === 'asked' && e.askedBy !== 'me') }),
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const otter = { fur: '#8a5a3b', belly: '#e8d3b0' };
const people: { me: KitPerson; partner: KitPerson } = {
  me: { id: 'me', name: 'Sam', color: '#1e9e94', joinedAt: 1, otter },
  partner: { id: 'you', name: 'Robin', color: '#e8674f', joinedAt: 2, otter },
};
let host: HTMLElement;
let root: Root;
const show = (node: ReactNode) => act(async () => root.render(<DemoMembersContext value={people}>{node}</DemoMembersContext>));
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));
const button = (name: string) => [...document.querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent) === name);
const press = (name: string) =>
  act(async () => {
    const found = button(name);
    if (!found) throw new Error(`no button "${name}"`);
    found.click();
  });
const asked = (over: Partial<LexiconEntry> = {}): LexiconEntry => ({ word: 'snorfle', status: 'asked', askedBy: 'you', askedIn: 'nowhere', askedAt: now() - 60_000, asks: 1, ...over });

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers();
  lexicon.entries = [asked()];
  lexicon.ask.mockReset().mockResolvedValue('asked');
  lexicon.decide.mockReset().mockResolvedValue(undefined);
  host = document.body.appendChild(document.createElement('div'));
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  vi.useRealTimers();
});

describe('a verdict and a page that goes away', () => {
  it('notes the verdict until it is saved', async () => {
    await show(<VouchInbox variant="list" />);
    await press('Vouch for snorfle');
    expect(readNotes('me')).toMatchObject({ snorfle: { status: 'vouched' } });
    await wait(4000);
    expect(lexicon.decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'vouched');
    expect(readNotes('me')).toEqual({});
  });
  it('forgets it on an undo', async () => {
    await show(<VouchInbox variant="list" />);
    await press('Vouch for snorfle');
    await wait(1000);
    await press('Undo');
    expect(readNotes('me')).toEqual({});
    await wait(9000);
    expect(lexicon.decide).not.toHaveBeenCalled();
  });
  it('an inbox shows the verdict again, still undoable, and saves it in time', async () => {
    localStorage.setItem('word-play-kit:verdicts:me', JSON.stringify({ snorfle: { status: 'declined', at: now() - 1000 } }));
    await show(<VouchInbox variant="list" />);
    await wait(10);
    expect(button('Undo')).toBeTruthy();
    await wait(2900);
    expect(lexicon.decide).not.toHaveBeenCalled();
    await wait(200);
    expect(lexicon.decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'declined');
  });
  it('without an inbox the toast host finishes the job, also when the lexicon loads late', async () => {
    localStorage.setItem('word-play-kit:verdicts:me', JSON.stringify({ snorfle: { status: 'vouched', at: now() - 1000 } }));
    const entries = lexicon.entries;
    lexicon.entries = [];
    await show(<WordToastHost />);
    await wait(500);
    lexicon.entries = entries;
    await show(<WordToastHost />);
    await wait(2000);
    expect(lexicon.decide).not.toHaveBeenCalled();
    await wait(700);
    expect(lexicon.decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'vouched');
    expect(readNotes('me')).toEqual({});
  });
  it('an inbox and a host on one page save it once', async () => {
    localStorage.setItem('word-play-kit:verdicts:me', JSON.stringify({ snorfle: { status: 'vouched', at: now() - 60_000 } }));
    await show(<><VouchInbox variant="list" /><VouchInbox /><WordToastHost /></>);
    await wait(5000);
    expect(lexicon.decide).toHaveBeenCalledTimes(1);
  });
  it('an old verdict never answers a new question', async () => {
    localStorage.setItem('word-play-kit:verdicts:me', JSON.stringify({ snorfle: { status: 'vouched', at: now() - 90_000 }, junk: 7 }));
    await show(<><VouchInbox variant="list" /><WordToastHost /></>);
    await wait(5000);
    expect(lexicon.decide).not.toHaveBeenCalled();
    expect(readNotes('me')).toEqual({});
  });
  it('still saves when this phone refuses to store anything', async () => {
    const refuse = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    await show(<VouchInbox variant="list" />);
    await press('Vouch for snorfle');
    await wait(4100);
    refuse.mockRestore();
    expect(lexicon.decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'vouched');
  });
});

describe('the word itself', () => {
  it('comes in tiles while they fit at full size, in plain letters beyond that', async () => {
    lexicon.entries = [asked({ word: 'bloopish' }), asked({ word: 'bloopishy' })];
    await show(<VouchInbox variant="list" />);
    expect(host.querySelectorAll('[data-word="bloopish"] .wpk-tile')).toHaveLength(8);
    expect(host.querySelectorAll('[data-word="bloopishy"] .wpk-tile')).toHaveLength(0);
    expect(host.querySelector('[data-word="bloopishy"]')?.textContent).toContain('bloopishy');
  });
});

describe('VouchPrompt', () => {
  it('ignores the second half of a double tap on Ask', async () => {
    lexicon.entries = [];
    const onDone = vi.fn();
    await show(<VouchPrompt word="snorfle" moduleId="word-demo" onDone={onDone} />);
    await press('Ask Robin to vouch');
    await press('Done');
    expect(onDone).not.toHaveBeenCalled();
    expect(host.textContent).toContain('Asked. Robin will see it');
    await wait(450);
    await press('Done');
    expect(onDone).toHaveBeenCalledTimes(1);
  });
  it('takes the verdict when my partner asked first', async () => {
    await show(<VouchPrompt word="snorfle" moduleId="word-demo" onDone={() => undefined} />);
    expect(host.textContent).toContain('Robin asked about this one first. The verdict is yours.');
    await press('Not this time');
    await press('Undo'); // the second half of a double tap
    expect(button('Undo')).toBeTruthy();
    await wait(500);
    await press('Undo');
    await press('Vouch');
    await show(null); // closing the sheet saves at once
    expect(lexicon.decide).toHaveBeenCalledExactlyOnceWith('snorfle', 'vouched');
  });
});

describe('WordToastHost', () => {
  const toast = () => host.querySelector('.wpk-toast')?.textContent;
  it('says whose move an unknown word is, and offers the way there', async () => {
    await show(<WordToastHost />);
    await act(async () => toastStore.show({ kind: 'unknown', text: 'Not in our dictionary.', auto: true, word: 'snorfle', moduleId: 'word-demo' }));
    expect(toast()).toBe('Robin asked about that one. Your call.Decide');
    await press('Decide');
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Is it a word?');
    lexicon.entries = [asked({ word: 'yoinked', status: 'declined', askedBy: 'me', decidedBy: 'you', decidedAt: now() - 2 * 86_400_000 })];
    await act(async () => toastStore.show({ kind: 'unknown', text: 'Not in our dictionary.', auto: true, word: 'yoinked', moduleId: 'word-demo' }));
    expect(toast()).toBe('Robin passed on this one for now. You can ask again in 5 days.');
  });
});
