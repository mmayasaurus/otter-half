// The reaction tray is built from what the sharer asked for (spec 4.10). Pure.
import { rng } from '@/core/gamekit';
import {
  OFFERS_DISTRACT, OFFERS_HELP, PROMPTS_GENERAL, PROMPTS_ROUGH, PROMPTS_STATE, PROMPTS_TAG,
} from './content/reactions';
import type { GestureId, LineBank, Prompt } from './content/reactions';
import { WISH_BY_ID } from './content/wishes';
import { isPleasant } from './pad';
import type { SharedEntry, WishChip } from './types';

export interface Tray {
  /** Wish header line with a {name} slot (content/wishes.ts fills it). */
  header: string;
  gestures: GestureId[];
  lineBank?: LineBank;
  ownWords: boolean;
  /** Three prompt ids, or empty. */
  asks: string[];
  /** Offer ids, or empty. */
  offers: string[];
  /** Whether the first reaction tells the sharer. A lantern on a "some space" share never does. */
  notifies: boolean;
}

interface Row { gestures: GestureId[]; lineBank?: LineBank; ownWords: boolean; asks: boolean; offers: 'distract' | 'help' | null }

const MATRIX: Record<WishChip, Row> = {
  listen: { gestures: ['lean-in', 'paw', 'hug'], lineBank: 'listen', ownWords: true, asks: false, offers: null },
  cheer: { gestures: ['cheer', 'proud', 'paw'], lineBank: 'cheer', ownWords: true, asks: true, offers: null },
  distract: { gestures: ['silly', 'paw'], ownWords: true, asks: false, offers: 'distract' },
  space: { gestures: ['lantern'], ownWords: false, asks: false, offers: null },
  'hug-later': { gestures: ['hug', 'paw'], lineBank: 'hug', ownWords: true, asks: false, offers: null },
  'one-thing': { gestures: ['on-it', 'paw'], ownWords: true, asks: false, offers: 'help' },
  nothing: { gestures: ['paw'], ownWords: false, asks: false, offers: null },
};

/**
 * Three tell-me-more prompts, the same on both phones for the same entry: one for the first tag (in tag-id
 * order) that has prompts, one for the state, one general; empty slots are filled from the general pool. The general
 * questions suit a good day, so rough water draws on questions of its own instead.
 */
export function pickAsks(shared: Pick<SharedEntry, 'state' | 'tags'>, entryId: string): string[] {
  const r = rng(entryId);
  const out: string[] = [];
  const pleasant = isPleasant(shared.state);
  const forTag = (t: string): Prompt[] => (PROMPTS_TAG[t] ?? []).filter((p) => pleasant || !p.good);
  const tag = [...shared.tags].sort().find((t) => forTag(t).length);
  if (tag) out.push(r.pick(forTag(tag)).id);
  const forState = PROMPTS_STATE[shared.state];
  if (forState?.length) out.push(r.pick(forState).id);
  for (const p of r.shuffle(pleasant ? PROMPTS_GENERAL : PROMPTS_ROUGH)) {
    if (out.length >= 3) break;
    if (!out.includes(p.id)) out.push(p.id);
  }
  return out;
}

export function trayFor(shared: SharedEntry, entryId: string): Tray {
  const wish: WishChip = shared.wish in MATRIX ? shared.wish : 'nothing';
  const row = MATRIX[wish];
  const gestures = [...row.gestures];
  let asks = row.asks;
  // Shared wins: a pleasant entry always invites a cheer and curiosity, unless space was asked for.
  if (isPleasant(shared.state) && wish !== 'space') {
    for (const g of ['cheer', 'proud'] as const) if (!gestures.includes(g)) gestures.push(g);
    asks = true;
  }
  const tray: Tray = {
    header: WISH_BY_ID[wish].header,
    gestures,
    ownWords: row.ownWords,
    asks: asks ? pickAsks(shared, entryId) : [],
    offers: row.offers === 'distract' ? OFFERS_DISTRACT.map((o) => o.id) : row.offers === 'help' ? OFFERS_HELP.map((o) => o.id) : [],
    notifies: wish !== 'space',
  };
  if (row.lineBank) tray.lineBank = row.lineBank;
  return tray;
}

/** Fixed document ids make a double tap or a retry harmless. */
export const reactionId = (entryId: string, kind: 'gesture' | 'line' | 'ask' | 'offer', gesture?: string): string =>
  kind === 'gesture' ? `${entryId}.g.${gesture ?? ''}` : `${entryId}.${kind}`;
