import { describe, expect, it } from 'vitest';
import type { AnswerValue } from '@/kits/us-prompt-kit';
import { fixture } from './fixtures';
import {
  answerWords, cleanTeaser, diffDays, earnsPearl, effectiveMark, excerpt, fill, isDayKey, isKept, keepable, labelOf,
  marksFor, milestoneFor, normDay, normalize, parseClock, pearlDayFor, phaseOf, pickLine, resolveDay, rowPill,
  searchDays, shelfOf, shelve, sideLine, swapState, tidyAnswer, togetherCount, truncate, usedPromptIds,
  labelText, staleNotices, todayState, validateAnswer, widgetState,
} from './logic';
import type { WidgetInput } from './logic';
import { attemptPairId, newDay, notifyKeys, pairIdOf } from './model';
import type { Mark, TideAnswer, TideDay } from './model';

const A = 'mem-a';
const B = 'mem-b';
const H = 3_600_000;
const T0 = Date.UTC(2026, 11, 20, 9, 0, 0);

function day(id: string, promptId = 'fx-004', patch: Partial<TideDay> = {}): TideDay {
  return { ...newDay(id, fixture(promptId)), ...patch };
}
function mark(p: string, at: number, on: string, extra: Partial<Mark> = {}): Mark {
  return { p, at, on, ...extra };
}

describe('pair ids', () => {
  it('joins day and prompt without dots and within the seal kit limit', () => {
    expect(pairIdOf('2026-12-20', 'ds-017')).toBe('2026-12-20_ds-017');
    expect(pairIdOf('2026-12-20', 'cu.01HZX')).toBe('2026-12-20_cu-01HZX');
    const long = pairIdOf('2026-12-20', 'cu.' + 'x'.repeat(60));
    expect(long.length).toBeLessThanOrEqual(38);
    expect(long).toMatch(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/);
    for (const gen of [0, 1, 2, 35]) expect(attemptPairId('2026-12-20', 'cu.' + 'x'.repeat(60), gen)).toMatch(/^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/);
    expect(new Set([0, 1, 2, 3].map((gen) => attemptPairId('2026-12-20', 'ds-001', gen))).size).toBe(4);
    expect(attemptPairId('2026-12-20', 'ds-001', 0)).toBe(pairIdOf('2026-12-20', 'ds-001'));
  });
  it('keeps two long prompt ids apart and two prompts on one day apart', () => {
    expect(pairIdOf('2026-12-20', 'cu.' + 'x'.repeat(60) + 'a')).not.toBe(pairIdOf('2026-12-20', 'cu.' + 'x'.repeat(60) + 'b'));
    expect(pairIdOf('2026-12-20', 'fx-001')).not.toBe(pairIdOf('2026-12-20', 'fx-002'));
  });
});

describe('days', () => {
  it('validates and subtracts day keys', () => {
    expect(isDayKey('2026-12-25')).toBe(true);
    expect(isDayKey('2026-02-30')).toBe(false);
    expect(isDayKey('today')).toBe(false);
    expect(diffDays('2026-12-25', '2026-12-18')).toBe(7);
    expect(diffDays('2027-01-01', '2026-12-31')).toBe(1);
    expect(diffDays('2026-03-29', '2026-03-28')).toBe(1);
  });
  it('fills the gaps of a doc created by an offline mark merge', () => {
    const d = normDay('2026-12-20', { answered: { [A]: mark('fx-004', T0, '2026-12-20') } });
    expect(d.day).toBe('2026-12-20');
    expect(d.passed).toEqual([]);
    expect(d.promptId).toBe('');
    expect(resolveDay(d).promptId).toBe('fx-004');
  });
});

describe('resolveDay', () => {
  it('no marks: the dealt prompt', () => {
    expect(resolveDay(day('2026-12-20'))).toEqual({ promptId: 'fx-004', displaced: [] });
  });
  it('one mark pins its prompt', () => {
    const d = day('2026-12-20', 'fx-004', { answered: { [A]: mark('fx-004', T0, '2026-12-20') } });
    expect(resolveDay(d)).toEqual({ promptId: 'fx-004', displaced: [] });
  });
  it('two marks for the same prompt: nobody displaced', () => {
    const d = day('2026-12-20', 'fx-004', {
      answered: { [A]: mark('fx-004', T0, '2026-12-20'), [B]: mark('fx-004', T0 + H, '2026-12-20') } });
    expect(resolveDay(d).displaced).toEqual([]);
  });
  it('two marks for different prompts: the earlier pins, the later is displaced', () => {
    const d = day('2026-12-20', 'fx-006', {
      answered: { [A]: mark('fx-004', T0, '2026-12-20'), [B]: mark('fx-006', T0 + H, '2026-12-20') } });
    expect(resolveDay(d)).toEqual({ promptId: 'fx-004', displaced: [B] });
  });
  it('equal timestamps: the smaller member id wins', () => {
    const d = day('2026-12-20', 'fx-006', {
      answered: { [B]: mark('fx-006', T0, '2026-12-20'), [A]: mark('fx-004', T0, '2026-12-20') } });
    expect(resolveDay(d)).toEqual({ promptId: 'fx-004', displaced: [B] });
  });
  it('the pin flips when the earlier mark is removed', () => {
    const d = day('2026-12-20', 'fx-004', {
      answered: { [A]: null, [B]: mark('fx-006', T0 + H, '2026-12-20') } });
    expect(resolveDay(d)).toEqual({ promptId: 'fx-006', displaced: [] });
    expect(effectiveMark(d, B)?.p).toBe('fx-006');
    expect(effectiveMark(d, A)).toBeNull();
  });
});

describe('phaseOf', () => {
  const mine = mark('fx-004', T0, '2026-12-20');
  const theirs = mark('fx-004', T0 + H, '2026-12-20');
  it('covers all seven phases', () => {
    expect(phaseOf(day('2026-12-20'), A, B)).toBe('fresh');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [A]: mine } }), A, B)).toBe('mine-only');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [A]: { ...mine, early: true } } }), A, B)).toBe('mine-sent');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [B]: theirs } }), A, B)).toBe('theirs-only');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [B]: { ...theirs, early: true } } }), A, B)).toBe('theirs-sent');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [A]: mine, [B]: theirs } }), A, B)).toBe('ready');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [A]: mine, [B]: theirs }, pairedAt: T0 + H }), A, B)).toBe('ready');
    expect(phaseOf(day('2026-12-20', 'fx-004', {
      answered: { [A]: mine, [B]: theirs }, pairedAt: T0 + H, seen: { [A]: T0 + 2 * H } }), A, B)).toBe('open');
  });
  it('is seen per person', () => {
    const d = day('2026-12-20', 'fx-004', { answered: { [A]: mine, [B]: theirs }, pairedAt: T0 + H, seen: { [A]: T0 + 2 * H } });
    expect(phaseOf(d, B, A)).toBe('ready');
  });
  it('stays ready or open after an answer is taken back', () => {
    const d = day('2026-12-20', 'fx-004', { answered: { [A]: null, [B]: theirs }, pairedAt: T0 + H });
    expect(phaseOf(d, A, B)).toBe('ready');
    expect(phaseOf({ ...d, seen: { [A]: T0 + 3 * H } }, A, B)).toBe('open');
  });
  it('ignores a displaced mark', () => {
    const d = day('2026-12-20', 'fx-006', {
      answered: { [A]: mine, [B]: mark('fx-006', T0 + H, '2026-12-20') } });
    expect(phaseOf(d, A, B)).toBe('mine-only');
    expect(phaseOf(d, B, A)).toBe('theirs-only');
  });
  it('works before the partner has joined', () => {
    expect(phaseOf(day('2026-12-20'), A, null)).toBe('fresh');
    expect(phaseOf(day('2026-12-20', 'fx-004', { answered: { [A]: mine } }), A, null)).toBe('mine-only');
  });
});

describe('shelfOf', () => {
  const today = '2026-12-20';
  const theirs = (on: string) => mark('fx-004', T0, on);
  it('today', () => expect(shelfOf(day(today), A, B, today, false)).toBe('today'));
  it('age 1 and 7 wash ashore, age 8 is driftwood', () => {
    expect(shelfOf(day('2026-12-19'), A, B, today, false)).toBe('ashore');
    expect(shelfOf(day('2026-12-13'), A, B, today, false)).toBe('ashore');
    expect(shelfOf(day('2026-12-12'), A, B, today, false)).toBe('driftwood');
  });
  it('drifted without my mark is driftwood; with my mark it stays ashore', () => {
    expect(shelfOf(day('2026-12-19'), A, B, today, true)).toBe('driftwood');
    const d = day('2026-12-19', 'fx-004', { answered: { [A]: theirs('2026-12-19') } });
    expect(shelfOf(d, A, B, today, true)).toBe('ashore');
  });
  it('a future day is early only when it holds my partner’s answer', () => {
    expect(shelfOf(day('2026-12-21'), A, B, today, false)).toBe('hidden');
    expect(shelfOf(day('2026-12-21', 'fx-004', { answered: { [B]: theirs('2026-12-21') } }), A, B, today, false)).toBe('early');
    expect(shelfOf(day('2026-12-21', 'fx-004', { answered: { [A]: theirs('2026-12-21') } }), A, B, today, false)).toBe('hidden');
  });
  it('ready at any age, history once opened', () => {
    const both = { [A]: theirs('2026-11-01'), [B]: theirs('2026-11-01') };
    expect(shelfOf(day('2026-11-01', 'fx-004', { answered: both }), A, B, today, false)).toBe('ready');
    expect(shelfOf(day('2026-11-01', 'fx-004', { answered: both, pairedAt: T0, seen: { [A]: T0 } }), A, B, today, false)).toBe('history');
  });
  it('shelve groups newest first and skips days nobody dealt', () => {
    const days = [
      day('2026-12-01'), day('2026-12-19', 'fx-001'), day(today, 'fx-002'), day('2026-12-18', 'fx-003'),
      day('2026-11-30', 'fx-005', { answered: { [A]: theirs('2026-11-30') } }),
      normDay('2026-12-17', {}),
    ];
    const s = shelve(days, A, B, today, new Set(['2026-12-18']));
    expect(s.today?.day).toBe(today);
    expect(s.ashore.map((d) => d.day)).toEqual(['2026-12-19']);
    expect(s.driftOpen.map((d) => d.day)).toEqual(['2026-12-18', '2026-12-01']);
    expect(s.driftTucked.map((d) => d.day)).toEqual(['2026-11-30']);
  });
  it('names a row by what is there', () => {
    expect(rowPill('fresh')).toBe('new');
    expect(rowPill('mine-only')).toBe('mine');
    expect(rowPill('mine-sent')).toBe('sent');
    expect(rowPill('theirs-only')).toBe('theirs');
    expect(rowPill('theirs-sent')).toBe('theirs');
  });
});

describe('swapState', () => {
  it('allows a swap only online, unanswered, under the limit, on today or the shore', () => {
    const d = day('2026-12-20');
    expect(swapState(d, { online: true, shelf: 'today' })).toBe('ok');
    expect(swapState(d, { online: true, shelf: 'ashore' })).toBe('ok');
    expect(swapState(d, { online: false, shelf: 'today' })).toBe('offline');
    expect(swapState(d, { online: true, shelf: 'driftwood' })).toBe('no');
    expect(swapState({ ...d, passed: ['a', 'b', 'c'] }, { online: true, shelf: 'today' })).toBe('limit');
    expect(swapState({ ...d, answered: { [B]: mark('fx-004', T0, '2026-12-20') } }, { online: true, shelf: 'today' })).toBe('no');
    expect(swapState({ ...d, source: 'custom' }, { online: true, shelf: 'today' })).toBe('no');
  });
  it('collects every prompt id ever on the table', () => {
    const used = usedPromptIds([
      day('2026-12-19', 'fx-001', { passed: ['fx-002'] }),
      day('2026-12-20', 'fx-003', { answered: { [A]: mark('fx-005', T0, '2026-12-20') } }),
    ]);
    expect([...used].sort()).toEqual(['fx-001', 'fx-002', 'fx-003', 'fx-005']);
  });
});

describe('earnsPearl and the pearl day', () => {
  it('never claims a pearl day on Swim, so another question that day still can', () => {
    const answered = { [A]: mark('fx-010', T0, '2026-12-20'), [B]: mark('fx-010', T0 + 1, '2026-12-20') };
    expect(pearlDayFor(day('2026-12-20', 'fx-010', { answered }), [])).toBeNull();
  });
  it('same day key earns it however far apart', () => {
    expect(earnsPearl({ at: T0, on: '2026-12-20' }, { at: T0 + 14 * H, on: '2026-12-20' })).toBe(true);
  });
  it('11 h 59 min apart across midnight earns it; 12 h 1 min apart on different days does not', () => {
    const late = Date.UTC(2026, 11, 20, 23, 30);
    expect(earnsPearl({ at: late, on: '2026-12-20' }, { at: late + 12 * H - 60_000, on: '2026-12-21' })).toBe(true);
    expect(earnsPearl({ at: late, on: '2026-12-20' }, { at: late + 12 * H + 60_000, on: '2026-12-21' })).toBe(false);
  });
  it('covers partners in different time zones answering the same evening', () => {
    // 21:00 in Lisbon on the 20th and 08:00 in Auckland on the 21st are one hour apart.
    const lisbon = Date.UTC(2026, 11, 20, 21, 0);
    expect(earnsPearl({ at: lisbon, on: '2026-12-20' }, { at: lisbon - H, on: '2026-12-21' })).toBe(true);
  });
  it('gives one pearl day when a backlog is cleared in one sitting', () => {
    const on = '2026-12-20';
    const both = (first: string) => ({ [A]: mark('fx-004', T0 - 30 * H, first), [B]: mark('fx-004', T0, on) });
    const d1 = day('2026-12-18', 'fx-004', { answered: { [A]: mark('fx-004', T0 - 2 * H, on), [B]: mark('fx-004', T0, on) } });
    const d2 = day('2026-12-19', 'fx-004', { answered: { [A]: mark('fx-004', T0 - H, on), [B]: mark('fx-004', T0, on) } });
    const d3 = day('2026-12-17', 'fx-004', { answered: both('2026-12-17') });
    expect(pearlDayFor(d1, [d1, d2, d3])).toBe(on);
    const d1p = { ...d1, pairedAt: T0, pearlDay: on };
    expect(pearlDayFor(d2, [d1p, d2, d3])).toBeNull();
    expect(pearlDayFor(d3, [d1p, d2, d3])).toBeNull();
    expect(marksFor(d1).map((m) => m.at)).toEqual([T0 - 2 * H, T0]);
  });
  it('needs two effective marks', () => {
    expect(pearlDayFor(day('2026-12-20', 'fx-004', { answered: { [A]: mark('fx-004', T0, '2026-12-20') } }), [])).toBeNull();
  });
});

describe('counts and milestones', () => {
  it('counts paired days only, so it can never double count', () => {
    expect(togetherCount([day('a'), day('b', 'fx-004', { pairedAt: 1 }), day('c', 'fx-004', { pairedAt: 2 })])).toBe(2);
  });
  it('knows the milestone list', () => {
    expect(milestoneFor(10)).toBe(10);
    expect(milestoneFor(365)).toBe(365);
    expect(milestoneFor(11)).toBeNull();
    expect(milestoneFor(0)).toBeNull();
  });
  it('a day is kept when any star is present', () => {
    expect(isKept(day('a'))).toBe(false);
    expect(isKept(day('a', 'fx-004', { starred: { [A]: null, [B]: true } }))).toBe(true);
  });
});

describe('cleanTeaser', () => {
  it('accepts one word, emoji and a little punctuation', () => {
    expect(cleanTeaser(' pancakes ')).toEqual({ ok: true, teaser: 'pancakes' });
    expect(cleanTeaser('yes!')).toEqual({ ok: true, teaser: 'yes!' });
    expect(cleanTeaser("don't")).toEqual({ ok: true, teaser: "don't" });
    expect(cleanTeaser('café-ish?')).toEqual({ ok: true, teaser: 'café-ish?' });
    expect(cleanTeaser('🥞')).toEqual({ ok: true, teaser: '🥞' });
  });
  it('treats empty as no teaser', () => {
    expect(cleanTeaser('')).toEqual({ ok: true, teaser: undefined });
    expect(cleanTeaser('   ')).toEqual({ ok: true, teaser: undefined });
    expect(cleanTeaser(null)).toEqual({ ok: true, teaser: undefined });
  });
  it('rejects two words, more than 16 characters and other symbols', () => {
    expect(cleanTeaser('two words').ok).toBe(false);
    expect(cleanTeaser('a'.repeat(17)).ok).toBe(false);
    expect(cleanTeaser('a'.repeat(16)).ok).toBe(true);
    expect(cleanTeaser('<b>').ok).toBe(false);
    expect(cleanTeaser('a,b').ok).toBe(false);
  });
});

describe('validateAnswer', () => {
  const text = fixture('fx-004');
  const finish = fixture('fx-005');
  const pick = fixture('fx-002');
  const tot = fixture('fx-001');
  const slider = fixture('fx-007');
  const emoji = fixture('fx-003');
  it('accepts a one-word or one-emoji answer and rejects an empty one', () => {
    expect(validateAnswer(text, { form: 'text', text: 'Soup' })).toBeNull();
    expect(validateAnswer(text, { form: 'text', text: '   \n ' })).toBe('empty');
    expect(validateAnswer(text, undefined)).toBe('empty');
    expect(validateAnswer(emoji, { form: 'emoji', emoji: ['🌧️'] })).toBeNull();
    expect(validateAnswer(emoji, { form: 'emoji', emoji: [] })).toBe('empty');
    expect(validateAnswer(emoji, { form: 'emoji', emoji: ['🌧️', '☕', '🙂', '🎉'] })).toBe('empty');
  });
  it('enforces the length limits', () => {
    expect(validateAnswer(text, { form: 'text', text: 'x'.repeat(1000) })).toBeNull();
    expect(validateAnswer(text, { form: 'text', text: 'x'.repeat(1001) })).toBe('too-long');
    expect(validateAnswer(finish, { form: 'finish', text: 'x'.repeat(200) })).toBeNull();
    expect(validateAnswer(finish, { form: 'finish', text: 'x'.repeat(201) })).toBe('too-long');
    expect(validateAnswer(pick, { form: 'pick-one', pick: 1, note: 'x'.repeat(281) })).toBe('note-too-long');
  });
  it('needs an in-range choice', () => {
    expect(validateAnswer(pick, { form: 'pick-one', pick: 3 })).toBeNull();
    expect(validateAnswer(pick, { form: 'pick-one', pick: 4 })).toBe('empty');
    expect(validateAnswer(pick, { form: 'pick-one', pick: -1 })).toBe('empty');
    expect(validateAnswer(tot, { form: 'this-or-that', pick: 1 })).toBeNull();
    expect(validateAnswer(tot, { form: 'this-or-that', pick: 2 } as unknown as AnswerValue)).toBe('empty');
  });
  it('needs a touched slider with an integer 0 to 100', () => {
    expect(validateAnswer(slider, undefined)).toBe('empty');
    expect(validateAnswer(slider, { form: 'slider', at: 0 })).toBeNull();
    expect(validateAnswer(slider, { form: 'slider', at: 100 })).toBeNull();
    expect(validateAnswer(slider, { form: 'slider', at: 101 })).toBe('empty');
    expect(validateAnswer(slider, { form: 'slider', at: 12.5 })).toBe('empty');
  });
  it('rejects a value of another form (a stale draft after a swap)', () => {
    expect(validateAnswer(slider, { form: 'text', text: 'hello' })).toBe('wrong-form');
  });
  it('tidies text but keeps inner line breaks', () => {
    expect(tidyAnswer({ form: 'text', text: '  one\n\ntwo  ' })).toEqual({ form: 'text', text: 'one\n\ntwo' });
    expect(tidyAnswer({ form: 'pick-one', pick: 2, note: '  ' })).toEqual({ form: 'pick-one', pick: 2 });
    expect(tidyAnswer({ form: 'pick-one', pick: 2, note: ' why not ' })).toEqual({ form: 'pick-one', pick: 2, note: 'why not' });
  });
});

describe('labelOf', () => {
  it('names the chosen option', () => {
    expect(labelOf(fixture('fx-002'), { form: 'pick-one', pick: 0 })).toBe('Something salty');
    expect(labelOf(fixture('fx-001'), { form: 'this-or-that', pick: 1 })).toBe('Night walk');
  });
  it('describes a slider at 0, 50 and 100', () => {
    const s = fixture('fx-007');
    expect(labelOf(s, { form: 'slider', at: 0 })).toBe("0 / 100, toward 'Running on fumes'");
    expect(labelOf(s, { form: 'slider', at: 50 })).toBe('right in the middle');
    expect(labelOf(s, { form: 'slider', at: 100 })).toBe("100 / 100, toward 'Fully charged'");
  });
  it('joins emoji and is empty for text forms', () => {
    expect(labelOf(fixture('fx-003'), { form: 'emoji', emoji: ['🌧️', '☕'] })).toBe('🌧️ ☕');
    expect(labelOf(fixture('fx-004'), { form: 'text', text: 'hello' })).toBe('');
    expect(labelOf(fixture('fx-004'), null)).toBe('');
  });
});

describe('answer lines', () => {
  const names = { me: 'Robin', partner: 'Sam' };
  const textA: TideAnswer = { v: 1, promptId: 'fx-004', form: 'text', value: { form: 'text', text: 'The Long Tuesday' }, label: '' };
  const pickA: TideAnswer = { v: 1, promptId: 'fx-002', form: 'pick-one', value: { form: 'pick-one', pick: 0, note: 'crisps forever' }, label: 'Something salty' };
  const inPerson: TideAnswer = { v: 1, promptId: 'fx-004', form: 'in-person', value: null, label: '' };
  it('gives one line per side', () => {
    expect(sideLine(textA, names)).toBe('The Long Tuesday');
    expect(sideLine(pickA, names)).toBe('Something salty');
    expect(sideLine(inPerson, names)).toBe('Saved for in person');
    expect(sideLine({ ...textA, value: { form: 'text', text: 'x'.repeat(300) } }, names).length).toBe(140);
    expect(truncate('a  b\n c', 10)).toBe('a b c');
  });
  it('cuts a question between words, and one endless word where it must', () => {
    expect(excerpt('Sunrise or sunset?', 60)).toBe('Sunrise or sunset?');
    expect(excerpt("What's one small thing you'd do over from today, just for fun?", 56)).toBe("What's one small thing you'd do over from today, just…");
    expect(excerpt('one two three', 8)).toBe('one two…');
    expect(excerpt('x'.repeat(80), 60)).toHaveLength(60);
  });
  it('collects every word for search', () => {
    expect(answerWords(pickA, names)).toBe('Something salty crisps forever');
    expect(answerWords(null, names)).toBe('');
  });
  it('fills the names of a label from its author’s side, and never touches typed words', () => {
    const boat: TideAnswer = { ...pickA, value: { form: 'pick-one', pick: 3, note: 'like {partner} says' }, label: 'After {partner}' };
    expect(sideLine(boat, names)).toBe('After Sam');
    expect(sideLine(boat, { me: 'Sam', partner: 'Robin' })).toBe('After Robin');
    expect(answerWords(boat, names)).toBe('After Sam like {partner} says');
    expect(sideLine({ ...textA, value: { form: 'text', text: '{partner}!' } }, names)).toBe('{partner}!');
  });
  it('leaves no token in any label of the shipped daily deck', async () => {
    const { listPacks, listPrompts, prepare } = await import('@/kits/us-prompt-kit');
    await prepare(['daily']);
    let withToken = 0;
    for (const p of listPacks('daily').flatMap((pack) => listPrompts(pack.id))) {
      const labels = [...(p.options ?? []), p.slider?.left ?? '', p.slider?.right ?? ''];
      for (const l of labels) {
        if (/\{\w+\}/.test(l)) withToken++;
        expect(labelText(l, names), p.id).not.toMatch(/\{\w+\}/);
      }
    }
    expect(withToken).toBeGreaterThan(0);
  }, 60_000);                                        // loads the whole prompt kit
  it('keeps only Splash and Wade pairs with two written answers', () => {
    expect(keepable(day('a', 'fx-004'), textA, textA)).toBe(true);
    expect(keepable(day('a', 'fx-010'), textA, textA)).toBe(false);
    expect(keepable(day('a', 'fx-004'), textA, inPerson)).toBe(false);
    expect(keepable(day('a', 'fx-004'), textA, undefined)).toBe(false);
  });
});

describe('searchDays', () => {
  const rows = [
    { id: 1, hay: 'If this week were a film, what would it be called? 20 December 2026 December' },
    { id: 2, hay: 'What smell takes you straight back? Café on the corner 3 March 2026 March' },
  ];
  const hay = (r: { hay: string }) => r.hay;
  it('returns everything for fewer than 2 characters', () => {
    expect(searchDays(rows, ' f ', hay)).toHaveLength(2);
  });
  it('matches every term as a substring, ignoring case and accents', () => {
    expect(searchDays(rows, 'FILM week', hay).map((r) => r.id)).toEqual([1]);
    expect(searchDays(rows, 'cafe', hay).map((r) => r.id)).toEqual([2]);
    expect(searchDays(rows, 'march smell', hay).map((r) => r.id)).toEqual([2]);
    expect(searchDays(rows, 'film march', hay)).toEqual([]);
    expect(normalize('Crème Brûlée')).toBe('creme brulee');
  });
});

describe('rotating lines', () => {
  it('is stable for a seed and spreads over the list', () => {
    const lines = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
    expect(pickLine('2026-12-20:wait', lines)).toBe(pickLine('2026-12-20:wait', lines));
    const seen = new Set<string>();
    for (let i = 1; i <= 28; i++) seen.add(pickLine(`2026-12-${String(i).padStart(2, '0')}:wait`, lines));
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
  it('fills names', () => {
    expect(fill('Saved for when {name} surfaces.', { name: 'Sam' })).toBe('Saved for when Sam surfaces.');
    expect(fill('{other} stays', { name: 'Sam' })).toBe('{other} stays');
  });
});

describe('widgetState', () => {
  const today = '2026-12-20';
  const base: WidgetInput = {
    days: [], me: A, partner: B, partnerName: 'Sam', today, minutesNow: 10 * 60, deliverAt: null, invite: true,
  };
  const mine = mark('fx-004', T0, today);
  const theirs = mark('fx-004', T0 + H, today);
  it('ready beats everything and links to that day', () => {
    const old = day('2026-12-10', 'fx-001', { answered: { [A]: mark('fx-001', T0, today), [B]: mark('fx-001', T0, today) } });
    const w = widgetState({ ...base, days: [old, day(today, 'fx-004', { answered: { [B]: theirs } })] });
    expect(w).toMatchObject({ kind: 'ready', text: 'Two clamshells ready to open', dayId: '2026-12-10', accent: true });
  });
  it('says the partner left an answer today', () => {
    const w = widgetState({ ...base, days: [day(today, 'fx-004', { answered: { [B]: theirs } })] });
    expect(w).toMatchObject({ kind: 'theirs', text: "Sam left an answer in today's clamshell" });
    expect(widgetState({ ...base, days: [day(today, 'fx-004', { answered: { [B]: { ...theirs, early: true } } })] }).kind).toBe('theirs');
  });
  it('says mine is tucked in', () => {
    expect(widgetState({ ...base, days: [day(today, 'fx-004', { answered: { [A]: mine } })] }).text).toBe('Yours is tucked in');
    expect(widgetState({ ...base, days: [day(today, 'fx-004', { answered: { [A]: { ...mine, early: true } } })] }).kind).toBe('mine');
  });
  it('says opened today with the lifetime count', () => {
    const d = day(today, 'fx-004', { answered: { [A]: mine, [B]: theirs }, pairedAt: T0 + H, seen: { [A]: T0 + H } });
    expect(widgetState({ ...base, days: [d] })).toMatchObject({ kind: 'opened', text: 'Opened today', sub: '1 answered together', count: 1 });
  });
  it('invites from the delivery time onward, quoting the question when it is dealt', () => {
    expect(widgetState(base)).toMatchObject({ kind: 'invite', text: 'A new question washed up', sub: undefined });
    const w = widgetState({ ...base, days: [day(today)], deliverAt: '09:30' });
    expect(w).toMatchObject({ kind: 'invite', sub: 'If this week were a film, what would it be called?' });
  });
  it('never quotes a Swim question', () => {
    expect(widgetState({ ...base, days: [day(today, 'fx-010')] }).sub).toBeUndefined();
  });
  it('before the delivery time it only says when', () => {
    const w = widgetState({ ...base, days: [day(today)], deliverAt: '18:00' });
    expect(w).toMatchObject({ kind: 'idle', text: 'Tide Question', sub: 'Next one around 18:00' });
    expect(widgetState({ ...base, deliverAt: '10:00' }).kind).toBe('invite');
  });
  it('respects the invitation switch', () => {
    expect(widgetState({ ...base, invite: false })).toMatchObject({ kind: 'idle', text: 'Tide Question' });
  });
  it('ignores a day doc that has no question yet', () => {
    expect(widgetState({ ...base, days: [normDay(today, {})] }).kind).toBe('invite');
  });
  it('reads clock strings', () => {
    expect(parseClock('07:30')).toBe(450);
    expect(parseClock('24:00')).toBeNull();
    expect(parseClock(null)).toBeNull();
  });
});

describe('todayState', () => {
  const at = { me: A, partner: B, today: '2026-12-20', minutesNow: 600, deliverAt: null, invite: true };
  const mark = (over: Partial<Mark> = {}): Mark => ({ p: 'fx-004', at: 1, on: '2026-12-20', ...over });
  const d = (answered: TideDay['answered'], over: Partial<TideDay> = {}): TideDay => ({ ...newDay('2026-12-20', fixture('fx-004')), answered, ...over });
  it('is open until I answer, saved while only mine is in, done once both are', () => {
    expect(todayState({ ...at, days: [] })).toBe('open');
    expect(todayState({ ...at, days: [d({})] })).toBe('open');
    expect(todayState({ ...at, days: [d({ [B]: mark() })] })).toBe('open');
    expect(todayState({ ...at, days: [d({ [A]: mark() })] })).toBe('saved-for-partner');
    expect(todayState({ ...at, days: [d({ [A]: mark(), [B]: mark({ at: 2 }) })] })).toBe('done');
    expect(todayState({ ...at, days: [d({ [B]: mark() }, { pairedAt: 3, seen: { [A]: 4 } })] })).toBe('done');
  });
  it('invites from my delivery time on, and not at all with the invitation off', () => {
    expect(todayState({ ...at, days: [], deliverAt: '18:00' })).toBeNull();
    expect(todayState({ ...at, days: [], deliverAt: '09:30' })).toBe('open');
    expect(todayState({ ...at, days: [], invite: false })).toBeNull();
    expect(todayState({ ...at, days: [d({ [B]: mark() })], invite: false })).toBe('open');
  });
});

describe('staleNotices', () => {
  const DAY = '2026-12-20';
  const mark: Mark = { p: 'fx-004', at: 1, on: DAY };
  const map = (over: Partial<TideDay>) => new Map([[DAY, { ...newDay(DAY, fixture('fx-004')), ...over }]]);
  const keys = [notifyKeys.in(DAY, B), notifyKeys.ahead(DAY, B), notifyKeys.ready(DAY)];
  it('"add yours" stands until mine is in, however late it arrived', () => {
    expect(staleNotices(keys, map({ answered: { [B]: mark } }), A)).toEqual([]);
    expect(staleNotices(keys, map({ answered: { [A]: mark, [B]: { ...mark, at: 0 } } }), A)).toEqual(keys.slice(0, 2));
  });
  it('"ready to open" stands until I have looked', () => {
    expect(staleNotices(keys, map({ pairedAt: 5 }), A)).toEqual(keys.slice(0, 2));
    expect(staleNotices(keys, map({ pairedAt: 5, seen: { [A]: 6 } }), A)).toEqual(keys);
  });
  it('leaves other items and unknown days alone', () => {
    expect(staleNotices([undefined, 'us-jar:in:x', notifyKeys.in('2026-01-01', B)], map({ pairedAt: 5 }), A)).toEqual([]);
  });
});
