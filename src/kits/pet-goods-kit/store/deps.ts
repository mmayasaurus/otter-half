// Everything the store needs from outside, behind one object, so the flows run against testkit.ts in tests.
import type { db as coreDb } from '@/core/sdk';
import type { ActivityPost, NotifyOptions } from '@/core/services';
import type { ItemDef, ItemId, MemberId, OwnedItem, PearlMode } from '../types';
import type { MakeRng } from '../logic/random';

export type GoodsDb = Pick<typeof coreDb, 'get' | 'list' | 'load' | 'refresh' | 'set' | 'merge' | 'del' | 'update' | 'batch'>;
export interface Who { id: MemberId; name: string }

export interface GoodsDeps {
  db: GoodsDb;
  /** null while signed out */
  me(): Who | null;
  partner(): Who | null;
  online(): boolean;
  /** calls back whenever the connection comes back; returns an unsubscribe */
  onOnline(cb: () => void): () => void;
  now(): number;
  today(): string;
  dayKey(ts: number): string;
  newId(): string;
  makeRng: MakeRng;
  wallet(): Promise<{ shells: number; pearls: number }>;
  /** true = paid (once per key), false = cannot afford it; rejects when the server did not answer */
  spend(amount: { shells?: number; pearls?: number }, key: string): Promise<boolean>;
  /** gives back what this key took; false when it took nothing; rejects when the server did not answer */
  refund(key: string): Promise<boolean>;
  notifyPartner(o: NotifyOptions): Promise<unknown>;
  clearNotice(key: string): Promise<void>;
  postActivity(p: ActivityPost): Promise<unknown>;
  /** undefined = could not be read; treated as ask-first */
  pearlMode(): Promise<PearlMode | undefined>;
  toast(owned: OwnedItem): void;
  storage: { get(key: string): string | null; set(key: string, value: string): void; remove(key: string): void };
  catalog: Readonly<Record<ItemId, ItemDef>>;
  /** something that is allowed to go wrong did (a notification, a feed line); never swallowed silently */
  report(what: string, error: unknown): void;
}
