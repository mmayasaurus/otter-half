// My desk: a private draft with the offer, the pick and the unfinished glyph, and the way from there to a floating
// glyph (spec 4.6). Safe to repeat: the round key tells whether it went out already.
import { db, now, useConnection, useDoc, useMe } from '@/core/sdk';
import { COLL, MAX_FLOATING } from '../config';
import { isKey } from '../content/keyboard';
import { glyphProblems, toConfig } from '../logic/compose';
import type { DraftDoc, DraftKind, GlyphRound, MemberId } from '../logic/types';
import { secretOf } from '../logic/veil';
import { createGlyph, loadRounds } from './rounds';

const PRIVATE = { private: true } as const;
const idOf = (me: MemberId, kind: DraftKind): string => `${me}.${kind}`;

export function useDraft(kind: DraftKind): { status: 'loading' | 'none' | 'ready'; draft?: DraftDoc } {
  const me = useMe();
  const { data, loading } = useDoc<DraftDoc>(COLL.drafts, idOf(me.id, kind));
  const { online, syncing } = useConnection();
  // On a new device the cache is empty for a moment: my draft from the other phone may still arrive.
  return data ? { status: 'ready', draft: data } : { status: loading || (online && syncing) ? 'loading' : 'none' };
}
export async function readDraft(me: MemberId, kind: DraftKind): Promise<DraftDoc | undefined> {
  await db.load(COLL.drafts);
  return db.get<DraftDoc>(COLL.drafts, idOf(me, kind))?.data;
}

export type NewDraft = Pick<DraftDoc, 'rid' | 'offer'> & Partial<DraftDoc>;
export const startDraft = (me: MemberId, kind: DraftKind, draft: NewDraft): Promise<unknown> =>
  db.set(COLL.drafts, idOf(me, kind), { v: 1, glyph: [], spares: [], ...draft, updatedAt: now() } satisfies DraftDoc, PRIVATE);

/** `null` takes a field away. A draft that has been sent or put down meanwhile is never brought back. */
export type DraftPatch = { [K in keyof DraftDoc]?: DraftDoc[K] | null };
export async function patchDraft(me: MemberId, kind: DraftKind, rid: string, patch: DraftPatch): Promise<void> {
  if (db.get<DraftDoc>(COLL.drafts, idOf(me, kind))?.data.rid !== rid) return;
  await db.merge(COLL.drafts, idOf(me, kind), { ...patch, updatedAt: now() }, PRIVATE);
}
export async function dropDraft(me: MemberId, kind: DraftKind, rid?: string): Promise<void> {
  const doc = db.get<DraftDoc>(COLL.drafts, idOf(me, kind));
  if (doc && (rid === undefined || doc.data.rid === rid)) await db.del(COLL.drafts, idOf(me, kind));
}

/** My glyphs that are still out there. Those of a trade and resting ones do not count toward the limit. */
export const floatingOf = (rounds: readonly GlyphRound[], resting: ReadonlySet<string>): GlyphRound[] =>
  rounds.filter((r) => r.status === 'active' && r.iMade && r.config.set === undefined && !isResting(r, resting))
    .sort((a, b) => b.startedAt - a.startedAt);
/** The card of a glyph rests. This looks only at which card it is, never at the phrase (spec 4.3). */
export function isResting(r: GlyphRound, resting: ReadonlySet<string>): boolean {
  const card = cardOf(r);
  return card !== undefined && resting.has(card);
}
export const cardOf = (r: GlyphRound): string | undefined => (r.config.src === 'own' ? undefined : secretOf(r.config)?.card);

export type SendResult = { status: 'sent'; id: string } | { status: 'packed' | 'full' | 'gone' | 'unpaired' | 'error' };

const sending = new Map<DraftKind, Promise<SendResult>>();
export const isSending = (kind: DraftKind): boolean => sending.has(kind);

/** Sends what is on the desk. `made` is the glyph as the screen shows it, which may be newer than the saved one. */
export function sendDraft(me: MemberId, kind: DraftKind, resting: ReadonlySet<string>, made?: Pick<DraftDoc, 'glyph' | 'spares'>): Promise<SendResult> {
  const going = sending.get(kind);
  if (going) return going;
  const job = send(me, kind, resting, made).catch((e: unknown): SendResult => {
    console.warn('[party-emoji] the glyph could not be sent', e);
    return { status: 'error' };
  }).finally(() => sending.delete(kind));
  sending.set(kind, job);
  return job;
}

async function send(me: MemberId, kind: DraftKind, resting: ReadonlySet<string>, made?: Pick<DraftDoc, 'glyph' | 'spares'>): Promise<SendResult> {
  const saved = await readDraft(me, kind);
  if (!saved) return { status: 'gone' };
  const draft: DraftDoc = { ...saved, ...made };
  const { pick, rid } = draft;
  if (!pick || glyphProblems(draft, isKey).length) return { status: 'error' };
  const rounds = await loadRounds(me);
  const twin = rounds.find((r) => r.config.rid === rid && r.iMade);
  if (twin) {
    await dropDraft(me, kind, rid);
    return { status: 'sent', id: twin.id };
  }
  if (draft.set === undefined && floatingOf(rounds, resting).length >= MAX_FLOATING) {
    if (made) await patchDraft(me, kind, rid, { ...made });
    return { status: 'full' };
  }
  await patchDraft(me, kind, rid, { ...made, ready: true });
  const r = await createGlyph(toConfig({ ...draft, pick }));
  if (r.ok) {
    await dropDraft(me, kind, rid);
    return { status: 'sent', id: r.id };
  }
  if (r.reason === 'offline') return { status: 'packed' };
  await patchDraft(me, kind, rid, { ready: null });
  return { status: r.reason };
}
