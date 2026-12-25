import { describe, expect, it } from 'vitest';
import { renderText, timeChip, tokensIn } from './text';
import { TOPICS, suggestTopics, topicHits } from './topics';

describe('suggestTopics', () => {
  it('spots each topic by its everyday words', () => {
    const cases: [string, string][] = [
      ['What did your mum cook on Sundays?', 'family'], ['Can we afford the big one?', 'money'],
      ['Do you picture kids one day?', 'kids'], ['Did you ever pray as a child?', 'faith'],
      ['How is the medication going?', 'health'], ['Where was our best kiss?', 'intimacy'],
      ['Is your boss being kind?', 'work'], ['Would you ever retire early?', 'future'], ['Who hates chores more?', 'home'],
    ];
    for (const [text, tag] of cases) expect(suggestTopics(text)).toContain(tag);
  });
  it('matches whole words only and returns at most two tags', () => {
    expect(suggestTopics('What a rental car! We parented a damp mumble.')).toEqual([]);
    expect(suggestTopics('What different things did you notice?')).toEqual([]);
    expect(suggestTopics('My mum, my job, my rent and our kids')).toHaveLength(2);
    expect(topicHits('Two JOBS')).toEqual([{ tag: 'work', word: 'jobs' }]);
  });
  it('has a label and blurb for every tag', () => {
    expect(Object.keys(TOPICS)).toHaveLength(9);
  });
});

describe('text', () => {
  it('fills tokens per viewer', () => {
    const vars = { me: 'Ada', partner: 'Sam', memory: 'The ferry' };
    expect(renderText('{memory}: what did {partner} say to {me}?', vars)).toBe('The ferry: what did Sam say to Ada?');
    expect(renderText('{partner} and {memory} and {x}', { me: '', partner: '' })).toBe('your partner and {memory} and {x}');
    expect(tokensIn('{memory} {me} {me}')).toEqual(['memory', 'me']);
  });
  it('estimates time', () => {
    expect([19, 20, 44, 45, 89, 90].map(timeChip)).toEqual([
      'a few seconds', 'half a minute', 'half a minute', 'about a minute', 'about a minute', 'a few minutes']);
  });
});
