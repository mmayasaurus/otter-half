import { describe, expect, it } from 'vitest';
import { checkFake, cleanFake, sameText, styleOption } from './fake';
import { fact } from './fixtures';

describe('cleanFake', () => {
  it('trims, collapses spaces, drops control characters and one run of end punctuation', () => {
    expect(cleanFake('  a   lazy \n goose?!. ')).toBe('a lazy goose');
    expect(cleanFake('bell\u0007 tower,')).toBe('bell tower');
    expect(cleanFake('St. Elmo')).toBe('St. Elmo');
    expect(cleanFake(' ... ')).toBe('');
  });
});

describe('checkFake', () => {
  const f = fact({ answer: 'forearm', alts: ['arm', 'front leg'], decoys: ['cheek', 'haunch', 'hind leg'] });
  it.each(['forearm', 'FOREARM', 'the forearm', 'forearms', 'foreram', 'fórearm.', 'arm', 'a front leg'])('spots the truth in "%s"', (t) => {
    expect(checkFake(t, f)).toBe('taken');
  });
  it.each(['cheek', 'Cheeks', 'the haunch', 'hind leg', 'hindleg'])('spots a decoy in "%s"', (t) => {
    expect(checkFake(t, f)).toBe('taken');
  });
  it('reads number words as numbers, and only exact numbers collide', () => {
    const n = fact({ answer: 'three', decoys: ['two', 'four', 'five'], kind: 'number' });
    expect(checkFake('3', n)).toBe('taken');
    expect(checkFake('Three', n)).toBe('taken');
    expect(checkFake('4', n)).toBe('taken');
    expect(checkFake('seven', n)).toBe('ok');
  });
  it('knows empty, too long and fine', () => {
    expect(checkFake('  ?! ', f)).toBe('empty');
    expect(checkFake('x'.repeat(41), f)).toBe('long');
    expect(checkFake(`${'x'.repeat(40)}...`, f)).toBe('ok');
    expect(checkFake('🐟'.repeat(40), f)).toBe('ok');
    expect(checkFake('left nostril', f)).toBe('ok');
  });
});

describe('sameText', () => {
  it('ignores case, accents, articles and spaces, but never matches a missing fake', () => {
    expect(sameText('The Tail Fin', 'tailfin')).toBe(true);
    expect(sameText('Café', 'cafe')).toBe(true);
    expect(sameText('tail', 'whisker')).toBe(false);
    expect(sameText(null, null)).toBe(false);
    expect(sameText('tail', null)).toBe(false);
  });
  it('tells symbols apart that normalise to nothing', () => {
    expect(sameText('!?', '...')).toBe(false);
    expect(sameText('🐟', '🐟')).toBe(true);
  });
});

describe('styleOption', () => {
  it('puts every option in one letter case', () => {
    expect(styleOption('A Lazy GOOSE.', { style: 'lower', kind: 'phrase' })).toBe('a lazy goose');
    expect(styleOption('the quiet BAY', { style: 'title', kind: 'name' })).toBe('The Quiet Bay');
    expect(styleOption("o'neill half-moon", { style: 'title', kind: 'name' })).toBe("O'neill Half-Moon");
  });
  it('shows numbers as digits', () => {
    expect(styleOption('Seven', { style: 'lower', kind: 'number' })).toBe('7');
    expect(styleOption('12.', { style: 'lower', kind: 'number' })).toBe('12');
    expect(styleOption('A dozen', { style: 'lower', kind: 'number' })).toBe('a dozen');
    expect(styleOption('seven', { style: 'lower', kind: 'word' })).toBe('seven');
  });
});
