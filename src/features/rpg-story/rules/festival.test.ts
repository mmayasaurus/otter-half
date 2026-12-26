import { describe, expect, it } from 'vitest';
import type { FestivalDoc, NameState } from '../types';
import { A, B, CAST, SEED, SOLO } from '../testkit';
import { speak } from './walk';
import {
  CARD_AFTER, SHINE_AFTER, canEditToast, canHat, canShine, cardLines, cardReady, cleanToast, drawFromHat, newFestival, offer, openFor, partyOver, settle,
  starOk, starTurn, tiedLine, toastStage,
} from './festival';

const fest = (over: Partial<FestivalDoc> = {}): FestivalDoc => ({ ...newFestival('ch0', 'r', 1000), ...over });
const toast = (text: string): { text: string; at: number } => ({ text, at: 5 });
const say = (t: string, v: Record<string, string>): string => speak(t, v);

describe('toasts', () => {
  it('are tidied to one line of at most 80', () => {
    expect(cleanToast('  To you,\n\nand   biscuits ')).toBe('To you, and biscuits');
    expect(Array.from(cleanToast('x'.repeat(200)))).toHaveLength(80);
    expect(cleanToast(' \n ')).toBe('');
  });
  it('open when both are in, and Fray is always ready', () => {
    expect(toastStage(undefined, CAST, A)).toBe('mine-open');
    expect(toastStage(fest({ toasts: { [B]: toast('hi') } }), CAST, A)).toBe('mine-open');
    expect(toastStage(fest({ toasts: { [A]: toast('') } }), CAST, A)).toBe('mine-in');
    expect(toastStage(fest({ toasts: { [A]: toast('') } }), SOLO, A)).toBe('both');
    expect(canEditToast(fest({ toasts: { [A]: toast('x') } }), CAST, A)).toBe(true);
    expect(canEditToast(fest({ toasts: { [A]: toast('x'), [B]: toast('y') } }), CAST, A)).toBe(false);
  });
});

describe('a name', () => {
  const chain = (...names: [string, string][]): NameState | undefined => names.reduce<NameState | undefined>((s, [by, n], i) => offer(s, by, n, i), undefined);
  it('is offered, countered and settled', () => {
    expect(starTurn(undefined, A)).toBe('open');
    const one = chain([A, 'Dry Socks']);
    expect([starTurn(one, A), starTurn(one, B)]).toEqual(['mine-stands', 'theirs-stands']);
    expect(chain([A, 'Dry Socks'], [A, 'Wet Socks'])!.offers.map((o) => o.name)).toEqual(['Wet Socks']);
    const done = settle(one, 'Dry Socks', 9)!;
    expect([starTurn(done, B), offer(done, B, 'Late', 10), settle(done, 'Late', 10)]).toEqual(['settled', undefined, undefined]);
  });
  it('needs a letter or a digit, in any script, and at most 18 characters', () => {
    expect(['★', ' ', '7', 'نجمة', '星'].map(starOk)).toEqual([false, false, true, true, true]);
    expect(offer(undefined, A, '...', 1)).toBeUndefined();
    expect(Array.from(offer(undefined, A, 'A very long name for a star', 1)!.offers[0]!.name)).toHaveLength(18);
  });
  it('goes in the hat from the third offer, both phones drawing the same', () => {
    const two = chain([A, 'One'], [B, 'Two']);
    const three = chain([A, 'One'], [B, 'Two'], [A, 'Three'])!;
    expect([canHat(two, A), canHat(three, B), canHat(three, A)]).toEqual([false, true, false]);
    const drawn = drawFromHat(three, CAST, SEED, 'ch0');
    expect(['Two', 'Three']).toContain(drawn);
    expect(drawFromHat(three, CAST, SEED, 'ch0')).toBe(drawn);
  });
  it('keeps the last six offers', () => {
    expect(chain(...Array.from({ length: 9 }, (_, i): [string, string] => [i % 2 ? B : A, `N${i}`]))!.offers.map((o) => o.name)).toEqual(['N3', 'N4', 'N5', 'N6', 'N7', 'N8']);
  });
  it('may shine unanswered after a day, or at once when nobody will answer soon', () => {
    const one = offer(undefined, A, 'Dry Socks', 100);
    const o = { now: 200, alone: false, ashore: false };
    expect([canShine(one, A, o), canShine(one, A, { ...o, now: 100 + SHINE_AFTER }), canShine(one, A, { ...o, ashore: true }), canShine(one, A, { ...o, alone: true }), canShine(one, B, { ...o, alone: true })])
      .toEqual([false, true, true, true, false]);
  });
});

describe('afterwards', () => {
  const full = fest({ toasts: { [A]: toast('To Pim, and a very long toast that no name would ever be allowed to be'), [B]: toast('') } });
  it('knows what is still open for whom', () => {
    expect([openFor(undefined, CAST, B, undefined), openFor(full, CAST, B, 'Dry Socks'), openFor(full, CAST, B, undefined)]).toEqual([true, false, true]);
    expect([partyOver(full, CAST, undefined), partyOver(full, CAST, 'Dry Socks')]).toEqual([false, true]);
  });
  it('makes the card when everything is in, or a week later, once', () => {
    expect(cardReady(full, CAST, 'Dry Socks', 2000)).toBe(true);
    expect([cardReady(full, CAST, undefined, 2000), cardReady(full, CAST, undefined, 1000 + CARD_AFTER)]).toEqual([false, true]);
    expect(cardReady({ ...full, cardAt: 5 }, CAST, 'Dry Socks', 2000)).toBe(false);
    expect(cardLines(full, CAST, 'Dry Socks', say)).toEqual([
      'Moss and Pim', 'The star is called Dry Socks.', 'Moss: To Pim, and a very long toast that no name would ever be allowed to be', 'Pim raised a cup.',
    ]);
  });
  it('leaves out of the feed what cannot be said yet', () => {
    const v = { a: 'Moss', b: 'Pim', region: 'Pebble Harbor' };
    const raw = '{region} is tied. The ladder is home. {star} is on the chart.';
    expect(tiedLine(raw, v, say)).toBe('Pebble Harbor is tied. The ladder is home.');
    expect(tiedLine(raw, { ...v, star: 'Dry Socks' }, say)).toBe('Pebble Harbor is tied. The ladder is home. Dry Socks is on the chart.');
    expect(tiedLine('It is {star}.', v, say)).toBe('Pebble Harbor is tied. The line is lit.');
  });
});
