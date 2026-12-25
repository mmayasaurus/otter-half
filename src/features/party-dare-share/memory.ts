// What one phone remembers between two screens of a sitting. Nothing here is needed after a reload.
import type { DsConfig } from './game';

export type First = 'me' | 'partner' | 'random';

export const memory: {
  /** Chosen in the New game sheet; written to the draft with the first card (never into the route: presence shares it). */
  config: DsConfig | null;
  /** "Play again" offers the first turn to whoever did not have it. */
  first: First;
  /** Turn numbers I have just played, per game: the boat sails once. */
  sent: Map<string, number>;
  /** Turn numbers of bottles whose signature I have not tapped away yet. */
  signed: Map<string, number>;
} = { config: null, first: 'me', sent: new Map(), signed: new Map() };

export const PLAIN: DsConfig = { warm: false, cap: null };
