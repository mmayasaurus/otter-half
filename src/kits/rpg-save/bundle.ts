// Turning a Bundle into writes: party XP, rolled loot, items, materials, flags and codex marks.
import type { BatchOp } from '@/core/sdk';
import { levelFromXp, mintItem, rollKey, rollLoot, unlocksBetween } from '@/kits/rpg-engine';
import type { Bundle, ContentIndex, HeroBuild, Id, ItemInstance, ItemSeed, MemberId } from '@/kits/rpg-engine';
import { DOC_V } from './constants';
import type { Ctx } from './ctx';
import { countOps, matOps, yarnOp } from './ctx';
import { RpgError } from './errors';
import type { Campaign, CodexKind, GrantReceipt, ReceiptDoc } from './types';

const LIMIT = { items: 12, mats: 8, flags: 16, codex: 10 } as const;
const CODEX_KINDS: readonly string[] = ['splice', 'looseEnd', 'recipe', 'fish', 'legend'];
const FLAG = /^[a-z0-9-]{1,40}$/;

export const checkFlag = (flag: string): string => {
  if (!FLAG.test(flag)) throw new RpgError('invalid', `flag "${flag}"`);
  return flag;
};

export interface GrantInput {
  key: string;
  bundle: Bundle;
  /** The campaign as this transaction will leave it so far. */
  camp: Campaign;
  /** Real members, in seat order. */
  to: readonly { memberId: MemberId; build: HeroBuild }[];
  /** Names the keyed rolls: a run, or the caller's key. */
  roll: { scope: string; id: string };
  foundBy: MemberId;
  chapterId: Id;
  /** Party XP after every rule has been applied. */
  xp: number;
  took: MemberId[];
  craftedBy?: MemberId[];
  yarnId?: string;
}
export interface Granted { ops: BatchOp[]; camp: Campaign; receipt: GrantReceipt }

export const emptyReceipt = (key: string, level = 1): GrantReceipt => ({
  key, duplicate: false, xp: 0, level: { from: level, to: level }, unlocks: [], items: {}, mats: {}, flags: {}, codexNew: [], took: [],
  joint: false,
});

/** Answers a repeated call from the ledger. A receipt compacted after 30 days still says "already done". */
export const fromReceipt = (r: ReceiptDoc): GrantReceipt => ({ ...(r.receipt ?? emptyReceipt(r.key)), duplicate: true });

const whole = (n: unknown): number => (typeof n === 'number' && Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0);

export function checkBundle(b: Bundle): void {
  const over = (what: string, n: number, max: number): void => {
    if (n > max) throw new RpgError('invalid', `${n} ${what} in one bundle, ${max} at most`);
  };
  over('items', b.items?.length ?? 0, LIMIT.items);
  over('materials', Object.keys(b.mats ?? {}).length, LIMIT.mats);
  over('flags', Object.keys(b.flags ?? {}).length, LIMIT.flags);
  over('codex marks', b.codex?.length ?? 0, LIMIT.codex);
  for (const flag of Object.keys(b.flags ?? {})) checkFlag(flag);
  for (const mark of b.codex ?? []) if (!CODEX_KINDS.includes(mark.kind)) throw new RpgError('invalid', `codex kind "${mark.kind}"`);
}

/** Pure but for fresh ids and the clock, which come from the environment. */
export function deriveGrant(x: Pick<Ctx, 'env' | 'store'>, c: ContentIndex, i: GrantInput): Granted {
  const { store, env } = x;
  const { bundle } = i;
  checkBundle(bundle);
  const ops: BatchOp[] = [];
  let camp = i.camp;

  // --- loot tables, with "nothing rare lately" carried from one table to the next
  const found: { owner: MemberId; seed: ItemSeed }[] = [];
  const mats: Record<MemberId, Record<Id, number>> = {};
  const addMat = (owner: MemberId, id: Id, n: number): void => {
    if (n > 0) (mats[owner] ??= {})[id] = (mats[owner]?.[id] ?? 0) + n;
  };
  if (bundle.loot?.length && i.to.length) {
    let pity = camp.pity;
    bundle.loot.forEach((table, at) => {
      const rolled = rollLoot({
        tableId: table.tableId, level: table.level, heroes: i.to.map((h) => h.build), pity, seed: camp.seed,
        key: rollKey(i.roll.scope, i.roll.id, at, 'party', 'loot'),
      }, c);
      pity = rolled.pity;
      for (const { memberId } of i.to) {
        for (const drop of rolled.drops[memberId] ?? []) {
          if (drop.k === 'item') found.push({ owner: memberId, seed: drop.item });
          else if (drop.k === 'material') addMat(memberId, drop.id, whole(drop.n));
        }
      }
    });
    camp = { ...camp, pity };
  }

  // --- items: every recipient gets each one, except the two halves of a Twin, which are dealt one each
  const pairs = new Map<string, number>();
  for (const seed of bundle.items ?? []) {
    const nth = seed.twinKey === undefined ? 0 : pairs.get(seed.twinKey) ?? 0;
    const isPair = seed.twinKey !== undefined && i.to.length === 2
      && (bundle.items ?? []).filter((s) => s.twinKey === seed.twinKey).length === 2;
    if (seed.twinKey !== undefined) pairs.set(seed.twinKey, nth + 1);
    for (const { memberId } of isPair ? [i.to[nth]!] : i.to) found.push({ owner: memberId, seed });
  }
  const minted = found.map((f) => ({ ...f, uid: env.newId(), twinOf: undefined as string | undefined }));
  for (const one of minted) {
    if (one.seed.twinKey === undefined || one.twinOf) continue;
    const other = minted.find((m) => m.seed.twinKey === one.seed.twinKey && m.owner !== one.owner && !m.twinOf);
    if (other) { one.twinOf = other.uid; other.twinOf = one.uid; }
  }
  const at = env.now();
  const items: Record<MemberId, string[]> = {};
  for (const m of minted) {
    const item: ItemInstance = mintItem(i.craftedBy ? { ...m.seed, craftedBy: i.craftedBy } : m.seed, {
      uid: m.uid, ownerId: m.owner, foundBy: i.foundBy, foundAt: at, ...(m.twinOf ? { twinOf: m.twinOf } : {}),
    });
    ops.push(store.cas('items', m.uid, item, undefined));
    (items[m.owner] ??= []).push(m.uid);
  }

  // --- materials
  for (const { memberId } of i.to) {
    for (const [id, n] of Object.entries(bundle.mats ?? {})) addMat(memberId, id, whole(n));
    if (mats[memberId]) ops.push(...matOps(x, memberId, mats[memberId], 1));
  }

  // --- flags are set, not added
  const flags: Record<string, number> = {};
  for (const [flag, n] of Object.entries(bundle.flags ?? {})) flags[flag] = Math.trunc(n);
  if (Object.keys(flags).length) ops.push(store.merge('flags', i.chapterId, { v: DOC_V.flags, chapterId: i.chapterId, flags }));

  // --- codex
  const codexNew: GrantReceipt['codexNew'] = [];
  const by = i.took.length > 1 ? 'both' : i.took[0] ?? i.foundBy;
  for (const mark of bundle.codex ?? []) {
    const kind = mark.kind as CodexKind;
    const id = `${kind}.${mark.id}`;
    if (!store.get('codex', id) && !codexNew.some((m) => m.kind === kind && m.id === mark.id)) codexNew.push({ kind, id: mark.id });
    ops.push(...countOps(x, 'codex', id, { kind, id: mark.id, firstAt: at, by }, 'count', 1));
  }

  // --- party XP: shared, and guarded with the campaign, so a level is reached exactly once
  const xp = whole(i.xp);
  const before = levelFromXp(camp.partyXp).level;
  if (xp > 0) camp = { ...camp, partyXp: camp.partyXp + xp };
  const after = levelFromXp(camp.partyXp).level;
  if (after > before) ops.push(yarnOp(x, { by: 'both', kind: 'level.up', chapterId: camp.chapterId, data: { to: after } }).op);

  return {
    ops, camp,
    receipt: {
      key: i.key, duplicate: false, xp, level: { from: before, to: after }, unlocks: after > before ? unlocksBetween(before, after) : [],
      items, mats, flags, codexNew, ...(i.yarnId ? { yarnId: i.yarnId } : {}), took: i.took, joint: i.took.length > 1,
    },
  };
}

const POSTED_LEVELS = [5, 10, 15, 20, 25, 30];

/** What follows a grant that landed: the reward summary, and the ceremony and post for a new level. */
export async function celebrate(x: Ctx, receipt: GrantReceipt): Promise<void> {
  x.emit({ t: 'drops', receipt });
  const { from, to } = receipt.level;
  if (to <= from) return;
  x.emit({ t: 'level-up', from, to, unlocks: receipt.unlocks });
  for (const level of POSTED_LEVELS) if (level > from && level <= to) await x.moments.milestone('level', level);
}
