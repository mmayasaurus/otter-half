// Run drafts (spec 3.5): an unfinished sealed run, private to me, resumable with its clock.
import { db, now } from '@/core/sdk';
import { docKey } from '../logic/sealed';
import type { RunContext, RunDraft } from '../types';
import { C, id, json, readDoc, who } from './io';

export const DRAFT_BLOB_MAX = 8192;

/** Only sealed runs have a draft; a free run has nothing to come back to. */
export function draftKey(context: RunContext): string | undefined {
  if (context.kind === 'daily') return docKey(`daily.${context.raftDay}`);
  if (context.kind === 'challenge') return docKey(`challenge.${context.challengeId}`);
  return undefined;
}

export async function writeDraft(context: RunContext, draft: { elapsedMs: number; blob: string }): Promise<void> {
  const key = draftKey(context);
  if (!key) return;
  if (draft.blob.length > DRAFT_BLOB_MAX) {
    console.warn(`[arcade-kit] this run draft is ${draft.blob.length} characters; ${DRAFT_BLOB_MAX} is the limit, so it was not kept`);
    return;
  }
  const doc: RunDraft = { elapsedMs: Math.max(0, Math.round(draft.elapsedMs)), blob: draft.blob, savedAt: now() };
  await db.set(C.drafts, id(key, who().me.id), json(doc), { private: true });
}

export async function clearDraft(context: RunContext): Promise<void> {
  const key = draftKey(context);
  if (!key) return;
  const docId = id(key, who().me.id);
  if (readDoc(C.drafts, docId)) await db.del(C.drafts, docId);
}
