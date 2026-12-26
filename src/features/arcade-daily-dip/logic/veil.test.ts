import { describe, expect, it } from 'vitest';
import type { Seen } from './dipState';
import { unopenedDays, veiledGames } from './veil';

const day = (raftDay: string, gameId = 'arcade-cairn') => ({ raftDay, gameId });

describe('unopenedDays', () => {
  const days = [day('2026-12-10'), day('2026-12-11'), day('2026-12-20'), day('2026-12-24'), day('2026-12-25')];
  const seen: Record<string, Seen> = { '2026-12-20': 'pair', '2026-12-24': 'solo' };
  it('lists the last 14 days I have not opened as a pair, without today', () => {
    expect(unopenedDays(days, '2026-12-25', (d) => seen[d] ?? 'none').map((d) => d.raftDay)).toEqual(['2026-12-11', '2026-12-24']);
  });
});

describe('veiledGames', () => {
  it("covers today's game until I have opened the pair", () => {
    const veiled = (state?: Parameters<typeof veiledGames>[0]) => [...veiledGames(state, [])];
    expect(veiled({ gameId: 'arcade-tidestack', state: 'pair-ready' })).toEqual(['arcade-tidestack']);
    expect(veiled({ gameId: 'arcade-tidestack', state: undefined })).toEqual(['arcade-tidestack']);
    expect(veiled({ gameId: 'arcade-tidestack', state: 'pair-seen' })).toEqual([]);
    expect(veiled(undefined)).toEqual([]);
  });
  it('and the game of every older unopened day', () => {
    expect([...veiledGames({ gameId: 'arcade-tidestack', state: 'open' }, [day('2026-12-24')])]).toEqual(['arcade-cairn']);
  });
});
