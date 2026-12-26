// Unsending takes the words back everywhere, also out of the replies that quote them (spec 4.4, 4.6). An unsend and a
// reply can cross: the reply was being written, waited in the outbox or was sent under water. So this is checked when
// a reply is written and again whenever a reply and its original are both loaded.
import { isUnsent } from '../model';
import type { ChatMessage, Msg, ReplyRef } from '../model';

/** A quote with nothing of the original left in it. */
export const EMPTY_QUOTE = { snippet: null, thumb: null } as const;

const holdsWords = (r: ReplyRef | null | undefined): r is ReplyRef => Boolean(r) && (r!.snippet != null || r!.thumb != null);

/** The quote as it may be stored, given what its original looks like now (undefined: not on this phone). */
export function honestQuote<Q extends ReplyRef | null | undefined>(reply: Q, original: ChatMessage | undefined): Q {
  return holdsWords(reply) && original && isUnsent(original) ? { ...reply, ...EMPTY_QUOTE } : reply;
}

/** Messages that still quote something that was unsent. */
export function staleQuotes(messages: readonly Msg[], get: (id: string) => Msg | undefined): Msg[] {
  return messages.filter(({ d }) => {
    if (isUnsent(d) || !holdsWords(d.replyTo)) return false;
    const original = get(d.replyTo.id);
    return original !== undefined && isUnsent(original.d);
  });
}
