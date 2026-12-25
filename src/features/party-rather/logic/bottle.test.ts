import { describe, expect, it } from 'vitest';
import type { CustomCard } from '@/kits/party-deck-kit';
import { bottleHalves, bottleToCard } from './bottle';

const b = (text: string, extra?: Record<string, string>) => ({ text, extra });

describe('bottles', () => {
  it('prefers the two fields, then the stash shape, then the text', () => {
    expect(bottleHalves(b('x / y', { a: 'Tea', b: 'Toast' }))).toEqual({ a: 'Tea', b: 'Toast' });
    expect(bottleHalves(b('Tea', { b: 'Toast' }))).toEqual({ a: 'Tea', b: 'Toast' });
    expect(bottleHalves(b('Tea / Toast / Jam'))).toEqual({ a: 'Tea', b: 'Toast / Jam' });
    expect(bottleHalves(b('Tea | Toast'))).toEqual({ a: 'Tea', b: 'Toast' });
    expect(bottleHalves(b('Tea OR toast'))).toEqual({ a: 'Tea', b: 'toast' });
    expect(bottleHalves(b('Orchids'))).toEqual({ a: 'Orchids', b: 'Something else entirely' });
  });
  it('makes a card', () => {
    const c = { id: 'btl_1', text: 'Tea / Toast', authorId: 'm1' } as unknown as CustomCard;
    expect(bottleToCard(c)).toEqual({ id: 'btl_1', depth: 2, heat: 0, category: 'us', a: 'Tea', b: 'Toast' });
  });
});
