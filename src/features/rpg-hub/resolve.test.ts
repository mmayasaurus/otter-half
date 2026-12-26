import { describe, expect, it } from 'vitest';
import type { NodeKind } from '@/kits/rpg-engine';
import { LABELS } from './strings';
import { captionOf, resolveNext } from './resolve';
import type { HubInput, Reach, ThingKind } from './resolve';

const links: HubInput['links'] = {
  hub: () => '/f/rpg-hub', hero: (tab) => `/hero${tab ? `/${tab}` : ''}`, expedition: () => '/exp', run: (id, kind) => `/run/${kind}/${id}`,
  slate: () => '/slate', gear: () => '/gear',
};
const base = (over: Partial<HubInput> = {}): HubInput => ({
  hasCampaign: true, hasMyHero: true, phase: 'chapter', steps: { banked: 3, freeNow: false }, waitsForPartner: true, waitingOnMe: [],
  mainRun: null, sideRuns: [], expedition: null, followUp: null, swearIn: null,
  chapter: { id: 'ch1', index: 1, title: 'Too Much', regionName: 'Greenhush', available: true, tied: false, legs: 4, legsDone: 1, nextKind: 'story' },
  flags: [], oddJobs: [], hero: { name: 'Mo', learnPending: false, knackPending: false, hasOrders: true },
  modules: { gear: false, quests: false }, links, ...over,
});
const node = (over: Partial<Reach> = {}): Reach => ({ nodeId: 'n1', kind: 'untangle', together: false, paid: false, ...over });
const exp = (reachable: Reach[], over: Partial<NonNullable<HubInput['expedition']>> = {}): HubInput['expedition'] =>
  ({ id: 'x-ch1-1', voteWaiting: false, reachable, ...over });
const main = (over: Partial<NonNullable<HubInput['mainRun']>> = {}): HubInput['mainRun'] =>
  ({ runId: 'r1', kind: 'snarl', together: true, gate: 'waiting', title: 'The Harbor Knot', ...over });
const kindsOf = (i: HubInput): ThingKind[] => { const r = resolveNext(i); return [r.primary.kind, ...r.also.map((t) => t.kind)]; };

describe('resolveNext: one test per row', () => {
  it('0a begin, 0b make-hero: alone', () => {
    expect(resolveNext(base({ hasCampaign: false }))).toMatchObject({ primary: { kind: 'begin', label: 'Sign the roster', act: { t: 'go', path: '/f/rpg-hub' } }, also: [], notes: [] });
    expect(resolveNext(base({ hasMyHero: false, hero: null }))).toMatchObject({ primary: { kind: 'make-hero', act: { path: '/hero' } }, also: [] });
  });

  it('1 my-half: main path first, then the oldest', () => {
    const w = (runId: string, openedAt: number, mainPath = false) => ({ runId, kind: 'camp' as NodeKind, what: 'kettle' as const, mainPath, openedAt });
    const r = resolveNext(base({ waitingOnMe: [w('late', 9), w('early', 2), w('main', 20, true)] }));
    expect(r.primary).toMatchObject({ kind: 'my-half', act: { t: 'go', path: '/run/camp/main' }, cost: 'none' });
    expect(resolveNext(base({ waitingOnMe: [w('late', 9), w('early', 2)] })).primary.act).toEqual({ t: 'go', path: '/run/camp/early' });
    for (const what of ['plan', 'vote', 'kettle', 'pick'] as const) {
      const { label } = resolveNext(base({ waitingOnMe: [{ ...w('x', 1), what, title: 'The Tea Tin' }] })).primary;
      expect(LABELS[`my-half.${what}`].map((l) => l.replace('{title}', 'The Tea Tin'))).toContain(label);
    }
  });

  it('2 together-now', () => {
    expect(resolveNext(base({ mainRun: main({ gate: 'ready' }) })).primary).toMatchObject({ kind: 'together-now', label: 'Together now: The Harbor Knot' });
  });

  it('3 resume: an ordinary run, one with Fray, and an open gate', () => {
    expect(resolveNext(base({ mainRun: main({ together: false, gate: 'open', kind: 'scene', title: 'Tea at Dusk' }) })).primary.label)
      .toMatch(/^(Back to|Pick up the line:) Tea at Dusk$/);
    expect(resolveNext(base({ waitsForPartner: false, mainRun: main({ gate: 'released' }) })).primary).toMatchObject({ kind: 'resume', label: 'The Harbor Knot, with Fray' });
    expect(resolveNext(base({ waitsForPartner: false, mainRun: main({ gate: 'released', title: undefined }) })).primary.label).toBe('The Snarl, with Fray');
    expect(resolveNext(base({ mainRun: main({ gate: 'open' }) })).primary.kind).toBe('resume');
  });

  it('4 resume: side runs, oldest first', () => {
    const r = resolveNext(base({ sideRuns: [{ runId: 'b', kind: 'trader', openedAt: 5 }, { runId: 'a', kind: 'camp', openedAt: 1 }] }));
    expect(r.primary).toMatchObject({ kind: 'resume', act: { path: '/run/camp/a' } });
    expect(r.primary.label).toContain('the Kettle stop');
  });

  it('5 swear-in comes before the first set-out, and not while something is under way', () => {
    const first = base({ swearIn: { defId: 'ch0-sworn-in' }, chapter: { ...base().chapter!, index: 0, id: 'ch0', legs: 1, legsDone: 0, nextKind: 'short' } });
    expect(resolveNext(first).primary).toMatchObject({ kind: 'swear-in', act: { t: 'swear-in', defId: 'ch0-sworn-in' }, cost: 'none' });
    expect(kindsOf(first)).not.toContain('set-out');
    expect(kindsOf({ ...first, expedition: exp([node()]) })).not.toContain('swear-in');
  });

  it('5a follow-up goes before the way on; a finished last leg or a pending tie-up offers the tie-up', () => {
    const turn = base({ followUp: { nodeId: 'n9', kind: 'scene', title: 'The Turn' } });
    expect(resolveNext(turn).primary).toMatchObject({ kind: 'follow-up', act: { path: '/exp' } });
    expect(kindsOf(turn)).not.toContain('set-out');
    expect(kindsOf({ ...turn, expedition: exp([node()]) })).toEqual(['follow-up', 'sheet']);
    const tie = base({ followUp: { nodeId: 'n9', kind: 'tieup' } });
    expect(resolveNext(tie).primary.kind).toBe('tie-up');
    expect(resolveNext(tie).primary.label).toContain('Greenhush');
    expect(resolveNext(base({ chapter: { ...base().chapter!, legsDone: 4 } })).primary.kind).toBe('tie-up');
    expect(resolveNext(base({ chapter: { ...base().chapter!, legsDone: 4 }, followUp: { nodeId: 'n', kind: 'scene' } })).primary.kind).toBe('follow-up');
    expect(kindsOf(base({ chapter: { ...base().chapter!, legsDone: 4, tied: true } }))).toEqual(['sheet']);
  });

  it('5b fork: with the dearest cost, and not once my pick is sealed', () => {
    const two = [node({ together: true, kind: 'snarl' }), node({ nodeId: 'n2' })];
    expect(resolveNext(base({ expedition: exp(two) })).primary).toMatchObject({ kind: 'fork', label: 'Choose the way', cost: 'step', act: { path: '/exp' } });
    expect(resolveNext(base({ expedition: exp(two), steps: { banked: 0, freeNow: true } })).primary.cost).toBe('free-together');
    const sealed = resolveNext(base({ expedition: exp(two, { myVote: 'n2', voteWaiting: true }) }));
    expect(sealed.primary.kind).toBe('sheet');
    expect(sealed.notes).toEqual(['pick-sealed']);
    // the wait is over: the trail can be walked, so the way there is offered again
    expect(resolveNext(base({ expedition: exp(two, { myVote: 'n2', voteWaiting: false }) })).primary.kind).toBe('fork');
  });

  it('6 next-node: every kind has words, and the act names the node', () => {
    for (const kind of ['untangle', 'knotty', 'scene', 'camp', 'trader', 'cache', 'snarl', 'tieup'] as const) {
      const { primary } = resolveNext(base({ expedition: exp([node({ kind, title: 'Tea at Dusk' })]) }));
      expect(primary).toMatchObject({ kind: 'next-node', act: { t: 'open-node', expeditionId: 'x-ch1-1', nodeId: 'n1', kind }, cost: 'step' });
      expect(primary.label).toMatch(/^Onward: /);
    }
  });

  it('7 set-out: the first leg by name, later ones by number', () => {
    expect(resolveNext(base()).primary).toMatchObject({ kind: 'set-out', label: 'Set out again: leg 2 of 4', act: { t: 'set-out', chapterId: 'ch1', index: 1, kind: 'story' }, cost: 'none' });
    expect(resolveNext(base({ chapter: { ...base().chapter!, legsDone: 0 } })).primary.label).toBe('Set out: Too Much');
  });

  it('8 to 14, in order', () => {
    const over: Partial<HubInput> = {
      phase: 'tending', chapter: { ...base().chapter!, tied: true, legsDone: 4 }, modules: { gear: true, quests: true },
      flags: [{ regionId: 'greenhush', regionName: 'Greenhush' }], oddJobs: [{ id: 'j1', title: 'Count the gulls' }],
      hero: { name: 'Mo', learnPending: true, knackPending: true, hasOrders: false },
    };
    const order: ThingKind[] = [];
    const drop: ((i: HubInput) => void)[] = [
      (i) => { i.flags = []; }, (i) => { i.oddJobs = []; }, (i) => { i.hero!.learnPending = false; }, (i) => { i.hero!.knackPending = false; },
      (i) => { i.hero!.hasOrders = true; }, (i) => { i.modules.gear = false; },
    ];
    const i = base(structuredClone({ ...over, links: undefined }) as Partial<HubInput>);
    i.links = links;
    order.push(resolveNext(i).primary.kind);
    for (const d of drop) { d(i); order.push(resolveNext(i).primary.kind); }
    expect(order).toEqual(['tending', 'odd-job', 'learn', 'knack', 'orders', 'kitbag', 'sheet']);
    expect(resolveNext(base({ ...over, modules: { gear: false, quests: false } })).primary.kind).toBe('learn');
    expect(resolveNext(base({ ...over, flags: [], oddJobs: [] })).primary.label).toBe('Mo has something new to learn');
  });
});

describe('rules that keep the button kind', () => {
  it('a Together moment that can still be shared is never on the button', () => {
    for (const gate of ['waiting', 'released'] as const) {
      const i = base({ mainRun: main({ gate }) });
      const r = resolveNext(i);
      expect(r.notes).toEqual(['for-two-below']);
      expect([r.primary, ...r.also].every((t) => t.act.t !== 'go' || !t.act.path.includes('r1'))).toBe(true);
      expect(captionOf(r, 3, 'The Harbor Knot')).toBe('The Harbor Knot is saved for two. Meanwhile:');
      expect(captionOf(r, 3)).toBe('The Snarl is saved for two. Meanwhile:');
    }
  });

  it('my own half of that moment is mine to do, once', () => {
    const r = resolveNext(base({ mainRun: main(), waitingOnMe: [{ runId: 'r1', kind: 'snarl', what: 'plan', mainPath: true, openedAt: 1 }] }));
    expect(r.primary.kind).toBe('my-half');
    expect(r.notes).toEqual([]);
  });

  it('no Steps: something else, and a kind word', () => {
    const none = { banked: 0, freeNow: false };
    for (const i of [base({ steps: none }), base({ steps: none, expedition: exp([node()]) }), base({ steps: none, expedition: exp([node(), node({ nodeId: 'n2' })]) })]) {
      const r = resolveNext(i);
      expect(r.primary.kind).toBe('sheet');
      expect(r.notes).toEqual(['steps-resting']);
      expect(captionOf(r, 0)).toBe('Your Steps are resting until morning. Plenty else to do.');
    }
  });

  it('Together nodes and paid ones are open at 0 Steps', () => {
    for (const n of [node({ kind: 'snarl', together: true }), node({ paid: true })]) {
      expect(resolveNext(base({ steps: { banked: 0, freeNow: false }, expedition: exp([n]) })).primary).toMatchObject({ kind: 'next-node', cost: 'none' });
    }
  });

  it('a chapter that is not in this build', () => {
    const r = resolveNext(base({ chapter: { ...base().chapter!, available: false } }));
    expect(r.primary.kind).toBe('sheet');
    expect(r.notes).toEqual(['chart-inking']);
    expect(captionOf(r, 3)).toBe('The next island is still being charted. Meanwhile:');
  });

  it('captions for Steps', () => {
    expect(captionOf(resolveNext(base({ expedition: exp([node()]) })), 3)).toBe('Uses 1 of your 3 Steps');
    expect(captionOf(resolveNext(base({ expedition: exp([node()]) })), 1)).toBe('Uses 1 of your 1 Step');
    expect(captionOf(resolveNext(base({ expedition: exp([node()]), steps: { banked: 0, freeNow: true } })), 0)).toBe('Free while you are both here');
    expect(captionOf(resolveNext(base()), 3)).toBeUndefined();
    const sealed = resolveNext(base({ expedition: exp([node(), node({ nodeId: 'b' })], { myVote: 'b', voteWaiting: true }) }));
    expect(captionOf(sealed, 3)).toBe('Your pick for the fork is sealed. The trail decides soon.');
  });

  it('labels are stable for one thing and vary across things', () => {
    const label = (runId: string): string => resolveNext(base({ mainRun: main({ runId, together: false, title: 'Tea' }) })).primary.label;
    expect(label('r1')).toBe(label('r1'));
    expect(new Set(Array.from({ length: 30 }, (_, n) => label(`r${n}`))).size).toBe(2);
  });
});

describe('property: there is always a next thing', () => {
  let seed = 20260101;
  const rnd = (n: number): number => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % n; };
  const coin = (): boolean => rnd(2) === 1;
  const pick = <T,>(xs: readonly T[]): T => xs[rnd(xs.length)]!;
  const KINDS: readonly NodeKind[] = ['untangle', 'knotty', 'scene', 'camp', 'trader', 'cache', 'snarl', 'tieup'];
  const many = <T,>(max: number, make: (n: number) => T): T[] => Array.from({ length: rnd(max + 1) }, (_, n) => make(n));
  const title = (): { title?: string } => (coin() ? { title: 'The Tea Tin' } : {});
  const random = (): HubInput => ({
    hasCampaign: rnd(20) > 0, hasMyHero: rnd(20) > 0, phase: pick(['prologue', 'chapter', 'tending']),
    steps: { banked: rnd(4), freeNow: coin() }, waitsForPartner: coin(),
    waitingOnMe: many(3, () => ({ runId: `r${rnd(5)}`, kind: pick(KINDS), what: pick(['plan', 'vote', 'kettle', 'pick'] as const), mainPath: coin(), openedAt: rnd(9), ...title() })),
    mainRun: coin() ? null : { runId: `r${rnd(5)}`, kind: pick(KINDS), together: coin(), gate: pick(['open', 'ready', 'waiting', 'released'] as const), ...title() },
    sideRuns: many(3, () => ({ runId: `r${rnd(5)}`, kind: pick(KINDS), openedAt: rnd(9), ...title() })),
    expedition: coin() ? null : {
      id: 'x', voteWaiting: coin(), ...(coin() ? { myVote: 'n0' } : {}),
      reachable: many(3, (n) => ({ nodeId: `n${n}`, kind: pick(KINDS), together: coin(), paid: coin(), ...title() })),
    },
    followUp: rnd(4) ? null : { nodeId: 'n', kind: pick(['scene', 'tieup'] as const), ...title() },
    swearIn: rnd(4) ? null : { defId: 'ch0-sworn-in' },
    chapter: rnd(6) === 0 ? null : {
      id: 'ch2', index: 2, title: 'What I Thought', regionName: 'The Mutterings', available: coin(), tied: rnd(4) === 0, legs: pick([1, 2, 4]),
      legsDone: rnd(5), nextKind: pick(['story', 'short'] as const),
    },
    flags: many(2, (n) => ({ regionId: `g${n}`, regionName: 'Greenhush' })), oddJobs: many(3, (n) => ({ id: `j${n}`, title: 'Count the gulls' })),
    hero: rnd(8) === 0 ? null : { name: pick(['Mo', '']), learnPending: coin(), knackPending: coin(), hasOrders: coin() },
    modules: { gear: coin(), quests: coin() }, links,
  });

  it('holds over 2,400 random inputs', () => {
    const problems: string[] = [];
    for (let n = 0; n < 2400; n++) {
      const i = random();
      const r = resolveNext(i);
      const all = [r.primary, ...r.also];
      const note = (ok: boolean, what: string): void => { if (!ok) problems.push(`${n}: ${what}`); };
      note(Boolean(r.primary?.label), 'no primary');
      note(new Set(all.map((t) => t.kind)).size === all.length, 'two of a kind');
      note(all.length <= 3, 'too many');
      if (n % 20 === 0) note(JSON.stringify(resolveNext(i)) === JSON.stringify(r), 'not stable');
      for (const t of all) {
        note(!/[{}]|undefined/.test(t.label), t.label);
        note(t.cost !== 'step' || i.steps.banked > 0, 'a Step that is not there');
        // never a moment that my partner could join and has not sealed
        const saved = i.mainRun?.together && i.waitsForPartner && ['waiting', 'released'].includes(i.mainRun.gate) && !i.waitingOnMe.some((w) => w.runId === i.mainRun!.runId);
        note(!(saved && t.act.t === 'go' && t.act.path.endsWith(`/${i.mainRun!.runId}`)), 'the moment for two is on the button');
      }
    }
    expect(problems).toEqual([]);
  }, 60_000);
});
