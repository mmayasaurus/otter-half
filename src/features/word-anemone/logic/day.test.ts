import { describe, expect, it } from 'vitest';
import { RING_SCORE } from '@/kits/word-kit';
import { FLAG, acceptsClaims, catchUp, daysToClose, firstDay, daysToSweep, findsOf, isClosed, summarise, unfound } from './day';
import { closingLine } from './lines';
import { RING, ROBIN, SAM, find } from './fixtures';

describe('the rollover', () => {
  const noon = 1_000_000;
  const keyAt = (ms: number) => (ms >= noon ? '2026-05-02' : '2026-05-01');
  it('closes a ring at the instant the Raft day changes, with three seconds of grace', () => {
    expect(isClosed('2026-05-01', noon - 1, keyAt)).toBe(false);
    expect(isClosed('2026-05-01', noon, keyAt)).toBe(true);
    expect(acceptsClaims('2026-05-01', noon + 2999, keyAt)).toBe(true);
    expect(acceptsClaims('2026-05-01', noon + 3000, keyAt)).toBe(false);
    expect(acceptsClaims('2026-05-02', noon, keyAt)).toBe(true);
  });
});

describe('summarise', () => {
  const finds = [
    find('tank', SAM), find('blanket', ROBIN, { assist: SAM }), find('kentle', ROBIN, { req: false, deep: true }), find('bleak', SAM),
  ];
  const day = summarise({ letters: RING, max: 96, requiredCount: 30, finds, members: [SAM, ROBIN], soundings: true, closedAt: 5, closedBy: SAM });
  it('keeps who found what', () => {
    expect(day.final).toMatchObject({ n: 4, score: 16, pct: 16, rank: 3, members: [SAM, ROBIN], counts: [1, 2], points: [1, 15], soundings: true });
    expect(day.final.words).toEqual([
      ['tank', 0, FLAG.req], ['blanket', 1, FLAG.req | FLAG.bloom | FLAG.assist], ['kentle', 1, FLAG.deep],
    ]);
  });
  it('can be read back', () => {
    const back = findsOf(day.final, RING_SCORE);
    expect(back.map((f) => [f.w, f.by, f.pts, f.req])).toEqual([['tank', SAM, 1, true], ['blanket', ROBIN, 15, true], ['kentle', ROBIN, 5, false]]);
    expect(back[1].assist).toBe(SAM);
  });
  it('works for one otter', () => {
    const solo = summarise({ letters: RING, max: 1, requiredCount: 1, finds: [finds[0]], members: [SAM], soundings: false, closedAt: 5, closedBy: SAM });
    expect(solo.final).toMatchObject({ members: [SAM], counts: [1], rank: 6 });
  });
});

it('unfound lists the longest first', () => {
  expect(unfound(['tank', 'talk', 'blanket', 'table'], new Set(['talk']))).toEqual(['blanket', 'table', 'tank']);
});

it('picks the days to close and to tidy', () => {
  const stored = ['2026-05-20', '2026-05-19', '2026-05-12', '2026-05-02', '2026-04-01'];
  expect(daysToClose('2026-05-20', stored, new Set(['2026-05-19', '2026-05-12']), 30)).toEqual(['2026-05-19', '2026-05-02']);
  const data = { final: { n: 1 } as never };
  expect(daysToSweep('2026-05-20', [{ id: '2026-04-01', data }, { id: '2026-04-02', data: { ...data, swept: true } }, { id: '2026-05-10', data }], 30)).toEqual(['2026-04-01']);
});

it('catchUp tells only what the partner did since I looked', () => {
  const finds = [find('tank', SAM), find('table', ROBIN), find('talk', ROBIN)];
  expect(catchUp(finds, { rank: 1, at: 0 }, ROBIN, 2)).toEqual({ words: 2, rank: 2 });
  expect(catchUp(finds, { rank: 2, at: finds[1].at }, ROBIN, 2)).toEqual({ words: 1, rank: null });
  expect(catchUp(finds, { rank: 2, at: finds[2].at }, ROBIN, 2)).toBeNull();
  expect(catchUp(finds, null, null, 2)).toBeNull();
});

it('closing lines never leave a gap', () => {
  for (let rank = 1; rank <= 7; rank++) {
    for (let d = 10; d < 40; d++) {
      for (const [left, longest, names] of [[0, null, ['Sam']], [1, 'tank', ['Sam', 'Robin']], [9, 'blanket', ['Sam', 'Robin']], [null, null, []]] as const) {
        const line = closingLine({ dayKey: `2026-05-${d}`, rank: rank as 1, left, longest, names, soundings: d % 2 === 0 });
        expect(line).not.toMatch(/[{}]| {2}|undefined|^\W/);
        expect(line.length).toBeGreaterThan(10);
      }
    }
  }
});

it('the archive begins at the first ring, even when the founding day moved past it', () => {
  expect(firstDay('2026-03-10', [])).toBe('2026-03-10');
  expect(firstDay('2026-03-10', ['2026-03-12', '2026-03-09'])).toBe('2026-03-09');
});
