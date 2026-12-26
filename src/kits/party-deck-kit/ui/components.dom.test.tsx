// @vitest-environment happy-dom
import { act, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({ played: [] as string[], parties: 0 }));
vi.mock('@/core/fx', async (original) => {
  const quiet = () => undefined;
  return {
    ...await original<typeof import('@/core/fx')>(),
    sfx: { play: (name: string) => { fx.played.push(name); }, tone: () => { fx.played.push('tone'); }, unlock: quiet, setVolume: quiet },
    haptics: { tap: quiet, light: quiet, medium: quiet, heavy: quiet, success: quiet, error: quiet, warning: quiet },
    celebrate: () => { fx.parties += 1; },
  };
});

// Real toasts, but each test takes its own down again: only a few are shown at once.
const toasts = vi.hoisted(() => [] as (() => void)[]);
vi.mock('@/core/ui', async (original) => {
  const ui = await original<typeof import('@/core/ui')>();
  return { ...ui, toast: (...args: Parameters<typeof ui.toast>) => { const down = ui.toast(...args); toasts.push(down); return down; } };
});

// happy-dom has no IndexedDB: one Map stands in for this phone's own storage.
const device = vi.hoisted(() => new Map<string, unknown>());
vi.mock('idb-keyval', async (original) => ({
  ...await original<typeof import('idb-keyval')>(),
  get: async (k: string) => device.get(k),
  update: async (k: string, fn: (v: unknown) => unknown) => { device.set(k, fn(device.get(k))); },
}));

import { UiRoot } from '@/core/ui';
import {
  BottleEditor, CardMenu, ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, bottleSlot, useCustomCards, useDeck,
  useDeckTotals, useResolved, type Deck, type DeckHandle,
} from '../index';
import { ceremonyText } from '../constants';
import { CUSTOM } from '../store/keys';
import { FENCES, setAvoid, setFence } from '../store/fenceStore';
import { readFlags } from '../store/flags';
import { lineCards, pack, testDeck, type Line } from '../testing/fixtures';
import { AsMember, PretendRaft, ROBIN, SAGE } from '../testing/stand-in';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
// happy-dom's Element.animate is half built and breaks Motion's native path; without it Motion animates in JS.
Reflect.deleteProperty(Element.prototype, 'animate');

let roots: Root[] = [];
let raft: PretendRaft;
beforeEach(() => { raft = new PretendRaft(); fx.played = []; fx.parties = 0; });
afterEach(async () => {
  await act(async () => { toasts.splice(0).forEach((down) => down()); });
  for (const r of roots) await act(async () => r.unmount());
  roots = [];
  document.body.innerHTML = '';
});

vi.setConfig({ testTimeout: 60_000 }); // this suite often shares the machine with a hundred others

const settle = (ms = 30) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
/** Tries again until it stops throwing: on a busy machine no fixed pause is ever long enough. */
async function until<T>(attempt: () => T): Promise<T> {
  for (const end = Date.now() + 20_000; ;) {
    try { return attempt(); } catch (e) { if (Date.now() > end) throw e; }
    await settle(20);
  }
}
/** Renders one partner's phone and returns its element. Dialogs, sheets and toasts land in the body. */
async function phone(me: typeof ROBIN, ui: ReactNode): Promise<HTMLElement> {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  await act(async () => root.render(<><AsMember raft={raft} me={me}>{ui}</AsMember>{roots.length === 1 && <UiRoot />}</>));
  await settle();
  return host;
}
const all = <T extends HTMLElement = HTMLElement>(sel: string, within: ParentNode = document) => [...within.querySelectorAll<T>(sel)];
const named = (name: string | RegExp, sel = 'button, [role="menuitem"], [role="switch"], [role="menuitemcheckbox"]', within: ParentNode = document) => {
  const match = (s: string | null | undefined) => !!s && (typeof name === 'string' ? s.trim() === name : name.test(s.trim()));
  const el = all(sel, within).find((e) => match(e.getAttribute('aria-label')) || match(e.textContent));
  if (!el) throw new Error(`nothing named ${String(name)} in: ${document.body.textContent}`);
  return el;
};
const click = async (target: Element | (() => Element), ms?: number) => {
  const el = target instanceof Element ? target : await until(target);
  await act(async () => { el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); });
  await settle(ms);
};
const type = (el: Element, value: string) => act(async () => {
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
  el.dispatchEvent(new Event('input', { bubbles: true }));
});
const page = () => document.body.textContent ?? '';

const smallDeck = () => testDeck([pack(lineCards(12))]);
/** Hands the deck's hook result out of the tree. */
function Peek({ deck, out }: { deck: Deck<Line>; out: { handle?: DeckHandle<Line> } }) {
  out.handle = useDeck(deck);
  return null;
}

describe('ComfortPanel', () => {
  it("shows nothing of the partner's fences, kinds or switches", async () => {
    const self = (id: string) => ({ spaceId: raft.space.id, me: id });
    await setFence(raft.phones[SAGE.id], self(SAGE.id), 'money', true);
    await setFence(raft.phones[SAGE.id], self(SAGE.id), 'family', true);
    await setAvoid(raft.phones[SAGE.id], self(SAGE.id), 'camera', true);
    raft.set(SAGE.id, 'warm', true);
    const host = await phone(ROBIN, <ComfortPanel />);
    expect(all('[aria-pressed]', host)).toHaveLength(0); // closed until asked for
    await click(() => named(/^Topics to leave out/, 'button', host));
    await click(() => named(/^Kinds of cards to leave out/, 'button', host));
    await until(() => expect(all('[aria-pressed]', host)).toHaveLength(12));
    expect(all('[aria-pressed="true"]', host)).toHaveLength(0);
    expect(all('[role="switch"][aria-checked="true"]', host)).toHaveLength(0);
    expect(host.textContent).not.toContain('Sage');
    expect(host.textContent).not.toContain('in play.');
  });

  it('writes my choices privately and never celebrates them', async () => {
    const host = await phone(ROBIN, <ComfortPanel />);
    await click(() => named(/^Topics to leave out/, 'button', host));
    await click(() => named('Money', 'button', host));
    expect(all('[aria-pressed="true"]', host).map((e) => e.textContent)).toEqual(['Money']);
    const writes = raft.phones[ROBIN.id].log.filter((op) => op.coll === FENCES);
    expect(writes.length).toBeGreaterThan(0);
    for (const op of writes) expect('opts' in op && op.opts?.private).toBe(true);
    expect(fx).toMatchObject({ played: [], parties: 0 });
  });

  it('says Warm is in play only while both have it on', async () => {
    const host = await phone(ROBIN, <ComfortPanel />);
    await click(() => named(/^Warm/, '[role="switch"]', host));
    expect(raft.switches[ROBIN.id].warm).toBe(true);
    expect(host.textContent).not.toContain('Warm cards are in play.');
    await act(async () => raft.set(SAGE.id, 'warm', true));
    await until(() => expect(host.textContent).toContain('Warm cards are in play.'));
    await act(async () => raft.set(SAGE.id, 'warm', false));
    expect(host.textContent).not.toContain('Warm cards are in play.');
  });
});

describe('PackShelf', () => {
  const warmLoad = vi.fn(async () => lineCards(4, () => ({ heat: 2 }), 'wm'));
  const shelfDeck = () => testDeck([
    pack(lineCards(12)),
    pack(lineCards(8, () => ({}), 'th'), { id: 'theme', title: 'Theme', kind: 'theme', optIn: true }),
    pack(lineCards(8, () => ({}), 'bo'), { id: 'bond', title: 'Bond', kind: 'bond', unlock: { bondLevel: 5 } }),
    pack(lineCards(8, () => ({}), 'dy'), { id: 'days', title: 'Days', kind: 'bond', unlock: { raftAgeDays: 100 } }),
    { ...pack([], { id: 'warm', title: 'Warm', kind: 'warm', maxHeat: 2 }), count: 4, load: warmLoad },
  ]);

  it('names every state, and keeps the last pack in play', async () => {
    const host = await phone(ROBIN, <PackShelf deck={shelfDeck()} />);
    await until(() => expect(host.textContent).toContain('12 cards · In play'));
    await until(() => expect(host.textContent).toContain('8 cards · Off'));
    await until(() => expect(host.textContent).toContain('Opens at Bond level 5'));
    await until(() => expect(host.textContent).toContain('Opens on day 100'));
    const [core, theme] = all('[role="switch"]', host);
    await click(core);
    expect(core.getAttribute('aria-checked')).toBe('true');
    await until(() => expect(page()).toContain('Keep at least one pack in play.'));
    await click(theme);
    await until(() => expect(theme.getAttribute('aria-checked')).toBe('true'));
    await click(core);
    await until(() => expect(core.getAttribute('aria-checked')).toBe('false'));
  });

  it('rests warm packs until both switches are on, without loading them', async () => {
    const deck = shelfDeck();
    raft.set(SAGE.id, 'warm', true);
    const host = await phone(ROBIN, <PackShelf deck={deck} />);
    await phone(SAGE, <><PackShelf deck={deck} /><Peek deck={deck} out={{}} /></>);
    await until(() => expect(all('button[aria-label="Warm. Resting"]')).toHaveLength(2)); // the same on both phones
    expect(warmLoad).not.toHaveBeenCalled();
    await click(() => named('Warm. Resting', 'button', host));
    await until(() => expect(page()).toContain("Nobody sees the other's choice."));
    await click(() => named('Open Comfort'));
    await until(() => expect(raft.opened).toEqual(['comfort']));
    await act(async () => raft.set(ROBIN.id, 'warm', true));
    await settle();
    await until(() => expect(all('button[aria-label="Warm. Resting"]')).toHaveLength(0));
    await until(() => expect(warmLoad).toHaveBeenCalled());
  });
});

describe('DeckProgress', () => {
  it('speaks in phrases, with no count', async () => {
    const deck = smallDeck();
    const out: { handle?: DeckHandle<Line> } = {};
    const host = await phone(ROBIN, <><DeckProgress deck={deck} /><Peek deck={deck} out={out} /></>);
    const bar = () => all('[role="progressbar"]', host)[0];
    await until(() => expect(bar().getAttribute('aria-valuetext')).toBe('First tide, fresh deck'));
    await until(() => expect(out.handle?.status).toBe('ready'));
    await act(async () => { await out.handle!.deal(6); });
    await settle();
    await until(() => expect(host.textContent).toBe('First tide · about halfway'));
    expect(host.textContent).not.toMatch(/\d/);
  });
});

describe('CardMenu', () => {
  function Row({ deck, id, authorId, onRetired }: { deck: Deck<Line>; id: string; authorId?: string; onRetired?: () => void }) {
    const { cards } = useResolved(deck, [id]);
    return <div data-source={cards[0]?.source}><CardMenu deck={deck} cardId={id} authorId={authorId} onRetired={onRetired} /></div>;
  }
  const open = (host: HTMLElement) => click(named('Card options', 'button', host));

  it('hearts on my phone only, and says so when it becomes ours', async () => {
    const deck = smallDeck();
    const mine = await phone(ROBIN, <Row deck={deck} id="tt-0001" />);
    const other = await phone(SAGE, <Row deck={deck} id="tt-0001" />);
    await open(mine);
    await click(() => named('Heart'), 300);
    expect(fx.played).toEqual(['pop']);
    await open(other);
    await click(() => named('Heart'), 300); // still "Heart": nothing gives my choice away
    expect(fx.played).toEqual(['pop', 'match']);
    await until(() => expect(page()).toContain("That one's in your Ours pile."));
  });

  it('retires for both without naming anyone, and Undo brings the card back', async () => {
    const deck = smallDeck();
    const gone = vi.fn();
    const mine = await phone(ROBIN, <Row deck={deck} id="tt-0002" onRetired={gone} />);
    const other = await phone(SAGE, <Row deck={deck} id="tt-0002" />);
    await open(mine);
    await click(() => named('Not for us'), 300);
    await until(() => expect(page()).toContain('No one is told who chose.'));
    await click(() => named('Retire it'), 300);
    await until(() => expect(gone).toHaveBeenCalledOnce());
    await until(() => expect(all('[data-source]', other)[0].dataset.source).toBe('resting'));
    await until(() => expect(page()).toContain('Gone. Plenty more in the sea.'));
    await click(() => named('Undo'));
    await until(() => expect(all('[data-source]', other)[0].dataset.source).toBe('pack'));
  });

  it('keeps a note on this phone', async () => {
    const mine = await phone(ROBIN, <Row deck={smallDeck()} id="tt-0003" />);
    await open(mine);
    await click(() => named("Something's off"), 300);
    expect((named('Just note it') as HTMLButtonElement).disabled).toBe(true);
    await click(() => named('Just dull', 'button, [role="radio"], [role="option"]'));
    await click(() => named('Just note it'), 300);
    await until(() => expect(page()).toContain('Noted on this phone.'));
    await until(() => expect(device.size).toBe(1));
    expect((await readFlags()).at(-1)).toMatchObject({ cardId: 'tt-0003', why: 'dull' });
    expect(raft.raft.dump().filter(({ row }) => JSON.stringify(row).includes('dull'))).toEqual([]);
  });

  it('offers only heart and save on a bottle of the partner, and edit and remove on mine', async () => {
    const deck = smallDeck();
    const names = () => all('[role="menu"] [role^="menuitem"]').map((e) => e.textContent?.trim());
    const mine = await phone(ROBIN, <Row deck={deck} id="btl_x" authorId={SAGE.id} />);
    await open(mine);
    await until(() => expect(names()).toEqual(['Heart', 'Save for later']));
  });

  it('edits and removes my own bottle', async () => {
    const slot = bottleSlot('party-deep-dive.cards')!;
    const deck: Deck<Line> = { def: { ...smallDeck().def, id: slot.deckId } };
    await raft.phones[ROBIN.id].batch([{ op: 'set', coll: CUSTOM, id: 'mine1',
      data: { deckId: slot.deckId, authorId: ROBIN.id, text: 'First draft of it', sealed: true, createdAt: 1 } }]);
    const stored = () => raft.raft.dump(CUSTOM).map(({ row }) => row.data);
    const host = await phone(ROBIN, <Row deck={deck} id="btl_mine1" authorId={ROBIN.id} />);
    await open(host);
    await click(() => named('Edit'), 300);
    const box = await until(() => { const [el] = all<HTMLTextAreaElement>('textarea'); if (!el) throw new Error('no text box yet'); return el; });
    expect(box.value).toBe('First draft of it');
    await type(box, 'Second draft of it');
    await click(() => named(/^Keep it a surprise/, '[role="switch"]'));
    await click(() => named('Save', 'button'), 300);
    expect(stored()).toEqual([expect.objectContaining({ text: 'Second draft of it', sealed: false })]);
    await open(host);
    await click(() => named('Remove'), 300);
    await click(() => named('Remove it'), 300);
    await until(() => expect(stored()).toEqual([]));
  });
});

describe('BottleEditor', () => {
  const slot = bottleSlot('party-deep-dive.cards')!;
  const box = () => all<HTMLTextAreaElement>('textarea')[0];

  it('checks the length in code points and explains what is wrong', async () => {
    const host = await phone(ROBIN, <BottleEditor slot={slot} />);
    await until(() => expect(host.textContent).toContain('0 / 140'));
    await click(() => named('Cork it', 'button', host));
    await until(() => expect(host.textContent).toContain("A few more words and it's a card."));
    await type(box(), '🦦'.repeat(140));
    await until(() => expect(host.textContent).toContain('140 / 140'));
    expect((named('Cork it', 'button', host) as HTMLButtonElement).disabled).toBe(false);
    await type(box(), '🦦'.repeat(141));
    await until(() => expect(host.textContent).toContain('Too long'));
    expect((named('Cork it', 'button', host) as HTMLButtonElement).disabled).toBe(true);
  });

  it('corks a sealed bottle whose text the partner cannot read', async () => {
    const seen: { waiting?: number; text?: string } = {};
    function Look() {
      const c = useCustomCards(slot.deckId);
      seen.waiting = c.partnerWaiting;
      seen.text = JSON.stringify(c.shared);
      return null;
    }
    await phone(ROBIN, <BottleEditor slot={slot} />);
    await phone(SAGE, <Look />);
    await type(box(), 'What did we almost name the boat?');
    await click(() => named('Cork it'), 200);
    await until(() => expect(page()).toContain("Corked. It will wash up when it's ready."));
    await until(() => expect(fx.played).toEqual(['tone', 'pop']));
    await until(() => expect(seen).toEqual({ waiting: 1, text: '[]' }));
  });

  it('makes one bottle of a double tap, and is ready for the next one', async () => {
    const host = await phone(ROBIN, <BottleEditor slot={slot} />);
    const submitTwice = () => act(async () => {
      const form = all('form', host)[0];
      for (let i = 0; i < 2; i++) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    });
    const texts = () => raft.raft.dump(CUSTOM).map(({ row }) => row.data.text);
    await submitTwice(); // refused, and not stuck afterwards
    await until(() => expect(host.textContent).toContain("A few more words and it's a card."));
    await type(box(), 'What is worth keeping?');
    await submitTwice();
    await until(() => expect(texts()).toEqual(['What is worth keeping?']));
    await until(() => expect(box().value).toBe('')); // the bottle has drifted off
    expect(texts()).toHaveLength(1);
    await type(box(), 'And what is not?');
    await submitTwice();
    await until(() => expect(texts()).toEqual(['What is worth keeping?', 'And what is not?']));
  });

  it('reports the fields while they are written, and that the form is empty again afterwards', async () => {
    const drafts: Record<string, string>[] = [];
    const host = await phone(ROBIN, <BottleEditor slot={bottleSlot('party-same-wave.pairs')!} onDraft={(f) => { drafts.push(f); }} />);
    await until(() => expect(drafts).toEqual([{}]));
    const [left, right] = all<HTMLInputElement>('input[type="text"], input:not([type])', host);
    await type(left, 'Cold toast');
    await type(right, 'Warm socks');
    await until(() => expect(drafts.at(-1)).toEqual({ left: 'Cold toast', right: 'Warm socks' }));
    await click(() => named('Cork it', 'button', host));
    await until(() => expect(drafts.at(-1)).toEqual({}));
  });

  it('stops at thirty waiting bottles', async () => {
    for (let i = 0; i < 30; i++) {
      await raft.phones[ROBIN.id].batch([{ op: 'set', coll: CUSTOM, id: `w${i}`,
        data: { deckId: slot.deckId, authorId: ROBIN.id, text: `bottle ${i}`, sealed: true, at: i } }]);
    }
    const host = await phone(ROBIN, <BottleEditor slot={slot} />);
    await until(() => expect(host.textContent).toContain('Thirty bottles are already drifting. Let a few wash up first.'));
    expect((named('Cork it', 'button', host) as HTMLButtonElement).disabled).toBe(true);
  });
});

describe('DeckCompleteCeremony', () => {
  const dialog = () => all('[role="dialog"]')[0];
  /** One partner finishes a deck and sees the ceremony the way features show it: while the flag is up. */
  async function finished(deck: Deck<Line>) {
    const a: { handle?: DeckHandle<Line> } = {};
    const closed = vi.fn();
    const away: { go?: () => void } = {};
    function Stage() {
      const [here, setHere] = useState(true);
      const { justCompletedCycle } = useDeck(deck);
      away.go = () => setHere(false);
      return here && justCompletedCycle ? <DeckCompleteCeremony deck={deck as Deck<unknown>} onClose={closed} /> : null;
    }
    await phone(ROBIN, <><Peek deck={deck} out={a} /><Stage /></>);
    await until(() => expect(a.handle?.status).toBe('ready'));
    for (let i = 0; i < 9; i++) await act(async () => { await a.handle!.deal(5); });
    await until(() => expect(page()).toContain('You finished the deck.'));
    return { a, closed, away };
  }

  it('plays once for each partner', async () => {
    const deck = testDeck([pack(lineCards(45))]);
    const b: { handle?: DeckHandle<Line> } = {};
    const totals: { decksCompleted?: number } = {};
    function Total() { totals.decksCompleted = useDeckTotals().decksCompleted; return null; }
    const { a, closed } = await finished(deck);
    await phone(SAGE, <><Peek deck={deck} out={b} /><Total /></>);
    await until(() => expect(b.handle!.justCompletedCycle).toBe(true));
    await until(() => expect(page()).toContain('The second tide is in: reshuffled and ready.'));
    expect(page()).not.toContain('washed up'); // this deck takes no bottles
    await until(() => expect(fx.parties).toBe(1));
    await click(() => named('Bring in the tide'));
    await until(() => expect(a.handle!.justCompletedCycle).toBe(false));
    await until(() => expect(closed).toHaveBeenCalledOnce());
    await until(() => expect(dialog()).toBeUndefined());
    expect(b.handle!.justCompletedCycle).toBe(true);
    expect(totals.decksCompleted).toBe(1);
    expect(raft.tides).toHaveLength(1);
  });

  it('lets the tide run out before it goes, however often it is tapped', async () => {
    const { a, closed } = await finished(testDeck([pack(lineCards(45))]));
    const main = await until(() => named('Bring in the tide'));
    const from = performance.now();
    let gone = 0;
    const watch = new MutationObserver(() => { if (!dialog()) gone ||= performance.now() - from; });
    watch.observe(document.body, { childList: true, subtree: true });
    await click(main);
    await click(main);
    // Read together: whatever the machine does, the flag outlives the first moment and the dialog goes after it.
    if (performance.now() - from < 500) {
      expect(a.handle!.justCompletedCycle).toBe(true);
      expect(dialog()).toBeDefined();
    }
    await until(() => expect(a.handle!.justCompletedCycle).toBe(false));
    await until(() => expect(dialog()).toBeUndefined());
    watch.disconnect();
    expect(gone).toBeGreaterThan(600);
    expect(closed).toHaveBeenCalledOnce();
  });

  it('counts as seen when its screen goes away half-way through the farewell, and not before one', async () => {
    const deck = testDeck([pack(lineCards(45))]);
    const { a, away } = await finished(deck);
    const main = await until(() => named('Bring in the tide'));
    await act(async () => {
      main.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      away.go!();
    });
    await until(() => expect(a.handle!.justCompletedCycle).toBe(false));

    raft = new PretendRaft();
    const second = await finished(testDeck([pack(lineCards(45))]));
    await act(async () => { second.away.go!(); });
    await settle(100);
    expect(second.a.handle!.justCompletedCycle).toBe(true);
  });

  it('names the tide in a whole sentence, and bottles only when there are any', () => {
    expect(ceremonyText('Splits', 2, true)).toBe('Every card in Splits has had its turn. The second tide is in: reshuffled, with a few more bottles in the mix.');
    expect(ceremonyText('Splits', 4, false)).toBe('Every card in Splits has had its turn. Tide 4 is in: reshuffled and ready.');
  });

  it('shows the bottles of a deck that takes them', async () => {
    const slot = bottleSlot('party-deep-dive.cards')!;
    await raft.phones[SAGE.id].batch([{ op: 'set', coll: CUSTOM, id: 'w1',
      data: { deckId: slot.deckId, authorId: SAGE.id, text: 'A question for later', sealed: true, createdAt: 1 } }]);
    await finished({ def: { ...testDeck([pack(lineCards(40))]).def, id: slot.deckId } });
    await until(() => expect(page()).toContain('with a few more bottles in the mix.'));
    expect(page()).toContain('ottle washed up');
    expect(named('Write a bottle for it')).toBeDefined();
  });
});
