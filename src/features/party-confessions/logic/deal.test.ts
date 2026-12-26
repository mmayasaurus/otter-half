import { describe, expect, it } from 'vitest';
import type { Dealt } from '@/kits/party-deck-kit';
import { cards as small } from '../content/never.small';
import { cards as out } from '../content/never.out';
import { cards as wayback } from '../content/never.wayback';
import { cards as everyday } from '../content/which.everyday';
import { cards as mischief } from '../content/which.mischief';
import { cards as whatif } from '../content/which.whatif';
import { buildSteps, packOf } from './deal';
import type { WhichPrompt } from './types';

const card = (id: string, depth: 1 | 2 | 3 = 1) => ({ id, source: 'pack' as const, card: { id, text: `text ${id}`, depth, heat: 0 as const } });

describe('from dealt cards to steps', () => {
  it('knows the pack of every card in both decks', () => {
    for (const [name, cards] of Object.entries({ everyday, mischief, whatif, small, out, wayback })) {
      expect(cards.filter((c) => packOf(c.id) !== name).map((c) => c.id), name).toEqual([]);
    }
    expect(packOf('btl_abc')).toBeUndefined();
  });
  it('snapshots what a step needs and nothing about a bottle but its author', () => {
    const dealt: Dealt<WhichPrompt>[] = [
      { id: 'wch-0003', source: 'pack', card: { id: 'wch-0003', text: 'bring snacks', title: 'Quartermaster', depth: 1, heat: 0, topics: ['money'] } },
      { id: 'btl_1', source: 'custom', authorId: 'bo', card: { id: 'btl_1', text: 'steal the duvet', depth: 2, heat: 0, category: 'bottle' } },
      { id: 'nvr-0005', source: 'saved', card: { id: 'nvr-0005', text: 'named a bike', followUps: ['What was the name?'], depth: 1, heat: 0 } },
      { id: 'gone', source: 'resting' },
    ];
    expect(buildSteps(dealt, packOf)).toEqual([
      { cardId: 'wch-0003', source: 'pack', pack: 'everyday', text: 'bring snacks', depth: 1, title: 'Quartermaster', topics: ['money'] },
      { cardId: 'btl_1', source: 'custom', authorId: 'bo', text: 'steal the duvet', depth: 2 },
      { cardId: 'nvr-0005', source: 'saved', pack: 'small', text: 'named a bike', depth: 1, nudge: 'What was the name?' },
    ]);
  });
  it('fits a full stack into a session document', () => {
    const steps = buildSteps(Array.from({ length: 10 }, (_, i) => card(`wch-${String(i + 1).padStart(4, '0')}`, 3)), packOf);
    expect(JSON.stringify(steps).length).toBeLessThan(16_000);
  });
});
