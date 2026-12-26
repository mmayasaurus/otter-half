// @vitest-environment happy-dom
// The real screens, kits and Match kit over one table in memory, seen from both phones in turn.
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { A, B, phones } from './testing/twoPhones';
import type { FactSnap, MemberTally, RaftTally, RoundRecord, TaleBook } from './logic/types';

vi.mock('@/core/sdk', async () => (await import('./testing/twoPhones')).sdk);
vi.mock('@/core/registry', () => ({
  getFeature: (id: string) => ({ id, name: id, category: 'party', status: 'ready', icon: '🐟' }),
  useFeatures: () => ({ features: [], loading: false }), useFeature: () => ({ feature: undefined, loading: false }), useShellRoute: () => ({ match: null, loading: false }),
}));
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
MotionGlobalConfig.skipAnimations = true; // what counts here is where things end up

const MODULE = 'party-fishy';
const HOME = `/f/${MODULE}`;
let root: Root | null = null;
const settle = (ms = 25): Promise<void> => act(async () => new Promise((done) => setTimeout(done, ms)));
const said = (): string => document.body.textContent ?? '';
const path = (): string => window.location.pathname.replace(HOME, '') || '/';
async function until(what: () => unknown, why = String(what)): Promise<void> {
  const end = Date.now() + 12_000;
  while (!what()) {
    if (Date.now() > end) throw new Error(`gave up on ${why} at ${path()} with: ${said().slice(0, 1200)}`);
    await settle();
  }
}
const sees = (words: string): Promise<void> => until(() => said().includes(words), `"${words}"`);
async function close(): Promise<void> {
  await act(async () => root?.unmount());
  root = null;
  document.body.innerHTML = '';
}
async function pickUp(who: typeof A | 'alone', sub = ''): Promise<void> {
  await close();
  phones.hold(who);
  phones.pass(60_000);
  window.history.replaceState(null, '', HOME + sub);
  const [{ default: App }, { UiRoot }] = await Promise.all([import('./App'), import('@/core/ui')]);
  root = createRoot(document.body.appendChild(document.createElement('div')));
  await act(async () => root?.render(<><App /><UiRoot /></>));
  await settle();
}
const nameOf = (el: Element): string => {
  const copy = el.cloneNode(true) as Element;
  copy.querySelectorAll('[aria-hidden=true]').forEach((x) => x.remove());
  return (el.getAttribute('aria-label') ?? copy.textContent ?? '').trim();
};
const controls = (name: string | RegExp): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>('button, [role=radio], [role=tab]')]
  .filter((el) => (typeof name === 'string' ? nameOf(el) === name : name.test(nameOf(el))));
const usable = (el: HTMLButtonElement): boolean => !el.disabled && el.getAttribute('aria-disabled') !== 'true';
async function tap(name: string | RegExp): Promise<void> {
  await until(() => controls(name).some(usable), `a button ${name}`);
  await act(async () => controls(name).find(usable)!.click());
  await settle();
}
async function type(label: string, value: string): Promise<void> {
  const field = () => [...document.querySelectorAll('label')].find((l) => l.textContent?.trim() === label)?.htmlFor;
  await until(field, `a field ${label}`);
  const el = document.getElementById(field()!) as HTMLInputElement | HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), 'value')?.set?.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await settle();
}
/** Presses the button inside the question that has just come up. */
async function confirm(name: string): Promise<void> {
  const inDialog = () => controls(name).find((el) => el.closest('[role=dialog],[role=alertdialog]')?.textContent?.match(/\?/));
  await until(inDialog, `a question with ${name}`);
  await act(async () => inDialog()!.click());
  await settle();
}
const options = (): string[] => [...document.querySelectorAll('[role=radiogroup][aria-label="Which one is true?"] [role=radio]')].map(nameOf);
const roundFacts = (): FactSnap[] => [
  ...phones.read<{ config: { facts: FactSnap[] } }>('party-play-kit.sessions').flatMap((d) => d.data.config.facts),
  ...phones.read<{ facts: FactSnap[] }>('party-fishy.solo').flatMap((d) => d.data.facts),
];
const factOnScreen = (): FactSnap => roundFacts().find((f) => said().includes(f.text.split('____')[0]!.trim()))!;
const raftTotals = () => phones.read<RaftTally>('party-fishy.tallies').find((d) => d.id === 'raft')?.data;
const member = (who: typeof A) => phones.read<MemberTally>('party-fishy.tallies').find((d) => d.id === `m.${who.id}`)?.data;
const finds = async (truth: boolean): Promise<void> => {
  await until(() => options().length > 0, 'a line-up');
  const answer = factOnScreen().answer.toLowerCase();
  const i = options().findIndex((o) => (o.toLowerCase() === answer) === truth);
  await act(async () => document.querySelectorAll<HTMLButtonElement>('[role=radiogroup][aria-label="Which one is true?"] [role=radio]')[i]!.click());
  await settle();
};
const writeFakes = async (words: string[]): Promise<void> => {
  for (const [i, w] of words.entries()) {
    await sees(`Fishy fact ${i + 1}`);
    await type('Your fake', w);
    await tap('Seal it');
  }
};
const FAKES = ['purple teapot', 'marmalade spoon', 'quiet trombone', 'velvet ladder', 'spare moustache'];
const OTHERS = ['wooden gravy', 'angry pillow', 'second lighthouse', 'borrowed ankle', 'polite volcano'];

beforeEach(() => { phones.reset(); });
afterEach(close);

describe('Fishy Facts', () => {
  it('one fact, apart: write, line up, reveal, summary, each paid and counted once', async () => {
    await pickUp(A);
    await sees('Nothing fishy yet. Deal one?');
    await tap('Just one');
    await sees('Fishy fact 1');
    await type('Your fake', factOnScreen().answer);
    await tap('Seal it');
    await sees('Barnacle already has that one in the net. Try another.');
    await type('Your fake', 'Purple Teapot.');
    await tap('Seal it');
    await sees('Your fake is sealed and floating.');
    const round = path();

    await pickUp(B);
    expect(JSON.stringify(phones.read('party-play-kit.entries'))).not.toContain('Purple Teapot');
    await tap(/^A fact needs your fake/);
    expect(path()).toBe(round);
    await tap('Barnacle, you bluff');
    await until(() => options().length === 5);
    expect(options().map((o) => o.toLowerCase())).toContain('purple teapot');
    await act(async () => controls(/^purple teapot$/i)[0]!.click());
    await tap(/^Seal my pick$|^Reel it in$/);
    await sees("Picks sealed. It pops when you're both in.");

    await pickUp(A);
    await tap(/^A line-up is ready: find the truth/);
    await until(() => options().length === 4); // B wrote no fake
    await finds(true);
    await tap(/^Seal my pick$|^Reel it in$/);
    await sees('Who wrote what');
    expect(said()).toContain('Your fake');
    await tap('See the round');
    await until(() => raftTotals()?.rounds === 1);
    expect(member(A)).toMatchObject({ pts: 3, truths: 1, landed: 1, roundsWon: 1 });

    await pickUp(B);
    await tap(/^A reveal is ready to pop/);
    await sees('Who wrote what');
    await tap('See the round');
    await until(() => phones.read<{ finishedAt?: number }>('party-fishy.views').filter((d) => d.data.finishedAt).length === 2);
    expect(raftTotals()).toMatchObject({ rounds: 1, facts: 1 });
    expect(phones.read<RoundRecord>('party-fishy.rounds')).toHaveLength(1);

    await pickUp(B);
    expect(controls(/^A reveal is ready|^A line-up/)).toHaveLength(0);
    await tap('Look back');
    await tap('Best bluffs');
    expect(said()).toMatch(/purple teapot/i);
  });

  it('five facts: A is back at the lobby with a row; B writes all, gets all line-ups; both end on one summary', async () => {
    await pickUp(A);
    await tap('Deal 5');
    await tap('Deal');
    await writeFakes(FAKES);
    await sees('Five fakes sealed and floating.');
    await pickUp(A);
    await sees('1 round sealed and floating');

    await pickUp(B);
    await tap(/^5 facts need your fake/);
    await writeFakes(OTHERS);
    for (let i = 0; i < 5; i += 1) { await finds(true); await tap(/^Seal my pick$/); }
    await sees("Picks sealed. It pops when you're both in.");

    await pickUp(A);
    await tap(/^5 line-ups ready: find the truth/);
    for (let i = 0; i < 4; i += 1) { await finds(true); await tap(/^Seal my pick$/); }
    await tap('Skip');
    // Four facts count; the skipped one appears in no reveal.
    for (let i = 0; i < 4; i += 1) { await sees('Who wrote what'); await tap(i === 3 ? 'See the round' : 'Next'); }
    await until(() => raftTotals()?.rounds === 1);
    expect(raftTotals()).toMatchObject({ facts: 4, together: 4, bestTogether: 4, draws: 1 });
    expect(said()).toContain('Dead heat');
    await pickUp(B);
    await tap(/^A reveal is ready to pop/);
    await tap('Skip to the summary');
    await sees('Dead heat');
    expect(said()).not.toMatch(/\bwrong\b|\blose\b/i);
  });

  it('three rounds may float; one can be taken back', async () => {
    await pickUp(A);
    for (let i = 0; i < 3; i += 1) {
      await tap('Just one');
      await writeFakes(['purple teapot']);
      await sees('Your fake is sealed and floating.');
      await pickUp(A);
    }
    await sees('Three rounds are already floating.');
    await tap('Take one back');
    await tap('Take it back');
    await confirm('Take it back');
    await until(() => controls('Just one').length === 1);
  });

  it('a planned evening: both land in one round, fact by fact, and may write ahead', async () => {
    const { partyLink } = await import('@/kits/party-play-kit');
    const go = partyLink(MODULE, { playlistId: 'evening', stepIndex: 2, returnTo: '/f/party-sandbar', mode: 'facts', rounds: 2 }).replace(HOME, '');
    await pickUp(A, go);
    await writeFakes(['purple teapot']);
    await sees("Sealed. Popping when you're both in.");
    await tap(/^Keep going/);
    await sees('Fishy fact 2');
    await type('Your fake', 'marmalade spoon');
    const round = path();

    await pickUp(B, go);
    await writeFakes(['wooden gravy']);
    expect(path()).toBe(round);
    await finds(true);
    await tap('Seal my pick');

    await pickUp(A, round);
    await sees('Which one is true?'); // the first fact opened up while A was away: that comes first
    await finds(true);
    await tap('Reel it in');
    await sees('Who wrote what');
    await tap('Next');
    await sees('Fishy fact 2');

    // Enough for tonight: the round closes with what has been seen, for both.
    await tap('Round options');
    await tap('Wrap up here');
    await confirm('Wrap up');
    await sees('Back to Moonpath');
    await until(() => raftTotals()?.rounds === 1);
    expect(raftTotals()).toMatchObject({ facts: 1, together: 1, draws: 1 });
    await pickUp(B, round);
    await sees('Who wrote what');
    await tap('See the round');
    await sees('Back to Moonpath');
  });

  it('a fact that has gone to rest since the deal is skipped on both phones without a word', async () => {
    await pickUp(A, '/new');
    await tap('Deal');
    await writeFakes(FAKES.slice(0, 1));
    const facts = roundFacts();
    const { sdk } = await import('./testing/twoPhones');
    await act(async () => { await sdk.db.set('party-deck-kit.marks', `party-fishy.facts.${facts[1]!.id}`, { deck: 'party-fishy.facts', card: facts[1]!.id, retired: true }); });
    for (const place of [2, 3, 4]) {
      await sees(`Fishy fact ${place}`);
      expect(factOnScreen().id).toBe(facts[place]!.id); // the resting one is not among them
      await type('Your fake', FAKES[place]!);
      await tap('Seal it');
    }
    await sees('Four fakes sealed and floating.');
    const round = path();
    await pickUp(B, round);
    for (const w of OTHERS.slice(0, 4)) { await type('Your fake', w); await tap('Seal it'); }
    for (let i = 0; i < 4; i += 1) { await finds(true); await tap('Seal my pick'); }
    await pickUp(A, round);
    for (let i = 0; i < 4; i += 1) { await finds(true); await tap(/^(Seal my pick|Reel it in)$/); }
    await sees('Who wrote what');
    await tap('Skip to the summary');
    await until(() => raftTotals()?.rounds === 1);
    expect(raftTotals()).toMatchObject({ facts: 4, together: 4 });
  });

  it('alone, or offline, there is still a catch, and a round to bank', async () => {
    await pickUp('alone');
    phones.online(false);
    await tap('Cast off');
    for (let i = 0; i < 3; i += 1) {
      await finds(i !== 1);
      expect(options()).toHaveLength(4);
      await tap('Lock it in');
      await sees('Barnacle went for:');
      if (i === 0) { await pickUp('alone'); await tap(/^A catch in progress/); } else await tap(i === 2 ? 'See the catch' : 'Next');
    }
    await sees('You 2 · Barnacle');
    await tap('Done');
    await tap('Just one');
    await writeFakes(['purple teapot']);
    await sees('Your fake is sealed and floating.');
    await pickUp('alone', '/tails/new');
    await sees('This one takes two');
  });
});

describe('Tall Tails', () => {
  const tale = async (three: [string, string, string], fib: 1 | 2 | 3): Promise<void> => {
    for (const [i, s] of three.entries()) await type(`Statement ${i + 1}`, s);
    await tap(`Statement ${fib}`);
  };
  const guess = async (words: RegExp, fins: string): Promise<void> => { await tap(words); await tap(fins); await tap('Lock it in'); };

  it('a short set: draft kept, fib sealed, fins to whoever earned them', async () => {
    await pickUp(A);
    await tap('Start a set');
    await tap('One each');
    await tale(['I won a jar of pickles', 'I painted numbers on boats', 'I kept a crab in a tin'], 2);
    await settle(700);
    await pickUp(A);
    await tap('Your tale is waiting to be written');
    await until(() => (document.querySelectorAll('textarea')[2] as HTMLTextAreaElement | undefined)?.value === 'I kept a crab in a tin');
    await tap('Send the tale');
    await sees('Your tale is out there.');

    await pickUp(B);
    expect(phones.read('party-fishy.drafts')).toHaveLength(0);
    expect(phones.read('party-fishy.secrets')[0]).toMatchObject({ locked: true, data: null });
    await tap(/^A tale from Robin is waiting/);
    await guess(/painted numbers/, '3 fins');
    await sees('Caught it. +3 fins to you.');
    await tap('Tell me more');
    await sees('On the list');
    await tap('Next');
    await tale(['I sleep in cinemas', 'I whistle with my mouth closed', 'A school called me Captain'], 1);
    await tap('Send the tale');
    await sees('Your tale is out there.');

    await pickUp(A);
    await tap(/^A tale from Sam is waiting/);
    await sees('Caught. 3 fins to Sam.');
    await sees('wants the story behind');
    await tap('Next');
    await guess(/whistle/, '2 fins');
    await sees('Swallowed whole. 2 fins swim to Sam.');
    await tap('Next');
    await sees('This set goes to Sam.');
    await until(() => raftTotals()?.sets === 1);
    expect(member(B)).toMatchObject({ fins: 5, caught: 1, setsWon: 1 });
    await until(() => phones.read('party-fishy.drafts').length === 0);

    await pickUp(B);
    await tap(/^Your last tale came back/);
    await sees('Swallowed whole. 2 fins to you.');
    await tap('Next');
    await sees('4 true things learned.');
    await settle(100);
    expect(raftTotals()).toMatchObject({ sets: 1, tales: 2 });
    expect(phones.read<TaleBook>('party-fishy.tales')[0]!.data.by).toEqual([0, 1]);
  });

  it('a guess that was locked just before the app closed lands on the next visit, unchanged, without the author', async () => {
    await pickUp(A, '/tails/new');
    await tale(['I won a jar of pickles', 'I painted numbers on boats', 'I kept a crab in a tin'], 2);
    await tap('Send the tale');
    await sees('Your tale is out there.');
    const id = path().split('/').pop()!;
    const { sdk } = await import('./testing/twoPhones');
    phones.hold(B);
    await sdk.db.set('party-fishy.secrets', `${id}.0.${B.id}`, { pick: 0, stake: 2 }, { ifRev: 0, sealed: `${id}.0` });
    await pickUp(B, `/tails/m/${id}`);
    await sees('You picked this');
    const { state } = phones.read<{ state: { fins: number[]; tales: { pick: number; stake: number }[] } }>('party-fishy.tails.matches')[0]!.data;
    expect(state.tales[0]).toMatchObject({ pick: 0, stake: 2 });
    expect(state.fins[0]! + state.fins[1]!).toBe(2);
  });

  it('offline keeps the tale and the guess on hold; a pass moves nothing', async () => {
    await pickUp(A, '/tails/new');
    await tale(['I won a jar of pickles', 'I painted numbers on boats', 'I kept a crab in a tin'], 2);
    await act(async () => phones.online(false));
    await sees('Send when back online');
    await act(async () => phones.online(true));
    await tap('Send the tale');
    await sees('Your tale is out there.');
    const set = path();
    await pickUp(B, set);
    await act(async () => phones.online(false));
    await sees('Guessing needs a connection.');
    await act(async () => phones.online(true));
    await tap('Pass this tale');
    await confirm('Pass this tale');
    await sees('Your tale to tell');
    await pickUp(A, set);
    await sees('This one drifted by. No fins moved.');
  });
});
