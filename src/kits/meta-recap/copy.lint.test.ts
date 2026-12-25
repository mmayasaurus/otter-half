import { describe, expect, it } from 'vitest';
import { lintStrings } from '@/core/copy';
import { FRESH_QUESTIONS } from './questions';
import { COPY_ALLOW, NOTICES, S, bank, usableBank } from './strings';
import { NUMBER_SOURCES } from './config';

describe('copy', () => {
  it('passes the no-fault lint', () => {
    expect(lintStrings(S, COPY_ALLOW)).toEqual([]);
  });
  it('passes in nudge mode where it can reach a lock screen', () => {
    expect(lintStrings(NOTICES, {}, { nudge: true })).toEqual([]);
  });
  it('asks gently', () => {
    expect(lintStrings(Object.fromEntries(FRESH_QUESTIONS.map((q) => [`question.${q.id}`, q.text])))).toEqual([]);
  });
  it('has the full banks', () => {
    expect(bank('moment.title')).toHaveLength(8);
    expect(bank('moment.both-day')).toHaveLength(6);
    expect(bank('moment.calm')).toHaveLength(6);
    expect(bank('suggest.title')).toHaveLength(6);
    expect(bank('suggest.evergreen')).toHaveLength(6);
    expect(bank('ashore.header')).toHaveLength(6);
    expect(bank('ashore.gift')).toHaveLength(8);
    expect(bank('season.close')).toHaveLength(4);
    for (const cls of ['crate', 'day', 'season-step', 'feature', 'date-idea']) expect(bank(`suggest.${cls}`)).toHaveLength(4);
    for (const { id } of NUMBER_SOURCES) for (const v of ['one', 'past', 'plain']) expect(bank(`number.${id}.${v}`)).toHaveLength(2);
    expect(usableBank('suggest.feature', { title: 'Foam' })).toHaveLength(2);
  });
});
