import { describe, expect, it } from 'vitest';
import { ariaLabel, cap, cleanText, notifyTitle, oneLine, overBy, previewOf, snippetOf } from './preview';
import { A, T0, labels, msg } from './testkit';

const ref = { module: 'us-lists', kind: 'list', id: 'l1', title: 'Groceries', emoji: '🛒' };

describe('previewOf', () => {
  it('text goes on one line and is capped at 80', () => {
    expect(previewOf(msg(A, T0, { text: 'see you\n at   six' }).d, labels)).toBe('see you at six');
    const long = previewOf(msg(A, T0, { text: 'x'.repeat(200) }).d, labels);
    expect(Array.from(long)).toHaveLength(80);
    expect(long.endsWith('…')).toBe(true);
  });
  it('covers every kind', () => {
    const p = { id: 'b1', thumb: 't1', w: 4, h: 3 };
    expect(previewOf(msg(A, T0, { kind: 'photo', text: undefined, photos: [p] }).d, labels)).toBe('Photo');
    expect(previewOf(msg(A, T0, { kind: 'photo', text: 'the view', photos: [p, p, p] }).d, labels)).toBe('3 photos · the view');
    expect(previewOf(msg(A, T0, { kind: 'sticker', text: undefined, sticker: 'otter-wave' }).d, labels)).toBe('Sticker: Hi!');
    expect(previewOf(msg(A, T0, { kind: 'sticker', text: undefined, sticker: 'from-the-future' }).d, labels)).toBe('Sticker');
    expect(previewOf(msg(A, T0, { kind: 'tap', text: undefined, tap: 'hug' }).d, labels)).toBe('a hug');
    expect(previewOf(msg(A, T0, { kind: 'share', text: 'for tonight', share: ref }).d, labels)).toBe('Shared: Groceries');
    expect(previewOf(msg(A, T0, { kind: 'ear', text: undefined, ear: { mode: 'listen' } }).d, labels)).toBe('Asked for an ear');
  });
  it('unsent and unknown kinds never leak content', () => {
    expect(previewOf(msg(A, T0, { unsentAt: T0, text: null }).d, labels)).toBe('Unsent message');
    expect(snippetOf(msg(A, T0, { kind: 'hologram' as never, text: 'secret' }).d, labels)).toBe('A message');
  });
});

describe('text helpers', () => {
  it('cleanText trims, collapses blank runs and caps', () => {
    expect(cleanText('  hi  ')).toBe('hi');
    expect(cleanText('a\n\n\n\n\nb')).toBe('a\n\nb');
    expect(cleanText('a\r\nb')).toBe('a\nb');
    expect(cleanText('y'.repeat(4100))).toHaveLength(4000);
    expect(cleanText(' \n ')).toBe('');
  });
  it('never cuts an emoji in half', () => {
    expect(cleanText(`${'y'.repeat(3999)}🦦`)).toBe('y'.repeat(3999));
    expect(cleanText(`${'y'.repeat(3998)}🦦`)).toBe(`${'y'.repeat(3998)}🦦`);
  });
  it('overBy counts what does not fit, as it would be stored', () => {
    expect(overBy('y'.repeat(4000))).toBe(0);
    expect(overBy(`  ${'y'.repeat(4000)}\n\n`)).toBe(0);
    expect(overBy('y'.repeat(4012))).toBe(12);
  });
  it('cap counts code points, not UTF-16 units', () => {
    expect(cap('🦦🦦🦦', 3)).toBe('🦦🦦🦦');
    expect(cap('🦦🦦🦦🦦', 3)).toBe('🦦🦦…');
    expect(oneLine(' a \n\t b ')).toBe('a b');
  });
  it('notifyTitle batches', () => {
    expect(notifyTitle('Sam', 1)).toBe('Sam left you a message');
    expect(notifyTitle('Sam', 3)).toBe('Sam left you 3 messages');
    expect(notifyTitle('Sam', 20)).toBe('Sam left you 20 messages');
    expect(notifyTitle('Sam', 21)).toBe('Sam left you a whole stack of messages');
  });
  it('ariaLabel describes each kind', () => {
    const p = { id: 'b1', thumb: 't1', w: 4, h: 3 };
    expect(ariaLabel(msg(A, T0, { text: 'see you at six' }).d, 'Sam', '14:05', labels)).toBe('Sam, 14:05: see you at six');
    expect(ariaLabel(msg(A, T0, { kind: 'photo', text: 'the view', photos: [p, p] }).d, 'Sam', '14:06', labels))
      .toBe('Sam, 14:06: 2 photos, caption: the view');
    expect(ariaLabel(msg(A, T0, { kind: 'tap', text: undefined, tap: 'hug' }).d, 'You', '', labels)).toBe('You: a hug sticker');
  });
});
