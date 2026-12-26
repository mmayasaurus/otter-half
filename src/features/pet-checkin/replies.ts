// Which question was that an answer to? Lines, questions and offers can be replaced at any moment, also while the
// reply to the old one is still on its way, so a reply carries what it was a reply to. Pure.
import { contentText } from './content/reactions';
import type { Reaction, ReplyKind } from './types';

type Replied = Pick<Reaction, 'kind' | 'contentId' | 'at' | 'reply'>;

/** The fields that tie a reply to the reaction as I saw it when I answered. */
export const replyTarget = (r: Pick<Reaction, 'contentId' | 'at'>): { to: string | null; toAt: number } => ({ to: r.contentId ?? null, toAt: r.at });

/** True when the reply belongs to what the reaction says now. */
export function isCurrentReply(r: Replied): boolean {
  if (!r.reply) return false;
  if (r.kind === 'gesture') return true; // a gesture never turns into another one
  if (r.reply.to) return r.reply.to === r.contentId;
  if (r.reply.toAt !== undefined) return !r.contentId && r.reply.toAt === r.at;
  return r.reply.at >= r.at; // written before replies carried their target
}

/** A reply to words that have been replaced since: shown with the words it was meant for, or not at all. */
export function earlierReply(r: Replied): { asked: string; kind: ReplyKind } | null {
  if (!r.reply || isCurrentReply(r) || r.reply.kind === 'thanks') return null;
  const asked = contentText(r.reply.to);
  return asked ? { asked, kind: r.reply.kind } : null;
}
