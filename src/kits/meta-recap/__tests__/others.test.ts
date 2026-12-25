import { describe, expect, it } from 'vitest';
import { RECAP_CONFIG } from '../config';
import { composeAshore } from '../logic/ashore';
import { composeFirstSeason } from '../logic/firstSeason';
import { composeRaftDay, raftDayTitle } from '../logic/raftday';
import { FRESH_QUESTIONS } from '../questions';
import { ANA, BO, ashoreInput, item, raftDayInput, seasonInput } from './fixtures';

describe('composeRaftDay', () => {
  it('describes what is there and leaves out what is not', () => {
    const bare = composeRaftDay(raftDayInput({ togetherDays: 0 }));
    expect(bare.rows).toEqual([]);
    expect(bare.question.text).not.toBe('');
    const feed = [
      item('a', { count: 2 }), item('b', { moduleId: 'word-foam', actorIds: [ANA, BO], count: 5 }),
      item('c', { actorIds: [ANA], count: 40 }), item('d', { moduleId: 'us-lists', count: 90 }),
    ];
    const card = composeRaftDay(raftDayInput({ feed, favourite: { text: 'What makes a morning good?', link: '/f/us-questions' } }));
    expect(card.rows.map((r) => [r.key, r.text])).toEqual([
      ['together', '12 so far'], ['game', 'Foam'], ['kept-question', '“What makes a morning good?”'],
    ]);
  });
  it('names the years', () => {
    expect([1, 7, 12, 13, 24, 120].map(raftDayTitle)).toEqual([
      'Raft Day 1', 'Raft Day 7', 'One year on the Raft', 'Raft Day 13', '2 years on the Raft', '10 years on the Raft',
    ]);
  });
  it('asks all 48 questions before it repeats one, and then goes round again', () => {
    const used: string[] = [];
    for (let i = 0; i < 96; i++) used.push(composeRaftDay(raftDayInput({ usedQuestionIds: used })).question.id);
    expect(new Set(used.slice(0, 48)).size).toBe(48);
    expect(used.slice(48)).toEqual(used.slice(0, 48));
  });
  it('has 48 short questions, each one its own', () => {
    expect(FRESH_QUESTIONS).toHaveLength(48);
    expect(FRESH_QUESTIONS[47].id).toBe('fq48');
    expect(new Set(FRESH_QUESTIONS.map((q) => q.text)).size).toBe(48);
    for (const q of FRESH_QUESTIONS) expect(q.text.length, q.text).toBeLessThanOrEqual(90);
  });
});

describe('composeAshore', () => {
  it('has a kind word for every empty slot', () => {
    const [moment, waiting, fresh] = composeAshore(ashoreInput());
    expect([moment.key, waiting.key, fresh.key]).toEqual(['ashore.spot', 'ashore.pawhold', 'suggest.evergreen']);
    expect([moment.slot, waiting.slot, fresh.slot]).toEqual(['moment', 'waiting', 'new']);
    expect(composeAshore(ashoreInput({ solo: true }))[1].key).toBe('ashore.solo');
  });
  it('prefers what waits, then the report', () => {
    const waiting = { title: 'Your turn in Crabs', link: '/f/table-crabs' };
    const unopenedReport = { week: '2026-W53' };
    expect(composeAshore(ashoreInput({ waiting, unopenedReport }))[1]).toMatchObject({ line: 'Your turn in Crabs', link: '/f/table-crabs' });
    expect(composeAshore(ashoreInput({ unopenedReport }))[1]).toMatchObject({ key: 'ashore.report', link: '/report/2026-W53' });
  });
  it('prefers fresh things, then the suggestion', () => {
    const fresh = [{ ref: 'bond:9', key: 'ashore.new.bond', vars: { n: 9 }, link: '/purse' }];
    const suggestion = { cls: 'crate' as const, ref: 'crate:1', vars: {}, link: '/crates' };
    expect(composeAshore(ashoreInput({ fresh, suggestion }))[2].line).toBe('The Raft is at Bond level 9 now.');
    expect(composeAshore(ashoreInput({ fresh: [{ ...fresh[0], key: 'nope' }], suggestion }))[2]).toMatchObject({ key: 'suggest.crate', link: '/crates' });
  });
  it('shows a partner or a shared moment, never my own, never a gated one, never a tally', () => {
    const feed = [
      item('mine', { actorIds: [ANA], weight: 3 }), item('gated', { actorIds: [BO], weight: 3, gated: true }),
      item('theirs', { actorIds: [BO], count: 7, lineMany: '{actors} finished {n} rounds' }),
    ];
    const [moment] = composeAshore(ashoreInput({ feed }));
    expect(moment).toMatchObject({ ref: 'theirs', line: '{actors} finished a round of Crabs' });
  });
});

describe('composeFirstSeason', () => {
  it('writes at most six lines, milestones by reactions, names filled', () => {
    const feed = [
      item('a', { weight: 3, line: 'We built the lodge' }),
      item('b', { weight: 3, line: '{actors} lit a lantern', actorIds: [BO], reactions: { [ANA]: 'heart', [BO]: 'wow' } }),
      item('c', { weight: 3, line: 'We reached the reef' }), item('d', { weight: 3, line: 'We crossed the bay' }), item('e'),
    ];
    const card = composeFirstSeason(seasonInput({ feed }));
    expect(card.lines.slice(0, 3)).toEqual(['61 Together Days', 'Bond level 20', 'Bo lit a lantern']);
    expect(card.lines).toHaveLength(RECAP_CONFIG.keepsake.maxLines);
    expect(card.lines).toContain('Most played together: Crabs');
    expect(card).toMatchObject({ kind: 'recap.first-season', id: 'first-season', title: 'First Season Together', by: 'raft' });
  });
  it('still has a closing line when nothing else is known', () => {
    expect(composeFirstSeason(seasonInput({ togetherDays: 0, bondLevel: 0 })).lines).toHaveLength(1);
    expect(composeFirstSeason(seasonInput({ togetherDays: 1 })).lines[0]).toBe('1 Together Day');
  });
  it('counts games only since the given time', () => {
    const { lines } = composeFirstSeason(seasonInput({ feed: [item('a')], gamesSince: item('a').at + 1 }));
    expect(lines.join()).not.toContain('Most played');
  });
});
