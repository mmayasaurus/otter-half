import { describe, expect, it } from 'vitest';
import { BOTH_NUDGES, CASE_LINES, NUDGES } from '../content/lines';
import { caseLine, debateOf, firstSpeaker, followUpFor, storyOf, storyOfBoth } from './stories';
import { len } from './text';

const partner = { id: 'bo', name: 'Bo' };
const ask = (mine: 'have' | 'havent', theirs: 'have' | 'havent', nudge?: string) => followUpFor({ step: { nudge }, seed: 's', index: 2, mine, theirs, partner });

describe('story nudges', () => {
  it('lets only the listener pin a story', () => {
    expect(ask('havent', 'have', 'Which song?')).toEqual({ text: 'Ask them: Which song?', pin: { owedBy: 'bo' } });
    expect(ask('have', 'havent', 'Which song?')).toEqual({ text: 'Bo gets to ask: Which song?' });
    expect(ask('have', 'have', 'Which song?')).toMatchObject({ pin: {} });
    expect(BOTH_NUDGES).toContain(ask('have', 'have')!.text);
    expect(ask('havent', 'havent', 'Which song?')).toBeUndefined();
  });
  it('picks the same nudge, headline and first speaker on both phones', () => {
    const generic = ask('havent', 'have')!.text.replace('Ask them: ', '');
    expect(NUDGES).toContain(generic);
    expect(ask('have', 'havent')!.text).toBe(`Bo gets to ask: ${generic}`);
    expect(CASE_LINES).toContain(caseLine('s', 1));
    const firsts = Array.from({ length: 40 }, (_, i) => firstSpeaker('s', i, ['ada', 'bo']));
    expect(new Set(firsts)).toEqual(new Set(['ada', 'bo']));
    expect(firsts).toEqual(Array.from({ length: 40 }, (_, i) => firstSpeaker('s', i, ['ada', 'bo'])));
  });
});

describe('the line on the story list', () => {
  it('quotes the statement', () => {
    expect(storyOf('Bo', 'named a bike')).toBe('Bo: "named a bike." The story, please.');
    expect(storyOfBoth('named a bike')).toBe('Both of you: "named a bike." Swap stories.');
    expect(debateOf('bow to a magpie')).toBe('Still up for debate: which of you would bow to a magpie?');
  });
  it('keeps quotes inside quotes readable', () => {
    expect(storyOf('Bo', 'ended a very formal call with "love you"')).toBe('Bo: "ended a very formal call with \'love you\'." The story, please.');
  });
  it('shortens the quote, never the ending, to 120 characters', () => {
    const long = 'a very long thing '.repeat(6).trim();
    for (const [line, end] of [[storyOf('Bartholomew', long), '…." The story, please.'], [storyOfBoth(long), '…." Swap stories.'], [debateOf(long), '…?']] as const) {
      expect(len(line)).toBeLessThanOrEqual(120);
      expect(line.endsWith(end), line).toBe(true);
    }
    expect(len(storyOf('N'.repeat(130), 'x'))).toBeLessThanOrEqual(120);
  });
});
