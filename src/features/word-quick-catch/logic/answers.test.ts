import { describe, expect, it } from 'vitest';
import { allLetter, clean, fitNet, fold, lead, onLetter, present, relation, squash, tidy } from './answers';

const no = () => false;

describe('tidy', () => {
  it('trims, joins spaces and keeps case and accents', () => {
    expect(tidy('  the   Big bang ')).toBe('the Big bang');
    expect(tidy(' Éclair\n')).toBe('Éclair');
    expect(tidy('   ')).toBe('');
  });
  it('cuts to 40 without breaking a character', () => {
    expect(tidy('b'.repeat(60))).toHaveLength(40);
    expect(tidy(`${'b'.repeat(39)}🎉`)).toBe('b'.repeat(39));
  });
});

describe('the letter', () => {
  it.each([
    ['the Big bang', 'b', true], ['The Hague', 't', false], ['The Hague', 'h', true], ['An', 'a', true], ['A', 'a', true],
    ['Éclair', 'e', true], ["'Bob's'", 'b', true], ['7 seas', 's', false], ['Ping-pong', 'p', true],
    ['Bed and breakfast', 'b', true], ['Øresund', 'o', true], ['🎉', 'p', false], ['Привет', 'p', false], ['', 'b', false],
  ])('%s on %s: %s', (text, letter, expected) => {
    expect(onLetter(text, letter)).toBe(expected);
    expect(present(text, letter)).toBe(expected);
  });
  it('maps the letters that do not take apart', () => {
    expect(clean('Æble Œuf Øl Łódź Đ ß')).toBe('aeble oeuf ol lodz d ss');
    expect(lead('The ß')).toBe('s');
  });
  it.each([
    ['the Big bang', 'b', true], ['Ping-pong', 'p', true], ['Bed and breakfast', 'b', false], ['Butter', 'b', false],
    ['Big & bold', 'b', false], ['Bubble – bath', 'b', true], ['Big bad 7', 'b', false],
  ])('all on the letter, %s on %s: %s', (text, letter, expected) => expect(allLetter(text, letter)).toBe(expected));
});

describe('the same or not', () => {
  it('folds plain plurals', () => {
    expect(['berries', 'ties', 'glasses', 'foxes', 'glass', 'bus', 'iris', 'cats', 'gas'].map(fold))
      .toEqual(['berry', 'tie', 'glass', 'fox', 'glass', 'bus', 'iris', 'cat', 'gas']);
    expect(squash('The Ice-creams!')).toBe('icecreams');
  });
  it.each([
    ['Ice cream', 'ice-creams', 'stem'], ['salt & pepper', 'Salt and Pepper', 'exact'], ['Glass', 'Glasses', 'stem'],
    ['a Butter', 'butter', 'exact'], ['Bathtub', 'Bobbing Betty', 'different'], ['Bus', 'Buses', 'different'],
  ])('%s / %s without stems: %s', (a, b, expected) => expect(relation(a, b, no)).toBe(expected));
  it('asks for stems on plain words of three letters or more', () => {
    expect(relation('Bus', 'Buses')).toBe('stem');
    expect(relation('Bounce', 'Bouncing')).toBe('stem');
    const asked: string[][] = [];
    const spy = (a: string, b: string) => (asked.push([a, b]), true);
    expect(relation('Be', 'Bees', spy)).toBe('different');
    expect(relation('B52', 'Bats', spy)).toBe('different');
    expect(relation('Big bang', 'Bat', spy)).toBe('stem');
    expect(asked).toEqual([['bigbang', 'bat']]);
  });
});

describe('fitNet', () => {
  it('leaves an ordinary net alone and shortens the longest one that does not fit', () => {
    const net = ['Butter', '', 'Bat', '', '', ''];
    expect(fitNet(net, 1900)).toEqual(net);
    const heavy = ['b', ...Array<string>(5).fill('🎉'.repeat(20))];
    const fitted = fitNet(heavy, 300);
    expect(new TextEncoder().encode(JSON.stringify(fitted)).length).toBeLessThanOrEqual(300);
    expect(fitted[0]).toBe('b');
    expect(fitted.join('')).not.toMatch(/\uFFFD/);
  });
});
