import { describe, expect, it } from 'vitest';
import { groupAgenda } from './agenda';
import { occ } from './testkit';

const T = '2026-06-12';
describe('groupAgenda', () => {
  const list = [
    occ('running', { day: '2026-06-10', endDay: '2026-06-14' }), occ('picnic', { day: '2026-06-13' }), occ('later', { day: '2026-07-02', endDay: '2026-07-04' }),
  ];
  const groups = groupAgenda(list, [{ key: 'k', day: '2026-06-13', kind: 'date', title: 'Bday', emoji: '🎂' }], T, '2026-08-11', T);
  it('omits empty days and words the near ones', () => {
    expect(groups.map((g) => g.heading)).toEqual(['Today · Fri 12 June', 'Tomorrow · Sat 13 June', 'Thu 2 July']);
  });
  it('lists a plan over several days once: today while it runs, else its first day', () => {
    expect(groups.map((g) => g.occs.map((o) => o.key))).toEqual([['running'], ['picnic'], ['later']]);
    expect(groups[1].marks).toHaveLength(1);
  });
  it('divides months', () => expect(groups.map((g) => g.month)).toEqual([undefined, undefined, 'July']));
  it('keeps a plan that is over by today on its own first day when looking back', () => {
    const back = groupAgenda([occ('old', { day: '2026-06-01', endDay: '2026-06-03' })], [], '2026-05-20', '2026-08-01', T);
    expect(back.map((g) => g.day)).toEqual(['2026-06-01']);
  });
});
