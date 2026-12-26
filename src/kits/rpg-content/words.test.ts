import { describe, expect, it } from 'vitest';
import { TEXT_LIMIT, lintText, textLength, type TextKind } from './testing';

const CASES: [rule: string, bad: string, good: string, kind?: TextKind][] = [
  ['text.length', 'x'.repeat(61), 'x'.repeat(60), 'card'],
  ['text.placeholder', '{who} pulls.', '{a} and {b} pull.'],
  ['text.form', 'Two  spaces.', 'One space.'],
  ['text.form', 'Trailing ', 'Not trailing'],
  ['text.form', 'A favourite colour.', 'A favorite color.'],
  ['text.form', "Nan's Mitt", 'Good Mitt', 'item'],
  ['text.form', 'Good Mitt \u{1F9E4}', 'Good Mitt', 'item'],
  ['tone.harm', 'It Attacks!', 'The Deadline is Tuesday, says the Diet.'],
  ['tone.harm', 'dead', 'Deadline'],
  ['tone.pressure', 'You should go.', 'The shoulder is warm.'],
  ['tone.pressure', 'I am waiting on you', 'Waiting on the tide'],
  ['tone.role', 'Please carry on.', 'A hostel for ghosts.'],
  ['tone.role', 'It hid behind a post.', 'Settle a Left-Behind.'],
  ['tone.partner-terms', 'Your wife', 'The midwifery of rope'],
  ['tone.pronoun', 'It is hers.', 'There is a sheer drop here.'],
  ['text.form', 'It is *a* coil.', 'It is a coil.'],
  ['tone.retired', 'Welcome to the Holt.', 'The float bobs.'],
  ['tone.retired', 'The Holt is that way.', 'The holt is that way.'],
  ['tone.retired', 'The Echo comes back.', 'The echo comes back.'],
  ['tone.retired', 'Your Echo waves.', 'Your echo waves.'],
  ['tone.names', 'A small creeper', 'It mumbles in its sleep.'],
  ['tone.assume', 'What do your kids think?', 'What do your knees think?', 'prompt'],
];

describe('lintText', () => {
  it.each(CASES)('%s: %s', (rule, bad, good, kind) => {
    expect(lintText(bad, kind)).toContain(rule);
    expect(lintText(good, kind)).not.toContain(rule);
  });
  it('counts a hero placeholder as the longest name', () => {
    expect(textLength('{a} waves')).toBe(textLength('{partner} waves'));
    expect(textLength('{a} waves')).toBeGreaterThan('{a} waves'.length);
    expect(textLength('{n} knots')).toBe(9);
  });
  it('allows {me} and {partner} only where one person reads it', () => {
    for (const kind of ['button', 'toast', 'card'] as const) expect(lintText('{partner} waves', kind)).toEqual([]);
    for (const kind of ['line', 'desc', 'prompt'] as const) expect(lintText('{partner} waves', kind)).toEqual(['text.placeholder']);
  });
  it('allows {hero} and {star} only where asked', () => {
    expect(lintText('{hero} looks up.')).toEqual(['text.placeholder']);
    expect(lintText('{hero} looks up.', 'line', ['hero'])).toEqual([]);
  });
  it('asks prompts, and only prompts, not to assume a life', () => {
    expect(lintText('The wedding was damp.')).toEqual([]);
    expect(lintText('How was the wedding?', 'prompt')).toEqual(['tone.assume']);
  });
  it('has a limit for every kind', () => {
    for (const [kind, max] of Object.entries(TEXT_LIMIT)) {
      expect(lintText('x'.repeat(max), kind as TextKind)).toEqual([]);
      expect(lintText('x'.repeat(max + 1), kind as TextKind)).toEqual(['text.length']);
    }
  });
});
