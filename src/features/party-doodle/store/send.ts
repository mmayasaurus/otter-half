// From a finished draft to a floating round (spec 4.5). Safe to repeat: the round key tells whether it went out.
import { newId, now } from '@/core/sdk';
import { isBlank, saveDrawing } from '@/kits/party-canvas-kit';
import type { Drawing } from '@/kits/party-canvas-kit';
import { MAX_FLOATING } from '../config';
import { isOpen } from '../logic/set';
import type { InkRef, MemberId, RoundConfig, RoundView } from '../logic/types';
import { veil, veilAlts } from '../logic/veil';
import { inkColl, lobbyBuckets } from '../logic/views';
import { deleteDraft, patchDraft, pickedWord, readDeviceDrawing, readDraft } from './draft';
import type { PickedWord } from './draft';
import { rememberDrawing } from './gallery';
import { createRound, loadRounds } from './rounds';
import { setsNow } from './sets';

export type SendResult = { status: 'sent'; id: string } | { status: 'packed' | 'full' | 'gone' | 'error' };
export const FULL_LINE = 'Five are already floating. This one waits on your easel.';

export function roundConfig(word: PickedWord, rid: string, rest: Pick<RoundConfig, 'kind' | 'pace'> & Partial<Pick<RoundConfig, 'ink' | 'clue' | 'set' | 'liveAt'>>): RoundConfig {
  return {
    v: 1, rid, tier: word.tier, a: veil(word.text, rid), alts: veilAlts(word.alts, rid), source: word.source,
    ...(word.cardId ? { cardId: word.cardId } : {}),
    ...(word.authorId ? { authorId: word.authorId } : {}),
    ...rest,
  };
}

/** My rounds that are still out there; resting words and rounds of a set in progress do not count. */
export function floatingCount(rounds: readonly RoundView[], resting: ReadonlySet<string>): number {
  const openSets = new Set(setsNow().filter((s) => isOpen(s.set, now())).map((s) => s.id));
  return lobbyBuckets(rounds, { resting, seen: new Set(), openSets }).floating.length;
}

let sending: Promise<SendResult> | null = null;
export const isSending = (): boolean => sending !== null;

export function sendDraft(me: MemberId, resting: ReadonlySet<string>, drawing?: Drawing): Promise<SendResult> {
  sending ??= send(me, resting, drawing).finally(() => { sending = null; });
  return sending;
}

async function send(me: MemberId, resting: ReadonlySet<string>, given?: Drawing): Promise<SendResult> {
  const draft = await readDraft(me, 'easel');
  const word = pickedWord(draft);
  if (!draft || !word || !draft.rid) return { status: 'gone' };
  const { rid } = draft;
  const rounds = await loadRounds(me);
  const done = rounds.find((r) => r.config.rid === rid);
  if (done) {
    await deleteDraft(me, 'easel', rid);
    return { status: 'sent', id: done.id };
  }
  if (floatingCount(rounds, resting) >= MAX_FLOATING) return { status: 'full' };

  let ink: InkRef | undefined = draft.ink;
  if (draft.mode === 'ink') {
    const drawing = given ?? await readDeviceDrawing(rid);
    if (drawing && !isBlank(drawing)) {
      ink ??= { coll: inkColl(now()), id: rid };
      await saveDrawing(ink.coll, ink.id, drawing);
      rememberDrawing(rid, drawing);
    } else if (!ink) return { status: 'error' };
  } else if (!draft.clue?.length) return { status: 'error' };
  await patchDraft(me, 'easel', { ready: true, ...(ink ? { ink } : {}) });

  const made = await createRound(roundConfig(word, rid, {
    kind: draft.mode, pace: 'async', ...(draft.mode === 'ink' ? { ink } : { clue: draft.clue }),
  }));
  if (!made.ok) return { status: made.reason === 'offline' ? 'packed' : 'error' };
  await deleteDraft(me, 'easel', rid);
  return { status: 'sent', id: made.id };
}

export const newRid = (): string => newId();
