// Shapes used by the in-memory SDK in ./fake.
export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export interface Person { id: string; name: string; color: string; otter: { fur: string; belly: string }; joinedAt: number }
export interface Session {
  status: 'signed-out' | 'ready';
  me: Person | null;
  partner: Person | null;
  space: { id: string; name: string; createdAt: number; members: Person[] } | null;
}
export interface Connection { online: boolean; syncing: boolean; pendingWrites: number }
export interface FakeDoc {
  coll: string; id: string; data: Json; rev: number; locked: boolean; pending: boolean; private: boolean;
  createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
}
export type BatchOp =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: { private?: boolean } }
  | { op: 'merge'; coll: string; id: string; patch: Json }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string };
