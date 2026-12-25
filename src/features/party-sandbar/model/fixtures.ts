// Shared test data. Imported by tests only.
import type { GameLike, KeepsakeLike, ModuleFeed, SessionRef } from './types';

export const game = (id: string, over: Partial<GameLike> = {}): GameLike => ({
  id, title: id.replace('party-', '').toUpperCase(), pitch: 'A pitch.', glyph: '🎲', family: 'talk', minutes: [1, 10],
  paces: ['async', 'live'], best: 'both', solo: false, priority: 1, quick: { label: `Dip ${id}`, mode: 'm', rounds: 1 }, ...over,
});
export const sess = (id: string, createdAt: number, over: Partial<SessionRef> = {}): SessionRef => ({ id, createdAt, quiet: false, ...over });
export const feed = (moduleId: string, over: Partial<ModuleFeed> = {}): ModuleFeed => ({ moduleId, forMe: [], toReveal: [], turns: [], canBank: true, ...over });
export const keep = (id: string, over: Partial<KeepsakeLike> = {}): KeepsakeLike => ({
  id, moduleId: 'party-doodle', kind: 'doodle', title: `Keepsake ${id}`, createdAt: 1000, by: ['a'], preview: {}, link: '/f/party-doodle', ...over,
});
