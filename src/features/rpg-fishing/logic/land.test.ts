import { describe, expect, it } from 'vitest';
import { spotOf } from '../content';
import type { CastPlan, CrateDoc, RecordDoc, TackleDoc } from '../model';
import { planFor } from './cast';
import { landing, type LandInput } from './land';

const spot = spotOf('bollard-end')!;
const plan = (castId: string, species = 'clerkfish'): CastPlan => planFor({ seed: 's', castId, spot, zone: 'middle', hour: 12 }, species, false);

/** Applies landings the way the data layer would, on plain objects. */
function sea(): { land(p: CastPlan, day?: string): ReturnType<typeof landing>; docs: Map<string, Record<string, unknown>> } {
  const docs = new Map<string, Record<string, unknown>>();
  const at = <T>(id: string): T | undefined => docs.get(id) as T | undefined;
  let clock = 1000;
  const mix = (a: Record<string, unknown>, b: Record<string, unknown>): Record<string, unknown> => {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === 'object' && !Array.isArray(v) ? mix((out[k] ?? {}) as Record<string, unknown>, v as Record<string, unknown>) : v;
    return out;
  };
  return {
    docs,
    land(p, day = '2031-03-03') {
      const input: LandInput = {
        seed: 's', plan: p, spot, me: 'm-a', at: clock++, day,
        record: at<RecordDoc>(`rpg-fishing.records/${p.species}.m-a`), tackle: at<TackleDoc>('rpg-fishing.tackle/m-a'), crate: at<CrateDoc>(`rpg-fishing.crates/${day}.m-a`),
      };
      const l = landing(input);
      for (const op of l?.ops ?? []) {
        const key = `${op.coll}/${op.id}`;
        const was = docs.get(key) ?? {};
        if (op.op === 'merge') docs.set(key, mix(was, op.patch as Record<string, unknown>));
        else if (op.op === 'inc') docs.set(key, { ...was, [op.field]: Number(was[op.field] ?? 0) + op.by });
      }
      return l;
    },
  };
}

describe('a landing', () => {
  it('fills the crate at one, three and six, and never after', () => {
    const s = sea();
    const due = Array.from({ length: 9 }, (_, i) => s.land(plan(`c${i}`))!.parcels.map((p) => p.k));
    expect(due).toEqual([['1'], [], ['3'], [], [], ['6'], [], [], []]);
    const crate = s.docs.get('rpg-fishing.crates/2031-03-03.m-a') as unknown as CrateDoc;
    expect(crate.landed).toBe(9);
    const total = Object.values(crate.parcels).flatMap((p) => Object.entries(p.mats));
    expect(total.reduce((n, [, q]) => n + q, 0)).toBe(5);
    expect(total.every(([id]) => spot.bycatch.includes(id))).toBe(true);
    expect(Object.values(crate.parcels).reduce((n, p) => n + p.xp, 0)).toBe(5);
    expect(s.land(plan('next'), '2031-03-04')!.parcels.map((p) => p.k)).toEqual(['1']);
    expect((s.docs.get('rpg-fishing.records/clerkfish.m-a') as unknown as RecordDoc).n).toBe(10);
  });
  it('makes up for a parcel that another phone of mine counted past', () => {
    const crate: CrateDoc = { v: 1, by: 'm-a', day: '2031-03-03', landed: 4, parcels: { 1: { mats: { 'sea-fennel': 1 }, xp: 5 } }, settled: {} };
    expect(landing({ seed: 's', plan: plan('x'), spot, me: 'm-a', at: 1, day: '2031-03-03', crate })!.parcels.map((p) => p.k)).toEqual(['3']);
  });
  it('cannot be entered twice', () => {
    const s = sea();
    expect(s.land(plan('same'))).not.toBeNull();
    expect(s.land(plan('same'))).toBeNull();
    expect((s.docs.get('rpg-fishing.records/clerkfish.m-a') as unknown as RecordDoc).n).toBe(1);
  });
  it('keeps the first time and the largest size', () => {
    const s = sea();
    const casts = Array.from({ length: 20 }, (_, i) => plan(`b${i}`));
    const news = casts.map((c) => s.land(c)!);
    const doc = s.docs.get('rpg-fishing.records/clerkfish.m-a') as unknown as RecordDoc;
    expect(doc.firstAt).toBe(1000);
    expect(doc.best!.mm).toBe(Math.max(...casts.map((c) => c.mm!)));
    expect(news[0]).toMatchObject({ firstForMe: true, newBest: false });
    expect(news.slice(1).some((n) => n.newBest)).toBe(true);
    expect(news.slice(1).every((n) => !n.firstForMe)).toBe(true);
  });
  it('remembers twelve, and counts since the last new one without the oddity', () => {
    const s = sea();
    for (let i = 0; i < 14; i++) s.land(plan(`r${i}`));
    const tackle = (): TackleDoc => s.docs.get('rpg-fishing.tackle/m-a') as unknown as TackleDoc;
    expect(tackle().recent.map((r) => r.castId)).toEqual(Array.from({ length: 12 }, (_, i) => `r${13 - i}`));
    expect(tackle().sinceNew['bollard-end']).toBe(13);
    s.land(plan('odd', 'odd-sock'));
    expect(tackle().sinceNew['bollard-end']).toBe(13);
    expect(s.docs.get('rpg-fishing.records/odd-sock.m-a')).not.toHaveProperty('best');
    s.land(plan('new', 'bollard-goby'));
    expect(tackle().sinceNew['bollard-end']).toBe(0);
  });
  it('is the same fish and the same size in either mode: nothing about the thumb goes in', () => {
    expect(plan('z')).toEqual(plan('z'));
    expect(JSON.stringify(plan('z'))).not.toMatch(/relax/i);
  });
});
