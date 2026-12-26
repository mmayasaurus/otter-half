// Messages between a page and a game's bot worker. Views and moves are plain JSON; views are always already
// masked and scrubbed, and `key` is a one-way number made from the seed (rand.ts), so neither hidden state nor the
// match seed ever crosses to the worker.
import type { BotLevel, PROTOCOL_VERSION, SearchInfo, Seat } from './types';

type Version = typeof PROTOCOL_VERSION;

export interface GoMessage {
  t: 'go'; id: number; view: unknown; seat: Seat; level: BotLevel; key: number; purpose: 'move' | 'hint';
}
export type ToWorker = { t: 'hello'; v: Version } | GoMessage;
export type FromWorker =
  | { t: 'ready'; v: Version; game: string; version: number }
  | { t: 'done'; id: number; move: unknown; info: SearchInfo }
  | { t: 'fail'; id: number; message: string };
