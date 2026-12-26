import { describe, expect, it } from 'vitest';
import { IDEAS, ideaById } from '../content/ideas';
import { draftFromIdea, filterIdeas, hasIdea } from './ideas';
import { itemInputFromDraft, validateGoal } from './schedule';

const toLink = (m: string, p: string): string => `/f/${m}${p}`;

describe('ideas', () => {
  it('filters by area, low battery and text, together', () => {
    expect(filterIdeas(IDEAS, {})).toHaveLength(120);
    expect(filterIdeas(IDEAS, { area: 'mind' })).toHaveLength(15);
    expect(filterIdeas(IDEAS, { low: true }).every((i) => i.lowEnergy)).toBe(true);
    expect(filterIdeas(IDEAS, { query: '  GLASS of ' }).map((i) => i.id)).toEqual(['body-water']);
    expect(filterIdeas(IDEAS, { query: 'thirst' }).map((i) => i.id)).toEqual(['body-water']);
    expect(filterIdeas(IDEAS, { query: 'glass', area: 'rest' })).toEqual([]);
  });

  it('becomes a goal with everything the idea suggested', () => {
    const idea = ideaById('work-onething')!;
    const input = itemInputFromDraft(draftFromIdea(idea, 'me'), { ownerId: 'a', toLink, defaultIcon: '🐚' });
    expect(input).toMatchObject({
      title: "Pick today's one thing", icon: '📌', tiny: 'Write it on anything nearby', anchor: 'After I sit down to start',
      schedule: { kind: 'weekdays', weekdays: [1, 2, 3, 4, 5], part: 'morning' }, areaId: 'work', share: 'me', mode: 'mine', kind: 'goal',
    });
    expect(itemInputFromDraft(draftFromIdea(ideaById('mind-name')!, 'me'), { ownerId: 'a', toLink, defaultIcon: '🐚' })).toMatchObject({ kind: 'checkin', launch: '/f/pet-checkin/new' });
  });

  it('is valid for every idea at every share level', () => {
    for (const i of IDEAS) for (const share of ['me', 'sky', 'full'] as const) expect(validateGoal(draftFromIdea(i, share), '2027-01-14').ok).toBe(true);
  });

  it('knows an idea that is already a goal', () => {
    expect(hasIdea(['drink a  glass of water'], ideaById('body-water')!)).toBe(true);
    expect(hasIdea(['Drink water'], ideaById('body-water')!)).toBe(false);
  });
});
