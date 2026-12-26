// Sealed documents (spec 4.4): write-once values and voids under one seal key per pair.
import { ConflictError, db, now } from '@/core/sdk';
import { SealedPairError } from '../errors';
import { docKey, pairView, sealedId } from '../logic/sealed';
import type { PairView, SealedData } from '../logic/sealed';
import { C, id, json, readDoc, who, whoOrNull } from './io';

export function readPair<T>(scope: string): PairView<T> {
  const w = whoOrNull();
  const key = docKey(scope);
  return pairView<T>(
    w ? readDoc<SealedData<T>>(C.sealed, sealedId(key, w.me.id)) : undefined,
    w?.partner ? readDoc<SealedData<T>>(C.sealed, sealedId(key, w.partner.id)) : undefined,
  );
}

async function write(scope: string, data: object, opts: { ifRev?: number } = {}): Promise<void> {
  const key = docKey(scope);
  await db.set(C.sealed, id(key, who().me.id), json(data), { sealed: key, ...opts });
}

/** The caller must have loaded the collection. Optimistic and offline-safe. */
export async function putSealed<T>(scope: string, value: T): Promise<void> {
  if (readPair(scope).mineIn) throw new SealedPairError('already-put', 'This side of the pair is already sealed');
  await write(scope, { v: value, at: now() });
}

/**
 * Completes the pair with "did not play", so the partner's side opens for me. Does nothing when I have a side, also one
 * this phone has not heard of yet: a void must never replace a dip, so the server has the last word and the call
 * rejects with OfflineError without a connection.
 */
export async function putVoid(scope: string): Promise<boolean> {
  if (readPair(scope).mineIn) return false;
  try {
    await write(scope, { void: true, at: now() }, { ifRev: 0 });
    return true;
  } catch (error) {
    if (error instanceof ConflictError) return false;
    throw error;
  }
}
