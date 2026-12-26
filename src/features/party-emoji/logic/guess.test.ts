import { describe, expect, it } from 'vitest';
import { board, content, hit, same, shapeOf, squash, stem, warmWords, words } from './guess';

const yes = (answer: string, guesses: string[], alts?: string[]) => guesses.forEach((g) =>
  it(`${answer} <- ${g}`, () => expect(hit(g, answer, alts)).toBe(true)));
const no = (answer: string, guesses: string[], alts?: string[]) => guesses.forEach((g) =>
  it(`${answer} </- ${g}`, () => expect(hit(g, answer, alts)).toBe(false)));

describe('hit: the table of the spec', () => {
  yes('walking the dog', ['walk the dog', 'Dog walking!', 'walkingthedog']);
  no('walking the dog', ['wash the dog', 'talk the dog']);
  yes('breakfast in bed', ['brekfast in bed', 'breakfast in the bed']);
  no('breakfast in bed', ['breakfast', 'lunch in bed', 'in the']);
  yes('baking a cake', ['bake cake']);
  no('baking a cake', ['make a cake']);
  no('burning the toast', ['burnt toast']);
  yes('burning the toast', ['burnt toast'], ['burnt toast']);
  yes('movie marathon', ['movie marathons', 'big movie marathon']);
  no('movie marathon', ['the long big movie marathon']);
  yes('the calm before the storm', ['calm before storm', 'the storm before the calm']);
  yes('a day at the beach', ['beach day']);
  yes('hide-and-seek', ['hide and seek']);
  no('on the phone', ['phone box', 'on the fone']);
  yes('snowball fight', ['snow ball fight', 'snowball fights']);
});

describe('hit: spelling and scripts', () => {
  yes('crème brûlée night', ['creme brulee night', 'CREME BRULEE NIGHT']);
  yes("the cat's pyjamas", ['the cats pyjamas', 'the cat’s pyjamas']);
  yes('on and on', ['on and on', 'and on on']);
  yes('большая волна', ['Большая волна']);
  yes('three wishes', ['3 wishes']);
  no('walking the dog', ['', '   ', '?!', '🐕🚶']);
  no('on and on', ['on']);
});

describe('board: the table of the spec', () => {
  const cases: [string, string[], string[], boolean][] = [
    ['breakfast in bed', ['lunch in bed'], ['bed'], false],
    ['breakfast in bed', ['breakfast on the sofa', 'lunch in bed'], ['breakfast', 'bed'], true],
    ['the calm before the storm', ['quiet storm'], ['storm'], false],
    ['walking the dog', ['a cat walk'], ['walking'], false],
    ['movie marathon', ['the long big movie marathon'], ['movie'], false],
    ['on the phone', ['phone box'], [], false],
  ];
  it.each(cases)('%s <- %j', (answer, guesses, found, full) => {
    const b = board(answer, guesses);
    expect(b.words.filter((w) => w.found).map((w) => w.text)).toEqual(found);
    expect(b.full).toBe(full);
  });
  it('hides every word when all of them are little', () => {
    expect(board('on and on', []).words.every((w) => w.hidden)).toBe(true);
    expect(board('on and on', []).full).toBe(false);
  });
  it('never calls an empty phrase complete', () => expect(board('', ['x']).full).toBe(false));
});

describe('words', () => {
  it('splits on hyphens and drops symbols', () => expect(words('Hide-and-seek, 🎉 OK?')).toEqual(['hide', 'and', 'seek', 'ok']));
  it('keeps the little words when there is nothing else', () => {
    expect(content('walking the dog')).toEqual(['walking', 'dog']);
    expect(content('in the')).toEqual(['in', 'the']);
    expect(squash('?!')).toBe('');
  });
  it('stems', () => {
    expect(['walking', 'baking', 'running', 'cried', 'agreed', 'boxes', 'glass', 'dogs', 'cake', 'puppy', 'bed'].map(stem))
      .toEqual(['walk', 'bak', 'run', 'cri', 'agreed', 'box', 'glas', 'dog', 'cak', 'puppi', 'bed']);
    expect(same('hopping', 'hopped')).toBe(true);
  });
  it('tells which typed words were in there', () => {
    expect(warmWords('breakfast in bed', 'Lunch in Bed')).toEqual(['Bed']);
    expect(warmWords('on the phone', 'phone box')).toEqual([]);
  });
});

describe('shapeOf', () => {
  it('prints little words and counts the others without apostrophes', () => {
    expect(shapeOf('stealing the blankets')).toEqual([{ n: 8 }, { w: 'the' }, { n: 8 }]);
    expect(shapeOf("the cat's nap")).toEqual([{ w: 'the' }, { n: 4 }, { n: 3 }]);
    expect(shapeOf('on and on')).toEqual([{ n: 2 }, { n: 3 }, { n: 2 }]);
    expect(shapeOf('hide-and-seek')).toEqual([{ n: 4 }, { w: 'and' }, { n: 4 }]);
  });
});
