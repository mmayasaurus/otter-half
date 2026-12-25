// Sealed documents (spec 4.4): write-once values and voids under one seal key per pair.
import { db, now } from '@/core/sdk';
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

async function write(scope: string, data: object): Promise<void> {
  const key = docKey(scope);
  await db.set(C.sealed, id(key, who().me.id), json(data), { sealed: key });
}

/** The caller must have loaded the collection. Optimistic and offline-safe. */
export async function putSealed<T>(scope: string, value: T): Promise<void> {
  if (readPair(scope).mineIn) throw new SealedPairError('already-put', 'This side of the pair is already sealed');
  await write(scope, { v: value, at: now() });
}

/** Completes the pair with "did not play", so the partner's side opens for me. Does nothing when I have a side. */
export async function putVoid(scope: string): Promise<boolean> {
  if (readPair(scope).mineIn) return false;
  await write(scope, { void: true, at: now() });
  return true;
}
