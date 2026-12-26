// @vitest-environment happy-dom
// The components: names, roles and what a tap does (spec 3, 9 and section 10, items 13, 15, 18).
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
vi.mock('@/core/services', async () => (await import('./testing/fake')).services);
vi.mock('@/core/notify', async () => (await import('./testing/fake')).notifyKit);
const lists = { id: 'us-lists', status: 'ready', icon: '📝' };
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => (id === 'us-lists' ? lists : undefined),
  useFeature: (id: string) => ({ feature: id === 'us-lists' ? lists : undefined, loading: false }),
}));

import { A, B, NOON, fake, sdk, services, setPresence } from './testing/fake';
import { button, buttons, hook, mount, nameOf, page, settle, tap, type, unmount } from './testing/dom';
import {
  ProfileSheet, ReactionRow, RefChip, STICKERS, SkyBadge, Sticker, SyncWave, ThanksStamp, ThreadButton, TwoSkies, WaveButton, WaveLanding, WhoChips,
  WhoDot, giveThanks, openRef, postComment, react, setSky, useTogetherProfile, type UsRef, type Who,
} from './index';
import { toast } from '@/core/ui';
import { DRAWN_STICKERS } from './art/stickers';
import { patchProfile } from './profile';
import { sendWave } from './waves';
import { usePeople } from './ctx';

const PICNIC: UsRef = { module: 'us-lists', kind: 'list', id: 'l1', title: 'Picnic', emoji: '🧺' };
const as = (who: 'A' | 'B', run: () => unknown): Promise<void> =>
  act(async () => {
    fake.signIn(who);
    await run();
  });

const leave = (el: HTMLElement): Promise<void> => act(async () => void el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));

beforeEach(async () => {
  // The profile sheet lists every zone: hundreds of options, which a simulated page draws very slowly.
  vi.spyOn(Intl, 'supportedValuesOf').mockReturnValue(['Europe/Lisbon', 'Pacific/Auckland']);
  localStorage.clear();
  sessionStorage.clear();
  fake.reset();
  await hook(usePeople);
});
afterEach(unmount);

describe('WhoChips and WhoDot', () => {
  it('is a radio group of mine, theirs and ours, moved with the arrow keys', async () => {
    const picked: Who[] = [];
    await mount(<WhoChips value={A.id} onChange={(w) => picked.push(w)} />);
    const group = document.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute('aria-label')).toBe('Whose is it?');
    const radios = [...group.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
    expect(radios.map((r) => r.textContent)).toEqual(['Mine', "Sam's", 'Ours']);
    expect(radios.map((r) => r.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
    expect(radios.map((r) => r.tabIndex)).toEqual([0, -1, -1]);
    await act(async () => {
      radios[0].focus();
      radios[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
      radios[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    });
    expect(picked).toEqual([B.id, 'both']);
  });
  it('offers no partner chip before there is one', async () => {
    await act(async () => fake.solo());
    await mount(<WhoChips value={A.id} onChange={() => undefined} allowBoth={false} />);
    expect(page()).toBe('Mine');
  });
  it('splits the dot for both', async () => {
    await mount(<><WhoDot who="both" /><WhoDot who={B.id} label /></>);
    expect(document.querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Ours');
    expect(document.querySelectorAll('[data-split]')).toHaveLength(1);
    expect(page()).toContain("Sam's");
  });
});

describe('RefChip', () => {
  it('opens the ref, or is plain text when its feature is missing', async () => {
    await mount(<><RefChip target={PICNIC} /><RefChip target={{ module: 'us-almanac', kind: 'x', id: '1', title: 'Gone' }} /></>);
    expect(page()).toContain('Gone');
    expect(document.querySelectorAll('button')).toHaveLength(1);
    await tap(button(/Picnic/));
    expect(location.pathname).toBe('/f/us-lists/list/l1');
  });
});

describe('threads', () => {
  it('counts, shows a dot for something new, and reading it clears both the dot and the notice', async () => {
    await as('B', () => postComment(PICNIC, { text: 'bring the blanket' }));
    await as('A', () => undefined);
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button('Comments on Picnic, 1, new from Sam'));
    expect(page()).toContain('bring the blanket');
    expect(setPresence).toHaveBeenCalledWith({ usThread: expect.any(String) });
    expect(fake.inbox('A')).toEqual([]);
    await tap(button('Close'));
    await settle(260);
    expect(setPresence).toHaveBeenLastCalledWith({ usThread: null });
    expect(buttons('Comments on Picnic, 1')).toHaveLength(1);
  });

  it('reading a thread, or writing in it, leaves the line waiting in the partner\'s inbox alone', async () => {
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button(/^Comments on/));
    await type(document.querySelector('textarea')!, 'bring the blanket');
    await tap(button('Send'));
    await settle();
    expect(fake.inbox('B')).toEqual(['Robin wrote on Picnic']);
    await tap(button('Close'));
    await settle(260);
    await tap(button(/^Comments on/));
    expect(fake.inbox('B')).toEqual(['Robin wrote on Picnic']);
  });

  it('says so when nothing is there, then posts text and stickers', async () => {
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button('Comments on Picnic, 0'));
    expect(page()).toContain('Nothing here yet');
    expect(button('Send').disabled).toBe(true);
    await type(document.querySelector('textarea')!, '  hello  ');
    await tap(button('Send'));
    expect(document.querySelector('textarea')!.value).toBe('');
    await tap(button('Stickers'));
    await tap(button(/^$/)); // the first sticker: its name is on the drawing
    await tap(button('Send'));
    const mine = [...document.querySelectorAll('[data-comment="mine"]')];
    expect(mine).toHaveLength(2);
    expect(mine[0].textContent).toContain('hello');
    expect(mine[1].querySelector('[role="img"][aria-label="Holding paws"]')).toBeTruthy();
  });

  it('edits and removes mine from the menu; theirs can only be copied', async () => {
    await as('B', () => postComment(PICNIC, { text: 'theirs' }));
    await as('A', () => postComment(PICNIC, { text: 'mine' }));
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button(/^Comments on/));
    const menu = () => [...document.querySelectorAll('[role="menuitem"]')].map((el) => el.textContent);
    const open = async (side: string) => {
      await tap(document.querySelector<HTMLButtonElement>(`[data-comment="${side}"] [aria-haspopup="menu"]`)!);
      await settle();
    };
    await open('theirs');
    expect(menu().join()).toMatch(/Copy/);
    expect(menu()).toHaveLength(1);
    await tap(document.querySelector<HTMLElement>('.oh-menu-layer')!);
    await open('mine');
    expect(menu().join()).toMatch(/Edit.*Remove/);
    await tap([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')][0]);
    await settle(400);
    const field = document.querySelector('textarea')!;
    expect(field.value).toBe('mine');
    await type(field, 'mine, better');
    await tap(button('Save'));
    expect(page()).toContain('mine, better');
    expect(page()).toContain('edited');
  });

  it('keeps the words of an edit that comes too late, ready to send as a new comment', async () => {
    await as('A', () => postComment(PICNIC, { text: 'one' }));
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button(/^Comments on/));
    await tap(document.querySelector<HTMLButtonElement>('[data-comment="mine"] [aria-haspopup="menu"]')!);
    await tap([...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find((el) => /Edit/.test(el.textContent!))!);
    await type(document.querySelector('textarea')!, 'one, and much more');
    await act(async () => fake.pass(15 * 60_000));
    await tap(button('Save'));
    expect(document.querySelector('textarea')!.value).toBe('one, and much more');
    expect(page()).toContain('can no longer be changed');
    await tap(button('Send'));
    expect([...document.querySelectorAll('[data-comment="mine"] p:first-child')].map((el) => el.textContent)).toEqual(expect.arrayContaining(['one', 'one, and much more']));
    // Messages outlive the page: let this one go before the next test reads it.
    await act(async () => void toast('', { key: 'us-common-kit.edit', duration: 1 }));
    await settle(300);
  });

  it('posts once for two taps in one frame', async () => {
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button(/^Comments on/));
    await type(document.querySelector('textarea')!, 'hello');
    const send = button('Send');
    await act(async () => {
      send.click();
      send.click();
    });
    expect(document.querySelectorAll('[data-comment="mine"]')).toHaveLength(1);
  });

  it('does not send taps in the sheet on to a row behind it', async () => {
    const row = vi.fn();
    await mount(<div onClick={row}><ThreadButton target={PICNIC} /></div>);
    await tap(button(/^Comments on/));
    row.mockClear();
    await tap(button('Stickers'));
    await tap(button('Close'));
    expect(row).not.toHaveBeenCalled();
  });

  it('puts refused words back in the box', async () => {
    await mount(<ThreadButton target={PICNIC} />);
    await tap(button(/^Comments on/));
    await type(document.querySelector('textarea')!, 'keep me');
    await tap(button('Send'));
    const doc = sdk.db.list('us-common-kit.comments')[0];
    await act(async () => fake.refuse({ op: 'set', coll: doc.coll, id: doc.id, data: doc.data }));
    expect(document.querySelector('textarea')!.value).toBe('keep me');
  });

  it('opens by itself after openRef(ref, { thread: true }), once', async () => {
    openRef(PICNIC, { thread: true });
    await mount(<><ThreadButton target={{ ...PICNIC, id: 'other', title: 'Other' }} /><ThreadButton target={PICNIC} /></>);
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('Picnic');
    await mount(<ThreadButton target={PICNIC} />);
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(0);
  });
});

describe('ReactionRow', () => {
  it('reacts inline, names each chip, and joins two of the same', async () => {
    await mount(<ReactionRow target={PICNIC} />);
    await tap(button('React'));
    await tap(button('otter'));
    const mine = button(/^Your reaction: otter/);
    expect(mine.getAttribute('aria-pressed')).toBe('true');
    expect(buttons('heart')).toHaveLength(0); // the palette has folded away
    await as('B', () => react(PICNIC, '🔥'));
    await as('A', () => undefined);
    expect(button(/^Sam's reaction: fire/)).toBeTruthy();
    await tap(button(/^Sam's reaction: fire/));
    expect(button(/^Both of you: fire/).textContent).toContain('×2');
    await tap(button(/^Both of you: fire/));
    expect(buttons(/^Both of you|^Your reaction/)).toHaveLength(0);
  });
});

describe('ThanksStamp', () => {
  it('stamps in one tap, offers a current, and can be taken back later', async () => {
    await mount(<ThanksStamp about={PICNIC} to={B.id} />);
    await tap(button(/I saw that/));
    expect(page()).toContain('Seen — thank you');
    expect(buttons('Take it back')).toHaveLength(0);
    expect(buttons('Say more')).toHaveLength(0); // no Jar to say it in
    await tap(button('Add a current'));
    await tap(button(/^Carried/));
    expect(document.querySelector('[role="img"][aria-label="Carried"]')).toBeTruthy();
    await tap(button(/Seen/));
    await tap(button('Take it back'));
    expect(buttons(/I saw that/)).toHaveLength(1);
  });
  it('shows whoever did it that it was seen, and nothing before that or alone', async () => {
    await mount(<ThanksStamp about={PICNIC} to={A.id} />);
    expect(page()).toBe('');
    await as('B', () => giveThanks({ kind: 'stamp', to: A.id, about: PICNIC, current: 'carried' }));
    await as('A', () => undefined);
    expect(page()).toContain('Sam saw that');
    await act(async () => fake.solo());
    await mount(<><ThanksStamp about={PICNIC} to={B.id} /><WaveButton /></>);
    expect(page()).toBe('');
  });
});

describe('SkyBadge', () => {
  it('opens a popover for theirs that never says when', async () => {
    await as('B', () => setSky({ kind: 'foggy', help: 'space', note: 'long week' }));
    await as('A', () => undefined);
    await mount(<SkyBadge member={B.id} size="md" />);
    await tap(button("Sam's sky: Foggy, would help: some space"));
    const dialog = document.querySelector('[role="dialog"]')?.textContent ?? '';
    expect(dialog).toMatch(/Can't think straight/);
    expect(dialog).toContain('long week');
    expect(dialog).not.toMatch(/ago|min|hour|just now/);
    expect(buttons('Clear')).toHaveLength(0);
  });
  it('tells the time back by my place, not by where the phone is', async () => {
    await patchProfile({ places: { [A.id]: { tz: 'Pacific/Auckland' } } });
    await as('B', () => setSky({ kind: 'sunny', away: { label: 'at the pool', backAt: NOON + 2 * 3_600_000 } }));
    await as('A', () => undefined);
    await mount(<SkyBadge member={B.id} />);
    await tap(button("Sam's sky: Sunny"));
    expect(document.querySelector('[role="dialog"]')?.textContent).toMatch(/0?3:00( AM)?/); // 14:00 UTC
  });
  it('is nothing without a sky, except an invitation for me', async () => {
    await mount(<><SkyBadge member={B.id} showEmpty /><SkyBadge member={A.id} /></>);
    expect(document.querySelectorAll('button')).toHaveLength(0);
    await mount(<SkyBadge member={A.id} showEmpty />);
    expect(button('Set your sky')).toBeTruthy();
  });
  it('lets me clear mine here while there is no Ripples', async () => {
    await as('A', () => setSky({ kind: 'sunny' }));
    await mount(<SkyBadge member={A.id} />);
    await tap(button('Your sky: Sunny'));
    await tap(button('Clear'));
    expect(fake.ids('us-common-kit.sky')).toEqual([]);
  });
});

describe('waves', () => {
  it('sends from the sheet, counts down, and rests after three', async () => {
    await as('A', () => patchProfile({ places: { [B.id]: { tz: 'UTC' } } }));
    await mount(<WaveButton presets={['wave', 'splash']} />);
    await tap(button('Send a wave, 3 of 3 left today'));
    expect(page()).toContain('3 of 3 left today');
    expect(buttons(/A paw tap/)).toHaveLength(0);
    await tap(button(/A splash/));
    expect(page()).toContain('Wave sent');
    await as('A', () => sendWave('wave'));
    await as('A', () => sendWave('wave'));
    await settle(1100);
    expect(button("Today's three waves are out at sea").disabled).toBe(true);
  });
  it('lands on the other phone with who and what, then goes', async () => {
    vi.useFakeTimers();
    try {
      await as('B', () => patchProfile({ places: { [A.id]: { tz: 'UTC' } } }));
      await as('B', () => sendWave('paw-tap', PICNIC));
      await as('A', () => undefined);
      await act(async () => {
        void mount(<WaveLanding />);
        await vi.advanceTimersByTimeAsync(20);
      });
      const card = document.querySelector('[data-wave-landing]');
      expect(card?.textContent).toMatch(/A paw tap from Sam/);
      expect(card?.textContent).toContain('Picnic');
      await act(async () => void (await vi.advanceTimersByTimeAsync(4100)));
      expect(document.querySelector('[data-wave-landing]')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('TwoSkies', () => {
  const zones = (mine: string, theirs: string) => patchProfile({ places: { [A.id]: { tz: mine, label: 'Lisbon' }, [B.id]: { tz: theirs } } });
  it('appears for different clocks, with the day when it differs', async () => {
    await mount(<TwoSkies />);
    expect(page()).toBe('');
    await as('A', () => zones('Europe/Lisbon', 'Pacific/Auckland')); // noon and 01:00 tomorrow
    expect(page()).toContain('Lisbon');
    expect(page()).toContain('tomorrow');
    expect([...document.querySelectorAll('.uck-sky')].map((el) => el.getAttribute('data-phase'))).toEqual(['day', 'night']);
    await tap(button(/Open places$/));
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain('You two');
  });
  it('keeps room for a partner whose zone is not known, without a clock', async () => {
    await patchProfile({ apartMode: true, places: { [A.id]: { tz: 'Europe/Lisbon' } } });
    await mount(<TwoSkies />);
    expect(page()).toContain("Sam's sky goes here");
    expect(document.querySelectorAll('[data-clock]')).toHaveLength(1);
    expect(nameOf(button(/Open places$/))).not.toContain('Sam');
    await mount(<TwoSkies compact />);
    expect(page()).not.toContain('Sam');
  });
  it('shows one sky while alone and apart', async () => {
    await act(async () => fake.solo());
    await patchProfile({ apartMode: true });
    await mount(<TwoSkies />);
    expect(document.querySelectorAll('.uck-sky')).toHaveLength(1);
  });
});

describe('ProfileSheet', () => {
  it('saves every control as it changes', async () => {
    let profile: ReturnType<typeof useTogetherProfile>[0] | undefined;
    const Watch = () => {
      [profile] = useTogetherProfile();
      return null;
    };
    await mount(<><Watch /><ProfileSheet open onClose={() => undefined} /></>);
    await tap(document.querySelector<HTMLElement>('[role="switch"]')!);
    expect(profile?.apartMode).toBe(true);
    const date = document.querySelector<HTMLInputElement>('input[type="date"]')!;
    expect(date.min).toBe('1946-12-25');
    // The years on the way to 2023 are dates as well, and none of them is meant.
    for (const step of ['0002-02-28', '0020-02-28', '0202-02-28', '2023-02-28']) await type(date, step);
    expect(profile?.togetherSince).toBeUndefined();
    expect(page()).toContain('1,396 days together');
    await leave(date);
    expect(profile?.togetherSince).toBe('2023-02-28');
    await type(date, '1823-02-28');
    await leave(date);
    expect(page()).toContain('Check the year');
    expect(profile?.togetherSince).toBe('2023-02-28');
    await type(date, '');
    await leave(date);
    expect(date.value).toBe('2023-02-28'); // half a date: what is stored comes back
    await tap(button('Clear the date'));
    expect(profile?.togetherSince).toBeUndefined();
    await tap([...document.querySelectorAll<HTMLElement>('[role="radio"]')].find((r) => nameOf(r) === 'Wednesday')!);
    expect(profile?.jarDay).toBe(3);
    const place = document.querySelector<HTMLInputElement>('input:not([type="date"])')!;
    await type(place, "Mum's place");
    await settle(600);
    expect(profile?.places[A.id]?.label).toBe("Mum's place");
  });
  it('saves a date that was typed just before the sheet closed', async () => {
    await mount(<ProfileSheet open onClose={() => undefined} />);
    await type(document.querySelector<HTMLInputElement>('input[type="date"]')!, '2023-02-28');
    await mount(<span />);
    expect((fake.data('us-common-kit.profile', 'main') as { togetherSince?: string }).togetherSince).toBe('2023-02-28');
  });
  it('shows it has not synced', async () => {
    fake.hold(true);
    await patchProfile({ jarDay: 2 });
    await mount(<ProfileSheet open onClose={() => undefined} />);
    expect(document.querySelector('.uck-sync')?.getAttribute('aria-label')).toBe("Will sync when you're back online");
  });
});

describe('art', () => {
  it('draws every sticker and names it, and copes with one it does not know', async () => {
    expect(DRAWN_STICKERS.sort()).toEqual(STICKERS.map((s) => s.id).sort());
    await mount(<>{STICKERS.map((s) => <Sticker key={s.id} id={s.id} />)}</>);
    expect([...document.querySelectorAll('svg')].map((s) => s.getAttribute('aria-label'))).toEqual(STICKERS.map((s) => s.label));
    for (const svg of document.querySelectorAll('svg')) expect(svg.outerHTML).not.toMatch(/#[0-9a-f]{3,6}\b|<text/i);
    await mount(<Sticker id="toString" />);
    expect(page()).toBe('🦦');
  });
  it('SyncWave ticks for a moment after landing, then is gone', async () => {
    await mount(<SyncWave pending />);
    expect(document.querySelector('[role="status"].uck-sync')?.getAttribute('data-pending')).toBe('true');
    function Landing() {
      const { online } = sdk.useConnection();
      return <SyncWave pending={!online} />;
    }
    fake.connection({ online: false });
    await mount(<Landing />);
    await act(async () => fake.connection({ online: true }));
    expect(document.querySelector('.uck-sync')?.getAttribute('data-pending')).toBe('false');
    await settle(700);
    expect(document.querySelector('.uck-sync')).toBeNull();
  });
});
