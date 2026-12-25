import { describe, expect, it } from 'vitest';
import { linkify } from './linkify';

describe('linkify', () => {
  it('leaves plain text alone', () => {
    expect(linkify('see you at six')).toEqual([{ t: 'text', v: 'see you at six' }]);
    expect(linkify('')).toEqual([]);
  });
  it('splits out http and https urls', () => {
    expect(linkify('look https://example.org/a?b=1 now')).toEqual([
      { t: 'text', v: 'look ' }, { t: 'url', v: 'https://example.org/a?b=1' }, { t: 'text', v: ' now' },
    ]);
    expect(linkify('http://example.org')).toEqual([{ t: 'url', v: 'http://example.org' }]);
  });
  it('keeps trailing punctuation out of the link', () => {
    expect(linkify('(see https://example.org/x).')).toEqual([
      { t: 'text', v: '(see ' }, { t: 'url', v: 'https://example.org/x' }, { t: 'text', v: ').' },
    ]);
    expect(linkify('really? https://example.org!?')).toEqual([
      { t: 'text', v: 'really? ' }, { t: 'url', v: 'https://example.org' }, { t: 'text', v: '!?' },
    ]);
  });
  it('handles several links and ignores other schemes', () => {
    const tokens = linkify('https://a.example and https://b.example');
    expect(tokens.filter((t) => t.t === 'url').map((t) => t.v)).toEqual(['https://a.example', 'https://b.example']);
    expect(linkify('ftp://a.example javascript:alert(1) www.a.example')).toEqual([
      { t: 'text', v: 'ftp://a.example javascript:alert(1) www.a.example' },
    ]);
    expect(linkify('just http:// nothing')).toEqual([{ t: 'text', v: 'just http:// nothing' }]);
  });
  it('round-trips the original text', () => {
    const s = 'a https://x.example/y, b (https://z.example). c';
    expect(linkify(s).map((t) => t.v).join('')).toBe(s);
  });
});
