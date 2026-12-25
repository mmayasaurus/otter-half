import { describe, expect, it } from 'vitest';
import type { ChallengeEntry, ChallengeStyle, ScoreSpec } from '../types';
import {
  CHALLENGE_LIFETIME_MS, attemptsLeft, blindEntries, challengeView, chaseEntries, cleanNote, hasRoomFor, mayCall, mayWithdraw,
  nextChallengeActions, openChallenges,
} from './challenge';
import type { ChallengeDoc, ChallengeEntries, ChallengeHeader, ChaseEntryDoc } from './challenge';
import { pairView } from './sealed';

const NOW = 1_000_000_000_000;
const spec: ScoreSpec = { unit: 'points', better: 'higher' };
const e = (score: number): ChallengeEntry => ({ score, durationMs: 1000, comfort: 'rolling', at: NOW });

function head(style: ChallengeStyle, by: 'me' | 'you', over: Partial<ChallengeDoc> = {}): ChallengeHeader {
  return {
    id: 'c1', createdBy: by,
    data: { gameId: 'arcade-tidestack', variantId: 'sprint', seed: 5, rulesVersion: 2, style, expiresAt: NOW + 1000, status: 'open', ...over },
  };
}
type Side = ChallengeEntry | 'void' | 'locked' | undefined;
const doc = (s: Side) => (s === undefined ? undefined : s === 'locked' ? { data: null, locked: true }
  : { data: s === 'void' ? { void: true, at: 1 } : { v: s, at: 1 }, locked: false });
const blind = (mine: Side, theirs: Side): ChallengeEntries => blindEntries(pairView<ChallengeEntry>(doc(mine), doc(theirs)));
const dip = (score: number, tries: number, called = false): ChaseEntryDoc => ({ challengeId: 'c1', ...e(score), tries, ...(called ? { called: true as const } : {}) });
const settle = (h: ChallengeHeader, entries: ChallengeEntries, over: { now?: number; rules?: number } = {}) =>
  nextChallengeActions(h, entries, { me: 'me', partner: 'you', now: over.now ?? NOW, score: spec, localRulesVersion: over.rules });

describe('settling (spec 4.3.5)', () => {
  const late = NOW + 1000;
  const cases: Array<[string, ChallengeHeader, ChallengeEntries, { now?: number; rules?: number }, unknown]> = [
    ['blind, both in, I am ahead', head('blind', 'me'), blind(e(9), e(4)), {}, [{ type: 'reveal', winner: 'me', scores: { me: 9, you: 4 } }]],
    ['blind, both in, equal', head('blind', 'me'), blind(e(4), e(4)), {}, [{ type: 'reveal', winner: 'tie', scores: { me: 4, you: 4 } }]],
    ['blind, only mine', head('blind', 'me'), blind(e(9), undefined), {}, []],
    ['blind, theirs still sealed', head('blind', 'you'), blind(undefined, 'locked'), {}, []],
    ['chase, pace beaten', head('chase', 'you'), chaseEntries(dip(11, 1), dip(10, 1)), {}, [{ type: 'reveal', winner: 'me', scores: { me: 11, you: 10 } }]],
    ['chase, equal is not beaten', head('chase', 'you'), chaseEntries(dip(10, 1), dip(10, 1)), {}, []],
    ['chase, two misses', head('chase', 'you'), chaseEntries(dip(7, 2), dip(10, 1)), {}, []],
    ['chase, three misses', head('chase', 'you'), chaseEntries(dip(7, 3), dip(10, 1)), {}, [{ type: 'reveal', winner: 'you', scores: { me: 7, you: 10 } }]],
    ['chase, called', head('chase', 'you'), chaseEntries(dip(7, 1, true), dip(10, 1)), {}, [{ type: 'reveal', winner: 'you', scores: { me: 7, you: 10 } }]],
    ['chase, seen by the setter', head('chase', 'me'), chaseEntries(dip(10, 1), dip(7, 3)), {}, [{ type: 'reveal', winner: 'me', scores: { me: 10, you: 7 } }]],
    ['expired with nothing', head('blind', 'me'), blind(undefined, undefined), { now: late }, [{ type: 'drift', reason: 'expired' }]],
    ['expired with one entry', head('blind', 'me'), blind(e(9), undefined), { now: late }, [{ type: 'drift', reason: 'expired' }]],
    ['expired chase with a dip', head('chase', 'you'), chaseEntries(dip(7, 1), dip(10, 1)), { now: late }, [{ type: 'reveal', winner: 'you', scores: { me: 7, you: 10 } }]],
    ['expired while the reveal is on its way', head('blind', 'me'), blind(e(9), 'locked'), { now: late }, []],
    ['my rules are newer', head('blind', 'me'), blind(e(9), undefined), { rules: 3 }, [{ type: 'drift', reason: 'version' }]],
    ['my rules are older', head('blind', 'me'), blind(e(9), undefined), { rules: 1 }, []],
    ['closed, blind, I never dipped', head('blind', 'you', { status: 'drifted' }), blind(undefined, 'locked'), {}, [{ type: 'void' }]],
    ['closed, blind, I dipped', head('blind', 'you', { status: 'drifted' }), blind(e(1), undefined), {}, []],
    ['closed chase', head('chase', 'you', { status: 'drifted' }), chaseEntries(undefined, dip(10, 1)), {}, []],
  ];
  it.each(cases)('%s', (_name, header, entries, over, expected) => {
    expect(settle(header, entries, over)).toEqual(expected);
  });
});

describe('what each side sees', () => {
  const view = (h: ChallengeHeader, entries: ChallengeEntries) => challengeView(h, entries, 'me');

  it('blind: only that the partner has dipped', () => {
    const v = view(head('blind', 'you'), blind(undefined, 'locked'));
    expect(v).toMatchObject({ role: 'answerer', theirsIn: true, canPlay: true, attemptsLeft: 1 });
    expect(v.theirs).toBeUndefined();
  });

  it('chase: the chaser sees the pace, the setter sees only that someone is chasing', () => {
    const chaser = view(head('chase', 'you'), chaseEntries(dip(7, 2), dip(10, 1)));
    expect(chaser).toMatchObject({ canPlay: true, attemptsLeft: 1 });
    expect(chaser.theirs?.score).toBe(10);
    const setter = view(head('chase', 'me'), chaseEntries(dip(10, 1), dip(7, 2)));
    expect(setter).toMatchObject({ theirsIn: true, canPlay: false });
    expect(setter.theirs).toBeUndefined();
  });

  it('chase without a pace cannot be played by the chaser yet', () => {
    expect(view(head('chase', 'you'), chaseEntries(undefined, undefined)).canPlay).toBe(false);
    expect(view(head('chase', 'me'), chaseEntries(undefined, undefined)).canPlay).toBe(true);
  });

  it('closed: both entries, the winner only when revealed, and the creation time from the expiry', () => {
    const shown = view(head('blind', 'me', { status: 'revealed', winner: 'you' }), blind(e(1), e(2)));
    expect(shown).toMatchObject({ winner: 'you', attemptsLeft: 0, canPlay: false, createdAt: NOW + 1000 - CHALLENGE_LIFETIME_MS });
    expect(shown.theirs?.score).toBe(2);
    expect(view(head('blind', 'me', { status: 'drifted', winner: 'you' }), blind(e(1), undefined)).winner).toBeUndefined();
  });

  it('stays readable after its entries are pruned', () => {
    const v = view(head('blind', 'me', { status: 'revealed', winner: 'me', scores: { me: 9, you: 4 } }), blind(undefined, undefined));
    expect([v.mine?.score, v.theirs?.score]).toEqual([9, 4]);
  });

  it('counts attempts down and stops at a call', () => {
    const h = head('chase', 'you');
    const left = (d?: ChaseEntryDoc) => attemptsLeft(h, chaseEntries(d, dip(10, 1)), 'me');
    expect([left(), left(dip(1, 1)), left(dip(1, 2)), left(dip(1, 3)), left(dip(1, 1, true))]).toEqual([3, 2, 1, 0, 0]);
    expect(attemptsLeft(head('blind', 'you'), blind(e(1), undefined), 'me')).toBe(0);
  });
});

describe('who may do what', () => {
  it('withdraw: the setter, while nobody has answered', () => {
    expect(mayWithdraw(head('blind', 'me'), blind(e(1), undefined), 'me')).toBe(true);
    expect(mayWithdraw(head('blind', 'me'), blind(e(1), 'locked'), 'me')).toBe(false);
    expect(mayWithdraw(head('blind', 'you'), blind(undefined, undefined), 'me')).toBe(false);
    expect(mayWithdraw(head('blind', 'me', { status: 'revealed' }), blind(e(1), undefined), 'me')).toBe(false);
  });

  it('call: the chaser, after at least one dip', () => {
    expect(mayCall(head('chase', 'you'), chaseEntries(dip(1, 1), dip(10, 1)), 'me')).toBe(true);
    expect(mayCall(head('chase', 'you'), chaseEntries(undefined, dip(10, 1)), 'me')).toBe(false);
    expect(mayCall(head('chase', 'me'), chaseEntries(dip(10, 1), dip(1, 1)), 'me')).toBe(false);
  });

  it('caps open challenges at three per game and twelve in total', () => {
    const many = (n: number, over: Partial<ChallengeDoc> = {}) => Array.from({ length: n }, () => head('blind', 'me', over));
    expect(hasRoomFor(many(2), 'me', 'arcade-tidestack')).toBe(true);
    expect(hasRoomFor(many(3), 'me', 'arcade-tidestack')).toBe(false);
    expect(hasRoomFor(many(3), 'me', 'arcade-cairn')).toBe(true);
    expect(hasRoomFor(many(3, { status: 'revealed' }), 'me', 'arcade-tidestack')).toBe(true);
    expect(hasRoomFor(many(12, { gameId: 'arcade-cairn' }), 'me', 'arcade-tidestack')).toBe(false);
  });

  it('tidies notes', () => {
    expect(cleanNote('  loser   does\n dishes ')).toBe('loser does dishes');
    expect(cleanNote('   ')).toBeUndefined();
    expect([...cleanNote('🦦'.repeat(100))!]).toHaveLength(80);
  });

  it('lists unopened reveals first, then my move, then the rest', () => {
    const v = (id: string, over: object) => ({ ...challengeView(head('blind', 'you'), blind(undefined, undefined), 'me'), id, ...over });
    const list = openChallenges([
      v('waiting', { canPlay: false }), v('mine', { canPlay: true }), v('done', { status: 'revealed', seen: false }), v('old', { status: 'revealed', seen: true }),
    ]);
    expect(list.map((x) => x.id)).toEqual(['done', 'mine', 'waiting']);
  });
});
