import { describe, expect, it } from 'vitest';
import { bottleToNever, bottleToWhich, cleanBottleText } from './bottle';

const which = (s: string) => cleanBottleText(s, 'which');
const never = (s: string) => cleanBottleText(s, 'never');

describe('cleanBottleText', () => {
  it('takes the stem off a Which Otter? bottle', () => {
    for (const s of ['Which of us would steal the duvet?', 'which of us is most likely to steal the duvet', 'Most likely to steal the duvet.', '…steal the duvet',
      '...  steal   the duvet!!', 'Who would steal the duvet?', 'Which of us would… steal the duvet', 'Steal the duvet']) {
      expect(which(s), s).toBe('steal the duvet');
    }
  });
  it('takes the stem off a Never Have I Otter bottle', () => {
    for (const s of ['Never have I otter sung to a houseplant.', 'never have I ever sung to a houseplant', 'I have never sung to a houseplant', "I've never sung to a houseplant…",
      'I’ve never sung to a houseplant', '…sung to a houseplant']) {
      expect(never(s), s).toBe('sung to a houseplant');
    }
  });
  it('leaves other words, "I" and capitals alone', () => {
    expect(which('whoever would do this')).toBe('whoever would do this');
    expect(never('neverending')).toBe('neverending');
    expect(never('I was once a tree')).toBe('I was once a tree');
    expect(which('DJ a birthday')).toBe('DJ a birthday');
    expect(which('Island-hop all summer')).toBe('island-hop all summer');
  });
  it('comes up empty when there is nothing but a stem', () => {
    for (const s of ['', '   ', '…', 'Which of us would…?', '?!']) expect(which(s), JSON.stringify(s)).toBe('');
  });
  it('cuts at 100 code points', () => {
    expect(Array.from(which('🦦'.repeat(150)))).toHaveLength(100);
  });
  it('turns a stored bottle into a card', () => {
    const c = { id: 'x1', deckId: 'd', authorId: 'ada', text: 'Most likely to steal the duvet?', sealed: true, createdAt: 1 };
    expect(bottleToWhich(c)).toEqual({ id: 'x1', text: 'steal the duvet', depth: 2, heat: 0, category: 'odd' });
    expect(bottleToNever({ ...c, text: 'I have never' }).text).toBe('I have never'); // written elsewhere: something to read, whatever it is
  });
});
