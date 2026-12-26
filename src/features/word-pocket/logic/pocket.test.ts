import { describe, expect, it } from 'vitest';
import { ME, YOU, find, note, pocketOf, vouched } from './fixtures';
import { LINE_MAX, albumOf, buildPocket, canSave, cleanLine, countLines, lineBy, readNote } from './pocket';

describe('cleanLine', () => {
  it('keeps one line, trimmed', () => {
    expect(cleanLine('  the noise\n\n a wet\tjumper  makes ')).toBe('the noise a wet jumper makes');
    expect(cleanLine(' \n\t ')).toBe('');
  });
  it('cuts by character, never through an emoji', () => {
    const cut = cleanLine(`${'a'.repeat(LINE_MAX - 1)}🦦🦦`);
    expect(Array.from(cut)).toHaveLength(LINE_MAX);
    expect(cut.endsWith('🦦')).toBe(true);
    expect(cleanLine(`${'a'.repeat(LINE_MAX - 1)} b`)).toBe('a'.repeat(LINE_MAX - 1));
  });
});

describe('lines', () => {
  const read = (lines: unknown) => readNote({ word: 'quop', lines: lines as never }, ME, YOU);
  it('puts the newer line on top, back and forth, and down again', () => {
    expect(read({ [ME]: { t: 'mine', at: 100 }, [YOU]: { t: 'theirs', at: 200 } })).toMatchObject({
      current: { by: YOU, text: 'theirs' }, earlier: { by: ME, text: 'mine' },
    });
    expect(read({ [ME]: { t: 'mine', at: 300 }, [YOU]: { t: 'theirs', at: 200 } }).current?.by).toBe(ME);
    expect(read({ [YOU]: { t: 'theirs', at: 200 } })).toMatchObject({ current: { by: YOU }, earlier: null });
  });
  it('gives a tie to the larger id, on both phones', () => {
    const lines = { [ME]: { t: 'a', at: 5 }, [YOU]: { t: 'b', at: 5 } };
    const larger = ME > YOU ? ME : YOU;
    expect(read(lines).current?.by).toBe(larger);
    expect(readNote({ word: 'quop', lines }, YOU, ME).current?.by).toBe(larger);
  });
  it('skips broken entries, strangers and unknown kinds', () => {
    expect(read({ [ME]: { t: '', at: 1 }, [YOU]: { t: 'x', at: Number.NaN }, other: { t: 'y', at: 9 } }).current).toBeNull();
    expect(read({ [ME]: { t: 3, at: 1 }, [YOU]: null }).current).toBeNull();
    expect(read({ [ME]: { t: 'x', at: 1, k: 'colour' } }).current?.kind).toBeNull();
    expect(read({ [ME]: { t: 'x', at: 1, k: 'noise' } }).current?.kind).toBe('noise');
    expect(readNote(undefined, ME, null)).toEqual({ current: null, earlier: null, stars: { mine: false, theirs: false }, firstAt: null });
  });
  it('knows when there is something to save', () => {
    const view = read({ [ME]: { t: 'mine', k: 'noise', at: 100 }, [YOU]: { t: 'theirs', at: 50 } });
    expect(canSave(view, ME, ' mine ', 'noise')).toBe(false);
    expect(canSave(view, ME, 'mine', null)).toBe(true);
    expect(canSave(view, ME, 'mine!', 'noise')).toBe(true);
    expect(canSave(view, ME, '  ', 'noise')).toBe(false);
    const under = read({ [ME]: { t: 'mine', at: 100 }, [YOU]: { t: 'theirs', at: 150 } });
    expect(canSave(under, ME, 'mine', null)).toBe(true);
    expect(lineBy(under, ME)?.text).toBe('mine');
    expect(lineBy(under, 'nobody')).toBeNull();
  });
});

describe('buildPocket', () => {
  it('joins finds, vouched words and notes', () => {
    const pocket = pocketOf(
      [find('quop'), find('yeet')],
      [note('quop', { firstAt: 7, stars: { [ME]: 1 } }, true), note('gone', { stars: { [ME]: 1 } })],
      [vouched('yeet'), vouched('snorfle'), vouched('nope', { status: 'declined' })],
    );
    expect([...pocket.keys()].sort()).toEqual(['quop', 'snorfle', 'yeet']);
    expect(pocket.get('quop')).toMatchObject({ firstAt: 7, pending: true, vouched: null });
    expect(pocket.get('yeet')).toMatchObject({ find: { word: 'yeet' }, vouched: { word: 'yeet' }, pending: false });
    expect(pocket.get('snorfle')?.find).toBeNull();
    expect(albumOf(pocket).map((item) => item.word)).toEqual(['quop', 'yeet']);
  });
  it('reads all four star states', () => {
    const stars = (value: Record<string, number>) => pocketOf([find('quop')], [note('quop', { stars: value })]).get('quop')?.stars;
    expect(stars({})).toEqual({ mine: false, theirs: false });
    expect(stars({ [ME]: 1 })).toEqual({ mine: true, theirs: false });
    expect(stars({ [YOU]: 1 })).toEqual({ mine: false, theirs: true });
    expect(stars({ [ME]: 1, [YOU]: 2 })).toEqual({ mine: true, theirs: true });
  });
  it('works alone', () => {
    const pocket = buildPocket([find('quop')], [], [note('quop', { lines: { [ME]: { t: 'x', at: 1 }, [YOU]: { t: 'y', at: 2 } } })], ME, null);
    expect(pocket.get('quop')).toMatchObject({ current: { by: ME }, earlier: null });
  });
  it('counts meanings by word and lines by member', () => {
    const pocket = pocketOf([find('quop'), find('zarf'), find('oxter')], [
      note('quop', { lines: { [ME]: { t: 'x', at: 1 }, [YOU]: { t: 'y', at: 2 } } }), note('zarf', { lines: { [ME]: { t: 'x', at: 1 } } }),
    ]);
    expect(countLines(pocket)).toEqual({ total: 2, by: { [ME]: 2, [YOU]: 1 } });
  });
});
