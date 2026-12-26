import { expect, it, vi } from 'vitest';
import {
  buildIndex, echoAction, foeIntents, legalActions, resolveRound, startBattle, stateHash, type Action, type BattleEvent, type BattleState, type ContentIndex,
} from './index';
import { fixtures } from './fixtures';
import { act, at, encounterOf, ofKind, partyOf } from './testkit';

vi.setConfig({ testTimeout: 300_000 }); // the machine is shared; time says nothing about these tests

/** The one document both phones see. `write` is a compare-and-set on `rev`: the first one wins. */
class SharedDoc {
  body: string;
  rev = 0;
  constructor(state: BattleState) {
    this.body = JSON.stringify({ state, lastEvents: [], sealed: {} });
  }
  read(): { state: BattleState; lastEvents: BattleEvent[]; sealed: Record<string, Action>; rev: number } {
    return { ...JSON.parse(this.body), rev: this.rev };
  }
  seal(uid: string, a: Action): void {
    const now = JSON.parse(this.body);
    now.sealed[uid] = a;
    this.body = JSON.stringify(now);
  }
  write(rev: number, state: BattleState, lastEvents: BattleEvent[]): boolean {
    if (rev !== this.rev) return false;
    this.body = JSON.stringify({ state, lastEvents, sealed: {} });
    this.rev++;
    return true;
  }
}

/** A phone: its own index, built from the same packs, and no memory but the document. */
class Phone {
  readonly c: ContentIndex = buildIndex(structuredClone(fixtures.core), [structuredClone(fixtures.chapter)]);
  constructor(readonly uid: 'a' | 'b', readonly doc: SharedDoc) {}
  /** Resolves what is sealed and tries to store it. */
  resolve(filled: Record<string, Action> = {}): { hash: string; won: boolean } {
    const { state, sealed, rev } = this.doc.read();
    const out = resolveRound(state, { ...filled, ...sealed }, this.c, SEED);
    return { hash: stateHash(out.state), won: this.doc.write(rev, out.state, out.events) };
  }
}

const SEED = 'two-phones';

interface Shown { hp: Record<string, number>; marks: Record<string, Set<string>>; knots: Record<string, boolean>; tether: number; ended?: string }
const shownOf = (s: BattleState): Shown => ({
  hp: Object.fromEntries(s.units.map((u) => [u.uid, u.hp])), marks: Object.fromEntries(s.units.map((u) => [u.uid, new Set(u.marks.map((m) => m.id))])),
  knots: Object.fromEntries(s.knots.map((k) => [k.id, k.untied])), tether: s.tether,
});
/** What a playback does with a round's events; it never asks the rules. */
function replay(before: BattleState, events: readonly BattleEvent[]): Shown {
  const v = shownOf(before);
  const max = Object.fromEntries(before.units.map((u) => [u.uid, u.maxHp]));
  for (const e of events) {
    if (e.t === 'hit') v.hp[e.dst] = Math.max(0, v.hp[e.dst]! - (e.amount - (e.covered ?? 0)));
    else if (e.t === 'steady') v.hp[e.dst] = Math.min(max[e.dst]!, v.hp[e.dst]! + e.amount);
    else if (e.t === 'mark') e.op === 'add' ? v.marks[e.dst]!.add(e.id) : v.marks[e.dst]!.delete(e.id);
    else if (e.t === 'knot') v.knots[e.id] = e.op === 'untie';
    else if (e.t === 'tether') v.tether += e.delta;
    else if (e.t === 'end') v.ended = e.outcome;
  }
  return v;
}
/** Units and Knots that are gone keep no marks in the state, so only what is still there is compared. */
function expectSame(shown: Shown, s: BattleState): void {
  expect(shown.hp).toEqual(Object.fromEntries(s.units.map((u) => [u.uid, u.hp])));
  expect(shown.tether).toBe(s.tether);
  for (const u of s.units) if (!u.settled && !u.away) expect([...shown.marks[u.uid]!].sort(), u.uid).toEqual(u.marks.map((m) => m.id).sort());
  for (const k of s.knots) expect(shown.knots[k.id], k.id).toBe(k.untied);
}

it('two phones, one of them away for a while, one Splice at the end', () => {
  const doc = new SharedDoc(startBattle(encounterOf(['fx-heap', 'fx-grudge', 'fx-ticker'], 10), partyOf('breakwater', 'whipcord', { level: 8, tether: 1 }), fixtures.index, SEED));
  const A = new Phone('a', doc);
  const B = new Phone('b', doc);

  // Both here: the same view, two sealed actions, one winner.
  const [seenA, seenB] = [A, B].map((p) => {
    const { state } = p.doc.read();
    return JSON.stringify([foeIntents(state, p.c, SEED, 3), legalActions(state, 'a', p.c), legalActions(state, 'b', p.c)]);
  });
  expect(seenA).toBe(seenB);
  const start = doc.read();
  doc.seal('a', act('fx-douse', 'f0'));
  doc.seal('b', act('fx-wring', 'f0'));
  const mine = resolveRound(start.state, doc.read().sealed, A.c, SEED);
  const theirs = resolveRound(start.state, doc.read().sealed, B.c, SEED);
  expect(stateHash(mine.state)).toBe(stateHash(theirs.state));
  expect([doc.write(start.rev, mine.state, mine.events), doc.write(start.rev, theirs.state, theirs.events)]).toEqual([true, false]);
  expect(stateHash(doc.read().state)).toBe(stateHash(theirs.state));

  // B is away: A plays two rounds, Fray holds B's end by B's Standing Orders.
  let before = doc.read().state;
  for (let i = 0; i < 2; i++) {
    before = doc.read().state;
    const a = i ? act('basic', 'f0') : act('fx-douse', 'f0');
    const fray = echoAction(before, 'b', fixtures.orders, A.c, SEED, { partnerAction: a });
    doc.seal('a', a);
    expect(fray.action.fray).toBe(true);
    expect(A.resolve({ b: fray.action }).won).toBe(true);
  }

  // B is back and watches the last round, from the stored events alone.
  const back = doc.read();
  expectSame(replay(before, back.lastEvents), back.state);
  expect(back.lastEvents.length).toBeGreaterThan(3);

  // Together again, until there is enough Tether; then a Splice settles it.
  let spliced = false;
  let end: BattleEvent | undefined;
  for (let i = 0; i < 20 && !end; i++) {
    const { state } = doc.read();
    const target = state.units.find((u) => u.side === 'foe' && !u.settled)!.uid;
    const ready = state.tether >= 3 && ['a', 'b'].every((uid) => legalActions(state, uid, A.c).some((o) => o.use === 'splice' && !o.disabled));
    if (ready) {
      doc.seal('a', { use: 'splice', splice: 'open', targets: [] });
      doc.seal('b', { use: 'splice', splice: 'finish', targets: [target] });
    } else {
      const a = echoAction(state, 'a', fixtures.orders, A.c, SEED).action;
      doc.seal('a', a);
      doc.seal('b', echoAction(state, 'b', fixtures.orders, B.c, SEED, { partnerAction: a }).action);
    }
    const [one, two] = [B.resolve(), (() => ({ hash: stateHash(doc.read().state) }))()];
    expect(one).toEqual({ hash: two.hash, won: true });
    const after = doc.read();
    spliced ||= ofKind(after.lastEvents, 'splice').length > 0;
    expectSame(replay(state, after.lastEvents), after.state);
    end = ofKind(after.lastEvents, 'end')[0];
  }
  expect(spliced).toBe(true);
  expect(end).toEqual({ t: 'end', outcome: 'settled' });
  expect(replay(before, doc.read().lastEvents).ended).toBe('settled');
  expect(at(doc.read().state, 'a').frazzled).toBeUndefined();
  // A late writer changes nothing.
  expect(doc.write(0, start.state, [])).toBe(false);
});
