import { expect, it, vi } from 'vitest';
import { legalActions, previewAction, resolveRound, spliceOf, streamInt, type Action } from './index';
import { act, anyFight, at, fight, freeze, guard, index, ofKind, play, tweak } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

it('what the preview says is what happens when nothing else does', () => {
  let checked = 0;
  let hits = 0;
  let marks = 0;
  let steadies = 0;
  let tethers = 0;
  for (let n = 0; checked < 1000; n++) {
    const { state, seed, next } = anyFight('preview-' + n);
    let s = state;
    for (let r = 0; r < 6 && !s.outcome; r++) {
      // Everybody else holds still: Loose Ends off balance, the partner on guard with nothing attached to it.
      const still = freeze(tweak(s, (x) => {
        for (const u of x.units) if (u.side === 'foe' && !u.settled && !u.away && !u.statuses.some((y) => y.id === 'staggered')) u.statuses.push({ id: 'staggered', turns: 99, stacks: 1, by: u.uid });
        at(x, 'b').mods = [];
        for (const uid of ['a', 'b']) at(x, uid).hp = Math.ceil((at(x, uid).hp * 2) / 3);
        x.rules = (x.rules ?? []).filter((y) => y.k !== 'reverseOrderEvery');
        delete x.windUp;
        delete x.held;
      }));
      const open = legalActions(still, 'a', index).filter((o) => !o.disabled && o.use !== 'splice');
      const o = open[streamInt(next, open.length)]!;
      const a: Action = { use: o.use, targets: o.targetChoices[streamInt(next, o.targetChoices.length)]! };
      const peek = previewAction(still, 'a', a, index);
      const real = resolveRound(still, { a, b: guard('b') }, index, seed);
      const where = `${seed} round ${s.round} ${JSON.stringify(a)}`;
      const ends = real.events.findIndex((e, i) => i > 0 && e.t === 'act' && e.uid === 'a');
      const until = real.events.findIndex((e) => e.t === 'status' && e.op === 'tick');
      const mine = real.events.slice(ends, until < 0 ? undefined : until);
      for (const f of still.units.filter((u) => u.side === 'foe')) {
        const got = ofKind(mine, 'hit').filter((e) => e.src === 'a' && e.dst === f.uid);
        const said = peek.hits.find((h) => h.uid === f.uid);
        if (got.length !== 0 || said) {
          if (!said) throw new Error(where + ': an unannounced hit');
          const sum = got.reduce((t, e) => t + e.amount, 0);
          const gone = at(real.state, f.uid).settled === true && !ofKind(real.events, 'hit').some((e) => e.src === 'field' && e.dst === f.uid);
          if (!gone && (sum < said.min || sum > said.max)) throw new Error(`${where}: ${sum} is not in ${said.min}..${said.max}`);
          if (gone) expect(said.settles, where).not.toBe('no');
          else expect(said.settles, where).not.toBe('yes');
          expect(got.find((e) => e.cashed)?.cashed, where).toBe(said.cashes);
          expect(got[0]?.note, where).toBe(said.note);
          hits++;
        }
      }
      if (peek.hits.every((h) => h.settles !== 'maybe')) {
        const left = ofKind(mine, 'mark').filter((e) => e.op === 'add').map((e) => [e.dst, e.id]);
        expect(peek.marks.map((m) => [m.uid, m.id]), where).toEqual(left);
        expect(peek.unties, where).toBe(ofKind(mine, 'knot').filter((e) => e.op === 'untie').length);
        expect(peek.tetherDelta, where).toBe(real.state.tether - still.tether);
        const sums: Record<string, number> = {};
        for (const e of ofKind(mine, 'steady')) sums[e.dst] = (sums[e.dst] ?? 0) + e.amount;
        expect(Object.fromEntries(peek.steadies.map((x) => [x.uid, x.amount])), where).toEqual(sums);
        const noGain = at(real.state, 'a').frazzled || at(still, 'a').statuses.some((x) => x.id === 'drowsy');
        if (!real.state.outcome) expect(Math.min(3, peek.focusAfter + (noGain ? 0 : 1)), where).toBe(at(real.state, 'a').focus);
        marks += left.length;
        steadies += peek.steadies.length;
        tethers += peek.tetherDelta;
      }
      checked++;
      s = resolveRound(s, { a, b: guard('b') }, index, seed).state;
    }
  }
  console.log(`preview: ${checked} actions, ${hits} hits, ${marks} marks, ${steadies} steadies, ${tethers} Tether`);
  expect(Math.min(hits, marks, steadies, tethers)).toBeGreaterThanOrEqual(10);
});

it('warns about loops, put-offs, no grip and shy ones', () => {
  const loop = tweak(fight(['fx-loop']), (x) => void (at(x, 'f0').hp = Math.floor(at(x, 'f0').maxHp / 3)));
  expect(previewAction(loop, 'a', act('fx-in-between', 'b'), index).warnings).toEqual(['looped-extra']);
  const later = tweak(fight(['fx-later']), (x) => {
    at(x, 'f0').focus = 2;
    at(x, 'a').focus = 3;
  });
  expect(previewAction(later, 'a', act('fx-douse', 'f0'), index).warnings).toEqual(['will-be-put-off']);
  expect(previewAction(later, 'a', act('fx-lean-in', 'f0'), index).warnings).toEqual([]);
  // Another one that cannot make up its mind says nothing about this one, which is certain of b.
  const two = tweak(fight(['fx-thread', 'fx-later']), (x) => {
    for (const uid of ['a', 'b']) Object.assign(at(x, uid), { hp: 100, maxHp: 200 });
    at(x, 'f1').focus = 2;
    at(x, 'b').focus = 3;
  });
  expect(previewAction(two, 'a', act('fx-douse', 'f0'), index).warnings).toEqual([]);
  expect(previewAction(two, 'b', act('fx-wring', 'f0'), index).warnings).toEqual(['will-be-put-off']);
  // On an equal footing it could be either of them, and both are told.
  const even = tweak(two, (x) => void (at(x, 'a').focus = 3));
  expect(previewAction(even, 'a', act('fx-douse', 'f0'), index).warnings).toEqual(['will-be-put-off']);
  const seen = play(fight(['fx-rerun'], { level: 20 }), act('basic', 'f0'), guard('b')).state;
  expect(previewAction(seen, 'b', act('basic', 'f0'), index)).toMatchObject({ warnings: ['no-grip'], hits: [{ note: 'no-grip' }] });
  expect(previewAction(fight(['fx-sock', 'fx-heap']), 'a', act('basic', 'f0'), index).warnings).toEqual(['not-cornered']);
  expect(previewAction(fight(['fx-sock']), 'a', act('basic', 'f0'), index).warnings).toEqual([]);
});

it('shows cost and result of a cash-in and of half a Splice', () => {
  const s = tweak(fight(['fx-grudge'], { tether: 3 }), (x) => void at(x, 'f0').marks.push({ id: 'soaked', turns: 2, by: 'a' }));
  expect(previewAction(s, 'b', act('fx-wring', 'f0'), index)).toMatchObject({
    cost: 1, focusAfter: 0, tetherDelta: 1, hits: [{ cashes: 'soaked', cashReady: true, settles: 'no' }],
  });
  expect(previewAction(s, 'b', { use: 'splice', splice: 'finish', targets: ['f0'] }, index)).toMatchObject({ cost: 0, focusAfter: 1, tetherDelta: -2, speed: 'swift' });
  expect(previewAction(s, 'b', { use: 'splice', splice: 'open', targets: [] }, index).marks).toMatchObject([{ uid: 'f0', id: 'dizzy', turns: 2 }]);
  expect(previewAction(s, 'a', act('nonsense'), index)).toMatchObject({ use: 'nonsense', hits: [], cost: 0 });
  expect(previewAction(s, 'zz', act('basic', 'f0'), index).hits).toEqual([]);
  expect(() => spliceOf('nobody' as 'rigger', 'rigger', index)).toThrow(RangeError);
});
