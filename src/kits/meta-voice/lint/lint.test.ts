import { afterEach, describe, expect, it } from 'vitest';
import { setDeviceForTests } from '../env';
import { assertCopy } from './assert';
import { COPY_CASES } from './cases';
import { lintCopy } from './lintCopy';
import { lintShape, measure } from './lintShape';
import { lintStrings } from './lintStrings';
import { RULE_HINT, RULE_ORDER, SHAPE_ORDER } from './rules';

afterEach(() => setDeviceForTests({ dev: null }));

describe('lintCopy', () => {
  it('has all 70 reference cases', () => expect(COPY_CASES).toHaveLength(70));
  it.each(COPY_CASES)('%s: %s', (key, text, opts, rules) => {
    expect(lintCopy({ [key]: text }, opts).map((issue) => issue.rule)).toEqual(rules);
  });

  it.each([
    'Sam is waiting for you', "You haven't answered today's question", "Don't lose your Tide Chart",
    'Your otter misses you', 'Last chance to play today', "It's been 3 days since your last visit",
    "Sam hasn't opened your note", 'Only 2 hours left',
  ])('rejects the notification that must not exist: %s', (text) => {
    expect(lintCopy({ x: text }, { nudge: true, names: ['Sam'] })).not.toEqual([]);
  });

  it('reports one issue per rule and key, sorted by key and then rule', () => {
    const issues = lintCopy({
      b: "You haven't played. You forgot to play!! You lost your streak.",
      a: 'Hey guys',
    });
    expect(issues.map((issue) => `${issue.key} ${issue.rule}`)).toEqual(['a gendered', 'b guilt', 'b streak-shame', 'b shouting']);
    expect(issues[1]!.excerpt).toBe("you haven't");
  });

  it('sees through curly quotes, capital placeholders and spacing', () => {
    expect(lintCopy({ a: 'You haven\u2019t  answered' })).toHaveLength(1);
    expect(lintCopy({ a: '{Partner}  forgot' })[0]?.rule).toBe('blame-partner');
  });

  it('matches real names as whole words in exact case only', () => {
    const names = ['Will', 'Sam', 'Sam Lee', 'Zoë'];
    expect(lintCopy({ a: 'Will forgot' }, { names })[0]?.rule).toBe('blame-partner');
    expect(lintCopy({ a: 'Sam Lee is late' }, { names })[0]?.rule).toBe('blame-partner');
    expect(lintCopy({ a: 'Zoë is late' }, { names })[0]?.rule).toBe('blame-partner');
    expect(lintCopy({ a: 'The boat will not be late. Samphire is late.' }, { names })).toEqual([]);
  });

  it('checks both people in a nudge', () => {
    expect(lintCopy({ 'notice.x': '{a} and {b} finished a match.' })).toEqual([]);
    expect(lintCopy({ 'notice.x': '{a} and {b} are aboard.' })[0]?.rule).toBe('blame-partner');
    expect(lintCopy({ 'notice.x': 'A parcel from {a} and {b} for the Cove' })).toEqual([]);
    expect(lintCopy({ 'notice.x': '{sender}: found the bakery' })).toEqual([]);
  });

  it('keeps excerpts short', () => {
    expect(lintCopy({ a: `WOW!! ${'x'.repeat(200)}` })[0]!.excerpt.length).toBeLessThanOrEqual(60);
  });
});

describe('lintShape', () => {
  const rules = (strings: Record<string, string>) => lintShape(strings).map((issue) => issue.rule);

  it.each<[string, string, string[]]>([
    ['notice.partner.x.title', 'x'.repeat(41), ['too-long']],
    ['notice.partner.x.title', 'x'.repeat(40), []],
    ['notice.turn.x.title', 'x'.repeat(33), ['too-long']],
    ['notice.turn.x.body', 'x'.repeat(81), ['too-long']],
    ['notice.app.x.body', 'x'.repeat(100), []],
    ['toast.x.title', 'x'.repeat(29), ['too-long']],
    ['toast.x', 'x'.repeat(60), []],
    ['feed.x', 'x'.repeat(81), ['too-long']],
    ['btn.start', 'x'.repeat(19), ['too-long']],
    ['btn.start.aria', 'x'.repeat(190), []],
    ['tab.x', 'x'.repeat(11), ['too-long']],
    ['btn.x.solo', 'x'.repeat(19), ['too-long']],
    ['lobby.title', 'x'.repeat(37), ['too-long']],
    ['lobby.body', 'x'.repeat(400), []],
    ['a', 'With {partner}.', ['solo-missing']],
    ['notice.partner.x.title', 'For {partner}', []],
    ['a', 'Then {they} left', ['placeholder']],
    ['a', '{n|one}', ['placeholder']],
    ['a', '{n|one|two|three}', ['placeholder']],
    ['a', 'Hello {name', ['placeholder']],
    ['a', 'Hello name}', ['placeholder']],
    ['a', 'Hello {first name}', ['placeholder']],
    ['a', 'Hello {name}, {n} {n|day|days}', []],
    ['calm.x', 'Nice work!', ['calm-tone']],
    ['calm.x', '+5 Shells', ['calm-tone']],
    ['calm.x', 'A wave 🌊', ['calm-tone']],
    ['calm.x', 'Take your TIME', ['calm-tone']],
    ['confirm.x', 'Delete it!', ['calm-tone']],
    ['confirm.x', 'Spend 5 Pearls?', []],
    ['feed.x', 'You left a bottle.', ['stored-pov']],
    ['feed.x', 'You two held paws.', []],
    ['feed.x', 'We played tonight.', ['stored-pov']],
    ['notice.app.x.title', "Today's bottle", ['stored-pov']],
    ['notice.app.x.title', 'Your bottle', []],
    ['empty.feed.body', 'What you do shows up here today.', []],
    ['a', '5 shells', ['glossary']],
    ['a', '5 Shells', []],
    ['a', '{n} {n|pearl|pearls}', ['glossary']],
    ['a', 'Back to the cove', ['glossary']],
    ['a', 'The Cove is quiet', []],
    ['a', 'Enter your Tide Code', ['glossary']],
    ['a', 'Tide code copied.', []],
    ['a', 'Sam is Ashore', ['glossary']],
    ['a', 'All done. Ashore until Friday.', []],
  ])('%s: %s', (key, text, expected) => expect(rules({ [key]: text })).toEqual(expected));

  it('accepts any of the solo siblings', () => {
    expect(rules({ 'a': 'With {partner}', 'a.solo': 'Solo' })).toEqual([]);
    expect(rules({ 'a.1': 'With {partner}', 'a.solo': 'Solo' })).toEqual([]);
    expect(rules({ 'a.1': 'With {partner}', 'a.solo.1': 'Solo' })).toEqual([]);
    expect(rules({ 'a': 'With {partner}', 'a.solo': 'No {partner}' })).toEqual(['solo-missing']);
  });

  it('measures placeholders at their budget', () => {
    expect(measure('{sender} left {n} {n|bottle|bottles} in {game}, {other}')).toBe(
      12 + ' left '.length + 3 + 1 + 7 + ' in '.length + 16 + 2 + 8,
    );
  });
});

describe('lintStrings', () => {
  it('prints key, rule, excerpt and hint', () => {
    expect(lintStrings({ a: 'Hey guys' })).toEqual([`a › gendered › guys › ${RULE_HINT.gendered}`]);
    expect(lintStrings({ a: 'Hello, you two.' })).toEqual([]);
  });
  it('accepts a reasoned exception', () => {
    expect(lintStrings({ a: 'Hey guys' }, { a: { rules: ['gendered'], why: 'A quoted song title.' } })).toEqual([]);
  });
  it('accepts one exception for a group, and only for that group', () => {
    const strings = { 'got.a': '{partner} chirped.', 'got.b': '{partner} cooed.', 'gotten': '{partner} waved.' };
    const why = 'Shown only once there are two aboard.';
    expect(lintStrings(strings, { 'got.*': { rules: ['solo-missing'], why } })).toEqual([expect.stringMatching(/^gotten /)]);
    expect(lintStrings({ 'notice.x': 'You forgot' }, { 'notice.*': { rules: ['guilt'], why } })).toHaveLength(2);
    expect(lintStrings({ x: 'You forgot', 'got.notice': 'You forgot' }, { 'got.*': { rules: ['guilt'], why } })).toHaveLength(2);
  });
  it('rejects exceptions with no reason, no match, or on a hard rule in a nudge', () => {
    expect(lintStrings({ a: 'Hey guys' }, { a: { rules: ['gendered'], why: 'because' } })).toHaveLength(1);
    expect(lintStrings({ a: 'Hey' }, { a: { rules: ['gendered'], why: 'A quoted song title.' } })[0]).toContain('no longer matches');
    const hard = lintStrings({ 'notice.x': 'You forgot' }, { 'notice.x': { rules: ['guilt'], why: 'It is a joke, honest.' } });
    expect(hard).toHaveLength(2);
    expect(hard.join()).toContain('never be waived');
  });
  it('reports values that are not strings', () => {
    expect(lintStrings({ a: (() => 'x') as unknown as string })[0]).toContain('not a string');
  });
  it('has a hint for every rule', () => {
    for (const rule of [...RULE_ORDER, ...SHAPE_ORDER]) expect(RULE_HINT[rule].length).toBeGreaterThan(10);
  });
});

describe('assertCopy', () => {
  const names = ['Sam', 'Alex'];
  it('throws on a composed line that breaks the voice', () => {
    expect(() => assertCopy('notice', 'Alex is waiting for you', names)).toThrow('blame-partner');
    expect(() => assertCopy('notice', 'Your turn!', names)).toThrow('shouting');
    expect(() => assertCopy('feed', 'You left a bottle.', names)).toThrow('stored-pov');
    expect(() => assertCopy('toast', 'x'.repeat(61))).toThrow('too-long');
  });
  it('passes good lines, and a long name does not count against a line', () => {
    assertCopy('notice', 'Sam left you something', names);
    assertCopy('feed', 'Sam left a bottle.', names);
    assertCopy('toast', 'Saved for when Alex surfaces.', names);
    assertCopy('toast', `Saved for when ${'Z'.repeat(50)} surfaces.`, ['Z'.repeat(50)]);
  });
  it('does nothing in production', () => {
    setDeviceForTests({ dev: false });
    expect(() => assertCopy('notice', 'Alex is waiting for you', names)).not.toThrow();
  });
});
