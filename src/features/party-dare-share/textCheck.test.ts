import { describe, expect, it } from 'vitest';
import { checkText, countEmoji, graphemes, graphemesByPattern, isEmojiOnly, ruleLine, type TextCheck } from './textCheck';

const hint = (text: string, check: TextCheck) => checkText(text, check);

describe('checkText', () => {
  it.each<[string, TextCheck, boolean, string]>([
    ['one two three', { words: [6, 6] }, false, 'Six words exactly. You have three.'],
    ['', { words: [6, 6] }, false, 'Six words exactly. You have none.'],
    ['a b c d e f', { words: [6, 6] }, true, 'Six words. Lovely.'],
    ['a - b … c d e f', { words: [6, 6] }, true, 'Six words. Lovely.'],
    ['', { words: [1, 1] }, false, 'One word exactly. You have none.'],
    ['a b', { words: [3, 5] }, false, 'Between three and five words. You have two.'],
    [Array(12).fill('w').join(' '), { words: [3, 10] }, false, 'Between three and ten words. You have 12.'],
    ['a b c', { words: [3, 5] }, true, ''],
    ['one line', { lines: [2, 2] }, false, 'Two lines. You have one.'],
    ['one\n\ntwo', { lines: [2, 2] }, true, ''],
    ['one\ntwo', { lines: [3, 4] }, false, 'Between three and four lines. You have two.'],
    ['the kettles sing', { includes: ['kettle'] }, false, "It needs the word 'kettle'."],
    ['The KETTLE, again', { includes: ['kettle'] }, true, ''],
    ['three', { avoids: 'e' }, false, "There's an E in there."],
    ['Émile', { avoids: 'e' }, false, "There's an E in there."],
    ['tot', { avoids: 't' }, false, "There's a T in there."],
    ['a bold sky', { avoids: 'e' }, true, ''],
    ['🌊 hello', { emojiOnly: true }, false, 'Emoji only for this one.'],
    ['🌊🦦', { emojiOnly: true }, true, ''],
    ['🌊🦦🍞', { emojiOnly: true, words: [1, 2] }, false, 'Between one and two emoji. You have three.'],
    ['', { emojiOnly: true, words: [1, 8] }, false, 'Between one and eight emoji. You have none.'],
    ['a kettle\nb', { lines: [2, 2], includes: ['kettle'] }, true, ''],
  ])('%j against %j', (text, check, ok, words) => { expect(hint(text, check)).toEqual({ ok, hint: words }); });

  it('passes anything without a check', () => { expect(checkText('x')).toEqual({ ok: true, hint: '' }); });

  it('counts a family, a flag, a skin tone and a keycap as one each, with and without Intl.Segmenter', () => {
    for (const one of ['👩‍👩‍👧', '🇳🇿', '👋🏽', '❤️', '4️⃣', '🏴󠁧󠁢󠁳󠁣󠁴󠁿']) {
      expect(countEmoji(one)).toBe(1);
      expect(graphemes(one)).toHaveLength(1);
      expect(graphemesByPattern(one)).toEqual([one]);
      expect(isEmojiOnly(`${one} ${one}`)).toBe(true);
    }
    expect(countEmoji('🇳🇿🇯🇵')).toBe(2);
    expect(isEmojiOnly('4')).toBe(false);
  });

  it('puts the rule in words', () => {
    expect(ruleLine({ words: [6, 6] })).toBe('The rule: exactly six words.');
    expect(ruleLine({ lines: [2, 2], includes: ['kettle'] })).toBe("The rule: exactly two lines, with 'kettle' in it.");
    expect(ruleLine({ emojiOnly: true, words: [1, 8] })).toBe('The rule: emoji only, one to eight emoji.');
    expect(ruleLine({ avoids: 'e' })).toBe('The rule: no letter E.');
    expect(ruleLine()).toBe('');
  });
});
