// A landing, as writes: my record, my tackle, and a parcel when one is due. All of it works without a signal.
import { pickWeighted } from '@/kits/rpg-engine';
import type { MemberId } from '@/kits/rpg-engine';
import type { BatchOp, Json } from '@/core/sdk';
import type { CastPlan, CrateDoc, Parcel, ParcelKey, RecordDoc, SpotDef, TackleDoc } from '../model';
import { CRATES, DOC_V, RECORDS, TACKLE } from '../model';
import { crateId, recordId } from './book';
import { PARCELS, RECENT_MAX } from './tuning';

export interface LandInput {
  seed: string; plan: CastPlan; spot: SpotDef; me: MemberId; at: number; day: string;
  record?: RecordDoc | null; tackle?: TackleDoc | null; crate?: CrateDoc | null;
}
export interface Landing { ops: BatchOp[]; parcels: { k: ParcelKey; parcel: Parcel }[]; firstForMe: boolean; newBest: boolean }

export function parcelFor(seed: string, day: string, me: MemberId, k: ParcelKey, spot: SpotDef): Parcel {
  const { n, xp } = PARCELS.find((p) => p.k === k)!;
  const { id } = pickWeighted(seed, `fishing.crate.${day}.${me}.${k}`, spot.bycatch.map((mat) => ({ id: mat, weight: 1 })));
  return { mats: { [id]: n }, xp };
}

const merge = (coll: string, id: string, patch: object): BatchOp => ({ op: 'merge', coll, id, patch: patch as Json });
const one = (coll: string, id: string, field: string): BatchOp => ({ op: 'inc', coll, id, field, by: 1 });

/** `null` when this cast has been entered already. */
export function landing(o: LandInput): Landing | null {
  const { plan, me, at, day, record, tackle, crate } = o;
  if (tackle?.recent.some((r) => r.castId === plan.castId)) return null;
  const { species, castId, mm } = plan;
  const newBest = mm !== null && mm > (record?.best?.mm ?? 0);
  const rid = recordId(species, me);
  const cid = crateId(day, me);

  const landed = (crate?.landed ?? 0) + 1;
  const parcels = PARCELS.filter((p) => landed >= p.at && !crate?.parcels[p.k]).map(({ k }) => ({ k, parcel: parcelFor(o.seed, day, me, k, o.spot) }));
  const since = record ? (tackle?.sinceNew[plan.spot] ?? 0) + 1 : 0;

  const ops: BatchOp[] = [
    merge(RECORDS, rid, { v: DOC_V, species, by: me, ...(record ? {} : { firstAt: at }), ...(newBest ? { best: { mm, at, castId } } : {}) }),
    one(RECORDS, rid, 'n'),
    merge(TACKLE, me, {
      v: DOC_V, by: me, recent: [{ castId, species, mm, spot: plan.spot, at }, ...(tackle?.recent ?? [])].slice(0, RECENT_MAX),
      // an oddity is nobody new and nobody again: it does not count toward the promise
      ...(plan.oddity ? {} : { sinceNew: { [plan.spot]: since } }),
    }),
    merge(CRATES, cid, { v: DOC_V, by: me, day, ...(parcels.length ? { parcels: Object.fromEntries(parcels.map((p) => [p.k, p.parcel])) } : {}) }),
    one(CRATES, cid, 'landed'),
  ];
  return { ops, parcels, firstForMe: !record, newBest: newBest && Boolean(record) };
}
